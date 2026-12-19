// The instruments: compass tape, speed and altitude readouts, throttle and
// fuel, the ring guidance, the approach bars and the messages. Warm amber on
// glass, thin strokes, so it looks flown rather than drawn.
import { PALETTE, PLANE, RUNWAY, VIEW } from './config.js';
import { project } from './render.js';

const TAU = Math.PI * 2;
const amber = (alpha) => `rgba(${PALETTE.hud.join(',')}, ${alpha})`;
const dim = (alpha) => `rgba(${PALETTE.hudDim.join(',')}, ${alpha})`;

const DEG = 180 / Math.PI;
const compassLabel = (deg) => String(Math.round(((deg % 360) + 360) % 360)).padStart(3, '0');

// One vertical tape: ticks every `minor`, numbered every `major`, scrolling
// with `value`. `side` is 'left' (ticks reach right, toward the screen) or
// 'right' (mirrored). The current value sits in a box on the tape's midline.
function tape(ctx, x, y, height, value, minor, major, side, currentText) {
  const span = height / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - height, y - span, height * 2, height);
  ctx.clip();
  const pixelsPer = height / (major * 5);
  const font = `600 ${Math.round(height * 0.062)}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = side === 'left' ? 'left' : 'right';
  const base = Math.floor(value / minor) * minor;
  for (let v = base - major * 4; v <= base + major * 4; v += minor) {
    const py = y + (value - v) * pixelsPer;
    if (py < y - span - 10 || py > y + span + 10) continue;
    const isMajor = Math.round(v / minor) % Math.round(major / minor) === 0;
    const reach = side === 'left' ? 1 : -1;
    ctx.strokeStyle = amber(isMajor ? 0.8 : 0.35);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + reach * (isMajor ? 13 : 6), py);
    ctx.stroke();
    if (isMajor) {
      ctx.fillStyle = amber(0.8);
      ctx.font = font;
      ctx.fillText(String(Math.round(v)), x + reach * 19, py);
    }
  }
  ctx.restore();

  // The readout box: the value you are flying right now.
  const boxW = height * 0.56, boxH = height * 0.15;
  ctx.fillStyle = 'rgba(12, 10, 16, 0.62)';
  ctx.strokeStyle = amber(0.95);
  ctx.lineWidth = 1.6;
  ctx.fillRect(x - boxW / 2, y - boxH / 2, boxW, boxH);
  ctx.strokeRect(x - boxW / 2, y - boxH / 2, boxW, boxH);
  ctx.fillStyle = amber(1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(height * 0.082)}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(currentText, x, y);
}

function bar(ctx, x, y, width, height, value, colour, label) {
  ctx.fillStyle = 'rgba(12, 10, 16, 0.5)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, width * Math.max(0, Math.min(1, value)), height);
  ctx.strokeStyle = amber(0.55);
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  ctx.fillStyle = amber(0.8);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.font = `600 ${Math.round(height * 0.95)}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(label, x, y - 5);
}

