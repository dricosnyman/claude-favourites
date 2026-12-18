# Karoo Nights

**Survive the night. Drive to the Cape.**

An original survivors-like roguelite for your phone, in HD pixel art. Each stage is one leg of the N1 from Pretoria to Cape Town, at night.
Shadow creatures pour out of the dark; your weapons fire on their own; you steer with one thumb, grab gems, pick upgrades and try to see the dawn.

Everything is in one file (`index.html`): no downloads, no ads, no internet needed once it's on your phone.

## Getting it onto an Android phone

- **Easiest:** copy `index.html` to the phone and open it in Chrome. It runs fully offline.
- **As an app (needs GitHub Pages):** open the hosted page once on wifi, then tap **INSTALL** on the title screen (or Chrome menu → *Add to Home screen* / *Install app*). After that it opens from the home screen and works offline.
  If *Add to Home screen* does nothing, some phones (Xiaomi, Huawei, Oppo and others) block it: Settings → Apps → Chrome → Permissions → allow **Home screen shortcuts**.

Your progress (gold, upgrades, unlocks, quests) is saved on the phone. A run in progress is saved too, so if the phone kills the browser you can tap **CONTINUE RUN**.

## How to play

- **Move:** put your thumb anywhere on the lower part of the screen and drag. The stick appears under your thumb.
- **Dash:** double-tap (or tap with a second finger). You're invulnerable for a moment.
- **Fight:** you don't aim. Weapons fire on their own.
- **Level up:** pick 1 of 3 cards (sometimes 4). REROLL, SKIP and BANISH are limited; buy more in the Garage.
- **Evolve:** get a weapon to Lv 8, own its paired passive (the card tells you which), then open a chest. Minibosses at 2:30, 5:00 and 7:30 drop chests.
- **Win:** the stage boss arrives at 10:00. Kill it and dawn breaks.
- **On the map:**
  - **Boulders:** walk into them to mine gold. Gold veins and diamonds pay much more.
  - **Windpumps:** stand in the ring for 3 s to choose a rare boon.
  - **Padstals:** buy a chest with gold. The price goes up each time, and every rand you spend is one less for the Garage.
  - **Crates:** food, magnets, freeze, bombs.
- **Load shedding:** sometimes the power cuts out. Stay in your lantern light; gems are worth 1.5× in the dark.

Settings has a **battery saver** (30 fps), screen shake, damage numbers, sound, music and vibration.

## What's in it

- 5 stages along the N1: Pretoria, Free State, Great Karoo, Hex River Pass and Cape Town.
- 5 bosses.
- 17 creatures.
- 7 heroes, one of them a secret.
- 11 weapons, each with an evolution.
- 14 passives.
- 27 quests.
- A garage of permanent upgrades.
- Nightmare mode for beaten stages.

## Building from source

```
node karoo/tools/build.js          # -> karoo/index.html + manifest.webmanifest + sw.js
node karoo/tools/icons.js          # -> karoo/icon-192.png, icon-512.png (from the game's own sprites)
node karoo/tools/smoke.js --html karoo/index.html --secs 40 --shots /tmp/shots   # headless playtest
```

`DESIGN.md` has the design and the module contract. The source lives in `src/`; scripts are concatenated in filename order:

| File | What it holds |
|---|---|
| `00_core.js` | shared core |
| `10_art.js` | art |
| `20_engine.js` | engine, lighting, audio, input |
| `30_content.js` | content |
| `40_run.js` | run logic |
| `50_ui.js` | UI and save data |
| `99_main.js` | boot |

All names, creatures, art, music and text are original to Karoo Nights.
