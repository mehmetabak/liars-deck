import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine, GAME_MODES, RANKS } from '../src/game/gameState.js';

const FOUR_PLAYERS = [
  { id: 'p0', name: 'Player 1', isBot: false },
  { id: 'p1', name: 'Player 2', isBot: false },
  { id: 'p2', name: 'Player 3', isBot: false },
  { id: 'p3', name: 'Player 4', isBot: false },
];

describe('GameEngine - Classic Mode', () => {
  it('deals 5 cards per player in Classic mode and sets valid target', () => {
    const engine = new GameEngine();
    engine.startNewGame(FOUR_PLAYERS, 2, GAME_MODES.CLASSIC, 1);

    assert.equal(engine.phase, 'PLAYING');
    assert.ok([RANKS.ACE, RANKS.KING, RANKS.QUEEN].includes(engine.tableTarget));
    assert.equal(engine.players.length, 4);
    for (const p of engine.players) {
      assert.equal(p.hand.length, 5);
      assert.equal(p.lives, 2);
      assert.equal(p.isDead, false);
    }
  });

  it('plays cards, tracks pot, and advances turn', () => {
    const engine = new GameEngine();
    engine.startNewGame(FOUR_PLAYERS, 2, GAME_MODES.CLASSIC, 1);

    const cardIds = [engine.players[0].hand[0].id];
    const ok = engine.playCards(0, cardIds);

    assert.equal(ok, true);
    assert.equal(engine.players[0].hand.length, 4);
    assert.equal(engine.currentTurnIndex, 1);
    assert.equal(engine.lastPlayedAction.playerIndex, 0);
    assert.equal(engine.centerPot.length, 1);
  });

  it('preserves lastPlayedAction across passes so next player can still challenge', () => {
    const engine = new GameEngine();
    engine.startNewGame(FOUR_PLAYERS, 2, GAME_MODES.CLASSIC, 1);
    engine.tableTarget = RANKS.ACE;

    // Seat 0 plays a guaranteed bluff (King)
    engine.players[0].hand = [{ id: 'k1', rank: RANKS.KING, suit: '♠', isJoker: false }];
    engine.players[1].hand = [];
    engine.players[2].hand = [];
    engine.players[3].hand = [{ id: 'a1', rank: RANKS.ACE, suit: '♥', isJoker: false }];

    assert.equal(engine.playCards(0, ['k1']), true);
    assert.equal(engine.currentTurnIndex, 1);

    // Seats 1 and 2 pass with empty hands
    assert.equal(engine.passTurn(1), true);
    assert.equal(engine.passTurn(2), true);
    assert.equal(engine.currentTurnIndex, 3);

    // Seat 3 can challenge Seat 0's bluff
    const res = engine.callLiar(3);
    assert.ok(res);
    assert.equal(res.wasBluff, true);
    assert.equal(res.shooterIndex, 0);
  });

  it('blocks a player from challenging their own cards after full pass loop', () => {
    const engine = new GameEngine();
    engine.startNewGame(FOUR_PLAYERS, 2, GAME_MODES.CLASSIC, 1);

    engine.players[0].hand = [
      { id: 'a1', rank: RANKS.ACE, suit: '♠', isJoker: false },
      { id: 'a2', rank: RANKS.ACE, suit: '♥', isJoker: false },
    ];
    engine.players[1].hand = [];
    engine.players[2].hand = [];
    engine.players[3].hand = [];

    assert.equal(engine.playCards(0, ['a1']), true);
    assert.equal(engine.passTurn(1), true);
    assert.equal(engine.passTurn(2), true);
    assert.equal(engine.passTurn(3), true);
    assert.equal(engine.currentTurnIndex, 0);
    assert.equal(engine.callLiar(0), false);
  });

  it('treats Jokers as honest matches for any table target', () => {
    const engine = new GameEngine();
    engine.startNewGame(FOUR_PLAYERS, 2, GAME_MODES.CLASSIC, 1);
    engine.tableTarget = RANKS.QUEEN;

    engine.players[0].hand = [{ id: 'j1', rank: RANKS.JOKER, suit: '★', isJoker: true }];
    assert.equal(engine.playCards(0, ['j1']), true);

    const res = engine.callLiar(1);
    assert.equal(res.wasBluff, false);
    assert.equal(res.shooterIndex, 1);
  });

  it('handles Russian roulette hit, elimination, and game over', () => {
    const engine = new GameEngine();
    engine.startNewGame(FOUR_PLAYERS.slice(0, 2), 1, GAME_MODES.CLASSIC, 6);
    engine.tableTarget = RANKS.ACE;
    engine.players[0].hand = [{ id: 'k1', rank: RANKS.KING, suit: '♠', isJoker: false }];

    engine.playCards(0, ['k1']);
    engine.callLiar(1);

    // 6 live bullets -> guaranteed hit and elimination on 1-life match
    const shot = engine.pullRouletteTrigger();
    assert.equal(shot.isBang, true);
    assert.equal(shot.isDead, true);
    assert.equal(engine.phase, 'GAME_OVER');
    assert.equal(shot.winner.id, 'p1');
  });
});

