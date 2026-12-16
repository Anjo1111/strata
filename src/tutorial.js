// ---------- tutorial: a spotlight and a pointing hand for the first steps, a short tour, one-time feature cards ----------
const TUT_DONE = 9;
const tutor = { el: $('#tutor'), spot: $('#tutor .spot'), hand: $('#tutor .hand'), bubble: $('#tutor .bubble'), text: $('#tutText'), step: -1, since: 0, tour: -1, scrolled: -1, lastT: performance.now() };
// steps finish by what happened, so doing them in another order still counts
function tutorAdvance() {
  let changed = false;
  for (let guard = 0; guard < 12 && S.tut < TUT_DONE; guard++) {
    const t = S.tut, ok =
      t === 0 ? (S.taps > 0 || isAuto('g0') || S.shift[0] > 0) :
      t === 1 ? (S.cnt.liftT > 0 || isAuto('gL') || S.lift.phase !== 'wait' || S.bin > 0) :
      t === 2 ? (S.cnt.cartT > 0 || isAuto('gC') || S.cart.phase !== 'wait') :
      t === 3 ? isAuto('gC') : t === 4 ? isAuto('gL') : t === 5 ? isAuto('g0') :
      t === 6 ? (ui.sheet === 'st:g0' || S.lv[0] > 1) :
      t === 7 ? S.lv[0] > 1 :
      t === 8 ? S.un >= 2 : true;
    if (!ok) break;
    S.tut++; changed = true;
  }
  if (changed) {
    tutor.since = 0;
    if (S.tut >= TUT_DONE) { toast('Tutorial done. Contracts, events and daily missions start now.'); SFX.mission(); fxConfetti(); save(true); }
  }
}
// what to point at for the current step: a screen rect, the text, and how long to wait first
function tutorTarget() {
  const t = S.tut, el = id => { const e = OV.els.get(id); return e && !e.hidden ? e.getBoundingClientRect() : null; };
  const world = (x0, y0, x1, y1) => { const [a, b] = worldToScreen(x0, y0), [c, d] = worldToScreen(x1, y1); return { left: a, top: b, right: c, bottom: d, width: c - a, height: d - b }; };
  if (t === 0) { const top = UG; return { r: world(70, top + 14, 142, top + FL), text: 'Tap the Copper shaft to start a shift. The miners dig while the shift lasts.', wait: 0.6 }; }
  if (t === 1) { if (S.stash[0] < 0.01) return { text: 'The miners are digging. The ore lands in the crate.', wait: 99 }; const y = liftY(S.lift.d); return { r: world(SX - 2, y - 33, SX + SW + 2, y + 3), text: 'Tap the lift to bring the ore up to the surface.', wait: 0.8 }; }
  if (t === 2) { if (S.bin < 0.01) return { text: 'The lift is bringing the ore up.', wait: 99 }; const cx = S.cart.x; return { r: world(cx - 12, SURF - 28, cx + 22, SURF + 3), text: 'Tap the cart to drive the ore to the market and sell it.', wait: 0.8 }; }
  if (t >= 3 && t <= 5) {
    const id = t === 3 ? 'gC' : t === 4 ? 'gL' : 'g0', c = autoCost(autoKey(id)), w = t === 3 ? 'a cart driver' : t === 4 ? 'a lift operator' : 'a foreman for the Copper shaft';
    // while the cash isn't there yet, the goal bar says what to do and the mine stays free to tap
    if (S.cash < c) return { text: '', wait: 99 };
    return { r: el('cr-' + id), text: `Tap the + to hire ${w}. Then it runs on its own.`, wait: 0.5 };
  }
  if (t === 6) return { r: el('lv-g0'), text: 'Tap the level button to see what the Copper shaft can become.', wait: 0.8 };
  if (t === 7) {
    if (ui.sheet === 'st:g0' && ui.stF && ui.stF.buy) return { r: ui.stF.buy.getBoundingClientRect(), text: 'Buy a level. Hold the button to buy several in a row.', wait: 0.6, above: true };
    return { r: el('lv-g0'), text: 'Open the Copper shaft\'s upgrades again.', wait: 1 };
  }
  if (t === 8) { if (S.cash < MINES[1].cost) return { text: '', wait: 99 }; return { r: el('open'), text: `You can open the Iron shaft now. Deeper mines earn much more.`, wait: 0.6 }; }
  return null;
}
const TOUR = [
  { id: 'lv-g0', text: 'Level buttons open a station\'s upgrades. Green means you can afford a level, and the bar shows the way to the next milestone.' },
  { id: 'cr-g0', text: 'Crew circles hire workers and managers. When a bolt glows, tap the circle to use the manager\'s ability.' },
  { sel: '#dock', text: 'This bar holds upgrades, crew, tasks, gems, resets, and More for stats, settings and backups.' },
  { sel: '#goal', text: 'The goal bar always shows a good next step. Tap it to be pointed there.' },
];
function tutorReplay() { tutor.tour = 0; tutor.since = 0; tutorTick(true); }
function tutorShow(r, text, above, tourBtn) {
  const el = tutor.el; el.hidden = false;
  if (r) {
    const pad = 8; tutor.spot.hidden = false; tutor.hand.hidden = false;
    Object.assign(tutor.spot.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + 2 * pad) + 'px', height: (r.height + 2 * pad) + 'px' });
    Object.assign(tutor.hand.style, { left: clamp(r.left + r.width * 0.55, 4, window.innerWidth - 50) + 'px', top: clamp(r.top + r.height * 0.55, 4, window.innerHeight - 56) + 'px' });
  } else { tutor.spot.hidden = true; tutor.hand.hidden = true; }
  if (tutor.text.textContent !== text) tutor.text.textContent = text;
  const skip = $('#tutSkip'); skip.textContent = tourBtn ? (tutor.tour < TOUR.length - 1 ? 'Next' : 'Done') : 'Skip tutorial';
  // the bubble sits at the top or bottom edge, away from the target, so the mine in between stays free to tap
  const bw = Math.min(330, window.innerWidth * 0.86), bh = tutor.bubble.offsetHeight || 80, vw = window.innerWidth, vh = window.innerHeight;
  const hud = $('#hud').getBoundingClientRect(), dock = $('#dock').getBoundingClientRect();
  const midY = r ? r.top + r.height / 2 : vh / 2, sheetUp = document.body.classList.contains('sheetup') && !isWide();
  let by = (above || sheetUp || midY >= vh * 0.5) ? hud.bottom + 10 : dock.top - bh - 12;
  let bx = r ? r.left + r.width / 2 - bw / 2 : (vw - bw) / 2;
  bx = clamp(bx, 10, vw - bw - 10); by = clamp(by, 10, vh - bh - 10);
  Object.assign(tutor.bubble.style, { left: bx + 'px', top: by + 'px', width: bw + 'px' });
}
function tutorHide() { if (!tutor.el.hidden) tutor.el.hidden = true; }
function tutorTick(force) {
  const nowT = performance.now(), dt = Math.min(1, (nowT - tutor.lastT) / 1000); tutor.lastT = nowT;
  tutorAdvance();
  if (modalOpen) { tutorHide(); return; }
  // the tour from Settings
  if (tutor.tour >= 0) {
    const st = TOUR[tutor.tour]; let r = null;
    if (st.id) { const e = OV.els.get(st.id); if (e && !e.hidden) { r = e.getBoundingClientRect(); if (tutor.scrolled !== 100 + tutor.tour) { tutor.scrolled = 100 + tutor.tour; flashControl(st.id); } } }
    else { const e = $(st.sel); if (e) r = e.getBoundingClientRect(); }
    tutorShow(r, st.text, false, true); return;
  }
  if (S.tut >= TUT_DONE || !S.set.hints) { tutorHide(); return; }
  if (tutor.step !== S.tut) { tutor.step = S.tut; tutor.since = 0; }
  tutor.since += dt;
  const tg = tutorTarget();
  if (!tg || tutor.since < tg.wait || (!tg.r && !tg.text)) { tutorHide(); return; }
  // bring the target into view once per step
  if (tg.r && tutor.scrolled !== S.tut) {
    tutor.scrolled = S.tut; const wr = $('#sceneWrap').getBoundingClientRect();
    if ((tg.r.top < wr.top || tg.r.bottom > wr.bottom) && !(ui.sheet && S.tut === 7)) { $('#sceneWrap').scrollBy({ top: tg.r.top - wr.top - wr.height * 0.4, behavior: 'auto' }); return; }
  }
  tutorShow(tg.r, tg.text, tg.above, false);
}
$('#tutSkip').onclick = () => {
  SFX.click();
  if (tutor.tour >= 0) { tutor.tour++; if (tutor.tour >= TOUR.length) { tutor.tour = -1; tutorHide(); } else tutorTick(true); return; }
  openModal('<h2>Skip the tutorial?</h2><p>The hints stop, and contracts, events and daily missions start right away. You can turn hints back on in Settings.</p>',
    [{ label: 'Skip it', fn: () => { S.tut = TUT_DONE; tutorHide(); save(true); } }, { label: 'Keep the hints', cls: 'primary' }]);
};
// make the hint come back at once (goal ribbon tap)
function tutorShowNow() { tutor.since = 99; tutorTick(true); }

