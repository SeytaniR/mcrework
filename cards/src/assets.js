// Etheria Cards — Asset Preloader & mcrework Direction Helpers
import { FRAMES, COMMON_VFX_IDS, getAnyCard } from "./data.js";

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

async function loadTex(path) {
  if (texCache.has(path)) return texCache.get(path);
  const tex = await PIXI.Assets.load(path);
  texCache.set(path, tex);
  return tex;
}

async function loadSheet(path) {
  if (sheetCache.has(path)) return sheetCache.get(path);
  const sheet = await PIXI.Assets.load(path);
  sheetCache.set(path, sheet);
  return sheet;
}

export async function preloadDuelAssets(arena, playerDeckIds, enemyDeckIds, onProgress) {
  const tasks = [];
  tasks.push({ key: "arena", kind: "tex", path: arena.image });

  for (const [k, p] of Object.entries(FRAMES)) {
    tasks.push({ key: `frame:${k}`, kind: "tex", path: p });
  }

  const allCardIds = [...new Set([...playerDeckIds, ...enemyDeckIds])];
  const spriteKeys = new Set();
  const artPaths = new Set();
  const effIds = new Set(COMMON_VFX_IDS);

  for (const cid of allCardIds) {
    const def = getAnyCard(cid);
    if (!def) continue;
    if (def.art) artPaths.add(def.art);
    if (def.effectId) effIds.add(def.effectId);
    if (def.kind === "unit" && def.spriteId) {
      const folder = def.spriteType === "char" ? "characters" : "monsters";
      spriteKeys.add(`../assets/${folder}/${def.spriteId}/atlas.json|${def.spriteId}`);
    }
  }

  for (const ap of artPaths) {
    tasks.push({ key: `art:${ap}`, kind: "tex", path: ap });
  }
  for (const entry of spriteKeys) {
    const [p, id] = entry.split("|");
    tasks.push({ key: `sprite:${id}`, kind: "sheet", path: p });
  }
  for (const eid of effIds) {
    tasks.push({ key: `eff:${eid}`, kind: "sheet", path: `../assets/effects/${eid}/atlas.json` });
  }

  const bundle = { arena: null, frames: {}, arts: {}, sprites: {}, effects: {} };
  let done = 0;
  const total = tasks.length;

  await Promise.all(
    tasks.map(async (t) => {
      try {
        if (t.kind === "tex") {
          const tex = await loadTex(t.path);
          if (t.key === "arena") bundle.arena = tex;
          else if (t.key.startsWith("frame:")) bundle.frames[t.key.slice(6)] = tex;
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
