// ---------- player actions ----------
function tapLayer(k, x, y) {
  audioInit();
  if (S.ev && S.ev.type === 'cave' && S.ev.k === k) { pop(x, y - 4, 'Tap the rubble to dig them out', '#FFFFFF', 3.2, 1); return; }
  combo = clock - lastTap < 0.9 ? combo + 1 : 1; lastTap = clock;
  const manual = !isAuto('g' + k);
  if (manual && S.shift[k] <= 0) { pop(96, UG + LH * k + 30, 'Shift started!', '#FFD34D', 4, 1.2); if (S.tut === 0) S.tut = 1; }
  if (manual) S.shift[k] = SHIFT;
  const mult = (1 + Math.min(combo - 1, 50) * 0.02) * tapMult();
  if (combo > S.stats.combo) S.stats.combo = combo;
  const v = tapValue(k, E.prodAll[k]) * mult;
  S.stash[k] += v; S.taps++; S.cnt.taps++;
  const fy = floorY(k) - 0.5;
  burst(x, y, 8, [BIOME[k].rock[3], BIOME[k].rock[2], BIOME[k].ore[0], BIOME[k].ore[1]], fy, 50);
  pop(x, y - 5, '+' + money(v), '#FFFFFF', 3.4, 0.9);
  if (combo >= 5) pop(x, y - 10, 'combo x' + (1 + Math.min(combo - 1, 50) * 0.02).toFixed(2), '#FFD34D', 3, 0.7);
  SFX.tap(combo, k);
}
function hurry(which) {
  audioInit(); SFX.hurry(); S.stats.hurry++;
  if (which === 'lift') { hurryL = Math.min(hurryL + 0.7, 4); const [x, y] = stationPos('lift'); pop(x + 8, y, 'faster!', '#FFFFFF', 3, 0.6); }
  else { hurryC = Math.min(hurryC + 0.7, 4); const [x, y] = stationPos('cart'); pop(x, y - 6, 'faster!', '#FFFFFF', 3, 0.6); }
}
function tapLift() {
  audioInit(); const L = S.lift;
  if (!isAuto('gL') && L.phase === 'wait') {
    if (nextStop(-1) < 0) { pop(LIFT_X + 6, liftY(L.d) - 30, 'No ore to carry yet', '#FFFFFF', 3, 1.2); SFX.deny(); return; }
    L.go = true; SFX.hurry(); if (S.tut === 1) S.tut = 2; return;
  }
  hurry('lift');
}
function tapCart() {
  audioInit(); const C = S.cart;
  if (!isAuto('gC') && C.phase === 'wait') {
    if (S.bin < 0.01) { pop(C.x, SURF - 26, 'The bin is empty', '#FFFFFF', 3, 1.2); SFX.deny(); return; }
    C.go = true; SFX.hurry(); if (S.tut === 2) S.tut = 3; return;
  }
  hurry('cart');
}
function tapRefinery() {
  audioInit();
  if (S.refLv <= 0) { openStation('gR'); return; }
  if (!isAuto('gR')) { if (S.refQ < 0.01) { pop(REF_X + 16, SURF - 40, 'Nothing to smelt yet', '#FFFFFF', 3, 1.2); return; } S.refBurn = REF.batch; SFX.smelt(); pop(REF_X + 16, SURF - 40, 'Smelting!', '#FFD34D', 3.6, 1); return; }
  openStation('gR');
}
function costInfo(type, k) {
  if (type === 'shaft') return { L: S.lv[k], c0: shaftCost0(k, S.lv[k]), r: MINES[k].r, list: SHAFT_MS };
  if (type === 'lift') return { L: S.liftLv, c0: liftCost0(S.liftLv), r: LIFT.r, list: STATION_MS };
  if (type === 'ref') return { L: S.refLv, c0: refCost0(S.refLv), r: REF.r, list: STATION_MS };
  return { L: S.cartLv, c0: cartCost0(S.cartLv), r: CART.r, list: STATION_MS };
}
function priceFor(type, k) {
  const { L, c0, r, list } = costInfo(type, k), mode = BUY_MODES[S.buyMode];
  let n = mode === 'max' ? Math.max(1, maxAfford(c0, r, S.cash)) : mode === 'next' ? (() => { const nm = nextMs(L, list); return nm ? nm[0] - L : 1; })() : mode;
  let cost = geo(c0, r, n);
  while (mode === 'max' && n > 1 && cost > S.cash) { n--; cost = geo(c0, r, n); }
  return { n, cost, L, list };
}
function stationPos(type, k) {
  if (type === 'shaft') return [96, floorY(k) - 22];
  if (type === 'lift') return [LIFT_X, liftY(S.lift.d) - 16];
  if (type === 'ref') return [REF_X + 16, SURF - 24];
  return [S.cart.x, SURF - 16];
}
function buy(type, k) {
  audioInit();
  if (type === 'ref' && S.refLv <= 0) { buildRefinery(); return; }
  if (type === 'shaft' && k > 0 && S.lv[k] === 0) { unlock(k); return; }
  const p = priceFor(type, k);
  if (S.cash < p.cost) { SFX.deny(); return; }
  S.cash -= p.cost;
  const before = msCount(p.L, p.list), after = msCount(p.L + p.n, p.list);
  if (type === 'shaft') { S.lv[k] += p.n; S.cnt.lv[k] += p.n; } else if (type === 'lift') S.liftLv += p.n; else if (type === 'ref') S.refLv += p.n; else S.cartLv += p.n;
  S.stats.levels = (S.stats.levels || 0) + p.n;
  const [x, y] = stationPos(type, k);
  if (after > before) {
    SFX.fanfare(); doShake(1.2, 0.3); burst(x, y, 22, ['#FFD34D', '#FFF1A6', '#E0A81C', '#FFFFFF'], null, 60); fxConfettiAt(x, y, 40); vibrate([20, 40, 20]);
    const m = msMult(p.L + p.n, p.list) / msMult(p.L, p.list);
    pop(x, y - 8, type === 'shaft' ? `x${fmt(m)} output!` : type === 'ref' ? `x${fmt(m)} smelting!` : `x${fmt(m)} capacity!`, '#FFD34D', 4.6, 1.8);
    if (type === 'shaft') for (const m2 of crew[k]) m2.cheerT = 1.5;
  } else { SFX.buy(); burst(x, y, 6, ['#FFD34D', '#FFF1A6'], null, 30); }
  refreshEco(); flashCard(type, k); updateUI(true);
}
function unlock(k) {
  audioInit();
  if (k >= NM || k !== S.un) return;
  const cost = MINES[k].cost;
  if (S.cash < cost) { SFX.deny(); flashControl('open'); return; }
  S.cash -= cost; S.un++; S.lv[k] = 1; S.seen = Math.max(S.seen, S.un);
  if (k === NM - 1) { const t = S.play - (S.stats.runStart || 0); if (!S.stats.fastMythril || t < S.stats.fastMythril) S.stats.fastMythril = t; }
  reveal[k] = 1.2; SFX.unlock(); doShake(2, 0.5); vibrate([30, 50, 30]); resize(); fxConfetti();
  const top = UG + LH * k;
  for (let i = 0; i < 36; i++) spawn(30 + Math.random() * 120, top + 14 + Math.random() * 30, (Math.random() - 0.5) * 24, -16 - Math.random() * 24, BIOME[k].rock[Math.floor(Math.random() * 4)], 1 + Math.random(), top + FL - 0.5, 110, 1.1);
  pop(96, top + 24, MINES[k].name + ' shaft open!', '#FFD34D', 5, 2.2);
  if (!isAuto('g' + k)) pop(96, top + 32, 'Tap it to mine, or hire a foreman', '#FFFFFF', 3.2, 3);
  refreshEco(); buildPanel(); updateUI(true); scrollSceneTo(k); save(true);
}
function buildRefinery() {
  audioInit();
  if (S.refLv > 0) return;
  if (S.cash < REF.build) { SFX.deny(); return; }
  S.cash -= REF.build; S.refLv = 1; SFX.unlock(); doShake(1.5, 0.4); fxConfettiAt(REF_X + 16, SURF - 30, 50); vibrate([30, 50, 30]);
  burst(REF_X + 16, SURF - 20, 30, ['#B5654A', '#FFD34D', '#FFFFFF'], SURF, 50);
  pop(REF_X + 16, SURF - 40, 'Refinery built!', '#FFD34D', 4.6, 2.2); pop(REF_X + 16, SURF - 33, `Bars sell for x${fmt(E.barV)}`, '#FFFFFF', 3.4, 2.4);
  refreshEco(); buildPanel(); updateUI(true); save(true);
}
function automate(id) {
  audioInit();
  if (isAuto(id)) return;
  if (id[0] === 'g' && id !== 'gL' && id !== 'gC' && id !== 'gR' && +id.slice(1) >= S.un) return;
  if (id === 'gR' && S.refLv <= 0) return;
  const c = autoCost(autoKey(id)); if (S.cash < c) { SFX.deny(); return; }
  S.cash -= c; S.auto.add(id); SFX.hire();
  const [x, y] = stationPos(id === 'gL' ? 'lift' : id === 'gC' ? 'cart' : id === 'gR' ? 'ref' : 'shaft', +id.slice(1));
  burst(x, y, 16, ['#FFD34D', '#FFF1A6', '#FFFFFF'], null, 50);
  pop(x, y - 6, id === 'gL' ? 'Lift operator hired!' : id === 'gC' ? 'Cart driver hired!' : id === 'gR' ? 'Smelter hired!' : 'Foreman hired!', '#FFD34D', 4.2, 1.8);
  refreshEco(); buildPanel(); renderTab(); updateUI(true); save(true);
}
function hireManager(id) {
  audioInit();
  const m = MANAGERS.find(x => x.id === id); if (!m || S.mgr.has(id)) return;
  if (S.cash < m.cost) { SFX.deny(); return; }
  S.cash -= m.cost; S.mgr.add(id); S.auto.add(id); SFX.hire(); vibrate(20);
  const [x, y] = stationPos(m.kind === 'mine' ? 'shaft' : m.kind, m.k);
  burst(x, y, 18, ['#FFD34D', '#FFF1A6'], null, 50); pop(x, y - 8, `${m.name} hired! x${fmt(E.mgM ? (2 + labLv(S.lab, 'mgr')) * (pmod().mgr || 1) : 2)}`, '#FFD34D', 4, 1.6);
  refreshEco(); renderTab(); buildPanel(); updateUI(true);
}
function buyUpgrade(id) {
  audioInit();
  const u = UPGRADES.find(x => x.id === id); if (!u || S.bought.has(id)) return;
  if (S.cash < u.cost) { SFX.deny(); return; }
  S.cash -= u.cost; S.bought.add(id); S.cnt.upg++; S.stats.upg = (S.stats.upg || 0) + 1; SFX.buy();
  const [x, y] = u.kind === 'mine' ? stationPos('shaft', u.k) : u.kind === 'lift' ? stationPos('lift') : u.kind === 'cart' ? stationPos('cart') : u.kind === 'ref' ? stationPos('ref') : [96, UG + 14];
  burst(x, y, 18, ['#FFD34D', '#FFF1A6', '#FFFFFF'], null, 50); pop(x, y - 8, upgradeEffect(u), '#FFD34D', 3.8, 1.6);
  refreshEco(); renderTab(); updateUI(true);
}
function upgradeAvailable(u) { return (u.kind !== 'mine' || u.k < S.un) && (u.kind !== 'ref' || S.refLv > 0); }
function upgradeEffect(u) { return u.kind === 'mine' ? `${MINES[u.k].name} output x${u.mult}` : u.kind === 'lift' ? `Lift carries x${u.mult}` : u.kind === 'cart' ? `Cart carries x${u.mult}` : u.kind === 'walk' ? `Crews walk x${u.mult} faster` : u.kind === 'ref' ? `Bars x${u.mult} value, smelting x${u.rate}` : `All mines x${u.mult}`; }
function buyAllUpgrades() { let n = 0; for (const u of UPGRADES) { if (S.bought.has(u.id) || !upgradeAvailable(u)) continue; if (u.cost > S.cash) break; S.cash -= u.cost; S.bought.add(u.id); S.cnt.upg++; n++; } S.stats.upg = (S.stats.upg || 0) + n; if (n) { SFX.fanfare(); pop(96, UG + 14, `${n} upgrades bought`, '#FFD34D', 4, 1.6); refreshEco(); renderTab(); updateUI(true); } }
function spendSamples(c) { if (activeSamples() < c) { SFX.deny(); return false; } S.spent += c; audioInit(); SFX.buy(); return true; }
function buyLab(id) { const n = LAB.find(x => x.id === id); if (!n) return; const l = labLv(S.lab, id); if (l >= n.max) return; if (!spendSamples(labCost(n, l))) return; S.lab = { ...S.lab, [id]: l + 1 }; refreshEco(); renderTab(); updateUI(true); save(true); }
function buySuper(id) { const m = SUPERS.find(x => x.id === id); if (!m || S.sup.has(id)) return; if (!spendSamples(m.cost)) return; S.sup.add(id); toast(`${m.name} joined for good: runs ${m.kind === 'mine' ? 'the ' + MINES[m.k].name + ' shaft' : m.kind === 'lift' ? 'the lift' : m.kind === 'cart' ? 'the cart' : 'the refinery'} on their own, x${SUPER_MULT}`); refreshEco(); buildPanel(); renderTab(); updateUI(true); save(true); }
function buyBreak(id) { const b = BREAK.find(x => x.id === id); if (!b || S.brk.has(id)) return; if (!spendSamples(b.cost)) return; S.brk.add(id); toast(`Breakthrough: ${b.name}`); refreshEco(); renderTab(); updateUI(true); save(true); }
function scrollSceneTo(k) { const wrap = $('#sceneWrap'); wrap.scrollTo({ top: Math.max(0, (UG + LH * k - 16) * canvas.clientHeight / H), behavior: REDUCED ? 'auto' : 'smooth' }); }

