const DB_NAME = "astral-archive-db";
const STORE = "player-saves";
const SAVE_ID = "primary";
const LEGACY_KEY = "astral-archive-save";
const FORMAT = "astral-archive-save";
const VERSION = 1;

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error("IndexedDB is unavailable."));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open local database."));
  });
}

function validSave(value) {
  return value && typeof value === "object" &&
    value.bannerStates && typeof value.bannerStates === "object" &&
    value.collection && typeof value.collection === "object" &&
    Array.isArray(value.history) && Number.isFinite(value.currency) && value.currency >= 0;
}

function migrateLegacy(value) {
  if (!value || typeof value !== "object") return null;
  const states = value.bannerStates && typeof value.bannerStates === "object"
    ? value.bannerStates
    : value.state && typeof value.state === "object"
      ? { [value.state.bannerId || "starfall-convocation"]: value.state }
      : null;
  if (!states) return null;
  const migrated = {
    saveVersion: 1,
    bannerStates: states,
    collection: value.collection && typeof value.collection === "object" ? value.collection : {},
    history: Array.isArray(value.history) ? value.history : [],
    currency: Number.isFinite(value.currency) && value.currency >= 0 ? value.currency : 1600
  };
  return validSave(migrated) ? migrated : null;
}

export class SaveManager {
  constructor() { this.db = null; this.mode = "localStorage"; }

  async init() {
    try {
      this.db = await openDatabase();
      this.mode = "IndexedDB";
      const current = await this.readDatabase();
      if (!current) {
        const legacy = migrateLegacy(this.readLegacy());
        if (legacy) await this.writeDatabase(legacy);
      }
    } catch (error) {
      this.db = null;
      this.mode = "localStorage";
      console.warn("IndexedDB unavailable; using localStorage fallback.", error);
    }
    return this.mode;
  }

  readLegacy() {
    try { return JSON.parse(localStorage.getItem(LEGACY_KEY)); }
    catch { return null; }
  }

  readDatabase() {
    return new Promise((resolve, reject) => {
      const request = this.db.transaction(STORE, "readonly").objectStore(STORE).get(SAVE_ID);
      request.onsuccess = () => resolve(request.result?.data ?? null);
      request.onerror = () => reject(request.error);
    });
  }

  writeDatabase(data) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ id: SAVE_ID, data, updatedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Save transaction aborted."));
    });
  }

  async load() {
    if (this.db) {
      try {
        const data = await this.readDatabase();
        if (data && validSave(data)) return data;
      } catch (error) {
        console.warn("Database read failed; falling back to localStorage.", error);
        this.db = null;
        this.mode = "localStorage";
      }
    }
    const legacy = migrateLegacy(this.readLegacy());
    return legacy;
  }

  async save(data) {
    if (!validSave(data)) throw new Error("Refusing to save invalid player data.");
    if (this.db) {
      try { await this.writeDatabase(data); return; }
      catch (error) {
        console.warn("Database write failed; switching to localStorage.", error);
        this.db = null;
        this.mode = "localStorage";
      }
    }
    try { localStorage.setItem(LEGACY_KEY, JSON.stringify(data)); }
    catch { throw new Error("Save failed. Browser storage may be full or disabled."); }
  }

  exportFile(data) {
    if (!validSave(data)) throw new Error("There is no valid save to export.");
    const backup = {
      format: FORMAT,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      game: "Fantasy Gacha Engine",
      data
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "astral-archive-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async importFile(file) {
    if (!file || file.size > 5_000_000) throw new Error("Backup file is missing or larger than 5 MB.");
    let backup;
    try { backup = JSON.parse(await file.text()); }
    catch { throw new Error("The selected file is not valid JSON."); }
    if (backup?.format !== FORMAT || !Number.isInteger(backup.version) || backup.version > VERSION || backup.version < 1) {
      throw new Error("This backup format or version is not supported.");
    }
    if (!validSave(backup.data)) throw new Error("Backup data is incomplete or invalid.");
    await this.save(backup.data);
    return backup.data;
  }
}
