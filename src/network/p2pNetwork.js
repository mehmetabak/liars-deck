// Serverless Ultra-Low-Latency P2P WebRTC Network (PeerJS)
// Optimized for Vercel, iPads, Androids, and PC browsers
import { Peer } from 'peerjs';

export class P2PNetwork {
  constructor(gameEngine, onNetworkStatus) {
    this.engine = gameEngine;
    this.onStatus = onNetworkStatus;
    this.peer = null;
    this.isHost = false;
    this.displayRoomCode = null;
    this.peerRoomId = null;
    this.connections = new Map(); // peerId -> DataConnection
    this.peerSeatMap = new Map(); // peerId -> seatIndex
    this.hostConnection = null;
    this.localPlayerId = this.getOrCreatePlayerId();
    this.localPlayerName = 'Oyuncu';
    this.mySeatIndex = 0;
    this.startingLives = 2;
    this.isGameRunning = false;
    this._manualLeave = false;
    this._isReconnecting = false;
    this._reconnectAttempts = 0;

    // 4 Room Staging Slots
    this.roomSlots = [
      { seat: 0, type: 'HOST', id: this.localPlayerId, name: 'Masa Sahibi', isReady: true },
      { seat: 1, type: 'EMPTY', id: null, name: 'Boş Koltuk', botType: null },
      { seat: 2, type: 'BOT', id: 'bot_2', name: 'Bot Zeynep (Analist)', botType: 'ANALYST' },
      { seat: 3, type: 'BOT', id: 'bot_3', name: 'Bot Mert (Dengesiz)', botType: 'WILDCARD' },
    ];

    // Multi-protocol ICE config: Google STUN + Twilio STUN + OpenRelay TURN (UDP & TCP)
    this.iceConfig = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' },
        { urls: 'stun:openrelay.metered.ca:80' },
        {
          urls: 'turn:openrelay.metered.ca:80',
          username: 'openrelayproject',
          credential: 'openrelayproject',
        },
        {
          urls: 'turn:openrelay.metered.ca:80?transport=tcp',
          username: 'openrelayproject',
          credential: 'openrelayproject',
        },
        {
          urls: 'turn:openrelay.metered.ca:443',
          username: 'openrelayproject',
          credential: 'openrelayproject',
        },
        {
          urls: 'turn:openrelay.metered.ca:443?transport=tcp',
          username: 'openrelayproject',
          credential: 'openrelayproject',
        },
      ],
    };
  }

  // Stable persistent player ID across page reloads and disconnects
  getOrCreatePlayerId() {
    try {
      let id = localStorage.getItem('liars_deck_player_id');
      if (!id) {
        id = 'p_' + Math.random().toString(36).substring(2, 9);
        localStorage.setItem('liars_deck_player_id', id);
      }
      return id;
    } catch (e) {
      return 'p_' + Math.random().toString(36).substring(2, 9);
    }
  }

  // Create a new room as Host
  createRoom(customCode, playerName = 'Masa Sahibi', startingLives = 2) {
    return new Promise((resolve, reject) => {
      this.isHost = true;
      this.isGameRunning = false;
      this.localPlayerName = playerName || 'Masa Sahibi';
      this.mySeatIndex = 0;
      this.startingLives = startingLives || 2;
      this.connections.clear();
      this.peerSeatMap.clear();

      const rawCode = customCode ? customCode.trim().toUpperCase() : String(Math.floor(1000 + Math.random() * 9000));
      this.displayRoomCode = rawCode;
      this.peerRoomId = `ld_bluff_${rawCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;

      this.roomSlots = [
        { seat: 0, type: 'HOST', id: this.localPlayerId, name: this.localPlayerName, isReady: true },
        { seat: 1, type: 'EMPTY', id: null, name: 'Boş Koltuk', botType: null },
        { seat: 2, type: 'BOT', id: 'bot_2', name: 'Bot Zeynep (Analist)', botType: 'ANALYST' },
        { seat: 3, type: 'BOT', id: 'bot_3', name: 'Bot Mert (Dengesiz)', botType: 'WILDCARD' },
      ];

      if (this.peer) this.peer.destroy();

      this.peer = new Peer(this.peerRoomId, {
        debug: 1,
        config: this.iceConfig,
      });

      this.peer.on('open', () => {
        if (this.onStatus) {
          this.onStatus({
            status: 'HOST_READY',
            roomCode: this.displayRoomCode,
            roomSlots: this.roomSlots,
            startingLives: this.startingLives,
          });
        }
        resolve(this.displayRoomCode);
      });

      this.peer.on('connection', (conn) => {
        this.handleIncomingClient(conn);
      });

      this.peer.on('disconnected', () => {
        console.log('[P2P] Host peer disconnected from signalling server. Reconnecting...');
        if (this.peer && !this.peer.destroyed) {
          this.peer.reconnect();
        }
      });

      this.peer.on('error', (err) => {
        let userMsg = err.message;
        if (err.type === 'unavailable-id') {
          userMsg = 'Bu oda kodu şu anda kullanımda veya yeni kapandı. Lütfen 3-5 saniye sonra tekrar deneyin.';
        }
        if (this.onStatus) this.onStatus({ status: 'ERROR', error: userMsg });
        reject(new Error(userMsg));
      });
    });
  }

  // Handle incoming connection from a friend
  handleIncomingClient(conn) {
    this.connections.set(conn.peer, conn);

    // CRITICAL: Attach data listener immediately so early JOIN_REQUEST is never lost!
    conn.on('data', (data) => {
      this.handleClientMessage(conn.peer, data);
    });

    conn.on('open', () => {
      console.log('[P2P] Host DataChannel open with client:', conn.peer);
      this.connections.set(conn.peer, conn);
    });

    conn.on('close', () => {
      const seat = this.peerSeatMap.get(conn.peer);
      this.connections.delete(conn.peer);
      this.peerSeatMap.delete(conn.peer);

      if (seat !== undefined && this.roomSlots[seat]) {
        const playerName = this.roomSlots[seat].name;
        if (!this.isGameRunning) {
          this.roomSlots[seat] = { seat, type: 'EMPTY', id: null, name: 'Boş Koltuk', botType: null };
          this.broadcastLobbyUpdate();
          if (this.onStatus) {
            this.onStatus({
              status: 'LOBBY_UPDATE',
              roomSlots: this.roomSlots,
              startingLives: this.startingLives,
              message: `${playerName} odadan ayrıldı.`,
            });
          }
        } else {
          if (this.engine && this.engine.players && this.engine.players[seat]) {
            const p = this.engine.players[seat];
            p.isBot = true;
            p.botType = 'BALANCED';
            p.name = `${p.name} (Bot Devraldı)`;
            this.broadcastState();
          }
        }
      }
    });

    conn.on('error', (err) => {
      console.warn('[P2P] Incoming connection error from', conn.peer, err);
    });
  }

  // Join an existing room as Client
  joinRoom(targetRoomCode, playerName = 'Misafir') {
    return new Promise((resolve, reject) => {
      this.isHost = false;
      this.isGameRunning = false;
      this._manualLeave = false;
      this._joinAccepted = false;
      this.localPlayerName = playerName || 'Misafir';
      const cleanCode = targetRoomCode.trim().toUpperCase();
      this.displayRoomCode = cleanCode;
      this.peerRoomId = `ld_bluff_${cleanCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;

      // Reset client staging slots so stale host slots are never shown
      this.roomSlots = [];
      this.mySeatIndex = -1;

      if (this.peer) this.peer.destroy();

      let isSettled = false;
      let joinRetryTimer = null;

      const cleanupAndReject = (err) => {
        if (isSettled) return;
        isSettled = true;
        if (joinRetryTimer) clearInterval(joinRetryTimer);
        if (connectionTimeout) clearTimeout(connectionTimeout);
        reject(err);
      };

      const cleanupAndResolve = (result) => {
        if (isSettled) return;
        isSettled = true;
        if (joinRetryTimer) clearInterval(joinRetryTimer);
        if (connectionTimeout) clearTimeout(connectionTimeout);
        resolve(result);
      };

      // 10-second overall timeout to give WebRTC ICE negotiation ample time
      const connectionTimeout = setTimeout(() => {
        if (!this._joinAccepted) {
          const timeoutErr = new Error(`Oda (#${cleanCode}) yanıt vermedi. Masa sahibinin oyunda ve kodun doğru olduğundan emin olun.`);
          if (this.onStatus) this.onStatus({ status: 'ERROR', error: timeoutErr.message });
          cleanupAndReject(timeoutErr);
        }
      }, 10000);

      this.peer = new Peer({
        debug: 1,
        config: this.iceConfig,
      });

      this.peer.on('open', () => {
        console.log('[P2P] Client peer opened, connecting to host:', this.peerRoomId);
        const conn = this.peer.connect(this.peerRoomId, {
          reliable: true,
          serialization: 'json',
        });

        this.hostConnection = conn;

        // Register data listener immediately so no incoming messages are missed
        conn.on('data', (data) => {
          if (typeof data === 'string') {
            try { data = JSON.parse(data); } catch (e) {}
          }
          if (data && data.type === 'JOIN_ACCEPTED') {
            this._joinAccepted = true;
            if (joinRetryTimer) clearInterval(joinRetryTimer);
            this.handleHostMessage(data);
            cleanupAndResolve({
              seatIndex: data.seatIndex,
              roomCode: cleanCode,
              roomSlots: data.roomSlots,
              startingLives: data.startingLives,
            });
            return;
          } else if (data && data.type === 'JOIN_REJECTED') {
            const rejectErr = new Error(data.reason || 'Odaya katılım reddedildi.');
            if (this.onStatus) this.onStatus({ status: 'ERROR', error: rejectErr.message });
            cleanupAndReject(rejectErr);
            return;
          }
          this.handleHostMessage(data);
        });

        const sendJoinRequest = () => {
          if (this._joinAccepted || !this.hostConnection || this.hostConnection.destroyed) return;
          console.log('[P2P] Sending JOIN_REQUEST to host...');
          try {
            conn.send({
              type: 'JOIN_REQUEST',
              playerId: this.localPlayerId,
              playerName: this.localPlayerName,
            });
          } catch (e) {
            console.warn('[P2P] Failed to send JOIN_REQUEST:', e);
          }
        };

        conn.on('open', () => {
          console.log('[P2P] DataChannel open with host!');
          sendJoinRequest();
          // Retry JOIN_REQUEST every 1.5s until JOIN_ACCEPTED is received
          joinRetryTimer = setInterval(sendJoinRequest, 1500);
        });

        conn.on('close', () => {
          console.log('[P2P] Host connection closed.');
          if (joinRetryTimer) clearInterval(joinRetryTimer);
          if (!this._joinAccepted) {
            cleanupAndReject(new Error(`Masa sahibiyle bağlantı kurulamadı (#${cleanCode}).`));
          } else if (!this._manualLeave) {
            this.attemptHostReconnect();
          } else {
            if (this.onStatus) this.onStatus({ status: 'HOST_DISCONNECTED', message: 'Odadan ayrıldınız.' });
          }
        });

        conn.on('error', (err) => {
          console.warn('[P2P] Host conn error:', err);
          if (!this._joinAccepted) {
            cleanupAndReject(new Error(`Masa bağlantı hatası: ${err.message || 'Bilinmeyen hata'}`));
          }
        });
      });

      this.peer.on('error', (err) => {
        console.warn('[P2P] Client peer error:', err);
        let msg = err.message;
        if (err.type === 'peer-unavailable') {
          msg = `Oda bulunamadı (#${cleanCode}). Masa sahibinin odayı kurduğundan ve kodun doğru olduğundan emin olun.`;
        }
        if (this.onStatus) this.onStatus({ status: 'ERROR', error: msg });
        cleanupAndReject(new Error(msg));
      });
    });
  }

  handleClientMessage(peerId, msg) {
    if (typeof msg === 'string') {
      try { msg = JSON.parse(msg); } catch (e) { }
    }
    if (!msg || !msg.type) return;

    if (msg.type === 'JOIN_REQUEST') {
      const conn = this.connections.get(peerId);

      // 1. RECONNECTION CHECK: Does this player already occupy a seat or engine slot?
      let existingSeat = -1;
      if (this.isGameRunning && this.engine && this.engine.players) {
        existingSeat = this.engine.players.findIndex(p => p && p.id === msg.playerId);
      }
      if (existingSeat === -1) {
        existingSeat = this.roomSlots.findIndex(s => s && s.id === msg.playerId);
      }

      if (existingSeat !== -1) {
        console.log(`[P2P] Player reconnected to seat ${existingSeat}:`, msg.playerName);
        this.peerSeatMap.set(peerId, existingSeat);
        if (this.roomSlots[existingSeat]) {
          this.roomSlots[existingSeat].peerId = peerId;
          this.roomSlots[existingSeat].type = 'PLAYER';
          this.roomSlots[existingSeat].name = msg.playerName || this.roomSlots[existingSeat].name;
          this.roomSlots[existingSeat].isReady = true;
        }
        if (this.isGameRunning && this.engine && this.engine.players && this.engine.players[existingSeat]) {
          const p = this.engine.players[existingSeat];
          p.isBot = false;
          p.botType = null;
          if (msg.playerName) p.name = msg.playerName;
        }

        if (conn) {
          conn.send({
            type: 'JOIN_ACCEPTED',
            seatIndex: existingSeat,
            roomCode: this.displayRoomCode,
            roomSlots: this.roomSlots,
            startingLives: this.startingLives,
            isReconnection: true,
            isGameRunning: this.isGameRunning,
          });

          if (this.isGameRunning) {
            conn.send({
              type: 'GAME_STARTED',
              seatIndex: existingSeat,
              startingLives: this.startingLives,
              state: this.serializeState(existingSeat),
            });
          }
        }

        if (!this.isGameRunning) {
          this.broadcastLobbyUpdate();
        } else {
          this.broadcastState();
        }

        if (this.onStatus) {
          this.onStatus({
            status: this.isGameRunning ? 'PLAYER_RECONNECTED' : 'LOBBY_UPDATE',
            seatIndex: existingSeat,
            roomSlots: this.roomSlots,
            startingLives: this.startingLives,
            message: `${msg.playerName} odaya tekrar bağlandı!`,
          });
        }
        return;
      }

      // 2. Normal new join: Find an empty or bot slot
      let openSeat = this.roomSlots.findIndex((s, idx) => idx > 0 && s.type === 'EMPTY');
      if (openSeat === -1) {
        openSeat = this.roomSlots.findIndex((s, idx) => idx > 0 && s.type === 'BOT');
      }

      if (openSeat === -1) {
        if (conn) {
          conn.send({ type: 'JOIN_REJECTED', reason: 'Oda dolu (Maksimum 4 oyuncu).' });
        }
        return;
      }

      this.roomSlots[openSeat] = {
        seat: openSeat,
        type: 'PLAYER',
        id: msg.playerId,
        name: msg.playerName,
        peerId: peerId,
        isReady: true,
      };
      this.peerSeatMap.set(peerId, openSeat);

      if (conn) {
        conn.send({
          type: 'JOIN_ACCEPTED',
          seatIndex: openSeat,
          roomCode: this.displayRoomCode,
          roomSlots: this.roomSlots,
          startingLives: this.startingLives,
        });
      }

      this.broadcastLobbyUpdate();

      if (this.onStatus) {
        this.onStatus({
          status: 'LOBBY_UPDATE',
          roomSlots: this.roomSlots,
          startingLives: this.startingLives,
          message: `${msg.playerName} odaya katıldı! (${openSeat + 1}. Koltuk)`,
        });
      }
    } else if (msg.type === 'CLIENT_ACTION') {
      const { actionType, payload } = msg;
      if (actionType === 'PLAY_CARDS') {
        this.engine.playCards(payload.seatIndex, payload.cardIds);
      } else if (actionType === 'CALL_LIAR') {
        this.engine.callLiar(payload.seatIndex);
      } else if (actionType === 'PULL_TRIGGER') {
        this.engine.pullRouletteTrigger();
      }
      this.broadcastState();
    }
  }

  handleHostMessage(msg) {
    if (typeof msg === 'string') {
      try { msg = JSON.parse(msg); } catch (e) { }
    }
    if (!msg || !msg.type) return;

    if (msg.type === 'JOIN_ACCEPTED') {
      this.mySeatIndex = msg.seatIndex;
      this.displayRoomCode = msg.roomCode;
      this.roomSlots = msg.roomSlots || [];
      this.startingLives = msg.startingLives || 2;
      if (this.onStatus) {
        this.onStatus({
          status: 'LOBBY_JOINED',
          seatIndex: this.mySeatIndex,
          roomCode: this.displayRoomCode,
          roomSlots: this.roomSlots,
          startingLives: this.startingLives,
        });
      }
    } else if (msg.type === 'JOIN_REJECTED') {
      if (this.onStatus) {
        this.onStatus({ status: 'ERROR', error: msg.reason || 'Odaya katılım reddedildi.' });
      }
    } else if (msg.type === 'LOBBY_UPDATE') {
      this.roomSlots = msg.roomSlots || this.roomSlots;
      this.startingLives = msg.startingLives || this.startingLives;
      if (this.onStatus) {
        this.onStatus({
          status: 'LOBBY_UPDATE',
          roomSlots: this.roomSlots,
          startingLives: this.startingLives,
        });
      }
    } else if (msg.type === 'GAME_STARTED') {
      this.isGameRunning = true;
      if (msg.seatIndex !== undefined) {
        this.mySeatIndex = msg.seatIndex;
      }
      this.startingLives = msg.startingLives || 2;
      if (this.onStatus) {
        this.onStatus({
          status: 'GAME_STARTED',
          playerList: msg.playerList,
          startingLives: this.startingLives,
          seatIndex: this.mySeatIndex,
          state: msg.state,
        });
      }
    } else if (msg.type === 'STATE_UPDATE') {
      if (this.onStatus) {
        this.onStatus({
          status: 'REMOTE_STATE',
          state: msg.state,
        });
      }
    }
  }

  addBotToSlot(seatIndex, botType = 'GAMBLER', botName) {
    if (!this.isHost || seatIndex <= 0 || seatIndex >= 4) return;
    const names = {
      GAMBLER: 'Bot Ali (Kumarbaz)',
      ANALYST: 'Bot Zeynep (Analist)',
      WILDCARD: 'Bot Mert (Dengesiz)',
    };
    const finalName = botName || names[botType] || `Bot ${seatIndex + 1}`;

    this.roomSlots[seatIndex] = {
      seat: seatIndex,
      type: 'BOT',
      id: `bot_${seatIndex}_${Date.now()}`,
      name: finalName,
      botType: botType,
      isReady: true,
    };

    this.broadcastLobbyUpdate();
    if (this.onStatus) {
      this.onStatus({
        status: 'LOBBY_UPDATE',
        roomSlots: this.roomSlots,
        startingLives: this.startingLives,
        message: `${finalName} ${seatIndex + 1}. koltuğa eklendi.`,
      });
    }
  }

  removeBotFromSlot(seatIndex) {
    if (!this.isHost || seatIndex <= 0 || seatIndex >= 4) return;
    const oldName = this.roomSlots[seatIndex].name;
    this.roomSlots[seatIndex] = {
      seat: seatIndex,
      type: 'EMPTY',
      id: null,
      name: 'Boş Koltuk',
      botType: null,
    };

    this.broadcastLobbyUpdate();
    if (this.onStatus) {
      this.onStatus({
        status: 'LOBBY_UPDATE',
        roomSlots: this.roomSlots,
        startingLives: this.startingLives,
        message: `${oldName} kaldırıldı.`,
      });
    }
  }

  setStartingLives(lives) {
    if (!this.isHost) return;
    this.startingLives = Math.max(1, Math.min(2, Number(lives) || 2));
    this.broadcastLobbyUpdate();
    if (this.onStatus) {
      this.onStatus({
        status: 'LOBBY_UPDATE',
        roomSlots: this.roomSlots,
        startingLives: this.startingLives,
      });
    }
  }

  broadcastLobbyUpdate() {
    if (!this.isHost) return;
    this.connections.forEach((conn) => {
      if (conn.open) {
        conn.send({
          type: 'LOBBY_UPDATE',
          roomSlots: this.roomSlots,
          startingLives: this.startingLives,
        });
      }
    });
  }

  startGame() {
    if (!this.isHost) return null;

    const defaultBots = [
      { name: 'Bot Ali (Kumarbaz)', botType: 'GAMBLER' },
      { name: 'Bot Zeynep (Analist)', botType: 'ANALYST' },
      { name: 'Bot Mert (Dengesiz)', botType: 'WILDCARD' },
    ];

    this.roomSlots.forEach((slot, idx) => {
      if (idx > 0 && slot.type === 'EMPTY') {
        const def = defaultBots[(idx - 1) % defaultBots.length];
        this.roomSlots[idx] = {
          seat: idx,
          type: 'BOT',
          id: `bot_${idx}`,
          name: def.name,
          botType: def.botType,
        };
      }
    });

    const playerList = this.roomSlots.map((slot, idx) => ({
      id: slot.id || `player_${idx}`,
      name: slot.name,
      isBot: slot.type === 'BOT',
      botType: slot.botType || 'BALANCED',
      seat: idx,
      seatIndex: idx,
    }));

    this.isGameRunning = true;
    this._suppressBroadcast = true;
    this.engine.startNewGame(playerList, this.startingLives);
    this._suppressBroadcast = false;

    this.connections.forEach((conn) => {
      if (conn.open) {
        let seat = this.peerSeatMap.get(conn.peer);
        if (seat === undefined) {
          const slot = this.roomSlots.find((s) => s.peerId === conn.peer);
          seat = slot ? slot.seat : 1;
        }
        conn.send({
          type: 'GAME_STARTED',
          playerList: playerList,
          startingLives: this.startingLives,
          seatIndex: seat,
          state: this.serializeState(seat, { isNewRound: true }),
        });
      }
    });

    if (this.onStatus) {
      this.onStatus({
        status: 'GAME_STARTED',
        playerList: playerList,
        startingLives: this.startingLives,
        state: this.serializeState(this.mySeatIndex, { isNewRound: true }),
      });
    }

    return playerList;
  }

  // Host broadcasts current authoritative state to all peers
  broadcastState(extraData = {}) {
    if (!this.isHost) return;
    if (this._suppressBroadcast) return;

    const safeExtra = {};
    if (extraData.challengeResult) safeExtra.challengeResult = extraData.challengeResult;
    if (extraData.rouletteResult) safeExtra.rouletteResult = extraData.rouletteResult;
    if (extraData.isNewRound) safeExtra.isNewRound = extraData.isNewRound;

    this.connections.forEach((conn) => {
      if (conn.open) {
        // 1. ÖNCELİK: peerSeatMap'ten koltuğu al
        let seat = this.peerSeatMap.get(conn.peer);

        // 2. ÖNCELİK (Fallback): Eşleşme yoksa roomSlots içindeki peerId üzerinden bul
        if (seat === undefined) {
          const slot = this.roomSlots.find((s) => s.peerId === conn.peer);
          if (slot) {
            seat = slot.seat;
            this.peerSeatMap.set(conn.peer, seat);
          }
        }

        // 3. ÖNCELİK: Hâlâ bulunamadıysa bağlı olan ilk misafir oyuncu koltuğuna ver (Host koltuğu 0'a düşmeyi engeller)
        if (seat === undefined) {
          const playerSlot = this.roomSlots.find((s) => s.type === 'PLAYER' && s.seat !== 0);
          seat = playerSlot ? playerSlot.seat : 1;
        }

        conn.send({
          type: 'STATE_UPDATE',
          state: this.serializeState(seat, safeExtra),
        });
      }
    });

    // Host'un kendi yerel ekranını da senkronize et
    if (this.onStatus) {
      this._suppressBroadcast = true;
      this.onStatus({
        status: 'STATE_UPDATE',
        state: this.serializeState(this.mySeatIndex, safeExtra),
      });
      this._suppressBroadcast = false;
    }
  }

  sendAction(actionType, payload) {
    if (this.isHost || !this.hostConnection) {
      if (actionType === 'PLAY_CARDS') {
        this.engine.playCards(payload.seatIndex, payload.cardIds);
      } else if (actionType === 'CALL_LIAR') {
        this.engine.callLiar(payload.seatIndex);
      } else if (actionType === 'PULL_TRIGGER') {
        this.engine.pullRouletteTrigger();
      }
      this.broadcastState();
    } else if (this.hostConnection && this.hostConnection.open) {
      this.hostConnection.send({
        type: 'CLIENT_ACTION',
        actionType,
        payload,
      });
    }
  }

  serializeState(forSeatIndex = this.mySeatIndex, extraData = {}) {
    const targetSeat = Number(forSeatIndex);

    // Ortadaki kartların kopyasını hazırla (blöf bozulmaması için kapalı olarak aktarılır)
    const centerPotRaw = this.engine.centerPot || [];
    const centerPotSerialized = centerPotRaw.map((potEntry) => ({
      ...potEntry,
      cards: (potEntry.cards || []).map((c) => ({
        id: c.id,
        // Kartın arkasını göstermek ve masada animasyonun çalışması için
        hidden: true,
      })),
    }));

    let serializedLastAction = null;
    if (this.engine.lastPlayedAction) {
      serializedLastAction = {
        playerIndex: Number(this.engine.lastPlayedAction.playerIndex),
        playerName: this.engine.lastPlayedAction.playerName,
        cards: (this.engine.lastPlayedAction.cards || []).map((c) => ({
          id: c.id,
          rank: c.rank,
          suit: c.suit,
          isJoker: !!c.isJoker,
        })),
        claimCount: this.engine.lastPlayedAction.claimCount || (this.engine.lastPlayedAction.cards ? this.engine.lastPlayedAction.cards.length : 1),
        claimRank: this.engine.lastPlayedAction.claimRank || this.engine.tableTarget,
      };
    }

    return {
      yourSeat: targetSeat,
      players: (this.engine.players || []).map((p, idx) => {
        // p.seat ya da p.seatIndex fark etmeksizin doğru index'i al
        const pSeat = Number(p.seat !== undefined ? p.seat : (p.seatIndex !== undefined ? p.seatIndex : idx));
        const isOwner = pSeat === targetSeat;

        return {
          id: p.id,
          name: p.name,
          isBot: p.isBot,
          seat: pSeat,
          seatIndex: pSeat,
          cardCount: p.hand ? p.hand.length : 0,
          // Sadece bu cihazın sahibi olan oyuncu kendi açık kartlarını görebilir
          hand: isOwner ? (p.hand || []) : [],
          lives: p.lives,
          isDead: p.isDead,
        };
      }),
      currentTurnIndex: this.engine.currentTurnIndex,
      tableTarget: this.engine.tableTarget,
      // KRİTİK DÜZELTME: Karşı cihazın masadaki kartları görebilmesi için centerPot eklendi
      centerPot: centerPotSerialized,
      centerPotCount: centerPotRaw.reduce((acc, p) => acc + (p.cards ? p.cards.length : 1), 0),
      lastAction: serializedLastAction,
      chamberOdds: typeof this.engine.getChamberOdds === 'function' ? this.engine.getChamberOdds() : 0,
      shotsFired: this.engine.shotsFired || 0,
      phase: this.engine.phase,
      pendingShooterIndex: this.engine.pendingShooterIndex,
      startingLives: this.engine.startingLives || this.startingLives || 2,
      ...extraData,
    };
  }

  // Auto-reconnect retry loop on temporary connection loss
  attemptHostReconnect() {
    if (this._isReconnecting || !this.displayRoomCode || this._manualLeave) return;
    this._isReconnecting = true;
    this._reconnectAttempts = 0;
    const maxAttempts = 6;

    const retry = () => {
      if (!this._isReconnecting || this._manualLeave) return;
      this._reconnectAttempts++;
      console.log(`[P2P] Attempting host reconnect (${this._reconnectAttempts}/${maxAttempts})...`);

      if (this.onStatus) {
        this.onStatus({
          status: 'RECONNECTING',
          attempt: this._reconnectAttempts,
          maxAttempts: maxAttempts,
          message: `Bağlantı koptu. Yeniden bağlanılıyor... (${this._reconnectAttempts}/${maxAttempts})`,
        });
      }

      this.joinRoom(this.displayRoomCode, this.localPlayerName)
        .then(() => {
          console.log('[P2P] Reconnected to host successfully!');
          this._isReconnecting = false;
          if (this.onStatus) {
            this.onStatus({
              status: 'RECONNECTED',
              message: 'Bağlantı başarıyla yeniden kuruldu!',
            });
          }
        })
        .catch((err) => {
          console.warn(`[P2P] Reconnect attempt ${this._reconnectAttempts} failed:`, err);
          if (this._reconnectAttempts < maxAttempts && this._isReconnecting && !this._manualLeave) {
            setTimeout(retry, 2000);
          } else {
            this._isReconnecting = false;
            if (this.onStatus) {
              this.onStatus({
                status: 'HOST_DISCONNECTED',
                message: 'Masa sahibiyle bağlantı kurulamadı.',
              });
            }
          }
        });
    };

    setTimeout(retry, 1500);
  }

  leaveRoom() {
    this._manualLeave = true;
    this._isReconnecting = false;
    if (this.hostConnection) {
      this.hostConnection.close();
      this.hostConnection = null;
    }
    this.connections.forEach((conn) => conn.close());
    this.connections.clear();
    this.peerSeatMap.clear();
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
    this.isHost = false;
    this.isGameRunning = false;
    this.displayRoomCode = null;
  }
}