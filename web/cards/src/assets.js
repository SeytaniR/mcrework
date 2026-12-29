// Magic Etheria — Route-Safe Asset Preloader & Dynamic GM Card Loader
import { getCard, resolveAsset, COMMON_VFX_IDS } from "./db.js";

export const FRAMES_REL = {
  R: "assets/frames/frame_r.png",
  SR: "assets/frames/frame_sr.png",
  SSR: "assets/frames/frame_ssr.png",
  SPELL: "assets/frames/frame_spell.png",
  BACK: "assets/frames/card_back.webp"
};

export const VFX_REL = {
  fire_burst: "assets/vfx/vfx_fire_burst.webp",
  sword_slash: "assets/vfx/vfx_sword_slash.webp",
  magic_circle: "assets/vfx/vfx_magic_circle.webp",
  void_vortex: "assets/vfx/vfx_void_vortex.webp",
  pedestal: "assets/ui/hud_pedestal.webp"
};

export const ICONS_REL = {
  taunt: "assets/icons/kw_taunt.webp",
  rush: "assets/icons/kw_rush.webp",
  ranged: "assets/icons/kw_ranged.webp",
  divine_shield: "assets/icons/kw_divine_shield.webp",
  lifesteal: "assets/icons/kw_lifesteal.webp",
  venom: "assets/icons/kw_venom.webp",
  double_strike: "assets/icons/kw_double_strike.webp",
  battlecry: "assets/icons/kw_battlecry.webp",
  deathrattle: "assets/icons/kw_deathrattle.webp",
  mana: "assets/icons/ic_mana.webp",
  sound_on: "assets/icons/ic_sound_on.webp",
  sound_off: "assets/icons/ic_sound_off.webp",
  menu: "assets/icons/ic_menu.webp",
  deck: "assets/icons/ic_deck.webp",
  save: "assets/icons/ic_save.webp",
  map: "assets/icons/ic_map.webp",
  gold: "assets/ui/gold_coin.png",
  crystal: "assets/ui/crystal_gem.png",
  duel: "assets/ui/nav_duel.webp",
  nav_deck: "assets/ui/nav_deck.webp",
  packs: "assets/ui/nav_packs.webp",
  pack_booster: "assets/ui/pack_booster.webp",
  hud_turn_plaque: "assets/ui/hud_turn_plaque.webp",
  hud_hp_shield: "assets/ui/hud_hp_shield.webp",
  hud_mana_crystal: "assets/ui/hud_mana_crystal.webp",
  gm: "assets/ui/icon_gm.webp",
  settings: "assets/ui/icon_settings.webp",
  medal: "assets/ui/icon_medal.webp",
  brand: "assets/ui/brand_crest.webp",
  logo: "assets/ui/logo_magic_etheria.webp",
  logo_anim: "assets/ui/logo_magic_etheria_anim.webp",
  constellation: "assets/ui/icon_constellation.webp",
  victory: "assets/ui/crest_victory.webp",
  defeat: "assets/ui/crest_defeat.webp",
  avatar_frame: "assets/ui/avatar_frame.webp",
  fac_celestial: "assets/factions/fac_celestial.webp",
  fac_draconic: "assets/factions/fac_draconic.webp",
  fac_shadow: "assets/factions/fac_shadow.webp",
  fac_feral: "assets/factions/fac_feral.webp",
  fac_arcane: "assets/factions/fac_arcane.webp",
  fac_mecha: "assets/factions/fac_mecha.webp",
  combo: "assets/icons/kw_rush.webp",
  bond: "assets/ui/icon_constellation.webp"
};

const KW_ICON_KEYS = ["taunt", "rush", "ranged", "divine_shield", "lifesteal", "venom", "double_strike"];
const FACTION_KEYS = ["celestial", "draconic", "shadow", "feral", "arcane", "mecha"];

const sheetCache = new Map();
const texCache = new Map();

// Exact mcrework 8-direction formula: 0=South, 2=East, 4=North, 6=West
export function calculateDirection(dx, dy) {
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const sector = Math.round((90 - angle) / 45);
  return ((sector % 8) + 8) % 8;
}

export function getAnimFrames(sheet, dir, action) {
  if (!sheet || !sheet.animations) return null;
  const a = sheet.animations;
  return (
    a[`${dir}-${action}`] ||
    (action === 10 ? a[`${dir}-7`] || a[`${dir}-3`] : null) ||
    (action === 2 ? a[`${dir}-1`] : null) ||
    a[`${dir}-3`] ||
    a[`${dir}-0`] ||
    a["0-0"] ||
    null
  );
}

async function loadTex(relPath) {
  const full = resolveAsset(relPath);
  if (texCache.has(full)) return texCache.get(full);
  const tex = await PIXI.Assets.load(full);
  texCache.set(full, tex);
  return tex;
}

