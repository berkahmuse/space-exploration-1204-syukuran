# The Glass Ocean — Drill the Moon of Veyra

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200) [![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/berkahmuse/space-exploration-1204-syukuran/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200) [![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/berkahmuse/space-exploration-1204-syukuran/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A cross-section space exploration game for the browser. Beneath the ice of
the moon Veyra sleeps a warm hidden ocean. You pilot the drill-probe **Moth**
on a tether from the surface rig — down through singing ice and black rock
into glowing deep water — sample **six wonders**, and bring every sample
home to the lander before your oxygen or hull gives out.

The wonders: the Singing Ice Choir, the Amber Fossil Reef, the Black Smoker
Garden, the Sunken Probe Ilyra, the Glass Kelp Forest, and the Heart of
Veyra, a crystal that beats once every eleven seconds. Each one writes its
own line into the discovery log, and each fills one glowing vial on the
Moth's sample rack.

## How to play

- **WASD / arrow keys** — drive the Moth (it drifts; plan your turns)
- **Hold E or mouse button** inside a site's ring — sample it
- **Space** — sonar ping: reveals the nearest unsampled wonder
- **Mouse** — aims the headlamp
- **P** pause · **M** mute · **R** restart

Oxygen drains faster the deeper you go. Oxygen vents in the ice refill it
slowly; docking at the lander refills oxygen and repairs hull. Rock teeth
cost hull, ocean currents push you sideways, and the safe route home is
rarely the short one. Sample all six and surface beside the lander to win.

## Run locally

```sh
node serve.ts --port 18103
# open http://localhost:18103
```

Static files under `game/`, no build step, no network requests, procedural
WebAudio sound. `main.ts` copies `game/` and `screenshots/` to the output
folder and writes `dossier.json` with the vendored make.fun library.
Deterministic screenshot states live at `?shot=cover|sonar|ocean|return`.

## Layout

- `game/index.html`, `game/css/style.css` — page shell
- `game/src/main.js` — game state, rules, input, screenshot states
- `game/src/world.js` — sites, rocks, vents, creatures, depth bands
- `game/src/render.js` — the cross-section painting and HUD
- `game/src/audio.js` — synthesised sonar, ambient ocean, Heart beat
- `main.ts` — hand-in program; `serve.ts` — local static server
- `screenshots/` — real renders of the game (first by name is the cover)

MIT licensed; see `LICENSE`.
