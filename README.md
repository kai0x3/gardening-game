[![Best Gardening Game](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Rank](https://make.fun/badge/best-gardening-game-20261201-2200/kai0x3/gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Reward](https://make.fun/badge/best-gardening-game-20261201-2200/kai0x3/gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

# Verdant Acres

A complete, original 2D gardening game that runs in a desktop browser from static files —
no network, no build step. Open `game/index.html` and tend your garden through a full year
of four seasons.

Plant seeds in the beds, water them with the can in your hand, and harvest ripe crops
into your basket. Sell the harvest at the market, buy more seeds, and mind the seasons:
every crop grows half again as fast in its own season, and a rainy day waters every bed
for free. Each day ends with a summary, and the year ends with a grade — can you earn
the title of Master Gardener?

## How to play

| Input | Does |
| --- | --- |
| Click a bed | Plant the selected seed, water a thirsty crop, or harvest a ripe one |
| 1–6 | Pick a seed from the pouch (Sunpetal, Moonberry, Golden Corn, Ember Pumpkin, Frost Turnip, Star Melon) |
| W or C | Take the watering can in hand |
| H | Take the harvest basket in hand |
| S | Take the seed pouch in hand |
| Space or E | End the day (the sun sets, the soil dries, the next day begins) |
| P or Esc | Pause |
| M | Mute the sound |
| Click BUY | Buy one seed of that crop at the market |
| Click SELL ALL | Sell the whole harvest basket for coins |

## The crops

Six original crops, each with its own look at every stage of growth — seed, sprout,
leafy, budding, ripe — and its own schedule and price:

- **Sunpetal** — 2 days, Spring's favourite, quick golden blooms
- **Moonberry** — 3 days, Summer berries
- **Golden Corn** — 4 days, tall Summer cobs
- **Ember Pumpkin** — 5 days, big Autumn pumpkins
- **Frost Turnip** — 3 days, hardy Winter roots
- **Star Melon** — 6 days, the slow, dear prize melon

## Features

- 24 garden beds with crops visibly growing through five stages
- A watering can in hand (the mouse cursor), with droplet and sparkle effects
- Seed pouch and harvest basket inventories, always on screen
- A season calendar: 28 days across Spring, Summer, Autumn and Winter, with the
  season's palette repainting the whole garden
- A day cycle with a travelling sun, weather (sunny, cloudy, rainy), and a clean
  day summary when the sun sets
- Shop and economy: buy seeds, sell harvests, grow your purse across the year
- Synthesised WebAudio sound effects — planting, watering, harvesting, coins,
  day and season chimes — no audio files
- Title, pause, day-summary and year-end screens, with a best-year record kept
  in the browser
- Deterministic screenshot scenes: `?shot=start|play|harvest|end&seed=1` stages
  a real garden by the real rules, so every screenshot is a true render

## Files

- `game/index.html` — the page that loads the game
- `game/src/main.js` — boot, the one loop, and the screens
- `game/src/config.js` — tuning, crops, seasons and colours
- `game/src/world.js` — the garden's rules: planting, watering, growth, harvest, shop, days
- `game/src/render.js` — all canvas drawing: beds, plants, can, panels, calendar
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/random.js` — the seeded random source behind weather and screenshots
- `game/src/shots.js` — the deterministic screenshot scenes
- `main.ts` — the make.fun hand-in program (copies `game/` and `screenshots/`, writes `dossier.json`)
- `serve.ts` — a tiny local server: `node serve.ts`, then open http://localhost:8080

## Play it locally

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

## License

MIT — see `LICENSE`.
