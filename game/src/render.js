// render.js — draws the whole world on one canvas: sky, sun, clouds,
// the island terrain mesh, runways, sky rings and the courier plane.
// All art is drawn in code; no image file is loaded.

import { CONFIG } from './config.js';
import { clamp, lerp } from './random.js';
import { groundKind, isWater, terrainHeight } from './terrain.js';

const GROUND_COLORS = {
  water: ['#1d6fb8', '#2b84c9'],
  sand: ['#e3cf9a', '#d9c184'],
  grass: ['#5da244', '#6fb154', '#54923c'],
  field: ['#d9b45c', '#8fae4e', '#c98f4e', '#7fae62'],
  forest: ['#2f6b2e', '#3a7d33'],
  town: ['#b9a89a', '#c7b3a4'],
  rock: ['#8a7f72', '#9a8d7d'],
};

// makeCamera builds the chase camera behind the plane.
export function makeCamera(plane, view) {
  const fx = -Math.sin(plane.heading);
  const fz = -Math.cos(plane.heading);
  const fp = { x: fx * Math.cos(plane.pitch), y: Math.sin(plane.pitch), z: fz * Math.cos(plane.pitch) };
  if (view === 'cockpit') {
    const eye = { x: plane.x + fx * 2.2, y: plane.alt + 1.6, z: plane.z + fz * 2.2 };
    return { eye, forward: fp, roll: plane.roll, pitch: plane.pitch };
  }
  const back = CONFIG.chaseDistance;
  const eye = {
    x: plane.x - fx * back,
    y: plane.alt + CONFIG.chaseHeight - Math.sin(plane.pitch) * 6,
    z: plane.z - fz * back,
  };
  const ground = terrainHeight(eye.x, eye.z);
  if (eye.y < ground + 6) eye.y = ground + 6;
  const look = { x: plane.x + fx * 60, y: plane.alt + 2, z: plane.z + fz * 60 };
  const forward = normalize({
    x: look.x - eye.x,
    y: look.y - eye.y,
    z: look.z - eye.z,
  });
  return { eye, forward, roll: plane.roll * 0.45, pitch: plane.pitch };
}

function normalize(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

// makeProjector returns project(x, y, z) -> {sx, sy, depth} | null.
export function makeProjector(cam, width, height) {
  const fwd = cam.forward;
  const worldUp = { x: 0, y: 1, z: 0 };
  let right = cross(fwd, worldUp);
  if (Math.hypot(right.x, right.y, right.z) < 0.01) right = { x: 1, y: 0, z: 0 };
  right = normalize(right);
  let up = normalize(cross(right, fwd));
  // Roll the camera: rotate right/up around the forward axis.
  const cr = Math.cos(cam.roll || 0);
  const sr = Math.sin(cam.roll || 0);
  const r2 = {
    x: right.x * cr + up.x * sr,
    y: right.y * cr + up.y * sr,
    z: right.z * cr + up.z * sr,
  };
  const u2 = {
    x: up.x * cr - right.x * sr,
    y: up.y * cr - right.y * sr,
    z: up.z * cr - right.z * sr,
  };
  const focal = height * CONFIG.focalScale;
  const cx0 = width / 2;
  const cy0 = height * 0.52;
  return function project(x, y, z) {
    const dx = x - cam.eye.x;
    const dy = y - cam.eye.y;
    const dz = z - cam.eye.z;
    const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
    if (cz < 4) return null;
    const px = dx * r2.x + dy * r2.y + dz * r2.z;
    const py = dx * u2.x + dy * u2.y + dz * u2.z;
    return { sx: cx0 + (px / cz) * focal, sy: cy0 - (py / cz) * focal, depth: cz };
  };
}

function groundColor(kind, shade, sun) {
  const pal = GROUND_COLORS[kind];
  const c = pal[Math.min(pal.length - 1, Math.floor(shade * pal.length))];
  if (sun <= 0.98) return c;
  return shadeColor(c, sun);
}

function shadeColor(hex, f) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const m = clamp(f, 0.7, 1.15);
  const mix = (v) => clamp(Math.round(v * m), 0, 255);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}

