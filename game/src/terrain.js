// terrain.js — Pulau Angin: a seeded island heightfield, two airfields,
// a river valley, a town, farm patchwork and the sky-ring course.
// Everything here is pure math from the seed: no loaded assets.

import { AIRFIELDS, CONFIG } from './config.js';
import { clamp, fractalNoise2D, lerp, mulberry32, valueNoise2D } from './random.js';

const SEED = CONFIG.worldSeed;

// islandMask falls from 1 in the middle to 0 out at sea.
export function islandMask(x, z) {
  const r = Math.hypot(x * 0.92, z) / CONFIG.islandRadius;
  const edge = 1 - clamp((r - 0.72) / 0.28, 0, 1);
  return edge * edge * (3 - 2 * edge);
}

// distanceFromRunway returns metres from (x,z) to the centreline segment
// of the given airfield, plus how far along it (0..1 inside the strip).
function runwayFrame(field, x, z) {
  const dx = x - field.x;
  const dz = z - field.z;
  const along = -Math.sin(field.heading) * dx + -Math.cos(field.heading) * dz;
  const across = Math.cos(field.heading) * dx + -Math.sin(field.heading) * dz;
  return { along, across };
}

export function distanceToRunway(field, x, z) {
  const f = runwayFrame(field, x, z);
  const half = field.runwayLength / 2;
  const alongClamped = clamp(f.along, -half, half);
  const dz = f.along - alongClamped;
  return Math.hypot(f.across, dz);
}

export function onRunway(field, x, z) {
  const f = runwayFrame(field, x, z);
  return Math.abs(f.along) <= field.runwayLength / 2 && Math.abs(f.across) <= field.runwayWidth / 2;
}

export function runwayPoint(field, t) {
  // t: 0 at the south threshold, 1 at the north threshold.
  const half = field.runwayLength / 2;
  const along = (t - 0.5) * field.runwayLength;
  const dirX = -Math.sin(field.heading);
  const dirZ = -Math.cos(field.heading);
  return { x: field.x + dirX * along, z: field.z + dirZ * along };
}

// terrainHeight is the ground in metres at world (x, z).
export function terrainHeight(x, z) {
  const mask = islandMask(x, z);
  if (mask <= 0) return -6; // open sea
  let h = fractalNoise2D(x, z, SEED) * CONFIG.maxTerrainHeight;
  // A river valley carving from the north hills down to the south bay.
  const riverX = 420 + Math.sin(z * 0.0011) * 260;
  const riverDist = Math.abs(x - riverX);
  const valley = clamp(1 - riverDist / 260, 0, 1);
  h = lerp(h, 6, valley * valley * 0.75);
  // Rolling foothills in the west, a tall ridge in the north-east.
  const ridge = valueNoise2D(x + 900, z - 700, 900, SEED + 55);
  h += ridge * ridge * 90 * mask;
  h *= 0.35 + 0.65 * mask;
  // Flatten the ground under each runway so take-off and landing work, and
  // carve a valley along each runway's axis so every approach is flyable:
  // the bowl reaches three times further along the strip than across it,
  // so the hills stay for drama but never block the final.
  for (const field of Object.values(AIRFIELDS)) {
    const f = runwayFrame(field, x, z);
    const bowl = Math.hypot(f.along / 3, f.across);
    const flat = 1 - clamp((bowl - 250) / 600, 0, 1);
    h = lerp(h, field.elevation, flat * flat);
  }
  // The town shelf near Bayu Selatan stays low and buildable.
  const townDist = Math.hypot(x - 260, z - 1380);
  const townFlat = 1 - clamp((townDist - 180) / 320, 0, 1);
  h = lerp(h, 20, townFlat * townFlat * 0.8);
  if (h < 0 && mask > 0.05) h = 0.5; // beach ring, never below sea on land
  return h;
}

// groundKind classifies a spot for the painter: water, sand, field, forest,
// town, rock or grass, plus a shade value for patchwork variety.
export function groundKind(x, z) {
  const h = terrainHeight(x, z);
  if (h <= 0.5) return { kind: 'water', shade: 0 };
  if (h <= 3.5) return { kind: 'sand', shade: valueNoise2D(x, z, 90, SEED + 9) };
  const patch = valueNoise2D(x, z, 260, SEED + 31);
  const forest = valueNoise2D(x, z, 180, SEED + 47);
  if (h > 190) return { kind: 'rock', shade: valueNoise2D(x, z, 140, SEED + 3) };
  const townDist = Math.hypot(x - 260, z - 1380);
  if (townDist < 260) return { kind: 'town', shade: valueNoise2D(x, z, 60, SEED + 77) };
  if (forest > 0.62 && patch > 0.35) return { kind: 'forest', shade: forest };
  if (patch > 0.58) {
    // Farm patchwork: gold, pale green and tilled brown by cell.
    const cell = Math.floor(x / 240) + Math.floor(z / 240) * 7;
    const pick = ((cell % 5) + 5) % 5;
    return { kind: 'field', shade: pick / 4 };
  }
  return { kind: 'grass', shade: valueNoise2D(x, z, 320, SEED + 21) };
}

export function isWater(x, z) {
  return terrainHeight(x, z) <= 0.5;
}

// buildRingCourse lays the 8 sky rings in a loop over the island's landmarks.
export function buildRingCourse() {
  const rng = mulberry32(SEED * 13 + 5);
  const spots = [
    { x: 0, z: 900, alt: 180 },
    { x: 620, z: 200, alt: 230 },
    { x: 1150, z: -700, alt: 260 },
    { x: 1450, z: -1550, alt: 170 }, // over Tanjung Angin
    { x: 500, z: -1900, alt: 300 },
    { x: -700, z: -1400, alt: 330 },
    { x: -1150, z: -300, alt: 240 },
    { x: -600, z: 1100, alt: 200 },
  ];
  return spots.map((s, i) => {
    const x = s.x + (rng() - 0.5) * 40;
    const z = s.z + (rng() - 0.5) * 40;
    // Rings always hang clear of the ground beneath them.
    const y = Math.max(s.alt, terrainHeight(x, z) + 110);
    return {
      index: i,
      x,
      z,
      y,
      radius: CONFIG.ringRadius,
      passed: false,
    };
  });
}

// buildClouds returns soft billboard clouds floating above the island.
export function buildClouds() {
  const rng = mulberry32(SEED * 29 + 11);
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const r = 300 + rng() * 2400;
    clouds.push({
      x: Math.cos(a) * r,
      z: Math.sin(a) * r * 0.9,
      y: 480 + rng() * 260,
      size: 120 + rng() * 220,
      puffs: 3 + Math.floor(rng() * 3),
      seed: rng() * 100,
    });
  }
  return clouds;
}

// nearestAirfield returns the field (and distance) closest to (x, z).
export function nearestAirfield(x, z) {
  let best = null;
  let bestD = Infinity;
  for (const field of Object.values(AIRFIELDS)) {
    const d = Math.hypot(x - field.x, z - field.z);
    if (d < bestD) {
      bestD = d;
      best = field;
    }
  }
  return { field: best, distance: bestD };
}