async function loadSheet(relPath) {
  const full = resolveAsset(relPath);
  if (sheetCache.has(full)) return sheetCache.get(full);
  const sheet = await PIXI.Assets.load(full);
  sheetCache.set(full, sheet);
  return sheet;
}

export async function preloadDuelAssets(arena, playerDeckIds, enemyDeckIds, onProgress) {
  const tasks = [];
  tasks.push({ key: "arena", kind: "tex", path: arena.image });

  for (const [k, p] of Object.entries(FRAMES_REL)) {
    tasks.push({ key: `frame:${k}`, kind: "tex", path: p });
  }
  for (const kw of KW_ICON_KEYS) {
    tasks.push({ key: `icon:${kw}`, kind: "tex", path: ICONS_REL[kw] });
  }
  for (const fk of FACTION_KEYS) {
    tasks.push({ key: `faction:${fk}`, kind: "tex", path: ICONS_REL[`fac_${fk}`] });
  }
  for (const [vk, vp] of Object.entries(VFX_REL)) {
    tasks.push({ key: `vfx:${vk}`, kind: "tex", path: vp });
  }

  const allCardIds = [...new Set([...playerDeckIds, ...enemyDeckIds])];
  const spriteMap = new Map();
  const artPaths = new Set();
  const effIds = new Set(COMMON_VFX_IDS);

  for (const cid of allCardIds) {
    const def = getCard(cid);
    if (!def) continue;
    if (def.art) artPaths.add(def.art);
    if (def.effectId) effIds.add(def.effectId);
    if (def.kind === "unit" && def.spriteId) {
      const folder = def.spriteType === "char" ? "characters" : "monsters";
      spriteMap.set(def.spriteId, `../assets/${folder}/${def.spriteId}/atlas.json`);
    }
  }

  for (const ap of artPaths) tasks.push({ key: `art:${ap}`, kind: "tex", path: ap });
  for (const [id, p] of spriteMap.entries()) tasks.push({ key: `sprite:${id}`, kind: "sheet", path: p });
  for (const eid of effIds) tasks.push({ key: `eff:${eid}`, kind: "sheet", path: `../assets/effects/${eid}/atlas.json` });

  const bundle = { arena: null, frames: {}, icons: {}, factions: {}, vfx: {}, arts: {}, sprites: {}, effects: {} };
  let done = 0;
  const total = tasks.length;

  await Promise.all(
    tasks.map(async (t) => {
      try {
        if (t.kind === "tex") {
          const tex = await loadTex(t.path);
          if (t.key === "arena") bundle.arena = tex;
          else if (t.key.startsWith("frame:")) bundle.frames[t.key.slice(6)] = tex;
          else if (t.key.startsWith("icon:")) bundle.icons[t.key.slice(5)] = tex;
          else if (t.key.startsWith("faction:")) bundle.factions[t.key.slice(8)] = tex;
          else if (t.key.startsWith("vfx:")) bundle.vfx[t.key.slice(4)] = tex;
          else if (t.key.startsWith("art:")) bundle.arts[t.key.slice(4)] = tex;
        } else {
          const sheet = await loadSheet(t.path);
          if (t.key.startsWith("sprite:")) bundle.sprites[t.key.slice(7)] = sheet;
          else if (t.key.startsWith("eff:")) bundle.effects[t.key.slice(4)] = sheet;
        }
      } catch (err) {
        console.warn("[Cards Assets] Failed:", t.path, err);
      } finally {
        done += 1;
        if (onProgress) onProgress(done, total);
      }
    })
  );

  return bundle;
}

// Dynamically loads a single card's art, 2.5D atlas, and VFX into an active duel bundle (used by GM live spawner)
export async function loadSingleCardAssets(cardDef, bundle) {
  if (!cardDef || !bundle) return;
  const jobs = [];
  if (cardDef.art && !bundle.arts[cardDef.art]) {
    jobs.push(loadTex(cardDef.art).then(tex => { bundle.arts[cardDef.art] = tex; }).catch(() => {}));
  }
  if (cardDef.kind === "unit" && cardDef.spriteId && !bundle.sprites[cardDef.spriteId]) {
    const folder = cardDef.spriteType === "char" ? "characters" : "monsters";
    jobs.push(
      loadSheet(`../assets/${folder}/${cardDef.spriteId}/atlas.json`)
        .then(s => { bundle.sprites[cardDef.spriteId] = s; })
        .catch(() => {})
    );
  }
  if (cardDef.effectId && !bundle.effects[String(cardDef.effectId)]) {
    jobs.push(
      loadSheet(`../assets/effects/${cardDef.effectId}/atlas.json`)
        .then(s => { bundle.effects[String(cardDef.effectId)] = s; })
        .catch(() => {})
    );
  }
  if (jobs.length) await Promise.all(jobs);
}
