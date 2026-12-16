// ---------- sheets: a bottom sheet on phones, a side panel on wide screens ----------
const sheetEl = $('#sheet'), sheetBody = $('#sheetBody');
const DOCK = ['upgrades', 'crew', 'tasks', 'gems', 'reset', 'more'];
const SHEET_TITLE = { upgrades: 'Upgrades', crew: 'Crew', tasks: 'Tasks', gems: 'Gems', reset: 'Reset', more: 'More' };
const MORE_PAGES = { howto: 'How to play', stats: 'Stats', ach: 'Achievements', settings: 'Settings', backup: 'Backup and restore', about: 'About Strata' };
function isWide() { return window.innerWidth >= 900; }
function openStation(id) { if (ui.sheet === 'st:' + id) { closeSheet(); return; } openSheet('st:' + id); }
function openSheet(name, page) {
  audioInit();
  const wasOpen = !!ui.sheet, same = ui.sheet === name;
  ui.sheet = name; ui.sheetPage = page || null; ui.sheetKey = ''; ui.stBuilt = null;
  const station = name.startsWith('st:');
  sheetEl.classList.add('open'); sheetEl.classList.toggle('short', station); sheetEl.setAttribute('aria-hidden', 'false');
  $('#scrim').hidden = isWide() || station;
  // header: icon, title, back arrow for sub pages
  const ic = $('#sheetIcon'); ic.innerHTML = '';
  if (station) { const id = name.slice(3), t = stationType(id); ic.appendChild(t === 'shaft' ? iconShaft(stationK(id)) : t === 'lift' ? iconLift() : t === 'cart' ? iconCart() : iconRef()); }
  else { const db = document.querySelector(`#dock button[data-sheet="${name}"] .ic svg`); if (db) ic.appendChild(db.cloneNode(true)); }
  $('#sheetTitle').textContent = station ? stationName(name.slice(3)) + (stationType(name.slice(3)) === 'shaft' ? ' shaft' : '') : page && MORE_PAGES[page] ? MORE_PAGES[page] : SHEET_TITLE[name];
  $('#sheetBack').hidden = !(name === 'more' && page);
  document.querySelectorAll('#dock button').forEach(b => b.setAttribute('aria-pressed', b.dataset.sheet === name ? 'true' : 'false'));
  if (!wasOpen) layerOpen('sheet', closeSheet);
  if (!same || page) sheetBody.scrollTop = 0;
  document.body.classList.add('sheetup');
  requestAnimationFrame(() => document.documentElement.style.setProperty('--sheetH', sheetEl.offsetHeight + 'px'));
  // on phones the sheet covers the lower part of the mine, so bring the station into the strip above it
  if (station && !isWide()) {
    const id = name.slice(3), wrap = $('#sceneWrap'), ppu = canvas.clientWidth / W, k = stationK(id);
    const top = k === undefined ? 0 : (UG + LH * k - 6) * ppu;
    if (Math.abs(wrap.scrollTop - top) > 4) wrap.scrollTo({ top, behavior: REDUCED ? 'auto' : 'smooth' });
  }
  renderSheet(true);
  if (!wasOpen) SFX.open();
  if (name === 'gems') S.gemNew = 0;
  if (isWide()) setTimeout(resize, 240);
  updateOverlay(true);
  if (typeof tutorTick === 'function') tutorTick(true);
}
function closeSheet(fromBack) {
  if (!ui.sheet) return;
  ui.sheet = null; ui.sheetPage = null; ui.stBuilt = null; holdEnd();
  sheetEl.classList.remove('open'); sheetEl.style.transform = ''; sheetEl.setAttribute('aria-hidden', 'true'); $('#scrim').hidden = true; document.body.classList.remove('sheetup');
  if (fromBack !== true) layerClosed('sheet');
  document.querySelectorAll('#dock button').forEach(b => b.setAttribute('aria-pressed', 'false'));
  if (isWide()) setTimeout(resize, 240);
  updateOverlay(true); SFX.close();
  if (typeof tutorTick === 'function') tutorTick(true);
}
$('#sheetClose').onclick = () => closeSheet();
$('#sheetBack').onclick = () => openSheet('more');
$('#scrim').addEventListener('click', () => closeSheet());
document.querySelectorAll('#dock button').forEach(b => b.onclick = () => { if (ui.sheet === b.dataset.sheet) closeSheet(); else openSheet(b.dataset.sheet); });
// drag the sheet down by its header to close it (phones)
(() => {
  const head = $('#sheetHead'); let y0 = null, dy = 0, pid = null;
  head.addEventListener('pointerdown', e => { if (isWide() || e.target.closest('button')) return; y0 = e.clientY; dy = 0; pid = e.pointerId; head.setPointerCapture(pid); sheetEl.classList.add('dragging'); });
  head.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sheetEl.style.transform = `translateY(${dy}px)`; });
  const end = () => { if (y0 === null) return; y0 = null; sheetEl.classList.remove('dragging'); sheetEl.style.transform = ''; if (dy > 80) closeSheet(); };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
})();
function setSheetHTML(key, html) {
  if (key === ui.sheetKey) return;
  const st = sheetBody.scrollTop; ui.sheetKey = key; sheetBody.innerHTML = html; sheetBody.scrollTop = st;
}
function renderSheet(force) {
  const n = ui.sheet; if (!n) return;
  if (force) ui.sheetKey = '';
  if (n.startsWith('st:')) renderStation(n.slice(3));
  else if (n === 'upgrades') renderUpgrades();
  else if (n === 'crew') renderCrew();
  else if (n === 'tasks') renderTasks();
  else if (n === 'gems') renderGems();
  else if (n === 'reset') renderReset();
  else if (n === 'more') renderMore();
}

