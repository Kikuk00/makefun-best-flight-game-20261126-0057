// hud.js — everything the pilot reads: the top instrument bar (ALT / SPD /
// HDG), the compass strip, fuel and throttle, the artificial horizon, the
// mission banner, and the title / pause / end screens. Canvas only, so the
// screenshots show exactly what the player sees.

import { CONFIG } from './config.js';
import { clamp } from './random.js';
import { feet, headingDeg, knots } from './physics.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(8,16,28,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size, color, align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, width, height, plane, game, time, view = 'chase') {
  const alt = feet(plane.alt);
  const spd = knots(plane.speed);
  const hdg = headingDeg(plane.heading);
  const lit = plane.speed > 1 || plane.throttle > 0.05;

  // Top instrument bar: ALT / SPD / HDG, lit amber on dark glass.
  const barW = 470;
  const barX = (width - barW) / 2;
  panel(ctx, barX, 12, barW, 62);
  const cells = [
    { name: 'ALT', val: `${alt.toLocaleString('en-US')} ft`, warn: alt < 300 && plane.airborne },
    { name: 'SPD', val: `${spd} kt`, warn: plane.speed < 26 && plane.airborne },
    { name: 'HDG', val: `${String(hdg).padStart(3, '0')}°`, warn: false },
  ];
  cells.forEach((c, i) => {
    const cx = barX + (barW / 3) * (i + 0.5);
    label(ctx, c.name, cx, 28, 12, '#8fc8ff');
    value(ctx, c.val, cx, 52, 21, c.warn ? '#ff5d4d' : lit ? '#ffd27a' : '#9aa7b5');
  });

  // Compass strip under the bar.
  ctx.save();
  ctx.beginPath();
  ctx.rect(barX + 40, 80, barW - 80, 22);
  ctx.clip();
  ctx.fillStyle = 'rgba(8,16,28,0.6)';
  ctx.fillRect(barX + 40, 80, barW - 80, 22);
  const pxPerDeg = 2.2;
  const centre = width / 2;
  for (let d = -40; d <= 40; d += 5) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = centre + d * pxPerDeg;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? '#cfe6ff' : 'rgba(207,230,255,0.4)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 80);
    ctx.lineTo(x, major ? 94 : 89);
    ctx.stroke();
    if (major) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      label(ctx, names[deg] || String(deg), x, 99, 10, '#cfe6ff');
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.moveTo(centre - 6, 78);
  ctx.lineTo(centre + 6, 78);
  ctx.lineTo(centre, 86);
  ctx.closePath();
  ctx.fill();

  // Mission banner, top-left.
  panel(ctx, 12, 12, 250, 62);
  label(ctx, game.mission.name.toUpperCase(), 24, 28, 12, '#8fc8ff', 'left');
  value(ctx, game.objectiveText, 24, 50, 15, '#ffffff', 'left');

  // Score / timer / fuel, top-right.
  panel(ctx, width - 262, 12, 250, 62);
  label(ctx, 'SCORE', width - 250, 28, 12, '#8fc8ff', 'left');
  value(ctx, String(game.score), width - 250, 50, 20, '#ffd27a', 'left');
  label(ctx, 'TIME', width - 150, 28, 12, '#8fc8ff', 'left');
  value(ctx, game.timeText, width - 150, 50, 20, '#ffffff', 'left');
  label(ctx, 'FUEL', width - 70, 28, 12, '#8fc8ff', 'left');
  const fuelW = 46;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(width - 70, 42, fuelW, 12);
  ctx.fillStyle = plane.fuel < 20 ? '#ff5d4d' : plane.fuel < 45 ? '#ffb400' : '#4ade80';
  ctx.fillRect(width - 70, 42, fuelW * (plane.fuel / 100), 12);

  // Throttle bar, left edge, with a clickable zone (game handles clicks).
  const thX = 16;
  const thY = 120;
  const thH = 220;
  panel(ctx, thX - 6, thY - 26, 52, thH + 52);
  label(ctx, 'THR', thX + 20, thY - 12, 11, '#8fc8ff');
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(thX + 12, thY, 16, thH);
  const thFill = thH * plane.throttle;
  ctx.fillStyle = plane.fuel <= 0 ? '#ff5d4d' : '#4ade80';
  ctx.fillRect(thX + 12, thY + thH - thFill, 16, thFill);
  value(ctx, `${Math.round(plane.throttle * 100)}%`, thX + 20, thY + thH + 14, 13, '#ffffff');

  // Artificial horizon, bottom-right, lit and rolling with the plane.
  // The cockpit dashboard already carries one, so skip it there.
  if (view !== 'cockpit') drawArtificialHorizon(ctx, width - 92, height - 92, 62, plane);

  // Gear + flaps state, bottom-left.
  panel(ctx, 12, height - 56, 210, 44);
  label(ctx, `GEAR ${plane.gearDown ? 'DOWN' : 'UP'}`, 24, height - 34, 13, plane.gearDown ? '#4ade80' : '#ffb400', 'left');
  label(ctx, plane.fuel <= 0 ? 'FUEL EMPTY' : 'ENGINE OK', 130, height - 34, 13, plane.fuel <= 0 ? '#ff5d4d' : '#8fc8ff', 'left');

  // Stall warning flashes when the wing is about to quit.
  if (plane.speed < CONFIG.stallSpeed && plane.airborne && Math.sin(time * 8) > 0) {
    value(ctx, '⚠ STALL — NOSE DOWN, FULL THROTTLE', width / 2, height * 0.3, 20, '#ff5d4d');
  }
  if (game.message) {
    ctx.save();
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(6,12,22,0.8)';
    ctx.strokeText(game.message, width / 2, height * 0.22);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(game.message, width / 2, height * 0.22);
    ctx.restore();
  }

  // Centre reticle.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(width / 2, height * 0.42, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width / 2 - 20, height * 0.42);
  ctx.lineTo(width / 2 - 8, height * 0.42);
  ctx.moveTo(width / 2 + 8, height * 0.42);
  ctx.lineTo(width / 2 + 20, height * 0.42);
}

