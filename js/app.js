/**
 * MouseAim Pro - Main Application Controller
 * Handles UI interactions, view transitions, settings persistence, and game state.
 */

import { SoundEngine } from './audio.js';
import { TelemetryEngine } from './telemetry.js';
import { GameEngine } from './engine.js';
import { VisualizerEngine } from './heatmap.js';
import { FullscreenController } from './fullscreen.js';
import { SessionView } from './session-view.js';
import { SafeStorage } from './storage.js';
import { ThemeController } from './theme.js';
import { drawCrosshair, normalizeCrosshair } from './crosshair.js';
import { createSessionSummary } from './progress.js';
import { ProgressView } from './progress-view.js';
import { bindFloatingTooltips } from './floating-tooltip.js';
import { ModalController } from './modal.js';
import { createModeIcon, getModeLabel } from './mode-icons.js';
import { AimDiagnosticView } from './aim-diagnostic-view.js';
import { DEFAULT_SETUP_PROFILE, normalizeSetupProfile } from './setup-profile.js';

class MouseAimApp {
  constructor() {
    if (window._mouseAimInitialized) return;
    window._mouseAimInitialized = true;

    this.sound = new SoundEngine();
    this.telemetry = new TelemetryEngine();
    this.storage = new SafeStorage();
    this.theme = new ThemeController(this.storage);
    this.game = null;

    this.currentMode = 'gridshot';
    this.duration = 30;
    this.countdownTimer = null;
    this.countdownStartTimeout = null;
    this.history = [];

    this.loadSettings();
    this.initDOM();
    this.initModeIcons();
    this.initPresentationControllers();
    this.initGameEngine();
    this.initCrosshairPreview();
    this.bindEvents();
    this.loadHistory();
  }

  loadSettings() {
    this.sound.setVolume(this.storage.readNumber('volume', 0.5));
    this.setupProfile = normalizeSetupProfile(this.storage.read('setupProfile', DEFAULT_SETUP_PROFILE));

    this.crosshairConfig = normalizeCrosshair(this.storage.readJson('crosshair', {}));
  }

  saveSettings() {
    this.storage.write('crosshair', this.crosshairConfig);
    this.storage.write('volume', this.sound.volume);
    this.storage.write('setupProfile', this.setupProfile);
  }

