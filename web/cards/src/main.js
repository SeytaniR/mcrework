// Etheria Cards — Unified Entry Point (Jogador & GM)
import { loadDb } from "./db.js";
import { cardState } from "./state.js";
import { DuelEngine } from "./duelEngine.js";
import { CardsUI } from "./ui.js";

async function boot() {
  const wrap = document.getElementById("duel-canvas-wrap");
  try {
    await loadDb();
    cardState.initFromDb();
  } catch (err) {
    console.error("Failed to initialize database:", err);
    if (wrap) wrap.innerHTML = `<div style="color:#f87171;padding:24px;text-align:center;">Erro ao carregar banco de cartas: ${err.message}</div>`;
    return;
  }

  const engine = new DuelEngine(wrap);
  const ui = new CardsUI(engine);
  ui.init();

  document.addEventListener("gesturestart", (e) => e.preventDefault());
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
