// Magic Etheria — Scalable Mobile Portrait UI Controller (343+ Cards · Jogador & GM)
import {
  getEnabledCards, getCard, getArenas, getActs, getSeasonPass, getConfig, getSkills, getKeywordMeta,
  getFactions, getFactionMeta, getRoleSynergyMeta, getComboMeta, getBonds, getBondsForCard,
  resolveAsset, getRouteMode, ROLE_LABELS
} from "./db.js?v=5.2.1";
import { FRAMES_REL, ICONS_REL, preloadDuelAssets } from "./assets.js?v=5.2.1";
import { cardState } from "./state.js?v=5.2.1";
import { sound } from "./audio.js?v=5.2.1";
import { UiVfxEngine, attachCardTilt } from "./vfx.js?v=5.2.1";
import { t, tRole, tCardName, tArenaName, setLocale, getLocale, applyDomI18n } from "./i18n.js?v=5.2.1";

function ico(key, cls = "inline-ico") {
  const rel = ICONS_REL[key];
  return rel ? `<img class="${cls}" src="${resolveAsset(rel)}" alt="">` : "";
}

const PAGE_SIZE = 24;

export class CardsUI {
  constructor(engine) {
    this.engine = engine;
    this.isGm = getRouteMode() === "gm";
    this.currentTab = "duel";
    this.deckFilter = "all";
    this.deckRarity = "all";
    this.deckRole = "all";
    this.deckFaction = "all";
    this.deckSearch = "";
    this.deckPage = 1;
    this.gmSearch = "";
    this.activeArena = null;
    this.loreArena = null;
    this.activeAct = 1;
    this.inspectedCardId = null;
    this.bannerTimer = null;
    this.toastTimer = null;
    this.vfx = null;
    this.packOpening = false;
    this.packRevealAll = null;
    this.duelLoading = false;
    this.prevPlayerHp = null;
    this.prevEnemyHp = null;
    this.prevTurnNum = null;
    this.prevHandCount = 0;
  }

  $(id) { return document.getElementById(id); }

  init() {
    sound.registerBgm("menu", resolveAsset("assets/audio/bgm_menu.mp3?v=5.2.1"), { volume: 0.42 });
    sound.registerBgm("battle", resolveAsset("assets/audio/bgm_battle.mp3?v=5.2.1"), { volume: 0.46 });
    sound.configureVoices(resolveAsset("assets/audio/voices/"), "5.2.1");
    sound.setVoiceLocale(getLocale());
    sound.setMuted(cardState.data.muted);
    sound.setBgmMuted(!!cardState.data.bgmMuted);
    sound.setVoiceMuted(!!cardState.data.voiceMuted);
    sound.playBgm("menu", 800);
    this.vfx = new UiVfxEngine(this.$("ui-vfx-canvas"));
    this.bindEvents();
    this.setupGmChrome();
    if (!this.isGm) {
      const frontier = [...getArenas()]
        .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
        .find(a => cardState.isArenaUnlocked(a) && !(cardState.data.wins[a.id] > 0));
      if (frontier && frontier.act) this.activeAct = frontier.act;
    }
    applyDomI18n();
    this.syncSettingsLabels();
    this.renderAll();
  }

  syncSettingsLabels() {
    const muteBtn = this.$("btn-settings-mute");
    if (muteBtn) muteBtn.textContent = cardState.data.muted ? t("settings.muted") : t("settings.on");
    const bgmBtn = this.$("btn-settings-bgm");
    if (bgmBtn) bgmBtn.textContent = cardState.data.bgmMuted ? t("settings.off_f") : t("settings.on_f");
    const voiceBtn = this.$("btn-settings-voice");
    if (voiceBtn) voiceBtn.textContent = cardState.data.voiceMuted ? t("settings.off_fp") : t("settings.on_fp");
    const locSel = this.$("select-settings-locale");
    if (locSel) locSel.value = getLocale();
  }

  setupGmChrome() {
    const gmBadge = this.$("gm-route-bar");
    if (gmBadge) gmBadge.classList.toggle("hidden", !this.isGm);
    const gmDuelBtn = this.$("btn-gm-duel-open");
    if (gmDuelBtn) gmDuelBtn.classList.toggle("hidden", !this.isGm);
    const gmPresets = this.$("gm-deck-presets");
    if (gmPresets) gmPresets.classList.toggle("hidden", !this.isGm);
    const gmLvlBox = this.$("gm-ci-level-box");
    if (gmLvlBox) gmLvlBox.classList.toggle("hidden", !this.isGm);
  }

