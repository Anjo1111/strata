'use strict';
// =====================================================================
//  STRATA v4  -  idle mining game, cartoon art (Kenney CC0 characters and scenery), no ads, no purchases
// =====================================================================
const SAVE_KEY = 'strata-save-v4', V3_KEY = 'strata-save-v1';
const BUY_MODES = [1, 10, 100, 'next', 'max'];
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const NM = MINES.length;
const UNITS = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd', 'Ocd', 'Nod', 'Vg'];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1000) return (n < 10 && Math.abs(n - Math.round(n)) > 0.05) ? n.toFixed(1) : String(Math.floor(n + 1e-9));
  let e = Math.floor(Math.log10(n) / 3), v = n / Math.pow(1000, e);
  if (v >= 999.5) { e++; v /= 1000; }
  if (e > UNITS.length) return n.toExponential(2).replace('+', '');
  let s = v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v).toString();
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s + UNITS[e - 1];
}
const money = n => '$' + fmt(n);
const xfmt = n => 'x' + fmt(n);
function fmtTime(sec) { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; if (h) return `${h}h ${m}m`; if (m) return `${m}m ${String(s).padStart(2, '0')}s`; return `${s}s`; }
const now = () => Date.now();
const STATION_OF_SUPER = id => id === 'sL' ? 'gL' : id === 'sC' ? 'gC' : id === 'sR' ? 'gR' : 'g' + id.slice(1);
const SUPER_OF = id => id === 'gL' ? 'sL' : id === 'gC' ? 'sC' : id === 'gR' ? 'sR' : 's' + id.slice(1);
const autoKey = id => id === 'gL' ? 'lift' : id === 'gC' ? 'cart' : id === 'gR' ? 'ref' : id;

// ---------- state ----------
function freshCnt() { return { earn: 0, lv: new Array(NM).fill(0), liftT: 0, cartT: 0, taps: 0, bars: 0, abil: 0, upg: 0, geodes: 0, clear: 0 }; }
function freshState(keep) {
  const S = {
    cash: 0, life: 0, lifePrev: 0, allTime: 0, un: 1, taps: 0, play: 0, geodes: 0, runs: 0, exps: 0,
    lv: new Array(NM).fill(0), stash: new Array(NM).fill(0), shift: new Array(NM).fill(0),
    liftLv: 1, cartLv: 1, refLv: 0, bin: 0, refQ: 0, refBurn: 0, barPile: 0,
    bought: new Set(), mgr: new Set(), auto: new Set(), cd: {}, act: {},
    earned: 0, spent: 0, lab: {}, ach: new Set(), frag: 0, planet: 0, ledgerOn: true,
    sup: new Set(), brk: new Set(), gems: {}, gemNew: 0,
    contracts: [], cnt: freshCnt(), nextContract: 20, ev: null, nextEv: 150, boom: {},
    stats: { best: 0, abil: 0, hurry: 0, maxEarned: 0, fastMythril: 0, runStart: 0, combo: 0, contracts: 0, events: 0, gems: 0 },
    buyMode: 0, muted: false, rushEnd: 0, rushMult: 1, seen: 1, goalDone: false, tut: 0, v3done: false,
    lift: { d: 0, v: 0, phase: 'wait', cargo: 0, stop: -1, timer: 0, plan: 0, loaded: 0, col: 0, go: false },
    cart: { x: CART_LOAD, phase: 'wait', cargo: 0, timer: 0, plan: 0, loaded: 0, dir: 1, wt: 0, col: 0, go: false },
  };
  S.lv[0] = 1;
  if (keep) {
    for (const k of ['lifePrev', 'allTime', 'taps', 'play', 'geodes', 'runs', 'exps', 'earned', 'spent', 'frag', 'planet', 'buyMode', 'muted', 'ledgerOn', 'tut', 'v3done']) if (keep[k] !== undefined) S[k] = keep[k];
    S.lab = { ...keep.lab }; S.ach = new Set(keep.ach); S.stats = { ...S.stats, ...keep.stats, runStart: keep.play };
    S.sup = new Set(keep.sup); S.brk = new Set(keep.brk); S.gems = { ...keep.gems };
    if (labLv(S.lab, 'union') && keep.auto) S.auto = new Set(keep.auto);
    const hs = HEAD_START[labLv(S.lab, 'start')];
    S.cash = hs.cash; for (let k = 1; k < hs.un; k++) S.lv[k] = 1; S.un = Math.max(1, hs.un); S.seen = S.un;
  }
  return S;
}
let S = freshState();
let E = null;
let combo = 0, lastTap = 0, wheelA = 0, cartWheel = 0, shake = { t: 0, m: 0 }, clock = 0;
let hurryL = 0, hurryC = 0, nextGeode = 70, geode = null, barAcc = 0, barT = 0;
const reveal = new Array(NM).fill(0);
const crew = MINES.map(() => []);
const parts = [], pops = [];
const activeSamples = () => Math.max(0, S.earned - S.spent);
const lifeAll = () => S.lifePrev + S.life;
const claimable = () => Math.max(0, Math.floor(samplesFor(lifeAll()) * sampleYield(S.lab, S.frag, S.gems)) - S.earned);
const planet = () => PLANETS[S.planet % PLANETS.length];
const pmod = () => planet().mod;
const look = () => PLANET_LOOK[S.planet % PLANETS.length];
function autoSet() { const a = new Set(S.auto); for (const s of S.sup) a.add(STATION_OF_SUPER(s)); return a; }
const isAuto = id => S.auto.has(id) || S.sup.has(SUPER_OF(id));
function ecoState(withAct = true) {
  const t = now(), act = {}, boom = {};
  if (withAct) { for (const id in S.act) if (S.act[id] > t) act[id] = abilityOf(id).mult; for (const k in S.boom) if (S.boom[k] > t) boom[k] = 5; }
  return { lv: S.lv, un: S.un, lift: S.liftLv, cart: S.cartLv, ref: S.refLv, bought: S.bought, mgr: S.mgr, auto: autoSet(), sup: S.sup, brk: S.brk, lab: S.lab, ach: S.ach.size, frag: S.frag, planet: S.planet, samples: activeSamples(), gems: S.gems, boost: withAct && S.rushEnd > t ? S.rushMult : 1, act, boom };
}
function refreshEco() { E = econ(ecoState(true)); }
const baseIncome = () => econ(ecoState(false)).income;
const offlineCap = () => (12 + 6 * labLv(S.lab, 'night')) * 3600;
const minerCount = lv => lv <= 0 ? 0 : Math.min(5, 1 + Math.floor(lv / 25));
const tapMult = () => Math.pow(2, labLv(S.lab, 'tap')) * (pmod().tap || 1) * E.btT * gemMult(S.gems, 'tap') * E.P;
const refCap = () => Math.max(1, E.refRate * 20);

