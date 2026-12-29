// Etheria Cards — Mobile Vertical TCG UI Controller
import { ARENAS_DB, CARDS_DB, CARD_MAP, FRAMES, KW_LABELS } from "./data.js";
import { cardState } from "./state.js";
import { sound } from "./audio.js";
import { preloadDuelAssets } from "./assets.js";

export class CardsUI {
  constructor(engine) {
    this.engine = engine;
    this.currentTab = "duel";
    this.deckFilter = "all";
    this.activeArena = null;
    this.inspectedCardId = null;
    this.bannerTimer = null;
    this.toastTimer = null;
  }

  $(id) {
    return document.getElementById(id);
  }

  init() {
    sound.setMuted(cardState.data.muted);
    this.bindEvents();
    this.renderAll();
  }

  toast(msg) {
    const el = this.$("toast");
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
  }

  buildCardHtml(card, opts = {}) {
    const frameSrc = FRAMES[card.rarity] || FRAMES.R;
    const kwIcons = card.kind === "spell"
      ? "MAGIA"
      : (card.keywords || []).map(k => (k === "taunt" ? "🛡️" : k === "rush" ? "⚡" : k === "ranged" ? "🏹" : "✨")).join(" ");
    const statsHtml = card.kind === "unit"
      ? `<div class="tcg-atk">${card.atk}</div><div class="tcg-hp">${card.hp}</div>`
      : "";
    const topBadge = opts.inDeck
      ? `<span class="tcg-badge-top">DECK</span>`
      : (opts.level && opts.level > 1 ? `<span class="tcg-lvl-badge">Nv${opts.level}</span>` : "");

    return `
      <div class="tcg-card${opts.locked ? " locked" : ""}">
        <div class="tcg-art-clip">
          <img class="${card.isCreatureArt ? "creature-art" : ""}" src="${card.art}" alt="${card.name}">
        </div>
        <img class="tcg-frame" src="${frameSrc}" alt="">
        <div class="tcg-mana">${card.cost}</div>
        ${topBadge}
        <div class="tcg-nameplate">
          <div class="tcg-name">${card.name}</div>
          <div class="tcg-kw">${kwIcons}</div>
        </div>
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

    this.$("btn-mute").addEventListener("click", () => {
      cardState.data.muted = !cardState.data.muted;
      sound.setMuted(cardState.data.muted);
      cardState.save();
      this.renderTopBar();
      this.$("btn-settings-mute").textContent = cardState.data.muted ? "Mudo" : "Ligado";
      sound.playClick();
    });
    this.$("btn-settings").addEventListener("click", () => {
      sound.playClick();
      this.$("btn-settings-mute").textContent = cardState.data.muted ? "Mudo" : "Ligado";
      this.openModal("modal-settings");
    });
    this.$("btn-settings-mute").addEventListener("click", () => this.$("btn-mute").click());
    this.$("btn-reset-save").addEventListener("click", () => {
      cardState.resetSave();
      this.closeModals();
      this.renderAll();
      this.toast("Coleção reiniciada!");
    });

    document.querySelectorAll("[data-close-modal]").forEach(b => {
      b.addEventListener("click", () => {
        sound.playClick();
        this.closeModals();
      });
    });

    document.querySelectorAll("#deck-filter-row .filter-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        sound.playClick();
        this.deckFilter = chip.dataset.filter;
        document.querySelectorAll("#deck-filter-row .filter-chip").forEach(c => c.classList.toggle("active", c === chip));
        this.renderDeckTab();
      });
    });

    this.$("btn-ci-toggle").addEventListener("click", () => {
      if (!this.inspectedCardId) return;
      const res = cardState.toggleDeckCard(this.inspectedCardId);
      if (!res.ok) this.toast(res.reason);
      else {
        sound.playClick();
        this.toast(res.action === "added" ? "Adicionada ao baralho!" : "Removida do baralho.");
      }
      this.openCardInspector(this.inspectedCardId);
      this.renderAll();
    });

    // Booster packs
    this.$("btn-open-pack").addEventListener("click", () => this.openPackFlow());
    this.$("pack-visual-btn").addEventListener("click", () => this.openPackFlow());
    this.$("btn-pack-done").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
    });

    // Duel controls
    this.$("enemy-cmd-zone").addEventListener("click", () => this.engine.onEnemyCommanderTap());
    this.$("btn-duel-action").addEventListener("click", () => this.engine.triggerAttackAllOrEndTurn());
    this.$("btn-duel-menu").addEventListener("click", () => {
      sound.playClick();
      this.openModal("modal-duel-menu");
    });
    this.$("btn-duel-resume").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
    });
    this.$("btn-duel-quit").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      this.exitDuel();
    });
    this.$("btn-res-lobby").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      this.exitDuel();
    });
    this.$("btn-res-retry").addEventListener("click", () => {
      sound.playClick();
      this.closeModals();
      if (this.activeArena) this.startDuel(this.activeArena);
    });
  }

  switchTab(tab) {
    this.currentTab = tab;
    document.querySelectorAll("#bottom-nav .nav-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".tab-view").forEach(v => v.classList.toggle("active", v.id === `view-${tab}`));
    if (tab === "duel") this.renderDuelTab();
    if (tab === "deck") this.renderDeckTab();
    if (tab === "packs") this.renderPacksTab();
  }

  renderAll() {
    this.renderTopBar();
    this.renderDuelTab();
    this.renderDeckTab();
    this.renderPacksTab();
    this.$("nav-packs-dot").classList.toggle("hidden", !cardState.data.freePackAvailable);
  }

  renderTopBar() {
    this.$("res-gold").textContent = String(cardState.data.gold);
    this.$("res-crystals").textContent = String(cardState.data.crystals);
    this.$("btn-mute").textContent = cardState.data.muted ? "🔇" : "🔊";
  }

  renderDuelTab() {
    this.$("lobby-deck-count").textContent = String(cardState.data.deck.length);
    const list = this.$("arena-list");
    list.innerHTML = "";
    ARENAS_DB.forEach(arena => {
      const wins = cardState.data.wins[arena.id] || 0;
      const card = document.createElement("div");
      card.className = `arena-card${wins > 0 ? " cleared" : ""}`;
      card.innerHTML = `
        <img class="arena-bg" src="${arena.image}" alt="${arena.name}">
        <div class="arena-card-content">
          <img class="arena-boss-thumb" src="${arena.commanderAvatar}" alt="${arena.commanderName}">
          <div class="arena-info">
            <span class="arena-tag">${wins > 0 ? `✓ ${wins} VITÓRIA${wins > 1 ? "S" : ""}` : arena.difficulty.toUpperCase()}</span>
            <div class="arena-name">${arena.name}</div>
            <div class="arena-meta">
              <span>👑 ${arena.commanderName} (${arena.commanderHp} HP)</span>
              <span>🪙 ${arena.rewards.gold} · 💎 ${arena.rewards.crystals}</span>
            </div>
          </div>
          <div class="arena-play-btn">DUELAR</div>
        </div>
      `;
      card.addEventListener("click", () => {
        sound.playClick();
        this.startDuel(arena);
      });
      list.appendChild(card);
    });
  }

  renderDeckTab() {
    this.$("deck-count-num").textContent = String(cardState.data.deck.length);
    const grid = this.$("deck-grid");
    grid.innerHTML = "";

    let list = [...CARDS_DB];
    if (this.deckFilter === "deck") list = list.filter(c => cardState.data.deck.includes(c.id));
    if (this.deckFilter === "unit") list = list.filter(c => c.kind === "unit");
    if (this.deckFilter === "spell") list = list.filter(c => c.kind === "spell");

    list.sort((a, b) => {
      const oa = cardState.getCardProgress(a.id).owned ? 0 : 1;
      const ob = cardState.getCardProgress(b.id).owned ? 0 : 1;
      if (oa !== ob) return oa - ob;
      return a.cost - b.cost;
    });

    list.forEach(def => {
      const prog = cardState.getCardProgress(def.id);
      const eff = cardState.getEffectiveCard(def.id);
      const inDeck = cardState.data.deck.includes(def.id);
      const wrap = document.createElement("div");
      wrap.className = `deck-card-wrap${inDeck ? " in-deck" : ""}`;
      wrap.innerHTML = this.buildCardHtml(eff, { inDeck, locked: !prog.owned, level: prog.level });
      wrap.addEventListener("click", () => {
        sound.playClick();
        this.openCardInspector(def.id);
      });
      grid.appendChild(wrap);
    });
  }

  openCardInspector(cardId) {
    this.inspectedCardId = cardId;
    const prog = cardState.getCardProgress(cardId);
    const eff = cardState.getEffectiveCard(cardId);
    const inDeck = cardState.data.deck.includes(cardId);

    this.$("ci-kicker").textContent = `${eff.rarity === "SPELL" ? "MAGIA" : eff.rarity} · ${eff.kind === "unit" ? "UNIDADE 2.5D" : "FEITIÇO"}`;
    this.$("ci-title").textContent = eff.name;
    this.$("ci-card-preview").innerHTML = this.buildCardHtml(eff, { locked: !prog.owned });
    this.$("ci-keywords").innerHTML = (eff.keywords || [])
      .map(k => `<span class="kw-chip">${KW_LABELS[k] || k}</span>`).join("");
    this.$("ci-desc").textContent = eff.desc;
    this.$("ci-level").textContent = prog.owned
      ? (eff.kind === "unit" ? `Nível da carta: ${prog.level}/4 (+${prog.level - 1}/+${prog.level - 1})` : "Carta desbloqueada")
      : "Bloqueada — abra Pacotes para conquistar!";

    const btn = this.$("btn-ci-toggle");
    if (!prog.owned) {
      btn.textContent = "Ir para Pacotes";
      btn.onclick = () => {
        this.closeModals();
        this.switchTab("packs");
      };
    } else {
      btn.onclick = null;
      btn.textContent = inDeck ? "Remover do Baralho" : "Adicionar ao Baralho";
    }
    this.openModal("modal-card");
  }

  renderPacksTab() {
    this.$("pack-btn-label").textContent = cardState.data.freePackAvailable
      ? "🎁 ABRIR PACOTE GRÁTIS"
      : "💎 ABRIR PACOTE (200)";
  }

  openPackFlow() {
    const res = cardState.openBoosterPack();
    if (!res.ok) {
      this.toast(res.reason);
      return;
    }
    sound.playCardDraw();
    this.renderAll();

    const grid = this.$("pack-reveal-grid");
    grid.innerHTML = "";
    const doneBtn = this.$("btn-pack-done");
    doneBtn.disabled = true;
    doneBtn.textContent = "Revelar Todas";
    let revealed = 0;

    res.results.forEach((item) => {
      const slot = document.createElement("div");
      const eff = cardState.getEffectiveCard(item.card.id);
      const tag = item.status === "new" ? "✨ NOVA!" : (item.status === "levelup" ? `⬆️ Nv.${item.newLevel}` : `+${item.bonusGold} 🪙`);
      slot.className = "flip-slot";
      slot.innerHTML = `
        <div class="flip-inner">
          <div class="flip-face flip-back"><img src="${FRAMES.BACK}" alt=""></div>
          <div class="flip-face flip-front">
            ${this.buildCardHtml(eff)}
            <div class="reveal-tag">${tag}</div>
          </div>
        </div>
      `;
      slot.addEventListener("click", () => {
        if (slot.classList.contains("revealed")) return;
        slot.classList.add("revealed");
        sound.playPackFlip();
        revealed += 1;
        if (revealed >= res.results.length) {
          doneBtn.disabled = false;
          doneBtn.textContent = "Continuar";
        }
      });
      grid.appendChild(slot);
    });

    this.openModal("modal-pack");
  }

  async startDuel(arena) {
    this.activeArena = arena;
    this.$("duel-screen").classList.remove("hidden");
    this.$("enemy-cmd-avatar").src = arena.commanderAvatar;
    this.$("enemy-cmd-name").textContent = arena.commanderName;
    this.$("enemy-hp-text").textContent = String(arena.commanderHp);
    this.$("duel-hint").classList.add("hidden");

    const loader = this.$("duel-loader");
    const loaderTxt = this.$("duel-loader-text");
    loader.classList.remove("hidden");
    loaderTxt.textContent = `Carregando ${arena.name}...`;

    const bundle = await preloadDuelAssets(arena, cardState.data.deck, arena.deck, (done, total) => {
      loaderTxt.textContent = `Carregando cartas 2.5D (${done}/${total})...`;
    });

    loader.classList.add("hidden");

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
        else {
          h.textContent = txt;
          h.classList.remove("hidden");
        }
      },
      onEnemyCmdTargetable: (flag) => {
        this.$("enemy-cmd-zone").classList.toggle("targetable", !!flag);
      },
      onState: (st) => this.updateDuelHud(st),
      onDuelEnd: (win, ar) => this.showResult(win, ar)
    });
  }

  updateDuelHud(st) {
    this.$("enemy-hp-text").textContent = String(st.enemyHp);
    this.$("player-hp-text").textContent = String(st.playerHp);
    this.$("enemy-mana-text").textContent = `${st.enemyMana}/${st.enemyMaxMana}`;
    this.$("player-mana-text").textContent = `${st.playerMana}/${st.playerMaxMana}`;
    this.$("player-deck-left").textContent = String(st.playerDeckLeft);
    this.$("turn-badge").textContent = st.turn === "player" ? `TURNO ${st.turnNum}` : "INIMIGO";

    // Enemy mini card backs
    this.$("enemy-hand-backs").innerHTML = `<span class="mini-back"></span>`.repeat(Math.min(5, st.enemyHandCount));

    // Mana pips
    const pips = this.$("mana-pips");
    let pHtml = "";
    for (let i = 0; i < st.playerMaxMana; i++) {
      pHtml += `<span class="mana-pip${i < st.playerMana ? " full" : ""}"></span>`;
    }
    pips.innerHTML = pHtml;

    // Action button
    const btn = this.$("btn-duel-action");
    btn.disabled = st.turn !== "player" || st.busy;
    if (st.turn !== "player") {
      btn.textContent = "AGUARDE...";
      btn.classList.remove("attack-ready");
    } else if (st.hasReadyAttacker) {
      btn.textContent = "⚔️ ATAQUE TOTAL";
      btn.classList.add("attack-ready");
    } else {
      btn.textContent = "PASSAR TURNO";
      btn.classList.remove("attack-ready");
    }

    // Fanned Hand Dock
    const dock = this.$("hand-dock");
    dock.innerHTML = "";
    const n = st.playerHand.length;
    st.playerHand.forEach((card, idx) => {
      const center = (n - 1) / 2;
      const offset = idx - center;
      const rot = offset * 4.5;
      const y = Math.abs(offset) * 4.5;
      const playable = st.turn === "player" && !st.busy && card.cost <= st.playerMana;
      const selected = st.selectedHandIdx === idx;

      const slot = document.createElement("div");
      slot.className = `hand-card-slot${playable ? " playable" : " unplayable"}${selected ? " selected" : ""}`;
      slot.style.setProperty("--fan-rot", `${rot}deg`);
      slot.style.setProperty("--fan-y", `${y}px`);
      slot.innerHTML = this.buildCardHtml(card);
      slot.addEventListener("click", () => this.engine.selectHandCard(idx));
      dock.appendChild(slot);
    });
  }

  showResult(win, arena) {
    this.$("res-kicker").textContent = arena.name.toUpperCase();
    this.$("res-title").textContent = win ? "VITÓRIA!" : "DERROTA";
    this.$("res-title").style.color = win ? "#f5c542" : "#f87171";
    this.$("res-emoji").textContent = win ? "🏆" : "💀";

    if (win) {
      const r = cardState.recordWin(arena);
      this.$("res-subtitle").textContent = `Você dominou ${arena.commanderName} em ${arena.name}!`;
      this.$("res-rewards").innerHTML = `
        <span class="reward-chip">🪙 +${r.gold}</span>
        <span class="reward-chip">💎 +${r.crystals}</span>
      `;
      this.renderAll();
    } else {
      this.$("res-subtitle").textContent = "Ajuste seu baralho ou abra um pacote para fortalecer suas cartas!";
      this.$("res-rewards").innerHTML = "";
    }
    this.openModal("modal-result");
  }

  exitDuel() {
    this.engine.stopDuel();
    this.$("duel-screen").classList.add("hidden");
    this.renderAll();
  }
}
