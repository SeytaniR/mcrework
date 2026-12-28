// Etheria Rush — Entry Point
import { BattleEngine } from "./battleEngine.js";
import { GameUI } from "./ui.js";

function bootstrap() {
  const wrap = document.getElementById("battle-canvas-wrap");
  const engine = new BattleEngine(wrap);
  const ui = new GameUI(engine);
  ui.init();

  // Prevent accidental pinch-zoom gestures on mobile
  document.addEventListener("gesturestart", (e) => e.preventDefault());
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
