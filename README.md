# Bannerfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yyzasd/best-turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yyzasd/best-turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Bannerfall Tactics** is an original three-chapter turn-based tactics
campaign. Command seven heroes — lord, knight, archer, mage, cleric,
lancer and skyrider — across a river ford, a mountain keep and a
night siege. Every move previews its damage, hit chance, crit and
the counterattack before you commit; forests and forts grant cover,
lancers charge, mages melt armour, bows punish wings, and fallen
heroes stay fallen for the whole campaign.

![Mid-battle on the bridge: movement range, attack forecast, roster](screenshots/1-cover.jpg)

## The campaign

| Chapter | Map | Objective |
| --- | --- | --- |
| I — The Broken Ford | River, bridge, woods | Rout the raiders |
| II — The Ember Keep | Peaks, road, throne | Seize the throne with Maren |
| III — Hold Until Dawn | Gate, forts, reinforcements | Survive 6 turns (or rout them) |

## How to play

| Control | Action |
| --- | --- |
| Click a blue unit | Blue tiles = move, red fringe = attack range |
| Click a blue tile | Move there (Esc undoes before acting) |
| Click a bracketed enemy | Attack forecast: damage / hit / crit / HP after |
| Enter or STRIKE | Confirm — enemies counterattack, fast units double |
| Click a wounded ally (cleric) | Heal 12 HP |
| W | Wait / finish that unit |
| E | End turn — the enemy phase begins |
| Tab · Arrow keys · Enter | Cycle units · move cursor · select |
| H · M | Help · mute |

- **Six classes that combine.** Archers strike at range 2 but cannot
  counter up close; the mage ignores half of armour at range 1–2; the
  lancer gains +2 ATK after moving 4+ tiles; the skyrider flies over
  rivers and peaks but takes +6 from bows; the knight is a wall; the
  cleric keeps everyone standing.
- **Terrain is a plan.** Forest and hill grant +DEF and avoid, forts
  and the throne heal 4 HP a turn, rivers force you onto the bridge,
  and only the skyrider crosses the peaks.
- **An enemy that thinks.** The AI hunts clerics and mages, secures
  kills, fears counters it cannot survive, and advances through cover.
- **Permadeath and growth.** Kills earn XP; level-ups and scars carry
  through all three chapters. If Maren falls, the banner falls.

![The skyrider over the peaks of the Ember Keep](screenshots/2-battle.jpg)
![Forecast against the Warlord at the gate](screenshots/3-forecast.jpg)
![Title screen](screenshots/4-title.jpg)

## Run it

No build step, no dependencies, no network requests — every unit,
tile and sound is drawn or synthesised in code.

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `index.html`.
Staged scenes for screenshots: `?shot=cover|battle|forecast|title`.

## Structure

- `game/index.html` — page shell (canvas + status line)
- `game/src/terrain.js` — tile types, move costs, Dijkstra pathfinding
- `game/src/maps.js` — the three campaign chapters and objectives
- `game/src/units.js` — six classes, XP, level-ups, permadeath roster
- `game/src/combat.js` — forecast, hit/crit, counters, doubling
- `game/src/ai.js` — enemy phase: target scoring and advance logic
- `game/src/render.js` — terrain art, unit silhouettes, panels, overlays
- `game/src/audio.js` — WebAudio-synthesised sound effects
- `game/src/main.js` — state, turn flow, input, animation, shot staging
- `main.ts` — hands `game/` + `screenshots/` in and writes the dossier

MIT licensed. All names, maps, art and sounds are original to this entry.
