// Magic Etheria — Route-Aware Persistent State (Player vs GM)
import { getAllCards, getEnabledCards, getCard, getConfig, getRouteMode, getArenas, getSeasonPass } from "./db.js?v=5.2.1";
import { storageAdapter } from "./services/StorageAdapter.js?v=5.2.1";
import { t } from "./i18n.js?v=5.2.1";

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
      freePacksCount: 1,
      collection,
      deck: deck.slice(0, maxDeck),
      wins: {},
      pass: {
        xp: 0,
        claimedLevels: [],
        claimedMissions: [],
        stats: { winsTotal: 0, cardsPlayed: 0, synergiesTriggered: 0, packsOpened: 0 }
      },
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
      // Backwards-compatible migration for freePacksCount & season pass save fields
      if (typeof parsed.freePacksCount === "number") {
        merged.freePacksCount = Math.max(0, parsed.freePacksCount);
      } else {
        merged.freePacksCount = parsed.freePackAvailable === false ? 0 : 1;
      }
      merged.freePackAvailable = merged.freePacksCount > 0;
      const p = parsed.pass || {};
      merged.pass = {
        xp: Math.max(0, Number(p.xp) || 0),
        claimedLevels: Array.isArray(p.claimedLevels) ? p.claimedLevels : [],
        claimedMissions: Array.isArray(p.claimedMissions) ? p.claimedMissions : [],
        stats: {
          winsTotal: Math.max(0, Number(p.stats?.winsTotal) || 0),
          cardsPlayed: Math.max(0, Number(p.stats?.cardsPlayed) || 0),
          synergiesTriggered: Math.max(0, Number(p.stats?.synergiesTriggered) || 0),
          packsOpened: Math.max(0, Number(p.stats?.packsOpened) || 0)
        }
      };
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
    const freeCount = typeof this.data.freePacksCount === "number"
      ? this.data.freePacksCount
      : (this.data.freePackAvailable ? 1 : 0);
    const isFree = !this.isGm && freeCount > 0;
    const cost = this.isGm ? 0 : (isFree ? 0 : (cfg.packCost ?? 200));
    if (this.data.crystals < cost) {
      return { ok: false, reason: t("packs.not_enough_crystals", { cost }) };
    }
    this.data.crystals -= cost;
    if (isFree) {
      this.data.freePacksCount = Math.max(0, freeCount - 1);
      this.data.freePackAvailable = this.data.freePacksCount > 0;
    }
    if (this.data.pass?.stats) {
      this.data.pass.stats.packsOpened = (this.data.pass.stats.packsOpened || 0) + 1;
    }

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

  isArenaUnlocked(arena) {
    if (!arena) return false;
    if (this.isGm) return true;
    const order = Number(arena.order) || 1;
    if (order <= 1) return true;
    if ((this.data.wins[arena.id] || 0) > 0) return true;
    const prev = getArenas().find(a => (Number(a.order) || 0) === order - 1);
    return !prev || (this.data.wins[prev.id] || 0) > 0;
  }

  getPassLevel() {
    const sp = getSeasonPass();
    const xpPer = Math.max(1, sp.xpPerLevel || 200);
    const maxLvl = sp.maxLevel || 30;
    const totalXp = Math.max(0, this.data.pass?.xp || 0);
    const rawLevel = Math.floor(totalXp / xpPer);
    const level = Math.min(maxLvl, rawLevel);
    const curXp = level >= maxLvl ? xpPer : (totalXp % xpPer);
    return { level, curXp, xpPerLevel: xpPer, maxLevel: maxLvl, totalXp };
  }

  addPassXp(amount) {
    if (!this.data.pass) this.data.pass = { xp: 0, claimedLevels: [], claimedMissions: [], stats: { winsTotal: 0, cardsPlayed: 0, synergiesTriggered: 0, packsOpened: 0 } };
    const before = this.getPassLevel().level;
    const add = Math.max(0, Math.round(Number(amount) || 0));
    this.data.pass.xp = (this.data.pass.xp || 0) + add;
    const after = this.getPassLevel();
    this.save();
    return { added: add, oldLevel: before, newLevel: after.level, levelInfo: after };
  }

  recordDuelMetric(metric, delta = 1) {
    if (!this.data.pass?.stats) return;
    this.data.pass.stats[metric] = (this.data.pass.stats[metric] || 0) + delta;
    this.save();
  }

  recordWin(arena) {
    const isFirstClear = !(this.data.wins[arena.id] > 0);
    this.data.wins[arena.id] = (this.data.wins[arena.id] || 0) + 1;
    this.data.gold += arena.rewards.gold;
    this.data.crystals += arena.rewards.crystals;
    if (this.data.pass?.stats) {
      this.data.pass.stats.winsTotal = (this.data.pass.stats.winsTotal || 0) + 1;
    }
    const sp = getSeasonPass();
    const baseXp = arena.rewards.passXp ?? sp.winXp ?? 120;
    const bonusXp = isFirstClear ? (arena.rewards.firstClearXp ?? sp.firstClearBonusXp ?? 180) : 0;
    const xpRes = this.addPassXp(baseXp + bonusXp);
    return {
      gold: arena.rewards.gold,
      crystals: arena.rewards.crystals,
      passXp: xpRes.added,
      isFirstClear,
      leveledUp: xpRes.newLevel > xpRes.oldLevel,
      levelInfo: xpRes.levelInfo
    };
  }

  recordLoss() {
    const sp = getSeasonPass();
    const xpRes = this.addPassXp(sp.lossXp ?? 40);
    return {
      passXp: xpRes.added,
      leveledUp: xpRes.newLevel > xpRes.oldLevel,
      levelInfo: xpRes.levelInfo
    };
  }

  getMissionProgress(mission) {
    const stats = this.data.pass?.stats || {};
    let current = 0;
    if (mission.metric === "uniqueArenas") {
      current = Object.values(this.data.wins || {}).filter(v => v > 0).length;
    } else if (mission.metric === "act1Cleared") {
      current = getArenas().filter(a => a.act === 1 && (this.data.wins[a.id] || 0) > 0).length;
    } else {
      current = stats[mission.metric] || 0;
    }
    const target = Math.max(1, mission.target || 1);
    const claimed = (this.data.pass?.claimedMissions || []).includes(mission.id);
    return { current: Math.min(current, target), target, done: current >= target, claimed };
  }

  claimMission(missionId) {
    const m = (getSeasonPass().missions || []).find(x => x.id === missionId);
    if (!m) return { ok: false, reason: "missing" };
    const prog = this.getMissionProgress(m);
    if (!prog.done || prog.claimed) return { ok: false, reason: "unavailable" };
    this.data.pass.claimedMissions.push(missionId);
    const xpRes = this.addPassXp(m.xp || 200);
    return { ok: true, xp: xpRes.added, leveledUp: xpRes.newLevel > xpRes.oldLevel, levelInfo: xpRes.levelInfo };
  }

  grantCardReward(cardId) {
    const card = getCard(cardId);
    if (!card) return null;
    const prog = this.data.collection[card.id] || { owned: false, level: 0, copies: 0 };
    this.data.collection[card.id] = prog;
    if (!prog.owned) {
      prog.owned = true;
      prog.level = 1;
      prog.copies = 1;
      return { card, status: "new" };
    }
    prog.copies += 1;
    if (prog.level < 4 && card.kind === "unit") {
      prog.level += 1;
      return { card, status: "levelup", newLevel: prog.level };
    }
    const bonusGold = card.rarity === "SSR" ? 150 : 80;
    this.data.gold += bonusGold;
    return { card, status: "gold", bonusGold };
  }

  claimPassTier(level) {
    const sp = getSeasonPass();
    const tier = (sp.tiers || []).find(x => x.level === level);
    if (!tier) return { ok: false, reason: "missing" };
    const info = this.getPassLevel();
    if (level > info.level) return { ok: false, reason: "locked" };
    if (this.data.pass.claimedLevels.includes(level)) return { ok: false, reason: "claimed" };

    this.data.pass.claimedLevels.push(level);
    let grantedCard = null;
    if (tier.type === "gold") {
      this.data.gold += tier.amount || 0;
    } else if (tier.type === "crystals") {
      this.data.crystals += tier.amount || 0;
    } else if (tier.type === "pack") {
      const add = tier.amount || 1;
      this.data.freePacksCount = (this.data.freePacksCount || 0) + add;
      this.data.freePackAvailable = this.data.freePacksCount > 0;
    } else if (tier.type === "card") {
      grantedCard = this.grantCardReward(tier.cardId);
    } else if (tier.type === "grand") {
      this.data.crystals += tier.crystals || 500;
      grantedCard = this.grantCardReward(tier.cardId);
    }
    this.save();
    return { ok: true, tier, grantedCard };
  }

  getUnclaimedPassCount() {
    const sp = getSeasonPass();
    const lvl = this.getPassLevel().level;
    const claimedLvls = new Set(this.data.pass?.claimedLevels || []);
    const tiersReady = (sp.tiers || []).filter(t => t.level <= lvl && !claimedLvls.has(t.level)).length;
    const missionsReady = (sp.missions || []).filter(m => {
      const p = this.getMissionProgress(m);
      return p.done && !p.claimed;
    }).length;
    return tiersReady + missionsReady;
  }
}

export const cardState = new CardGameState();
