// Etheria Rush — Real-time Vertical PixiJS Auto-Battler Engine
import { HERO_MAP, ENEMIES_DB } from "./data.js";
import { gameState } from "./state.js";
import { sound } from "./audio.js";
import { calculateDirection, getAnimFrames } from "./assets.js";

const ARENA_W = 420;
const ARENA_H = 680;
const MARGIN_X = 36;
const MIN_Y = 74;
const MAX_Y = 636;
const BATTLE_DURATION = 90;

export class BattleEngine {
  constructor(canvasWrapEl) {
    this.wrap = canvasWrapEl;
    this.app = null;
    this.root = null;
    this.bgLayer = null;
    this.shadowLayer = null;
    this.unitLayer = null;
    this.projLayer = null;
    this.vfxLayer = null;
    this.fxTextLayer = null;
    this.bgSprites = [];

    this.active = false;
    this.paused = false;
    this.phase = "idle"; // "intro" | "combat" | "transition" | "ended"
    this.speed = 1;
    this.autoUlt = false;

    this.stage = null;
    this.assets = null;
    this.callbacks = {};
    this.waveIndex = 0;
    this.timer = BATTLE_DURATION;
    this.transitionTimer = 0;
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.ultFlashTimer = 0;
    this.hudAccum = 0;

    this.units = [];
    this.heroUnits = [];
    this.projectiles = [];
    this.floaters = [];
    this.vfxSprites = [];
    this.stats = {}; // heroId -> { id, name, portrait, dmg, heal }
    this.uidCounter = 1;
    this.boundResize = () => this.resize();
  }

  ensureApp() {
    if (this.app) return;
    this.app = new PIXI.Application({
      width: ARENA_W,
      height: ARENA_H,
      backgroundColor: 0x060912,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true
    });
    this.wrap.appendChild(this.app.view);

    this.root = new PIXI.Container();
    this.bgLayer = new PIXI.Container();
    this.shadowLayer = new PIXI.Container();
    this.unitLayer = new PIXI.Container();
    this.unitLayer.sortableChildren = true;
    this.projLayer = new PIXI.Container();
    this.vfxLayer = new PIXI.Container();
    this.fxTextLayer = new PIXI.Container();

    this.root.addChild(
      this.bgLayer,
      this.shadowLayer,
      this.unitLayer,
      this.projLayer,
      this.vfxLayer,
      this.fxTextLayer
    );
    this.app.stage.addChild(this.root);

    this.app.ticker.add((delta) => this.tick(delta));
    window.addEventListener("resize", this.boundResize);
    this.resize();
  }

  resize() {
    if (!this.app || !this.wrap) return;
    const rect = this.wrap.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.app.renderer.resize(rect.width, rect.height);
    // Cover-width friendly vertical fit keeping full 420x680 visible
    const scale = Math.min(rect.width / ARENA_W, rect.height / ARENA_H);
    this.root.scale.set(scale);
    this.root.x = (rect.width - ARENA_W * scale) / 2;
    this.root.y = (rect.height - ARENA_H * scale) / 2;
    this.baseRootX = this.root.x;
    this.baseRootY = this.root.y;
  }

  startBattle(stage, squadIds, assets, callbacks) {
    this.ensureApp();
    this.clearEntities();

    this.stage = stage;
    this.assets = assets;
    this.callbacks = callbacks || {};
    this.speed = gameState.data.speed || 1;
    this.autoUlt = !!gameState.data.autoUlt;
    this.paused = false;
    this.active = true;
    this.waveIndex = 0;
    this.timer = BATTLE_DURATION;
    this.shakeTime = 0;
    this.ultFlashTimer = 0;
    this.hudAccum = 0;
    this.stats = {};

    this.buildBackground(assets.bg);
    this.spawnHeroes(squadIds);
    this.spawnWave(0);
    this.phase = "intro";
    this.transitionTimer = 0.65;
    if (this.callbacks.onWave) this.callbacks.onWave(1, this.stage.waves.length);
    this.resize();
    this.pushHud();
  }

  stopBattle() {
    this.active = false;
    this.paused = false;
    this.phase = "idle";
    this.clearEntities();
  }

  setPaused(flag) {
    this.paused = !!flag;
  }

  setSpeed(mult) {
    this.speed = mult === 2 ? 2 : 1;
  }

  setAutoUlt(flag) {
    this.autoUlt = !!flag;
  }

  clearEntities() {
    if (!this.app) return;
    [this.bgLayer, this.shadowLayer, this.unitLayer, this.projLayer, this.vfxLayer, this.fxTextLayer].forEach(layer => {
      if (!layer) return;
      while (layer.children.length > 0) {
        const ch = layer.removeChildAt(0);
        ch.destroy({ children: true });
      }
    });
    this.bgSprites = [];
    this.units = [];
    this.heroUnits = [];
    this.projectiles = [];
    this.floaters = [];
    this.vfxSprites = [];
  }

