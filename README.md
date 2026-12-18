# Voidbloom Eclipse Arena — 72 Cards, 14 Keywords, 8 Wardens, Draft + Ladder + Roguelike Run

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Gyokuen01/voidbloom-eclipse-arena/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Gyokuen01/voidbloom-eclipse-arena/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

**The board flips DAY / NIGHT every 3 turns.** Every card has a phase:
when the eclipse turns, aligned creatures surge with +1 Attack and the
whole arena re-lights from gold dawn to violet night. Time your plays
around the flip — or cast Total Eclipse and flip it yourself.

![Eclipse battle](screenshots/1-cover.jpg)

## What's inside

- **72 unique cards** — 6 factions (Solaris ☀, Umbral ☾, Verdant ❀,
  Tide ≈, Ember ♨, Void ◐) × 12 cards: 60 creatures + 12 spells,
  14 legends, each with procedural SVG art drawn from its seed.
- **14 implemented keywords** — AEGIS, SWIFT, DRAIN, VENOM, PIERCE,
  THORNS, ECHO, FROST, BLAZE, VOID, BLOOM, STORM, GRAVITY, MIRROR.
- **8 wardens** — a boss ladder where each warden bends a rule
  (frozen first creature, heavy halo, phase flips every 2 turns…).
- **3 modes** — Warden Ladder, Eclipse Draft (pick 15 from 1-of-3),
  and a Roguelike Run (12-node map, elites, shop, rest, 12 relics, boss).
- **Readable AI** — the warden announces its intent; trades, Aegis
  breaks and lethal are all telegraphed so you can counter.
- **Feel** — dealt hands, summon pops, eclipse flip-wave across every
  card, attack lunges, floating damage, particles, procedural WebAudio.
- **Keyboard + mouse** — click to play/attack, 1–9 select, Space ends
  the turn, Esc cancels. Hover any card for keyword rules.

## Play

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
`buildDossier` from the kit's `vendor/makefun-game.ts`, unchanged.

## Layout

- `game/index.html` — title, ladder, draft, run map, vault, battle table
- `game/css/arena.css` — split day/night arena, card flip/lunge animation
- `game/js/cards-data.js` — 72 cards, 14 keywords, 8 wardens, 12 relics
- `game/js/art-svg.js` — procedural card + warden portrait SVG art
- `game/js/engine.js` — seeded engine, eclipse flips, AI, draft, run map
- `game/js/render.js` — DOM rendering, damage numbers, particles
- `game/js/audio.js` — synthesized sound, zero audio files
- `game/js/main.js` — modes, input, keyboard, showcase states

Entered in the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).
MIT licensed — see `LICENSE`.
