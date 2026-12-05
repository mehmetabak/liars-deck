import confetti from 'canvas-confetti';
import { GameScene } from './three/gameScene.js';
import { GameEngine, RANKS } from './game/gameState.js';
import { BotAI } from './game/botAI.js';
import { P2PNetwork } from './network/p2pNetwork.js';
import { securityGate } from './auth/securityGate.js';
import { soundEngine } from './audio/soundEngine.js';
import { ICONS } from './ui/icons.js';
import { getAvatarForPlayer, renderAvatarHTML, SEAT_COLORS } from './ui/avatars.js';
import { t, toggleLang, applyTranslations, onLangChange } from './i18n/i18n.js';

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
    this.selectedGameMode = 'CLASSIC'; // 'CLASSIC' | 'GAMBIT'
    this.selectedBulletCount = 1; // Default 1 bullet in chamber (1..6)
    this.activeBotBidTimer = null;
    this.lastProcessedActionKey = null; // Tracks last action to avoid duplicate table card adds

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

      // Error modal & Lobby error card
      modalErrorDialog: document.getElementById('modal-error-dialog'),
      modalErrorDetailsText: document.getElementById('modal-error-details-text'),
      btnModalCopyError: document.getElementById('btn-modal-copy-error'),
      btnModalCloseError: document.getElementById('btn-modal-close-error'),
      lobbyErrorCard: document.getElementById('lobby-error-card'),
      lobbyErrorDetails: document.getElementById('lobby-error-details'),
      btnCopyLobbyError: document.getElementById('btn-copy-lobby-error'),
      btnDismissLobbyError: document.getElementById('btn-dismiss-lobby-error'),
      lobbyConnectionProgress: document.getElementById('lobby-connection-progress'),
      lobbyConnectionStepLabel: document.getElementById('lobby-connection-step-label'),

      // Online Room Staging Modal (Başlatma Paneli)
      modalRoomStaging: document.getElementById('modal-room-staging'),
      stagingCodeDisplay: document.getElementById('staging-code-display'),
      stagingSeatsList: document.getElementById('staging-seats-list'),
      btnStagingCopyCode: document.getElementById('btn-staging-copy-code'),
      btnStagingCopyLink: document.getElementById('btn-staging-copy-link'),
      stagingCopyToast: document.getElementById('staging-copy-toast'),
      stagingLogMsg: document.getElementById('staging-log-msg'),
      stagingHostControls: document.getElementById('staging-host-controls'),
      stagingGuestControls: document.getElementById('staging-guest-controls'),
      btnStagingStart: document.getElementById('btn-staging-start'),
      btnStagingLeaveHost: document.getElementById('btn-staging-leave-host'),
      btnStagingLeaveGuest: document.getElementById('btn-staging-leave-guest'),
      btnStagingLives2: document.getElementById('btn-staging-lives-2'),
      btnStagingLives1: document.getElementById('btn-staging-lives-1'),
      stagingCopyIcon: document.getElementById('staging-copy-icon'),
      stagingLinkIcon: document.getElementById('staging-link-icon'),

      // Fullscreen
      btnFullscreen: document.getElementById('btn-fullscreen-toggle'),
      fullscreenIconSlot: document.getElementById('fullscreen-icon-slot'),

      modalRoulette: document.getElementById('modal-roulette'),
      rouletteVictimAvatar: document.getElementById('roulette-victim-avatar'),
      rouletteVictimName: document.getElementById('roulette-victim-name'),
      rouletteVictimSub: document.getElementById('roulette-victim-sub'),
      rouletteModalOdds: document.getElementById('roulette-modal-odds'),
      rouletteOddsPercent: document.getElementById('roulette-odds-percent'),
      triggerCockStatus: document.getElementById('trigger-cock-status'),
      triggerHammerIconSlot: document.getElementById('trigger-hammer-icon-slot'),
      triggerCockLabel: document.getElementById('trigger-cock-label'),
      btnPullTrigger: document.getElementById('btn-pull-trigger'),
      triggerIconSlot: document.getElementById('trigger-icon-slot'),
      triggerReticleIconSlot: document.getElementById('trigger-reticle-icon-slot'),
      rouletteHazardIconSlot: document.getElementById('roulette-hazard-icon-slot'),
      cylinderCoreIconSlot: document.getElementById('cylinder-core-icon-slot'),
      rouletteSpectatorWaiting: document.getElementById('roulette-spectator-waiting'),
      spectatorIconSlot: document.getElementById('spectator-icon-slot'),
      spectatorVictimName: document.getElementById('spectator-victim-name'),

      modalSettings: document.getElementById('modal-settings'),
      inputNewMasterPass: document.getElementById('input-new-master-pass'),
      inputTurnApiUrl: document.getElementById('input-turn-api-url'),
      btnSaveMasterPass: document.getElementById('btn-save-master-pass'),
      btnCloseSettings: document.getElementById('btn-close-settings'),
      btnLockGame: document.getElementById('btn-lock-game'),

      // Victory & Game Over Showcase
      modalVictory: document.getElementById('modal-victory'),
      victoryWinnerAvatar: document.getElementById('victory-winner-avatar'),
      victoryWinnerBadge: document.getElementById('victory-winner-badge'),
      victoryWinnerName: document.getElementById('victory-winner-name'),
      victoryStatRounds: document.getElementById('victory-stat-rounds'),
      victoryStatShots: document.getElementById('victory-stat-shots'),
      victoryStatLives: document.getElementById('victory-stat-lives'),
      victoryHostControls: document.getElementById('victory-host-controls'),
      victoryGuestControls: document.getElementById('victory-guest-controls'),
      btnVictoryRematch: document.getElementById('btn-victory-rematch'),
      btnVictoryLobby: document.getElementById('btn-victory-lobby'),
      btnVictoryGuestLobby: document.getElementById('btn-victory-guest-lobby'),

      // Staging Game Mode Selector
      stagingModeSelector: document.getElementById('staging-mode-selector'),
      btnStagingModeClassic: document.getElementById('btn-staging-mode-classic'),
      btnStagingModeGambit: document.getElementById('btn-staging-mode-gambit'),
      stagingGambitInfo: document.getElementById('staging-gambit-info'),

      // Gambit Action Bar
      gambitActionBar: document.getElementById('gambit-action-bar'),
      btnGambitBurn: document.getElementById('btn-gambit-burn'),
      gambitBurnBadge: document.getElementById('gambit-burn-badge'),
      btnGambitRetract: document.getElementById('btn-gambit-retract'),
      gambitRetractBadge: document.getElementById('gambit-retract-badge'),
      btnGambitKozShield: document.getElementById('btn-gambit-koz-shield'),
      btnGambitKozPressure: document.getElementById('btn-gambit-koz-pressure'),
      gambitTokenDisplay: document.getElementById('gambit-token-display'),
      gambitTokenCount: document.getElementById('gambit-token-count'),

      // Bid Phase Overlay
      bidPhaseOverlay: document.getElementById('bid-phase-overlay'),
      bidPhaseStatus: document.getElementById('bid-phase-status'),
      btnBidAce: document.getElementById('btn-bid-ace'),
      btnBidKing: document.getElementById('btn-bid-king'),
      btnBidQueen: document.getElementById('btn-bid-queen'),
      btnBidPass: document.getElementById('btn-bid-pass'),

      // Roulette Safe Token button
      btnRouletteToken: document.getElementById('btn-roulette-token'),
      rouletteTokenIcon: document.getElementById('roulette-token-icon'),

      // Bullet Count Selectors & Pass Icon
      labelLobbyBullets: document.getElementById('label-lobby-bullets'),
      stagingBulletsLabel: document.getElementById('staging-bullets-label'),
      bidPassIcon: document.getElementById('bid-pass-icon'),
      lobbyBulletIcon: document.getElementById('lobby-bullet-icon'),
      stagingBulletIcon: document.getElementById('staging-bullet-icon'),
    };

    this.init();
  }

  init() {
    // 1. Initialize Three.js 3D Scene
    this.scene = new GameScene(this.dom.canvasContainer);
    this.scene.setLocalSeat(this.localSeatIndex);

    // 2. Setup Network
    this.network = new P2PNetwork(this.engine, this.onNetworkStatus.bind(this));

    // 3. Engine State Change Listener
    this.engine.onStateChange = this.onGameStateUpdate.bind(this);

    // 4. Setup Custom Vector Icons, i18n & CRT State
    this.setupIcons();
    applyTranslations(document);
    if (this.dom.inputPlayerName && (this.dom.inputPlayerName.value === 'Oyuncu' || this.dom.inputPlayerName.value === 'Player')) {
      this.dom.inputPlayerName.value = t('seat_player_default');
    }
    this.initCrtState();
    this.initSeatCards();
    this.updateBulletCountUI();
    if (this.dom.labelSelectedLives) {
      this.dom.labelSelectedLives.textContent = t('lobby_lives_val', { count: this.selectedStartingLives });
    }
    onLangChange(() => this.refreshLocalizedUI());

    // 5. Bind UI Events
    this.bindEvents();

    // 6. Check URL Invite Parameters (One-tap invitation join on Vercel)
    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');
    if (roomParam && this.dom.inputRoomCode) {
      this.dom.inputRoomCode.value = P2PNetwork.normalizeRoomCode(roomParam);
      if (this.dom.lobbyStatusMsg) {
        this.dom.lobbyStatusMsg.textContent = t('lobby_invite_detected', { code: P2PNetwork.normalizeRoomCode(roomParam) });
      }
    }

    // 7. Check Optional Access Gate (automatically bypassed if .env passcode is unset)
    if (!securityGate.isAuthenticated()) {
      this.openSecurityModal();
    } else {
      this.checkAndResumeSession(roomParam);
    }
  }

  refreshLocalizedUI() {
    applyTranslations(document);
    this.applyCrtState();
    this.updateBulletCountUI();
    if (this.dom.labelSelectedLives) {
      this.dom.labelSelectedLives.textContent = t('lobby_lives_val', { count: this.selectedStartingLives });
    }
    if (this.dom.inputPlayerName && (this.dom.inputPlayerName.value === 'Oyuncu' || this.dom.inputPlayerName.value === 'Player')) {
      this.dom.inputPlayerName.value = t('seat_player_default');
    }
    this.initSeatCards();
    this.updateChamberDots();
    if (this.dom.modalRoomStaging && this.dom.modalRoomStaging.style.display === 'flex') {
      this.renderStagingRoom();
    }
    if (this.dom.modalLobby && this.dom.modalLobby.style.display === 'flex') {
      const saved = this.loadSession();
      const typed = this.dom.inputRoomCode ? P2PNetwork.normalizeRoomCode(this.dom.inputRoomCode.value) : '';
      if (saved && (!typed || P2PNetwork.normalizeRoomCode(saved.roomCode) === typed)) {
        this.updateSavedSessionUI(saved);
      }
    }
    if (this.engine && this.engine.phase && this.engine.phase !== 'LOBBY') {
      const targetNames = {
        [RANKS.ACE]: t('rank_aces'),
        [RANKS.KING]: t('rank_kings'),
        [RANKS.QUEEN]: t('rank_queens'),
      };
      if (this.dom.targetValue) {
        this.dom.targetValue.textContent = targetNames[this.engine.tableTarget] || t('rank_aces');
      }
      this.updateGambitUI();
    }
  }

  setupIcons() {
    if (this.dom.brandIconSlot) this.dom.brandIconSlot.innerHTML = ICONS.CARDS;
    if (this.dom.audioIconSlot) this.dom.audioIconSlot.innerHTML = soundEngine.enabled ? ICONS.VOLUME : ICONS.MUTE;
    if (this.dom.settingsIconSlot) this.dom.settingsIconSlot.innerHTML = ICONS.GEAR;
    if (this.dom.fullscreenIconSlot) this.dom.fullscreenIconSlot.innerHTML = ICONS.FULLSCREEN;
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

    // Staging room icons
    if (this.dom.stagingCopyIcon) this.dom.stagingCopyIcon.innerHTML = ICONS.COPY;
    if (this.dom.stagingLinkIcon) this.dom.stagingLinkIcon.innerHTML = ICONS.LINK;

    // Trigger modal & Russian roulette HUD icons
    const modalSkull = document.getElementById('modal-skull-icon');
    if (modalSkull) modalSkull.innerHTML = ICONS.SKULL;
    const triggerCrosshair = document.getElementById('trigger-crosshair-icon');
    if (triggerCrosshair) triggerCrosshair.innerHTML = ICONS.REVOLVER;

    if (this.dom.rouletteHazardIconSlot) this.dom.rouletteHazardIconSlot.innerHTML = ICONS.WARNING_TRIANGLE;
    if (this.dom.cylinderCoreIconSlot) this.dom.cylinderCoreIconSlot.innerHTML = ICONS.SKULL;
    if (this.dom.triggerHammerIconSlot) this.dom.triggerHammerIconSlot.innerHTML = ICONS.HAMMER;
    if (this.dom.triggerIconSlot) this.dom.triggerIconSlot.innerHTML = ICONS.TRIGGER;
    if (this.dom.triggerReticleIconSlot) this.dom.triggerReticleIconSlot.innerHTML = ICONS.CROSSHAIR;
    if (this.dom.spectatorIconSlot) this.dom.spectatorIconSlot.innerHTML = ICONS.HOURGLASS;

    // Settings modal icons
    const settingsCrt = document.getElementById('settings-crt-icon');
    if (settingsCrt) settingsCrt.innerHTML = ICONS.CRT;
    const settingsLock = document.getElementById('settings-lock-icon');
    if (settingsLock) settingsLock.innerHTML = ICONS.LOCK;

    // Victory modal vector icons
    const victoryCrownSlot = document.getElementById('victory-crown-icon-slot');
    if (victoryCrownSlot) victoryCrownSlot.innerHTML = ICONS.CROWN_LARGE;
    const victoryRematchSlot = document.getElementById('victory-rematch-icon-slot');
    if (victoryRematchSlot) victoryRematchSlot.innerHTML = ICONS.REFRESH;
    const victoryExitSlot = document.getElementById('victory-exit-icon-slot');
    if (victoryExitSlot) victoryExitSlot.innerHTML = ICONS.LOGOUT;
    const victoryGuestExitSlot = document.getElementById('victory-guest-exit-icon-slot');
    if (victoryGuestExitSlot) victoryGuestExitSlot.innerHTML = ICONS.LOGOUT;

    // Lobby saved session & error modal icons
    const resumeSavedIcon = document.getElementById('resume-saved-icon');
    if (resumeSavedIcon) resumeSavedIcon.innerHTML = ICONS.REFRESH;
    const lobbyErrorHazard = document.getElementById('lobby-error-hazard-icon');
    if (lobbyErrorHazard) lobbyErrorHazard.innerHTML = ICONS.WARNING_TRIANGLE;
    const copyLobbyErrorIcon = document.getElementById('copy-lobby-error-icon');
    if (copyLobbyErrorIcon) copyLobbyErrorIcon.innerHTML = ICONS.COPY;
    const modalErrorHazard = document.getElementById('modal-error-hazard-icon');
    if (modalErrorHazard) modalErrorHazard.innerHTML = ICONS.WARNING_TRIANGLE;
    const copyModalErrorIcon = document.getElementById('copy-modal-error-icon');
    if (copyModalErrorIcon) copyModalErrorIcon.innerHTML = ICONS.COPY;

    // Gambit mode vector icons
    const gambitBurnIcon = document.getElementById('gambit-burn-icon');
    if (gambitBurnIcon) gambitBurnIcon.innerHTML = ICONS.FIRE_BURN;
    const gambitRetractIcon = document.getElementById('gambit-retract-icon');
    if (gambitRetractIcon) gambitRetractIcon.innerHTML = ICONS.UNDO;
    const gambitShieldIcon = document.getElementById('gambit-shield-icon');
    if (gambitShieldIcon) gambitShieldIcon.innerHTML = ICONS.SHIELD;
    const gambitPressureIcon = document.getElementById('gambit-pressure-icon');
    if (gambitPressureIcon) gambitPressureIcon.innerHTML = ICONS.BOLT;
    const gambitTokenIcon = document.getElementById('gambit-token-icon');
    if (gambitTokenIcon) gambitTokenIcon.innerHTML = ICONS.TOKEN;
    const bidPhaseIcon = document.getElementById('bid-phase-icon');
    if (bidPhaseIcon) bidPhaseIcon.innerHTML = ICONS.GAVEL;
    const stagingModeClassicIcon = document.getElementById('staging-mode-classic-icon');
    if (stagingModeClassicIcon) stagingModeClassicIcon.innerHTML = ICONS.CARDS;
    const stagingModeGambitIcon = document.getElementById('staging-mode-gambit-icon');
    if (stagingModeGambitIcon) stagingModeGambitIcon.innerHTML = ICONS.GAMBIT_STAR;
    const rouletteTokenIcon = document.getElementById('roulette-token-icon');
    if (rouletteTokenIcon) rouletteTokenIcon.innerHTML = ICONS.TOKEN;

    // Pass turn vector icon (replaces emoji ⏭️)
    if (this.dom.bidPassIcon) this.dom.bidPassIcon.innerHTML = ICONS.PASS_TURN;
    if (this.dom.lobbyBulletIcon) this.dom.lobbyBulletIcon.innerHTML = ICONS.BULLET;
    if (this.dom.stagingBulletIcon) this.dom.stagingBulletIcon.innerHTML = ICONS.BULLET;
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

  toggleFullscreen() {
    soundEngine.playClick();
    const el = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (el.requestFullscreen) {
        el.requestFullscreen().catch(() => { });
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => { });
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  }

  onFullscreenChange() {
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (this.dom.fullscreenIconSlot) {
      this.dom.fullscreenIconSlot.innerHTML = isFs ? ICONS.FULLSCREEN_EXIT : ICONS.FULLSCREEN;
    }
  }

  applyCrtState() {
    if (this.dom.crtOverlay) {
      this.dom.crtOverlay.classList.toggle('disabled', !this.isCrtEnabled);
    }
    const statusLabel = this.isCrtEnabled ? t('settings_crt_on') : t('settings_crt_off');
    if (this.dom.crtStatusLabel) {
      this.dom.crtStatusLabel.textContent = `CRT: ${statusLabel}`;
    }
    if (this.dom.btnToggleCrtModal) {
      this.dom.btnToggleCrtModal.textContent = statusLabel;
      this.dom.btnToggleCrtModal.className = `balatro-btn ${this.isCrtEnabled ? 'btn-play' : 'btn-secondary'}`;
    }
  }

  bindEvents() {
    // Audio user gesture unlock
    document.addEventListener('pointerdown', () => soundEngine.init(), { once: true });

    // Language Toggle buttons (Top bar, Lobby modal, Settings modal)
    ['btn-lang-toggle', 'btn-lobby-lang-toggle', 'btn-settings-lang-toggle'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          soundEngine.playClick();
          toggleLang();
        });
      }
    });

    // CRT Toggles (Top bar & Settings modal)
    if (this.dom.btnCrtToggle) {
      this.dom.btnCrtToggle.addEventListener('click', () => this.toggleCrt());
    }
    if (this.dom.btnToggleCrtModal) {
      this.dom.btnToggleCrtModal.addEventListener('click', () => this.toggleCrt());
    }

    // Fullscreen Toggle (video/game mode - F11 equivalent)
    if (this.dom.btnFullscreen) {
      this.dom.btnFullscreen.addEventListener('click', () => this.toggleFullscreen());
    }
    document.addEventListener('fullscreenchange', () => this.onFullscreenChange());
    document.addEventListener('webkitfullscreenchange', () => this.onFullscreenChange());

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
      if (this.dom.inputTurnApiUrl) {
        try {
          this.dom.inputTurnApiUrl.value = localStorage.getItem('liars_deck_turn_api_url') || '';
        } catch (e) { }
      }
      if (this.dom.btnLockGame) {
        this.dom.btnLockGame.style.display = securityGate.isGateEnabled() ? 'inline-flex' : 'none';
      }
      this.applyCrtState();
      this.dom.modalSettings.style.display = 'flex';
    });

    this.dom.btnCloseSettings.addEventListener('click', () => {
      soundEngine.playClick();
      this.dom.modalSettings.style.display = 'none';
    });

    this.dom.btnSaveMasterPass.addEventListener('click', () => {
      const newPass = this.dom.inputNewMasterPass.value;
      const savedPass = securityGate.setCustomPassword(newPass);
      if (this.dom.inputTurnApiUrl) {
        const turnUrl = (this.dom.inputTurnApiUrl.value || '').trim();
        try {
          if (turnUrl) {
            localStorage.setItem('liars_deck_turn_api_url', turnUrl);
          } else {
            localStorage.removeItem('liars_deck_turn_api_url');
          }
          if (this.network) {
            this.network._cachedIceServers = null;
            this.network._cachedIceTimestamp = 0;
          }
        } catch (e) { }
      }
      if (savedPass) {
        soundEngine.playClick();
        alert('Ayarlar başarıyla kaydedildi!');
        alert(t('settings_saved_alert'));
        this.dom.modalSettings.style.display = 'none';
      }
    });

    this.dom.btnLockGame.addEventListener('click', () => {
      if (!securityGate.isGateEnabled()) return;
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
        if (this.dom.labelSelectedLives) this.dom.labelSelectedLives.textContent = t('lobby_lives_val', { count: 2 });
        soundEngine.playClick();
      });
    }
    if (this.dom.btnLives1) {
      this.dom.btnLives1.addEventListener('click', () => {
        this.selectedStartingLives = 1;
        this.dom.btnLives1.className = 'balatro-btn btn-gold active-lives-btn';
        this.dom.btnLives2.className = 'balatro-btn btn-secondary';
        if (this.dom.labelSelectedLives) this.dom.labelSelectedLives.textContent = '1 CAN';
        if (this.dom.labelSelectedLives) this.dom.labelSelectedLives.textContent = t('lobby_lives_val', { count: 1 });
        soundEngine.playClick();
      });
    }

    // Lobby Bullet Count Buttons (1 to 6 live bullets)
    document.querySelectorAll('.lobby-bullet-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        soundEngine.playClick();
        const count = parseInt(e.currentTarget.getAttribute('data-count'), 10);
        this.setBulletCount(count);
      });
    });

    this.dom.btnPlaySolo.addEventListener('click', () => {
      soundEngine.playClick();
      this.clearSession();
      this.clearRoomUrl();
      this.updateSavedSessionUI(null);
      this.network.leaveRoom();
      this.startSoloGame();
    });

    this.dom.btnCreateRoom.addEventListener('click', async () => {
      if (this.dom.btnCreateRoom.disabled) return;
      soundEngine.playClick();
      this.clearSession();
      this.clearRoomUrl();
      this.updateSavedSessionUI(null);
      this.hideLobbyError();
      this.network.leaveRoom();

      const name = (this.dom.inputPlayerName.value || 'Host').trim();
      this.dom.lobbyStatusMsg.textContent = 'Yeni oda kuruluyor (WebRTC)...';
      this.showLobbyProgress('Yeni masa kuruluyor ve PeerJS sinyal sunucusuna bağlanılıyor...');
      const name = (this.dom.inputPlayerName.value || t('seat_host_default')).trim();
      this.dom.lobbyStatusMsg.textContent = t('lobby_creating_room');
      this.showLobbyProgress(t('lobby_creating_room'));
      this.dom.btnCreateRoom.disabled = true;
      this.dom.btnJoinRoom.disabled = true;

      try {
        await this.network.createRoom(null, name, this.selectedStartingLives, this.selectedBulletCount);
        this.hideLobbyProgress();
        this.localSeatIndex = 0;
        this.initSeatCards();
        this.dom.modalLobby.style.display = 'none';
        this.openStagingModal();
        this.renderStagingRoom();
      } catch (err) {
        this.hideLobbyProgress();
        this.showErrorAlert('ODA KURMA HATASI', err.message || 'Oda kurulamadı.');
        this.showErrorAlert(t('lobby_create_error_title'), err.message || t('lobby_create_error_title'));
      } finally {
        this.dom.btnCreateRoom.disabled = false;
        this.dom.btnJoinRoom.disabled = false;
      }
    });

    // Pressing Enter in the room code field joins the room (mobile/iPad keyboard Go button)
    if (this.dom.inputRoomCode) {
      this.dom.inputRoomCode.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.dom.btnJoinRoom.click();
        }
      });

      // Hide old saved-session banner as soon as user starts typing a different room code
      // Prevents iPad users from accidentally tapping old host-resume button instead of KATIL!
      this.dom.inputRoomCode.addEventListener('input', () => {
        const typed = P2PNetwork.normalizeRoomCode(this.dom.inputRoomCode.value);
        const saved = this.loadSession();
        if (typed && saved && saved.roomCode && P2PNetwork.normalizeRoomCode(saved.roomCode) !== typed) {
          this.updateSavedSessionUI(null);
        }
      });
    }

    this.dom.btnJoinRoom.addEventListener('click', async () => {
      if (this.dom.btnJoinRoom.disabled) return;
      soundEngine.playClick();
      const name = (this.dom.inputPlayerName.value || 'Misafir').trim();
      const name = (this.dom.inputPlayerName.value || t('seat_player_default')).trim();
      const code = P2PNetwork.normalizeRoomCode(this.dom.inputRoomCode.value || '');
      if (!code) {
        this.showErrorAlert('ODA KODU GEREKLİ', 'Lütfen bağlanmak istediğiniz 4 haneli masa kodunu girin (Örn: 7824).');
        this.showErrorAlert(t('lobby_code_required_title'), t('lobby_code_required_msg'));
        return;
      }
      // Reflect normalized clean code in the input field (e.g. if user pasted a full invite URL or #7824)
      if (this.dom.inputRoomCode) {
        this.dom.inputRoomCode.value = code;
      }

      // CRITICAL: Tear down any previous host/guest room cleanly before joining PC/other host!
      this.clearSession();
      this.clearRoomUrl();
      this.updateSavedSessionUI(null);
      this.hideLobbyError();
      this.network.leaveRoom();

      this.showLobbyProgress(`[1/3] Oda #${code} aranıyor ve bağlanılıyor...`);
      this.showLobbyProgress(t('lobby_joining_room', { code }));
      this.dom.btnJoinRoom.disabled = true;
      this.dom.btnCreateRoom.disabled = true;

      try {
        await this.network.joinRoom(code, name);
        this.hideLobbyProgress();
        this.dom.modalLobby.style.display = 'none';
        // CRITICAL FOR 4TH PLAYER MID-GAME JOIN: Never open staging modal over an already-running game!
        if (!this.network.isGameRunning) {
          this.openStagingModal();
          this.renderStagingRoom();
        } else {
          this.closeStagingModal();
        }
      } catch (err) {
        console.warn('[Lobby Join Error]', err);
        this.hideLobbyProgress();
        const errMsg = err.message || 'Odaya bağlanılamadı.';
        this.showErrorAlert('BAĞLANTI HATASI', errMsg);
        const errMsg = err.message || t('lobby_join_error_title');
        this.showErrorAlert(t('lobby_join_error_title'), errMsg);
        this.closeStagingModal();
        this.openLobbyModal();
      } finally {
        this.dom.btnJoinRoom.disabled = false;
        this.dom.btnCreateRoom.disabled = false;
      }
    });

    // Error Dialog & Lobby Error Card button handlers
    if (this.dom.btnModalCopyError) {
      this.dom.btnModalCopyError.addEventListener('click', () => {
        soundEngine.playClick();
        this.copyErrorToClipboard();
      });
    }
    if (this.dom.btnModalCloseError) {
      this.dom.btnModalCloseError.addEventListener('click', () => {
        soundEngine.playClick();
        if (this.dom.modalErrorDialog) {
          this.dom.modalErrorDialog.style.display = 'none';
        }
      });
    }
    if (this.dom.btnCopyLobbyError) {
      this.dom.btnCopyLobbyError.addEventListener('click', () => {
        soundEngine.playClick();
        this.copyErrorToClipboard();
      });
    }
    if (this.dom.btnDismissLobbyError) {
      this.dom.btnDismissLobbyError.addEventListener('click', () => {
        soundEngine.playClick();
        this.hideLobbyError();
      });
    }

    // Live connection progress listener from P2PNetwork
    this.network.onConnectionProgress = (progress) => {
      this.showLobbyProgress(progress.details || progress.phase);
    };

    // Saved session actions in Lobby
    const btnResumeSaved = document.getElementById('btn-resume-saved-room');
    const btnForgetSaved = document.getElementById('btn-forget-saved-room');
    if (btnResumeSaved) {
      btnResumeSaved.addEventListener('click', async () => {
        soundEngine.playClick();
        const session = this.loadSession();
        if (session && session.roomCode) {
          await this.resumeActiveSession(session);
        }
      });
    }
    if (btnForgetSaved) {
      btnForgetSaved.addEventListener('click', () => {
        soundEngine.playClick();
        this.clearSession();
        this.clearRoomUrl();
        this.network.leaveRoom();
        if (this.dom.inputRoomCode) this.dom.inputRoomCode.value = '';
        this.updateSavedSessionUI(null);
        if (this.dom.lobbyStatusMsg) {
          this.dom.lobbyStatusMsg.textContent = 'Eski oturum silindi. Temiz yeni oyun kurabilirsiniz.';
          this.dom.lobbyStatusMsg.textContent = t('lobby_session_forgotten');
        }
      });
    }

    // Staging Room Actions
    if (this.dom.btnStagingCopyCode) {
      this.dom.btnStagingCopyCode.addEventListener('click', () => {
        soundEngine.playClick();
        const code = this.network.displayRoomCode || '';
        this.copyToClipboard(code, `ODA KODU KOPYALANDI: ${code}`);
        this.copyToClipboard(code, t('staging_code_copied', { code }));
      });
    }

    if (this.dom.btnStagingCopyLink) {
      this.dom.btnStagingCopyLink.addEventListener('click', () => {
        soundEngine.playClick();
        const code = this.network.displayRoomCode || '';
        const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
        this.copyToClipboard(url, 'DAVET LİNKİ KOPYALANDI! ✓');
        this.copyToClipboard(url, t('staging_link_copied'));
      });
    }

    if (this.dom.btnStagingLives2) {
      this.dom.btnStagingLives2.addEventListener('click', () => {
        if (!this.network.isHost) return;
        soundEngine.playClick();
        this.selectedStartingLives = 2;
        this.network.setStartingLives(2);
        this.renderStagingRoom();
      });
    }

    if (this.dom.btnStagingLives1) {
      this.dom.btnStagingLives1.addEventListener('click', () => {
        if (!this.network.isHost) return;
        soundEngine.playClick();
        this.selectedStartingLives = 1;
        this.network.setStartingLives(1);
        this.renderStagingRoom();
      });
    }

    if (this.dom.btnStagingModeClassic) {
      this.dom.btnStagingModeClassic.addEventListener('click', () => {
        if (!this.network.isHost && this.network.displayRoomCode !== 'SOLO') return;
        soundEngine.playClick();
        this.selectedGameMode = 'CLASSIC';
        this.network.setGameMode('CLASSIC');
        this.renderStagingRoom();
      });
    }

    if (this.dom.btnStagingModeGambit) {
      this.dom.btnStagingModeGambit.addEventListener('click', () => {
        if (!this.network.isHost && this.network.displayRoomCode !== 'SOLO') return;
        soundEngine.playClick();
        this.selectedGameMode = 'GAMBIT';
        this.network.setGameMode('GAMBIT');
        this.renderStagingRoom();
      });
    }

    // Staging Bullet Count Buttons (1 to 6 live bullets)
    document.querySelectorAll('.staging-bullet-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        if (!this.network.isHost && this.network.displayRoomCode !== 'SOLO') return;
        soundEngine.playClick();
        const count = parseInt(e.currentTarget.getAttribute('data-count'), 10);
        this.setBulletCount(count);
        this.renderStagingRoom();
      });
    });

    if (this.dom.btnStagingStart) {
      this.dom.btnStagingStart.addEventListener('click', () => {
        if (!this.network.isHost) return;
        soundEngine.playClick();
        const playerList = this.network.startGame();
        if (playerList) {
          this.closeStagingModal();
          this.showBanner('OYUN BAŞLADI!', 'Masa hedefine göre kartlarınızı sürün veya blöf yapın.', 'turn');
          this.showBanner(t('banner_game_started_title'), t('banner_game_started_sub'), 'turn');
          soundEngine.playVictory();
          this.updateHandUI(true);
        }
      });
    }

    if (this.dom.btnStagingLeaveHost) {
      this.dom.btnStagingLeaveHost.addEventListener('click', () => {
        soundEngine.playClick();
        this.clearSession();
        this.clearRoomUrl();
        this.network.leaveRoom();
        this.closeStagingModal();
        this.openLobbyModal();
      });
    }

    if (this.dom.btnStagingLeaveGuest) {
      this.dom.btnStagingLeaveGuest.addEventListener('click', () => {
        soundEngine.playClick();
        this.clearSession();
        this.clearRoomUrl();
        this.network.leaveRoom();
        this.closeStagingModal();
        this.openLobbyModal();
      });
    }

    // Gameplay Action Buttons
    this.dom.btnPlayCards.addEventListener('click', () => {
      const myPlayer = (this.engine.players && this.engine.players.find(p => (p.seat !== undefined ? Number(p.seat) : Number(p.seatIndex)) === this.localSeatIndex)) || (this.engine.players && this.engine.players[this.localSeatIndex]);
      const myHandCount = myPlayer && myPlayer.hand ? myPlayer.hand.length : 0;

      // PASS TURN if player has 0 cards left
      if (myHandCount === 0) {
        soundEngine.playCardSlide();
        this.network.sendAction('PASS', {
          seatIndex: this.localSeatIndex,
        });
        this.showBanner('PAS GEÇTİNİZ', 'Elinizde kart kalmadığı için sıranızı devrettiniz.', 'truth');
        this.showBanner(t('banner_pass_you_title'), t('banner_pass_you_sub'), 'truth');
        return;
      }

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

      const playedCards = myPlayer?.hand ? myPlayer.hand.filter(c => ids.includes(c.id)) : [];

      this.scene.addPlayedCardsToTable(playedCards, this.localSeatIndex);

      // Record actionKey immediately so local player doesn't duplicate this toss when state updates
      const actionKey = `${this.localSeatIndex}-${ids.join(',')}`;
      this.lastProcessedActionKey = actionKey;

      // CRITICAL FIX: Send action FIRST so host engine can read cards from player hand!
      this.network.sendAction('PLAY_CARDS', {
        seatIndex: this.localSeatIndex,
        cardIds: ids,
      });

      // Optimistic local update for client UI only (Host's engine already removed them in playCards)
      if (!this.network.isHost && myPlayer && myPlayer.hand) {
        myPlayer.hand = myPlayer.hand.filter(c => !ids.includes(c.id));
      }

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

    // Modern Interactive Roulette Trigger Pull
    this.dom.btnPullTrigger.addEventListener('click', () => {
      if (this.dom.btnPullTrigger.disabled) return;
      this.dom.btnPullTrigger.disabled = true;
      this.dom.btnPullTrigger.classList.add('trigger-pulled');

      const mainLabel = this.dom.btnPullTrigger.querySelector('.trigger-main-label');
      if (mainLabel) mainLabel.textContent = 'ATEŞLENİYOR...';
      if (mainLabel) mainLabel.textContent = t('roulette_btn_firing');

      if (navigator.vibrate) {
        navigator.vibrate([40, 25, 70]);
      }

      const shooterIndex = this.engine.pendingShooterIndex !== null ? this.engine.pendingShooterIndex : this.localSeatIndex;

      // Squeeze 3D trigger on revolver immediately
      this.scene.squeezeTriggerAnimation(shooterIndex);

      // Instant dispatch without any artificial lag!
      this.network.sendAction('PULL_TRIGGER', {
        seatIndex: shooterIndex,
      });
    });

    // Gambit Safe Token Use in Roulette
    if (this.dom.btnRouletteToken) {
      this.dom.btnRouletteToken.addEventListener('click', () => {
        soundEngine.playClick();
        const shooterIndex = this.engine.pendingShooterIndex !== null ? this.engine.pendingShooterIndex : this.localSeatIndex;
        this.network.sendAction('USE_TOKEN', {
          seatIndex: shooterIndex,
        });
        this.dom.btnRouletteToken.disabled = true;
        this.showBanner('SAFE TOKEN KULLANILDI!', 'Haznedeki kurşun 1 ileri kaydırıldı!', 'truth');
        this.showBanner(t('banner_token_used_title'), t('banner_token_used_sub'), 'truth');
      });
    }

    // Gambit Bid Phase Buttons
    const handleBidClick = (rank) => {
      soundEngine.playClick();
      const bidButtons = [this.dom.btnBidAce, this.dom.btnBidKing, this.dom.btnBidQueen, this.dom.btnBidPass];
      bidButtons.forEach(b => { if (b) b.disabled = true; });
      this.network.sendAction('BID', {
        seatIndex: this.localSeatIndex,
        rank: rank,
      });
    };

    if (this.dom.btnBidAce) this.dom.btnBidAce.addEventListener('click', () => handleBidClick('A'));
    if (this.dom.btnBidKing) this.dom.btnBidKing.addEventListener('click', () => handleBidClick('K'));
    if (this.dom.btnBidQueen) this.dom.btnBidQueen.addEventListener('click', () => handleBidClick('Q'));
    if (this.dom.btnBidPass) this.dom.btnBidPass.addEventListener('click', () => handleBidClick(null));

    // Gambit In-Game Action Bar Buttons
    if (this.dom.btnGambitBurn) {
      this.dom.btnGambitBurn.addEventListener('click', () => {
        if (this.selectedCardIds.size !== 1) return;
        soundEngine.playCardSlide();
        const cardId = Array.from(this.selectedCardIds)[0];
        this.selectedCardIds.clear();
        this.network.sendAction('BURN_CARD', {
          seatIndex: this.localSeatIndex,
          cardId: cardId,
        });
        this.showBanner('KART YAKILDI!', '1 kartınızı gizlice desteden yok ettiniz.', 'truth');
        this.showBanner(t('banner_burn_title'), t('banner_burn_sub'), 'truth');
        this.updateHandUI(false);
      });
    }

    if (this.dom.btnGambitRetract) {
      this.dom.btnGambitRetract.addEventListener('click', () => {
        soundEngine.playCardSlide();
        this.network.sendAction('RETRACT', {
          seatIndex: this.localSeatIndex,
        });
        this.showBanner('KARTLAR GERİ ÇEKİLDİ!', 'Son attığınız kartlar elinize döndü.', 'turn');
        this.showBanner(t('banner_retract_title'), t('banner_retract_sub'), 'turn');
      });
    }

    if (this.dom.btnGambitKozShield) {
      this.dom.btnGambitKozShield.addEventListener('click', () => {
        soundEngine.playClick();
        this.network.sendAction('USE_KOZ', {
          seatIndex: this.localSeatIndex,
          kozType: 'SHIELD',
        });
        this.showBanner('🛡️ KALE AKTİF EDİLDİ!', 'Rulet riskini yarıya düşüren savunma kalkanı devreye girdi.', 'truth');
        this.showBanner(t('banner_koz_shield_title'), t('banner_koz_shield_sub'), 'truth');
      });
    }

    if (this.dom.btnGambitKozPressure) {
      this.dom.btnGambitKozPressure.addEventListener('click', () => {
        soundEngine.playClick();
        this.network.sendAction('USE_KOZ', {
          seatIndex: this.localSeatIndex,
          kozType: 'PRESSURE',
        });
        this.showBanner('⚡ BASKILAMA AKTİF EDİLDİ!', 'Sıradaki oyuncu en az 2 kart oynamak zorunda bırakıldı.', 'bluff');
        this.showBanner(t('banner_koz_pressure_title'), t('banner_koz_pressure_sub'), 'bluff');
      });
    }

    // Victory Screen Actions: "TEKRAR OYNA / LOBİYE DÖN"
    if (this.dom.btnVictoryRematch) {
      this.dom.btnVictoryRematch.addEventListener('click', () => {
        soundEngine.playClick();
        if (this.dom.modalVictory) this.dom.modalVictory.style.display = 'none';
        if (this.dom.modalRoulette) this.dom.modalRoulette.style.display = 'none';

        if (this.network.isHost) {
          if (this.network.displayRoomCode && this.network.displayRoomCode !== 'SOLO') {
            // Çok oyunculu online odada: direkt başlatma! Aynı kişilerle staging lobisini aç
            this.network.returnToStaging();
          } else {
            // Solo modda da direkt başlatmak yerine staging lobisini aç
            this.openSoloStaging();
          }
        }
      });
    }

    const returnToLobbyFromVictory = () => {
      soundEngine.playClick();
      if (this.dom.modalVictory) this.dom.modalVictory.style.display = 'none';
      this.clearSession();
      this.clearRoomUrl();
      this.network.leaveRoom();
      this.closeStagingModal();
      this.openLobbyModal();
    };

    if (this.dom.btnVictoryLobby) {
      this.dom.btnVictoryLobby.addEventListener('click', returnToLobbyFromVictory);
    }
    if (this.dom.btnVictoryGuestLobby) {
      this.dom.btnVictoryGuestLobby.addEventListener('click', returnToLobbyFromVictory);
    }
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
      const urlParams = new URLSearchParams(window.location.search);
      const roomParam = urlParams.get('room');
      this.checkAndResumeSession(roomParam);
    } else {
      soundEngine.playTriggerClick();
      this.dom.securityErrorMsg.style.display = 'block';
      this.triggerScreenShake('light');
    }
  }

  // Session & URL Persistence Helpers
  updateRoomUrl(roomCode) {
    if (!roomCode) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode.toUpperCase());
      window.history.replaceState({}, '', url.toString());
    } catch (e) {
      console.warn('[URL] Failed to update room url:', e);
    }
  }

  clearRoomUrl() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
    } catch (e) {
      console.warn('[URL] Failed to clear room url:', e);
    }
  }

  saveSession(data) {
    try {
      localStorage.setItem('liars_deck_session', JSON.stringify({
        ...data,
        timestamp: Date.now(),
      }));
    } catch (e) {
      console.warn('[Session] Failed to save session:', e);
    }
  }

  loadSession() {
    try {
      const raw = localStorage.getItem('liars_deck_session');
      if (!raw) return null;
      const data = JSON.parse(raw);
      // Valid for 2 hours
      if (Date.now() - (data.timestamp || 0) > 2 * 60 * 60 * 1000) {
        this.clearSession();
        return null;
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  clearSession() {
    try {
      localStorage.removeItem('liars_deck_session');
    } catch (e) { }
  }

  showErrorAlert(title = 'BAĞLANTI HATASI', details = '') {
    soundEngine.playTriggerClick();
    this.triggerScreenShake('light');

    const formattedDetails = typeof details === 'string' ? details : (details.message || JSON.stringify(details));

    // 1. Update and show the prominent top-level Modal Error Dialog
    if (this.dom.modalErrorDetailsText) {
      this.dom.modalErrorDetailsText.textContent = formattedDetails;
    }
    if (this.dom.modalErrorDialog) {
      this.dom.modalErrorDialog.style.display = 'flex';
    }

    // 2. Also populate the inline lobby error card
    if (this.dom.lobbyErrorDetails) {
      this.dom.lobbyErrorDetails.textContent = formattedDetails;
    }
    if (this.dom.lobbyErrorCard) {
      this.dom.lobbyErrorCard.style.display = 'block';
    }

    // 3. Fallback text in lobby status
    if (this.dom.lobbyStatusMsg) {
      this.dom.lobbyStatusMsg.textContent = `${title}: ${formattedDetails.split('\n')[0]}`;
      this.dom.lobbyStatusMsg.style.color = '#ff6b81';
    }
  }

  hideLobbyError() {
    if (this.dom.lobbyErrorCard) {
      this.dom.lobbyErrorCard.style.display = 'none';
    }
    if (this.dom.modalErrorDialog) {
      this.dom.modalErrorDialog.style.display = 'none';
    }
  }

  showLobbyProgress(text) {
    if (this.dom.lobbyConnectionProgress) {
      this.dom.lobbyConnectionProgress.style.display = 'block';
    }
    if (this.dom.lobbyConnectionStepLabel) {
      this.dom.lobbyConnectionStepLabel.textContent = text || 'Bağlanılıyor...';
    }
  }

  hideLobbyProgress() {
    if (this.dom.lobbyConnectionProgress) {
      this.dom.lobbyConnectionProgress.style.display = 'none';
    }
  }

  copyErrorToClipboard(customText) {
    let text = customText;
    if (!text && this.dom.modalErrorDetailsText) {
      text = this.dom.modalErrorDetailsText.textContent;
    }
    if (!text && this.dom.lobbyErrorDetails) {
      text = this.dom.lobbyErrorDetails.textContent;
    }
    if (!text) text = 'Bilinmeyen hata raporu';

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        alert('📋 Hata raporu panoya kopyalandı!\nBuraya veya sohbete yapıştırabilirsiniz.');
        alert(t('err_copied_alert'));
      }).catch(() => {
        this.fallbackCopyText(text);
      });
    } else {
      this.fallbackCopyText(text);
    }
  }

  fallbackCopyText(text) {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      alert('📋 Hata raporu panoya kopyalandı!\nBuraya veya sohbete yapıştırabilirsiniz.');
      alert(t('err_copied_alert'));
    } catch (e) {
      alert('Kopyalanamadı, lütfen ekrandaki metni seçip elle kopyalayın.');
      alert(t('err_copy_failed'));
    }
  }

  updateSavedSessionUI(session) {
    const box = document.getElementById('lobby-saved-session-box');
    const label = document.getElementById('saved-room-code-label');
    const resumeBtnLabel = document.getElementById('resume-saved-btn-label');
    if (!box) return;

    if (session && session.roomCode) {
      box.style.display = 'block';
      const code = P2PNetwork.normalizeRoomCode(session.roomCode);
      if (label) {
        label.textContent = `#${code} (${session.isHost ? 'ESKİ KURDUĞUN ODA' : 'MİSAFİR'})`;
        label.textContent = `#${code} (${session.isHost ? t('lobby_saved_host_tag') : t('lobby_saved_guest_tag')})`;
      }
      if (resumeBtnLabel) {
        resumeBtnLabel.textContent = session.isHost
          ? `ESKİ ODAMI AÇ (#${code})`
          : `TEKRAR KATIL (#${code})`;
          ?t('lobby_resume_host', { code })
          : t('lobby_resume_guest', { code });
      }
    } else {
      box.style.display = 'none';
    }
  }

  async checkAndResumeSession(roomParam) {
    const session = this.loadSession();

    // 1. If URL has ?room=CODE (e.g. invite link or page reload)
    if (roomParam) {
      const cleanParam = P2PNetwork.normalizeRoomCode(roomParam);
      if (this.dom.inputPlayerName && session && session.playerName) {
        this.dom.inputPlayerName.value = session.playerName;
      }

      // CRITICAL FIX: NEVER auto-host (createRoom) on page load!
      // On iPad Safari, reopening a previously hosted tab (?room=OLD) used to silently open a new room as Host!
      if (session && session.roomCode && P2PNetwork.normalizeRoomCode(session.roomCode) === cleanParam) {
        if (session.isHost) {
          console.log('[Session] Previous Host URL detected — showing Lobby without auto-hosting:', session);
          this.openLobbyModal();
          this.updateSavedSessionUI(session);
          if (this.dom.inputRoomCode) {
            this.dom.inputRoomCode.value = '';
          }
          if (this.dom.lobbyStatusMsg) {
            this.dom.lobbyStatusMsg.textContent = `Başka bir odaya katılmak için kodu girip KATIL'a basın.`;
            this.dom.lobbyStatusMsg.textContent = t('lobby_old_host_hint');
          }
          return;
        }

        // Guest session matching URL invite code: safe to auto-rejoin as guest
        if (this.dom.inputRoomCode) {
          this.dom.inputRoomCode.value = cleanParam;
        }
        console.log('[Session] Auto-resuming matching guest room from URL:', session);
        this.updateSavedSessionUI(session);
        await this.resumeActiveSession(session);
        return;
      }

      // New invite link: open lobby with code prefilled and clear any stale host session prompt
      if (this.dom.inputRoomCode) {
        this.dom.inputRoomCode.value = cleanParam;
      }
      this.openLobbyModal();
      this.updateSavedSessionUI(null);
      if (this.dom.lobbyStatusMsg) {
        this.dom.lobbyStatusMsg.textContent = `Davet bağlantısı: Oda #${cleanParam}. Katıl'a basarak oyuna girin!`;
        this.dom.lobbyStatusMsg.textContent = t('lobby_invite_prompt', { code: cleanParam });
      }
      return;
    }

    // 2. Normal open without URL parameter: NEVER auto-host!
    if (session && session.roomCode) {
      this.updateSavedSessionUI(session);
      // Only prefill room code for a GUEST session — never prefill an old HOST code into the Join input!
      if (this.dom.inputRoomCode) {
        this.dom.inputRoomCode.value = session.isHost ? '' : P2PNetwork.normalizeRoomCode(session.roomCode);
      }
      if (this.dom.inputPlayerName && session.playerName) {
        this.dom.inputPlayerName.value = session.playerName;
      }
    } else {
      this.updateSavedSessionUI(null);
    }

    this.openLobbyModal();
  }

  async resumeActiveSession(session) {
    const targetRoom = P2PNetwork.normalizeRoomCode(session.roomCode);
    this.showBanner('YENİDEN BAĞLANILIYOR...', `Oda #${targetRoom} yükleniyor`, 'turn');
    this.showLobbyProgress(`Oda #${targetRoom} yeniden yükleniyor...`);
    this.showBanner(t('banner_reconnecting_room'), t('banner_loading_room', { code: targetRoom }), 'turn');
    this.showLobbyProgress(t('banner_loading_room', { code: targetRoom }));
    if (this.dom.btnJoinRoom) this.dom.btnJoinRoom.disabled = true;
    if (this.dom.btnCreateRoom) this.dom.btnCreateRoom.disabled = true;

    try {
      if (session.isHost) {
        await this.network.createRoom(targetRoom, session.playerName, session.startingLives || 2, session.bulletCount || this.selectedBulletCount);
        this.hideLobbyProgress();
        this.localSeatIndex = 0;
        this.scene.setLocalSeat(0);
        this.initSeatCards();
        this.dom.modalLobby.style.display = 'none';
        this.openStagingModal();
        this.renderStagingRoom();
      } else {
        await this.network.joinRoom(targetRoom, session.playerName);
        this.hideLobbyProgress();
        this.initSeatCards();
        this.dom.modalLobby.style.display = 'none';
        if (!this.network.isGameRunning) {
          this.openStagingModal();
          this.renderStagingRoom();
        } else {
          this.closeStagingModal();
        }
      }
    } catch (err) {
      console.warn('[Session] Reconnect failed or room closed:', err);
      this.hideLobbyProgress();
      this.clearSession();
      this.clearRoomUrl();
      this.network.leaveRoom();
      this.openLobbyModal();
      this.updateSavedSessionUI(null);
      this.showErrorAlert('YENİDEN BAĞLANMA HATASI', err.message || `Eski oda (#${targetRoom}) kapandı veya bulunamadı.`);
      this.showErrorAlert(t('lobby_reconnect_error_title'), err.message || t('lobby_reconnect_error_title'));
    } finally {
      if (this.dom.btnJoinRoom) this.dom.btnJoinRoom.disabled = false;
      if (this.dom.btnCreateRoom) this.dom.btnCreateRoom.disabled = false;
    }
  }

  openLobbyModal() {
    this.dom.modalLobby.style.display = 'flex';
  }

  startSoloGame(playerName = 'Sen') {
    startSoloGame(playerName = null) {
      const finalPlayerName = playerName || t('seat_you_default');
      this.localSeatIndex = 0;
      this.scene.setLocalSeat(0);
      this.clearSession();
      this.clearRoomUrl();
      this.network.isHost = true;
      this.network.displayRoomCode = 'SOLO';
      this.dom.modalLobby.style.display = 'none';

      const playerList = [
        { id: 'player_me', name: playerName, isBot: false },
        { id: 'bot_1', name: 'Bot Ali (Kumarbaz)', isBot: true, botType: 'GAMBLER' },
        { id: 'bot_2', name: 'Bot Zeynep (Analist)', isBot: true, botType: 'ANALYST' },
        { id: 'bot_3', name: 'Bot Mert (Dengesiz)', isBot: true, botType: 'WILDCARD' },
        { id: 'player_me', name: finalPlayerName, isBot: false },
        { id: 'bot_1', name: 'Bot Ali', isBot: true, botType: 'GAMBLER' },
        { id: 'bot_2', name: 'Bot Zeynep', isBot: true, botType: 'ANALYST' },
        { id: 'bot_3', name: 'Bot Mert', isBot: true, botType: 'WILDCARD' },
      ];

      this.engine.startNewGame(playerList, this.selectedStartingLives, this.selectedGameMode, this.selectedBulletCount);
      if (this.scene?.resetMirrors) this.scene.resetMirrors();
      if (this.scene?.updatePlayerMirrors && this.engine.players) {
        this.scene.updatePlayerMirrors(this.engine.players, this.localSeatIndex);
      }
      this.showBanner('OYUN BAŞLADI!', 'Masa hedefine göre kartlarınızı sürün veya blöf yapın.', 'turn');
      this.showBanner(t('banner_game_started_title'), t('banner_game_started_sub'), 'turn');
      soundEngine.playVictory();
      this.updateHandUI(true);
    }

    // Open staging room lobby for solo play with bots
    openSoloStaging() {
      this.network.isHost = true;
      this.network.displayRoomCode = 'SOLO';
      const myName = (this.dom.inputPlayerName && this.dom.inputPlayerName.value)
        ? this.dom.inputPlayerName.value.trim()
        : (this.network.localPlayerName || 'Sen');
      : (this.network.localPlayerName || t('seat_you_default'));
      this.network.localPlayerName = myName;

      this.network.roomSlots = [
        { seat: 0, type: 'HOST', id: 'player_me', name: myName, isReady: true, isOnline: true },
        { seat: 1, type: 'BOT', id: 'bot_1', name: 'Bot Ali (Kumarbaz)', botType: 'GAMBLER' },
        { seat: 2, type: 'BOT', id: 'bot_2', name: 'Bot Zeynep (Analist)', botType: 'ANALYST' },
        { seat: 3, type: 'BOT', id: 'bot_3', name: 'Bot Mert (Dengesiz)', botType: 'WILDCARD' },
        { seat: 1, type: 'BOT', id: 'bot_1', name: 'Bot Ali', botType: 'GAMBLER' },
        { seat: 2, type: 'BOT', id: 'bot_2', name: 'Bot Zeynep', botType: 'ANALYST' },
        { seat: 3, type: 'BOT', id: 'bot_3', name: 'Bot Mert', botType: 'WILDCARD' },
      ];

      this.localSeatIndex = 0;
      this.scene.setLocalSeat(0);
      this.scene.clearTableCards();
      this.scene.resetRouletteAnimation();
      if (this.scene?.resetMirrors) this.scene.resetMirrors();
      if (this.dom.handRack) this.dom.handRack.innerHTML = '';
      this.selectedCardIds.clear();

      if (this.dom.modalVictory) this.dom.modalVictory.style.display = 'none';
      if (this.dom.modalRoulette) this.dom.modalRoulette.style.display = 'none';

      this.initSeatCards();
      this.openStagingModal();
      this.renderStagingRoom();
      this.showBanner('MASA HAZIRLIĞI', 'Botlarla oynanacak. Hazır olduğunuzda oyunu başlatın.', 'turn');
      this.showBanner(t('banner_staging_solo_title'), t('banner_staging_solo_sub'), 'turn');
    }

    initSeatCards() {
      const defaultRoster = [
        { name: 'Masa Sahibi', isBot: false },
        { name: t('seat_host_default'), isBot: false },
        { name: 'Bot Ali', isBot: true, botType: 'GAMBLER' },
        { name: 'Bot Zeynep', isBot: true, botType: 'ANALYST' },
        { name: 'Bot Mert', isBot: true, botType: 'WILDCARD' },
      ];
      for (let i = 0; i < 4; i++) {
        const seatName = document.getElementById(`seat-name-${i}`);
        const seatStatus = document.getElementById(`seat-status-${i}`);
        const ppSlot = document.getElementById(`seat-pp-slot-${i}`);
        const isMe = (i === this.localSeatIndex);
        const playerDef = (this.engine.players && this.engine.players[i])
          ? this.engine.players[i]
          : defaultRoster[i];

        if (ppSlot) {
          const avatar = getAvatarForPlayer(playerDef, i);
          ppSlot.innerHTML = renderAvatarHTML(avatar, i, 36, true);
        }
        if (seatName) {
          let displayName = playerDef.name || defaultRoster[i].name;
          if (i === 0 && !isMe && !playerDef.name) displayName = 'Masa Sahibi';
          seatName.textContent = `#${i + 1} ${displayName}${isMe ? ' (SEN)' : ''}`;
          if (i === 0 && !isMe && !playerDef.name) displayName = t('seat_host_default');
          seatName.textContent = `#${i + 1} ${displayName}${isMe ? ' ' + t('you_tag') : ''}`;
        }
        if (seatStatus) {
          if (playerDef.isDead) {
            seatStatus.textContent = 'ELENDİ 💀';
            seatStatus.textContent = t('seat_eliminated');
          } else if (playerDef.hand && playerDef.hand.length > 0) {
            seatStatus.textContent = `${playerDef.hand.length} Kart`;
            seatStatus.textContent = t('seat_cards', { count: playerDef.hand.length });
          } else {
            seatStatus.textContent = 'Hazır';
            seatStatus.textContent = t('seat_ready');
          }
        }
        const seatCard = document.getElementById(`seat-card-${i}`);
        const life1 = document.getElementById(`seat-${i}-life-1`);
        const life2 = document.getElementById(`seat-${i}-life-2`);
        if (seatCard) {
          seatCard.classList.remove('dead', 'active-turn');
        }
        if (life1) {
          life1.classList.remove('lost');
          life1.style.display = 'block';
        }
        if (life2) {
          if (this.selectedStartingLives === 1) {
            life2.style.display = 'none';
          } else {
            life2.style.display = 'block';
            life2.classList.remove('lost');
          }
        }
      }
      if (this.scene?.updatePlayerMirrors && this.engine.players) {
        this.scene.updatePlayerMirrors(this.engine.players, this.localSeatIndex);
      }
    }

    onGameStateUpdate(data = {}) {
      // 1. Target Display & Icon
      const targetNames = {
        [RANKS.ACE]: 'ASLAR (A)',
        [RANKS.KING]: 'PAPAZLAR (K)',
        [RANKS.QUEEN]: 'KIZLAR (Q)',
        [RANKS.ACE]: t('rank_aces'),
        [RANKS.KING]: t('rank_kings'),
        [RANKS.QUEEN]: t('rank_queens'),
      };
      this.dom.targetValue.textContent = targetNames[this.engine.tableTarget] || 'ASLAR (A)';
      this.dom.targetValue.textContent = targetNames[this.engine.tableTarget] || t('rank_aces');
      if (this.dom.targetIconSlot) {
        this.dom.targetIconSlot.innerHTML = (this.engine.tableTarget === RANKS.ACE) ? ICONS.SPADE : ICONS.CROWN;
      }

      // 2. Chamber Odds & 6-Chamber Visualizer
      this.dom.chamberOdds.textContent = this.engine.getChamberOdds();
      this.dom.rouletteModalOdds.textContent = `RİSK: ${this.engine.getChamberOdds()}`;
      this.dom.rouletteModalOdds.textContent = t('roulette_risk_badge', { odds: this.engine.getChamberOdds() });
      this.updateChamberDots();

      // 3. Seats HUD (Adaptive for 1 Can or 2 Can starting lives with Character Avatars)
      const startingLives = this.engine.startingLives || data.startingLives || 2;
      this.engine.players.forEach((p) => {
        const seatCard = document.getElementById(`seat-card-${p.seat}`);
        const seatName = document.getElementById(`seat-name-${p.seat}`);
        const seatStatus = document.getElementById(`seat-status-${p.seat}`);
        const ppSlot = document.getElementById(`seat-pp-slot-${p.seat}`);
        const life1 = document.getElementById(`seat-${p.seat}-life-1`);
        const life2 = document.getElementById(`seat-${p.seat}-life-2`);

        if (seatCard && seatName && seatStatus) {
          seatName.textContent = `#${p.seat + 1} ${p.name}${p.seat === this.localSeatIndex ? ' (SEN)' : ''}`;
          seatStatus.textContent = p.isDead ? 'ELENDİ 💀' : `${p.hand.length} Kart`;
          seatName.textContent = `#${p.seat + 1} ${p.name}${p.seat === this.localSeatIndex ? ' ' + t('you_tag') : ''}`;
          seatStatus.textContent = p.isDead ? t('seat_eliminated') : t('seat_cards', { count: p.hand.length });

          if (ppSlot) {
            const avatar = getAvatarForPlayer(p, p.seat);
            ppSlot.innerHTML = renderAvatarHTML(avatar, p.seat, 36, true);
          }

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

      if (this.scene?.updatePlayerMirrors && this.engine.players) {
        this.scene.updatePlayerMirrors(this.engine.players, this.localSeatIndex);
      }

      // 4. Update Hand UI
      const isNewDeal = !!data.isNewRound;
      this.updateHandUI(isNewDeal);

      // 5. Update Action Buttons
      const isMyTurn = (this.engine.currentTurnIndex === this.localSeatIndex) && (this.engine.phase === 'PLAYING');
      const myPlayer = (this.engine.players && this.engine.players.find(p => (p.seat !== undefined ? Number(p.seat) : Number(p.seatIndex)) === this.localSeatIndex)) || (this.engine.players && this.engine.players[this.localSeatIndex]);
      const isAlive = myPlayer && !myPlayer.isDead;
      const myHandCount = (myPlayer && myPlayer.hand) ? myPlayer.hand.length : 0;

      if (myHandCount === 0 && isAlive) {
        this.dom.btnPlayCards.innerHTML = `<span id="pass-turn-icon-slot" style="display: inline-flex; align-items: center; margin-right: 6px;">${ICONS.PASS_TURN}</span> PAS GEÇ (Kartın Yok)`;
        this.dom.btnPlayCards.innerHTML = `<span id="pass-turn-icon-slot" style="display: inline-flex; align-items: center; margin-right: 6px;">${ICONS.PASS_TURN}</span> ${t('btn_pass_empty')}`;
        this.dom.btnPlayCards.classList.add('btn-pass-mode');
        this.dom.btnPlayCards.disabled = !isMyTurn;
      } else {
        this.dom.btnPlayCards.innerHTML = `<span id="play-icon-slot"></span> KARTLARI SÜR (<span id="selected-count">${this.selectedCardIds.size}</span>)`;
        this.dom.btnPlayCards.innerHTML = `<span id="play-icon-slot"></span> ${t('btn_play_cards')} (<span id="selected-count">${this.selectedCardIds.size}</span>)`;
        this.dom.btnPlayCards.classList.remove('btn-pass-mode');
        this.dom.btnPlayCards.disabled = !isMyTurn || !isAlive || (this.selectedCardIds.size === 0);
        const iconSlot = this.dom.btnPlayCards.querySelector('#play-icon-slot');
        if (iconSlot) iconSlot.innerHTML = ICONS.CARDS;
      }

      const canChallenge = isMyTurn && isAlive && !!this.engine.lastPlayedAction && (this.engine.lastPlayedAction.playerIndex !== this.localSeatIndex);
      this.dom.btnCallLiar.disabled = !canChallenge;

      // Update Gambit Action Bar & Overlay UI
      this.updateGambitUI(data);

      // Handle Pass & All Cards Exhausted announcements
      if (data.lastPass && data.lastPass.playerIndex !== this.localSeatIndex) {
        this.showBanner(`${data.lastPass.playerName.toUpperCase()} PAS GEÇTİ`, 'Kartı kalmadığı için sırasını devretti.', 'turn');
        this.showBanner(t('banner_pass_other_title', { name: data.lastPass.playerName.toUpperCase() }), t('banner_pass_other_sub'), 'turn');
      }
      if (data.allCardsExhausted) {
        this.showBanner('TÜM KARTLAR TÜKENDİ!', 'Yeni el dağıtılıyor, yeni hedef belirleniyor...', 'truth');
        this.showBanner(t('banner_all_exhausted_title'), t('banner_all_exhausted_sub'), 'truth');
        this.scene.clearTableCards();
      }
      if (data.isNewRound) {
        this.scene.clearTableCards();
      }

      // Broadcast state to online clients if this machine is host
      if (this.network.isHost && this.network.connections && this.network.connections.size > 0) {
        this.network.broadcastState(data);
      }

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
            this.showBanner(t('banner_your_turn_title'), t('banner_your_turn_sub'), 'turn');
          } else {
            this.showBanner(`${activePlayer.name.toUpperCase()} OYNUYOR`, 'Karar bekleniyor...', 'turn');
            this.showBanner(t('banner_other_turn_title', { name: activePlayer.name.toUpperCase() }), t('banner_other_turn_sub'), 'turn');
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

      const odds = (this.engine && this.engine.getChamberOdds) ? this.engine.getChamberOdds() : `${this.selectedBulletCount || 1}/${Math.max(1, total - fired)}`;
      const [remBullets, remChambers] = odds.split('/').map(Number);
      if (this.dom.chamberOddsVal) {
        this.dom.chamberOddsVal.textContent = odds;
      }

      if (this.dom.chamberSubText) {
        const remaining = remChambers || Math.max(1, total - fired);
        const bCount = remBullets !== undefined ? remBullets : (this.selectedBulletCount || 1);
        this.dom.chamberSubText.textContent = `${remaining} haznede ${bCount} canlı kurşun var`;
        this.dom.chamberSubText.textContent = t('dash_chamber_sub', { remaining, bullets: bCount });
      }
    }

    updateHandUI(animateDeal = false) {
      if (this.dealTimeouts) {
        this.dealTimeouts.forEach(t => clearTimeout(t));
        this.dealTimeouts = [];
      }

      const myPlayer = (this.engine.players && this.engine.players.find(p => (p.seat !== undefined ? Number(p.seat) : Number(p.seatIndex)) === this.localSeatIndex)) || (this.engine.players && this.engine.players[this.localSeatIndex]);
      if (!myPlayer || !myPlayer.hand) {
        this.dom.handRack.innerHTML = '';
        return;
      }

      // Hand rack must ONLY ever render genuine cards (never '?' placeholders)
      const validCards = myPlayer.hand.filter(c => c && c.rank && c.rank !== '?');
      const count = validCards.length;

      if (animateDeal) {
        this.dom.handRack.innerHTML = '';
        this.dealTimeouts = [];
        validCards.forEach((card, index) => {
          const t = setTimeout(() => {
            soundEngine.playCardSlide();
            const cardEl = this.createCardElement(card, index, count, true);
            this.dom.handRack.appendChild(cardEl);
          }, index * 120);
          this.dealTimeouts.push(t);
        });
      } else {
        this.dom.handRack.innerHTML = '';
        validCards.forEach((card, index) => {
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
          if (this.selectedCardIds.size >= 4) {
            alert('En fazla 4 kart seçebilirsiniz!');
            alert(t('alert_max_4_cards'));
            return;
          }
          this.selectedCardIds.add(card.id);
          soundEngine.playCardSelect(true);
        }
        this.updateHandUI(false);
        this.dom.btnPlayCards.disabled = (this.selectedCardIds.size === 0);
        const countSpan = this.dom.btnPlayCards.querySelector('#selected-count') || this.dom.selectedCountSpan;
        if (countSpan) countSpan.textContent = this.selectedCardIds.size;
        this.updateGambitUI();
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
          this.showBanner(t('banner_bluff_you_title'), t('banner_bluff_you_sub'), 'bluff');
        } else {
          this.showBanner(`🚨 ${result.accusedName.toUpperCase()} BLÖF YAPTI!`, `Yalanı ortaya çıktı! ${result.accusedName} kafasına sıkacak!`, 'bluff');
          this.showBanner(t('banner_bluff_other_title', { name: result.accusedName.toUpperCase() }), t('banner_bluff_other_sub', { name: result.accusedName }), 'bluff');
        }
      } else {
        if (result.challengerIndex === this.localSeatIndex) {
          this.showBanner('❌ HATALI İDDİA!', `${result.accusedName} doğru söylüyordu! Haksız yere suçladığın için namlu kafana çevriliyor!`, 'truth');
          this.showBanner(t('banner_truth_you_title'), t('banner_truth_you_sub', { name: result.accusedName }), 'truth');
        } else {
          this.showBanner(`❌ ${result.challengerName.toUpperCase()} YANILDI!`, `${result.accusedName} doğru söylüyordu! ${result.challengerName} cezalandırılacak!`, 'truth');
          this.showBanner(t('banner_truth_other_title', { challenger: result.challengerName.toUpperCase() }), t('banner_truth_other_sub', { accused: result.accusedName, challenger: result.challengerName }), 'truth');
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

          this.updateRouletteModalUI(shooterIndex, isLocalShooter);
          this.dom.modalRoulette.style.display = 'flex';

          if (!isLocalShooter) {
            this.showBanner(`${shooter.name.toUpperCase()} KAFASINA SIKMAK ÜZERE!`, 'Tetiği çekiyor...', 'roulette');
            this.showBanner(t('banner_about_to_shoot_title', { name: shooter.name.toUpperCase() }), t('banner_about_to_shoot_sub'), 'roulette');
            // Only Host triggers roulette trigger pull for bots; other human players pull their own trigger
            if (this.network.isHost && shooter && shooter.isBot) {
              setTimeout(() => {
                this.network.sendAction('PULL_TRIGGER', {
                  seatIndex: shooterIndex,
                });
              }, 2600);
            }
          }
        }, 1400);
      }, 2200);
    }

    updateRouletteModalUI(shooterIndex, isLocalShooter) {
      const shooter = (this.engine.players && this.engine.players.find(p => (p.seat !== undefined ? Number(p.seat) : Number(p.seatIndex)) === shooterIndex)) || (this.engine.players && this.engine.players[shooterIndex]) || { name: 'Oyuncu', seat: shooterIndex };
      const shooter = (this.engine.players && this.engine.players.find(p => (p.seat !== undefined ? Number(p.seat) : Number(p.seatIndex)) === shooterIndex)) || (this.engine.players && this.engine.players[shooterIndex]) || { name: t('seat_player_default'), seat: shooterIndex };
      const shotsFired = this.engine.shotsFired || 0;
      const remaining = Math.max(1, 6 - shotsFired);
      const oddsStr = (this.engine && this.engine.getChamberOdds) ? this.engine.getChamberOdds() : `1/${remaining}`;
      const [liveBullets, totalChambers] = oddsStr.split('/').map(Number);
      const percent = totalChambers ? ((liveBullets / totalChambers) * 100).toFixed(1) : '16.7';

      // Victim info
      const avatar = getAvatarForPlayer(shooter, shooterIndex);
      if (this.dom.rouletteVictimAvatar) {
        this.dom.rouletteVictimAvatar.innerHTML = renderAvatarHTML(avatar, shooterIndex, 48, true);
      }
      if (this.dom.rouletteVictimName) {
        this.dom.rouletteVictimName.textContent = isLocalShooter
          ? 'NAMLU ŞAKAKLARINDA! (SEN)'
          : `${shooter.name.toUpperCase()} NAMLUYA KARŞI!`;
        this.dom.rouletteVictimName.textContent = isLocalShooter
          ? t('roulette_victim_you')
          : t('roulette_victim_other', { name: shooter.name.toUpperCase() });
      }
      if (this.dom.rouletteVictimSub) {
        this.dom.rouletteVictimSub.textContent = isLocalShooter
          ? 'Tetiği çekmek için butona dokun! Haznede canlı kurşun olabilir...'
          : `${shooter.name} elini silaha götürüyor. Tetiği çekmesi bekleniyor...`;
        ?t('roulette_sub_you')
        : t('roulette_sub_other', { name: shooter.name });
      }

      // Odds badge & percent
      if (this.dom.rouletteModalOdds) {
        this.dom.rouletteModalOdds.textContent = `RİSK: ${oddsStr}`;
        this.dom.rouletteModalOdds.textContent = t('roulette_risk_badge', { odds: oddsStr });
      }
      if (this.dom.rouletteOddsPercent) {
        this.dom.rouletteOddsPercent.textContent = `%${percent} PATLAMA İHTİMALİ`;
        this.dom.rouletteOddsPercent.textContent = t('roulette_odds_pct', { percent });
        const pNum = parseFloat(percent);
        if (pNum >= 60) {
          this.dom.rouletteOddsPercent.style.color = '#ff4757';
        } else if (pNum >= 30) {
          this.dom.rouletteOddsPercent.style.color = '#ffa502';
        } else {
          this.dom.rouletteOddsPercent.style.color = '#2ed573';
        }
      }

      // Update 6 Chambers
      for (let i = 0; i < 6; i++) {
        const chamberEl = document.querySelector(`.chamber-hole.chamber-${i}`);
        if (chamberEl) {
          chamberEl.className = `chamber-hole chamber-${i}`;
          if (i < shotsFired) {
            chamberEl.classList.add('spent');
          } else if (i === shotsFired) {
            chamberEl.classList.add('active-firing');
          } else {
            chamberEl.classList.add('pending');
          }
        }
      }

      // Ensure shot-fired class is removed when opening roulette modal
      if (this.dom.modalRoulette) {
        this.dom.modalRoulette.classList.remove('shot-fired');
      }

      if (this.dom.rouletteHazardIconSlot) this.dom.rouletteHazardIconSlot.innerHTML = ICONS.WARNING_TRIANGLE;
      if (this.dom.cylinderCoreIconSlot) this.dom.cylinderCoreIconSlot.innerHTML = ICONS.SKULL;
      if (this.dom.triggerIconSlot) this.dom.triggerIconSlot.innerHTML = ICONS.TRIGGER;
      if (this.dom.triggerReticleIconSlot) this.dom.triggerReticleIconSlot.innerHTML = ICONS.CROSSHAIR;

      // Trigger vs Spectator display
      if (isLocalShooter) {
        if (this.dom.btnPullTrigger) {
          this.dom.btnPullTrigger.style.display = 'inline-flex';
          this.dom.btnPullTrigger.disabled = false;
          this.dom.btnPullTrigger.classList.remove('trigger-pulled');
          const mainLabel = this.dom.btnPullTrigger.querySelector('.trigger-main-label');
          if (mainLabel) mainLabel.textContent = 'TETİĞİ ÇEK';
          if (mainLabel) mainLabel.textContent = t('roulette_btn_trigger');
        }
        if (this.dom.btnRouletteToken) {
          const gambit = this.engine.gambit;
          const myTokens = (gambit && gambit.safeTokens) ? (gambit.safeTokens[shooterIndex] || 0) : 0;
          const isGambit = (this.engine.gameMode === 'GAMBIT');
          if (isGambit && myTokens > 0) {
            this.dom.btnRouletteToken.style.display = 'inline-flex';
            this.dom.btnRouletteToken.disabled = false;
            this.dom.btnRouletteToken.innerHTML = `<span id="roulette-token-icon">${ICONS.TOKEN}</span> SAFE TOKEN KULLAN (${myTokens} ADET)`;
            this.dom.btnRouletteToken.innerHTML = `<span id="roulette-token-icon">${ICONS.TOKEN}</span> ${t('roulette_token_btn', { count: myTokens })}`;
          } else {
            this.dom.btnRouletteToken.style.display = 'none';
          }
        }
        if (this.dom.rouletteSpectatorWaiting) {
          this.dom.rouletteSpectatorWaiting.style.display = 'none';
        }
        if (this.dom.triggerHammerIconSlot) {
          this.dom.triggerHammerIconSlot.innerHTML = ICONS.HAMMER;
        }
        if (this.dom.triggerCockLabel) {
          this.dom.triggerCockLabel.textContent = 'HOROZ GERİDE // TETİK KURULU';
          this.dom.triggerCockLabel.textContent = t('roulette_cock_ready');
        }
      } else {
        if (this.dom.btnPullTrigger) {
          this.dom.btnPullTrigger.style.display = 'none';
        }
        if (this.dom.btnRouletteToken) {
          this.dom.btnRouletteToken.style.display = 'none';
        }
        if (this.dom.rouletteSpectatorWaiting) {
          this.dom.rouletteSpectatorWaiting.style.display = 'flex';
        }
        if (this.dom.spectatorIconSlot) {
          this.dom.spectatorIconSlot.innerHTML = ICONS.HOURGLASS;
        }
        if (this.dom.spectatorVictimName) {
          this.dom.spectatorVictimName.textContent = shooter.name;
        }
        if (this.dom.triggerHammerIconSlot) {
          this.dom.triggerHammerIconSlot.innerHTML = ICONS.HOURGLASS;
        }
        if (this.dom.triggerCockLabel) {
          this.dom.triggerCockLabel.textContent = 'OYUNCUNUN TETİĞİ ÇEKMESİ BEKLENİYOR...';
          this.dom.triggerCockLabel.textContent = t('roulette_cock_waiting');
        }
      }

      // Cylinder spin animation
      const cylinderGraphic = document.getElementById('cylinder-graphic');
      if (cylinderGraphic) {
        cylinderGraphic.classList.remove('spinning');
        void cylinderGraphic.offsetWidth;
        cylinderGraphic.classList.add('spinning');
      }
    }

    handleRouletteResultSequence(result) {
      soundEngine.stopHeartbeat();

      // Immediately add shot-fired to slide down the bottom HUD and reveal the 3D gun unobstructed
      if (this.dom.modalRoulette) {
        this.dom.modalRoulette.classList.add('shot-fired');
      }

      const shooterIndex = result.shooterIndex ?? this.engine.pendingShooterIndex ?? 0;
      const isLocalShooter = (shooterIndex === this.localSeatIndex);

      if (result.isBang) {
        soundEngine.playGunshotBang();
        this.scene.releaseHammerAnimation(true, shooterIndex);
        if (this.scene?.shatterMirror) {
          this.scene.shatterMirror(shooterIndex, result.isDead);
        }
        this.triggerScreenFlashRed();
        this.triggerScreenShake('heavy');

        if (navigator.vibrate) {
          navigator.vibrate([100, 50, 200]);
        }

        // Mark the active chamber hole as exploded
        const activeChamber = document.querySelector(`.chamber-hole.chamber-${Math.max(0, this.engine.shotsFired - 1)}`);
        if (activeChamber) {
          activeChamber.style.background = '#ff0000';
          activeChamber.style.boxShadow = '0 0 25px #ff0000';
        }

        if (isLocalShooter) {
          if (result.isDead) {
            this.showBanner('GÜM! KAFANDAN VURULDUN!', 'Masaya veda ettin! Tüm canların tükendi.', 'roulette');
            this.showBanner(t('banner_bang_you_dead_title'), t('banner_bang_you_dead_sub'), 'roulette');
          } else {
            this.showBanner('GÜM! VURULDUN!', `1 can kaybettin! Kalan canın: ${result.livesRemaining}`, 'roulette');
            this.showBanner(t('banner_bang_you_hit_title'), t('banner_bang_you_hit_sub', { lives: result.livesRemaining }), 'roulette');
          }
        } else {
          if (result.isDead) {
            this.showBanner('GÜM! KAFASINDAN VURULDU!', `${result.shooterName} masaya veda etti!`, 'roulette');
            this.showBanner(t('banner_bang_other_dead_title'), t('banner_bang_other_dead_sub', { name: result.shooterName }), 'roulette');
          } else {
            this.showBanner('GÜM! VURULDU!', `${result.shooterName} 1 can kaybetti! Kalan canı: ${result.livesRemaining}`, 'roulette');
            this.showBanner(t('banner_bang_other_hit_title'), t('banner_bang_other_hit_sub', { name: result.shooterName, lives: result.livesRemaining }), 'roulette');
          }
        }
      } else {
        soundEngine.playTriggerClick();
        this.scene.releaseHammerAnimation(false, shooterIndex);
        this.triggerScreenShake('light');

        if (navigator.vibrate) {
          navigator.vibrate(60);
        }

        if (isLocalShooter) {
          if (result.shieldUsed) {
            this.showBanner('🛡️ KALE SAYESİNDE KURTULDUN!', 'Koz kalkanı ölümcül mermiyi savuşturdu!', 'truth');
            this.showBanner(t('banner_shield_you_title'), t('banner_shield_you_sub'), 'truth');
          } else if (result.tokenEarned) {
            this.showBanner('KLİK! BOŞ ÇIKTI! (+1 SAFE TOKEN)', 'Hayatta kaldın ve 1 Safe Token kazandın!', 'truth');
            this.showBanner(t('banner_click_you_token_title'), t('banner_click_you_token_sub'), 'truth');
          } else {
            this.showBanner('KLİK! BOŞ ÇIKTI!', 'Şanslısın! Hazne boştu ve HAYATTA KALDIN!', 'truth');
            this.showBanner(t('banner_click_you_title'), t('banner_click_you_sub'), 'truth');
          }
        } else {
          if (result.shieldUsed) {
            this.showBanner(`🛡️ ${result.shooterName.toUpperCase()} KALE İLE KURTULDU!`, 'Koz kalkanı ölümcül kurşunu savuşturdu!', 'truth');
            this.showBanner(t('banner_shield_other_title', { name: result.shooterName.toUpperCase() }), t('banner_shield_other_sub'), 'truth');
          } else {
            this.showBanner('KLİK! BOŞ ÇIKTI!', `${result.shooterName} kafasına sıktı ve hayatta kaldı!`, 'truth');
            this.showBanner(t('banner_click_other_title'), t('banner_click_other_sub', { name: result.shooterName }), 'truth');
          }
        }
      }

      // Close the roulette modal after 1.8s so players fully witness the muzzle blast, recoil and smoke
      setTimeout(() => {
        this.dom.modalRoulette.style.display = 'none';
        this.dom.modalRoulette.classList.remove('shot-fired');
      }, 1800);

      setTimeout(() => {
        this.scene.clearTableCards();
        this.scene.resetAllRevolversToDesk();
        this.scene.setCameraMode('table');

        if (result.winner) {
          this.handleGameOver(result.winner);
        } else {
          // Authoritative Host starts new round; guests synchronize from Host's broadcast
          if (this.network.isHost) {
            this.engine.startNewRound();
          }
        }
      }, 2800);
    }

    handleGameOver(winner) {
      soundEngine.playVictory();
      confetti({
        particleCount: 180,
        spread: 100,
        origin: { y: 0.55 }
      });

      this.showBanner('🏆 ŞAMPİYON!', `${winner.name} MASADAKİ HERKESİ ELETEREK KAZANDI!`, 'truth');
      this.showBanner(t('banner_champion_title'), t('banner_champion_sub', { name: winner.name }), 'truth');

      const winnerSeat = Number(winner.seat !== undefined ? winner.seat : winner.seatIndex) || 0;
      const avatar = getAvatarForPlayer(winner, winnerSeat);
      const isMe = (winnerSeat === this.localSeatIndex);

      if (this.dom.victoryWinnerAvatar) {
        this.dom.victoryWinnerAvatar.innerHTML = renderAvatarHTML(avatar, winnerSeat, 76, true);
      }
      if (this.dom.victoryWinnerBadge) {
        this.dom.victoryWinnerBadge.textContent = `#${winnerSeat + 1} ${isMe ? 'ŞAMPİYON (SEN)' : 'ŞAMPİYON'}`;
        this.dom.victoryWinnerBadge.textContent = isMe
          ? t('victory_badge_you', { seat: winnerSeat + 1 })
          : t('victory_badge_other', { seat: winnerSeat + 1 });
        this.dom.victoryWinnerBadge.style.background = SEAT_COLORS[winnerSeat % SEAT_COLORS.length].border;
      }
      if (this.dom.victoryWinnerName) {
        this.dom.victoryWinnerName.textContent = winner.name;
      }
      if (this.dom.victoryStatRounds) {
        this.dom.victoryStatRounds.textContent = this.engine.roundNumber || 1;
      }
      if (this.dom.victoryStatShots) {
        this.dom.victoryStatShots.textContent = this.engine.shotsFired || 0;
      }
      if (this.dom.victoryStatLives) {
        this.dom.victoryStatLives.textContent = `${winner.lives || 1} CAN`;
        this.dom.victoryStatLives.textContent = t('lobby_lives_val', { count: winner.lives || 1 });
      }

      const isHost = this.network.isHost;
      if (this.dom.victoryHostControls && this.dom.victoryGuestControls) {
        this.dom.victoryHostControls.style.display = isHost ? 'flex' : 'none';
        this.dom.victoryGuestControls.style.display = isHost ? 'none' : 'flex';
      }

      // Give 1.5s for the banner & table reaction, then pop up the victory showcase modal
      setTimeout(() => {
        if (this.dom.modalVictory) {
          this.dom.modalVictory.style.display = 'flex';
        }
      }, 1500);
    }

    // Reliable Bot Turn Execution (Host-only to prevent duplicate decisions)
    triggerBotTurnIfNeeded(botPlayer) {
      if (!this.network.isHost) return;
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
          const actionKey = `${botPlayer.seat}-${decision.cardIds.join(',')}`;
          this.lastProcessedActionKey = actionKey;
          this.scene.addPlayedCardsToTable(botCards, botPlayer.seat);
          this.network.sendAction('PLAY_CARDS', {
            seatIndex: botPlayer.seat,
            cardIds: decision.cardIds,
          });
        } else if (decision.action === 'PASS') {
          soundEngine.playCardSlide();
          this.showBanner(`${botPlayer.name.toUpperCase()} PAS GEÇTİ`, 'Kartı kalmadığı için sırasını devretti.', 'turn');
          this.showBanner(t('banner_pass_other_title', { name: botPlayer.name.toUpperCase() }), t('banner_pass_other_sub'), 'turn');
          this.network.sendAction('PASS', {
            seatIndex: botPlayer.seat,
          });
        }
      }, thinkTime);
    }

    triggerBotBid(botPlayer) {
      if (!this.network.isHost) return;
      if (this.activeBotBidTimer) return;

      this.activeBotBidTimer = setTimeout(() => {
        this.activeBotBidTimer = null;
        if (this.engine.phase !== 'BID_PHASE') return;
        const bidData = (this.engine.gambit && this.engine.gambit.bidPhase);
        if (!bidData || bidData.currentBidderIndex !== botPlayer.seat) return;

        // Realistic non-AI random choice among A, K, Q or pass (null)
        const options = ['A', 'K', 'Q', null];
        const chosen = options[Math.floor(Math.random() * options.length)];
        this.network.sendAction('BID', {
          seatIndex: botPlayer.seat,
          rank: chosen,
        });
      }, 1000);
    }

    updateGambitUI(data = {}) {
      const gameMode = this.engine.gameMode || data.gameMode || this.selectedGameMode || 'CLASSIC';
      const isGambit = (gameMode === 'GAMBIT');

      if (this.dom.gambitActionBar) {
        this.dom.gambitActionBar.style.display = isGambit ? 'flex' : 'none';
      }

      // Bid Phase Overlay handling
      const isBidPhase = (this.engine.phase === 'BID_PHASE' || data.phase === 'BID_PHASE');
      if (this.dom.bidPhaseOverlay) {
        this.dom.bidPhaseOverlay.style.display = isBidPhase ? 'flex' : 'none';
        if (isBidPhase) {
          const bidData = (this.engine.gambit && this.engine.gambit.bidPhase) || (data.gambit && data.gambit.bidPhase);
          const currentBidderIdx = bidData ? bidData.currentBidderIndex : this.engine.currentTurnIndex;
          const currentBidder = this.engine.players ? this.engine.players[currentBidderIdx] : null;
          const isMyBidTurn = (currentBidderIdx === this.localSeatIndex);

          const bidButtons = [this.dom.btnBidAce, this.dom.btnBidKing, this.dom.btnBidQueen, this.dom.btnBidPass];
          bidButtons.forEach(b => {
            if (b) b.disabled = !isMyBidTurn;
          });

          if (this.dom.bidPhaseStatus) {
            if (isMyBidTurn) {
              this.dom.bidPhaseStatus.textContent = 'Hedef kart teklifinizi seçin veya PAS geçin.';
              this.dom.bidPhaseStatus.textContent = t('bid_your_turn');
              this.dom.bidPhaseStatus.style.color = '#ffd32a';
            } else if (currentBidder) {
              this.dom.bidPhaseStatus.textContent = `${currentBidder.name.toUpperCase()} teklif veriyor...`;
              this.dom.bidPhaseStatus.textContent = t('bid_other_turn', { name: currentBidder.name.toUpperCase() });
              this.dom.bidPhaseStatus.style.color = '#a4b0be';
            }
          }

          if (this.network.isHost && currentBidder && currentBidder.isBot) {
            this.triggerBotBid(currentBidder);
          }
        }
      }

      if (!isGambit) return;

      // In-game Gambit Actions
      const gambit = this.engine.gambit || data.gambit || {};
      const burnUsed = (gambit.burnUsed && gambit.burnUsed[this.localSeatIndex]) || false;
      const retractUsed = (gambit.retractUsed && gambit.retractUsed[this.localSeatIndex]) || false;
      const safeTokens = (gambit.safeTokens && gambit.safeTokens[this.localSeatIndex]) || 0;

      const myPlayer = (this.engine.players && this.engine.players.find(p => (p.seat !== undefined ? Number(p.seat) : Number(p.seatIndex)) === this.localSeatIndex)) || (this.engine.players && this.engine.players[this.localSeatIndex]);
      const isMyTurn = (this.engine.currentTurnIndex === this.localSeatIndex) && (this.engine.phase === 'PLAYING');
      const isAlive = myPlayer && !myPlayer.isDead;
      const hasJoker = myPlayer && myPlayer.hand && myPlayer.hand.some(c => c && (c.rank === 'JOKER' || c.isJoker));

      // Burn button: exactly 1 card selected from hand
      if (this.dom.btnGambitBurn) {
        this.dom.btnGambitBurn.disabled = !isMyTurn || !isAlive || burnUsed || (this.selectedCardIds.size !== 1);
        if (this.dom.gambitBurnBadge) this.dom.gambitBurnBadge.textContent = burnUsed ? '0' : '1';
        this.dom.btnGambitBurn.classList.toggle('used', !!burnUsed);
      }

      // Retract button: enabled if it's my turn, haven't used retract this round, and the last play was made by me
      const canRetract = isMyTurn && isAlive && !retractUsed &&
        !!this.engine.lastPlayedAction &&
        (this.engine.lastPlayedAction.playerIndex === this.localSeatIndex);
      if (this.dom.btnGambitRetract) {
        this.dom.btnGambitRetract.disabled = !canRetract;
        if (this.dom.gambitRetractBadge) this.dom.gambitRetractBadge.textContent = retractUsed ? '0' : '1';
        this.dom.btnGambitRetract.classList.toggle('used', !!retractUsed);
      }

      // Koz buttons: Shield & Pressure
      if (this.dom.btnGambitKozShield) {
        this.dom.btnGambitKozShield.disabled = !isMyTurn || !isAlive || !hasJoker || !!gambit.shieldActive;
      }
      if (this.dom.btnGambitKozPressure) {
        this.dom.btnGambitKozPressure.disabled = !isMyTurn || !isAlive || !hasJoker || (gambit.pressureTarget !== null && gambit.pressureTarget !== undefined);
      }

      // Token count display
      if (this.dom.gambitTokenCount) {
        this.dom.gambitTokenCount.textContent = safeTokens;
      }
    }

    showBanner(title, sub, theme = 'turn') {
      if (this.bannerTimer) {
        clearTimeout(this.bannerTimer);
        this.bannerTimer = null;
      }

      if (this.dom.centerBanner) {
        this.dom.centerBanner.classList.remove('banner-fade-out');
        this.dom.centerBanner.style.display = 'flex';
        this.dom.centerBanner.className = `table-center-banner theme-${theme}`;
        void this.dom.centerBanner.offsetWidth; // trigger reflow for smooth pop animation
        this.dom.centerBanner.classList.add('banner-pop');
      }
      if (this.dom.bannerTitle) this.dom.bannerTitle.textContent = title;
      if (this.dom.bannerSub) this.dom.bannerSub.textContent = sub;

      // Automatically close banner after 5 seconds on screen
      this.bannerTimer = setTimeout(() => {
        if (this.dom.centerBanner) {
          this.dom.centerBanner.classList.add('banner-fade-out');
          setTimeout(() => {
            if (this.dom.centerBanner && this.dom.centerBanner.classList.contains('banner-fade-out')) {
              this.dom.centerBanner.style.display = 'none';
            }
          }, 400);
        }
      }, 5000);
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

    openStagingModal() {
      if (this.dom.modalRoomStaging) {
        this.dom.modalRoomStaging.style.display = 'flex';
      }
    }

    closeStagingModal() {
      if (this.dom.modalRoomStaging) {
        this.dom.modalRoomStaging.style.display = 'none';
      }
    }

    showStagingToast(msg) {
      if (!this.dom.stagingCopyToast) return;
      this.dom.stagingCopyToast.textContent = msg;
      this.dom.stagingCopyToast.style.display = 'block';
      this.dom.stagingCopyToast.classList.add('active');
      if (this.stagingToastTimer) clearTimeout(this.stagingToastTimer);
      this.stagingToastTimer = setTimeout(() => {
        this.dom.stagingCopyToast.classList.remove('active');
        this.dom.stagingCopyToast.style.display = 'none';
      }, 2200);
    }

  async copyToClipboard(text, feedbackMsg) {
      if (!text) return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          this.fallbackCopy(text);
        }
        this.showStagingToast(feedbackMsg);
      } catch (err) {
        this.fallbackCopy(text);
        this.showStagingToast(feedbackMsg);
      }
    }

    fallbackCopy(text) {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand('copy');
      } catch (e) {
        console.warn('Copy fallback failed', e);
      }
      textArea.remove();
    }

    setBulletCount(count) {
      const c = Math.max(1, Math.min(6, parseInt(count, 10) || 1));
      this.selectedBulletCount = c;
      if (this.network) {
        this.network.setBulletCount(c);
      }
      this.updateBulletCountUI();
    }

    updateBulletCountUI() {
      const count = this.selectedBulletCount || 1;
      const percent = ((count / 6) * 100).toFixed(1);
      const labelText = `${count} / 6 KURŞUN (%${percent})`;
      const labelText = t('lobby_bullets_val', { count, percent });

      if (this.dom.labelLobbyBullets) {
        this.dom.labelLobbyBullets.textContent = labelText;
      }
      if (this.dom.stagingBulletsLabel) {
        this.dom.stagingBulletsLabel.textContent = labelText;
      }

      document.querySelectorAll('.lobby-bullet-btn').forEach(btn => {
        const bCount = parseInt(btn.getAttribute('data-count'), 10);
        btn.classList.toggle('active-bullet-btn', bCount === count);
      });

      const isHost = this.network ? this.network.isHost : true;
      const isSolo = this.network ? (this.network.displayRoomCode === 'SOLO') : false;
      document.querySelectorAll('.staging-bullet-btn').forEach(btn => {
        const bCount = parseInt(btn.getAttribute('data-count'), 10);
        btn.classList.toggle('active-bullet-btn', bCount === count);
        btn.disabled = !isHost && !isSolo;
      });
    }

    renderStagingRoom() {
      const isHost = this.network.isHost;
      const isSolo = (this.network.displayRoomCode === 'SOLO');
      const roomCode = isSolo ? 'SOLO (BOTLAR)' : (this.network.displayRoomCode || '----');
      const roomCode = isSolo ? t('staging_solo_code') : (this.network.displayRoomCode || '----');
      const slots = this.network.roomSlots || [];
      const lives = this.selectedStartingLives || 2;

      if (this.dom.stagingCodeDisplay) {
        this.dom.stagingCodeDisplay.textContent = roomCode;
      }

      if (this.dom.btnStagingCopyCode) {
        this.dom.btnStagingCopyCode.style.display = isSolo ? 'none' : 'inline-flex';
      }
      if (this.dom.btnStagingCopyLink) {
        this.dom.btnStagingCopyLink.style.display = isSolo ? 'none' : 'inline-flex';
      }
      if (this.dom.stagingLogMsg) {
        this.dom.stagingLogMsg.textContent = isSolo
          ? 'Botlarla oyuna hazırsınız. Başlangıç canını seçip oyunu başlatabilirsiniz.'
          : 'Oda hazır! Arkadaşlarınızla kodu paylaşın veya oyunu başlatın.';
        ?t('staging_log_solo')
        : t('staging_log_online');
      }

      if (this.dom.stagingHostControls) {
        this.dom.stagingHostControls.style.display = isHost ? 'flex' : 'none';
      }
      if (this.dom.stagingGuestControls) {
        this.dom.stagingGuestControls.style.display = isHost ? 'none' : 'flex';
      }

      if (this.dom.btnStagingLives2 && this.dom.btnStagingLives1) {
        // Reassign full className so gold/active styles take effect visually
        this.dom.btnStagingLives2.className = `balatro-btn ${lives === 2 ? 'btn-gold active-lives-btn' : 'btn-secondary'}`;
        this.dom.btnStagingLives1.className = `balatro-btn ${lives === 1 ? 'btn-gold active-lives-btn' : 'btn-secondary'}`;
        this.dom.btnStagingLives2.disabled = !isHost;
        this.dom.btnStagingLives1.disabled = !isHost;
      }

      const mode = this.selectedGameMode || 'CLASSIC';
      if (this.dom.btnStagingModeClassic && this.dom.btnStagingModeGambit) {
        this.dom.btnStagingModeClassic.className = `balatro-btn ${mode === 'CLASSIC' ? 'btn-gold active-lives-btn' : 'btn-secondary'}`;
        this.dom.btnStagingModeGambit.className = `balatro-btn ${mode === 'GAMBIT' ? 'btn-gold active-lives-btn' : 'btn-secondary'}`;
        this.dom.btnStagingModeClassic.disabled = !isHost && !isSolo;
        this.dom.btnStagingModeGambit.disabled = !isHost && !isSolo;
      }
      if (this.dom.stagingGambitInfo) {
        this.dom.stagingGambitInfo.style.display = (mode === 'GAMBIT') ? 'block' : 'none';
      }

      this.updateBulletCountUI();

      if (!this.dom.stagingSeatsList) return;
      this.dom.stagingSeatsList.innerHTML = '';

      if (slots.length === 0) {
        this.dom.stagingSeatsList.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; color: var(--gold-primary); padding: 40px 20px; font-family: var(--font-retro); font-size: 0.95rem; letter-spacing: 1px;">
          ⏳ MASA BİLGİLERİ SENKRONİZE EDİLİYOR...
          ${t('staging_syncing')}
        </div>
      `;
        return;
      }

      const botPersonalities = {
        GAMBLER: 'Kumarbaz • Agresif',
        ANALYST: 'Analist • Matematiksel',
        WILDCARD: 'Dengesiz • Kaotik',
        GAMBLER: t('bot_desc_gambler'),
        ANALYST: t('bot_desc_analyst'),
        WILDCARD: t('bot_desc_wildcard'),
      };

      slots.forEach((slot, index) => {
        const card = document.createElement('div');
        card.className = 'staging-seat-card';
        const isMe = (index === this.localSeatIndex);
        if (isMe) card.classList.add('is-local');

        if (slot.type === 'HOST') {
          card.classList.add('type-host');
          const avatar = getAvatarForPlayer(slot, index);
          card.innerHTML = `
          <div class="seat-top-row">
            <span class="seat-num" style="color: ${SEAT_COLORS[index].border};">KOLTUK #${index + 1}</span>
            <span class="seat-role-pill host">${ICONS.CROWN} KURUCU</span>
            <span class="seat-num" style="color: ${SEAT_COLORS[index].border};">${t('staging_seat_num', { num: index + 1 })}</span>
            <span class="seat-role-pill host">${ICONS.CROWN} ${t('staging_role_host')}</span>
          </div>
          <div class="seat-avatar host-avatar">${renderAvatarHTML(avatar, index, 48, false)}</div>
          <div class="seat-player-name">${slot.name} ${isMe ? '(SEN)' : ''}</div>
          <div class="seat-status-tag online">HAZIR</div>
          <div class="seat-player-name">${slot.name} ${isMe ? t('you_tag') : ''}</div>
          <div class="seat-status-tag online">${t('staging_status_ready')}</div>
        `;
        } else if (slot.type === 'PLAYER') {
          card.classList.add('type-player');
          const avatar = getAvatarForPlayer(slot, index);
          const isOnline = slot.isOnline !== false;
          card.innerHTML = `
          <div class="seat-top-row">
            <span class="seat-num" style="color: ${SEAT_COLORS[index].border};">KOLTUK #${index + 1}</span>
            <span class="seat-role-pill player">${ICONS.USER} OYUNCU</span>
            <span class="seat-num" style="color: ${SEAT_COLORS[index].border};">${t('staging_seat_num', { num: index + 1 })}</span>
            <span class="seat-role-pill player">${ICONS.USER} ${t('staging_role_player')}</span>
          </div>
          <div class="seat-avatar player-avatar">${renderAvatarHTML(avatar, index, 48, false)}</div>
          <div class="seat-player-name">${slot.name} ${isMe ? '(SEN)' : ''}</div>
          <div class="seat-status-tag ${isOnline ? 'online' : ''}" style="${isOnline ? '' : 'color: #ffa502;'}">${isOnline ? 'BAĞLANDI' : 'YENİDEN BAĞLANIYOR...'}</div>
          <div class="seat-player-name">${slot.name} ${isMe ? t('you_tag') : ''}</div>
          <div class="seat-status-tag ${isOnline ? 'online' : ''}" style="${isOnline ? '' : 'color: #ffa502;'}">${isOnline ? t('staging_status_connected') : t('staging_status_reconnecting')}</div>
        `;
        } else if (slot.type === 'BOT') {
          card.classList.add('type-bot');
          const avatar = getAvatarForPlayer(slot, index);
          const personality = botPersonalities[slot.botType] || 'Yapay Zeka';
          const personality = botPersonalities[slot.botType] || t('bot_desc_default');
          let botActionsHtml = '';
          if (isHost) {
            botActionsHtml = `
            <button class="btn-slot-remove" data-seat="${index}" title="Botu Kaldır">KOLTUĞU BOŞALT</button>
            <button class="btn-slot-remove" data-seat="${index}">${t('staging_btn_remove_bot')}</button>
          `;
          }
          card.innerHTML = `
          <div class="seat-top-row">
            <span class="seat-num" style="color: ${SEAT_COLORS[index].border};">KOLTUK #${index + 1}</span>
            <span class="seat-role-pill bot">${ICONS.BOT} YAPAY ZEKA</span>
            <span class="seat-num" style="color: ${SEAT_COLORS[index].border};">${t('staging_seat_num', { num: index + 1 })}</span>
            <span class="seat-role-pill bot">${ICONS.BOT} ${t('staging_role_bot')}</span>
          </div>
          <div class="seat-avatar bot-avatar">${renderAvatarHTML(avatar, index, 48, false)}</div>
          <div class="seat-player-name">${slot.name}</div>
          <div class="seat-bot-desc">${personality}</div>
          ${botActionsHtml}
        `;
        } else {
          // EMPTY
          card.classList.add('type-empty');
          let emptyActionHtml = '';
          if (isHost) {
            emptyActionHtml = `
            <button class="btn-slot-bot" data-seat="${index}">+ BOT EKLE</button>
            <button class="btn-slot-bot" data-seat="${index}">${t('staging_btn_add_bot')}</button>
          `;
          } else {
            emptyActionHtml = `<div class="seat-empty-hint">Oyuncu Bekleniyor...</div>`;
            emptyActionHtml = `<div class="seat-empty-hint">${t('staging_waiting_player')}</div>`;
          }
          card.innerHTML = `
          <div class="seat-top-row">
            <span class="seat-num">KOLTUK #${index + 1}</span>
            <span class="seat-role-pill empty">BOŞ</span>
            <span class="seat-num">${t('staging_seat_num', { num: index + 1 })}</span>
            <span class="seat-role-pill empty">${t('staging_role_empty')}</span>
          </div>
          <div class="seat-avatar empty-avatar">${ICONS.PLUS}</div>
          <div class="seat-player-name empty-text">Boş Koltuk</div>
          <div class="seat-player-name empty-text">${t('staging_empty_seat')}</div>
          ${emptyActionHtml}
        `;
        }

        this.dom.stagingSeatsList.appendChild(card);
      });

      // Bind slot bot add/remove buttons
      if (isHost) {
        this.dom.stagingSeatsList.querySelectorAll('.btn-slot-bot').forEach(btn => {
          btn.addEventListener('click', (e) => {
            soundEngine.playClick();
            const seatIdx = parseInt(e.currentTarget.getAttribute('data-seat'), 10);
            const types = ['GAMBLER', 'ANALYST', 'WILDCARD'];
            const pickedType = types[(seatIdx - 1) % types.length];
            this.network.addBotToSlot(seatIdx, pickedType);
            this.renderStagingRoom();
          });
        });

        this.dom.stagingSeatsList.querySelectorAll('.btn-slot-remove').forEach(btn => {
          btn.addEventListener('click', (e) => {
            soundEngine.playClick();
            const seatIdx = parseInt(e.currentTarget.getAttribute('data-seat'), 10);
            this.network.removeBotFromSlot(seatIdx);
            this.renderStagingRoom();
          });
        });
      }
    }

    applySynchronizedState(state, status = '') {
      if (!state) return;

      if (state.yourSeat !== undefined && !this.network.isHost) {
        this.localSeatIndex = Number(state.yourSeat);
        if (this.network) this.network.mySeatIndex = this.localSeatIndex;
        this.scene.setLocalSeat(this.localSeatIndex);
        this.initSeatCards();
      }

      // Reset action tracker and table cards on fresh round/deal
      if (state.isNewRound) {
        this.lastProcessedActionKey = null;
        this.scene.clearTableCards();
      }

      // Only non-host client synchronizes authoritative game engine state from network.
      // The Host is the authoritative engine; overwriting this.engine.players on the Host
      // corrupts other players' hands with '?' placeholders!
      if (!this.network.isHost) {
        if (Array.isArray(state.players)) {
          this.engine.players = state.players.map(p => {
            const pSeat = Number(p.seat !== undefined ? p.seat : p.seatIndex);
            const isMe = pSeat === this.localSeatIndex;
            let hand;
            if (isMe) {
              // Find existing cards for this local seat
              const existingPlayer = this.engine.players?.find(ep => (ep.seat !== undefined ? Number(ep.seat) : Number(ep.seatIndex)) === pSeat);
              const existingHand = existingPlayer?.hand || [];
              const existingRealCards = existingHand.filter(c => c && c.rank && c.rank !== '?');

              // Check if incoming state contains genuine cards (not '?')
              const incomingHasRealCards = Array.isArray(p.hand) && p.hand.length > 0 && p.hand.some(c => c && c.rank && c.rank !== '?');

              if (incomingHasRealCards) {
                hand = p.hand;
              } else if (existingRealCards.length > 0) {
                // Preserve our existing real cards
                const targetCount = (p.cardCount !== undefined) ? p.cardCount : existingRealCards.length;
                hand = existingRealCards.slice(0, targetCount);
              } else {
                hand = p.hand || [];
              }
            } else {
              // Opponents: show card-back placeholders with correct count
              hand = Array.from({ length: p.cardCount || 0 }, (_, i) => ({
                rank: '?', suit: '?', id: `hidden_${pSeat}_${i}`,
              }));
            }
            return {
              id: p.id,
              name: p.name,
              isBot: p.isBot,
              seat: pSeat,
              hand,
              lives: p.lives,
              isDead: p.isDead,
            };
          });
        }

        if (state.currentTurnIndex !== undefined) {
          this.engine.currentTurnIndex = Number(state.currentTurnIndex);
        }
        if (state.tableTarget !== undefined) {
          this.engine.tableTarget = state.tableTarget;
        }
        if (state.shotsFired !== undefined) {
          this.engine.shotsFired = Number(state.shotsFired);
        }
        // Sync host-computed chamberOdds so client displays correct odds
        // (client doesn't have chamberSlot/bulletSlots for security reasons)
        if (state.chamberOdds !== undefined) {
          this.engine._remoteChamberOdds = state.chamberOdds;
        }
        if (state.phase !== undefined) {
          this.engine.phase = state.phase;
        }
        if (state.pendingShooterIndex !== undefined) {
          this.engine.pendingShooterIndex = state.pendingShooterIndex;
        }
        if (state.startingLives !== undefined) {
          this.engine.startingLives = state.startingLives;
        }
        if (state.lastAction !== undefined) {
          this.engine.lastPlayedAction = state.lastAction;
        }
        if (state.gameMode !== undefined) {
          this.engine.gameMode = state.gameMode;
          this.selectedGameMode = state.gameMode;
        }
        if (state.bulletCount !== undefined) {
          this.engine.bulletCount = Number(state.bulletCount);
          this.selectedBulletCount = Number(state.bulletCount);
          this.updateBulletCountUI();
        }
        if (state.gambit !== undefined) {
          this.engine.gambit = state.gambit;
        }
      }

      // Action animation on 3D table for ANY player move (Host, Client, or Bot)
      if (state.lastAction) {
        const actionCards = (state.lastAction.cards && state.lastAction.cards.length > 0)
          ? state.lastAction.cards
          : Array.from({ length: state.lastAction.claimCount || 1 }, (_, i) => ({
            id: `action_card_${state.lastAction.playerIndex}_${i}`,
            rank: state.lastAction.claimRank || 'A',
            suit: '♠',
            isJoker: false,
          }));

        const actionKey = `${state.lastAction.playerIndex}-${actionCards.map(c => c.id || c.rank).join(',')}`;
        if (actionKey !== this.lastProcessedActionKey) {
          this.lastProcessedActionKey = actionKey;
          const isMe = (Number(state.lastAction.playerIndex) === Number(this.localSeatIndex));
          if (!isMe) {
            // Opponent played: animate cards flying onto table from their seat
            soundEngine.playCardSlide();
            this.scene.addPlayedCardsToTable(actionCards, state.lastAction.playerIndex);
          }
        }
      }

      // Reconcile total visible cards in center pot
      if (state.centerPotCount !== undefined) {
        if (state.centerPotCount === 0 && this.scene.tableCards.length > 0) {
          this.scene.clearTableCards();
        } else if (state.centerPotCount > this.scene.tableCards.length) {
          this.scene.syncTableCards(state.centerPotCount);
        }
      }

      this.onGameStateUpdate(state);
    }

    onNetworkStatus(statusObj) {
      console.log('[P2P Network Status]', statusObj);

      if (statusObj.status === 'HOST_READY') {
        this.localSeatIndex = 0;
        this.scene.setLocalSeat(0);
        this.initSeatCards();
        this.updateRoomUrl(statusObj.roomCode);
        this.saveSession({
          roomCode: statusObj.roomCode,
          playerName: this.network.localPlayerName,
          isHost: true,
          seatIndex: 0,
          startingLives: this.selectedStartingLives,
          bulletCount: this.selectedBulletCount,
        });
        this.renderStagingRoom();
      } else if (statusObj.status === 'LOBBY_UPDATE') {
        if (statusObj.startingLives !== undefined) {
          this.selectedStartingLives = statusObj.startingLives;
        }
        if (statusObj.gameMode) {
          this.selectedGameMode = statusObj.gameMode;
        }
        if (statusObj.bulletCount !== undefined) {
          this.selectedBulletCount = statusObj.bulletCount;
          this.updateBulletCountUI();
        }
        this.renderStagingRoom();
      } else if (statusObj.status === 'LOBBY_JOINED') {
        // CRITICAL: seatIndex key must match what p2pNetwork sends
        this.localSeatIndex = statusObj.seatIndex ?? statusObj.assignedSeat ?? this.network.mySeatIndex ?? 1;
        this.scene.setLocalSeat(this.localSeatIndex);
        this.initSeatCards();
        this.updateRoomUrl(statusObj.roomCode);
        if (statusObj.gameMode) {
          this.selectedGameMode = statusObj.gameMode;
        }
        if (statusObj.bulletCount !== undefined) {
          this.selectedBulletCount = statusObj.bulletCount;
          this.updateBulletCountUI();
        }
        this.saveSession({
          roomCode: statusObj.roomCode,
          playerName: this.network.localPlayerName,
          isHost: false,
          seatIndex: this.localSeatIndex,
          startingLives: this.selectedStartingLives,
          gameMode: this.selectedGameMode,
          bulletCount: this.selectedBulletCount,
        });
        if (!statusObj.isGameRunning) {
          this.renderStagingRoom();
          this.showStagingToast(`ODAYA KATILDINIZ! (Koltuk #${this.localSeatIndex + 1})`);
          this.showStagingToast(t('staging_joined_toast', { seat: this.localSeatIndex + 1 }));
        } else {
          if (this.dom.modalLobby) this.dom.modalLobby.style.display = 'none';
          this.closeStagingModal();
        }
      } else if (statusObj.status === 'RETURN_TO_STAGING') {
        if (this.dom.modalVictory) this.dom.modalVictory.style.display = 'none';
        if (this.dom.modalRoulette) this.dom.modalRoulette.style.display = 'none';

        this.lastProcessedActionKey = null;
        this.scene.clearTableCards();
        this.scene.resetRouletteAnimation();
        if (this.scene?.resetMirrors) this.scene.resetMirrors();
        if (this.dom.handRack) this.dom.handRack.innerHTML = '';
        this.selectedCardIds.clear();

        if (statusObj.startingLives !== undefined) {
          this.selectedStartingLives = statusObj.startingLives;
        }
        if (statusObj.gameMode) {
          this.selectedGameMode = statusObj.gameMode;
        }
        if (statusObj.bulletCount !== undefined) {
          this.selectedBulletCount = statusObj.bulletCount;
          this.updateBulletCountUI();
        }

        this.initSeatCards();
        this.openStagingModal();
        this.renderStagingRoom();
        this.showBanner('MASA HAZIRLIĞI', 'Masa sahibi yeni oyunu başlatmaya hazır.', 'turn');
        this.showBanner(t('banner_staging_solo_title'), t('banner_staging_return_sub'), 'turn');
        soundEngine.playClick();
      } else if (statusObj.status === 'GAME_STARTED') {
        if (this.dom.modalLobby) this.dom.modalLobby.style.display = 'none';
        this.closeStagingModal();
        if (this.dom.modalVictory) this.dom.modalVictory.style.display = 'none';

        if (statusObj.gameMode) {
          this.selectedGameMode = statusObj.gameMode;
        }
        if (statusObj.bulletCount !== undefined) {
          this.selectedBulletCount = statusObj.bulletCount;
          this.engine.bulletCount = statusObj.bulletCount;
          this.updateBulletCountUI();
        }

        this.lastProcessedActionKey = null;
        this.scene.clearTableCards();
        if (this.scene?.resetMirrors) this.scene.resetMirrors();

        if (!this.network.isHost) {
          // Sadece misafir/client, host'tan gelen (gizlenmiş) state'e göre senkron olur.
          const assignedSeat = statusObj.seatIndex ?? statusObj.state?.yourSeat ?? this.network.mySeatIndex;
          if (assignedSeat !== undefined) {
            this.localSeatIndex = Number(assignedSeat);
            this.network.mySeatIndex = this.localSeatIndex;
            this.scene.setLocalSeat(this.localSeatIndex);
          }

          if (statusObj.state) {
            this.applySynchronizedState(statusObj.state, 'GAME_STARTED');
          } else if (statusObj.playerList) {
            this.engine.players = statusObj.playerList.map(p => ({
              ...p, hand: [], lives: statusObj.startingLives || 2, isDead: false,
            }));
          }
        } else {
          this.scene.setLocalSeat(0);
        }

        this.showBanner('OYUN BAŞLADI!', 'Masa hedefine göre kartlarınızı sürün veya blöf yapın.', 'turn');
        this.showBanner(t('banner_game_started_title'), t('banner_game_started_sub'), 'turn');
        soundEngine.playVictory();
        this.updateHandUI(true);
        this.updateChamberDots();
        if (this.dom.targetValue) {
          const targetNames = { 'A': 'ASLAR (A)', 'K': 'PAPAZLAR (K)', 'Q': 'KIZLAR (Q)' };
          this.dom.targetValue.textContent = targetNames[this.engine.tableTarget] || 'ASLAR (A)';
          const targetNames = { A: t('rank_aces'), K: t('rank_kings'), Q: t('rank_queens') };
          this.dom.targetValue.textContent = targetNames[this.engine.tableTarget] || t('rank_aces');
        }
        this.initSeatCards();
        this.onGameStateUpdate({ isNewRound: true });
      } else if (statusObj.status === 'REMOTE_STATE' || statusObj.status === 'STATE_UPDATE') {
        this.applySynchronizedState(statusObj.state, statusObj.status);
      } else if (statusObj.status === 'RECONNECTING') {
        soundEngine.playTriggerClick();
        this.showBanner('BAĞLANTI KOPTU', statusObj.message, 'roulette');
        this.showBanner(t('banner_reconnecting_title'), statusObj.message, 'roulette');
      } else if (statusObj.status === 'RECONNECTED') {
        soundEngine.playVictory();
        this.showBanner('BAĞLANTI KURULDU', statusObj.message, 'turn');
        this.showBanner(t('banner_reconnected_title'), statusObj.message, 'turn');
      } else if (statusObj.status === 'PLAYER_RECONNECTED') {
        soundEngine.playVictory();
        this.showBanner('OYUNCU BAĞLANDI', statusObj.message, 'turn');
        this.showBanner(t('banner_player_joined_title'), statusObj.message, 'turn');
      } else if (statusObj.status === 'PLAYER_DISCONNECTING') {
        this.showBanner('GEÇİCİ KOPMA', statusObj.message, 'turn');
        this.showBanner(t('banner_temp_disconnect_title'), statusObj.message, 'turn');
      } else if (statusObj.status === 'PLAYER_BOT_TAKEOVER') {
        this.showBanner('BOT DEVRALDI', statusObj.message, 'turn');
        this.showBanner(t('banner_bot_takeover_title'), statusObj.message, 'turn');
        // If it was the disconnected player's turn (or bid turn), immediately let BotAI play so table never stalls!
        if (this.network.isHost && this.engine && this.engine.players) {
          const seatPlayer = this.engine.players[statusObj.seatIndex];
          if (seatPlayer && seatPlayer.isBot) {
            if (this.engine.phase === 'PLAYING' && this.engine.currentTurnIndex === statusObj.seatIndex) {
              this.triggerBotTurnIfNeeded(seatPlayer);
            } else if (this.engine.phase === 'BID_PHASE' && this.engine.gambit?.bidPhase?.currentBidderIndex === statusObj.seatIndex) {
              this.triggerBotBid(seatPlayer);
            } else if (this.engine.phase === 'ROULETTE' && this.engine.pendingShooterIndex === statusObj.seatIndex) {
              setTimeout(() => {
                if (this.engine.phase === 'ROULETTE' && this.engine.pendingShooterIndex === statusObj.seatIndex) {
                  this.network.sendAction('PULL_TRIGGER', { seatIndex: statusObj.seatIndex });
                }
              }, 1500);
            }
          }
        }
      } else if (statusObj.status === 'HOST_DISCONNECTED') {
        soundEngine.playTriggerClick();
        this.clearSession();
        this.clearRoomUrl();
        const discMsg = statusObj.message || statusObj.error || 'Masa sahibi ayrıldı veya bağlantı kurulamadı.';
        this.showBanner('BAĞLANTI KOPTU', discMsg, 'roulette');
        this.closeStagingModal();
        this.openLobbyModal();
        if (this.dom.lobbyStatusMsg) {
          this.dom.lobbyStatusMsg.textContent = discMsg;
        }
      } else if (statusObj.status === 'ERROR') {
        soundEngine.playTriggerClick();
        const errMsg = statusObj.message || statusObj.error || 'Bağlantı hatası!';
        this.showErrorAlert('BAĞLANTI HATASI', errMsg);
        this.closeStagingModal();
        this.openLobbyModal();
      }
    }
  }

// Launch Game on DOM Load
window.addEventListener('DOMContentLoaded', () => {
  window.gameApp = new AppController();
});

// Global unhandled exception / rejection catcher for iPad & mobile devices
window.addEventListener('error', (evt) => {
  console.error('[Global Window Error]:', evt.error || evt.message);
  if (window.gameApp && evt.message && (evt.message.includes('WebRTC') || evt.message.includes('Peer') || evt.message.includes('ice'))) {
    window.gameApp.showErrorAlert('BEKLENMEYEN AĞ HATASI', `${evt.message}\n${evt.filename || ''}:${evt.lineno || ''}`);
  }
});

window.addEventListener('unhandledrejection', (evt) => {
  console.error('[Global Unhandled Rejection]:', evt.reason);
  const reason = evt.reason ? (evt.reason.message || String(evt.reason)) : 'Bilinmeyen Hata';
  if (window.gameApp && (reason.includes('Peer') || reason.includes('Oda') || reason.includes('WebRTC') || reason.includes('ICE') || reason.includes('Zaman Aşımı'))) {
    window.gameApp.showErrorAlert('BAĞLANTI HATASI', reason);
  }
});
