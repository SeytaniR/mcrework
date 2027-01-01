// Magic Etheria — Full Admin Database Studio (343+ Cards · Live 2.5D PixiJS Tester)
import { loadDb, getDb, saveAdminDb, resetAdminDb, hasAdminOverrides, resolveAsset, ROLE_LABELS } from "../src/db.js?v=5.2.0";
import { FRAMES_REL, ICONS_REL, getAnimFrames } from "../src/assets.js?v=5.2.0";

function ico(key, cls = "a-ico") {
  const rel = ICONS_REL[key];
  return rel ? `<img class="${cls}" src="${resolveAsset(rel)}" alt="">` : "";
}

const PAGE_SIZE = 30;
let db = null;
let page = 1;
let editingIdx = -1;
let toastTimer = null;

// Live PixiJS 2.5D preview state
let pixiApp = null;
let pixiSprite = null;
let pixiSheet = null;
let pixiDir = 0;
let pixiAction = 0;

const $ = (id) => document.getElementById(id);

function toast(msg) {
  const el = $("admin-toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2500);
}

function updateBadge() {
  const b = $("admin-db-badge");
  const over = hasAdminOverrides();
  b.textContent = over ? "Alterações locais ativas (localStorage)" : "Base oficial (cards_db.json)";
  b.classList.toggle("override", over);
  $("stat-cards-count").textContent = String(db.cards.length);
}

function kwIcons(c) {
  if (c.kind === "spell") return "MAGIA";
  const parts = (c.keywords || []).filter(k => ICONS_REL[k]).slice(0, 4).map(k => ico(k, "kw-ico"));
  if (c.battlecry) parts.push(ico("battlecry", "kw-ico"));
  if (c.deathrattle) parts.push(ico("deathrattle", "kw-ico"));
  return parts.join("");
}

function cardHtml(c) {
  const frame = resolveAsset(FRAMES_REL[c.rarity] || FRAMES_REL.R);
  const art = resolveAsset(c.art);
  return `
    <div class="tcg-card">
      <div class="tcg-art-clip"><img loading="lazy" class="${c.isCreatureArt ? "creature-art" : ""}" src="${art}" alt=""></div>
      <img loading="lazy" class="tcg-frame" src="${frame}" alt="">
      <div class="tcg-mana">${c.cost}</div>
      <div class="tcg-nameplate"><div class="tcg-name">${c.name}</div><div class="tcg-kw">${kwIcons(c)}</div></div>
      ${c.kind === "unit" ? `<div class="tcg-atk">${c.atk}</div><div class="tcg-hp">${c.hp}</div>` : ""}
    </div>
  `;
}

function persist(msg = "Banco salvo localmente!") {
  const res = saveAdminDb(db);
  updateBadge();
  if (res.ok) toast(msg);
  else toast("Erro ao salvar: " + res.error);
}

function renderCardsTab() {
  const q = $("f-search").value.trim().toLowerCase();
  const rar = $("f-rarity").value;
  const role = $("f-role").value;
  const fac = $("f-faction").value;
  const src = $("f-source").value;

  const filtered = db.cards
    .map((c, idx) => ({ c, idx }))
    .filter(({ c }) => {
      if (rar !== "all" && c.rarity !== rar) return false;
      if (role !== "all" && c.role !== role) return false;
      if (fac !== "all" && c.faction !== fac) return false;
      if (src !== "all" && c.source !== src) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.id.toLowerCase().includes(q) && !(c.desc || "").toLowerCase().includes(q)) return false;
      return true;
    });

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (page > pages) page = pages;
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const grid = $("admin-cards-grid");
  grid.innerHTML = slice.map(({ c, idx }) => `
    <div class="acard-item${c.enabled === false ? " disabled" : ""}" data-idx="${idx}">
      ${cardHtml(c)}
      <div class="acard-meta">${c.rarity} · ${ROLE_LABELS[c.role] || c.role}<br>${c.id}</div>
    </div>
  `).join("");

  grid.querySelectorAll(".acard-item").forEach(el => {
    el.addEventListener("click", () => openCardEditor(Number(el.dataset.idx)));
  });

  $("apage-info").textContent = `${page}/${pages} (${filtered.length} cartas)`;
  $("btn-aprev").disabled = page <= 1;
  $("btn-anext").disabled = page >= pages;
}

