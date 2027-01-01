// Magic Etheria — Automated Repository Audit & Headless Core Unit Test Suite (v5.2.1)
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { createRng } from "../src/core/SeededRng.js";
import {
  createMatchState,
  validatePlayCard,
  validateAttack,
  resolveDamageOnUnit,
  computeSideSynergies,
  applyCommand
} from "../src/core/BattleRules.js";
import { LocalMatchTransport } from "../src/net/MatchTransport.js";
import { LocalStorageAdapter } from "../src/services/StorageAdapter.js";
import {
  getAiDifficulty,
  chooseBestSlot,
  scoreSpellPlay,
  chooseNextPlay,
  chooseNextAttack
} from "../src/core/EnemyAI.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const VERSION = "5.2.1";
let errors = 0;

function check(label, fn) {
  try {
    fn();
    console.log(`[PASS] ${label}`);
  } catch (err) {
    console.error(`[FAIL] ${label}:`, err.message);
    errors += 1;
  }
}

// 1. ESM syntax check across all source modules
const jsFiles = [
  "src/db.js", "src/state.js", "src/audio.js", "src/assets.js",
  "src/vfx.js", "src/duelEngine.js", "src/ui.js", "src/main.js",
  "src/i18n.js", "src/core/SeededRng.js", "src/core/BattleRules.js",
  "src/core/EnemyAI.js", "src/net/MatchTransport.js",
  "src/services/StorageAdapter.js", "admin/admin.js", "tests/run.js"
];
check(`ESM syntax (${jsFiles.length} files)`, () => {
  for (const jf of jsFiles) {
    const full = path.join(root, jf);
    assert.ok(fs.existsSync(full), `Missing JS file: ${jf}`);
    execSync(`node --input-type=module --check < "${full}"`, { stdio: "pipe", shell: "cmd.exe" });
  }
});

// 2. Zero-emoji, rebrand, and API-key leak audit
const textFiles = [
  "index.html", "jogador/index.html", "gm/index.html", "admin/index.html",
  "styles.css", "admin/admin.css", ...jsFiles,
  "data/cards_db.json", "data/locales/pt-BR.json", "data/locales/en-US.json",
  "AGENTS.md", "docs/ARCHITECTURE.md", "docs/GAME_DESIGN.md",
  "docs/DATA_SCHEMA.md", "docs/CHANGELOG.md",
  "manifest.json", "package.json", "capacitor.config.json"
];
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u2726\u2630\u2694\u26A1\u2699\u2728\u2764\u2B50\u2620\u2B06\u2713\u2715\u25B6\u25C0\u2B07]/gu;
check("Zero-emoji, brand & secret-leak guard", () => {
  for (const f of textFiles) {
    const txt = fs.readFileSync(path.join(root, f), "utf8");
    const em = txt.match(emojiRe) || [];
    assert.equal(em.length, 0, `Emoji found in ${f}: ${[...new Set(em)].join(" ")}`);
    const oldBrandRe = new RegExp(["Etheria", "Cards"].join("\\s+"), "gi");
    const bm = txt.match(oldBrandRe) || [];
    assert.equal(bm.length, 0, `Old brand found in ${f}`);
    const keyRe = new RegExp(["AQ", "Ab8RN"].join("\\."));
    assert.ok(!keyRe.test(txt), `API key leak detected in ${f}`);
  }
});

// 3. Database integrity
const db = JSON.parse(fs.readFileSync(path.join(root, "data/cards_db.json"), "utf8"));
check("Database integrity (units/factions/bonds/combos)", () => {
  const validFactions = new Set((db.synergies?.factions || []).map(f => f.id));
  const cardIds = new Set(db.cards.map(c => c.id));
  const units = db.cards.filter(c => c.kind === "unit");
  assert.ok(units.length >= 300, `Expected >=300 units, got ${units.length}`);
  assert.equal(db.cards.filter(c => /undefined/i.test(c.name || "")).length, 0, "Undefined card name");
  assert.equal(units.filter(u => !validFactions.has(u.faction)).length, 0, "Invalid faction");
  assert.equal((db.synergies?.bonds || []).filter(b => !b.cards.every(id => cardIds.has(id))).length, 0, "Invalid bond card ref");
});