export function drawArtificialHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch * r * 1.4, -r, r);
  ctx.fillStyle = '#3d8fd1';
  ctx.fillRect(-r, -r - pitchPx, r * 2, r + pitchPx);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-r, -pitchPx, r * 2, r + pitchPx);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r, -pitchPx - 1, r * 2, 2);
  ctx.restore();
  ctx.strokeStyle = '#e8f3fb';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings marker.
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy);
  ctx.lineTo(cx - r * 0.15, cy);
  ctx.moveTo(cx + r * 0.15, cy);
  ctx.lineTo(cx + r * 0.55, cy);
  ctx.stroke();
  label(ctx, 'ATT', cx, cy + r + 14, 10, '#8fc8ff');
}

// drawCockpit paints the dashboard over a first-person view.
export function drawCockpit(ctx, width, height, plane, game) {
  const dashH = Math.round(height * 0.34);
  const top = height - dashH;
  // Panel.
  const g = ctx.createLinearGradient(0, top, 0, height);
  g.addColorStop(0, '#232a33');
  g.addColorStop(1, '#12161c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, top + 26);
  ctx.quadraticCurveTo(width / 2, top - 14, width, top + 26);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
  // Windshield pillars.
  ctx.fillStyle = '#12161c';
  ctx.fillRect(width * 0.3 - 5, 0, 10, top + 30);
  ctx.fillRect(width * 0.7 - 5, 0, 10, top + 30);
  // Gauges: horizon centre, altimeter left, airspeed right, compass tape.
  drawArtificialHorizon(ctx, width / 2, top + dashH * 0.42, 58, plane);
  drawDial(ctx, width * 0.2, top + dashH * 0.42, 52, 'ALT', `${feet(plane.alt)}`, '#ffd27a');
  drawDial(ctx, width * 0.8, top + dashH * 0.42, 52, 'SPD', `${knots(plane.speed)}`, '#ffd27a');
  drawDial(ctx, width * 0.36, top + dashH * 0.78, 34, 'HDG', String(headingDeg(plane.heading)).padStart(3, '0'), '#8fc8ff');
  drawDial(ctx, width * 0.64, top + dashH * 0.78, 34, 'FUEL', `${Math.round(plane.fuel)}%`, plane.fuel < 20 ? '#ff5d4d' : '#4ade80');
  // Lit warning lamps.
  const lamps = [
    { on: plane.gearDown, color: '#4ade80', text: 'GEAR' },
    { on: plane.speed < CONFIG.stallSpeed && plane.airborne, color: '#ff5d4d', text: 'STALL' },
    { on: plane.fuel < 20, color: '#ffb400', text: 'FUEL' },
  ];
  lamps.forEach((lamp, i) => {
    const x = width / 2 - 70 + i * 70;
    const y = top + dashH * 0.14;
    ctx.fillStyle = lamp.on ? lamp.color : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, lamp.text, x, y + 22, 9, '#cfe6ff');
  });
  // Yoke.
  ctx.strokeStyle = '#3a434e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 70, height - 8);
  ctx.quadraticCurveTo(width / 2, top + dashH * 0.86, width / 2 + 70, height - 8);
  ctx.stroke();
}

