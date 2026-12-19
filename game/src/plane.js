// The flight model: a light plane with throttle, pitch and bank, no physics
// engine. Energy trades honestly - climbing costs speed, diving buys it back -
// and the ground is the only thing that ends a flight, as a crash or a landing.
import { PLANE, RUNWAY } from './config.js';
import { terrainHeight } from './world.js';

export const FLYING = 'flying';
export const LANDED = 'landed';
export const CRASHED = 'crashed';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createPlane(course) {
  const plane = {
    x: course.start.x, y: course.start.y, z: course.start.z,
    heading: course.start.heading,
    speed: PLANE.cruise,
    pitch: 0, roll: 0, throttle: 0.55,
    vertical: 0,
    state: FLYING,
    crashCause: '',
    agl: course.start.y - terrainHeight(course.start.x, course.start.z),
  };

  // Distance from the runway centre line, along and across it.
  function runwayOffset() {
    const dx = plane.x - course.runway.x;
    const dz = plane.z - course.runway.z;
    const sin = Math.sin(course.runway.heading), cos = Math.cos(course.runway.heading);
    return { along: dx * sin + dz * cos, across: dx * cos - dz * sin };
  }

  function step(dt, axes) {
    if (plane.state !== FLYING) return;
    const { pitch, turn, throttle } = axes;

    plane.throttle = clamp(plane.throttle + throttle * PLANE.throttleRate * dt, 0, 1);
    plane.pitch = clamp(plane.pitch + pitch * PLANE.pitchRate * dt, -PLANE.maxPitch, PLANE.maxPitch);
    const targetRoll = -turn * PLANE.maxRoll;
    plane.roll += clamp(targetRoll - plane.roll, -PLANE.rollRate * dt, PLANE.rollRate * dt);

    // Speed: thrust against drag, plus the energy taken or given by the climb.
    const thrust = PLANE.accel * plane.throttle;
    const gravity = -Math.sin(plane.pitch) * PLANE.gravityTurn;
    plane.speed = clamp(plane.speed + (thrust + gravity - PLANE.drag * plane.speed * plane.speed * 0.1) * dt, PLANE.minSpeed, PLANE.maxSpeed);

    // A stalled plane sinks even with the nose up.
    const stall = plane.speed < PLANE.stallSpeed ? (PLANE.stallSpeed - plane.speed) * 0.6 : 0;
    plane.vertical = Math.sin(plane.pitch) * plane.speed * 0.55 - PLANE.sink + plane.throttle * PLANE.liftPerThrottle - stall;

    plane.heading += Math.sin(plane.roll) * PLANE.turnRate * dt;
    plane.x += Math.sin(plane.heading) * plane.speed * dt;
    plane.z += Math.cos(plane.heading) * plane.speed * dt;
    plane.y += plane.vertical * dt;

    const ground = terrainHeight(plane.x, plane.z);
    plane.agl = plane.y - ground;
    if (plane.agl <= 1.5) touchDown();
  }

  // The wheels are down: a landing only counts on the strip, slow and flat.
  function touchDown() {
    const { along, across } = runwayOffset();
    const onStrip = Math.abs(along) < RUNWAY.length / 2 && Math.abs(across) < RUNWAY.width / 2;
    const gentle = plane.vertical > -5 && Math.abs(plane.pitch) < 0.22 && plane.speed < 110;
    if (onStrip && gentle) {
      plane.state = LANDED;
      plane.y = terrainHeight(plane.x, plane.z) + 0.8;
    } else {
      plane.state = CRASHED;
      plane.crashCause = onStrip ? 'Too fast or too steep for the strip' : 'Hit the ground';
    }
  }

  return { plane, step, runwayOffset };
}