// ---------- audio ----------
let AC = null, master = null, noiseBuf = null, lastSell = 0;
function audioInit() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.22; master.connect(AC.destination); } catch (e) { AC = null; } }
function tone(f, dur, type = 'triangle', vol = 0.25, when = 0, slide = 0) {
  if (!AC || S.muted) return;
  const t = AC.currentTime + when, o = AC.createOscillator(), v = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(v); v.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, when = 0) {
  if (!AC || S.muted) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.5, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime + when, s = AC.createBufferSource(), f = AC.createBiquadFilter(), v = AC.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(v); v.connect(master); s.start(t); s.stop(t + dur + 0.02);
}
const SFX = {
  tap(c, k) { noise(0.06, 0.5, 900 + k * 300); tone(240 * Math.pow(2, Math.min(c, 24) / 24) * (1 + k * 0.15), 0.06, 'triangle', 0.12); },
  hurry() { tone(520, 0.06, 'triangle', 0.2, 0, 1.5); },
  sell() { const n = performance.now(); if (n - lastSell < 250) return; lastSell = n; tone(1319, 0.06, 'triangle', 0.1); tone(1976, 0.14, 'triangle', 0.1, 0.05); },
  buy() { [523, 659, 784].forEach((f, i) => tone(f, 0.08, 'triangle', 0.3, i * 0.04)); },
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.3 : 0.1, 'triangle', 0.18, i * 0.08)); },
  unlock() { noise(0.6, 0.5, 180); SFX.fanfare(); },
  ability() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.09, 'sawtooth', 0.07, i * 0.05)); },
  geode() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.12, 'triangle', 0.25, i * 0.06)); },
  deny() { tone(150, 0.12, 'square', 0.1, 0, 0.7); },
  rumble() { noise(0.8, 0.7, 120); noise(0.5, 0.4, 260, 0.15); },
  smelt() { noise(0.4, 0.25, 500); tone(180, 0.3, 'sawtooth', 0.05, 0, 1.4); },
};