function drawDial(ctx, cx, cy, r, name, text, color) {
  ctx.fillStyle = 'rgba(4,10,18,0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, name, cx, cy - r * 0.42, 10, '#8fc8ff');
  value(ctx, text, cx, cy + r * 0.22, Math.max(13, r * 0.34), color);
}

function menuButton(ctx, x, y, w, h, text, sub, selected) {
  ctx.fillStyle = selected ? 'rgba(255,180,0,0.92)' : 'rgba(8,16,28,0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffd27a' : 'rgba(140,200,255,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  value(ctx, text, x + w / 2, y + h / 2 - (sub ? 10 : 0), 20, selected ? '#1a1206' : '#ffffff');
  if (sub) label(ctx, sub, x + w / 2, y + h / 2 + 16, 13, selected ? '#4a3410' : '#bcd6ef');
}

// drawTitle paints the title screen over the live airfield scene.
export function drawTitle(ctx, width, height, missions, selected, time) {
  ctx.fillStyle = 'rgba(6,12,22,0.42)';
  ctx.fillRect(0, 0, width, height);
  const cx = width / 2;
  value(ctx, 'ANGIN BAYU', cx, 92, 58, '#ffffff');
  label(ctx, 'I S L A N D   C O U R I E R', cx, 132, 16, '#ffd27a');
  label(ctx, 'A little prop plane, a big island, and a delivery to make.', cx, 162, 15, '#dceafb');
  const bw = 520;
  const bh = 68;
  const gap = 12;
  const startY = 188;
  missions.forEach((m, i) => {
    menuButton(ctx, cx - bw / 2, startY + i * (bh + gap), bw, bh, `${i + 1} — ${m.name}`, m.blurb, i === selected);
  });
  const helpY = startY + missions.length * (bh + gap) + 14;
  panel(ctx, cx - 340, helpY, 680, 92);
  label(ctx, 'FLY IT', cx, helpY + 17, 12, '#8fc8ff');
  value(ctx, '↑↓ pitch · ←→ bank · mouse steers · wheel = throttle', cx, helpY + 40, 14, '#ffffff');
  value(ctx, 'C camera · G gear · P pause · R restart · M sound', cx, helpY + 63, 14, '#ffffff');
  label(ctx, 'Enter to fly — click a mission or press 1 / 2 / 3', cx, helpY + 112, 14, '#ffd27a');
}

// drawEnd paints the crash / landed / finished screen.
export function drawEnd(ctx, width, height, result) {
  ctx.fillStyle = 'rgba(6,12,22,0.55)';
  ctx.fillRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2 - 40;
  value(ctx, result.title, cx, cy - 60, 44, result.color);
  value(ctx, result.line, cx, cy - 8, 19, '#ffffff');
  panel(ctx, cx - 260, cy + 22, 520, 110);
  const stats = result.stats;
  label(ctx, 'SCORE', cx - 170, cy + 46, 12, '#8fc8ff');
  value(ctx, String(stats.score), cx - 170, cy + 74, 24, '#ffd27a');
  label(ctx, 'RINGS', cx, cy + 46, 12, '#8fc8ff');
  value(ctx, `${stats.rings}/${stats.ringsTotal}`, cx, cy + 74, 24, '#ffffff');
  label(ctx, 'TIME', cx + 170, cy + 46, 12, '#8fc8ff');
  value(ctx, stats.time, cx + 170, cy + 74, 24, '#ffffff');
  label(ctx, 'Press R to fly again — Enter for the title screen', cx, cy + 168, 15, '#ffd27a');
}

export function drawPaused(ctx, width, height) {
  ctx.fillStyle = 'rgba(6,12,22,0.5)';
  ctx.fillRect(0, 0, width, height);
  value(ctx, 'PAUSED', width / 2, height / 2 - 10, 40, '#ffffff');
  label(ctx, 'P to resume · R to restart', width / 2, height / 2 + 32, 15, '#ffd27a');
}
