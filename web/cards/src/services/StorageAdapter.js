// Magic Etheria — Pluggable Storage Adapter (localStorage today / Cloud Backend tomorrow)
export class LocalStorageAdapter {
  constructor() {
    this.memory = new Map();
  }

  get(key) {
    try {
      if (typeof localStorage !== "undefined") {
        return localStorage.getItem(key);
      }
    } catch (_) {}
    return this.memory.has(key) ? this.memory.get(key) : null;
  }

  set(key, value) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(key, value);
        return true;
      }
    } catch (_) {}
    this.memory.set(key, String(value));
    return true;
  }

  remove(key) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(key);
        return true;
      }
    } catch (_) {}
    this.memory.delete(key);
    return true;
  }
}

export class RemoteApiStorageAdapter {
  constructor({ baseUrl = "", authTokenProvider = null, fallback = new LocalStorageAdapter() } = {}) {
    this.baseUrl = baseUrl;
    this.authTokenProvider = authTokenProvider;
    this.fallback = fallback;
  }

  get(key) {
    return this.fallback.get(key);
  }

  set(key, value) {
    this.fallback.set(key, value);
    this.pushRemote(key, value).catch(() => {});
    return true;
  }

  remove(key) {
    this.fallback.remove(key);
    return true;
  }

  async pushRemote(key, value) {
    if (!this.baseUrl || typeof fetch === "undefined") return false;
    const headers = { "Content-Type": "application/json" };
    if (typeof this.authTokenProvider === "function") {
      const tok = await this.authTokenProvider();
      if (tok) headers.Authorization = `Bearer ${tok}`;
    }
    const res = await fetch(`${this.baseUrl}/storage/${encodeURIComponent(key)}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ value })
    });
    return res.ok;
  }
}

export let storageAdapter = new LocalStorageAdapter();

export function setStorageAdapter(adapter) {
  if (adapter && typeof adapter.get === "function" && typeof adapter.set === "function") {
    storageAdapter = adapter;
  }
}
