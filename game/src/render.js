// Drawing only: sky, sun, clouds, the mode-7 ground, the course objects and
// the plane itself. State comes in, pixels go out; no rules live here.
import { PALETTE, SUN, VIEW } from './config.js';
import { bakeTerrain } from './world.js';
import { mulberry32 } from './random.js';

const TAU = Math.PI * 2;

// The camera rides behind and above the plane, looking where it looks.
export function makeCamera(plane) {
  const back = 19;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + 3.6,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading,
    pitch: plane.pitch * 0.55,
    roll: plane.roll,
  };
}

// World point -> screen point, or null when it is behind the camera.
// The projection is the same one the ground raster uses, row by row.
export function project(cam, w, h, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z, dy = y - cam.y;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const forward = dx * sin + dz * cos;
  if (forward < 1) return null;
  const right = dx * cos - dz * sin;
  const focal = (w / 2) / Math.tan(VIEW.fov / 2);
  const horizon = h * VIEW.horizon + cam.pitch * h * 0.9;
  return { x: w / 2 + (right / forward) * focal, y: horizon - (dy / forward) * focal, depth: forward, scale: focal };
}

export function horizonAt(cam, h) {
  return h * VIEW.horizon + cam.pitch * h * 0.9;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tex = bakeTerrain();
    this.ground = document.createElement('canvas');
    this.groundCtx = this.ground.getContext('2d');
    this.clouds = [];
    for (let i = 0; i < 26; i++) {
      const rand = mulberry32(i * 7919 + 13);
      const angle = rand() * TAU;
      const distance = 500 + rand() * 1500;
      this.clouds.push({
        x: Math.cos(angle) * distance,
        z: Math.sin(angle) * distance,
        y: 150 + rand() * 190,
        size: 22 + rand() * 48,
      });
    }
    this.resize();
  }

  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.round(window.innerWidth * ratio);
    this.height = Math.round(window.innerHeight * ratio);
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    const gw = Math.round(this.width * VIEW.groundScale);
    const gh = Math.round(this.height * VIEW.groundScale);
    this.ground.width = gw;
    this.ground.height = gh;
    this.groundImage = this.groundCtx.createImageData(gw, gh);
    this.groundPixels = new Uint32Array(this.groundImage.data.buffer);
  }

  drawSky(cam, horizon) {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 40));
    const top = `rgb(${PALETTE.skyTop.join(',')})`;
    const mid = `rgb(${PALETTE.skyMid.join(',')})`;
    const low = `rgb(${PALETTE.horizon.join(',')})`;
    sky.addColorStop(0, top);
    sky.addColorStop(0.62, mid);
    sky.addColorStop(1, low);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Stars, only where the sky is dark.
    ctx.fillStyle = 'rgba(255, 240, 220, 0.7)';
    for (let i = 0; i < 60; i++) {
      const x = ((i * 733) % 1000) / 1000 * w;
      const y = ((i * 391) % 1000) / 1000 * horizon * 0.5;
      const alpha = Math.max(0, 0.65 - y / (horizon * 0.6));
      if (alpha <= 0.05) continue;
      ctx.globalAlpha = alpha;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;

    // The sun, low over the sea: fixed in the world, so it slides across the
    // view as the plane turns, with a warm glare only when it is in sight.
    const sunAngle = SUN.azimuth;
    const sun = project(cam, w, h, cam.x + Math.sin(sunAngle) * 6000, cam.y + 300, cam.z + Math.cos(sunAngle) * 6000);
    if (sun && sun.x > -w * 0.6 && sun.x < w * 1.6) {
      const offscreen = Math.min(1, Math.max(0, 1 - Math.abs(sun.x - w / 2) / (w * 0.9)));
      const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, w * 0.45);
      glow.addColorStop(0, `rgba(255, 196, 120, ${0.85 * offscreen})`);
      glow.addColorStop(0.16, `rgba(255, 152, 92, ${0.32 * offscreen})`);
      glow.addColorStop(1, 'rgba(255, 120, 80, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = `rgba(${PALETTE.sun.join(',')}, ${offscreen})`;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, w * 0.032, 0, TAU);
      ctx.fill();
    }
  }

  drawClouds(cam, horizon) {
    const ctx = this.ctx;
    const shown = [];
    for (const cloud of this.clouds) {
      const p = project(cam, this.width, this.height, cloud.x, cloud.y, cloud.z);
      if (p && p.depth > 160) shown.push({ ...cloud, screen: p });
    }
    shown.sort((a, b) => b.screen.depth - a.screen.depth);
    for (const cloud of shown) {
      const { x, y, depth } = cloud.screen;
      const size = (cloud.size * cloud.screen.scale) / depth;
      if (size < 3 || size > this.width * 0.16) continue;
      const warm = Math.max(0, Math.min(1, 1 - depth / 2600));
      const alpha = 0.08 + 0.28 * warm;
      const grad = ctx.createLinearGradient(x, y - size * 0.5, x, y + size * 0.6);
      grad.addColorStop(0, `rgba(126, 104, 146, ${alpha * 0.8})`);
      grad.addColorStop(0.55, `rgba(214, 140, 130, ${alpha})`);
      grad.addColorStop(1, `rgba(255, 176, 130, ${alpha})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, size * 2.4, size * 0.55, 0, 0, TAU);
      ctx.ellipse(x - size * 1.1, y + size * 0.16, size * 1.3, size * 0.36, 0, 0, TAU);
      ctx.ellipse(x + size * 1.2, y + size * 0.1, size * 1.4, size * 0.4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 150, 90, 0.10)';
    ctx.fillRect(0, horizon - 4, this.width, 8);
  }

  // The mode-7 ground: one texture, one perspective row at a time, fogged
  // toward the sunset haze so the horizon melts into the sky.
  drawGround(cam, horizon) {
    const gw = this.ground.width, gh = this.ground.height;
    const pixels = this.groundPixels;
    const tex = this.tex;
    const focal = (this.width / 2) / Math.tan(VIEW.fov / 2) * VIEW.groundScale;
    const horizonG = horizon * VIEW.groundScale;
    const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
    const camH = Math.max(2.5, cam.y);
    const haze = PALETTE.haze;
    const fogDist = 820;
    const halfW = gw / 2;

    for (let y = 0; y < gh; y++) {
      const row = y + 0.5 - horizonG;
      if (row <= 0.5) continue;
      const dz = (camH * focal) / row;
      const scale = dz / focal;
      const baseX = cam.x + sin * dz;
      const baseZ = cam.z + cos * dz;
      const stepX = cos * scale;
      const stepZ = -sin * scale;
      let X = baseX - halfW * stepX;
      let Z = baseZ - halfW * stepZ;
      const keep = Math.max(0, Math.min(256, 256 * Math.exp(-dz / fogDist)));
      const drop = 256 - keep;
      const hazeR = haze[0] * drop, hazeG = haze[1] * drop, hazeB = haze[2] * drop;
      let index = y * gw;
      for (let x = 0; x < gw; x++) {
        const t = tex[(((Z | 0) & 1023) << 10) | ((X | 0) & 1023)];
        const r = (t & 255), g = (t >> 8) & 255, b = (t >> 16) & 255;
        pixels[index++] = 0xff000000
          | ((((b * keep + hazeB) >> 8) & 255) << 16)
          | ((((g * keep + hazeG) >> 8) & 255) << 8)
          | (((r * keep + hazeR) >> 8) & 255);
        X += stepX;
        Z += stepZ;
      }
    }
    this.groundCtx.putImageData(this.groundImage, 0, 0);
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.ground, 0, Math.round(horizon), this.width, this.height - Math.round(horizon));
  }

  drawRings(cam, game) {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    const shown = [];
    for (let i = 0; i < game.course.rings.length; i++) {
      const ring = game.course.rings[i];
      const p = project(cam, w, h, ring.x, ring.y, ring.z);
      if (p) shown.push({ p, ring, passed: i < game.ringsPassed, next: i === game.ringsPassed });
    }
    shown.sort((a, b) => b.p.depth - a.p.depth);
    for (const { p, ring, passed, next } of shown) {
      const radius = (game.ringRadius * p.scale) / p.depth;
      if (radius < 2 || radius > w * 0.34) continue;
      if (passed && radius > 120) continue;
      // Foreshorten the ring's height by how far off its axis we view it from.
      const axisX = Math.sin(ring.heading), axisZ = Math.cos(ring.heading);
      const toCamX = cam.x - ring.x, toCamZ = cam.z - ring.z;
      const length = Math.hypot(toCamX, toCamZ) || 1;
      const facing = Math.abs((toCamX * axisX + toCamZ * axisZ) / length);
      const squash = Math.max(0.18, facing);
      const alpha = passed ? 0.16 : Math.max(0.25, Math.min(1, 1 - p.depth / 2400));
      const colour = passed ? '120, 200, 160' : next ? '255, 214, 150' : '255, 160, 110';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1, squash);
      if (next) {
        const glow = ctx.createRadialGradient(0, 0, radius * 0.35, 0, 0, radius);
        glow.addColorStop(0, 'rgba(255, 190, 120, 0)');
        glow.addColorStop(0.75, `rgba(255, 190, 120, ${0.16 * alpha})`);
        glow.addColorStop(1, 'rgba(255, 190, 120, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.fill();
      }
      ctx.lineWidth = Math.max(2, radius * 0.09);
      ctx.strokeStyle = `rgba(${colour}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3, radius), 0, TAU);
      ctx.stroke();
      // Four pylons, so the ring reads as a structure, not a painted circle.
      if (radius > 14) {
        ctx.lineWidth = Math.max(1, radius * 0.045);
        ctx.strokeStyle = `rgba(${colour}, ${alpha * 0.55})`;
        for (let k = 0; k < 4; k++) {
          const angle = k * (TAU / 4) + Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle) * radius * 0.8, Math.sin(angle) * radius * 0.8);
          ctx.lineTo(Math.cos(angle) * radius * 1.1, Math.sin(angle) * radius * 1.1);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  drawRunway(cam, runway) {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    const sin = Math.sin(runway.heading), cos = Math.cos(runway.heading);
    const half = runway.length / 2, halfW = runway.width / 2;
    const corner = (along, across) => project(cam, w, h,
      runway.x + sin * along + cos * across,
      runway.altitude + 0.4,
      runway.z + cos * along - sin * across);
    const front = [corner(-half, -halfW), corner(-half, halfW), corner(half, halfW), corner(half, -halfW)];
    if (front.some((p) => p === null)) return;
    const depth = Math.min(...front.map((p) => p.depth));
    if (depth > 2600) return;
    ctx.beginPath();
    ctx.moveTo(front[0].x, front[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(front[i].x, front[i].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(92, 82, 76, 0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 226, 190, 0.65)';
    ctx.lineWidth = Math.max(1, 2 * front[0].scale / depth);
    ctx.stroke();

    // Edge lights down both sides, so the strip reads as a lit runway.
    for (let d = -half; d <= half; d += 24) {
      for (const side of [-1, 1]) {
        const p = corner(d, side * (halfW - 1));
        if (!p) continue;
        ctx.fillStyle = 'rgba(255, 232, 186, 0.85)';
        const r = Math.max(0.8, 1.6 * p.scale / p.depth);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.fill();
      }
    }

    // Centre line dashes and the threshold bars, laid out in runway space.
    ctx.strokeStyle = 'rgba(240, 226, 190, 0.85)';
    ctx.lineWidth = Math.max(1, 2 * front[0].scale / depth);
    for (let d = -half + 14; d < half - 10; d += 26) {
      const a = corner(d, 0), b = corner(d + 12, 0);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (let i = -2; i <= 2; i++) {
      const a = corner(-half + 8, i * 7), b = corner(-half + 26, i * 7);
      if (!a || !b) continue;
      ctx.lineWidth = Math.max(1, 3 * a.scale / a.depth);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // Approach lights on the near end, blinking with the seconds.
    for (let i = -3; i <= 3; i++) {
      const p = corner(-half - 26, i * 6);
      if (!p) continue;
      const on = (Math.floor(performance.now() / 400) + i + 8) % 4 !== 0;
      ctx.fillStyle = on ? 'rgba(255, 220, 150, 0.9)' : 'rgba(120, 90, 70, 0.5)';
      const r = Math.max(1, Math.min(2.5, 2.5 * p.scale / p.depth));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fill();
    }
  }

  // The plane in chase view: a built-looking jet from behind, lit by the
  // sunset, banking and pitching a little with the stick.
  drawPlane(plane) {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    const unit = h / 720;
    ctx.save();
    ctx.translate(w / 2 + plane.roll * 46 * unit, h * 0.70 + plane.pitch * 40 * unit);
    ctx.rotate(plane.roll * 0.5);

    // Exhaust glow first, under the airframe.
    const glow = ctx.createRadialGradient(0, 30 * unit, 0, 0, 30 * unit, 64 * unit);
    glow.addColorStop(0, `rgba(255, 190, 120, ${0.35 + plane.throttle * 0.4})`);
    glow.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 30 * unit, 64 * unit, 0, TAU);
    ctx.fill();

    const dark = '#252231';
    const mid = '#3d3747';
    const rim = 'rgba(255, 178, 122, 0.85)';

    // Wings: long, swept, with a warm rim along the leading edge.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 8 * unit, 2 * unit);
      ctx.lineTo(side * 132 * unit, 34 * unit);
      ctx.lineTo(side * 128 * unit, 43 * unit);
      ctx.lineTo(side * 10 * unit, 20 * unit);
      ctx.closePath();
      const wing = ctx.createLinearGradient(0, 0, side * 130 * unit, 30 * unit);
      wing.addColorStop(0, mid);
      wing.addColorStop(1, dark);
      ctx.fillStyle = wing;
      ctx.fill();
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.8 * unit;
      ctx.beginPath();
      ctx.moveTo(side * 8 * unit, 0);
      ctx.lineTo(side * 130 * unit, 32 * unit);
      ctx.stroke();
      // Tip light: red port, green starboard, blinking every second.
      const lit = Math.floor(performance.now() / 500) % 2 === 0;
      ctx.fillStyle = side < 0 ? `rgba(255, 80, 80, ${lit ? 1 : 0.3})` : `rgba(90, 255, 150, ${lit ? 1 : 0.3})`;
      ctx.beginPath();
      ctx.arc(side * 129 * unit, 37 * unit, 3.2 * unit, 0, TAU);
      ctx.fill();
    }

    // Horizontal stabilisers, smaller and further back.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 5 * unit, 14 * unit);
      ctx.lineTo(side * 52 * unit, 30 * unit);
      ctx.lineTo(side * 50 * unit, 35 * unit);
      ctx.lineTo(side * 5 * unit, 23 * unit);
      ctx.closePath();
      ctx.fillStyle = dark;
      ctx.fill();
    }

    // Tail fin with the rudder hinge and a warm leading edge.
    ctx.beginPath();
    ctx.moveTo(-2 * unit, 8 * unit);
    ctx.lineTo(2 * unit, -42 * unit);
    ctx.lineTo(14 * unit, -38 * unit);
    ctx.lineTo(15 * unit, 10 * unit);
    ctx.closePath();
    const fin = ctx.createLinearGradient(0, -40 * unit, 12 * unit, 8 * unit);
    fin.addColorStop(0, '#554a52');
    fin.addColorStop(1, dark);
    ctx.fillStyle = fin;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 178, 122, 0.5)';
    ctx.lineWidth = 1.2 * unit;
    ctx.beginPath();
    ctx.moveTo(2 * unit, -40 * unit);
    ctx.lineTo(14 * unit, -36 * unit);
    ctx.stroke();

    // Fuselage: tapered body, canopy glint, hot nozzle.
    const fuselage = ctx.createLinearGradient(-18 * unit, 0, 18 * unit, 0);
    fuselage.addColorStop(0, '#1c1926');
    fuselage.addColorStop(0.42, '#4e4453');
    fuselage.addColorStop(1, '#191621');
    ctx.fillStyle = fuselage;
    ctx.beginPath();
    ctx.moveTo(-16 * unit, 18 * unit);
    ctx.quadraticCurveTo(-13 * unit, -12 * unit, 0, -20 * unit);
    ctx.quadraticCurveTo(13 * unit, -12 * unit, 16 * unit, 18 * unit);
    ctx.quadraticCurveTo(0, 27 * unit, -16 * unit, 18 * unit);
    ctx.closePath();
    ctx.fill();

    // Canopy.
    ctx.fillStyle = 'rgba(150, 200, 220, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, -11 * unit, 6 * unit, 10 * unit, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 240, 245, 0.35)';
    ctx.lineWidth = 1 * unit;
    ctx.beginPath();
    ctx.moveTo(-5 * unit, -13 * unit);
    ctx.quadraticCurveTo(0, -8 * unit, 4 * unit, -3 * unit);
    ctx.stroke();

    // Nozzle and afterburner.
    ctx.fillStyle = '#141018';
    ctx.beginPath();
    ctx.ellipse(0, 21 * unit, 7.5 * unit, 4.6 * unit, 0, 0, TAU);
    ctx.fill();
    const burn = ctx.createRadialGradient(0, 21 * unit, 0, 0, 21 * unit, 8 * unit);
    burn.addColorStop(0, `rgba(255, 235, 190, ${0.8 + plane.throttle * 0.2})`);
    burn.addColorStop(0.5, `rgba(255, 170, 90, ${0.45 + plane.throttle * 0.3})`);
    burn.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = burn;
    ctx.beginPath();
    ctx.ellipse(0, 21 * unit, 6 * unit, 3.6 * unit, 0, 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  draw(game) {
    const ctx = this.ctx;
    const cam = makeCamera(game.plane);
    const horizon = horizonAt(cam, this.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawSky(cam, horizon);
    this.drawClouds(cam, horizon);
    this.drawGround(cam, horizon);
    this.drawRunway(cam, game.course.runway);
    this.drawRings(cam, game);
    this.drawPlane(game.plane);
  }
}