// ---------- one-time cards when a feature first shows up ----------
const CARDS = [
  { id: 'v5', when: () => !S.v5seen && S.tut >= TUT_DONE && (S.allTime > 0 || S.runs > 0), art: () => iconShaft(Math.min(S.un - 1, 7)), title: `Welcome to Strata 5`,
    text: 'The controls now sit right in the mine. Tap a level button to upgrade a station, and the round crew button next to it to hire crew or use a manager\'s ability. The menus are in the bar at the bottom, and Strata installs as an app now.', go: () => tutorReplay(), goLabel: 'Show me', after: () => { S.v5seen = true; } },
  { id: 'contracts', when: () => S.contracts.length > 0, art: () => iconCanvas(x => { x.fillStyle = '#C98B4F'; rrect(x, 3, 2, 18, 21, 3); x.fill(); x.fillStyle = '#FFF6D8'; rrect(x, 5.5, 5, 13, 15, 1.5); x.fill(); x.fillStyle = '#E2533A'; circle(x, 12, 5, 1.8, '#E2533A'); }), title: 'Contracts',
    text: 'The office board posts jobs with a reward: cash, core samples, a gem or an income boost. Finish them before the timer runs out. You find them under Tasks.', go: () => openSheet('tasks'), goLabel: 'Open Tasks' },
  { id: 'geode', when: () => !!geode, art: () => iconCanvas(x => { x.fillStyle = '#3A2A1E'; rrect(x, 0, 0, 24, 24, 5); x.fill(); drawGeode(x, 12, 14, 0, BIOME[0].ore); }), title: 'A glowing geode',
    text: 'Geodes pop up in the shafts now and then. Tap one before it fades: it pays cash or starts a gold rush, and often drops a gem.' },
  { id: 'refinery', when: () => { const b = OV.els.get('build'); return b && !b.hidden; }, art: () => iconRef(), title: 'The refinery',
    text: 'The refinery smelts ore into bars that sell for more than raw ore. Ore it can\'t take still sells raw, so it only ever adds to your income.', go: () => openStation('gR'), goLabel: 'Have a look' },
  { id: 'event', when: () => !!S.ev || Object.keys(S.boom).length > 0, art: () => iconShaft(0), title: 'Random events',
    text: 'Cave-ins, rare veins, ore booms and visiting investors show up on their own. Tap rubble to dig the crew out, tap veins and investors for rewards.' },
  { id: 'manager', when: () => MANAGERS.some(m => m.cost <= S.cash && (m.kind !== 'mine' || m.k < S.un) && (m.kind !== 'ref' || S.refLv > 0)), art: () => { const c = document.createElement('img'); c.src = portrait('manager', TOON_KEYS[1]); return c; }, title: 'Managers',
    text: 'You can afford a manager. A manager multiplies a station for this run and has an ability you trigger from its crew circle. Hire one from a station\'s level button or from Crew.', go: () => openSheet('crew'), goLabel: 'Open Crew' },
  { id: 'gems', when: () => S.stats.gems > 0, art: () => { const c = document.createElement('img'); c.src = gemIcon(GEMS[0], 1); return c; }, title: 'Gems',
    text: 'Gems give lasting bonuses and stay through every reset. A full set of every gem multiplies everything, and five of one gem craft into the next.', go: () => openSheet('gems'), goLabel: 'Open Gems' },
  { id: 'missions', when: () => !!dailyState(), art: () => iconCanvas(x => { x.fillStyle = '#FFC93C'; rrect(x, 2, 7, 20, 14, 3); x.fill(); x.fillStyle = '#D99A1C'; x.fillRect(2, 12, 20, 2.5); x.fillStyle = '#8A5A1A'; rrect(x, 10, 10, 4, 6, 1); x.fill(); }), title: 'Daily missions',
    text: 'Every day brings three missions. Finish all three to open the daily chest, and come back tomorrow to grow your streak.', go: () => openSheet('tasks'), goLabel: 'Open Tasks' },
  { id: 'reset', when: () => S.runs === 0 && claimable() >= 10, art: () => iconCanvas(x => { x.fillStyle = '#9B59D0'; rrect(x, 0, 0, 24, 24, 5); x.fill(); crystal(x, 12, 20, 14, 7, ['#C79BFF', '#E9C8FF', '#7A3FB0'], 0); }), title: 'Core samples',
    text: 'Your earnings are worth core samples now. A reset trades this run for samples, and each sample adds to all your output for good. Many players reset once the samples would double what they have.', go: () => openSheet('reset'), goLabel: 'Open Reset' },
  { id: 'supers', when: () => activeSamples() >= SUPERS[0].cost, art: () => { const c = document.createElement('img'); c.src = portrait('super', TOON_KEYS[0]); return c; }, title: 'Super managers',
    text: 'Super managers cost core samples and never leave. Each one runs its station by itself after every reset and uses its ability on its own.', go: () => openSheet('crew'), goLabel: 'Open Crew' },
  { id: 'expedition', when: () => fragsFor(S.earned) >= EXP_MIN, art: () => iconCanvas(x => { x.fillStyle = '#151021'; rrect(x, 0, 0, 24, 24, 5); x.fill(); circle(x, 12, 12, 7, '#D9663A'); circle(x, 9.5, 9.5, 2, 'rgba(255,255,255,.35)'); }), title: 'Expeditions',
    text: 'You can fly to a new planet. An expedition resets your core samples, but gives star fragments that boost everything forever, and each planet has its own rules.', go: () => openSheet('reset', 'planets'), goLabel: 'See the planets' },
];
let lastCard = -14000;   // the first card may show about 6 seconds after the start
// version 4 players skip the cards for things they already know
function markKnownCards() {
  const known = { contracts: S.stats.contracts > 0, geode: S.geodes > 0, refinery: S.refLv > 0 || S.runs > 0, event: S.stats.events > 0, manager: S.mgr.size > 0 || S.runs > 0, gems: S.stats.gems > 0, reset: S.runs > 0, supers: S.sup.size > 0, expedition: S.exps > 0 };
  for (const id in known) if (known[id]) S.cards.add(id);
}
function cardsTick() {
  if (modalOpen || (S.tut < TUT_DONE && S.runs === 0) || tutor.tour >= 0 || performance.now() - lastCard < 20000) return;
  for (const c of CARDS) {
    if (S.cards.has(c.id)) continue;
    let ok = false; try { ok = c.when(); } catch (e) { ok = false; }
    if (!ok) continue;
    S.cards.add(c.id); lastCard = performance.now(); if (c.after) c.after();
    openModal(`<div class="art" id="cardArt"></div><h2>${esc(c.title)}</h2><p>${esc(c.text)}</p>`, [...(c.go ? [{ label: c.goLabel || 'Show me', fn: c.go }] : []), { label: 'Got it', cls: 'primary' }]);
    const a = $('#cardArt'), art = c.art && c.art(); if (a && art) { art.style.width = '96px'; art.style.height = '96px'; art.style.borderRadius = '18px'; a.appendChild(art); }
    SFX.open(); save(); break;
  }
}
