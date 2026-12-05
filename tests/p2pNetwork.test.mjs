import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

class MockDataConnection extends EventEmitter {
  constructor(peer) {
    super();
    this.peer = peer;
    this.open = true;
    this.sent = [];
    this.closed = false;
  }
  send(data) {
    this.sent.push(data);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.open = false;
    this.emit('close');
  }
}

describe('P2PNetwork', () => {
  let vite;
  let P2PNetwork;
  let GameEngine;

  before(async () => {
    vite = await createServer({
      root: projectRoot,
      server: { middlewareMode: true },
      appType: 'custom',
      logLevel: 'error',
      optimizeDeps: { noDiscovery: true },
      ssr: { noExternal: ['peerjs'] },
      plugins: [
        {
          name: 'mock-peerjs',
          resolveId(id) {
            if (id === 'peerjs') return '\0mock-peerjs';
          },
          load(id) {
            if (id === '\0mock-peerjs') {
              return 'export class Peer { constructor() {} on() {} removeAllListeners() {} destroy() {} }';
            }
          },
        },
      ],
    });

    ({ P2PNetwork } = await vite.ssrLoadModule('/src/network/p2pNetwork.js'));
    ({ GameEngine } = await vite.ssrLoadModule('/src/game/gameState.js'));
  });

  after(async () => {
    if (vite) await vite.close();
  });

  it('normalizes raw codes, hash prefixes, whitespace, and full invite URLs', () => {
    assert.equal(P2PNetwork.normalizeRoomCode('7369'), '7369');
    assert.equal(P2PNetwork.normalizeRoomCode('  #7369  '), '7369');
    assert.equal(P2PNetwork.normalizeRoomCode('https://example.com/?room=7369'), '7369');
    assert.equal(P2PNetwork.normalizeRoomCode('https://example.com/?a=1&room=ab12&b=2'), 'AB12');
  });

  it('configures STUN + UDP/TCP TURN servers without iceCandidatePoolSize', async () => {
    const net = new P2PNetwork(new GameEngine(), () => {});
    const ice = await net.resolveIceConfig();

    assert.equal(ice.iceCandidatePoolSize, undefined);
    const urls = ice.iceServers.flatMap((s) => (Array.isArray(s.urls) ? s.urls : [s.urls]));
    assert.ok(urls.some((u) => u.startsWith('stun:')));
    assert.ok(urls.some((u) => u.startsWith('turn:') && !u.includes('transport=tcp')));
    assert.ok(urls.some((u) => u.startsWith('turn:') && u.includes('transport=tcp')));
  });

  it('supports 4 players joining, guards superseded closes, and isolates hands', () => {
    const engine = new GameEngine();
    const events = [];
    const hostNet = new P2PNetwork(engine, (ev) => events.push(ev));

    hostNet.isHost = true;
    hostNet.displayRoomCode = '7369';
    hostNet.roomSlots = [
      { seat: 0, type: 'HOST', id: 'host', name: 'Host', isReady: true, isOnline: true },
      { seat: 1, type: 'EMPTY', id: null, name: 'Empty', botType: null },
      { seat: 2, type: 'BOT', id: 'bot_2', name: 'Bot 2', botType: 'ANALYST' },
      { seat: 3, type: 'BOT', id: 'bot_3', name: 'Bot 3', botType: 'WILDCARD' },
    ];

    const c1 = new MockDataConnection('peer_1');
    const c2 = new MockDataConnection('peer_2');
    const c3 = new MockDataConnection('peer_3');

    hostNet.handleIncomingClient(c1);
    hostNet.handleIncomingClient(c2);
    hostNet.handleIncomingClient(c3);

    c1.emit('data', { type: 'JOIN_REQUEST', playerId: 'u1', playerName: 'Guest 1' });
    c2.emit('data', { type: 'JOIN_REQUEST', playerId: 'u2', playerName: 'Guest 2' });
    c3.emit('data', { type: 'JOIN_REQUEST', playerId: 'u3', playerName: 'Guest 3' });

    assert.equal(hostNet.peerSeatMap.get('peer_1'), 1);
    assert.equal(hostNet.peerSeatMap.get('peer_2'), 2);
    assert.equal(hostNet.peerSeatMap.get('peer_3'), 3);

    // Superseded connection closing must not drop the live connection
    const c1Replacement = new MockDataConnection('peer_1');
    hostNet.handleIncomingClient(c1Replacement);
    c1.close();
    assert.equal(hostNet.connections.get('peer_1'), c1Replacement);
    assert.equal(hostNet.peerSeatMap.get('peer_1'), 1);
    assert.equal(hostNet.roomSlots[1].isOnline, true);

    hostNet.startGame();

    // Unassigned peer must not receive STATE_UPDATE
    const stray = new MockDataConnection('peer_stray');
    hostNet.handleIncomingClient(stray);
    hostNet.broadcastState();
    assert.equal(stray.sent.filter((m) => m.type === 'STATE_UPDATE').length, 0);

    // Disconnecting seat 3 enters grace period and allows a new 4th player to claim seat 3
    c3.close();
    assert.equal(hostNet.roomSlots[3].isOnline, false);
    assert.equal(engine.players[3].isBot, false);
    assert.ok(events.some((e) => e.status === 'PLAYER_DISCONNECTING' && e.seatIndex === 3));

    const c3New = new MockDataConnection('peer_3_new');
    hostNet.handleIncomingClient(c3New);
    c3New.emit('data', { type: 'JOIN_REQUEST', playerId: 'u4', playerName: 'Guest 4' });

    const accept = c3New.sent.find((m) => m.type === 'JOIN_ACCEPTED');
    const started = c3New.sent.find((m) => m.type === 'GAME_STARTED');
    assert.equal(accept.seatIndex, 3);
    assert.equal(accept.isGameRunning, true);
    assert.ok(started.state.players[3].hand.length > 0);
    assert.equal(started.state.players[1].hand.length, 0);

    // 5th player rejected when all 4 seats are online
    const c5 = new MockDataConnection('peer_5');
    hostNet.handleIncomingClient(c5);
    c5.emit('data', { type: 'JOIN_REQUEST', playerId: 'u5', playerName: 'Guest 5' });
    assert.ok(c5.sent.some((m) => m.type === 'JOIN_REJECTED'));

    hostNet.leaveRoom();
  });

  it('updates client isGameRunning before resolving joinRoom on mid-game join', () => {
    const client = new P2PNetwork(new GameEngine(), () => {});
    let observedRunning = null;
    client._joinResolve = () => {
      observedRunning = client.isGameRunning;
    };

    client.handleHostMessage({
      type: 'JOIN_ACCEPTED',
      seatIndex: 3,
      roomCode: '7369',
      roomSlots: [],
      isGameRunning: true,
    });

    assert.equal(observedRunning, true);
    client.leaveRoom();
  });
});
