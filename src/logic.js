// ---- Strata core logic v4 (pure, no DOM) ----
// deeper mines start stronger but level up more expensively (higher r), so cheap upper mines catch up again through milestones
const MINES = [
  { id: 'copper', name: 'Copper', cost: 5, r: 1.07, prod: 1 },
  { id: 'iron', name: 'Iron', cost: 250, r: 1.08, prod: 10 },
  { id: 'silver', name: 'Silver', cost: 1e4, r: 1.09, prod: 90 },
  { id: 'gold', name: 'Gold', cost: 1.5e6, r: 1.10, prod: 800 },
  { id: 'emerald', name: 'Emerald', cost: 4e8, r: 1.11, prod: 7000 },
  { id: 'ruby', name: 'Ruby', cost: 5e10, r: 1.12, prod: 6.5e4 },
  { id: 'diamond', name: 'Diamond', cost: 4e12, r: 1.13, prod: 6e5 },
  { id: 'mythril', name: 'Mythril', cost: 2e14, r: 1.14, prod: 6e6 },
];
const NMINES = MINES.length;
// shaft milestones [level, multiplier]: every 25 up to 300 (x3 at 100/200/300), then sparser
const SHAFT_MS = [[10, 2]];
for (let L = 25; L <= 300; L += 25) SHAFT_MS.push([L, L % 100 === 0 ? 3 : 2]);
for (let L = 350; L <= 5000; L += 50) SHAFT_MS.push([L, L % 1000 === 0 ? 10 : L % 500 === 0 ? 5 : L % 100 === 0 ? 3 : 2]);
const STATION_MS = [[10, 2]]; for (let L = 25; L <= 5000; L += 25) STATION_MS.push([L, 2]);
const ALL_MS = [[25, 2], [100, 2], [200, 2], [300, 2], [400, 2], [500, 3], [750, 3], [1000, 5]];   // all shafts at least Lv X (needs all mines open)
const LIFT = { cost: 30, r: 1.06, cap: 20, speed: 40, load: 0.5, unload: 0.5 };
const CART = { cost: 40, r: 1.06, cap: 25, speed: 32, load: 0.4, sell: 0.4, dist: 76 };
// refinery: smelts ore into bars that sell for V times the ore value, up to R ore-dollars per second
const REF = { build: 5e4, cost: 5e4, r: 1.08, rate: 25, value: 2, batch: 8 };
const SHIFT = 6;          // a manual shaft works this many seconds per tap
const LAYER_H = 48, FIRST_STOP = 48;
// automation: hire a foreman / operator / driver / smelter once per run (Union contract in the Lab keeps them)
function autoCost(id) { if (id === 'lift') return 25; if (id === 'cart') return 15; if (id === 'ref') return 6e4; const k = +id.slice(1); return MINES[k].cost * (k < 3 ? 12 : 4); }
const AUTO_NAMES = { lift: 'Lift operator', cart: 'Cart driver', ref: 'Smelter' };
// managers: rank 2 on top of automation, x2 plus an active ability
const MANAGERS = [
  ...['Greta', 'Bram', 'Ilse', 'Otto', 'Nia', 'Kofi', 'Yuki', 'Vex'].map((n, k) => ({ id: 'g' + k, kind: 'mine', k, name: n, cost: MINES[k].cost * 1000 })),
  { id: 'gL', kind: 'lift', name: 'Rosa', cost: 3e5 },
  { id: 'gC', kind: 'cart', name: 'Hank', cost: 4.5e5 },
  { id: 'gR', kind: 'ref', name: 'Dora', cost: 5e7 },
];
const ABILITY = { mine: { name: 'Rally', mult: 5, dur: 30, cd: 300 }, lift: { name: 'Express', mult: 3, dur: 30, cd: 240 }, cart: { name: 'Rush', mult: 3, dur: 30, cd: 240 }, ref: { name: 'Blast furnace', mult: 3, dur: 30, cd: 300 } };
// super managers: bought with core samples, permanent; automate their station, x4, use their ability on their own
const SUPERS = [
  ...['Greta Prime', 'Bram the Bold', 'Ilse Silverhand', 'Otto Goldbeard', 'Nia Verde', 'Kofi Flame', 'Yuki Frost', 'Vex Arcane'].map((n, k) => ({ id: 's' + k, kind: 'mine', k, name: n, cost: [150, 500, 1500, 5000, 15000, 50000, 150000, 500000][k] })),
  { id: 'sL', kind: 'lift', name: 'Rosa Royale', cost: 400 },
  { id: 'sC', kind: 'cart', name: 'Hank the Hauler', cost: 400 },
  { id: 'sR', kind: 'ref', name: 'Dora Ironheart', cost: 3000 },
];
const SUPER_MULT = 4;
// breakthroughs: one-off research bought with core samples, permanent (AdCap angel upgrades)
const BREAK = [];
(function () {
  const T1 = [20, 60, 180, 500, 1500, 5000, 15000, 50000], N1 = ['Core drill', 'Blast mats', 'Silver sonar', 'Gold sluice', 'Crystal saw', 'Lava pumps', 'Diamond lattice', 'Rune lenses'];
  MINES.forEach((m, k) => BREAK.push({ id: 'b1m' + k, kind: 'mine', k, mult: 3, cost: T1[k], name: `${m.name}: ${N1[k]}` }));
  BREAK.push({ id: 'b1L', kind: 'lift', mult: 3, cost: 60, name: 'Lift: Carbon cables' });
  BREAK.push({ id: 'b1C', kind: 'cart', mult: 3, cost: 60, name: 'Cart: Pneumatic tyres' });
  BREAK.push({ id: 'b1T', kind: 'tap', mult: 5, cost: 30, name: 'Taps: Golden gloves' });
  BREAK.push({ id: 'b1R', kind: 'ref', mult: 1.5, cost: 800, name: 'Refinery: Crucible steel' });
  BREAK.push({ id: 'b1O', kind: 'off', mult: 2, cost: 500, name: 'Night crew' });
  BREAK.push({ id: 'b1A', kind: 'all', mult: 3, cost: 10000, name: 'All mines: Seismic AI' });
  const N2 = ['Deep core drill', 'Thermite', 'Echo mapping', 'Gold dredge', 'Resonance saw', 'Magma tap', 'Pressure forge', 'Rune engine'];
  MINES.forEach((m, k) => BREAK.push({ id: 'b2m' + k, kind: 'mine', k, mult: 5, cost: T1[k] * 120, name: `${m.name}: ${N2[k]}` }));
  BREAK.push({ id: 'b2L', kind: 'lift', mult: 5, cost: 1e5, name: 'Lift: Maglev rails' });
  BREAK.push({ id: 'b2C', kind: 'cart', mult: 5, cost: 1e5, name: 'Cart: Hover freight' });
  BREAK.push({ id: 'b2R', kind: 'ref', mult: 2, cost: 3e5, name: 'Refinery: Plasma arc' });
  BREAK.push({ id: 'b2A', kind: 'all', mult: 5, cost: 3e6, name: 'All mines: Quantum survey' });
  BREAK.push({ id: 'b3A', kind: 'all', mult: 7, cost: 3e8, name: 'All mines: Core resonance' });
  BREAK.push({ id: 'b4A', kind: 'all', mult: 10, cost: 3e10, name: 'All mines: Planet heart' });
  BREAK.sort((a, b) => a.cost - b.cost);
})();
// ---- reset layer 1: core samples, spent in the Sample Lab, on breakthroughs and super managers ----
const LAB = [
  { id: 'rich', name: 'Rich veins', max: 8, cost: 25, g: 4 },
  { id: 'hyd', name: 'Hydraulics', max: 6, cost: 20, g: 4 },
  { id: 'crew', name: 'Veteran crews', max: 5, cost: 15, g: 4 },
  { id: 'geo', name: 'Geology', max: 4, cost: 150, g: 8 },
  { id: 'survey', name: 'Deep survey', max: 5, cost: 100, g: 6 },
  { id: 'mgr', name: 'Manager academy', max: 2, cost: 300, g: 10 },
  { id: 'start', name: 'Head start', max: 4, cost: 10, g: 8 },
  { id: 'union', name: 'Union contract', max: 1, cost: 12, g: 1 },
  { id: 'eye', name: 'Golden eye', max: 3, cost: 15, g: 3 },
  { id: 'tap', name: 'Tap master', max: 4, cost: 4, g: 3 },
  { id: 'night', name: 'Long shifts', max: 4, cost: 8, g: 2.5 },
  { id: 'auto', name: 'Trusted managers', max: 1, cost: 50, g: 1 },
  { id: 'ledger', name: 'Foreman ledger', max: 3, cost: 20, g: 4 },
];
const HEAD_START = [{ cash: 0, un: 1 }, { cash: 5e3, un: 2 }, { cash: 5e5, un: 3 }, { cash: 5e7, un: 4 }, { cash: 1e10, un: 5 }];
function labLv(lab, id) { return (lab && lab[id]) || 0; }
function labCost(n, l) { return Math.ceil(n.cost * Math.pow(n.g, l)); }
function sampleEff(lab) { return 0.02 + 0.0025 * labLv(lab, 'geo'); }
// ---- gems: permanent collection ----
const GEMS = [
  { id: 'quartz', name: 'Quartz', w: 30, col: '#EDE7FF', eff: 'tap', per: 0.10, text: 'taps dig' },
  { id: 'amethyst', name: 'Amethyst', w: 20, col: '#B07CFF', eff: 'mine', per: 0.05, text: 'all mines' },
  { id: 'topaz', name: 'Topaz', w: 15, col: '#FFB347', eff: 'lift', per: 0.10, text: 'lift carries' },
  { id: 'sapphire', name: 'Sapphire', w: 12, col: '#4FA3FF', eff: 'cart', per: 0.10, text: 'cart carries' },
  { id: 'jade', name: 'Jade', w: 10, col: '#3FD48A', eff: 'ref', per: 0.05, text: 'bar value' },
  { id: 'opal', name: 'Opal', w: 7, col: '#FF8FC8', eff: 'luck', per: 0.05, text: 'geodes and events come' },
  { id: 'onyx', name: 'Onyx', w: 4, col: '#5A5A6E', eff: 'off', per: 0.10, text: 'offline earnings' },
  { id: 'starstone', name: 'Starstone', w: 2, col: '#FFE45C', eff: 'smp', per: 0.02, text: 'core samples' },
];
const GEM_STEPS = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55];
function gemLevel(n) { let l = 0; for (const s of GEM_STEPS) if (n >= s) l++; else break; return l; }
function gemSet(gems) { let m = 99; for (const g of GEMS) m = Math.min(m, gemLevel((gems && gems[g.id]) || 0)); return m; }
function gemMult(gems, eff) { const g = GEMS.find(x => x.eff === eff); return 1 + g.per * gemLevel((gems && gems[g.id]) || 0); }
function rollGem(rnd) { let t = rnd * GEMS.reduce((a, g) => a + g.w, 0); for (const g of GEMS) { t -= g.w; if (t <= 0) return g.id; } return GEMS[0].id; }
// samples grow with lifetime earnings on this planet: 40 x (life / $1T)^0.22. v3 used a 6th root (felt like a wall);
// a square root or 1 per $1B runs away, because a run's earnings grow ~M^3.3 with the multiplier M (see DESIGN.md)
const SAMPLE_CFG = { k: 40, base: 1e12, pow: 0.22 };
function samplesFor(lifeAll) { return Math.floor(SAMPLE_CFG.k * Math.pow(Math.max(0, lifeAll) / SAMPLE_CFG.base, SAMPLE_CFG.pow)); }
function lifeForSamples(n) { return SAMPLE_CFG.base * Math.pow(n / SAMPLE_CFG.k, 1 / SAMPLE_CFG.pow); }
function sampleYield(lab, frag, gems) { return (1 + 0.05 * labLv(lab, 'survey')) * (1 + FRAG_YIELD * (frag || 0)) * gemMult(gems, 'smp'); }
// ---- reset layer 2: expeditions to new planets, paid out in star fragments ----
const PLANETS = [
  { id: 'terra', name: 'Terra', mod: {}, text: 'Home world. No special rules.', sky: null },
  { id: 'ares', name: 'Ares', mod: { lift: 2, cart: 2, walk: 0.8 }, text: 'Low gravity: lift and cart carry x2, crews walk x0.8.', sky: { tint: '#c8502a' } },
  { id: 'glacia', name: 'Glacia', mod: { geode: 1.5, upper: 3 }, text: 'Frozen veins: geodes appear 1.5x as often, Copper to Gold mine x3.', sky: { tint: '#9ad8f0' } },
  { id: 'verdant', name: 'Verdant', mod: { tap: 3, mgr: 1.5 }, text: 'Lush crust: taps dig x3, managers are 1.5x stronger.', sky: { tint: '#5ad08a' } },
  { id: 'umbra', name: 'Umbra', mod: { deep: 5, lift: 0.7 }, text: 'Dense core: Emerald to Mythril mine x5, lift carries x0.7.', sky: { tint: '#7a4ad0' } },
];
let FRAG_EFF = 0.1, FRAG_YIELD = 0.05;   // each star fragment: +10% to the whole flow, +5% core samples
function setFrag(e, y) { FRAG_EFF = e; FRAG_YIELD = y; }
const FRAG_CFG = { min: 1e6, unit: 500 };
function fragsFor(earned) { return earned < FRAG_CFG.min ? 0 : Math.floor(Math.log2(earned / FRAG_CFG.unit)); }
function earnedForFrags(f) { return Math.max(FRAG_CFG.min, Math.ceil(FRAG_CFG.unit * Math.pow(2, f))); }
const EXP_MIN = 10;
// ---- cash upgrades, generated in cycles (AdCap style) ----
const TOOLS = ['Steel picks', 'Blasting powder', 'Pneumatic drills', 'Carbide bits', 'Diamond bits', 'Laser cutters', 'Plasma bores', 'Graviton picks', 'Quantum drills', 'Star forges'];
const LIFT_UP = ['Steel cables', 'Electric winch', 'Double cage', 'Maglev guides', 'Express shaft', 'Gravity sling', 'Teleport pad', 'Wormhole lift', 'Fold drive', 'Star elevator'];
const CART_UP = ['Rubber wheels', 'Pack mules', 'Steam engine', 'Ore train', 'Diesel haulers', 'Electric rail', 'Hover carts', 'Maglev line', 'Drone fleet', 'Star freight'];
const WALK_UP = ['Work boots', 'Lamp helmets', 'Rail paths', 'Mine bikes', 'Conveyor belts', 'Jet packs', 'Blink suits', 'Warp boots', 'Time skates', 'Star stride'];
const REF_UP = ['Coke furnace', 'Bellows', 'Bessemer converter', 'Open hearth', 'Electric arc', 'Induction coils', 'Vacuum casting', 'Plasma torch', 'Fusion crucible', 'Star forge'];
const UPGRADES = [];
const UPG_CFG = { first: [2e4, 1.2e5, 8e5, 8e6, 2.4e8, 6e9, 3e11, 6e12], F: 3e4, lift0: 3e4, cart0: 5e4, stF: 60, all0: 5e8, walk0: 1e6, walkF: 300, walkM: 1.25, ref0: 2e5, refF: 300, refM: 1.25 };
function buildUpgrades() {
  UPGRADES.length = 0; const P = UPG_CFG;
  const ALLN = ['Geology survey', 'Night shift', 'Union contract', 'Deep-core maps', 'Seismic scanner', 'AI foreman', 'Fusion lamps', 'Core tap', 'Planet drill', 'Star mine'];
  for (let c = 0; c < 10; c++) {
    const F = Math.pow(P.F, c);
    for (let k = 0; k < 8; k++) UPGRADES.push({ id: `m${k}c${c}`, kind: 'mine', k, mult: 3, cost: P.first[k] * F, name: `${MINES[k].name}: ${TOOLS[c]}` });
    UPGRADES.push({ id: `l${c}`, kind: 'lift', mult: 3, cost: P.lift0 * Math.pow(P.stF, c), name: `Lift: ${LIFT_UP[c]}` });
    UPGRADES.push({ id: `k${c}`, kind: 'cart', mult: 3, cost: P.cart0 * Math.pow(P.stF, c), name: `Cart: ${CART_UP[c]}` });
    UPGRADES.push({ id: `a${c}`, kind: 'all', mult: 3, cost: P.all0 * F, name: `All mines: ${ALLN[c]}` });
    UPGRADES.push({ id: `w${c}`, kind: 'walk', mult: P.walkM, cost: P.walk0 * Math.pow(P.walkF, c), name: `Crew: ${WALK_UP[c]}` });
    UPGRADES.push({ id: `r${c}`, kind: 'ref', mult: P.refM, cost: P.ref0 * Math.pow(P.refF, c), name: `Refinery: ${REF_UP[c]}`, rate: 3 });
  }
  UPGRADES.sort((a, b) => a.cost - b.cost);
}
buildUpgrades();
function msMult(L, list) { let m = 1; for (const [x, f] of list) { if (L >= x) m *= f; else break; } return m; }
function msCount(L, list) { let n = 0; for (const [x] of list) { if (L >= x) n++; else break; } return n; }
function nextMs(L, list) { for (const e of list) if (L < e[0]) return e; return null; }
function geo(c0, r, n) { return c0 * (Math.pow(r, n) - 1) / (r - 1); }
function maxAfford(c0, r, cash) { if (cash < c0) return 0; return Math.floor(Math.log(cash * (r - 1) / c0 + 1) / Math.log(r)); }
function shaftCost0(k, L) { return MINES[k].cost * Math.pow(MINES[k].r, L); }      // cost of the next level when at level L
function liftCost0(L) { return LIFT.cost * Math.pow(LIFT.r, L - 1); }
function cartCost0(L) { return CART.cost * Math.pow(CART.r, L - 1); }
function refCost0(L) { return REF.cost * Math.pow(REF.r, L - 1); }
function shaftBase(k, L) { return L <= 0 ? 0 : MINES[k].prod * L * msMult(L, SHAFT_MS); }
function liftCapBase(L) { return LIFT.cap * L * msMult(L, STATION_MS); }
function cartCapBase(L) { return CART.cap * L * msMult(L, STATION_MS); }
function refRateBase(L) { return L <= 0 ? 0 : REF.rate * L * msMult(L, STATION_MS); }
function liftSpeed(L) { return LIFT.speed * (1 + 0.03 * (L - 1)); }
function cartSpeed(L) { return CART.speed * (1 + 0.02 * (L - 1)); }
function liftLoad(L) { return LIFT.load / (1 + 0.01 * (L - 1)); }
function stopDepth(k) { return FIRST_STOP + LAYER_H * k; }
function liftCycle(L, n) { return 2 * stopDepth(n - 1) / liftSpeed(L) + n * liftLoad(L) + LIFT.unload; }
function cartCycle(L) { return 2 * CART.dist / cartSpeed(L) + CART.load + CART.sell; }
// economy snapshot. st: { lv[], un, lift, cart, ref, bought:Set, mgr:Set, auto:Set, sup:Set, brk:Set, lab, ach, frag, planet, samples, gems, boost, act, boom }
// auto: which stations run on their own ('g0'.., 'gL', 'gC', 'gR'); manual ones only run while tapped (game loop), and earn nothing offline
function econ(st) {
  const upM = new Array(NMINES).fill(1); let upL = 1, upC = 1, upA = 1, walk = 1, upR = 1, upRr = 1;
  for (const u of UPGRADES) if (st.bought.has(u.id)) {
    if (u.kind === 'mine') upM[u.k] *= u.mult; else if (u.kind === 'lift') upL *= u.mult; else if (u.kind === 'cart') upC *= u.mult;
    else if (u.kind === 'walk') walk *= u.mult; else if (u.kind === 'ref') { upR *= u.mult; upRr *= u.rate; } else upA *= u.mult;
  }
  const brk = st.brk || new Set(); const btM = new Array(NMINES).fill(1); let btL = 1, btC = 1, btA = 1, btR = 1, btT = 1, btO = 1;
  for (const b of BREAK) if (brk.has(b.id)) { if (b.kind === 'mine') btM[b.k] *= b.mult; else if (b.kind === 'lift') btL *= b.mult; else if (b.kind === 'cart') btC *= b.mult; else if (b.kind === 'all') btA *= b.mult; else if (b.kind === 'ref') btR *= b.mult; else if (b.kind === 'tap') btT *= b.mult; else if (b.kind === 'off') btO *= b.mult; }
  const mg = st.mgr || new Set(), sup = st.sup || new Set(), act = st.act || {}, boom = st.boom || {}, lab = st.lab || {}, gems = st.gems || {}, pl = PLANETS[(st.planet || 0) % PLANETS.length].mod;
  const mgx = (2 + labLv(lab, 'mgr')) * (pl.mgr || 1);
  const smx = id => sup.has(id) ? SUPER_MULT : 1;
  const mgM = MINES.map((_, k) => mg.has('g' + k) ? mgx : 1), mgL = mg.has('gL') ? mgx : 1, mgC = mg.has('gC') ? mgx : 1, mgR = mg.has('gR') ? mgx : 1;
  const smM = MINES.map((_, k) => smx('s' + k)), smL = smx('sL'), smC = smx('sC'), smR = smx('sR');
  walk *= Math.pow(1.15, labLv(lab, 'crew')) * (pl.walk || 1);
  const hyd = Math.pow(1.5, labLv(lab, 'hyd')), rich = Math.pow(1.3, labLv(lab, 'rich'));
  const pmine = MINES.map((_, k) => k < 4 ? (pl.upper || 1) : (pl.deep || 1));
  let allMs = 1; if (st.un >= NMINES) { const minL = Math.min(...st.lv); allMs = msMult(minL, ALL_MS); }
  const sampM = 1 + sampleEff(lab) * (st.samples || 0), achM = 1 + 0.02 * (st.ach || 0), fragM = 1 + FRAG_EFF * (st.frag || 0);
  const setL = gemSet(gems), gemS = 1 + 0.25 * setL, gemM = gemMult(gems, 'mine');
  const P = sampM * achM * fragM * gemS * (st.boost || 1);   // samples, achievements, fragments, full gem sets, gold rush: the whole flow
  const G = upA * allMs * P * rich * btA * gemM;
  const auto = st.auto || null;
  const prodAll = st.lv.map((L, k) => k < st.un ? shaftBase(k, L) * upM[k] * mgM[k] * smM[k] * btM[k] * walk * G * pmine[k] * (act['g' + k] || 1) * (boom[k] || 1) : 0);
  const isAuto = id => !auto || auto.has(id);
  const prod = prodAll.map((p, k) => isAuto('g' + k) ? p : 0);
  const mine = prod.reduce((a, b) => a + b, 0), mineAll = prodAll.reduce((a, b) => a + b, 0);
  const liftCap = liftCapBase(st.lift) * upL * mgL * smL * btL * hyd * P * (pl.lift || 1) * gemMult(gems, 'lift');
  const cartCap = cartCapBase(st.cart) * upC * mgC * smC * btC * hyd * P * (pl.cart || 1) * gemMult(gems, 'cart');
  const liftV = act.gL || 1, cartV = act.gC || 1;   // abilities speed up the trip
  const liftR = liftCap * liftV / liftCycle(st.lift, st.un), cartR = cartCap * cartV / cartCycle(st.cart);
  const lift = isAuto('gL') ? liftR : 0, cart = isAuto('gC') ? cartR : 0;
  const refOn = (st.ref || 0) > 0;
  const refRate = refOn ? refRateBase(st.ref) * upRr * mgR * smR * hyd * P * (act.gR || 1) : 0;
  const barV = REF.value * upR * btR * gemMult(gems, 'ref');
  const flow = Math.min(mine, lift, cart), refUse = refOn && isAuto('gR') ? Math.min(refRate, flow) : 0;
  const income = flow + (barV - 1) * refUse;
  return { prod, prodAll, mine, mineAll, lift, cart, liftR, cartR, liftCap, cartCap, liftV, cartV, refRate, barV, refUse, flow, G, P, upM, mgM, smM, btM, mgL, mgC, mgR, smL, smC, smR, btL, btC, btR, btA, btT, btO,
    upL, upC, upA, upR, walk, hyd, rich, allMs, sampM, achM, fragM, gemS, gemM, setL, pmine, income };
}
function tapValue(k, prodK) { return Math.max(MINES[k].prod, 0.1 * prodK); }
if (typeof module !== 'undefined') module.exports = { MINES, NMINES, SHAFT_MS, STATION_MS, ALL_MS, LIFT, CART, REF, SHIFT, autoCost, AUTO_NAMES, MANAGERS, ABILITY, SUPERS, SUPER_MULT, BREAK, LAB, HEAD_START, labLv, labCost, sampleEff, GEMS, GEM_STEPS, gemLevel, gemSet, gemMult, rollGem, SAMPLE_CFG, samplesFor, lifeForSamples, sampleYield, PLANETS, setFrag, FRAG_CFG, fragsFor, earnedForFrags, EXP_MIN, UPG_CFG, UPGRADES, buildUpgrades, msMult, msCount, nextMs, geo, maxAfford, shaftCost0, liftCost0, cartCost0, refCost0, shaftBase, liftCapBase, cartCapBase, refRateBase, liftSpeed, cartSpeed, liftLoad, stopDepth, liftCycle, cartCycle, econ, tapValue, get FRAG_EFF() { return FRAG_EFF; }, get FRAG_YIELD() { return FRAG_YIELD; } };