function readEditorDraft() {
  const kws = [...$("ec-keywords").querySelectorAll("input:checked")].map(i => i.value);
  const bc = $("ec-battlecry").value;
  const dr = $("ec-deathrattle").value;
  const sp = $("ec-spelltype").value;
  const prev = editingIdx >= 0 ? db.cards[editingIdx] : {};
  return {
    ...prev,
    id: $("ec-id").value.trim() || `custom_${Date.now()}`,
    name: $("ec-name").value.trim() || "Nova Carta",
    kind: $("ec-kind").value,
    source: prev.source || ($("ec-kind").value === "spell" ? "spell" : "monster"),
    rarity: $("ec-rarity").value,
    role: $("ec-role").value,
    cost: Number($("ec-cost").value) || 0,
    atk: Number($("ec-atk").value) || 0,
    hp: Number($("ec-hp").value) || 0,
    targetH: Number($("ec-targeth").value) || 84,
    effectId: Number($("ec-vfx").value) || 10008,
    art: $("ec-art").value.trim(),
    spriteId: $("ec-sprite").value.trim(),
    spriteType: $("ec-spritetype").value,
    keywords: kws,
    battlecry: bc || undefined,
    bcPower: bc ? (Number($("ec-bcpower").value) || 1) : undefined,
    deathrattle: dr || undefined,
    drPower: dr ? (Number($("ec-drpower").value) || 1) : undefined,
    faction: $("ec-faction").value || "arcane",
    combo: $("ec-combo").value || undefined,
    comboPower: $("ec-combo").value ? (Number($("ec-combopower").value) || 1) : undefined,
    spellType: sp || undefined,
    starter: $("ec-starter").checked,
    enabled: $("ec-enabled").checked,
    desc: $("ec-desc").value.trim()
  };
}

function ensurePixiPreview() {
  if (pixiApp) return;
  pixiApp = new PIXI.Application({ width: 210, height: 146, backgroundAlpha: 0, antialias: true });
  $("em-pixi-wrap").appendChild(pixiApp.view);
}

async function loadPixiCardSprite(card) {
  ensurePixiPreview();
  pixiApp.stage.removeChildren();
  pixiSprite = null;
  pixiSheet = null;
  if (!card || card.kind !== "unit" || !card.spriteId) return;

  const folder = card.spriteType === "char" ? "characters" : "monsters";
  try {
    pixiSheet = await PIXI.Assets.load(resolveAsset(`../assets/${folder}/${card.spriteId}/atlas.json`));
    pixiDir = 0;
    pixiAction = 0;
    const frames = getAnimFrames(pixiSheet, pixiDir, pixiAction);
    if (!frames) return;
    pixiSprite = new PIXI.AnimatedSprite(frames);
    pixiSprite.anchor.set(card.anchor?.[0] ?? 0.5, card.anchor?.[1] ?? 0.88);
    const fh = pixiSprite.texture?.height || 100;
    pixiSprite.scale.set(Math.min(1.4, Math.max(0.45, (card.targetH || 90) / fh)));
    pixiSprite.x = 105;
    pixiSprite.y = 128;
    pixiSprite.animationSpeed = 0.16;
    pixiSprite.play();
    pixiApp.stage.addChild(pixiSprite);
  } catch (err) {
    console.warn("Preview sprite error:", err);
  }
}

