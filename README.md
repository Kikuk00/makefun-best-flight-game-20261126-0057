[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Kikuk00/makefun-best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Kikuk00/makefun-best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Angin Bayu — Island Courier

A complete, original HTML5 flight game. You fly a little red-and-cream prop courier, **PK-AB1**, around Pulau Angin — a seeded island with green valleys, a river, farm patchwork, a town, rocky ridges and two airfields — delivering cargo, threading sky rings and putting the plane down gently on a strip.

## How to play

- **Pitch / bank:** `↑` `↓` `←` `→` or `W` `A` `S` `D` — or steer with the **mouse** (position from centre is the deflection).
- **Throttle:** mouse wheel, `Shift` for full, `Ctrl` for idle, or click the throttle bar on the left edge.
- **Camera:** `C` toggles chase view and a full cockpit with lit gauges.
- **Gear:** `G` (you need it down to land), **pause** `P`, **restart** `R`, **sound** `M`.
- **Missions (title screen, click or press `1` / `2` / `3`):**
  1. **Ring Course** — thread all 8 sky rings over the island against the clock; fast rings pay a speed bonus.
  2. **Courier Run** — take off from Bayu Selatan, fly the 3 beacon rings, land at Tanjung Angin. The delivery pays 500.
  3. **Free Flight** — no timer, no course. Explore, chase rings, land anywhere flat.

**Flying it well matters.** Speed comes from the throttle, turns come from bank (a coordinated turn, `g·tan(bank)/speed`), lift comes from speed — pull up slow and the wing stalls, sink and all. Fuel burns with the throttle, and an empty tank means a dead-stick glide to the nearest flat ground. A landing counts only if it is gentle (sink under 6 m/s), slow (under 46 m/s), wings level and gear down; anything else is a crash, and the sea is not a runway.

## How to run

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — every file the game loads lives under `game/`, all art is drawn in code and all sound is synthesised with WebAudio.

Screenshots are deterministic scenes of the real game (`?shot=play|start|cockpit|land&seed=7`, see `shots.json`).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## Files

- `game/index.html` — the page: one canvas, one module script.
- `game/src/config.js` — every tunable number (flight model, airfields, missions).
- `game/src/random.js` — seeded RNG and value noise, so the island is identical every load.
- `game/src/terrain.js` — the island heightfield, airfields, ring course and clouds.
- `game/src/physics.js` — throttle, lift, stall, banking turns, fuel and ground contact.
- `game/src/render.js` — sky, terrain mesh, runways, rings and the courier plane, all drawn in code.
- `game/src/hud.js` — ALT/SPD/HDG bar, compass strip, fuel and throttle, artificial horizon, cockpit dashboard, menus.
- `game/src/audio.js` — synthesised engine drone, wind, ring chime, landing and crash sounds.
- `game/src/input.js` — keyboard and mouse, both steering the same plane.
- `game/src/missions.js` — the three sorties: starts, rings, landing fields.
- `game/src/game.js` — title / flying / paused / ended, score, timer and objectives.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — boot, resize, fixed-step loop.
