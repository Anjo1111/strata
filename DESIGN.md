# Strata v4: design notes

Idle mining game in one HTML file. No ads and no purchases. Version 4 was built on 2026-12-16.

## What changed from v3
| Area | v3 | v4 |
|---|---|---|
| Art | Procedural pixel art | Cartoon art. The characters are Kenney "Toon Characters 1" (CC0) as vector parts on their pose rig, with tweened animation. The scenery is Kenney "Background Elements Redux" (CC0). Everything else is drawn in the same flat style. |
| Start | Lift and cart ran on their own | Everything is manual. A shaft digs for one 6 s shift per tap, and the lift and cart make one trip per tap. You hire crew to automate each station. |
| Samples | 50 × (life / $1T)^(1/6), which felt like a wall | 40 × (life / $1T)^0.22. Contracts and rare veins also pay samples. |
| Sample sinks | Lab only | Lab (13 nodes, including the new Union contract), 28 breakthroughs and 11 super managers |
| New systems | none | Refinery, contracts, random events, gem collection |
| UI | Pixel font, dark | Fredoka font (OFL) and a timber and pine look. Tabs: Mine, Upgrades, Crew, Gems, Reset, Stats. |

## Art and licenses
- **Characters:** Kenney Toon Characters 1, CC0 (opengameart.org/content/toon-characters-1).
  - tools/chars_extract.py flattens the vector parts and the 45 pose transforms into src/toon.js.
  - Poses are blended per part (angle and position lerp), so walks, swings and carries are smooth.
  - Clothes are recoloured per shaft from each character's 12-colour palette.
  - Hard hats, pickaxes (6 tiers), clipboards, ties, crowns, ore sacks and a briefcase are drawn on top.
- **Scenery:** Kenney Background Elements Redux, CC0. It provides the trees per planet, bushes, clouds, the office house, the sun and moon, and the mountain and hill strips.
- **Font:** Fredoka variable (SIL Open Font License).
- **Credits:** listed in the game menu.

## Levers
| Lever | Source | Effect |
|---|---|---|
| Shaft levels | cash, c0·r^L | prod × L × milestones (x2 every 25 to 300, x3 at 100/200/300, then sparser to 5000) |
| Automation | cash: lift $25, cart $15, shaft 12× (Copper–Silver) or 4× (Gold+) its open cost, refinery $60K | the station runs on its own and earns offline |
| Managers (11) | cash, 1000× mine cost (lift $300K, cart $450K, refinery $50M) | x2 (x3 or x4 with Manager academy) plus an ability: Rally x5, Express x3, Rush x3, Blast furnace x3 |
| Super managers (11) | 150 to 500K samples | permanent automation, x4, and the ability fires on its own |
| Breakthroughs (28) | 20 to 3e10 samples | per mine x3 then x5; lift and cart x3/x5; bars x1.5/x2; taps x5; offline x2; all mines x3, x5, x7, x10 |
| Sample Lab (13) | samples, geometric costs | rich veins, hydraulics, crews, geology, survey, academy, head start, Union contract, golden eye, tap master, long shifts, trusted managers, foreman ledger |
| Refinery | build $50K, levels 5e4·1.08^L | smelts up to 25·L·milestones $/s of ore into bars worth x2 (x1.25 per cash upgrade). Ore it can't take sells raw. |
| Cash upgrades (130) | cash, AdCap cycles | mine x3, lift x3, cart x3, all x3, walk x1.25, refinery bars x1.25 and smelting x3 |
| Gems (8) | geodes, cave-ins, rare veins, contracts | levels at 1/3/6/10/15/21/28/36/45/55 owned: taps, mines, lift, cart, bars, luck, offline, samples. A full set gives +25% on everything. |
| Achievements (70) | play | +2% each |
| Star fragments | expeditions | +10% everything and +5% samples each |
| Planets (5) | expeditions | Terra, Ares, Glacia, Verdant, Umbra, each with its own rules and look |
| Taps | active play | a manual shift, plus max(mine prod, 10% of shaft output) per tap, combo up to x2 |

## Why the sample curve is 0.22
A run's lifetime earnings scale with a global multiplier M roughly as M^3.3 (measured with elast.js). Samples = c · life^p therefore feed back with q ≈ 3.3·p.
- **p = 1** (one sample per $1B, as suggested) and **p = 0.5** (AdCap's square root) both run away. They reach 10^50 within hours in chain4.js.
- **v3's p = 1/6** gives q ≈ 0.55. Each reset then adds less and less, which was the complaint.
- **p = 0.22** gives q ≈ 0.73. Samples keep growing about x3 per one-hour reset for the first several resets. They then slow, and expeditions, contracts and the sinks carry the long game.

## Pacing (real game loop, botv4.py, greedy player, taps only in the first 30 s)
- **Run 1:**
  - Iron opens at 1.4 min, Silver 5, Gold 9, Emerald 15, Ruby 26, Diamond 38 and Mythril 60 min.
  - The refinery is built at about 6 min.
  - Reset value: 111 samples after 60 min, 376 after 120 min.
- **Five one-hour runs:**
  - Total samples go 115 → 309 → 950 → 3.3K → about 9K (x2.7 to x3.5 per run).
  - Income at 60 min goes 1.8e11 → 2.7e13 → 2.6e15 → 5e17 → 5.9e19.
  - Mythril opens at 42, 23, 15 and 12 min in runs 2 to 5.
- **Rate model (chain4.js, 2 h runs, aggressive spending):** expeditions start around hour 18. Late runs grow about x1.1 to x1.2 plus contract samples. Income at 48 h is about 1e40.
- **Rendering:** 1.2 to 1.5 ms per frame at phone DPR 3 and on desktop, in headless Chrome without a GPU.

## Saves
- **Keys:** the save key is `strata-save-v4` and the cloud doc is `data/users/<id>/save4`.
- **v3 saves:** v4 never writes the v3 key or the v3 cloud doc. On first start v4 offers a carry-over: samples are recounted on the new curve from lifetime earnings, research is refunded, and achievements, fragments, planet and stats are kept. The offer repeats until the player chooses.
- **Offline earnings:** only automated stations earn offline. The cap is 12 h plus 6 h per Long shifts level, multiplied by Night crew and Onyx.

## Files
- **Delivered:** `index.html` (the game), `DESIGN.md`.
- **Sources (dev/src):**
  - toon.js (generated character data), bgimg.js (generated scenery images), logic.js (economy)
  - gfx.js (flat drawing), toonrig.js (rig and animation)
  - game.js (state, simulation, events, contracts, gems), render.js (scene), actions.js (player actions, resets, achievements, ledger), ui.js (panel, modals, saves, loop)
  - style.css, index.template.html
- **Build and test (dev):**
  - build.py
  - sim4.js and chain4.js (rate model), elast.js (elasticity), botv4.py (real-loop bot), v4test.py (feature tests)
  - tools/ (asset extraction)

## Roadmap ideas (v5)
- Depth hazards that need gear (gas, water) and a mine-wide event calendar
- More planets with their own building sets
- Gem crafting: combine duplicates into rarer gems
- An optional "prestige forecast" chart in the Reset tab
