// Etheria Rush — Persistent Client State (localStorage)
import { HEROES_DB, HERO_MAP, CAMPAIGN_STAGES } from "./data.js";

const SAVE_KEY = "etheria_rush_save_v2";
const STAR_SHARDS_REQ = { 1: 20, 2: 40, 3: 60, 4: 100 };

function createDefaultSave() {
  const heroes = {};
  for (const h of HEROES_DB) {
    if (h.starter) {
      heroes[h.id] = { owned: true, level: 1, stars: 1, shards: 0 };
    } else {
      heroes[h.id] = { owned: false, level: 1, stars: 1, shards: 0 };
    }
  }
  return {
    version: 1,
    gold: 500,
    crystals: 600,
    xp: 300,
    freeSummonAvailable: true,
    squad: ["paladino", "mago", "cacadora", "curandeira"],
    heroes,
    campaignProgress: 0, // highest unlocked index in CAMPAIGN_STAGES
    stageStars: {},      // { "1-1": 3 }
    towerFloor: 1,
    towerBest: 0,
    afkTimestamp: Date.now() - 10 * 60 * 1000, // starts with 10m of patrol loot ready!
    muted: false,
    speed: 1,
    autoUlt: false
  };
}

class GameState {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      const base = createDefaultSave();
      const merged = { ...base, ...parsed, heroes: { ...base.heroes } };
      if (parsed.heroes) {
        for (const h of HEROES_DB) {
          if (parsed.heroes[h.id]) {
            merged.heroes[h.id] = { ...base.heroes[h.id], ...parsed.heroes[h.id] };
          }
        }
      }
      if (!Array.isArray(merged.squad) || merged.squad.length === 0) {
        merged.squad = base.squad;
      }
      merged.squad = merged.squad.filter(id => merged.heroes[id]?.owned).slice(0, 5);
      if (merged.squad.length === 0) merged.squad = ["paladino"];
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

  getHeroProgress(heroId) {
    return this.data.heroes[heroId] || { owned: false, level: 1, stars: 1, shards: 0 };
  }

  getHeroStats(heroId) {
    const def = HERO_MAP[heroId];
    const prog = this.getHeroProgress(heroId);
    const lvl = prog.level || 1;
    const stars = prog.stars || 1;
    const starMult = 1 + (stars - 1) * 0.28;
    const lvlMult = 1 + (lvl - 1) * 0.14;
    const hp = Math.round(def.baseStats.hp * lvlMult * starMult);
    const atk = Math.round(def.baseStats.atk * lvlMult * starMult);
    const defVal = Math.round(def.baseStats.def * lvlMult * starMult);
    const power = Math.round(hp * 0.18 + atk * 1.9 + defVal * 1.4);
    return { hp, atk, def: defVal, power, level: lvl, stars, shards: prog.shards || 0 };
  }

  getSquadPower() {
    return this.data.squad.reduce((sum, id) => sum + this.getHeroStats(id).power, 0);
  }

  getLevelUpCost(heroId) {
    const lvl = this.getHeroProgress(heroId).level;
    return {
      gold: 40 + lvl * 28,
      xp: 35 + lvl * 24
    };
  }

  canLevelUp(heroId) {
    const prog = this.getHeroProgress(heroId);
    if (!prog.owned || prog.level >= 60) return false;
    const cost = this.getLevelUpCost(heroId);
    return this.data.gold >= cost.gold && this.data.xp >= cost.xp;
  }

  levelUpHero(heroId) {
    if (!this.canLevelUp(heroId)) return false;
    const cost = this.getLevelUpCost(heroId);
    this.data.gold -= cost.gold;
    this.data.xp -= cost.xp;
    this.data.heroes[heroId].level += 1;
    this.save();
    return true;
  }

  getStarShardReq(heroId) {
    const stars = this.getHeroProgress(heroId).stars;
    if (stars >= 5) return 0;
    return STAR_SHARDS_REQ[stars] || 100;
  }

  canPromoteStar(heroId) {
    const prog = this.getHeroProgress(heroId);
    if (!prog.owned || prog.stars >= 5) return false;
    return prog.shards >= this.getStarShardReq(heroId);
  }

  promoteHeroStar(heroId) {
    if (!this.canPromoteStar(heroId)) return false;
    const req = this.getStarShardReq(heroId);
    this.data.heroes[heroId].shards -= req;
    this.data.heroes[heroId].stars += 1;
    this.save();
    return true;
  }

  sortSquad(ids) {
    return [...ids].sort((a, b) => {
      const ha = HERO_MAP[a];
      const hb = HERO_MAP[b];
      if (ha.line !== hb.line) return ha.line === "front" ? -1 : 1;
      return this.getHeroStats(b).power - this.getHeroStats(a).power;
    });
  }

  toggleSquadHero(heroId) {
    const prog = this.getHeroProgress(heroId);
    if (!prog.owned) return { ok: false, reason: "Herói ainda não desbloqueado." };
    const idx = this.data.squad.indexOf(heroId);
    if (idx >= 0) {
      if (this.data.squad.length <= 1) {
        return { ok: false, reason: "Mantenha ao menos 1 herói no esquadrão." };
      }
      this.data.squad.splice(idx, 1);
      this.data.squad = this.sortSquad(this.data.squad);
      this.save();
      return { ok: true, action: "removed" };
    }
    if (this.data.squad.length >= 5) {
      return { ok: false, reason: "Esquadrão cheio (máx. 5 heróis)." };
    }
    this.data.squad.push(heroId);
    this.data.squad = this.sortSquad(this.data.squad);
    this.save();
    return { ok: true, action: "added" };
  }

