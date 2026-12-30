// Magic Etheria — Route-Aware Persistent State (Player vs GM)
import { getAllCards, getEnabledCards, getCard, getConfig, getRouteMode } from "./db.js?v=5.0.0";
import { storageAdapter } from "./services/StorageAdapter.js?v=5.0.0";
import { t } from "./i18n.js?v=5.0.0";

class CardGameState {
  constructor() {
    this.isGm = false;
    this.saveKey = "etheria_cards_save_v2";
    this.data = null;
  }

  initFromDb() {
    this.isGm = getRouteMode() === "gm";
    this.saveKey = this.isGm ? "etheria_cards_gm_v2" : "etheria_cards_save_v2";
    this.data = this.load();
    if (this.isGm) {
      // Always ensure GM owns every enabled card & has generous resources
      for (const c of getEnabledCards()) {
        if (!this.data.collection[c.id]) {
          this.data.collection[c.id] = { owned: true, level: 1, copies: 1 };
        } else {
          this.data.collection[c.id].owned = true;
        }
      }
      this.data.gold = Math.max(this.data.gold || 0, 999999);
      this.data.crystals = Math.max(this.data.crystals || 0, 999999);
      this.save();
    }
  }

  createDefaultSave() {
    const cfg = getConfig();
    const cards = getEnabledCards();
    const collection = {};
    const deck = [];
    for (const c of cards) {
      if (this.isGm || c.starter) {
        collection[c.id] = { owned: true, level: 1, copies: 1 };
        if (c.starter) deck.push(c.id);
      } else {
        collection[c.id] = { owned: false, level: 0, copies: 0 };
      }
    }
    const maxDeck = cfg.maxDeck || 12;
    const minDeck = cfg.minDeck || 8;
    if (deck.length < minDeck) {
      for (const c of cards) {
        if (!deck.includes(c.id) && collection[c.id]?.owned) {
          deck.push(c.id);
          if (deck.length >= minDeck) break;
        }
      }
    }
    return {
      version: 2,
      gold: this.isGm ? 999999 : (cfg.starterGold ?? 350),
      crystals: this.isGm ? 999999 : (cfg.starterCrystals ?? 500),
      freePackAvailable: true,
      collection,
      deck: deck.slice(0, maxDeck),
      wins: {},
      muted: false,
      bgmMuted: false,
      voiceMuted: false,
      locale: ""
    };
  }

  load() {
    const base = this.createDefaultSave();
    try {
      const raw = storageAdapter.get(this.saveKey);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      const merged = { ...base, ...parsed, collection: { ...base.collection } };
      if (parsed.collection) {
        for (const c of getAllCards()) {
          if (parsed.collection[c.id]) {
            merged.collection[c.id] = { ...merged.collection[c.id], ...parsed.collection[c.id] };
          }
        }
      }
      const cfg = getConfig();
      if (!Array.isArray(merged.deck)) merged.deck = base.deck;
      merged.deck = merged.deck.filter(id => getCard(id) && merged.collection[id]?.owned).slice(0, cfg.maxDeck || 12);
      if (merged.deck.length < (cfg.minDeck || 8)) merged.deck = base.deck;
      return merged;
    } catch {
      return base;
    }
  }

  save() {
    try {
      storageAdapter.set(this.saveKey, JSON.stringify(this.data));
    } catch {
      // ignore storage errors
    }
  }

  resetSave() {
    this.data = this.createDefaultSave();
    this.save();
  }

  getCardProgress(cardId) {
    if (this.isGm) {
      return this.data.collection[cardId] || { owned: true, level: 1, copies: 1 };
    }
    return this.data.collection[cardId] || { owned: false, level: 0, copies: 0 };
  }

  getEffectiveCard(cardId) {
    const def = getCard(cardId);
    if (!def) return null;
    const prog = this.getCardProgress(cardId);
    const bonus = Math.max(0, Math.min(3, (prog.level || 1) - 1));
    if (def.kind === "spell") {
      return { ...def, level: prog.level || 1 };
    }
    return {
      ...def,
      level: prog.level || 1,
      atk: def.atk + bonus,
      hp: def.hp + bonus
    };
  }

  toggleDeckCard(cardId) {
    const cfg = getConfig();
    const minDeck = cfg.minDeck || 8;
    const maxDeck = cfg.maxDeck || 12;
    const prog = this.getCardProgress(cardId);
    if (!prog.owned) return { ok: false, reason: t("deck.locked_reason") };
    const idx = this.data.deck.indexOf(cardId);
    if (idx >= 0) {
      if (this.data.deck.length <= minDeck) {
        return { ok: false, reason: t("deck.min_cards", { min: minDeck }) };
      }
      this.data.deck.splice(idx, 1);
      this.save();
      return { ok: true, action: "removed" };
    }
    if (this.data.deck.length >= maxDeck) {
      return { ok: false, reason: t("deck.max_cards", { max: maxDeck }) };
    }
    this.data.deck.push(cardId);
    this.save();
    return { ok: true, action: "added" };
  }