// ---------- tapping the scene ----------
function onCanvasTap(e) {
  const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
  if (geode && Math.hypot(x - geode.x, y - geode.y) < 7) { tapGeode(); return; }
  if (tapEvent(x, y)) return;
  // ability bubbles over station workers, then the shaft bosses themselves
  for (const b of bubbles) if (Math.hypot(x - b.x, y - b.y) < 5) { useAbility(b.id); return; }
  for (let k = 0; k < S.un; k++) { const fy = floorY(k); if (Math.abs(x - 50) < 5 && y > fy - 24 && y < fy + 1 && bossLook('g' + k)) { if (!useAbility('g' + k)) openStation('g' + k); return; } }
  // lift cage
  const cageY = liftY(S.lift.d);
  if (x >= SX - 2 && x < SX + SW + 2 && y > cageY - 32 && y < cageY + 4) { tapLift(); return; }
  // cart and driver
  const cx = S.cart.x, cartX = cx + S.cart.dir * 9;
  if (y > SURF - 26 && y < SURF + 3 && x >= Math.min(cx, cartX) - 9 && x <= Math.max(cx, cartX) + 9) { tapCart(); return; }
  if (y < SURF + 2 && y > SURF - 46 && x >= REF_X && x <= REF_X + 34) { tapRefinery(); return; }
  if (y < SURF + 2 && y > SURF - 24 && x >= 54 && x <= 72) { openSheet('tasks'); return; }
  if (y >= UG) {
    const k = Math.floor((y - UG) / LH);
    if (x >= SX && x < SX + SW && k < S.un) { tapLift(); return; }
    if (k < S.un) { tapLayer(k, x, y); return; }
    if (k === S.un && k < NM) { if (S.cash >= MINES[k].cost) unlock(k); else { SFX.deny(); flashControl('open'); } }
    return;
  }
  if (x > MKT_X) openStation('gC'); else if (x < 32) openStation('gL');
}

