import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine, GAME_MODES, RANKS } from '../src/game/gameState.js';
import { BotAI } from '../src/game/botAI.js';

describe('BotAI', () => {
  it('returns PASS when hand is empty and there is no challengeable action', () => {
    const engine = new GameEngine();
    engine.startNewGame(
      [
        { id: 'p0', name: 'Host', isBot: false },
        { id: 'b1', name: 'Bot', isBot: true, botType: 'ANALYST' },
      ],
      2,
      GAME_MODES.CLASSIC,
      1
    );

    const bot = engine.players[1];
    bot.hand = [];
    engine.lastPlayedAction = null;

    const ai = new BotAI(engine);
    const decision = ai.makeTurnDecision(bot);
    assert.equal(decision.action, 'PASS');
  });

  it('plays valid card IDs from its own hand and never self-challenges', () => {
    const engine = new GameEngine();
    engine.startNewGame(
      [
        { id: 'p0', name: 'Host', isBot: false },
        { id: 'b1', name: 'Bot', isBot: true, botType: 'GAMBLER' },
      ],
      2,
      GAME_MODES.CLASSIC,
      1
    );

    const bot = engine.players[1];
    // Simulate bot's own previous action still on the table
    engine.lastPlayedAction = {
      playerIndex: 1,
      playerName: bot.name,
      cards: [{ id: 'prev', rank: RANKS.ACE, suit: '♠', isJoker: false }],
      claimCount: 3,
      claimRank: engine.tableTarget,
    };

    const ai = new BotAI(engine);
    const decision = ai.makeTurnDecision(bot);

    assert.equal(decision.action, 'PLAY_CARDS');
    assert.ok(decision.cardIds.length >= 1);
    const handIds = new Set(bot.hand.map((c) => c.id));
    for (const id of decision.cardIds) {
      assert.ok(handIds.has(id), 'Bot must only play cards in its hand');
    }
  });
});
