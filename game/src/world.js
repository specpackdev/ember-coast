// The world: a seamless coastal terrain field, its baked colour texture, the
// ring course and the runway. Pure data - nothing here draws or listens.
import { WORLD, RUNWAY } from './config.js';
import { valueNoise2 } from './random.js';

const SIZE = WORLD.size;
const TAU = Math.PI * 2;

// The coast line: land lies east of it, the sea west. Every harmonic has an
// integer frequency over the tile, so the field wraps without a seam.
export function coastX(z) {
  const t = (TAU * z) / SIZE;
  return 430 + 130 * Math.sin(t * 2) + 70 * Math.sin(t * 5 + 1.7) + 38 * Math.sin(t * 9 + 0.4);
}

const wrap = (value) => ((value % SIZE) + SIZE) % SIZE;

// Signed distance inland from the coast: positive on land, negative at sea.
export function shoreDistance(x, z) {
  return ((wrap(x - coastX(z)) + SIZE / 2) % SIZE) - SIZE / 2;
}

// Rolling hills that grow inland. Zero on the beach, so the sand stays flat.
function hillHeight(u, v) {
  return 9 * Math.sin(TAU * (u + 3 * v) / SIZE)
    + 6 * Math.sin(TAU * (2 * u - v) / SIZE + 1.3)
    + 3.5 * Math.sin(TAU * (5 * u + 2 * v) / SIZE + 0.7)
    + 1.6 * Math.sin(TAU * (9 * u - 4 * v) / SIZE + 2.1);
}

// Where the runway sits: a carved, flat plateau on the coast plain.
export const runwayCenter = (() => {
  const z = 2350;
  return { x: coastX(z) + 190, z, altitude: 9 };
})();

// The approach corridor: a shallow valley carved from the sea toward the
// runway threshold, so the ring course descends over flyable ground.
const approach = (() => {
  const sin = Math.sin(RUNWAY.heading), cos = Math.cos(RUNWAY.heading);
  const threshold = {
    x: runwayCenter.x - sin * (RUNWAY.length / 2),
    z: runwayCenter.z - cos * (RUNWAY.length / 2),
  };
  const start = { x: threshold.x - sin * 1750 + cos * -240, z: threshold.z - cos * 1750 - sin * -240 };
  const length = Math.hypot(threshold.x - start.x, threshold.z - start.z);
  return { start, threshold, sin, cos, length };
})();

// Ground height at a world point. Sea is 0; the runway plateau is flattened
// around runwayCenter and the approach corridor is carved into a valley so the
// course can descend to the strip.
export function terrainHeight(x, z) {
  const d = shoreDistance(x, z);
  let h = 0;
  if (d > 0) {
    const reach = Math.min(1, d / 150);
    h = d * 0.085 + hillHeight(x, z) * reach;
  }
  const dx = x - runwayCenter.x;
  const dz = z - runwayCenter.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 420) {
    const blend = distance < 300 ? 1 : (420 - distance) / 120;
    h = h * (1 - blend) + runwayCenter.altitude * blend;
  }
  // The corridor floor falls from 30 m at the run-in to the strip's 9 m.
  const { start, length } = approach;
  const along = Math.max(0, Math.min(length,
    ((x - start.x) * (approach.threshold.x - start.x) + (z - start.z) * (approach.threshold.z - start.z)) / length));
  const px = start.x + ((approach.threshold.x - start.x) * along) / length;
  const pz = start.z + ((approach.threshold.z - start.z) * along) / length;
  const off = Math.hypot(x - px, z - pz);
  if (off < 320) {
    const blend = off < 240 ? 1 : (320 - off) / 80;
    const floor = 30 - (21 * along) / length;
    if (h > floor) h = h * (1 - blend) + floor * blend;
  }
  return Math.max(h, 0);
}

