import "./style.css";
import { ShadowGame } from "./ShadowGame";

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) throw new Error("#app missing");

function webgl2(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
}

if (!webgl2()) {
  root.innerHTML =
    '<div style="padding:2rem;font-family:system-ui;color:#ccc;">WebGL 2 required.</div>';
} else {
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.id = "splash";
  overlay.innerHTML = `
    <div class="panel">
      <p class="tagline">Stealth runner · v0.1</p>
      <h1>Shadow Runner</h1>
      <p><strong>Light hurts.</strong> Stay in shadow — behind the crate, outside the beam, or with the lamp broken (<kbd>F</kbd>). Rotate the lamp with <kbd>Q</kbd> / <kbd>E</kbd>.</p>
      <p>An <strong>umbral stalker</strong> only moves while you’re <em>in shadow</em> — step into the beam and it goes blind. Touching it hurts badly.</p>
      <p>Reach the <strong>teal ring</strong> ahead. Under ~4 damage taken: <span class="medal gold">PERFECT SHADOW</span> medal.</p>
      <div class="btn-row">
        <button type="button" class="btn-primary" id="btn-run">Run</button>
      </div>
    </div>
  `;

  const hud = document.createElement("div");
  hud.className = "hud";
  hud.innerHTML = `
    <div class="hud-top">
      <div>
        <div>Health <strong id="hud-hp">100</strong></div>
        <div class="exposure-bar"><div id="hud-exp" class="exposure-fill"></div></div>
      </div>
      <div>Time <strong id="hud-time">0.0</strong>s</div>
      <div>Medal <span id="hud-medal" class="medal none">—</span></div>
      <div>Lamp <strong id="hud-lamp">on</strong></div>
      <div>Umbral <strong id="hud-stalker">idle</strong></div>
    </div>
  `;

  const winStrip = document.createElement("div");
  winStrip.className = "win-strip";
  winStrip.id = "win-strip";

  root.appendChild(overlay);
  root.appendChild(hud);
  root.appendChild(winStrip);

  const game = new ShadowGame(root);
  let prevPhase = game.getPhase();

  const hudHp = document.getElementById("hud-hp")!;
  const hudExp = document.getElementById("hud-exp")!;
  const hudTime = document.getElementById("hud-time")!;
  const hudMedal = document.getElementById("hud-medal")!;
  const hudLamp = document.getElementById("hud-lamp")!;
  const hudStalker = document.getElementById("hud-stalker")!;

  document.getElementById("btn-run")!.addEventListener("click", () => {
    overlay.classList.add("hidden");
    game.startRun();
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyF" && !e.repeat && game.getPhase() === "playing") {
      e.preventDefault();
      game.toggleBulb();
    }
    if (e.code === "KeyR" && game.getPhase() === "won") {
      winStrip.classList.remove("visible");
      game.startRun();
    }
  });

  let last = performance.now();
  function frame(now: number): void {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;

    game.tick(dt);

    const ph = game.getPhase();
    if (ph === "playing") winStrip.classList.remove("visible");
    if (ph === "won" && prevPhase !== "won") winStrip.classList.add("visible");
    prevPhase = ph;

    const h = game.getHud();
    hudHp.textContent = `${Math.round(h.healthPct)}`;
    hudExp.style.width = `${Math.min(100, h.exposurePct)}%`;
    hudTime.textContent = h.runSec.toFixed(1);
    hudLamp.textContent = h.lampBroken ? "broken (dark)" : "on";
    hudStalker.textContent =
      ph !== "playing" ? "—" : h.stalkerHunting ? "hunting" : "idle";

    if (ph === "playing") {
      hudMedal.textContent = "—";
      hudMedal.className = "medal none";
    } else if (ph === "won") {
      if (h.medalLabel === "GOLD") {
        hudMedal.textContent = "PERFECT SHADOW";
        hudMedal.className = "medal gold";
      } else {
        hudMedal.textContent = "CLEAR";
        hudMedal.className = "medal none";
      }
      winStrip.textContent =
        h.medalLabel === "GOLD"
          ? "Perfect shadow route — press R to run again."
          : "Goal reached. Press R to retry for a perfect medal.";
    }

    game.render();
  }
  requestAnimationFrame(frame);

  window.addEventListener("resize", () => {
    game.resize(window.innerWidth, window.innerHeight);
  });
}
