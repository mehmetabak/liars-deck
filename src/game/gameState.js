// Liar's Deck & Russian Roulette Core Game Engine

export const RANKS = {
  ACE: 'A',
  KING: 'K',
  QUEEN: 'Q',
  JOKER: 'JOKER',
};

export const SUITS = ['♠', '♥', '♣', '♦'];

export class GameEngine {
  constructor() {
    this.players = []; // { id, name, isBot, botType, seat, hand: [], lives: 2, isDead: false }
    this.currentTurnIndex = 0;
    this.tableTarget = RANKS.ACE; // Current round claim target
    this.centerPot = []; // { playerIndex, cards: [], claimCount, claimRank }
    this.lastPlayedAction = null;

    // Russian Roulette Chamber
    this.chamberTotal = 6;
    this.chamberSlot = 0;
    this.bulletSlot = 0; // Where the live round is (0..5)
    this.shotsFired = 0;

    this.roundNumber = 1;
    this.phase = 'LOBBY'; // LOBBY, PLAYING, CHALLENGE_REVEAL, ROULETTE_TENSION, GAME_OVER
    this.pendingShooterIndex = null;
    this.onStateChange = null;
  }

  // Initialize a new match with 3 or 4 players (mix of humans and bots)
  startNewGame(playerList, startingLives = 2) {
    this.startingLives = Math.max(1, Math.min(2, Number(startingLives) || 2));
    this.players = playerList.map((p, idx) => ({
      id: p.id || `player_${idx}`,
      name: p.name || `Oyuncu ${idx + 1}`,
      isBot: !!p.isBot,
      botType: p.botType || 'BALANCED',
      seat: idx,
      hand: [],
      lives: this.startingLives, // 1 or 2 lives as selected
      isDead: false,
    }));

    this.roundNumber = 1;
    this.resetChamber();
    this.startNewRound();
  }

  resetChamber() {
    this.chamberSlot = 0;
    this.shotsFired = 0;
    this.bulletSlot = Math.floor(Math.random() * this.chamberTotal);
  }

  // Get current odds of bullet firing (e.g., "1/6", "1/5", "1/2")
  getChamberOdds() {
    const remainingChambers = this.chamberTotal - this.shotsFired;
    return `1/${Math.max(1, remainingChambers)}`;
  }

  // Start a fresh round with new target and freshly dealt cards
  startNewRound() {
    this.roundNumber++;
    // Pick random target between ACE, KING, QUEEN
    const targets = [RANKS.ACE, RANKS.KING, RANKS.QUEEN];
    this.tableTarget = targets[Math.floor(Math.random() * targets.length)];

    this.centerPot = [];
    this.lastPlayedAction = null;
    this.dealHands();
    this.phase = 'PLAYING';

    // Find next alive player for turn
    this.advanceToNextAlivePlayer(false);
    this.notifyState({ isNewRound: true });
  }

  // Create full deck and distribute to alive players
  dealHands() {
    let deck = [];

    // 6 Aces, 6 Kings, 6 Queens, 2 Jokers
    for (let i = 0; i < 6; i++) deck.push({ rank: RANKS.ACE, suit: SUITS[i % 4], isJoker: false, id: `r${this.roundNumber}_A_${i}` });
    for (let i = 0; i < 6; i++) deck.push({ rank: RANKS.KING, suit: SUITS[i % 4], isJoker: false, id: `r${this.roundNumber}_K_${i}` });
    for (let i = 0; i < 6; i++) deck.push({ rank: RANKS.QUEEN, suit: SUITS[i % 4], isJoker: false, id: `r${this.roundNumber}_Q_${i}` });
    deck.push({ rank: RANKS.JOKER, suit: '★', isJoker: true, id: `r${this.roundNumber}_J_1` });
    deck.push({ rank: RANKS.JOKER, suit: '★', isJoker: true, id: `r${this.roundNumber}_J_2` });

    // Shuffle deck
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    // Deal 5 cards each to alive players
    this.players.forEach(p => {
      if (!p.isDead) {
        p.hand = deck.splice(0, 5);
      } else {
        p.hand = [];
      }
    });
  }

  // A player places 1-4 cards face down with a claim
  playCards(playerIndex, cardIds) {
    const pIdx = Number(playerIndex);
    if (this.phase !== 'PLAYING' || Number(this.currentTurnIndex) !== pIdx) return false;

    const player = this.players[pIdx];
    if (!player || player.isDead) return false;

    if (!cardIds || cardIds.length === 0 || cardIds.length > 4) return false;

    // Extract cards from player hand
    let playedCards = [];
    player.hand = (player.hand || []).filter(c => {
      if (cardIds.includes(c.id)) {
        playedCards.push(c);
        return false;
      }
      return true;
    });

    // Bulletproof Fallback: If card IDs didn't match (e.g. slight network desync),
    // gracefully extract requested count from player's hand so cards are never lost or ignored
    if (playedCards.length === 0 && player.hand.length > 0) {
      const needed = Math.min(cardIds.length, player.hand.length);
      playedCards = player.hand.splice(0, needed);
    }

    const action = {
      playerIndex: pIdx,
      playerName: player.name,
      cards: playedCards,
      claimCount: playedCards.length,
      claimRank: this.tableTarget,
    };

    this.centerPot.push(action);
    this.lastPlayedAction = action;

    // Advance turn to next player
    this.advanceToNextAlivePlayer(true);
    this.notifyState();
    return true;
  }