// Bake the terrain into an ARGB texel grid once, at boot: the renderer only
// samples it afterwards. Colour follows the shore bands, the height and the
// low sun, with fields, scrub and a coast road so the ground reads as land.
export function bakeTerrain() {
  const tex = new Uint32Array(SIZE * SIZE);
  const detail = valueNoise2(7);
  const clumps = valueNoise2(11);
  const fields = valueNoise2(23);

  const seaDeep = [18, 48, 76];
  const seaShallow = [44, 110, 116];
  const foam = [214, 200, 172];
  const sand = [216, 178, 122];
  const grass = [98, 102, 60];
  const scrub = [70, 84, 46];
  const rock = [118, 96, 70];
  const dusk = [92, 72, 92];
  const road = [86, 72, 58];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  for (let v = 0; v < SIZE; v++) {
    for (let u = 0; u < SIZE; u++) {
      const d = shoreDistance(u, v);
      const h = terrainHeight(u, v);
      const fine = detail(u * 0.11, v * 0.11);
      let rgb;
      if (d < -150) {
        // Open sea: slow bands of swell, lighter toward the shore.
        const swell = 0.5 + 0.5 * Math.sin(v * 0.09 + fine * 5);
        rgb = mix(seaDeep, seaShallow, Math.max(0, 1 + (d + 150) / 400) * (0.55 + swell * 0.25));
      } else if (d < -8) {
        const swell = 0.5 + 0.5 * Math.sin(v * 0.16 + fine * 4);
        rgb = mix(seaShallow, foam, Math.max(0, (d + 150) / 142) * (0.4 + swell * 0.3));
      } else if (d < 9) {
        // The surf line, brighter where the water climbs the sand.
        const surf = Math.max(0, 1 - Math.abs(d + 2) / 7) * (0.5 + fine * 0.5);
        rgb = mix(mix(foam, sand, (d + 8) / 17), foam, surf * 0.6);
      } else if (d < 44) {
        rgb = mix(sand, grass, (d - 9) / 35);
      } else {
        rgb = mix(grass, rock, Math.min(1, h / 62));
        rgb = mix(rgb, dusk, Math.min(0.5, h / 160));
      }
      if (d > 16) rgb = mix(rgb, scrub, clumps(u * 0.013, v * 0.013) * 0.5);
      if (d > 30) {
        // Big soft fields of warmer or greener ground.
        const patch = fields(u * 0.006, v * 0.006);
        rgb = mix(rgb, patch > 0.55 ? [126, 108, 62] : [72, 92, 58], Math.abs(patch - 0.5) * 0.7);
      }
      // A coast road, hugging the shore.
      const roadLine = 66 + 14 * Math.sin((TAU * v) / SIZE * 3);
      if (d > 8 && Math.abs(d - roadLine) < 2.4) rgb = mix(rgb, road, 0.85);

      // Slant shading: the light comes low from the sea side.
      const slope = terrainHeight(u - 2, v) - terrainHeight(u + 2, v);
      const shade = Math.max(0.6, Math.min(1.42, 1 + slope * 0.18));
      const grain = 0.92 + fine * 0.16;
      // A warm cast over everything, as the sunset light would leave.
      const r = Math.min(255, rgb[0] * shade * grain * 1.06);
      const g = Math.min(255, rgb[1] * shade * grain * 0.98);
      const b = Math.min(255, rgb[2] * shade * grain * 0.92);
      tex[v * SIZE + u] = 0xff000000 | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r);
    }
  }
  return tex;
}

// The ring course: a string of gates that leads from over the sea down to the
// runway threshold, each one lower than the last, and the runway after them.
export function createCourse(count = 7) {
  const runway = {
    x: runwayCenter.x,
    z: runwayCenter.z,
    altitude: runwayCenter.altitude,
    heading: RUNWAY.heading,
    length: RUNWAY.length,
    width: RUNWAY.width,
  };
  const sin = Math.sin(runway.heading), cos = Math.cos(runway.heading);
  const threshold = approach.threshold;
  // The run-in starts over the water, a little seaward of the centre line.
  const startPoint = approach.start;
  const rings = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    const sway = Math.sin(i * 1.6) * 90;
    const x = startPoint.x + (threshold.x - startPoint.x) * t + cos * sway;
    const z = startPoint.z + (threshold.z - startPoint.z) * t - sin * sway;
    const y = Math.max(78 - i * 6 + Math.sin(i * 1.1) * 8, terrainHeight(x, z) + 28);
    rings.push({ x, y, z, heading: Math.atan2(threshold.x - x, threshold.z - z) });
  }
  const start = {
    x: startPoint.x - sin * 420,
    z: startPoint.z - cos * 420,
    y: 82,
    heading: rings[0].heading,
  };
  return { rings, runway, start };
}
