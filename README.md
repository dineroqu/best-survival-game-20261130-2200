# Emberfall — a survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/dineroqu/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/dineroqu/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Survive on a seeded island: gather by day, keep the fire lit, and stay in the
light when the wolves come out at night.

## The game

You wake up in a forest clearing with an axe, a few berries, and one long day
ahead of you. Chop trees for wood, crack rocks for stone, pick berry bushes.
Craft a campfire, a torch, and wooden walls. Cook berries and wolf meat at the
fire into roast food that restores hunger and a little health. Hunger drains
all the time; when it hits zero you start starving.

At dusk the light fades and ash wolves and dusk wolves stalk out of the dark.
They will not step into campfire light or torch light — but a fire burns
through its fuel, and a torch burns out, so every night is a choice: spend
wood to feed the fire, or spend it on walls and wake up to what is left.

Rain comes and goes, clouds drift over the daylight, and the pond shimmers.
Each dawn the day counter rises and the wolves come in greater numbers.

## Controls

- **Move:** WASD or arrow keys
- **Gather / fight:** click (axe swing toward the mouse)
- **Hotbar:** 1 Axe · 2 Torch · 3 Berry · 4 Meat · 5 Roast · 6 Campfire · 7 Wall
- **B** craft a campfire kit (5 wood + 3 stone) — then press 6 and click the ground
- **T** craft and light a torch (2 wood, burns 75 seconds)
- **W** craft a wall (4 wood) — then press 7 and click to raise it
- **F** cook berries and meat at a nearby lit campfire
- **E** feed a nearby campfire with 2 wood
- **Q** eat the selected food
- **P** or **Esc** pause · **M** mute · **R** try again after game over

## How to run

No build step, no network: the game is plain static files under `game/`.

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. `game/index.html` also
opens from any static server. The island is seeded (`?seed=1` by default),
so the same seed always grows the same trees, rocks and pond.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own
code in a headless browser, taken from deterministic presets:

1. `1-start.jpg` — day one, the clearing, HUD and hotbar
2. `2-gather.jpg` — mid-day gathering beside a lit campfire and a wall
3. `3-night.jpg` — night two, wolves circling the firelight in the rain
4. `4-end.jpg` — the game-over screen after four days

Open the game with `?shot=start&seed=1` (or `gather`, `night`, `end`) to jump
straight into any of those scenes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=tvfbjxfd&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