  initDOM() {
    // Canvas & Containers
    this.canvas = document.getElementById('arenaCanvas');
    this.overlay = document.getElementById('arenaOverlay');
    this.overlayTitle = document.getElementById('overlayTitle');
    this.overlaySubtitle = document.getElementById('overlaySubtitle');
    this.countdownText = document.getElementById('countdownText');
    this.btnStartGame = document.getElementById('btnStartGame');
    this.btnRestartGame = document.getElementById('btnRestartGame');
    this.btnFullscreen = document.getElementById('btnFullscreen');
    this.btnSessionFullscreen = document.getElementById('btnSessionFullscreen');
    this.btnAbortSession = document.getElementById('btnAbortSession');
    this.btnMuteSound = document.getElementById('btnMuteSound');

    // Live HUD Elements
    this.hudTimer = document.getElementById('hudTimer');
    this.hudScore = document.getElementById('hudScore');
    this.hudAccuracy = document.getElementById('hudAccuracy');
    this.hudDistance = document.getElementById('hudDistance');
    this.hudSpeed = document.getElementById('hudSpeed');
    this.hudCombo = document.getElementById('hudCombo');

    // Controls & Settings
    this.selectDuration = document.getElementById('selectDuration');
    this.inputSetupProfile = document.getElementById('inputSetupProfile');
    this.setupProfileSuggestions = document.getElementById('setupProfileSuggestions');

    // Crosshair inputs
    this.selectCrossStyle = document.getElementById('selectCrossStyle');
    this.inputCrossColor = document.getElementById('inputCrossColor');
    this.inputCrossSize = document.getElementById('inputCrossSize');
    this.valCrossSize = document.getElementById('valCrossSize');
    this.crosshairPreviewCanvas = document.getElementById('crosshairPreviewCanvas');
    this.inputSoundVol = document.getElementById('inputSoundVol');
    this.selectTheme = document.getElementById('selectTheme');

    // Custom Mode inputs
    this.customSettingsCard = document.getElementById('customSettingsCard');
    this.inputTargetSize = document.getElementById('inputTargetSize');
    this.inputTargetCount = document.getElementById('inputTargetCount');

    // Results Modal & Views
    this.tabButtons = document.querySelectorAll('.nav-tab');
    this.viewSections = document.querySelectorAll('.view-section');
    this.modeButtons = document.querySelectorAll('.mode-btn');

    // Results Elements
    this.resScore = document.getElementById('resScore');
    this.resAccuracy = document.getElementById('resAccuracy');
    this.resHits = document.getElementById('resHits');
    this.resAccuracyDetailLabel = document.getElementById('resAccuracyDetailLabel');
    this.resBullseyes = document.getElementById('resBullseyes');
    this.resDistancePx = document.getElementById('resDistancePx');
    this.resAvgSpeed = document.getElementById('resAvgSpeed');
    this.resMaxSpeed = document.getElementById('resMaxSpeed');
    this.resReactionTime = document.getElementById('resReactionTime');
    this.resBestReaction = document.getElementById('resBestReaction');
    this.resSmoothness = document.getElementById('resSmoothness');
    this.resKps = document.getElementById('resKps');
    this.resModeBadge = document.getElementById('resModeBadge');
    this.canvasPathReplay = document.getElementById('canvasPathReplay');
    this.canvasPathReplayLarge = document.getElementById('canvasPathReplayLarge');
    this.canvasDispersion = document.getElementById('canvasDispersion');
    this.btnExpandPath = document.getElementById('btnExpandPath');
    this.pathGraphModal = document.getElementById('pathGraphModal');
    this.pathGraphModalPanel = document.getElementById('pathGraphModalPanel');
    this.pathGraphModalBackdrop = document.getElementById('pathGraphModalBackdrop');
    this.btnClosePathModal = document.getElementById('btnClosePathModal');
    this.btnExportReport = document.getElementById('btnExportReport');
    this.btnPlayAgain = document.getElementById('btnPlayAgain');

    // Fullscreen toast notification
    this.fullscreenToast = document.getElementById('fullscreenToast');
    this.fullscreenToastMessage = document.getElementById('fullscreenToastMessage');

    // History Table
    this.historyTableBody = document.getElementById('historyTableBody');
    this.btnClearHistory = document.getElementById('btnClearHistory');
    this.progressGrid = document.getElementById('progressGrid');
    this.progressInsights = document.getElementById('progressInsights');
    this.progressSummary = document.getElementById('progressSummary');

    // Sync input values with loaded state
    if (this.selectCrossStyle) this.selectCrossStyle.value = this.crosshairConfig.style;
    if (this.inputCrossColor) this.inputCrossColor.value = this.crosshairConfig.color;
    if (this.inputCrossSize) {
      this.inputCrossSize.value = this.crosshairConfig.size;
      if (this.valCrossSize) this.valCrossSize.textContent = `${this.crosshairConfig.size}px`;
    }
    if (this.inputSoundVol) this.inputSoundVol.value = Math.round(this.sound.volume * 100);
    if (this.inputSetupProfile) this.inputSetupProfile.value = this.setupProfile;

  }

  initModeIcons() {
    this.modeButtons.forEach((button) => {
      const title = button.querySelector('.mode-btn-title');
      if (!title) return;
      const heading = document.createElement('span');
      heading.className = 'mode-btn-heading';
      heading.append(createModeIcon(button.dataset.mode, 'mode-icon mode-selector-icon'), title);
      button.prepend(heading);
    });
    this.renderModeBadge(this.currentMode);
  }

