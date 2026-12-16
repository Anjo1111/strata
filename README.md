# Strata

A cartoon idle mining game in the spirit of Idle Miner Tycoon and AdVenture Capitalist, with no ads and no purchases.
Dig eight ever deeper mines, run the lift and the cart by hand until you hire crews, smelt bars, take contracts,
collect gems, reset for core samples and fly to new planets.

**Play:** https://anjo1111.github.io/strata/

## Install it as an app

- **Android (Chrome):** open the link, then tap **Install** in the game's top bar, or Chrome's menu (⋮) → **Install app**.
  Strata then sits in your app drawer and on your home screen, opens full screen and works offline.
- **Windows, macOS, Linux (Chrome or Edge):** open the link and click the install icon at the right end of the address bar.

New versions download in the background. When one is ready, an **Update** button appears in the top bar.
Your progress is saved on the device. Use **Menu → Back up to file** now and then, because clearing Chrome's site data also clears the game.

## Build

```
python3 build.py              # writes docs/ (the web app) and build/artifact.html (single-file version)
python3 tools/make_icons.py   # re-renders the app icons from the game art (needs Playwright + Chrome)
```

`src/` holds the game: `logic.js` (economy and content), `game.js` (simulation), `gfx.js`, `toonrig.js` and `render.js`
(drawing), `actions.js` and `ui.js` (player actions and interface), `pwa.js` (install, offline, updates, back button, backups).
GitHub Pages serves the `docs/` folder of the `main` branch.

## Credits

- Characters: [Toon Characters 1](https://kenney.nl/assets/toon-characters-1) by Kenney, CC0.
- Scenery: [Background Elements Redux](https://kenney.nl/assets/background-elements-redux) by Kenney, CC0.
- Font: [Fredoka](https://github.com/hafontia-zz/Fredoka) by Milena Brandão and Hafontia, SIL Open Font License 1.1.

License texts are in `licenses/`.
