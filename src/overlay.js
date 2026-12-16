// ---------- on-scene controls: level buttons, crew circles and the open-shaft button, anchored to world positions ----------
// Positions are in world units (the scene is W = 160 units wide); sizes are CSS pixels scaled by --ovs so they stay proportional.
const OV = { els: new Map(), layoutKey: '', ppu: 1 };
const BOLT_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M11.6 2.2L4.8 11h4.4l-1.1 6.8 7-9h-4.4z" fill="#6B4512"/></svg>';
const STATIONS = ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'gL', 'gC', 'gR'];
const SURF_POS = { gL: [[14, 29], [35, 29]], gR: [[72.5, 13], [93.5, 13]], gC: [[130.5, 13], [151.5, 13]] };
const SHAFT_LV = [44, 17.5], SHAFT_CREW = [65, 17.5];
function stationType(id) { return id === 'gL' ? 'lift' : id === 'gC' ? 'cart' : id === 'gR' ? 'ref' : 'shaft'; }
function stationK(id) { return id[1] >= '0' && id[1] <= '9' ? +id.slice(1) : undefined; }
function stationName(id) { const t = stationType(id); return t === 'shaft' ? MINES[stationK(id)].name : t === 'lift' ? 'Lift' : t === 'cart' ? 'Cart' : 'Refinery'; }
function stationOpen(id) { const t = stationType(id); return t === 'shaft' ? stationK(id) < S.un : t === 'ref' ? S.refLv > 0 : true; }
function ovButton(key, cls, html, onTap) {
  let el = OV.els.get(key);
  if (!el) {
    el = document.createElement('button'); el.className = 'ov ' + cls; el.id = 'ov-' + key; el.innerHTML = html;
    el.addEventListener('click', e => { e.stopPropagation(); audioInit(); onTap(el, e); });
    $('#overlay').appendChild(el); OV.els.set(key, el);
  }
  return el;
}
function ovPlace(el, wx, wy) { el.style.left = (wx * OV.ppu).toFixed(1) + 'px'; el.style.top = (wy * OV.ppu).toFixed(1) + 'px'; }
// world position of a station's controls (centre of the level button and of the crew circle)
function ovAnchor(id) {
  if (SURF_POS[id]) return SURF_POS[id];
  const top = UG + LH * stationK(id);
  return [[SHAFT_LV[0], top + SHAFT_LV[1]], [SHAFT_CREW[0], top + SHAFT_CREW[1]]];
}
function crewLook(id) {
  if (S.sup.has(SUPER_OF(id))) return 'super';
  if (S.mgr.has(id)) return 'manager';
  const t = stationType(id); return t === 'shaft' ? 'foreman' : t;
}
function layoutOverlay() {
  OV.ppu = canvas.clientWidth / W;
  $('#overlay').style.setProperty('--ovs', clamp(OV.ppu / 2.6, 0.85, 1.3).toFixed(3));
  for (const id of STATIONS) {
    const lv = ovButton('lv-' + id, 'lvb', '<span class="nm"></span><span class="lv"></span><span class="msb"><i></i></span><i class="up"></i><span class="slow">slow</span>', () => openStation(id));
    const cr = ovButton('cr-' + id, 'crewb', '<img alt=""><span class="plus">+</span><span class="pr"></span><span class="bolt">' + BOLT_SVG + '</span><span class="tm"></span>', el => crewTap(id, el));
    const show = stationOpen(id);
    lv.hidden = cr.hidden = !show;
    if (show) { const [a, b] = ovAnchor(id); ovPlace(lv, a[0], a[1]); ovPlace(cr, b[0], b[1]); }
  }
  // the next shaft to open
  const op = ovButton('open', 'openb', '<span class="t1"></span><span class="t2"></span>', () => unlock(S.un));
  op.hidden = S.un >= NM;
  if (S.un < NM) ovPlace(op, 96, UG + LH * S.un + 38);
  // the refinery before it is built
  const bd = ovButton('build', 'openb', '<span class="t1">Build refinery</span><span class="t2"></span>', () => openStation('gR'));
  bd.hidden = !buildShown();
  ovPlace(bd, REF_X + 16, SURF - 22);
  OV.layoutKey = ovLayoutKey();
  updateOverlay(true);
}
// the refinery's build button shows up once it is worth thinking about
function buildShown() { return S.refLv <= 0 && (S.un >= 3 || S.runs > 0 || S.cash >= REF.build * 0.25); }
function ovLayoutKey() { return S.un + '|' + S.refLv + '|' + buildShown() + '|' + canvas.clientWidth; }
function crewTap(id, el) {
  if (!isAuto(id)) {
    const c = autoCost(autoKey(id));
    if (S.cash >= c) { automate(id); vibrate(15); }
    else { SFX.deny(); openStation(id); toast(`${AUTO_TITLE[stationType(id)]} costs ${money(c)}. You have ${money(S.cash)}.`); }
    return;
  }
  if (hasAbility(id) && abilityReady(id)) { useAbility(id); vibrate([10, 30, 10]); return; }
  openStation(id);
}
const AUTO_TITLE = { shaft: 'A foreman', lift: 'A lift operator', cart: 'A cart driver', ref: 'A smelter' };
// the station everything waits on, once the flow is automated
function slowStation() {
  const autoAll = isAuto('gL') && isAuto('gC') && MINES.some((_, k) => k < S.un && isAuto('g' + k));
  if (!autoAll) return null;
  const r = { mine: E.mine, gL: E.lift, gC: E.cart }, m = Object.keys(r).reduce((a, b) => r[b] < r[a] ? b : a);
  return m === 'mine' ? null : m;
}
function oneLevelCost(id) { const t = stationType(id), ci = costInfo(t, stationK(id)); return ci.c0; }
function updateOverlay(force) {
  if (!OV.els.size) return;
  if (ovLayoutKey() !== OV.layoutKey) { layoutOverlay(); return; }
  const slow = slowStation(), t = now(), sel = ui.sheet && ui.sheet.startsWith('st:') ? ui.sheet.slice(3) : '';
  for (const id of STATIONS) {
    if (!stationOpen(id)) continue;
    const lv = OV.els.get('lv-' + id), cr = OV.els.get('cr-' + id), type = stationType(id), k = stationK(id);
    const L = type === 'shaft' ? S.lv[k] : type === 'lift' ? S.liftLv : type === 'cart' ? S.cartLv : S.refLv;
    setText(lv.children[0], 'ovn' + id, stationName(id)); setText(lv.children[1], 'ovl' + id, 'Lv ' + L);
    const mi = msInfo(L, type === 'shaft' ? SHAFT_MS : STATION_MS); lv.children[2].firstChild.style.width = (mi.p * 100).toFixed(0) + '%';
    lv.classList.toggle('can', S.cash >= oneLevelCost(id));
    lv.classList.toggle('isslow', slow === id);
    lv.classList.toggle('sel', sel === id);
    // crew circle
    const auto = isAuto(id), img = cr.children[0];
    let cls = 'crewb';
    if (!auto) { const c = autoCost(autoKey(id)); cls += ' hire' + (S.cash >= c ? ' can' : ''); setText(cr.children[2], 'ovp' + id, money(c)); }
    else {
      const look = crewLook(id), src = portrait(look, look === 'manager' ? TOON_KEYS[(STATIONS.indexOf(id) + 1) % 4] : undefined);
      if (img.dataset.src !== src) { img.src = src; img.dataset.src = src; }
      cls += look === 'super' ? ' sup' : look === 'manager' ? ' mgr' : '';
      if (hasAbility(id)) {
        if ((S.act[id] || 0) > t) { cls += ' act'; setText(cr.children[4], 'ovt' + id, Math.ceil((S.act[id] - t) / 1000) + 's'); }
        else if ((S.cd[id] || 0) > t) { cls += ' cool'; setText(cr.children[4], 'ovt' + id, fmtClock((S.cd[id] - t) / 1000)); }
        else cls += ' ready';
      }
    }
    if (cr.className !== 'ov ' + cls) cr.className = 'ov ' + cls;
    img.hidden = !auto; cr.children[1].hidden = auto; cr.children[2].hidden = auto;
    cr.setAttribute('aria-label', !auto ? `Hire ${AUTO_WORD_L[type]} for ${stationName(id)}, ${money(autoCost(autoKey(id)))}` : `${stationName(id)} crew`);
    lv.setAttribute('aria-label', `${stationName(id)} level ${L}. Open upgrades`);
  }
  const op = OV.els.get('open');
  if (op && S.un < NM) { const d = MINES[S.un]; setText(op.children[0], 'ovo1', `Open ${d.name} shaft`); setText(op.children[1], 'ovo2', money(d.cost)); op.classList.toggle('can', S.cash >= d.cost); }
  const bd = OV.els.get('build');
  if (bd && !bd.hidden) { setText(bd.children[1], 'ovb2', money(REF.build)); bd.classList.toggle('can', S.cash >= REF.build); }
}
const AUTO_WORD_L = { shaft: 'a foreman', lift: 'a lift operator', cart: 'a cart driver', ref: 'a smelter' };
function fmtClock(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
// pulse a control so the player sees where to look
function flashControl(key) {
  const el = OV.els.get(key); if (!el || el.hidden) return;
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  const r = el.getBoundingClientRect(), wr = $('#sceneWrap').getBoundingClientRect();
  if (r.top < wr.top + 10 || r.bottom > wr.bottom - 10) $('#sceneWrap').scrollBy({ top: r.top - wr.top - wr.height * 0.35, behavior: REDUCED ? 'auto' : 'smooth' });
}
// screen rect of a world rect (for the tutorial spotlight)
function worldToScreen(x, y) { const r = canvas.getBoundingClientRect(); return [r.left + x * r.width / W, r.top + y * r.height / H]; }
