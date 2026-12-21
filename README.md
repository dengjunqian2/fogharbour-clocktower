# 雾港钟楼 · The Fogharbour Clocktower

[![make.fun](https://make.fun/badge/best-escape-room-game-20261221-1600)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/rank/dengjunqian2/fogharbour-clocktower)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/reward/dengjunqian2/fogharbour-clocktower)](https://make.fun/bounty/best-escape-room-game-20261221-1600)

Entry for the make.fun bounty [Make the best escape room game](https://make.fun/bounty/best-escape-room-game-20261221-1600).

You wake in a fogbound harbour town at 04:47. The clocktower has stopped,
the door is locked, and the harbour bell must ring before dawn or the
fog-ships dare not come in. Someone wants that bell silent. Work your way
through the tower, the harbour office, the lighthouse cottage and the
underworks, piece together what the harbourmaster has been moving on fog
nights, and choose how the night ends.

## How to play

Open `game/index.html` in any desktop browser. It is fully offline: no
network requests, no external dependencies, no external assets. Every
scene is drawn procedurally on canvas and every sound is synthesized with
WebAudio.

- Tap the glowing hotspots to explore each room. Names appear on hover;
  keyboard focus (Tab) works too, and Esc closes panels.
- Items go into the bag at the bottom. Select an item, then tap a target
  in the scene to use it. Select an item and press **Combine**, then tap a
  second item to combine them (16 combinations).
- Clues are written into the notebook automatically. The map shows every
  unlocked room and your current objective.
- Stuck? The hint button gives three tiers of help — direction, specific,
  nearly the answer — each costing score.
- Progress autosaves; there are also three manual save slots.

## What's inside

- **4 chapters, 14 rooms** — clocktower base, gear room, clock-face room,
  roof; harbour office hall, archive, telegraph room; lighthouse cottage,
  oil store, lookout; underworks channel, pump room, old cabin, dock exit.
  Every room has 8–12 hotspots.
- **14 puzzle kinds** — four-digit code lock, gear alignment, clock
  setting, star-ring alignment, bell melody, signal-lamp colour sequence,
  sliding tiles, Morse telegraph, chemical ratio mixing, pipe connection,
  mirror light path, buoyancy, counterweight balance, and key-tooth
  filing. Answers are seeded per run, and every clue matches its run, so
  the game replays differently each time.
- **Inventory system** — 40+ items, item details, 16 two-item
  combinations, use-item-on-hotspot with specific wrong-use feedback.
- **Story and endings** — skippable chapter cards, 6 letters, 12 harbour
  badges, and 3 endings (ring on time, ring late, leave with the secret)
  decided by your final choice and what you collected. An ending gallery
  remembers the roads you have taken.
- **30 achievements**, run statistics, chapter summaries, and an
  S/A/B/C rating from time, hints, exploration and collection.
- **Modes** — standard, speedrun (story skipped, timer front and centre),
  and casual (no timer pressure).
- **Full Chinese / English bilingual UI**, settings for volume, ambient
  music, reduced motion, font size, and high-contrast hotspots.
- **Synthesized audio** — harbour ambience, interaction sounds, bell
  tones, Morse beeps and a slow chord pad. No audio files.

## Screenshots

Real renders from the game, taken with fixed-seed states
(`game/index.html?shot=room|puzzle|map|title`):

- `screenshots/1-room.jpg` — the gear room: scene hotspots, inventory, HUD
- `screenshots/2-puzzle.jpg` — the code cabinet keypad with the clue notebook
- `screenshots/3-map.jpg` — the Fogharbour map and collection progress
- `screenshots/4-title.jpg` — title screen over the foggy harbour

## Project layout

- `game/index.html` — entry page (title screen, HUD, modal shell)
- `game/data.js` — rooms, hotspots, items, combinations, clues, puzzles,
  achievements, letters, endings, and every bilingual string
- `game/scenes.js` — procedural canvas painting for the title and all
  14 rooms (layered props, light, fog)
- `game/engine.js` — state machine, inventory, the 14 puzzle widgets,
  notebook/map/hints, scoring, saves, audio synthesis
- `game/style.css` — night-harbour theme, HUD, inventory, modal widgets
- `main.ts` — dossier builder (Node 22); `vendor/makefun-game.ts` is the
  make.fun kit library copied unchanged

## Dossier

```sh
node main.ts            # writes dossier.json (deterministic, byte-identical)
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

The dossier text stays under the 163,840-byte cap and the four
screenshots are each under 262,144 bytes.

## License

MIT — see `LICENSE`.
