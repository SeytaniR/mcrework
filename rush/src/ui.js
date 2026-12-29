// Etheria Rush — Mobile Portrait UI Controller
import { HEROES_DB, HERO_MAP, ENEMIES_DB, CHAPTERS, CAMPAIGN_STAGES, ROLE_LABELS, generateTowerStage } from "./data.js";
import { gameState } from "./state.js";
import { sound } from "./audio.js";
import { preloadStageAssets } from "./assets.js";

export class GameUI {
  constructor(engine) {
    this.engine = engine;
    this.currentTab = "campaign";
    this.heroFilter = "all";
    this.selectedStage = null;
    this.selectedHeroId = null;
    this.activeBattleStage = null;
    this.ultCards = new Map(); // heroId -> DOM refs (diff updated, never rebuilt!)
    this.ultBannerTimer = null;
    this.waveBannerTimer = null;
    this.toastTimer = null;
  }

  init() {
    sound.setMuted(gameState.data.muted);
    this.bindEvents();
    this.renderAll();
    // Live AFK chest badge refresh
    setInterval(() => this.refreshAfkBadge(), 15000);
  }

  $(id) {
    return document.getElementById(id);
  }

  toast(msg) {
    const el = this.$("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
  }

  openModal(modalId) {
    this.$("modal-overlay").classList.remove("hidden");
    document.querySelectorAll("#modal-overlay .modal-card").forEach(c => c.classList.add("hidden"));
    this.$(modalId).classList.remove("hidden");
  }

  closeModals() {
    this.$("modal-overlay").classList.add("hidden");
    document.querySelectorAll("#modal-overlay .modal-card").forEach(c => c.classList.add("hidden"));
  }

  bindEvents() {
    // Unlock Web Audio on first touch/click
    document.addEventListener("pointerdown", () => sound.unlock(), { once: true });

    // Bottom tabs
    document.querySelectorAll("#bottom-nav .nav-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        sound.playClick();
        this.switchTab(btn.dataset.tab);
      });
    });

    // Quick edit squad
    this.$("btn-quick-squad").addEventListener("click", () => {
      sound.playClick();
      this.switchTab("heroes");
    });

    // Top bar actions
    this.$("btn-mute").addEventListener("click", () => {
      gameState.data.muted = !gameState.data.muted;
      sound.setMuted(gameState.data.muted);
      gameState.save();
      this.renderTopBar();
      this.$("btn-settings-mute").textContent = gameState.data.muted ? "Mudo" : "Ligado";
      sound.playClick();
    });
    this.$("btn-settings").addEventListener("click", () => {
      sound.playClick();
      this.$("btn-settings-mute").textContent = gameState.data.muted ? "Mudo" : "Ligado";
      this.openModal("modal-settings");
    });
    this.$("btn-settings-mute").addEventListener("click", () => {
      this.$("btn-mute").click();
    });
    this.$("btn-reset-save").addEventListener("click", () => {
      gameState.resetSave();
      this.closeModals();
      this.renderAll();
      this.toast("Progresso reiniciado!");
    });

    // Close modal buttons
    document.querySelectorAll("[data-close-modal]").forEach(btn => {
      btn.addEventListener("click", () => {
        sound.playClick();
        this.closeModals();
      });
    });

    // Hero filters
    document.querySelectorAll("#hero-filter-row .filter-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        sound.playClick();
        this.heroFilter = chip.dataset.filter;
        document.querySelectorAll("#hero-filter-row .filter-chip").forEach(c => c.classList.toggle("active", c === chip));
        this.renderHeroesTab();
      });
    });

    // AFK Chest
    this.$("btn-afk-chest").addEventListener("click", () => {
      sound.playClick();
      this.openAfkModal();
    });
    this.$("btn-claim-afk").addEventListener("click", () => {
      const res = gameState.claimAfkLoot();
      if (!res.ok) {
        this.toast("Aguarde mais um pouco para coletar.");
        return;
      }
      sound.playCoin();
      this.closeModals();
      this.renderAll();
      this.toast(`+${res.loot.gold} 🪙 · +${res.loot.xp} 🧪 · +${res.loot.crystals} 💎`);
    });

    // Summon buttons
    this.$("btn-summon-1").addEventListener("click", () => this.doSummon(1));
    this.$("btn-summon-5").addEventListener("click", () => this.doSummon(5));

    // Tower fight button
    this.$("btn-tower-fight").addEventListener("click", () => {
      sound.playClick();
      const stage = generateTowerStage(gameState.data.towerFloor);
      this.openPreBattle(stage);
    });

    // Launch Battle button
    this.$("btn-launch-battle").addEventListener("click", () => {
      sound.playClick();
      if (!this.selectedStage) return;
      this.closeModals();
      this.launchBattle(this.selectedStage);
    });

    // Hero Detail buttons
    this.$("btn-hd-squad").addEventListener("click", () => {
      if (!this.selectedHeroId) return;
      const res = gameState.toggleSquadHero(this.selectedHeroId);
      if (!res.ok) this.toast(res.reason);
      else sound.playClick();
      this.openHeroDetail(this.selectedHeroId);
      this.renderAll();
    });
    this.$("btn-hd-level").addEventListener("click", () => {
      if (!this.selectedHeroId) return;
      if (!gameState.levelUpHero(this.selectedHeroId)) {
        this.toast("Ouro ou XP insuficiente!");
        return;
      }
      sound.playCoin();
      this.openHeroDetail(this.selectedHeroId);
      this.renderAll();
    });
    this.$("btn-hd-star").addEventListener("click", () => {
      if (!this.selectedHeroId) return;
      if (!gameState.promoteHeroStar(this.selectedHeroId)) {
        this.toast("Fragmentos insuficientes!");
        return;
      }
      sound.playSummon();
      this.openHeroDetail(this.selectedHeroId);
      this.renderAll();
      this.toast("Herói despertado! ⭐");
    });

    // Battle HUD controls
    this.$("btn-battle-speed").addEventListener("click", () => {
      sound.playClick();
      gameState.data.speed = gameState.data.speed === 2 ? 1 : 2;
      gameState.save();
      this.engine.setSpeed(gameState.data.speed);
      this.syncBattleControlButtons();
    });
    this.$("btn-battle-auto").addEventListener("click", () => {
      sound.playClick();
      gameState.data.autoUlt = !gameState.data.autoUlt;
      gameState.save();
      this.engine.setAutoUlt(gameState.data.autoUlt);
      this.syncBattleControlButtons();
    });
    this.$("btn-battle-pause").addEventListener("click", () => {
      sound.playClick();
      this.engine.setPaused(true);
      this.openModal("modal-pause");
    });
    this.$("btn-pause-resume").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      this.engine.setPaused(false);
    });
    this.$("btn-pause-restart").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      if (this.activeBattleStage) this.launchBattle(this.activeBattleStage);
    });
    this.$("btn-pause-quit").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      this.exitBattle();
    });

    // Result buttons
    this.$("btn-res-lobby").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      this.exitBattle();
    });
    this.$("btn-res-retry").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      if (this.activeBattleStage) this.launchBattle(this.activeBattleStage);
    });
    this.$("btn-res-next").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      if (!this.activeBattleStage) {
        this.exitBattle();
        return;
      }
      if (this.activeBattleStage.isTower) {
        this.launchBattle(generateTowerStage(gameState.data.towerFloor));
      } else {
        const idx = CAMPAIGN_STAGES.findIndex(s => s.id === this.activeBattleStage.id);
        const next = CAMPAIGN_STAGES[idx + 1];
        if (next) this.launchBattle(next);
        else this.exitBattle();
      }
    });
  }

  switchTab(tab) {
    this.currentTab = tab;
    document.querySelectorAll("#bottom-nav .nav-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".tab-view").forEach(v => v.classList.toggle("active", v.id === `view-${tab}`));
    if (tab === "campaign") this.renderCampaignTab();
    if (tab === "heroes") this.renderHeroesTab();
    if (tab === "summon") this.renderSummonTab();
    if (tab === "tower") this.renderTowerTab();
  }

  renderAll() {
    this.renderTopBar();
    this.renderCampaignTab();
    this.renderHeroesTab();
    this.renderSummonTab();
    this.renderTowerTab();
    this.refreshAfkBadge();
    this.$("nav-summon-dot").classList.toggle("hidden", !gameState.data.freeSummonAvailable);
    this.$("nav-heroes-dot").classList.toggle("hidden", !gameState.anyHeroUpgradeReady());
  }

  renderTopBar() {
    this.$("res-power").textContent = gameState.formatNum(gameState.getSquadPower());
    this.$("res-gold").textContent = gameState.formatNum(gameState.data.gold);
    this.$("res-crystals").textContent = gameState.formatNum(gameState.data.crystals);
    this.$("res-xp").textContent = gameState.formatNum(gameState.data.xp);
    this.$("btn-mute").textContent = gameState.data.muted ? "🔇" : "🔊";
  }

  refreshAfkBadge() {
    const loot = gameState.getAfkLoot();
    this.$("afk-badge").classList.toggle("hidden", loot.gold < 10);
  }

  renderCampaignTab() {
    // Squad strip
    const squad = gameState.data.squad;
    this.$("squad-count").textContent = String(squad.length);
    const strip = this.$("lobby-squad-strip");
    strip.innerHTML = "";
    for (let i = 0; i < 5; i++) {
      const id = squad[i];
      const div = document.createElement("div");
      if (id) {
        const def = HERO_MAP[id];
        const st = gameState.getHeroStats(id);
        div.className = `mini-slot r-${def.rarity}`;
        div.innerHTML = `<img src="${def.portrait}" alt="${def.name}"><span class="slot-lvl">Lv${st.level}</span>`;
        div.addEventListener("click", () => {
          sound.playClick();
          this.openHeroDetail(id);
        });
      } else {
        div.className = "mini-slot empty";
        div.textContent = "+";
        div.addEventListener("click", () => {
          sound.playClick();
          this.switchTab(Object.values(gameState.data.heroes).filter(h => h.owned).length >= 5 ? "heroes" : "summon");
        });
      }
      strip.appendChild(div);
    }

    // Chapter list
    const list = this.$("chapter-list");
    list.innerHTML = "";
    const maxUnlocked = gameState.data.campaignProgress;

    CHAPTERS.forEach(ch => {
      const stages = CAMPAIGN_STAGES.filter(s => s.chapter === ch.id);
      const earned = stages.reduce((sum, s) => sum + (gameState.data.stageStars[s.id] || 0), 0);
      const block = document.createElement("div");
      block.className = "chapter-block";
      block.innerHTML = `
        <div class="chapter-header">
          <div class="chapter-title"><span class="chapter-tag">${ch.badge}</span> ${ch.name}</div>
          <div class="chapter-stars">⭐ ${earned}/${stages.length * 3}</div>
        </div>
      `;

      stages.forEach(st => {
        const idx = CAMPAIGN_STAGES.indexOf(st);
        const unlocked = idx <= maxUnlocked;
        const stars = gameState.data.stageStars[st.id] || 0;
        const leadEnemyId = st.waves[st.waves.length - 1][0];
        const leadEnemy = ENEMIES_DB[leadEnemyId];
        const card = document.createElement("div");
        card.className = `stage-card${st.isBoss ? " boss" : ""}${unlocked ? "" : " locked"}`;
        const starStr = "★".repeat(stars) + "☆".repeat(3 - stars);
        card.innerHTML = `
          <div class="stage-thumb" style="background-image:url('${st.mapBg}')">
            <img src="${leadEnemy ? leadEnemy.thumb : ""}" alt="">
            <span class="stage-code">${st.id}</span>
          </div>
          <div class="stage-info">
            <div class="stage-name">${st.isBoss ? "👑 " : ""}${st.name}</div>
            <div class="stage-meta">
              <span>⚔️ ${gameState.formatNum(st.recPower)}</span>
              <span>🪙 ${st.rewards.gold}</span>
              <span>💎 ${st.rewards.crystals}</span>
            </div>
          </div>
          <div class="stage-right">
            <div class="stage-stars" style="color:${stars > 0 ? "#f5c542" : "#475569"}">${starStr}</div>
            <div class="stage-go">${unlocked ? "LUTAR" : "🔒"}</div>
          </div>
        `;
        card.addEventListener("click", () => {
          if (!unlocked) {
            this.toast("Vença a fase anterior primeiro!");
            return;
          }
          sound.playClick();
          this.openPreBattle(st);
        });
        block.appendChild(card);
      });
      list.appendChild(block);
    });
  }

  renderHeroesTab() {
    const ownedCount = HEROES_DB.filter(h => gameState.getHeroProgress(h.id).owned).length;
    this.$("heroes-owned-count").textContent = String(ownedCount);

    const grid = this.$("hero-grid");
    grid.innerHTML = "";
    let list = [...HEROES_DB];
    if (this.heroFilter === "front") list = list.filter(h => h.line === "front");
    if (this.heroFilter === "back") list = list.filter(h => h.line === "back");
    if (this.heroFilter === "squad") list = list.filter(h => gameState.data.squad.includes(h.id));

    // Owned first, then SSR > SR > R
    const rOrder = { SSR: 0, SR: 1, R: 2 };
    list.sort((a, b) => {
      const oa = gameState.getHeroProgress(a.id).owned ? 0 : 1;
      const ob = gameState.getHeroProgress(b.id).owned ? 0 : 1;
      if (oa !== ob) return oa - ob;
      return rOrder[a.rarity] - rOrder[b.rarity];
    });

    list.forEach(def => {
      const prog = gameState.getHeroProgress(def.id);
      const st = gameState.getHeroStats(def.id);
      const inSquad = gameState.data.squad.includes(def.id);
      const req = gameState.getStarShardReq(def.id);
      const pct = req > 0 ? Math.min(100, Math.round((prog.shards / req) * 100)) : 100;

      const card = document.createElement("div");
      card.className = `hero-card r-${def.rarity}${prog.owned ? "" : " locked"}`;
      card.innerHTML = `
        <div class="hc-art">
          <img class="portrait" src="${def.portrait}" alt="${def.name}">
          <span class="hc-rarity">${def.rarity}</span>
          ${inSquad ? `<span class="hc-in-squad">NO TIME</span>` : ""}
          ${prog.owned ? `<span class="hc-lvl-badge">Lv.${st.level}</span>` : `<span class="hc-lvl-badge">🔒 Invocar</span>`}
        </div>
        <div class="hc-body">
          <div class="hc-name">${def.name}</div>
          <div class="hc-meta">
            <span>${ROLE_LABELS[def.role]} · ${def.line === "front" ? "Frente" : "Fundo"}</span>
            <span>${"⭐".repeat(Math.min(5, st.stars))}</span>
          </div>
          <div class="hc-shard-bar"><div class="hc-shard-fill" style="width:${pct}%"></div></div>
          <div class="hc-shard-txt">
            <span>${prog.owned ? `⚔️ ${gameState.formatNum(st.power)}` : "Não obtido"}</span>
            <span>${req > 0 ? `${prog.shards}/${req}` : "MÁX"}</span>
          </div>
        </div>
      `;
      card.addEventListener("click", () => {
        sound.playClick();
        if (!prog.owned) {
          this.switchTab("summon");
          this.toast(`Convoque ${def.name} na Taverna!`);
          return;
        }
        this.openHeroDetail(def.id);
      });
      grid.appendChild(card);
    });
  }

  renderSummonTab() {
    const featured = this.$("summon-featured-row");
    featured.innerHTML = "";
    ["guerreira", "assassina", "atirador", "necromante"].forEach(id => {
      const h = HERO_MAP[id];
      const div = document.createElement("div");
      div.className = "sf-card";
      div.innerHTML = `<img src="${h.portrait}" alt="${h.name}"><span>SSR · ${h.name}</span>`;
      featured.appendChild(div);
    });
    this.$("summon-1-cost").textContent = gameState.data.freeSummonAvailable ? "🎁 GRÁTIS" : "💎 150";
  }

  renderTowerTab() {
    const floor = gameState.data.towerFloor;
    const preview = generateTowerStage(floor);
    this.$("tower-floor-title").textContent = `Andar ${floor}`;
    this.$("tower-btn-floor").textContent = String(floor);
    this.$("tower-best-num").textContent = String(gameState.data.towerBest);
    this.$("tower-rewards-preview").innerHTML = `
      <span class="reward-chip">🪙 ${preview.rewards.gold}</span>
      <span class="reward-chip">🧪 ${preview.rewards.xp}</span>
      <span class="reward-chip">💎 ${preview.rewards.crystals}</span>
    `;
    const unique = [...new Set(preview.waves.flat())];
    this.$("tower-preview-waves").innerHTML = `
      <div class="pb-section-label" style="margin-top:0">Inimigos do Andar ${floor} · Poder rec. ${gameState.formatNum(preview.recPower)}</div>
      <div class="pb-enemies-row">
        ${unique.map(eid => {
          const e = ENEMIES_DB[eid];
          return `<div class="pb-enemy-chip${e.boss ? " boss" : ""}"><img src="${e.thumb}" alt=""><span>${e.boss ? "👑 " : ""}${e.name}</span></div>`;
        }).join("")}
      </div>
    `;
  }

  openAfkModal() {
    const loot = gameState.getAfkLoot();
    const hrs = Math.floor(loot.mins / 60);
    const remM = loot.mins % 60;
    this.$("afk-elapsed").textContent = hrs > 0 ? `${hrs}h ${remM}m` : `${remM}m`;
    this.$("afk-gold").textContent = String(loot.gold);
    this.$("afk-xp").textContent = String(loot.xp);
    this.$("afk-crystals").textContent = String(loot.crystals);
    this.$("btn-claim-afk").disabled = loot.gold <= 0 && loot.xp <= 0 && loot.crystals <= 0;
    this.openModal("modal-afk");
  }

  doSummon(count) {
    const res = gameState.performSummon(count);
    if (!res.ok) {
      this.toast(res.reason);
      return;
    }
    sound.playSummon();
    const grid = this.$("summon-results-grid");
    grid.innerHTML = "";
    res.results.forEach((r, i) => {
      const card = document.createElement("div");
      card.className = `sr-card r-${r.hero.rarity}`;
      card.style.animationDelay = `${i * 75}ms`;
      card.innerHTML = `
        <img src="${r.hero.portrait}" alt="${r.hero.name}">
        <div class="sr-info">
          <div class="sr-name">${r.hero.rarity} · ${r.hero.name}</div>
          <div class="sr-tag">${r.isNew ? "✨ NOVO!" : `+${r.shardsAdded} Frag.`}</div>
        </div>
      `;
      grid.appendChild(card);
    });
    this.renderAll();
    this.openModal("modal-summon");
  }

  openPreBattle(stage) {
    this.selectedStage = stage;
    this.$("pb-kicker").textContent = stage.isTower ? "TORRE INFINITA" : (stage.isBoss ? "FASE DE CHEFE" : "CAMPANHA");
    this.$("pb-title").textContent = stage.isTower ? stage.name : `${stage.id} · ${stage.name}`;
    this.$("pb-your-power").textContent = gameState.formatNum(gameState.getSquadPower());
    this.$("pb-rec-power").textContent = gameState.formatNum(stage.recPower);

    const uniqueEnemies = [...new Set(stage.waves.flat())];
    this.$("pb-enemies").innerHTML = uniqueEnemies.map(eid => {
      const e = ENEMIES_DB[eid];
      return `<div class="pb-enemy-chip${e.boss ? " boss" : ""}"><img src="${e.thumb}" alt=""><span>${e.boss ? "👑 " : ""}${e.name}</span></div>`;
    }).join("");

    this.renderPreBattleSquadPicker();

    this.$("pb-rewards").innerHTML = `
      <span class="reward-chip">🪙 ${stage.rewards.gold}</span>
      <span class="reward-chip">🧪 ${stage.rewards.xp}</span>
      <span class="reward-chip">💎 ${stage.rewards.crystals}</span>
    `;
    this.openModal("modal-prebattle");
  }

  renderPreBattleSquadPicker() {
    const picker = this.$("pb-squad-picker");
    picker.innerHTML = "";
    const owned = HEROES_DB.filter(h => gameState.getHeroProgress(h.id).owned);
    owned.forEach(def => {
      const sel = gameState.data.squad.includes(def.id);
      const div = document.createElement("div");
      div.className = `pick-hero${sel ? " selected" : ""}`;
      div.innerHTML = `<img src="${def.portrait}" alt="${def.name}"><span>${def.name}</span>`;
      div.addEventListener("click", () => {
        const res = gameState.toggleSquadHero(def.id);
        if (!res.ok) this.toast(res.reason);
        else sound.playClick();
        this.$("pb-your-power").textContent = gameState.formatNum(gameState.getSquadPower());
        this.renderPreBattleSquadPicker();
        this.renderTopBar();
      });
      picker.appendChild(div);
    });
  }

  openHeroDetail(heroId) {
    this.selectedHeroId = heroId;
    const def = HERO_MAP[heroId];
    const st = gameState.getHeroStats(heroId);
    const req = gameState.getStarShardReq(heroId);
    const cost = gameState.getLevelUpCost(heroId);
    const inSquad = gameState.data.squad.includes(heroId);

    this.$("hd-portrait").src = def.portrait;
    const rEl = this.$("hd-rarity");
    rEl.textContent = def.rarity;
    rEl.className = `rarity-tag r-${def.rarity}`;
    this.$("hd-line").textContent = def.line === "front" ? "Frente" : "Fundo";
    this.$("hd-role").textContent = ROLE_LABELS[def.role];
    this.$("hd-name").textContent = `${def.name} — ${def.title}`;
    this.$("hd-stars").textContent = "⭐".repeat(st.stars) + "☆".repeat(Math.max(0, 5 - st.stars));
    this.$("hd-lvl").textContent = String(st.level);
    this.$("hd-pwr").textContent = gameState.formatNum(st.power);
    this.$("hd-hp").textContent = gameState.formatNum(st.hp);
    this.$("hd-atk").textContent = String(st.atk);
    this.$("hd-def").textContent = String(st.def);
    this.$("hd-shards").textContent = req > 0 ? `${st.shards}/${req}` : "MÁX";
    this.$("hd-ult-icon").src = def.ult.icon;
    this.$("hd-ult-title").textContent = def.ult.name;
    this.$("hd-ult-desc").textContent = def.ult.desc;

    this.$("btn-hd-squad").textContent = inSquad ? "Remover" : "Escalar";
    const lvlBtn = this.$("btn-hd-level");
    lvlBtn.textContent = `Nv+ (${cost.gold}🪙 / ${cost.xp}🧪)`;
    lvlBtn.disabled = !gameState.canLevelUp(heroId);

    const starBtn = this.$("btn-hd-star");
    starBtn.textContent = req > 0 ? `★ (${st.shards}/${req})` : "★ MÁX";
    starBtn.disabled = !gameState.canPromoteStar(heroId);

    this.openModal("modal-hero");
  }

  syncBattleControlButtons() {
    this.$("btn-battle-speed").textContent = `${gameState.data.speed}×`;
    this.$("btn-battle-speed").classList.toggle("active", gameState.data.speed === 2);
    this.$("btn-battle-auto").classList.toggle("active", !!gameState.data.autoUlt);
    this.$("ult-hint-text").textContent = gameState.data.autoUlt
      ? "AUTO ativo — Supremas disparam automaticamente!"
      : "Toque no retrato dourado para soltar a Suprema!";
  }

  buildUltDock(squadIds) {
    const dock = this.$("ult-dock");
    dock.innerHTML = "";
    this.ultCards.clear();

    for (let i = 0; i < 5; i++) {
      const id = squadIds[i];
      if (!id) {
        const empty = document.createElement("div");
        empty.className = "ult-card empty";
        empty.textContent = "·";
        dock.appendChild(empty);
        continue;
      }
      const def = HERO_MAP[id];
      const card = document.createElement("button");
      card.type = "button";
      card.className = "ult-card";
      card.innerHTML = `
        <div class="uc-pic-wrap">
          <img class="uc-portrait" src="${def.portrait}" alt="${def.name}">
          <div class="uc-ready-tag">SUPREMA</div>
        </div>
        <div class="uc-bar"><div class="uc-hp-fill"></div></div>
        <div class="uc-bar"><div class="uc-en-fill"></div></div>
      `;
      card.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        sound.unlock();
        const fired = this.engine.triggerHeroUltimate(id);
        if (!fired) sound.playClick();
      });
      dock.appendChild(card);
      this.ultCards.set(id, {
        card,
        hpFill: card.querySelector(".uc-hp-fill"),
        enFill: card.querySelector(".uc-en-fill")
      });
    }
  }

  async launchBattle(stage) {
    this.activeBattleStage = stage;
    const squadIds = [...gameState.data.squad];
    this.$("battle-screen").classList.remove("hidden");
    this.$("bh-stage-name").textContent = stage.isTower ? stage.name : `${stage.id} · ${stage.name}`;
    this.$("bh-wave-text").textContent = `Onda 1/${stage.waves.length}`;
    this.$("bh-timer-text").textContent = "01:30";
    this.$("boss-bar-wrap").classList.add("hidden");
    this.$("ult-banner").classList.add("hidden");
    this.syncBattleControlButtons();
    this.buildUltDock(squadIds);

    const loader = this.$("battle-loader");
    const loaderText = this.$("battle-loader-text");
    loader.classList.remove("hidden");
    loaderText.textContent = "Carregando arena e heróis...";

    const assets = await preloadStageAssets(stage, squadIds, (done, total) => {
      loaderText.textContent = `Carregando sprites (${done}/${total})...`;
    });

    loader.classList.add("hidden");

    this.engine.startBattle(stage, squadIds, assets, {
      onWave: (wave, total) => {
        this.$("bh-wave-text").textContent = `Onda ${wave}/${total}`;
        const wb = this.$("wave-banner");
        wb.textContent = wave === total && stage.isBoss ? `⚠️ ONDA FINAL · CHEFE!` : `ONDA ${wave}/${total}`;
        wb.classList.remove("hidden");
        clearTimeout(this.waveBannerTimer);
        this.waveBannerTimer = setTimeout(() => wb.classList.add("hidden"), 1150);
      },
      onUltBanner: (heroDef) => {
        const b = this.$("ult-banner");
        this.$("ult-banner-portrait").src = heroDef.portrait;
        this.$("ult-banner-hero").textContent = heroDef.name;
        this.$("ult-banner-skill").textContent = heroDef.ult.name;
        b.classList.remove("hidden");
        clearTimeout(this.ultBannerTimer);
        this.ultBannerTimer = setTimeout(() => b.classList.add("hidden"), 950);
      },
      onHudUpdate: (hud) => this.updateBattleHud(hud),
      onBattleEnd: (res) => this.showBattleResult(res)
    });
  }

  updateBattleHud(hud) {
    const mins = String(Math.floor(hud.timer / 60)).padStart(2, "0");
    const secs = String(hud.timer % 60).padStart(2, "0");
    this.$("bh-timer-text").textContent = `${mins}:${secs}`;
    this.$("bh-wave-text").textContent = `Onda ${hud.wave}/${hud.totalWaves}`;

    // Diff-update 5 hero cards (never rebuild DOM!)
    for (const h of hud.heroes) {
      const ref = this.ultCards.get(h.id);
      if (!ref) continue;
      const hpPct = Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100));
      const enPct = Math.max(0, Math.min(100, (h.energy / h.maxEnergy) * 100));
      ref.hpFill.style.width = `${hpPct}%`;
      ref.enFill.style.width = `${enPct}%`;
      ref.card.classList.toggle("dead", h.dead);
      ref.card.classList.toggle("ult-ready", !h.dead && h.energy >= h.maxEnergy);
    }

    // Boss bar
    const bw = this.$("boss-bar-wrap");
    if (hud.boss) {
      bw.classList.remove("hidden");
      const bpct = Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100));
      const epct = Math.max(0, Math.min(100, (hud.boss.energy / hud.boss.maxEnergy) * 100));
      this.$("boss-name-text").textContent = hud.boss.name;
      this.$("boss-hp-pct").textContent = `${Math.ceil(bpct)}%`;
      this.$("boss-hp-fill").style.width = `${bpct}%`;
      this.$("boss-energy-fill").style.width = `${epct}%`;
    } else {
      bw.classList.add("hidden");
    }
  }

  showBattleResult(res) {
    let reward = null;
    if (res.victory) {
      reward = res.stage.isTower
        ? gameState.recordTowerVictory(res.stage)
        : gameState.recordStageVictory(res.stage, res.stars);
      this.renderAll();
    }

    this.$("res-kicker").textContent = res.stage.isTower ? res.stage.name : `FASE ${res.stage.id}`;
    this.$("res-title").textContent = res.victory ? "VITÓRIA!" : (res.reason === "timeout" ? "TEMPO ESGOTADO" : "DERROTA");
    this.$("res-title").style.color = res.victory ? "#f5c542" : "#f87171";
    this.$("res-stars").textContent = res.victory
      ? "⭐".repeat(res.stars) + "☆".repeat(3 - res.stars)
      : "💀";

    if (reward) {
      const shardChip = reward.shardHeroId
        ? `<span class="reward-chip">🧩 +${reward.shardQty} ${HERO_MAP[reward.shardHeroId].name}</span>`
        : "";
      this.$("res-rewards").innerHTML = `
        <span class="reward-chip">🪙 +${reward.gold}</span>
        <span class="reward-chip">🧪 +${reward.xp}</span>
        <span class="reward-chip">💎 +${reward.crystals}</span>
        ${shardChip}
      `;
    } else {
      this.$("res-rewards").innerHTML = `<span class="muted-txt">Evolua seus heróis ou invoque reforços para vencer!</span>`;
    }

    const maxDmg = Math.max(1, ...res.stats.map(s => s.dmg));
    const maxHeal = Math.max(1, ...res.stats.map(s => s.heal));
    this.$("res-meter").innerHTML = res.stats.map(s => `
      <div class="meter-row">
        <img src="${s.portrait}" alt="${s.name}">
        <div class="meter-bars">
          <div class="meter-name"><span>${s.name}</span><span>⚔️ ${gameState.formatNum(s.dmg)}${s.heal > 0 ? ` · 💚 ${gameState.formatNum(s.heal)}` : ""}</span></div>
          <div class="meter-track"><div class="meter-fill-dmg" style="width:${Math.round((s.dmg / maxDmg) * 100)}%"></div></div>
          ${s.heal > 0 ? `<div class="meter-track" style="margin-top:2px;height:4px"><div class="meter-fill-heal" style="width:${Math.round((s.heal / maxHeal) * 100)}%"></div></div>` : ""}
        </div>
      </div>
    `).join("");

    const nextBtn = this.$("btn-res-next");
    if (res.victory) {
      if (res.stage.isTower) {
        nextBtn.classList.remove("hidden");
        nextBtn.textContent = `Andar ${gameState.data.towerFloor} ➔`;
      } else {
        const idx = CAMPAIGN_STAGES.findIndex(s => s.id === res.stage.id);
        const hasNext = idx >= 0 && idx + 1 < CAMPAIGN_STAGES.length;
        nextBtn.classList.toggle("hidden", !hasNext);
        nextBtn.textContent = "Próxima ➔";
      }
    } else {
      nextBtn.classList.add("hidden");
    }

    this.openModal("modal-result");
  }

  exitBattle() {
    this.engine.stopBattle();
    this.$("battle-screen").classList.add("hidden");
    this.renderAll();
  }
}
