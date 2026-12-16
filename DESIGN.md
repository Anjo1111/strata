# Strata v5: design notes

Idle mining game with no ads and no purchases. Version 5 was built on 2026-12-16. It runs as an installable web app (Android and PC) from GitHub Pages, and as a single HTML file in claude.ai.

## What changed from v4
| Area | v4 | v5 |
|---|---|---|
| Delivery | One HTML file in claude.ai | Installable app (PWA) at anjo1111.github.io/strata: home screen icon, full screen, works offline, updates itself. The claude.ai artifact stays as a second way to play. |
| Controls | Side panel with tabs and station cards | Controls sit in the mine: a level button and a round crew button per station, an Open button for the next shaft, a Build button for the refinery. Menus live in a bottom dock (Upgrades, Crew, Tasks, Gems, Reset, More). |
| Buying | Buy mode in the top bar, one tap per buy | Station sheet with x1/x10/x100/Next/Max, the gain per buy (+$/s), the next milestone, and hold-to-repeat buying. |
| Help | A goal line | 9-step tutorial with a spotlight and a pointing hand, a UI tour, one-time cards when a feature first appears, a How to play page, and a goal bar you can tap to be pointed at the next step. |
| New features | none | Daily missions with a chest and a 7-day streak, gem crafting (5 of a gem make 1 of the next), a planet map for expeditions, a richer welcome-back report. |
| Graphics | Cartoon art | Mine lighting (deeper is darker, warm lantern pools), coins that fly to the cash counter, confetti on milestones, ore chunks into the crates, planet weather (dust, snow, fireflies, aurora), robot miners on Ares and Umbra, managers with glasses. |
| Sound | Synth beeps | Kenney sound effects and jingles (CC0), synth as fallback, vibration on Android. |
| Settings | Sound toggle | Volume, sound on/off, vibration, number format (1.5Qa or 1.5e15), fewer effects, tutorial hints, tour replay, install, backups. |
| Saves | Local and claude.ai cloud | The same, plus backup files (.json) and save codes that move a mine between the app and claude.ai. |

## The app (PWA)
- **Hosting:** public repository Anjo1111/strata, GitHub Pages from `main` /docs.
- **Install:** `manifest.webmanifest` (standalone, portrait, icons 192/512 plus maskable versions, theme #2B1E15). Chrome on Android installs it as a WebAPK, so it shows in the app drawer and on the home screen. Desktop Chrome and Edge install it as a window.
- **Offline and updates:** `sw.js` caches the app shell on install and serves it cache-first. Every build writes a new cache name (version plus a hash of the page), so a release is a new service worker. When it has downloaded, the top bar shows Update; tapping it saves and reloads into the new version. Closing the app also switches over.
- **Android Back:** every open sheet or dialog adds one history entry, so Back closes the top one instead of leaving the app.
- **Storage:** the app asks the browser to keep its storage. Saves are per device and per browser; a backup file covers clearing site data or moving phones.
- **Icons:** rendered from the game's own Kenney miner head (tools/make_icons.py).

## Interface
- **Phone:** HUD (cash, income, goal bar), the scrolling mine, the dock. Sheets slide up from the bottom; station sheets leave the station visible above them and dim nothing, so the mine keeps running and stays tappable. The sheet closes with X, Back or a swipe down.
- **Wide screens (900 px and up):** the sheet becomes a side panel, the mine stays centred, the dock sits at the bottom.
- **Level button:** name, level and a milestone bar. Green with a bouncing arrow when one level is affordable, a red "slow" tag on the station that limits income.
- **Crew circle:** a + with the price while the station is manual (one tap hires when affordable), the boss's portrait once hired, a pulsing bolt when a manager's ability is ready (tap to use), a timer while it runs or cools down.
- **Canvas size:** the mine canvas is capped at 4096 device pixels a side so phone GPUs can accelerate it; Fewer effects draws at 2x.

## Tutorial steps
Tap the shaft, tap the lift, tap the cart, hire a cart driver, hire a lift operator, hire a foreman, open the Copper upgrades, buy a level, open Iron. Steps finish by what happened, so doing them in another order still counts. While a hire isn't affordable yet, the hint steps aside and the goal bar explains. Version 4 players skip the tutorial and get one "Welcome to Strata 5" card instead; cards for features they already used are skipped.

## Daily missions
- Three per local day from eight kinds (taps, earnings, geodes, contracts, levels, abilities, upgrades, hurries), picked with a seed from the date. Progress counts from lifetime counters, so a reset mid-day doesn't undo it.
- Rewards: 10 min of income, a gem, and core samples (or 15 min of income before the first reset).
- Chest after all three: 30 min of income plus 1 to 7 gems by streak day. Missing a day resets the streak.

## Levers (unchanged from v4)
| Lever | Source | Effect |
|---|---|---|
| Shaft levels | cash, c0·r^L | prod × L × milestones (x2 every 25 to 300, x3 at 100/200/300, then sparser to 5000) |
| Automation | cash: lift $25, cart $15, shaft 12× (Copper–Silver) or 4× (Gold+) its open cost, refinery $60K | the station runs on its own and earns offline |
| Managers (11) | cash, 1000× mine cost (lift $300K, cart $450K, refinery $50M) | x2 (x3 or x4 with Manager academy) plus an ability: Rally x5, Express x3, Rush x3, Blast furnace x3 |
| Super managers (11) | 150 to 500K samples | permanent automation, x4, and the ability fires on its own |
| Breakthroughs (28) | 20 to 3e10 samples | per mine x3 then x5; lift and cart x3/x5; bars x1.5/x2; taps x5; offline x2; all mines x3, x5, x7, x10 |
| Sample Lab (13) | samples, geometric costs | rich veins, hydraulics, crews, geology, survey, academy, head start, Union contract, golden eye, tap master, long shifts, trusted managers, foreman ledger |
| Refinery | build $50K, levels 5e4·1.08^L | smelts up to 25·L·milestones $/s of ore into bars worth x2 (x1.25 per cash upgrade); ore it can't take sells raw |
| Cash upgrades (130) | cash, AdCap cycles | mine x3, lift x3, cart x3, all x3, walk x1.25, refinery bars x1.25 and smelting x3 |
| Gems (8) | geodes, cave-ins, rare veins, contracts, missions, crafting | levels at 1/3/6/10/15/21/28/36/45/55 owned; a full set gives +25% on everything |
| Achievements (70) | play | +2% each |
| Star fragments | expeditions | +10% everything and +5% samples each |
| Planets (5) | expeditions | Terra, Ares, Glacia, Verdant, Umbra, each with its own rules, look and weather |

The economy is the same as v4. Samples = 40 × (life / $1T)^0.22, chosen because a run's earnings scale about M^3.3 with a global multiplier M, so the exponent sets the feedback per reset (p = 1 or 0.5 run away, v3's 1/6 stalls). Daily missions add roughly one hour of income per day, which doesn't move the pacing.