// ---------- station sheet ----------
const AUTO_TITLE2 = { shaft: 'Foreman', lift: 'Lift operator', cart: 'Cart driver', ref: 'Smelter' };
const AUTO_SUB = { shaft: 'Keeps the shaft digging without your taps, also while you are away.', lift: 'Runs the lift on its own, also while you are away.', cart: 'Drives the cart on its own, also while you are away.', ref: 'Keeps the furnace burning without your taps.' };
function buildStationDOM(id, built) {
  const type = stationType(id);
  if (!built) {
    sheetBody.innerHTML = `<p>The refinery smelts ore into bars that sell for <b>x${fmt(E.barV)}</b>. Ore that the furnace can't take sells raw at the market, so nothing is ever lost.</p>
      <button class="bigbuy" data-f="buy"><span><span class="l1">Build the refinery</span><br><span class="l2">Bars sell for x${fmt(E.barV)}</span></span><span class="c" data-f="bc"></span></button>
      <p class="note">After it is built, hire a smelter so it runs on its own, and level it up to smelt more ore per second.</p>`;
    ui.stF = { buy: sheetBody.querySelector('[data-f=buy]'), bc: sheetBody.querySelector('[data-f=bc]') };
    ui.stF.buy.onclick = () => buildRefinery();
    return;
  }
  sheetBody.innerHTML = `<div class="stats3"><div><b data-f="s1"></b><span data-f="s1l"></span></div><div><b data-f="s2"></b><span data-f="s2l"></span></div><div><b data-f="s3"></b><span data-f="s3l"></span></div></div>
    <div class="msline"><span data-f="mst"></span><span class="bar"><i data-f="msf"></i></span></div>
    <div class="seg" role="radiogroup" aria-label="Levels per tap">${BUY_MODES.map((m, i) => `<button role="radio" data-bm="${i}">${m === 'max' ? 'Max' : m === 'next' ? 'Next' : 'x' + m}</button>`).join('')}</div>
    <button class="bigbuy" data-f="buy"><span><span class="l1" data-f="b1"></span><br><span class="l2" data-f="b2"></span></span><span class="c" data-f="bc"></span></button>
    <div data-f="tip"></div>
    <h3>Crew</h3><div data-f="crew"></div>`;
  const F = {}; sheetBody.querySelectorAll('[data-f]').forEach(el => F[el.dataset.f] = el); ui.stF = F; ui.stCrewKey = ''; ui.stDeltaKey = '';
  sheetBody.querySelectorAll('[data-bm]').forEach(b => b.onclick = () => { S.buyMode = +b.dataset.bm; SFX.click(); renderStation(id); updateUI(true); });
  const doBuy = () => { const p = priceFor(type, stationK(id)); if (S.cash < p.cost) { holdEnd(); SFX.deny(); return; } buy(type, stationK(id)); vibrate(8); };
  F.buy.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); holdStart(doBuy); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => F.buy.addEventListener(ev, holdEnd));
  F.buy.addEventListener('click', e => { if (e.detail === 0) doBuy(); });
  F.crew.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.a === 'auto') automate(id); else if (b.dataset.a === 'mgr') hireManager(id); else if (b.dataset.a === 'abil') useAbility(id); else if (b.dataset.a === 'sup') openSheet('crew');
    ui.stCrewKey = ''; renderStation(id);
  });
}
let holdT = null, holdN = 0;
function holdStart(fn) { holdEnd(); holdN = 0; fn(); holdT = setTimeout(function rep() { fn(); holdN++; if (holdT) holdT = setTimeout(rep, Math.max(55, 170 - holdN * 14)); }, 430); }
function holdEnd() { if (holdT) clearTimeout(holdT); holdT = null; }
function buyDelta(type, k, n) {
  const st = ecoState(true);
  if (type === 'shaft') { st.lv = S.lv.slice(); st.lv[k] += n; return { v: econ(st).prodAll[k] - E.prodAll[k], w: 'output' }; }
  if (type === 'lift') { st.lift += n; return { v: econ(st).liftR - E.liftR, w: 'lift rate' }; }
  if (type === 'cart') { st.cart += n; return { v: econ(st).cartR - E.cartR, w: 'cart rate' }; }
  st.ref += n; return { v: econ(st).refRate - E.refRate, w: 'smelting' };
}
function renderStation(id) {
  const type = stationType(id), k = stationK(id), built = type !== 'ref' || S.refLv > 0;
  if (type === 'shaft' && k >= S.un) { closeSheet(); return; }
  const bk = id + '|' + built;
  if (ui.stBuilt !== bk) { ui.stBuilt = bk; buildStationDOM(id, built); }
  const F = ui.stF;
  if (!built) { setText(F.bc, 'stbc', money(REF.build)); F.buy.disabled = S.cash < REF.build; return; }
  const auto = isAuto(id), slow = slowStation();
  let s1, s1l, s2, s2l, s3, s3l, L, list = STATION_MS, msWord = 'capacity';
  if (type === 'shaft') {
    L = S.lv[k]; list = SHAFT_MS; msWord = 'output';
    s1 = money(E.prodAll[k]) + '/s'; s1l = auto ? 'output' : 'while you tap'; s2 = xfmt(E.prodAll[k] / Math.max(1e-300, MINES[k].prod * L)); s2l = 'multiplier'; s3 = money(S.stash[k]); s3l = 'in the crate';
  } else if (type === 'lift') { L = S.liftLv; s1 = money(E.liftCap); s1l = 'per trip'; s2 = money(E.liftR) + '/s'; s2l = 'it can carry'; s3 = money(E.mineAll) + '/s'; s3l = 'mines dig'; }
  else if (type === 'cart') { L = S.cartLv; s1 = money(E.cartCap); s1l = 'per trip'; s2 = money(E.cartR) + '/s'; s2l = 'it can sell'; s3 = money(S.bin); s3l = 'in the bin'; }
  else { L = S.refLv; msWord = 'smelting'; s1 = money(E.refRate) + '/s'; s1l = 'it can smelt'; s2 = xfmt(E.barV); s2l = 'bar value'; s3 = money(S.refQ); s3l = 'waiting'; }
  setText(F.s1, 'st1', s1); setText(F.s1l, 'st1l', s1l); setText(F.s2, 'st2', s2); setText(F.s2l, 'st2l', s2l); setText(F.s3, 'st3', s3); setText(F.s3l, 'st3l', s3l);
  const nx = nextMs(L, list);
  if (nx) { const prev = [0].concat(list.map(e => e[0])).filter(m => m <= L).pop(); setText(F.mst, 'stms', `Next milestone: x${nx[1]} ${msWord} at Lv ${nx[0]}`); F.msf.style.width = ((L - prev) / (nx[0] - prev) * 100).toFixed(1) + '%'; }
  else { setText(F.mst, 'stms', 'Every milestone reached'); F.msf.style.width = '100%'; }
  sheetBody.querySelectorAll('[data-bm]').forEach(b => b.setAttribute('aria-checked', +b.dataset.bm === S.buyMode ? 'true' : 'false'));
  const p = priceFor(type, k);
  setText(F.b1, 'stb1', `Level ${L} → ${L + p.n}`); setText(F.bc, 'stbc', money(p.cost)); F.buy.disabled = S.cash < p.cost;
  const dk = id + '|' + L + '|' + p.n + '|' + Math.floor(clock);
  if (dk !== ui.stDeltaKey) { ui.stDeltaKey = dk; const d = buyDelta(type, k, p.n); setText(F.b2, 'stb2', `+${money(Math.max(0, d.v))}/s ${d.w}` + (msCount(L + p.n, list) > msCount(L, list) ? ', milestone!' : '')); }
  // tip: manual work, or the slowest step
  let tip = '', warn = false;
  if (!auto) { tip = type === 'shaft' ? `This shaft only digs for ${SHIFT} seconds after each tap. ${AUTO_TITLE2[type]}s keep it going.` : type === 'lift' ? 'The lift only moves when you tap it. A lift operator runs it for you.' : type === 'cart' ? 'The cart only drives when you tap it. A cart driver runs it for you.' : 'The furnace only burns for a while after each tap. A smelter keeps it going.'; warn = true; }
  else if (slow === id) { tip = `${stationName(id)} is your slowest step: it moves ${money(type === 'lift' ? E.liftR : E.cartR)}/s while the mines dig ${money(E.mine)}/s. Levels here raise your income straight away.`; warn = true; }
  else if (type === 'shaft' && slow) tip = `The ${stationName(slow).toLowerCase()} is the slowest step right now, so extra ore waits in the crates until you level it up.`;
  else if (type === 'ref') tip = `It takes up to ${money(refCap())} of ore at a time. Ore it can't take sells raw.`;
  setText(F.tip, 'sttip', ''); if (F.tip.dataset.t !== tip + warn) { F.tip.dataset.t = tip + warn; F.tip.innerHTML = tip ? `<div class="tip ${warn ? 'warn' : ''}">${esc(tip)}</div>` : ''; }
  // crew rows
  const t = now(), m = MANAGERS.find(x => x.id === id), ab = abilityOf(id), sup = SUPERS.find(x => x.id === SUPER_OF(id));
  const abState = !S.mgr.has(id) && !S.sup.has(SUPER_OF(id)) ? '' : (S.act[id] || 0) > t ? 'a' + Math.ceil((S.act[id] - t) / 1000) : (S.cd[id] || 0) > t ? 'c' + Math.ceil((S.cd[id] - t) / 1000) : 'r';
  const ck = [auto, S.mgr.has(id), S.sup.has(SUPER_OF(id)), abState, S.cash >= autoCost(autoKey(id)), m && S.cash >= m.cost, activeSamples() >= (sup ? sup.cost : 0)].join('|');
  if (ck !== ui.stCrewKey) {
    ui.stCrewKey = ck;
    const look = type === 'shaft' ? 'foreman' : type;
    const ac = autoCost(autoKey(id));
    let html = row(`<img class="portrait" alt="" src="${portrait(look)}">`, AUTO_TITLE2[type], AUTO_SUB[type],
      auto ? `<button class="buy sm" disabled><span class="c">Hired</span></button>` : `<button class="buy sm" data-a="auto" ${S.cash >= ac ? '' : 'disabled'}><span class="n">Hire</span><span class="c">${money(ac)}</span></button>`, auto ? 'owned' : '');
    if (m) {
      let btn;
      if (!S.mgr.has(id)) btn = `<button class="buy sm" data-a="mgr" ${S.cash >= m.cost ? '' : 'disabled'}><span class="n">Hire</span><span class="c">${money(m.cost)}</span></button>`;
      else { const al = abilityLabel(id); btn = `<button class="buy sm abil" data-a="abil" ${al.dis ? 'disabled' : ''}><span class="c">${esc(al.dis ? al.t : 'Use ' + ab.name)}</span></button>`; }
      html += row(`<img class="portrait" alt="" src="${portrait('manager', TOON_KEYS[(MANAGERS.indexOf(m) + 1) % 4])}">`, `Manager ${esc(m.name)}`, `x${fmt((2 + labLv(S.lab, 'mgr')) * (pmod().mgr || 1))} for this station. ${esc(ab.name)}: x${ab.mult} for ${ab.dur}s, every ${ab.cd / 60} min. Leaves at a reset.`, btn, S.mgr.has(id) ? 'owned' : '');
    }
    if (sup) {
      const own = S.sup.has(sup.id);
      html += row(`<img class="portrait gold" alt="" src="${portrait('super', TOON_KEYS[SUPERS.indexOf(sup) % 4])}">`, `Super manager ${esc(sup.name)}`, own ? `Hired for good: runs this station after every reset, x${SUPER_MULT}, and uses ${esc(ab.name)} by itself.` : `Paid with ${fmt(sup.cost)} core samples. Stays through every reset, x${SUPER_MULT}.`,
        own ? `<button class="buy sm" disabled><span class="c">Hired</span></button>` : `<button class="buy sm smp" data-a="sup"><span class="c">${S.runs > 0 || S.earned > 0 ? 'See Crew' : 'After a reset'}</span></button>`, own ? 'owned' : '');
    }
    F.crew.innerHTML = html;
  }
}

