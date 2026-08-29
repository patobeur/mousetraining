const SESSION_STATES = new Set(['idle', 'countdown', 'playing', 'results', 'interrupted']);

/** Controls presentation state only; it knows nothing about game rules. */
export class SessionView {
  constructor({ body = document.body, toast, toastMessage }) {
    this.body = body;
    this.toast = toast;
    this.toastMessage = toastMessage;
    this.toastTimeout = null;
    this.setState('idle');
  }

  setState(state) {
    this.body.dataset.gameState = SESSION_STATES.has(state) ? state : 'idle';
  }

  setNativeFullscreen(active) {
    this.body.dataset.nativeFullscreen = String(Boolean(active));
  }

  updateViewport(showToast = false, nativeFullscreen = false) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const screenWidth = window.screen?.width || width;
    const screenHeight = window.screen?.height || height;
    const dpr = window.devicePixelRatio || 1;

    if (showToast) this.showViewportToast({ width, height, screenWidth, screenHeight, dpr, nativeFullscreen });
  }

  showViewportToast({ width, height, screenWidth, screenHeight, dpr, nativeFullscreen }) {
    if (!this.toast || !this.toastMessage) return;
    if (this.toastTimeout) clearTimeout(this.toastTimeout);

    const strong = document.createElement('strong');
    strong.className = 'fullscreen-toast-highlight';
    strong.textContent = nativeFullscreen ? '[PLEIN ÉCRAN NATIF]' : '[MODE FENÊTRÉ]';

    const details = document.createElement('span');
    details.textContent = ` Fenêtre: ${width} × ${height} px • Écran: ${screenWidth} × ${screenHeight} px (${dpr.toFixed(2)}x)`;

    this.toastMessage.replaceChildren(strong, details);
    this.toast.classList.add('show');
    this.toastTimeout = setTimeout(() => this.toast.classList.remove('show'), 3200);
  }
}