// ---------- prestige ----------
function persist() {
  return { lifePrev: S.lifePrev, allTime: S.allTime, taps: S.taps, play: S.play, geodes: S.geodes, runs: S.runs, exps: S.exps, earned: S.earned, spent: S.spent,
    frag: S.frag, planet: S.planet, buyMode: S.buyMode, muted: S.muted, ledgerOn: S.ledgerOn, lab: S.lab, ach: S.ach, stats: S.stats, sup: S.sup, brk: S.brk, gems: S.gems, auto: S.auto, tut: Math.max(S.tut, TUT_DONE), v3done: S.v3done,
    set: S.set, daily: S.daily, cards: S.cards, v5seen: S.v5seen };
}
function restartRun(keep, msg) {
  S = freshState(keep); crew.forEach(c => c.length = 0); parts.length = 0; pops.length = 0; geode = null; shownCash = S.cash; skyKey = -1;
  refreshEco(); resize(); closeSheet(); buildPanel(); updateUI(true); save(true);
  audioInit(); SFX.prestige(); fxConfetti(); vibrate([40, 60, 40]); pop(96, UG - 30, msg, '#FFD34D', 5, 2.8);
  $('#sceneWrap').scrollTo({ top: 0 });
}
function prestige() {
  const gain = claimable(); if (gain < 1) return;
  S.stats.maxEarned = Math.max(S.stats.maxEarned || 0, S.earned + gain);
  restartRun({ ...persist(), lifePrev: lifeAll(), runs: S.runs + 1, earned: S.earned + gain }, `+${fmt(gain)} core samples`);
}
function expedition() {
  const f = fragsFor(S.earned); if (f < EXP_MIN) return;
  S.stats.maxEarned = Math.max(S.stats.maxEarned || 0, S.earned);
  const keep = { ...persist(), lifePrev: 0, earned: 0, spent: 0, runs: S.runs + 1, exps: S.exps + 1, frag: S.frag + f, planet: S.planet + 1 };
  restartRun(keep, `Welcome to ${PLANETS[keep.planet % PLANETS.length].name}! +${f} star fragments`);
}

