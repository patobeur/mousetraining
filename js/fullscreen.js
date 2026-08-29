/** Native browser fullscreen only. Game-session presentation is handled separately. */
export class FullscreenController {
  constructor(root = document.documentElement) {
    this.root = root;
    this.onChange = null;
    this.handleChange = () => {
      if (this.onChange) this.onChange(this.isActive());
    };

    ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange']
      .forEach((eventName) => document.addEventListener(eventName, this.handleChange));
  }

  isActive() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  async enter() {
    if (this.isActive()) return true;

    try {
      const request = this.root.requestFullscreen ||
        this.root.webkitRequestFullscreen ||
        this.root.mozRequestFullScreen ||
        this.root.msRequestFullscreen;
      if (!request) return false;
      await Promise.resolve(request.call(this.root));
      return this.isActive();
    } catch (error) {
      console.warn('Fullscreen request was rejected:', error);
      return false;
    }
  }

  async exit() {
    if (!this.isActive()) return true;

    try {
      const exit = document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.mozCancelFullScreen ||
        document.msExitFullscreen;
      if (!exit) return false;
      await Promise.resolve(exit.call(document));
      return !this.isActive();
    } catch (error) {
      console.warn('Fullscreen exit was rejected:', error);
      return false;
    }
  }

  async toggle() {
    return this.isActive() ? this.exit() : this.enter();
  }
}
