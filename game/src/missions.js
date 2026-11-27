// missions.js — the three sorties: where the plane starts, what the rings
// are for, and what counts as done. A mission is data; game.js runs it.

import { AIRFIELDS, CONFIG, MISSIONS } from './config.js';
import { buildRingCourse } from './terrain.js';

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}

// startState returns the plane's starting pose for a mission.
export function startState(missionId) {
  const south = AIRFIELDS.south;
  if (missionId === 'rings') {
    return {
      x: south.x,
      z: south.z + south.runwayLength / 2 - 60,
      alt: south.elevation + 1.2,
      heading: south.heading,
      speed: 0,
      throttle: 0,
      fuel: 100,
      onGround: true,
    };
  }
  if (missionId === 'courier') {
    return {
      x: south.x,
      z: south.z + south.runwayLength / 2 - 60,
      alt: south.elevation + 1.2,
      heading: south.heading,
      speed: 0,
      throttle: 0,
      fuel: 100,
      onGround: true,
    };
  }
  // Free flight starts already airborne, high over the south bay.
  return {
    x: 0,
    z: 1200,
    alt: 260,
    heading: 0.5,
    speed: 58,
    throttle: 0.65,
    fuel: 100,
    onGround: false,
  };
}

// courseRings returns the rings a mission uses, in fly order.
export function courseRings(missionId) {
  const all = buildRingCourse();
  if (missionId === 'rings') return all;
  if (missionId === 'courier') return [all[1], all[2], all[3]];
  return all; // free flight: every ring is a bonus
}

// nextRing returns the first ring not yet passed, or null.
export function nextRing(rings) {
  return rings.find((r) => !r.passed) || null;
}

// ringPassed checks whether the plane flew through the ring's disc.
export function ringPassed(plane, ring) {
  const dx = plane.x - ring.x;
  const dz = plane.z - ring.z;
  const dy = plane.alt - ring.y;
  // The ring faces along the course (roughly north-south), so the crossing
  // counts when the plane is near its plane and inside the disc.
  if (Math.abs(dz) > 50) return false;
  const radial = Math.hypot(dx, dy);
  return radial < ring.radius * 0.92;
}

// landingField is where a mission must end on the ground, or null.
export function landingField(missionId) {
  if (missionId === 'courier') return AIRFIELDS.north;
  return null;
}

export function missionTimeLimit(missionId) {
  return missionById(missionId).timeLimit;
}

export function maxFuel() {
  return CONFIG.fuelCapacity;
}