export function drawHud(ctx, w, h, game) {
  const plane = game.plane;
  const u = h / 720;
  ctx.save();

  // Soft dark scrims under the instruments, so amber stays readable over
  // both the bright horizon and the dark sea.
  const leftScrim = ctx.createLinearGradient(0, 0, w * 0.24, 0);
  leftScrim.addColorStop(0, 'rgba(10, 8, 14, 0.42)');
  leftScrim.addColorStop(1, 'rgba(10, 8, 14, 0)');
  ctx.fillStyle = leftScrim;
  ctx.fillRect(0, h * 0.24, w * 0.24, h * 0.5);
  const rightScrim = ctx.createLinearGradient(w, 0, w * 0.76, 0);
  rightScrim.addColorStop(0, 'rgba(10, 8, 14, 0.42)');
  rightScrim.addColorStop(1, 'rgba(10, 8, 14, 0)');
  ctx.fillStyle = rightScrim;
  ctx.fillRect(w * 0.76, h * 0.24, w * 0.24, h * 0.5);
  const topScrim = ctx.createLinearGradient(0, 0, 0, h * 0.2);
  topScrim.addColorStop(0, 'rgba(10, 8, 14, 0.4)');
  topScrim.addColorStop(1, 'rgba(10, 8, 14, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, w, h * 0.2);

  // Compass tape across the top: a tick every 5 degrees, numbers every 30.
  const tapeH = 64 * u;
  const heading = ((plane.heading * DEG) % 360 + 360) % 360;
  ctx.save();
  ctx.translate(w / 2, 20 * u);
  const span = 140;
  const half = w * 0.34;
  ctx.strokeStyle = amber(0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-half, tapeH);
  ctx.lineTo(half, tapeH);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let deg = Math.ceil((heading - span) / 5) * 5; deg <= heading + span; deg += 5) {
    const x = ((deg - heading) / span) * half;
    const major = ((deg % 30) + 30) % 30 === 0;
    ctx.strokeStyle = amber(major ? 0.8 : 0.3);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, tapeH);
    ctx.lineTo(x, tapeH - (major ? 14 : 7) * u);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = amber(0.85);
      ctx.font = `600 ${11 * u}px "SF Mono", Menlo, Consolas, monospace`;
      const norm = ((deg % 360) + 360) % 360;
      const card = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[norm];
      ctx.fillText(card ?? compassLabel(norm), x, tapeH + 4 * u);
    }
  }
  ctx.restore();
  ctx.fillStyle = amber(1);
  ctx.beginPath();
  ctx.moveTo(w / 2, 20 * u + tapeH - 16 * u);
  ctx.lineTo(w / 2 - 6 * u, 20 * u + tapeH - 24 * u);
  ctx.lineTo(w / 2 + 6 * u, 20 * u + tapeH - 24 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(10, 8, 12, 0.45)';
  ctx.fillRect(w / 2 - w * 0.13, 20 * u + tapeH + 2 * u, w * 0.26, 18 * u);
  ctx.fillStyle = amber(1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${13 * u}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(`HDG ${compassLabel(heading)}  ·  EMBER COAST`, w / 2, 20 * u + tapeH + 11 * u);

  // Speed on the left, altitude on the right.
  tape(ctx, 140 * u, h * 0.46, 190 * u, plane.speed * 1.94, 10, 50, 'left', `${Math.round(plane.speed * 1.94)} KT`);
  tape(ctx, w - 140 * u, h * 0.46, 190 * u, plane.y * 3.28, 50, 250, 'right', `${Math.round(plane.y * 3.28)} FT`);

  // Vertical speed, as a signed number under the altitude tape.
  const vs = plane.vertical;
  ctx.fillStyle = amber(0.9);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = `600 ${12 * u}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(`VS ${vs >= 0 ? '+' : ''}${vs.toFixed(1)} M/S`, w - 140 * u, h * 0.46 + 108 * u);

  // Attitude: a pitch ladder around the horizon, a flight-path marker from
  // the real velocity vector, and a bank arc across the middle.
  const focal = (w / 2) / Math.tan(VIEW.fov / 2);
  const horizon = h * VIEW.horizon + game.camera.pitch * h * 0.9;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${10 * u}px "SF Mono", Menlo, Consolas, monospace`;
  for (let deg = -30; deg <= 30; deg += 10) {
    if (deg === 0) continue;
    const py = horizon - Math.tan((deg * Math.PI) / 180) * focal;
    if (py < h * 0.14 || py > h * 0.94) continue;
    const halfW = (deg % 20 === 0 ? 52 : 32) * u;
    const gap = 42 * u;
    ctx.strokeStyle = amber(deg > 0 ? 0.34 : 0.26);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - halfW - gap, py);
    ctx.lineTo(w / 2 - gap, py);
    ctx.moveTo(w / 2 + gap, py);
    ctx.lineTo(w / 2 + halfW + gap, py);
    ctx.stroke();
    ctx.fillStyle = amber(0.5);
    ctx.fillText(String(Math.abs(deg)), w / 2 - halfW - gap - 14 * u, py);
    ctx.fillText(String(Math.abs(deg)), w / 2 + halfW + gap + 14 * u, py);
  }

  // The flight-path marker: where the plane is really going.
  const fpa = Math.asin(Math.max(-1, Math.min(1, plane.vertical / Math.max(1, plane.speed))));
  const fpmY = horizon - Math.tan(fpa) * focal;
  ctx.strokeStyle = amber(0.85);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(w / 2, fpmY, 6 * u, 0, TAU);
  ctx.moveTo(w / 2 - 20 * u, fpmY);
  ctx.lineTo(w / 2 - 6 * u, fpmY);
  ctx.moveTo(w / 2 + 6 * u, fpmY);
  ctx.lineTo(w / 2 + 20 * u, fpmY);
  ctx.moveTo(w / 2, fpmY - 6 * u);
  ctx.lineTo(w / 2, fpmY - 12 * u);
  ctx.stroke();

  // Bank arc with a pointer that rides the roll.
  const bankRadius = 150 * u;
  ctx.strokeStyle = amber(0.3);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.5, bankRadius, Math.PI * 1.22, Math.PI * 1.78);
  ctx.stroke();
  for (const mark of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
    const angle = -Math.PI / 2 + (mark * Math.PI) / 180;
    const len = mark % 30 === 0 ? 10 : 5;
    ctx.strokeStyle = amber(0.45);
    ctx.beginPath();
    ctx.moveTo(w / 2 + Math.cos(angle) * bankRadius, h * 0.5 + Math.sin(angle) * bankRadius);
    ctx.lineTo(w / 2 + Math.cos(angle) * (bankRadius - len * u), h * 0.5 + Math.sin(angle) * (bankRadius - len * u));
    ctx.stroke();
  }
  const pointer = -Math.PI / 2 + plane.roll;
  ctx.fillStyle = amber(0.95);
  ctx.beginPath();
  ctx.moveTo(w / 2 + Math.cos(pointer) * (bankRadius - 16 * u), h * 0.5 + Math.sin(pointer) * (bankRadius - 16 * u));
  ctx.lineTo(w / 2 + Math.cos(pointer - 0.03) * (bankRadius - 4 * u), h * 0.5 + Math.sin(pointer - 0.03) * (bankRadius - 4 * u));
  ctx.lineTo(w / 2 + Math.cos(pointer + 0.03) * (bankRadius - 4 * u), h * 0.5 + Math.sin(pointer + 0.03) * (bankRadius - 4 * u));
  ctx.closePath();
  ctx.fill();

  if (plane.speed < PLANE.stallSpeed && Math.floor(performance.now() / 300) % 2 === 0) {
    ctx.fillStyle = `rgba(${PALETTE.warn.join(',')}, 0.95)`;
    ctx.font = `700 ${20 * u}px "SF Mono", Menlo, Consolas, monospace`;
    ctx.fillText('STALL', w / 2, h * 0.58);
  }

  // Throttle and fuel.
  bar(ctx, 40 * u, h - 78 * u, 170 * u, 9 * u, plane.throttle, amber(0.85), 'THROTTLE');
  bar(ctx, 40 * u, h - 46 * u, 170 * u, 9 * u, game.fuel, game.fuel < 0.25 ? `rgba(${PALETTE.warn.join(',')}, 0.95)` : amber(0.85), 'FUEL');

  // Score and ring progress, bottom right.
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = amber(0.95);
  ctx.font = `700 ${20 * u}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(String(game.score).padStart(4, '0'), w - 40 * u, h - 52 * u);
  ctx.font = `600 ${11 * u}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillStyle = dim(0.9);
  ctx.fillText(`SCORE · RINGS ${Math.min(game.ringsPassed, game.ringsTotal)}/${game.ringsTotal}`, w - 40 * u, h - 34 * u);

  // Next-ring guidance: a caret at the screen edge pointing at it.
  if (game.mode === 'rings' && game.ringsPassed < game.ringsTotal) {
    const ring = game.course.rings[game.ringsPassed];
    const cam = game.camera;
    const p = project(cam, w, h, ring.x, ring.y, ring.z);
    const dx = ring.x - cam.x, dz = ring.z - cam.z;
    const bearing = Math.atan2(dx, dz) - cam.heading;
    const angle = p ? Math.atan2(p.y - h * 0.5, p.x - w / 2) : Math.sin(bearing) * Math.PI;
    const shown = p && p.x > 60 * u && p.x < w - 60 * u && p.y > 60 * u && p.y < h - 60 * u;
    if (!shown) {
      const cx = w / 2, cy = h / 2;
      const rx = w * 0.36, ry = h * 0.32;
      const ax = cx + Math.cos(angle) * rx, ay = cy + Math.sin(angle) * ry;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.fillStyle = amber(0.9);
      ctx.beginPath();
      ctx.moveTo(10 * u, 0);
      ctx.lineTo(-8 * u, -8 * u);
      ctx.lineTo(-8 * u, 8 * u);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      const r = (game.ringRadius * p.scale) / p.depth;
      ctx.strokeStyle = amber(0.5);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r + 8 * u, (r + 8 * u) * 0.86, 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = amber(0.9);
      ctx.textAlign = 'center';
      ctx.font = `600 ${11 * u}px "SF Mono", Menlo, Consolas, monospace`;
      ctx.fillText(`GATE ${Math.round(p.depth)} M`, p.x, p.y + r + 24 * u);
    }
  }

  // Approach bars: glide slope on the left, localiser at the bottom.
  if (game.mode === 'landing') {
    const runway = game.course.runway;
    const dx = plane.x - runway.x, dz = plane.z - runway.z;
    const along = dx * Math.sin(runway.heading) + dz * Math.cos(runway.heading);
    const across = dx * Math.cos(runway.heading) - dz * Math.sin(runway.heading);
    const ideal = runway.altitude + Math.max(0, -along) * RUNWAY.slope;
    const slopeError = Math.max(-1, Math.min(1, (plane.y - ideal) / 28));
    const localError = Math.max(-1, Math.min(1, across / 70));
    const bx = w / 2 - 260 * u, by = h / 2;
    ctx.strokeStyle = amber(0.55);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 6 * u, by - 90 * u, 12 * u, 180 * u);
    ctx.fillStyle = Math.abs(slopeError) < 0.35 ? `rgba(${PALETTE.good.join(',')}, 0.95)` : amber(0.95);
    ctx.beginPath();
    ctx.arc(bx, by + slopeError * 80 * u, 5 * u, 0, TAU);
    ctx.fill();
    ctx.fillStyle = amber(0.8);
    ctx.textAlign = 'center';
    ctx.font = `600 ${10 * u}px "SF Mono", Menlo, Consolas, monospace`;
    ctx.fillText('G/S', bx, by - 102 * u);

    const lx = w / 2, ly = h - 130 * u;
    ctx.strokeStyle = amber(0.55);
    ctx.strokeRect(lx - 90 * u, ly - 6 * u, 180 * u, 12 * u);
    ctx.fillStyle = Math.abs(localError) < 0.35 ? `rgba(${PALETTE.good.join(',')}, 0.95)` : amber(0.95);
    ctx.beginPath();
    ctx.arc(lx + localError * 80 * u, ly, 5 * u, 0, TAU);
    ctx.fill();
    ctx.fillStyle = amber(0.8);
    ctx.fillText('LOC', lx, ly - 14 * u);
  }

  // Messages, newest at the centre-bottom, fading with age.
  ctx.textAlign = 'center';
  let line = 0;
  for (const message of game.messages) {
    const alpha = Math.max(0, 1 - message.age / 3);
    if (alpha <= 0) continue;
    ctx.fillStyle = `rgba(${message.colour ?? PALETTE.hud.join(',')}, ${alpha * 0.95})`;
    ctx.font = `700 ${(line === 0 ? 22 : 16) * u}px "SF Mono", Menlo, Consolas, monospace`;
    ctx.fillText(message.text, w / 2, h * 0.62 + line * 30 * u);
    line++;
  }
  ctx.restore();
}

