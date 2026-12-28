// Etheria Rush — Lightweight Procedural Web Audio Synthesizer
class SoundEngine {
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

  tone(freq, dur = 0.09, type = "triangle", gain = 0.12, endFreq = null) {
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

  playClick() { this.tone(520, 0.045, "sine", 0.07, 680); }
  playHit() { this.tone(175, 0.06, "triangle", 0.08, 70); }
  playCrit() {
    this.tone(420, 0.08, "sawtooth", 0.09, 140);
    this.tone(860, 0.09, "triangle", 0.06, 520);
  }
  playShoot() { this.tone(660, 0.055, "sine", 0.05, 290); }
  playHeal() {
    this.tone(523, 0.12, "sine", 0.08, 659);
    setTimeout(() => this.tone(784, 0.18, "sine", 0.07, 1046), 70);
  }
  playUlt() {
    this.tone(240, 0.22, "sawtooth", 0.11, 720);
    setTimeout(() => this.tone(520, 0.28, "triangle", 0.12, 160), 120);
  }
  playCoin() {
    this.tone(988, 0.07, "sine", 0.09, 1319);
  }
  playSummon() {
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.18, "triangle", 0.1), i * 70);
    });
  }
  playVictory() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.24, "triangle", 0.11), i * 95);
    });
  }
  playDefeat() {
    [392, 349, 294, 220].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.26, "sawtooth", 0.07), i * 110);
    });
  }
}

export const sound = new SoundEngine();