// ---------- upgrades ----------
function renderUpgrades() {
  const list = UPGRADES.filter(u => !S.bought.has(u.id)), avail = list.filter(upgradeAvailable).slice(0, 16);
  const affordable = avail.filter(u => u.cost <= S.cash).length;
  const key = 'u' + S.bought.size + '|' + avail.map(u => u.cost <= S.cash ? 1 : 0).join('');
  setSheetHTML(key, `<p class="note">Each upgrade is bought once and lasts until you reset. ${S.bought.size} of ${UPGRADES.length} bought.</p>` +
    `<button class="mbtn primary wide" data-act="buyall" ${affordable ? '' : 'disabled'}>Buy all ${affordable || ''} you can afford</button>` +
    avail.map(u => row(upIcon(u), esc(u.name), upgradeEffect(u), `<button class="buy sm" data-up="${u.id}" ${u.cost <= S.cash ? '' : 'disabled'}><span class="c">${money(u.cost)}</span></button>`)).join('') +
    (list.length > avail.length ? `<p class="note">Upgrades for mines and buildings you haven't opened yet stay hidden.</p>` : ''));
}
const upIcons = {};
function upIcon(u) {
  const key = u.kind + (u.k || 0); if (upIcons[key]) return upIcons[key];
  const c = u.kind === 'mine' ? iconShaft(u.k) : u.kind === 'lift' ? iconLift() : u.kind === 'cart' ? iconCart() : u.kind === 'ref' ? iconRef() : iconCanvas(x => { x.fillStyle = u.kind === 'walk' ? '#3A86E2' : '#E0A81C'; rrect(x, 0, 0, 24, 24, 5); x.fill(); x.fillStyle = '#fff'; x.beginPath(); if (u.kind === 'walk') { x.moveTo(5, 12); x.lineTo(13, 6); x.lineTo(13, 10); x.lineTo(19, 10); x.lineTo(19, 14); x.lineTo(13, 14); x.lineTo(13, 18); } else { x.moveTo(12, 4); x.lineTo(19, 12); x.lineTo(15, 12); x.lineTo(15, 20); x.lineTo(9, 20); x.lineTo(9, 12); x.lineTo(5, 12); } x.closePath(); x.fill(); }, 40);
  c.className = 'portrait'; return (upIcons[key] = `<img class="portrait" alt="" src="${c.toDataURL()}">`);
}