async function playPreviewVfx(effectId) {
  ensurePixiPreview();
  try {
    const sheet = await PIXI.Assets.load(resolveAsset(`../assets/effects/${effectId || 10008}/atlas.json`));
    const frames = sheet.animations?.play || Object.values(sheet.textures || {});
    if (!frames.length) return;
    const sp = new PIXI.AnimatedSprite(frames);
    sp.anchor.set(0.5);
    sp.x = 105; sp.y = 82;
    const maxD = Math.max(sp.texture?.width || 120, sp.texture?.height || 120);
    sp.scale.set(Math.min(1.0, 120 / maxD));
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.loop = false;
    sp.animationSpeed = 0.48;
    sp.onComplete = () => { if (sp.parent) sp.parent.removeChild(sp); sp.destroy(); };
    pixiApp.stage.addChild(sp);
    sp.play();
  } catch {}
}

function openCardEditor(idx) {
  editingIdx = idx;
  const c = db.cards[idx];
  $("em-title").textContent = `Editar: ${c.name}`;
  $("ec-id").value = c.id || "";
  $("ec-name").value = c.name || "";
  $("ec-kind").value = c.kind || "unit";
  $("ec-rarity").value = c.rarity || "R";
  $("ec-role").value = c.role || "bruiser";
  $("ec-cost").value = c.cost ?? 1;
  $("ec-atk").value = c.atk ?? 1;
  $("ec-hp").value = c.hp ?? 1;
  $("ec-targeth").value = c.targetH ?? 84;
  $("ec-vfx").value = c.effectId ?? 10008;
  $("ec-art").value = c.art || "";
  $("ec-sprite").value = c.spriteId || "";
  $("ec-spritetype").value = c.spriteType || "monster";
  $("ec-spelltype").value = c.spellType || "";
  $("ec-battlecry").value = c.battlecry || "";
  $("ec-bcpower").value = c.bcPower || 1;
  $("ec-deathrattle").value = c.deathrattle || "";
  $("ec-drpower").value = c.drPower || 1;
  $("ec-faction").value = c.faction || "arcane";
  $("ec-combo").value = c.combo || "";
  $("ec-combopower").value = c.comboPower || 1;
  $("ec-starter").checked = !!c.starter;
  $("ec-enabled").checked = c.enabled !== false;
  $("ec-desc").value = c.desc || "";

  const kwWrap = $("ec-keywords");
  kwWrap.innerHTML = (db.skills.keywords || []).map(k => `
    <label class="chk"><input type="checkbox" value="${k.id}" ${(c.keywords || []).includes(k.id) ? "checked" : ""}> ${ICONS_REL[k.id] ? ico(k.id, "mini-ico") : ""} ${k.label}</label>
  `).join("");

  $("em-card-preview").innerHTML = cardHtml(c);
  $("editor-overlay").classList.remove("hidden");
  loadPixiCardSprite(c);
}

function renderSkillsTab() {
  const wrap = $("skills-editor-wrap");
  const sections = [
    ["keywords", "Palavras-chave"],
    ["battlecries", "Gritos (Battlecry)"],
    ["deathrattles", "Últimos Suspiros (Deathrattle)"],
    ["spells", "Magias"]
  ];
  wrap.innerHTML = sections.map(([key, title]) => `
    <div class="sub-panel">
      <h3>${title}</h3>
      <div class="panel-stack">
        ${(db.skills[key] || []).map((s, i) => `
          <div class="fgrid" style="align-items:end">
            <label>ID <input type="text" value="${s.id}" disabled></label>
            <label>Nome <input data-sk="${key}:${i}:label" type="text" value="${s.label || ""}"></label>
            <label style="grid-column:span 2">Descrição <input data-sk="${key}:${i}:desc" type="text" value="${s.desc || ""}"></label>
            ${s.defaultVfx !== undefined ? `<label>VFX Padrão <input data-sk="${key}:${i}:defaultVfx" type="number" value="${s.defaultVfx}"></label>` : ""}
          </div>
        `).join("")}
      </div>
    </div>
  `).join("") + `<button id="btn-save-skills" class="abtn gold">${ico("save", "a-ico")} Salvar Habilidades</button>`;

  $("btn-save-skills").addEventListener("click", () => {
    wrap.querySelectorAll("[data-sk]").forEach(el => {
      const [key, i, field] = el.dataset.sk.split(":");
      db.skills[key][Number(i)][field] = field === "defaultVfx" ? Number(el.value) : el.value;
    });
    persist("Habilidades salvas!");
  });
}

