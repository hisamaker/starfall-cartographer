# Starfall Cartographer — Roguelike Deckbuilder

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hisamaker/starfall-cartographer/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hisamaker/starfall-cartographer/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

An entry for the [make.fun](https://make.fun/) bounty
[Make the best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).

You are a sky-cartographer climbing a collapsing constellation. Rooms are
stars on a chart, cards are sigils, energy is Aether, and every enemy shows
its INTENT before it acts. Draft from **137 original cards**, summon Beasts,
set face-down Wards that resolve as chains, fuse Beasts by Convergence,
tribute them by Ascension, and climb three acts of branching star-rooms to
the Last Constellation.

## Features

- **137 cards, 6 archetypes, 5 categories** — BEAST / RITE / WARD /
  CONVERGENCE / ASCENSION across CINDER (Eclipse burn), TIDE (draw/discard),
  BLOOM (block/Anchor/thorns), VOID (exhaust/HP costs), ORRERY
  (energy/Charge) and MENAGERIE (beast swarm), all browsable in the
  in-game **Card Atlas 137/137**
- **Complete run structure** — 3 acts of branching room charts
  (BATTLE / ELITE / REST / SHOP / EVENT / TREASURE / BOSS), card drafting
  (choose 1 of 3), 18 relics, tonics, card removal and upgrades, two
  cartographers with different starting decks, victory/defeat run stats
- **Intent-driven combat** — every enemy telegraphs ATTACK / DEFEND / BUFF /
  DEBUFF / SUMMON with numbers; Eclipse, Dim, Fracture, Anchor, Charge,
  Thorns and Guard statuses; boss phase changes at half HP. After each
  battle you recover 8 HP, and defeating an act boss restores 40% of
  your max HP
- **Set Wards and chains** — face-down Wards trigger on enemy actions and
  resolve last-set-first as numbered CHAIN LINKs
- **Convergence fusion and Ascension tribute** — fuse two Beasts of
  matching archetypes (12 fusions), or tribute Beasts by total Magnitude
  for 6 ritual summons
- **Seeded runs** — the seed is shown on the HUD and can be pinned on the
  title screen; the same seed charts the same road
- **Keyboard and mouse** — click cards/enemies/rooms, or Tab to any room,
  card or button and press Enter/Space; in battle 1–9 play a card, arrows
  select and target, Enter plays, Space ends the turn. The whole climb
  plays by keyboard alone
- **Synthesised WebAudio** — card snaps, ward chimes, hits and a starfield
  pad; no audio files
- **Fully static and offline** — no network requests, no libraries, no
  build step; everything lives under `game/`

## How to play

| Input | Action |
| --- | --- |
| Mouse click | Play a card, target an enemy, enter a room |
| Tab + Enter / Space | Choose the focused room, card, reward or button |
| 1–9 | Play that hand card |
| ← / → | Move hand selection |
| ↑ / ↓ | Change enemy target |
| Enter | Play the selected card |
| Space / E | End turn (your Beasts attack, then enemies act on their intents) |
| A / D / Esc | Card Atlas / deck viewer / close overlay or abandon prompt |

Serve it locally with `node serve.ts`, then open the printed address.
Screenshot states: `?shot=cover`, `?shot=map`, `?shot=atlas`, `?shot=boss`.

## Development

- `npm test` — 196 unit and integration tests (one sandbox case per card,
  effect-primitive decision tables, ward chain order, full-run simulations)
- `MAKEFUN_OUTPUT_DIR=out node main.ts` — build the entry dossier locally;
  two runs write identical bytes

## License

MIT — see `LICENSE`.