// ---------- crew ----------
function renderCrew() {
  const t = now(), a = activeSamples();
  const key = 'c' + [...S.mgr].join() + [...S.sup].join() + [...S.auto].join() + '|' + MANAGERS.map(m => (m.cost <= S.cash ? 1 : 0) + (abilityReady(m.id) ? 2 : 0)).join('') + '|' + SUPERS.map(m => m.cost <= a ? 1 : 0).join('') + Math.floor(t / 1000);
  const where = m => m.kind === 'mine' ? `${MINES[m.k].name} shaft` : m.kind === 'lift' ? 'Lift' : m.kind === 'cart' ? 'Cart' : 'Refinery';
  const open = m => (m.kind !== 'mine' || m.k < S.un) && (m.kind !== 'ref' || S.refLv > 0);
  setSheetHTML(key, `<p class="note">A manager runs their station, multiplies it for this run and has an ability. Tap a crew circle in the mine when its bolt glows.</p>` +
    MANAGERS.map(m => {
      const ab = abilityOf(m.id), sub = `${where(m)}. x${fmt((2 + labLv(S.lab, 'mgr')) * (pmod().mgr || 1))}, and ${ab.name} gives x${ab.mult} for ${ab.dur}s every ${ab.cd / 60} min.`;
      let btn;
      if (!open(m)) btn = `<button class="buy sm" disabled><span class="c">Locked</span></button>`;
      else if (!S.mgr.has(m.id)) btn = `<button class="buy sm" data-mgr="${m.id}" ${m.cost <= S.cash ? '' : 'disabled'}><span class="n">Hire</span><span class="c">${money(m.cost)}</span></button>`;
      else { const al = abilityLabel(m.id); btn = `<button class="buy sm abil" data-abil="${m.id}" ${al.dis ? 'disabled' : ''}><span class="c">${esc(al.dis ? al.t : 'Use ' + ab.name)}</span></button>`; }
      return row(`<img class="portrait" alt="" src="${portrait('manager', TOON_KEYS[(MANAGERS.indexOf(m) + 1) % 4])}">`, esc(m.name), sub, btn, S.mgr.has(m.id) ? 'owned' : '');
    }).join('') +
    `<h3>Super managers</h3><p class="note">Paid with core samples, and they never leave: they run their station by themselves after every reset, give x${SUPER_MULT} and use their ability on their own. Spending samples lowers your sample bonus.</p>` +
    `<div class="pbox"><div class="rs">${fmt(a)} active core samples</div></div>` +
    SUPERS.map(m => {
      const owned = S.sup.has(m.id), btn = owned ? `<button class="buy sm" disabled><span class="c">Hired</span></button>` : smpBtn(`data-sup="${m.id}"`, m.cost, 'Hire');
      return row(`<img class="portrait gold" alt="" src="${portrait('super', TOON_KEYS[SUPERS.indexOf(m) % 4])}">`, esc(m.name), `${where(m)}: runs itself, x${SUPER_MULT}, ${abilityOf(m.kind === 'mine' ? 'g0' : m.kind === 'lift' ? 'gL' : m.kind === 'cart' ? 'gC' : 'gR').name} on its own.`, btn, owned ? 'owned' : '');
    }).join(''));
}

// ---------- gems ----------
function renderGems() {
  const key = 'g' + JSON.stringify(S.gems);
  const setL = gemSet(S.gems), total = GEMS.reduce((a, g) => a + (S.gems[g.id] || 0), 0);
  setSheetHTML(key, `<div class="pbox"><div class="big">${fmt(total)} gems</div><div class="rs">Full sets: ${setL}, giving ${xfmt(1 + 0.25 * setL)} on everything. A set needs every gem at the same level.</div></div>` +
    `<p class="note">Gems drop from geodes, cave-ins, rare veins, contracts and daily missions. They stay through resets and expeditions. Turn ${CRAFT_N} of one gem into the next one in the row.</p><div class="gems">` +
    GEMS.map((g, i) => {
      const n = S.gems[g.id] || 0, l = gemLevel(n), nx = GEM_STEPS[l], nxt = GEMS[i + 1];
      if (!gemIcons[g.id + (n ? 1 : 0)]) gemIcons[g.id + (n ? 1 : 0)] = gemIcon(g, n);
      return `<div class="gemc ${n ? '' : 'none'}"><img alt="" src="${gemIcons[g.id + (n ? 1 : 0)]}"><b>${g.name}</b><span class="lvl">Lv ${l}</span><span class="rs">${n} owned${nx ? `, next level at ${nx}` : ''}</span><span class="rs">${l ? esc(gemText(g, l)) : esc(g.text + ' +' + Math.round(g.per * 100) + '% per level')}</span>` +
        (nxt ? `<button class="craft" data-craft="${g.id}" ${n >= CRAFT_N ? '' : 'disabled'}>Craft ${CRAFT_N} into 1 ${esc(nxt.name)}</button>` : '') + `</div>`;
    }).join('') + `</div>`);
}