export function drawSky(ctx, width, height, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, '#2f6fd0');
  g.addColorStop(0.45, '#7db3e8');
  g.addColorStop(0.62, '#cfe6f7');
  g.addColorStop(1, '#e8f3fb');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // Sun, fixed in the west sky.
  const sunDir = normalize({ x: -0.55, y: 0.42, z: -0.35 });
  const fwd = cam.forward;
  const dot = sunDir.x * fwd.x + sunDir.y * fwd.y + sunDir.z * fwd.z;
  if (dot > 0.05) {
    const sx = width / 2 + (sunDir.x * 1.6 - fwd.x) * width * 0.9;
    const sy = height * 0.42 - (sunDir.y - fwd.y * 0.4) * height * 0.9;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 130);
    glow.addColorStop(0, 'rgba(255,246,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,226,140,0.55)');
    glow.addColorStop(1, 'rgba(255,226,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 140, sy - 140, 280, 280);
    ctx.fillStyle = '#fff8d0';
    ctx.beginPath();
    ctx.arc(sx, sy, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  // A few distant birds, for scale.
  ctx.strokeStyle = 'rgba(40,50,70,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const bx = width * (0.2 + i * 0.22) + Math.sin(time * 0.3 + i * 2) * 12;
    const by = height * (0.16 + i * 0.03);
    ctx.beginPath();
    ctx.moveTo(bx - 8, by);
    ctx.quadraticCurveTo(bx - 2, by - 6, bx, by);
    ctx.quadraticCurveTo(bx + 2, by - 6, bx + 8, by);
    ctx.stroke();
  }
}