  buildBackground(tex) {
    if (!tex) return;
    // Two seamless stacked tiles for upward wave-rush parallax scrolling
    const s = Math.max(ARENA_W / tex.width, ARENA_H / tex.height) * 1.12;
    const tileW = tex.width * s;
    const tileH = tex.height * s;

    for (let i = 0; i < 2; i++) {
      const sp = new PIXI.Sprite(tex);
      sp.width = tileW;
      sp.height = tileH;
      sp.x = (ARENA_W - tileW) / 2;
      sp.y = -tileH * i + (ARENA_H - tileH);
      this.bgLayer.addChild(sp);
      this.bgSprites.push({ sp, tileH });
    }

    // Subtle dark vignette for crisp sprite readability
    const vig = new PIXI.Graphics();
    vig.beginFill(0x050914, 0.22);
    vig.drawRect(0, 0, ARENA_W, ARENA_H);
    vig.endFill();
    this.bgLayer.addChild(vig);

    // Arena boundary line (subtle ground perspective tint)
    const groundTint = new PIXI.Graphics();
    groundTint.lineStyle(1, 0xffffff, 0.08);
    groundTint.moveTo(24, 340);
    groundTint.lineTo(ARENA_W - 24, 340);
    this.bgLayer.addChild(groundTint);
  }

  createUnitVisual(sheet, anchor, targetH, isBoss, team) {
    const holder = new PIXI.Container();
    const shadow = new PIXI.Graphics();
    const sw = isBoss ? 36 : 21;
    const sh = isBoss ? 12 : 7;
    shadow.beginFill(0x000000, team === "hero" ? 0.36 : 0.40);
    shadow.drawEllipse(0, 0, sw, sh);
    shadow.endFill();
    this.shadowLayer.addChild(shadow);

    const ring = new PIXI.Graphics();
    if (team === "hero") {
      ring.lineStyle(1.6, 0x38bdf8, 0.55);
      ring.drawEllipse(0, 0, 22, 8);
    } else if (isBoss) {
      ring.lineStyle(2.2, 0xef4444, 0.72);
      ring.drawEllipse(0, 0, 40, 14);
    }
    holder.addChild(ring);

    const initDir = team === "hero" ? 4 : 0;
    const frames = getAnimFrames(sheet, initDir, 0);
    let sprite;
    if (frames && frames.length > 0) {
      sprite = new PIXI.AnimatedSprite(frames);
      sprite.animationSpeed = 0.14;
      sprite.play();
    } else {
      const g = new PIXI.Graphics();
      g.beginFill(team === "hero" ? 0x38bdf8 : 0xf87171);
      g.drawRoundedRect(-18, -56, 36, 56, 8);
      g.endFill();
      sprite = g;
    }

    if (sprite.anchor) {
      sprite.anchor.set(anchor[0], anchor[1]);
      const fh = sprite.texture && sprite.texture.height ? sprite.texture.height : 100;
      const scale = Math.max(0.45, Math.min(1.65, targetH / fh));
      sprite.scale.set(scale);
    }
    holder.addChild(sprite);

    // Overhead mini HP + shield/status bar
    const hpW = isBoss ? 72 : 42;
    const hpY = -(targetH + (isBoss ? 14 : 8));
    const barBg = new PIXI.Graphics();
    barBg.beginFill(0x000000, 0.68);
    barBg.drawRoundedRect(-hpW / 2, hpY, hpW, isBoss ? 7 : 5, 3);
    barBg.endFill();
    holder.addChild(barBg);

    const barFill = new PIXI.Graphics();
    holder.addChild(barFill);

    const shieldFill = new PIXI.Graphics();
    holder.addChild(shieldFill);

    this.unitLayer.addChild(holder);
    return { holder, shadow, sprite, ring, barFill, shieldFill, hpW, hpY };
  }