// The title screen: the name, the brief and the controls.
export function drawTitle(ctx, w, h, game) {
  const u = h / 720;
  ctx.save();
  const grad = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.8);
  grad.addColorStop(0, 'rgba(14, 12, 20, 0.0)');
  grad.addColorStop(0.5, 'rgba(14, 12, 20, 0.55)');
  grad.addColorStop(1, 'rgba(14, 12, 20, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.2, w, h * 0.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = amber(1);
  ctx.font = `700 ${64 * u}px Georgia, "Times New Roman", serif`;
  ctx.fillText('EMBER COAST', w / 2, h * 0.36);
  ctx.font = `600 ${14 * u}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillStyle = dim(0.95);
  ctx.fillText('A SUNSET COASTAL SORTIE · 7 GATES · ONE RUNWAY', w / 2, h * 0.40);
  ctx.font = `500 ${13 * u}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillStyle = amber(0.85);
  const lines = [
    'W / S  climb and dive      A / D  bank and turn',
    'SHIFT / CTRL  throttle up and down      MOUSE nudges the stick',
    'Fly the rings, then land on the strip. Gentle, slow, on the centre line.',
  ];
  lines.forEach((text, i) => ctx.fillText(text, w / 2, h * 0.50 + i * 24 * u));
  ctx.fillStyle = amber(1);
  ctx.font = `700 ${18 * u}px "SF Mono", Menlo, Consolas, monospace`;
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  if (blink) ctx.fillText('PRESS SPACE / ENTER TO FLY', w / 2, h * 0.66);
  ctx.restore();
}