// ---------- reset: samples, research, planets ----------
function renderReset() {
  const pg = ui.sheetPage || 'reset';
  const c = claimable(), a = activeSamples(), eff = sampleEff(S.lab), yl = sampleYield(S.lab, S.frag, S.gems);
  const fr = fragsFor(S.earned), pl = planet(), np = PLANETS[(S.planet + 1) % PLANETS.length];
  const tabs = `<div class="tabs2" role="tablist">${[['reset', 'Reset'], ['research', 'Research'], ['planets', 'Planets']].map(([id, lb]) => `<button role="tab" data-r2="${id}" aria-selected="${pg === id}">${lb}${id === 'planets' && fr >= Math.max(EXP_MIN, S.frag) ? '<span class="dot"></span>' : ''}</button>`).join('')}</div>`;
  let key, html;
  if (pg === 'reset') {
    const nextLife = lifeForSamples((S.earned + c + 1) / yl);
    key = 'p' + c + '|' + a + '|' + Math.floor(lifeAll() / Math.max(1, nextLife) * 50);
    html = `<div class="pbox"><div class="big">${fmt(a)} core samples</div><div class="rs">Each active sample adds ${(eff * 100).toFixed(2)}% to everything: ${xfmt(1 + eff * a)} now.</div></div>` +
      `<p>A reset sends your crew back to the surface. Cash, levels, mines, upgrades and managers start over. Samples, research, super managers, gems, achievements and fragments stay.</p>` +
      `<p>Earnings on this planet: <b>${money(lifeAll())}</b>. A reset now gives <b>+${fmt(c)}</b> samples (+${fmt(c * eff * 100)}% output). The next sample comes at ${money(nextLife)}.</p>` +
      `<button class="mbtn danger wide" data-act="prestige" ${c >= 1 ? '' : 'disabled'}>Reset for +${fmt(c)} samples</button>` +
      `<p class="note">A good time to reset: when the samples you'd get are at least half of what you have. Spend samples in Research and on super managers in Crew.</p>`;
  } else if (pg === 'research') {
    const brkList = BREAK.filter(b => !S.brk.has(b.id)).slice(0, 8);
    key = 'r' + a + '|' + JSON.stringify(S.lab) + [...S.brk].join() + '|' + S.ledgerOn;
    html = `<div class="pbox"><div class="rs">${fmt(a)} active core samples to spend</div></div>` +
      `<h3>Breakthroughs</h3><p class="note">One-off research paid with active samples. It lasts forever. ${S.brk.size} of ${BREAK.length} done.</p>` +
      brkList.map(b => row('', esc(b.name), b.kind === 'mine' ? `${MINES[b.k].name} x${b.mult}` : b.kind === 'all' ? `All mines x${b.mult}` : b.kind === 'lift' ? `Lift carries x${b.mult}` : b.kind === 'cart' ? `Cart carries x${b.mult}` : b.kind === 'ref' ? `Bars x${b.mult} value` : b.kind === 'tap' ? `Taps x${b.mult}` : `Offline earnings x${b.mult}`, smpBtn(`data-brk="${b.id}"`, b.cost))).join('') +
      `<h3>Sample Lab</h3><p class="note">Research with levels. It lasts through resets and expeditions.</p>` +
      LAB.map(n => {
        const l = labLv(S.lab, n.id), [now1, nxt] = labText(n.id, l), maxed = l >= n.max, cost = maxed ? 0 : labCost(n, l);
        const btn = maxed ? `<button class="buy sm" disabled><span class="c">Max</span></button>` : smpBtn(`data-lab="${n.id}"`, cost, 'Research');
        const tog = n.id === 'ledger' && l > 0 ? ` <button class="tog" data-act="ledger">${S.ledgerOn ? 'On' : 'Off'}</button>` : '';
        return row('', `${esc(n.name)} <span class="lvl">Lv ${l}/${n.max}</span>${tog}`, maxed ? `${esc(now1)}. Fully researched.` : `Now: ${esc(now1)}. Next: ${esc(nxt)}.`, btn);
      }).join('');
  } else {
    key = 'x' + fr + '|' + S.frag + '|' + S.planet + '|' + S.exps;
    html = planetMap() +
      `<div class="pbox"><div class="rt">You are on ${esc(pl.name)}</div><div class="rs">${esc(pl.text)}</div>` +
      `<div class="rs" style="margin-top:6px">${fmt(S.frag)} star fragments: ${xfmt(E.fragM)} on everything, ${xfmt(1 + FRAG_YIELD * S.frag)} core samples.</div></div>` +
      `<p>An expedition flies your company to <b>${esc(np.name)}</b>: ${esc(np.text)} It resets this run and your core samples. Research, super managers, gems, achievements and fragments stay.</p>` +
      (fr >= EXP_MIN ? `<p>Launching now gives <b>+${fr} star fragments</b>. ${fr >= Math.max(EXP_MIN, S.frag) ? 'That at least doubles your fragments, so now is a good time.' : `The next fragment comes at ${fmt(earnedForFrags(fr + 1))} earned samples.`}</p>`
        : `<p class="note">Expeditions open once you have earned ${fmt(FRAG_CFG.min)} core samples on this planet (${fmt(S.earned)} so far).</p>`) +
      `<button class="mbtn danger wide" data-act="expedition" ${fr >= EXP_MIN ? '' : 'disabled'}>Launch expedition (+${fr} fragments)</button>`;
  }
  setSheetHTML(pg + key, tabs + html);
}
// the five planets on a little star map: where you are, where you've been and where the next expedition goes
function planetMap() {
  const n = PLANETS.length, cur = S.planet % n, loops = Math.floor(S.planet / n), w = 360, h = 170;
  const pos = PLANETS.map((_, i) => [40 + i * (w - 80) / (n - 1), 112 - Math.sin(i / (n - 1) * Math.PI) * 58]);
  const col = ['#5EA8E8', '#D9663A', '#9AD8F0', '#4FC07E', '#8A5AD8'];
  let s = `<svg class="planetmap" viewBox="0 0 ${w} ${h}" role="img" aria-label="Planet map. You are on ${esc(planet().name)}.">`;
  for (let i = 0; i < 40; i++) s += `<circle cx="${(hash(i, 7) * w).toFixed(1)}" cy="${(hash(i, 9) * h).toFixed(1)}" r="${(0.5 + hash(i, 3) * 1.1).toFixed(2)}" fill="#fff" opacity="${(0.3 + hash(i, 5) * 0.6).toFixed(2)}"/>`;
  for (let i = 0; i < n - 1; i++) { const [x1, y1] = pos[i], [x2, y2] = pos[i + 1], done = i < cur || loops > 0; s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${done ? '#FFC93C' : '#6B5C80'}" stroke-width="2.5" ${done ? '' : 'stroke-dasharray="5 5"'}/>`; }
  PLANETS.forEach((p, i) => {
    const [x, y] = pos[i], here = i === cur, seen = i <= cur || loops > 0, r = here ? 17 : 13;
    if (here) s += `<circle cx="${x}" cy="${y}" r="${r + 7}" fill="${col[i]}" opacity=".25"/>`;
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${col[i]}" opacity="${seen ? 1 : 0.45}"/><ellipse cx="${x - r * 0.3}" cy="${y - r * 0.35}" rx="${r * 0.35}" ry="${r * 0.2}" fill="#fff" opacity=".35"/>`;
    s += `<text x="${x}" y="${y + r + 15}" text-anchor="middle" font-family="Fredoka Strata, sans-serif" font-size="12" font-weight="600" fill="${here ? '#FFC93C' : '#E8D4B0'}">${esc(p.name)}</text>`;
    if (here) s += `<text x="${x}" y="${y - r - 8}" text-anchor="middle" font-family="Fredoka Strata, sans-serif" font-size="10.5" font-weight="700" fill="#fff">You are here</text>`;
  });
  return s + '</svg>';
}

// ---------- tasks: contracts and daily missions ----------
function renderTasks() {
  const t = now();
  const ck = S.contracts.map(c => c.id + Math.floor(contractProg(c) / c.target * 20) + Math.floor((c.end - t) / 1000)).join('|') + (S.contracts.length ? '' : Math.floor(S.nextContract));
  const dm = dailyState(), mk = dm ? dm.list.map(m => m.id + (m.claimed ? 'c' : '') + Math.floor(missionProg(m) / m.target * 20)).join('|') + dm.streak + dm.chest : 'x';
  let html = `<h3>Contracts</h3>`;
  if (!S.contracts.length) html += `<div class="contract empty">${S.tut >= TUT_DONE || S.runs > 0 ? `New contracts arrive at the office board every minute or two. Next in about ${fmtTime(Math.max(1, S.nextContract))}.` : 'Contracts start once the tutorial is done.'}</div>`;
  else html += S.contracts.map(c => { const p = clamp(contractProg(c) / c.target, 0, 1); return `<div class="contract"><div class="ct"><b>${esc(c.text)}</b><span class="rw rw-${c.reward.t}">${esc(rewardText(c.reward))}</span></div><div class="cb"><span class="bar"><i style="width:${(p * 100).toFixed(0)}%"></i></span><span class="tl">${fmtTime((c.end - t) / 1000)}</span><button class="x" data-rr="${c.id}" aria-label="Drop this contract">Drop</button></div></div>`; }).join('');
  html += `<h3>Daily missions</h3>`;
  if (!dm) html += `<div class="contract empty mission">Daily missions open after the tutorial, once you have earned ${money(MISSION_MIN)}.</div>`;
  else {
    html += `<p class="note">Three new missions every day at midnight. Finish all three to open the daily chest and grow your streak.</p>` +
      dm.list.map(m => { const pr = missionProg(m), p = clamp(pr / m.target, 0, 1), ok = pr >= m.target; return `<div class="contract mission ${ok ? 'ok' : ''}"><div class="ct"><b>${esc(missionText(m))}</b><span class="rw rw-${m.reward.t}">${esc(rewardText(m.reward))}</span></div><div class="cb"><span class="bar"><i style="width:${(p * 100).toFixed(0)}%"></i></span><span class="tl">${fmt(Math.min(pr, m.target))} / ${fmt(m.target)}</span>${m.claimed ? '<span class="tl">Claimed</span>' : ok ? `<button class="claim" data-claim="${m.id}">Claim</button>` : ''}</div></div>`; }).join('') +
      `<h3>Streak: ${dm.streak} day${dm.streak === 1 ? '' : 's'}</h3><div class="streak">${[1, 2, 3, 4, 5, 6, 7].map(d => `<i class="${d <= dm.streakShown ? 'on' : ''} ${d === dm.streakShown + (dm.chest ? 0 : 1) ? 'today' : ''}">${d}</i>`).join('')}</div>` +
      `<button class="mbtn gold wide" data-act="chest" ${dm.list.every(m => m.claimed) && !dm.chest ? '' : 'disabled'}>${dm.chest ? 'Chest opened today' : `Open the daily chest: ${chestText(dm)}`}</button>`;
  }
  setSheetHTML(ck + '#' + mk, html);
}

// ---------- more: menu and its pages ----------
function renderMore() {
  const pg = ui.sheetPage;
  if (!pg) {
    const items = [['howto', '📖', '#FFE9A8', 'How to play', 'Every system in a few lines'], ['stats', '📊', '#D9ECFF', 'Stats', 'Multipliers, per-mine numbers and records'], ['ach', '🏆', '#FFE1C2', 'Achievements', `${S.ach.size} of ${ACH.length} unlocked`],
      ['settings', '⚙️', '#E3E7EC', 'Settings', 'Sound, vibration, numbers, effects, tutorial'], ['backup', '💾', '#DDF5E6', 'Backup and restore', 'Save your mine to a file, or load one'], ['about', 'ℹ️', '#EFE3FF', 'About Strata', `Version ${APP_VERSION}, credits`]];
    setSheetHTML('menu' + S.ach.size + (app.waiting ? 'u' : '') + (app.installEvt ? 'i' : ''),
      (app.waiting ? `<button class="mbtn primary wide" data-act="update">A new version is ready: update now</button>` : '') +
      (app.installEvt && !isStandalone() ? `<button class="mbtn primary wide" data-act="install">Install Strata as an app</button>` : '') +
      `<div class="menu">${items.map(([id, ic, bg, t, s]) => `<button data-page="${id}"><span class="mi" style="background:${bg}">${ic}</span><span><span class="mt">${t}</span><br><span class="ms2">${s}</span></span><span class="chev">›</span></button>`).join('')}</div>`);
    return;
  }
  if (pg === 'stats') return renderStats();
  if (pg === 'ach') return setSheetHTML('ach' + S.ach.size, `<p class="note">Each achievement adds 2% to all output. ${S.ach.size} of ${ACH.length} unlocked: ${xfmt(E.achM)}.</p><div class="ach">` + ACH.map(a => `<div class="achi ${S.ach.has(a.id) ? 'got' : ''}"><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></div>`).join('') + `</div>`);
  if (pg === 'howto') return setSheetHTML('howto', howToHTML());
  if (pg === 'settings') return renderSettings();
  if (pg === 'backup') return setSheetHTML('backup' + (cloud ? 1 : 0), `<p>${cloud ? 'Progress saves to your Claude account, so it follows you between devices.' : PWA_BUILD ? 'Progress saves on this device every 10 seconds. Clearing the browser\'s site data also clears the game, so keep a backup file.' : storageOk ? 'Progress saves in this browser every 10 seconds.' : 'Saving is not available here, so keep a backup.'}</p>` +
    `<button class="mbtn primary wide" data-act="backupfile">Save a backup file</button>` + (PWA_BUILD ? `<button class="mbtn wide" data-act="restorefile">Load a backup file</button>` : '') +
    `<h3>Save code</h3><p class="note">A save code is the same backup as text. Copy it to move your mine between the app and the claude.ai version.</p>` +
    `<button class="mbtn wide" data-act="export">Copy save code</button><button class="mbtn wide" data-act="import">Paste a save code</button>` +
    `<h3>Start over</h3><button class="mbtn danger wide" data-act="wipe">Reset everything</button>`);
  if (pg === 'about') return setSheetHTML('about', `<p><b>Strata ${APP_VERSION}</b>. A cartoon idle mining game with no ads and no purchases.</p>` +
    `<p class="note">Played ${fmtTime(S.play)}, ${fmt(S.taps)} taps, ${fmt(S.geodes)} geodes, ${S.runs} reset${S.runs === 1 ? '' : 's'}.</p>` +
    `<h3>Credits</h3><p class="note">Characters: Toon Characters 1 by Kenney (kenney.nl), CC0. Scenery: Background Elements Redux by Kenney, CC0. Sounds: Interface Sounds, RPG Sounds and Music Jingles by Kenney, CC0. Font: Fredoka by Milena Brandão and Hafontia, SIL Open Font License 1.1.</p>` +
    (PWA_BUILD ? `<p class="note">Source and updates: github.com/Anjo1111/strata</p>` : ''));
}
function renderStats() {
  const key = 'b' + S.bought.size + S.mgr.size + S.lv.join() + activeSamples() + S.ach.size + S.frag + (S.rushEnd > now()) + Object.keys(E.act || {}).join() + Math.floor(now() / 2000);
  const minL = S.un >= NM ? Math.min(...S.lv) : 0, nx = nextMs(minL, ALL_MS), pl = planet();
  const glob = [
    ['Core samples', xfmt(E.sampM), `${fmt(activeSamples())} active, +${(sampleEff(S.lab) * 100).toFixed(2)}% each`],
    ['Star fragments', xfmt(E.fragM), `${fmt(S.frag)} fragments, +${Math.round(FRAG_EFF * 100)}% each`],
    ['Achievements', xfmt(E.achM), `${S.ach.size} of ${ACH.length}, +2% each`],
    ['Gem sets', xfmt(E.gemS * E.gemM), `${E.setL} full sets, Amethyst on all mines`],
    ['Breakthroughs', xfmt(E.btA), `${S.brk.size} of ${BREAK.length}, all-mines part`],
    ['Rich veins (Lab)', xfmt(E.rich), 'All mines'],
    ['All-mines upgrades', xfmt(E.upA), 'From Upgrades'],
    ['All shafts milestones', xfmt(E.allMs), S.un < NM ? 'Opens once all eight mines are open' : nx ? `Next: all shafts Lv ${nx[0]} for x${nx[1]} (lowest is Lv ${minL})` : 'All reached'],
    ['Crew walk speed', xfmt(E.walk), 'Upgrades, Lab and planet'],
    ['Refinery bar value', xfmt(E.barV), 'Base x2, upgrades, breakthroughs, Jade'],
    ['Planet ' + pl.name, '', pl.text],
    ['Rush', S.rushEnd > now() ? xfmt(S.rushMult) : 'x1', S.rushEnd > now() ? `${fmtTime((S.rushEnd - now()) / 1000)} left` : 'Geodes and contracts'],
    ['Lift', xfmt(E.upL * E.mgL * E.smL * E.btL * E.hyd * (pl.mod.lift || 1)), 'Upgrades, managers, breakthroughs, Lab, planet'],
    ['Cart', xfmt(E.upC * E.mgC * E.smC * E.btC * E.hyd * (pl.mod.cart || 1)), 'Upgrades, managers, breakthroughs, Lab, planet'],
  ];
  const rec = [
    ['Time played', fmtTime(S.play)], ['All-time earnings', money(S.allTime)], ['Best income', money(S.stats.best) + '/s'],
    ['Resets', fmt(S.runs)], ['Expeditions', fmt(S.exps)], ['Most samples held', fmt(Math.max(S.earned, S.stats.maxEarned || 0))],
    ['Fastest Mythril', S.stats.fastMythril ? fmtTime(S.stats.fastMythril) : '-'], ['Taps', fmt(S.taps)], ['Best combo', fmt(S.stats.combo)],
    ['Geodes', fmt(S.geodes)], ['Contracts done', fmt(S.stats.contracts)], ['Daily missions', fmt(S.stats.missions || 0)], ['Longest streak', fmt(S.stats.streak || 0) + ' days'], ['Events', fmt(S.stats.events)], ['Gems found', fmt(S.stats.gems)], ['Gems crafted', fmt(S.stats.crafted || 0)], ['Abilities used', fmt(S.stats.abil)], ['Hurries', fmt(S.stats.hurry)],
  ];
  setSheetHTML(key, `<p class="note">Everything that multiplies your income, and your records.</p>` +
    `<table class="tbl"><tbody>${glob.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td><td class="dim">${esc(r[2])}</td></tr>`).join('')}</tbody></table>` +
    `<h3>Per mine</h3><div class="scroll"><table class="tbl"><thead><tr><th>Mine</th><th class="num">Milestones</th><th class="num">Upgrades</th><th class="num">Crew</th><th class="num">Research</th><th class="num">Total</th></tr></thead><tbody>` +
    MINES.slice(0, S.un).map((m, k) => { const L = S.lv[k]; return `<tr><td>${m.name}</td><td class="num">${xfmt(msMult(L, SHAFT_MS))}</td><td class="num">${xfmt(E.upM[k])}</td><td class="num">${xfmt(E.mgM[k] * E.smM[k])}</td><td class="num">${xfmt(E.btM[k])}</td><td class="num">${L ? xfmt(E.prodAll[k] / (m.prod * L)) : '-'}</td></tr>`; }).join('') +
    `</tbody></table></div>` +
    `<h3>Records</h3><table class="tbl"><tbody>${rec.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td></tr>`).join('')}</tbody></table>`);
}
function switchHTML(id, on, label, sub) { return `<div class="setrow"><div><div class="rt">${label}</div><div class="rs">${sub}</div></div><button class="switch" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-set="${id}"></button></div>`; }
function renderSettings() {
  const st = S.set;
  setSheetHTML('set' + JSON.stringify(st) + S.muted, `<div class="setrow"><div><div class="rt">Sound</div><div class="rs">${S.muted ? 'Muted' : 'Volume ' + Math.round(st.vol * 100) + '%'}</div></div><input type="range" min="0" max="100" step="5" value="${Math.round(st.vol * 100)}" data-set="vol" aria-label="Volume"></div>` +
    switchHTML('mute', !S.muted, 'Sound effects', 'Taps, coins, jingles') +
    switchHTML('vib', st.vib, 'Vibration', 'Short buzzes on Android phones') +
    `<div class="setrow"><div><div class="rt">Big numbers</div><div class="rs">${st.sci ? '1.50e15' : '1.5Qa'}</div></div><div class="seg" style="margin:0;min-width:150px"><button role="radio" data-set="fmt0" aria-checked="${!st.sci}">1.5Qa</button><button role="radio" data-set="fmt1" aria-checked="${st.sci}">1.5e15</button></div></div>` +
    switchHTML('lowfx', st.lowfx, 'Fewer effects', 'Less shaking, fewer particles, no confetti') +
    switchHTML('hints', st.hints, 'Tutorial hints', 'The pointing hand for the first steps') +
    `<button class="mbtn wide" data-act="replaytut">Replay the tutorial hints</button>` +
    (app.installEvt && !isStandalone() ? `<button class="mbtn primary wide" data-act="install">Install Strata as an app</button>` : '') +
    `<p class="note">${isStandalone() ? 'Running as an installed app.' : PWA_BUILD ? 'Running in the browser. Install it to get an icon on your home screen.' : ''}</p>`);
}
function howToHTML() {
  const sec = (t, p) => `<h3>${t}</h3>${p.map(x => `<p>${x}</p>`).join('')}`;
  return `<div class="howto">` +
    sec('The flow', ['Miners dig ore in the shafts and drop it in the crates. The lift carries it up to the bin, and the cart drives it to the market, where it turns into cash.', 'Your income is set by the slowest of the three steps. The slowest station gets a red <b>slow</b> tag on its level button.']) +
    sec('Tapping', ['At the start everything is manual. Tap a shaft to start a shift, tap the lift to send it, tap the cart to drive. Fast taps build a combo.', 'Once a station has crew, tapping it hurries it instead.']) +
    sec('Levels and milestones', ['Tap a level button in the mine to open its upgrades. Hold the green button to buy many levels. The bar under the level shows the way to the next milestone, which multiplies that station.']) +
    sec('Crew and managers', ['The round button next to each level button hires crew: a foreman, lift operator, cart driver or smelter runs the station on its own, also while you are away.', 'Managers multiply their station and have an ability. When the bolt glows, tap the crew circle to use it.']) +
    sec('Refinery', ['The refinery smelts ore into bars worth more than raw ore. Ore it can\'t take sells raw, so it only ever adds.']) +
    sec('Contracts, missions and events', ['Contracts appear at the office board and pay cash, core samples, gems or a boost. Daily missions reset at midnight, and finishing all three opens a chest and grows your streak.', 'Glowing geodes, cave-ins, rare veins, ore booms and investors show up on their own. Tap them.']) +
    sec('Gems', ['Gems give lasting bonuses, and full sets multiply everything. Craft five of one gem into one of the next.']) +
    sec('Resets and research', ['A reset trades this run for core samples. Each active sample adds to all output, and samples buy research, breakthroughs and super managers, who stay forever.']) +
    sec('Expeditions', ['With enough samples earned on a planet, an expedition flies the company to the next planet for star fragments. Each planet has its own rules.']) +
    sec('Away from the game', [`Automated stations keep earning while you are away, for up to ${offlineCap() / 3600} hours. Manual stations only work while you tap them.`]) +
    (PWA_BUILD ? sec('App and backups', ['Install Strata from the Install button or the browser menu to get a home screen icon. New versions arrive by themselves. Keep a backup file now and then.']) : '') +
    `</div>`;
}

