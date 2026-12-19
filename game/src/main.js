// Boot and the one loop: input, the flight model, the course's rules, the
// renderer and the instruments. Screens are title, flying and over; the mode
// inside a flight is the ring run first, then the landing approach.
//
// ?seed=N fixes the scenery; ?shot=cover|rings|landing|hud stages a scene
// instead of running the loop, paints it and sets window.__shotReady.
import { PLANE, PLAY, VIEW } from './config.js';
import { createCourse } from './world.js';
import { createPlane, FLYING, LANDED, CRASHED } from './plane.js';
import { Input } from './input.js';
import { Renderer, makeCamera } from './render.js';
import { drawHud, drawTitle, drawSummary } from './hud.js';
import { Sound } from './sound.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const canvas = document.getElementById('game');
const status = document.getElementById('status');

// Collected for the screenshot runner: a scene that throws must fail loudly.
window.__errors = [];
window.addEventListener('error', (event) => window.__errors.push(String(event.message)));
window.addEventListener('unhandledrejection', (event) => window.__errors.push(String(event.reason)));

function createGame() {
  const course = createCourse(7);
  const { plane, step, runwayOffset } = createPlane(course);
  return {
    course, plane, step, runwayOffset,
    ringRadius: PLAY.ringRadius,
    mode: 'rings',
    ringsPassed: 0,
    ringsTotal: course.rings.length,
    score: 0,
    fuel: PLAY.startFuel,
    flightTime: 0,
    messages: [],
    landingQuality: 0,
    landingNote: '',
    camera: makeCamera(plane),
    screen: 'title',
    // One tick of the whole game: the model, then the course's rules.
    advance(dt, axes) {
      this.step(dt, axes);
      updateRace(this, dt);
    },
  };
}

function say(game, text, colour) {
  game.messages.unshift({ text, age: 0, colour });
  game.messages.length = Math.min(game.messages.length, 3);
}

function land(game) {
  const plane = game.plane;
  const { across } = game.runwayOffset();
  const soft = Math.max(0, Math.min(1, (plane.vertical + 5) / 4));
  const slow = Math.max(0, Math.min(1, (110 - plane.speed) / 45));
  const centred = Math.max(0, Math.min(1, 1 - Math.abs(across) / 40));
  game.landingQuality = Math.round(40 + 260 * soft * slow * (0.6 + 0.4 * centred));
  game.landingNote = soft > 0.7 ? 'butter-smooth' : soft > 0.35 ? 'firm but fine' : 'heavy arrival';
  game.score += game.landingQuality;
}

// Autopilot used only by the title screen and the shot scenes: hold the
// altitude and steer for the next ring, so the frame always looks alive.
function autopilot(game, dt) {
  const plane = game.plane;
  const ring = game.course.rings[Math.min(game.ringsPassed, game.ringsTotal - 1)];
  const want = Math.atan2(ring.x - plane.x, ring.z - plane.z);
  let delta = want - plane.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const climb = Math.max(-0.3, Math.min(0.3, (ring.y - plane.y) * 0.01));
  game.step(dt, {
    turn: Math.max(-1, Math.min(1, -delta * 2)),
    pitch: -climb,
    throttle: plane.speed < PLANE.cruise ? 0.4 : -0.2,
  });
}

function updateRace(game, dt) {
  game.flightTime += dt;
  game.fuel = Math.max(0, game.fuel - PLAY.fuelBurn * game.plane.throttle * dt);
  if (game.fuel === 0 && game.plane.throttle > 0) {
    game.plane.throttle = Math.max(0, game.plane.throttle - dt);
  }
  for (const message of game.messages) message.age += dt;

  if (game.mode === 'rings') {
    const ring = game.course.rings[game.ringsPassed];
    if (ring) {
      const dx = game.plane.x - ring.x, dy = game.plane.y - ring.y, dz = game.plane.z - ring.z;
      if (Math.hypot(dx, dy, dz) < game.ringRadius) {
        game.ringsPassed += 1;
        game.score += PLAY.ringScore + Math.max(0, Math.round(60 - game.flightTime * 0.25));
        game.fuel = Math.min(1, game.fuel + PLAY.ringFuel);
        say(game, `RING ${game.ringsPassed} CLEARED`);
        game.sound?.ring();
        if (game.ringsPassed === game.ringsTotal) {
          game.mode = 'landing';
          say(game, 'RUNWAY AHEAD - LAND', [126, 230, 160]);
        }
      }
    }
  }

  if (game.plane.state === LANDED) {
    land(game);
    game.screen = 'over';
    game.sound?.touchdown(true);
  } else if (game.plane.state === CRASHED) {
    game.screen = 'over';
    game.sound?.crash();
  } else if (game.flightTime > PLAY.maxTime) {
    game.plane.state = CRASHED;
    game.plane.crashCause = 'Out of time';
    game.screen = 'over';
  }
}

function draw(game) {
  game.renderer.draw(game);
  game.camera = makeCamera(game.plane);
  if (game.screen === 'title') drawTitle(game.ctx, game.renderer.width, game.renderer.height, game);
  else {
    drawHud(game.ctx, game.renderer.width, game.renderer.height, game);
    if (game.screen === 'over') drawSummary(game.ctx, game.renderer.width, game.renderer.height, game);
  }
}

function runShot(name, game) {
  window.__game = game;
  const scene = stageShot(name, game);
  game.screen = scene.screen;
  game.ctx = game.renderer.ctx;
  draw(game);
  window.__shotReady = true;
}

function runGame() {
  const game = createGame();
  window.__game = game;
  const input = new Input(canvas);
  const sound = new Sound();
  game.renderer = new Renderer(canvas);
  game.ctx = game.renderer.ctx;
  game.sound = sound;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const action = input.takeAction();
    if (action === 'confirm') {
      sound.start();
      if (game.screen !== 'fly') {
        const fresh = createGame();
        Object.assign(game, fresh);
        game.screen = 'fly';
        say(game, 'GATE 1 - FLY THE RINGS');
      }
    } else if (action === 'restart' && game.screen === 'over') {
      const fresh = createGame();
      Object.assign(game, fresh);
      game.screen = 'fly';
    } else if (action === 'menu') {
      const fresh = createGame();
      Object.assign(game, fresh);
    } else if (action === 'mute') {
      sound.toggleMute();
    }

    if (game.screen === 'title') {
      autopilot(game, dt);
      game.plane.state = FLYING;
    } else if (game.screen === 'fly') {
      game.advance(dt, input.axes());
    }
    sound.update(game.plane, game.plane.state === FLYING);
    draw(game);
    status.textContent = game.screen === 'fly'
      ? `Flying. Ring ${Math.min(game.ringsPassed + 1, game.ringsTotal)} of ${game.ringsTotal}. Altitude ${Math.round(game.plane.y)} metres.`
      : '';
  }
  requestAnimationFrame(frame);
}

if (shot) {
  const game = createGame();
  game.renderer = new Renderer(canvas);
  runShot(shot, game);
} else {
  runGame();
}