function renderArenasTab() {
  const wrap = $("arenas-editor-wrap");
  wrap.innerHTML = db.arenas.map((a, idx) => `
    <div class="sub-panel" data-arena-idx="${idx}">
      <h3>Arena #${idx + 1}: ${a.name}</h3>
      <div class="fgrid">
        <label>ID <input data-ar="${idx}:id" value="${a.id}"></label>
        <label>Nome <input data-ar="${idx}:name" value="${a.name}"></label>
        <label>Dificuldade <input data-ar="${idx}:difficulty" value="${a.difficulty}"></label>
        <label>Comandante <input data-ar="${idx}:commanderName" value="${a.commanderName}"></label>
        <label>HP Comandante <input data-ar="${idx}:commanderHp" type="number" value="${a.commanderHp}"></label>
        <label>Ouro <input data-ar="${idx}:gold" type="number" value="${a.rewards.gold}"></label>
        <label>Cristais <input data-ar="${idx}:crystals" type="number" value="${a.rewards.crystals}"></label>
        <label>Ambiente
          <select data-ar="${idx}:ambient">
            <option value="sakura" ${a.ambient === "sakura" ? "selected" : ""}>Sakura</option>
            <option value="fireflies" ${a.ambient === "fireflies" ? "selected" : ""}>Vaga-lumes</option>
            <option value="embers" ${a.ambient === "embers" ? "selected" : ""}>Brasas</option>
          </select>
        </label>
        <label style="grid-column:span 2">Imagem <input data-ar="${idx}:image" value="${a.image}"></label>
      </div>
      <div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <strong style="font-size:12px">Deck Inimigo (${(a.deck || []).length} cartas):</strong>
        <input type="text" placeholder="ID da carta (ex: dragao_divino)" data-add-input="${idx}" style="width:200px">
        <button class="abtn primary" data-add-deck="${idx}">+ Adicionar ao Deck</button>
      </div>
      <div class="arena-deck-chips">
        ${(a.deck || []).map((cid, ci) => `<span class="deck-chip">${cid} <button data-rm-deck="${idx}:${ci}">×</button></span>`).join("")}
      </div>
    </div>
  `).join("") + `<button id="btn-save-arenas" class="abtn gold">${ico("save", "a-ico")} Salvar Arenas</button>`;

  wrap.querySelectorAll("[data-rm-deck]").forEach(btn => {
    btn.addEventListener("click", () => {
      const [ai, ci] = btn.dataset.rmDeck.split(":").map(Number);
      db.arenas[ai].deck.splice(ci, 1);
      persist("Carta removida do deck inimigo.");
      renderArenasTab();
    });
  });
  wrap.querySelectorAll("[data-add-deck]").forEach(btn => {
    btn.addEventListener("click", () => {
      const ai = Number(btn.dataset.addDeck);
      const val = wrap.querySelector(`[data-add-input="${ai}"]`).value.trim();
      if (!db.cards.some(c => c.id === val)) { toast(`ID "${val}" não encontrado!`); return; }
      db.arenas[ai].deck.push(val);
      persist("Carta adicionada ao deck inimigo!");
      renderArenasTab();
    });
  });
  $("btn-save-arenas").addEventListener("click", () => {
    wrap.querySelectorAll("[data-ar]").forEach(el => {
      const [i, field] = el.dataset.ar.split(":");
      const a = db.arenas[Number(i)];
      if (field === "gold") a.rewards.gold = Number(el.value) || 0;
      else if (field === "crystals") a.rewards.crystals = Number(el.value) || 0;
      else if (field === "commanderHp") a.commanderHp = Number(el.value) || 20;
      else a[field] = el.value;
    });
    persist("Arenas salvas!");
    renderArenasTab();
  });
}