  renderModeBadge(mode) {
    if (!this.resModeBadge) return;
    const label = document.createTextNode(getModeLabel(mode).toUpperCase());
    this.resModeBadge.replaceChildren(createModeIcon(mode), label);
  }

  initPresentationControllers() {
    this.sessionView = new SessionView({
      toast: this.fullscreenToast,
      toastMessage: this.fullscreenToastMessage
    });
    this.fullscreen = new FullscreenController(document.documentElement);
    this.fullscreen.onChange = (active) => this.handleFullscreenChange(active);
    this.theme.bind(this.selectTheme, (_theme, palette) => {
      if (this.game) this.game.configure({ palette });
      this.renderCrosshairPreview();
      this.renderProgress();
    });
    this.progressView = new ProgressView({
      grid: this.progressGrid,
      insights: this.progressInsights,
      summary: this.progressSummary
    });
    this.aimDiagnosticView = new AimDiagnosticView(document.getElementById('aimDiagnostic'));
    this.pathModal = new ModalController({
      root: this.pathGraphModal,
      panel: this.pathGraphModalPanel,
      openButton: this.btnExpandPath,
      closeButton: this.btnClosePathModal,
      backdrop: this.pathGraphModalBackdrop,
      onOpen: () => this.renderExpandedPath()
    });
  }

  initGameEngine() {
    this.game = new GameEngine(this.canvas, this.sound, this.telemetry, {
      mode: this.currentMode,
      duration: this.duration,
      crosshair: this.crosshairConfig,
      palette: this.theme.getGamePalette()
    });

    // Hook Live Tick updates
    this.game.onTick = (state) => {
      if (this.hudTimer) this.hudTimer.textContent = `${state.timeRemaining}s`;
      if (this.hudScore) this.hudScore.textContent = state.score.toLocaleString();
      if (this.hudAccuracy) this.hudAccuracy.textContent = `${state.telemetry.accuracyRate}%`;
      if (this.hudDistance) this.hudDistance.textContent = `${state.telemetry.totalPixels.toLocaleString()} px`;
      if (this.hudSpeed) this.hudSpeed.textContent = `${state.telemetry.currentSpeedPx.toLocaleString()} px/s`;
      if (this.hudCombo) {
        this.hudCombo.textContent = state.combo > 1 ? `x${state.combo}` : '—';
      }
    };

    // Hook Game Over
    this.game.onGameOver = (metrics) => {
      this.handleGameOver(metrics);
    };
  }