// ---------- particles & popups ----------
function spawn(x, y, vx, vy, c, life, floor = null, grav = 160, r = 0.7) { if (parts.length > (REDUCED ? 150 : 600)) return; parts.push({ x, y, vx, vy, c, life, max: life, floor, grav, r }); }
function burst(x, y, n, cols, floor, spd = 45, r = 0.8) {
  if (REDUCED) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, s = spd * (0.4 + Math.random() * 0.8); spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, cols[i % cols.length], 0.6 + Math.random() * 0.6, floor, 160, r * (0.6 + Math.random() * 0.8)); }
}
function pop(x, y, txt, c = '#FFFFFF', size = 4, life = 1.1) { pops.push({ x, y, txt, c, size, life, max: life }); if (pops.length > 40) pops.shift(); }
function doShake(m, t) { if (REDUCED) return; shake.m = Math.max(shake.m, m); shake.t = Math.max(shake.t, t); }
function earn(v) { S.cash += v; S.life += v; S.allTime += v; S.cnt.earn += v; }

// ---------- simulation ----------
const floorY = k => UG + LH * k + FL;
const liftY = d => SURF + d * LH / LAYER_H;
function nextStop(after) { for (let k = after + 1; k < S.un; k++) if (S.stash[k] > Math.max(0.01, 1e-9 * E.liftCap)) return k; return -1; }
function shaftWorking(k) { if (S.ev && S.ev.type === 'cave' && S.ev.k === k) return false; return isAuto('g' + k) || S.shift[k] > 0; }
function updateShafts(dt) {
  for (let k = 0; k < S.un; k++) {
    if (shaftWorking(k)) S.stash[k] += E.prodAll[k] * dt;
    if (S.shift[k] > 0) S.shift[k] = Math.max(0, S.shift[k] - dt);
  }
}
function startLift() { const L = S.lift; if (L.phase !== 'wait') return false; const k = nextStop(-1); if (k < 0) return false; L.stop = k; L.phase = 'down'; return true; }
function updateLift(dt) {
  const L = S.lift, hv = hurryL > 0 ? 2 : 1, sp = liftSpeed(S.liftLv) * E.liftV * hv, cap = E.liftCap, ld = liftLoad(S.liftLv) / (E.liftV * hv);
  switch (L.phase) {
    case 'wait': L.v = 0; if (isAuto('gL') || L.go) { if (startLift()) L.go = false; } break;
    case 'down': { const tgt = stopDepth(L.stop); L.d += sp * dt; L.v = sp; if (L.d >= tgt) { L.d = tgt; L.v = 0; L.phase = 'load'; L.timer = ld; L.plan = Math.min(S.stash[L.stop], cap - L.cargo); L.loaded = 0; L.dur = ld; } } break;
    case 'load': {
      const k = L.stop, amt = Math.min(L.plan * dt / L.dur, L.plan - L.loaded, S.stash[k], cap - L.cargo);
      if (amt > 0) { S.stash[k] -= amt; L.cargo += amt; L.loaded += amt; L.col = k; }
      if (Math.random() < dt * 12) spawn(SX + SW + 3 + Math.random() * 4, floorY(k) - 6, -20 - Math.random() * 15, -30, BIOME[k].ore[Math.random() < 0.3 ? 1 : 0], 0.35);
      L.timer -= dt;
      if (L.timer <= 0) { const ex = Math.min(L.plan - L.loaded, S.stash[k], cap - L.cargo); if (ex > 0) { S.stash[k] -= ex; L.cargo += ex; } const nk = L.cargo < cap * 0.999 ? nextStop(k) : -1; if (nk >= 0) { L.stop = nk; L.phase = 'down'; } else L.phase = 'up'; }
    } break;
    case 'up': L.d -= sp * dt; L.v = -sp; if (L.d <= 0) { L.d = 0; L.v = 0; L.phase = 'unload'; L.timer = LIFT.unload / hv; L.dur = L.timer; L.plan = L.cargo; } break;
    case 'unload': {
      const amt = Math.min(L.plan * dt / L.dur, L.cargo); L.cargo -= amt; S.bin += amt;
      if (Math.random() < dt * 14) spawn(LIFT_X + 6, SURF - 24, 22 + Math.random() * 10, -45 - Math.random() * 15, BIOME[L.col].ore[Math.random() < 0.3 ? 1 : 0], 0.45);
      L.timer -= dt; if (L.timer <= 0) { S.bin += L.cargo; L.cargo = 0; L.phase = 'wait'; S.cnt.liftT++; S.cart.col = L.col; }
    } break;
  }
  wheelA += L.v * dt / 7;
}
function updateCart(dt) {
  const C = S.cart, hv = hurryC > 0 ? 2 : 1, sp = cartSpeed(S.cartLv) * E.cartV * hv, cap = E.cartCap;
  switch (C.phase) {
    case 'wait': if (S.bin > Math.max(0.01, 1e-9 * cap) && (isAuto('gC') || C.go)) { C.go = false; C.phase = 'load'; C.timer = CART.load / hv; C.dur = C.timer; C.plan = Math.min(S.bin, cap); C.loaded = 0; } break;
    case 'load': {
      const amt = Math.min(C.plan * dt / C.dur, C.plan - C.loaded, S.bin); if (amt > 0) { S.bin -= amt; C.cargo += amt; C.loaded += amt; }
      if (Math.random() < dt * 16) spawn(CART_LOAD + 1 + Math.random() * 3, SURF - 12, 0, 18, BIOME[C.col].ore[0], 0.25);
      C.timer -= dt; if (C.timer <= 0) { const ex = Math.min(C.plan - C.loaded, S.bin); if (ex > 0) { S.bin -= ex; C.cargo += ex; } C.phase = 'go'; }
    } break;
    case 'go': C.dir = 1; C.x += sp * dt; C.wt += dt * sp / 18; cartWheel += sp * dt / 2.6; if (C.x >= CART_SELL) { C.x = CART_SELL; C.phase = 'sell'; C.timer = CART.sell / hv; } break;
    case 'sell':
      C.timer -= dt;
      if (C.timer <= 0) {
        let v = C.cargo; C.cargo = 0; S.cnt.cartT++;
        if (v > 0 && S.refLv > 0) { const room = Math.max(0, refCap() - S.refQ), toRef = Math.min(v, room); S.refQ += toRef; v -= toRef; }
        if (v > 0) { earn(v); pop(MKT_X + 12, SURF - 30, '+' + money(v), '#FFFFFF', 4, 1.2); burst(MKT_X + 12, SURF - 14, 6, ['#FFD34D', '#FFF1A6', '#E0A81C'], SURF - 0.5, 40); SFX.sell(); }
        merchant.cheer = 1.2; C.phase = 'back';
      } break;
    case 'back': C.dir = -1; C.x -= sp * dt; C.wt += dt * sp / 18; cartWheel -= sp * dt / 2.6; if (C.x <= CART_LOAD) { C.x = CART_LOAD; C.phase = 'wait'; } break;
  }
}
function updateRefinery(dt) {
  if (S.refLv <= 0) return;
  const running = isAuto('gR') || S.refBurn > 0;
  if (S.refBurn > 0) S.refBurn = Math.max(0, S.refBurn - dt);
  if (running && S.refQ > 0) {
    const p = Math.min(S.refQ, E.refRate * dt); S.refQ -= p; const v = p * E.barV; earn(v); S.cnt.bars += v; barAcc += v; S.barPile = Math.min(18, S.barPile + p / Math.max(1e-9, E.refRate) * 0.6);
  }
  barT += dt; if (barT > 1.2) { barT = 0; if (barAcc > 0) { pop(REF_X + 16, SURF - 36, '+' + money(barAcc), '#FFD34D', 3.6, 1.3); barAcc = 0; } S.barPile = Math.max(0, S.barPile - 0.5); }
}
function crewSpeed(k) { return Math.min(80, 20 * Math.sqrt(E.walk) * (1 + 0.08 * Math.min(msCount(S.lv[k], SHAFT_MS), 8)) * ((S.act['g' + k] || 0) > now() ? 1.6 : 1)); }
function updateCrew(dt) {
  for (let k = 0; k < S.un; k++) {
    const want = minerCount(S.lv[k]), arr = crew[k];
    while (arr.length < want) { const i = arr.length; arr.push({ i, x: 52 + i * 6, st: 'idle', t: 0, ph: Math.random(), sw: 0, key: TOON_KEYS[(k + i * 3) % 4], skin: i % 3 === 2 ? 'dark' : i % 3 === 1 ? 'light' : null }); }
    arr.length = want;
    const spd = crewSpeed(k), work = shaftWorking(k), cave = S.ev && S.ev.type === 'cave' && S.ev.k === k;
    for (const m of arr) {
      const faceX = FACE - 13 - m.i * 7.5, dropX = 54 + m.i * 4, homeX = 58 + m.i * 8;
      m.ph += dt * spd / 16;
      if (!work) {
        if (m.st === 'mine' || m.st === 'go' || m.st === 'back' || m.st === 'drop') m.st = 'home';
        if (m.st === 'home') { const d = homeX - m.x; if (Math.abs(d) < 0.6) { m.st = 'idle'; m.x = homeX; } else m.x += Math.sign(d) * Math.min(Math.abs(d), spd * dt); }
        m.cave = cave; continue;
      }
      m.cave = false;
      if (m.st === 'idle' || m.st === 'home') m.st = 'go';
      if (m.st === 'go') { m.x += spd * dt; if (m.x >= faceX) { m.x = faceX; m.st = 'mine'; m.t = Math.random() * 0.2; m.sw = 0; } }
      else if (m.st === 'mine') {
        const before = m.t; m.t += dt * 1.15;
        if (before < 0.55 && m.t >= 0.55) { const fy = floorY(k); burst(faceX + 12, fy - 12 - m.i % 3 * 2, 4, [BIOME[k].rock[3], BIOME[k].ore[0], BIOME[k].ore[1]], fy - 0.5, 32, 0.9); if (!REDUCED && Math.random() < 0.3) spawn(faceX + 12, fy - 13, -5, -14, '#FFFFFF', 0.25, null, 0, 0.5); }
        if (m.t >= 1) { m.t = 0; m.sw++; if (m.sw >= 2) m.st = 'back'; }
      }
      else if (m.st === 'back') { m.x -= spd * dt; if (m.x <= dropX) { m.x = dropX; m.st = 'drop'; m.t = 0; } }
      else if (m.st === 'drop') { m.t += dt; if (m.t > 0.3) m.st = 'go'; }
    }
  }
}
const merchant = { cheer: 0, t: 0 };
function biomeFX(dt) {
  for (let k = 0; k < S.un; k++) {
    const top = UG + LH * k;
    if (k === 4 && Math.random() < dt * 1.4) { const x = 36 + Math.random() * 100; spawn(x, top + TT + 2, 0, 0, '#9FE8F0', 1.2, top + FL - 0.5, 110, 0.5); }
    if (k === 5 && Math.random() < dt * 3) spawn(100 + Math.random() * 30, top + FL - 1, (Math.random() - 0.5) * 4, -8 - Math.random() * 6, Math.random() < 0.5 ? '#FF9A3A' : '#FFD36A', 1.4, null, -3, 0.45);
    if (k === 6 && Math.random() < dt * 2.5) spawn(34 + Math.random() * 110, top + TT + 2, (Math.random() - 0.5) * 3, 4, '#E8FBFF', 2.2, top + FL - 0.5, 3, 0.4);
    if (k === 7 && Math.random() < dt * 2.5) spawn(34 + Math.random() * 110, top + FL - 2, (Math.random() - 0.5) * 6, -5 - Math.random() * 4, Math.random() < 0.5 ? '#B46CFF' : '#E9C8FF', 2.5, null, -1, 0.5);
  }
  if (S.refLv > 0 && (isAuto('gR') || S.refBurn > 0) && Math.random() < dt * 3) spawn(REF_X + 25 + Math.random() * 2, SURF - 45, (Math.random() - 0.2) * 3, -6, Math.random() < 0.5 ? '#C9C3B8' : '#A8A196', 2.4, null, -2, 1.4);
}
function update(dt) {
  S.play += dt; clock += dt;
  updateShafts(dt); updateLift(dt); updateCart(dt); updateRefinery(dt); updateCrew(dt); biomeFX(dt);
  if (clock - lastTap > 0.9) combo = 0;
  hurryL = Math.max(0, hurryL - dt); hurryC = Math.max(0, hurryC - dt); merchant.cheer = Math.max(0, merchant.cheer - dt); merchant.t += dt;
  if (geode) { geode.t -= dt; if (geode.t <= 0) geode = null; }
  else { nextGeode -= dt * Math.pow(1.2, labLv(S.lab, 'eye')) * (pmod().geode || 1) * gemMult(S.gems, 'luck'); if (nextGeode <= 0) spawnGeode(); }
  updateEvents(dt); updateContracts(dt);
  for (const c of clouds) { c.x += c.v * dt; if (c.x > W + 30) c.x = -30; }
  if (birds) { birds.x += birds.v * dt; if (birds.x > W + 10) birds = null; } else if ((nextBirds -= dt) <= 0) { birds = { x: -10, y: 10 + Math.random() * 20, v: 9 + Math.random() * 6 }; nextBirds = 25 + Math.random() * 40; }
  // abilities on their own: Lab "Trusted managers" for every manager, super managers for their own station
  for (const id of ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'gL', 'gC', 'gR']) if (abilityReady(id) && (S.sup.has(SUPER_OF(id)) || (labLv(S.lab, 'auto') && S.mgr.has(id)))) useAbility(id, true);
}
function updateFX(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.floor != null && p.y >= p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.55; if (Math.abs(p.vy) < 8) p.vy = 0; }
    p.life -= dt; if (p.life <= 0) parts.splice(i, 1);
  }
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.y -= 9 * dt; p.life -= dt; if (p.life <= 0) pops.splice(i, 1); }
  for (let k = 0; k < NM; k++) if (reveal[k] > 0) reveal[k] = Math.max(0, reveal[k] - dt);
  if (shake.t > 0) { shake.t -= dt; if (shake.t <= 0) shake.m = 0; }
}

