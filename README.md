# Derby at Dusk

[![Make the best soccer game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/bocork0/makefun-soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/bocork0/makefun-soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

**Derby at Dusk** — Ember Rovers vs Harbour Blues, five a side under the lights, two
minutes on the clock. An original top-down soccer game that runs offline in a desktop
browser from its own static files: no network request, no build step.

## How to play

- **Move:** WASD or arrow keys · **Sprint:** Shift (drains stamina, walk it back)
- **Pass:** Space — finds the teammate ahead of you
- **Shoot:** click where you want the ball to go — shots rise off the grass
- **Pause:** P or Esc · **Rematch:** R after full time

You control the gold-ringed Rover; the ring jumps to the Rover nearest the ball, so you
are always in the play. Pass to shape a move, shoot when the keeper is beaten, and mind
your stamina — a spent player cannot chase the game back.

## The match

- A full pitch: mowing stripes, halfway line, centre circle, penalty boxes and arcs,
  corner arcs, two goals with nets, and a crowd that bounces when a goal goes in.
- Two teams of five in readable kits — Ember Rovers (orange) attack right, Harbour
  Blues (blue) attack left — with a keeper each, stamina per player, and a ball that
  can be passed, trapped, tackled loose, or shot rising toward the corner.
- Scoreboard and clock up top (with a shots count), a GOAL banner and celebration
  when the ball crosses the line, kick-off again, and a final whistle at 00:00 with
  the result and a rematch.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Files

- `game/index.html`, `game/src/` — `config.js` (tuning, teams, pitch), `random.js`
  (seeded RNG), `input.js` (keyboard + mouse), `world.js` (rules: players, ball,
  goals, clock, stamina), `ai.js` (teammates and opponents), `render.js` (drawing
  only), `shots.js` (screenshot scenes + autopilot), `main.js` (boot and loop)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the vendored make.fun library
- `screenshots/` — four real renders of the game's own code: title, mid-match, goal,
  full time