  bindEvents() {
    // Navigation Tabs
    this.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetView = btn.getAttribute('data-view');
        this.switchView(targetView);
      });
    });
    this.unbindNavTooltips = bindFloatingTooltips(this.tabButtons);

    // Mode Selector Buttons
    this.modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.modeButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.getAttribute('data-mode');
        this.setMode(mode);
      });
    });

    // Start Game & Overlays
    if (this.btnStartGame) {
      this.btnStartGame.addEventListener('click', () => this.startCountdown());
    }
    if (this.btnRestartGame) {
      this.btnRestartGame.addEventListener('click', () => this.startCountdown());
    }
    if (this.btnPlayAgain) {
      this.btnPlayAgain.addEventListener('click', () => {
        this.switchView('viewArena');
        this.startCountdown();
      });
    }

    // Session Duration
    if (this.selectDuration) {
      this.selectDuration.addEventListener('change', (e) => {
        this.duration = Number(e.target.value);
        if (this.game) this.game.configure({ duration: this.duration });
      });
    }

    if (this.inputSetupProfile) {
      this.inputSetupProfile.addEventListener('change', (event) => {
        this.setupProfile = normalizeSetupProfile(event.target.value);
        event.target.value = this.setupProfile;
        this.saveSettings();
        this.renderSetupProfileSuggestions();
      });
    }

    // Custom Mode inputs
    if (this.inputTargetSize) {
      this.inputTargetSize.addEventListener('change', (e) => {
        const r = Number(e.target.value);
        document.getElementById('valTargetSize').textContent = `${r}px`;
        if (this.currentMode === 'custom' && this.game) {
          this.game.configure({ targetRadius: r });
        }
      });
    }

    if (this.inputTargetCount) {
      this.inputTargetCount.addEventListener('input', (e) => {
        const c = Number(e.target.value);
        document.getElementById('valTargetCount').textContent = c;
        if (this.currentMode === 'custom' && this.game) {
          this.game.configure({ targetCount: c });
        }
      });
    }

    // Crosshair Customizer
    if (this.selectCrossStyle) {
      this.selectCrossStyle.addEventListener('change', (e) => {
        this.crosshairConfig.style = e.target.value;
        this.updateCrosshair();
      });
    }

    if (this.inputCrossColor) {
      this.inputCrossColor.addEventListener('input', (e) => {
        this.crosshairConfig.color = e.target.value;
        this.updateCrosshair();
      });
    }

    if (this.inputCrossSize) {
      this.inputCrossSize.addEventListener('input', (e) => {
        const s = Number(e.target.value);
        this.crosshairConfig.size = s;
        if (this.valCrossSize) this.valCrossSize.textContent = `${s}px`;
        this.updateCrosshair();
      });
    }

    // Audio Volume & Mute
    if (this.inputSoundVol) {
      this.inputSoundVol.addEventListener('input', (e) => {
        const v = Number(e.target.value) / 100;
        this.sound.setVolume(v);
        this.saveSettings();
      });
    }

    if (this.btnMuteSound) {
      this.btnMuteSound.addEventListener('click', () => {
        const isMuted = !this.sound.isMuted;
        this.sound.setMuted(isMuted);
        this.updateMuteButton(isMuted);
      });
    }

    if (this.btnClearHistory) {
      this.btnClearHistory.addEventListener('click', () => {
        if (this.history.length === 0 || window.confirm('Effacer définitivement tout l’historique local ?')) {
          this.clearHistory();
        }
      });
    }

    // Native fullscreen is independent from the CSS game-session state.
    [this.btnFullscreen, this.btnSessionFullscreen].filter(Boolean).forEach((button) => {
      button.addEventListener('click', () => this.fullscreen.toggle());
    });
    if (this.btnAbortSession) {
      this.btnAbortSession.addEventListener('click', () => this.abortSession());
    }

    // Keyboard Shortcuts (Space = restart, Esc = abort)
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && (this.countdownTimer || this.countdownStartTimeout || (this.game && this.game.isPlaying))) {
        this.abortSession();
        return;
      }

      const target = e.target;
      const isInteractive = target instanceof Element && Boolean(target.closest('button, input, select, textarea, a, [contenteditable="true"]'));
      if (e.code === 'Space' && !isInteractive && (!this.game || !this.game.isPlaying)) {
        e.preventDefault();
        this.startCountdown();
      }
    });

    // Export & History actions
    if (this.btnExportReport) {
      this.btnExportReport.addEventListener('click', () => this.exportCurrentReport());
    }

    // Resize & Orientation handlers
    window.addEventListener('resize', () => {
      this.sessionView.updateViewport(false, this.fullscreen.isActive());
      if (document.getElementById('viewResults') && document.getElementById('viewResults').classList.contains('active')) {
        this.renderVisualizers();
      }
      if (document.getElementById('viewSettings') && document.getElementById('viewSettings').classList.contains('active')) {
        this.renderCrosshairPreview();
      }
      if (document.getElementById('viewHistory')?.classList.contains('active')) this.renderProgress();
      if (this.pathModal?.isOpen()) this.renderExpandedPath();
    });

    // Initial Resolution Detection on load
    this.sessionView.updateViewport(false, this.fullscreen.isActive());

    if (window.ResizeObserver) {
      const resizeObserver = new ResizeObserver(() => {
        if (document.getElementById('viewResults') && document.getElementById('viewResults').classList.contains('active')) {
          this.renderVisualizers();
        }
      });
      if (this.canvasDispersion) resizeObserver.observe(this.canvasDispersion);
      if (this.canvasPathReplay) resizeObserver.observe(this.canvasPathReplay);
    }
  }

  handleFullscreenChange(active) {
    this.sessionView.setNativeFullscreen(active);
    this.sessionView.updateViewport(true, active);
    [this.btnFullscreen, this.btnSessionFullscreen].filter(Boolean).forEach((button) => {
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', active ? 'Quitter le plein écran natif' : 'Activer le plein écran natif');
      button.title = active ? 'Quitter le plein écran natif' : 'Activer le plein écran natif';
    });

    [50, 150, 300].forEach((delay) => {
      setTimeout(() => {
        if (this.game) this.game.resize();
        if (document.getElementById('viewResults')?.classList.contains('active')) this.renderVisualizers();
      }, delay);
    });
  }

  renderVisualizers() {
    if (!this.lastMetrics) return;
    VisualizerEngine.renderPathTrace(
      this.canvasPathReplay,
      this.lastMetrics.pathHistory,
      this.lastMetrics.arenaWidth || 1000,
      this.lastMetrics.arenaHeight || 580
    );
    VisualizerEngine.renderDispersion(
      this.canvasDispersion,
      this.lastMetrics.shotsHistory
    );
  }

  renderExpandedPath() {
    if (!this.lastMetrics) return;
    VisualizerEngine.renderPathTrace(
      this.canvasPathReplayLarge,
      this.lastMetrics.pathHistory,
      this.lastMetrics.arenaWidth || 1000,
      this.lastMetrics.arenaHeight || 580
    );
  }

  switchView(viewId) {
    this.tabButtons.forEach((b) => {
      const isActive = b.getAttribute('data-view') === viewId;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', String(isActive));
    });

    this.viewSections.forEach((sec) => {
      sec.classList.toggle('active', sec.id === viewId);
    });

    // Resize canvas if switching back to arena
    if (viewId === 'viewArena' && this.game) {
      setTimeout(() => this.game.resize(), 50);
    } else if (viewId === 'viewSettings') {
      setTimeout(() => this.renderCrosshairPreview(), 50);
    } else if (viewId === 'viewResults' && this.lastMetrics) {
      setTimeout(() => this.renderVisualizers(), 50);
    } else if (viewId === 'viewHistory') {
      setTimeout(() => this.renderProgress(), 50);
    }
  }

  setMode(mode) {
    this.currentMode = mode;
    if (this.customSettingsCard) {
      this.customSettingsCard.classList.toggle('hidden', mode !== 'custom');
    }

    if (this.game) {
      this.game.configure({
        mode,
        duration: this.duration,
        targetRadius: mode === 'custom' ? Number(this.inputTargetSize.value) : undefined,
        targetCount: mode === 'custom' ? Number(this.inputTargetCount.value) : undefined
      });
    }
  }

  updateCrosshair() {
    this.renderCrosshairPreview();
    if (this.game) {
      this.game.configure({ crosshair: this.crosshairConfig });
    }
    this.saveSettings();
  }

  updateMuteButton(isMuted) {
    if (!this.btnMuteSound) return;
    this.btnMuteSound.classList.toggle('active', isMuted);
    this.btnMuteSound.setAttribute('aria-pressed', String(isMuted));
    this.btnMuteSound.setAttribute('aria-label', isMuted ? 'Réactiver le son' : 'Couper le son');
    this.btnMuteSound.title = isMuted ? 'Réactiver le son' : 'Couper le son';
  }

  initCrosshairPreview() {
    if (!this.crosshairPreviewCanvas) return;
    this.renderCrosshairPreview();
  }

  renderCrosshairPreview() {
    const canvas = this.crosshairPreviewCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width = canvas.clientWidth * dpr;
    const h = canvas.height = canvas.clientHeight * dpr;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.scale(dpr, dpr);

    const centerX = canvas.clientWidth / 2;
    const centerY = canvas.clientHeight / 2;

    const palette = this.theme.getGamePalette();

    // Fake preview target
    ctx.beginPath();
    ctx.arc(centerX, centerY, 24, 0, Math.PI * 2);
    ctx.fillStyle = palette.target;
    ctx.globalAlpha = 0.15;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = palette.target;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawCrosshair(ctx, centerX, centerY, this.crosshairConfig);

    ctx.restore();
  }

  startCountdown() {
    // Must run synchronously from the initiating click/key event for browser permission.
    void this.fullscreen.enter();
    this.switchView('viewArena');
    this.sound.ensureContext();
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.countdownStartTimeout) {
      clearTimeout(this.countdownStartTimeout);
      this.countdownStartTimeout = null;
    }
    if (this.game && this.game.isPlaying) this.game.abort();
    this.setSessionControlsDisabled(true);
    this.sessionView.setState('countdown');

    if (this.overlay) {
      this.overlay.classList.remove('hidden');
      if (this.overlayTitle) this.overlayTitle.textContent = 'Préparez-vous';
      if (this.overlaySubtitle) this.overlaySubtitle.textContent = 'Fixez le centre et restez fluide...';
      if (this.btnStartGame) this.btnStartGame.classList.add('hidden');
      if (this.countdownText) this.countdownText.classList.remove('hidden');
    }

    let count = 3;
    if (this.countdownText) this.countdownText.textContent = count;
    this.sound.playCountdown(false);

    this.countdownTimer = setInterval(() => {
      count--;
      if (count > 0) {
        if (this.countdownText) this.countdownText.textContent = count;
        this.sound.playCountdown(false);
      } else {
        clearInterval(this.countdownTimer);
        this.countdownTimer = null;
        if (this.countdownText) this.countdownText.textContent = 'GO !';
        this.sound.playStart();

        this.countdownStartTimeout = setTimeout(() => {
          this.countdownStartTimeout = null;
          if (this.overlay) this.overlay.classList.add('hidden');
          this.sessionView.setState('playing');
          this.game.start();
        }, 300);
      }
    }, 800);
  }

  handleGameOver(metrics) {
    this.lastMetrics = metrics;
    if (this.btnExpandPath) this.btnExpandPath.disabled = false;
    this.setSessionControlsDisabled(false);
    this.sessionView.setState('results');

    // Populate Results View
    if (this.resScore) this.resScore.textContent = metrics.score.toLocaleString();
    if (this.resAccuracy) this.resAccuracy.textContent = `${metrics.accuracyRate}%`;
    if (this.resAccuracyDetailLabel) this.resAccuracyDetailLabel.textContent = metrics.mode === 'tracking' ? 'Temps sur cible' : 'Impacts';
    if (this.resHits) this.resHits.textContent = metrics.mode === 'tracking'
      ? `${metrics.trackingAccuracy}% de la manche`
      : `${metrics.hits} / ${metrics.totalAttempts}`;
    if (this.resBullseyes) this.resBullseyes.textContent = metrics.mode === 'tracking' ? '—' : `${metrics.bullseyeRate}% (${metrics.bullseyes})`;
    if (this.resDistancePx) this.resDistancePx.textContent = `${metrics.totalPixels.toLocaleString()} px`;
    if (this.resAvgSpeed) this.resAvgSpeed.textContent = `${metrics.avgSpeedPxSec.toLocaleString()} px/s`;
    if (this.resMaxSpeed) this.resMaxSpeed.textContent = `${metrics.maxSpeedPxSec.toLocaleString()} px/s`;
    if (this.resReactionTime) this.resReactionTime.textContent = metrics.mode !== 'tracking' && metrics.avgReactionTimeMs > 0 ? `${metrics.avgReactionTimeMs} ms` : '—';
    if (this.resBestReaction) this.resBestReaction.textContent = metrics.mode !== 'tracking' && metrics.bestReactionTimeMs > 0 ? `${metrics.bestReactionTimeMs} ms` : '—';
    if (this.resSmoothness) this.resSmoothness.textContent = metrics.mode === 'tracking' ? '—' : `${metrics.smoothnessEfficiency}%`;
    if (this.resKps) this.resKps.textContent = `${metrics.killsPerSecond} /s`;
    this.renderModeBadge(metrics.mode);
    this.aimDiagnosticView?.render(metrics.aimTechnique, metrics.mode);

    // Render Canvas Replays
    setTimeout(() => {
      VisualizerEngine.renderPathTrace(
        this.canvasPathReplay,
        metrics.pathHistory,
        metrics.arenaWidth || 1000,
        metrics.arenaHeight || 580
      );
      VisualizerEngine.renderDispersion(
        this.canvasDispersion,
        metrics.shotsHistory
      );
    }, 100);

    // Save to History
    this.addHistoryRecord(metrics);

    // Switch to Results Tab
    this.switchView('viewResults');

    // Reset overlay for next game
    if (this.overlay) {
      this.overlay.classList.remove('hidden');
      if (this.overlayTitle) this.overlayTitle.textContent = 'Session Terminée';
      if (this.overlaySubtitle) this.overlaySubtitle.textContent = `Score final : ${metrics.score.toLocaleString()} points (${metrics.accuracyRate}% précision)`;
      if (this.btnStartGame) this.btnStartGame.classList.remove('hidden');
      if (this.countdownText) this.countdownText.classList.add('hidden');
    }
  }

  addHistoryRecord(metrics) {
    const record = createSessionSummary(metrics, {
      duration: this.duration,
      targetRadius: this.game?.targetRadius,
      targetCount: this.game?.targetCount,
      setupProfile: this.setupProfile
    });

    this.history.unshift(record);
    if (this.history.length > 250) this.history.length = 250;
    this.saveHistory();
    this.renderSetupProfileSuggestions();
    this.renderHistoryTable();
    this.renderProgress();
  }

  loadHistory() {
    const saved = this.storage.readJson('history', []);
    this.history = Array.isArray(saved)
      ? saved.filter((record) => record && typeof record.mode === 'string' && Number.isFinite(Number(record.score))).slice(0, 250)
      : [];
    this.renderSetupProfileSuggestions();
    this.renderHistoryTable();
  }

  renderSetupProfileSuggestions() {
    if (!this.setupProfileSuggestions) return;
    const profiles = new Set([DEFAULT_SETUP_PROFILE, this.setupProfile]);
    this.history.forEach((record) => {
      if (record.setupProfile) profiles.add(normalizeSetupProfile(record.setupProfile));
    });
    const options = [...profiles].map((profile) => {
      const option = document.createElement('option');
      option.value = profile;
      return option;
    });
    this.setupProfileSuggestions.replaceChildren(...options);
  }

  saveHistory() {
    this.storage.write('history', this.history);
  }

  renderHistoryTable() {
    if (!this.historyTableBody) return;
    this.historyTableBody.replaceChildren();

    if (this.history.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.setAttribute('colspan', '11');
      td.className = 'text-center text-dim';
      td.textContent = 'Aucune session enregistrée pour le moment.';
      tr.appendChild(td);
      this.historyTableBody.appendChild(tr);
      return;
    }

    this.history.slice(0, 25).forEach((rec) => {
      const tr = document.createElement('tr');

      const tdDate = document.createElement('td');
      tdDate.textContent = rec.date;
      tr.appendChild(tdDate);

      const tdMode = document.createElement('td');
      const modeIdentity = document.createElement('span');
      modeIdentity.className = 'mode-identity';
      const modeLabel = document.createElement('span');
      modeLabel.textContent = getModeLabel(rec.mode);
      modeIdentity.append(createModeIcon(rec.mode), modeLabel);
      tdMode.appendChild(modeIdentity);
      tr.appendChild(tdMode);

      const tdProfile = document.createElement('td');
      tdProfile.textContent = rec.setupProfile || 'Non renseigné';
      tr.appendChild(tdProfile);

      const tdScore = document.createElement('td');
      tdScore.textContent = rec.score.toLocaleString();
      tdScore.className = 'score-cell';
      tr.appendChild(tdScore);

      const tdAcc = document.createElement('td');
      tdAcc.textContent = `${rec.accuracy}%`;
      tr.appendChild(tdAcc);

      const tdDist = document.createElement('td');
      tdDist.textContent = Number.isFinite(rec.distancePx) ? `${rec.distancePx.toLocaleString()} px` : '—';
      tr.appendChild(tdDist);

      const tdSpeed = document.createElement('td');
      tdSpeed.textContent = Number.isFinite(rec.avgSpeedPx) ? `${rec.avgSpeedPx.toLocaleString()} px/s` : '—';
      tr.appendChild(tdSpeed);

      const tdReact = document.createElement('td');
      tdReact.textContent = Number.isFinite(rec.reactionMs) && rec.reactionMs > 0 ? `${rec.reactionMs} ms` : '—';
      tr.appendChild(tdReact);

      const tdEff = document.createElement('td');
      tdEff.textContent = Number.isFinite(rec.efficiency) ? `${rec.efficiency}%` : '—';
      tr.appendChild(tdEff);

      const tdGesture = document.createElement('td');
      const gestureLabels = { 'too-short': 'Trop court', balanced: 'Équilibré', 'too-far': 'Trop loin' };
      tdGesture.textContent = gestureLabels[rec.aimDepthKey] || '—';
      tr.appendChild(tdGesture);

      const tdHesitation = document.createElement('td');
      const hesitationLabels = { low: 'Faible', moderate: 'Modérée', high: 'Forte' };
      tdHesitation.textContent = hesitationLabels[rec.aimHesitationKey] || '—';
      tr.appendChild(tdHesitation);

      this.historyTableBody.appendChild(tr);
    });
  }

  clearHistory() {
    this.history = [];
    this.saveHistory();
    this.renderSetupProfileSuggestions();
    this.renderHistoryTable();
    this.renderProgress();
  }

  renderProgress() {
    if (!document.getElementById('viewHistory')?.classList.contains('active')) return;
    this.progressView?.render(this.history);
  }

  setSessionControlsDisabled(disabled) {
    const controls = [
      ...this.modeButtons,
      this.selectDuration,
      this.inputSetupProfile,
      this.inputTargetSize,
      this.inputTargetCount
    ];
    controls.filter(Boolean).forEach((control) => {
      control.disabled = disabled;
    });
  }

  abortSession() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (this.countdownStartTimeout) {
      clearTimeout(this.countdownStartTimeout);
      this.countdownStartTimeout = null;
    }
    if (this.game && this.game.isPlaying) this.game.abort();
    this.setSessionControlsDisabled(false);
    this.sessionView.setState('interrupted');

    if (this.overlay) this.overlay.classList.remove('hidden');
    if (this.overlayTitle) this.overlayTitle.textContent = 'Session interrompue';
    if (this.overlaySubtitle) this.overlaySubtitle.textContent = 'La session interrompue n’a pas été enregistrée.';
    if (this.btnStartGame) this.btnStartGame.classList.remove('hidden');
    if (this.countdownText) this.countdownText.classList.add('hidden');
    setTimeout(() => this.game?.resize(), 350);
  }

  exportCurrentReport() {
    if (!this.lastMetrics) return;
    const jsonStr = JSON.stringify(this.lastMetrics, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mouseaim-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

}

// Initialize on DOM load
window.addEventListener('DOMContentLoaded', () => {
  new MouseAimApp();
});