## Pacing (from v4, real game loop, greedy bot)
- Run 1: Iron at 1.4 min, Silver 5, Gold 9, Emerald 15, Ruby 26, Diamond 38, Mythril 60 min; reset value 111 samples at 60 min.
- Five one-hour runs: samples 115 → 309 → 950 → 3.3K → about 9K; Mythril at 42, 23, 15 and 12 min in runs 2 to 5.
- v5 tutorial with real taps: all nine steps in about 2 minutes of play (tut5.py).

## Tests run for v5 (2026-12-16)
- **Tutorial:** played with real touch taps on a 412×915 phone emulation, all nine steps, no errors.
- **Features (feat5.py, 21 checks):** all 20 sounds decode; missions create, claim and open the chest with the right gems; streak continues the next day and resets after a gap; crafting needs 5; number formats; fewer effects; mute; save round trip; a v4 save loads with the tutorial done and known cards skipped; the welcome card shows; prestige keeps settings, missions and cards; dock state; hold-to-buy bought 8 levels in 1.2 s; crew circle hires; the bolt appears and fires the ability.
- **App (pwa5.py, local server):** service worker controls the page; Back closes the dialog, then the sheet, without leaving; offline reload works; a new release shows Update and reloads into it with progress kept.
- **Live check (v4 shell on GitHub Pages):** manifest valid, service worker active, offline reload works; Chrome's only installability note was the test browser's incognito mode.
- **Rendering:** median 1.4 ms per frame on the phone emulation in headless Chrome without a GPU, with periodic software raster flushes that a phone GPU does not have; desktop 61 fps.

## Saves
- **Keys:** still `strata-save-v4` locally and `data/users/<id>/save4` in the claude.ai cloud, so claude.ai players continue straight into v5. Saves are written as version 5 (adds settings, daily missions, seen cards).
- **v3 saves:** the carry-over offer from v4 still works.
- **Offline earnings:** only automated stations earn offline. The cap is 12 h plus 6 h per Long shifts level.

## Files
- `docs/`: the built app for GitHub Pages (index.html, manifest, sw.js, icons).
- `build/artifact.html`: the single-file version for claude.ai (not in git).
- `src/`: toon.js (characters incl. robot), bgimg.js (scenery), sounds.js (sounds), logic.js (economy), gfx.js and toonrig.js (drawing), audio.js, game.js (simulation), render.js (scene), actions.js, pwa.js (install, offline, updates, Back, backups), fx.js (screen effects), overlay.js (controls in the mine), sheets.js (station and menu sheets), tutorial.js (tutorial, tour, cards), features.js (missions, chest, crafting), ui.js (HUD, dialogs, saves, settings, loop), style.css, index.template.html, sw.template.js, manifest.json.
- `tools/`: chars_extract.py, bg_extract.py, rig tools, make_icons.py, sounds.py.
- `tests/`: v4 economy sims and bots; v5 checks live in the release zip.

## Roadmap ideas (v6)
- Depth hazards that need gear (gas, water) and an event mine
- More planets with their own building sets
- Reminders when the daily chest or a full offline cap is waiting (needs push notifications)
- Cloud sync between the app and other devices
