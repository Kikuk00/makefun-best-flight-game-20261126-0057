// main.js — boots Angin Bayu: sizes the canvas, wires keyboard and mouse,
// runs the fixed-step loop, and applies ?shot= scenes for screenshots.

import { createGame, handleClick, handleKey, renderGame, startMission, updateGame } from './game.js';
import { attachInput, createInput, readFlightInput, takeClick } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const game = createGame();
const input = createInput();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

attachInput(input, canvas, (code) => {
  handleKey(game, code);
});

// Screenshot scenes: ?shot=start|play|cockpit|land — frozen, deterministic.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  applyShot(game, shotName);
}

let last = performance.now();
let statusTimer = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) {
    const flight = readFlightInput(input);
    updateGame(game, flight, dt);
  } else {
    game.time = game.frozenTime || 0;
  }
  const click = takeClick(input);
  if (click) {
    // takeClick reports device pixels; menus are laid out in CSS pixels.
    const dpr = canvas.width / window.innerWidth;
    handleClick(game, click.x / dpr, click.y / dpr, window.innerWidth, window.innerHeight);
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  ctx.clearRect(0, 0, width, height);
  renderGame(game, ctx, width, height);

  // Screen-reader status, updated twice a second at most.
  statusTimer += dt;
  if (statusTimer > 0.5) {
    statusTimer = 0;
    const p = game.plane;
    status.textContent = p
      ? `${game.mission.name}. Altitude ${Math.round(p.alt)} metres, speed ${Math.round(p.speed * 1.94)} knots, heading ${Math.round(((-p.heading * 180) / Math.PI + 360) % 360)} degrees. Score ${game.score}.`
      : `${game.mission.name}. Title screen.`;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Expose a tiny debug handle for play-testing (read-only state, no cheats
// beyond what the keyboard already does).
window.__anginBayu = { game };