// ---------- geodes and gems ----------
function spawnGeode() {
  nextGeode = 80 + Math.random() * 80;
  const k = Math.floor(Math.random() * S.un), top = UG + LH * k;
  geode = { k, x: 40 + Math.random() * 90, y: top + TT + 8 + Math.random() * 10, t: 15 };
}
function giveGem(x, y, id) {
  id = id || rollGem(Math.random());
  S.gems[id] = (S.gems[id] || 0) + 1; S.gemNew++; S.stats.gems++;
  const g = GEMS.find(q => q.id === id), lvNow = gemLevel(S.gems[id]), lvBefore = gemLevel(S.gems[id] - 1);
  pop(x, y - 10, `${g.name}${lvNow > lvBefore ? ` level ${lvNow}!` : ''}`, g.col, 3.8, 1.8);
  if (lvNow > lvBefore) toast(`${g.name} reached level ${lvNow}: ${gemText(g, lvNow)}`);
  refreshEco(); return id;
}
function gemText(g, l) { return `${g.text} +${Math.round(g.per * l * 100)}%`; }
function tapGeode() {
  const gd = geode; geode = null; S.geodes++; S.cnt.geodes++; SFX.geode(); doShake(1.2, 0.3);
  burst(gd.x, gd.y, 24, ['#FFD34D', '#FFF1A6', '#FFFFFF', '#E0A81C'], null, 60);
  if (Math.random() < 0.45) { S.rushEnd = now() + 20000; S.rushMult = 7; pop(gd.x, gd.y - 4, 'Gold rush! x7 for 20s', '#FFD34D', 4.4, 2.2); }
  else { const v = Math.max(50, baseIncome() * 90) * Math.pow(1.3, labLv(S.lab, 'eye')); earn(v); pop(gd.x, gd.y - 4, 'Geode! +' + money(v), '#FFD34D', 4.4, 2.2); }
  if (Math.random() < 0.6) giveGem(gd.x, gd.y);
  refreshEco(); updateUI(true);
}

