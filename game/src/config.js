// Ember Coast - tunable constants shared by every module.
// All lengths are metres, speeds metres per second, angles radians.

export const VIEW = {
  fov: 1.18,          // horizontal field of view (rad)
  horizon: 0.46,      // horizon height as a fraction of the canvas, at level pitch
  groundScale: 0.5,   // the mode-7 ground is rastered at half resolution
};

export const PLANE = {
  cruise: 78,         // m/s the plane settles at with a neutral stick
  minSpeed: 38,
  maxSpeed: 135,
  throttleRate: 0.55, // throttle units per second
  accel: 30,          // m/s^2 at full throttle
  drag: 0.012,
  pitchRate: 1.6,     // how fast the stick moves the nose
  maxPitch: 0.42,
  turnRate: 1.05,     // radians per second at full roll
  rollRate: 3.2,
  maxRoll: 0.95,
  gravityTurn: 9.5,   // m/s^2 lost while climbing
  sink: 2.4,          // m/s of natural sink at level pitch
  liftPerThrottle: 4.5,
  stallSpeed: 46,
};

export const PLAY = {
  ringRadius: 30,     // a ring counts when the plane passes this close
  ringScore: 100,
  ringFuel: 0.16,
  startFuel: 1,
  fuelBurn: 0.0055,   // per second at full throttle
  landingScore: 300,
  maxTime: 300,
};

export const WORLD = {
  size: 1024,         // the terrain texture tiles once every 1024 m
  texSize: 1024,      // texels per tile: one texel per metre
};

// Sunset palette, shared by the sky, the ground fog and the HUD.
export const PALETTE = {
  skyTop: [14, 22, 54],
  skyMid: [70, 52, 104],
  sun: [255, 202, 128],
  horizon: [255, 142, 92],
  haze: [233, 132, 98],
  hud: [255, 216, 152],
  hudDim: [214, 162, 122],
  good: [126, 230, 160],
  warn: [255, 122, 94],
  panel: [20, 16, 22],
};

// The low sun sits a little to the left of the runway's approach line.
export const SUN = { azimuth: 1.2, elevation: 0.05 };

export const RUNWAY = {
  length: 380,
  width: 54,
  heading: 2.35,      // the runway's own direction, radians from +z
  slope: 0.055,       // ideal glide slope (1 in ~18)
};