  toast(msg) {
    const el = this.$("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add("hidden"), 2300);
  }

  openModal(id) {
    this.$("modal-overlay").classList.remove("hidden");
    document.querySelectorAll("#modal-overlay .modal-card").forEach(c => c.classList.add("hidden"));
    this.$(id).classList.remove("hidden");
  }

  closeModals() {
    this.$("modal-overlay").classList.add("hidden");
    document.querySelectorAll("#modal-overlay .modal-card").forEach(c => c.classList.add("hidden"));
    if (this.vfx) this.vfx.clearBursts();
  }

  kwIconsHtml(card) {
    if (card.kind === "spell") return "";
    const parts = (card.keywords || [])
      .filter(k => ICONS_REL[k])
      .slice(0, 4)
      .map(k => ico(k, "kw-ico"));
    if (card.battlecry) parts.push(ico("battlecry", "kw-ico"));
    if (card.deathrattle) parts.push(ico("deathrattle", "kw-ico"));
    return parts.join("");
  }

  buildCardHtml(card, opts = {}) {
    const frameSrc = resolveAsset(FRAMES_REL[card.rarity] || FRAMES_REL.R);
    const artSrc = resolveAsset(card.art);
    const kwIcons = this.kwIconsHtml(card);
    const kwFallback = card.kind === "spell" ? t("deck.spell").toUpperCase() : (tRole(card.role) || (ROLE_LABELS[card.role] || ""));
    const statsHtml = card.kind === "unit"
      ? `<div class="tcg-atk">${card.atk}</div><div class="tcg-hp">${card.hp}</div>`
      : "";
    const topBadge = opts.comboPrimed
      ? `<span class="tcg-combo-tag">COMBO</span>`
      : (opts.inDeck
        ? `<span class="tcg-badge-top">DECK</span>`
        : (opts.level && opts.level > 1 ? `<span class="tcg-lvl-badge">Nv${opts.level}</span>` : ""));
    const facMeta = card.faction ? getFactionMeta(card.faction) : null;
    const facBadge = facMeta ? `<img loading="lazy" class="tcg-fac-badge" src="${resolveAsset(facMeta.icon)}" alt="${facMeta.label}" title="${facMeta.label}">` : "";

    return `
      <div class="tcg-card rar-${(card.rarity || "R").toLowerCase()}${opts.locked ? " locked" : ""}">
        <div class="tcg-art-clip">
          <img loading="lazy" class="${card.isCreatureArt ? "creature-art" : ""}" src="${artSrc}" alt="${card.name}">
        </div>
        <div class="tcg-foil rar-${(card.rarity || "R").toLowerCase()}"></div>
        <img loading="lazy" class="tcg-frame" src="${frameSrc}" alt="">
        <div class="tcg-mana">${card.cost}</div>
        ${facBadge}
        ${topBadge}
        <div class="tcg-name-bar"><span class="tcg-name">${tCardName(card)}</span></div>
        <div class="tcg-kw-box">${kwIcons || `<span class="tcg-role-txt">${kwFallback}</span>`}</div>
        ${statsHtml}
      </div>
    `;
  }

  bindEvents() {
    document.addEventListener("pointerdown", () => sound.unlock(), { once: true });

    document.querySelectorAll("#bottom-nav .nav-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        sound.playClick();
        this.switchTab(btn.dataset.tab);
      });
    });

    this.$("btn-goto-deck").addEventListener("click", () => {
      sound.playClick();
      this.switchTab("deck");
    });

    const mapBtn = this.$("btn-world-map");
    if (mapBtn) {
      mapBtn.addEventListener("click", () => {
        sound.playClick();
        const arenas = getArenas();
        const done = arenas.filter(a => (cardState.data.wins[a.id] || 0) > 0).length;
        const progEl = this.$("world-map-progress");
        if (progEl) progEl.textContent = t("campaign.progress", { done, total: arenas.length });
        this.openModal("modal-world-map");
      });
    }

    const loreFightBtn = this.$("btn-lore-fight");
    if (loreFightBtn) {
      loreFightBtn.addEventListener("click", () => {
        sound.playClick();
        const target = this.loreArena;
        this.closeModals();
        if (target) this.startDuel(target);
      });
    }

    const claimAllBtn = this.$("btn-pass-claim-all");
    if (claimAllBtn) {
      claimAllBtn.addEventListener("click", () => {
        const sp = getSeasonPass();
        let claimed = 0;
        for (const m of (sp.missions || [])) {
          if (cardState.claimMission(m.id).ok) claimed++;
        }
        for (const tr of (sp.tiers || [])) {
          if (cardState.claimPassTier(tr.level).ok) claimed++;
        }
        if (claimed > 0) {
          sound.playLegendReveal();
          if (this.vfx) this.vfx.burstElement(claimAllBtn, "legendary", 36);
          this.renderAll();
        }
      });
    }

    this.$("btn-mute").addEventListener("click", () => {
      cardState.data.muted = !cardState.data.muted;
      sound.unlock();
      sound.setMuted(cardState.data.muted);
      cardState.save();
      this.renderTopBar();
      this.syncSettingsLabels();
      if (!cardState.data.muted) sound.playClick();
    });
    this.$("btn-settings").addEventListener("click", () => {
      sound.playClick();
      this.syncSettingsLabels();
      this.openModal("modal-settings");
    });
    this.$("btn-settings-mute").addEventListener("click", () => this.$("btn-mute").click());
    const bgmBtn = this.$("btn-settings-bgm");
    if (bgmBtn) {
      bgmBtn.addEventListener("click", () => {
        cardState.data.bgmMuted = !cardState.data.bgmMuted;
        sound.unlock();
        sound.setBgmMuted(cardState.data.bgmMuted);
        cardState.save();
        this.syncSettingsLabels();
        sound.playClick();
      });
    }
    const voiceBtn = this.$("btn-settings-voice");
    if (voiceBtn) {
      voiceBtn.addEventListener("click", () => {
        cardState.data.voiceMuted = !cardState.data.voiceMuted;
        sound.unlock();
        sound.setVoiceMuted(cardState.data.voiceMuted);
        cardState.save();
        this.syncSettingsLabels();
        if (!cardState.data.voiceMuted) {
          sound.playVoice("knight", "summon", { priority: true });
        } else {
          sound.playClick();
        }
      });
    }
    const locSel = this.$("select-settings-locale");
    if (locSel) {
      locSel.addEventListener("change", async () => {
        const chosen = await setLocale(locSel.value);
        cardState.data.locale = chosen;
        cardState.save();
        sound.setVoiceLocale(chosen);
        applyDomI18n();
        this.syncSettingsLabels();
        this.renderAll();
        sound.playClick();
      });
    }
    const handleBack = (e) => {
      const overlay = this.$("modal-overlay");
      if (overlay && !overlay.classList.contains("hidden")) {
        if (e?.preventDefault) e.preventDefault();
        this.closeModals();
        return;
      }
      const duelEl = this.$("duel-screen");
      if (duelEl && !duelEl.classList.contains("hidden")) {
        if (e?.preventDefault) e.preventDefault();
        this.openModal("modal-duel-menu");
      }
    };
    document.addEventListener("backbutton", handleBack);
    window.addEventListener("keydown", (e) => { if (e.key === "Escape") handleBack(e); });
    this.$("btn-reset-save").addEventListener("click", () => {
      cardState.resetSave();
      this.closeModals();
      this.renderAll();
      this.toast(t("settings.reset_toast"));
    });

    document.querySelectorAll("[data-close-modal]").forEach(b => {
      b.addEventListener("click", () => {
        sound.playClick();
        this.closeModals();
      });
    });

    // Deck filters & search
    document.querySelectorAll("#deck-filter-row .filter-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        sound.playClick();
        this.deckFilter = chip.dataset.filter;
        this.deckPage = 1;
        document.querySelectorAll("#deck-filter-row .filter-chip").forEach(c => c.classList.toggle("active", c === chip));
        this.renderDeckTab();
      });
    });
    const rSel = this.$("deck-rarity-select");
    if (rSel) rSel.addEventListener("change", () => { this.deckRarity = rSel.value; this.deckPage = 1; this.renderDeckTab(); });
    const roleSel = this.$("deck-role-select");
    if (roleSel) roleSel.addEventListener("change", () => { this.deckRole = roleSel.value; this.deckPage = 1; this.renderDeckTab(); });
    const facSel = this.$("deck-faction-select");
    if (facSel) facSel.addEventListener("change", () => { this.deckFaction = facSel.value; this.deckPage = 1; this.renderDeckTab(); });
    const searchEl = this.$("deck-search");
    if (searchEl) searchEl.addEventListener("input", () => { this.deckSearch = searchEl.value.trim().toLowerCase(); this.deckPage = 1; this.renderDeckTab(); });

    const prevBtn = this.$("btn-deck-prev");
    const nextBtn = this.$("btn-deck-next");
    if (prevBtn) prevBtn.addEventListener("click", () => { if (this.deckPage > 1) { this.deckPage--; this.renderDeckTab(); this.$("view-deck").scrollTop = 0; } });
    if (nextBtn) nextBtn.addEventListener("click", () => { this.deckPage++; this.renderDeckTab(); this.$("view-deck").scrollTop = 0; });

    this.$("btn-ci-toggle").addEventListener("click", () => {
      if (!this.inspectedCardId) return;
      const prog = cardState.getCardProgress(this.inspectedCardId);
      if (!prog.owned) {
        sound.playClick();
        this.closeModals();
        this.switchTab("packs");
        return;
      }
      const res = cardState.toggleDeckCard(this.inspectedCardId);
      if (!res.ok) this.toast(res.reason);
      else {
        sound.playClick();
        if (this.vfx && res.action === "added") this.vfx.burstElement(this.$("ci-card-preview"), "emerald", 20);
        this.toast(res.action === "added" ? t("deck.added_toast") : t("deck.removed_toast"));
      }
      this.openCardInspector(this.inspectedCardId);
      this.renderAll();
    });

    // GM deck preset buttons
    document.querySelectorAll("[data-gm-preset]").forEach(btn => {
      btn.addEventListener("click", () => {
        sound.playClick();
        cardState.gmBuildPresetDeck(btn.dataset.gmPreset);
        this.deckPage = 1;
        this.renderAll();
        this.toast(`Baralho GM montado: ${btn.textContent.trim()}`);
      });
    });

    // GM card level buttons in inspector
    document.querySelectorAll("[data-gm-lvl]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!this.inspectedCardId) return;
        cardState.gmSetCardLevel(this.inspectedCardId, Number(btn.dataset.gmLvl));
        sound.playPackFlip();
        this.openCardInspector(this.inspectedCardId);
        this.renderDeckTab();
      });
    });

    // Booster packs
    this.$("btn-open-pack").addEventListener("click", () => this.openPackFlow());
    this.$("pack-visual-btn").addEventListener("click", () => this.openPackFlow());
    this.$("btn-pack-done").addEventListener("click", () => {
      sound.playClick();
      if (this.packRevealAll && this.packRevealAll()) return;
      this.closeModals();
    });

    // Duel controls
    this.$("enemy-cmd-zone").addEventListener("click", () => this.engine.onEnemyCommanderTap());
    this.$("btn-duel-action").addEventListener("click", () => this.engine.triggerAttackAllOrEndTurn());
    this.$("btn-duel-menu").addEventListener("click", () => {
      sound.playClick();
      this.openModal("modal-duel-menu");
    });
    this.$("btn-duel-resume").addEventListener("click", () => { sound.playClick(); this.closeModals(); });
    this.$("btn-duel-quit").addEventListener("click", () => { sound.playClick(); this.closeModals(); this.exitDuel(); });
    this.$("btn-res-lobby").addEventListener("click", () => { sound.playClick(); this.closeModals(); this.exitDuel(); });
    this.$("btn-res-retry").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      if (this.activeArena) this.startDuel(this.activeArena);
    });

    // GM Duel Modal bindings (exist in gm/index.html)
    const gmOpen = this.$("btn-gm-duel-open");
    if (gmOpen) {
      gmOpen.addEventListener("click", () => {
        sound.playClick();
        this.renderGmSpawnerList();
        this.openModal("modal-gm-duel");
      });
    }
    const gmSearchEl = this.$("gm-spawner-search");
    if (gmSearchEl) {
      gmSearchEl.addEventListener("input", () => {
        this.gmSearch = gmSearchEl.value.trim().toLowerCase();
        this.renderGmSpawnerList();
      });
    }
    const gmCheats = {
      "btn-gm-mana": () => { this.engine.gmRefillMana(); this.toast("Mana no máximo!"); },
      "btn-gm-draw": () => { this.engine.gmDrawCard(); this.toast("Carta comprada!"); },
      "btn-gm-refresh": () => { this.engine.gmRefreshAttacks(); this.toast("Ataques restaurados!"); },
      "btn-gm-heal": () => { this.engine.gmHealPlayer(10); this.toast("+10 HP!"); },
      "btn-gm-dmg": () => { this.engine.gmDamageEnemyCmd(10); this.closeModals(); },
      "btn-gm-clear": async () => { this.closeModals(); await this.engine.gmClearEnemyBoard(); this.toast("Inimigos limpos!"); },
      "btn-gm-win": () => { this.closeModals(); this.engine.gmDamageEnemyCmd(999); }
    };
    for (const [id, fn] of Object.entries(gmCheats)) {
      const b = this.$(id);
      if (b) b.addEventListener("click", fn);
    }
  }

  renderGmSpawnerList() {
    const box = this.$("gm-spawner-list");
    if (!box) return;
    const q = this.gmSearch;
    const all = getEnabledCards().filter(c => {
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.rarity.toLowerCase().includes(q) || (c.role || "").includes(q);
    }).slice(0, 30);

    box.innerHTML = all.map(c => `
      <div class="gm-spawn-row">
        <img src="${resolveAsset(c.art)}" alt="">
        <div class="gm-sr-info">
          <strong>${c.name}</strong>
          <small>${c.rarity} · ${c.cost} mana ${c.kind === "unit" ? `· ${c.atk}/${c.hp}` : "· Magia"}</small>
        </div>
        <button class="btn-primary gm-mini-btn" data-gm-hand="${c.id}">+Mão</button>
        ${c.kind === "unit" ? `<button class="btn-danger gm-mini-btn" data-gm-foe="${c.id}">+Inim</button>` : ""}
      </div>
    `).join("");

    box.querySelectorAll("[data-gm-hand]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const ok = await this.engine.gmAddCardToHand(btn.dataset.gmHand);
        this.toast(ok ? "Carta adicionada à sua mão!" : "Erro ao adicionar.");
      });
    });
    box.querySelectorAll("[data-gm-foe]").forEach(btn => {
      btn.addEventListener("click", async () => {
        this.closeModals();
        const ok = await this.engine.gmSpawnEnemy(btn.dataset.gmFoe);
        if (!ok) this.toast("Campo inimigo cheio (4/4)!");
      });
    });
  }

  switchTab(tab) {
    if (this.currentTab !== tab) sound.playWhoosh();
    this.currentTab = tab;
    document.querySelectorAll("#bottom-nav .nav-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".tab-view").forEach(v => v.classList.toggle("active", v.id === `view-${tab}`));
    if (tab === "duel") this.renderDuelTab();
    if (tab === "pass") this.renderPassTab();
    if (tab === "deck") this.renderDeckTab();
    if (tab === "packs") this.renderPacksTab();
  }

  renderAll() {
    this.renderTopBar();
    this.renderDuelTab();
    this.renderPassTab();
    this.renderDeckTab();
    this.renderPacksTab();
    const hasFree = (cardState.data.freePacksCount || 0) > 0 || !!cardState.data.freePackAvailable;
    this.$("nav-packs-dot").classList.toggle("hidden", this.isGm || !hasFree);
    const passDot = this.$("nav-pass-dot");
    if (passDot) passDot.classList.toggle("hidden", cardState.getUnclaimedPassCount() <= 0);
  }

  renderTopBar() {
    this.$("res-gold").textContent = this.isGm ? "∞" : String(cardState.data.gold);
    this.$("res-crystals").textContent = this.isGm ? "∞" : String(cardState.data.crystals);
    const muteImg = this.$("btn-mute-img");
    if (muteImg) muteImg.src = resolveAsset(cardState.data.muted ? ICONS_REL.sound_off : ICONS_REL.sound_on);
  }

  renderDuelTab() {
    const cfg = getConfig();
    const totalCards = getEnabledCards().length;
    this.$("lobby-deck-count").textContent = `${cardState.data.deck.length}/${cfg.maxDeck || 12}`;
    const totalEl = this.$("lobby-total-cards");
    if (totalEl) totalEl.textContent = String(totalCards);

    const acts = getActs();
    const actTabs = this.$("act-tabs-row");
    if (actTabs && acts.length > 0) {
      actTabs.innerHTML = "";
      acts.forEach((act) => {
        const b = document.createElement("button");
        b.className = `act-tab${this.activeAct === act.id ? " active" : ""}`;
        b.innerHTML = `${t("campaign.act_short", { num: act.id })}<span>${act.levelRange}</span>`;
        b.addEventListener("click", () => {
          sound.playClick();
          this.activeAct = act.id;
          this.renderDuelTab();
        });
        actTabs.appendChild(b);
      });
    }

    const list = this.$("arena-list");
    list.innerHTML = "";
    const allArenas = getArenas();
    const filtered = acts.length > 0 ? allArenas.filter(a => a.act === this.activeAct) : allArenas;
    filtered.forEach((arena, idx) => {
      const wins = cardState.data.wins[arena.id] || 0;
      const unlocked = cardState.isArenaUnlocked(arena);
      const isNext = unlocked && wins === 0;
      const card = document.createElement("div");
      card.className = `arena-card${wins > 0 ? " cleared" : ""}${!unlocked ? " locked" : ""}`;
      card.style.setProperty("--stagger", `${Math.min(180, idx * 45)}ms`);
      const badgeTxt = wins > 0
        ? `${ico("medal", "mini-ico")} ${t("lobby.arena_wins", { count: wins }).toUpperCase()}`
        : (!unlocked ? t("campaign.locked").toUpperCase() : (isNext ? `${t("campaign.next")} · ${arena.levelRange || ""}` : arena.difficulty.toUpperCase()));
      card.innerHTML = `
        <img class="arena-bg" src="${resolveAsset(arena.image)}" alt="${tArenaName(arena)}">
        <div class="arena-card-content">
          <img class="arena-boss-thumb" src="${resolveAsset(arena.commanderAvatar)}" alt="${arena.commanderName}">
          <div class="arena-info">
            <span class="arena-tag">${badgeTxt}</span>
            <div class="arena-name">#${arena.order || idx + 1} · ${tArenaName(arena)}</div>
            <div class="arena-meta">
              <span>${ico("gm", "mini-ico")} ${arena.commanderName} (${arena.commanderHp} HP)</span>
              <span>${ico("gold", "mini-ico")} ${arena.rewards.gold} · ${ico("crystal", "mini-ico")} ${arena.rewards.crystals}</span>
            </div>
            ${arena.subtitle ? `<div class="arena-lore-line">${arena.subtitle}</div>` : ""}
          </div>
          <div class="arena-play-btn">${unlocked ? t("lobby.arena_play") : t("campaign.locked").toUpperCase()}</div>
        </div>
      `;
      card.addEventListener("click", () => {
        if (!unlocked) {
          this.toast(`${t("campaign.locked")} — vença a arena anterior!`);
          return;
        }
        sound.playClick();
        if (arena.lore) this.openLoreModal(arena);
        else this.startDuel(arena);
      });
      list.appendChild(card);
    });
  }

  openLoreModal(arena) {
    this.loreArena = arena;
    const bg = this.$("lore-bg-img");
    if (bg) bg.src = resolveAsset(arena.image);
    const kick = this.$("lore-kicker");
    if (kick) kick.textContent = `${t("campaign.act_short", { num: arena.act || 1 })} · ${arena.levelRange || arena.difficulty}`;
    const title = this.$("lore-title");
    if (title) title.textContent = tArenaName(arena);
    const desc = this.$("lore-desc");
    if (desc) desc.textContent = arena.lore || arena.subtitle || "";
    const av = this.$("lore-boss-avatar");
    if (av) av.src = resolveAsset(arena.commanderAvatar);
    const bname = this.$("lore-boss-name");
    if (bname) bname.textContent = `${arena.commanderName} (${arena.commanderHp} HP)`;
    const bquote = this.$("lore-boss-quote");
    if (bquote) bquote.textContent = arena.bossIntro ? `"${arena.bossIntro}"` : "";
    const rew = this.$("lore-rewards");
    if (rew) {
      const first = !(cardState.data.wins[arena.id] > 0);
      const xp = (arena.rewards.passXp || 120) + (first ? (arena.rewards.firstClearXp || 180) : 0);
      rew.innerHTML = `<span class="reward-chip">${ico("gold", "mini-ico")} ${arena.rewards.gold}</span><span class="reward-chip">${ico("crystal", "mini-ico")} ${arena.rewards.crystals}</span><span class="reward-chip">${ico("medal", "mini-ico")} +${xp} XP</span>`;
    }
    this.openModal("modal-lore");
  }

  renderPassTab() {
    const sp = getSeasonPass();
    const info = cardState.getPassLevel();
    const lvlEl = this.$("pass-level-badge");
    if (lvlEl) lvlEl.textContent = String(info.level);
    const xpTxt = this.$("pass-xp-text");
    if (xpTxt) xpTxt.textContent = info.level >= info.maxLevel ? `MAX · ${info.totalXp} XP` : `${info.curXp} / ${info.xpPerLevel} XP`;
    const fill = this.$("pass-xp-fill");
    if (fill) fill.style.width = `${Math.min(100, Math.round((info.curXp / Math.max(1, info.xpPerLevel)) * 100))}%`;

    const unclaimed = cardState.getUnclaimedPassCount();
    const claimAll = this.$("btn-pass-claim-all");
    if (claimAll) claimAll.classList.toggle("hidden", unclaimed <= 0);

    const mBox = this.$("pass-missions-list");
    if (mBox) {
      mBox.innerHTML = "";
      for (const m of (sp.missions || [])) {
        const prog = cardState.getMissionProgress(m);
        const row = document.createElement("div");
        row.className = `pass-mission-row${prog.done && !prog.claimed ? " ready" : ""}`;
        row.innerHTML = `
          <div class="pass-mission-info">
            <strong>${m.label}</strong>
            <small>${prog.current}/${prog.target} · +${m.xp} XP</small>
          </div>
          <button class="pass-node-btn${prog.done && !prog.claimed ? " claim" : ""}" ${!prog.done || prog.claimed ? "disabled" : ""}>${prog.claimed ? t("pass.claimed") : (prog.done ? t("pass.claim") : `${prog.current}/${prog.target}`)}</button>
        `;
        const b = row.querySelector("button");
        if (prog.done && !prog.claimed && b) {
          b.addEventListener("click", () => {
            const res = cardState.claimMission(m.id);
            if (res.ok) {
              sound.playPackFlip();
              if (this.vfx) this.vfx.burstElement(b, "gold", 18);
              if (res.leveledUp) this.toast(t("pass.level_up", { lvl: res.levelInfo.level }));
              this.renderAll();
            }
          });
        }
        mBox.appendChild(row);
      }
    }

    const tBox = this.$("pass-track-list");
    if (tBox) {
      tBox.innerHTML = "";
      const claimedSet = new Set(cardState.data.pass?.claimedLevels || []);
      for (const tr of (sp.tiers || [])) {
        const isClaimed = claimedSet.has(tr.level);
        const isClaimable = tr.level <= info.level && !isClaimed;
        const iconKey = tr.type === "gold" ? "gold" : (tr.type === "crystals" ? "crystal" : (tr.type === "pack" ? "packs" : "medal"));
        const node = document.createElement("div");
        node.className = `pass-node${isClaimed ? " claimed" : (isClaimable ? " claimable" : " locked")}`;
        node.innerHTML = `
          <div class="pass-node-lvl">${tr.level}</div>
          <img class="pass-node-ico" src="${resolveAsset(ICONS_REL[iconKey])}" alt="">
          <div class="pass-node-info">
            <strong>${tr.label}</strong>
            <small>${isClaimed ? t("pass.claimed") : (isClaimable ? t("pass.claim") : `NV ${tr.level}`)}</small>
          </div>
          <button class="pass-node-btn${isClaimable ? " claim" : ""}" ${!isClaimable ? "disabled" : ""}>${isClaimed ? t("pass.claimed") : (isClaimable ? t("pass.claim") : `${tr.level}`)}</button>
        `;
        const b = node.querySelector("button");
        if (isClaimable && b) {
          b.addEventListener("click", () => {
            const res = cardState.claimPassTier(tr.level);
            if (res.ok) {
              if (tr.type === "card" || tr.type === "grand") sound.playLegendReveal();
              else sound.playPackFlip();
              if (this.vfx) this.vfx.burstElement(b, tr.type === "grand" || tr.type === "card" ? "legendary" : "gold", 28);
              this.toast(tr.label);
              this.renderAll();
            }
          });
        }
        tBox.appendChild(node);
      }
    }
  }

  renderDeckTab() {
    const cfg = getConfig();
    const maxDeck = cfg.maxDeck || 12;
    this.$("deck-count-num").textContent = String(cardState.data.deck.length);
    const maxEl = this.$("deck-max-num");
    if (maxEl) maxEl.textContent = String(maxDeck);

    let list = [...getEnabledCards()];
    if (this.deckFilter === "deck") list = list.filter(c => cardState.data.deck.includes(c.id));
    if (this.deckFilter === "owned") list = list.filter(c => cardState.getCardProgress(c.id).owned);
    if (this.deckFilter === "unit") list = list.filter(c => c.kind === "unit");
    if (this.deckFilter === "spell") list = list.filter(c => c.kind === "spell");
    if (this.deckRarity !== "all") list = list.filter(c => c.rarity === this.deckRarity);
    if (this.deckRole !== "all") list = list.filter(c => c.role === this.deckRole);
    if (this.deckFaction !== "all") list = list.filter(c => c.faction === this.deckFaction);
    this.renderDeckSynergySummary();
    if (this.deckSearch) {
      list = list.filter(c =>
        c.name.toLowerCase().includes(this.deckSearch) ||
        (c.desc || "").toLowerCase().includes(this.deckSearch) ||
        (c.id || "").toLowerCase().includes(this.deckSearch)
      );
    }

    const rRank = { SSR: 0, SR: 1, SPELL: 2, R: 3 };
    list.sort((a, b) => {
      const oa = cardState.getCardProgress(a.id).owned ? 0 : 1;
      const ob = cardState.getCardProgress(b.id).owned ? 0 : 1;
      if (oa !== ob) return oa - ob;
      const da = cardState.data.deck.includes(a.id) ? 0 : 1;
      const db = cardState.data.deck.includes(b.id) ? 0 : 1;
      if (da !== db) return da - db;
      if (rRank[a.rarity] !== rRank[b.rarity]) return rRank[a.rarity] - rRank[b.rarity];
      return a.cost - b.cost;
    });

    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (this.deckPage > totalPages) this.deckPage = totalPages;
    const slice = list.slice((this.deckPage - 1) * PAGE_SIZE, this.deckPage * PAGE_SIZE);

    const grid = this.$("deck-grid");
    grid.innerHTML = "";
    slice.forEach((def, idx) => {
      const prog = cardState.getCardProgress(def.id);
      const eff = cardState.getEffectiveCard(def.id);
      const inDeck = cardState.data.deck.includes(def.id);
      const wrap = document.createElement("div");
      wrap.className = `deck-card-wrap${inDeck ? " in-deck" : ""}`;
      wrap.style.setProperty("--stagger", `${Math.min(180, idx * 14)}ms`);
      wrap.innerHTML = this.buildCardHtml(eff, { inDeck, locked: !prog.owned, level: prog.level });
      wrap.addEventListener("click", () => {
        sound.playClick();
        this.openCardInspector(def.id);
      });
      grid.appendChild(wrap);
    });

    const info = this.$("deck-page-info");
    if (info) info.textContent = `${this.deckPage}/${totalPages} (${list.length} cartas)`;
    const prevBtn = this.$("btn-deck-prev");
    const nextBtn = this.$("btn-deck-next");
    if (prevBtn) prevBtn.disabled = this.deckPage <= 1;
    if (nextBtn) nextBtn.disabled = this.deckPage >= totalPages;
  }

  renderDeckSynergySummary() {
    const box = this.$("deck-synergy-summary");
    if (!box) return;
    const deckCards = cardState.data.deck.map(id => getCard(id)).filter(Boolean);
    const facCnt = {};
    const roleCnt = {};
    let comboCnt = 0;
    for (const c of deckCards) {
      if (c.combo) comboCnt++;
      if (c.kind === "unit") {
        if (c.faction) facCnt[c.faction] = (facCnt[c.faction] || 0) + 1;
        if (c.role) roleCnt[c.role] = (roleCnt[c.role] || 0) + 1;
      }
    }
    const pills = [];
    for (const f of getFactions()) {
      const n = facCnt[f.id] || 0;
      if (n >= 2) {
        pills.push(`<span class="syn-pill active" style="--syn-c:${f.color}"><img src="${resolveAsset(f.icon)}" alt="">${f.label} ${n}</span>`);
      }
    }
    for (const rid of ["tank", "bruiser", "assassin", "marksman", "mage", "support"]) {
      const n = roleCnt[rid] || 0;
      const m = getRoleSynergyMeta(rid);
      if (m && n >= (m.count || 2)) {
        pills.push(`<span class="syn-pill role" style="--syn-c:${m.color}"><img src="${resolveAsset(m.icon)}" alt="">${m.label.split(" ")[0]} ${n}</span>`);
      }
    }
    let bondCnt = 0;
    for (const b of getBonds()) {
      if (b.cards.every(id => cardState.data.deck.includes(id))) {
        bondCnt++;
        pills.push(`<span class="syn-pill bond" style="--syn-c:${b.color || "#fde047"}">${ico("bond", "mini-ico")}${b.name}</span>`);
      }
    }
    if (comboCnt > 0) {
      pills.push(`<span class="syn-pill combo">${ico("combo", "mini-ico")}Combos ${comboCnt}</span>`);
    }
    box.innerHTML = pills.length
      ? pills.join("")
      : `<span class="syn-empty">Adicione 2+ cartas da mesma Facção/Função ou pares de Vínculo!</span>`;
  }

  openCardInspector(cardId) {
    this.inspectedCardId = cardId;
    const prog = cardState.getCardProgress(cardId);
    const eff = cardState.getEffectiveCard(cardId);
    if (!eff) return;
    const inDeck = cardState.data.deck.includes(cardId);
    const skills = getSkills();

    this.$("ci-kicker").textContent = `${eff.rarity === "SPELL" ? "MAGIA" : eff.rarity} · ${ROLE_LABELS[eff.role] || eff.role}`;
    this.$("ci-title").textContent = eff.name;
    const ciPrev = this.$("ci-card-preview");
    ciPrev.innerHTML = this.buildCardHtml(eff, { locked: !prog.owned });
    attachCardTilt(ciPrev);
    sound.playWhoosh();

    const chips = (eff.keywords || []).map(k => {
      const km = getKeywordMeta(k);
      const icHtml = ICONS_REL[k] ? ico(k, "kw-chip-ico") : (km.icon && km.icon.includes("/") ? `<img class="kw-chip-ico" src="${resolveAsset(km.icon)}" alt="">` : "");
      return `<span class="kw-chip">${icHtml} ${km.label}</span>`;
    });
    if (eff.battlecry) {
      const bc = (skills.battlecries || []).find(x => x.id === eff.battlecry);
      chips.push(`<span class="kw-chip bc">${ico("battlecry", "kw-chip-ico")} ${bc ? bc.label : eff.battlecry} (${eff.bcPower || 1})</span>`);
    }
    if (eff.deathrattle) {
      const dr = (skills.deathrattles || []).find(x => x.id === eff.deathrattle);
      chips.push(`<span class="kw-chip dr">${ico("deathrattle", "kw-chip-ico")} ${dr ? dr.label : eff.deathrattle} (${eff.drPower || 1})</span>`);
    }
    this.$("ci-keywords").innerHTML = chips.join("");
    const synBox = this.$("ci-synergy-info");
    if (synBox) {
      const rows = [];
      const fac = eff.faction ? getFactionMeta(eff.faction) : null;
      if (fac) {
        const t1 = fac.tiers?.[0];
        const t2 = fac.tiers?.[1];
        rows.push(`<div class="syn-detail-row" style="--syn-c:${fac.color}"><img src="${resolveAsset(fac.icon)}" alt=""><div><strong>Facção ${fac.label}</strong><small>(2) ${t1?.desc || ""}<br>(3) ${t2?.desc || ""}</small></div></div>`);
      }
      if (eff.combo) {
        const cm = getComboMeta(eff.combo);
        rows.push(`<div class="syn-detail-row combo-row">${ico("combo", "syn-det-ico")}<div><strong>${cm ? cm.label : "Combo"} (${eff.comboPower || 1})</strong><small>${cm ? cm.desc : ""}</small></div></div>`);
      }
      const bonds = getBondsForCard(eff.id);
      for (const b of bonds) {
        const partnerId = b.cards.find(x => x !== eff.id);
        const partner = partnerId ? getCard(partnerId) : null;
        const hasPartner = partnerId && cardState.data.deck.includes(partnerId);
        rows.push(`<div class="syn-detail-row bond-row" style="--syn-c:${b.color || "#fde047"}">${ico("bond", "syn-det-ico")}<div><strong>Vínculo: ${b.name} ${hasPartner ? "(No baralho)" : ""}</strong><small>Parceiro: ${partner ? partner.name : partnerId} — ${b.desc}</small></div></div>`);
      }
      synBox.innerHTML = rows.join("");
      synBox.classList.toggle("hidden", rows.length === 0);
    }
    this.$("ci-desc").textContent = eff.desc || "";
    this.$("ci-level").textContent = prog.owned
      ? (eff.kind === "unit" ? `Nível da carta: ${prog.level}/4 (+${prog.level - 1}/+${prog.level - 1})` : "Carta desbloqueada")
      : "Bloqueada — abra Pacotes para conquistar!";

    const btn = this.$("btn-ci-toggle");
    if (!prog.owned) {
      btn.textContent = "Ir para Pacotes";
    } else {
      btn.textContent = inDeck ? t("deck.remove_btn") : t("deck.add_btn");
    }
    this.openModal("modal-card");
  }

  renderPacksTab() {
    const cfg = getConfig();
    const rates = cfg.dropRates || { R: 50, SR: 32, SSR: 12, SPELL: 6 };
    const total = Math.max(1, (rates.R || 0) + (rates.SR || 0) + (rates.SSR || 0) + (rates.SPELL || 0));
    const pct = (v) => Math.round(((v || 0) / total) * 100);
    const ratesBox = this.$("pack-rates-box");
    if (ratesBox) {
      ratesBox.innerHTML = `
        <span class="rate-chip rate-r">R ${pct(rates.R)}%</span>
        <span class="rate-chip rate-sr">SR ${pct(rates.SR)}%</span>
        <span class="rate-chip rate-ssr">SSR ${pct(rates.SSR)}%</span>
        <span class="rate-chip rate-sp">MAG ${pct(rates.SPELL)}%</span>
      `;
    }
    const freeCount = cardState.data.freePacksCount ?? (cardState.data.freePackAvailable ? 1 : 0);
    this.$("pack-btn-label").innerHTML = this.isGm
      ? `${ico("gm", "btn-inline-ico")} ABRIR PACOTE GRÁTIS (GM)`
      : (freeCount > 0
        ? `${ico("packs", "btn-inline-ico")} ABRIR GRÁTIS (${freeCount})`
        : `${ico("crystal", "btn-inline-ico")} ABRIR PACOTE (${cfg.packCost || 200})`);
  }

  openPackFlow() {
    if (this.packOpening) return;
    const packEl = this.$("pack-visual-btn");
    const res = cardState.openBoosterPack();
    if (!res.ok) { this.toast(res.reason); return; }
    this.packOpening = true;

    // Cinematic Booster Pack Rip sequence (340ms anticipation -> explosion -> reveal modal)
    sound.playRise25D();
    if (packEl) {
      packEl.classList.remove("pack-ripping");
      void packEl.offsetWidth;
      packEl.classList.add("pack-ripping");
    }
    const flash = this.$("pack-rip-flash");
    setTimeout(() => {
      sound.playLegendReveal();
      if (this.vfx && packEl) this.vfx.packRipExplosion(packEl);
      if (flash) {
        flash.classList.remove("hidden", "flash-go");
        void flash.offsetWidth;
        flash.classList.add("flash-go");
        setTimeout(() => flash.classList.add("hidden"), 460);
      }
      if (packEl) packEl.classList.remove("pack-ripping");
      this.renderAll();

      const grid = this.$("pack-reveal-grid");
      grid.innerHTML = "";
      const doneBtn = this.$("btn-pack-done");
      doneBtn.disabled = false;
      doneBtn.textContent = t("packs.reveal_all");
      let revealed = 0;
      const slots = [];

      const revealSlot = (slot, eff, rarKey) => {
        if (slot.classList.contains("revealed")) return;
        slot.classList.add("revealed");
        if (rarKey === "ssr") {
          sound.playLegendReveal();
          if (eff.kind === "unit") {
            setTimeout(() => sound.playVoice(eff, "summon", { priority: true }), 350);
          }
          if (this.vfx) this.vfx.burstElement(slot, "legendary", 52);
          const mc = this.$("modal-pack");
          if (mc) {
            mc.classList.remove("modal-shake");
            void mc.offsetWidth;
            mc.classList.add("modal-shake");
          }
        } else if (rarKey === "sr") {
          sound.playPackFlip();
          if (this.vfx) this.vfx.burstElement(slot, "amethyst", 28);
        } else {
          sound.playPackFlip();
          if (this.vfx) this.vfx.burstElement(slot, "sapphire", rarKey === "spell" ? 26 : 16);
        }
        attachCardTilt(slot);
        revealed += 1;
        if (revealed >= res.results.length) {
          doneBtn.textContent = t("packs.continue");
          this.packRevealAll = null;
        }
      };

      res.results.forEach((item) => {
        const slot = document.createElement("div");
        const eff = cardState.getEffectiveCard(item.card.id);
        const rarKey = (eff.rarity || "R").toLowerCase();
        const tag = item.status === "new"
          ? t("packs.new_tag")
          : (item.status === "levelup" ? t("packs.level_tag", { lvl: item.newLevel }) : `+${item.bonusGold} ${ico("gold", "mini-ico")}`);
        slot.className = `flip-slot rar-${rarKey}`;
        slot.innerHTML = `
          <div class="reveal-beam"></div>
          <div class="flip-inner">
            <div class="flip-face flip-back"><img src="${resolveAsset(FRAMES_REL.BACK)}" alt=""></div>
            <div class="flip-face flip-front">
              ${this.buildCardHtml(eff)}
              <div class="reveal-tag">${tag}</div>
            </div>
          </div>
        `;
        slot.addEventListener("click", () => revealSlot(slot, eff, rarKey));
        grid.appendChild(slot);
        slots.push({ slot, eff, rarKey });
      });

      this.packRevealAll = () => {
        const pending = slots.filter(s => !s.slot.classList.contains("revealed"));
        if (pending.length === 0) return false;
        pending.forEach((s, idx) => setTimeout(() => revealSlot(s.slot, s.eff, s.rarKey), idx * 90));
        return true;
      };

      this.openModal("modal-pack");
      this.packOpening = false;
    }, 340);
  }

  async startDuel(arena) {
    if (this.duelLoading) return;
    this.duelLoading = true;
    try {
      this.activeArena = arena;
      this.prevPlayerHp = null;
      this.prevEnemyHp = null;
      this.prevTurnNum = null;
      this.prevHandCount = 0;
      if (this.vfx) this.vfx.pause();
      sound.playBgm("battle", 650, true);
      const duelScreen = this.$("duel-screen");
      duelScreen.classList.remove("hidden");
      this.$("enemy-cmd-avatar").src = resolveAsset(arena.commanderAvatar);
      this.$("enemy-cmd-name").textContent = arena.commanderName;
      this.$("enemy-hp-text").textContent = String(arena.commanderHp);
      this.$("duel-hint").classList.add("hidden");

      const loader = this.$("duel-loader");
      const loaderTxt = this.$("duel-loader-text");
      loader.classList.remove("hidden");
      loaderTxt.textContent = t("duel.loading_arena", { arena: tArenaName(arena) });

      const bundle = await preloadDuelAssets(arena, cardState.data.deck, arena.deck || [], (done, total) => {
        loaderTxt.textContent = t("duel.loading_cards", { done, total });
      });
      loader.classList.add("hidden");

      // Abort if user quit or hid duel screen during async preload
      if (duelScreen.classList.contains("hidden")) {
        if (this.vfx) this.vfx.resume();
        sound.playBgm("menu", 500, false);
        return;
      }

      this.engine.startDuel(arena, cardState.data.deck, bundle, {
        onBanner: (txt) => {
          const b = this.$("turn-banner");
          b.textContent = txt;
          b.classList.remove("hidden");
          clearTimeout(this.bannerTimer);
          this.bannerTimer = setTimeout(() => b.classList.add("hidden"), 1050);
        },
        onHint: (txt) => {
          const h = this.$("duel-hint");
          if (!txt) h.classList.add("hidden");
          else { h.textContent = txt; h.classList.remove("hidden"); }
        },
        onEnemyCmdTargetable: (flag) => this.$("enemy-cmd-zone").classList.toggle("targetable", !!flag),
        onState: (st) => this.updateDuelHud(st),
        onDuelEnd: (win, ar) => this.showResult(win, ar)
      });
    } finally {
      this.duelLoading = false;
    }
  }

  updateDuelHud(st) {
    const pulseOrb = (sel, cls) => {
      const orb = document.querySelector(sel);
      if (!orb) return;
      orb.classList.remove("hp-hit", "hp-heal");
      void orb.offsetWidth;
      orb.classList.add(cls);
    };
    if (this.prevEnemyHp !== null && st.enemyHp !== this.prevEnemyHp) {
      pulseOrb(".hp-orb.enemy", st.enemyHp < this.prevEnemyHp ? "hp-hit" : "hp-heal");
    }
    if (this.prevPlayerHp !== null && st.playerHp !== this.prevPlayerHp) {
      pulseOrb(".hp-orb.player", st.playerHp < this.prevPlayerHp ? "hp-hit" : "hp-heal");
    }
    this.prevEnemyHp = st.enemyHp;
    this.prevPlayerHp = st.playerHp;

    const newTurnRefill = this.prevTurnNum !== null && st.turnNum > this.prevTurnNum && st.turn === "player";
    this.prevTurnNum = st.turnNum;
    const drewCard = st.playerHand.length > this.prevHandCount;
    const oldHandCount = this.prevHandCount;
    this.prevHandCount = st.playerHand.length;

    this.$("enemy-hp-text").textContent = String(st.enemyHp);
    this.$("player-hp-text").textContent = String(st.playerHp);
    this.$("enemy-mana-text").textContent = `${st.enemyMana}/${st.enemyMaxMana}`;
    this.$("player-mana-text").textContent = `${st.playerMana}/${st.playerMaxMana}`;
    this.$("player-deck-left").textContent = String(st.playerDeckLeft);
    this.$("turn-badge").textContent = st.turn === "player" ? t("duel.turn_badge", { num: st.turnNum }) : t("duel.enemy_badge");
    this.$("enemy-hand-backs").innerHTML = `<span class="mini-back"></span>`.repeat(Math.min(5, st.enemyHandCount));

    const pips = this.$("mana-pips");
    let pHtml = "";
    for (let i = 0; i < st.playerMaxMana; i++) {
      pHtml += `<span class="mana-pip${i < st.playerMana ? " full" : ""}${newTurnRefill && i < st.playerMana ? " mana-refill" : ""}"></span>`;
    }
    pips.innerHTML = pHtml;

    const btn = this.$("btn-duel-action");
    btn.disabled = st.turn !== "player" || st.busy;
    if (st.turn !== "player") { btn.textContent = t("duel.wait"); btn.classList.remove("attack-ready"); }
    else if (st.hasReadyAttacker) { btn.innerHTML = `${ico("duel", "btn-inline-ico")} ${t("duel.attack_all")}`; btn.classList.add("attack-ready"); }
    else { btn.textContent = t("duel.end_turn"); btn.classList.remove("attack-ready"); }

    const synBar = this.$("duel-synergy-bar");
    if (synBar) {
      const s = st.synergies || { items: [], spellPower: 0 };
      const pills = [];
      if (st.cardsPlayedThisTurn >= 1) {
        pills.push(`<span class="syn-pill combo pulse">${ico("combo", "mini-ico")}${t("duel.combo_active")}</span>`);
      }
      if (s.spellPower > 0) {
        pills.push(`<span class="syn-pill sp">${ico("battlecry", "mini-ico")}${t("duel.spell_power", { val: s.spellPower })}</span>`);
      }
      for (const it of (s.items || [])) {
        pills.push(`<span class="syn-pill ${it.kind}" style="--syn-c:${it.color}"><img src="${resolveAsset(it.icon)}" alt="">${it.label}${it.kind !== "bond" ? ` ${it.count}` : ""}</span>`);
      }
      synBar.innerHTML = pills.join("");
      synBar.classList.toggle("hidden", pills.length === 0);
    }

    const dock = this.$("hand-dock");
    dock.innerHTML = "";
    const n = st.playerHand.length;
    st.playerHand.forEach((card, idx) => {
      const center = (n - 1) / 2;
      const offset = idx - center;
      const rot = offset * 4.2;
      const y = Math.abs(offset) * 4.2;
      const playable = st.turn === "player" && !st.busy && card.cost <= st.playerMana;
      const comboPrimed = playable && !!card.combo && st.cardsPlayedThisTurn >= 1;
      const selected = st.selectedHandIdx === idx;
      const isNew = drewCard && idx >= oldHandCount && oldHandCount > 0;
      const slot = document.createElement("div");
      slot.className = `hand-card-slot${playable ? " playable" : " unplayable"}${comboPrimed ? " combo-primed" : ""}${selected ? " selected" : ""}${isNew ? " deal-in" : ""}`;
      slot.style.setProperty("--fan-rot", `${rot}deg`);
      slot.style.setProperty("--fan-y", `${y}px`);
      slot.innerHTML = this.buildCardHtml(card, { comboPrimed });
      slot.addEventListener("click", () => this.engine.selectHandCard(idx));
      dock.appendChild(slot);
    });
  }

  showResult(win, arena) {
    this.$("res-kicker").textContent = tArenaName(arena).toUpperCase();
    this.$("res-title").textContent = win ? t("duel.victory") : t("duel.defeat");
    this.$("res-title").style.color = win ? "#fff0b8" : "#f87171";
    const crestImg = this.$("res-crest-img");
    if (crestImg) crestImg.src = resolveAsset(win ? ICONS_REL.victory : ICONS_REL.defeat);
    if (win) {
      const r = cardState.recordWin(arena);
      this.$("res-subtitle").textContent = arena.bossDefeat
        ? `"${arena.bossDefeat}"`
        : t("duel.victory_sub", { commander: arena.commanderName, arena: tArenaName(arena) });
      this.$("res-rewards").innerHTML = `<span class="reward-chip">${ico("gold", "mini-ico")} +${r.gold}</span><span class="reward-chip">${ico("crystal", "mini-ico")} +${r.crystals}</span><span class="reward-chip">${ico("medal", "mini-ico")} +${r.passXp} XP</span>`;
      if (r.leveledUp) this.toast(t("pass.level_up", { lvl: r.levelInfo.level }));
      this.renderAll();
    } else {
      const l = cardState.recordLoss();
      this.$("res-subtitle").textContent = t("duel.defeat_sub");
      this.$("res-rewards").innerHTML = `<span class="reward-chip">${ico("medal", "mini-ico")} +${l.passXp} XP</span>`;
      if (l.leveledUp) this.toast(t("pass.level_up", { lvl: l.levelInfo.level }));
      this.renderAll();
    }
    this.openModal("modal-result");
    if (this.vfx) this.vfx.startCelebration(win);
  }

  exitDuel() {
    this.engine.stopDuel();
    this.$("duel-screen").classList.add("hidden");
    sound.playBgm("menu", 750, false);
    if (this.vfx) this.vfx.resume();
    this.renderAll();
  }
}