// ---------- random events ----------
const EVENTS = ['boom', 'cave', 'inv', 'vein'];
function updateEvents(dt) {
  const t = now();
  for (const k in S.boom) if (S.boom[k] <= t) delete S.boom[k];
  const ev = S.ev;
  if (!ev) {
    S.nextEv -= dt * gemMult(S.gems, 'luck');
    if (S.nextEv <= 0) { S.nextEv = 180 + Math.random() * 180; startEvent(); }
    return;
  }
  if (ev.type === 'inv') {
    if (ev.st === 'in') { ev.x -= 14 * dt; ev.ph += dt * 0.8; if (ev.x <= 104) { ev.x = 104; ev.st = 'wait'; } }
    else if (ev.st === 'out') { ev.x += 16 * dt; ev.ph += dt * 0.9; if (ev.x > W + 12) S.ev = null; }
    else if (t > ev.until) ev.st = 'out';
    return;
  }
  if (t > ev.until) { if (ev.type === 'cave') { pop(100, floorY(ev.k) - 20, 'The crew cleared the rubble', '#FFFFFF', 3.4, 1.8); } S.ev = null; }
}
function startEvent() {
  if (S.un < 1 || (S.lv[0] < 5 && S.runs === 0)) return;
  const kind = EVENTS[Math.floor(Math.random() * EVENTS.length)], k = Math.floor(Math.random() * S.un), t = now();
  S.stats.events++;
  if (kind === 'boom') { S.boom[k] = t + 45000; toast(`${MINES[k].name} boom: ore from that shaft sells x5 for 45 seconds`); pop(96, UG + LH * k + 22, `${MINES[k].name} boom! x5`, '#FFD34D', 4.6, 2.4); SFX.fanfare(); }
  else if (kind === 'cave') { S.ev = { type: 'cave', k, hp: 6, max: 6, until: t + 45000 }; toast(`Cave-in in the ${MINES[k].name} shaft! Tap the rubble to dig the crew out`); doShake(2.5, 0.6); SFX.rumble(); burst(96, UG + LH * k + TT + 4, 30, BIOME[k].rock, floorY(k) - 0.5, 30, 1.2); }
  else if (kind === 'inv') { S.ev = { type: 'inv', x: W + 10, st: 'in', ph: 0, until: t + 30000 }; toast('An investor is visiting the market. Tap them before they leave'); }
  else { S.ev = { type: 'vein', k, hp: 3, until: t + 25000 }; toast(`A rare vein glows in the ${MINES[k].name} shaft. Tap it three times`); SFX.geode(); }
}
function tapEvent(x, y) {
  const ev = S.ev; if (!ev) return false;
  if (ev.type === 'cave') {
    const fy = floorY(ev.k); if (Math.abs(x - 96) > 16 || y < fy - 26 || y > fy + 2) return false;
    ev.hp--; burst(x, y, 10, BIOME[ev.k].rock, fy - 0.5, 40, 1.1); SFX.tap(3, 0); doShake(0.8, 0.15);
    if (ev.hp <= 0) { S.ev = null; S.cnt.clear++; const v = Math.max(30, baseIncome() * 45); earn(v); pop(96, fy - 22, 'Dug out! +' + money(v), '#FFD34D', 4.2, 2); giveGem(96, fy - 14); SFX.fanfare(); }
    return true;
  }
  if (ev.type === 'vein') {
    const fy = floorY(ev.k); if (x < FACE - 10 || y < fy - 34 || y > fy) return false;
    ev.hp--; burst(FACE - 2, fy - 20, 12, BIOME[ev.k].ore, fy - 0.5, 50); SFX.geode();
    if (ev.hp <= 0) { S.ev = null; const smp = Math.max(1, Math.round(0.01 * Math.max(S.earned + claimable(), 50))); S.earned += smp; pop(FACE - 16, fy - 30, `+${fmt(smp)} core samples`, '#C79BFF', 4.2, 2.2); giveGem(FACE - 16, fy - 20); refreshEco(); }
    return true;
  }
  if (ev.type === 'inv') {
    if (ev.st === 'out' || Math.abs(x - ev.x) > 8 || y < SURF - 26 || y > SURF + 2) return false;
    const v = Math.max(80, baseIncome() * 120); earn(v); ev.st = 'out'; ev.until = 0; pop(ev.x, SURF - 30, 'Investment! +' + money(v), '#FFD34D', 4.4, 2.2); SFX.geode(); burst(ev.x, SURF - 20, 20, ['#FFD34D', '#FFFFFF'], SURF, 50);
    return true;
  }
  return false;
}