  // A player with no cards passes their turn
  passTurn(playerIndex) {
    const pIdx = Number(playerIndex);
    if (this.phase !== 'PLAYING' || Number(this.currentTurnIndex) !== pIdx) return false;

    const player = this.players[pIdx];
    if (!player || player.isDead) return false;

    // Masadaki son kartlar halen geçerlidir; pas geçen oyuncudan sonraki oyuncular
    // masadaki son kartlara 'YALANCISIN!' diyerek meydan okuyabilir.
    // Bu yüzden this.lastPlayedAction bilerek temizlenmez, korunur!

    // Advance turn to next alive player
    this.advanceToNextAlivePlayer(true);

    const alivePlayers = this.players.filter(p => !p.isDead);
    const anyCardsRemaining = alivePlayers.some(p => p.hand && p.hand.length > 0);

    if (!anyCardsRemaining && alivePlayers.length > 1) {
      this.notifyState({
        lastPass: { playerIndex: pIdx, playerName: player.name },
        allCardsExhausted: true,
      });
      setTimeout(() => {
        if (this.phase === 'PLAYING') {
          this.startNewRound();
        }
      }, 1600);
    } else {
      this.notifyState({
        lastPass: { playerIndex: pIdx, playerName: player.name },
      });
    }

    return true;
  }

  // Call "LIAR!" on the previous player who played cards to the table
  callLiar(challengerIndex) {
    const cIdx = Number(challengerIndex);
    if (this.phase !== 'PLAYING' || Number(this.currentTurnIndex) !== cIdx) return false;
    if (!this.lastPlayedAction) return false;
    // Bir oyuncu tur dönüp kendisine gelse bile kendi attığı kartlara blöf diyemez
    if (this.lastPlayedAction.playerIndex === cIdx) return false;

    const challenger = this.players[challengerIndex];
    const accused = this.players[this.lastPlayedAction.playerIndex];

    this.phase = 'CHALLENGE_REVEAL';

    // Verify if accused lied
    const playedCards = this.lastPlayedAction.cards;
    const isBluff = playedCards.some(c => !c.isJoker && c.rank !== this.tableTarget);

    let shooterIndex = null;
    let challengeResult = {};

    if (isBluff) {
      // Accused bluffed and got CAUGHT!
      shooterIndex = this.lastPlayedAction.playerIndex;
      challengeResult = {
        wasBluff: true,
        shooterIndex,
        accusedIndex: shooterIndex,
        accusedName: accused.name,
        challengerIndex,
        challengerName: challenger.name,
        revealedCards: playedCards,
        tableTarget: this.tableTarget,
        message: `${accused.name} YALAN SÖYLEDİ! BLÖF YAKALANDI!`,
      };
    } else {
      // Accused was telling the truth! Challenger made a false accusation!
      shooterIndex = challengerIndex;
      challengeResult = {
        wasBluff: false,
        shooterIndex,
        accusedIndex: this.lastPlayedAction.playerIndex,
        accusedName: accused.name,
        challengerIndex,
        challengerName: challenger.name,
        revealedCards: playedCards,
        tableTarget: this.tableTarget,
        message: `${accused.name} DOĞRU SÖYLÜYORDU! ${challenger.name} CEZALANDIRILACAK!`,
      };
    }

    this.pendingShooterIndex = shooterIndex;
    this.notifyState({ challengeResult });
    return challengeResult;
  }

  // Execute Russian roulette trigger pull for pending shooter
  pullRouletteTrigger() {
    if (this.pendingShooterIndex === null) return null;

    const shooter = this.players[this.pendingShooterIndex];
    const isBulletFired = (this.chamberSlot === this.bulletSlot);

    this.shotsFired++;
    this.chamberSlot++;

    let result = {
      shooterIndex: this.pendingShooterIndex,
      shooterName: shooter.name,
      isBang: isBulletFired,
      livesRemaining: shooter.lives,
      isDead: false,
    };

    if (isBulletFired) {
      // BANG! Bullet hits
      shooter.lives--;
      result.livesRemaining = shooter.lives;

      if (shooter.lives <= 0) {
        shooter.isDead = true;
        result.isDead = true;
      }

      // Gun needs reloading and respinning after a live bullet fired
      this.resetChamber();
    }

    // Check if game is over (only 1 player alive)
    const alivePlayers = this.players.filter(p => !p.isDead);
    if (alivePlayers.length <= 1) {
      this.phase = 'GAME_OVER';
      result.winner = alivePlayers[0] || null;
    } else {
      // Reset for next round
      this.pendingShooterIndex = null;
    }

    this.notifyState({ rouletteResult: result });
    return result;
  }

  advanceToNextAlivePlayer(fromCurrent = true) {
    const total = this.players.length;
    let next = fromCurrent ? (this.currentTurnIndex + 1) % total : this.currentTurnIndex;
    let attempts = 0;

    while (this.players[next].isDead && attempts < total) {
      next = (next + 1) % total;
      attempts++;
    }

    this.currentTurnIndex = next;

    // Check if all alive players have exhausted their cards in the current round
    const alivePlayers = this.players.filter(p => !p.isDead);
    const anyCardsRemaining = alivePlayers.some(p => p.hand && p.hand.length > 0);
    if (!anyCardsRemaining && alivePlayers.length > 1 && this.phase === 'PLAYING') {
      setTimeout(() => {
        if (this.phase === 'PLAYING') {
          this.startNewRound();
        }
      }, 1500);
    }
  }

  notifyState(extraData = {}) {
    if (this.onStateChange) {
      this.onStateChange({
        players: this.players,
        currentTurnIndex: this.currentTurnIndex,
        tableTarget: this.tableTarget,
        centerPotCount: this.centerPot.reduce((acc, p) => acc + p.cards.length, 0),
        lastAction: this.lastPlayedAction,
        chamberOdds: this.getChamberOdds(),
        shotsFired: this.shotsFired,
        phase: this.phase,
        pendingShooterIndex: this.pendingShooterIndex,
        startingLives: this.startingLives || 2,
        ...extraData,
      });
    }
  }
}
