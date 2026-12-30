// Magic Etheria — Unified Entry Point (Jogador & GM)
import { loadDb } from "./db.js?v=4.6.0";
import { cardState } from "./state.js?v=4.6.0";
import { DuelEngine } from "./duelEngine.js?v=4.6.0";
import { CardsUI } from "./ui.js?v=4.6.0";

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
