// Magic Etheria — Pluggable Match Transport (Local PvE today / Server-Authoritative WebSocket PvP tomorrow)
import { applyCommand } from "../core/BattleRules.js?v=5.1.1";

export class LocalMatchTransport {
  constructor(state, cardLookup) {
    this.state = state;
    this.cardLookup = cardLookup;
    this.listeners = { event: new Set(), state: new Set(), disconnect: new Set() };
  }

  onEvent(fn) { this.listeners.event.add(fn); return () => this.listeners.event.delete(fn); }
  onState(fn) { this.listeners.state.add(fn); return () => this.listeners.state.delete(fn); }
  onDisconnect(fn) { this.listeners.disconnect.add(fn); return () => this.listeners.disconnect.delete(fn); }

  send(cmd) {
    const res = applyCommand(this.state, cmd, this.cardLookup);
    if (res.ok) {
      for (const ev of res.events) {
        for (const fn of this.listeners.event) fn(ev);
      }
      for (const fn of this.listeners.state) fn(this.state);
    }
    return res;
  }

  close() {
    this.listeners.event.clear();
    this.listeners.state.clear();
    this.listeners.disconnect.clear();
  }
}

export class WebSocketMatchTransport {
  constructor({ url, matchId = null, token = null } = {}) {
    this.url = url;
    this.matchId = matchId;
    this.token = token;
    this.ws = null;
    this.seq = 0;
    this.queue = [];
    this.listeners = { event: new Set(), state: new Set(), disconnect: new Set() };
  }

  onEvent(fn) { this.listeners.event.add(fn); return () => this.listeners.event.delete(fn); }
  onState(fn) { this.listeners.state.add(fn); return () => this.listeners.state.delete(fn); }
  onDisconnect(fn) { this.listeners.disconnect.add(fn); return () => this.listeners.disconnect.delete(fn); }

  connect() {
    if (!this.url || typeof WebSocket === "undefined") return false;
    this.ws = new WebSocket(this.url);
    this.ws.addEventListener("open", () => {
      if (this.token) {
        this.ws.send(JSON.stringify({ type: "AUTH", token: this.token, matchId: this.matchId }));
      }
      while (this.queue.length > 0 && this.ws.readyState === 1) {
        this.ws.send(JSON.stringify(this.queue.shift()));
      }
    });
    this.ws.addEventListener("message", (msg) => {
      try {
        const data = JSON.parse(msg.data);
        if (data.type === "EVENT" && data.event) {
          for (const fn of this.listeners.event) fn(data.event);
        } else if (data.type === "STATE" && data.state) {
          for (const fn of this.listeners.state) fn(data.state);
        }
      } catch (_) {}
    });
    this.ws.addEventListener("close", () => {
      for (const fn of this.listeners.disconnect) fn();
    });
    return true;
  }

  send(payload) {
    this.seq += 1;
    const envelope = { type: "CMD", matchId: this.matchId, seq: this.seq, payload };
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(envelope));
    } else {
      this.queue.push(envelope);
    }
    return { ok: true, pending: true, seq: this.seq };
  }

  close() {
    this.queue.length = 0;
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
      this.ws = null;
    }
  }
}
