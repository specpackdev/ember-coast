# Ember Coast

A sunset coastal flight game for the desktop browser, built for
[make.fun](https://make.fun/c/best-flight-game-20261219-1200/)'s *Make the best flight game*
bounty. You fly a light jet down the coast through a run of glowing gates, then line up and
land on the runway before the fuel runs out.

[![Make the best flight game](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![Rank](https://make.fun/badge/best-flight-game-20261219-1200/specpackdev/ember-coast/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![Reward](https://make.fun/badge/best-flight-game-20261219-1200/specpackdev/ember-coast/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

## Play

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open the address in a desktop Chrome. Everything the game loads is a file under `game/`; there
is no build step and no network request.

## Controls

| Key | Action |
| --- | --- |
| W / S, Up / Down | climb and dive |
| A / D, Left / Right | bank and turn |
| Shift / Ctrl | throttle up and down |
| Mouse | nudges the stick |
| Space / Enter | start |
| R | fly again after the flight ends |
| M | mute |

## The flight

Seven gates lead from over the sea down to the runway. Each gate you clear scores and tops up
the fuel. Past the last gate the approach bars appear: the glide slope on the left, the
localiser along the bottom. Touch down on the strip, slow and flat, for the landing bonus.

## Layout

- `game/index.html` - the page; every other file is an ES module it loads.
- `game/src/main.js` - the loop, the screens and the course rules.
- `game/src/plane.js` - the flight model.
- `game/src/world.js` - the terrain field, its baked texture and the course.
- `game/src/render.js` - the mode-7 ground, sky, objects and the plane.
- `game/src/hud.js` - the instruments.
- `game/src/sound.js` - the synthesised engine and effects.
- `game/src/input.js`, `game/src/config.js`, `game/src/random.js` - controls, constants, seeded noise.
- `main.ts` - the hand-in program: copies `game/` and `screenshots/` to `/output` and writes the dossier.

## License

MIT, see [LICENSE](LICENSE).
