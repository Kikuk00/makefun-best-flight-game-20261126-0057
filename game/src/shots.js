// shots.js — deterministic screenshot scenes. `?shot=<name>&seed=7` puts the
// game in a fixed, frozen pose so every screenshot is a real render of the
// game's own code, taken the same way on every machine. The game still
// renders through its normal loop; only the clock and the plane are pinned.

import { AIRFIELDS } from './config.js';
import { createPlane } from './physics.js';
import { courseRings, missionById } from './missions.js';
import { startState } from './missions.js';

export const SHOTS = {
  // Title screen: the plane circles high over the south bay, island ahead.
  start: (game) => {
    game.state = 'title';
    game.selectedMission = 1;
    game.plane = createPlane({
      x: 0,
      z: 2600,
      alt: 320,
      heading: 0,
      speed: 55,
      throttle: 0.6,
      fuel: 90,
      onGround: false,
    });
    game.plane.pitch = 0.04;
    game.rings = [];
    game.frozenTime = 6;
  },
  // Mid-flight chase view: climbing through the first ring over the river.
  play: (game) => {
    game.mission = missionById('rings');
    game.state = 'flying';
    game.plane = createPlane({
      x: -80,
      z: 1050,
      alt: 195,
      heading: -0.12,
      speed: 66,
      throttle: 0.78,
      fuel: 82,
      onGround: false,
    });
    game.plane.pitch = 0.1;
    game.plane.roll = -0.14;
    game.rings = courseRings('rings').map((r) => ({ ...r, passed: false }));
    game.score = 100;
    game.elapsed = 47;
    game.message = 'Ring 2/8 ahead';
    game.messageUntil = 999;
    game.frozenTime = 12;
  },
  // Cockpit view on final approach to Tanjung Angin, gear down, runway ahead.
  cockpit: (game) => {
    game.mission = missionById('courier');
    game.state = 'flying';
    game.view = 'cockpit';
    game.plane = createPlane({
      x: 1100,
      z: -300,
      alt: 260,
      heading: -0.3,
      speed: 48,
      throttle: 0.45,
      fuel: 46,
      onGround: false,
    });
    game.plane.pitch = -0.05;
    game.plane.gearDown = true;
    game.rings = courseRings('courier').map((r) => ({ ...r, passed: true }));
    game.score = 340;
    game.elapsed = 183;
    game.message = 'Land at Tanjung Angin';
    game.messageUntil = 999;
    game.frozenTime = 21;
  },
  // Chasing ring 2 over the green valley, island and sea behind.
  land: (game) => {
    game.mission = missionById('rings');
    game.state = 'flying';
    game.plane = createPlane({
      x: 700,
      z: 100,
      alt: 290,
      heading: -0.51,
      speed: 60,
      throttle: 0.62,
      fuel: 64,
      onGround: false,
    });
    game.plane.pitch = 0.04;
    game.plane.roll = -0.18;
    game.rings = courseRings('rings').map((r, i) => ({ ...r, passed: i < 2 }));
    game.score = 220;
    game.elapsed = 96;
    game.message = 'Ring 3/8 ahead';
    game.messageUntil = 999;
    game.frozenTime = 30;
  },
};

export function applyShot(game, name) {
  const shot = SHOTS[name];
  if (!shot) return false;
  shot(game);
  game.frozen = true;
  return true;
}

export function shotAirfield() {
  return AIRFIELDS.south;
}
