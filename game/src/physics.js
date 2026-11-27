// physics.js — the flight model: throttle, lift, stall, banking turns,
// fuel burn and ground contact. Kept deliberately simple and honest:
// speed comes from the throttle, turns come from bank, lift comes from speed.

import { CONFIG } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { terrainHeight } from './terrain.js';

export function createPlane(start) {
  return {
    x: start.x,
    z: start.z,
    alt: start.alt,
    heading: start.heading, // radians, 0 = north (-z)
    pitch: 0,
    roll: 0,
    speed: start.speed,
    throttle: start.throttle,
    verticalSpeed: 0,
    fuel: start.fuel,
    gearDown: true,
    onGround: start.onGround,
    airborne: !start.onGround,
    crashed: false,
    landed: false,
    damage: 0,
  };
}

// stepPlane advances the plane one tick. input: {pitch, roll, throttleDelta,
// throttleSet} with pitch/roll in -1..1. Returns an event string or ''.
export function stepPlane(p, input, dt, mission) {
  if (p.crashed || p.landed) return '';

  // Throttle: keyboard nudges, mouse wheel sets, Shift/Ctrl jump.
  if (typeof input.throttleSet === 'number') p.throttle = clamp(input.throttleSet, 0, 1);
  p.throttle = clamp(p.throttle + (input.throttleDelta || 0) * dt, 0, 1);

  const engineOut = p.fuel <= 0;
  const thrust = engineOut ? 0 : p.throttle;
  const targetSpeed = thrust * CONFIG.maxSpeed;
  const accel = (targetSpeed - p.speed) * (targetSpeed > p.speed ? 0.35 : CONFIG.dragRate);
  p.speed = Math.max(0, p.speed + accel * dt);

  // Fuel burns with throttle; an empty tank means a glide, not a fall.
  if (!engineOut) {
    p.fuel = Math.max(0, p.fuel - CONFIG.fuelBurn * (0.25 + p.throttle) * dt);
  }

  const stalled = p.speed < CONFIG.stallSpeed && p.alt > terrainHeight(p.x, p.z) + 3;
  const authority = stalled ? 0.35 : 1;

  // Pitch and roll ease toward the pilot's input; the plane resists a little.
  const targetPitch = clamp(input.pitch * CONFIG.maxPitch, -CONFIG.maxPitch, CONFIG.maxPitch);
  const targetRoll = clamp(input.roll * CONFIG.maxRoll, -CONFIG.maxRoll, CONFIG.maxRoll);
  p.pitch += (targetPitch - p.pitch) * Math.min(1, CONFIG.pitchRate * 2.2 * authority * dt);
  p.roll += (targetRoll - p.roll) * Math.min(1, CONFIG.rollRate * 1.6 * dt);

  // A banked turn: a coordinated turn, rate = g·tan(bank) / speed, so a
  // steep bank at low speed turns fast and a shallow bank cruises straight.
  const turnRate = clamp((-CONFIG.gravity * Math.tan(p.roll)) / Math.max(28, p.speed), -0.4, 0.4);
  p.heading = wrapAngle(p.heading + turnRate * dt);

  // Vertical speed: pitch gives climb, but only with speed; stall sinks.
  const lift = Math.sin(p.pitch) * p.speed * CONFIG.climbFactor;
  const sink = stalled ? (CONFIG.stallSpeed - p.speed) * 0.55 : 0;
  const dragSink = p.speed < 8 ? 2.2 : 0;
  p.verticalSpeed = lift - sink - dragSink;
  p.alt += p.verticalSpeed * dt;

  // Move forward along the heading.
  const fx = -Math.sin(p.heading);
  const fz = -Math.cos(p.heading);
  p.x += fx * p.speed * dt;
  p.z += fz * p.speed * dt;

  // Stay inside the island's airspace; the sea is the edge of the world.
  const r = Math.hypot(p.x, p.z);
  if (r > 3400) {
    const s = 3400 / r;
    p.x *= s;
    p.z *= s;
    p.heading = wrapAngle(p.heading + Math.PI);
  }

  // Ground contact. Only a plane that was flying can land or crash here;
  // a plane sitting on the runway is just rolling until it rotates.
  const ground = terrainHeight(p.x, p.z);
  if (p.alt <= ground + 1.2 || (p.onGround && !p.airborne)) {
    p.alt = ground + 1.2;
    if (p.airborne) {
      const gentle = p.verticalSpeed > -CONFIG.touchdownMaxSink && Math.abs(p.roll) < 0.35;
      const slowEnough = p.speed < 46;
      if (gentle && slowEnough && p.gearDown) {
        p.onGround = true;
        p.landed = true;
        p.pitch = 0;
        p.roll = 0;
        p.verticalSpeed = 0;
        return 'landed';
      }
      p.crashed = true;
      p.damage = 100;
      return 'crashed';
    }
    // Rolling on the ground: stay planted until rotation speed.
    p.verticalSpeed = 0;
    p.pitch = 0;
  } else if (p.alt > ground + 4) {
    p.onGround = false;
  }

  // Take-off roll: on the ground, speed builds, then the nose lifts.
  if (p.onGround && !p.airborne) {
    if (p.speed > 30 && input.pitch > 0.25) {
      p.airborne = true;
      p.onGround = false;
      return 'takeoff';
    }
  }
  if (p.alt > ground + 10) p.airborne = true;
  return '';
}

// planeForward returns the unit forward vector from heading and pitch.
export function planeForward(p) {
  const cp = Math.cos(p.pitch);
  return {
    x: -Math.sin(p.heading) * cp,
    y: Math.sin(p.pitch),
    z: -Math.cos(p.heading) * cp,
  };
}

export function knots(speedMs) {
  return Math.round(speedMs * 1.94384);
}

export function feet(altM) {
  return Math.round(altM * 3.28084);
}

export function headingDeg(headingRad) {
  let d = ((-headingRad * 180) / Math.PI) % 360;
  if (d < 0) d += 360;
  return Math.round(d);
}
