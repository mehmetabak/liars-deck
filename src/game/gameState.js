// Liar's Deck & Russian Roulette Core Game Engine

export const RANKS = {
  ACE: 'A',
  KING: 'K',
  QUEEN: 'Q',
  JOKER: 'JOKER',
};

export const SUITS = ['♠', '♥', '♣', '♦'];

// Game mode constants
export const GAME_MODES = {
  CLASSIC: 'CLASSIC',
  GAMBIT: 'GAMBIT',
};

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
    this.bulletCount = 1; // Number of live rounds in chamber (1..6)
    this.bulletSlots = [0]; // Array of chamber indices containing live rounds
    this.bulletSlot = 0; // Legacy reference for backwards compatibility
    this.shotsFired = 0;

    this.roundNumber = 1;
    this.phase = 'LOBBY'; // LOBBY, BID_PHASE, PLAYING, CHALLENGE_REVEAL, ROULETTE_TENSION, GAME_OVER
    this.pendingShooterIndex = null;
    this.onStateChange = null;

    // Game Mode
    this.gameMode = GAME_MODES.CLASSIC;

    // === GAMBIT MODE STATE ===
    this.gambit = {
      burnUsed: [],       // per-player boolean: true if burn action used this game
      retractUsed: [],    // per-player boolean: true if retract used this round
      safeTokens: [],     // per-player count (0-2)
      tokenEarnCount: [], // per-player total times a safe token was earned (max 2 lifetime)
      shieldActive: false,// if a SHIELD koz is active for this roulette pull
      pressureTarget: -1, // seat index forced to play 2 cards next turn (-1 = none)
      bidPhase: null,     // { bids: [{seat, rank}], currentBidderIndex, isComplete }
    };
  }

  // Initialize a new match with 3 or 4 players (mix of humans and bots)
  startNewGame(playerList, startingLives = 2, gameMode = GAME_MODES.CLASSIC, bulletCount = 1) {
    this.startingLives = Math.max(1, Math.min(2, Number(startingLives) || 2));
    this.gameMode = gameMode || GAME_MODES.CLASSIC;
    this.bulletCount = Math.max(1, Math.min(6, Number(bulletCount) || 1));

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

    // Reset Gambit state
    if (this.gameMode === GAME_MODES.GAMBIT) {
      this.gambit.burnUsed = this.players.map(() => false);
      this.gambit.retractUsed = this.players.map(() => false);
      this.gambit.safeTokens = this.players.map(() => 0);
      this.gambit.tokenEarnCount = this.players.map(() => 0);
      this.gambit.shieldActive = false;
      this.gambit.pressureTarget = -1;
      this.gambit.bidPhase = null;
    }

    this.startNewRound();
  }

  resetChamber() {
    this.chamberSlot = 0;
    this.shotsFired = 0;
    const allSlots = [0, 1, 2, 3, 4, 5];
    for (let i = allSlots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allSlots[i], allSlots[j]] = [allSlots[j], allSlots[i]];
    }
    const count = Math.max(1, Math.min(6, Number(this.bulletCount) || 1));
    this.bulletSlots = allSlots.slice(0, count);
    this.bulletSlot = this.bulletSlots[0];
  }

  // Get current odds of bullet firing (e.g., "1/6", "2/5", "3/4")
  getChamberOdds() {
    // If this is a remote client with host-provided odds, use those directly
    // (client doesn't receive chamberSlot/bulletSlots for security)
    if (this._remoteChamberOdds !== undefined) {
      return this._remoteChamberOdds;
    }

    const remainingChambers = Math.max(1, this.chamberTotal - this.shotsFired);
    // Count bullets only in unplayed chamber slots (from chamberSlot onwards)
    let remainingBullets = 0;
    if (this.bulletSlots && this.bulletSlots.length > 0) {
      for (const slot of this.bulletSlots) {
        if (slot >= this.chamberSlot) {
          remainingBullets++;
        }
      }
    }
    // Fallback: if no bullet tracking data (e.g. remote client), use bulletCount
    if (remainingBullets === 0 && this.shotsFired === 0) {
      remainingBullets = Math.max(1, Number(this.bulletCount) || 1);
    }
    return `${remainingBullets}/${remainingChambers}`;
  }

  // Start a fresh round with new target and freshly dealt cards
  startNewRound() {
    this.roundNumber++;

    // Reset per-round gambit state
    if (this.gameMode === GAME_MODES.GAMBIT) {
      this.gambit.retractUsed = this.players.map(() => false);
      this.gambit.shieldActive = false;
      this.gambit.pressureTarget = -1;
    }

    // In Gambit mode, start with bid phase instead of random target
    if (this.gameMode === GAME_MODES.GAMBIT) {
      this.centerPot = [];
      this.lastPlayedAction = null;
      this.dealHands();
      this.startBidPhase();
    } else {
      // Classic mode: pick random target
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
  }

  // Create full deck and distribute to alive players
  dealHands() {
    let deck = [];
    const isGambit = this.gameMode === GAME_MODES.GAMBIT;
    const perRank = isGambit ? 7 : 6; // 20 cards in Classic (6x3+2), 25 cards in Gambit (7x3+4) so 4 players each get 6 cards
    const jokerCount = isGambit ? 4 : 2;
    const cardsPerPlayer = isGambit ? 6 : 5;

    for (let i = 0; i < perRank; i++) deck.push({ rank: RANKS.ACE, suit: SUITS[i % 4], isJoker: false, id: `r${this.roundNumber}_A_${i}` });
    for (let i = 0; i < perRank; i++) deck.push({ rank: RANKS.KING, suit: SUITS[i % 4], isJoker: false, id: `r${this.roundNumber}_K_${i}` });
    for (let i = 0; i < perRank; i++) deck.push({ rank: RANKS.QUEEN, suit: SUITS[i % 4], isJoker: false, id: `r${this.roundNumber}_Q_${i}` });

    // Jokers (2 in Classic, 4 in Gambit)
    for (let j = 1; j <= jokerCount; j++) {
      deck.push({ rank: RANKS.JOKER, suit: '★', isJoker: true, id: `r${this.roundNumber}_J_${j}` });
    }

    // Shuffle deck
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    // Deal cards to alive players
    this.players.forEach(p => {
      if (!p.isDead) {
        p.hand = deck.splice(0, cardsPerPlayer);
      } else {
        p.hand = [];
      }
    });
  }

  // ==========================================
  // === GAMBIT MODE: BID PHASE ===
  // ==========================================

  startBidPhase() {
    const alivePlayers = this.players.filter(p => !p.isDead);
    if (alivePlayers.length === 0) return;

    this.phase = 'BID_PHASE';
    const firstAlive = alivePlayers[0].seat;

    this.gambit.bidPhase = {
      bids: [],
      currentBidderIndex: firstAlive,
      isComplete: false,
      totalBidders: alivePlayers.length,
      bidsReceived: 0,
    };

    this.notifyState({ isNewRound: true, bidPhaseStarted: true });
  }

  submitBid(playerIndex, rank) {
    const pIdx = Number(playerIndex);
    if (this.phase !== 'BID_PHASE') return false;
    if (!this.gambit.bidPhase) return false;
    if (this.gambit.bidPhase.currentBidderIndex !== pIdx) return false;

    const player = this.players[pIdx];
    if (!player || player.isDead) return false;

    // rank can be null (PAS) or 'A', 'K', 'Q'
    if (rank && ![RANKS.ACE, RANKS.KING, RANKS.QUEEN].includes(rank)) return false;

    if (rank) {
      this.gambit.bidPhase.bids.push({ seat: pIdx, rank, playerName: player.name });
    }
    this.gambit.bidPhase.bidsReceived++;

    // Find next alive player
    const total = this.players.length;
    let next = (pIdx + 1) % total;
    let attempts = 0;
    while ((this.players[next].isDead || next === pIdx) && attempts < total) {
      next = (next + 1) % total;
      attempts++;
    }

    // Check if all alive players have bid
    const alivePlayers = this.players.filter(p => !p.isDead);
    if (this.gambit.bidPhase.bidsReceived >= alivePlayers.length) {
      this.completeBidPhase();
    } else {
      this.gambit.bidPhase.currentBidderIndex = next;
      this.notifyState({ bidUpdate: true });
    }
    return true;
  }

  completeBidPhase() {
    const bids = this.gambit.bidPhase.bids;

    if (bids.length > 0) {
      // Last bid wins (son teklif kazanır)
      const winningBid = bids[bids.length - 1];
      this.tableTarget = winningBid.rank;
      this.currentTurnIndex = winningBid.seat; // İhale kazanan ilk oynar
    } else {
      // Kimse bid yapmadıysa rastgele hedef
      const targets = [RANKS.ACE, RANKS.KING, RANKS.QUEEN];
      this.tableTarget = targets[Math.floor(Math.random() * targets.length)];
      this.advanceToNextAlivePlayer(false);
    }

    this.gambit.bidPhase.isComplete = true;
    this.phase = 'PLAYING';
    this.notifyState({ bidPhaseComplete: true, winningBid: bids[bids.length - 1] || null });
  }

  // ==========================================
  // === GAMBIT MODE: BURN CARD ===
  // ==========================================

  burnCard(playerIndex, cardId) {
    const pIdx = Number(playerIndex);
    if (this.gameMode !== GAME_MODES.GAMBIT) return false;
    if (this.phase !== 'PLAYING') return false;
    if (Number(this.currentTurnIndex) !== pIdx) return false;

    const player = this.players[pIdx];
    if (!player || player.isDead) return false;
    if (this.gambit.burnUsed[pIdx]) return false; // Oyun başına 1 kez
    if (!player.hand || player.hand.length === 0) return false;

    // Remove the card from hand silently (no one sees it)
    const cardIndex = player.hand.findIndex(c => c.id === cardId);
    if (cardIndex === -1) return false;

    const burnedCard = player.hand.splice(cardIndex, 1)[0];
    this.gambit.burnUsed[pIdx] = true;

    // Advance turn (burn uses the turn)
    this.advanceToNextAlivePlayer(true);
    this.notifyState({
      gambitAction: {
        type: 'BURN',
        playerIndex: pIdx,
        playerName: player.name,
      },
    });
    return true;
  }

  // ==========================================
  // === GAMBIT MODE: RETRACT ===
  // ==========================================

  retractLastPlay(playerIndex) {
    const pIdx = Number(playerIndex);
    if (this.gameMode !== GAME_MODES.GAMBIT) return false;
    if (this.phase !== 'PLAYING') return false;
    if (Number(this.currentTurnIndex) !== pIdx) return false;
    if (this.gambit.retractUsed[pIdx]) return false; // Round başına 1 kez

    const player = this.players[pIdx];
    if (!player || player.isDead) return false;

    // Find this player's last action in centerPot
    let lastOwnActionIdx = -1;
    for (let i = this.centerPot.length - 1; i >= 0; i--) {
      if (this.centerPot[i].playerIndex === pIdx) {
        lastOwnActionIdx = i;
        break;
      }
    }
    if (lastOwnActionIdx === -1) return false;

    // Return cards to hand
    const retracted = this.centerPot.splice(lastOwnActionIdx, 1)[0];
    player.hand = player.hand.concat(retracted.cards);
    this.gambit.retractUsed[pIdx] = true;

    // If retracted action was the lastPlayedAction, update it
    if (this.lastPlayedAction && this.lastPlayedAction.playerIndex === pIdx) {
      // Find the previous action by someone else
      this.lastPlayedAction = this.centerPot.length > 0
        ? this.centerPot[this.centerPot.length - 1]
        : null;
    }

    // Player gets to play again (no turn advance)
    this.notifyState({
      gambitAction: {
        type: 'RETRACT',
        playerIndex: pIdx,
        playerName: player.name,
        cardCount: retracted.cards.length,
      },
    });
    return true;
  }

  // ==========================================
  // === GAMBIT MODE: KOZ (JOKER ABILITY) ===
  // ==========================================

  useKoz(playerIndex, kozType) {
    const pIdx = Number(playerIndex);
    if (this.gameMode !== GAME_MODES.GAMBIT) return false;
    if (this.phase !== 'PLAYING') return false;

    const player = this.players[pIdx];
    if (!player || player.isDead) return false;

    // Check player has a joker
    const jokerIdx = player.hand.findIndex(c => c.isJoker);
    if (jokerIdx === -1) return false;

    if (!['SHIELD', 'PRESSURE'].includes(kozType)) return false;

    // Remove the joker from hand
    player.hand.splice(jokerIdx, 1);

    if (kozType === 'SHIELD') {
      // KALE: next roulette pull for this round has halved odds
      this.gambit.shieldActive = true;
    } else if (kozType === 'PRESSURE') {
      // BASKILAMA: next player must play at least 2 cards
      const total = this.players.length;
      let nextSeat = (pIdx + 1) % total;
      let attempts = 0;
      while (this.players[nextSeat].isDead && attempts < total) {
        nextSeat = (nextSeat + 1) % total;
        attempts++;
      }
      this.gambit.pressureTarget = nextSeat;
    }

    this.notifyState({
      gambitAction: {
        type: 'KOZ',
        kozType,
        playerIndex: pIdx,
        playerName: player.name,
      },
    });
    return true;
  }

  // ==========================================
  // === GAMBIT MODE: SAFE TOKEN ===
  // ==========================================

  useSafeToken(playerIndex) {
    const pIdx = Number(playerIndex);
    if (this.gameMode !== GAME_MODES.GAMBIT) return false;
    if (this.pendingShooterIndex !== pIdx) return false;

    if (!this.gambit.safeTokens[pIdx] || this.gambit.safeTokens[pIdx] <= 0) return false;

    // Shift bullet out of current chamber if present
    this.gambit.safeTokens[pIdx]--;
    if (this.bulletSlots && this.bulletSlots.includes(this.chamberSlot)) {
      const emptySlots = [0, 1, 2, 3, 4, 5].filter(s => s !== this.chamberSlot && !this.bulletSlots.includes(s));
      if (emptySlots.length > 0) {
        this.bulletSlots = this.bulletSlots.filter(s => s !== this.chamberSlot);
        this.bulletSlots.push(emptySlots[0]);
        this.bulletSlot = this.bulletSlots[0];
      }
    } else {
      this.bulletSlot = (this.bulletSlot + 1) % this.chamberTotal;
    }

    this.notifyState({
      gambitAction: {
        type: 'SAFE_TOKEN',
        playerIndex: pIdx,
        playerName: this.players[pIdx].name,
        tokensRemaining: this.gambit.safeTokens[pIdx],
      },
    });
    return true;
  }

  // A player places 1-4 cards face down with a claim
  playCards(playerIndex, cardIds) {
    const pIdx = Number(playerIndex);
    if (this.phase !== 'PLAYING' || Number(this.currentTurnIndex) !== pIdx) return false;

    const player = this.players[pIdx];
    if (!player || player.isDead) return false;

    if (!cardIds || cardIds.length === 0 || cardIds.length > 4) return false;

    // Gambit: PRESSURE check — must play at least 2 cards
    if (this.gameMode === GAME_MODES.GAMBIT && this.gambit.pressureTarget === pIdx) {
      if (cardIds.length < 2 && player.hand.length >= 2) return false;
      this.gambit.pressureTarget = -1; // Clear after enforced
    }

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
    const isLiveSlot = this.bulletSlots ? this.bulletSlots.includes(this.chamberSlot) : (this.chamberSlot === this.bulletSlot);

    // Gambit: SHIELD halves the effective chamber count
    let effectiveBulletFired;
    if (this.gameMode === GAME_MODES.GAMBIT && this.gambit.shieldActive) {
      // 50% chance of "dodging" via shield
      effectiveBulletFired = isLiveSlot && (Math.random() >= 0.5);
      this.gambit.shieldActive = false;
    } else {
      effectiveBulletFired = isLiveSlot;
    }

    this.shotsFired++;
    this.chamberSlot++;

    let result = {
      shooterIndex: this.pendingShooterIndex,
      shooterName: shooter.name,
      isBang: effectiveBulletFired,
      livesRemaining: shooter.lives,
      isDead: false,
      shieldUsed: this.gameMode === GAME_MODES.GAMBIT && !effectiveBulletFired && isLiveSlot,
    };

    if (effectiveBulletFired) {
      // BANG! Bullet hits
      shooter.lives--;
      result.livesRemaining = shooter.lives;

      if (shooter.lives <= 0) {
        shooter.isDead = true;
        result.isDead = true;
      }

      // Gun needs reloading and respinning after a live bullet fired
      this.resetChamber();
    } else {
      // If cylinder cycled completely (all 6 chambers shot)
      if (this.chamberSlot >= this.chamberTotal) {
        this.resetChamber();
      }

      if (this.gameMode === GAME_MODES.GAMBIT) {
        // Gambit: survivor earns a Safe Token (max 2 held, max 2 earned total per game)
        const shooterIdx = this.pendingShooterIndex;
        const totalEarned = (this.gambit.tokenEarnCount && this.gambit.tokenEarnCount[shooterIdx]) || 0;
        if (this.gambit.safeTokens[shooterIdx] < 2 && totalEarned < 2) {
          this.gambit.safeTokens[shooterIdx]++;
          if (!this.gambit.tokenEarnCount) this.gambit.tokenEarnCount = this.players.map(() => 0);
          this.gambit.tokenEarnCount[shooterIdx]++;
          result.tokenEarned = true;
          result.totalTokens = this.gambit.safeTokens[shooterIdx];
        }
      }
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

  // Get gambit state snapshot for serialization
  getGambitState() {
    if (this.gameMode !== GAME_MODES.GAMBIT) return null;
    return {
      burnUsed: [...this.gambit.burnUsed],
      retractUsed: [...this.gambit.retractUsed],
      safeTokens: [...this.gambit.safeTokens],
      tokenEarnCount: this.gambit.tokenEarnCount ? [...this.gambit.tokenEarnCount] : [],
      shieldActive: this.gambit.shieldActive,
      pressureTarget: this.gambit.pressureTarget,
      bidPhase: this.gambit.bidPhase ? { ...this.gambit.bidPhase } : null,
    };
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
        gameMode: this.gameMode,
        bulletCount: this.bulletCount || 1,
        gambit: this.getGambitState(),
        ...extraData,
      });
    }
  }
}