// ---------- clicks inside sheets ----------
sheetBody.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (ui.sheet && ui.sheet.startsWith('st:')) return;   // station sheets wire their own buttons
  const d = b.dataset;
  if (d.up) buyUpgrade(d.up);
  else if (d.mgr) hireManager(d.mgr);
  else if (d.abil) useAbility(d.abil);
  else if (d.lab) buyLab(d.lab);
  else if (d.sup) buySuper(d.sup);
  else if (d.brk) buyBreak(d.brk);
  else if (d.rr) rerollContract(d.rr);
  else if (d.claim) claimMission(d.claim);
  else if (d.craft) craftGem(d.craft);
  else if (d.r2) { ui.sheetPage = d.r2; ui.sheetKey = ''; SFX.click(); renderSheet(true); sheetBody.scrollTop = 0; }
  else if (d.page) { SFX.click(); openSheet('more', d.page); }
  else if (d.set) setSetting(d.set);
  else if (d.act === 'ledger') { S.ledgerOn = !S.ledgerOn; renderSheet(true); }
  else if (d.act === 'buyall') buyAllUpgrades();
  else if (d.act === 'chest') openChest();
  else if (d.act === 'update') applyUpdate();
  else if (d.act === 'install') installApp();
  else if (d.act === 'replaytut') { S.set.hints = true; tutorReplay(); closeSheet(); }
  else if (d.act === 'backupfile') { save(true); backupToFile().then(r => toast(r === 'saved' ? `Backup saved: ${backupName()}` : r === 'declined' ? 'No backup file saved' : 'Files can\'t be saved here. Use Copy save code instead.')); }
  else if (d.act === 'restorefile') restoreFromFile(sv => { if (!sv) { toast("That file isn't a Strata backup"); return; } loadBackup(sv); });
  else if (d.act === 'export') exportModal();
  else if (d.act === 'import') importModal();
  else if (d.act === 'wipe') resetModal();
  else if (d.act === 'expedition') { const f = fragsFor(S.earned), np = PLANETS[(S.planet + 1) % PLANETS.length]; openModal(`<h2>Launch an expedition?</h2><p>You fly to <b>${esc(np.name)}</b> and get +${f} star fragments (+${Math.round(f * FRAG_EFF * 100)}% on everything and +${Math.round(f * FRAG_YIELD * 100)}% core samples, forever). Your core samples and this run start over. Research, super managers, gems, achievements and fragments stay.</p><p class="note">${esc(np.text)}</p>`, [{ label: 'Launch', cls: 'danger', fn: expedition }, { label: 'Not yet', cls: 'primary' }]); }
  else if (d.act === 'prestige') openModal(`<h2>Reset for core samples?</h2><p>You get +${fmt(claimable())} core samples (+${fmt(claimable() * sampleEff(S.lab) * 100)}% output, forever). Cash, levels, mines, upgrades and managers start over.${labLv(S.lab, 'union') ? ' Your hired crew stays (Union contract).' : ''}</p>`, [{ label: 'Reset and collect', cls: 'danger', fn: prestige }, { label: 'Keep playing', cls: 'primary' }]);
});
sheetBody.addEventListener('input', e => { const el = e.target; if (el.dataset && el.dataset.set === 'vol') { S.set.vol = +el.value / 100; applySettings(); } });
sheetBody.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.set === 'vol') { SFX.click(); renderSheet(true); save(); } });
