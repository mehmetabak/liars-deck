import confetti from 'canvas-confetti';
import { GameScene } from './three/gameScene.js';
import { GameEngine, RANKS } from './game/gameState.js';
import { BotAI } from './game/botAI.js';
import { P2PNetwork } from './network/p2pNetwork.js';
import { securityGate } from './auth/securityGate.js';
import { soundEngine } from './audio/soundEngine.js';
import { ICONS } from './ui/icons.js';

class AppController {
  constructor() {
    this.scene = null;
    this.engine = new GameEngine();
    this.botAI = new BotAI(this.engine);
    this.network = null;
    this.selectedCardIds = new Set();
    this.localSeatIndex = 0;
    this.activeBotTimer = null;
    this.isCrtEnabled = true;
    this.selectedStartingLives = 2; // Default 2 lives

    // DOM Elements
    this.dom = {
      container: document.getElementById('app-container'),
      canvasContainer: document.getElementById('canvas-container'),
      screenFlash: document.getElementById('screen-flash'),
      crtOverlay: document.getElementById('crt-overlay'),
      btnCrtToggle: document.getElementById('btn-crt-toggle'),
      crtStatusLabel: document.getElementById('crt-status-label'),
      btnToggleCrtModal: document.getElementById('btn-toggle-crt-modal'),

      // Icons Slots
      brandIconSlot: document.getElementById('brand-icon-slot'),
      crtIconSlot: document.getElementById('crt-icon-slot'),
      audioIconSlot: document.getElementById('audio-icon-slot'),
      settingsIconSlot: document.getElementById('settings-icon-slot'),
      playIconSlot: document.getElementById('play-icon-slot'),
      liarIconSlot: document.getElementById('liar-icon-slot'),
      botIconSlot: document.getElementById('bot-icon-slot'),
      targetIconSlot: document.getElementById('target-icon-slot'),
      rouletteIconSlot: document.getElementById('roulette-icon-slot'),

      // Game Dashboard
      targetValue: document.getElementById('target-value'),
      chamberOdds: document.getElementById('chamber-odds-val'),
      chamberDotsContainer: document.getElementById('chamber-dots-container'),
      chamberSubText: document.getElementById('chamber-sub-text'),

      // Banners & Hand Rack
      centerBanner: document.getElementById('center-banner'),
      bannerTitle: document.getElementById('banner-title'),
      bannerSub: document.getElementById('banner-sub'),
      handRack: document.getElementById('hand-rack'),
      btnPlayCards: document.getElementById('btn-play-cards'),
      btnCallLiar: document.getElementById('btn-call-liar'),
      btnQuickBot: document.getElementById('btn-quick-bot'),
      selectedCountSpan: document.getElementById('selected-count'),
      btnAudioToggle: document.getElementById('btn-audio-toggle'),
      btnOpenSettings: document.getElementById('btn-open-settings'),

      // Modals
      modalSecurity: document.getElementById('modal-security'),
      inputSecurityPin: document.getElementById('input-security-pin'),
      btnSubmitSecurity: document.getElementById('btn-submit-security'),
      securityErrorMsg: document.getElementById('security-error-msg'),

      modalLobby: document.getElementById('modal-lobby'),
      inputPlayerName: document.getElementById('input-player-name'),
      inputRoomCode: document.getElementById('input-room-code'),
      btnCreateRoom: document.getElementById('btn-create-room'),
      btnJoinRoom: document.getElementById('btn-join-room'),
      btnPlaySolo: document.getElementById('btn-play-solo'),
      lobbyStatusMsg: document.getElementById('lobby-status-msg'),
      btnLives2: document.getElementById('btn-lives-2'),
      btnLives1: document.getElementById('btn-lives-1'),
      labelSelectedLives: document.getElementById('label-selected-lives'),

      modalRoulette: document.getElementById('modal-roulette'),
      rouletteVictimName: document.getElementById('roulette-victim-name'),
      rouletteModalOdds: document.getElementById('roulette-modal-odds'),
      btnPullTrigger: document.getElementById('btn-pull-trigger'),

      modalSettings: document.getElementById('modal-settings'),
      inputNewMasterPass: document.getElementById('input-new-master-pass'),
      btnSaveMasterPass: document.getElementById('btn-save-master-pass'),
      btnCloseSettings: document.getElementById('btn-close-settings'),
      btnLockGame: document.getElementById('btn-lock-game'),
    };

    this.init();
  }