  performSummon(count) {
    const isFree = count === 1 && this.data.freeSummonAvailable;
    const cost = count === 5 ? 650 : (isFree ? 0 : 150);
    if (this.data.crystals < cost) {
      return { ok: false, reason: `Cristais insuficientes (${cost} 💎).` };
    }
    this.data.crystals -= cost;
    if (isFree) this.data.freeSummonAvailable = false;

    const poolR = HEROES_DB.filter(h => h.rarity === "R");
    const poolSR = HEROES_DB.filter(h => h.rarity === "SR");
    const poolSSR = HEROES_DB.filter(h => h.rarity === "SSR");

    const results = [];
    for (let i = 0; i < count; i++) {
      let roll = Math.random();
      let pool;
      // Guarantee SR+ on the 5th pull of a 5x summon, or SSR bias on free first roll? Keep fair + exciting!
      if (count === 5 && i === count - 1) {
        pool = roll < 0.30 ? poolSSR : poolSR;
      } else if (isFree) {
        // First free summon guarantees an unowned hero so player fills slot #5 right away
        const unowned = HEROES_DB.filter(h => !this.data.heroes[h.id].owned);
        pool = unowned.length > 0 ? unowned : poolSR;
      } else if (roll < 0.14) {
        pool = poolSSR;
      } else if (roll < 0.52) {
        pool = poolSR;
      } else {
        pool = poolR;
      }
      const hero = pool[Math.floor(Math.random() * pool.length)];
      const prog = this.data.heroes[hero.id];
      if (!prog.owned) {
        prog.owned = true;
        prog.level = 1;
        prog.stars = 1;
        results.push({ hero, isNew: true, shardsAdded: 0 });
        if (this.data.squad.length < 5 && !this.data.squad.includes(hero.id)) {
          this.data.squad.push(hero.id);
          this.data.squad = this.sortSquad(this.data.squad);
        }
      } else {
        const shardsAdded = hero.rarity === "SSR" ? 30 : (hero.rarity === "SR" ? 20 : 15);
        prog.shards += shardsAdded;
        results.push({ hero, isNew: false, shardsAdded });
      }
    }
    this.save();
    return { ok: true, results };
  }

  getAfkLoot() {
    const now = Date.now();
    const elapsedSec = Math.max(0, Math.min(12 * 3600, Math.floor((now - this.data.afkTimestamp) / 1000)));
    const mins = Math.floor(elapsedSec / 60);
    const mult = 1 + this.data.campaignProgress * 0.28;
    const gold = Math.floor((mins * 10) * mult);
    const xp = Math.floor((mins * 8) * mult);
    const crystals = Math.floor(mins / 8);
    return { elapsedSec, mins, gold, xp, crystals };
  }

  claimAfkLoot() {
    const loot = this.getAfkLoot();
    if (loot.gold <= 0 && loot.xp <= 0 && loot.crystals <= 0) {
      return { ok: false, loot };
    }
    this.data.gold += loot.gold;
    this.data.xp += loot.xp;
    this.data.crystals += loot.crystals;
    this.data.afkTimestamp = Date.now();
    this.save();
    return { ok: true, loot };
  }

  recordStageVictory(stage, stars) {
    const prev = this.data.stageStars[stage.id] || 0;
    const isFirst = prev === 0;
    if (stars > prev) this.data.stageStars[stage.id] = stars;

    const gold = isFirst ? stage.rewards.gold : Math.round(stage.rewards.gold * 0.6);
    const xp = isFirst ? stage.rewards.xp : Math.round(stage.rewards.xp * 0.6);
    const crystals = isFirst ? stage.rewards.crystals : Math.round(stage.rewards.crystals * 0.25);

    this.data.gold += gold;
    this.data.xp += xp;
    this.data.crystals += crystals;

    const idx = CAMPAIGN_STAGES.findIndex(s => s.id === stage.id);
    if (idx >= 0 && idx + 1 > this.data.campaignProgress && idx + 1 < CAMPAIGN_STAGES.length) {
      this.data.campaignProgress = idx + 1;
    }

    // Drop a bonus shard on victory for progression
    const ownedIds = Object.keys(this.data.heroes).filter(id => this.data.heroes[id].owned);
    const shardHeroId = ownedIds[Math.floor(Math.random() * ownedIds.length)];
    const shardQty = stage.isBoss ? 5 : 2;
    if (shardHeroId) {
      this.data.heroes[shardHeroId].shards += shardQty;
    }

    this.save();
    return { gold, xp, crystals, isFirst, shardHeroId, shardQty };
  }

  recordTowerVictory(stage) {
    const { gold, xp, crystals } = stage.rewards;
    this.data.gold += gold;
    this.data.xp += xp;
    this.data.crystals += crystals;
    if (stage.floor > this.data.towerBest) this.data.towerBest = stage.floor;
    if (stage.floor >= this.data.towerFloor) this.data.towerFloor = stage.floor + 1;
    this.save();
    return { gold, xp, crystals, isFirst: true };
  }

  anyHeroUpgradeReady() {
    return HEROES_DB.some(h => this.canPromoteStar(h.id) || (this.data.squad.includes(h.id) && this.canLevelUp(h.id)));
  }

  formatNum(n) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
    return String(n);
  }
}

export const gameState = new GameState();
