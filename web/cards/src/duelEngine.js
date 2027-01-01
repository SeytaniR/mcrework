// Magic Etheria — 2.5D Tactical Card Duel Engine (PixiJS v7 · 60 FPS AAA Pooled VFX)
import { getCard, getConfig, getFactions, getRoleSynergyMeta, getBonds } from "./db.js?v=5.2.0";
import { cardState } from "./state.js?v=5.2.0";
import { sound } from "./audio.js?v=5.2.0";
import { calculateDirection, getAnimFrames, loadSingleCardAssets } from "./assets.js?v=5.2.0";
import { createRng } from "./core/SeededRng.js?v=5.2.0";
import { enemyHasTaunt as rulesEnemyHasTaunt } from "./core/BattleRules.js?v=5.2.0";
import { getAiDifficulty, chooseNextPlay, chooseNextAttack } from "./core/EnemyAI.js?v=5.2.0";
import { t } from "./i18n.js?v=5.2.0";

const ARENA_W = 420;
const ARENA_H = 540;
const SLOT_XS = [66, 162, 258, 354];
const ENEMY_Y = 166;
const PLAYER_Y = 384;
const ENEMY_CMD_POS = { x: ARENA_W / 2, y: 40 };
const PLAYER_CMD_POS = { x: ARENA_W / 2, y: 512 };
const FX_POOL_SIZE = 160;
const RING_POOL_SIZE = 18;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Generates soft pre-baked procedural textures once per session (never destroyed on clearLayers)
function createFxTextures() {
  const make = (w, h, draw) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    draw(ctx, w, h);
    return PIXI.Texture.from(c);
  };

  const glow = make(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.28, "rgba(255,255,255,0.72)");
    g.addColorStop(0.65, "rgba(255,255,255,0.18)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const spark = make(48, 16, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.55, "rgba(255,255,255,0.92)");
    g.addColorStop(1, "rgba(255,255,255,1)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.quadraticCurveTo(w * 0.62, 1, w, h / 2);
    ctx.quadraticCurveTo(w * 0.62, h - 1, 0, h / 2);
    ctx.fill();
  });

  const ring = make(128, 128, (ctx, w, h) => {
    const cx = w / 2, cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 42, cx, cy, 62);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.45, "rgba(255,255,255,0.95)");
    g.addColorStop(0.7, "rgba(255,255,255,0.65)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();
  });

  const star = make(64, 64, (ctx, w, h) => {
    ctx.translate(w / 2, h / 2);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 30);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,0.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 30 : 7;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  });

  const shard = make(24, 24, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(12, 1);
    ctx.lineTo(22, 12);
    ctx.lineTo(14, 23);
    ctx.lineTo(3, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.moveTo(12, 1);
    ctx.lineTo(22, 12);
    ctx.lineTo(12, 13);
    ctx.closePath();
    ctx.fill();
  });

  const slash = make(128, 64, (ctx, w, h) => {
    ctx.fillStyle = "rgba(255,255,255,0.98)";
    ctx.beginPath();
    ctx.moveTo(6, h - 8);
    ctx.quadraticCurveTo(w * 0.5, -4, w - 6, h - 10);
    ctx.quadraticCurveTo(w * 0.5, 24, 6, h - 8);
    ctx.closePath();
    ctx.fill();
    const g = ctx.createRadialGradient(w / 2, 16, 4, w / 2, 16, 56);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const rune = make(128, 128, (ctx, w, h) => {
    const cx = w / 2, cy = h / 2;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, cy);
    for (let k = 0; k < 2; k++) {
      ctx.rotate(k === 0 ? 0 : Math.PI / 4);
      ctx.strokeRect(-30, -30, 60, 60);
    }
    ctx.restore();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
    }
  });

  const pillar = make(64, 256, (ctx, w, h) => {
    const gx = ctx.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0, "rgba(255,255,255,0)");
    gx.addColorStop(0.5, "rgba(255,255,255,1)");
    gx.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gx;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "destination-in";
    const gy = ctx.createLinearGradient(0, 0, 0, h);
    gy.addColorStop(0, "rgba(255,255,255,0)");
    gy.addColorStop(0.35, "rgba(255,255,255,1)");
    gy.addColorStop(0.92, "rgba(255,255,255,1)");
    gy.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gy;
    ctx.fillRect(0, 0, w, h);
  });

  return { glow, spark, ring, star, shard, slash, rune, pillar };
}

export class DuelEngine {
  constructor(wrapEl) {
    this.wrap = wrapEl;
    this.app = null;
    this.root = null;
    this.bgLayer = null;
    this.atmosphereLayer = null;
    this.scorchLayer = null;
    this.ambientLayer = null;
    this.pedestalLayer = null;
    this.aimLayer = null;
    this.boardLayer = null;
    this.unitLayer = null;
    this.unitHudLayer = null;
    this.projLayer = null;
    this.vfxLayer = null;
    this.vfxAddLayer = null;
    this.textLayer = null;
    this.flashOverlay = null;
    this.fxTextures = null;

    this.active = false;
    this.busy = false;
    this.duelGen = 0;
    this.turn = "player";
    this.turnNum = 1;
    this.arena = null;
    this.assets = null;
    this.callbacks = {};

    this.playerHp = 24;
    this.playerMaxHp = 24;
    this.enemyHp = 22;
    this.enemyMaxHp = 22;
    this.playerMana = 2;
    this.playerMaxMana = 2;
    this.enemyMana = 1;
    this.enemyMaxMana = 1;
    this.maxManaCap = 8;
    this.maxHand = 5;

    this.playerDeck = [];
    this.enemyDeck = [];
    this.origPlayerDeck = [];
    this.origEnemyDeck = [];
    this.playerHand = [];
    this.enemyHand = [];

    this.board = {
      player: [null, null, null, null],
      enemy: [null, null, null, null]
    };
    this.pedestals = { player: [], enemy: [] };

    this.selectedHandIdx = null;
    this.selectedAttackerSlot = null;

    this.cardsPlayedThisTurn = { player: 0, enemy: 0 };
    this.activeSynergies = {
      player: { factions: {}, roles: {}, spellPower: 0, bonds: [] },
      enemy: { factions: {}, roles: {}, spellPower: 0, bonds: [] }
    };
    this.triggeredBonds = { player: new Set(), enemy: new Set() };

    this.ambientParticles = [];
    this.godRays = [];
    this.mistClouds = [];
    this.scorchMarks = [];
    this.auraTimer = 0;
    this.fxPool = [];
    this.ringPool = [];
    this.tempFx = [];
    const pendingTweens = this.tweens.splice(0);
    for (const tw of pendingTweens) {
      try { tw.resolve(); } catch (_) {}
    }
    this.floaters = [];
    this.tweens = [];
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.zoomExtra = 0;
    this.zoomTime = 0;
    this.zoomDur = 0.2;
    this.flashTime = 0;
    this.flashDur = 0.2;
    this.flashStartAlpha = 0;
    this.baseScale = 1;
    this.baseRootX = 0;
    this.baseRootY = 0;
    this.pulseTimer = 0;
    this.boundResize = () => this.resize();
  }

  ensureApp() {
    if (this.app) return;
    this.app = new PIXI.Application({
      width: ARENA_W,
      height: ARENA_H,
      backgroundColor: 0x050810,
      antialias: true,
      powerPreference: "high-performance",
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true
    });
    this.wrap.appendChild(this.app.view);

    if (!this.fxTextures) this.fxTextures = createFxTextures();

    this.root = new PIXI.Container();
    this.root.pivot.set(ARENA_W / 2, ARENA_H / 2);

    this.bgLayer = new PIXI.Container();
    this.atmosphereLayer = new PIXI.Container();
    this.scorchLayer = new PIXI.Container();
    this.ambientLayer = new PIXI.Container();
    this.pedestalLayer = new PIXI.Container();
    this.aimLayer = new PIXI.Graphics();
    this.boardLayer = new PIXI.Container();
    this.unitLayer = new PIXI.Container();
    this.unitLayer.sortableChildren = true;
    this.unitHudLayer = new PIXI.Container();
    this.projLayer = new PIXI.Container();
    this.vfxLayer = new PIXI.Container();
    this.vfxAddLayer = new PIXI.Container();
    this.textLayer = new PIXI.Container();

    this.flashOverlay = new PIXI.Sprite(PIXI.Texture.WHITE);
    this.flashOverlay.width = ARENA_W + 40;
    this.flashOverlay.height = ARENA_H + 40;
    this.flashOverlay.x = -20;
    this.flashOverlay.y = -20;
    this.flashOverlay.alpha = 0;
    this.flashOverlay.blendMode = PIXI.BLEND_MODES.ADD;

    this.root.addChild(
      this.bgLayer, this.atmosphereLayer, this.scorchLayer, this.ambientLayer, this.pedestalLayer, this.aimLayer,
      this.boardLayer, this.unitLayer, this.unitHudLayer, this.projLayer,
      this.vfxLayer, this.vfxAddLayer, this.textLayer, this.flashOverlay
    );
    this.app.stage.addChild(this.root);

    this.initPools();
    this.app.ticker.add((delta) => this.tick(delta));
    window.addEventListener("resize", this.boundResize);
    this.resize();
  }

