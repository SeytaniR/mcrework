// Magic Etheria — Unified Database Layer shared by Jogador, GM, and Admin routes
const ADMIN_DB_KEY = "etheria_cards_admin_db_v1";

let activeDb = null;
let cardMap = new Map();
let baseUrl = "./";

export function getBaseUrl() {
  return (typeof window !== "undefined" && window.ETHERIA_BASE) ? window.ETHERIA_BASE : baseUrl;
}

export function getRouteMode() {
  return (typeof window !== "undefined" && window.ETHERIA_ROUTE) ? window.ETHERIA_ROUTE : "player";
}

// Resolves a card-root-relative path (e.g. "assets/..." or "../assets/...") from any route (/cards/, /cards/gm/, /cards/admin/)
export function resolveAsset(relPath) {
  if (!relPath) return "";
  if (/^(https?:|data:|\/)/i.test(relPath)) return relPath;
  let pathWithVer = relPath;
  if (/^assets\/(ui|icons|vfx|spells|arenas|frames)\//.test(relPath) && !relPath.includes("?")) {
    pathWithVer = `${relPath}?v=5.2.1`;
  }
  const base = getBaseUrl();
  if (base === "./" || base === "") return pathWithVer;
  // base is "../" when inside /gm/ or /admin/
  return base + pathWithVer;
}

function rebuildIndexes() {
  cardMap = new Map();
  if (!activeDb || !Array.isArray(activeDb.cards)) return;
  for (const c of activeDb.cards) {
    cardMap.set(c.id, c);
  }
}

export function hasAdminOverrides() {
  try {
    return !!localStorage.getItem(ADMIN_DB_KEY);
  } catch {
    return false;
  }
}

export async function loadDb() {
  baseUrl = getBaseUrl();
  try {
    const overrideRaw = localStorage.getItem(ADMIN_DB_KEY);
    if (overrideRaw) {
      const parsed = JSON.parse(overrideRaw);
      if (parsed && Array.isArray(parsed.cards) && Array.isArray(parsed.arenas)) {
        activeDb = parsed;
        rebuildIndexes();
        return activeDb;
      }
    }
  } catch {
    // ignore corrupt override and fall back to JSON file
  }

  const res = await fetch(`${baseUrl}data/cards_db.json?v=5.2.1`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Falha ao carregar cards_db.json (${res.status})`);
  activeDb = await res.json();
  rebuildIndexes();
  return activeDb;
}

export function getDb() {
  return activeDb;
}

export function getConfig() {
  return activeDb?.config || {
    starterGold: 350, starterCrystals: 500,
    playerHp: 24, startMana: 2, maxMana: 8,
    minDeck: 8, maxDeck: 12, maxHand: 5,
    packCost: 200, packCards: 3,
    dropRates: { R: 50, SR: 32, SSR: 12, SPELL: 6 }
  };
}

export function getSkills() {
  return activeDb?.skills || { keywords: [], battlecries: [], deathrattles: [], spells: [] };
}

export function getKeywordMeta(id) {
  return (getSkills().keywords || []).find(k => k.id === id) || { id, label: id, icon: "assets/ui/icon_constellation.webp", desc: "" };
}

export function getSynergies() {
  return activeDb?.synergies || { factions: [], roles: [], combos: [], bonds: [] };
}

export function getFactions() {
  return getSynergies().factions || [];
}

export function getFactionMeta(id) {
  return getFactions().find(f => f.id === id) || null;
}

export function getRoleSynergyMeta(id) {
  return (getSynergies().roles || []).find(r => r.id === id) || null;
}

export function getComboMeta(id) {
  return (getSynergies().combos || []).find(c => c.id === id) || null;
}

export function getBonds() {
  return getSynergies().bonds || [];
}

export function getBondsForCard(cardId) {
  return getBonds().filter(b => Array.isArray(b.cards) && b.cards.includes(cardId));
}

export function getActs() {
  return activeDb?.acts || [];
}

export function getSeasonPass() {
  return activeDb?.seasonPass || { xpPerLevel: 200, maxLevel: 30, winXp: 120, lossXp: 40, firstClearBonusXp: 180, tiers: [], missions: [] };
}

export function getArenas() {
  return activeDb?.arenas || [];
}

export function getAllCards() {
  return activeDb?.cards || [];
}

export function getEnabledCards() {
  return (activeDb?.cards || []).filter(c => c.enabled !== false);
}

export function getCard(id) {
  return cardMap.get(id) || null;
}

export function saveAdminDb(newDb) {
  activeDb = newDb;
  rebuildIndexes();
  try {
    localStorage.setItem(ADMIN_DB_KEY, JSON.stringify(newDb));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || "Erro ao salvar no localStorage" };
  }
}

export async function resetAdminDb() {
  try {
    localStorage.removeItem(ADMIN_DB_KEY);
  } catch {
    // ignore
  }
  return await loadDb();
}

export const COMMON_VFX_IDS = [301, 302, 10008, 10, 14, 410, 425, 427, 404, 303];

export const ROLE_LABELS = {
  tank: "Tanque",
  bruiser: "Lutador",
  assassin: "Assassino",
  marksman: "Atirador",
  mage: "Mago",
  support: "Suporte"
};