// 3b. Campaign (4 acts, 25 canonical arenas) & 30-tier Season Pass integrity
check("Campaign (4 acts, 25 arenas) & Season Pass (30 tiers, 6 missions)", () => {
  const cardIds = new Set(db.cards.map(c => c.id));
  assert.equal((db.acts || []).length, 4, `Expected 4 acts, got ${(db.acts || []).length}`);
  assert.equal((db.arenas || []).length, 25, `Expected 25 arenas, got ${(db.arenas || []).length}`);
  const orders = new Set();
  for (const a of db.arenas) {
    assert.ok(a.order >= 1 && a.order <= 25 && !orders.has(a.order), `Invalid or duplicate arena order: ${a.id} (${a.order})`);
    orders.add(a.order);
    assert.ok(a.act >= 1 && a.act <= 4, `Invalid act for arena ${a.id}: ${a.act}`);
    assert.ok(typeof a.lore === "string" && a.lore.length > 15, `Missing lore for ${a.id}`);
    assert.ok(typeof a.bossIntro === "string" && a.bossIntro.length > 5, `Missing bossIntro for ${a.id}`);
    assert.ok(typeof a.bossDefeat === "string" && a.bossDefeat.length > 5, `Missing bossDefeat for ${a.id}`);
    assert.ok(a.rewards && typeof a.rewards.gold === "number" && typeof a.rewards.passXp === "number", `Missing rewards for ${a.id}`);
    assert.equal((a.deck || []).length, 12, `Expected 12-card deck for ${a.id}, got ${(a.deck || []).length}`);
    for (const cid of a.deck) {
      assert.ok(cardIds.has(cid), `Arena ${a.id} references invalid card ID: ${cid}`);
    }
  }
  assert.ok(db.seasonPass, "Missing seasonPass in cards_db.json");
  assert.equal((db.seasonPass.tiers || []).length, 30, `Expected 30 pass tiers, got ${(db.seasonPass.tiers || []).length}`);
  assert.equal((db.seasonPass.missions || []).length, 6, `Expected 6 pass missions, got ${(db.seasonPass.missions || []).length}`);
  assert.ok(fs.existsSync(path.join(root, "assets/ui/world_map_mc.jpg")), "Missing assets/ui/world_map_mc.jpg");
});

// 4. Assets, offline vendor, voices & living docs
check("Assets, vendor PixiJS, 42 voices & docs", () => {
  const assetPaths = new Set();
  for (const hf of ["index.html", "gm/index.html", "admin/index.html"]) {
    const txt = fs.readFileSync(path.join(root, hf), "utf8");
    for (const m of txt.matchAll(/(?:src|href)="((?:\.\.\/)?assets\/[^"?#]+)"/g)) {
      assetPaths.add(m[1].replace(/^\.\.\//, ""));
    }
    assert.ok(!txt.includes("cdnjs.cloudflare.com/ajax/libs/pixi.js"), `${hf} still depends on PixiJS CDN`);
  }
  for (const f of db.synergies.factions) assetPaths.add(f.icon);
  for (const r of db.synergies.roles) assetPaths.add(r.icon);
  for (const c of db.cards) assetPaths.add(c.art);
  for (const a of db.arenas) { assetPaths.add(a.image); assetPaths.add(a.commanderAvatar); }
  for (const ap of assetPaths) {
    assert.ok(fs.existsSync(path.join(root, ap)), `Missing asset: ${ap}`);
  }
  const pixi = path.join(root, "vendor/pixi.min.js");
  assert.ok(fs.existsSync(pixi) && fs.statSync(pixi).size > 400000, "Offline pixi.min.js missing or corrupt");

  const voicesDir = path.join(root, "assets/audio/voices");
  const mp3s = fs.readdirSync(voicesDir).filter(f => f.endsWith(".mp3"));
  assert.equal(mp3s.length, 42, `Expected 42 voices, got ${mp3s.length}`);
  for (const m of mp3s) {
    assert.ok(fs.statSync(path.join(voicesDir, m)).size > 4096, `Voice too small: ${m}`);
  }
  assert.ok(fs.existsSync(path.join(root, "assets/audio/voices/en-US/README.md")), "Missing en-US voice README");
  assert.ok(fs.existsSync(path.join(root, "assets/audio/bgm_menu.mp3")), "Missing bgm_menu.mp3");
  assert.ok(fs.existsSync(path.join(root, "assets/audio/bgm_battle.mp3")), "Missing bgm_battle.mp3");
  assert.ok(fs.existsSync(path.join(root, "manifest.json")), "Missing manifest.json");
  assert.ok(fs.existsSync(path.join(root, "capacitor.config.json")), "Missing capacitor.config.json");
});

// 5. CSS 60 FPS keyframe audit
check("CSS 60 FPS GPU-only @keyframes", () => {
  const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  const kfBlocks = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?\n\})/g)];
  assert.ok(kfBlocks.length >= 20, "Unexpected keyframe count");
  for (const m of kfBlocks) {
    assert.ok(!/box-shadow|filter\s*:/.test(m[2]), `Heavy property in @keyframes ${m[1]}`);
  }
});

