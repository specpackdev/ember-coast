// The scenes behind ?shot=cover|rings|landing|hud. Each one places the real
// plane and course in a chosen moment (no fake painting: the renderer draws
// the same game) so a screenshot shows what the game really looks like.
import { RUNWAY } from './config.js';

function place(game, { x, y, z, heading, speed, throttle, roll = 0, pitch = 0, vertical = 0 }) {
  const plane = game.plane;
  plane.x = x; plane.y = y; plane.z = z;
  plane.heading = heading;
  plane.speed = speed;
  plane.throttle = throttle;
  plane.roll = roll;
  plane.pitch = pitch;
  plane.vertical = vertical;
}

function beforeRing(game, index, distance, sideways = 0) {
  const ring = game.course.rings[index];
  const sin = Math.sin(ring.heading), cos = Math.cos(ring.heading);
  return {
    x: ring.x - sin * distance + cos * sideways,
    z: ring.z - cos * distance - sin * sideways,
  };
}

// Apply the named scene to `game` and return the screen and mode to draw.
export function stageShot(name, game) {
  game.score = 0;
  game.fuel = 0.76;
  game.flightTime = 38.2;

  if (name === 'rings' || name === 'cover') {
    const index = name === 'cover' ? 2 : 3;
    const spot = beforeRing(game, index, name === 'cover' ? 150 : 210, name === 'cover' ? 16 : -26);
    const ring = game.course.rings[index];
    place(game, {
      ...spot,
      y: ring.y + (name === 'cover' ? 3 : 2),
      heading: Math.atan2(ring.x - spot.x, ring.z - spot.z),
      speed: 84,
      throttle: 0.72,
      roll: name === 'cover' ? -0.35 : -0.42,
      pitch: 0.02,
    });
    game.ringsPassed = index;
    game.mode = 'rings';
    game.score = 240;
    return { screen: 'fly' };
  }

  if (name === 'landing' || name === 'hud') {
    const runway = game.course.runway;
    const h = runway.heading;
    if (name === 'hud') {
      // A low pass along the coast: the instruments doing their work in flight.
      const ring = game.course.rings[5];
      const spot = beforeRing(game, 5, 300, 30);
      place(game, {
        ...spot,
        y: ring.y - 20,
        heading: Math.atan2(ring.x - spot.x, ring.z - spot.z),
        speed: 76,
        throttle: 0.6,
        roll: 0.22,
        pitch: -0.02,
      });
      game.ringsPassed = 5;
      game.mode = 'rings';
      game.score = 540;
      return { screen: 'fly' };
    }
    place(game, {
      x: runway.x - Math.sin(h) * 230 + Math.cos(h) * 10,
      z: runway.z - Math.cos(h) * 230 - Math.sin(h) * 10,
      y: runway.altitude + 230 * RUNWAY.slope + 4,
      heading: h,
      speed: 72,
      throttle: 0.42,
      roll: 0.1,
      pitch: -0.06,
      vertical: -2.6,
    });
    game.ringsPassed = game.ringsTotal;
    game.mode = 'landing';
    game.score = 680;
    return { screen: 'fly' };
  }

  // Any other name: the title screen over the live coast.
  return { screen: 'title' };
}
