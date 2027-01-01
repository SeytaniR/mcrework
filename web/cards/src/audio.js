// Magic Etheria — Hybrid AAA Procedural Web Audio Engine (Multi-Layer + FM + Noise + Reverb + Sample Override)
class CardAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
    this.compressor = null;
    this.reverbNode = null;
    this.reverbGain = null;
    this.whiteNoiseBuf = null;
    this.pinkNoiseBuf = null;
    this.samples = new Map();
    this.autoUnlockBound = false;
    this.hwUnlocked = false;
    this.bgmTracks = new Map();
    this.currentBgmKey = null;
    this.desiredBgmKey = null;
    this.bgmMuted = false;
    this.bgmDuckFactor = 1;
    this.bgmDuckTimer = 0;
    this.bgmFadeTimer = 0;
    this.voiceMuted = false;
    this.voiceBaseUrl = "";
    this.voiceVersion = "5.2.1";
    this.voiceLocale = "pt-BR";
    this.voiceInstalledLocales = new Set(["pt-BR"]);
    this.voiceNeutralProfiles = new Set(["mon_draconic", "mon_feral"]);
    this.voiceBuffers = new Map();
    this.voiceLoading = new Map();
    this.activeVoiceSource = null;
    this.activeVoiceGain = null;
    this.activeVoiceAudio = null;
    this.activeVoicePriority = 0;
    this.activeVoiceEndTs = 0;
    this.lastVoiceFinishedTs = 0;
    this.lastVoiceTs = 0;
    this.bindAutoUnlock();
  }

  bindAutoUnlock() {
    if (this.autoUnlockBound || typeof document === "undefined") return;
    this.autoUnlockBound = true;
    const wake = () => {
      if (!this.ctx || this.ctx.state !== "running" || !this.hwUnlocked) {
        this.unlock();
      }
      if (this.desiredBgmKey && !this.muted && !this.bgmMuted) {
        const cur = this.bgmTracks.get(this.desiredBgmKey);
        if (cur && cur.el.paused) this.ensureBgmPlaying();
      }
    };
    ["pointerdown", "touchstart", "touchend", "click", "keydown"].forEach((ev) => {
      document.addEventListener(ev, wake, { passive: true, capture: true });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.pauseAllBgm();
      } else {
        if (this.ctx && this.ctx.state === "suspended" && !this.muted) {
          this.ctx.resume().catch(() => {});
        }
        if (!this.muted && !this.bgmMuted && this.desiredBgmKey) {
          this.playBgm(this.desiredBgmKey, 450, false);
        }
      }
    });
  }

  unlock() {
    try {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.setupGraph();
      }
      if (!this.ctx || this.ctx.state === "closed") return;
      if (!this.masterGain) this.setupGraph();
      if (this.ctx.state !== "running") {
        this.ctx.resume().catch(() => {});
      }
      if (!this.hwUnlocked) {
        // 1-sample silent tick unlocks iOS / WebKit / Android WebView hardware path
        const silent = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
        this.hwUnlocked = true;
      }
    } catch (_) {}
  }

  setupGraph() {
    const ctx = this.ctx;
    if (!ctx) return;

    // 1. Guaranteed dry master bus
    try {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 1.0, ctx.currentTime);
    } catch (_) {
      this.masterGain = null;
      return;
    }

    // 2. Optional compressor (falls back straight to destination if unsupported)
    let connected = false;
    try {
      if (typeof ctx.createDynamicsCompressor === "function") {
        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-10, ctx.currentTime);
        this.compressor.knee.setValueAtTime(10, ctx.currentTime);
        this.compressor.ratio.setValueAtTime(4, ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.004, ctx.currentTime);
        this.compressor.release.setValueAtTime(0.14, ctx.currentTime);
        this.masterGain.connect(this.compressor);
        this.compressor.connect(ctx.destination);
        connected = true;
      }
    } catch (_) {
      this.compressor = null;
    }
    if (!connected) {
      try {
        this.masterGain.connect(ctx.destination);
      } catch (_) {}
    }

    // 3. Optional synthetic hall reverb (completely isolated so failure never mutes audio)
    try {
      if (typeof ctx.createConvolver === "function") {
        this.reverbNode = ctx.createConvolver();
        this.reverbNode.buffer = this.buildImpulseBuffer(ctx, 1.45, 2.7);
        this.reverbGain = ctx.createGain();
        this.reverbGain.gain.setValueAtTime(0.28, ctx.currentTime);
        this.reverbNode.connect(this.reverbGain);
        this.reverbGain.connect(this.masterGain);
      }
    } catch (_) {
      this.reverbNode = null;
      this.reverbGain = null;
    }

    // 4. Pre-baked noise buffers
    try {
      this.whiteNoiseBuf = this.buildNoiseBuffer(ctx, 1.5, false);
      this.pinkNoiseBuf = this.buildNoiseBuffer(ctx, 1.5, true);
    } catch (_) {}
  }

  buildImpulseBuffer(ctx, duration = 1.45, decay = 2.7) {
    const rate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * duration));
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.58 + raw * 0.42;
        data[i] = lp;
      }
    }
    return buf;
  }

  buildNoiseBuffer(ctx, duration = 1.5, pink = false) {
    const rate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * duration));
    const buf = ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    if (!pink) {
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    return buf;
  }

  setMuted(flag) {
    this.muted = !!flag;
    if (!this.muted) this.unlock();
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 1.0, this.ctx.currentTime);
      } catch (_) {}
    }
    if (this.muted) {
      this.pauseAllBgm();
      this.stopActiveVoice();
    } else if (!this.bgmMuted && this.desiredBgmKey) {
      this.playBgm(this.desiredBgmKey, 450, false);
    }
  }

  // ---- Voice Acting Engine (14 Archetypes + Monster Packs, Single-Channel, Cached) ----

  configureVoices(baseUrl, version = "5.2.1") {
    this.voiceBaseUrl = baseUrl || "";
    this.voiceVersion = version || "5.2.1";
  }

  setVoiceLocale(locale) {
    const next = String(locale || "pt-BR").toLowerCase().startsWith("en") ? "en-US" : "pt-BR";
    if (next !== this.voiceLocale) {
      this.voiceLocale = next;
      this.stopActiveVoice();
      this.voiceBuffers.clear();
    }
  }

  getVoiceUrl(profile, event) {
    const useLocaleFolder =
      this.voiceLocale !== "pt-BR" &&
      !this.voiceNeutralProfiles.has(profile) &&
      this.voiceInstalledLocales.has(this.voiceLocale);
    const prefix = useLocaleFolder ? `${this.voiceLocale}/` : "";
    return `${this.voiceBaseUrl}${prefix}${profile}_${event}.mp3?v=${this.voiceVersion}`;
  }

  setVoiceMuted(flag) {
    this.voiceMuted = !!flag;
    if (this.voiceMuted) this.stopActiveVoice();
  }

  isVoicePlaying() {
    return !!((this.activeVoiceSource || this.activeVoiceAudio) && performance.now() < this.activeVoiceEndTs);
  }

  stopActiveVoice(fadeMs = 0) {
    if (this.activeVoiceSource) {
      const src = this.activeVoiceSource;
      const gn = this.activeVoiceGain;
      this.activeVoiceSource = null;
      this.activeVoiceGain = null;
      try {
        if (fadeMs > 0 && gn && this.ctx) {
          const now = this.ctx.currentTime;
          const dur = fadeMs / 1000;
          gn.gain.cancelScheduledValues(now);
          gn.gain.setValueAtTime(Math.max(0.0001, gn.gain.value), now);
          gn.gain.exponentialRampToValueAtTime(0.0001, now + dur);
          src.stop(now + dur + 0.01);
        } else {
          src.stop();
        }
      } catch (_) {}
    }
    if (this.activeVoiceAudio) {
      try { this.activeVoiceAudio.pause(); this.activeVoiceAudio.currentTime = 0; } catch (_) {}
      this.activeVoiceAudio = null;
    }
    this.activeVoicePriority = 0;
    this.activeVoiceEndTs = 0;
  }

  resolveVoiceProfile(card) {
    if (!card) return "knight";
    if (card.voiceProfile) return card.voiceProfile;
    const name = String(card.name || "");
    const id = String(card.id || "");
    const role = String(card.role || "");
    const fac = String(card.faction || "");
    const rar = String(card.rarity || "");

    const isHumanoid =
      card.spriteType === "char" ||
      /(paladino|guerreir|soberan|tit[aã]|cavaleir|lanceir|espadachim|samurai|ninja|feiticeir|sacerdot|mago|maga|barda|ladina|assassin|atirador|ca[cç]ador|arqueir|curandeir|ac[oó]lit|recruta|escudeir|aprendiz|batedor|engenheir|art[ií]fice|m[ií]stica|necromante|iniciado|anjo|valqu[ií]ria|rainha|rei|lorde|imperador|arquimago)/i.test(name);

    const femaleIds = new Set([
      "cacadora", "curandeira", "ladina", "barda", "guerreira", "assassina",
      "novica_guerreira", "aprendiz_maga", "arqueira_jovem", "acolita_luz", "mistica_nevoa"
    ]);
    const isFemale =
      femaleIds.has(id) ||
      /(^|\s)(a\b|rainha|valqu[ií]ria|ac[oó]lita|m[ií]stica|aprendiz arcana|sacerdotisa|feiticeira|arqueira|guerreira|ladina|assassina|ca[cç]adora|curandeira|barda|maga|dama|princesa)/i.test(name) ||
      /(eira|ina|isa)\b/i.test(name);

    if (isHumanoid) {
      if (rar === "SSR" && fac === "celestial" && !isFemale) return "titan_celestial";
      if (fac === "shadow" && !isFemale) return "shadow_lord";
      if (isFemale) {
        if (role === "tank" || role === "bruiser") return "valkyrie";
        if (role === "mage" || role === "support") return "mage_f";
        return "assassin_f";
      }
      if (role === "mage" || role === "support") return "mage_m";
      if (role === "assassin" || role === "marksman") return "ranger_m";
      return "knight";
    }

    switch (fac) {
      case "draconic": return "mon_draconic";
      case "feral": return "mon_feral";
      case "shadow": return "mon_shadow";
      case "mecha": return "mon_mecha";
      case "arcane": return "mon_arcane";
      case "celestial": return "mon_celestial";
      default: return "mon_feral";
    }
  }

  deterministicRate(cardId, profile = "", event = "summon") {
    const s = String(cardId || "default");
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const norm = ((h >>> 0) % 1001) / 1000; // 0..1
    const isHeavy = profile === "shadow_lord" || profile === "titan_celestial" || profile === "mon_draconic";
    let rate = isHeavy ? (1.03 + norm * 0.07) : (1.09 + norm * 0.09);
    if (event === "attack") rate = Math.min(1.22, rate * 1.04);
    return rate;
  }

  async loadVoiceBuffer(key, url) {
    if (this.voiceBuffers.has(key)) return this.voiceBuffers.get(key);
    if (this.voiceLoading.has(key)) return this.voiceLoading.get(key);
    const p = (async () => {
      try {
        if (!this.ctx) this.unlock();
        if (!this.ctx) return null;
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const buf = await this.ctx.decodeAudioData(arr);
        this.voiceBuffers.set(key, buf);
        return buf;
      } catch (_) {
        return null;
      } finally {
        this.voiceLoading.delete(key);
      }
    })();
    this.voiceLoading.set(key, p);
    return p;
  }

  preloadVoices(cards) {
    if (!this.voiceBaseUrl || !Array.isArray(cards) || this.voiceMuted || this.muted) return;
    const profiles = new Set();
    for (const c of cards) {
      if (c && c.kind === "unit") profiles.add(this.resolveVoiceProfile(c));
    }
    profiles.forEach((pf) => {
      ["summon", "attack", "death"].forEach((ev) => {
        const key = `${pf}_${ev}`;
        if (!this.voiceBuffers.has(key) && !this.voiceLoading.has(key)) {
          const url = this.getVoiceUrl(pf, ev);
          this.loadVoiceBuffer(key, url).catch(() => {});
        }
      });
    });
  }

  async playVoice(cardOrProfile, event = "summon", { volume = 0.92, priority = false, priorityLevel = null } = {}) {
    if (this.muted || this.voiceMuted || !this.voiceBaseUrl) return false;

    const level = priorityLevel !== null
      ? priorityLevel
      : (priority ? 4 : (event === "summon" ? 3 : (event === "attack" ? 2 : 1)));

    const now = performance.now();
    // Anti-cut rule: never interrupt an equal or higher priority active line
    if (this.isVoicePlaying() && level <= this.activeVoicePriority) return false;
    // Breathing room between lower-priority combat lines
    if (!this.isVoicePlaying() && level <= 2 && (now - this.lastVoiceFinishedTs) < 550) return false;
    if (level < 4 && (now - this.lastVoiceTs) < 180) return false;

    const profile = typeof cardOrProfile === "string"
      ? cardOrProfile
      : this.resolveVoiceProfile(cardOrProfile);
    const cardId = typeof cardOrProfile === "object" && cardOrProfile ? cardOrProfile.id : profile;
    const key = `${profile}_${event}`;
    const url = this.getVoiceUrl(profile, event);

    try {
      if (!this.ctx || !this.masterGain) this.unlock();
      if (this.ctx && this.ctx.state !== "running") {
        this.ctx.resume().catch(() => {});
      }
      const buf = await this.loadVoiceBuffer(key, url);
      if (this.muted || this.voiceMuted) return false;

      // Re-check after async buffer load to prevent race-condition cuts
      if (this.isVoicePlaying() && level <= this.activeVoicePriority) return false;
      this.lastVoiceTs = performance.now();

      if (this.isVoicePlaying() && level > this.activeVoicePriority) {
        this.stopActiveVoice(45);
      } else {
        this.stopActiveVoice(0);
      }
      this.duckBgm(0.55, 1100);

      const rate = this.deterministicRate(cardId, profile, event);

      if (buf && this.ctx && this.masterGain) {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.setValueAtTime(rate, this.ctx.currentTime);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(volume, this.ctx.currentTime);
        src.connect(g);
        this.routeDryWet(g, 0.08);
        this.activeVoiceSource = src;
        this.activeVoiceGain = g;
        this.activeVoicePriority = level;
        this.activeVoiceEndTs = performance.now() + (buf.duration / Math.max(0.5, rate)) * 1000;
        src.onended = () => {
          if (this.activeVoiceSource === src) {
            this.activeVoiceSource = null;
            this.activeVoiceGain = null;
            this.activeVoicePriority = 0;
            this.activeVoiceEndTs = 0;
            this.lastVoiceFinishedTs = performance.now();
          }
        };
        src.start(this.ctx.currentTime);
        return true;
      }

      // Clean HTMLAudio fallback if Web Audio decode isn't ready
      if (typeof Audio !== "undefined") {
        const el = new Audio(url);
        el.volume = Math.max(0, Math.min(1, volume));
        el.playbackRate = rate;
        this.activeVoiceAudio = el;
        this.activeVoicePriority = level;
        this.activeVoiceEndTs = performance.now() + 2600;
        el.onloadedmetadata = () => {
          if (this.activeVoiceAudio === el && Number.isFinite(el.duration) && el.duration > 0) {
            this.activeVoiceEndTs = performance.now() + (el.duration / Math.max(0.5, rate)) * 1000;
          }
        };
        el.onended = () => {
          if (this.activeVoiceAudio === el) {
            this.activeVoiceAudio = null;
            this.activeVoicePriority = 0;
            this.activeVoiceEndTs = 0;
            this.lastVoiceFinishedTs = performance.now();
          }
        };
        el.play().catch(() => {});
        return true;
      }
    } catch (_) {}
    return false;
  }

  // ---- Streaming BGM Engine (HTMLAudioElement + Crossfade + Ducking + Mobile Auto-Unlock) ----

  registerBgm(key, url, { volume = 0.42 } = {}) {
    if (!key || !url || typeof Audio === "undefined") return;
    const el = new Audio();
    el.src = url;
    el.loop = true;
    el.preload = "auto";
    el.volume = 0;
    el.playsInline = true;
    this.bgmTracks.set(key, { el, url, targetVol: Math.max(0, Math.min(1, volume)) });
  }

  setBgmMuted(flag) {
    this.bgmMuted = !!flag;
    if (this.bgmMuted || this.muted) {
      this.pauseAllBgm();
    } else if (this.desiredBgmKey) {
      this.playBgm(this.desiredBgmKey, 450, false);
    }
  }

  pauseAllBgm() {
    if (this.bgmFadeTimer) {
      clearInterval(this.bgmFadeTimer);
      this.bgmFadeTimer = 0;
    }
    for (const tr of this.bgmTracks.values()) {
      try {
        tr.el.pause();
        tr.el.volume = 0;
      } catch (_) {}
    }
  }

  ensureBgmPlaying() {
    if (this.muted || this.bgmMuted || !this.desiredBgmKey) return;
    const tr = this.bgmTracks.get(this.desiredBgmKey);
    if (tr && tr.el.paused) {
      this.playBgm(this.desiredBgmKey, 500, false);
    }
  }

  playBgm(key, fadeMs = 700, restartOnSwitch = true) {
    if (!key || !this.bgmTracks.has(key)) return;
    this.desiredBgmKey = key;
    if (this.muted || this.bgmMuted) {
      this.pauseAllBgm();
      return;
    }

    const next = this.bgmTracks.get(key);
    const prevKey = this.currentBgmKey;
    const prev = (prevKey && prevKey !== key) ? this.bgmTracks.get(prevKey) : null;
    this.currentBgmKey = key;

    if (restartOnSwitch && prevKey !== key) {
      try { next.el.currentTime = 0; } catch (_) {}
    }

    try {
      const p = next.el.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}

    if (this.bgmFadeTimer) {
      clearInterval(this.bgmFadeTimer);
      this.bgmFadeTimer = 0;
    }

    const clamp = (v) => Math.max(0, Math.min(1, v));
    const startPrevVol = prev ? prev.el.volume : 0;
    const startNextVol = next.el.volume;
    const targetNext = next.targetVol * this.bgmDuckFactor;
    const steps = Math.max(1, Math.round(fadeMs / 30));
    let step = 0;

    this.bgmFadeTimer = setInterval(() => {
      step += 1;
      const t = Math.min(1, step / steps);
      if (prev) {
        try { prev.el.volume = clamp(startPrevVol * (1 - t)); } catch (_) {}
      }
      try { next.el.volume = clamp(startNextVol + (targetNext - startNextVol) * t); } catch (_) {}
      if (t >= 1) {
        if (prev) {
          try { prev.el.pause(); prev.el.volume = 0; } catch (_) {}
        }
        clearInterval(this.bgmFadeTimer);
        this.bgmFadeTimer = 0;
      }
    }, 30);
  }

  duckBgm(factor = 0.25, holdMs = 1500) {
    this.bgmDuckFactor = Math.max(0.05, Math.min(1, factor));
    const clamp = (v) => Math.max(0, Math.min(1, v));
    if (this.currentBgmKey && !this.bgmFadeTimer) {
      const cur = this.bgmTracks.get(this.currentBgmKey);
      if (cur && !cur.el.paused) {
        try { cur.el.volume = clamp(cur.targetVol * this.bgmDuckFactor); } catch (_) {}
      }
    }
    if (this.bgmDuckTimer) clearTimeout(this.bgmDuckTimer);
    this.bgmDuckTimer = setTimeout(() => {
      this.bgmDuckTimer = 0;
      this.bgmDuckFactor = 1;
      if (this.muted || this.bgmMuted || !this.currentBgmKey || this.bgmFadeTimer) return;
      const cur = this.bgmTracks.get(this.currentBgmKey);
      if (!cur || cur.el.paused) return;
      const startVol = cur.el.volume;
      const targetVol = cur.targetVol;
      const steps = Math.max(1, Math.round(500 / 30));
      let step = 0;
      this.bgmFadeTimer = setInterval(() => {
        step += 1;
        const t = Math.min(1, step / steps);
        try { cur.el.volume = clamp(startVol + (targetVol - startVol) * t); } catch (_) {}
        if (t >= 1) {
          clearInterval(this.bgmFadeTimer);
          this.bgmFadeTimer = 0;
        }
      }, 30);
    }, holdMs);
  }

  canPlay() {
    if (this.muted) return false;
    if (!this.ctx || !this.masterGain) this.unlock();
    if (!this.ctx || !this.masterGain || this.ctx.state === "closed") return false;
    if (this.ctx.state !== "running") {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  jitter(val, pct = 0.05) {
    return val * (1 + (Math.random() * 2 - 1) * pct);
  }

  routeDryWet(node, wet = 0.16) {
    node.connect(this.masterGain);
    if (wet > 0 && this.reverbNode) {
      const send = this.ctx.createGain();
      send.gain.setValueAtTime(Math.min(1, wet), this.ctx.currentTime);
      node.connect(send);
      send.connect(this.reverbNode);
    }
  }

  // Hybrid layer: plug in real .mp3/.ogg/.wav samples to override any procedural SFX
  async loadSample(name, url) {
    if (!name || !url) return false;
    try {
      if (!this.ctx) this.unlock();
      if (!this.ctx) return false;
      const res = await fetch(url);
      if (!res.ok) return false;
      const arr = await res.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arr);
      this.samples.set(name, decoded);
      return true;
    } catch (_) {
      return false;
    }
  }

  async loadSamples(map) {
    if (!map || typeof map !== "object") return 0;
    const entries = Object.entries(map);
    const results = await Promise.all(entries.map(([k, u]) => this.loadSample(k, u)));
    return results.filter(Boolean).length;
  }

  playSample(name, { gain = 0.9, rate = 1, jitter = 0.04, wet = 0.12 } = {}) {
    if (!this.samples.has(name) || !this.canPlay()) return false;
    try {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.samples.get(name);
      src.playbackRate.setValueAtTime(this.jitter(rate, jitter), ctx.currentTime);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, ctx.currentTime);
      src.connect(g);
      this.routeDryWet(g, wet);
      src.start(ctx.currentTime);
      return true;
    } catch (_) {
      return false;
    }
  }

  playOsc({
    type = "triangle", freq = 440, endFreq = null, dur = 0.12, delay = 0,
    gain = 0.24, attack = 0.008, wet = 0.18, filterFreq = null, filterType = "lowpass"
  } = {}) {
    if (!this.canPlay()) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const tEnd = t0 + dur;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), tEnd);
      }

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.45));
      env.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      if (filterFreq !== null) {
        const flt = ctx.createBiquadFilter();
        flt.type = filterType;
        flt.frequency.setValueAtTime(Math.max(40, filterFreq), t0);
        osc.connect(flt);
        flt.connect(env);
      } else {
        osc.connect(env);
      }
      this.routeDryWet(env, wet);
      osc.start(t0);
      osc.stop(tEnd + 0.03);
    } catch (_) {}
  }

  playNoise({
    pink = false, dur = 0.1, delay = 0, gain = 0.22, attack = 0.006,
    filterType = "bandpass", freq = 1200, midFreq = null, endFreq = null, q = 1.2, wet = 0.16
  } = {}) {
    if (!this.canPlay()) return;
    try {
      const ctx = this.ctx;
      const buf = pink ? this.pinkNoiseBuf : this.whiteNoiseBuf;
      if (!buf) return;
      const t0 = ctx.currentTime + delay;
      const tEnd = t0 + dur;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const maxOffset = Math.max(0, buf.duration - dur - 0.05);
      const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;

      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.Q.setValueAtTime(q, t0);
      flt.frequency.setValueAtTime(Math.max(40, freq), t0);
      if (midFreq !== null) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, midFreq), t0 + dur * 0.42);
      }
      if (endFreq !== null) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), tEnd);
      }

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.45));
      env.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      src.connect(flt);
      flt.connect(env);
      this.routeDryWet(env, wet);
      src.start(t0, offset, dur + 0.02);
      src.stop(tEnd + 0.03);
    } catch (_) {}
  }

  playFM({
    carrierFreq = 1200, carrierEnd = null, modFreq = 540, modDepth = 420,
    dur = 0.14, delay = 0, gain = 0.2, attack = 0.004, wet = 0.28, carrierType = "sine", modType = "sine"
  } = {}) {
    if (!this.canPlay()) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const tEnd = t0 + dur;

      const carrier = ctx.createOscillator();
      carrier.type = carrierType;
      carrier.frequency.setValueAtTime(Math.max(30, carrierFreq), t0);
      if (carrierEnd !== null) {
        carrier.frequency.exponentialRampToValueAtTime(Math.max(30, carrierEnd), tEnd);
      }

      const mod = ctx.createOscillator();
      mod.type = modType;
      mod.frequency.setValueAtTime(Math.max(20, modFreq), t0);

      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(modDepth, t0);
      modGain.gain.exponentialRampToValueAtTime(Math.max(1, modDepth * 0.1), tEnd);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.4));
      env.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(env);
      this.routeDryWet(env, wet);

      carrier.start(t0);
      mod.start(t0);
      carrier.stop(tEnd + 0.03);
      mod.stop(tEnd + 0.03);
    } catch (_) {}
  }

  // ---- 18 Public SFX Methods (calibrated for mobile & desktop speakers) ----

  playClick() {
    if (this.playSample("click", { gain: 0.75, wet: 0.06 })) return;
    this.playNoise({ dur: 0.018, gain: 0.24, filterType: "bandpass", freq: this.jitter(1900, 0.06), q: 2.2, wet: 0.06 });
    this.playOsc({ type: "triangle", freq: this.jitter(580, 0.04), endFreq: 720, dur: 0.055, gain: 0.18, attack: 0.004, wet: 0.06 });
  }

  playWhoosh() {
    if (this.playSample("whoosh", { gain: 0.85, wet: 0.18 })) return;
    this.playNoise({
      pink: true, dur: 0.17, gain: 0.36, attack: 0.04,
      filterType: "bandpass", freq: 320, midFreq: this.jitter(1850, 0.05), endFreq: 640, q: 1.8, wet: 0.18
    });
  }

  playCardDraw() {
    if (this.playSample("cardDraw", { gain: 0.85, wet: 0.12 })) return;
    this.playNoise({
      dur: 0.065, gain: 0.26, attack: 0.012,
      filterType: "highpass", freq: this.jitter(2400, 0.05), endFreq: 4800, q: 0.9, wet: 0.12
    });
    this.playNoise({
      pink: true, dur: 0.09, delay: 0.018, gain: 0.24, attack: 0.015,
      filterType: "bandpass", freq: this.jitter(1150, 0.06), endFreq: 1650, q: 1.6, wet: 0.12
    });
  }

  playCardSlam() {
    if (this.playSample("cardSlam", { gain: 0.95, wet: 0.22 })) return;
    this.playOsc({ type: "sine", freq: this.jitter(145, 0.05), endFreq: 42, dur: 0.16, gain: 0.55, attack: 0.003, wet: 0.22 });
    this.playNoise({
      pink: true, dur: 0.075, gain: 0.48, attack: 0.004,
      filterType: "lowpass", freq: 360, endFreq: 140, q: 1.0, wet: 0.22
    });
    this.playOsc({ type: "triangle", freq: this.jitter(1420, 0.05), endFreq: 620, dur: 0.028, gain: 0.16, attack: 0.002, wet: 0.18 });
  }

  playRise25D() {
    if (this.playSample("rise25D", { gain: 0.9, wet: 0.36 })) return;
    this.playNoise({
      pink: true, dur: 0.24, gain: 0.28, attack: 0.06,
      filterType: "bandpass", freq: 400, endFreq: 2200, q: 1.5, wet: 0.36
    });
    this.playOsc({ type: "triangle", freq: this.jitter(260, 0.03), endFreq: 580, dur: 0.24, gain: 0.24, attack: 0.025, wet: 0.36, filterFreq: 2400 });
    this.playOsc({ type: "triangle", freq: this.jitter(390, 0.03), endFreq: 870, dur: 0.22, delay: 0.02, gain: 0.20, attack: 0.025, wet: 0.36, filterFreq: 2800 });
    this.playOsc({ type: "sine", freq: this.jitter(1320, 0.03), endFreq: 1760, dur: 0.26, delay: 0.09, gain: 0.16, attack: 0.015, wet: 0.42 });
  }

  playHit() {
    if (this.playSample("hit", { gain: 0.92, wet: 0.20 })) return;
    this.playOsc({ type: "sine", freq: this.jitter(155, 0.06), endFreq: 48, dur: 0.11, gain: 0.48, attack: 0.003, wet: 0.20 });
    this.playNoise({
      dur: 0.075, gain: 0.40, attack: 0.004,
      filterType: "bandpass", freq: this.jitter(920, 0.07), endFreq: 380, q: 1.1, wet: 0.20
    });
    this.playFM({
      carrierFreq: this.jitter(410, 0.06), carrierEnd: 170, modFreq: 190, modDepth: 260,
      dur: 0.085, gain: 0.24, wet: 0.18
    });
  }

  playCrit() {
    if (this.playSample("crit", { gain: 0.96, wet: 0.32 })) return;
    this.playFM({
      carrierFreq: this.jitter(2100, 0.05), carrierEnd: 1100, modFreq: 780, modDepth: 900,
      dur: 0.22, gain: 0.26, attack: 0.003, wet: 0.34
    });
    this.playNoise({
      dur: 0.13, gain: 0.46, attack: 0.006,
      filterType: "bandpass", freq: this.jitter(3400, 0.05), endFreq: 850, q: 1.4, wet: 0.30
    });
    this.playOsc({ type: "sine", freq: this.jitter(125, 0.05), endFreq: 36, dur: 0.21, gain: 0.58, attack: 0.003, wet: 0.28 });
  }

  playShoot() {
    if (this.playSample("shoot", { gain: 0.85, wet: 0.20 })) return;
    this.playOsc({ type: "triangle", freq: this.jitter(980, 0.05), endFreq: 290, dur: 0.08, gain: 0.28, attack: 0.003, wet: 0.20 });
    this.playNoise({
      dur: 0.095, gain: 0.30, attack: 0.008,
      filterType: "bandpass", freq: this.jitter(2300, 0.06), endFreq: 900, q: 2.2, wet: 0.22
    });
  }

  playSpell() {
    if (this.playSample("spell", { gain: 0.95, wet: 0.46 })) return;
    const freqs = [293.66, 440, 587.33];
    freqs.forEach((f, idx) => {
      this.playOsc({
        type: "sawtooth", freq: this.jitter(f, 0.02), endFreq: f * 1.18,
        dur: 0.36, delay: idx * 0.02, gain: 0.16, attack: 0.06, wet: 0.48, filterFreq: 1600
      });
    });
    this.playNoise({
      pink: true, dur: 0.34, gain: 0.36, attack: 0.05,
      filterType: "bandpass", freq: 520, midFreq: 2400, endFreq: 780, q: 2.0, wet: 0.46
    });
    this.playOsc({ type: "sine", freq: 185, endFreq: 62, dur: 0.26, delay: 0.14, gain: 0.48, attack: 0.008, wet: 0.44 });
  }

  playHeal() {
    if (this.playSample("heal", { gain: 0.9, wet: 0.52 })) return;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((f, i) => {
      const d = i * 0.058;
      this.playOsc({ type: "triangle", freq: f, dur: 0.36, delay: d, gain: 0.22, attack: 0.012, wet: 0.52 });
      this.playOsc({ type: "sine", freq: f * 2, dur: 0.28, delay: d + 0.01, gain: 0.10, attack: 0.015, wet: 0.56 });
    });
    this.playNoise({ dur: 0.26, delay: 0.05, gain: 0.10, attack: 0.06, filterType: "highpass", freq: 4500, wet: 0.54 });
  }

  playShieldBreak() {
    if (this.playSample("shieldBreak", { gain: 0.92, wet: 0.44 })) return;
    const shards = [2420, 2980, 3460, 4120, 4620];
    shards.forEach((f, i) => {
      const d = i * 0.022;
      this.playNoise({
        dur: 0.075, delay: d, gain: 0.24, attack: 0.002,
        filterType: "bandpass", freq: this.jitter(f, 0.06), q: 4.5, wet: 0.44
      });
      this.playFM({
        carrierFreq: this.jitter(f * 0.72, 0.05), carrierEnd: f * 0.46, modFreq: f * 0.41, modDepth: 320,
        dur: 0.14, delay: d, gain: 0.14, wet: 0.46
      });
    });
  }

  playFreeze() {
    if (this.playSample("freeze", { gain: 0.9, wet: 0.46 })) return;
    this.playNoise({
      dur: 0.14, gain: 0.28, attack: 0.006,
      filterType: "bandpass", freq: 4200, endFreq: 6800, q: 3.2, wet: 0.46
    });
    [1760, 2349.32, 3135.96].forEach((f, i) => {
      this.playFM({
        carrierFreq: f, carrierEnd: f * 0.985, modFreq: f * 2.4, modDepth: 160,
        dur: 0.32, delay: i * 0.045, gain: 0.15, wet: 0.50
      });
    });
  }

  playShatter() {
    if (this.playSample("shatter", { gain: 0.94, wet: 0.40 })) return;
    this.playOsc({ type: "sine", freq: 130, endFreq: 36, dur: 0.28, gain: 0.52, attack: 0.005, wet: 0.40 });
    this.playNoise({
      pink: true, dur: 0.26, gain: 0.42, attack: 0.005,
      filterType: "lowpass", freq: 1800, endFreq: 260, q: 1.0, wet: 0.42
    });
    [1180, 860, 610, 410].forEach((f, i) => {
      this.playFM({
        carrierFreq: this.jitter(f, 0.05), carrierEnd: f * 0.48, modFreq: f * 0.62, modDepth: 280,
        dur: 0.14, delay: i * 0.036, gain: 0.18, wet: 0.40
      });
    });
  }

  playPackFlip() {
    if (this.playSample("packFlip", { gain: 0.9, wet: 0.38 })) return;
    this.playNoise({
      dur: 0.12, gain: 0.32, attack: 0.006,
      filterType: "bandpass", freq: 2800, endFreq: 5200, q: 1.8, wet: 0.34
    });
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this.playOsc({ type: "triangle", freq: f, dur: 0.24, delay: 0.04 + i * 0.055, gain: 0.22, attack: 0.01, wet: 0.40 });
    });
  }

  playLegendReveal() {
    this.duckBgm(0.28, 1300);
    if (this.playSample("legendReveal", { gain: 0.98, wet: 0.58 })) return;
    [130.81, 196.0].forEach((f) => {
      this.playOsc({ type: "sawtooth", freq: f, dur: 0.78, gain: 0.22, attack: 0.08, wet: 0.54, filterFreq: 680 });
    });
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      const d = 0.05 + i * 0.07;
      this.playOsc({ type: "triangle", freq: f, dur: 0.52, delay: d, gain: 0.24, attack: 0.01, wet: 0.58 });
      this.playOsc({ type: "sine", freq: f * 2, dur: 0.36, delay: d, gain: 0.10, attack: 0.012, wet: 0.62 });
    });
    this.playNoise({ dur: 0.42, delay: 0.24, gain: 0.10, attack: 0.08, filterType: "highpass", freq: 5200, wet: 0.60 });
  }

  playVictory() {
    this.duckBgm(0.20, 1800);
    if (this.playSample("victory", { gain: 0.98, wet: 0.54 })) return;
    const chords = [
      { delay: 0.00, dur: 0.26, notes: [261.63, 392.0, 523.25] },
      { delay: 0.22, dur: 0.26, notes: [349.23, 440.0, 523.25] },
      { delay: 0.44, dur: 0.28, notes: [392.0, 493.88, 587.33] },
      { delay: 0.68, dur: 0.85, notes: [261.63, 329.63, 392.0, 523.25, 659.25] }
    ];
    chords.forEach((ch, ci) => {
      ch.notes.forEach((f) => {
        this.playOsc({
          type: "sawtooth", freq: f, dur: ch.dur, delay: ch.delay,
          gain: ci === 3 ? 0.16 : 0.13, attack: 0.02, wet: 0.54, filterFreq: ci === 3 ? 2100 : 1650
        });
      });
    });
    this.playOsc({ type: "sine", freq: 110, endFreq: 65, dur: 0.24, delay: 0.0, gain: 0.42, attack: 0.006, wet: 0.48 });
    this.playOsc({ type: "sine", freq: 130.81, endFreq: 65.4, dur: 0.42, delay: 0.68, gain: 0.48, attack: 0.006, wet: 0.52 });
  }

  playDefeat() {
    this.duckBgm(0.20, 1800);
    if (this.playSample("defeat", { gain: 0.95, wet: 0.50 })) return;
    this.playOsc({ type: "sawtooth", freq: 73.42, dur: 1.05, gain: 0.24, attack: 0.08, wet: 0.50, filterFreq: 320 });
    [293.66, 261.63, 233.08, 220.0].forEach((f, i) => {
      this.playOsc({
        type: "sawtooth", freq: f, endFreq: f * 0.985,
        dur: i === 3 ? 0.56 : 0.28, delay: i * 0.21,
        gain: 0.18, attack: 0.03, wet: 0.50, filterFreq: 760
      });
    });
  }
}

export const sound = new CardAudio();
