export const THEME_NAMES = Object.freeze(['neon', 'tactical', 'light']);

export class ThemeController {
  constructor(storage, root = document.documentElement) {
    this.storage = storage;
    this.root = root;
    this.current = this.normalize(storage.read('theme', 'light'));
    this.onChange = null;
    this.apply(this.current, false);
  }

  normalize(theme) {
    return THEME_NAMES.includes(theme) ? theme : 'light';
  }

  bind(select, onChange) {
    this.onChange = onChange;
    if (!select) return;
    select.value = this.current;
    select.addEventListener('change', (event) => this.apply(event.target.value));
  }

  apply(theme, persist = true) {
    this.current = this.normalize(theme);
    this.root.dataset.theme = this.current;
    if (persist) this.storage.write('theme', this.current);
    if (this.onChange) this.onChange(this.current, this.getGamePalette());
  }

  getGamePalette() {
    const styles = getComputedStyle(this.root);
    return {
      target: styles.getPropertyValue('--target-primary').trim() || '#00f0ff',
      center: styles.getPropertyValue('--target-center').trim() || '#ff007b',
      success: styles.getPropertyValue('--target-success').trim() || '#10b981'
    };
  }
}
