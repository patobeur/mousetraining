/**
 * Accessible modal controller with focus restoration and keyboard handling.
 */
export class ModalController {
  constructor({ root, panel, openButton, closeButton, backdrop, onOpen }) {
    this.root = root;
    this.panel = panel;
    this.openButton = openButton;
    this.closeButton = closeButton;
    this.backdrop = backdrop;
    this.onOpen = onOpen;
    this.previouslyFocused = null;

    this.openButton?.addEventListener('click', () => this.open());
    this.closeButton?.addEventListener('click', () => this.close());
    this.backdrop?.addEventListener('click', () => this.close());
    document.addEventListener('keydown', (event) => this.handleKeydown(event), true);
  }

  isOpen() {
    return Boolean(this.root && !this.root.hidden);
  }

  open() {
    if (!this.root || this.isOpen()) return;

    this.previouslyFocused = document.activeElement;
    this.root.hidden = false;
    document.body.classList.add('modal-open');
    this.closeButton?.focus();

    requestAnimationFrame(() => this.onOpen?.());
  }

  close() {
    if (!this.root || !this.isOpen()) return;

    this.root.hidden = true;
    document.body.classList.remove('modal-open');
    if (this.previouslyFocused instanceof HTMLElement) this.previouslyFocused.focus();
  }

  handleKeydown(event) {
    if (!this.isOpen()) return;

    if (event.key === 'Escape' || event.code === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = [...this.panel.querySelectorAll(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )];
    if (focusable.length === 0) {
      event.preventDefault();
      this.panel.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