  gmSetCardLevel(cardId, lvl) {
    if (!this.isGm) return;
    const clamped = Math.max(1, Math.min(4, Number(lvl) || 1));
    this.data.collection[cardId] = { owned: true, level: clamped, copies: clamped };
    this.save();
  }

  gmBuildPresetDeck(mode) {
    if (!this.isGm) return [];
    const pool = getEnabledCards();
    const maxDeck = getConfig().maxDeck || 12;
    let picked = [];
    if (mode === "ssr") {
      const ssrs = pool.filter(c => c.rarity === "SSR").sort(() => Math.random() - 0.5);
      const spells = pool.filter(c => c.rarity === "SPELL").sort(() => Math.random() - 0.5);
      picked = [...ssrs.slice(0, maxDeck - 2), ...spells.slice(0, 2)];
    } else if (mode === "rush") {
      const rush = pool.filter(c => (c.keywords || []).includes("rush")).sort(() => Math.random() - 0.5);
      const spells = pool.filter(c => c.kind === "spell" && c.cost <= 3);
      picked = [...rush.slice(0, maxDeck - 2), ...spells.slice(0, 2)];
    } else if (mode === "random") {
      picked = [...pool].sort(() => Math.random() - 0.5).slice(0, maxDeck);
    } else {
      picked = pool.filter(c => c.starter);
    }
    this.data.deck = picked.slice(0, maxDeck).map(c => c.id);
    this.save();
    return this.data.deck;
  }

  pickRarityByRates(rates) {
    const r = Number(rates?.R ?? 50);
    const sr = Number(rates?.SR ?? 32);
    const ssr = Number(rates?.SSR ?? 12);
    const sp = Number(rates?.SPELL ?? 6);
    const total = Math.max(1, r + sr + ssr + sp);
    const roll = Math.random() * total;
    if (roll < ssr) return "SSR";
    if (roll < ssr + sr) return "SR";
    if (roll < ssr + sr + sp) return "SPELL";
    return "R";
  }

  openBoosterPack() {
    const cfg = getConfig();
    const isFree = !this.isGm && this.data.freePackAvailable;
    const cost = this.isGm ? 0 : (isFree ? 0 : (cfg.packCost ?? 200));
    if (this.data.crystals < cost) {
      return { ok: false, reason: t("packs.not_enough_crystals", { cost }) };
    }
    this.data.crystals -= cost;
    if (isFree) this.data.freePackAvailable = false;

    const all = getEnabledCards();
    const byRar = {
      R: all.filter(c => c.rarity === "R"),
      SR: all.filter(c => c.rarity === "SR"),
      SSR: all.filter(c => c.rarity === "SSR"),
      SPELL: all.filter(c => c.rarity === "SPELL")
    };
    const count = Math.max(1, Math.min(6, cfg.packCards || 3));
    const results = [];

    for (let i = 0; i < count; i++) {
      let rar = this.pickRarityByRates(cfg.dropRates);
      if (i === count - 1) {
        if (isFree && byRar.SSR.some(c => !this.data.collection[c.id]?.owned)) {
          rar = "SSR";
        } else if (rar === "R") {
          rar = Math.random() < 0.35 ? "SSR" : "SR";
        }
      }
      let pool = byRar[rar];
      if (!pool || pool.length === 0) pool = all;
      // Gently favor unowned cards so collecting feels rewarding
      const unowned = pool.filter(c => !this.data.collection[c.id]?.owned);
      const finalPool = (unowned.length > 0 && Math.random() < 0.72) ? unowned : pool;
      const card = finalPool[Math.floor(Math.random() * finalPool.length)];
      if (!card) continue;

      const prog = this.data.collection[card.id] || { owned: false, level: 0, copies: 0 };
      this.data.collection[card.id] = prog;
      if (!prog.owned) {
        prog.owned = true;
        prog.level = 1;
        prog.copies = 1;
        results.push({ card, status: "new" });
      } else {
        prog.copies += 1;
        if (prog.level < 4 && card.kind === "unit") {
          prog.level += 1;
          results.push({ card, status: "levelup", newLevel: prog.level });
        } else {
          const bonusGold = card.rarity === "SSR" ? 120 : 60;
          this.data.gold += bonusGold;
          results.push({ card, status: "gold", bonusGold });
        }
      }
    }

    this.save();
    return { ok: true, results };
  }

  recordWin(arena) {
    this.data.wins[arena.id] = (this.data.wins[arena.id] || 0) + 1;
    this.data.gold += arena.rewards.gold;
    this.data.crystals += arena.rewards.crystals;
    this.save();
    return arena.rewards;
  }
}

export const cardState = new CardGameState();