// ---------- achievements ----------
const ACH = (() => {
  const L = [];
  MINES.slice(1).forEach((m, i) => L.push({ id: 'open' + (i + 1), name: `${m.name} strike`, desc: `Open the ${m.name} shaft`, t: () => S.un > i + 1 }));
  for (const x of [100, 250, 500, 1000]) L.push({ id: 'lv' + x, name: `Deep digger ${x}`, desc: `Get any shaft to Lv ${x}`, t: () => Math.max(...S.lv) >= x });
  for (const x of [25, 100]) L.push({ id: 'all' + x, name: `Full crew ${x}`, desc: `All eight shafts at Lv ${x}`, t: () => S.un >= NM && Math.min(...S.lv) >= x });
  [[1e3, 'Pocket money'], [1e6, 'Millionaire mine'], [1e9, 'Billion-dollar seam'], [1e12, 'Trillion tunnel'], [1e15, 'Quadrillion quarry'], [1e18, 'Quintillion quake'], [1e21, 'Sextillion strata']].forEach(([x, n], i) => L.push({ id: 'inc' + i, name: n, desc: `Earn ${money(x)} per second`, t: () => E && E.income >= x }));
  [[1e6, 'First million'], [1e9, 'Gold standard'], [1e12, 'Mining empire'], [1e15, 'Ore baron'], [1e18, 'Planet buyer'], [1e21, 'Star tycoon'], [1e24, 'Galactic hoard']].forEach(([x, n], i) => L.push({ id: 'life' + i, name: n, desc: `Earn ${money(x)} in total`, t: () => S.allTime >= x }));
  for (const [x, n] of [[100, 'Tapper'], [1000, 'Rock breaker'], [10000, 'Jackhammer hands']]) L.push({ id: 'tap' + x, name: n, desc: `Tap ${fmt(x)} times`, t: () => S.taps >= x });
  L.push({ id: 'combo50', name: 'Combo master', desc: 'Reach a 50-tap combo', t: () => S.stats.combo >= 50 });
  for (const [x, n] of [[1, 'Shiny!'], [25, 'Geode hunter'], [100, 'Crystal collector']]) L.push({ id: 'geo' + x, name: n, desc: `Tap ${x} geode${x > 1 ? 's' : ''}`, t: () => S.geodes >= x });
  L.push({ id: 'hands', name: 'Hands free', desc: 'Automate the lift, the cart and a shaft', t: () => isAuto('gL') && isAuto('gC') && MINES.some((_, k) => k < S.un && isAuto('g' + k)) });
  L.push({ id: 'mgr1', name: 'First hire', desc: 'Hire a manager', t: () => S.mgr.size >= 1 });
  L.push({ id: 'mgr11', name: 'Full board', desc: 'Hire all eleven managers in one run', t: () => S.mgr.size >= MANAGERS.length });
  for (const x of [10, 50, 100]) L.push({ id: 'up' + x, name: `Upgraded ${x}`, desc: `Own ${x} cash upgrades in one run`, t: () => S.bought.size >= x });
  for (const x of [10, 100]) L.push({ id: 'abil' + x, name: x === 10 ? 'Rally cry' : 'Natural leader', desc: `Use manager abilities ${x} times`, t: () => S.stats.abil >= x });
  L.push({ id: 'hurry50', name: 'Faster!', desc: 'Hurry the lift or cart 50 times', t: () => S.stats.hurry >= 50 });
  L.push({ id: 'ref1', name: 'Smelter', desc: 'Build the refinery', t: () => S.refLv > 0 });
  L.push({ id: 'ref100', name: 'Hot metal', desc: 'Get the refinery to Lv 100', t: () => S.refLv >= 100 });
  for (const [x, n] of [[1, 'Contractor'], [10, 'Reliable supplier'], [50, 'Preferred partner']]) L.push({ id: 'con' + x, name: n, desc: `Complete ${x} contract${x > 1 ? 's' : ''}`, t: () => S.stats.contracts >= x });
  L.push({ id: 'ev10', name: 'Eventful', desc: 'Live through 10 random events', t: () => S.stats.events >= 10 });
  for (const [x, n] of [[1, 'First gem'], [25, 'Gem pouch'], [100, 'Gem vault']]) L.push({ id: 'gem' + x, name: n, desc: `Find ${x} gem${x > 1 ? 's' : ''}`, t: () => S.stats.gems >= x });
  L.push({ id: 'gemset', name: 'Full set', desc: 'Own at least one of every gem', t: () => gemSet(S.gems) >= 1 });
  for (const [x, n] of [[1, 'Back to the surface'], [5, 'Seasoned'], [20, 'Old hand']]) L.push({ id: 'run' + x, name: n, desc: `Reset for core samples ${x} time${x > 1 ? 's' : ''}`, t: () => S.runs >= x });
  for (const [x, n] of [[100, 'Sample case'], [10000, 'Core library'], [1e6, 'Deep archive']]) L.push({ id: 'smp' + x, name: n, desc: `Hold ${fmt(x)} earned core samples`, t: () => Math.max(S.earned, S.stats.maxEarned || 0) >= x });
  for (const [x, n] of [[1, 'Researcher'], [10, 'Lab regular'], [30, 'Head of research']]) L.push({ id: 'lab' + x, name: n, desc: `Reach ${x} total Lab level${x > 1 ? 's' : ''}`, t: () => Object.values(S.lab).reduce((a, b) => a + b, 0) >= x });
  L.push({ id: 'sup1', name: 'Super hire', desc: 'Hire a super manager', t: () => S.sup.size >= 1 });
  L.push({ id: 'supAll', name: 'Dream team', desc: 'Hire all eleven super managers', t: () => S.sup.size >= SUPERS.length });
  for (const [x, n] of [[1, 'Eureka'], [10, 'Visionary']]) L.push({ id: 'brk' + x, name: n, desc: `Research ${x} breakthrough${x > 1 ? 's' : ''}`, t: () => S.brk.size >= x });
  for (const [x, n] of [[1, 'Lift-off'], [3, 'Frequent flyer'], [5, 'Grand tour']]) L.push({ id: 'exp' + x, name: n, desc: `Go on ${x} expedition${x > 1 ? 's' : ''}`, t: () => S.exps >= x });
  L.push({ id: 'fast60', name: 'Speedrun', desc: 'Open Mythril within 60 minutes of a reset', t: () => S.stats.fastMythril > 0 && S.stats.fastMythril <= 3600 });
  return L;
})();
function checkAch() {
  const got = [];
  for (const a of ACH) if (!S.ach.has(a.id)) { let ok = false; try { ok = a.t(); } catch (e) { ok = false; } if (ok) { S.ach.add(a.id); got.push(a); } }
  if (!got.length) return;
  refreshEco();
  toast(got.length === 1 ? `Achievement: ${got[0].name}. +2% output` : `${got.length} achievements unlocked. +${got.length * 2}% output`);
  if (AC) SFX.ach();
  if (ui.sheet === 'more') renderSheet(true);
}

