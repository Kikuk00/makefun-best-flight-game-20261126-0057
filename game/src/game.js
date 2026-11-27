// game.js — the state machine: title, flying, paused, ended. It owns the
// score, the timer, the ring and landing objectives, and it tells render.js
// and hud.js what to draw each frame.

import { AIRFIELDS, MISSIONS } from './config.js';
import { clamp } from './random.js';
import { createPlane, stepPlane } from './physics.js';
import { courseRings, landingField, missionById, nextRing, ringPassed, startState } from './missions.js';
import { buildClouds, terrainHeight } from './terrain.js';
import {
  drawClouds,
  drawPlane,
  drawPlaneShadow,
  drawRing,
  drawRunway,
  drawSky,
  drawTerrain,
  makeCamera,
  makeProjector,
} from './render.js';
import { drawCockpit, drawEnd, drawHud, drawPaused, drawTitle } from './hud.js';
import { createAudio, ensureAudio, playCrash, playLanding, playRing, playTakeoff, toggleMute, updateAudio } from './audio.js';

export function createGame() {
  return {
    state: 'title',
    selectedMission: 0,
    mission: MISSIONS[0],
    plane: null,
    rings: [],
    clouds: buildClouds(),
    score: 0,
    elapsed: 0,
    message: '',
    messageUntil: 0,
    view: 'chase', // 'chase' or 'cockpit'
    endResult: null,
    audio: createAudio(),
    best: loadBest(),
    time: 0,
  };
}

function loadBest() {
  try {
    return JSON.parse(window.localStorage.getItem('angin-bayu-best') || '{}');
  } catch (err) {
    return {};
  }
}

function saveBest(game) {
  try {
    window.localStorage.setItem('angin-bayu-best', JSON.stringify(game.best));
  } catch (err) {
    // Storage may be unavailable; best scores are a nicety, not the game.
  }
}

export function startMission(game, missionId) {
  const mission = missionById(missionId);
  game.mission = mission;
  game.plane = createPlane(startState(missionId));
  game.rings = courseRings(missionId).map((r) => ({ ...r, passed: false }));
  game.score = 0;
  game.elapsed = 0;
  game.message = mission.id === 'free' ? 'Free flight — enjoy the island!' : 'Throttle up, pull back gently, and fly!';
  game.messageUntil = 4;
  game.state = 'flying';
  game.endResult = null;
  game.view = 'chase';
  ensureAudio(game.audio);
}

export function endGame(game, title, line, color) {
  const ringsDone = game.rings.filter((r) => r.passed).length;
  const bestKey = game.mission.id;
  const prevBest = game.best[bestKey] || 0;
  if (game.score > prevBest) {
    game.best[bestKey] = game.score;
    saveBest(game);
  }
  game.endResult = {
    title,
    line,
    color,
    stats: {
      score: game.score,
      rings: ringsDone,
      ringsTotal: game.rings.length,
      time: formatTime(game.elapsed),
    },
  };
  game.state = 'ended';
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function setMessage(game, text, seconds = 3) {
  game.message = text;
  game.messageUntil = game.elapsed + seconds;
}

export function objectiveText(game) {
  if (game.mission.id === 'free') {
    const done = game.rings.filter((r) => r.passed).length;
    return `Rings ${done}/${game.rings.length} · explore`;
  }
  const target = nextRing(game.rings);
  if (target) {
    const done = game.rings.filter((r) => r.passed).length;
    return `Ring ${done + 1}/${game.rings.length} ahead`;
  }
  const field = landingField(game.mission.id);
  if (field) return `Land at ${field.name}`;
  return 'Course complete!';
}

export function handleKey(game, code) {
  ensureAudio(game.audio);
  if (game.state === 'title') {
    if (code === 'ArrowUp' || code === 'KeyW') {
      game.selectedMission = (game.selectedMission + MISSIONS.length - 1) % MISSIONS.length;
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      game.selectedMission = (game.selectedMission + 1) % MISSIONS.length;
    } else if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
      startMission(game, MISSIONS[Number(code.slice(-1)) - 1].id);
    } else if (code === 'Enter' || code === 'Space') {
      startMission(game, MISSIONS[game.selectedMission].id);
    }
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    if (game.state === 'flying') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'flying';
    return;
  }
  if (code === 'KeyR') {
    if (game.state !== 'title') startMission(game, game.mission.id);
    return;
  }
  if (game.state === 'ended') {
    if (code === 'Enter') game.state = 'title';
    return;
  }
  if (game.state !== 'flying') return;
  if (code === 'KeyC') {
    game.view = game.view === 'chase' ? 'cockpit' : 'chase';
    setMessage(game, game.view === 'cockpit' ? 'Cockpit view' : 'Chase view', 1.5);
  } else if (code === 'KeyG') {
    game.plane.gearDown = !game.plane.gearDown;
    setMessage(game, game.plane.gearDown ? 'Gear down' : 'Gear up', 1.5);
  } else if (code === 'KeyM') {
    const muted = toggleMute(game.audio);
    setMessage(game, muted ? 'Sound off' : 'Sound on', 1.5);
  }
}