// The closing panel: why the flight ended and what it scored.
export function drawSummary(ctx, w, h, game) {
  const u = h / 720;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 8, 14, 0.72)';
  ctx.fillRect(w / 2 - 260 * u, h * 0.26, 520 * u, h * 0.44);
  ctx.strokeStyle = amber(0.5);
  ctx.lineWidth = 1;
  ctx.strokeRect(w / 2 - 260 * u, h * 0.26, 520 * u, h * 0.44);
  ctx.textAlign = 'center';
  const landed = game.plane.state === 'landed';
  ctx.fillStyle = landed ? `rgba(${PALETTE.good.join(',')}, 1)` : `rgba(${PALETTE.warn.join(',')}, 1)`;
  ctx.font = `700 ${34 * u}px Georgia, "Times New Roman", serif`;
  ctx.fillText(landed ? 'TOUCHDOWN' : 'FLIGHT ENDED', w / 2, h * 0.34);
  ctx.fillStyle = amber(0.95);
  ctx.font = `600 ${15 * u}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(landed ? `Landing ${game.landingQuality} · ${game.landingNote}` : game.plane.crashCause, w / 2, h * 0.40);
  ctx.font = `700 ${30 * u}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(`SCORE ${game.score}`, w / 2, h * 0.49);
  ctx.font = `600 ${13 * u}px "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillStyle = dim(0.95);
  ctx.fillText(`RINGS ${game.ringsPassed}/${game.ringsTotal}   ·   FLIGHT ${game.flightTime.toFixed(1)} S`, w / 2, h * 0.54);
  ctx.fillStyle = amber(1);
  ctx.font = `700 ${16 * u}px "SF Mono", Menlo, Consolas, monospace`;
  if (Math.floor(performance.now() / 500) % 2 === 0) ctx.fillText('PRESS R TO FLY AGAIN', w / 2, h * 0.63);
  ctx.restore();
}