  init() {
    // 1. Initialize Three.js 3D Scene
    this.scene = new GameScene(this.dom.canvasContainer);

    // 2. Setup Network
    this.network = new P2PNetwork(this.engine, this.onNetworkStatus.bind(this));

    // 3. Engine State Change Listener
    this.engine.onStateChange = this.onGameStateUpdate.bind(this);

    // 4. Setup Custom Vector Icons & CRT State
    this.setupIcons();
    this.initCrtState();

    // 5. Bind UI Events
    this.bindEvents();

    // 6. Check Security Gate (Vercel Private Protection)
    if (!securityGate.isAuthenticated()) {
      this.openSecurityModal();
    } else {
      this.openLobbyModal();
    }
  }

  setupIcons() {
    if (this.dom.brandIconSlot) this.dom.brandIconSlot.innerHTML = ICONS.CARDS;
    if (this.dom.audioIconSlot) this.dom.audioIconSlot.innerHTML = soundEngine.enabled ? ICONS.VOLUME : ICONS.MUTE;
    if (this.dom.settingsIconSlot) this.dom.settingsIconSlot.innerHTML = ICONS.GEAR;
    if (this.dom.playIconSlot) this.dom.playIconSlot.innerHTML = ICONS.CARDS;
    if (this.dom.liarIconSlot) this.dom.liarIconSlot.innerHTML = ICONS.CHALLENGE;
    if (this.dom.botIconSlot) this.dom.botIconSlot.innerHTML = ICONS.BOT;
    if (this.dom.rouletteIconSlot) this.dom.rouletteIconSlot.innerHTML = ICONS.REVOLVER;
    if (this.dom.targetIconSlot) this.dom.targetIconSlot.innerHTML = ICONS.CROWN;

    const modalLock = document.getElementById('modal-lock-icon');
    if (modalLock) modalLock.innerHTML = ICONS.LOCK;
    
    // Table selection / Lobby modal icons
    const modalDice = document.getElementById('modal-lobby-dice-icon');
    if (modalDice) modalDice.innerHTML = ICONS.DICE;
    const lobbyGlobe = document.getElementById('lobby-globe-icon');
    if (lobbyGlobe) lobbyGlobe.innerHTML = ICONS.GLOBE;
    const lobbyBot = document.getElementById('lobby-bot-icon');
    if (lobbyBot) lobbyBot.innerHTML = ICONS.BOT;
    const lobbyJoin = document.getElementById('lobby-join-icon');
    if (lobbyJoin) lobbyJoin.innerHTML = ICONS.JOIN;

    // Trigger modal icon
    const modalSkull = document.getElementById('modal-skull-icon');
    if (modalSkull) modalSkull.innerHTML = ICONS.SKULL;
    const triggerCrosshair = document.getElementById('trigger-crosshair-icon');
    if (triggerCrosshair) triggerCrosshair.innerHTML = ICONS.REVOLVER;

    // Settings modal icons
    const settingsCrt = document.getElementById('settings-crt-icon');
    if (settingsCrt) settingsCrt.innerHTML = ICONS.CRT;
    const settingsLock = document.getElementById('settings-lock-icon');
    if (settingsLock) settingsLock.innerHTML = ICONS.LOCK;
  }

  initCrtState() {
    const saved = localStorage.getItem('liars_deck_crt_enabled');
    this.isCrtEnabled = (saved !== 'false');
    this.applyCrtState();
  }

  toggleCrt() {
    this.isCrtEnabled = !this.isCrtEnabled;
    localStorage.setItem('liars_deck_crt_enabled', this.isCrtEnabled ? 'true' : 'false');
    this.applyCrtState();
    soundEngine.playClick();
  }