describe('GameEngine - Gambit Mode', () => {
  it('starts in BID_PHASE, deals 6 cards, and lets winning bid set target & first turn', () => {
    const engine = new GameEngine();
    engine.startNewGame(FOUR_PLAYERS, 2, GAME_MODES.GAMBIT, 1);

    assert.equal(engine.phase, 'BID_PHASE');
    for (const p of engine.players) {
      assert.equal(p.hand.length, 6);
    }

    assert.equal(engine.submitBid(0, RANKS.ACE), true);
    assert.equal(engine.submitBid(1, null), true);
    assert.equal(engine.submitBid(2, RANKS.KING), true);
    assert.equal(engine.submitBid(3, null), true);

    assert.equal(engine.phase, 'PLAYING');
    assert.equal(engine.tableTarget, RANKS.KING);
    assert.equal(engine.currentTurnIndex, 2);
  });

  it('supports burnCard (once per game) and retractLastPlay (once per round)', () => {
    const engine = new GameEngine();
    engine.startNewGame(FOUR_PLAYERS, 2, GAME_MODES.GAMBIT, 1);
    engine.submitBid(0, RANKS.ACE);
    engine.submitBid(1, null);
    engine.submitBid(2, null);
    engine.submitBid(3, null);

    // Seat 0 burns a card
    const burnId = engine.players[0].hand[0].id;
    assert.equal(engine.burnCard(0, burnId), true);
    assert.equal(engine.players[0].hand.length, 5);
    assert.equal(engine.currentTurnIndex, 1);

    // Seat 1 plays then seats 2,3,0 play so turn returns to seat 1 -> retract
    const s1Card = engine.players[1].hand[0].id;
    engine.playCards(1, [s1Card]);
    engine.playCards(2, [engine.players[2].hand[0].id]);
    engine.playCards(3, [engine.players[3].hand[0].id]);
    engine.playCards(0, [engine.players[0].hand[0].id]);

    assert.equal(engine.currentTurnIndex, 1);
    assert.equal(engine.players[1].hand.length, 5);
    assert.equal(engine.retractLastPlay(1), true);
    assert.equal(engine.players[1].hand.length, 6);
    // Second retract in same round must fail
    assert.equal(engine.retractLastPlay(1), false);
  });

  it('enforces PRESSURE koz (minimum 2 cards) and Safe Token shifts live bullet', () => {
    const engine = new GameEngine();
    engine.startNewGame(FOUR_PLAYERS, 2, GAME_MODES.GAMBIT, 1);
    engine.submitBid(0, RANKS.ACE);
    engine.submitBid(1, null);
    engine.submitBid(2, null);
    engine.submitBid(3, null);

    // Give seat 0 a Joker and activate PRESSURE on seat 1
    engine.players[0].hand.push({ id: 'jk_test', rank: RANKS.JOKER, suit: '★', isJoker: true });
    assert.equal(engine.useKoz(0, 'PRESSURE'), true);
    assert.equal(engine.gambit.pressureTarget, 1);

    engine.playCards(0, [engine.players[0].hand[0].id]);
    assert.equal(engine.currentTurnIndex, 1);

    // Playing only 1 card while pressured with >=2 cards in hand must be rejected
    assert.equal(engine.playCards(1, [engine.players[1].hand[0].id]), false);
    // Playing 2 cards succeeds
    assert.equal(engine.playCards(1, [engine.players[1].hand[0].id, engine.players[1].hand[1].id]), true);

    // Safe Token test
    engine.pendingShooterIndex = 1;
    engine.chamberSlot = 0;
    engine.bulletSlots = [0];
    engine.bulletSlot = 0;
    engine.gambit.safeTokens[1] = 1;

    assert.equal(engine.useSafeToken(1), true);
    assert.equal(engine.gambit.safeTokens[1], 0);
    assert.equal(engine.bulletSlots.includes(0), false);
  });
});