export function drawClouds(ctx, project, clouds, time) {
  for (const c of clouds) {
    const p = project(c.x, c.y + Math.sin(time * 0.1 + c.seed) * 6, c.z);
    if (!p || p.depth > 5200) continue;
    const s = (c.size / p.depth) * 520;
    if (s < 4) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (let i = 0; i < c.puffs; i++) {
      const ox = Math.sin(c.seed + i * 2.3) * s * 0.55;
      const oy = Math.cos(c.seed * 1.7 + i) * s * 0.16;
      const r = s * (0.32 + 0.1 * Math.sin(c.seed + i));
      ctx.beginPath();
      ctx.ellipse(p.sx + ox, p.sy + oy, r * 1.5, r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// drawTerrain paints the island as a projected grid, far rows first.
export function drawTerrain(ctx, project, plane, width, height) {
  const fwdX = -Math.sin(plane.heading);
  const fwdZ = -Math.cos(plane.heading);
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const rows = 30;
  const cols = 30;
  // Distance bands grow with range so near ground stays detailed.
  const dists = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    dists.push(40 + t * t * 2900);
  }
  const halfWidths = dists.map((d) => 120 + d * 0.62);
  // Precompute grid points.
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const row = [];
    const d = dists[r];
    const hw = halfWidths[r];
    for (let c = 0; c <= cols; c++) {
      const lat = -hw + (2 * hw * c) / cols;
      const wx = plane.x + fwdX * d + rightX * lat;
      const wz = plane.z + fwdZ * d + rightZ * lat;
      const wy = terrainHeight(wx, wz);
      row.push({ p: project(wx, wy, wz), kind: groundKind(wx, wz), wx, wz, wy });
    }
    grid.push(row);
  }
  // Paint far to near, left to right.
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      const a = grid[r][c];
      const b = grid[r][c + 1];
      const d2 = grid[r + 1][c + 1];
      const e = grid[r + 1][c];
      if (!a.p || !b.p || !d2.p || !e.p) continue;
      const sun = 0.92 + 0.14 * clamp((a.wy - 40) / 200, -0.5, 1);
      ctx.fillStyle = groundColor(a.kind.kind, a.kind.shade, sun);
      ctx.beginPath();
      ctx.moveTo(a.p.sx, a.p.sy);
      ctx.lineTo(b.p.sx, b.p.sy);
      ctx.lineTo(d2.p.sx, d2.p.sy);
      ctx.lineTo(e.p.sx, e.p.sy);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Sea horizon wash: anything unpainted far away is water.
  ctx.fillStyle = 'rgba(29,111,184,0.0)';
}

// drawRunway paints one airfield's strip with centre dashes and thresholds.
export function drawRunway(ctx, project, field) {
  const half = field.runwayLength / 2;
  const wHalf = field.runwayWidth / 2;
  const dirX = -Math.sin(field.heading);
  const dirZ = -Math.cos(field.heading);
  const perpX = Math.cos(field.heading);
  const perpZ = -Math.sin(field.heading);
  const corner = (along, across) => {
    const x = field.x + dirX * along + perpX * across;
    const z = field.z + dirZ * along + perpZ * across;
    return project(x, field.elevation + 1.5, z);
  };
  const p1 = corner(-half, -wHalf);
  const p2 = corner(half, -wHalf);
  const p3 = corner(half, wHalf);
  const p4 = corner(-half, wHalf);
  if (!p1 || !p2 || !p3 || !p4) return;
  ctx.fillStyle = '#3d4148';
  ctx.beginPath();
  ctx.moveTo(p1.sx, p1.sy);
  ctx.lineTo(p2.sx, p2.sy);
  ctx.lineTo(p3.sx, p3.sy);
  ctx.lineTo(p4.sx, p4.sy);
  ctx.closePath();
  ctx.fill();
  // Centre dashes.
  ctx.fillStyle = '#f5f5f0';
  const dashes = 12;
  for (let i = 0; i < dashes; i++) {
    const t0 = -half + (i / dashes) * field.runwayLength + 8;
    const t1 = t0 + 26;
    const a = corner(t0, -1.6);
    const b = corner(t1, -1.6);
    const d = corner(t1, 1.6);
    const e = corner(t0, 1.6);
    if (!a || !b || !d || !e) continue;
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.lineTo(d.sx, d.sy);
    ctx.lineTo(e.sx, e.sy);
    ctx.closePath();
    ctx.fill();
  }
  // Threshold bars at both ends.
  for (const end of [-half + 14, half - 14]) {
    for (let k = -2; k <= 2; k++) {
      const a = corner(end - 10, k * 7 - 2.4);
      const b = corner(end + 10, k * 7 - 2.4);
      const d = corner(end + 10, k * 7 + 2.4);
      const e = corner(end - 10, k * 7 + 2.4);
      if (!a || !b || !d || !e) continue;
      ctx.fillStyle = '#f5f5f0';
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(d.sx, d.sy);
      ctx.lineTo(e.sx, e.sy);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// drawRing paints one sky ring as a glowing projected circle.
export function drawRing(ctx, project, ring, isNext, time) {
  const centre = project(ring.x, ring.y, ring.z);
  if (!centre) return;
  const pts = [];
  const steps = 20;
  // Ring plane faces the course direction: use world X and Y as its axes,
  // tilted slightly so it reads as a circle from the chase camera.
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const px = ring.x + Math.cos(a) * ring.radius;
    const py = ring.y + Math.sin(a) * ring.radius;
    const p = project(px, py, ring.z);
    if (p) pts.push(p);
  }
  if (pts.length < 6) return;
  const pulse = isNext ? 0.75 + 0.25 * Math.sin(time * 4) : 0.55;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.lineWidth = isNext ? 10 : 6;
  ctx.strokeStyle = isNext ? '#ffb400' : '#29c7e8';
  ctx.shadowColor = isNext ? '#ffb400' : '#29c7e8';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (const p of pts) ctx.lineTo(p.sx, p.sy);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  if (isNext) {
    const topY = Math.min(...pts.map((p) => p.sy));
    const labelText = `RING ${ring.index + 1} — ${Math.round(centre.depth)} m`;
    ctx.save();
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(6,12,22,0.85)';
    ctx.strokeText(labelText, centre.sx, topY - 12);
    ctx.fillStyle = '#fff';
    ctx.fillText(labelText, centre.sx, topY - 12);
    ctx.restore();
  }
}

// drawPlaneShadow drops the plane's shadow on the ground below it.
export function drawPlaneShadow(ctx, project, plane) {
  const ground = terrainHeight(plane.x, plane.z);
  const p = project(plane.x, ground + 1, plane.z);
  if (!p) return;
  const h = Math.max(10, plane.alt - ground);
  const s = clamp(900 / h, 6, 60);
  ctx.fillStyle = `rgba(20,30,20,${clamp(0.35 - h / 900, 0.08, 0.3)})`;
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy, s * 1.9, s * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

// drawPlane draws the courier plane in chase view, banked with the roll.
export function drawPlane(ctx, width, height, plane, time) {
  const cx = width / 2;
  const cy = height * 0.66;
  const s = Math.min(width, height) / 620;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.9);
  ctx.scale(s, s);
  // Prop blur at the nose (top of the drawing, plane flies up-screen).
  const spin = 0.6 + 0.4 * Math.sin(time * 40);
  ctx.fillStyle = `rgba(200,210,220,${0.25 + 0.2 * spin})`;
  ctx.beginPath();
  ctx.ellipse(0, -118, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tailplane.
  ctx.fillStyle = '#c8442c';
  ctx.beginPath();
  ctx.moveTo(-52, 96);
  ctx.lineTo(52, 96);
  ctx.lineTo(34, 74);
  ctx.lineTo(-34, 74);
  ctx.closePath();
  ctx.fill();
  // Main wings.
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath();
  ctx.moveTo(-118, 18);
  ctx.lineTo(118, 18);
  ctx.lineTo(96, -14);
  ctx.lineTo(-96, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8442c';
  ctx.fillRect(-118, 6, 26, 12);
  ctx.fillRect(92, 6, 26, 12);
  // Wing walk lines and registration.
  ctx.fillStyle = '#2b3a4a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PK-AB1', -58, 8);
  ctx.fillText('PK-AB1', 58, 8);
  // Fuselage: cream body, red cheatline, blue belly.
  ctx.fillStyle = '#f2ede2';
  ctx.beginPath();
  ctx.moveTo(0, -122);
  ctx.quadraticCurveTo(20, -70, 22, 10);
  ctx.quadraticCurveTo(22, 70, 12, 108);
  ctx.lineTo(-12, 108);
  ctx.quadraticCurveTo(-22, 70, -22, 10);
  ctx.quadraticCurveTo(-20, -70, 0, -122);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8442c';
  ctx.fillRect(-21, -18, 42, 7);
  ctx.fillStyle = '#2f6fd0';
  ctx.beginPath();
  ctx.moveTo(-16, 88);
  ctx.lineTo(16, 88);
  ctx.lineTo(12, 108);
  ctx.lineTo(-12, 108);
  ctx.closePath();
  ctx.fill();
  // Cockpit windows.
  ctx.fillStyle = '#1c2f45';
  ctx.beginPath();
  ctx.moveTo(-13, -84);
  ctx.quadraticCurveTo(0, -96, 13, -84);
  ctx.lineTo(11, -58);
  ctx.lineTo(-11, -58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(-9, -80);
  ctx.quadraticCurveTo(0, -88, 9, -80);
  ctx.lineTo(7, -64);
  ctx.lineTo(-7, -64);
  ctx.closePath();
  ctx.fill();
  // Tail fin.
  ctx.fillStyle = '#c8442c';
  ctx.beginPath();
  ctx.moveTo(0, 104);
  ctx.lineTo(-14, 128);
  ctx.lineTo(14, 128);
  ctx.closePath();
  ctx.fill();
  // Nav lights: red left, green right, white strobe blinking.
  ctx.fillStyle = '#ff2d2d';
  ctx.beginPath();
  ctx.arc(-118, 12, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2dff5e';
  ctx.beginPath();
  ctx.arc(118, 12, 4, 0, Math.PI * 2);
  ctx.fill();
  if (Math.sin(time * 6) > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 128, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
