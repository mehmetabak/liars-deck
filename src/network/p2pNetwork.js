// Serverless Ultra-Low-Latency P2P WebRTC Network (PeerJS)
// Optimized for Vercel, iPads (Safari/iPadOS), Android Chrome, and PC browsers
import { Peer } from 'peerjs';

// Verified low-latency STUN + PeerJS Official TURN (UDP + TCP fallback for Windows Firewall & Android CGNAT)
// Note: Do NOT set iceCandidatePoolSize > 0 on Safari/iOS WebKit due to known WebKit candidate freeze bugs
const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  {
    urls: [
      'turn:eu-0.turn.peerjs.com:3478',
      'turn:eu-0.turn.peerjs.com:3478?transport=tcp',
      'turn:us-0.turn.peerjs.com:3478',
      'turn:us-0.turn.peerjs.com:3478?transport=tcp',
    ],
    username: 'peerjs',
    credential: 'peerjsp',
  },
];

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
    this._reconnectTimer = null;
    this._heartbeatInterval = null;
    this._clientHeartbeatInterval = null;
    this._iceDisconnectTimer = null;
    this._lastHostActivity = 0;
    this._joinResolve = null;
    this._joinReject = null;
    this._peerSessionId = 0; // Monotonic guard against stale Peer/Conn events

    // Room Staging Slots (Starts empty until room is created as host or joined as guest)
    this.roomSlots = [];
    this.onConnectionProgress = null;

    // ICE/TURN config cache (supports optional Metered.ca / custom TURN API)
    this._cachedIceServers = null;
    this._cachedIceTimestamp = 0;
    this.iceConfig = {
      iceServers: DEFAULT_ICE_SERVERS,
      sdpSemantics: 'unified-plan',
    };

    // Mobile/iPad Safari & Android tab visibility + network online recovery
    this._bindLifecycleListeners();
  }

  _bindLifecycleListeners() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    this._onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        this._handleAppResume('visibilitychange');
      }
    };
    this._onNetworkOnline = () => {
      this._handleAppResume('online');
    };

    document.addEventListener('visibilitychange', this._onVisibilityChange);
    window.addEventListener('online', this._onNetworkOnline);
  }

  _handleAppResume(reason) {
    if (this._manualLeave) return;

    // Reconnect PeerJS signaling socket if it dropped while iPad/Android was asleep
    if (this.peer && this.peer.disconnected && !this.peer.destroyed) {
      console.log(`[P2P] App resumed (${reason}) - reconnecting signaling socket...`);
      try {
        this.peer.reconnect();
      } catch (e) {
        console.warn('[P2P] Signaling reconnect error on resume:', e);
      }
    }

    // Client health check on wake-up
    if (!this.isHost && this.displayRoomCode && !this._isReconnecting) {
      const conn = this.hostConnection;
      const pc = conn && conn.peerConnection;
      const iceBroken = pc && (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed');
      if (!conn || !conn.open || iceBroken) {
        console.log(`[P2P] Client connection lost while sleeping (${reason}) - reconnecting...`);
        this.attemptHostReconnect();
      } else {
        // Send immediate PING to confirm live path with Host
        try {
          conn.send({ type: 'PING', timestamp: Date.now() });
        } catch (e) {
          this.attemptHostReconnect();
        }
      }
    }
  }

  // Extract clean room code whether user types "7369", "#7369", " 7369 ", or pastes full "?room=7369" invite URL
  static normalizeRoomCode(raw) {
    if (!raw) return '';
    let str = String(raw).trim();
    const urlMatch = str.match(/[?&]room=([a-zA-Z0-9_-]+)/i);
    if (urlMatch && urlMatch[1]) {
      str = urlMatch[1];
    }
    str = str.replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
    return str;
  }

  // Build ICE config, optionally merging live TURN credentials from Metered.ca / custom API
  async resolveIceConfig() {
    const now = Date.now();
    if (this._cachedIceServers && now - this._cachedIceTimestamp < 10 * 60 * 1000) {
      return {
        iceServers: this._cachedIceServers,
        sdpSemantics: 'unified-plan',
      };
    }

    let customTurnUrl = '';
    try {
      customTurnUrl = (import.meta.env && import.meta.env.VITE_METERED_TURN_URL) || '';
    } catch (e) {}
    if (!customTurnUrl && typeof localStorage !== 'undefined') {
      try {
        customTurnUrl = (localStorage.getItem('liars_deck_turn_api_url') || '').trim();
      } catch (e) {}
    }

    const merged = [...DEFAULT_ICE_SERVERS];

    // Support direct static TURN env vars if provided (VITE_TURN_URL, VITE_TURN_USERNAME, VITE_TURN_CREDENTIAL)
    try {
      const envTurn = import.meta.env && import.meta.env.VITE_TURN_URL;
      if (envTurn) {
        merged.unshift({
          urls: envTurn.split(',').map((u) => u.trim()).filter(Boolean),
          username: import.meta.env.VITE_TURN_USERNAME || '',
          credential: import.meta.env.VITE_TURN_CREDENTIAL || '',
        });
      }
    } catch (e) {}

    // Support Metered.ca or compatible JSON array TURN credentials endpoint (short 3s timeout)
    if (customTurnUrl && typeof fetch === 'function') {
      try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;
        const res = await fetch(customTurnUrl, controller ? { signal: controller.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (res.ok) {
          const dynamicServers = await res.json();
          if (Array.isArray(dynamicServers) && dynamicServers.length > 0) {
            // Put dedicated dynamic TURN servers first for highest reliability
            merged.unshift(...dynamicServers);
            console.log(`[P2P] Loaded ${dynamicServers.length} dynamic TURN/ICE servers.`);
          }
        }
      } catch (e) {
        console.warn('[P2P] Optional TURN API fetch skipped/failed, using built-in STUN+TURN:', e?.message || e);
      }
    }

    this._cachedIceServers = merged;
    this._cachedIceTimestamp = now;
    this.iceConfig = {
      iceServers: merged,
      sdpSemantics: 'unified-plan',
    };
    return this.iceConfig;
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

  _clearAllSlotTimers() {
    if (!Array.isArray(this.roomSlots)) return;
    this.roomSlots.forEach((slot) => {
      if (slot && slot.disconnectTimer) {
        clearTimeout(slot.disconnectTimer);
        slot.disconnectTimer = null;
      }
    });
  }

  _cancelReconnectLoop() {
    this._isReconnecting = false;
    this._reconnectAttempts = 0;
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    if (this._iceDisconnectTimer) {
      clearTimeout(this._iceDisconnectTimer);
      this._iceDisconnectTimer = null;
    }
  }

  _destroyCurrentPeer() {
    this._peerSessionId++;
    this.stopHostHeartbeat();
    this.stopClientHeartbeat();
    this._clearAllSlotTimers();

    if (this._iceDisconnectTimer) {
      clearTimeout(this._iceDisconnectTimer);
      this._iceDisconnectTimer = null;
    }

    if (this.hostConnection) {
      try {
        this.hostConnection.close();
      } catch (e) {}
      this.hostConnection = null;
    }

    this.connections.forEach((conn) => {
      try {
        conn.close();
      } catch (e) {}
    });
    this.connections.clear();
    this.peerSeatMap.clear();

    if (this.peer) {
      try {
        this.peer.removeAllListeners();
        this.peer.destroy();
      } catch (e) {}
      this.peer = null;
    }
  }

  // Create a new room as Host
  createRoom(customCode, playerName = 'Masa Sahibi', startingLives = 2, bulletCount = null) {
    return new Promise(async (resolve, reject) => {
      this._cancelReconnectLoop();
      this._destroyCurrentPeer();
      const sessionId = this._peerSessionId;

      this.isHost = true;
      this.isGameRunning = false;
      this._manualLeave = false;
      this.localPlayerName = (playerName || 'Masa Sahibi').trim();
      this.mySeatIndex = 0;
      this.startingLives = startingLives || 2;
      if (bulletCount !== null && bulletCount !== undefined) {
        this.selectedBulletCount = Math.max(1, Math.min(6, Number(bulletCount) || 1));
      }

      const rawCode = customCode
        ? P2PNetwork.normalizeRoomCode(customCode)
        : String(Math.floor(1000 + Math.random() * 9000));
      this.displayRoomCode = rawCode;
      this.peerRoomId = `ld_bluff_${rawCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;

      this.roomSlots = [
        { seat: 0, type: 'HOST', id: this.localPlayerId, name: this.localPlayerName, isReady: true, isOnline: true },
        { seat: 1, type: 'EMPTY', id: null, name: 'Boş Koltuk', botType: null },
        { seat: 2, type: 'BOT', id: 'bot_2', name: 'Bot Zeynep (Analist)', botType: 'ANALYST' },
        { seat: 3, type: 'BOT', id: 'bot_3', name: 'Bot Mert (Dengesiz)', botType: 'WILDCARD' },
      ];

      const iceConfig = await this.resolveIceConfig();
      if (sessionId !== this._peerSessionId) {
        reject(new Error('Oda kurma işlemi iptal edildi.'));
        return;
      }

      let isSettled = false;
      const openTimeout = setTimeout(() => {
        if (isSettled || sessionId !== this._peerSessionId) return;
        isSettled = true;
        const msg = 'PeerJS sinyal sunucusuna (0.peerjs.com) 14 saniye içinde bağlanılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.';
        if (this.onStatus) this.onStatus({ status: 'ERROR', error: msg, message: msg });
        reject(new Error(msg));
      }, 14000);

      const peer = new Peer(this.peerRoomId, {
        debug: 1,
        pingInterval: 5000,
        config: iceConfig,
      });
      this.peer = peer;

      peer.on('open', () => {
        if (sessionId !== this._peerSessionId) return;
        clearTimeout(openTimeout);
        isSettled = true;
        this.startHostHeartbeat();
        if (this.onStatus) {
          this.onStatus({
            status: 'HOST_READY',
            roomCode: this.displayRoomCode,
            roomSlots: this.roomSlots,
            startingLives: this.startingLives,
            bulletCount: this.selectedBulletCount,
          });
        }
        resolve(this.displayRoomCode);
      });

      peer.on('connection', (conn) => {
        if (sessionId !== this._peerSessionId) return;
        console.log('[P2P] Host received incoming connection from peer:', conn.peer);
        this.handleIncomingClient(conn, sessionId);
      });

      peer.on('disconnected', () => {
        if (sessionId !== this._peerSessionId) return;
        console.log('[P2P] Host peer disconnected from signalling server. Reconnecting...');
        if (!this._manualLeave && this.peer === peer && !peer.destroyed) {
          setTimeout(() => {
            if (sessionId === this._peerSessionId && !this._manualLeave && !peer.destroyed && peer.disconnected) {
              try {
                peer.reconnect();
              } catch (e) {
                console.warn('[P2P] Host peer reconnect failed:', e);
              }
            }
          }, 1200);
        }
      });

      peer.on('error', (err) => {
        if (sessionId !== this._peerSessionId) return;
        console.warn('[P2P] Host peer error:', err);
        // Ignore transient network errors after room is already open (signaling auto-reconnect handles it)
        if (isSettled && (err.type === 'network' || err.type === 'socket-error' || err.type === 'socket-closed')) {
          return;
        }
        clearTimeout(openTimeout);
        let userMsg = err.message || 'Oda kurulamadı.';
        if (err.type === 'unavailable-id') {
          userMsg = 'Bu oda kodu şu anda kullanımda veya yeni kapandı. Lütfen 3-5 saniye sonra tekrar deneyin.';
        } else if (err.type === 'network') {
          userMsg = 'PeerJS sinyal sunucusuna ulaşılamadı. İnternet bağlantınızı kontrol edin.';
        }
        if (!isSettled) {
          isSettled = true;
          if (this.onStatus) this.onStatus({ status: 'ERROR', error: userMsg, message: userMsg });
          reject(new Error(userMsg));
        }
      });
    });
  }

  // Handle incoming connection from a friend (Single clean channel, immediate listeners, identity-safe close)
  handleIncomingClient(conn, sessionId = this._peerSessionId) {
    if (!conn) return;

    let opened = false;
    const onOpen = () => {
      if (opened || sessionId !== this._peerSessionId) return;
      opened = true;
      conn._lastActivity = Date.now();

      // If this exact peerId somehow had an older connection, close it cleanly before replacing
      const prevConn = this.connections.get(conn.peer);
      if (prevConn && prevConn !== conn) {
        this.connections.set(conn.peer, conn);
        try { prevConn.close(); } catch (e) {}
      } else {
        this.connections.set(conn.peer, conn);
      }
      console.log('[P2P] Host DataChannel open with peer:', conn.peer);
    };

    // Attach ALL listeners immediately (never nest inside conn.on('open'))
    conn.on('open', onOpen);

    conn.on('data', (data) => {
      if (sessionId !== this._peerSessionId) return;
      if (!opened) onOpen();
      conn._lastActivity = Date.now();
      this.handleClientMessage(conn.peer, data, conn);
    });

    conn.on('close', () => {
      if (sessionId !== this._peerSessionId) return;
      // CRITICAL GUARD: Only process disconnect if this conn is STILL the active connection for conn.peer!
      if (this.connections.get(conn.peer) !== conn) {
        console.log('[P2P] Ignoring close event from superseded connection:', conn.peer);
        return;
      }
      this._handleClientDisconnect(conn.peer, sessionId);
    });

    conn.on('error', (err) => {
      if (sessionId !== this._peerSessionId) return;
      console.warn('[P2P] Incoming connection error from peer:', conn.peer, err);
    });

    if (conn.open) {
      onOpen();
    }
  }

  _handleClientDisconnect(peerId, sessionId) {
    const seat = this.peerSeatMap.get(peerId);
    this.connections.delete(peerId);
    this.peerSeatMap.delete(peerId);

    if (seat === undefined || !this.roomSlots[seat]) return;
    // If another connection already took over this seat (e.g. fast reconnect with new peerId), ignore!
    if (this.roomSlots[seat].peerId && this.roomSlots[seat].peerId !== peerId && this.roomSlots[seat].isOnline) {
      return;
    }

    const slot = this.roomSlots[seat];
    const playerName = slot.originalName || slot.name || `Oyuncu ${seat + 1}`;
    slot.isOnline = false;
    slot.peerId = null;

    if (slot.disconnectTimer) {
      clearTimeout(slot.disconnectTimer);
      slot.disconnectTimer = null;
    }

    if (!this.isGameRunning) {
      // Staging lobby grace period: 20s for mobile/iPad/Android reconnects
      slot.disconnectTimer = setTimeout(() => {
        if (sessionId !== this._peerSessionId) return;
        if (this.roomSlots[seat] && !this.roomSlots[seat].isOnline && !this.isGameRunning) {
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
      }, 20000);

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
      // Running game grace period: 15s before Bot takes over (prevents 1-second iPad Wi-Fi blink from ruining turns!)
      if (this.onStatus) {
        this.onStatus({
          status: 'PLAYER_DISCONNECTING',
          seatIndex: seat,
          message: `${playerName} bağlantısı koptu — yeniden bağlanması bekleniyor (15sn)...`,
        });
      }

      slot.disconnectTimer = setTimeout(() => {
        if (sessionId !== this._peerSessionId || !this.isGameRunning) return;
        if (this.roomSlots[seat] && !this.roomSlots[seat].isOnline) {
          // Free slot type to BOT so a 4th player (or the same player) can join/reclaim cleanly!
          this.roomSlots[seat].type = 'BOT';
          this.roomSlots[seat].botType = 'BALANCED';

          if (this.engine && this.engine.players && this.engine.players[seat]) {
            const p = this.engine.players[seat];
            p.originalName = p.originalName || playerName;
            p.isBot = true;
            p.botType = 'BALANCED';
            p.name = `${p.originalName} (Bot Devraldı)`;
            this.broadcastState();
          }

          if (this.onStatus) {
            this.onStatus({
              status: 'PLAYER_BOT_TAKEOVER',
              seatIndex: seat,
              roomSlots: this.roomSlots,
              message: `${playerName} yerine geçici olarak Bot devraldı.`,
            });
          }
        }
      }, 15000);
    }
  }

  // Join an existing room as Client
  // options.silent = true during background auto-reconnect so transient errors never kick user to Lobby
  joinRoom(targetRoomCode, playerName = 'Misafir', options = {}) {
    const isSilent = !!options.silent;

    return new Promise(async (resolve, reject) => {
      if (!isSilent) {
        this._cancelReconnectLoop();
      }
      this._destroyCurrentPeer();
      const sessionId = this._peerSessionId;

      this.isHost = false;
      this._manualLeave = false; // CRITICAL FIX: Reset manual leave flag on join!
      if (!isSilent) {
        this.isGameRunning = false;
        this.roomSlots = [];
      }
      this.localPlayerName = (playerName || 'Misafir').trim();
      const cleanCode = P2PNetwork.normalizeRoomCode(targetRoomCode);
      this.displayRoomCode = cleanCode;
      this.peerRoomId = `ld_bluff_${cleanCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;

      let isSettled = false;
      let timeoutId = null;
      let stepStatus = `[1/3] PeerJS sinyal sunucusu aranıyor (0.peerjs.com)...`;
      const candidateStats = { host: 0, srflx: 0, relay: 0 };

      const updateProgress = (phase, details) => {
        stepStatus = details;
        if (!isSilent && this.onConnectionProgress) {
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

      this._joinResolve = safeResolve;
      this._joinReject = safeReject;

      const iceConfig = await this.resolveIceConfig();
      if (sessionId !== this._peerSessionId) {
        safeReject(new Error('Bağlantı denemesi iptal edildi.'));
        return;
      }

      // 18-second timeout (gives Android 4G/5G & TURN relay sufficient time to complete ICE)
      timeoutId = setTimeout(() => {
        if (sessionId !== this._peerSessionId) return;
        let iceState = 'Bilinmiyor';
        let pcState = 'Bilinmiyor';
        let iceGather = 'Bilinmiyor';
        let myId = this.peer ? this.peer.id : 'Yok';
        let peerOpen = this.peer && !this.peer.disconnected && !this.peer.destroyed;
        if (this.hostConnection && this.hostConnection.peerConnection) {
          iceState = this.hostConnection.peerConnection.iceConnectionState || 'Bilinmiyor';
          pcState = this.hostConnection.peerConnection.connectionState || 'Bilinmiyor';
          iceGather = this.hostConnection.peerConnection.iceGatheringState || 'Bilinmiyor';
        }
        const isIPad = typeof navigator !== 'undefined' && (navigator.userAgent.includes('iPad') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
        const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
        const deviceLabel = isIPad ? 'Apple iPad / iPadOS' : (isAndroid ? 'Android Mobil' : (typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown'));
        const timeoutDetail =
          `ZAMAN AŞIMI (18sn): Masa (#${cleanCode}) ile bağlantı kurulamadı!\n\n` +
          `TEŞHİS BİLGİLERİ:\n` +
          `• Son İşlem Aşaması: ${stepStatus}\n` +
          `• Yerel İstemci PeerID: ${myId}\n` +
          `• Sinyal Sunucusu: ${peerOpen ? 'BAĞLI (0.peerjs.com OK)' : 'KOPUK'}\n` +
          `• Hedef Masa PeerID: ${this.peerRoomId}\n` +
          `• WebRTC ICE Durumu: ${iceState} (Toplama: ${iceGather})\n` +
          `• WebRTC Bağlantı Durumu: ${pcState}\n` +
          `• ICE Adayları: host=${candidateStats.host}, stun=${candidateStats.srflx}, turn=${candidateStats.relay}\n` +
          `• Cihaz: ${deviceLabel}\n\n` +
          `OLASI NEDENLER VE ÇÖZÜM:\n` +
          `1. PC'de masa sahibi odadan çıkmış veya kodu yanlış girilmiş olabilir.\n` +
          `2. PC'de Windows Güvenlik Duvarı (Public/Ortak Ağ) WebRTC'yi engelliyor olabilir (Ağı "Özel" yapın veya tarayıcıya izin verin).\n` +
          `3. Mobil veri (4G/5G CGNAT) kullanıyorsanız Wi-Fi'a geçin veya Ayarlar'dan özel TURN sunucusu ekleyin.`;
        safeReject(new Error(timeoutDetail));
      }, 18000);

      const peer = new Peer({
        debug: 1,
        pingInterval: 5000,
        config: iceConfig,
      });
      this.peer = peer;

      peer.on('open', (myPeerId) => {
        if (sessionId !== this._peerSessionId) return;
        updateProgress('CONNECTING', `[2/3] Sinyal sunucusuna bağlanıldı. Masa (#${cleanCode}) aranıyor...`);
        console.log('[P2P] Client peer opened with ID:', myPeerId, 'connecting to host:', this.peerRoomId);

        // Single clean JSON-serialized reliable DataChannel (avoids Safari/Android binarypack bugs!)
        const conn = peer.connect(this.peerRoomId, {
          reliable: true,
          serialization: 'json',
        });
        this.hostConnection = conn;
        this.setupClientHostConnection(conn, cleanCode, sessionId, candidateStats, isSilent, safeReject);
      });

      peer.on('disconnected', () => {
        if (sessionId !== this._peerSessionId) return;
        console.log('[P2P] Client signaling socket disconnected. Auto-reconnecting signaling...');
        if (!this._manualLeave && this.peer === peer && !peer.destroyed) {
          setTimeout(() => {
            if (sessionId === this._peerSessionId && !this._manualLeave && !peer.destroyed && peer.disconnected) {
              try {
                peer.reconnect();
              } catch (e) {}
            }
          }, 1500);
        }
      });

      peer.on('error', (err) => {
        if (sessionId !== this._peerSessionId) return;
        console.warn('[P2P] Client peer error:', err);
        const errType = err.type || 'UNKNOWN';
        let detail = err.message || '';

        // If already connected via WebRTC DataChannel, ignore transient signaling errors
        if (isSettled && this.hostConnection && this.hostConnection.open && (errType === 'network' || errType === 'socket-error' || errType === 'socket-closed')) {
          return;
        }

        let msg = '';
        if (errType === 'peer-unavailable') {
          msg = `Masa Bulunamadı (#${cleanCode})!\n\n` +
            `• Sebep: Masa sahibi (Host) bu kodla henüz bir oda başlatmamış veya odadan çıkmış olabilir.\n` +
            `• Aranan Oda ID: ${this.peerRoomId}\n` +
            `• Kontrol: Masa sahibinin ekranında Oda Kodunun (#${cleanCode}) açık olduğunu teyit edin.`;
        } else if (errType === 'network') {
          msg = `Ağ Bağlantı Hatası!\n\n• Cihazınız PeerJS sinyal sunucusuna (0.peerjs.com) ulaşamadı.\n• Detay: ${detail}`;
        } else if (errType === 'server-error') {
          msg = `Sinyal Sunucusu Hatası (${errType})!\n\n• Sinyal sunucusu geçici olarak yanıt vermedi: ${detail}`;
        } else if (errType === 'socket-error' || errType === 'socket-closed') {
          msg = `WebSocket Hatası (${errType})!\n\n• Sinyal sunucusu soketi koptu: ${detail}`;
        } else if (errType === 'webrtc') {
          msg = `WebRTC Protokol Hatası!\n\n• Tarayıcı WebRTC bağlantısını oluşturamadı: ${detail}`;
        } else {
          msg = `Bağlantı Hatası [${errType}]:\n${detail || err.message}`;
        }

        // Only surface fatal lobby error modal if this is NOT a background silent reconnect attempt
        if (!isSilent && this.onStatus && !isSettled) {
          this.onStatus({ status: 'ERROR', error: msg, message: msg });
        }
        safeReject(new Error(msg));
      });
    });
  }

  // Setup single clean communication channel with Host
  setupClientHostConnection(conn, cleanCode, sessionId, candidateStats, isSilent, safeReject) {
    if (!conn) return;

    const attachPcListeners = (pc) => {
      if (!pc || pc._ldListenersAttached) return;
      pc._ldListenersAttached = true;

      pc.addEventListener('icecandidate', (evt) => {
        if (!evt.candidate || !evt.candidate.candidate) return;
        const c = evt.candidate.candidate;
        if (c.includes(' typ relay')) candidateStats.relay++;
        else if (c.includes(' typ srflx')) candidateStats.srflx++;
        else if (c.includes(' typ host')) candidateStats.host++;
      });

      pc.addEventListener('iceconnectionstatechange', () => {
        if (sessionId !== this._peerSessionId || this.hostConnection !== conn) return;
        const state = pc.iceConnectionState;
        console.log('[P2P] Client ICE state:', state);

        if (!isSilent && this.onConnectionProgress && !conn.open) {
          this.onConnectionProgress({
            phase: 'ICE',
            state,
            details: `[2/3] WebRTC ICE Durumu: ${state}`,
            roomCode: cleanCode,
          });
        }

        if (state === 'connected' || state === 'completed') {
          if (this._iceDisconnectTimer) {
            clearTimeout(this._iceDisconnectTimer);
            this._iceDisconnectTimer = null;
          }
        } else if (state === 'disconnected') {
          // Safari/iPadOS often pauses ICE briefly on Wi-Fi/screen hiccups; wait 6s before reconnecting
          if (!this._iceDisconnectTimer && conn.open && !this._manualLeave && !this._isReconnecting) {
            this._iceDisconnectTimer = setTimeout(() => {
              this._iceDisconnectTimer = null;
              if (sessionId !== this._peerSessionId || this.hostConnection !== conn || this._manualLeave) return;
              if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
                console.warn('[P2P] ICE remained disconnected for 6s, triggering reconnect...');
                this.attemptHostReconnect();
              }
            }, 6000);
          }
        } else if (state === 'failed') {
          if (!conn.open && safeReject) {
            safeReject(new Error(
              `WebRTC ICE Bağlantısı Başarısız (ICE FAILED).\n` +
              `Masa (#${cleanCode}) ile doğrudan veya TURN aktarımlı ağ yolu kurulamadı.\n` +
              `• Adaylar: host=${candidateStats.host}, stun=${candidateStats.srflx}, turn=${candidateStats.relay}`
            ));
          } else if (conn.open && !this._manualLeave && !this._isReconnecting) {
            this.attemptHostReconnect();
          }
        }
      });
    };

    if (conn.peerConnection) {
      attachPcListeners(conn.peerConnection);
    }

    conn.on('open', () => {
      if (sessionId !== this._peerSessionId || this.hostConnection !== conn) return;
      if (conn.peerConnection) attachPcListeners(conn.peerConnection);

      console.log('[P2P] WebRTC JSON DataChannel open with host:', conn.peer);
      this._lastHostActivity = Date.now();
      this.startClientHeartbeat();

      if (!isSilent && this.onConnectionProgress) {
        this.onConnectionProgress({
          phase: 'NEGOTIATED',
          details: `[3/3] Masa ile veri kanalı açıldı. Katılım onayı bekleniyor...`,
          roomCode: cleanCode,
        });
      }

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
      if (sessionId !== this._peerSessionId || this.hostConnection !== conn) return;
      this._lastHostActivity = Date.now();
      this.handleHostMessage(data);
    });

    conn.on('close', () => {
      if (sessionId !== this._peerSessionId || this.hostConnection !== conn) return;
      console.log('[P2P] Host connection closed:', conn.peer);
      this.stopClientHeartbeat();
      if (!this._isReconnecting && !this._manualLeave) {
        this.attemptHostReconnect();
      }
    });

    conn.on('error', (err) => {
      if (sessionId !== this._peerSessionId || this.hostConnection !== conn) return;
      console.warn('[P2P] Host channel error:', err);
    });
  }

  handleClientMessage(peerId, msg, sourceConn = null) {
    if (typeof msg === 'string') {
      try { msg = JSON.parse(msg); } catch (e) {}
    }
    if (!msg || !msg.type) return;

    const conn = sourceConn || this.connections.get(peerId);
    if (conn) conn._lastActivity = Date.now();

    // Heartbeat PING / PONG handling to keep mobile/iPad NAT pinholes open
    if (msg.type === 'PING') {
      if (conn && conn.open) {
        try { conn.send({ type: 'PONG', timestamp: msg.timestamp }); } catch (e) {}
      }
      return;
    }
    if (msg.type === 'PONG') {
      return;
    }

    if (msg.type === 'JOIN_REQUEST') {
      const playerId = msg.playerId || peerId;
      const playerName = (msg.playerName || 'Misafir').trim();

      // 1. RECONNECTION CHECK: Does this player already occupy a seat or engine slot?
      let existingSeat = -1;
      if (this.isGameRunning && this.engine && this.engine.players) {
        existingSeat = this.engine.players.findIndex((p, idx) => idx > 0 && p && p.id === playerId);
      }
      if (existingSeat === -1) {
        existingSeat = this.roomSlots.findIndex((s, idx) => idx > 0 && s && s.id === playerId);
      }

      if (existingSeat !== -1) {
        console.log(`[P2P] Player reconnected to seat ${existingSeat}:`, playerName);

        // Clean up any previous stale peerId mapped to this seat BEFORE binding the new one
        const oldSlot = this.roomSlots[existingSeat];
        if (oldSlot && oldSlot.disconnectTimer) {
          clearTimeout(oldSlot.disconnectTimer);
          oldSlot.disconnectTimer = null;
        }
        if (oldSlot && oldSlot.peerId && oldSlot.peerId !== peerId) {
          const oldPeerId = oldSlot.peerId;
          const oldConn = this.connections.get(oldPeerId);
          this.connections.delete(oldPeerId);
          this.peerSeatMap.delete(oldPeerId);
          if (oldConn && oldConn !== conn) {
            try { oldConn.close(); } catch (e) {}
          }
        }

        this.peerSeatMap.set(peerId, existingSeat);
        if (this.roomSlots[existingSeat]) {
          this.roomSlots[existingSeat].peerId = peerId;
          this.roomSlots[existingSeat].type = 'PLAYER';
          this.roomSlots[existingSeat].isOnline = true;
          this.roomSlots[existingSeat].id = playerId;
          this.roomSlots[existingSeat].name = playerName || this.roomSlots[existingSeat].originalName || this.roomSlots[existingSeat].name;
          this.roomSlots[existingSeat].originalName = this.roomSlots[existingSeat].name;
          this.roomSlots[existingSeat].isReady = true;
        }
        if (this.isGameRunning && this.engine && this.engine.players && this.engine.players[existingSeat]) {
          const p = this.engine.players[existingSeat];
          p.isBot = false;
          p.botType = null;
          p.name = playerName || p.originalName || p.name;
          p.originalName = p.name;
        }

        if (conn && conn.open) {
          conn.send({
            type: 'JOIN_ACCEPTED',
            seatIndex: existingSeat,
            roomCode: this.displayRoomCode,
            roomSlots: this._sanitizeSlotsForWire(),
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
              gameMode: this.selectedGameMode,
              bulletCount: this.selectedBulletCount,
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
            message: `${playerName} odaya tekrar bağlandı!`,
          });
        }
        return;
      }

      // 2. Normal new join: Priority -> EMPTY -> BOT -> offline disconnected PLAYER
      let openSeat = this.roomSlots.findIndex((s, idx) => idx > 0 && s.type === 'EMPTY');
      if (openSeat === -1) {
        openSeat = this.roomSlots.findIndex((s, idx) => idx > 0 && s.type === 'BOT');
      }
      if (openSeat === -1) {
        openSeat = this.roomSlots.findIndex((s, idx) => idx > 0 && s.type === 'PLAYER' && s.isOnline === false);
      }

      if (openSeat === -1) {
        if (conn && conn.open) {
          conn.send({ type: 'JOIN_REJECTED', reason: 'Oda dolu (Maksimum 4 oyuncu).' });
        }
        return;
      }

      if (this.roomSlots[openSeat] && this.roomSlots[openSeat].disconnectTimer) {
        clearTimeout(this.roomSlots[openSeat].disconnectTimer);
      }

      this.roomSlots[openSeat] = {
        seat: openSeat,
        type: 'PLAYER',
        id: playerId,
        name: playerName,
        originalName: playerName,
        peerId: peerId,
        isOnline: true,
        isReady: true,
      };
      this.peerSeatMap.set(peerId, openSeat);

      // CRITICAL FOR 4TH PLAYER / ANDROID: If game is running, take over bot/offline slot immediately!
      if (this.isGameRunning && this.engine && this.engine.players && this.engine.players[openSeat]) {
        const p = this.engine.players[openSeat];
        p.id = playerId;
        p.name = playerName;
        p.originalName = playerName;
        p.isBot = false;
        p.botType = null;
      }

      if (conn && conn.open) {
        conn.send({
          type: 'JOIN_ACCEPTED',
          seatIndex: openSeat,
          roomCode: this.displayRoomCode,
          roomSlots: this._sanitizeSlotsForWire(),
          startingLives: this.startingLives,
          gameMode: this.selectedGameMode,
          bulletCount: this.selectedBulletCount,
          isReconnection: false,
          isGameRunning: this.isGameRunning,
        });

        if (this.isGameRunning) {
          conn.send({
            type: 'GAME_STARTED',
            seatIndex: openSeat,
            startingLives: this.startingLives,
            gameMode: this.selectedGameMode,
            bulletCount: this.selectedBulletCount,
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
          message: `${playerName} odaya katıldı! (${openSeat + 1}. Koltuk)`,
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

  // Strip non-serializable timer handles from roomSlots before JSON.stringify
  _sanitizeSlotsForWire() {
    return (this.roomSlots || []).map((s) => ({
      seat: s.seat,
      type: s.type,
      id: s.id,
      name: s.name,
      botType: s.botType || null,
      isOnline: s.isOnline !== false,
      isReady: !!s.isReady,
    }));
  }

  handleHostMessage(msg) {
    if (typeof msg === 'string') {
      try { msg = JSON.parse(msg); } catch (e) {}
    }
    if (!msg || !msg.type) return;

    this._lastHostActivity = Date.now();

    // Heartbeat PING / PONG handling on Client
    if (msg.type === 'PING') {
      if (this.hostConnection && this.hostConnection.open) {
        try { this.hostConnection.send({ type: 'PONG', timestamp: msg.timestamp }); } catch (e) {}
      }
      return;
    }
    if (msg.type === 'PONG') {
      return;
    }

    if (msg.type === 'JOIN_ACCEPTED') {
      this.mySeatIndex = msg.seatIndex;
      this.displayRoomCode = msg.roomCode;
      this.roomSlots = msg.roomSlots || [];
      this.startingLives = msg.startingLives || 2;
      if (msg.gameMode) this.selectedGameMode = msg.gameMode;
      if (msg.bulletCount !== undefined) this.selectedBulletCount = msg.bulletCount;
      // CRITICAL: Sync isGameRunning BEFORE resolving joinRoom() so caller does not open Staging Modal over live game!
      this.isGameRunning = !!msg.isGameRunning;
      this.startClientHeartbeat();

      if (this._joinResolve) {
        const res = this._joinResolve;
        this._joinResolve = null;
        this._joinReject = null;
        res(this.displayRoomCode);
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
          isGameRunning: this.isGameRunning,
          isReconnection: !!msg.isReconnection,
        });
      }
    } else if (msg.type === 'JOIN_REJECTED') {
      const reason = msg.reason || 'Odaya katılım reddedildi.';
      if (this._joinReject) {
        const rej = this._joinReject;
        this._joinResolve = null;
        this._joinReject = null;
        rej(new Error(reason));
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
        const res = this._joinResolve;
        this._joinResolve = null;
        this._joinReject = null;
        res(this.displayRoomCode);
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
    const sessionId = this._peerSessionId;
    this._heartbeatInterval = setInterval(() => {
      if (!this.isHost || sessionId !== this._peerSessionId) return;
      const now = Date.now();
      this.connections.forEach((conn, peerId) => {
        if (!conn) return;
        // Evict ghost dead sockets that haven't responded for >30s so 4th player slots stay free
        if (conn._lastActivity && now - conn._lastActivity > 30000) {
          console.warn(`[P2P] Evicting unresponsive ghost peer (${Math.round((now - conn._lastActivity) / 1000)}s):`, peerId);
          try { conn.close(); } catch (e) {}
          if (this.connections.get(peerId) === conn) {
            this._handleClientDisconnect(peerId, sessionId);
          }
          return;
        }
        if (conn.open) {
          try {
            conn.send({ type: 'PING', timestamp: now });
          } catch (e) {
            console.warn('[P2P] PING send failed to:', peerId);
          }
        }
      });
    }, 4000);
  }

  stopHostHeartbeat() {
    if (this._heartbeatInterval) {
      clearInterval(this._heartbeatInterval);
      this._heartbeatInterval = null;
    }
  }

  startClientHeartbeat() {
    this.stopClientHeartbeat();
    this._lastHostActivity = Date.now();
    this._clientHeartbeatInterval = setInterval(() => {
      if (this.isHost || !this.hostConnection) return;
      if (this.hostConnection.open) {
        try {
          this.hostConnection.send({ type: 'PING', timestamp: Date.now() });
        } catch (e) {}
      }

      // Tolerate up to 22s silence (prevents Safari iPad frame/tab throttling false disconnects)
      const silentTime = Date.now() - (this._lastHostActivity || 0);
      if (silentTime > 22000 && !this._isReconnecting && !this._manualLeave) {
        console.warn(`[P2P] Host silent for ${Math.round(silentTime / 1000)}s, attempting reconnect...`);
        this.attemptHostReconnect();
      }
    }, 4000);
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
    this.startingLives = Math.max(1, Math.min(2, Number(lives) || 2));
    if (!this.isHost) return;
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
    this.selectedGameMode = (mode === 'GAMBIT') ? 'GAMBIT' : 'CLASSIC';
    if (!this.isHost) return;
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
    this.selectedBulletCount = Math.max(1, Math.min(6, Number(count) || 1));
    if (!this.isHost) return;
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
    const wireSlots = this._sanitizeSlotsForWire();
    this.connections.forEach((conn) => {
      if (conn.open) {
        try {
          conn.send({
            type: 'LOBBY_UPDATE',
            roomSlots: wireSlots,
            startingLives: this.startingLives,
            gameMode: this.selectedGameMode,
            bulletCount: this.selectedBulletCount,
          });
        } catch (e) {}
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
      originalName: slot.originalName || slot.name,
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
          seat = slot ? slot.seat : undefined;
        }
        if (seat === undefined) return;
        try {
          conn.send({
            type: 'GAME_STARTED',
            playerList: playerList,
            startingLives: this.startingLives,
            gameMode: this.selectedGameMode,
            bulletCount: this.selectedBulletCount,
            seatIndex: seat,
            state: this.serializeState(seat, { isNewRound: true }),
          });
        } catch (e) {}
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

    const wireSlots = this._sanitizeSlotsForWire();
    this.connections.forEach((conn) => {
      if (conn.open) {
        try {
          conn.send({
            type: 'RETURN_TO_STAGING',
            roomCode: this.displayRoomCode,
            roomSlots: wireSlots,
            startingLives: this.startingLives,
            gameMode: this.selectedGameMode,
            bulletCount: this.selectedBulletCount,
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
        gameMode: this.selectedGameMode,
        bulletCount: this.selectedBulletCount,
      });
    }
  }

  // Host broadcasts current authoritative state to all seated peers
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
          // Never leak private cards to a peer whose JOIN_REQUEST hasn't assigned a seat yet
          if (seat === undefined) return;

          let state = seatStateCache.get(seat);
          if (!state) {
            state = this.serializeState(seat, safeExtra);
            seatStateCache.set(seat, state);
          }

          try {
            conn.send({
              type: 'STATE_UPDATE',
              state: state,
            });
          } catch (e) {
            console.warn('[P2P] Failed to send STATE_UPDATE to seat', seat, e);
          }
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
      try {
        this.hostConnection.send({
          type: 'CLIENT_ACTION',
          actionType,
          payload,
        });
      } catch (e) {
        console.warn('[P2P] sendAction failed, triggering reconnect:', e);
        this.attemptHostReconnect();
      }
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
        const pSeat = Number(p.seat !== undefined ? p.seat : (p.seatIndex !== undefined ? p.seatIndex : idx));
        const isOwner = pSeat === targetSeat;

        return {
          id: p.id,
          name: p.name,
          isBot: p.isBot,
          seat: pSeat,
          seatIndex: pSeat,
          cardCount: p.hand ? p.hand.length : 0,
          hand: isOwner ? (p.hand || []) : [],
          lives: p.lives,
          isDead: p.isDead,
        };
      }),
      currentTurnIndex: this.engine.currentTurnIndex,
      tableTarget: this.engine.tableTarget,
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

  // Silent auto-reconnect retry loop on temporary iPad/Android connection loss (never kicks to lobby mid-retry)
  attemptHostReconnect() {
    if (this._isReconnecting || !this.displayRoomCode || this._manualLeave || this.isHost) return;
    this._isReconnecting = true;
    this._reconnectAttempts = 0;
    const maxAttempts = 6;
    const roomToRejoin = this.displayRoomCode;
    const nameToUse = this.localPlayerName;

    const retry = () => {
      if (!this._isReconnecting || this._manualLeave || this.isHost) return;
      this._reconnectAttempts++;
      console.log(`[P2P] Silent host reconnect (${this._reconnectAttempts}/${maxAttempts}) -> #${roomToRejoin}...`);

      if (this.onStatus) {
        this.onStatus({
          status: 'RECONNECTING',
          attempt: this._reconnectAttempts,
          maxAttempts: maxAttempts,
          message: `Bağlantı koptu. Yeniden bağlanılıyor... (${this._reconnectAttempts}/${maxAttempts})`,
        });
      }

      this.joinRoom(roomToRejoin, nameToUse, { silent: true })
        .then(() => {
          console.log('[P2P] Reconnected to host successfully!');
          this._cancelReconnectLoop();
          if (this.onStatus) {
            this.onStatus({
              status: 'RECONNECTED',
              message: 'Bağlantı başarıyla yeniden kuruldu!',
            });
          }
        })
        .catch((err) => {
          console.warn(`[P2P] Silent reconnect attempt ${this._reconnectAttempts} failed:`, err?.message || err);
          if (this._reconnectAttempts < maxAttempts && this._isReconnecting && !this._manualLeave) {
            const delayMs = Math.min(1500 + this._reconnectAttempts * 1000, 6000);
            this._reconnectTimer = setTimeout(retry, delayMs);
          } else {
            this._cancelReconnectLoop();
            if (this.onStatus) {
              this.onStatus({
                status: 'HOST_DISCONNECTED',
                message: 'Masa sahibiyle bağlantı koptu ve yeniden kurulamadı.',
              });
            }
          }
        });
    };

    this._reconnectTimer = setTimeout(retry, 1200);
  }

  leaveRoom() {
    this._manualLeave = true;
    this._cancelReconnectLoop();
    this._destroyCurrentPeer();
    this.isHost = false;
    this.isGameRunning = false;
    this.displayRoomCode = null;
    this.peerRoomId = null;
    this.roomSlots = [];
  }
}
