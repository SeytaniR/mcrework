// Magic Etheria — Procedural Web Audio SFX
class CardAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(flag) {
    this.muted = !!flag;
  }

  tone(freq, dur = 0.09, type = "triangle", gain = 0.1, endFreq = null) {
    if (this.muted) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    }
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  playClick() { this.tone(540, 0.045, "sine", 0.06, 690); }
  playCardDraw() { this.tone(360, 0.07, "sine", 0.05, 620); }
  playCardSlam() {
    this.tone(150, 0.11, "triangle", 0.14, 55);
    this.tone(310, 0.07, "sine", 0.06, 120);
  }
  playRise25D() {
    this.tone(240, 0.18, "triangle", 0.1, 660);
    setTimeout(() => this.tone(520, 0.16, "sine", 0.07, 880), 65);
  }
  playHit() { this.tone(175, 0.08, "sawtooth", 0.1, 65); }
  playCrit() {
    this.tone(420, 0.1, "sawtooth", 0.11, 130);
    this.tone(880, 0.11, "triangle", 0.08, 480);
  }
  playShoot() { this.tone(680, 0.065, "sine", 0.06, 300); }
  playSpell() {
    this.tone(280, 0.25, "sawtooth", 0.1, 780);
    setTimeout(() => this.tone(540, 0.28, "triangle", 0.11, 180), 130);
  }
  playHeal() {
    this.tone(523, 0.14, "sine", 0.08, 659);
    setTimeout(() => this.tone(784, 0.18, "sine", 0.07, 1046), 80);
  }
  playShatter() {
    [980, 740, 520, 290].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.11, "square", 0.06, f * 0.45), i * 32);
    });
  }
  playPackFlip() {
    this.tone(440, 0.14, "triangle", 0.09, 880);
    setTimeout(() => this.tone(880, 0.2, "sine", 0.09, 1320), 90);
  }
  playVictory() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, "triangle", 0.11), i * 95));
  }
  playDefeat() {
    [392, 349, 294, 220].forEach((f, i) => setTimeout(() => this.tone(f, 0.26, "sawtooth", 0.07), i * 110));
  }
  playLegendReveal() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      setTimeout(() => {
        this.tone(f, 0.34, "triangle", 0.1, f * 1.02);
        this.tone(f * 2, 0.22, "sine", 0.04);
      }, i * 68);
    });
  }
  playShieldBreak() {
    this.tone(1320, 0.12, "triangle", 0.09, 540);
    setTimeout(() => this.tone(1760, 0.09, "sine", 0.06, 620), 28);
  }
  playFreeze() {
    [1480, 1860, 2240].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, "sine", 0.045, f * 0.85), i * 36));
  }
  playWhoosh() {
    this.tone(240, 0.12, "sine", 0.045, 520);
  }
}

export const sound = new CardAudio();
