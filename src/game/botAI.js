// Intelligent Bot AI System for Liar's Deck
// Simulates human-like bluffing, suspicion, and tension

export class BotAI {
  constructor(engine) {
    this.engine = engine;
  }

  // Make a turn decision for a bot
  makeTurnDecision(botPlayer) {
    const hand = botPlayer.hand;
    const target = this.engine.tableTarget;
    const lastAction = this.engine.lastPlayedAction;
    const botType = botPlayer.botType || 'BALANCED';

    // 1. Should the bot challenge ("LIAR!") the previous player?
    if (lastAction && lastAction.playerIndex !== botPlayer.seat) {
      const shouldChallenge = this.evaluateChallenge(botPlayer, lastAction, botType);
      if (shouldChallenge) {
        return { action: 'CALL_LIAR' };
      }
    }

    // 2. If the bot has no cards left in hand, it cannot play and must PASS!
    if (!hand || hand.length === 0) {
      return { action: 'PASS' };
    }

    // 3. Otherwise, decide which cards to play and whether to bluff
    const matchingCards = hand.filter(c => c.rank === target || c.isJoker);
    const nonMatchingCards = hand.filter(c => c.rank !== target && !c.isJoker);

    let cardsToPlay = [];

    // Decision based on personality and hand state
    if (matchingCards.length > 0) {
      // Has honest cards
      if (botType === 'GAMBLER' && nonMatchingCards.length > 0 && Math.random() < 0.4) {
        // Gambler occasionally bluffs even when having real cards!
        cardsToPlay = [nonMatchingCards[0]];
      } else {
        // Play 1 or 2 matching cards honestly
        const count = Math.min(matchingCards.length, Math.random() < 0.3 ? 2 : 1);
        cardsToPlay = matchingCards.slice(0, count);
      }
    } else {
      // Must bluff because has NO matching cards!
      const bluffCount = botType === 'GAMBLER' && Math.random() < 0.35 ? 2 : 1;
      cardsToPlay = nonMatchingCards.slice(0, Math.min(bluffCount, nonMatchingCards.length));
    }

    return {
      action: 'PLAY_CARDS',
      cardIds: cardsToPlay.map(c => c.id),
      claimedCount: cardsToPlay.length,
    };
  }

  // Evaluate if previous player is bluffing
  evaluateChallenge(botPlayer, lastAction, botType) {
    const claimCount = lastAction.claimCount;
    const hand = botPlayer.hand;
    const target = this.engine.tableTarget;

    // How many target cards are in this bot's hand?
    const myTargetCount = hand.filter(c => c.rank === target || c.isJoker).length;
    // Total matching cards in whole deck is ~6 + 2 Jokers = 8
    const remainingEstimated = Math.max(0, 8 - myTargetCount);

    let suspicionScore = 0;

    // 1. Playing 3 cards is extremely suspicious
    if (claimCount === 3) suspicionScore += 55;
    else if (claimCount === 2) suspicionScore += 25;
    else suspicionScore += 10;

    // 2. If the bot holds almost all target cards, previous player is almost certainly bluffing!
    if (myTargetCount >= 4) suspicionScore += 50;
    else if (myTargetCount >= 3) suspicionScore += 30;

    // 3. Chamber fear adjustment: If chamber is down to 1/2 or 1/1, bots are terrified of being wrong!
    const chamberOdds = this.engine.chamberTotal - this.engine.shotsFired;
    if (chamberOdds <= 2) {
      suspicionScore -= 30; // Fear penalty
    }

    // 4. Personality modifier
    if (botType === 'GAMBLER') suspicionScore += 20;
    if (botType === 'ANALYST') suspicionScore += (myTargetCount >= 3 ? 25 : -15);

    // Roll d100 vs suspicion threshold
    const roll = Math.random() * 100;
    return roll < suspicionScore;
  }
}
