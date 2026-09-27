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
    this.localPlayerId = 'p_' + Math.random().toString(36).substring(2, 9);
    this.localPlayerName = 'Oyuncu';
    this.mySeatIndex = 0;
    this.startingLives = 2;
    this.isGameRunning = false;

    // 4 Room Staging Slots
    this.roomSlots = [
      { seat: 0, type: 'HOST', id: this.localPlayerId, name: 'Masa Sahibi', isReady: true },
      { seat: 1, type: 'EMPTY', id: null, name: 'Boş Koltuk', botType: null },
      { seat: 2, type: 'BOT', id: 'bot_2', name: 'Bot Zeynep (Analist)', botType: 'ANALYST' },
      { seat: 3, type: 'BOT', id: 'bot_3', name: 'Bot Mert (Dengesiz)', botType: 'WILDCARD' },
    ];

    // Global free Google and Twilio STUN servers for WebRTC traversal
    this.iceConfig = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' }
      ]
    };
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

      // Clean 4-digit code (e.g., 7824 or user code)
      const rawCode = customCode ? customCode.trim().toUpperCase() : String(Math.floor(1000 + Math.random() * 9000));
      this.displayRoomCode = rawCode;
      this.peerRoomId = `ld_bluff_${rawCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;

      // Initialize room slots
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

      this.peer.on('error', (err) => {
        let userMsg = err.message;
        if (err.type === 'unavailable-id') {
          userMsg = 'Bu oda kodu şu anda kullanımda. Lütfen başka bir kod deneyin veya rastgele oda açın.';
        }
        if (this.onStatus) this.onStatus({ status: 'ERROR', error: userMsg });
        reject(new Error(userMsg));
      });
    });
  }

  // Handle incoming connection from a friend
  handleIncomingClient(conn) {
    conn.on('open', () => {
      this.connections.set(conn.peer, conn);

      conn.on('data', (data) => {
        this.handleClientMessage(conn.peer, data);
      });

      conn.on('close', () => {
        const seat = this.peerSeatMap.get(conn.peer);
        this.connections.delete(conn.peer);
        this.peerSeatMap.delete(conn.peer);

        if (seat !== undefined && this.roomSlots[seat]) {
          const playerName = this.roomSlots[seat].name;
          if (!this.isGameRunning) {
            // Revert slot to EMPTY in lobby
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
            // Replace with bot in active game so round never gets stuck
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
    });
  }

  // Join an existing room as Client
  joinRoom(targetRoomCode, playerName = 'Misafir') {
    return new Promise((resolve, reject) => {
      this.isHost = false;
      this.isGameRunning = false;
      this.localPlayerName = playerName || 'Misafir';
      const cleanCode = targetRoomCode.trim().toUpperCase();
      this.displayRoomCode = cleanCode;
      this.peerRoomId = `ld_bluff_${cleanCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;

      if (this.peer) this.peer.destroy();

      this.peer = new Peer({
        debug: 1,
        config: this.iceConfig,
      });

      this.peer.on('open', () => {
        const conn = this.peer.connect(this.peerRoomId, {
          reliable: true,
        });

        this.hostConnection = conn;

        conn.on('open', () => {
          conn.send({
            type: 'JOIN_REQUEST',
            playerId: this.localPlayerId,
            playerName: this.localPlayerName,
          });
        });

        conn.on('data', (data) => {
          this.handleHostMessage(data);
        });

        conn.on('close', () => {
          if (this.onStatus) this.onStatus({ status: 'HOST_DISCONNECTED', message: 'Masa sahibi odadan ayrıldı veya bağlantı koptu.' });
        });

        conn.on('error', (err) => {
          reject(err);
        });

        // Timeout fallback if host doesn't respond
        setTimeout(() => {
          if (!this.mySeatIndex && !this.isGameRunning && (!this.roomSlots || this.roomSlots.length === 0)) {
            // Still waiting
          }
        }, 8000);

        resolve(cleanCode);
      });

      this.peer.on('error', (err) => {
        let msg = err.message;
        if (err.type === 'peer-unavailable') {
          msg = `Oda bulunamadı (${cleanCode}). Oda kodunu doğru girdiğinizden emin olun.`;
        }
        if (this.onStatus) this.onStatus({ status: 'ERROR', error: msg });
        reject(new Error(msg));
      });
    });
  }

  // Host handling message from a client
  handleClientMessage(peerId, msg) {
    if (!msg || !msg.type) return;

    if (msg.type === 'JOIN_REQUEST') {
      // Find open seat: prioritize EMPTY slots, then BOT slots (except seat 0)
      let openSeat = this.roomSlots.findIndex((s, idx) => idx > 0 && s.type === 'EMPTY');
      if (openSeat === -1) {
        openSeat = this.roomSlots.findIndex((s, idx) => idx > 0 && s.type === 'BOT');
      }

      const conn = this.connections.get(peerId);

      if (openSeat === -1) {
        // Room is full
        if (conn) {
          conn.send({ type: 'JOIN_REJECTED', reason: 'Oda dolu (Maksimum 4 oyuncu).' });
        }
        return;
      }

      // Assign seat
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

      // Sync updated lobby with all connected clients
      this.broadcastLobbyUpdate();

      // Notify local host UI
      if (this.onStatus) {
        this.onStatus({
          status: 'LOBBY_UPDATE',
          roomSlots: this.roomSlots,
          startingLives: this.startingLives,
          message: `${msg.playerName} odaya katıldı! (${openSeat + 1}. Koltuk)`,
        });
      }
    } else if (msg.type === 'CLIENT_ACTION') {
      // Execute game action on Host authoritative engine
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

  // Client handling message from Host
  handleHostMessage(msg) {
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
      this.startingLives = msg.startingLives || 2;
      if (this.onStatus) {
        this.onStatus({
          status: 'GAME_STARTED',
          playerList: msg.playerList,
          startingLives: this.startingLives,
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

  // Host: add a bot to a specific seat slot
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

  // Host: remove a bot or clear a slot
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

  // Host: set starting lives (1 vs 2)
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

  // Host: broadcast current staging room state to all peers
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

  // Host: start the game with the current slots
  startGame() {
    if (!this.isHost) return null;

    // Fill any empty slots with default bots so all 4 seats are full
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
    }));

    this.isGameRunning = true;
    // Block broadcastState during init so engine.notifyState
    // doesn't send STATE_UPDATE before GAME_STARTED reaches clients
    this._suppressBroadcast = true;
    this.engine.startNewGame(playerList, this.startingLives);
    this._suppressBroadcast = false;

    // Broadcast GAME_STARTED with synchronized players and starting lives
    this.connections.forEach((conn) => {
      if (conn.open) {
        const seat = this.peerSeatMap.get(conn.peer);
        conn.send({
          type: 'GAME_STARTED',
          playerList: playerList,
          startingLives: this.startingLives,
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
    // Suppress during game initialization to prevent race with GAME_STARTED
    if (this._suppressBroadcast) return;

    // CRITICAL: Only pass safe event-specific keys to serializeState.
    // Do NOT pass raw engine data (players, currentTurnIndex, etc.) — those
    // would override the hand-hiding serialization and expose all cards.
    const safeExtra = {};
    if (extraData.challengeResult) safeExtra.challengeResult = extraData.challengeResult;
    if (extraData.rouletteResult) safeExtra.rouletteResult = extraData.rouletteResult;
    if (extraData.isNewRound) safeExtra.isNewRound = extraData.isNewRound;

    this.connections.forEach((conn) => {
      if (conn.open) {
        const seat = this.peerSeatMap.get(conn.peer);
        conn.send({
          type: 'STATE_UPDATE',
          state: this.serializeState(seat, safeExtra),
        });
      }
    });
  }

  // Send an action to host (if client) or execute directly (if host or solo)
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
    return {
      players: this.engine.players.map(p => ({
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        seat: p.seat,
        cardCount: p.hand ? p.hand.length : 0,
        // Hand cards are strictly secret: only the owner receives their own card array
        hand: p.seat === forSeatIndex ? p.hand : [],
        lives: p.lives,
        isDead: p.isDead,
      })),
      currentTurnIndex: this.engine.currentTurnIndex,
      tableTarget: this.engine.tableTarget,
      centerPotCount: this.engine.centerPot.reduce((acc, p) => acc + p.cards.length, 0),
      lastAction: this.engine.lastPlayedAction,
      chamberOdds: this.engine.getChamberOdds(),
      shotsFired: this.engine.shotsFired,
      phase: this.engine.phase,
      pendingShooterIndex: this.engine.pendingShooterIndex,
      startingLives: this.engine.startingLives || this.startingLives || 2,
      ...extraData,
    };
  }

  leaveRoom() {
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
