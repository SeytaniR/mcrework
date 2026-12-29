// Etheria Cards — Persistent Collection, Deck & Booster Pack State
import { CARDS_DB, CARD_MAP } from "./data.js";

const SAVE_KEY = "etheria_cards_save_v1";
const MAX_DECK = 12;
const MIN_DECK = 8;

function createDefaultSave() {
  const collection = {};
  const deck = [];
  for (const c of CARDS_DB) {
    if (c.starter) {
      collection[c.id] = { owned: true, level: 1, copies: 1 };
      deck.push(c.id);
    } else {
      collection[c.id] = { owned: false, level: 0, copies: 0 };
    }
  }
  return {
    version: 1,
    gold: 300,
    crystals: 450,
    freePackAvailable: true,
    collection,
    deck: deck.slice(0, MAX_DECK),
    wins: {}, // { izumo: 1 }
    muted: false
  };
}

class CardGameState {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      const base = createDefaultSave();
      const merged = { ...base, ...parsed, collection: { ...base.collection } };
      if (parsed.collection) {
        for (const c of CARDS_DB) {
          if (parsed.collection[c.id]) {
            merged.collection[c.id] = { ...base.collection[c.id], ...parsed.collection[c.id] };
          }
        }
      }
      if (!Array.isArray(merged.deck)) merged.deck = base.deck;
      merged.deck = merged.deck.filter(id => merged.collection[id]?.owned && CARD_MAP[id]).slice(0, MAX_DECK);
      if (merged.deck.length < MIN_DECK) merged.deck = base.deck;
      return merged;
    } catch {
      return createDefaultSave();
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // ignore storage errors
    }
  }

  resetSave() {
    this.data = createDefaultSave();
    this.save();
  }

  getCardProgress(cardId) {
    return this.data.collection[cardId] || { owned: false, level: 0, copies: 0 };
  }

  // Computes effective stats including card level bonuses (+1/+1 per level above 1, max bonus +3/+3)
  getEffectiveCard(cardId) {
    const def = CARD_MAP[cardId];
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
    const prog = this.getCardProgress(cardId);
    if (!prog.owned) return { ok: false, reason: "Abra pacotes para desbloquear esta carta!" };
    const idx = this.data.deck.indexOf(cardId);
    if (idx >= 0) {
      if (this.data.deck.length <= MIN_DECK) {
        return { ok: false, reason: `O baralho precisa de ao menos ${MIN_DECK} cartas.` };
      }
      this.data.deck.splice(idx, 1);
      this.save();
      return { ok: true, action: "removed" };
    }
    if (this.data.deck.length >= MAX_DECK) {
      return { ok: false, reason: `Limite máximo de ${MAX_DECK} cartas no baralho.` };
    }
    this.data.deck.push(cardId);
    this.save();
    return { ok: true, action: "added" };
  }

  openBoosterPack() {
    const isFree = this.data.freePackAvailable;
    const cost = isFree ? 0 : 200;
    if (this.data.crystals < cost) {
      return { ok: false, reason: `Cristais insuficientes (${cost} 💎).` };
    }
    this.data.crystals -= cost;
    if (isFree) this.data.freePackAvailable = false;

    const poolR = CARDS_DB.filter(c => c.rarity === "R" || c.rarity === "SPELL");
    const poolSR = CARDS_DB.filter(c => c.rarity === "SR");
    const poolSSR = CARDS_DB.filter(c => c.rarity === "SSR");

    const results = [];
    for (let i = 0; i < 3; i++) {
      let pool;
      const roll = Math.random();
      if (i === 2) {
        // Guarantee at least SR+ (and strong chance of unowned SSR on free pack!)
        const unownedSSR = poolSSR.filter(c => !this.data.collection[c.id].owned);
        if (isFree && unownedSSR.length > 0) pool = unownedSSR;
        else pool = roll < 0.42 ? poolSSR : poolSR;
      } else if (roll < 0.15) {
        pool = poolSSR;
      } else if (roll < 0.50) {
        pool = poolSR;
      } else {
        pool = poolR;
      }
      const card = pool[Math.floor(Math.random() * pool.length)];
      const prog = this.data.collection[card.id];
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