  spawnHeroes(squadIds) {
    const fronts = squadIds.filter(id => HERO_MAP[id]?.line === "front");
    const backs = squadIds.filter(id => HERO_MAP[id]?.line !== "front");

    const placeRow = (ids, yPos) => {
      const count = ids.length;
      const gap = Math.min(92, (ARENA_W - 88) / Math.max(1, count));
      const startX = ARENA_W / 2 - ((count - 1) * gap) / 2;
      ids.forEach((id, i) => {
        const def = HERO_MAP[id];
        const st = gameState.getHeroStats(id);
        const sheet = this.assets.chars[def.charId] || null;
        const vis = this.createUnitVisual(sheet, def.anchor, 82, false, "hero");
        const x = startX + i * gap;
        const unit = {
          uid: this.uidCounter++,
          team: "hero",
          id: def.id,
          name: def.name,
          def,
          sheet,
          isBoss: false,
          x,
          y: yPos + (i % 2 === 0 ? 0 : 12),
          homeX: x,
          homeY: yPos,
          dir: 4, // North
          action: 0,
          hp: st.hp,
          maxHp: st.hp,
          shield: 0,
          atk: st.atk,
          armor: st.def,
          energy: 25,
          maxEnergy: 100,
          range: def.attackRange,
          speed: def.moveSpeed,
          attackInterval: def.attackInterval,
          atkCd: Math.random() * 0.35,
          passiveCd: 6 + Math.random() * 2.5,
          actionLock: 0,
          stunTimer: 0,
          slowTimer: 0,
          hasteTimer: 0,
          critBuffTimer: 0,
          hitFlash: 0,
          dead: false,
          deathTimer: 0,
          removed: false,
          ranged: def.line === "back",
          projColor: def.projColor,
          ...vis
        };
        this.units.push(unit);
        this.heroUnits.push(unit);
        this.stats[def.id] = { id: def.id, name: def.name, portrait: def.portrait, dmg: 0, heal: 0 };
        this.syncUnitVisual(unit);
      });
    };

    placeRow(fronts, 488);
    placeRow(backs, 578);
  }

  spawnWave(index) {
    const wave = this.stage.waves[index] || [];
    const scale = this.stage.scale || 1;
    const waveMult = 1 + index * 0.14;
    const meleeList = wave.filter(eid => !ENEMIES_DB[eid]?.ranged);
    const rangedList = wave.filter(eid => ENEMIES_DB[eid]?.ranged);

    const place = (list, baseY) => {
      const n = list.length;
      if (n === 0) return;
      const gap = Math.min(92, (ARENA_W - 86) / Math.max(1, n));
      const startX = ARENA_W / 2 - ((n - 1) * gap) / 2;
      list.forEach((eid, i) => {
        const def = ENEMIES_DB[eid];
        if (!def) return;
        const sheet = this.assets.enemies[eid] || null;
        const vis = this.createUnitVisual(sheet, def.anchor, def.targetH || 74, !!def.boss, "enemy");
        const maxHp = Math.round(def.hp * scale * waveMult);
        const atk = Math.round(def.atk * Math.pow(scale, 0.85) * (1 + index * 0.08));
        const armor = Math.round(def.def * Math.pow(scale, 0.65));
        const unit = {
          uid: this.uidCounter++,
          team: "enemy",
          id: def.id,
          name: def.name,
          def,
          sheet,
          isBoss: !!def.boss,
          x: startX + i * gap,
          y: baseY - (def.boss ? 26 : 0) + (i % 2 === 0 ? 0 : 12),
          dir: 0, // South toward heroes
          action: 0,
          hp: maxHp,
          maxHp,
          shield: 0,
          atk,
          armor,
          energy: 0,
          maxEnergy: 100,
          range: def.range,
          speed: def.speed,
          attackInterval: def.attackInterval,
          atkCd: 0.4 + Math.random() * 0.5,
          actionLock: 0,
          stunTimer: 0,
          slowTimer: 0,
          hasteTimer: 0,
          critBuffTimer: 0,
          hitFlash: 0,
          dead: false,
          deathTimer: 0,
          removed: false,
          ranged: !!def.ranged,
          projColor: def.projColor,
          ...vis
        };
        this.units.push(unit);
        this.syncUnitVisual(unit);
      });
    };

    place(meleeList, 212);
    place(rangedList, 130);
  }

  setUnitAnim(unit, dir, action, loop = true, animSpeed = 0.14) {
    const dirChanged = unit.dir !== dir;
    const actChanged = unit.action !== action;
    if (!dirChanged && !actChanged) return;
    unit.dir = dir;
    unit.action = action;

    if (!unit.sprite || !unit.sprite.textures) return;
    const frames = getAnimFrames(unit.sheet, dir, action);
    if (!frames || frames.length === 0) return;
    unit.sprite.textures = frames;
    unit.sprite.loop = loop;
    unit.sprite.animationSpeed = animSpeed;
    unit.sprite.gotoAndPlay(0);
  }

