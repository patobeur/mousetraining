/**
 * Fault-tolerant namespaced storage. The application stays usable when
 * localStorage is disabled, full, or contains malformed legacy values.
 */
export class SafeStorage {
  constructor(storage = null, prefix = 'mouseaim_') {
    try {
      this.storage = storage || window.localStorage;
    } catch {
      this.storage = null;
    }
    this.prefix = prefix;
  }

  read(key, fallback = null) {
    try {
      if (!this.storage) return fallback;
      const value = this.storage.getItem(`${this.prefix}${key}`);
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  readNumber(key, fallback) {
    const value = Number(this.read(key, fallback));
    return Number.isFinite(value) ? value : fallback;
  }

  readJson(key, fallback) {
    try {
      return JSON.parse(this.read(key, JSON.stringify(fallback)));
    } catch {
      return fallback;
    }
  }

  write(key, value) {
    try {
      if (!this.storage) return false;
      const serialized = typeof value === 'string' ? value : JSON.stringify(value);
      this.storage.setItem(`${this.prefix}${key}`, serialized);
      return true;
    } catch {
      return false;
    }
  }
}