  applyCrtState() {
    if (this.dom.crtOverlay) {
      this.dom.crtOverlay.classList.toggle('disabled', !this.isCrtEnabled);
    }
    if (this.dom.crtStatusLabel) {
      this.dom.crtStatusLabel.textContent = `CRT: ${this.isCrtEnabled ? 'AÇIK' : 'KAPALI'}`;
    }
    if (this.dom.btnToggleCrtModal) {
      this.dom.btnToggleCrtModal.textContent = this.isCrtEnabled ? 'AÇIK' : 'KAPALI';
      this.dom.btnToggleCrtModal.className = `balatro-btn ${this.isCrtEnabled ? 'btn-play' : 'btn-secondary'}`;
    }
  }

  bindEvents() {
    // Audio user gesture unlock
    document.addEventListener('pointerdown', () => soundEngine.init(), { once: true });

    // CRT Toggles (Top bar & Settings modal)
    if (this.dom.btnCrtToggle) {
      this.dom.btnCrtToggle.addEventListener('click', () => this.toggleCrt());
    }
    if (this.dom.btnToggleCrtModal) {
      this.dom.btnToggleCrtModal.addEventListener('click', () => this.toggleCrt());
    }

    // Audio Toggle
    this.dom.btnAudioToggle.addEventListener('click', () => {
      soundEngine.enabled = !soundEngine.enabled;
      if (this.dom.audioIconSlot) {
        this.dom.audioIconSlot.innerHTML = soundEngine.enabled ? ICONS.VOLUME : ICONS.MUTE;
      }
      soundEngine.playClick();
    });

    // Security Gate Submit
    this.dom.btnSubmitSecurity.addEventListener('click', this.handleSecuritySubmit.bind(this));
    this.dom.inputSecurityPin.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.handleSecuritySubmit();
    });

    // Settings Modal
    this.dom.btnOpenSettings.addEventListener('click', () => {
      soundEngine.playClick();
      this.dom.inputNewMasterPass.value = securityGate.getActivePassword();
      this.applyCrtState();
      this.dom.modalSettings.style.display = 'flex';
    });

    this.dom.btnCloseSettings.addEventListener('click', () => {
      soundEngine.playClick();
      this.dom.modalSettings.style.display = 'none';
    });

    this.dom.btnSaveMasterPass.addEventListener('click', () => {
      const newPass = this.dom.inputNewMasterPass.value;
      if (securityGate.setCustomPassword(newPass)) {
        soundEngine.playClick();
        alert('Yeni parola başarıyla kaydedildi: ' + newPass);
        this.dom.modalSettings.style.display = 'none';
      }
    });

    this.dom.btnLockGame.addEventListener('click', () => {
      securityGate.lockSession();
      this.dom.modalSettings.style.display = 'none';
      this.openSecurityModal();
    });

    // Lobby Actions
    // Starting Lives Selection (2 Lives vs 1 Life)
    if (this.dom.btnLives2) {
      this.dom.btnLives2.addEventListener('click', () => {
        this.selectedStartingLives = 2;
        this.dom.btnLives2.className = 'balatro-btn btn-gold active-lives-btn';
        this.dom.btnLives1.className = 'balatro-btn btn-secondary';
        if (this.dom.labelSelectedLives) this.dom.labelSelectedLives.textContent = '2 CAN';
        soundEngine.playClick();
      });
    }
    if (this.dom.btnLives1) {
      this.dom.btnLives1.addEventListener('click', () => {
        this.selectedStartingLives = 1;
        this.dom.btnLives1.className = 'balatro-btn btn-gold active-lives-btn';
        this.dom.btnLives2.className = 'balatro-btn btn-secondary';
        if (this.dom.labelSelectedLives) this.dom.labelSelectedLives.textContent = '1 CAN';
        soundEngine.playClick();
      });
    }

    this.dom.btnPlaySolo.addEventListener('click', () => {
      soundEngine.playClick();
      this.startSoloGame();
    });

    this.dom.btnCreateRoom.addEventListener('click', async () => {
      soundEngine.playClick();
      const name = this.dom.inputPlayerName.value || 'Host';
      this.dom.lobbyStatusMsg.textContent = 'Oda kuruluyor (WebRTC)...';
      try {
        const code = await this.network.createRoom(null, name);
        this.dom.lobbyStatusMsg.textContent = `Oda hazır! Arkadaşlarınızla paylaşın: ${code}`;
        this.startSoloGame(name);
      } catch (err) {
        this.dom.lobbyStatusMsg.textContent = 'Hata: ' + err.message;
      }
    });

    this.dom.btnJoinRoom.addEventListener('click', async () => {
      soundEngine.playClick();
      const name = this.dom.inputPlayerName.value || 'Misafir';
      const code = this.dom.inputRoomCode.value;
      if (!code) {
        alert('Lütfen oda kodunu girin!');
        return;
      }
      this.dom.lobbyStatusMsg.textContent = 'Odaya bağlanılıyor...';
      try {
        await this.network.joinRoom(code, name);
        this.dom.modalLobby.style.display = 'none';
      } catch (err) {
        this.dom.lobbyStatusMsg.textContent = 'Bağlantı hatası: ' + err.message;
      }
    });

    // Gameplay Action Buttons
    this.dom.btnPlayCards.addEventListener('click', () => {
      if (this.selectedCardIds.size === 0) return;
      soundEngine.playCardSlide();
      const ids = Array.from(this.selectedCardIds);
      this.selectedCardIds.clear();

      // Animate selected cards tossing up from hand
      const selectedCards = this.dom.handRack.querySelectorAll('.balatro-card.selected');
      selectedCards.forEach(c => {
        c.style.transition = 'all 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.2)';
        c.style.transform = 'translateY(-180px) scale(0.6) rotate(15deg)';
        c.style.opacity = '0';
      });

      const myPlayer = this.engine.players[this.localSeatIndex];
      const playedCards = myPlayer?.hand ? myPlayer.hand.filter(c => ids.includes(c.id)) : [];

      this.scene.addPlayedCardsToTable(playedCards, this.localSeatIndex);
      this.network.sendAction('PLAY_CARDS', {
        seatIndex: this.localSeatIndex,
        cardIds: ids,
      });

      setTimeout(() => {
        this.updateHandUI(false);
      }, 300);
    });

    this.dom.btnCallLiar.addEventListener('click', () => {
      soundEngine.playLiarAlarm();
      this.triggerScreenShake('light');
      this.network.sendAction('CALL_LIAR', {
        seatIndex: this.localSeatIndex,
      });
    });

    // Quick Bot Substitution
    this.dom.btnQuickBot.addEventListener('click', () => {
      soundEngine.playClick();
      const botTypes = ['GAMBLER', 'ANALYST', 'WILDCARD'];
      const randomType = botTypes[Math.floor(Math.random() * botTypes.length)];
      const names = ['Korkusuz Ali', 'Matematikçi Can', 'Dengesiz Ece', 'Kumarbaz Selim'];
      const randomName = names[Math.floor(Math.random() * names.length)];

      const candidate = this.engine.players.find(p => p.seat !== this.localSeatIndex);
      if (candidate) {
        candidate.name = randomName;
        candidate.isBot = true;
        candidate.botType = randomType;
        this.showBanner(`${candidate.name} masaya katıldı!`, `Kişilik: ${randomType}`);
        this.onGameStateUpdate({});
      }
    });

    // Roulette Trigger Pull
    this.dom.btnPullTrigger.addEventListener('click', () => {
      this.dom.btnPullTrigger.disabled = true;
      this.network.sendAction('PULL_TRIGGER', {
        seatIndex: this.engine.pendingShooterIndex,
      });
    });
  }

  openSecurityModal() {
    this.dom.modalSecurity.style.display = 'flex';
    this.dom.inputSecurityPin.value = '';
    this.dom.securityErrorMsg.style.display = 'none';
  }

  handleSecuritySubmit() {
    soundEngine.playClick();
    const pin = this.dom.inputSecurityPin.value;
    if (securityGate.validatePasscode(pin)) {
      this.dom.modalSecurity.style.display = 'none';
      this.openLobbyModal();
    } else {
      soundEngine.playTriggerClick();
      this.dom.securityErrorMsg.style.display = 'block';
      this.triggerScreenShake('light');
    }
  }

  openLobbyModal() {
    this.dom.modalLobby.style.display = 'flex';
  }

  startSoloGame(playerName = 'Sen') {
    this.localSeatIndex = 0;
    this.network.isHost = true;
    this.dom.modalLobby.style.display = 'none';

    const playerList = [
      { id: 'player_me', name: playerName, isBot: false },
      { id: 'bot_1', name: 'Bot Ali (Kumarbaz)', isBot: true, botType: 'GAMBLER' },
      { id: 'bot_2', name: 'Bot Zeynep (Analist)', isBot: true, botType: 'ANALYST' },
      { id: 'bot_3', name: 'Bot Mert (Dengesiz)', isBot: true, botType: 'WILDCARD' },
    ];

    this.engine.startNewGame(playerList, this.selectedStartingLives);
    this.showBanner('OYUN BAŞLADI!', 'Masa hedefine göre kartlarınızı sürün veya blöf yapın.', 'turn');
    soundEngine.playVictory();
    this.updateHandUI(true);
  }

  onGameStateUpdate(data = {}) {
    // 1. Target Display & Icon
    const targetNames = {
      [RANKS.ACE]: 'ASLAR (A)',
      [RANKS.KING]: 'PAPAZLAR (K)',
      [RANKS.QUEEN]: 'KIZLAR (Q)',
    };
    this.dom.targetValue.textContent = targetNames[this.engine.tableTarget] || 'ASLAR (A)';
    if (this.dom.targetIconSlot) {
      this.dom.targetIconSlot.innerHTML = (this.engine.tableTarget === RANKS.ACE) ? ICONS.SPADE : ICONS.CROWN;
    }

    // 2. Chamber Odds & 6-Chamber Visualizer
    this.dom.chamberOdds.textContent = this.engine.getChamberOdds();
    this.dom.rouletteModalOdds.textContent = `RİSK: ${this.engine.getChamberOdds()}`;
    this.updateChamberDots();

    // 3. Seats HUD (Adaptive for 1 Can or 2 Can starting lives)
    const startingLives = this.engine.startingLives || data.startingLives || 2;
    this.engine.players.forEach((p) => {
      const seatCard = document.getElementById(`seat-card-${p.seat}`);
      const seatName = document.getElementById(`seat-name-${p.seat}`);
      const seatStatus = document.getElementById(`seat-status-${p.seat}`);
      const life1 = document.getElementById(`seat-${p.seat}-life-1`);
      const life2 = document.getElementById(`seat-${p.seat}-life-2`);

      if (seatCard && seatName && seatStatus) {
        seatName.textContent = p.name + (p.seat === this.localSeatIndex ? ' (SEN)' : '');
        seatStatus.textContent = p.isDead ? 'ELENDİ 💀' : `${p.hand.length} Kart`;

        seatCard.classList.toggle('active-turn', this.engine.currentTurnIndex === p.seat && !p.isDead);
        seatCard.classList.toggle('dead', p.isDead);

        if (life1) life1.classList.toggle('lost', p.lives < 1);
        if (life2) {
          if (startingLives === 1) {
            life2.style.display = 'none';
          } else {
            life2.style.display = 'block';
            life2.classList.toggle('lost', p.lives < 2);
          }
        }
      }
    });

    // 4. Update Hand UI
    const isNewDeal = !!data.isNewRound;
    this.updateHandUI(isNewDeal);

    // 5. Update Action Buttons
    const isMyTurn = (this.engine.currentTurnIndex === this.localSeatIndex) && (this.engine.phase === 'PLAYING');
    const myPlayer = this.engine.players[this.localSeatIndex];
    const isAlive = myPlayer && !myPlayer.isDead;

    this.dom.btnPlayCards.disabled = !isMyTurn || !isAlive || (this.selectedCardIds.size === 0);
    this.dom.selectedCountSpan.textContent = this.selectedCardIds.size;

    const canChallenge = isMyTurn && isAlive && !!this.engine.lastPlayedAction && (this.engine.lastPlayedAction.playerIndex !== this.localSeatIndex);
    this.dom.btnCallLiar.disabled = !canChallenge;

    // 6. Handle Challenge Reveal
    if (data.challengeResult) {
      this.handleChallengeRevealSequence(data.challengeResult);
      return;
    }

    // 7. Handle Roulette Result
    if (data.rouletteResult) {
      this.handleRouletteResultSequence(data.rouletteResult);
      return;
    }

    // 8. Turn Banner Notice & Bot Turn Scheduling
    if (this.engine.phase === 'PLAYING') {
      const activePlayer = this.engine.players[this.engine.currentTurnIndex];
      if (activePlayer) {
        if (activePlayer.seat === this.localSeatIndex) {
          this.showBanner('SIRA SİZDE!', 'Kart seçip sürün veya YALANCISIN diyerek meydan okuyun.', 'turn');
        } else {
          this.showBanner(`${activePlayer.name.toUpperCase()} OYNUYOR`, 'Karar bekleniyor...', 'turn');
          this.triggerBotTurnIfNeeded(activePlayer);
        }
      }
    }
  }

  updateChamberDots() {
    if (!this.dom.chamberDotsContainer) return;
    this.dom.chamberDotsContainer.innerHTML = '';
    const total = 6;
    const fired = this.engine.shotsFired;

    for (let i = 0; i < total; i++) {
      const dot = document.createElement('span');
      dot.className = 'chamber-dot';
      if (i < fired) {
        dot.classList.add('fired');
      } else if (i === fired) {
        dot.classList.add('live');
      } else {
        dot.classList.add('empty');
      }
      this.dom.chamberDotsContainer.appendChild(dot);
    }

    if (this.dom.chamberSubText) {
      const remaining = Math.max(1, total - fired);
      this.dom.chamberSubText.textContent = `${remaining} haznede 1 canlı kurşun var`;
    }
  }

  updateHandUI(animateDeal = false) {
    if (this.dealTimeouts) {
      this.dealTimeouts.forEach(t => clearTimeout(t));
      this.dealTimeouts = [];
    }

    const myPlayer = this.engine.players[this.localSeatIndex];
    if (!myPlayer || !myPlayer.hand) {
      this.dom.handRack.innerHTML = '';
      return;
    }

    const count = myPlayer.hand.length;

    if (animateDeal) {
      this.dom.handRack.innerHTML = '';
      this.dealTimeouts = [];
      myPlayer.hand.forEach((card, index) => {
        const t = setTimeout(() => {
          soundEngine.playCardSlide();
          const cardEl = this.createCardElement(card, index, count, true);
          this.dom.handRack.appendChild(cardEl);
        }, index * 120);
        this.dealTimeouts.push(t);
      });
    } else {
      this.dom.handRack.innerHTML = '';
      myPlayer.hand.forEach((card, index) => {
        const cardEl = this.createCardElement(card, index, count, false);
        this.dom.handRack.appendChild(cardEl);
      });
    }
  }

  createCardElement(card, index, count, isDealing) {
    const cardEl = document.createElement('div');
    cardEl.className = 'balatro-card';
    if (['♥', '♦'].includes(card.suit)) cardEl.classList.add('red');
    if (this.selectedCardIds.has(card.id)) cardEl.classList.add('selected');

    const angle = (index - (count - 1) / 2) * 5;
    cardEl.style.setProperty('--card-angle', `${angle}deg`);
    cardEl.style.transform = `rotate(${angle}deg)`;

    if (isDealing) {
      cardEl.classList.add('dealing');
    }

    cardEl.innerHTML = `
      <div class="card-corner-top">
        <span class="card-rank">${card.isJoker ? '★' : card.rank}</span>
        <span class="card-suit">${card.suit}</span>
      </div>
      <div class="card-center-art">${card.isJoker ? '🃏' : card.rank}</div>
      <div class="card-corner-top" style="align-items: flex-end; transform: rotate(180deg);">
        <span class="card-rank">${card.isJoker ? '★' : card.rank}</span>
        <span class="card-suit">${card.suit}</span>
      </div>
      ${card.isJoker ? '<div class="card-joker-tag">JOKER</div>' : ''}
    `;

    cardEl.addEventListener('mouseenter', () => soundEngine.playHover());
    cardEl.addEventListener('click', () => {
      if (this.engine.currentTurnIndex !== this.localSeatIndex) return;

      if (this.selectedCardIds.has(card.id)) {
        this.selectedCardIds.delete(card.id);
        soundEngine.playCardSelect(false);
      } else {
        if (this.selectedCardIds.size >= 3) {
          alert('En fazla 3 kart seçebilirsiniz!');
          return;
        }
        this.selectedCardIds.add(card.id);
        soundEngine.playCardSelect(true);
      }
      this.updateHandUI(false);
      this.dom.btnPlayCards.disabled = (this.selectedCardIds.size === 0);
      this.dom.selectedCountSpan.textContent = this.selectedCardIds.size;
    });

    return cardEl;
  }

  handleChallengeRevealSequence(result) {
    const isBluff = result.wasBluff;
    const shooterIndex = (result.shooterIndex !== undefined) 
      ? result.shooterIndex 
      : (result.wasBluff ? result.accusedIndex : result.challengerIndex);
    const shooter = this.engine.players[shooterIndex];
    const isLocalShooter = (shooterIndex === this.localSeatIndex);

    // Unmistakable banner messages explaining EXACTLY what happened
    if (isBluff) {
      if (result.accusedIndex === this.localSeatIndex) {
        this.showBanner('🚨 BLÖFÜN YAKALANDI!', 'Masaya hedef olmayan kart sürdün! Namlu kafana çevriliyor!', 'bluff');
      } else {
        this.showBanner(`🚨 ${result.accusedName.toUpperCase()} BLÖF YAPTI!`, `Yalanı ortaya çıktı! ${result.accusedName} kafasına sıkacak!`, 'bluff');
      }
    } else {
      if (result.challengerIndex === this.localSeatIndex) {
        this.showBanner('❌ HATALI İDDİA!', `${result.accusedName} doğru söylüyordu! Haksız yere suçladığın için namlu kafana çevriliyor!`, 'truth');
      } else {
        this.showBanner(`❌ ${result.challengerName.toUpperCase()} YANILDI!`, `${result.accusedName} doğru söylüyordu! ${result.challengerName} cezalandırılacak!`, 'truth');
      }
    }

    this.scene.revealTableCards(result.revealedCards, result.tableTarget || this.engine.tableTarget);

    setTimeout(() => {
      this.scene.aimRevolverAt(shooterIndex);
      this.scene.setCameraMode('roulette', shooterIndex);

      soundEngine.playRevolverSpin();
      this.scene.spinCylinderAnimation(1.2, shooterIndex);

      setTimeout(() => {
        soundEngine.playHammerCock();
        this.scene.cockHammerAnimation(shooterIndex);
        soundEngine.startHeartbeat(100);

        if (isLocalShooter) {
          this.dom.rouletteVictimName.textContent = 'NAMLU KAFANA ÇEVRİLDİ! TETİĞİ ÇEK!';
          this.dom.btnPullTrigger.disabled = false;
          this.dom.modalRoulette.style.display = 'flex';
        } else {
          this.showBanner(`${shooter.name.toUpperCase()} KAFASINA SIKMAK ÜZERE!`, 'Tetiği çekiyor...', 'roulette');
          setTimeout(() => {
            this.engine.pullRouletteTrigger();
          }, 2200);
        }
      }, 1400);
    }, 2200);
  }

  handleRouletteResultSequence(result) {
    this.dom.modalRoulette.style.display = 'none';
    soundEngine.stopHeartbeat();

    const shooterIndex = result.shooterIndex ?? this.engine.pendingShooterIndex ?? 0;
    const isLocalShooter = (shooterIndex === this.localSeatIndex);

    if (result.isBang) {
      soundEngine.playGunshotBang();
      this.scene.releaseHammerAnimation(true, shooterIndex);
      this.triggerScreenFlashRed();
      this.triggerScreenShake('heavy');

      if (isLocalShooter) {
        if (result.isDead) {
          this.showBanner('💥 GÜM! KAFANDAN VURULDUN!', 'Masaya veda ettin! Tüm canların tükendi.', 'roulette');
        } else {
          this.showBanner('💥 GÜM! VURULDUN!', `1 can kaybettin! Kalan canın: ${result.livesRemaining}`, 'roulette');
        }
      } else {
        if (result.isDead) {
          this.showBanner('💥 GÜM! KAFASINDAN VURULDU!', `${result.shooterName} masaya veda etti!`, 'roulette');
        } else {
          this.showBanner('💥 GÜM! VURULDU!', `${result.shooterName} 1 can kaybetti! Kalan canı: ${result.livesRemaining}`, 'roulette');
        }
      }
    } else {
      soundEngine.playTriggerClick();
      this.scene.releaseHammerAnimation(false, shooterIndex);
      this.triggerScreenShake('light');

      if (isLocalShooter) {
        this.showBanner('⚡ KLİK! BOŞ ÇIKTI!', 'Şanslısın! Hazne boştu ve HAYATTA KALDIN!', 'truth');
      } else {
        this.showBanner('⚡ KLİK! BOŞ ÇIKTI!', `${result.shooterName} kafasına sıktı ve hayatta kaldı!`, 'truth');
      }
    }

    setTimeout(() => {
      this.scene.clearTableCards();
      this.scene.resetAllRevolversToDesk();
      this.scene.setCameraMode('table');

      if (result.winner) {
        this.handleGameOver(result.winner);
      } else {
        this.engine.startNewRound();
      }
    }, 2800);
  }

  handleGameOver(winner) {
    soundEngine.playVictory();
    confetti({
      particleCount: 150,
      spread: 90,
      origin: { y: 0.6 }
    });

    this.showBanner('🏆 ŞAMPİYON!', `${winner.name} MASADAKİ HERKESİ ELETEREK KAZANDI!`, 'truth');
  }

  // Reliable Bot Turn Execution (Guaranteed to pass turns without hanging)
  triggerBotTurnIfNeeded(botPlayer) {
    if (!botPlayer || !botPlayer.isBot) return;

    if (this.activeBotTimer) {
      clearTimeout(this.activeBotTimer);
      this.activeBotTimer = null;
    }

    const thinkTime = 1300 + Math.random() * 1200;

    this.activeBotTimer = setTimeout(() => {
      this.activeBotTimer = null;

      if (this.engine.phase !== 'PLAYING' || this.engine.currentTurnIndex !== botPlayer.seat) {
        return;
      }

      const decision = this.botAI.makeTurnDecision(botPlayer);

      if (decision.action === 'CALL_LIAR') {
        soundEngine.playLiarAlarm();
        this.triggerScreenShake('light');
        this.network.sendAction('CALL_LIAR', { seatIndex: botPlayer.seat });
      } else if (decision.action === 'PLAY_CARDS') {
        soundEngine.playCardSlide();
        const botCards = botPlayer?.hand ? botPlayer.hand.filter(c => decision.cardIds.includes(c.id)) : [];
        this.scene.addPlayedCardsToTable(botCards, botPlayer.seat);
        this.network.sendAction('PLAY_CARDS', {
          seatIndex: botPlayer.seat,
          cardIds: decision.cardIds,
        });
      }
    }, thinkTime);
  }

  showBanner(title, sub, theme = 'turn') {
    if (this.dom.centerBanner) {
      this.dom.centerBanner.className = `table-center-banner theme-${theme}`;
      void this.dom.centerBanner.offsetWidth; // trigger reflow for smooth pop animation
      this.dom.centerBanner.classList.add('banner-pop');
    }
    if (this.dom.bannerTitle) this.dom.bannerTitle.textContent = title;
    if (this.dom.bannerSub) this.dom.bannerSub.textContent = sub;
  }

  triggerScreenFlashRed() {
    this.dom.screenFlash.classList.add('active');
    setTimeout(() => this.dom.screenFlash.classList.remove('active'), 250);
  }

  triggerScreenShake(type = 'light') {
    const className = type === 'heavy' ? 'shake-heavy' : 'shake-light';
    this.dom.container.classList.add(className);
    setTimeout(() => this.dom.container.classList.remove(className), 450);
  }

  onNetworkStatus(statusObj) {
    console.log('[P2P Network Status]', statusObj);
    if (statusObj.status === 'HOST_READY') {
      this.dom.lobbyStatusMsg.textContent = `Oda Kodunuz: ${statusObj.roomCode}`;
    }
  }
}

// Launch Game on DOM Load
window.addEventListener('DOMContentLoaded', () => {
  new AppController();
});
