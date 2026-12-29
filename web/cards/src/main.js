// Etheria Cards — Bootstrap
import { DuelEngine } from "./duelEngine.js";
import { CardsUI } from "./ui.js";

function boot() {
  const wrap = document.getElementById("duel-canvas-wrap");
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
