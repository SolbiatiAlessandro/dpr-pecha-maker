// Browser recovery copies are separate from downloaded files and from other tabs.
export class Recovery {
  constructor({ storage = () => localStorage, now = Date.now, id = crypto.randomUUID(), snapshot, dirty, notify = () => {} }) {
    Object.assign(this, { storage, now, snapshot, dirty, notify });
    this.prefix = 'pechamaker-rebuild-recovery:';
    this.key = this.prefix + id;
    this.preferenceKey = 'pechamaker-rebuild-autosave';
    this.preferences = { enabled: false, minutes: 5 };
    this.lastAttempt = now();
    this.lastSnapshot = null;
    try {
      const value = JSON.parse(storage().getItem(this.preferenceKey));
      if (typeof value?.enabled === 'boolean' && Number.isInteger(value.minutes) && value.minutes >= 1 && value.minutes <= 60) this.preferences = value;
    } catch { /* Unavailable storage must not prevent ordinary editing. */ }
  }
  configure(preferences) {
    if (typeof preferences.enabled !== 'boolean' || !Number.isInteger(preferences.minutes) || preferences.minutes < 1 || preferences.minutes > 60) throw Error('Choose a whole number of minutes from 1 to 60.');
    try { this.storage().setItem(this.preferenceKey, JSON.stringify(preferences)); }
    catch { throw Error('Auto Save settings could not be stored. Save a downloaded copy of your work.'); }
    this.preferences = preferences;
    this.lastAttempt = this.now();
    this.notify(preferences.enabled ? `Auto Save every ${preferences.minutes} min` : 'Auto Save off');
  }
  flush(force = false) {
    if (!this.preferences.enabled || !this.dirty()) return false;
    const now = this.now();
    if (!force && now - this.lastAttempt < this.preferences.minutes * 60000) return false;
    this.lastAttempt = now;
    try {
      const snapshot = this.snapshot(), serialized = JSON.stringify(snapshot);
      if (serialized === this.lastSnapshot) return false;
      this.storage().setItem(this.key, JSON.stringify({ version: 1, savedAt: now, ...snapshot }));
      this.lastSnapshot = serialized;
      this.notify('Recovery saved ' + new Date(now).toLocaleTimeString());
      return true;
    } catch {
      this.notify('Recovery unavailable — download a copy');
      return false;
    }
  }
  clearOwned() {
    this.lastSnapshot = null;
    this.lastAttempt = this.now();
    try {
      this.storage().removeItem(this.key);
      this.notify(this.preferences.enabled ? `Auto Save every ${this.preferences.minutes} min` : 'Auto Save off');
    }
    catch { this.notify('Previous recovery copy could not be removed'); }
  }
  fork() {
    this.key = this.prefix + crypto.randomUUID();
    this.lastSnapshot = null;
    this.lastAttempt = this.now();
  }
  list() {
    const storage = this.storage(), result = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(this.prefix)) continue;
      try {
        const value = JSON.parse(storage.getItem(key));
        if (value?.version === 1 && Number.isFinite(value.savedAt) && value.doc?.format === 'pechamaker-web-desktop') result.push({ ...value, key });
      } catch { /* Malformed entries do not hide valid recovery copies. */ }
    }
    return result.sort((a, b) => b.savedAt - a.savedAt);
  }
  remove(key) {
    if (!key.startsWith(this.prefix)) throw Error('Invalid recovery copy.');
    this.storage().removeItem(key);
    if (key === this.key) this.lastSnapshot = null;
  }
}