function renderEconomyTab() {
  const c = db.config;
  const r = c.dropRates || { R: 50, SR: 32, SSR: 12, SPELL: 6 };
  $("economy-editor-wrap").innerHTML = `
    <h3>Economia, Regras de Duelo & Drop Rates</h3>
    <div class="fgrid">
      <label>Ouro Inicial <input id="eq-sg" type="number" value="${c.starterGold}"></label>
      <label>Cristais Iniciais <input id="eq-sc" type="number" value="${c.starterCrystals}"></label>
      <label>HP Comandante <input id="eq-hp" type="number" value="${c.playerHp}"></label>
      <label>Mana Inicial <input id="eq-sm" type="number" value="${c.startMana}"></label>
      <label>Mana Máxima <input id="eq-mm" type="number" value="${c.maxMana}"></label>
      <label>Mínimo Deck <input id="eq-mind" type="number" value="${c.minDeck}"></label>
      <label>Máximo Deck <input id="eq-maxd" type="number" value="${c.maxDeck}"></label>
      <label>Máximo Mão <input id="eq-maxh" type="number" value="${c.maxHand}"></label>
      <label>Custo Pacote (${ico("crystal", "mini-ico")}) <input id="eq-pc" type="number" value="${c.packCost}"></label>
      <label>Cartas/Pacote <input id="eq-pn" type="number" value="${c.packCards}"></label>
    </div>
    <h3 style="margin-top:16px">Pesos de Drop dos Pacotes</h3>
    <div class="fgrid">
      <label>R <input id="eq-r" type="number" value="${r.R}"></label>
      <label>SR <input id="eq-sr" type="number" value="${r.SR}"></label>
      <label>SSR <input id="eq-ssr" type="number" value="${r.SSR}"></label>
      <label>SPELL <input id="eq-sp" type="number" value="${r.SPELL}"></label>
    </div>
    <div style="margin-top:14px"><button id="btn-save-econ" class="abtn gold">${ico("save", "a-ico")} Salvar Economia</button></div>
  `;
  $("btn-save-econ").addEventListener("click", () => {
    db.config = {
      starterGold: Number($("eq-sg").value) || 0,
      starterCrystals: Number($("eq-sc").value) || 0,
      playerHp: Number($("eq-hp").value) || 24,
      startMana: Number($("eq-sm").value) || 1,
      maxMana: Number($("eq-mm").value) || 8,
      minDeck: Number($("eq-mind").value) || 8,
      maxDeck: Number($("eq-maxd").value) || 12,
      maxHand: Number($("eq-maxh").value) || 5,
      packCost: Number($("eq-pc").value) || 200,
      packCards: Number($("eq-pn").value) || 3,
      dropRates: {
        R: Number($("eq-r").value) || 0,
        SR: Number($("eq-sr").value) || 0,
        SSR: Number($("eq-ssr").value) || 0,
        SPELL: Number($("eq-sp").value) || 0
      }
    };
    persist("Economia e Drop Rates salvos!");
  });
}

