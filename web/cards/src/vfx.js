// Magic Etheria — 60 FPS GPU-Light Lobby VFX Engine (Object Pooled) & 3D Card Tilt
const THEMES = {
  gold: ["#fff7d6", "#f5c542", "#e29a21", "#fbbf24"],
  sapphire: ["#e0f2fe", "#7dd3fc", "#38bdf8", "#0284c7"],
  amethyst: ["#f3e8ff", "#d8b4fe", "#c084fc", "#9333ea"],
  legendary: ["#ffffff", "#fff7cc", "#fde047", "#f59e0b", "#38bdf8"],
  emerald: ["#d1fae5", "#6ee7b7", "#34d399", "#059669"],
  crimson: ["#fee2e2", "#fca5a5", "#f87171", "#b91c1c"]
};

const POOL_SIZE = 140;
const RING_POOL_SIZE = 10;
const AMBIENT_COUNT = 26;

export class UiVfxEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d", { alpha: true }) : null;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = 0;
    this.h = 0;
    this.paused = false;
    this.rafId = 0;
    this.lastTs = 0;
    this.time = 0;
    this.celebrationTimers = [];

    // Pre-allocated particle pools (zero GC per frame)
    this.pool = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      this.pool.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0,
        size: 3, life: 0, maxLife: 1, gravity: 0, drag: 0.96,
        color: "#f5c542", shape: 0, rot: 0, vrot: 0
      });
    }
    this.rings = [];
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      this.rings.push({
        active: false, x: 0, y: 0, r: 8, maxR: 90,
        life: 0, maxLife: 0.5, color: "#f5c542", lineWidth: 3
      });
    }
    this.ambient = [];
    this.cometTrail = [];
    this.wispTrail = [];
    this.cometSparkAcc = 0;
    this.logoOverlayEl = typeof document !== "undefined" ? document.getElementById("modal-overlay") : null;
    this.duelViewEl = typeof document !== "undefined" ? document.getElementById("view-duel") : null;
    this.duelScreenEl = typeof document !== "undefined" ? document.getElementById("duel-screen") : null;
    this.glowSprite = null;
    if (typeof document !== "undefined") {
      const gc = document.createElement("canvas");
      gc.width = 32; gc.height = 32;
      const gx = gc.getContext("2d");
      const gr = gx.createRadialGradient(16, 16, 1, 16, 16, 16);
      gr.addColorStop(0, "rgba(255,255,255,0.95)");
      gr.addColorStop(0.35, "rgba(255,236,180,0.45)");
      gr.addColorStop(1, "rgba(255,236,180,0)");
      gx.fillStyle = gr;
      gx.fillRect(0, 0, 32, 32);
      this.glowSprite = gc;
    }

    this.boundResize = () => this.resize();
    this.boundVis = () => this.onVisibilityChange();
    this.boundLoop = (ts) => this.loop(ts);
    this.boundTap = (e) => {
      if (this.paused) return;
      if (e.target && (e.target.closest("button") || e.target.closest(".arena-card") || e.target.closest(".deck-card-wrap"))) {
        this.burstAt(e.clientX, e.clientY, "gold", 8);
      }
    };

    if (this.canvas && this.ctx) {
      this.resize();
      this.seedAmbient();
      window.addEventListener("resize", this.boundResize);
      document.addEventListener("visibilitychange", this.boundVis);
      const shell = this.canvas.parentElement || document.body;
      shell.addEventListener("pointerdown", this.boundTap, { passive: true });
      this.startLoop();
    }
  }

  resize() {
    if (!this.canvas || !this.ctx) return;
    const parent = this.canvas.parentElement || document.body;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  seedAmbient() {
    this.ambient.length = 0;
    const w = Math.max(320, this.w || 420);
    const h = Math.max(480, this.h || 720);
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      const isBlue = i % 3 === 0;
      this.ambient.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vy: -(10 + Math.random() * 18),
        vx: (Math.random() - 0.5) * 6,
        size: 1.2 + Math.random() * 2.1,
        alpha: 0.25 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 1.6,
        color: isBlue ? "#7dd3fc" : "#fde68a"
      });
    }
  }

  onVisibilityChange() {
    if (document.hidden) this.stopLoop();
    else if (!this.paused) this.startLoop();
  }

  pause() {
    this.paused = true;
    this.clearBursts();
    this.stopLoop();
    if (this.ctx) this.ctx.clearRect(0, 0, this.w, this.h);
  }

  resume() {
    this.paused = false;
    this.resize();
    if (!document.hidden) this.startLoop();
  }

  clearBursts() {
    for (const t of this.celebrationTimers) clearTimeout(t);
    this.celebrationTimers.length = 0;
    for (let i = 0; i < this.pool.length; i++) this.pool[i].active = false;
    for (let i = 0; i < this.rings.length; i++) this.rings[i].active = false;
  }

  startLoop() {
    if (this.rafId || !this.canvas || !this.ctx) return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  allocParticle() {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) return this.pool[i];
    }
    return this.pool[0];
  }

  allocRing() {
    for (let i = 0; i < this.rings.length; i++) {
      if (!this.rings[i].active) return this.rings[i];
    }
    return this.rings[0];
  }

  spawnRing(x, y, color, maxR = 88, dur = 0.45, lineWidth = 2.6) {
    const r = this.allocRing();
    r.active = true;
    r.x = x; r.y = y; r.r = 8; r.maxR = maxR;
    r.life = dur; r.maxLife = dur;
    r.color = color; r.lineWidth = lineWidth;
  }

  burstAt(clientX, clientY, theme = "gold", count = 24) {
    if (!this.canvas || this.paused) return;
    this.resize();
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const colors = THEMES[theme] || THEMES.gold;
    const isLeg = theme === "legendary";

    this.spawnRing(x, y, colors[1] || "#f5c542", isLeg ? 128 : 82, isLeg ? 0.62 : 0.42, isLeg ? 3.5 : 2.4);
    if (isLeg) {
      this.spawnRing(x, y, "#ffffff", 90, 0.46, 2);
    }

    const n = Math.min(count, 54);
    for (let i = 0; i < n; i++) {
      const p = this.allocParticle();
      const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.35;
      const spd = (isLeg ? 110 : 75) + Math.random() * (isLeg ? 190 : 140);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 8;
      p.y = y + (Math.random() - 0.5) * 8;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - (isLeg ? 42 : 25);
      p.size = (isLeg ? 3.2 : 2.4) + Math.random() * (isLeg ? 4.4 : 3.2);
      p.life = (isLeg ? 0.68 : 0.48) + Math.random() * 0.34;
      p.maxLife = p.life;
      p.gravity = isLeg ? 185 : 210;
      p.drag = 0.945;
      p.color = colors[i % colors.length];
      p.shape = (i % 3 === 0) ? 1 : (i % 3 === 1 ? 2 : 0); // 0=dot, 1=4pt star, 2=spark
      p.rot = ang;
      p.vrot = (Math.random() - 0.5) * 7;
    }
    this.startLoop();
  }

  burstElement(el, theme = "gold", count = 24) {
    if (!el || this.paused) return;
    const rect = el.getBoundingClientRect();
    this.burstAt(rect.left + rect.width / 2, rect.top + rect.height / 2, theme, count);
  }

  packRipExplosion(el) {
    if (!el || this.paused) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    this.burstAt(cx, cy, "legendary", 54);
    this.celebrationTimers.push(setTimeout(() => this.burstAt(cx, cy, "sapphire", 34), 90));
    this.celebrationTimers.push(setTimeout(() => this.burstAt(cx, cy, "gold", 30), 190));
  }

  startCelebration(win) {
    if (!this.canvas) return;
    this.clearBursts();
    this.resume();
    const fire = (rx, ry, theme, count) => {
      const rect = this.canvas.getBoundingClientRect();
      this.burstAt(rect.left + rect.width * rx, rect.top + rect.height * ry, theme, count);
    };
    if (win) {
      fire(0.5, 0.42, "legendary", 46);
      this.celebrationTimers.push(setTimeout(() => fire(0.28, 0.34, "gold", 30), 220));
      this.celebrationTimers.push(setTimeout(() => fire(0.72, 0.36, "gold", 30), 420));
      this.celebrationTimers.push(setTimeout(() => fire(0.5, 0.28, "legendary", 36), 680));
    } else {
      fire(0.5, 0.42, "crimson", 26);
      this.celebrationTimers.push(setTimeout(() => fire(0.5, 0.44, "amethyst", 18), 260));
    }
  }

  drawStar(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.36;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  loop(ts) {
    if (this.paused || !this.ctx) {
      this.rafId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.time += dt;

    if (this.w <= 1 || this.h <= 1) this.resize();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    // 1. Subtle diagonal volumetric light shafts in lobby
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let r = 0; r < 2; r++) {
      const sway = Math.sin(this.time * 0.35 + r * 2.1) * 28;
      const rx = this.w * (r === 0 ? 0.24 : 0.72) + sway;
      ctx.save();
      ctx.translate(rx, -40);
      ctx.rotate(-0.28 + r * 0.08);
      const rg = ctx.createLinearGradient(0, 0, 0, this.h * 0.9);
      rg.addColorStop(0, r === 0 ? "rgba(253,224,71,0.08)" : "rgba(56,189,248,0.075)");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(-52, 0, 104, this.h * 0.9);
      ctx.restore();
    }

    // 2. Sanctuary floating dust & glowing embers (fast pre-baked glow sprite)
    for (let i = 0; i < this.ambient.length; i++) {
      const a = this.ambient[i];
      a.x += (a.vx + Math.sin(this.time * a.speed + a.phase) * 9) * dt;
      a.y += a.vy * dt;
      if (a.y < -12) { a.y = this.h + 12; a.x = Math.random() * this.w; }
      if (a.x < -12) a.x = this.w + 12;
      if (a.x > this.w + 12) a.x = -12;
      const pulse = 0.55 + 0.45 * Math.sin(this.time * a.speed * 1.4 + a.phase);
      ctx.globalAlpha = a.alpha * pulse;
      if (this.glowSprite) {
        const sz = a.size * 6.5;
        ctx.drawImage(this.glowSprite, a.x - sz / 2, a.y - sz / 2, sz, sz);
      } else {
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    this.drawLogoComet(ctx, dt);

    // 3. Shockwave rings
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) { r.active = false; continue; }
      const p = 1 - r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - p, 3);
      r.r = 8 + (r.maxR - 8) * ease;
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(0.6, r.lineWidth * (1 - p * 0.7));
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Burst particles
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      const t = p.life / p.maxLife;
      ctx.globalAlpha = Math.min(1, t * 1.25);
      ctx.fillStyle = p.color;
      if (p.shape === 1) {
        this.drawStar(ctx, p.x, p.y, p.size * (0.55 + 0.55 * t), p.rot);
      } else if (p.shape === 2) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-p.size * 1.8, -p.size * 0.35, p.size * 3.6, p.size * 0.7);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * t, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  drawLogoComet(ctx, dt) {
    if (!this.duelViewEl || !this.duelViewEl.classList.contains("active")) return;
    if (this.logoOverlayEl && !this.logoOverlayEl.classList.contains("hidden")) return;
    if (this.duelScreenEl && !this.duelScreenEl.classList.contains("hidden")) return;

    const logoEl = this.duelViewEl.querySelector(".hero-logo-img");
    if (!logoEl) return;
    const cRect = this.canvas.getBoundingClientRect();
    const lRect = logoEl.getBoundingClientRect();
    if (lRect.width < 20 || lRect.bottom < cRect.top || lRect.top > cRect.bottom) {
      this.cometTrail.length = 0;
      this.wispTrail.length = 0;
      return;
    }

    const cx = lRect.left - cRect.left + lRect.width * 0.5;
    const cy = lRect.top - cRect.top + lRect.height * 0.5;
    const rw = lRect.width;
    const rh = lRect.height;

    const t = this.time * 1.55;
    const gx = cx + Math.cos(t) * (rw * 0.46);
    const gy = cy + Math.sin(t * 2.0) * (rh * 0.28) + Math.sin(t) * (rh * 0.23);

    const wt = t + Math.PI;
    const wx = cx + Math.cos(wt) * (rw * 0.42);
    const wy = cy + Math.sin(wt) * (rh * 0.34);

    // Guard against stretched trails during fast scroll
    if (this.cometTrail.length > 0) {
      const last = this.cometTrail[this.cometTrail.length - 1];
      if (Math.hypot(gx - last.x, gy - last.y) > 95) {
        this.cometTrail.length = 0;
        this.wispTrail.length = 0;
      }
    }

    this.cometTrail.push({ x: gx, y: gy });
    if (this.cometTrail.length > 28) this.cometTrail.shift();
    this.wispTrail.push({ x: wx, y: wy });
    if (this.wispTrail.length > 22) this.wispTrail.shift();

    // Draw sapphire counter-rotating wisp trail
    if (this.wispTrail.length > 2) {
      ctx.lineCap = "round";
      for (let i = 1; i < this.wispTrail.length; i++) {
        const p0 = this.wispTrail[i - 1];
        const p1 = this.wispTrail[i];
        const k = i / this.wispTrail.length;
        ctx.globalAlpha = k * 0.68;
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.2 + k * 6.4;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.globalAlpha = k * 0.85;
        ctx.strokeStyle = "#e0f2fe";
        ctx.lineWidth = 0.6 + k * 2.4;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    // Draw golden plasma comet tail: amber halo + gold body + white-hot core
    if (this.cometTrail.length > 2) {
      ctx.lineCap = "round";
      for (let i = 1; i < this.cometTrail.length; i++) {
        const p0 = this.cometTrail[i - 1];
        const p1 = this.cometTrail[i];
        const k = i / this.cometTrail.length;

        ctx.globalAlpha = k * 0.42;
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2.0 + k * 12.0;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.globalAlpha = k * 0.84;
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 1.2 + k * 7.2;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.globalAlpha = k * 0.96;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 0.6 + k * 3.0;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    // Radiant comet heads & spinning 4-point stars
    if (this.glowSprite) {
      ctx.globalAlpha = 1.0;
      ctx.drawImage(this.glowSprite, gx - 27, gy - 27, 54, 54);
      ctx.globalAlpha = 0.82;
      ctx.drawImage(this.glowSprite, wx - 18, wy - 18, 36, 36);
    }
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = "#ffffff";
    this.drawStar(ctx, gx, gy, 10.5, this.time * 2.8);
    ctx.fillStyle = "#bae6fd";
    ctx.globalAlpha = 0.92;
    this.drawStar(ctx, wx, wy, 6.5, -this.time * 2.3);

    // 4 pulsing glints on logo gems (M peak, C peak, central sapphire, A base)
    const glints = [
      { x: cx - rw * 0.21, y: cy - rh * 0.34, phase: 0.0, col: "#fff6cc", sz: 8.2 },
      { x: cx + rw * 0.22, y: cy - rh * 0.32, phase: 1.7, col: "#fff6cc", sz: 7.5 },
      { x: cx, y: cy - rh * 0.02, phase: 3.4, col: "#bae6fd", sz: 9.0 },
      { x: cx + rw * 0.25, y: cy + rh * 0.26, phase: 4.9, col: "#fde68a", sz: 7.8 }
    ];
    for (let i = 0; i < glints.length; i++) {
      const gl = glints[i];
      const wave = Math.max(0, Math.sin(this.time * 2.4 + gl.phase));
      if (wave < 0.14) continue;
      ctx.globalAlpha = Math.pow(wave, 1.6) * 0.98;
      ctx.fillStyle = gl.col;
      this.drawStar(ctx, gl.x, gl.y, gl.sz * wave, this.time * 0.7 + gl.phase);
    }

    // Continuous stardust rain from both comet heads (object-pooled)
    this.cometSparkAcc += dt;
    if (this.cometSparkAcc >= 0.028) {
      this.cometSparkAcc = 0;
      const p = this.allocParticle();
      const useBlue = Math.random() < 0.36;
      p.active = true;
      p.x = useBlue ? wx : gx;
      p.y = useBlue ? wy : gy;
      p.vx = (Math.random() - 0.5) * 38;
      p.vy = (Math.random() - 0.5) * 28 + 12;
      p.size = 1.8 + Math.random() * 2.6;
      p.life = 0.52 + Math.random() * 0.42;
      p.maxLife = p.life;
      p.gravity = 36;
      p.drag = 0.96;
      p.color = useBlue ? "#7dd3fc" : "#fde68a";
      p.shape = Math.random() < 0.65 ? 1 : 0;
      p.rot = Math.random() * Math.PI;
      p.vrot = (Math.random() - 0.5) * 4.5;
    }
  }
}

// 60 FPS rAF-throttled 3D holographic tilt for Inspector & Pack cards
export function attachCardTilt(containerEl) {
  if (!containerEl || containerEl.dataset.tiltBound === "1") return;
  containerEl.dataset.tiltBound = "1";
  let raf = 0;
  let pendingX = 0.5;
  let pendingY = 0.5;

  const apply = () => {
    raf = 0;
    const target = containerEl.querySelector(".tcg-card");
    if (!target) return;
    const rx = (0.5 - pendingY) * 18;
    const ry = (pendingX - 0.5) * 22;
    target.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    target.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    target.style.setProperty("--mx", `${(pendingX * 100).toFixed(1)}%`);
    target.style.setProperty("--my", `${(pendingY * 100).toFixed(1)}%`);
    target.classList.add("tilting");
  };

  const reset = () => {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    const target = containerEl.querySelector(".tcg-card");
    if (!target) return;
    target.classList.remove("tilting");
    target.style.removeProperty("--rx");
    target.style.removeProperty("--ry");
    target.style.removeProperty("--mx");
    target.style.removeProperty("--my");
  };

  containerEl.addEventListener("pointermove", (e) => {
    const rect = containerEl.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    pendingX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    pendingY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    if (!raf) raf = requestAnimationFrame(apply);
  });
  containerEl.addEventListener("pointerleave", reset);
  containerEl.addEventListener("pointerup", reset);
  containerEl.addEventListener("pointercancel", reset);
}