// 6. DOM IDs cross-check
check("DOM IDs cross-check (gm/admin complete)", () => {
  const uiTxt = fs.readFileSync(path.join(root, "src/ui.js"), "utf8");
  const uiIds = [...new Set([...uiTxt.matchAll(/this\.\$\("([^"]+)"\)/g)].map(m => m[1]))];
  const gmHtml = fs.readFileSync(path.join(root, "gm/index.html"), "utf8");
  const gmMissing = uiIds.filter(id => !gmHtml.includes(`id="${id}"`));
  assert.equal(gmMissing.length, 0, `gm/index.html missing IDs: ${gmMissing.join(", ")}`);

  const idxHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const idxMissing = uiIds.filter(id => !idxHtml.includes(`id="${id}"`) && !id.startsWith("gm-"));
  assert.equal(idxMissing.length, 0, `index.html missing non-GM IDs: ${idxMissing.join(", ")}`);

  const admTxt = fs.readFileSync(path.join(root, "admin/admin.js"), "utf8");
  const admIds = [...new Set([...admTxt.matchAll(/\$\("([^"]+)"\)/g)].map(m => m[1]))];
  const admHtml = fs.readFileSync(path.join(root, "admin/index.html"), "utf8");
  const admMissing = admIds.filter(id => !admHtml.includes(`id="${id}"`) && !admTxt.includes(`id="${id}"`));
  assert.equal(admMissing.length, 0, `admin/index.html missing IDs: ${admMissing.join(", ")}`);
});

// 7. i18n key parity (pt-BR <-> en-US)
function flattenKeys(obj, prefix = "", out = new Set()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) flattenKeys(v, key, out);
    else out.add(key);
  }
  return out;
}
check("i18n key parity (pt-BR <-> en-US)", () => {
  const pt = JSON.parse(fs.readFileSync(path.join(root, "data/locales/pt-BR.json"), "utf8"));
  const en = JSON.parse(fs.readFileSync(path.join(root, "data/locales/en-US.json"), "utf8"));
  const ptKeys = flattenKeys(pt);
  const enKeys = flattenKeys(en);
  const missEn = [...ptKeys].filter(k => !enKeys.has(k));
  const missPt = [...enKeys].filter(k => !ptKeys.has(k));
  assert.equal(missEn.length, 0, `Missing in en-US: ${missEn.slice(0, 8).join(", ")}`);
  assert.equal(missPt.length, 0, `Missing in pt-BR: ${missPt.slice(0, 8).join(", ")}`);
});

// 8. Cache-busting consistency across all internal ESM imports (excluding tests/)
check(`Consistent ?v=${VERSION} on internal ESM imports`, () => {
  for (const jf of jsFiles.filter(f => !f.startsWith("tests/"))) {
    const txt = fs.readFileSync(path.join(root, jf), "utf8");
    for (const m of txt.matchAll(/from\s+["'](\.[^"']+)["']/g)) {
      assert.ok(m[1].endsWith(`?v=${VERSION}`), `Bad import version in ${jf}: ${m[1]}`);
    }
  }
});

// 9. Headless Core Unit Tests (SeededRng, BattleRules, MatchTransport, StorageAdapter)
const fakeCards = {
  tank_t: { id: "tank_t", kind: "unit", cost: 2, atk: 2, hp: 5, role: "tank", faction: "celestial", keywords: ["taunt"] },
  rush_v: { id: "rush_v", kind: "unit", cost: 2, atk: 1, hp: 2, role: "assassin", faction: "shadow", keywords: ["rush", "venom"] },
  shld_u: { id: "shld_u", kind: "unit", cost: 2, atk: 2, hp: 2, role: "bruiser", faction: "celestial", keywords: ["divine_shield"] },
  ls_ds: { id: "ls_ds", kind: "unit", cost: 3, atk: 3, hp: 4, role: "bruiser", faction: "draconic", keywords: ["rush", "lifesteal", "double_strike"] },
  mage_a: { id: "mage_a", kind: "unit", cost: 2, atk: 2, hp: 3, role: "mage", faction: "arcane", keywords: [] },
  mage_b: { id: "mage_b", kind: "unit", cost: 2, atk: 2, hp: 3, role: "mage", faction: "arcane", keywords: [] }
};

check("SeededRng determinism", () => {
  const r1 = createRng(1337);
  const r2 = createRng(1337);
  assert.deepEqual(r1.shuffle([1, 2, 3, 4, 5, 6, 7, 8]), r2.shuffle([1, 2, 3, 4, 5, 6, 7, 8]));
  assert.equal(r1.int(1, 100), r2.int(1, 100));
});

check("BattleRules: mana & occupied slot validation", () => {
  const st = createMatchState({ seed: 7, playerDeck: ["tank_t", "ls_ds", "tank_t", "ls_ds"], enemyDeck: ["tank_t", "tank_t", "tank_t"], config: { startMana: 2 }, cardLookup: fakeCards });
  const expensiveIdx = st.hands.player.findIndex(c => c.cost > 2);
  if (expensiveIdx >= 0) {
    assert.equal(validatePlayCard(st, "player", expensiveIdx, 0).reason, "no_mana");
  }
  const cheapIdx = st.hands.player.findIndex(c => c.cost <= 2);
  assert.equal(applyCommand(st, { type: "PLAY_UNIT", side: "player", handIdx: cheapIdx, slotIdx: 0 }, fakeCards).ok, true);
  assert.equal(validatePlayCard(st, "player", 0, 0).reason, "no_mana");
  st.mana.player = 5;
  assert.equal(validatePlayCard(st, "player", 0, 0).reason, "slot_occupied");
});

check("BattleRules: Taunt blocks commander & non-taunt target", () => {
  const st = createMatchState({ seed: 1, playerDeck: ["ls_ds", "ls_ds", "ls_ds", "ls_ds"], enemyDeck: ["tank_t", "mage_a", "mage_b"], config: { startMana: 6 }, cardLookup: fakeCards });
  applyCommand(st, { type: "PLAY_UNIT", side: "player", handIdx: 0, slotIdx: 0 }, fakeCards);
  st.board.enemy[0] = { ...fakeCards.tank_t, cardId: "tank_t", slotIdx: 0, dead: false, shield: false, attacksLeft: 1, frozen: false };
  st.board.enemy[1] = { ...fakeCards.mage_a, cardId: "mage_a", slotIdx: 1, dead: false, shield: false, attacksLeft: 1, frozen: false };
  assert.equal(validateAttack(st, "player", 0, "enemy_cmd", -1).reason, "taunt_blocks_commander");
  assert.equal(validateAttack(st, "player", 0, "enemy", 1).reason, "taunt_blocks_target");
  assert.equal(validateAttack(st, "player", 0, "enemy", 0).ok, true);
});

check("BattleRules: Divine Shield absorbs Venom; Venom kills unshielded", () => {
  const shielded = { ...fakeCards.shld_u, shield: true, dead: false };
  const r1 = resolveDamageOnUnit(shielded, 1, fakeCards.rush_v);
  assert.equal(r1.shieldBroken, true);
  assert.equal(r1.died, false);
  assert.equal(shielded.shield, false);

  const r2 = resolveDamageOnUnit(shielded, 1, fakeCards.rush_v);
  assert.equal(r2.lethalVenom, true);
  assert.equal(r2.died, true);
});

check("BattleRules: Rush + Double Strike + Lifesteal + Victory", () => {
  const st = createMatchState({ seed: 2, arena: { commanderHp: 6 }, playerDeck: ["ls_ds", "ls_ds", "ls_ds", "ls_ds"], enemyDeck: ["tank_t", "tank_t", "tank_t"], config: { startMana: 6, playerHp: 24 }, cardLookup: fakeCards });
  st.hp.player = 18;
  applyCommand(st, { type: "PLAY_UNIT", side: "player", handIdx: 0, slotIdx: 0 }, fakeCards);
  assert.equal(st.board.player[0].attacksLeft, 2);

  const a1 = applyCommand(st, { type: "ATTACK", attSide: "player", attSlot: 0, defSide: "enemy_cmd" }, fakeCards);
  assert.equal(a1.ok, true);
  assert.equal(st.hp.player, 21);
  assert.equal(st.hp.enemy, 3);

  const a2 = applyCommand(st, { type: "ATTACK", attSide: "player", attSlot: 0, defSide: "enemy_cmd" }, fakeCards);
  assert.equal(a2.ok, true);
  assert.equal(st.hp.player, 24);
  assert.equal(st.winner, "player");
  assert.ok(a2.events.some(e => e.type === "MATCH_ENDED" && e.winner === "player"));
});

check("BattleRules: Synergies (factions/roles/spellPower/bonds)", () => {
  const syn = computeSideSynergies([fakeCards.mage_a, fakeCards.mage_b], {
    factions: [{ id: "arcane" }],
    roles: [{ id: "mage" }],
    bonds: [{ id: "test_bond", cards: ["mage_a", "mage_b"] }],
    triggeredBonds: []
  });
  assert.equal(syn.activeFactions[0].id, "arcane");
  assert.equal(syn.activeRoles[0].id, "mage");
  assert.equal(syn.spellPower, 1);
  assert.equal(syn.readyBonds[0].id, "test_bond");
});

check("LocalMatchTransport & LocalStorageAdapter fallback", () => {
  const st = createMatchState({ seed: 9, playerDeck: ["mage_a", "mage_a", "mage_a", "mage_a"], enemyDeck: ["mage_b", "mage_b", "mage_b"], config: { startMana: 4 }, cardLookup: fakeCards });
  const tr = new LocalMatchTransport(st, fakeCards);
  const seen = [];
  tr.onEvent(ev => seen.push(ev.type));
  assert.equal(tr.send({ type: "PLAY_UNIT", side: "player", handIdx: 0, slotIdx: 0 }).ok, true);
  assert.equal(tr.send({ type: "END_TURN", side: "player" }).ok, true);
  assert.ok(seen.includes("UNIT_SUMMONED") && seen.includes("TURN_CHANGED"));

  const store = new LocalStorageAdapter();
  store.set("k1", "v1");
  assert.equal(store.get("k1"), "v1");
  store.remove("k1");
  assert.equal(store.get("k1"), null);
});

// 10. Regression guard: every spellType in cards_db.json is implemented in duelEngine.js
check("DuelEngine handles 100% of spellTypes in cards_db.json", () => {
  const engineSrc = fs.readFileSync(path.join(root, "src/duelEngine.js"), "utf8");
  const spellTypes = [...new Set(db.cards.filter(c => c.kind === "spell").map(c => c.spellType))];
  assert.ok(spellTypes.length >= 10, `Unexpected spellType count: ${spellTypes.length}`);
  const missing = spellTypes.filter(st => !engineSrc.includes(`case "${st}":`));
  assert.equal(missing.length, 0, `Unhandled spellTypes in duelEngine.js: ${missing.join(", ")}`);
});

// 11. Tactical EnemyAI unit tests
check("EnemyAI: difficulty scaling & slot placement", () => {
  assert.equal(getAiDifficulty({ act: 1 }), 0.55);
  assert.equal(getAiDifficulty({ act: 2 }), 0.75);
  assert.equal(getAiDifficulty({ act: 3 }), 0.90);
  assert.equal(getAiDifficulty({ act: 4 }), 1.0);
  assert.equal(chooseBestSlot([null, null, null, null], { role: "tank", keywords: ["taunt"] }), 1);
  assert.equal(chooseBestSlot([null, null, null, null], { role: "marksman", keywords: ["ranged"] }), 0);
});

check("EnemyAI: never wastes empty-board buffs or full-HP heal", () => {
  const emptyState = {
    enemyMana: 6,
    enemyBoard: [null, null, null, null],
    playerBoard: [null, null, null, null],
    enemyHp: 24,
    enemyMaxHp: 24,
    playerHp: 20,
    enemyDeck: ["u1"],
    maxHand: 5,
    cardsPlayedThisTurn: 0
  };
  for (const st of ["shield", "buff_fury", "buff_venom", "buff_taunt", "heal"]) {
    assert.equal(scoreSpellPlay({ kind: "spell", cost: 2, spellType: st }, emptyState).useless, true, `Should reject useless ${st}`);
  }
  emptyState.enemyHand = [{ id: "sp_s", kind: "spell", cost: 2, spellType: "shield" }];
  assert.equal(chooseNextPlay(emptyState, 1.0), null);
});

check("EnemyAI: summons unit BEFORE casting board-wide buff", () => {
  const st = {
    enemyMana: 5,
    enemyHand: [
      { id: "sp_s", kind: "spell", cost: 2, spellType: "shield" },
      { id: "u_b", kind: "unit", cost: 2, atk: 3, hp: 3, role: "bruiser", keywords: [] }
    ],
    enemyBoard: [null, null, null, null],
    playerBoard: [null, null, null, null],
    enemyHp: 20,
    enemyMaxHp: 24,
    playerHp: 20,
    enemyDeck: ["x"],
    maxHand: 5,
    cardsPlayedThisTurn: 0
  };
  const pick = chooseNextPlay(st, 1.0);
  assert.equal(pick.handIdx, 1, `Expected unit (idx 1) before shield spell, got ${pick.handIdx}`);
});

check("EnemyAI: exact lethal detection & strict Taunt obedience", () => {
  const mk = (slotIdx, atk, hp, extra = {}) => ({
    slotIdx, atk, hp, maxHp: hp, dead: false, frozen: false, attacksLeft: 1, shield: false, keywords: [], ...extra
  });
  const lethalState = {
    enemyBoard: [mk(0, 4, 4), mk(1, 3, 3), null, null],
    playerBoard: [mk(0, 2, 2), null, null, null],
    enemyHp: 20, enemyMaxHp: 24, playerHp: 7
  };
  const lMove = chooseNextAttack(lethalState, 1.0);
  assert.equal(lMove.targetType, "player_cmd");

  const tauntState = {
    enemyBoard: [mk(0, 8, 8), null, null, null],
    playerBoard: [mk(0, 1, 5, { keywords: ["taunt"] }), mk(1, 5, 1), null, null],
    enemyHp: 20, enemyMaxHp: 24, playerHp: 2
  };
  const tMove = chooseNextAttack(tauntState, 0.55);
  assert.equal(tMove.targetType, "player");
  assert.equal(tMove.targetSlot, 0);
});

check("EnemyAI: pops Divine Shield with low-ATK & matches Venom vs high-HP tank", () => {
  const mk = (slotIdx, atk, hp, extra = {}) => ({
    slotIdx, atk, hp, maxHp: hp, dead: false, frozen: false, attacksLeft: 1, shield: false, keywords: [], ...extra
  });
  const shieldState = {
    enemyBoard: [mk(0, 6, 6), mk(1, 1, 2), null, null],
    playerBoard: [mk(0, 2, 4, { shield: true, keywords: ["taunt"] }), null, null, null],
    enemyHp: 20, enemyMaxHp: 24, playerHp: 20
  };
  assert.equal(chooseNextAttack(shieldState, 1.0).attSlot, 1, "Expected 1-ATK unit to pop Divine Shield");

  const venomState = {
    enemyBoard: [mk(0, 1, 2, { keywords: ["venom"] }), null, null, null],
    playerBoard: [mk(0, 1, 1), mk(1, 3, 9), null, null],
    enemyHp: 20, enemyMaxHp: 24, playerHp: 20
  };
  assert.equal(chooseNextAttack(venomState, 1.0).targetSlot, 1, "Expected Venom unit to target 9-HP tank");
});

// 12. DuelEngine constructor smoke test (guards against v5.2.0 uninitialized field crash)
try {
  globalThis.document ??= { addEventListener() {}, getElementById() { return null; } };
  globalThis.window ??= { addEventListener() {}, ETHERIA_BASE: "./", ETHERIA_ROUTE: "player" };
  const { DuelEngine } = await import(`../src/duelEngine.js?v=${VERSION}`);
  const eng = new DuelEngine(null);
  assert.ok(Array.isArray(eng.tweens), "DuelEngine.tweens must be initialized array");
  assert.ok(Array.isArray(eng.floaters), "DuelEngine.floaters must be initialized array");
  assert.equal(eng.duelGen, 0, "DuelEngine.duelGen must start at 0");
  console.log("[PASS] DuelEngine constructor smoke test");
} catch (err) {
  console.error("[FAIL] DuelEngine constructor smoke test:", err.message);
  errors += 1;
}

if (errors > 0) {
  console.error(`\nFAILED: ${errors} check(s) failed.`);
  process.exit(1);
}
console.log("\nALL v5.2.1 AUDITS & UNIT TESTS PASSED!");