function renderSynergiesTab() {
  const wrap = $("synergies-editor-wrap");
  if (!wrap) return;
  if (!db.synergies) db.synergies = { factions: [], roles: [], combos: [], bonds: [] };
  const s = db.synergies;

  const facHtml = (s.factions || []).map((f, fi) => `
    <div class="fgrid" style="align-items:end;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.06)">
      <label style="flex-direction:row;align-items:center;gap:6px"><img class="mini-ico" src="${resolveAsset(f.icon)}" alt=""> <span>${f.id}</span></label>
      <label>Nome <input data-fac="${fi}:label" value="${f.label}"></label>
      <label>(2) ATK <input data-fac="${fi}:t0:bonusAtk" type="number" value="${f.tiers?.[0]?.bonusAtk ?? 0}"></label>
      <label>(2) HP <input data-fac="${fi}:t0:bonusHp" type="number" value="${f.tiers?.[0]?.bonusHp ?? 0}"></label>
      <label>(3) ATK <input data-fac="${fi}:t1:bonusAtk" type="number" value="${f.tiers?.[1]?.bonusAtk ?? 0}"></label>
      <label>(3) HP <input data-fac="${fi}:t1:bonusHp" type="number" value="${f.tiers?.[1]?.bonusHp ?? 0}"></label>
      <label style="grid-column:span 2">Desc (2) <input data-fac="${fi}:t0:desc" value="${f.tiers?.[0]?.desc || ""}"></label>
      <label style="grid-column:span 2">Desc (3) <input data-fac="${fi}:t1:desc" value="${f.tiers?.[1]?.desc || ""}"></label>
    </div>
  `).join("");

  const roleHtml = (s.roles || []).map((r, ri) => `
    <div class="fgrid" style="align-items:end">
      <label>Função <input value="${r.id}" disabled></label>
      <label>Nome <input data-rsyn="${ri}:label" value="${r.label}"></label>
      <label>ATK <input data-rsyn="${ri}:bonusAtk" type="number" value="${r.bonusAtk ?? 0}"></label>
      <label>HP <input data-rsyn="${ri}:bonusHp" type="number" value="${r.bonusHp ?? 0}"></label>
      <label>Poder Mágico <input data-rsyn="${ri}:spellPower" type="number" value="${r.spellPower ?? 0}"></label>
      <label style="grid-column:span 2">Descrição <input data-rsyn="${ri}:desc" value="${r.desc || ""}"></label>
    </div>
  `).join("");

  const bondsHtml = (s.bonds || []).map((b, bi) => `
    <div class="sub-panel" style="padding:10px;border-color:rgba(229,190,103,0.35)">
      <div class="fgrid">
        <label>Nome do Vínculo <input data-bnd="${bi}:name" value="${b.name}"></label>
        <label>Carta A (ID) <input data-bnd="${bi}:c0" value="${b.cards?.[0] || ""}"></label>
        <label>Carta B (ID) <input data-bnd="${bi}:c1" value="${b.cards?.[1] || ""}"></label>
        <label>+ATK <input data-bnd="${bi}:bonusAtk" type="number" value="${b.bonusAtk ?? 0}"></label>
        <label>+HP <input data-bnd="${bi}:bonusHp" type="number" value="${b.bonusHp ?? 0}"></label>
        <label>Keyword
          <select data-bnd="${bi}:grantKeyword">
            <option value="">Nenhuma</option>
            ${["divine_shield","rush","double_strike","taunt","lifesteal","venom","ranged"].map(k => `<option value="${k}" ${b.grantKeyword === k ? "selected" : ""}>${k}</option>`).join("")}
          </select>
        </label>
        <label>Efeito
          <select data-bnd="${bi}:effect">
            ${["none","heal_cmd","dmg_cmd","draw","shield_both","snipe_dmg","aoe_dmg"].map(e => `<option value="${e}" ${b.effect === e ? "selected" : ""}>${e}</option>`).join("")}
          </select>
        </label>
        <label>Poder <input data-bnd="${bi}:power" type="number" value="${b.power ?? 1}"></label>
        <label style="grid-column:span 2">Descrição <input data-bnd="${bi}:desc" value="${b.desc || ""}"></label>
      </div>
      <div style="margin-top:8px;text-align:right">
        <button class="abtn danger" data-del-bond="${bi}">Remover Vínculo</button>
      </div>
    </div>
  `).join("");

  wrap.innerHTML = `
    <div class="sub-panel"><h3>Sinergias de Facção (2 / 3 em campo)</h3><div class="panel-stack">${facHtml}</div></div>
    <div class="sub-panel"><h3>Sinergias por Função (2+ em campo)</h3><div class="panel-stack">${roleHtml}</div></div>
    <div class="sub-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
        <h3 style="margin:0">Vínculos / Combos Duplos (${(s.bonds || []).length})</h3>
        <button id="btn-new-bond" class="abtn gold">+ Novo Vínculo</button>
      </div>
      <div class="panel-stack">${bondsHtml}</div>
    </div>
    <button id="btn-save-synergies" class="abtn gold">${ico("save", "a-ico")} Salvar Sinergias &amp; Vínculos</button>
  `;

  $("btn-new-bond").addEventListener("click", () => {
    db.synergies.bonds.push({
      id: `bond_${Date.now()}`, name: "Novo Vínculo", cards: ["paladino", "mago"],
      bonusAtk: 1, bonusHp: 2, grantKeyword: "divine_shield", effect: "draw", power: 1, color: "#fde047",
      desc: "Par especial de Etheria."
    });
    persist("Novo vínculo criado!");
    renderSynergiesTab();
  });

  wrap.querySelectorAll("[data-del-bond]").forEach(btn => {
    btn.addEventListener("click", () => {
      db.synergies.bonds.splice(Number(btn.dataset.delBond), 1);
      persist("Vínculo removido.");
      renderSynergiesTab();
    });
  });

  $("btn-save-synergies").addEventListener("click", () => {
    wrap.querySelectorAll("[data-fac]").forEach(el => {
      const parts = el.dataset.fac.split(":");
      const f = db.synergies.factions[Number(parts[0])];
      if (!f) return;
      if (parts.length === 2) f[parts[1]] = el.value;
      else {
        const ti = parts[1] === "t0" ? 0 : 1;
        f.tiers[ti][parts[2]] = parts[2].startsWith("bonus") ? (Number(el.value) || 0) : el.value;
      }
    });
    wrap.querySelectorAll("[data-rsyn]").forEach(el => {
      const [i, field] = el.dataset.rsyn.split(":");
      const r = db.synergies.roles[Number(i)];
      if (!r) return;
      r[field] = ["bonusAtk", "bonusHp", "spellPower"].includes(field) ? (Number(el.value) || 0) : el.value;
    });
    wrap.querySelectorAll("[data-bnd]").forEach(el => {
      const [i, field] = el.dataset.bnd.split(":");
      const b = db.synergies.bonds[Number(i)];
      if (!b) return;
      if (field === "c0") b.cards[0] = el.value.trim();
      else if (field === "c1") b.cards[1] = el.value.trim();
      else if (["bonusAtk", "bonusHp", "power"].includes(field)) b[field] = Number(el.value) || 0;
      else b[field] = el.value;
    });
    persist("Sinergias e Vínculos salvos!");
  });
}

