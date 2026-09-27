// Serverless Ultra-Low-Latency P2P WebRTC Network (PeerJS)
import { Peer } from 'peerjs';

export class P2PNetwork {
  constructor(gameEngine, onNetworkStatus) {
    this.engine = gameEngine;
    this.onStatus = onNetworkStatus;
    this.peer = null;
    this.isHost = false;
    this.roomCode = null;
    this.connections = new Map(); // peerId -> DataConnection
    this.hostConnection = null;
    this.localPlayerId = 'p_' + Math.random().toString(36).substring(2, 8);
    this.localPlayerName = 'Oyuncu';
    this.mySeatIndex = 0;
  }

  // Create a new room as Host
  createRoom(customCode, playerName = 'Masa Sahibi') {
    return new Promise((resolve, reject) => {
      this.isHost = true;
      this.localPlayerName = playerName;
      this.mySeatIndex = 0;
      
      const code = customCode || 'BLUFF-' + Math.floor(1000 + Math.random() * 9000);
      this.roomCode = code.toUpperCase();

      // Clean old peer if any
      if (this.peer) this.peer.destroy();

      // Standard free PeerJS cloud signaling (only used for initial SDP handshake)
      this.peer = new Peer(this.roomCode, {
        debug: 1,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:global.stun.twilio.com:3478' }
          ]
        }
      });

      this.peer.on('open', (id) => {
        if (this.onStatus) this.onStatus({ status: 'HOST_READY', roomCode: this.roomCode });
        resolve(this.roomCode);
      });

      this.peer.on('connection', (conn) => {
        this.handleIncomingClient(conn);
      });

      this.peer.on('error', (err) => {
        if (this.onStatus) this.onStatus({ status: 'ERROR', error: err.message });
        reject(err);
      });
    });
  }

  // Handle a friend connecting to the host
  handleIncomingClient(conn) {
    conn.on('open', () => {
      this.connections.set(conn.peer, conn);

      conn.on('data', (data) => {
        this.handleClientMessage(conn.peer, data);
      });

      conn.on('close', () => {
        this.connections.delete(conn.peer);
        if (this.onStatus) this.onStatus({ status: 'PLAYER_DISCONNECTED', peerId: conn.peer });
      });
    });
  }

  // Join an existing room as Client
  joinRoom(targetRoomCode, playerName = 'Misafir') {
    return new Promise((resolve, reject) => {
      this.isHost = false;
      this.localPlayerName = playerName;
      const cleanCode = targetRoomCode.trim().toUpperCase();
      this.roomCode = cleanCode;

      if (this.peer) this.peer.destroy();

      this.peer = new Peer({
        debug: 1,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:global.stun.twilio.com:3478' }
          ]
        }
      });

      this.peer.on('open', (myId) => {
        // Connect directly to the Host peer
        const conn = this.peer.connect(cleanCode, {
          reliable: true,
        });

        this.hostConnection = conn;

        conn.on('open', () => {
          // Send handshake
          conn.send({
            type: 'JOIN_REQUEST',
            playerId: this.localPlayerId,
            playerName: this.localPlayerName,
          });

          if (this.onStatus) this.onStatus({ status: 'CONNECTED_TO_HOST', roomCode: cleanCode });
          resolve(cleanCode);
        });

        conn.on('data', (data) => {
          this.handleHostMessage(data);
        });

        conn.on('close', () => {
          if (this.onStatus) this.onStatus({ status: 'HOST_DISCONNECTED' });
        });

        conn.on('error', (err) => {
          reject(err);
        });
      });

      this.peer.on('error', (err) => {
        if (this.onStatus) this.onStatus({ status: 'ERROR', error: err.message });
        reject(err);
      });
    });
  }

  // Host handling message from a client
  handleClientMessage(peerId, msg) {
    if (!msg || !msg.type) return;

    if (msg.type === 'JOIN_REQUEST') {
      // Find open seat
      const openSeat = this.engine.players.findIndex(p => p.isBot && p.id.startsWith('bot_'));
      if (openSeat !== -1) {
        // Replace bot with human player
        this.engine.players[openSeat].id = msg.playerId;
        this.engine.players[openSeat].name = msg.playerName;
        this.engine.players[openSeat].isBot = false;

        const conn = this.connections.get(peerId);
        if (conn) {
          conn.send({
            type: 'JOIN_ACCEPTED',
            seatIndex: openSeat,
            gameState: this.serializeState(),
          });
        }
        this.broadcastState();
      }
    } else if (msg.type === 'CLIENT_ACTION') {
      // Execute game action on Host engine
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

  // Client handling state updates from host
  handleHostMessage(msg) {
    if (!msg || !msg.type) return;

    if (msg.type === 'JOIN_ACCEPTED') {
      this.mySeatIndex = msg.seatIndex;
      if (this.onStatus) this.onStatus({ status: 'SEAT_ASSIGNED', seatIndex: this.mySeatIndex });
    } else if (msg.type === 'STATE_UPDATE') {
      if (this.onStatus) this.onStatus({ status: 'REMOTE_STATE', state: msg.state });
    }
  }

  // Host broadcasts current authoritative state to all peers
  broadcastState() {
    if (!this.isHost) return;
    const serialized = this.serializeState();
    this.connections.forEach((conn) => {
      if (conn.open) {
        conn.send({
          type: 'STATE_UPDATE',
          state: serialized,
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

  serializeState() {
    return {
      players: this.engine.players.map(p => ({
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        seat: p.seat,
        cardCount: p.hand ? p.hand.length : 0,
        // Only include actual cards for the player themselves, or if dead
        hand: p.seat === this.mySeatIndex ? p.hand : [],
        lives: p.lives,
        isDead: p.isDead,
      })),
      currentTurnIndex: this.engine.currentTurnIndex,
      tableTarget: this.engine.tableTarget,
      centerPotCount: this.engine.centerPot.reduce((acc, p) => acc + p.cards.length, 0),
      lastAction: this.engine.lastPlayedAction,
      chamberOdds: this.engine.getChamberOdds(),
      phase: this.engine.phase,
      pendingShooterIndex: this.engine.pendingShooterIndex,
    };
  }
}