  initPools() {
    this.fxPool = [];
    for (let i = 0; i < FX_POOL_SIZE; i++) {
      const sp = new PIXI.Sprite(this.fxTextures.glow);
      sp.anchor.set(0.5);
      sp.visible = false;
      sp.blendMode = PIXI.BLEND_MODES.ADD;
      this.vfxAddLayer.addChild(sp);
      this.fxPool.push({
        sp, active: false, vx: 0, vy: 0, gravity: 0, drag: 0.94,
        life: 0, maxLife: 1, startScale: 1, endScale: 0, startAlpha: 1,
        spin: 0, alignVel: false
      });
    }
    this.ringPool = [];
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const sp = new PIXI.Sprite(this.fxTextures.ring);
      sp.anchor.set(0.5);
      sp.visible = false;
      sp.blendMode = PIXI.BLEND_MODES.ADD;
      this.vfxAddLayer.addChild(sp);
      this.ringPool.push({
        sp, active: false, life: 0, maxLife: 0.4,
        startScale: 0.1, endScale: 1.5, startAlpha: 0.9
      });
    }
  }

  resize() {
    if (!this.app || !this.wrap) return;
    const rect = this.wrap.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.app.renderer.resize(rect.width, rect.height);
    this.baseScale = Math.min(rect.width / ARENA_W, rect.height / ARENA_H);
    this.baseRootX = rect.width / 2;
    this.baseRootY = rect.height / 2;
    this.root.scale.set(this.baseScale);
    this.root.x = this.baseRootX;
    this.root.y = this.baseRootY;
  }

  clearLayers() {
    if (!this.app) return;
    [
      this.bgLayer, this.atmosphereLayer, this.scorchLayer, this.ambientLayer, this.pedestalLayer,
      this.boardLayer, this.unitLayer, this.unitHudLayer, this.projLayer,
      this.vfxLayer, this.textLayer
    ].forEach((layer) => {
      while (layer.children.length > 0) {
        const ch = layer.removeChildAt(0);
        ch.destroy({ children: true, texture: false, baseTexture: false });
      }
    });
    if (this.aimLayer) this.aimLayer.clear();
    if (this.flashOverlay) this.flashOverlay.alpha = 0;
    for (let i = 0; i < this.fxPool.length; i++) {
      this.fxPool[i].active = false;
      this.fxPool[i].sp.visible = false;
    }
    for (let i = 0; i < this.ringPool.length; i++) {
      this.ringPool[i].active = false;
      this.ringPool[i].sp.visible = false;
    }
    for (let i = 0; i < this.tempFx.length; i++) {
      const sp = this.tempFx[i].sp;
      if (sp.parent) sp.parent.removeChild(sp);
      sp.destroy({ texture: false, baseTexture: false });
    }
    this.tempFx = [];
    this.board = { player: [null, null, null, null], enemy: [null, null, null, null] };
    this.pedestals = { player: [], enemy: [] };
    this.ambientParticles = [];
    this.godRays = [];
    this.mistClouds = [];
    this.scorchMarks = [];
    this.auraTimer = 0;
    const pendingTweens = this.tweens.splice(0);
    for (const tw of pendingTweens) {
      try { tw.resolve(); } catch (_) {}
    }
    this.floaters = [];
    this.tweens = [];
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.zoomTime = 0;
    this.zoomExtra = 0;
    this.flashTime = 0;
  }

  shuffle(arr) {
    if (this.rng) return this.rng.shuffle(arr);
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  startDuel(arena, playerDeckIds, assets, callbacks) {
    this.ensureApp();
    this.clearLayers();
    this.app.ticker.start();
    const cfg = getConfig();
    this.matchSeed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    this.rng = createRng(this.matchSeed);

    this.arena = arena;
    this.assets = assets;
    this.callbacks = callbacks || {};
    this.active = true;
    this.busy = false;
    this.duelGen += 1;
    this.turn = "player";
    this.turnNum = 1;

    this.playerHp = cfg.playerHp || 24;
    this.playerMaxHp = this.playerHp;
    this.enemyHp = arena.commanderHp || 22;
    this.enemyMaxHp = this.enemyHp;
    this.maxManaCap = cfg.maxMana || 8;
    this.maxHand = cfg.maxHand || 5;
    this.playerMaxMana = Math.min(this.maxManaCap, cfg.startMana || 2);
    this.playerMana = this.playerMaxMana;
    this.enemyMaxMana = 1;
    this.enemyMana = 1;

    this.origPlayerDeck = [...playerDeckIds];
    this.origEnemyDeck = [...(arena.deck || [])];
    this.playerDeck = this.shuffle(playerDeckIds);
    this.enemyDeck = this.shuffle(arena.deck || []);
    this.playerHand = [];
    this.enemyHand = [];
    this.selectedHandIdx = null;
    this.selectedAttackerSlot = null;
    this.cardsPlayedThisTurn = { player: 0, enemy: 0 };
    this.activeSynergies = {
      player: { factions: {}, roles: {}, spellPower: 0, bonds: [] },
      enemy: { factions: {}, roles: {}, spellPower: 0, bonds: [] }
    };
    this.triggeredBonds = { player: new Set(), enemy: new Set() };

    this.buildArenaBg();
    this.buildPedestals();
    this.buildAmbientParticles(arena.ambient);
    this.resize();
    this.pulseTimer = 0;
    if (this.app?.renderer) {
      try { this.app.renderer.render(this.app.stage); } catch (_) {}
    }

    for (let i = 0; i < 4; i++) this.drawCard("player");
    for (let i = 0; i < 3; i++) this.drawCard("enemy");

    this.emitState();
    this.showBanner(t("duel.your_turn"));
    this.spawnShockwave(ARENA_W / 2, ARENA_H / 2, 0xf5c542, 3.2, 520, 0.45);
    sound.playCardDraw();
    const preloadList = [...new Set([...playerDeckIds, ...(arena.deck || [])])].map(id => getCard(id)).filter(Boolean);
    sound.preloadVoices(preloadList);
  }

  stopDuel() {
    this.active = false;
    this.busy = false;
    this.duelGen += 1;
    sound.stopActiveVoice();
    this.clearLayers();
    if (this.app) this.app.ticker.stop();
  }

  // ---- POOLED ZERO-GC VFX HELPERS ----
  spawnParticles(x, y, opts = {}) {
    const count = opts.count || 12;
    const tex = this.fxTextures[opts.tex || "glow"] || this.fxTextures.glow;
    const colors = opts.colors || [0xf5c542, 0xffffff];
    const minSpd = opts.speedMin ?? 55;
    const maxSpd = opts.speedMax ?? 175;
    const lifeMin = opts.lifeMin ?? 0.35;
    const lifeMax = opts.lifeMax ?? 0.65;
    const sizeMin = opts.sizeMin ?? 0.25;
    const sizeMax = opts.sizeMax ?? 0.55;
    const blend = opts.blendMode ?? PIXI.BLEND_MODES.ADD;

    let spawned = 0;
    for (let i = 0; i < this.fxPool.length && spawned < count; i++) {
      const p = this.fxPool[i];
      if (p.active) continue;
      const ang = opts.baseAngle !== undefined
        ? opts.baseAngle + (Math.random() - 0.5) * (opts.spread ?? 1.0)
        : Math.random() * Math.PI * 2;
      const spd = minSpd + Math.random() * (maxSpd - minSpd);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      const sc = sizeMin + Math.random() * (sizeMax - sizeMin);

      p.active = true;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd + (opts.vyBias || 0);
      p.gravity = opts.gravity ?? 0;
      p.drag = opts.drag ?? 0.94;
      p.life = life;
      p.maxLife = life;
      p.startScale = sc;
      p.endScale = opts.endScale ?? (sc * 0.08);
      p.startAlpha = opts.alpha ?? 1;
      p.spin = opts.spin ? (Math.random() - 0.5) * opts.spin : 0;
      p.alignVel = !!opts.alignVel;

      p.sp.texture = tex;
      p.sp.tint = colors[spawned % colors.length];
      p.sp.blendMode = blend;
      p.sp.x = x + (Math.random() - 0.5) * (opts.jitterX || 8);
      p.sp.y = y + (Math.random() - 0.5) * (opts.jitterY || 8);
      p.sp.scale.set(sc);
      p.sp.alpha = p.startAlpha;
      p.sp.rotation = p.alignVel ? ang : Math.random() * Math.PI * 2;
      p.sp.visible = true;
      spawned++;
    }
  }

  spawnShockwave(x, y, color = 0xf5c542, endScale = 1.6, durMs = 380, startAlpha = 0.85) {
    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (r.active) continue;
      r.active = true;
      r.life = durMs / 1000;
      r.maxLife = r.life;
      r.startScale = 0.14;
      r.endScale = endScale;
      r.startAlpha = startAlpha;
      r.sp.tint = color;
      r.sp.x = x;
      r.sp.y = y;
      r.sp.scale.set(0.14);
      r.sp.alpha = startAlpha;
      r.sp.visible = true;
      return;
    }
  }

  spawnLightPillar(x, y, color = 0xfde047, width = 76, durMs = 460) {
    const sp = new PIXI.Sprite(this.fxTextures.pillar);
    sp.anchor.set(0.5, 0.92);
    sp.tint = color;
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.x = x;
    sp.y = y + 36;
    sp.width = width;
    sp.height = 380;
    this.vfxAddLayer.addChild(sp);
    this.tempFx.push({ sp, life: durMs / 1000, maxLife: durMs / 1000, kind: "pillar", baseW: width });
  }

  spawnSlashArc(x, y, angle = -0.35, color = 0xfff3b0, scale = 1.0) {
    const tex = this.assets?.vfx?.sword_slash || this.fxTextures.slash;
    const sp = new PIXI.Sprite(tex);
    sp.anchor.set(0.5);
    sp.tint = color;
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.x = x;
    sp.y = y - 16;
    sp.rotation = angle;
    const norm = tex === this.fxTextures.slash ? 1 : 0.62;
    sp.scale.set(scale * 0.65 * norm);
    this.vfxAddLayer.addChild(sp);
    this.tempFx.push({ sp, life: 0.26, maxLife: 0.26, kind: "slash", baseScale: scale * norm });
  }

  spawnFireBurst(x, y, scale = 1.0, tint = 0xffffff) {
    const tex = this.assets?.vfx?.fire_burst || this.fxTextures.glow;
    const sp = new PIXI.Sprite(tex);
    sp.anchor.set(0.5);
    sp.tint = tint;
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.x = x;
    sp.y = y - 10;
    sp.scale.set(0.28 * scale);
    this.vfxAddLayer.addChild(sp);
    this.tempFx.push({ sp, life: 0.42, maxLife: 0.42, kind: "burst", baseScale: scale });
    this.spawnScorchMark(x, y, 0xf97316, scale * 0.85);
  }

  spawnVoidVortex(x, y, color = 0xc084fc, scale = 1.0, durMs = 760) {
    const tex = this.assets?.vfx?.void_vortex || this.fxTextures.rune;
    const sp = new PIXI.Sprite(tex);
    sp.anchor.set(0.5);
    sp.tint = color;
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.x = x;
    sp.y = y;
    sp.scale.set(0.25 * scale);
    this.vfxAddLayer.addChild(sp);
    this.tempFx.push({ sp, life: durMs / 1000, maxLife: durMs / 1000, kind: "vortex", baseScale: scale });
  }

  spawnRunePulse(x, y, color = 0xf5c542, endScale = 1.25, durMs = 600) {
    const tex = this.assets?.vfx?.magic_circle || this.fxTextures.rune;
    const sp = new PIXI.Sprite(tex);
    sp.anchor.set(0.5);
    sp.tint = color;
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.x = x;
    sp.y = y + 6;
    const norm = tex === this.fxTextures.rune ? 1 : 0.52;
    sp.scale.set(0.24 * norm);
    this.vfxAddLayer.addChild(sp);
    this.tempFx.push({ sp, life: durMs / 1000, maxLife: durMs / 1000, kind: "rune", endScale: endScale * norm });
  }

  screenFlash(color = 0xffffff, alpha = 0.22, durMs = 200) {
    if (!this.flashOverlay) return;
    this.flashOverlay.tint = color;
    this.flashStartAlpha = alpha;
    this.flashDur = durMs / 1000;
    this.flashTime = this.flashDur;
  }

  zoomPunch(deltaScale = 0.036, durMs = 220) {
    this.zoomExtra = Math.max(this.zoomExtra, deltaScale);
    this.zoomDur = durMs / 1000;
    this.zoomTime = this.zoomDur;
  }

  shake(amp = 7, dur = 0.22) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  async hitStop(ms = 42) {
    await sleep(ms);
  }

  buildArenaBg() {
    if (this.assets.arena) {
      const sp = new PIXI.Sprite(this.assets.arena);
      const s = Math.max(ARENA_W / sp.texture.width, ARENA_H / sp.texture.height);
      sp.scale.set(s);
      sp.x = (ARENA_W - sp.width) / 2;
      sp.y = (ARENA_H - sp.height) / 2;
      sp.eventMode = "static";
      sp.on("pointertap", (ev) => this.onArenaBgTap(ev));
      this.bgLayer.addChild(sp);
    }
    const tint = new PIXI.Graphics();
    tint.beginFill(0x050814, 0.14);
    tint.drawRect(0, 0, ARENA_W, ARENA_H);
    tint.endFill();
    this.bgLayer.addChild(tint);
    this.buildAtmosphere(this.arena?.ambient || "sakura");
  }

  buildAtmosphere(kind) {
    const rayCol = kind === "fireflies" ? 0x5eead4 : (kind === "embers" ? 0xfb923c : 0xffe8a3);
    const mistCol = kind === "fireflies" ? 0x2dd4bf : (kind === "embers" ? 0xea580c : 0xfde68a);

    // 3 diagonal volumetric god-rays swaying gently across the battlefield
    for (let i = 0; i < 3; i++) {
      const sp = new PIXI.Sprite(this.fxTextures.pillar);
      sp.anchor.set(0.5, 0.0);
      sp.tint = rayCol;
      sp.blendMode = PIXI.BLEND_MODES.ADD;
      sp.x = 70 + i * 145;
      sp.y = -40;
      sp.width = 96 + i * 18;
      sp.height = 680;
      sp.rotation = -0.26 + i * 0.04;
      sp.alpha = kind === "embers" ? 0.08 : 0.12;
      this.atmosphereLayer.addChild(sp);
      this.godRays.push({ sp, baseX: sp.x, baseAlpha: sp.alpha, phase: i * 1.9 });
    }

    // 4 drifting mist / heat haze clouds
    for (let i = 0; i < 4; i++) {
      const sp = new PIXI.Sprite(this.fxTextures.glow);
      sp.anchor.set(0.5);
      sp.tint = mistCol;
      sp.blendMode = PIXI.BLEND_MODES.ADD;
      sp.x = (i * 140) % (ARENA_W + 120) - 60;
      sp.y = 110 + i * 118;
      sp.scale.set(2.8 + (i % 2) * 0.8, 1.35);
      sp.alpha = kind === "fireflies" ? 0.13 : (kind === "embers" ? 0.1 : 0.075);
      this.atmosphereLayer.addChild(sp);
      this.mistClouds.push({ sp, vx: (i % 2 === 0 ? 1 : -1) * (10 + i * 3), baseAlpha: sp.alpha, phase: i * 1.4 });
    }
  }

  spawnScorchMark(x, y, color = 0xf97316, scale = 1.0) {
    const sp = new PIXI.Sprite(this.fxTextures.glow);
    sp.anchor.set(0.5);
    sp.tint = color;
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.x = x;
    sp.y = y + 8;
    sp.scale.set(scale * 1.5, scale * 0.85);
    sp.alpha = 0.42;
    this.scorchLayer.addChild(sp);
    this.scorchMarks.push({ sp, life: 3.4, maxLife: 3.4, baseAlpha: 0.42 });
  }

  buildPedestals() {
    const makeSide = (side, yPos) => {
      for (let i = 0; i < 4; i++) {
        const x = SLOT_XS[i];
        const c = new PIXI.Container();
        c.x = x;
        c.y = yPos;
        c.eventMode = "static";
        c.cursor = "pointer";
        c.hitArea = new PIXI.Rectangle(-44, -68, 88, 126);

        if (this.assets?.vfx?.pedestal) {
          const pedSp = new PIXI.Sprite(this.assets.vfx.pedestal);
          pedSp.anchor.set(0.5);
          pedSp.width = 96;
          pedSp.height = 70;
          pedSp.y = 24;
          pedSp.alpha = 0.88;
          c.addChild(pedSp);
        }

        const base = new PIXI.Graphics();
        base.lineStyle(1.4, side === "player" ? 0x38bdf8 : 0xf87171, 0.28);
        base.beginFill(side === "player" ? 0x0b162c : 0x220c14, 0.2);
        base.drawRoundedRect(-40, -24, 80, 74, 12);
        base.endFill();
        c.addChild(base);

        const highlight = new PIXI.Graphics();
        highlight.visible = false;
        highlight.lineStyle(3, side === "player" ? 0x34d399 : 0xf87171, 0.95);
        highlight.beginFill(side === "player" ? 0x34d399 : 0xf87171, 0.18);
        highlight.drawRoundedRect(-43, -27, 86, 80, 14);
        highlight.endFill();
        c.addChild(highlight);

        const runeTex = this.assets?.vfx?.magic_circle || this.fxTextures.rune;
        const runeSp = new PIXI.Sprite(runeTex);
        runeSp.anchor.set(0.5);
        runeSp.y = 22;
        runeSp.scale.set(runeTex === this.fxTextures.rune ? 0.56 : 0.36);
        runeSp.tint = side === "player" ? 0x38bdf8 : 0xf87171;
        runeSp.blendMode = PIXI.BLEND_MODES.ADD;
        runeSp.alpha = 0.24;
        c.addChild(runeSp);

        c.on("pointertap", () => this.onSlotTap(side, i));
        this.pedestalLayer.addChild(c);
        this.pedestals[side].push({ container: c, highlight, runeSp, x, y: yPos });
      }
    };
    makeSide("enemy", ENEMY_Y);
    makeSide("player", PLAYER_Y);
  }

  buildAmbientParticles(kind) {
    const count = 36;
    for (let i = 0; i < count; i++) {
      const isStar = i % 5 === 0;
      const sp = new PIXI.Sprite(isStar ? this.fxTextures.star : this.fxTextures.glow);
      sp.anchor.set(0.5);
      sp.blendMode = PIXI.BLEND_MODES.ADD;
      if (kind === "sakura") {
        sp.tint = i % 2 === 0 ? 0xffb7d5 : 0xffe49e;
        sp.scale.set(isStar ? 0.16 : 0.14 + Math.random() * 0.1);
      } else if (kind === "fireflies") {
        sp.tint = i % 2 === 0 ? 0x5eead4 : 0x99f6e4;
        sp.scale.set(0.14 + Math.random() * 0.14);
      } else {
        sp.tint = i % 3 === 0 ? 0xfef08a : 0xf97316;
        sp.scale.set(0.13 + Math.random() * 0.13);
      }
      sp.x = Math.random() * ARENA_W;
      sp.y = Math.random() * ARENA_H;
      sp.alpha = 0.5;
      this.ambientLayer.addChild(sp);
      this.ambientParticles.push({
        sp, kind,
        vx: kind === "sakura" ? 16 + Math.random() * 14 : (Math.random() - 0.5) * 16,
        vy: kind === "sakura" ? 20 + Math.random() * 18 : (kind === "embers" ? -(24 + Math.random() * 26) : (Math.random() - 0.5) * 14),
        phase: Math.random() * Math.PI * 2,
        baseAlpha: 0.32 + Math.random() * 0.42
      });
    }
  }

  drawCard(side) {
    const deck = side === "player" ? this.playerDeck : this.enemyDeck;
    const hand = side === "player" ? this.playerHand : this.enemyHand;
    if (hand.length >= this.maxHand) return false;
    if (deck.length === 0) {
      const orig = side === "player" ? this.origPlayerDeck : this.origEnemyDeck;
      if (!orig || orig.length === 0) return false;
      const fresh = this.shuffle([...orig]);
      deck.push(...fresh);
      const fy = side === "player" ? PLAYER_Y : ENEMY_Y;
      this.spawnFloater(ARENA_W / 2, fy, t("duel.deck_reshuffled"), 0x7dd3fc, false);
    }
    const id = deck.pop();
    const def = side === "player" ? cardState.getEffectiveCard(id) : getCard(id);
    if (!def) return false;
    hand.push({ ...def, keywords: [...(def.keywords || [])] });
    return true;
  }

  selectHandCard(idx) {
    if (!this.active || this.busy || this.turn !== "player") return;
    if (this.selectedHandIdx === idx) {
      this.selectedHandIdx = null;
    } else {
      const card = this.playerHand[idx];
      if (!card || card.cost > this.playerMana) {
        if (this.callbacks.onHint) this.callbacks.onHint(t("duel.hint_no_mana"));
        return;
      }
      this.selectedHandIdx = idx;
      this.selectedAttackerSlot = null;
      sound.playClick();
    }
    this.updateHighlights();
    this.emitState();
  }

  async onArenaBgTap(ev) {
    if (!this.active || this.busy || this.turn !== "player") return;
    if (this.selectedHandIdx !== null) {
      const card = this.playerHand[this.selectedHandIdx];
      if (card && card.kind === "spell") {
        await this.castPlayerSpell(this.selectedHandIdx);
        return;
      }
    }
    if (ev?.global) {
      const loc = this.root.toLocal(ev.global);
      this.spawnRunePulse(loc.x, loc.y, 0x7dd3fc, 0.45, 360);
      this.spawnParticles(loc.x, loc.y, {
        count: 6, tex: "spark", colors: [0xfff3b0, 0x38bdf8],
        speedMin: 35, speedMax: 95, sizeMin: 0.2, sizeMax: 0.36, lifeMin: 0.2, lifeMax: 0.34, alignVel: true
      });
    }
  }

  async onSlotTap(side, slotIdx) {
    if (!this.active || this.busy || this.turn !== "player") return;

    if (this.selectedHandIdx !== null) {
      const card = this.playerHand[this.selectedHandIdx];
      if (!card) return;
      if (card.kind === "spell") {
        await this.castPlayerSpell(this.selectedHandIdx);
        return;
      }
      if (side === "player" && !this.board.player[slotIdx]) {
        await this.playPlayerUnit(this.selectedHandIdx, slotIdx);
        return;
      }
      this.selectedHandIdx = null;
      this.updateHighlights();
      this.emitState();
      return;
    }

    if (this.selectedAttackerSlot !== null) {
      const att = this.board.player[this.selectedAttackerSlot];
      if (side === "player" && slotIdx === this.selectedAttackerSlot) {
        this.selectedAttackerSlot = null;
        this.updateHighlights();
        this.emitState();
        return;
      }
      if (side === "enemy" && this.board.enemy[slotIdx] && att) {
        const hasTaunt = this.enemyHasTaunt();
        if (hasTaunt && !this.board.enemy[slotIdx].keywords.includes("taunt")) {
          if (this.callbacks.onHint) this.callbacks.onHint(t("duel.hint_taunt"));
          return;
        }
        const attIdx = this.selectedAttackerSlot;
        this.selectedAttackerSlot = null;
        this.updateHighlights();
        await this.runAttackSequence("player", attIdx, "enemy", slotIdx);
        return;
      }
      if (side === "player" && this.board.player[slotIdx]?.attacksLeft > 0 && !this.board.player[slotIdx].frozen) {
        this.selectedAttackerSlot = slotIdx;
        sound.playClick();
        this.updateHighlights();
        this.emitState();
        return;
      }
    }

    if (side === "player") {
      const u = this.board.player[slotIdx];
      if (u && u.attacksLeft > 0 && !u.frozen) {
        this.selectedAttackerSlot = slotIdx;
        sound.playClick();
        this.updateHighlights();
        this.emitState();
      } else if (u && u.frozen) {
        if (this.callbacks.onHint) this.callbacks.onHint(t("duel.hint_frozen"));
      } else if (u && u.attacksLeft <= 0) {
        if (this.callbacks.onHint) this.callbacks.onHint(t("duel.hint_sleep"));
      }
    }
  }

  async onEnemyCommanderTap() {
    if (!this.active || this.busy || this.turn !== "player") return;
    if (this.selectedAttackerSlot === null) {
      if (this.selectedHandIdx !== null && this.playerHand[this.selectedHandIdx]?.kind === "spell") {
        await this.castPlayerSpell(this.selectedHandIdx);
      }
      return;
    }
    if (this.enemyHasTaunt()) {
      if (this.callbacks.onHint) this.callbacks.onHint(t("duel.hint_taunt_cmd"));
      return;
    }
    const idx = this.selectedAttackerSlot;
    this.selectedAttackerSlot = null;
    this.updateHighlights();
    await this.runAttackSequence("player", idx, "enemy_cmd", -1);
  }

  enemyHasTaunt() {
    return rulesEnemyHasTaunt(this.board.enemy);
  }

  updateHighlights() {
    const selHand = this.selectedHandIdx !== null ? this.playerHand[this.selectedHandIdx] : null;
    const selAtt = this.selectedAttackerSlot !== null ? this.board.player[this.selectedAttackerSlot] : null;
    const enemyTaunt = this.enemyHasTaunt();

    for (let i = 0; i < 4; i++) {
      const pPed = this.pedestals.player[i];
      const ePed = this.pedestals.enemy[i];
      const pOpen = !!(selHand && selHand.kind === "unit" && !this.board.player[i]);
      const eUnit = this.board.enemy[i];
      const eValid = !!(selAtt && eUnit && (!enemyTaunt || eUnit.keywords.includes("taunt")));
      pPed.highlight.visible = pOpen;
      ePed.highlight.visible = eValid;
    }

    if (this.callbacks.onEnemyCmdTargetable) {
      this.callbacks.onEnemyCmdTargetable(!!(selAtt && !enemyTaunt));
    }
    if (this.callbacks.onHint) {
      if (selHand && selHand.kind === "unit") this.callbacks.onHint(t("duel.hint_place_unit"));
      else if (selHand && selHand.kind === "spell") this.callbacks.onHint(t("duel.hint_cast_spell"));
      else if (selAtt) this.callbacks.onHint(enemyTaunt ? t("duel.hint_attack_taunt") : t("duel.hint_attack_any"));
      else this.callbacks.onHint("");
    }
  }

  drawAimLines() {
    const g = this.aimLayer;
    g.clear();
    if (this.selectedAttackerSlot === null || this.turn !== "player" || this.busy) return;
    const att = this.board.player[this.selectedAttackerSlot];
    if (!att || att.dead) return;
    const enemyTaunt = this.enemyHasTaunt();
    const targets = [];
    for (let i = 0; i < 4; i++) {
      const e = this.board.enemy[i];
      if (e && !e.dead && (!enemyTaunt || e.keywords.includes("taunt"))) targets.push({ x: e.homeX, y: e.homeY });
    }
    if (!enemyTaunt) targets.push({ x: ENEMY_CMD_POS.x, y: ENEMY_CMD_POS.y + 18 });

    const pulse = 0.55 + 0.35 * Math.sin(this.pulseTimer * 8);
    g.lineStyle(2.2, 0xfbbf24, pulse * 0.65);
    const sx = att.homeX;
    const sy = att.homeY - 36;
    const dashOffset = (this.pulseTimer * 60) % 18;
    for (const t of targets) {
      const mx = (sx + t.x) / 2;
      const my = (sy + t.y) / 2 - 22;
      const steps = 14;
      for (let s = 0; s < steps; s += 2) {
        const u1 = Math.min(1, Math.max(0, (s / steps) + dashOffset / 280));
        const u2 = Math.min(1, u1 + 0.065);
        const x1 = (1 - u1) * (1 - u1) * sx + 2 * (1 - u1) * u1 * mx + u1 * u1 * t.x;
        const y1 = (1 - u1) * (1 - u1) * sy + 2 * (1 - u1) * u1 * my + u1 * u1 * t.y;
        const x2 = (1 - u2) * (1 - u2) * sx + 2 * (1 - u2) * u2 * mx + u2 * u2 * t.x;
        const y2 = (1 - u2) * (1 - u2) * sy + 2 * (1 - u2) * u2 * my + u2 * u2 * t.y;
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
      }
    }
  }

  renderUnitKwBar(kwBar, keywords) {
    if (!kwBar) return;
    while (kwBar.children.length > 0) {
      const ch = kwBar.removeChildAt(0);
      ch.destroy({ texture: false, baseTexture: false });
    }
    const keys = (keywords || []).filter(k => this.assets.icons?.[k]).slice(0, 4);
    const size = 14;
    const gap = 2;
    const totalW = keys.length * size + Math.max(0, keys.length - 1) * gap;
    keys.forEach((k, i) => {
      const sp = new PIXI.Sprite(this.assets.icons[k]);
      sp.anchor.set(0.5);
      sp.width = size;
      sp.height = size;
      sp.x = -totalW / 2 + size / 2 + i * (size + gap);
      sp.y = 0;
      kwBar.addChild(sp);
    });
  }

  createBoardVisual(cardDef, side, x, y) {
    // 1. Perspective Card-Pedestal lying on the arena floor
    const cardWrap = new PIXI.Container();
    cardWrap.x = x;
    cardWrap.y = y + 14;

    const halo = new PIXI.Sprite(this.fxTextures.glow);
    halo.anchor.set(0.5);
    halo.width = 132;
    halo.height = 148;
    halo.tint = cardDef.rarity === "SSR" ? 0xfbbf24 : (side === "player" ? 0x34d399 : 0xf87171);
    halo.blendMode = PIXI.BLEND_MODES.ADD;
    halo.alpha = 0;
    cardWrap.addChild(halo);

    const glow = new PIXI.Graphics();
    glow.lineStyle(3, cardDef.rarity === "SSR" ? 0xfbbf24 : (side === "player" ? 0x34d399 : 0xf87171), 0.92);
    glow.drawRoundedRect(-41, -53, 82, 106, 10);
    glow.visible = false;
    cardWrap.addChild(glow);

    const artTex = this.assets.arts[cardDef.art];
    if (artTex) {
      const isSsrArt = cardDef.rarity === "SSR";
      const maskY = isSsrArt ? -42 : -45;
      const maskH = isSsrArt ? 52 : 58;
      const art = new PIXI.Sprite(artTex);
      const mask = new PIXI.Graphics();
      mask.beginFill(0xffffff);
      mask.drawRoundedRect(-31, maskY, 62, maskH, 5);
      mask.endFill();
      cardWrap.addChild(mask);

      const scaleCover = cardDef.isCreatureArt
        ? Math.min(60 / artTex.width, (maskH - 2) / artTex.height)
        : Math.max(64 / artTex.width, (maskH + 2) / artTex.height);
      art.scale.set(scaleCover);
      art.anchor.set(0.5);
      art.y = isSsrArt ? -18 : -16;
      art.mask = mask;
      cardWrap.addChild(art);
    }

    const fTex = this.assets.frames[cardDef.rarity] || this.assets.frames.R;
    if (fTex) {
      const fSp = new PIXI.Sprite(fTex);
      fSp.anchor.set(0.5);
      fSp.width = 78;
      fSp.height = 104;
      cardWrap.addChild(fSp);
    }

    const statusOverlay = new PIXI.Graphics();
    cardWrap.addChild(statusOverlay);
    cardWrap.scale.set(1, 0.68);
    cardWrap.alpha = 0.92;
    this.boardLayer.addChild(cardWrap);

    // 2. Always-Alive 2.5D Standing Sprite (enlarged +22% to +32% by rarity)
    const standWrap = new PIXI.Container();
    standWrap.x = x;
    standWrap.y = y + 14;
    standWrap.zIndex = Math.round(standWrap.y);
    standWrap.visible = true;

    const standShadow = new PIXI.Graphics();
    standShadow.beginFill(0x000000, 0.52);
    standShadow.drawEllipse(0, 2, 32, 11);
    standShadow.endFill();
    standWrap.addChild(standShadow);

    const sheet = this.assets.sprites[cardDef.spriteId] || null;
    const initDir = side === "player" ? 4 : 0;
    const frames = getAnimFrames(sheet, initDir, 0);
    let sprite;
    if (frames && frames.length > 0) {
      sprite = new PIXI.AnimatedSprite(frames);
      sprite.animationSpeed = 0.16;
      sprite.play();
    } else {
      sprite = new PIXI.Sprite(this.assets.arts[cardDef.art] || PIXI.Texture.WHITE);
    }
    sprite.anchor.set(cardDef.anchor?.[0] ?? 0.5, cardDef.anchor?.[1] ?? 0.88);
    const frameH = sprite.texture?.height || 90;
    const rarityBoost = cardDef.rarity === "SSR" ? 1.32 : (cardDef.rarity === "SR" ? 1.26 : 1.22);
    const desiredH = (cardDef.targetH || 86) * rarityBoost;
    const sc = Math.min(1.75, Math.max(0.62, desiredH / frameH));
    sprite.scale.set(sc);
    standWrap.addChild(sprite);

    const shieldBubble = new PIXI.Graphics();
    shieldBubble.lineStyle(2.4, 0x7dd3fc, 0.85);
    shieldBubble.beginFill(0x38bdf8, 0.14);
    shieldBubble.drawEllipse(0, -44, 34, 48);
    shieldBubble.endFill();
    shieldBubble.visible = false;
    standWrap.addChild(shieldBubble);

    this.unitLayer.addChild(standWrap);

    // 3. Crisp Front HUD Plate above 2.5D sprites (never occluded)
    const hudWrap = new PIXI.Container();
    hudWrap.x = x;
    hudWrap.y = y + 46;

    const namePill = new PIXI.Graphics();
    namePill.beginFill(0x090d18, 0.88);
    namePill.lineStyle(1.1, 0xe5be67, 0.58);
    namePill.drawRoundedRect(-34, -10, 68, 18, 6);
    namePill.endFill();
    hudWrap.addChild(namePill);

    const rawName = String(cardDef.name || "");
    const shortName = rawName.length > 13 ? `${rawName.slice(0, 12)}…` : rawName;
    const nameTxt = new PIXI.Text(shortName, {
      fontFamily: "Cinzel, Georgia, serif", fontSize: 7.8, fontWeight: "900",
      fill: 0xfff7e0, stroke: 0x000000, strokeThickness: 2
    });
    nameTxt.anchor.set(0.5);
    nameTxt.y = -1;
    hudWrap.addChild(nameTxt);

    const kwBar = new PIXI.Container();
    kwBar.y = 13;
    hudWrap.addChild(kwBar);

    const facTex = cardDef.faction && this.assets.factions?.[cardDef.faction];
    if (facTex) {
      const fIco = new PIXI.Sprite(facTex);
      fIco.anchor.set(0.5);
      fIco.width = 15;
      fIco.height = 15;
      fIco.x = -36;
      fIco.y = -18;
      hudWrap.addChild(fIco);
    }

    const atkBg = new PIXI.Graphics();
    atkBg.beginFill(0xd97706);
    atkBg.lineStyle(1.5, 0xfff0be);
    atkBg.drawCircle(-36, 0, 11.5);
    atkBg.endFill();
    hudWrap.addChild(atkBg);
    const atkTxt = new PIXI.Text(String(cardDef.atk), { fontFamily: "Cinzel, Georgia, serif", fontSize: 11.5, fontWeight: "900", fill: 0xffffff });
    atkTxt.anchor.set(0.5);
    atkTxt.x = -36; atkTxt.y = 0;
    hudWrap.addChild(atkTxt);

    const hpBg = new PIXI.Graphics();
    hpBg.beginFill(0xb91c1c);
    hpBg.lineStyle(1.5, 0xfff0be);
    hpBg.drawCircle(36, 0, 11.5);
    hpBg.endFill();
    hudWrap.addChild(hpBg);
    const hpTxt = new PIXI.Text(String(cardDef.hp), { fontFamily: "Cinzel, Georgia, serif", fontSize: 11.5, fontWeight: "900", fill: 0xffffff });
    hpTxt.anchor.set(0.5);
    hpTxt.x = 36; hpTxt.y = 0;
    hudWrap.addChild(hpTxt);

    this.unitHudLayer.addChild(hudWrap);

    return { cardWrap, hudWrap, halo, glow, atkTxt, hpTxt, kwBar, statusOverlay, standWrap, shieldBubble, sprite, sheet, dir: initDir, action: 0, inCombat: false };
  }

  refreshUnitCard(u) {
    if (!u || u.dead || !u.cardWrap || u.cardWrap.destroyed || !u.statusOverlay || u.statusOverlay.destroyed) return;
    u.atkTxt.text = String(u.atk);
    u.hpTxt.text = String(u.hp);
    const activeKws = (u.keywords || []).filter(k => k !== "divine_shield" || u.shield);
    this.renderUnitKwBar(u.kwBar, activeKws);
    if (u.shieldBubble) u.shieldBubble.visible = !!u.shield;
    if (u.sprite) u.sprite.tint = u.frozen ? 0x93c5fd : 0xffffff;
    u.statusOverlay.clear();
    if (u.shield) {
      u.statusOverlay.lineStyle(2.8, 0x7dd3fc, 0.95);
      u.statusOverlay.drawRoundedRect(-38, -50, 76, 100, 9);
    }
    if (u.keywords.includes("taunt")) {
      u.statusOverlay.lineStyle(2.4, 0xfbbf24, 0.72);
      u.statusOverlay.drawRoundedRect(-42, -54, 84, 108, 11);
    }
    if (u.frozen) {
      u.statusOverlay.beginFill(0x7dd3fc, 0.30);
      u.statusOverlay.drawRoundedRect(-38, -50, 76, 100, 9);
      u.statusOverlay.endFill();
    }
    const ready = u.side === "player" && this.turn === "player" && u.attacksLeft > 0 && !u.frozen;
    u.glow.visible = ready;
    if (!ready) {
      u.halo.alpha = 0;
      u.cardWrap.y = u.homeY + 14;
    }
  }

  setSpriteAnim(u, dir, action, loop = true, speed = 0.18) {
    if (!u || u.dead || !u.sprite || u.sprite.destroyed) return;
    if (u.dir === dir && u.action === action) return;
    u.dir = dir;
    u.action = action;
    if (!u.sprite.textures) return;
    const frames = getAnimFrames(u.sheet, dir, action);
    if (!frames || frames.length === 0) return;
    u.sprite.textures = frames;
    u.sprite.loop = loop;
    u.sprite.animationSpeed = speed;
    u.sprite.gotoAndPlay(0);
  }

  tween(durationMs, onUpdate) {
    if (!this.active) return Promise.resolve();
    return new Promise((resolve) => {
      const start = performance.now();
      this.tweens.push({ start, durationMs, onUpdate, resolve });
    });
  }

  async riseFromCard(u, isSummon = false) {
    if (!u || u.dead || !u.standWrap || u.standWrap.destroyed) return;
    u.inCombat = true;
    u.standWrap.visible = true;
    u.standWrap.x = u.homeX;
    u.standWrap.y = u.homeY + 14;
    u.standWrap.zIndex = Math.round(u.standWrap.y);
    u.cardWrap.alpha = 0.72;
    const col = u.card.rarity === "SSR" ? 0xfbbf24 : (u.side === "player" ? 0x38bdf8 : 0xf87171);

    if (isSummon) {
      sound.playRise25D();
      this.spawnRunePulse(u.homeX, u.homeY + 12, col, 1.15, 460);
      this.spawnParticles(u.homeX, u.homeY + 10, {
        count: 14, tex: "star", colors: [col, 0xffffff],
        speedMin: 40, speedMax: 110, vyBias: -65, sizeMin: 0.18, sizeMax: 0.38, lifeMin: 0.34, lifeMax: 0.58
      });
      await this.tween(240, (t) => {
        const alpha = Math.min(1, t * 1.6);
        // Smooth overshoot pop: 0.15 -> 1.08 -> 1.0
        const s = t < 0.7
          ? 0.15 + (0.93) * (1 - Math.pow(1 - t / 0.7, 3))
          : 1.08 - 0.08 * ((t - 0.7) / 0.3);
        u.standWrap.alpha = alpha;
        u.standWrap.scale.set(s);
      });
      u.standWrap.alpha = 1;
      u.standWrap.scale.set(1);
    } else if (u.standWrap.scale.x < 1.06) {
      sound.playRise25D();
      this.spawnRunePulse(u.homeX, u.homeY + 12, col, 0.92, 300);
      this.spawnParticles(u.homeX, u.homeY + 10, {
        count: 8, tex: "spark", colors: [col, 0xffffff],
        speedMin: 35, speedMax: 85, vyBias: -45, sizeMin: 0.16, sizeMax: 0.32, lifeMin: 0.25, lifeMax: 0.42
      });
      const startS = u.standWrap.scale.x || 1;
      await this.tween(160, (t) => {
        const e = 1 - Math.pow(1 - t, 3);
        u.standWrap.scale.set(startS + (1.13 - startS) * e);
      });
      u.standWrap.scale.set(1.13);
    }
  }

  async foldIntoCard(u) {
    if (!u || u.dead || !u.standWrap || u.standWrap.destroyed) return;
    const startS = u.standWrap.scale.x || 1;
    await this.tween(150, (t) => {
      if (!u.standWrap || u.standWrap.destroyed) return;
      const e = 1 - Math.pow(1 - t, 2);
      u.standWrap.scale.set(startS + (1.0 - startS) * e);
    });
    if (u.dead || !u.standWrap || u.standWrap.destroyed) return;
    u.standWrap.visible = true;
    u.standWrap.alpha = 1;
    u.standWrap.scale.set(1);
    u.standWrap.x = u.homeX;
    u.standWrap.y = u.homeY + 14;
    u.standWrap.zIndex = Math.round(u.standWrap.y);
    this.setSpriteAnim(u, u.side === "player" ? 4 : 0, 0, true, 0.16);
    u.cardWrap.alpha = 0.92;
    u.cardWrap.scale.set(1, 0.68);
    u.inCombat = false;
    this.refreshUnitCard(u);
  }

  async runUnitTo(u, tx, ty, speedPx = 440) {
    if (!u || u.dead || !u.standWrap || u.standWrap.destroyed) return;
    const sx = u.standWrap.x;
    const sy = u.standWrap.y;
    const dist = Math.hypot(tx - sx, ty - sy);
    if (dist < 4) return;
    const dir = calculateDirection(tx - sx, ty - sy);
    this.setSpriteAnim(u, dir, 2, true, 0.24);
    const dur = Math.max(150, Math.min(480, (dist / speedPx) * 1000));
    let trailAcc = 0;
    await this.tween(dur, (t) => {
      if (!u.standWrap || u.standWrap.destroyed) return;
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      u.standWrap.x = sx + (tx - sx) * e;
      u.standWrap.y = sy + (ty - sy) * e;
      u.standWrap.zIndex = Math.round(u.standWrap.y);
      trailAcc++;
      if (trailAcc % 3 === 0) {
        this.spawnParticles(u.standWrap.x, u.standWrap.y - 2, {
          count: 1, tex: "glow", colors: [u.card.rarity === "SSR" ? 0xfbbf24 : 0xcbd5e1],
          speedMin: 8, speedMax: 28, sizeMin: 0.2, sizeMax: 0.34, lifeMin: 0.2, lifeMax: 0.32, alpha: 0.55
        });
      }
    });
  }

  async fireProjectile(fromX, fromY, toX, toY, color = 0x38bdf8, arcHeight = 28) {
    const gen = this.duelGen;
    const wrap = new PIXI.Container();
    const aura = new PIXI.Sprite(this.fxTextures.glow);
    aura.anchor.set(0.5);
    aura.tint = color;
    aura.blendMode = PIXI.BLEND_MODES.ADD;
    aura.scale.set(0.75);
    const core = new PIXI.Sprite(this.fxTextures.star);
    core.anchor.set(0.5);
    core.tint = 0xffffff;
    core.blendMode = PIXI.BLEND_MODES.ADD;
    core.scale.set(0.38);
    wrap.addChild(aura, core);
    wrap.x = fromX;
    wrap.y = fromY - 38;
    this.projLayer.addChild(wrap);
    sound.playShoot();

    let step = 0;
    const sy = fromY - 38;
    const ey = toY - 26;
    await this.tween(240, (t) => {
      const arc = Math.sin(t * Math.PI) * arcHeight;
      wrap.x = fromX + (toX - fromX) * t;
      wrap.y = sy + (ey - sy) * t - arc;
      core.rotation += 0.35;
      step++;
      if (step % 2 === 0) {
        this.spawnParticles(wrap.x, wrap.y, {
          count: 2, tex: "spark", colors: [color, 0xffffff],
          speedMin: 10, speedMax: 45, sizeMin: 0.24, sizeMax: 0.42, lifeMin: 0.16, lifeMax: 0.28, alignVel: true
        });
      }
    });
    if (wrap.parent) wrap.parent.removeChild(wrap);
    wrap.destroy({ children: true, texture: false, baseTexture: false });
    if (gen !== this.duelGen || !this.active) return;
    this.spawnShockwave(toX, toY - 22, color, 0.9, 260, 0.85);
    this.spawnParticles(toX, toY - 22, {
      count: 10, tex: "spark", colors: [color, 0xffffff],
      speedMin: 60, speedMax: 165, sizeMin: 0.28, sizeMax: 0.55, lifeMin: 0.22, lifeMax: 0.38, alignVel: true
    });
  }

  async showSpellShowcase(card) {
    const gen = this.duelGen;
    const tex = this.assets.arts[card.art];
    const frameTex = this.assets.frames.SPELL || this.assets.frames.SR;
    if (!tex) return;
    const box = new PIXI.Container();
    box.x = ARENA_W / 2;
    box.y = ARENA_H / 2 - 20;
    const art = new PIXI.Sprite(tex);
    art.anchor.set(0.5);
    art.width = 96;
    art.height = 96;
    art.y = -18;
    box.addChild(art);
    if (frameTex) {
      const fr = new PIXI.Sprite(frameTex);
      fr.anchor.set(0.5);
      fr.width = 116;
      fr.height = 154;
      box.addChild(fr);
    }
    this.vfxLayer.addChild(box);
    this.spawnRunePulse(ARENA_W / 2, ARENA_H / 2 - 20, 0x38bdf8, 1.9, 440);
    await this.tween(320, (t) => {
      if (box.destroyed) return;
      const e = 1 - Math.pow(1 - t, 3);
      box.scale.set(0.55 + 0.55 * e);
      box.alpha = t < 0.7 ? 1 : (1 - (t - 0.7) / 0.3);
    });
    if (box.parent) box.parent.removeChild(box);
    if (!box.destroyed) box.destroy({ children: true, texture: false, baseTexture: false });
    if (gen !== this.duelGen || !this.active) return;
  }

  spawnFloater(x, y, text, color = 0xffffff, big = false) {
    const t = new PIXI.Text(text, {
      fontFamily: "Cinzel, Georgia, serif", fontSize: big ? 22 : 14.5, fontWeight: "900",
      fill: color, stroke: 0x050914, strokeThickness: 4.5
    });
    t.anchor.set(0.5);
    t.x = x + (Math.random() - 0.5) * 14;
    t.y = y - 24;
    t.scale.set(0.35);
    this.textLayer.addChild(t);
    this.floaters.push({ sp: t, vy: big ? -68 : -48, life: 0.92, maxLife: 0.92, age: 0 });
  }

  spawnShatter(x, y, color = 0xf5c542) {
    sound.playShatter();
    this.spawnShockwave(x, y, color, 1.45, 360, 0.9);
    this.spawnParticles(x, y, {
      count: 24, tex: "shard", colors: [color, 0xffffff, 0xfde68a],
      speedMin: 80, speedMax: 210, gravity: 310, drag: 0.96,
      sizeMin: 0.42, sizeMax: 0.85, lifeMin: 0.45, lifeMax: 0.8, spin: 12,
      blendMode: PIXI.BLEND_MODES.NORMAL
    });
    this.spawnParticles(x, y, {
      count: 8, tex: "glow", colors: [color, 0xe0f2fe],
      speedMin: 20, speedMax: 65, vyBias: -60, sizeMin: 0.28, sizeMax: 0.5, lifeMin: 0.55, lifeMax: 0.9
    });
  }

  playVfx(effectId, x, y, opts = {}) {
    const sheet = this.assets.effects[String(effectId)] || this.assets.effects["10008"];
    if (!sheet) return;
    const frames = sheet.animations?.play || Object.values(sheet.textures || {});
    if (!frames || frames.length === 0) return;
    const sp = new PIXI.AnimatedSprite(frames);
    sp.anchor.set(0.5);
    sp.x = x; sp.y = y;
    const maxDim = Math.max(sp.texture?.width || 120, sp.texture?.height || 120);
    sp.scale.set(Math.min(1.25, Math.max(0.45, (opts.targetSize || 150) / maxDim)));
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.loop = false;
    sp.animationSpeed = opts.speed || 0.48;
    sp.onComplete = () => { if (sp.parent) sp.parent.removeChild(sp); sp.destroy({ texture: false, baseTexture: false }); };
    this.vfxLayer.addChild(sp);
    sp.play();
  }


  // ---- 3 SYNERGY & COMBO SYSTEMS ----
  getSpellPower(side) {
    return this.activeSynergies[side]?.spellPower || 0;
  }

  getActiveSynergySummary(side) {
    const alive = this.board[side].filter(u => u && !u.dead);
    const facCounts = {};
    const roleCounts = {};
    for (const u of alive) {
      if (u.card.faction) facCounts[u.card.faction] = (facCounts[u.card.faction] || 0) + 1;
      if (u.card.role) roleCounts[u.card.role] = (roleCounts[u.card.role] || 0) + 1;
    }
    const items = [];
    for (const f of getFactions()) {
      const cnt = facCounts[f.id] || 0;
      if (cnt >= 2) {
        const tierObj = cnt >= 3 ? f.tiers[1] : f.tiers[0];
        items.push({
          kind: "faction", id: f.id, label: f.label, icon: f.icon, color: f.color,
          count: cnt, target: cnt >= 3 ? 3 : 2, tier: cnt >= 3 ? 2 : 1, desc: tierObj?.desc || ""
        });
      }
    }
    const roleIds = ["tank", "bruiser", "assassin", "marksman", "mage", "support"];
    for (const rid of roleIds) {
      const cnt = roleCounts[rid] || 0;
      const meta = getRoleSynergyMeta(rid);
      if (meta && cnt >= (meta.count || 2)) {
        items.push({
          kind: "role", id: rid, label: meta.label.split(" ")[0], icon: meta.icon, color: meta.color,
          count: cnt, target: meta.count || 2, tier: 1, desc: meta.desc || ""
        });
      }
    }
    for (const bid of (this.triggeredBonds[side] || [])) {
      const bond = getBonds().find(b => b.id === bid);
      if (bond) {
        items.push({
          kind: "bond", id: bond.id, label: bond.name, icon: "assets/ui/icon_constellation.webp",
          color: bond.color || "#fde047", count: 2, target: 2, tier: 2, desc: bond.desc || ""
        });
      }
    }
    return { items, spellPower: this.getSpellPower(side) };
  }

  async recomputeSynergies(side, newlyUnit = null) {
    const alive = this.board[side].filter(u => u && !u.dead);
    const prev = this.activeSynergies[side];
    const facCounts = {};
    const roleCounts = {};
    for (const u of alive) {
      if (u.card.faction) facCounts[u.card.faction] = (facCounts[u.card.faction] || 0) + 1;
      if (u.card.role) roleCounts[u.card.role] = (roleCounts[u.card.role] || 0) + 1;
    }

    const nextFac = {};
    const nextRole = {};
    let spellPower = 0;
    const fxY = side === "player" ? PLAYER_Y : ENEMY_Y;
    const foesSide = side === "player" ? "enemy" : "player";

    // Compute active faction tiers
    const facMetaMap = {};
    for (const f of getFactions()) {
      facMetaMap[f.id] = f;
      const cnt = facCounts[f.id] || 0;
      const t2 = f.tiers?.[1]?.count || 3;
      const t1 = f.tiers?.[0]?.count || 2;
      const tier = cnt >= t2 ? 2 : (cnt >= t1 ? 1 : 0);
      if (tier > 0) {
        nextFac[f.id] = tier;
        const tierObj = f.tiers[tier - 1];
        spellPower += Number(tierObj.spellPower || 0);
        const prevTier = prev.factions[f.id] || 0;
        if (tier > prevTier) {
          this.spawnShockwave(ARENA_W / 2, fxY, parseInt((f.color || "#f5c542").replace("#", ""), 16), 2.1, 400, 0.8);
          this.spawnFloater(ARENA_W / 2, fxY - 26, `${f.label.toUpperCase()} (${cnt})`, parseInt((f.color || "#f5c542").replace("#", ""), 16), true);
          await this.runSynergyEffect(side, foesSide, tierObj.effect, alive.filter(u => u.card.faction === f.id), newlyUnit);
        }
      }
    }

    // Compute active role synergies
    const roleMetaMap = {};
    for (const rid of ["tank", "bruiser", "assassin", "marksman", "mage", "support"]) {
      const m = getRoleSynergyMeta(rid);
      if (!m) continue;
      roleMetaMap[rid] = m;
      const cnt = roleCounts[rid] || 0;
      if (cnt >= (m.count || 2)) {
        nextRole[rid] = 1;
        spellPower += Number(m.spellPower || 0);
        if (!prev.roles[rid]) {
          const shortLbl = (m.label || rid).split(" ")[0].toUpperCase();
          this.spawnFloater(ARENA_W / 2, fxY + 12, `${shortLbl} (${cnt})`, parseInt((m.color || "#38bdf8").replace("#", ""), 16), false);
          await this.runSynergyEffect(side, foesSide, m.effect, alive.filter(u => u.card.role === rid), newlyUnit);
        }
      }
    }

    // Differential aura application (idempotent, never kills unit on aura loss)
    for (const u of alive) {
      let targetAtk = 0;
      let targetHp = 0;
      const ft = nextFac[u.card.faction] || 0;
      if (ft > 0) {
        const tierObj = facMetaMap[u.card.faction]?.tiers?.[ft - 1];
        if (tierObj) {
          targetAtk += Number(tierObj.bonusAtk || 0);
          targetHp += Number(tierObj.bonusHp || 0);
        }
      }
      if (nextRole[u.card.role]) {
        const rm = roleMetaMap[u.card.role];
        if (rm) {
          targetAtk += Number(rm.bonusAtk || 0);
          targetHp += Number(rm.bonusHp || 0);
        }
      }
      const dAtk = targetAtk - (u.auraAtk || 0);
      const dHp = targetHp - (u.auraHp || 0);
      if (dAtk !== 0 || dHp !== 0) {
        u.auraAtk = targetAtk;
        u.auraHp = targetHp;
        u.atk = Math.max(0, u.atk + dAtk);
        u.maxHp = Math.max(1, u.maxHp + dHp);
        u.hp = dHp >= 0 ? u.hp + dHp : Math.max(1, Math.min(u.maxHp, u.hp + dHp));
        this.refreshUnitCard(u);
      }
    }

    this.activeSynergies[side] = { factions: nextFac, roles: nextRole, spellPower, bonds: [...this.triggeredBonds[side]] };
  }

  async runSynergyEffect(side, foesSide, effect, groupUnits, newlyUnit) {
    if (!effect || effect === "none") return;
    const foes = this.board[foesSide].filter(x => x && !x.dead);
    switch (effect) {
      case "heal_cmd_2": this.healCommander(side, 2); break;
      case "heal_cmd_3": this.healCommander(side, 3); break;
      case "dmg_cmd_2": this.damageCommander(foesSide, 2); break;
      case "draw_1": this.drawCard(side); sound.playCardDraw(); break;
      case "shield_all":
        for (const u of groupUnits) { u.shield = true; this.refreshUnitCard(u); }
        break;
      case "shield_newest":
        if (newlyUnit && !newlyUnit.dead) { newlyUnit.shield = true; this.refreshUnitCard(newlyUnit); }
        break;
      case "venom_newest":
        if (newlyUnit && !newlyUnit.dead && !newlyUnit.keywords.includes("venom")) {
          newlyUnit.keywords.push("venom"); this.refreshUnitCard(newlyUnit);
        }
        break;
      case "lifesteal_all":
        for (const u of groupUnits) {
          if (!u.keywords.includes("lifesteal")) { u.keywords.push("lifesteal"); this.refreshUnitCard(u); }
        }
        break;
      case "rush_all":
        for (const u of groupUnits) {
          if (!u.keywords.includes("rush")) u.keywords.push("rush");
          if (u.attacksLeft <= 0 && !u.frozen) u.attacksLeft = 1;
          this.refreshUnitCard(u);
        }
        break;
      case "aoe_2":
        for (const f of foes) {
          this.playVfx(410, f.homeX, f.homeY - 12, { targetSize: 120 });
          await this.applyUnitDamage(f, 2);
        }
        break;
      case "snipe_2":
        if (foes.length > 0) {
          const t = [...foes].sort((a, b) => a.hp - b.hp)[0];
          await this.fireProjectile(ARENA_W / 2, side === "player" ? PLAYER_Y : ENEMY_Y, t.homeX, t.homeY, 0x34d399, 20);
          await this.applyUnitDamage(t, 2);
        }
        break;
    }
  }

  async triggerTurnCombo(side, card, unitOrNull = null) {
    if (!card?.combo) return;
    const p = Math.max(1, Number(card.comboPower) || 1);
    const foesSide = side === "player" ? "enemy" : "player";
    const foes = this.board[foesSide].filter(x => x && !x.dead);
    const fxX = unitOrNull ? unitOrNull.homeX : ARENA_W / 2;
    const fxY = unitOrNull ? unitOrNull.homeY : (side === "player" ? PLAYER_Y : ENEMY_Y);

    sound.playRise25D();
    if (side === "player") cardState.recordDuelMetric("synergiesTriggered", 1);
    this.spawnParticles(fxX, fxY, {
      count: 16, tex: "star", colors: [0xfff3b0, 0xf59e0b, 0x38bdf8],
      speedMin: 60, speedMax: 165, sizeMin: 0.24, sizeMax: 0.48
    });
    this.spawnFloater(fxX, fxY - 34, "COMBO!", 0xfde047, true);

    switch (card.combo) {
      case "combo_buff": {
        const target = (unitOrNull && !unitOrNull.dead)
          ? unitOrNull
          : this.board[side].filter(x => x && !x.dead).sort((a, b) => b.atk - a.atk)[0];
        if (target && !target.dead) {
          target.atk += p; target.hp += p; target.maxHp += p;
          this.refreshUnitCard(target);
          this.spawnFloater(target.homeX, target.homeY, `+${p}/+${p}`, 0xfde047);
        }
        break;
      }
      case "combo_snipe":
        if (foes.length > 0) {
          const t = [...foes].sort((a, b) => b.hp - a.hp)[0];
          await this.fireProjectile(fxX, fxY, t.homeX, t.homeY, 0xf59e0b, 26);
          await this.applyUnitDamage(t, p + this.getSpellPower(side));
        } else {
          this.damageCommander(foesSide, p + this.getSpellPower(side));
        }
        break;
      case "combo_aoe":
        for (const f of foes) {
          this.playVfx(410, f.homeX, f.homeY - 10, { targetSize: 115 });
          await this.applyUnitDamage(f, p + this.getSpellPower(side));
        }
        break;
      case "combo_draw":
        for (let i = 0; i < p; i++) this.drawCard(side);
        sound.playCardDraw();
        this.spawnFloater(fxX, fxY - 10, `+${p} CARTA`, 0x7dd3fc);
        break;
      case "combo_shield":
        if (unitOrNull && !unitOrNull.dead) {
          unitOrNull.shield = true;
          this.refreshUnitCard(unitOrNull);
          this.spawnFloater(fxX, fxY, "ESCUDO!", 0x7dd3fc);
        }
        break;
      case "combo_rush":
        if (unitOrNull && !unitOrNull.dead) {
          if (!unitOrNull.keywords.includes("rush")) unitOrNull.keywords.push("rush");
          unitOrNull.attacksLeft = Math.max(unitOrNull.attacksLeft, unitOrNull.keywords.includes("double_strike") ? 2 : 1);
          this.refreshUnitCard(unitOrNull);
          this.spawnFloater(fxX, fxY, "ÍMPETO!", 0xfb923c);
        }
        break;
    }
    await sleep(160);
  }

  async playBondCinematic(uA, uB, bond) {
    const gen = this.duelGen;
    const colHex = parseInt((bond.color || "#fde047").replace("#", ""), 16);
    sound.playLegendReveal();
    if (uA?.side === "player") cardState.recordDuelMetric("synergiesTriggered", 1);
    this.showBanner(`VÍNCULO: ${bond.name.toUpperCase()}`);
    this.screenFlash(colHex, 0.22, 260);
    this.zoomPunch(0.036, 260);
    this.spawnVoidVortex(uA.homeX, uA.homeY, colHex, 0.72, 640);
    this.spawnVoidVortex(uB.homeX, uB.homeY, colHex, 0.72, 640);
    this.spawnLightPillar(uA.homeX, uA.homeY, colHex, 72, 520);
    this.spawnLightPillar(uB.homeX, uB.homeY, colHex, 72, 520);
    this.spawnShockwave(uA.homeX, uA.homeY, colHex, 1.8, 420, 0.9);
    this.spawnShockwave(uB.homeX, uB.homeY, colHex, 1.8, 420, 0.9);

    const beam = new PIXI.Graphics();
    beam.lineStyle(5, colHex, 0.95);
    beam.moveTo(uA.homeX, uA.homeY - 12);
    beam.lineTo(uB.homeX, uB.homeY - 12);
    beam.lineStyle(2, 0xffffff, 1);
    beam.moveTo(uA.homeX, uA.homeY - 12);
    beam.lineTo(uB.homeX, uB.homeY - 12);
    this.vfxAddLayer.addChild(beam);
    this.spawnParticles((uA.homeX + uB.homeX) / 2, (uA.homeY + uB.homeY) / 2 - 12, {
      count: 26, tex: "star", colors: [0xffffff, colHex],
      speedMin: 70, speedMax: 195, sizeMin: 0.26, sizeMax: 0.56
    });
    await this.tween(440, (t) => { if (!beam.destroyed) beam.alpha = 1 - t; });
    if (beam.parent) beam.parent.removeChild(beam);
    if (!beam.destroyed) beam.destroy();
    if (gen !== this.duelGen || !this.active) return;
  }

  async checkAndTriggerBonds(side) {
    const alive = this.board[side].filter(u => u && !u.dead);
    const foesSide = side === "player" ? "enemy" : "player";
    const foes = this.board[foesSide].filter(u => u && !u.dead);

    for (const bond of getBonds()) {
      if (this.triggeredBonds[side].has(bond.id)) continue;
      if (!Array.isArray(bond.cards) || bond.cards.length < 2) continue;
      const uA = alive.find(u => u.card.id === bond.cards[0]);
      const uB = alive.find(u => u.card.id === bond.cards[1]);
      if (!uA || !uB) continue;

      this.triggeredBonds[side].add(bond.id);
      await this.playBondCinematic(uA, uB, bond);

      for (const u of [uA, uB]) {
        u.atk += Number(bond.bonusAtk || 0);
        u.hp += Number(bond.bonusHp || 0);
        u.maxHp += Number(bond.bonusHp || 0);
        if (bond.grantKeyword) {
          if (bond.grantKeyword === "divine_shield") u.shield = true;
          if (!u.keywords.includes(bond.grantKeyword)) u.keywords.push(bond.grantKeyword);
          if (bond.grantKeyword === "rush" && u.attacksLeft <= 0 && !u.frozen) u.attacksLeft = 1;
          if (bond.grantKeyword === "double_strike" && u.attacksLeft === 1) u.attacksLeft = 2;
        }
        this.refreshUnitCard(u);
      }

      const p = Number(bond.power || 1);
      if (bond.effect === "heal_cmd") this.healCommander(side, p);
      else if (bond.effect === "dmg_cmd") this.damageCommander(foesSide, p);
      else if (bond.effect === "draw") {
        for (let i = 0; i < p; i++) this.drawCard(side);
        sound.playCardDraw();
      } else if (bond.effect === "shield_both") {
        uA.shield = true; uB.shield = true;
        this.refreshUnitCard(uA); this.refreshUnitCard(uB);
      } else if (bond.effect === "snipe_dmg" && foes.length > 0) {
        const t = [...foes].sort((a, b) => b.hp - a.hp)[0];
        await this.fireProjectile(uA.homeX, uA.homeY, t.homeX, t.homeY, parseInt((bond.color || "#c084fc").replace("#", ""), 16), 30);
        await this.applyUnitDamage(t, p);
      } else if (bond.effect === "aoe_dmg") {
        for (const f of foes) {
          this.playVfx(410, f.homeX, f.homeY - 12, { targetSize: 130 });
          await this.applyUnitDamage(f, p);
        }
      }
      this.activeSynergies[side].bonds = [...this.triggeredBonds[side]];
      await sleep(180);
    }
  }

  async summonUnit(side, slotIdx, cardDef, isCombo = false) {
    const gen = this.duelGen;
    await loadSingleCardAssets(cardDef, this.assets);
    if (gen !== this.duelGen || !this.active) return null;
    const ped = this.pedestals[side][slotIdx];
    const vis = this.createBoardVisual(cardDef, side, ped.x, ped.y);
    const kws = [...(cardDef.keywords || [])];
    const hasRush = kws.includes("rush");
    const maxAtk = kws.includes("double_strike") ? 2 : 1;
    const u = {
      side, slotIdx, card: cardDef, keywords: kws,
      atk: cardDef.atk, hp: cardDef.hp, maxHp: cardDef.hp,
      shield: kws.includes("divine_shield"),
      frozen: false,
      attacksLeft: hasRush ? maxAtk : 0,
      dead: false,
      auraAtk: 0, auraHp: 0,
      homeX: ped.x, homeY: ped.y,
      ...vis
    };
    this.board[side][slotIdx] = u;
    u.standWrap.scale.set(0.15);
    u.standWrap.alpha = 0;
    this.refreshUnitCard(u);

    const isSSR = cardDef.rarity === "SSR";
    sound.playCardSlam();
    await this.tween(160, (t) => {
      const s = 1.5 - 0.5 * (1 - Math.pow(1 - t, 3));
      u.cardWrap.scale.set(s, s * 0.68);
    });

    if (isSSR) {
      sound.playLegendReveal();
      this.spawnVoidVortex(ped.x, ped.y, 0xfbbf24, 0.92, 680);
      this.spawnLightPillar(ped.x, ped.y, 0xfde047, 94, 520);
      this.spawnShockwave(ped.x, ped.y, 0xfde047, 2.2, 480, 0.95);
      this.spawnShockwave(ped.x, ped.y, 0xffffff, 1.5, 360, 0.85);
      this.spawnRunePulse(ped.x, ped.y, 0xfbbf24, 1.45, 620);
      this.spawnParticles(ped.x, ped.y, {
        count: 30, tex: "star", colors: [0xffffff, 0xfde047, 0xf59e0b, 0x38bdf8],
        speedMin: 80, speedMax: 225, gravity: 150, sizeMin: 0.28, sizeMax: 0.58, lifeMin: 0.5, lifeMax: 0.9
      });
      this.screenFlash(0xfde047, 0.22, 240);
      this.zoomPunch(0.038, 250);
      this.shake(6, 0.22);
    } else {
      const col = cardDef.rarity === "SR" ? 0xc084fc : 0x38bdf8;
      this.spawnShockwave(ped.x, ped.y, col, 1.25, 320, 0.8);
      this.spawnRunePulse(ped.x, ped.y, col, 1.0, 420);
      this.spawnParticles(ped.x, ped.y, {
        count: 14, tex: "spark", colors: [col, 0xffffff],
        speedMin: 60, speedMax: 145, sizeMin: 0.26, sizeMax: 0.48, lifeMin: 0.28, lifeMax: 0.5, alignVel: true
      });
    }

    await this.riseFromCard(u, true);
    if (gen !== this.duelGen || !this.active) return u;
    sound.playVoice(u.card, "summon", { priorityLevel: u.card.rarity === "SSR" ? 4 : 3 });
    this.setSpriteAnim(u, side === "player" ? 4 : 0, cardDef.battlecry ? 7 : 0, false, 0.2);

    if (cardDef.battlecry) await this.triggerBattlecry(u);
    else await sleep(120);
    if (gen !== this.duelGen || !this.active) return u;

    if (!u.dead && isCombo && cardDef.combo) await this.triggerTurnCombo(side, cardDef, u);
    if (gen !== this.duelGen || !this.active) return u;
    await this.recomputeSynergies(side, u.dead ? null : u);
    if (gen !== this.duelGen || !this.active) return u;
    await this.checkAndTriggerBonds(side);
    if (gen !== this.duelGen || !this.active) return u;

    if (!u.dead) await this.foldIntoCard(u);
    this.emitState();
    return u;
  }

  async triggerBattlecry(u) {
    const foesSide = u.side === "player" ? "enemy" : "player";
    const foes = this.board[foesSide].filter(x => x && !x.dead);
    const allies = this.board[u.side].filter(x => x && !x.dead);
    const bc = u.card.battlecry;
    const p = Math.max(1, Number(u.card.bcPower) || 1);

    const sp = this.getSpellPower(u.side);
    if (bc === "aoe_dmg") {
      sound.playSpell(); this.shake(6, 0.2); this.screenFlash(0xfb923c, 0.16, 180);
      for (const f of foes) {
        this.playVfx(u.card.effectId || 410, f.homeX, f.homeY - 12, { targetSize: 130 });
        await this.applyUnitDamage(f, p + sp);
      }
    } else if (bc === "snipe_dmg" && foes.length > 0) {
      const target = [...foes].sort((a, b) => b.hp - a.hp)[0];
      await this.fireProjectile(u.homeX, u.homeY, target.homeX, target.homeY, 0xfbbf24, 34);
      this.playVfx(425, target.homeX, target.homeY - 14, { targetSize: 150 });
      await this.applyUnitDamage(target, p + sp);
    } else if (bc === "heal_all") {
      sound.playHeal();
      this.healCommander(u.side, p);
      for (const a of allies) {
        if (a.hp < a.maxHp) {
          a.hp = Math.min(a.maxHp, a.hp + p);
          this.refreshUnitCard(a);
          this.spawnLightPillar(a.homeX, a.homeY, 0x34d399, 54, 380);
          this.spawnFloater(a.homeX, a.homeY, `+${p}`, 0x34d399);
        }
      }
    } else if (bc === "buff_all") {
      sound.playHeal();
      for (const a of allies) {
        if (a === u) continue;
        a.atk += p; a.hp += p; a.maxHp += p;
        this.refreshUnitCard(a);
        this.spawnShockwave(a.homeX, a.homeY, 0xfde047, 1.1, 300, 0.8);
        this.playVfx(303, a.homeX, a.homeY - 10, { targetSize: 100 });
        this.spawnFloater(a.homeX, a.homeY, `+${p}/+${p}`, 0xfde047);
      }
    } else if (bc === "shield_all") {
      sound.playHeal();
      for (const a of allies) {
        a.shield = true;
        this.refreshUnitCard(a);
        this.spawnShockwave(a.homeX, a.homeY, 0x7dd3fc, 1.2, 320, 0.9);
        this.playVfx(301, a.homeX, a.homeY - 10, { targetSize: 100 });
        this.spawnFloater(a.homeX, a.homeY, "ESCUDO!", 0x7dd3fc);
      }
    } else if (bc === "freeze_all") {
      sound.playFreeze();
      this.screenFlash(0x7dd3fc, 0.16, 200);
      for (const f of foes) {
        f.frozen = true;
        this.refreshUnitCard(f);
        this.spawnParticles(f.homeX, f.homeY, {
          count: 14, tex: "shard", colors: [0xe0f2fe, 0x38bdf8],
          speedMin: 40, speedMax: 120, sizeMin: 0.35, sizeMax: 0.65, lifeMin: 0.35, lifeMax: 0.6, spin: 8
        });
        this.playVfx(14, f.homeX, f.homeY - 10, { targetSize: 110 });
        this.spawnFloater(f.homeX, f.homeY, "GELO!", 0x7dd3fc);
      }
    } else if (bc === "draw_card") {
      sound.playCardDraw();
      for (let i = 0; i < p; i++) this.drawCard(u.side);
      this.spawnParticles(u.homeX, u.homeY, {
        count: 12, tex: "star", colors: [0x7dd3fc, 0xffffff],
        speedMin: 40, speedMax: 110, vyBias: -45, sizeMin: 0.2, sizeMax: 0.36
      });
      this.spawnFloater(u.homeX, u.homeY - 20, `+${p} CARTA`, 0x7dd3fc);
    } else if (bc === "dmg_cmd") {
      const targetPos = foesSide === "enemy" ? ENEMY_CMD_POS : PLAYER_CMD_POS;
      await this.fireProjectile(u.homeX, u.homeY, targetPos.x, targetPos.y, 0xf97316, 22);
      this.damageCommander(foesSide, p + sp);
    }
    await sleep(200);
  }

  async triggerDeathrattle(u) {
    const dr = u.card.deathrattle;
    if (!dr) return;
    const p = Math.max(1, Number(u.card.drPower) || 1);
    const foesSide = u.side === "player" ? "enemy" : "player";
    const foes = this.board[foesSide].filter(x => x && !x.dead);
    const allies = this.board[u.side].filter(x => x && !x.dead);

    if (dr === "death_aoe") {
      sound.playSpell();
      this.spawnShockwave(u.homeX, u.homeY, 0xc084fc, 2.2, 420, 0.9);
      this.playVfx(404, u.homeX, u.homeY - 10, { targetSize: 160 });
      for (const f of foes) await this.applyUnitDamage(f, p);
    } else if (dr === "death_heal") {
      sound.playHeal();
      this.healCommander(u.side, p);
    } else if (dr === "death_draw") {
      sound.playCardDraw();
      this.drawCard(u.side);
      this.spawnFloater(u.homeX, u.homeY - 16, "+1 CARTA", 0x7dd3fc);
    } else if (dr === "death_buff") {
      sound.playHeal();
      for (const a of allies) {
        a.atk += p; a.hp += p; a.maxHp += p;
        this.refreshUnitCard(a);
        this.spawnShockwave(a.homeX, a.homeY, 0xfde047, 1.0, 280, 0.8);
        this.spawnFloater(a.homeX, a.homeY, `+${p}/+${p}`, 0xfde047);
      }
    }
  }

  healCommander(side, amt) {
    const pos = side === "player" ? PLAYER_CMD_POS : ENEMY_CMD_POS;
    if (side === "player") {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + amt);
      this.spawnFloater(pos.x, pos.y - 20, `+${amt} HP`, 0x34d399, true);
    } else {
      this.enemyHp = Math.min(this.enemyMaxHp, this.enemyHp + amt);
      this.spawnFloater(pos.x, pos.y + 30, `+${amt} HP`, 0x34d399, true);
    }
    this.spawnShockwave(pos.x, pos.y, 0x34d399, 1.35, 340, 0.8);
    this.emitState();
  }

  async applyUnitDamage(u, dmg, attacker = null) {
    if (!u || u.dead) return 0;
    if (u.shield) {
      u.shield = false;
      sound.playShieldBreak();
      this.spawnShockwave(u.homeX, u.homeY, 0x7dd3fc, 1.35, 300, 0.95);
      this.spawnParticles(u.homeX, u.homeY, {
        count: 16, tex: "shard", colors: [0xe0f2fe, 0x38bdf8, 0xffffff],
        speedMin: 80, speedMax: 190, gravity: 240, sizeMin: 0.35, sizeMax: 0.72, spin: 10
      });
      this.spawnFloater(u.homeX, u.homeY - 12, "ESCUDO!", 0x7dd3fc, false);
      this.refreshUnitCard(u);
      return 0;
    }
    const isVenom = attacker?.keywords?.includes("venom") && dmg > 0;
    const realDmg = isVenom ? u.hp : dmg;
    u.hp = Math.max(0, u.hp - realDmg);

    // Quick hit tint flash & micro recoil
    if (u.sprite && !u.sprite.destroyed) {
      u.sprite.tint = isVenom ? 0x86efac : 0xff9999;
      setTimeout(() => { if (u && !u.dead && u.sprite && !u.sprite.destroyed) u.sprite.tint = u.frozen ? 0x93c5fd : 0xffffff; }, 110);
    }
    if (isVenom) {
      this.spawnShockwave(u.homeX, u.homeY, 0x4ade80, 1.3, 340, 0.9);
      this.spawnParticles(u.homeX, u.homeY, {
        count: 14, tex: "glow", colors: [0x4ade80, 0x16a34a, 0xd9f99d],
        speedMin: 45, speedMax: 130, vyBias: -30, sizeMin: 0.25, sizeMax: 0.48
      });
    } else if (dmg >= 4) {
      this.spawnShockwave(u.homeX, u.homeY, 0xf87171, 1.25, 280, 0.85);
    }
    this.spawnFloater(u.homeX, u.homeY - 16, isVenom ? `VENENO -${dmg}` : `-${dmg}`, isVenom ? 0x4ade80 : 0xf87171, dmg >= 4 || isVenom);
    this.refreshUnitCard(u);

    if (u.hp <= 0) {
      u.dead = true;
      sound.playVoice(u.card, "death", { priorityLevel: 1 });
      this.board[u.side][u.slotIdx] = null;
      if (u.standWrap.visible) {
        this.setSpriteAnim(u, u.dir, 4, false, 0.2);
        await sleep(300);
      }
      this.spawnShatter(u.homeX, u.homeY, u.card.rarity === "SSR" ? 0xfbbf24 : 0x38bdf8);
      this.boardLayer.removeChild(u.cardWrap);
      this.unitLayer.removeChild(u.standWrap);
      if (u.hudWrap) this.unitHudLayer.removeChild(u.hudWrap);
      u.cardWrap.destroy({ children: true, texture: false, baseTexture: false });
      u.standWrap.destroy({ children: true, texture: false, baseTexture: false });
      if (u.hudWrap) u.hudWrap.destroy({ children: true, texture: false, baseTexture: false });
      for (const bid of [...this.triggeredBonds[u.side]]) {
        const b = getBonds().find(x => x.id === bid);
        if (b && b.cards.includes(u.card.id)) this.triggeredBonds[u.side].delete(bid);
      }
      await this.recomputeSynergies(u.side);
      await this.triggerDeathrattle(u);
    }
    return dmg;
  }

  async playPlayerUnit(handIdx, slotIdx) {
    const card = this.playerHand[handIdx];
    if (!card || card.cost > this.playerMana) return;
    const isCombo = this.cardsPlayedThisTurn.player >= 1 && !!card.combo;
    this.cardsPlayedThisTurn.player += 1;
    cardState.recordDuelMetric("cardsPlayed", 1);
    this.busy = true;
    this.playerMana -= card.cost;
    this.playerHand.splice(handIdx, 1);
    this.selectedHandIdx = null;
    this.updateHighlights();
    this.emitState();
    await this.summonUnit("player", slotIdx, card, isCombo);
    this.busy = false;
    await this.checkEnd();
    this.emitState();
  }

  async castPlayerSpell(handIdx) {
    const card = this.playerHand[handIdx];
    if (!card || card.cost > this.playerMana) return;
    if (["shield", "buff_venom", "buff_taunt", "buff_fury"].includes(card.spellType) &&
        this.board.player.every(u => !u || u.dead)) {
      if (this.callbacks.onHint) this.callbacks.onHint(t("duel.hint_need_ally"));
      return;
    }
    const isCombo = this.cardsPlayedThisTurn.player >= 1 && !!card.combo;
    this.cardsPlayedThisTurn.player += 1;
    cardState.recordDuelMetric("cardsPlayed", 1);
    this.busy = true;
    this.playerMana -= card.cost;
    this.playerHand.splice(handIdx, 1);
    this.selectedHandIdx = null;
    this.updateHighlights();
    this.emitState();
    await this.executeSpell("player", card, isCombo);
    this.busy = false;
    await this.checkEnd();
    this.emitState();
  }

  async executeSpell(side, card, isCombo = false) {
    const gen = this.duelGen;
    await loadSingleCardAssets(card, this.assets);
    if (gen !== this.duelGen || !this.active) return;
    sound.playSpell();
    const foesSide = side === "player" ? "enemy" : "player";
    const foes = this.board[foesSide].filter(x => x && !x.dead);
    const allies = this.board[side].filter(x => x && !x.dead);
    const midY = foesSide === "enemy" ? 175 : 375;

    if (this.callbacks.onBanner) this.callbacks.onBanner(card.name.toUpperCase());
    await this.showSpellShowcase(card);
    if (gen !== this.duelGen || !this.active) return;
    this.shake(8, 0.28);
    this.zoomPunch(0.03, 220);

    const sp = this.getSpellPower(side);
    switch (card.spellType) {
      case "meteor":
      case "dragon_breath": {
        const dmg = (card.spellType === "dragon_breath" ? 4 : 3) + sp;
        const col = card.spellType === "dragon_breath" ? 0xf97316 : 0xef4444;
        this.screenFlash(col, 0.24, 240);
        // 3 blazing meteors falling onto the enemy row
        await Promise.all([95, 210, 325].map((tx, idx) =>
          sleep(idx * 75).then(() => this.fireProjectile(tx - 60, -20, tx, midY + 10, col, 14))
        ));
        this.spawnFireBurst(ARENA_W / 2, midY, 1.35, 0xffffff);
        this.spawnShockwave(ARENA_W / 2, midY, col, 2.8, 420, 0.9);
        this.playVfx(410, ARENA_W / 2, midY, { targetSize: 310 });
        for (const f of foes) await this.applyUnitDamage(f, dmg);
        if (card.spellType === "meteor") this.damageCommander(foesSide, 2);
        break;
      }
      case "heal":
        sound.playHeal();
        this.screenFlash(0x34d399, 0.16, 220);
        this.healCommander(side, 4);
        this.spawnLightPillar(ARENA_W / 2, side === "player" ? 430 : 120, 0x34d399, 100, 480);
        this.playVfx(10, ARENA_W / 2, side === "player" ? 430 : 120, { targetSize: 200 });
        for (const a of allies) {
          if (a.hp < a.maxHp) {
            a.hp = Math.min(a.maxHp, a.hp + 3);
            this.spawnLightPillar(a.homeX, a.homeY, 0x34d399, 54, 380);
            this.spawnFloater(a.homeX, a.homeY, "+3 HP", 0x34d399);
            this.refreshUnitCard(a);
          }
        }
        break;
      case "heal_draw":
        sound.playHeal();
        this.screenFlash(0x34d399, 0.16, 220);
        this.spawnLightPillar(ARENA_W / 2, side === "player" ? 430 : 120, 0x34d399, 100, 480);
        this.healCommander(side, 5);
        this.drawCard(side);
        this.playVfx(10, ARENA_W / 2, side === "player" ? 430 : 120, { targetSize: 200 });
        break;
      case "shield":
        this.screenFlash(0x7dd3fc, 0.15, 200);
        for (const a of allies) {
          a.atk += 2; a.hp += 2; a.maxHp += 2; a.shield = true;
          this.spawnShockwave(a.homeX, a.homeY, 0x7dd3fc, 1.35, 340, 0.9);
          this.playVfx(301, a.homeX, a.homeY - 12, { targetSize: 120 });
          this.spawnFloater(a.homeX, a.homeY, "+2/+2 ESCUDO", 0x7dd3fc);
          this.refreshUnitCard(a);
        }
        break;
      case "frost":
        sound.playFreeze();
        this.screenFlash(0x7dd3fc, 0.2, 240);
        this.spawnShockwave(ARENA_W / 2, midY, 0x7dd3fc, 2.7, 460, 0.9);
        this.playVfx(14, ARENA_W / 2, midY, { targetSize: 280 });
        for (const f of foes) {
          f.frozen = true;
          this.spawnParticles(f.homeX, f.homeY, {
            count: 14, tex: "shard", colors: [0xe0f2fe, 0x38bdf8],
            speedMin: 45, speedMax: 135, sizeMin: 0.36, sizeMax: 0.68, spin: 9
          });
          await this.applyUnitDamage(f, 2 + sp);
          this.refreshUnitCard(f);
        }
        break;
      case "snipe":
        if (foes.length > 0) {
          const t = [...foes].sort((a, b) => b.hp - a.hp)[0];
          this.spawnLightPillar(t.homeX, t.homeY, 0xfde047, 74, 340);
          this.screenFlash(0xfde047, 0.18, 160);
          this.playVfx(425, t.homeX, t.homeY - 14, { targetSize: 170 });
          await this.hitStop(45);
          await this.applyUnitDamage(t, 4 + sp);
        } else {
          this.damageCommander(foesSide, 4 + sp);
        }
        break;
      case "buff_venom":
        if (allies.length > 0) {
          const t = [...allies].sort((a, b) => b.atk - a.atk)[0];
          t.atk += 2; t.hp += 1; t.maxHp += 1;
          if (!t.keywords.includes("venom")) t.keywords.push("venom");
          this.spawnShockwave(t.homeX, t.homeY, 0x4ade80, 1.35, 340, 0.9);
          this.playVfx(10008, t.homeX, t.homeY - 14, { targetSize: 130 });
          this.spawnFloater(t.homeX, t.homeY, "+2/+1 VENENO", 0x4ade80);
          this.refreshUnitCard(t);
        }
        break;
      case "draw":
        sound.playCardDraw();
        this.drawCard(side); this.drawCard(side);
        if (side === "player") this.playerMana = Math.min(this.maxManaCap, this.playerMana + 1);
        else this.enemyMana = Math.min(this.maxManaCap, this.enemyMana + 1);
        this.spawnRunePulse(ARENA_W / 2, side === "player" ? 410 : 140, 0x38bdf8, 1.6, 520);
        this.playVfx(303, ARENA_W / 2, side === "player" ? 410 : 140, { targetSize: 180 });
        this.spawnFloater(ARENA_W / 2, side === "player" ? 410 : 140, "+2 CARTAS · +1 MANA", 0xfde047, true);
        break;
      case "buff_taunt":
        for (const a of allies) {
          a.atk += 1; a.hp += 4; a.maxHp += 4;
          if (!a.keywords.includes("taunt")) a.keywords.push("taunt");
          this.spawnShockwave(a.homeX, a.homeY, 0xfde047, 1.35, 340, 0.9);
          this.playVfx(404, a.homeX, a.homeY - 12, { targetSize: 120 });
          this.spawnFloater(a.homeX, a.homeY, "+1/+4 PROVOCAR", 0xfde047);
          this.refreshUnitCard(a);
        }
        break;
      case "buff_fury":
        this.screenFlash(0xf97316, 0.16, 180);
        for (const a of allies) {
          a.atk += 3;
          if (!a.keywords.includes("rush")) a.keywords.push("rush");
          a.attacksLeft = Math.max(a.attacksLeft, a.keywords.includes("double_strike") ? 2 : 1);
          this.spawnLightPillar(a.homeX, a.homeY, 0xf97316, 56, 360);
          this.playVfx(427, a.homeX, a.homeY - 12, { targetSize: 125 });
          this.spawnFloater(a.homeX, a.homeY, "+3 ATK ÍMPETO", 0xfb923c);
          this.refreshUnitCard(a);
        }
        break;
      case "execute":
        if (foes.length > 0) {
          const t = [...foes].sort((a, b) => a.hp - b.hp)[0];
          this.screenFlash(0xc084fc, 0.22, 220);
          this.spawnVoidVortex(t.homeX, t.homeY, 0xffffff, 1.1, 680);
          this.spawnLightPillar(t.homeX, t.homeY, 0xc084fc, 86, 420);
          this.spawnSlashArc(t.homeX, t.homeY, -0.5, 0xe9d5ff, 1.35);
          this.spawnSlashArc(t.homeX, t.homeY, 0.5, 0x38bdf8, 1.2);
          this.playVfx(14, t.homeX, t.homeY - 12, { targetSize: 160 });
          await this.hitStop(55);
          t.shield = false;
          await this.applyUnitDamage(t, 999);
        }
        this.damageCommander(foesSide, 2);
        break;
    }
    if (gen !== this.duelGen || !this.active) return;
    if (isCombo && card.combo) await this.triggerTurnCombo(side, card, null);
    await sleep(320);
  }

  damageCommander(side, dmg) {
    const pos = side === "enemy" ? ENEMY_CMD_POS : PLAYER_CMD_POS;
    if (side === "enemy") {
      this.enemyHp = Math.max(0, this.enemyHp - dmg);
      this.spawnFloater(pos.x, pos.y + 30, `-${dmg}`, 0xfde047, true);
    } else {
      this.playerHp = Math.max(0, this.playerHp - dmg);
      this.spawnFloater(pos.x, pos.y - 20, `-${dmg}`, 0xf87171, true);
    }
    this.spawnShockwave(pos.x, pos.y + (side === "enemy" ? 16 : -12), 0xf87171, 1.45, 300, 0.9);
    this.shake(dmg >= 4 ? 10 : 7, 0.24);
    this.zoomPunch(dmg >= 4 ? 0.036 : 0.022, 180);
    this.emitState();
  }

  async runAttackSequence(attSide, attSlot, defSide, defSlot) {
    const gen = this.duelGen;
    const att = this.board[attSide][attSlot];
    if (!att || att.dead || att.attacksLeft <= 0) return;

    const prevBusy = this.busy;
    this.busy = true;
    try {
      att.attacksLeft -= 1;
      this.refreshUnitCard(att);

      const isCmdTarget = defSide === "enemy_cmd" || defSide === "player_cmd";
      const def = isCmdTarget ? null : this.board[defSide][defSlot];
      if (!isCmdTarget && (!def || def.dead)) return;

      const tx = isCmdTarget ? (defSide === "enemy_cmd" ? ENEMY_CMD_POS.x : PLAYER_CMD_POS.x) : def.homeX;
      const ty = isCmdTarget ? (defSide === "enemy_cmd" ? ENEMY_CMD_POS.y + 24 : PLAYER_CMD_POS.y - 24) : def.homeY;
      const isRanged = att.keywords.includes("ranged");
      const isStrong = att.atk >= 4 || att.card.rarity === "SSR";

      await this.riseFromCard(att);
      if (def) await this.riseFromCard(def);
      if (gen !== this.duelGen || !this.active) return;

      if (isRanged) {
        const dir = calculateDirection(tx - att.homeX, ty - att.homeY);
        this.setSpriteAnim(att, dir, 7, false, 0.22);
        sound.playVoice(att.card, "attack", { priorityLevel: 2 });
        await sleep(150);
        if (gen !== this.duelGen || !this.active) return;
        await this.fireProjectile(att.homeX, att.homeY, tx, ty, att.card.projColor || 0x38bdf8, 28);
      } else {
        const stopY = attSide === "player" ? ty + 54 : ty - 54;
        await this.runUnitTo(att, tx, stopY, 480);
        if (gen !== this.duelGen || !this.active) return;
        const dir = calculateDirection(tx - att.standWrap.x, ty - att.standWrap.y);
        this.setSpriteAnim(att, dir, att.card.rarity === "SSR" ? 10 : 3, false, 0.24);
        sound.playVoice(att.card, "attack", { priorityLevel: 2 });
        await sleep(145);
        if (gen !== this.duelGen || !this.active) return;
        this.spawnSlashArc(tx, ty, attSide === "player" ? -0.4 : 2.75, isStrong ? 0xfde047 : 0xffffff, isStrong ? 1.25 : 0.95);
      }

      if (gen !== this.duelGen || !this.active) return;
      sound.playCrit();
      this.shake(isStrong ? 9 : 6, 0.22);
      if (isStrong) {
        this.spawnFireBurst(tx, ty, 0.72, 0xffe4a8);
        this.zoomPunch(0.032, 180);
        this.screenFlash(0xfff3c4, 0.14, 140);
        await this.hitStop(40);
        if (gen !== this.duelGen || !this.active) return;
      }
      this.playVfx(att.card.effectId || 10008, tx, ty - 20, { targetSize: isStrong ? 165 : 140 });
      this.spawnParticles(tx, ty - 18, {
        count: isStrong ? 18 : 10, tex: "spark", colors: [isStrong ? 0xfde047 : 0x38bdf8, 0xffffff],
        speedMin: 75, speedMax: 195, sizeMin: 0.28, sizeMax: 0.56, lifeMin: 0.22, lifeMax: 0.38, alignVel: true
      });

      const cmdPos = attSide === "player" ? PLAYER_CMD_POS : ENEMY_CMD_POS;
      if (isCmdTarget) {
        this.damageCommander(defSide === "enemy_cmd" ? "enemy" : "player", att.atk);
        if (att.keywords.includes("lifesteal") && att.atk > 0) {
          this.fireProjectile(tx, ty, cmdPos.x, cmdPos.y + 18, 0x34d399, 18);
          this.healCommander(attSide, att.atk);
        }
      } else {
        const dealt = await this.applyUnitDamage(def, att.atk, att);
        if (gen !== this.duelGen || !this.active) return;
        if (att.keywords.includes("lifesteal") && dealt > 0) {
          this.fireProjectile(def.homeX, def.homeY, cmdPos.x, cmdPos.y + 18, 0x34d399, 18);
          this.healCommander(attSide, dealt);
        }

        const defIsRanged = def.keywords.includes("ranged");
        if (!def.dead && (!isRanged || defIsRanged)) {
          await sleep(110);
          if (gen !== this.duelGen || !this.active) return;
          const cDir = calculateDirection(att.standWrap.x - def.standWrap.x, att.standWrap.y - def.standWrap.y);
          this.setSpriteAnim(def, cDir, defIsRanged ? 7 : 3, false, 0.22);
          await sleep(130);
          if (gen !== this.duelGen || !this.active) return;
          sound.playHit();
          this.spawnSlashArc(att.standWrap.x, att.standWrap.y, 0.6, 0xf87171, 0.85);
          this.playVfx(10008, att.standWrap.x, att.standWrap.y - 24, { targetSize: 105 });
          const cd = await this.applyUnitDamage(att, def.atk, def);
          if (gen !== this.duelGen || !this.active) return;
          if (def.keywords.includes("lifesteal") && cd > 0) this.healCommander(defSide, cd);
        }
      }

      await sleep(130);
      if (gen !== this.duelGen || !this.active) return;
      const jobs = [];
      if (!att.dead) {
        jobs.push((async () => {
          if (!isRanged) await this.runUnitTo(att, att.homeX, att.homeY + 14, 500);
          await this.foldIntoCard(att);
        })());
      }
      if (def && !def.dead) jobs.push(this.foldIntoCard(def));
      await Promise.all(jobs);
    } finally {
      if (gen === this.duelGen) this.busy = prevBusy;
    }

    if (gen !== this.duelGen || !this.active) return;
    await this.checkEnd();
    this.emitState();
  }

  hasAnyReadyPlayerUnit() {
    return this.board.player.some(u => u && !u.dead && u.attacksLeft > 0 && !u.frozen);
  }

  async triggerAttackAllOrEndTurn() {
    if (!this.active || this.busy || this.turn !== "player") return;
    const gen = this.duelGen;
    this.busy = true;
    this.selectedHandIdx = null;
    this.selectedAttackerSlot = null;
    this.updateHighlights();

    if (this.hasAnyReadyPlayerUnit()) {
      for (let i = 0; i < 4; i++) {
        const u = this.board.player[i];
        if (!u || u.dead || u.frozen) continue;
        while (this.active && gen === this.duelGen && !u.dead && u.attacksLeft > 0) {
          const enemies = this.board.enemy.filter(e => e && !e.dead);
          if (enemies.length > 0) {
            const taunts = enemies.filter(e => e.keywords.includes("taunt"));
            const pool = taunts.length > 0 ? taunts : enemies;
            const target = pool.sort((a, b) => a.hp - b.hp)[0];
            await this.runAttackSequence("player", i, "enemy", target.slotIdx);
          } else {
            await this.runAttackSequence("player", i, "enemy_cmd", -1);
          }
          if (gen !== this.duelGen || !this.active) return;
          await sleep(180);
        }
        if (gen !== this.duelGen || !this.active) return;
      }
    }

    if (this.active && gen === this.duelGen) await this.startEnemyTurn(true);
    else if (gen === this.duelGen) this.busy = false;
  }

  async startEnemyTurn(internalHandoff = false) {
    if (!this.active || (this.busy && !internalHandoff)) return;
    const gen = this.duelGen;
    const difficulty = getAiDifficulty(this.arena);
    this.turn = "enemy";
    this.busy = true;
    this.selectedHandIdx = null;
    this.selectedAttackerSlot = null;
    this.updateHighlights();
    this.showBanner(t("duel.enemy_turn"));
    this.emitState();

    await sleep(560);
    if (gen !== this.duelGen || !this.active) return;

    this.cardsPlayedThisTurn.enemy = 0;
    this.enemyMaxMana = Math.min(this.maxManaCap, this.enemyMaxMana + 1);
    this.enemyMana = this.enemyMaxMana;
    this.drawCard("enemy");

    for (const u of this.board.enemy) {
      if (!u) continue;
      if (u.frozen) { u.frozen = false; u.attacksLeft = 0; }
      else u.attacksLeft = u.keywords.includes("double_strike") ? 2 : 1;
      this.refreshUnitCard(u);
    }

    // Tactical card-play loop powered by headless EnemyAI
    let safety = 0;
    while (this.active && gen === this.duelGen && safety++ < 12) {
      const move = chooseNextPlay({
        enemyMana: this.enemyMana,
        enemyHand: this.enemyHand,
        enemyBoard: this.board.enemy,
        playerBoard: this.board.player,
        enemyHp: this.enemyHp,
        enemyMaxHp: this.enemyMaxHp,
        playerHp: this.playerHp,
        enemyDeck: this.enemyDeck,
        maxHand: this.maxHand,
        cardsPlayedThisTurn: this.cardsPlayedThisTurn.enemy,
        spellPower: this.getSpellPower("enemy"),
        bonds: getBonds(),
        factions: getFactions()
      }, difficulty);

      if (!move) break;
      const card = this.enemyHand[move.handIdx];
      if (!card || card.cost > this.enemyMana) break;
      this.enemyMana -= card.cost;
      this.enemyHand.splice(move.handIdx, 1);
      this.emitState();
      const aiCombo = this.cardsPlayedThisTurn.enemy >= 1 && !!card.combo;
      this.cardsPlayedThisTurn.enemy += 1;
      if (card.kind === "spell") await this.executeSpell("enemy", card, aiCombo);
      else await this.summonUnit("enemy", move.slotIdx, card, aiCombo);
      if (gen !== this.duelGen || !this.active || await this.checkEnd()) return;
      await sleep(180);
    }

    // Tactical combat loop powered by headless EnemyAI
    let atkSafety = 0;
    while (this.active && gen === this.duelGen && atkSafety++ < 16) {
      const atk = chooseNextAttack({
        enemyBoard: this.board.enemy,
        playerBoard: this.board.player,
        enemyHp: this.enemyHp,
        enemyMaxHp: this.enemyMaxHp,
        playerHp: this.playerHp
      }, difficulty);
      if (!atk) break;
      await this.runAttackSequence("enemy", atk.attSlot, atk.targetType, atk.targetSlot);
      if (gen !== this.duelGen || !this.active || await this.checkEnd()) return;
      await sleep(160);
    }

    if (gen !== this.duelGen || !this.active) return;
    this.turnNum += 1;
    this.turn = "player";
    this.cardsPlayedThisTurn.player = 0;
    this.playerMaxMana = Math.min(this.maxManaCap, this.playerMaxMana + 1);
    this.playerMana = this.playerMaxMana;
    this.drawCard("player");
    sound.playCardDraw();

    for (const u of this.board.player) {
      if (!u) continue;
      if (u.frozen) { u.frozen = false; u.attacksLeft = 0; }
      else u.attacksLeft = u.keywords.includes("double_strike") ? 2 : 1;
      this.refreshUnitCard(u);
    }

    this.busy = false;
    this.showBanner(t("duel.your_turn_num", { num: this.turnNum }));
    this.spawnShockwave(ARENA_W / 2, PLAYER_Y, 0x38bdf8, 2.2, 420, 0.55);
    this.updateHighlights();
    this.emitState();
  }

  // ---- GM LIVE DUEL CHEAT METHODS ----
  async gmAddCardToHand(cardId) {
    if (!this.active) return false;
    const def = cardState.getEffectiveCard(cardId);
    if (!def) return false;
    await loadSingleCardAssets(def, this.assets);
    if (this.playerHand.length >= 6) this.playerHand.shift();
    this.playerHand.push({ ...def, keywords: [...(def.keywords || [])] });
    sound.playCardDraw();
    this.emitState();
    return true;
  }

  async gmSpawnEnemy(cardId) {
    if (!this.active) return false;
    const openIdx = this.board.enemy.findIndex(x => x === null);
    if (openIdx < 0) return false;
    const def = getCard(cardId);
    if (!def || def.kind !== "unit") return false;
    this.busy = true;
    await this.summonUnit("enemy", openIdx, { ...def, keywords: [...(def.keywords || [])] });
    this.busy = false;
    this.emitState();
    return true;
  }

  gmRefillMana() {
    this.playerMaxMana = this.maxManaCap;
    this.playerMana = this.maxManaCap;
    sound.playHeal();
    this.emitState();
  }

  gmDrawCard() {
    this.drawCard("player");
    sound.playCardDraw();
    this.emitState();
  }

  gmHealPlayer(amt = 10) {
    this.playerHp = Math.min(this.playerMaxHp + 20, this.playerHp + amt);
    this.spawnFloater(PLAYER_CMD_POS.x, PLAYER_CMD_POS.y - 20, `+${amt} HP`, 0x34d399, true);
    sound.playHeal();
    this.emitState();
  }

  gmDamageEnemyCmd(dmg = 10) {
    this.damageCommander("enemy", dmg);
    sound.playCrit();
    this.checkEnd();
  }

  gmRefreshAttacks() {
    for (const u of this.board.player) {
      if (u && !u.dead) {
        u.frozen = false;
        u.attacksLeft = u.keywords.includes("double_strike") ? 2 : 1;
        this.refreshUnitCard(u);
      }
    }
    sound.playRise25D();
    this.emitState();
  }

  async gmClearEnemyBoard() {
    for (const u of [...this.board.enemy]) {
      if (u && !u.dead) {
        u.shield = false;
        await this.applyUnitDamage(u, 999);
      }
    }
    this.emitState();
  }

  async playLethalFinisher(win) {
    const gen = this.duelGen;
    const pos = win ? ENEMY_CMD_POS : PLAYER_CMD_POS;
    const col = win ? 0xfde047 : 0xf87171;
    this.screenFlash(col, 0.34, 340);
    this.zoomPunch(0.052, 340);
    this.shake(12, 0.38);
    this.spawnFireBurst(pos.x, pos.y + (win ? 20 : -14), 1.45, win ? 0xfde047 : 0xf87171);
    this.spawnVoidVortex(pos.x, pos.y + (win ? 20 : -14), col, 1.25, 760);
    this.spawnShockwave(pos.x, pos.y + (win ? 20 : -14), col, 2.8, 460, 0.95);
    this.spawnShockwave(pos.x, pos.y + (win ? 20 : -14), 0xffffff, 1.9, 340, 0.9);
    this.spawnParticles(pos.x, pos.y + (win ? 20 : -14), {
      count: 42, tex: "star", colors: [0xffffff, col, win ? 0xf59e0b : 0xb91c1c],
      speedMin: 100, speedMax: 270, gravity: 180, sizeMin: 0.32, sizeMax: 0.66, lifeMin: 0.5, lifeMax: 0.95
    });
    await sleep(360);
    return gen === this.duelGen;
  }

  async checkEnd() {
    if (!this.active) return true;
    const gen = this.duelGen;
    if (this.enemyHp <= 0) {
      this.active = false;
      sound.playVictory();
      const stillCurrent = await this.playLethalFinisher(true);
      if (stillCurrent && this.duelGen === gen && this.callbacks.onDuelEnd) {
        this.callbacks.onDuelEnd(true, this.arena);
      }
      return true;
    }
    if (this.playerHp <= 0) {
      this.active = false;
      sound.playDefeat();
      const stillCurrent = await this.playLethalFinisher(false);
      if (stillCurrent && this.duelGen === gen && this.callbacks.onDuelEnd) {
        this.callbacks.onDuelEnd(false, this.arena);
      }
      return true;
    }
    return false;
  }

  showBanner(txt) {
    if (this.callbacks.onBanner) this.callbacks.onBanner(txt);
  }

  emitState() {
    if (!this.callbacks.onState) return;
    this.callbacks.onState({
      turn: this.turn, turnNum: this.turnNum, busy: this.busy,
      playerHp: this.playerHp, enemyHp: this.enemyHp,
      playerMana: this.playerMana, playerMaxMana: this.playerMaxMana,
      enemyMana: this.enemyMana, enemyMaxMana: this.enemyMaxMana,
      playerHand: this.playerHand, enemyHandCount: this.enemyHand.length,
      playerDeckLeft: this.playerDeck.length,
      selectedHandIdx: this.selectedHandIdx,
      hasReadyAttacker: this.hasAnyReadyPlayerUnit(),
      cardsPlayedThisTurn: this.cardsPlayedThisTurn.player,
      synergies: this.getActiveSynergySummary("player")
    });
  }

  tick(delta) {
    const dt = Math.min(0.05, delta / 60);
    const now = performance.now();
    this.pulseTimer += dt;

    // Camera zoom punch + damped shake (100% transform GPU)
    let curScale = this.baseScale;
    if (this.zoomTime > 0) {
      this.zoomTime = Math.max(0, this.zoomTime - dt);
      const t = this.zoomTime / Math.max(0.01, this.zoomDur);
      curScale = this.baseScale * (1 + this.zoomExtra * t * t);
    } else {
      this.zoomExtra = 0;
    }
    this.root.scale.set(curScale);

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const k = Math.max(0, this.shakeTime / 0.28);
      this.root.x = this.baseRootX + (Math.random() - 0.5) * this.shakeAmp * 2 * k;
      this.root.y = this.baseRootY + (Math.random() - 0.5) * this.shakeAmp * 2 * k;
    } else {
      this.root.x = this.baseRootX;
      this.root.y = this.baseRootY;
      this.shakeAmp = 0;
    }

    if (this.flashTime > 0) {
      this.flashTime = Math.max(0, this.flashTime - dt);
      const f = this.flashTime / Math.max(0.01, this.flashDur);
      this.flashOverlay.alpha = this.flashStartAlpha * f;
    } else if (this.flashOverlay.alpha !== 0) {
      this.flashOverlay.alpha = 0;
    }

    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      const t = Math.min(1, (now - tw.start) / tw.durationMs);
      tw.onUpdate(t);
      if (t >= 1) { this.tweens.splice(i, 1); tw.resolve(); }
    }

    // Living volumetric god-rays & drifting arena mist
    for (let i = 0; i < this.godRays.length; i++) {
      const r = this.godRays[i];
      if (!r || !r.sp || r.sp.destroyed) continue;
      r.sp.x = r.baseX + Math.sin(this.pulseTimer * 0.45 + r.phase) * 18;
      r.sp.alpha = r.baseAlpha * (0.7 + 0.3 * Math.sin(this.pulseTimer * 0.8 + r.phase));
    }
    for (let i = 0; i < this.mistClouds.length; i++) {
      const m = this.mistClouds[i];
      if (!m || !m.sp || m.sp.destroyed) continue;
      m.sp.x += m.vx * dt;
      if (m.sp.x > ARENA_W + 140) m.sp.x = -140;
      if (m.sp.x < -140) m.sp.x = ARENA_W + 140;
      m.sp.alpha = m.baseAlpha * (0.78 + 0.22 * Math.sin(this.pulseTimer * 0.9 + m.phase));
    }
    for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
      const s = this.scorchMarks[i];
      if (!s || !s.sp || s.sp.destroyed) { this.scorchMarks.splice(i, 1); continue; }
      s.life -= dt;
      if (s.life <= 0) {
        if (s.sp.parent) s.sp.parent.removeChild(s.sp);
        s.sp.destroy({ texture: false, baseTexture: false });
        this.scorchMarks.splice(i, 1);
      } else {
        s.sp.alpha = s.baseAlpha * (s.life / s.maxLife);
      }
    }

    // Living pedestals with painted rotating sigil
    for (const side of ["player", "enemy"]) {
      for (const ped of this.pedestals[side]) {
        ped.runeSp.rotation += dt * (ped.highlight.visible ? 1.85 : 0.32);
        ped.runeSp.alpha = ped.highlight.visible ? 0.65 + 0.25 * Math.sin(this.pulseTimer * 6.5) : 0.2;
      }
    }

    // Ambient venom/frost/SSR status wisps on live board units
    this.auraTimer += dt;
    if (this.auraTimer >= 0.42) {
      this.auraTimer = 0;
      for (const side of ["player", "enemy"]) {
        for (const u of this.board[side]) {
          if (!u || u.dead) continue;
          if (u.keywords.includes("venom")) {
            this.spawnParticles(u.homeX, u.homeY, {
              count: 1, tex: "glow", colors: [0x4ade80],
              speedMin: 12, speedMax: 28, vyBias: -24, sizeMin: 0.18, sizeMax: 0.3, lifeMin: 0.4, lifeMax: 0.6, alpha: 0.7
            });
          }
          if (u.frozen) {
            this.spawnParticles(u.homeX, u.homeY, {
              count: 1, tex: "shard", colors: [0xe0f2fe, 0x7dd3fc],
              speedMin: 10, speedMax: 26, vyBias: -18, sizeMin: 0.22, sizeMax: 0.36, lifeMin: 0.35, lifeMax: 0.55, spin: 5
            });
          }
        }
      }
    }

    // Breathing halo & gentle hover for ready player units
    const pAlpha = 0.5 + 0.5 * Math.sin(this.pulseTimer * 5.2);
    for (let i = 0; i < 4; i++) {
      const u = this.board.player[i];
      if (!u || u.dead) continue;
      if (u.glow.visible) {
        u.glow.alpha = 0.5 + 0.5 * pAlpha;
        u.halo.alpha = 0.18 + 0.18 * pAlpha;
        if (!u.inCombat && !this.busy) {
          const s = 1 + Math.sin(this.pulseTimer * 4.2 + i * 0.9) * 0.028;
          u.standWrap.scale.set(s);
        }
      } else {
        u.halo.alpha = 0;
        if (!u.inCombat && !this.busy) {
          u.standWrap.scale.set(1);
        }
      }
    }

    this.drawAimLines();

    // Ambient sprite particles
    for (let i = 0; i < this.ambientParticles.length; i++) {
      const p = this.ambientParticles[i];
      if (!p || !p.sp || p.sp.destroyed) continue;
      p.sp.x += (p.vx + Math.sin(this.pulseTimer * 1.9 + p.phase) * 10) * dt;
      p.sp.y += p.vy * dt;
      if (p.kind === "sakura") p.sp.rotation += dt * 1.1;
      p.sp.alpha = p.baseAlpha * (0.65 + 0.35 * Math.sin(this.pulseTimer * 2.8 + p.phase));
      if (p.sp.y > ARENA_H + 14) { p.sp.y = -14; p.sp.x = Math.random() * ARENA_W; }
      if (p.sp.y < -14) { p.sp.y = ARENA_H + 14; p.sp.x = Math.random() * ARENA_W; }
      if (p.sp.x > ARENA_W + 14) p.sp.x = -14;
      if (p.sp.x < -14) p.sp.x = ARENA_W + 14;
    }

    // Pooled additive FX particles
    const dragStep = Math.pow(0.94, dt * 60);
    for (let i = 0; i < this.fxPool.length; i++) {
      const p = this.fxPool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.sp.visible = false; continue; }
      p.vx *= p.drag === 0.94 ? dragStep : Math.pow(p.drag, dt * 60);
      p.vy = p.vy * (p.drag === 0.94 ? dragStep : Math.pow(p.drag, dt * 60)) + p.gravity * dt;
      p.sp.x += p.vx * dt;
      p.sp.y += p.vy * dt;
      if (p.alignVel) p.sp.rotation = Math.atan2(p.vy, p.vx);
      else if (p.spin) p.sp.rotation += p.spin * dt;
      const t = 1 - p.life / p.maxLife;
      const sc = p.startScale + (p.endScale - p.startScale) * t;
      p.sp.scale.set(sc);
      p.sp.alpha = p.startAlpha * (1 - t);
    }

    // Pooled shockwave rings
    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) { r.active = false; r.sp.visible = false; continue; }
      const t = 1 - r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - t, 3);
      r.sp.scale.set(r.startScale + (r.endScale - r.startScale) * ease);
      r.sp.alpha = r.startAlpha * (1 - t);
    }

    // Short-lived pillars, slashes & rune pulses
    for (let i = this.tempFx.length - 1; i >= 0; i--) {
      const fx = this.tempFx[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        if (fx.sp.parent) fx.sp.parent.removeChild(fx.sp);
        fx.sp.destroy({ texture: false, baseTexture: false });
        this.tempFx.splice(i, 1);
        continue;
      }
      const t = 1 - fx.life / fx.maxLife;
      if (fx.kind === "pillar") {
        fx.sp.width = fx.baseW * (1 - 0.55 * t);
        fx.sp.alpha = Math.sin(t * Math.PI);
      } else if (fx.kind === "slash") {
        fx.sp.scale.set(fx.baseScale * (0.65 + 0.7 * t));
        fx.sp.alpha = 1 - t;
      } else if (fx.kind === "burst") {
        const ease = 1 - Math.pow(1 - t, 3);
        fx.sp.scale.set(fx.baseScale * (0.28 + 0.92 * ease));
        fx.sp.rotation += dt * 0.6;
        fx.sp.alpha = t < 0.25 ? 1 : (1 - (t - 0.25) / 0.75);
      } else if (fx.kind === "vortex") {
        const ease = 1 - Math.pow(1 - t, 2);
        fx.sp.scale.set(fx.baseScale * (0.25 + 0.95 * ease));
        fx.sp.rotation += dt * 4.4;
        fx.sp.alpha = Math.sin(t * Math.PI) * 0.95;
      } else if (fx.kind === "rune") {
        const ease = 1 - Math.pow(1 - t, 3);
        fx.sp.scale.set(0.24 + (fx.endScale - 0.24) * ease);
        fx.sp.rotation += dt * 2.4;
        fx.sp.alpha = 0.9 * (1 - t);
      }
    }

    // Elastic floating combat numbers
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.age += dt;
      f.sp.y += f.vy * dt;
      f.vy *= 0.92;
      if (f.age < 0.14) {
        const k = f.age / 0.14;
        f.sp.scale.set(0.35 + 0.88 * (1 - Math.pow(1 - k, 3)));
      } else if (f.age < 0.24) {
        const k = (f.age - 0.14) / 0.1;
        f.sp.scale.set(1.23 - 0.23 * k);
      }
      f.sp.alpha = Math.max(0, Math.min(1, (f.life / f.maxLife) * 1.4));
      if (f.life <= 0) {
        if (f.sp.parent) f.sp.parent.removeChild(f.sp);
        f.sp.destroy();
        this.floaters.splice(i, 1);
      }
    }
  }
}
