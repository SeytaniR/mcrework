// Etheria Rush — PixiJS Asset Loader & mcrework Direction Helpers
import { HERO_MAP, ENEMIES_DB, COMMON_VFX_IDS } from "./data.js";

const sheetCache = new Map();
const textureCache = new Map();

// Exact direction formula from mcrework/web/main.js
// 0 = South (down), 2 = East (right), 4 = North (up), 6 = West (left)
export function calculateDirection(dx, dy) {
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const sector = Math.round((90 - angle) / 45);
  return ((sector % 8) + 8) % 8;
}

export function getAnimFrames(sheet, dir, action) {
  if (!sheet || !sheet.animations) return null;
  const anims = sheet.animations;
  return (
    anims[`${dir}-${action}`] ||
    (action === 10 ? anims[`${dir}-7`] || anims[`${dir}-3`] : null) ||
    (action === 2 ? anims[`${dir}-1`] : null) ||
    anims[`${dir}-3`] ||
    anims[`${dir}-0`] ||
    anims["0-0"] ||
    null
  );
}

async function loadSheet(path) {
  if (sheetCache.has(path)) return sheetCache.get(path);
  const sheet = await PIXI.Assets.load(path);
  sheetCache.set(path, sheet);
  return sheet;
}

async function loadTex(path) {
  if (textureCache.has(path)) return textureCache.get(path);
  const tex = await PIXI.Assets.load(path);
  textureCache.set(path, tex);
  return tex;
}

export async function preloadStageAssets(stage, squadIds, onProgress) {
  const tasks = [];
  const bgPath = stage.mapBg;
  tasks.push({ key: `bg:${bgPath}`, kind: "tex", path: bgPath });

  const uniqueHeroChars = new Set();
  const uniqueEffects = new Set(COMMON_VFX_IDS);
  for (const id of squadIds) {
    const h = HERO_MAP[id];
    if (!h) continue;
    uniqueHeroChars.add(h.charId);
    if (h.ult?.effectId) uniqueEffects.add(h.ult.effectId);
  }

  const uniqueEnemies = new Set();
  for (const wave of stage.waves) {
    for (const eid of wave) {
      uniqueEnemies.add(eid);
      const ed = ENEMIES_DB[eid];
      if (ed?.bossEffectId) uniqueEffects.add(ed.bossEffectId);
    }
  }

  for (const charId of uniqueHeroChars) {
    tasks.push({ key: `char:${charId}`, kind: "sheet", path: `../assets/characters/${charId}/atlas.json` });
  }
  for (const eid of uniqueEnemies) {
    const ed = ENEMIES_DB[eid];
    if (ed) tasks.push({ key: `enemy:${eid}`, kind: "sheet", path: ed.atlas });
  }
  for (const effId of uniqueEffects) {
    tasks.push({ key: `eff:${effId}`, kind: "sheet", path: `../assets/effects/${effId}/atlas.json` });
  }

  let done = 0;
  const total = tasks.length;
  const results = { bg: null, chars: {}, enemies: {}, effects: {} };

  await Promise.all(
    tasks.map(async (t) => {
      try {
        if (t.kind === "tex") {
          results.bg = await loadTex(t.path);
        } else {
          const s = await loadSheet(t.path);
          if (t.key.startsWith("char:")) results.chars[t.key.slice(5)] = s;
          if (t.key.startsWith("enemy:")) results.enemies[t.key.slice(6)] = s;
          if (t.key.startsWith("eff:")) results.effects[t.key.slice(4)] = s;
        }
      } catch (err) {
        console.warn("[Assets] Failed to load:", t.path, err);
      } finally {
        done += 1;
        if (onProgress) onProgress(done, total);
      }
    })
  );

  return results;
}