export function handleClick(game, x, y, width, height) {
  ensureAudio(game.audio);
  if (game.state === 'title') {
    const bw = 520;
    const bh = 68;
    const gap = 12;
    const startY = 188;
    const cx = width / 2;
    for (let i = 0; i < MISSIONS.length; i++) {
      const bx = cx - bw / 2;
      const by = startY + i * (bh + gap);
      if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) {
        startMission(game, MISSIONS[i].id);
        return;
      }
    }
    return;
  }
  if (game.state === 'ended') {
    if (y > height * 0.6) startMission(game, game.mission.id);
    return;
  }
  if (game.state !== 'flying') return;
  // Throttle bar on the left edge: click sets the throttle.
  const thX = 10;
  const thY = 120;
  const thH = 220;
  if (x >= thX && x <= thX + 52 && y >= thY - 26 && y <= thY + thH + 26) {
    const t = clamp(1 - (y - thY) / thH, 0, 1);
    game.plane.throttle = t;
  }
}

export function updateGame(game, input, dt) {
  game.time += dt;
  if (game.state !== 'flying') return;
  const plane = game.plane;
  const flight = input;
  const event = stepPlane(plane, flight, dt, { airfields: AIRFIELDS });
  game.elapsed += dt;

  if (game.message && game.elapsed > game.messageUntil) game.message = '';

  // Ring crossings.
  const target = nextRing(game.rings);
  if (target && ringPassed(plane, target)) {
    target.passed = true;
    const speedBonus = Math.round(clamp(plane.speed - 40, 0, 40));
    game.score += 100 + speedBonus;
    playRing(game.audio);
    const done = game.rings.filter((r) => r.passed).length;
    if (done >= game.rings.length) {
      if (game.mission.id === 'rings') {
        const bonus = Math.max(0, Math.round((game.mission.timeLimit - game.elapsed) * 5));
        game.score += bonus;
        endGame(game, 'COURSE COMPLETE!', `All ${game.rings.length} rings — time bonus +${bonus}.`, '#4ade80');
        playLanding(game.audio);
        return;
      }
      setMessage(game, 'All rings flown — now land at Tanjung Angin!', 4);
    } else {
      setMessage(game, `Ring ${done}/${game.rings.length} — +${100 + speedBonus}`, 2);
    }
  }

  // Fuel out: a dead-stick glide, and the sea is not a runway.
  if (plane.fuel <= 0 && plane.airborne && !plane.crashed) {
    setMessage(game, 'Fuel empty — glide to a runway!', 1);
  }

  if (event === 'takeoff') {
    playTakeoff(game.audio);
    setMessage(game, 'Airborne! Gear up with G when you are climbing.', 3);
  }
  if (event === 'landed') {
    const field = landingField(game.mission.id);
    const here = Object.values(AIRFIELDS).find((f) => {
      const dx = plane.x - f.x;
      const dz = plane.z - f.z;
      return Math.hypot(dx, dz) < f.runwayLength;
    });
    playLanding(game.audio);
    if (game.mission.id === 'courier' && here === AIRFIELDS.north && !nextRing(game.rings)) {
      game.score += 500;
      endGame(game, 'DELIVERY COMPLETE!', 'Cargo safe at Tanjung Angin. The island thanks you, pilot.', '#4ade80');
    } else if (game.mission.id === 'courier') {
      endGame(game, 'LANDED — BUT EARLY', 'You landed before flying all the beacon rings.', '#ffb400');
    } else {
      game.score += 200;
      endGame(game, 'LANDED SAFELY', `A smooth touchdown at ${here ? here.name : 'the island'}. +200`, '#4ade80');
    }
    return;
  }
  if (event === 'crashed') {
    playCrash(game.audio);
    const inWater = terrainHeight(plane.x, plane.z) <= 0.5;
    endGame(
      game,
      'CRASHED',
      inWater ? 'You ditched in the sea. The courier swims home.' : 'The plane came down hard. Walk it off, try again.',
      '#ff5d4d',
    );
    return;
  }

  // Time limit.
  if (game.mission.timeLimit > 0 && game.elapsed > game.mission.timeLimit) {
    endGame(game, 'OUT OF TIME', 'The sun set on this sortie. Fly it faster next time.', '#ffb400');
    return;
  }

  updateAudio(game.audio, plane);
}

export function renderGame(game, ctx, width, height) {
  const time = game.time;
  const plane = game.plane || createPlane(startState('rings'));
  const cam = makeCamera(plane, game.view);
  const project = makeProjector(cam, width, height);
  drawSky(ctx, width, height, cam, time);
  drawClouds(ctx, project, game.clouds, time);
  drawTerrain(ctx, project, plane, width, height);
  for (const field of Object.values(AIRFIELDS)) drawRunway(ctx, project, field);
  for (const ring of game.rings) {
    if (ring.passed) continue;
    drawRing(ctx, project, ring, ring === nextRing(game.rings), time);
  }
  if (game.state !== 'title') drawPlaneShadow(ctx, project, plane);

  if (game.state === 'title') {
    // The title flies a slow orbit over the home airfield behind the menu.
    drawTitle(ctx, width, height, MISSIONS, game.selectedMission, time);
    return;
  }

  if (game.view === 'cockpit') {
    drawCockpit(ctx, width, height, plane, game);
  } else {
    drawPlane(ctx, width, height, plane, time);
  }

  const hudGame = {
    mission: game.mission,
    objectiveText: objectiveText(game),
    score: game.score,
    timeText: formatTime(game.elapsed),
    message: game.message,
  };
  drawHud(ctx, width, height, plane, hudGame, time, game.view);

  if (game.state === 'paused') drawPaused(ctx, width, height);
  if (game.state === 'ended' && game.endResult) drawEnd(ctx, width, height, game.endResult);
}
