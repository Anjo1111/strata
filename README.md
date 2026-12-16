# Strata

A cartoon idle mining game in the spirit of Idle Miner Tycoon and AdVenture Capitalist, with no ads and no purchases.
Dig eight ever deeper mines, run the lift and the cart by hand until you hire crews, smelt bars, take contracts and daily missions,
collect and craft gems, reset for core samples and fly to new planets.

**Play:** https://anjo1111.github.io/strata/

## Install it as an app

- **Android (Chrome):** open the link, then tap **Install** in the game's top bar, or Chrome's menu (⋮) → **Install app**.
  Strata then sits in your app drawer and on your home screen, opens full screen and works offline.
- **Windows, macOS, Linux (Chrome or Edge):** open the link and click the install icon at the right end of the address bar.

New versions download in the background. When one is ready, an **Update** button appears in the top bar.
Progress is saved on the device. Use **More → Backup and restore** now and then, because clearing Chrome's site data also clears the game.
A save code moves a mine between the app and the claude.ai version.

## How it plays

Tap a shaft to start a shift, tap the lift and the cart to move the ore, and hire crew with the round button next to each level button.
Level buttons open a station's upgrades. The bottom bar holds Upgrades, Crew, Tasks (contracts and daily missions), Gems, Reset and More
(stats, achievements, settings, backups, how to play). A short tutorial points the way at the start.

## Build

```
python3 build.py              # writes docs/ (the web app) and build/artifact.html (single-file version)
python3 tools/make_icons.py   # re-renders the app icons from the game art (needs Playwright + Chrome)
python3 tools/sounds.py DIR   # re-packs the Kenney sounds from the unzipped packs in DIR
```

Checks: `tests/tut5.py` (tutorial with real taps), `tests/feat5.py` (missions, crafting, settings, saves, controls),
`tests/pwa5.py` (service worker, Back button, offline, updates), `tests/backup5.py` (backup file save and load), `tests/perf5.py` (render time). GitHub Pages serves `docs/` on `main`.
DESIGN.md explains the economy, the systems and the test results.

## Credits

- Characters: [Toon Characters 1](https://kenney.nl/assets/toon-characters-1) by Kenney, CC0.
- Scenery: [Background Elements Redux](https://kenney.nl/assets/background-elements-redux) by Kenney, CC0.
- Sounds: [Interface Sounds](https://opengameart.org/content/interface-sounds), [50 RPG sound effects](https://opengameart.org/node/21999) and [85 Short music jingles](https://opengameart.org/node/22000) by Kenney, CC0.
- Font: [Fredoka](https://github.com/hafontia-zz/Fredoka) by Milena Brandão and Hafontia, SIL Open Font License 1.1.

License texts are in `licenses/`.