  syncUnitVisual(unit) {
    unit.holder.x = unit.x;
    unit.holder.y = unit.y;
    unit.holder.zIndex = Math.round(unit.y);
    unit.shadow.x = unit.x;
    unit.shadow.y = unit.y;

    const hpPct = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
    unit.barFill.clear();
    if (!unit.dead) {
      const color = unit.team === "hero" ? 0x34d399 : (unit.isBoss ? 0xf97316 : 0xef4444);
      unit.barFill.beginFill(color, 1);
      unit.barFill.drawRoundedRect(-unit.hpW / 2 + 1, unit.hpY + 1, (unit.hpW - 2) * hpPct, unit.isBoss ? 5 : 3, 2);
      unit.barFill.endFill();
    }

    unit.shieldFill.clear();
    if (!unit.dead && unit.shield > 0) {
      const shPct = Math.max(0, Math.min(1, unit.shield / unit.maxHp));
      unit.shieldFill.beginFill(0x38bdf8, 0.92);
      unit.shieldFill.drawRoundedRect(-unit.hpW / 2 + 1, unit.hpY - 2, (unit.hpW - 2) * shPct, 2.5, 1);
      unit.shieldFill.endFill();
    }
  }

  spawnFloater(x, y, text, color = 0xffffff, big = false) {
    const t = new PIXI.Text(text, {
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: big ? 20 : 14,
      fontWeight: "900",
      fill: color,
      stroke: "#050914",
      strokeThickness: 4
    });
    t.anchor.set(0.5);
    t.x = x + (Math.random() - 0.5) * 18;
    t.y = y - 62;
    this.fxTextLayer.addChild(t);
    this.floaters.push({ sprite: t, vy: big ? -58 : -44, life: big ? 0.95 : 0.72, maxLife: big ? 0.95 : 0.72 });
  }

  playVfx(effectId, x, y, options = {}) {
    const sheet = this.assets?.effects?.[String(effectId)] || this.assets?.effects?.["10008"];
    if (!sheet) return;
    const frames = sheet.animations?.play || Object.values(sheet.textures || {});
    if (!frames || frames.length === 0) return;

    const sp = new PIXI.AnimatedSprite(frames);
    sp.anchor.set(0.5);
    sp.x = x;
    sp.y = y;
    const targetScale = options.scale !== undefined ? options.scale : 0.72;
    const maxDim = Math.max(sp.texture?.width || 120, sp.texture?.height || 120);
    const autoScale = (options.targetSize || 160) / maxDim;
    sp.scale.set(options.scale !== undefined ? targetScale : Math.min(1.15, Math.max(0.45, autoScale)));
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.loop = false;
    sp.animationSpeed = options.speed || 0.45;
    sp.onComplete = () => {
      if (sp.parent) sp.parent.removeChild(sp);
      sp.destroy();
    };
    this.vfxLayer.addChild(sp);
    sp.play();
    this.vfxSprites.push(sp);
  }

  shake(amp = 6, dur = 0.18) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  dealDamage(attacker, target, rawDmg, opts = {}) {
    if (target.dead || !target) return 0;
    const mitigation = 100 / (100 + Math.max(0, target.armor));
    const critChance = opts.forceCrit ? 1 : ((attacker?.critBuffTimer > 0 ? 0.45 : 0.16));
    const isCrit = !opts.noCrit && Math.random() < critChance;
    let dmg = Math.max(6, Math.round(rawDmg * mitigation * (0.92 + Math.random() * 0.16) * (isCrit ? 1.65 : 1)));

    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
      if (absorbed > 0 && dmg === 0) {
        this.spawnFloater(target.x, target.y, `⛨ ${absorbed}`, 0x7dd3fc, false);
        return absorbed;
      }
    }

    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 0.12;
    target.energy = Math.min(target.maxEnergy, target.energy + (target.isBoss ? 5 : 9));

    if (attacker && attacker.team === "hero" && this.stats[attacker.id]) {
      this.stats[attacker.id].dmg += dmg;
    }

    if (isCrit) {
      sound.playCrit();
      this.spawnFloater(target.x, target.y, `CRIT ${dmg}!`, 0xfde047, true);
    } else if (opts.color) {
      this.spawnFloater(target.x, target.y, `${dmg}`, opts.color, !!opts.big);
    } else {
      sound.playHit();
      this.spawnFloater(target.x, target.y, `${dmg}`, target.team === "hero" ? 0xfca5a5 : 0xffffff, false);
    }