// ---------- contracts ----------
const CONTRACT_SLOTS = 3;
function contractGoals() {
  const inc = Math.max(1, baseIncome()), L = [];
  L.push({ type: 'earn', w: 3, mk: T => ({ target: Math.max(50, inc * T * (0.5 + Math.random() * 0.4)), text: v => `Earn ${money(v)}` }) });
  if (S.lv[0] >= 5) { const k = Math.floor(Math.random() * S.un); L.push({ type: 'lv', k, w: 3, mk: () => ({ target: 5 + Math.floor(Math.random() * 4) * 5, text: v => `Raise ${MINES[k].name} by ${v} levels` }) }); }
  L.push({ type: 'liftT', w: 2, mk: T => ({ target: Math.max(3, Math.round(T / Math.max(3, liftCycle(S.liftLv, S.un)) * 0.6)), text: v => `Run the lift ${v} times` }) });
  L.push({ type: 'cartT', w: 2, mk: T => ({ target: Math.max(3, Math.round(T / Math.max(3, cartCycle(S.cartLv)) * 0.6)), text: v => `Deliver ${v} cart loads` }) });
  L.push({ type: 'taps', w: 1.5, mk: () => ({ target: 40 + Math.floor(Math.random() * 6) * 20, text: v => `Tap the rock ${v} times` }) });
  if (S.refLv > 0) L.push({ type: 'bars', w: 2, mk: T => ({ target: Math.max(50, E.refUse * E.barV * T * 0.5), text: v => `Smelt ${money(v)} of bars` }) });
  if (S.mgr.size > 0) L.push({ type: 'abil', w: 1, mk: () => ({ target: 2, text: v => `Use ${v} manager abilities` }) });
  if (UPGRADES.some(u => !S.bought.has(u.id) && u.cost < inc * 600)) L.push({ type: 'upg', w: 1.5, mk: () => ({ target: 1 + Math.floor(Math.random() * 3), text: v => `Buy ${v} cash upgrade${v > 1 ? 's' : ''}` }) });
  return L;
}
function cntOf(c) { return c.type === 'lv' ? S.cnt.lv[c.k] : S.cnt[c.type]; }
function newContract() {
  if (window.__noContracts) return;
  const goals = contractGoals().filter(g => !S.contracts.some(c => c.type === g.type && c.k === g.k));
  if (!goals.length) return;
  let r = Math.random() * goals.reduce((a, g) => a + g.w, 0), pick = goals[0]; for (const g of goals) { r -= g.w; if (r <= 0) { pick = g; break; } }
  const T = 180 + Math.floor(Math.random() * 4) * 60, d = pick.mk(T), inc = Math.max(1, baseIncome());
  const rr = Math.random(), smpBase = Math.max(S.earned + claimable(), 40);
  const reward = rr < 0.5 ? { t: 'cash', v: Math.max(40, inc * (30 + Math.random() * 60)) } : rr < 0.75 ? { t: 'smp', v: Math.max(1, Math.round(smpBase * 0.006)) } : rr < 0.92 ? { t: 'gem', v: 1 } : { t: 'boost', v: 2 };
  S.contracts.push({ id: Math.random().toString(36).slice(2, 8), type: pick.type, k: pick.k, target: d.target, text: d.text(d.target), base: cntOf({ type: pick.type, k: pick.k }), start: now(), end: now() + T * 1000, reward });
}
function contractProg(c) { return Math.max(0, cntOf(c) - c.base); }
function rewardText(r) { return r.t === 'cash' ? money(r.v) : r.t === 'smp' ? `${fmt(r.v)} sample${r.v === 1 ? '' : 's'}` : r.t === 'gem' ? 'a gem' : `x${r.v} income for 2 min`; }
function updateContracts(dt) {
  const t = now(); let changed = false;
  for (let i = S.contracts.length - 1; i >= 0; i--) {
    const c = S.contracts[i];
    if (contractProg(c) >= c.target) {
      S.contracts.splice(i, 1); changed = true; S.stats.contracts++;
      const r = c.reward;
      if (r.t === 'cash') earn(r.v); else if (r.t === 'smp') { S.earned += r.v; refreshEco(); } else if (r.t === 'gem') giveGem(64, SURF - 30); else { S.rushEnd = t + 120000; S.rushMult = r.v; }
      toast(`Contract done: ${c.text}. Reward: ${rewardText(r)}`); SFX.fanfare(); pop(64, SURF - 34, 'Contract done!', '#FFD34D', 4.4, 2);
    } else if (t > c.end) { S.contracts.splice(i, 1); changed = true; }
  }
  if (S.contracts.length < CONTRACT_SLOTS && S.lv[0] >= 1 && (S.tut >= 4 || S.runs > 0)) { S.nextContract -= dt; if (S.nextContract <= 0) { newContract(); S.nextContract = 90 + Math.random() * 60; changed = true; } }
  if (changed) ui.contractsKey = '';
}
function rerollContract(id) { const i = S.contracts.findIndex(c => c.id === id); if (i < 0) return; S.contracts.splice(i, 1); S.nextContract = Math.min(S.nextContract, 30); ui.contractsKey = ''; updateUI(true); }

