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
    this.selectedGameMode = 'CLASSIC';
    this.selectedBulletCount = 1;
    this.isGameRunning = false;
    this._manualLeave = false;
    this._isReconnecting = false;
    this._reconnectAttempts = 0;
    this._heartbeatInterval = null;
    this._clientHeartbeatInterval = null;
    this._lastHostPing = 0;
    this._joinResolve = null;
    this._joinReject = null;

    // Room Staging Slots (Starts empty until room is created as host or joined as guest)
    this.roomSlots = [];
    this.onConnectionProgress = null;

    // High-performance clean ICE config: Verified Google STUN + Cloudflare STUN
    // Note: Do NOT set iceCandidatePoolSize > 0 on Safari/iOS WebKit due to known WebKit candidate freeze bugs
    this.iceConfig = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
        { urls: 'stun:stun.freeswitch.org:3478' },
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
      this._manualLeave = false;
      this.localPlayerName = playerName || 'Masa Sahibi';
      this.mySeatIndex = 0;
      this.startingLives = startingLives || 2;
      this.connections.clear();
      this.peerSeatMap.clear();

      this.stopHostHeartbeat();
      this.stopClientHeartbeat();

      const rawCode = customCode ? customCode.trim().toUpperCase() : String(Math.floor(1000 + Math.random() * 9000));
      this.displayRoomCode = rawCode;
      this.peerRoomId = `ld_bluff_${rawCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;

      this.roomSlots = [
        { seat: 0, type: 'HOST', id: this.localPlayerId, name: this.localPlayerName, isReady: true, isOnline: true },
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
        this.startHostHeartbeat();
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
        console.log('[P2P] Host received incoming connection from peer:', conn.peer);
        this.handleIncomingClient(conn);

        // Reverse connection: Host connects back to Client (Bidirectional Hole Punching)
        // This punches through Windows Defender Firewall and Symmetric NAT!
        if (conn.peer) {
          this.attemptReverseHolePunch(conn.peer);
        }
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
        if (this.onStatus) this.onStatus({ status: 'ERROR', error: userMsg, message: userMsg });
        reject(new Error(userMsg));
      });
    });
  }

  // Reverse hole punch connection to penetrate Windows Firewall & NAT
  attemptReverseHolePunch(clientPeerId) {
    if (!clientPeerId) return;
    setTimeout(() => {
      const activeConn = this.connections.get(clientPeerId);
      if (activeConn && activeConn.open) {
        return;
      }
      console.log('[P2P] Host initiating reverse punch-hole connection to client:', clientPeerId);
      try {
        const reverseConn = this.peer.connect(clientPeerId, { reliable: true });
        this.handleIncomingClient(reverseConn);
      } catch (e) {
        console.warn('[P2P] Reverse connect error:', e);
      }
    }, 150);
  }

  // Handle incoming connection from a friend
  handleIncomingClient(conn) {
    if (!conn) return;

    conn.on('open', () => {
      conn._lastPong = Date.now();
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
            // Grace period: Don't immediately wipe out the slot!
            // Give 14 seconds for transient mobile reconnects
            this.roomSlots[seat].isOnline = false;
            if (this.roomSlots[seat].disconnectTimer) {
              clearTimeout(this.roomSlots[seat].disconnectTimer);
            }
            this.roomSlots[seat].disconnectTimer = setTimeout(() => {
              if (this.roomSlots[seat] && !this.roomSlots[seat].isOnline) {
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
              }
            }, 14000);

            this.broadcastLobbyUpdate();
            if (this.onStatus) {
              this.onStatus({
                status: 'LOBBY_UPDATE',
                roomSlots: this.roomSlots,
                startingLives: this.startingLives,
                message: `${playerName} bağlantısı koptu (yeniden bağlanması bekleniyor)...`,
              });
            }
          } else {
            if (this.engine && this.engine.players && this.engine.players[seat]) {
              const p = this.engine.players[seat];
              p.isBot = true;
              p.botType = 'BALANCED';
              p.name = `${playerName || p.name} (Bot Devraldı)`;
              this.broadcastState();
            }
          }
        }
      });

      conn.on('error', (err) => {
        console.warn('[P2P] Incoming connection error from peer:', conn.peer, err);
      });
    });
  }

  // Join an existing room as Client
  joinRoom(targetRoomCode, playerName = 'Misafir') {
    return new Promise((resolve, reject) => {
      this.isHost = false;
      this.isGameRunning = false;
      this.localPlayerName = (playerName || 'Misafir').trim();
      const cleanCode = targetRoomCode.trim().toUpperCase();
      this.displayRoomCode = cleanCode;
      this.peerRoomId = `ld_bluff_${cleanCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;
      this.roomSlots = []; // Clean state until host sends actual slots

      this.stopHostHeartbeat();
      this.stopClientHeartbeat();

      let isSettled = false;
      let timeoutId = null;
      let currentPhase = 'INIT';
      let stepStatus = `[1/3] PeerJS sinyal sunucusu aranıyor (0.peerjs.com)...`;

      const updateProgress = (phase, details) => {
        currentPhase = phase;
        stepStatus = details;
        if (this.onConnectionProgress) {
          this.onConnectionProgress({ phase, details, roomCode: cleanCode });
        }
      };

      updateProgress('INIT', stepStatus);

      const cleanup = () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
      };

      const safeResolve = (val) => {
        if (isSettled) return;
        isSettled = true;
        cleanup();
        resolve(val);
      };

      const safeReject = (err) => {
        if (isSettled) return;
        isSettled = true;
        cleanup();
        reject(err);
      };

      // 14-second timeout to find host and get accepted
      timeoutId = setTimeout(() => {
        let iceState = 'Bilinmiyor';
        let pcState = 'Bilinmiyor';
        let myId = this.peer ? this.peer.id : 'Yok';
        let peerOpen = this.peer && !this.peer.disconnected && !this.peer.destroyed;
        if (this.hostConnection && this.hostConnection.peerConnection) {
          iceState = this.hostConnection.peerConnection.iceConnectionState || 'Bilinmiyor';
          pcState = this.hostConnection.peerConnection.connectionState || 'Bilinmiyor';
        }
        const isIPad = navigator.userAgent.includes('iPad') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const timeoutDetail =
          `⏱️ ZAMAN AŞIMI (14sn): Masa (#${cleanCode}) ile bağlantı kurulamadı!\n\n` +
          `TEŞHİS BİLGİLERİ:\n` +
          `• Son İşlem Aşaması: ${stepStatus}\n` +
          `• Yerel İstemci PeerID: ${myId}\n` +
          `• Sinyal Sunucusu Durumu: ${peerOpen ? 'BAĞLI (0.peerjs.com OK)' : 'KOPUK'}\n` +
          `• Hedef Masa PeerID: ${this.peerRoomId}\n` +
          `• WebRTC ICE Durumu: ${iceState}\n` +
          `• WebRTC Bağlantı Durumu: ${pcState}\n` +
          `• Cihaz / Tarayıcı: ${isIPad ? 'Apple iPad / iPadOS' : navigator.userAgent}\n\n` +
          `OLASI NEDENLER VE ÇÖZÜM:\n` +
          `1. PC'de masa sahibi oyunu başlatmamış veya odadan çıkmış olabilir.\n` +
          `2. PC'de Windows Firewall veya ağ kuralları WebRTC UDP paketlerini engelliyor olabilir.\n` +
          `3. Lütfen bu metni 'HATAYI KOPYALA' butonu ile kopyalayıp bize iletin.`;
        safeReject(new Error(timeoutDetail));
      }, 14000);

      this._joinResolve = safeResolve;
      this._joinReject = safeReject;

      if (this.peer) {
        try { this.peer.destroy(); } catch (e) {}
      }

      this.peer = new Peer({
        debug: 1,
        config: this.iceConfig,
      });

      // Listen for reverse connection from Host (Bidirectional Hole Punching)
      this.peer.on('connection', (incomingHostConn) => {
        console.log('[P2P] Client received reverse connection from host:', incomingHostConn.peer);
        this.setupClientHostConnection(incomingHostConn, cleanCode);
      });

      this.peer.on('open', (myPeerId) => {
        updateProgress('CONNECTING', `[2/3] Sinyal sunucusuna bağlanıldı. Masa (#${cleanCode}) aranıyor...`);
        console.log('[P2P] Client peer opened with ID:', myPeerId, 'connecting to host:', this.peerRoomId);

        // Connect directly using modern WebRTC data channel with reliable delivery
        const conn = this.peer.connect(this.peerRoomId, {
          reliable: true,
        });
        this.hostConnection = conn;
        this.setupClientHostConnection(conn, cleanCode);
      });

      this.peer.on('error', (err) => {
        console.warn('[P2P] Client peer error:', err);
        const errType = err.type || 'UNKNOWN';
        let detail = err.message || '';
        let msg = '';

        if (errType === 'peer-unavailable') {
          msg = `Masa Bulunamadı (#${cleanCode})!\n\n` +
            `• Sebep: Masa sahibi (Host) bu kodla henüz bir oda başlatmamış veya odadan çıkmış olabilir.\n` +
            `• Aranan Oda ID: ${this.peerRoomId}\n` +
            `• Kontrol: PC ekranında Oda Kodunun (#${cleanCode}) olduğunu ve PC'nin bekleme odasında açık durduğunu teyit edin.`;
        } else if (errType === 'network') {
          msg = `Ağ Bağlantı Hatası!\n\n` +
            `• Sebep: Cihazınız PeerJS sinyal sunucusuna (0.peerjs.com) ulaşamadı.\n` +
            `• Detay: ${detail}\n` +
            `• Çözüm: Cihazın Wi-Fi veya internet bağlantısını kontrol edin.`;
        } else if (errType === 'server-error') {
          msg = `Sinyal Sunucusu Hatası (${errType})!\n\n` +
            `• Sinyal sunucusu geçici olarak yanıt vermedi: ${detail}`;
        } else if (errType === 'socket-error' || errType === 'socket-closed') {
          msg = `WebSocket Hatası (${errType})!\n\n` +
            `• Sinyal sunucusu ile WebSocket soketi koptu: ${detail}`;
        } else if (errType === 'webrtc') {
          msg = `WebRTC Protokol Hatası!\n\n` +
            `• Tarayıcı WebRTC bağlantısını oluşturamadı: ${detail}`;
        } else {
          msg = `Bağlantı Hatası [${errType}]:\n${detail || err.message}`;
        }

        if (this.onStatus) this.onStatus({ status: 'ERROR', error: msg, message: msg });
        safeReject(new Error(msg));
      });
    });
  }

  // Setup communication channel with Host (handles both direct & reverse punch connections)
  setupClientHostConnection(conn, cleanCode) {
    if (!conn) return;

    if (conn.peerConnection) {
      const pc = conn.peerConnection;
      pc.addEventListener('iceconnectionstatechange', () => {
        console.log('[P2P] ICE State Changed on channel:', conn.peer, pc.iceConnectionState);
        if (this.onConnectionProgress) {
          this.onConnectionProgress({
            phase: 'ICE',
            state: pc.iceConnectionState,
            details: `[2/3] WebRTC ICE Durumu: ${pc.iceConnectionState}`,
            roomCode: cleanCode,
          });
        }
      });
      pc.addEventListener('connectionstatechange', () => {
        console.log('[P2P] Connection State Changed on channel:', conn.peer, pc.connectionState);
      });
    }

    conn.on('open', () => {
      console.log('[P2P] WebRTC connection established with host via channel:', conn.peer);
      this.hostConnection = conn;
      this.stopClientHeartbeat();
      this.startClientHeartbeat();

      if (this.onConnectionProgress) {
        this.onConnectionProgress({
          phase: 'NEGOTIATED',
          details: `[3/3] Masa ile WebRTC veri kanalı açıldı. Katılım onayı bekleniyor...`,
          roomCode: cleanCode,
        });
      }

      console.log('[P2P] Sending JOIN_REQUEST to host...');
      try {
        conn.send({
          type: 'JOIN_REQUEST',
          playerId: this.localPlayerId,
          playerName: this.localPlayerName,
        });
      } catch (e) {
        console.warn('[P2P] Error sending JOIN_REQUEST:', e);
      }
    });

    conn.on('data', (data) => {
      this.handleHostMessage(data);
    });

    conn.on('close', () => {
      console.log('[P2P] Host connection closed:', conn.peer);
      if (this.hostConnection === conn) {
        this.stopClientHeartbeat();
        if (!this._isReconnecting && !this._manualLeave) {
          this.attemptHostReconnect();
        }
      }
    });

    conn.on('error', (err) => {
      console.warn('[P2P] Host channel error:', err);
    });
  }

  handleClientMessage(peerId, msg) {
    if (typeof msg === 'string') {
      try { msg = JSON.parse(msg); } catch (e) { }
    }
    if (!msg || !msg.type) return;

    // Heartbeat PING / PONG handling to prevent mobile timeouts
    if (msg.type === 'PING') {
      const conn = this.connections.get(peerId);
      if (conn && conn.open) {
        try { conn.send({ type: 'PONG', timestamp: msg.timestamp }); } catch (e) {}
      }
      return;
    }
    if (msg.type === 'PONG') {
      const conn = this.connections.get(peerId);
      if (conn) conn._lastPong = Date.now();
      return;
    }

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
          if (this.roomSlots[existingSeat].disconnectTimer) {
            clearTimeout(this.roomSlots[existingSeat].disconnectTimer);
            this.roomSlots[existingSeat].disconnectTimer = null;
          }
          this.roomSlots[existingSeat].peerId = peerId;
          this.roomSlots[existingSeat].type = 'PLAYER';
          this.roomSlots[existingSeat].isOnline = true;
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
            gameMode: this.selectedGameMode,
            bulletCount: this.selectedBulletCount,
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
        isOnline: true,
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
          gameMode: this.selectedGameMode,
          bulletCount: this.selectedBulletCount,
          isReconnection: false,
          isGameRunning: this.isGameRunning,
        });

        // CRITICAL FOR 4TH PLAYER / ANDROID: If game is running, take over bot slot and sync state!
        if (this.isGameRunning) {
          if (this.engine && this.engine.players && this.engine.players[openSeat]) {
            const p = this.engine.players[openSeat];
            p.id = msg.playerId;
            p.name = msg.playerName;
            p.isBot = false;
            p.botType = null;
          }

          conn.send({
            type: 'GAME_STARTED',
            seatIndex: openSeat,
            startingLives: this.startingLives,
            state: this.serializeState(openSeat),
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
          seatIndex: openSeat,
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
      } else if (actionType === 'PASS') {
        this.engine.passTurn(payload.seatIndex);
      } else if (actionType === 'BID') {
        this.engine.submitBid(payload.seatIndex, payload.rank);
      } else if (actionType === 'BURN_CARD') {
        this.engine.burnCard(payload.seatIndex, payload.cardId);
      } else if (actionType === 'RETRACT') {
        this.engine.retractLastPlay(payload.seatIndex);
      } else if (actionType === 'USE_KOZ') {
        this.engine.useKoz(payload.seatIndex, payload.kozType);
      } else if (actionType === 'USE_TOKEN') {
        this.engine.useSafeToken(payload.seatIndex);
      }
      this.broadcastState();
    }
  }

  handleHostMessage(msg) {
    if (typeof msg === 'string') {
      try { msg = JSON.parse(msg); } catch (e) { }
    }
    if (!msg || !msg.type) return;

    // Heartbeat PING / PONG handling on Client
    if (msg.type === 'PING') {
      if (this.hostConnection && this.hostConnection.open) {
        try { this.hostConnection.send({ type: 'PONG', timestamp: msg.timestamp }); } catch (e) {}
      }
      this._lastHostPing = Date.now();
      return;
    }
    if (msg.type === 'PONG') {
      this._lastHostPing = Date.now();
      return;
    }

    if (msg.type === 'JOIN_ACCEPTED') {
      this.mySeatIndex = msg.seatIndex;
      this.displayRoomCode = msg.roomCode;
      this.roomSlots = msg.roomSlots || [];
      this.startingLives = msg.startingLives || 2;
      if (msg.gameMode) this.selectedGameMode = msg.gameMode;
      if (msg.bulletCount !== undefined) this.selectedBulletCount = msg.bulletCount;
      this.startClientHeartbeat();

      if (this._joinResolve) {
        this._joinResolve(this.displayRoomCode);
        this._joinResolve = null;
        this._joinReject = null;
      }

      if (this.onStatus) {
        this.onStatus({
          status: 'LOBBY_JOINED',
          seatIndex: this.mySeatIndex,
          roomCode: this.displayRoomCode,
          roomSlots: this.roomSlots,
          startingLives: this.startingLives,
          gameMode: this.selectedGameMode,
          bulletCount: this.selectedBulletCount,
        });
      }
    } else if (msg.type === 'JOIN_REJECTED') {
      const reason = msg.reason || 'Odaya katılım reddedildi.';
      if (this._joinReject) {
        this._joinReject(new Error(reason));
        this._joinResolve = null;
        this._joinReject = null;
      }
      if (this.onStatus) {
        this.onStatus({ status: 'ERROR', error: reason, message: reason });
      }
    } else if (msg.type === 'LOBBY_UPDATE') {
      this.roomSlots = msg.roomSlots || this.roomSlots;
      this.startingLives = msg.startingLives || this.startingLives;
      if (msg.gameMode) this.selectedGameMode = msg.gameMode;
      if (msg.bulletCount !== undefined) this.selectedBulletCount = msg.bulletCount;
      if (this.onStatus) {
        this.onStatus({
          status: 'LOBBY_UPDATE',
          roomSlots: this.roomSlots,
          startingLives: this.startingLives,
          gameMode: this.selectedGameMode,
          bulletCount: this.selectedBulletCount,
        });
      }
    } else if (msg.type === 'GAME_STARTED') {
      this.isGameRunning = true;
      if (msg.seatIndex !== undefined) {
        this.mySeatIndex = msg.seatIndex;
      }
      this.startingLives = msg.startingLives || 2;
      if (msg.gameMode) this.selectedGameMode = msg.gameMode;
      if (msg.bulletCount !== undefined) this.selectedBulletCount = msg.bulletCount;

      if (this._joinResolve) {
        this._joinResolve(this.displayRoomCode);
        this._joinResolve = null;
        this._joinReject = null;
      }

      if (this.onStatus) {
        this.onStatus({
          status: 'GAME_STARTED',
          playerList: msg.playerList,
          startingLives: this.startingLives,
          gameMode: this.selectedGameMode,
          bulletCount: this.selectedBulletCount,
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
    } else if (msg.type === 'RETURN_TO_STAGING') {
      this.isGameRunning = false;
      if (this.engine) {
        this.engine.phase = 'LOBBY';
      }
      this.roomSlots = msg.roomSlots || this.roomSlots;
      this.startingLives = msg.startingLives || this.startingLives;
      if (this.onStatus) {
        this.onStatus({
          status: 'RETURN_TO_STAGING',
          roomCode: this.displayRoomCode,
          roomSlots: this.roomSlots,
          startingLives: this.startingLives,
        });
      }
    }
  }

  startHostHeartbeat() {
    this.stopHostHeartbeat();
    this._heartbeatInterval = setInterval(() => {
      if (!this.isHost) return;
      const now = Date.now();
      this.connections.forEach((conn, peerId) => {
        if (conn && conn.open) {
          try {
            conn.send({ type: 'PING', timestamp: now });
          } catch (e) {
            console.warn('[P2P] PING send failed to:', peerId);
          }
        }
      });
    }, 3000);
  }

  stopHostHeartbeat() {
    if (this._heartbeatInterval) {
      clearInterval(this._heartbeatInterval);
      this._heartbeatInterval = null;
    }
  }

  startClientHeartbeat() {
    this.stopClientHeartbeat();
    this._lastHostPing = Date.now();
    this._clientHeartbeatInterval = setInterval(() => {
      if (this.isHost || !this.hostConnection) return;
      if (this.hostConnection.open) {
        try {
          this.hostConnection.send({ type: 'PING', timestamp: Date.now() });
        } catch (e) {}
      }

      // Check if host has gone completely silent for > 15s
      const silentTime = Date.now() - (this._lastHostPing || 0);
      if (silentTime > 15000 && !this._isReconnecting && !this._manualLeave) {
        console.warn(`[P2P] Host silent for ${Math.round(silentTime / 1000)}s, attempting reconnect...`);
        this.attemptHostReconnect();
      }
    }, 3500);
  }

  stopClientHeartbeat() {
    if (this._clientHeartbeatInterval) {
      clearInterval(this._clientHeartbeatInterval);
      this._clientHeartbeatInterval = null;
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
        gameMode: this.selectedGameMode,
      });
    }
  }

  setGameMode(mode) {
    if (!this.isHost) return;
    this.selectedGameMode = (mode === 'GAMBIT') ? 'GAMBIT' : 'CLASSIC';
    this.broadcastLobbyUpdate();
    if (this.onStatus) {
      this.onStatus({
        status: 'LOBBY_UPDATE',
        roomSlots: this.roomSlots,
        startingLives: this.startingLives,
        gameMode: this.selectedGameMode,
        bulletCount: this.selectedBulletCount,
      });
    }
  }

  setBulletCount(count) {
    if (!this.isHost) return;
    this.selectedBulletCount = Math.max(1, Math.min(6, Number(count) || 1));
    this.broadcastLobbyUpdate();
    if (this.onStatus) {
      this.onStatus({
        status: 'LOBBY_UPDATE',
        roomSlots: this.roomSlots,
        startingLives: this.startingLives,
        gameMode: this.selectedGameMode,
        bulletCount: this.selectedBulletCount,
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
          gameMode: this.selectedGameMode,
          bulletCount: this.selectedBulletCount,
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
    this.engine.startNewGame(playerList, this.startingLives, this.selectedGameMode, this.selectedBulletCount);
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
          gameMode: this.selectedGameMode,
          bulletCount: this.selectedBulletCount,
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
        gameMode: this.selectedGameMode,
        bulletCount: this.selectedBulletCount,
        state: this.serializeState(this.mySeatIndex, { isNewRound: true }),
      });
    }

    return playerList;
  }

  // Return all connected peers and host back to the staging room lobby
  returnToStaging() {
    if (!this.isHost) return;
    this.isGameRunning = false;

    if (this.engine) {
      this.engine.phase = 'LOBBY';
      this.engine.centerPot = [];
      this.engine.lastPlayedAction = null;
      this.engine.pendingShooterIndex = null;
    }

    this.connections.forEach((conn) => {
      if (conn.open) {
        try {
          conn.send({
            type: 'RETURN_TO_STAGING',
            roomCode: this.displayRoomCode,
            roomSlots: this.roomSlots,
            startingLives: this.startingLives,
          });
        } catch (e) {
          console.warn('[P2P] Error sending RETURN_TO_STAGING:', e);
        }
      }
    });

    if (this.onStatus) {
      this.onStatus({
        status: 'RETURN_TO_STAGING',
        roomCode: this.displayRoomCode,
        roomSlots: this.roomSlots,
        startingLives: this.startingLives,
      });
    }
  }

  // Host broadcasts current authoritative state to all peers
  broadcastState(extraData = {}) {
    if (!this.isHost) return;
    if (this._suppressBroadcast) return;

    const safeExtra = {};
    if (extraData.challengeResult) safeExtra.challengeResult = extraData.challengeResult;
    if (extraData.rouletteResult) safeExtra.rouletteResult = extraData.rouletteResult;
    if (extraData.isNewRound) safeExtra.isNewRound = extraData.isNewRound;

    // Host optimization: Cache serialized seat states to avoid redundant CPU deep-clones
    const seatStateCache = new Map();

    if (this.connections && this.connections.size > 0) {
      this.connections.forEach((conn) => {
        if (conn.open) {
          let seat = this.peerSeatMap.get(conn.peer);
          if (seat === undefined) {
            const slot = this.roomSlots.find((s) => s.peerId === conn.peer);
            if (slot) {
              seat = slot.seat;
              this.peerSeatMap.set(conn.peer, seat);
            }
          }
          if (seat === undefined) {
            const playerSlot = this.roomSlots.find((s) => s.type === 'PLAYER' && s.seat !== 0);
            seat = playerSlot ? playerSlot.seat : 1;
          }

          let state = seatStateCache.get(seat);
          if (!state) {
            state = this.serializeState(seat, safeExtra);
            seatStateCache.set(seat, state);
          }

          conn.send({
            type: 'STATE_UPDATE',
            state: state,
          });
        }
      });
    }

    // Host'un kendi yerel ekranını da senkronize et
    if (this.onStatus) {
      this._suppressBroadcast = true;
      try {
        let hostState = seatStateCache.get(this.mySeatIndex);
        if (!hostState) {
          hostState = this.serializeState(this.mySeatIndex, safeExtra);
        }
        this.onStatus({
          status: 'STATE_UPDATE',
          state: hostState,
        });
      } finally {
        this._suppressBroadcast = false;
      }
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
      } else if (actionType === 'PASS') {
        this.engine.passTurn(payload.seatIndex);
      } else if (actionType === 'BID') {
        this.engine.submitBid(payload.seatIndex, payload.rank);
      } else if (actionType === 'BURN_CARD') {
        this.engine.burnCard(payload.seatIndex, payload.cardId);
      } else if (actionType === 'RETRACT') {
        this.engine.retractLastPlay(payload.seatIndex);
      } else if (actionType === 'USE_KOZ') {
        this.engine.useKoz(payload.seatIndex, payload.kozType);
      } else if (actionType === 'USE_TOKEN') {
        this.engine.useSafeToken(payload.seatIndex);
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
      gameMode: this.engine.gameMode || this.selectedGameMode || 'CLASSIC',
      bulletCount: this.engine.bulletCount || this.selectedBulletCount || 1,
      gambit: typeof this.engine.getGambitState === 'function' ? this.engine.getGambitState() : null,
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
    this.stopHostHeartbeat();
    this.stopClientHeartbeat();
    if (this.hostConnection) {
      try {
        this.hostConnection.close();
      } catch (e) {}
      this.hostConnection = null;
    }
    this.connections.forEach((conn) => {
      try { conn.close(); } catch (e) {}
    });
    this.connections.clear();
    this.peerSeatMap.clear();
    if (this.peer) {
      try { this.peer.destroy(); } catch (e) {}
      this.peer = null;
    }
    this.isHost = false;
    this.isGameRunning = false;
    this.displayRoomCode = null;
  }
}