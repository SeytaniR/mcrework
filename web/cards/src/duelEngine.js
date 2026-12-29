// Etheria Cards — 2.5D Tactical Card Duel Engine (PixiJS)
// Cards rest flat on rune pedestals; when summoned or fighting, characters
// LITERALLY RISE OUT OF THEIR CARD into full 2.5D animated combat sprites!
import { getAnyCard } from "./data.js";
import { cardState } from "./state.js";
import { sound } from "./audio.js";
import { calculateDirection, getAnimFrames } from "./assets.js";

const ARENA_W = 420;
const ARENA_H = 540;
const SLOT_XS = [66, 162, 258, 354];
const ENEMY_Y = 166;
const PLAYER_Y = 384;
const ENEMY_CMD_POS = { x: ARENA_W / 2, y: 40 };
const PLAYER_CMD_POS = { x: ARENA_W / 2, y: 512 };
const MAX_HAND = 5;
const MAX_MANA = 8;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class DuelEngine {
  constructor(wrapEl) {
    this.wrap = wrapEl;
    this.app = null;
    this.root = null;
    this.bgLayer = null;
    this.ambientLayer = null;
    this.pedestalLayer = null;
    this.boardLayer = null;
    this.unitLayer = null;
    this.projLayer = null;
    this.vfxLayer = null;
    this.textLayer = null;

    this.active = false;
    this.busy = false;
    this.turn = "player"; // "player" | "enemy"
    this.turnNum = 1;
    this.arena = null;
    this.assets = null;
    this.callbacks = {};

    this.playerHp = 24;
    this.playerMaxHp = 24;
    this.enemyHp = 22;
    this.enemyMaxHp = 22;
    this.playerMana = 1;
    this.playerMaxMana = 1;
    this.enemyMana = 1;
    this.enemyMaxMana = 1;

    this.playerDeck = [];
    this.enemyDeck = [];
    this.playerHand = [];
    this.enemyHand = [];

    this.board = {
      player: [null, null, null, null],
      enemy: [null, null, null, null]
    };
    this.pedestals = {
      player: [],
      enemy: []
    };

    this.selectedHandIdx = null;
    this.selectedAttackerSlot = null;

    this.ambientParticles = [];
    this.shardParticles = [];
    this.floaters = [];
    this.tweens = [];
    this.shakeTime = 0;
    this.shakeAmp = 0;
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
      backgroundColor: 0x060912,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true
    });
    this.wrap.appendChild(this.app.view);

    this.root = new PIXI.Container();
    this.bgLayer = new PIXI.Container();
    this.ambientLayer = new PIXI.Container();
    this.pedestalLayer = new PIXI.Container();
    this.boardLayer = new PIXI.Container();
    this.unitLayer = new PIXI.Container();
    this.unitLayer.sortableChildren = true;
    this.projLayer = new PIXI.Container();
    this.vfxLayer = new PIXI.Container();
    this.textLayer = new PIXI.Container();

    this.root.addChild(
      this.bgLayer,
      this.ambientLayer,
      this.pedestalLayer,
      this.boardLayer,
      this.unitLayer,
      this.projLayer,
      this.vfxLayer,
      this.textLayer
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
    const scale = Math.min(rect.width / ARENA_W, rect.height / ARENA_H);
    this.root.scale.set(scale);
    this.baseRootX = (rect.width - ARENA_W * scale) / 2;
    this.baseRootY = (rect.height - ARENA_H * scale) / 2;
    this.root.x = this.baseRootX;
    this.root.y = this.baseRootY;
  }

  clearLayers() {
    if (!this.app) return;
    [
      this.bgLayer, this.ambientLayer, this.pedestalLayer,
      this.boardLayer, this.unitLayer, this.projLayer,
      this.vfxLayer, this.textLayer
    ].forEach((layer) => {
      while (layer.children.length > 0) {
        const ch = layer.removeChildAt(0);
        ch.destroy({ children: true });
      }
    });
    this.board = { player: [null, null, null, null], enemy: [null, null, null, null] };
    this.pedestals = { player: [], enemy: [] };
    this.ambientParticles = [];
    this.shardParticles = [];
    this.floaters = [];
    this.tweens = [];
  }

  shuffle(arr) {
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

    this.arena = arena;
    this.assets = assets;
    this.callbacks = callbacks || {};
    this.active = true;
    this.busy = false;
    this.turn = "player";
    this.turnNum = 1;

    this.playerHp = 24;
    this.playerMaxHp = 24;
    this.enemyHp = arena.commanderHp;
    this.enemyMaxHp = arena.commanderHp;
    this.playerMaxMana = 2; // Start at 2 mana so turn 1 is immediately exciting!
    this.playerMana = 2;
    this.enemyMaxMana = 1;
    this.enemyMana = 1;

    this.playerDeck = this.shuffle(playerDeckIds);
    this.enemyDeck = this.shuffle(arena.deck);
    this.playerHand = [];
    this.enemyHand = [];
    this.selectedHandIdx = null;
    this.selectedAttackerSlot = null;

    this.buildArenaBg();
    this.buildPedestals();
    this.buildAmbientParticles(arena.ambient);
    this.resize();

    // Draw opening hands
    for (let i = 0; i < 4; i++) this.drawCard("player");
    for (let i = 0; i < 3; i++) this.drawCard("enemy");

    this.emitState();
    this.showBanner("SEU TURNO");
    sound.playCardDraw();
  }

  stopDuel() {
    this.active = false;
    this.busy = false;
    this.clearLayers();
  }

  buildArenaBg() {
    if (this.assets.arena) {
      const sp = new PIXI.Sprite(this.assets.arena);
      const s = Math.max(ARENA_W / sp.texture.width, ARENA_H / sp.texture.height);
      sp.scale.set(s);
      sp.x = (ARENA_W - sp.width) / 2;
      sp.y = (ARENA_H - sp.height) / 2;
      sp.eventMode = "static";
      sp.on("pointertap", () => this.onArenaBgTap());
      this.bgLayer.addChild(sp);
    }

    // Subtle dark edge tint for crisp card readability
    const tint = new PIXI.Graphics();
    tint.beginFill(0x060914, 0.16);
    tint.drawRect(0, 0, ARENA_W, ARENA_H);
    tint.endFill();
    this.bgLayer.addChild(tint);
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

        const base = new PIXI.Graphics();
        base.lineStyle(1.8, side === "player" ? 0x38bdf8 : 0xf87171, 0.34);
        base.beginFill(side === "player" ? 0x0b162c : 0x220c14, 0.32);
        base.drawRoundedRect(-40, -52, 80, 104, 10);
        base.endFill();
        c.addChild(base);

        const highlight = new PIXI.Graphics();
        highlight.visible = false;
        highlight.lineStyle(3, side === "player" ? 0x34d399 : 0xf87171, 0.95);
        highlight.beginFill(side === "player" ? 0x34d399 : 0xf87171, 0.16);
        highlight.drawRoundedRect(-42, -54, 84, 108, 12);
        highlight.endFill();
        c.addChild(highlight);

        const rune = new PIXI.Graphics();
        rune.lineStyle(1.2, 0xf5c542, 0.25);
        rune.drawEllipse(0, 18, 28, 10);
        c.addChild(rune);

        c.on("pointertap", () => this.onSlotTap(side, i));
        this.pedestalLayer.addChild(c);
        this.pedestals[side].push({ container: c, highlight, x, y: yPos });
      }
    };
    makeSide("enemy", ENEMY_Y);
    makeSide("player", PLAYER_Y);
  }

  buildAmbientParticles(kind) {
    const count = 20;
    for (let i = 0; i < count; i++) {
      const g = new PIXI.Graphics();
      if (kind === "sakura") {
        g.beginFill(0xffb7d5, 0.72);
        g.drawEllipse(0, 0, 4.5, 2.5);
        g.endFill();
      } else if (kind === "fireflies") {
        g.beginFill(0x5eead4, 0.75);
        g.drawCircle(0, 0, 2.4);
        g.endFill();
      } else {
        g.beginFill(0xfbbf24, 0.8);
        g.drawCircle(0, 0, 2.4);
        g.endFill();
      }
      g.x = Math.random() * ARENA_W;
      g.y = Math.random() * ARENA_H;
      this.ambientLayer.addChild(g);
      this.ambientParticles.push({
        g,
        kind,
        vx: kind === "sakura" ? 16 + Math.random() * 16 : (Math.random() - 0.5) * 18,
        vy: kind === "sakura" ? 20 + Math.random() * 18 : (kind === "embers" ? -(24 + Math.random() * 24) : (Math.random() - 0.5) * 14),
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  drawCard(side) {
    const deck = side === "player" ? this.playerDeck : this.enemyDeck;
    const hand = side === "player" ? this.playerHand : this.enemyHand;
    if (deck.length === 0) return false;
    const id = deck.pop();
    if (hand.length >= MAX_HAND) return false;
    const def = side === "player" ? cardState.getEffectiveCard(id) : getAnyCard(id);
    if (!def) return false;
    hand.push(def);
    return true;
  }

  selectHandCard(idx) {
    if (!this.active || this.busy || this.turn !== "player") return;
    if (this.selectedHandIdx === idx) {
      this.selectedHandIdx = null;
    } else {
      const card = this.playerHand[idx];
      if (!card || card.cost > this.playerMana) {
        if (this.callbacks.onHint) this.callbacks.onHint("Mana insuficiente!");
        return;
      }
      this.selectedHandIdx = idx;
      this.selectedAttackerSlot = null;
      sound.playClick();
    }
    this.updateHighlights();
    this.emitState();
  }

  async onArenaBgTap() {
    if (!this.active || this.busy || this.turn !== "player") return;
    if (this.selectedHandIdx !== null) {
      const card = this.playerHand[this.selectedHandIdx];
      if (card && card.kind === "spell") {
        await this.castPlayerSpell(this.selectedHandIdx);
      }
    }
  }

  async onSlotTap(side, slotIdx) {
    if (!this.active || this.busy || this.turn !== "player") return;

    // 1. If a card in hand is selected:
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

    // 2. If an attacker is already selected:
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
        if (hasTaunt && !this.board.enemy[slotIdx].card.keywords.includes("taunt")) {
          if (this.callbacks.onHint) this.callbacks.onHint("Ataque a unidade com 🛡️ Provocar primeiro!");
          return;
        }
        const attIdx = this.selectedAttackerSlot;
        this.selectedAttackerSlot = null;
        this.updateHighlights();
        await this.runAttackSequence("player", attIdx, "enemy", slotIdx);
        return;
      }
      if (side === "player" && this.board.player[slotIdx]?.canAttack && !this.board.player[slotIdx].frozen) {
        this.selectedAttackerSlot = slotIdx;
        sound.playClick();
        this.updateHighlights();
        this.emitState();
        return;
      }
    }

    // 3. Otherwise select ready player unit to attack
    if (side === "player") {
      const u = this.board.player[slotIdx];
      if (u && u.canAttack && !u.frozen) {
        this.selectedAttackerSlot = slotIdx;
        sound.playClick();
        this.updateHighlights();
        this.emitState();
      } else if (u && u.frozen) {
        if (this.callbacks.onHint) this.callbacks.onHint("Congelado neste turno!");
      } else if (u && !u.canAttack) {
        if (this.callbacks.onHint) this.callbacks.onHint("Esta unidade já agiu ou aguarda o próximo turno.");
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
      if (this.callbacks.onHint) this.callbacks.onHint("Derrote primeiro a unidade com 🛡️ Provocar!");
      return;
    }
    const idx = this.selectedAttackerSlot;
    this.selectedAttackerSlot = null;
    this.updateHighlights();
    await this.runAttackSequence("player", idx, "enemy_cmd", -1);
  }

  enemyHasTaunt() {
    return this.board.enemy.some(u => u && !u.dead && u.card.keywords?.includes("taunt"));
  }

  playerHasTaunt() {
    return this.board.player.some(u => u && !u.dead && u.card.keywords?.includes("taunt"));
  }

  updateHighlights() {
    const selHand = this.selectedHandIdx !== null ? this.playerHand[this.selectedHandIdx] : null;
    const selAtt = this.selectedAttackerSlot !== null ? this.board.player[this.selectedAttackerSlot] : null;
    const enemyTaunt = this.enemyHasTaunt();

    for (let i = 0; i < 4; i++) {
      const pPed = this.pedestals.player[i];
      const ePed = this.pedestals.enemy[i];
      pPed.highlight.visible = !!(selHand && selHand.kind === "unit" && !this.board.player[i]);

      const eUnit = this.board.enemy[i];
      const validEnemyTarget = !!(selAtt && eUnit && (!enemyTaunt || eUnit.card.keywords?.includes("taunt")));
      ePed.highlight.visible = validEnemyTarget;
    }

    const canHitCmd = !!(selAtt && !enemyTaunt);
    if (this.callbacks.onEnemyCmdTargetable) this.callbacks.onEnemyCmdTargetable(canHitCmd);

    if (this.callbacks.onHint) {
      if (selHand && selHand.kind === "unit") {
        this.callbacks.onHint("Toque em um espaço verde para invocar!");
      } else if (selHand && selHand.kind === "spell") {
        this.callbacks.onHint("Toque na arena para conjurar a magia!");
      } else if (selAtt) {
        this.callbacks.onHint(enemyTaunt ? "Ataque o inimigo com 🛡️ Provocar!" : "Toque em um inimigo ou no Comandante!");
      } else {
        this.callbacks.onHint("");
      }
    }
  }

  createBoardVisual(cardDef, side, x, y) {
    // 1. Lying Ornate Card Container (resting state on pedestal)
    const cardWrap = new PIXI.Container();
    cardWrap.x = x;
    cardWrap.y = y;

    const glow = new PIXI.Graphics();
    glow.lineStyle(3, cardDef.rarity === "SSR" ? 0xfbbf24 : (side === "player" ? 0x34d399 : 0xf87171), 0.9);
    glow.drawRoundedRect(-41, -53, 82, 106, 10);
    glow.visible = false;
    cardWrap.addChild(glow);

    // Art clipped behind frame window
    const artTex = this.assets.arts[cardDef.art];
    if (artTex) {
      const art = new PIXI.Sprite(artTex);
      const mask = new PIXI.Graphics();
      mask.beginFill(0xffffff);
      mask.drawRoundedRect(-33, -46, 66, 60, 6);
      mask.endFill();
      cardWrap.addChild(mask);

      const scaleCover = cardDef.isCreatureArt
        ? Math.min(64 / artTex.width, 58 / artTex.height)
        : Math.max(68 / artTex.width, 62 / artTex.height);
      art.scale.set(scaleCover);
      art.anchor.set(0.5);
      art.x = 0;
      art.y = -16;
      art.mask = mask;
      cardWrap.addChild(art);
    }

    // Ornate painted frame overlay (transparent center window!)
    const fTex = this.assets.frames[cardDef.rarity] || this.assets.frames.R;
    if (fTex) {
      const fSp = new PIXI.Sprite(fTex);
      fSp.anchor.set(0.5);
      fSp.width = 78;
      fSp.height = 104;
      cardWrap.addChild(fSp);
    }

    // Card Name on nameplate
    const nameTxt = new PIXI.Text(cardDef.name, {
      fontFamily: "system-ui, sans-serif",
      fontSize: 8.5,
      fontWeight: "900",
      fill: 0xffffff,
      stroke: 0x000000,
      strokeThickness: 2.5
    });
    nameTxt.anchor.set(0.5);
    nameTxt.y = 30;
    cardWrap.addChild(nameTxt);

    // Keywords indicator strip
    const kwIcons = (cardDef.keywords || []).map(k => k === "taunt" ? "🛡️" : (k === "rush" ? "⚡" : (k === "ranged" ? "🏹" : ""))).join("");
    const kwTxt = new PIXI.Text(kwIcons, { fontSize: 11 });
    kwTxt.anchor.set(0.5);
    kwTxt.y = -46;
    cardWrap.addChild(kwTxt);

    // ATK Badge (bottom-left)
    const atkBg = new PIXI.Graphics();
    atkBg.beginFill(0xd97706);
    atkBg.lineStyle(1.5, 0xffffff);
    atkBg.drawCircle(-31, 44, 11);
    atkBg.endFill();
    cardWrap.addChild(atkBg);
    const atkTxt = new PIXI.Text(String(cardDef.atk), {
      fontSize: 11.5, fontWeight: "900", fill: 0xffffff
    });
    atkTxt.anchor.set(0.5);
    atkTxt.x = -31; atkTxt.y = 44;
    cardWrap.addChild(atkTxt);

    // HP Badge (bottom-right)
    const hpBg = new PIXI.Graphics();
    hpBg.beginFill(0xb91c1c);
    hpBg.lineStyle(1.5, 0xffffff);
    hpBg.drawCircle(31, 44, 11);
    hpBg.endFill();
    cardWrap.addChild(hpBg);
    const hpTxt = new PIXI.Text(String(cardDef.hp), {
      fontSize: 11.5, fontWeight: "900", fill: 0xffffff
    });
    hpTxt.anchor.set(0.5);
    hpTxt.x = 31; hpTxt.y = 44;
    cardWrap.addChild(hpTxt);

    // Shield & Freeze visual overlays
    const statusOverlay = new PIXI.Graphics();
    cardWrap.addChild(statusOverlay);

    // Gentle 2.5D card perspective tilt while resting on board
    cardWrap.scale.set(1, 0.96);
    this.boardLayer.addChild(cardWrap);

    // 2. 2.5D STAND-UP ANIMATED CHARACTER SPRITE (hidden inside card until rising!)
    const standWrap = new PIXI.Container();
    standWrap.x = x;
    standWrap.y = y + 10;
    standWrap.visible = false;

    const standShadow = new PIXI.Graphics();
    standShadow.beginFill(0x000000, 0.45);
    standShadow.drawEllipse(0, 0, 24, 9);
    standShadow.endFill();
    standWrap.addChild(standShadow);

    const sheet = this.assets.sprites[cardDef.spriteId] || null;
    const initDir = side === "player" ? 4 : 0;
    const frames = getAnimFrames(sheet, initDir, 0);
    let sprite;
    if (frames && frames.length > 0) {
      sprite = new PIXI.AnimatedSprite(frames);
      sprite.anchor.set(cardDef.anchor[0], cardDef.anchor[1]);
      const fh = sprite.texture?.height || 100;
      const sc = Math.max(0.5, Math.min(1.6, (cardDef.targetH || 84) / fh));
      sprite.scale.set(sc);
      sprite.animationSpeed = 0.14;
      sprite.play();
    } else {
      sprite = new PIXI.Graphics();
      sprite.beginFill(side === "player" ? 0x38bdf8 : 0xf87171);
      sprite.drawRoundedRect(-18, -56, 36, 56, 8);
      sprite.endFill();
    }
    standWrap.addChild(sprite);
    this.unitLayer.addChild(standWrap);

    return { cardWrap, glow, atkTxt, hpTxt, statusOverlay, standWrap, sprite, sheet, dir: initDir, action: 0 };
  }

  refreshUnitCard(u) {
    if (!u || u.dead) return;
    u.atkTxt.text = String(u.atk);
    u.hpTxt.text = String(u.hp);
    u.statusOverlay.clear();
    if (u.shield) {
      u.statusOverlay.lineStyle(2.5, 0x38bdf8, 0.9);
      u.statusOverlay.drawRoundedRect(-38, -50, 76, 100, 9);
    }
    if (u.frozen) {
      u.statusOverlay.beginFill(0x7dd3fc, 0.28);
      u.statusOverlay.drawRoundedRect(-38, -50, 76, 100, 9);
      u.statusOverlay.endFill();
    }
    u.glow.visible = u.side === "player" && this.turn === "player" && u.canAttack && !u.frozen;
  }

  setSpriteAnim(u, dir, action, loop = true, speed = 0.18) {
    if (u.dir === dir && u.action === action) return;
    u.dir = dir;
    u.action = action;
    if (!u.sprite || !u.sprite.textures) return;
    const frames = getAnimFrames(u.sheet, dir, action);
    if (!frames || frames.length === 0) return;
    u.sprite.textures = frames;
    u.sprite.loop = loop;
    u.sprite.animationSpeed = speed;
    u.sprite.gotoAndPlay(0);
  }

  tween(durationMs, onUpdate) {
    return new Promise((resolve) => {
      const start = performance.now();
      this.tweens.push({ start, durationMs, onUpdate, resolve });
    });
  }

  async riseFromCard(u) {
    sound.playRise25D();
    u.standWrap.visible = true;
    u.standWrap.x = u.homeX;
    u.standWrap.y = u.homeY + 12;
    u.standWrap.zIndex = Math.round(u.standWrap.y);
    u.cardWrap.alpha = 0.65;
    this.playVfx(301, u.homeX, u.homeY + 4, { targetSize: 96, speed: 0.55 });
    await this.tween(240, (t) => {
      const e = 1 - Math.pow(1 - t, 3);
      u.standWrap.scale.set(0.18 + 0.82 * e);
      u.cardWrap.scale.set(1, 0.96 - 0.16 * e);
    });
    u.standWrap.scale.set(1);
  }

  async foldIntoCard(u) {
    if (u.dead) return;
    await this.tween(200, (t) => {
      const e = t * t;
      u.standWrap.scale.set(1 - 0.82 * e);
      u.cardWrap.scale.set(1, 0.8 + 0.16 * e);
    });
    u.standWrap.visible = false;
    u.standWrap.scale.set(1);
    u.cardWrap.alpha = 1;
    u.cardWrap.scale.set(1, 0.96);
    this.refreshUnitCard(u);
  }

  async runUnitTo(u, tx, ty, speedPx = 420) {
    const sx = u.standWrap.x;
    const sy = u.standWrap.y;
    const dist = Math.hypot(tx - sx, ty - sy);
    if (dist < 4) return;
    const dir = calculateDirection(tx - sx, ty - sy);
    // Uses REAL 4-frame run/walk spritesheet (action 2)
    this.setSpriteAnim(u, dir, 2, true, 0.24);
    const dur = Math.max(160, Math.min(540, (dist / speedPx) * 1000));
    await this.tween(dur, (t) => {
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      u.standWrap.x = sx + (tx - sx) * e;
      u.standWrap.y = sy + (ty - sy) * e;
      u.standWrap.zIndex = Math.round(u.standWrap.y);
    });
  }

  async fireProjectile(fromX, fromY, toX, toY, color = 0x38bdf8) {
    const g = new PIXI.Graphics();
    g.beginFill(color, 1);
    g.drawCircle(0, 0, 7);
    g.endFill();
    g.beginFill(0xffffff, 0.9);
    g.drawCircle(0, 0, 3.2);
    g.endFill();
    g.x = fromX;
    g.y = fromY - 38;
    this.projLayer.addChild(g);
    sound.playShoot();
    await this.tween(230, (t) => {
      g.x = fromX + (toX - fromX) * t;
      g.y = (fromY - 38) + ((toY - 28) - (fromY - 38)) * t;
    });
    if (g.parent) g.parent.removeChild(g);
    g.destroy();
  }

  spawnFloater(x, y, text, color = 0xffffff, big = false) {
    const t = new PIXI.Text(text, {
      fontFamily: "system-ui, sans-serif",
      fontSize: big ? 24 : 16,
      fontWeight: "900",
      fill: color,
      stroke: 0x050914,
      strokeThickness: 4.5
    });
    t.anchor.set(0.5);
    t.x = x + (Math.random() - 0.5) * 14;
    t.y = y - 24;
    this.textLayer.addChild(t);
    this.floaters.push({ sp: t, vy: big ? -58 : -44, life: 0.9, maxLife: 0.9 });
  }

  spawnShatter(x, y, color = 0xf5c542) {
    sound.playShatter();
    for (let i = 0; i < 18; i++) {
      const g = new PIXI.Graphics();
      g.beginFill(i % 2 === 0 ? color : 0xf8fafc, 0.95);
      g.drawPolygon([0, -6, 5, 2, -4, 5]);
      g.endFill();
      g.x = x;
      g.y = y;
      this.vfxLayer.addChild(g);
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 140;
      this.shardParticles.push({
        g,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        rot: (Math.random() - 0.5) * 10,
        life: 0.72,
        maxLife: 0.72
      });
    }
  }

  playVfx(effectId, x, y, opts = {}) {
    const sheet = this.assets.effects[String(effectId)] || this.assets.effects["10008"];
    if (!sheet) return;
    const frames = sheet.animations?.play || Object.values(sheet.textures || {});
    if (!frames || frames.length === 0) return;
    const sp = new PIXI.AnimatedSprite(frames);
    sp.anchor.set(0.5);
    sp.x = x;
    sp.y = y;
    const maxDim = Math.max(sp.texture?.width || 120, sp.texture?.height || 120);
    const sc = (opts.targetSize || 150) / maxDim;
    sp.scale.set(Math.min(1.25, Math.max(0.45, sc)));
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.loop = false;
    sp.animationSpeed = opts.speed || 0.48;
    sp.onComplete = () => {
      if (sp.parent) sp.parent.removeChild(sp);
      sp.destroy();
    };
    this.vfxLayer.addChild(sp);
    sp.play();
  }

  shake(amp = 7, dur = 0.22) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  async summonUnit(side, slotIdx, cardDef) {
    const ped = this.pedestals[side][slotIdx];
    const vis = this.createBoardVisual(cardDef, side, ped.x, ped.y);
    const u = {
      side,
      slotIdx,
      card: cardDef,
      atk: cardDef.atk,
      hp: cardDef.hp,
      maxHp: cardDef.hp,
      shield: false,
      frozen: false,
      canAttack: cardDef.keywords?.includes("rush") || false,
      dead: false,
      homeX: ped.x,
      homeY: ped.y,
      ...vis
    };
    this.board[side][slotIdx] = u;
    this.refreshUnitCard(u);

    sound.playCardSlam();
    // Card slam pop
    await this.tween(160, (t) => {
      const s = 1.45 - 0.45 * (1 - Math.pow(1 - t, 3));
      u.cardWrap.scale.set(s, s * 0.96);
    });

    // Character RISES out of the card in 2.5D on entry!
    await this.riseFromCard(u);
    this.setSpriteAnim(u, side === "player" ? 4 : 0, cardDef.battlecry ? 7 : 0, false, 0.2);

    // Battlecry effects
    if (cardDef.battlecry) {
      await this.triggerBattlecry(u);
    } else {
      await sleep(180);
    }

    await this.foldIntoCard(u);
    this.emitState();
    return u;
  }

  async triggerBattlecry(u) {
    const foesSide = u.side === "player" ? "enemy" : "player";
    const foes = this.board[foesSide].filter(x => x && !x.dead);
    const allies = this.board[u.side].filter(x => x && !x.dead);
    const bc = u.card.battlecry;

    if (bc === "aoe_1" || bc === "aoe_2") {
      const dmg = bc === "aoe_2" ? 2 : 1;
      sound.playSpell();
      this.shake(6, 0.2);
      for (const f of foes) {
        this.playVfx(u.card.effectId || 410, f.homeX, f.homeY - 12, { targetSize: 130 });
        await this.applyUnitDamage(f, dmg);
      }
    } else if (bc === "heal_cmd_3") {
      sound.playHeal();
      if (u.side === "player") this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 3);
      else this.enemyHp = Math.min(this.enemyMaxHp, this.enemyHp + 3);
      this.spawnFloater(u.homeX, u.homeY - 22, "+3 HP!", 0x34d399, true);
      for (const a of allies) {
        if (a.hp < a.maxHp) {
          a.hp = Math.min(a.maxHp, a.hp + 2);
          this.refreshUnitCard(a);
          this.spawnFloater(a.homeX, a.homeY, "+2", 0x34d399);
        }
      }
    } else if (bc === "buff_all_1") {
      sound.playHeal();
      for (const a of allies) {
        if (a === u) continue;
        a.atk += 1;
        a.hp += 1;
        a.maxHp += 1;
        this.refreshUnitCard(a);
        this.playVfx(303, a.homeX, a.homeY - 10, { targetSize: 100 });
        this.spawnFloater(a.homeX, a.homeY, "+1/+1", 0xfde047);
      }
    } else if (bc === "snipe_3" && foes.length > 0) {
      const target = [...foes].sort((a, b) => b.hp - a.hp)[0];
      sound.playSpell();
      this.playVfx(425, target.homeX, target.homeY - 14, { targetSize: 150 });
      await this.applyUnitDamage(target, 3);
    }
    await sleep(220);
  }

  async applyUnitDamage(u, dmg) {
    if (!u || u.dead) return;
    if (u.shield) {
      u.shield = false;
      this.spawnFloater(u.homeX, u.homeY - 12, "ESCUDO!", 0x7dd3fc, false);
      this.refreshUnitCard(u);
      return;
    }
    u.hp = Math.max(0, u.hp - dmg);
    this.spawnFloater(u.homeX, u.homeY - 16, `-${dmg}`, 0xf87171, dmg >= 4);
    this.refreshUnitCard(u);
    if (u.hp <= 0) {
      u.dead = true;
      this.board[u.side][u.slotIdx] = null;
      if (u.standWrap.visible) {
        this.setSpriteAnim(u, u.dir, 4, false, 0.2);
        await sleep(340);
      }
      this.spawnShatter(u.homeX, u.homeY, u.card.rarity === "SSR" ? 0xfbbf24 : 0x38bdf8);
      this.boardLayer.removeChild(u.cardWrap);
      this.unitLayer.removeChild(u.standWrap);
      u.cardWrap.destroy({ children: true });
      u.standWrap.destroy({ children: true });
    }
  }

  async playPlayerUnit(handIdx, slotIdx) {
    const card = this.playerHand[handIdx];
    if (!card || card.cost > this.playerMana) return;
    this.busy = true;
    this.playerMana -= card.cost;
    this.playerHand.splice(handIdx, 1);
    this.selectedHandIdx = null;
    this.updateHighlights();
    this.emitState();

    await this.summonUnit("player", slotIdx, card);
    this.busy = false;
    this.checkEnd();
    this.emitState();
  }

  async castPlayerSpell(handIdx) {
    const card = this.playerHand[handIdx];
    if (!card || card.cost > this.playerMana) return;
    this.busy = true;
    this.playerMana -= card.cost;
    this.playerHand.splice(handIdx, 1);
    this.selectedHandIdx = null;
    this.updateHighlights();
    this.emitState();

    await this.executeSpell("player", card);
    this.busy = false;
    this.checkEnd();
    this.emitState();
  }

  async executeSpell(side, card) {
    sound.playSpell();
    const foesSide = side === "player" ? "enemy" : "player";
    const foes = this.board[foesSide].filter(x => x && !x.dead);
    const allies = this.board[side].filter(x => x && !x.dead);

    if (this.callbacks.onBanner) this.callbacks.onBanner(card.name.toUpperCase());
    this.shake(8, 0.28);

    if (card.spellType === "meteor") {
      this.playVfx(410, ARENA_W / 2, foesSide === "enemy" ? 175 : 375, { targetSize: 300 });
      for (const f of foes) await this.applyUnitDamage(f, 3);
      this.damageCommander(foesSide, 2);
    } else if (card.spellType === "heal") {
      sound.playHeal();
      if (side === "player") {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 4);
        this.spawnFloater(PLAYER_CMD_POS.x, PLAYER_CMD_POS.y - 20, "+4 HP", 0x34d399, true);
      } else {
        this.enemyHp = Math.min(this.enemyMaxHp, this.enemyHp + 4);
        this.spawnFloater(ENEMY_CMD_POS.x, ENEMY_CMD_POS.y + 30, "+4 HP", 0x34d399, true);
      }
      for (const a of allies) {
        a.hp = Math.min(a.maxHp, a.hp + 3);
        this.playVfx(10, a.homeX, a.homeY - 12, { targetSize: 120 });
        this.spawnFloater(a.homeX, a.homeY, "+3", 0x34d399);
        this.refreshUnitCard(a);
      }
    } else if (card.spellType === "shield") {
      for (const a of allies) {
        a.atk += 2;
        a.hp += 2;
        a.maxHp += 2;
        a.shield = true;
        this.playVfx(301, a.homeX, a.homeY - 12, { targetSize: 120 });
        this.spawnFloater(a.homeX, a.homeY, "+2/+2 ⛨", 0x7dd3fc);
        this.refreshUnitCard(a);
      }
    } else if (card.spellType === "frost") {
      this.playVfx(14, ARENA_W / 2, foesSide === "enemy" ? 175 : 375, { targetSize: 280 });
      for (const f of foes) {
        f.frozen = true;
        await this.applyUnitDamage(f, 2);
        this.refreshUnitCard(f);
      }
    }
    await sleep(420);
  }

  damageCommander(side, dmg) {
    if (side === "enemy") {
      this.enemyHp = Math.max(0, this.enemyHp - dmg);
      this.spawnFloater(ENEMY_CMD_POS.x, ENEMY_CMD_POS.y + 30, `-${dmg}`, 0xfde047, true);
    } else {
      this.playerHp = Math.max(0, this.playerHp - dmg);
      this.spawnFloater(PLAYER_CMD_POS.x, PLAYER_CMD_POS.y - 20, `-${dmg}`, 0xf87171, true);
    }
    this.shake(8, 0.22);
    this.emitState();
  }

  // CHOREOGRAPHED 2.5D "STAND-UP FROM CARD" DUEL ATTACK
  async runAttackSequence(attSide, attSlot, defSide, defSlot) {
    const att = this.board[attSide][attSlot];
    if (!att || att.dead || !att.canAttack) return;

    this.busy = true;
    att.canAttack = false;
    this.refreshUnitCard(att);

    const isCmdTarget = defSide === "enemy_cmd" || defSide === "player_cmd";
    const def = isCmdTarget ? null : this.board[defSide][defSlot];
    if (!isCmdTarget && (!def || def.dead)) {
      this.busy = false;
      return;
    }

    const tx = isCmdTarget ? (defSide === "enemy_cmd" ? ENEMY_CMD_POS.x : PLAYER_CMD_POS.x) : def.homeX;
    const ty = isCmdTarget ? (defSide === "enemy_cmd" ? ENEMY_CMD_POS.y + 24 : PLAYER_CMD_POS.y - 24) : def.homeY;
    const isRanged = !!att.card.keywords?.includes("ranged");

    // 1. STAND UP! Both attacker (and defender if unit) rise out of their cards in 2.5D
    await this.riseFromCard(att);
    if (def) await this.riseFromCard(def);

    // 2. APPROACH (real 4-frame walk/run!) or CAST
    if (isRanged) {
      const dir = calculateDirection(tx - att.homeX, ty - att.homeY);
      this.setSpriteAnim(att, dir, 7, false, 0.22);
      await sleep(160);
      await this.fireProjectile(att.homeX, att.homeY, tx, ty, att.card.projColor || 0x38bdf8);
    } else {
      const stopY = attSide === "player" ? ty + 54 : ty - 54;
      await this.runUnitTo(att, tx, stopY, 460);
      const dir = calculateDirection(tx - att.standWrap.x, ty - att.standWrap.y);
      this.setSpriteAnim(att, dir, att.card.rarity === "SSR" ? 10 : 3, false, 0.24);
      await sleep(170);
    }

    // 3. STRIKE + VFX
    sound.playCrit();
    this.shake(7, 0.2);
    this.playVfx(att.card.effectId || 10008, tx, ty - 20, { targetSize: 145 });

    if (isCmdTarget) {
      this.damageCommander(defSide === "enemy_cmd" ? "enemy" : "player", att.atk);
    } else {
      await this.applyUnitDamage(def, att.atk);

      // 4. COUNTER-ATTACK if defender survived AND it's not a ranged hit against melee
      const defIsRanged = !!def.card.keywords?.includes("ranged");
      if (!def.dead && (!isRanged || defIsRanged)) {
        await sleep(120);
        const cDir = calculateDirection(att.standWrap.x - def.standWrap.x, att.standWrap.y - def.standWrap.y);
        this.setSpriteAnim(def, cDir, defIsRanged ? 7 : 3, false, 0.22);
        await sleep(140);
        sound.playHit();
        this.playVfx(10008, att.standWrap.x, att.standWrap.y - 24, { targetSize: 105 });
        await this.applyUnitDamage(att, def.atk);
      }
    }

    await sleep(160);

    // 5. SURVIVORS RUN BACK (4-frame walk!) AND FOLD BACK INTO THEIR CARDS
    const returnJobs = [];
    if (!att.dead) {
      returnJobs.push((async () => {
        if (!isRanged) await this.runUnitTo(att, att.homeX, att.homeY + 12, 480);
        await this.foldIntoCard(att);
      })());
    }
    if (def && !def.dead) {
      returnJobs.push(this.foldIntoCard(def));
    }
    await Promise.all(returnJobs);

    this.busy = false;
    this.checkEnd();
    this.emitState();
  }

  hasAnyReadyPlayerUnit() {
    return this.board.player.some(u => u && !u.dead && u.canAttack && !u.frozen);
  }

  // Primary CTA button: Attacks with all ready units sequentially, then passes turn!
  async triggerAttackAllOrEndTurn() {
    if (!this.active || this.busy || this.turn !== "player") return;
    this.selectedHandIdx = null;
    this.selectedAttackerSlot = null;
    this.updateHighlights();

    if (this.hasAnyReadyPlayerUnit()) {
      for (let i = 0; i < 4; i++) {
        if (!this.active) return;
        const u = this.board.player[i];
        if (!u || u.dead || !u.canAttack || u.frozen) continue;
        const enemies = this.board.enemy.filter(e => e && !e.dead);
        if (enemies.length > 0) {
          const taunts = enemies.filter(e => e.card.keywords?.includes("taunt"));
          const pool = taunts.length > 0 ? taunts : enemies;
          const target = pool.sort((a, b) => a.hp - b.hp)[0];
          await this.runAttackSequence("player", i, "enemy", target.slotIdx);
        } else {
          await this.runAttackSequence("player", i, "enemy_cmd", -1);
        }
        if (!this.active) return;
      }
    }

    if (this.active) await this.startEnemyTurn();
  }

  async startEnemyTurn() {
    if (!this.active || this.busy) return;
    this.turn = "enemy";
    this.busy = true;
    this.selectedHandIdx = null;
    this.selectedAttackerSlot = null;
    this.updateHighlights();
    this.showBanner("TURNO INIMIGO");
    this.emitState();

    await sleep(650);
    if (!this.active) return;

    this.enemyMaxMana = Math.min(MAX_MANA, this.enemyMaxMana + 1);
    this.enemyMana = this.enemyMaxMana;
    this.drawCard("enemy");

    // Refresh enemy units (thaw frozen)
    for (const u of this.board.enemy) {
      if (!u) continue;
      if (u.frozen) {
        u.frozen = false;
        u.canAttack = false;
      } else {
        u.canAttack = true;
      }
      this.refreshUnitCard(u);
    }

    // AI plays cards greedily highest-cost first
    let played = true;
    while (played && this.active) {
      played = false;
      const openIdx = this.board.enemy.findIndex(x => x === null);
      const affordable = this.enemyHand
        .map((c, idx) => ({ c, idx }))
        .filter(x => x.c.cost <= this.enemyMana && (x.c.kind === "spell" || openIdx >= 0))
        .sort((a, b) => b.c.cost - a.c.cost);

      if (affordable.length > 0) {
        const pick = affordable[0];
        this.enemyMana -= pick.c.cost;
        this.enemyHand.splice(pick.idx, 1);
        this.emitState();
        if (pick.c.kind === "spell") {
          await this.executeSpell("enemy", pick.c);
        } else {
          await this.summonUnit("enemy", openIdx, pick.c);
        }
        played = true;
        if (this.checkEnd()) return;
        await sleep(220);
      }
    }

    // AI attacks with ready units
    for (let i = 0; i < 4; i++) {
      if (!this.active) return;
      const u = this.board.enemy[i];
      if (!u || u.dead || !u.canAttack || u.frozen) continue;
      const foes = this.board.player.filter(p => p && !p.dead);
      if (foes.length > 0) {
        const taunts = foes.filter(p => p.card.keywords?.includes("taunt"));
        const pool = taunts.length > 0 ? taunts : foes;
        const target = pool.sort((a, b) => a.hp - b.hp)[0];
        await this.runAttackSequence("enemy", i, "player", target.slotIdx);
      } else {
        await this.runAttackSequence("enemy", i, "player_cmd", -1);
      }
      if (!this.active || this.checkEnd()) return;
      await sleep(160);
    }

    // Back to Player Turn!
    this.turnNum += 1;
    this.turn = "player";
    this.playerMaxMana = Math.min(MAX_MANA, this.playerMaxMana + 1);
    this.playerMana = this.playerMaxMana;
    this.drawCard("player");
    sound.playCardDraw();

    for (const u of this.board.player) {
      if (!u) continue;
      if (u.frozen) {
        u.frozen = false;
        u.canAttack = false;
      } else {
        u.canAttack = true;
      }
      this.refreshUnitCard(u);
    }

    this.busy = false;
    this.showBanner(`TURNO ${this.turnNum} · SUA VEZ`);
    this.updateHighlights();
    this.emitState();
  }

  checkEnd() {
    if (!this.active) return true;
    if (this.enemyHp <= 0) {
      this.active = false;
      sound.playVictory();
      if (this.callbacks.onDuelEnd) this.callbacks.onDuelEnd(true, this.arena);
      return true;
    }
    if (this.playerHp <= 0) {
      this.active = false;
      sound.playDefeat();
      if (this.callbacks.onDuelEnd) this.callbacks.onDuelEnd(false, this.arena);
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
      turn: this.turn,
      turnNum: this.turnNum,
      busy: this.busy,
      playerHp: this.playerHp,
      enemyHp: this.enemyHp,
      playerMana: this.playerMana,
      playerMaxMana: this.playerMaxMana,
      enemyMana: this.enemyMana,
      enemyMaxMana: this.enemyMaxMana,
      playerHand: this.playerHand,
      enemyHandCount: this.enemyHand.length,
      playerDeckLeft: this.playerDeck.length,
      selectedHandIdx: this.selectedHandIdx,
      hasReadyAttacker: this.hasAnyReadyPlayerUnit()
    });
  }

  tick(delta) {
    const dt = Math.min(0.05, delta / 60);
    const now = performance.now();
    this.pulseTimer += dt;

    // Camera shake
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const k = Math.max(0, this.shakeTime / 0.25);
      this.root.x = this.baseRootX + (Math.random() - 0.5) * this.shakeAmp * 2 * k;
      this.root.y = this.baseRootY + (Math.random() - 0.5) * this.shakeAmp * 2 * k;
    } else {
      this.root.x = this.baseRootX;
      this.root.y = this.baseRootY;
      this.shakeAmp = 0;
    }

    // Active tweens
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      const t = Math.min(1, (now - tw.start) / tw.durationMs);
      tw.onUpdate(t);
      if (t >= 1) {
        this.tweens.splice(i, 1);
        tw.resolve();
      }
    }

    // Gentle pulse on ready-to-attack player cards
    const pAlpha = 0.5 + 0.5 * Math.sin(this.pulseTimer * 5.5);
    for (const u of this.board.player) {
      if (u && u.glow.visible) u.glow.alpha = 0.55 + 0.45 * pAlpha;
    }

    // Ambient arena particles
    for (const p of this.ambientParticles) {
      p.g.x += (p.vx + Math.sin(this.pulseTimer * 2 + p.phase) * 10) * dt;
      p.g.y += p.vy * dt;
      if (p.kind === "sakura") p.g.rotation += dt * 1.4;
      if (p.g.y > ARENA_H + 10) { p.g.y = -10; p.g.x = Math.random() * ARENA_W; }
      if (p.g.y < -10) { p.g.y = ARENA_H + 10; p.g.x = Math.random() * ARENA_W; }
      if (p.g.x > ARENA_W + 10) p.g.x = -10;
      if (p.g.x < -10) p.g.x = ARENA_W + 10;
    }

    // Shatter shards
    for (let i = this.shardParticles.length - 1; i >= 0; i--) {
      const s = this.shardParticles[i];
      s.life -= dt;
      s.g.x += s.vx * dt;
      s.g.y += s.vy * dt;
      s.vy += 260 * dt;
      s.g.rotation += s.rot * dt;
      s.g.alpha = Math.max(0, s.life / s.maxLife);
      if (s.life <= 0) {
        if (s.g.parent) s.g.parent.removeChild(s.g);
        s.g.destroy();
        this.shardParticles.splice(i, 1);
      }
    }

    // Floating damage/heal text
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.sp.y += f.vy * dt;
      f.vy *= 0.94;
      f.sp.alpha = Math.max(0, f.life / f.maxLife);
      if (f.life <= 0) {
        if (f.sp.parent) f.sp.parent.removeChild(f.sp);
        f.sp.destroy();
        this.floaters.splice(i, 1);
      }
    }
  }
}