// ---------- automation: Foreman ledger ----------
function ledgerTick() {
  const lv = labLv(S.lab, 'ledger'); if (!lv || !S.ledgerOn) return;
  let n = 0;
  for (const id of ['gC', 'gL', ...MINES.map((_, k) => 'g' + k).slice(0, S.un), ...(S.refLv ? ['gR'] : [])]) { if (isAuto(id)) continue; const c = autoCost(autoKey(id)); if (c <= S.cash * 0.25) { S.cash -= c; S.auto.add(id); n++; } }
  for (let i = 0; i < 40; i++) {
    let best = -1, bk = -1, bc = 0;
    for (let k = 0; k < S.un; k++) { const c = shaftCost0(k, S.lv[k]); if (c > S.cash * 0.1) continue; const gain = (shaftBase(k, S.lv[k] + 1) - shaftBase(k, S.lv[k])) * E.upM[k] * E.mgM[k] * E.smM[k] * E.btM[k] * E.pmine[k] + 1e-300; if (gain / c > best) { best = gain / c; bk = k; bc = c; } }
    if (bk < 0) break; S.cash -= bc; S.lv[bk]++; S.cnt.lv[bk]++; n++;
  }
  if (lv >= 2) {
    for (let i = 0; i < 20; i++) {
      refreshEco();
      const which = E.lift < E.mine && E.lift <= E.cart ? 'lift' : E.cart < E.mine && E.cart < E.lift ? 'cart' : null; if (!which) break;
      const c = which === 'lift' ? liftCost0(S.liftLv) : cartCost0(S.cartLv); if (c > S.cash * 0.2) break;
      S.cash -= c; if (which === 'lift') S.liftLv++; else S.cartLv++; n++;
    }
  }
  if (lv >= 3) for (const u of UPGRADES) { if (S.bought.has(u.id) || !upgradeAvailable(u)) continue; if (u.cost > S.cash * 0.25) break; S.cash -= u.cost; S.bought.add(u.id); S.cnt.upg++; n++; }
  if (n) { refreshEco(); ui.sheetKey = ''; }
}