function downloadJson() {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "cards_db.json";
  a.click();
  URL.revokeObjectURL(a.href);
  toast("Download iniciado: cards_db.json");
}

function bindEvents() {
  document.querySelectorAll("#admin-tabs .atab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#admin-tabs .atab").forEach(b => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".apane").forEach(p => p.classList.toggle("active", p.id === `tab-${btn.dataset.tab}`));
      if (btn.dataset.tab === "json") $("json-textarea").value = JSON.stringify(db, null, 2);
    });
  });

  ["f-search", "f-rarity", "f-role", "f-faction", "f-source"].forEach(id => {
    $(id).addEventListener(id === "f-search" ? "input" : "change", () => { page = 1; renderCardsTab(); });
  });
  $("btn-aprev").addEventListener("click", () => { if (page > 1) { page--; renderCardsTab(); } });
  $("btn-anext").addEventListener("click", () => { page++; renderCardsTab(); });

  $("btn-new-card").addEventListener("click", () => {
    const newCard = {
      id: `custom_${Date.now()}`, name: "Nova Carta", kind: "unit", source: "monster",
      rarity: "SR", role: "bruiser", cost: 3, atk: 3, hp: 4, starter: false,
      art: "assets/avatars/espadachim.png", spriteType: "char", spriteId: "PC_MALE_000014",
      anchor: [0.5, 0.88], targetH: 86, keywords: ["rush"], effectId: 10008,
      desc: "Carta criada no Admin.", enabled: true
    };
    db.cards.unshift(newCard);
    persist("Nova carta criada!");
    renderCardsTab();
    openCardEditor(0);
  });

  $("btn-new-arena").addEventListener("click", () => {
    db.arenas.push({
      id: `arena_${Date.now()}`, name: "Nova Arena", subtitle: "Campo Especial", difficulty: "Médio",
      image: "assets/arenas/arena_izumo.jpg", ambient: "sakura", commanderName: "Ent Guardião",
      commanderAvatar: "../assets/monsters/creature_000005/thumb.webp", commanderHp: 25,
      rewards: { gold: 200, crystals: 150 }, deck: ["ent_guardiao", "paladino", "spell_meteor"]
    });
    persist("Nova arena criada!");
    renderArenasTab();
  });

  $("btn-em-close").addEventListener("click", () => $("editor-overlay").classList.add("hidden"));
  $("btn-ec-save").addEventListener("click", () => {
    if (editingIdx < 0) return;
    db.cards[editingIdx] = readEditorDraft();
    persist("Carta salva!");
    renderCardsTab();
    $("editor-overlay").classList.add("hidden");
  });
  $("btn-ec-dup").addEventListener("click", () => {
    if (editingIdx < 0) return;
    const copy = readEditorDraft();
    copy.id = `${copy.id}_copy_${Date.now().toString().slice(-3)}`;
    copy.name = `${copy.name} II`;
    db.cards.splice(editingIdx + 1, 0, copy);
    persist("Carta duplicada!");
    renderCardsTab();
    openCardEditor(editingIdx + 1);
  });
  $("btn-ec-delete").addEventListener("click", () => {
    if (editingIdx < 0) return;
    db.cards.splice(editingIdx, 1);
    persist("Carta excluída!");
    renderCardsTab();
    $("editor-overlay").classList.add("hidden");
  });

  // Live preview update on form change
  document.querySelector(".em-form-col").addEventListener("input", () => {
    if (editingIdx < 0) return;
    $("em-card-preview").innerHTML = cardHtml(readEditorDraft());
  });
  document.querySelectorAll("[data-act]").forEach(btn => {
    btn.addEventListener("click", () => {
      pixiAction = Number(btn.dataset.act);
      if (!pixiSprite || !pixiSheet) return;
      const frames = getAnimFrames(pixiSheet, pixiDir, pixiAction);
      if (frames) { pixiSprite.textures = frames; pixiSprite.gotoAndPlay(0); }
    });
  });
  $("btn-pixi-dir").addEventListener("click", () => {
    pixiDir = pixiDir === 0 ? 4 : 0;
    if (!pixiSprite || !pixiSheet) return;
    const frames = getAnimFrames(pixiSheet, pixiDir, pixiAction);
    if (frames) { pixiSprite.textures = frames; pixiSprite.gotoAndPlay(0); }
  });
  $("btn-pixi-vfx").addEventListener("click", () => playPreviewVfx(Number($("ec-vfx").value) || 10008));

  // Exports & JSON
  $("btn-admin-export").addEventListener("click", downloadJson);
  $("btn-json-download").addEventListener("click", downloadJson);
  $("btn-json-copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(db, null, 2)); toast("JSON copiado!"); }
    catch { toast("Selecione e copie da caixa abaixo."); }
  });
  $("btn-json-import").addEventListener("click", () => {
    try {
      const parsed = JSON.parse($("json-textarea").value);
      if (!Array.isArray(parsed.cards) || !Array.isArray(parsed.arenas)) throw new Error("Estrutura inválida.");
      db = parsed;
      persist("JSON importado e salvo!");
      renderCardsTab(); renderSkillsTab(); renderSynergiesTab(); renderArenasTab(); renderEconomyTab();
    } catch (err) {
      toast("JSON inválido: " + err.message);
    }
  });
  $("btn-json-reset").addEventListener("click", async () => {
    db = await resetAdminDb();
    updateBadge();
    renderCardsTab(); renderSkillsTab(); renderSynergiesTab(); renderArenasTab(); renderEconomyTab();
    $("json-textarea").value = JSON.stringify(db, null, 2);
    toast("Restaurado para cards_db.json padrão!");
  });
}

async function init() {
  db = await loadDb();
  updateBadge();
  bindEvents();
  renderCardsTab();
  renderSkillsTab();
  renderSynergiesTab();
  renderArenasTab();
  renderEconomyTab();
}

init();
