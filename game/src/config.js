// config.js — every tunable number for Angin Bayu, in one place.
// Units: metres, seconds, knots for display, degrees for headings.

export const CONFIG = {
  worldSeed: 7,
  islandRadius: 2800,
  seaLevel: 0,
  maxTerrainHeight: 320,
  // Flight model
  maxSpeed: 92, // m/s at full throttle, level flight
  cruiseSpeed: 62,
  stallSpeed: 26,
  accelRate: 9,
  dragRate: 0.22,
  pitchRate: 0.55, // rad/s at full deflection
  rollRate: 1.5, // rad/s
  maxPitch: 0.55,
  maxRoll: 1.1,
  gravity: 9.81,
  climbFactor: 0.85,
  fuelCapacity: 100,
  fuelBurn: 0.55, // per second at full throttle
  // Camera
  chaseDistance: 26,
  chaseHeight: 7,
  focalScale: 0.95,
  // Rings
  ringRadius: 55,
  ringScore: 100,
  // Landing
  touchdownMaxSink: 6,
  landingScore: 500,
  // Scoring
  timeBonusPerSecond: 5,
};

export const AIRFIELDS = {
  // Airfield A: "Bayu Selatan" — home base, runway heading north (0 deg).
  south: {
    name: 'Bayu Selatan',
    x: 0,
    z: 1750,
    heading: 0,
    runwayLength: 700,
    runwayWidth: 46,
    elevation: 18,
  },
  // Airfield B: "Tanjung Angin" — north-east strip across the bay.
  north: {
    name: 'Tanjung Angin',
    x: 1450,
    z: -1550,
    heading: 0.35,
    runwayLength: 620,
    runwayWidth: 42,
    elevation: 24,
  },
};

export const MISSIONS = [
  {
    id: 'rings',
    name: 'Ring Course',
    short: 'RINGS',
    blurb: 'Thread all 8 sky rings over the island, fast and clean.',
    timeLimit: 240,
    fuel: 100,
  },
  {
    id: 'courier',
    name: 'Courier Run',
    short: 'COURIER',
    blurb: 'Take off from Bayu Selatan, fly the 3 beacon rings, land at Tanjung Angin.',
    timeLimit: 420,
    fuel: 100,
  },
  {
    id: 'free',
    name: 'Free Flight',
    short: 'FREE',
    blurb: 'No timer, no course. Explore the island, chase the rings, land anywhere flat.',
    timeLimit: 0,
    fuel: 100,
  },
];

export const CONTROLS = {
  pitchUp: ['ArrowUp', 'KeyW'],
  pitchDown: ['ArrowDown', 'KeyS'],
  rollLeft: ['ArrowLeft', 'KeyA'],
  rollRight: ['ArrowRight', 'KeyD'],
};