    if (target.hp <= 0) {
      target.dead = true;
      target.deathTimer = 0.85;
      this.setUnitAnim(target, target.dir, 4, false, 0.16);
      if (attacker && !attacker.dead) {
        attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 25);
      }
    }
    return dmg;
  }

  healUnit(healer, target, amount) {
    if (target.dead) return 0;
    const real = Math.min(target.maxHp - target.hp, Math.round(amount));
    if (real <= 0) return 0;
    target.hp += real;
    if (healer && healer.team === "hero" && this.stats[healer.id]) {
      this.stats[healer.id].heal += real;
    }
    this.spawnFloater(target.x, target.y, `+${real}`, 0x34d399, false);
    return real;
  }

  spawnProjectile(attacker, target, rawDmg, color = 0x38bdf8, opts = {}) {
    const g = new PIXI.Graphics();
    g.beginFill(color, 0.95);
    g.drawCircle(0, 0, opts.radius || 5.5);
    g.endFill();
    g.beginFill(0xffffff, 0.85);
    g.drawCircle(0, 0, (opts.radius || 5.5) * 0.45);
    g.endFill();
    g.x = attacker.x;
    g.y = attacker.y - 42;
    this.projLayer.addChild(g);
    this.projectiles.push({
      sprite: g,
      attacker,
      target,
      dmg: rawDmg,
      speed: opts.speed || 380,
      color,
      forceCrit: !!opts.forceCrit,
      effectId: opts.effectId || null,
      alive: true
    });
    sound.playShoot();
  }

  findLiving(team) {
    return this.units.filter(u => u.team === team && !u.dead);
  }

  findNearest(unit, candidates) {
    let best = null;
    let bestDist = Infinity;
    for (const c of candidates) {
      const d = Math.hypot(c.x - unit.x, c.y - unit.y);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return { target: best, dist: bestDist };
  }

  triggerHeroUltimate(heroId) {
    if (!this.active || this.paused || this.phase !== "combat") return false;
    const hero = this.heroUnits.find(u => u.id === heroId);
    if (!hero || hero.dead || hero.energy < hero.maxEnergy) return false;

    const enemies = this.findLiving("enemy");
    const allies = this.findLiving("hero");
    if (enemies.length === 0) return false;

    hero.energy = 0;
    hero.actionLock = 0.72;
    this.setUnitAnim(hero, 4, 10, false, 0.22);
    sound.playUlt();
    this.shake(8, 0.26);

    const ult = hero.def.ult;
    if (this.callbacks.onUltBanner) this.callbacks.onUltBanner(hero.def);

    switch (ult.type) {
      case "shield_stun": {
        allies.forEach(a => {
          a.shield = Math.max(a.shield, Math.round(a.maxHp * 0.34));
          this.playVfx(301, a.x, a.y - 36, { targetSize: 110, speed: 0.42 });
          this.spawnFloater(a.x, a.y, "ESCUDO!", 0x7dd3fc, false);
        });
        enemies.forEach(e => {
          this.dealDamage(hero, e, hero.atk * ult.power, { color: 0xfde047 });
          e.stunTimer = Math.max(e.stunTimer, 2.0);
        });
        break;
      }
      case "aoe_nuke": {
        enemies.forEach(e => {
          this.playVfx(ult.effectId, e.x, e.y - 30, { targetSize: 175, speed: 0.55 });
          this.dealDamage(hero, e, hero.atk * ult.power, { big: true, color: 0xfb923c });
        });
        break;
      }
      case "multi_shot": {
        const target = [...enemies].sort((a, b) => b.hp - a.hp)[0];
        for (let i = 0; i < 5; i++) {
          setTimeout(() => {
            if (!this.active || hero.dead) return;
            const live = target && !target.dead ? target : this.findLiving("enemy")[0];
            if (live) {
              this.spawnProjectile(hero, live, hero.atk * ult.power, 0xfde047, {
                radius: 7, speed: 480, forceCrit: true, effectId: ult.effectId
              });
            }
          }, i * 85);
        }
        break;
      }
      case "team_heal_haste": {
        sound.playHeal();
        allies.forEach(a => {
          this.healUnit(hero, a, hero.atk * ult.power + a.maxHp * 0.24);
          a.hasteTimer = 6.0;
          this.playVfx(ult.effectId, a.x, a.y - 34, { targetSize: 140, speed: 0.45 });
        });
        break;
      }
      case "assassin_blink": {
        const target = [...enemies].sort((a, b) => b.atk - a.atk)[0];
        if (target) {
          hero.x = Math.max(MARGIN_X, Math.min(ARENA_W - MARGIN_X, target.x));
          hero.y = Math.min(MAX_Y, target.y + 38);
          for (let i = 0; i < 3; i++) {
            setTimeout(() => {
              if (!this.active || target.dead) return;
              this.playVfx(ult.effectId, target.x, target.y - 34, { targetSize: 130, speed: 0.55 });
              this.dealDamage(hero, target, hero.atk * ult.power, { forceCrit: true, big: true });
            }, i * 110);
          }
        }
        break;
      }
      case "aoe_stun": {
        this.playVfx(ult.effectId, ARENA_W / 2, 230, { targetSize: 290, speed: 0.48 });
        enemies.forEach(e => {
          this.dealDamage(hero, e, hero.atk * ult.power, { big: true, color: 0xfacc15 });
          e.stunTimer = Math.max(e.stunTimer, 2.5);
          this.spawnFloater(e.x, e.y - 16, "STUN!", 0xfde047, false);
        });
        break;
      }
      case "cleave_lifesteal": {
        let total = 0;
        enemies.forEach(e => {
          this.playVfx(ult.effectId, e.x, e.y - 36, { targetSize: 145, speed: 0.5 });
          total += this.dealDamage(hero, e, hero.atk * ult.power, { big: true, color: 0xfbbf24 });
        });
        this.healUnit(hero, hero, total * 0.45);
        break;
      }
      case "aoe_freeze": {
        enemies.forEach(e => {
          this.playVfx(ult.effectId, e.x, e.y - 32, { targetSize: 155, speed: 0.45 });
          this.dealDamage(hero, e, hero.atk * ult.power, { big: true, color: 0x7dd3fc });
          e.slowTimer = Math.max(e.slowTimer, 3.2);
          e.stunTimer = Math.max(e.stunTimer, 1.2);
        });
        break;
      }
      case "snipe_crit": {
        const target = [...enemies].sort((a, b) => b.hp - a.hp)[0];
        if (target) {
          this.playVfx(ult.effectId, target.x, target.y - 36, { targetSize: 170, speed: 0.55 });
          this.dealDamage(hero, target, hero.atk * ult.power, { forceCrit: true, big: true });
        }
        allies.forEach(a => { a.critBuffTimer = 6.0; });
        break;
      }
      case "heal_and_smite": {
        sound.playHeal();
        allies.forEach(a => {
          this.healUnit(hero, a, hero.atk * ult.power + a.maxHp * 0.16);
        });
        enemies.forEach(e => {
          this.playVfx(ult.effectId, e.x, e.y - 36, { targetSize: 150, speed: 0.48 });
          this.dealDamage(hero, e, hero.atk * 1.9, { big: true, color: 0xfde047 });
        });
        break;
      }
    }

    this.pushHud();
    return true;
  }

  triggerBossUltimate(boss) {
    const allies = this.findLiving("hero");
    if (allies.length === 0) return;
    boss.energy = 0;
    boss.actionLock = 0.65;
    this.setUnitAnim(boss, 0, 7, false, 0.2);
    this.shake(9, 0.28);
    sound.playUlt();
    this.spawnFloater(boss.x, boss.y - 32, "GOLPE DE CHEFE!", 0xf87171, true);
    const effId = boss.def.bossEffectId || 404;
    this.playVfx(effId, ARENA_W / 2, 430, { targetSize: 280, speed: 0.48 });
    allies.forEach(a => {
      this.dealDamage(boss, a, boss.atk * 1.45, { big: true, color: 0xf87171, noCrit: true });
    });
  }

  tick(delta) {
    if (!this.active || this.paused || this.phase === "ended") return;
    const rawDt = Math.min(0.05, delta / 60);
    const dt = rawDt * this.speed;

    // Camera shake
    if (this.shakeTime > 0) {
      this.shakeTime -= rawDt;
      const k = Math.max(0, this.shakeTime / 0.25);
      this.root.x = this.baseRootX + (Math.random() - 0.5) * this.shakeAmp * 2 * k;
      this.root.y = this.baseRootY + (Math.random() - 0.5) * this.shakeAmp * 2 * k;
    } else {
      this.root.x = this.baseRootX;
      this.root.y = this.baseRootY;
      this.shakeAmp = 0;
    }

    if (this.phase === "intro") {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) this.phase = "combat";
      this.updateFloaters(dt);
      return;
    }

    if (this.phase === "transition") {
      this.transitionTimer -= dt;
      // Scroll map downward so heroes appear to rush upward toward the next wave!
      for (const b of this.bgSprites) {
        b.sp.y += 140 * dt;
        if (b.sp.y >= ARENA_H) {
          b.sp.y -= b.tileH * 2;
        }
      }
      // Heroes jog north back to formation
      const fronts = this.heroUnits.filter(h => !h.dead && h.def.line === "front");
      const backs = this.heroUnits.filter(h => !h.dead && h.def.line !== "front");
      const moveBack = (list, targetY) => {
        const gap = Math.min(92, (ARENA_W - 88) / Math.max(1, list.length));
        const sx = ARENA_W / 2 - ((list.length - 1) * gap) / 2;
        list.forEach((h, i) => {
          const tx = sx + i * gap;
          h.x += (tx - h.x) * Math.min(1, dt * 4);
          h.y += (targetY - h.y) * Math.min(1, dt * 4);
          this.setUnitAnim(h, 4, 2, true, 0.22);
          this.syncUnitVisual(h);
        });
      };
      moveBack(fronts, 492);
      moveBack(backs, 580);
      this.updateFloaters(dt);

      if (this.transitionTimer <= 0) {
        this.waveIndex += 1;
        this.spawnWave(this.waveIndex);
        this.phase = "combat";
        if (this.callbacks.onWave) this.callbacks.onWave(this.waveIndex + 1, this.stage.waves.length);
        // Heal surviving heroes slightly between waves
        this.heroUnits.forEach(h => {
          if (!h.dead) this.healUnit(null, h, h.maxHp * 0.14);
        });
      }
      return;
    }

    // COMBAT PHASE
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0;
      this.finishBattle(false, "timeout");
      return;
    }

    const heroesAlive = this.findLiving("hero");
    const enemiesAlive = this.findLiving("enemy");

    if (heroesAlive.length === 0) {
      this.finishBattle(false, "wiped");
      return;
    }
    if (enemiesAlive.length === 0) {
      if (this.waveIndex < this.stage.waves.length - 1) {
        this.phase = "transition";
        this.transitionTimer = 1.15;
        return;
      } else {
        this.finishBattle(true, "clear");
        return;
      }
    }

    // Update all units
    for (const u of this.units) {
      if (u.removed) continue;
      if (u.dead) {
        u.deathTimer -= dt;
        if (u.deathTimer <= 0) {
          u.holder.visible = false;
          u.shadow.visible = false;
          u.removed = true;
        } else {
          u.holder.alpha = Math.max(0, u.deathTimer / 0.85);
        }
        continue;
      }

      if (u.hitFlash > 0) {
        u.hitFlash -= dt;
        if (u.sprite) u.sprite.tint = 0xff8888;
      } else if (u.slowTimer > 0) {
        if (u.sprite) u.sprite.tint = 0x93c5fd;
      } else if (u.stunTimer > 0) {
        if (u.sprite) u.sprite.tint = 0xfef08a;
      } else if (u.sprite) {
        u.sprite.tint = 0xffffff;
      }

      if (u.hasteTimer > 0) u.hasteTimer -= dt;
      if (u.critBuffTimer > 0) u.critBuffTimer -= dt;
      if (u.slowTimer > 0) u.slowTimer -= dt;
      if (u.actionLock > 0) u.actionLock -= dt;

      if (u.stunTimer > 0) {
        u.stunTimer -= dt;
        this.setUnitAnim(u, u.dir, 0, true, 0.08);
        this.syncUnitVisual(u);
        continue;
      }

      // Auto ultimate for heroes
      if (u.team === "hero" && this.autoUlt && u.energy >= u.maxEnergy && u.actionLock <= 0) {
        this.triggerHeroUltimate(u.id);
        continue;
      }
      // Boss ultimate
      if (u.team === "enemy" && u.isBoss && u.energy >= u.maxEnergy && u.actionLock <= 0) {
        this.triggerBossUltimate(u);
        continue;
      }

      // Healer auto-heal priority
      if (u.team === "hero" && u.def.role === "healer" && u.atkCd <= 0 && u.actionLock <= 0) {
        const hurt = heroesAlive.filter(a => a.hp / a.maxHp < 0.85).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
        if (hurt) {
          this.setUnitAnim(u, 4, 7, false, 0.2);
          this.healUnit(u, hurt, u.atk * 1.45);
          this.playVfx(10001, hurt.x, hurt.y - 30, { targetSize: 95, speed: 0.5 });
          u.energy = Math.min(u.maxEnergy, u.energy + 16);
          u.atkCd = u.attackInterval * (u.hasteTimer > 0 ? 0.65 : 1);
          u.actionLock = 0.35;
          this.syncUnitVisual(u);
          continue;
        }
      }

      const foes = u.team === "hero" ? enemiesAlive : heroesAlive;
      const { target, dist } = this.findNearest(u, foes);
      if (!target) continue;

      const dx = target.x - u.x;
      const dy = target.y - u.y;
      const dir = calculateDirection(dx, dy);

      if (u.atkCd > 0) u.atkCd -= dt * (u.hasteTimer > 0 ? 1.45 : (u.slowTimer > 0 ? 0.65 : 1));
      if (u.team === "hero" && u.passiveCd > 0) u.passiveCd -= dt;

      if (dist > u.range) {
        if (u.actionLock <= 0) {
          const mv = u.speed * (u.slowTimer > 0 ? 0.6 : 1);
          const nx = dx / Math.max(1, dist);
          const ny = dy / Math.max(1, dist);
          u.x += nx * mv * dt;
          u.y += ny * mv * dt;
          this.setUnitAnim(u, dir, 2, true, 0.19);
        }
      } else if (u.atkCd <= 0 && u.actionLock <= 0) {
        // Attack!
        u.atkCd = u.attackInterval;
        u.actionLock = 0.32;
        u.energy = Math.min(u.maxEnergy, u.energy + 14);
        const isPassive = u.team === "hero" && u.passiveCd <= 0;
        if (isPassive) u.passiveCd = 8.5;

        const atkAction = u.ranged ? 7 : 3;
        this.setUnitAnim(u, dir, isPassive ? 7 : atkAction, false, 0.22);

        if (u.ranged) {
          this.spawnProjectile(u, target, u.atk * (isPassive ? 1.5 : 1), u.projColor || 0x38bdf8, {
            radius: isPassive ? 7 : 5,
            effectId: isPassive ? 302 : null
          });
        } else {
          if (isPassive) {
            this.playVfx(10008, target.x, target.y - 32, { targetSize: 110, speed: 0.55 });
          }
          this.dealDamage(u, target, u.atk * (isPassive ? 1.55 : 1), isPassive ? { color: 0x38bdf8 } : {});
        }
      } else if (u.actionLock <= 0) {
        this.setUnitAnim(u, dir, 0, true, 0.12);
      }

      // Soft separation steering so sprites don't overlap on the same pixel
      for (const other of this.units) {
        if (other === u || other.dead || other.team !== u.team) continue;
        const sx = u.x - other.x;
        const sy = u.y - other.y;
        const sd = Math.hypot(sx, sy);
        const minSep = u.isBoss || other.isBoss ? 52 : 34;
        if (sd > 0.1 && sd < minSep) {
          const push = (minSep - sd) * 2.2 * dt;
          u.x += (sx / sd) * push;
          u.y += (sy / sd) * push;
        }
      }

      u.x = Math.max(MARGIN_X, Math.min(ARENA_W - MARGIN_X, u.x));
      u.y = Math.max(MIN_Y, Math.min(MAX_Y, u.y));
      this.syncUnitVisual(u);
    }

    this.updateProjectiles(dt);
    this.updateFloaters(dt);

    this.hudAccum += rawDt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.pushHud();
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.target || p.target.dead) {
        if (p.sprite.parent) p.sprite.parent.removeChild(p.sprite);
        p.sprite.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }
      const tx = p.target.x;
      const ty = p.target.y - 34;
      const dx = tx - p.sprite.x;
      const dy = ty - p.sprite.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= p.speed * dt + 8) {
        if (p.effectId) this.playVfx(p.effectId, tx, ty, { targetSize: 90, speed: 0.55 });
        this.dealDamage(p.attacker, p.target, p.dmg, { forceCrit: p.forceCrit });
        if (p.sprite.parent) p.sprite.parent.removeChild(p.sprite);
        p.sprite.destroy();
        this.projectiles.splice(i, 1);
      } else {
        p.sprite.x += (dx / dist) * p.speed * dt;
        p.sprite.y += (dy / dist) * p.speed * dt;
      }
    }
  }

  updateFloaters(dt) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.sprite.y += f.vy * dt;
      f.vy *= 0.94;
      f.sprite.alpha = Math.max(0, f.life / f.maxLife);
      if (f.life <= 0) {
        if (f.sprite.parent) f.sprite.parent.removeChild(f.sprite);
        f.sprite.destroy();
        this.floaters.splice(i, 1);
      }
    }
  }

  pushHud() {
    if (!this.callbacks.onHudUpdate) return;
    const boss = this.units.find(u => u.team === "enemy" && u.isBoss && !u.dead) || null;
    this.callbacks.onHudUpdate({
      timer: Math.max(0, Math.ceil(this.timer)),
      wave: this.waveIndex + 1,
      totalWaves: this.stage.waves.length,
      heroes: this.heroUnits.map(h => ({
        id: h.id,
        hp: h.hp,
        maxHp: h.maxHp,
        energy: h.energy,
        maxEnergy: h.maxEnergy,
        dead: h.dead
      })),
      boss: boss
        ? { name: boss.name, hp: boss.hp, maxHp: boss.maxHp, energy: boss.energy, maxEnergy: boss.maxEnergy }
        : null
    });
  }

  finishBattle(victory, reason) {
    this.phase = "ended";
    this.active = false;
    const aliveHeroes = this.heroUnits.filter(h => !h.dead).length;
    const deaths = this.heroUnits.length - aliveHeroes;
    const stars = victory ? (deaths === 0 ? 3 : (deaths === 1 ? 2 : 1)) : 0;
    if (victory) sound.playVictory();
    else sound.playDefeat();
    if (this.callbacks.onBattleEnd) {
      this.callbacks.onBattleEnd({
        victory,
        reason,
        stars,
        stage: this.stage,
        stats: Object.values(this.stats)
      });
    }
  }
}