// ---------- abilities ----------
function abilityOf(id) { return id === 'gL' ? ABILITY.lift : id === 'gC' ? ABILITY.cart : id === 'gR' ? ABILITY.ref : ABILITY.mine; }
function hasAbility(id) { return S.mgr.has(id) || S.sup.has(SUPER_OF(id)); }
function abilityReady(id) { return hasAbility(id) && (S.cd[id] || 0) <= now() && (id !== 'gR' || S.refLv > 0) && (id[1] === 'L' || id[1] === 'C' || id[1] === 'R' || +id.slice(1) < S.un); }
function useAbility(id, auto) {
  if (!abilityReady(id)) return false;
  const a = abilityOf(id); S.act[id] = now() + a.dur * 1000; S.cd[id] = now() + a.cd * 1000; S.stats.abil++; S.cnt.abil++;
  if (!auto) { audioInit(); SFX.ability(); }
  const [x, y] = stationPos(id === 'gL' ? 'lift' : id === 'gC' ? 'cart' : id === 'gR' ? 'ref' : 'shaft', +id.slice(1));
  burst(x, y, auto ? 8 : 16, ['#FFD34D', '#FFF1A6', '#FFFFFF'], null, 50);
  pop(x, y - 8, `${a.name}! x${a.mult}`, '#FFD34D', 4.2, 1.6);
  refreshEco(); updateUI(true); return true;
}
