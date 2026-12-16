// ---------- UI ----------
const ui = { cards: [], cache: new Map(), tab: 'mine', tabHTMLKey: '', contractsKey: '' };
let shownCash = 0;
function setText(el, key, v) { if (!el) return; if (ui.cache.get(key) !== v) { ui.cache.set(key, v); el.textContent = v; } }
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 4200);
}
// small canvas icons drawn with the game's own art
function iconCanvas(draw, size = 48) {
  const d = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas'); c.width = size * d; c.height = size * d; c.className = 'icon';
  const x = c.getContext('2d'); x.scale(size * d / 24, size * d / 24); draw(x); return c;
}
function iconShaft(k) { return iconCanvas(x => { const B = BIOME[k]; x.fillStyle = B.rock[1]; rrect(x, 0, 0, 24, 24, 5); x.fill(); x.fillStyle = B.back; rrect(x, 3, 8, 18, 13, 3); x.fill(); crystal(x, 8, 20, 10, 5, B.ore, -0.25); crystal(x, 14, 20, 13, 6, B.ore, 0.1); crystal(x, 19, 20, 8, 4, B.ore, 0.4); }); }
function iconLocked(k) { return iconCanvas(x => { const B = BIOME[k]; x.fillStyle = shade(B.rock[2], -0.3); rrect(x, 0, 0, 24, 24, 5); x.fill(); drawPadlock(x, 12, 12, 1.6); }); }
function iconLift() { return iconCanvas(x => { x.fillStyle = '#2A2018'; rrect(x, 0, 0, 24, 24, 5); x.fill(); x.save(); x.translate(12 - LIFT_X, -10); drawCage(x, 32, 0.7, BIOME[0].ore); drawCageFront(x, 32); x.restore(); }); }
function iconCart() { return iconCanvas(x => { x.fillStyle = '#5E8F4A'; rrect(x, 0, 0, 24, 24, 5); x.fill(); x.save(); x.translate(12 - 50, -SURF + 19); drawCartBody(x, 50, 0.8, BIOME[3].ore, 0); x.restore(); }); }
function iconRef() { return iconCanvas(x => { x.fillStyle = '#7FB6E0'; rrect(x, 0, 0, 24, 24, 5); x.fill(); x.save(); x.translate(12 - (REF_X + 16) * 0.62, -SURF * 0.62 + 22); x.scale(0.62, 0.62); drawRefinery(x, true, 1, 1, 0); x.restore(); }); }
function card(id, accent, icon) {
  const el = document.createElement('div'); el.className = 'card'; el.id = id; el.style.setProperty('--accent', accent);
  el.appendChild(icon);
  const info = document.createElement('div'); info.className = 'info';
  info.innerHTML = `<div class="t"><span class="name"></span><span class="lv"></span><span class="mult"></span></div><div class="s"></div><div class="ms"><div class="bar"><i></i></div><span class="mst"></span></div><div class="acts"><button class="act"></button></div>`;
  el.appendChild(info);
  const btn = document.createElement('button'); btn.className = 'buy'; btn.innerHTML = '<span class="n"></span><span class="c"></span>';
  el.appendChild(btn);
  return { el, name: info.querySelector('.name'), lv: info.querySelector('.lv'), mult: info.querySelector('.mult'), s: info.querySelector('.s'), msRow: info.querySelector('.ms'), msFill: info.querySelector('.ms i'), mst: info.querySelector('.mst'), act: info.querySelector('.act'), btn, n: btn.querySelector('.n'), c: btn.querySelector('.c') };
}
function buildPanel() {
  const wrap = $('#cards'); wrap.innerHTML = ''; ui.cards = []; ui.cache.clear(); ui.contractsKey = '';
  const add = o => { ui.cards.push(o); wrap.appendChild(o.el); };
  for (let k = 0; k < Math.min(NM, S.un + 1); k++) {
    const open = k < S.un;
    const o = card('card-shaft-' + k, open ? BIOME[k].ore[0] : '#8A6B52', open ? iconShaft(k) : iconLocked(k));
    o.type = open ? 'shaft' : 'locked'; o.k = k; o.id = 'g' + k; if (!open) o.el.classList.add('locked');
    o.btn.onclick = () => open ? buy('shaft', k) : unlock(k);
    o.el.querySelector('.icon').onclick = () => scrollSceneTo(k);
    o.act.onclick = () => stationAct('g' + k);
    add(o);
  }
  { const o = card('card-lift', '#9AA3AD', iconLift()); o.type = 'lift'; o.id = 'gL'; o.btn.onclick = () => buy('lift'); o.act.onclick = () => stationAct('gL'); add(o); }
  { const o = card('card-cart', '#3A86E2', iconCart()); o.type = 'cart'; o.id = 'gC'; o.btn.onclick = () => buy('cart'); o.act.onclick = () => stationAct('gC'); add(o); }
  { const o = card('card-ref', '#E2533A', iconRef()); o.type = 'ref'; o.id = 'gR'; o.btn.onclick = () => buy('ref'); o.act.onclick = () => stationAct('gR'); add(o); }
  const keys = ['mine', 'lift', 'cart', ...(S.refLv > 0 ? ['ref'] : [])];
  $('#flow').innerHTML = keys.map((k, i) => (i ? '<span class="arrow"></span>' : '') + `<button class="pill" data-f="${k}"><span class="k"></span><span class="v"></span></button>`).join('');
  $('#flow').style.gridTemplateColumns = keys.map(() => '1fr').join(' 10px ');
  $('#flow').querySelectorAll('.pill').forEach(b => b.onclick = () => { const f = b.dataset.f; if (f === 'mine') flashCard('shaft', bestShaft()); else flashCard(f); });
}
function stationAct(id) {
  if (!isAuto(id)) automate(id);
  else if (!hasAbility(id)) hireManager(id);
  else useAbility(id);
}
function bestShaft() { let b = 0; for (let k = 0; k < S.un; k++) if (E.prodAll[k] > E.prodAll[b]) b = k; return b; }
function flashCard(type, k) {
  if (ui.tab !== 'mine') setTab('mine');
  const id = type === 'shaft' || type === 'locked' ? 'card-shaft-' + k : 'card-' + type;
  const el = document.getElementById(id); if (!el) return;
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  el.scrollIntoView({ block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' });
}
function msInfo(L, list) { const nx = nextMs(L, list); if (!nx) return { p: 1, t: 'All milestones reached' }; const prev = [0].concat(list.map(e => e[0])).filter(m => m <= L).pop(); return { p: (L - prev) / (nx[0] - prev), t: `x${nx[1]} at Lv ${nx[0]}` }; }
function abilityLabel(id) {
  const a = abilityOf(id), t = now();
  if ((S.act[id] || 0) > t) return { t: `${a.name} ${fmtTime((S.act[id] - t) / 1000)}`, dis: true };
  if ((S.cd[id] || 0) > t) return { t: `${a.name} in ${fmtTime((S.cd[id] - t) / 1000)}`, dis: true };
  return { t: `${a.name}: x${a.mult} for ${a.dur}s`, dis: false };
}
const AUTO_WORD = { lift: 'operator', cart: 'driver', ref: 'smelter' };
function actInfo(id) {
  if (!isAuto(id)) { const c = autoCost(autoKey(id)), w = AUTO_WORD[autoKey(id)] || 'foreman'; return { t: `Hire ${w} ${money(c)}`, dis: S.cash < c, cls: 'auto' }; }
  if (!hasAbility(id)) { const m = MANAGERS.find(x => x.id === id); return { t: `Manager ${m.name} ${money(m.cost)}`, dis: S.cash < m.cost, cls: 'mgr' }; }
  const a = abilityLabel(id); return { t: a.t, dis: a.dis, cls: 'abil' };
}
function goalInfo() {
  if (S.tut === 0) return { t: 'Tap the Copper shaft so the miner starts a shift', p: 0 };
  if (S.tut === 1) return { t: 'Tap the lift to bring the ore up', p: 0.2 };
  if (S.tut === 2) return { t: 'Tap the cart to sell the ore at the market', p: 0.4 };
  if (S.tut === 3) return { t: `Hire a cart driver on the Cart card (${money(autoCost('cart'))}) so the cart runs by itself`, p: S.cash / autoCost('cart') };
  if (S.tut === 4) return { t: `Hire a lift operator on the Lift card (${money(autoCost('lift'))})`, p: S.cash / autoCost('lift') };
  if (S.tut === 5) return { t: `Hire a foreman for the Copper shaft (${money(autoCost('g0'))})`, p: S.cash / autoCost('g0') };
  for (let k = 0; k < S.un; k++) if (!isAuto('g' + k)) { const c = autoCost('g' + k); if (S.cash >= c * 0.3) return { t: `The ${MINES[k].name} shaft only digs while you tap it. A foreman costs ${money(c)}`, p: S.cash / c }; }
  if (S.refLv === 0 && S.un >= 3) return { t: `Build the refinery (${money(REF.build)}): bars sell for x${fmt(E.barV)}`, p: S.cash / REF.build };
  if (S.un < NM) { const d = MINES[S.un]; return { t: `Next: open the ${d.name} shaft (${money(Math.min(S.cash, d.cost))} of ${money(d.cost)})`, p: S.cash / d.cost }; }
  const c = claimable(), a = activeSamples(), fr = fragsFor(S.earned);
  if (fr >= Math.max(EXP_MIN, S.frag)) return { t: `An expedition now gives +${fr} star fragments (Prestige tab)`, p: 1 };
  if (c >= Math.max(10, a * 0.5)) return { t: `Reset now for +${fmt(c)} core samples (+${fmt(c * sampleEff(S.lab) * 100)}% output)`, p: 1 };
  const minL = Math.min(...S.lv), nx = nextMs(minL, ALL_MS);
  if (nx) return { t: `Next: all shafts Lv ${nx[0]} for x${nx[1]} on every mine (lowest is Lv ${minL})`, p: minL / nx[0] };
  return { t: 'Every milestone reached. Reset to grow further.', p: 1 };
}
function updateUI(force) {
  setText($('#cash'), 'cash', money(shownCash));
  const manualAny = !(isAuto('gL') && isAuto('gC')) || MINES.some((_, k) => k < S.un && !isAuto('g' + k));
  setText($('#rate'), 'rate', money(E.income) + ' per second' + (manualAny ? ', more while you tap' : '') + (S.rushEnd > now() ? `  (x${S.rushMult} rush)` : ''));
  const gi = goalInfo(); setText($('#goalText'), 'goal', gi.t); $('#goalFill').style.width = (clamp(gi.p, 0, 1) * 100).toFixed(1) + '%';
  const bm = BUY_MODES[S.buyMode]; setText($('#buyMode'), 'bm', bm === 'max' ? 'Max' : bm === 'next' ? 'Next' : 'x' + bm);
  const upN = UPGRADES.filter(u => !S.bought.has(u.id) && upgradeAvailable(u) && u.cost <= S.cash).length;
  const crN = MANAGERS.filter(m => !S.mgr.has(m.id) && (m.kind !== 'mine' || m.k < S.un) && (m.kind !== 'ref' || S.refLv > 0) && m.cost <= S.cash).length + SUPERS.filter(m => !S.sup.has(m.id) && m.cost <= activeSamples()).length;
  setText($('#badge-upgrades'), 'bu', upN ? String(upN) : ''); setText($('#badge-crew'), 'bmg', crN ? String(crN) : '');
  setText($('#badge-gems'), 'bg', S.gemNew ? '+' + S.gemNew : '');
  const cl = claimable(), frb = fragsFor(S.earned); setText($('#badge-prestige'), 'bp', frb >= Math.max(EXP_MIN, S.frag) ? 'Go!' : cl >= Math.max(10, activeSamples() * 0.5) ? '+' + fmt(cl) : '');
  if (E.income > (S.stats.best || 0) && !(S.rushEnd > now())) S.stats.best = E.income;
  if (ui.tab === 'mine') updateMineTab(); else if (force || (clock * 10 | 0) % 5 === 0) renderTab();
  if (!S.goalDone && S.un >= NM) { S.goalDone = true; save(true); openModal(`<h2>All eight mines open</h2><p>You reached Mythril. Push every shaft to the next all-shafts milestone, or reset for core samples to start a faster run.</p>`, [{ label: 'Keep digging', cls: 'primary', fn: () => SFX.fanfare() }]); }
}
function renderContracts() {
  const el = $('#contracts'); const t = now();
  const key = S.contracts.map(c => c.id + Math.floor(contractProg(c) / c.target * 20) + Math.floor((c.end - t) / 1000)).join('|') + (S.contracts.length ? '' : Math.floor(S.nextContract));
  if (key === ui.contractsKey) return; ui.contractsKey = key;
  if (!S.contracts.length) { el.innerHTML = S.tut >= 4 || S.runs > 0 ? `<div class="contract empty">New contracts arrive at the office board every minute or two.</div>` : ''; return; }
  el.innerHTML = S.contracts.map(c => { const p = clamp(contractProg(c) / c.target, 0, 1); return `<div class="contract"><div class="ct"><b>${esc(c.text)}</b><span class="rw rw-${c.reward.t}">${esc(rewardText(c.reward))}</span></div><div class="cb"><div class="bar"><i style="width:${(p * 100).toFixed(0)}%"></i></div><span class="tl">${fmtTime((c.end - t) / 1000)}</span><button class="x" data-rr="${c.id}" aria-label="Drop this contract">Drop</button></div></div>`; }).join('');
}
$('#contracts').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.rr) rerollContract(b.dataset.rr); });
function updateMineTab() {
  const rates = { mine: E.mine, lift: E.lift, cart: E.cart }, names = { mine: 'Mining', lift: 'Lift', cart: 'Cart', ref: 'Refinery' };
  const autoAll = isAuto('gL') && isAuto('gC') && MINES.some((_, k) => k < S.un && isAuto('g' + k));
  const minK = Object.keys(rates).reduce((a, b) => rates[b] < rates[a] ? b : a);
  $('#flow').querySelectorAll('.pill').forEach(b => {
    const f = b.dataset.f, slow = f === minK && autoAll; b.classList.toggle('slow', slow);
    setText(b.querySelector('.k'), 'fk' + f, names[f]);
    const v = f === 'ref' ? `x${fmt(E.barV)} on ${Math.round(100 * E.refUse / Math.max(1e-9, E.flow))}%` : (f === 'mine' ? (E.mineAll > E.mine ? money(E.mineAll) + '/s' : money(rates.mine) + '/s') : f === 'lift' ? money(E.liftR) + '/s' : money(E.cartR) + '/s');
    setText(b.querySelector('.v'), 'fv' + f, v);
  });
  setText($('#flowHint'), 'fh', !autoAll ? 'Manual stations only work while you tap them. Hire crew to automate them.' : `${names[minK]} is your slowest step. Upgrade it to earn more.`);
  renderContracts();
  for (const o of ui.cards) {
    const key = o.el.id;
    if (o.type === 'shaft') {
      const k = o.k, L = S.lv[k], pr = E.prodAll[k], tot = E.mineAll > 0 ? pr / E.mineAll : 0, auto = isAuto('g' + k);
      setText(o.name, key + 'n', MINES[k].name); setText(o.lv, key + 'l', 'Lv ' + L);
      setText(o.mult, key + 'x', xfmt(pr / Math.max(1e-300, MINES[k].prod * L)));
      const pile = S.stash[k] > Math.max(pr * 4, 10) ? `, ${money(S.stash[k])} waiting` : '';
      setText(o.s, key + 's', (auto ? `Mines ${money(pr)}/s` : `Manual: ${money(pr)}/s while you tap`) + `, ${Math.round(tot * 100)}% of mining${pile}`);
      const mi = msInfo(L, SHAFT_MS); o.msFill.style.width = (mi.p * 100).toFixed(0) + '%'; setText(o.mst, key + 'm', mi.t);
      const p = priceFor('shaft', k); setText(o.n, key + 'bn', 'Level +' + p.n); setText(o.c, key + 'bc', money(p.cost)); o.btn.disabled = S.cash < p.cost;
      actRow(o);
    } else if (o.type === 'locked') {
      const k = o.k, d = MINES[k];
      setText(o.name, key + 'n', d.name); setText(o.lv, key + 'l', 'locked'); setText(o.mult, key + 'x', '');
      setText(o.s, key + 's', `Starts at ${money(d.prod * E.G)}/s per level`); o.msRow.hidden = true; o.act.parentElement.hidden = true;
      setText(o.n, key + 'bn', 'Open shaft'); setText(o.c, key + 'bc', money(d.cost)); o.btn.disabled = S.cash < d.cost;
    } else if (o.type === 'ref') {
      const built = S.refLv > 0;
      setText(o.name, key + 'n', 'Refinery'); setText(o.lv, key + 'l', built ? 'Lv ' + S.refLv : 'not built'); setText(o.mult, key + 'x', built ? `bars x${fmt(E.barV)}` : '');
      setText(o.s, key + 's', built ? `Smelts up to ${money(E.refRate)}/s of ore${isAuto('gR') ? '' : ' while fired by a tap'}. ${money(S.refQ)} waiting` : `Smelts ore into bars that sell for x${fmt(E.barV)}. Ore it can't take sells raw`);
      o.msRow.hidden = !built; o.act.parentElement.hidden = !built;
      if (built) { const mi = msInfo(S.refLv, STATION_MS); o.msFill.style.width = (mi.p * 100).toFixed(0) + '%'; setText(o.mst, key + 'm', mi.t); actRow(o); const p = priceFor('ref'); setText(o.n, key + 'bn', 'Level +' + p.n); setText(o.c, key + 'bc', money(p.cost)); o.btn.disabled = S.cash < p.cost; }
      else { setText(o.n, key + 'bn', 'Build'); setText(o.c, key + 'bc', money(REF.build)); o.btn.disabled = S.cash < REF.build; }
    } else {
      const lift = o.type === 'lift', lv = lift ? S.liftLv : S.cartLv, cap = lift ? E.liftCap : E.cartCap, rt = lift ? E.liftR : E.cartR, auto = isAuto(o.id);
      setText(o.name, key + 'n', lift ? 'Lift' : 'Cart'); setText(o.lv, key + 'l', 'Lv ' + lv); setText(o.mult, key + 'x', '');
      setText(o.s, key + 's', `Carries ${money(cap)} a trip, up to ${money(rt)}/s${auto ? '' : '. Manual: one trip per tap'}`);
      const mi = msInfo(lv, STATION_MS); o.msFill.style.width = (mi.p * 100).toFixed(0) + '%'; setText(o.mst, key + 'm', mi.t);
      const p = priceFor(o.type); setText(o.n, key + 'bn', 'Level +' + p.n); setText(o.c, key + 'bc', money(p.cost)); o.btn.disabled = S.cash < p.cost;
      actRow(o);
    }
  }
}
function actRow(o) { const a = actInfo(o.id); setText(o.act, o.el.id + 'a', a.t); o.act.disabled = a.dis; o.act.className = 'act ' + a.cls; }
function setTab(t) {
  ui.tab = t;
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'));
  $('#mineTab').hidden = t !== 'mine'; $('#otherTab').hidden = t === 'mine';
  if (t === 'gems') S.gemNew = 0;
  ui.tabHTMLKey = ''; if (t !== 'mine') renderTab(); else updateMineTab();
  $('#panel').scrollTop = 0;
}
function row(icon, title, sub, btn, cls = '') { return `<div class="row ${icon ? 'wi' : ''} ${cls}">${icon || ''}<div class="rx"><div class="rt">${title}</div><div class="rs">${sub}</div></div>${btn || ''}</div>`; }
function smpBtn(attr, cost, label = '') { return `<button class="buy sm smp" ${attr} ${activeSamples() >= cost ? '' : 'disabled'}>${label ? `<span class="n">${label}</span>` : ''}<span class="c">${fmt(cost)} samples</span></button>`; }
const HEAD_TXT = ['start from scratch', '$5K, Iron open', '$500K, Iron and Silver open', '$50M, mines up to Gold open', '$10B, mines up to Emerald open'];
const LEDGER_TXT = ['off', 'hires crew and buys shaft levels for you', 'also fixes a slow lift or cart', 'also buys cheap cash upgrades'];
function labText(id, l) {
  const t = {
    rich: x => `all mines ${xfmt(Math.pow(1.3, x))}`, hyd: x => `lift, cart and refinery carry ${xfmt(Math.pow(1.5, x))}`, crew: x => `crews walk ${xfmt(Math.pow(1.15, x))}`,
    geo: x => `+${(2 + 0.25 * x).toFixed(2)}% per sample`, survey: x => `${xfmt(1 + 0.05 * x)} samples per reset`, mgr: x => `managers give x${2 + x}`,
    start: x => HEAD_TXT[Math.min(x, 4)], union: x => x ? 'hired crew stays after a reset' : 'crew is let go at a reset', eye: x => `geodes ${xfmt(Math.pow(1.2, x))} as often, ${xfmt(Math.pow(1.3, x))} cash`, tap: x => `taps dig ${xfmt(Math.pow(2, x))}`,
    night: x => `offline earnings for ${12 + 6 * x} hours`, auto: x => x ? 'managers use abilities on their own' : 'you trigger abilities yourself', ledger: x => LEDGER_TXT[Math.min(x, 3)],
  }[id];
  return [t(l), t(l + 1)];
}
const portraits = new Map();
function portrait(lk, key) {
  const id = lk + (key || ''); if (portraits.has(id)) return portraits.get(id);
  const d = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas'); c.width = 48 * d; c.height = 48 * d;
  const x = c.getContext('2d'); const L = { ...LOOKS[lk] }; if (key) L.key = key;
  const sc = 48 * d / 26; x.setTransform(sc, 0, 0, sc, 0, 0); x.fillStyle = lk === 'super' ? '#FFE9A8' : '#E8D4B0'; x.fillRect(0, 0, 26, 26);
  drawToon(x, 13, 33, 0.3, { key: L.key, shirt: L.shirt, pants: L.pants, anim: 'idle', hat: L.hat, onBody: L.tie ? tieOn(L.tie) : null }, sc);
  const url = c.toDataURL(); portraits.set(id, url); return url;
}
function gemIcon(g, n) { const d = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas'); c.width = 40 * d; c.height = 40 * d; const x = c.getContext('2d'); x.scale(40 * d / 24, 40 * d / 24); x.globalAlpha = n ? 1 : 0.28; gem(x, 12, 11, 8.5, [g.col, shade(g.col, 0.45), shade(g.col, -0.3)], 0); return c.toDataURL(); }
const gemIcons = {};
function renderTab() {
  const el = $('#otherTab'); let html = '', key = '';
  if (ui.tab === 'upgrades') {
    const list = UPGRADES.filter(u => !S.bought.has(u.id)), avail = list.filter(upgradeAvailable).slice(0, 14);
    const affordable = avail.filter(u => u.cost <= S.cash).length;
    key = 'u' + S.bought.size + '|' + avail.map(u => u.cost <= S.cash ? 1 : 0).join('');
    html = `<p class="note">Each upgrade is bought once and lasts until you reset. ${S.bought.size} of ${UPGRADES.length} bought.</p>` +
      `<button class="mbtn primary wide" data-act="buyall" ${affordable ? '' : 'disabled'}>Buy all ${affordable || ''} you can afford</button>` +
      avail.map(u => row('', esc(u.name), upgradeEffect(u), `<button class="buy sm" data-up="${u.id}" ${u.cost <= S.cash ? '' : 'disabled'}><span class="c">${money(u.cost)}</span></button>`)).join('') +
      (list.length > avail.length ? `<p class="note">Upgrades for mines and buildings you haven't opened yet stay hidden.</p>` : '');
  } else if (ui.tab === 'crew') {
    const t = now(), a = activeSamples();
    key = 'c' + [...S.mgr].join() + [...S.sup].join() + [...S.auto].join() + '|' + MANAGERS.map(m => (m.cost <= S.cash ? 1 : 0) + (abilityReady(m.id) ? 2 : 0)).join('') + '|' + SUPERS.map(m => m.cost <= a ? 1 : 0).join('') + Math.floor(t / 1000);
    const where = m => m.kind === 'mine' ? `${MINES[m.k].name} shaft` : m.kind === 'lift' ? 'Lift' : m.kind === 'cart' ? 'Cart' : 'Refinery';
    const open = m => (m.kind !== 'mine' || m.k < S.un) && (m.kind !== 'ref' || S.refLv > 0);
    html = `<h3>Managers</h3><p class="note">A manager runs their station, doubles it for this run and has an ability. Tap them in the mine to use it.</p>` +
      MANAGERS.map(m => {
        const ab = abilityOf(m.id), sub = `${where(m)}. x${2 + labLv(S.lab, 'mgr')}, and ${ab.name} gives x${ab.mult} for ${ab.dur}s every ${ab.cd / 60} min.`;
        let btn;
        if (!open(m)) btn = `<button class="buy sm" disabled><span class="c">Locked</span></button>`;
        else if (!S.mgr.has(m.id)) btn = `<button class="buy sm" data-mgr="${m.id}" ${m.cost <= S.cash ? '' : 'disabled'}><span class="n">Hire</span><span class="c">${money(m.cost)}</span></button>`;
        else { const al = abilityLabel(m.id); btn = `<button class="buy sm abil" data-abil="${m.id}" ${al.dis ? 'disabled' : ''}><span class="c">${esc(al.t)}</span></button>`; }
        return row(`<img class="portrait" alt="" src="${portrait('manager', TOON_KEYS[(MANAGERS.indexOf(m) + 1) % 4])}">`, esc(m.name), sub, btn);
      }).join('') +
      `<h3>Super managers</h3><p class="note">Paid with core samples and they never leave: they run their station on their own after every reset, give x${SUPER_MULT} and use their ability by themselves. Spending samples lowers your sample bonus.</p>` +
      `<div class="pbox"><div class="rs">${fmt(a)} active core samples</div></div>` +
      SUPERS.map(m => {
        const owned = S.sup.has(m.id), btn = owned ? `<button class="buy sm" disabled><span class="c">Hired</span></button>` : smpBtn(`data-sup="${m.id}"`, m.cost, 'Hire');
        return row(`<img class="portrait gold" alt="" src="${portrait('super', TOON_KEYS[SUPERS.indexOf(m) % 4])}">`, esc(m.name), `${where(m)}: runs itself, x${SUPER_MULT}, ${abilityOf(m.kind === 'mine' ? 'g0' : m.kind === 'lift' ? 'gL' : m.kind === 'cart' ? 'gC' : 'gR').name} on its own.`, btn, owned ? 'owned' : '');
      }).join('');
  } else if (ui.tab === 'gems') {
    key = 'g' + JSON.stringify(S.gems);
    const setL = gemSet(S.gems), total = GEMS.reduce((a, g) => a + (S.gems[g.id] || 0), 0);
    html = `<div class="pbox"><div class="big">${fmt(total)} gems</div><div class="rs">Full sets: ${setL}, giving ${xfmt(1 + 0.25 * setL)} on everything. A set needs every gem at the same level.</div></div>` +
      `<p class="note">Gems drop from geodes, cave-ins, rare veins and contracts. They stay through resets and expeditions.</p><div class="gems">` +
      GEMS.map(g => { const n = S.gems[g.id] || 0, l = gemLevel(n), nx = GEM_STEPS[l]; if (!gemIcons[g.id + (n ? 1 : 0)]) gemIcons[g.id + (n ? 1 : 0)] = gemIcon(g, n); return `<div class="gemc ${n ? '' : 'none'}"><img alt="" src="${gemIcons[g.id + (n ? 1 : 0)]}"><b>${g.name}</b><span class="lvl">Lv ${l}</span><span class="rs">${n} owned${nx ? `, next at ${nx}` : ''}</span><span class="rs">${l ? esc(gemText(g, l)) : esc(g.text + ' +' + Math.round(g.per * 100) + '% per level')}</span></div>`; }).join('') + `</div>`;
  } else if (ui.tab === 'stats') {
    key = 'b' + S.bought.size + S.mgr.size + S.lv.join() + activeSamples() + S.ach.size + S.frag + (S.rushEnd > now()) + Object.keys(E.act || {}).join() + Math.floor(now() / 2000);
    const minL = S.un >= NM ? Math.min(...S.lv) : 0, nx = nextMs(minL, ALL_MS), pl = planet();
    const glob = [
      ['Core samples', xfmt(E.sampM), `${fmt(activeSamples())} active, +${(sampleEff(S.lab) * 100).toFixed(2)}% each`],
      ['Star fragments', xfmt(E.fragM), `${fmt(S.frag)} fragments, +${Math.round(FRAG_EFF * 100)}% each`],
      ['Achievements', xfmt(E.achM), `${S.ach.size} of ${ACH.length}, +2% each`],
      ['Gem sets', xfmt(E.gemS * E.gemM), `${E.setL} full sets, Amethyst on all mines`],
      ['Breakthroughs', xfmt(E.btA), `${S.brk.size} of ${BREAK.length}, all-mines part`],
      ['Rich veins (Lab)', xfmt(E.rich), 'All mines'],
      ['All-mines upgrades', xfmt(E.upA), 'From the Upgrades tab'],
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
      ['Geodes', fmt(S.geodes)], ['Contracts done', fmt(S.stats.contracts)], ['Events', fmt(S.stats.events)], ['Gems found', fmt(S.stats.gems)], ['Abilities used', fmt(S.stats.abil)], ['Hurries', fmt(S.stats.hurry)],
    ];
    html = `<p class="note">Everything that multiplies your income, your achievements and your records.</p>` +
      `<table class="tbl"><tbody>${glob.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td><td class="dim">${esc(r[2])}</td></tr>`).join('')}</tbody></table>` +
      `<h3>Per mine</h3><div class="scroll"><table class="tbl"><thead><tr><th>Mine</th><th class="num">Milestones</th><th class="num">Upgrades</th><th class="num">Crew</th><th class="num">Research</th><th class="num">Total</th></tr></thead><tbody>` +
      MINES.slice(0, S.un).map((m, k) => { const L = S.lv[k]; return `<tr><td>${m.name}</td><td class="num">${xfmt(msMult(L, SHAFT_MS))}</td><td class="num">${xfmt(E.upM[k])}</td><td class="num">${xfmt(E.mgM[k] * E.smM[k])}</td><td class="num">${xfmt(E.btM[k])}</td><td class="num">${L ? xfmt(E.prodAll[k] / (m.prod * L)) : '-'}</td></tr>`; }).join('') +
      `</tbody></table></div>` +
      `<h3>Achievements: ${S.ach.size} of ${ACH.length}</h3><div class="ach">` +
      ACH.map(a => `<div class="achi ${S.ach.has(a.id) ? 'got' : ''}"><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></div>`).join('') + `</div>` +
      `<h3>Records</h3><table class="tbl"><tbody>${rec.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td></tr>`).join('')}</tbody></table>`;
  } else if (ui.tab === 'prestige') {
    const c = claimable(), a = activeSamples(), eff = sampleEff(S.lab), yl = sampleYield(S.lab, S.frag, S.gems);
    const nextLife = lifeForSamples((S.earned + c + 1) / yl);
    const fr = fragsFor(S.earned), pl = planet(), np = PLANETS[(S.planet + 1) % PLANETS.length];
    key = 'p' + c + '|' + a + '|' + JSON.stringify(S.lab) + [...S.brk].join() + '|' + S.ledgerOn + '|' + fr + '|' + S.frag + '|' + Math.floor(lifeAll() / Math.max(1, nextLife) * 50);
    const brkList = BREAK.filter(b => !S.brk.has(b.id)).slice(0, 8);
    html = `<div class="pbox"><div class="big">${fmt(a)} core samples</div><div class="rs">Each active sample adds ${(eff * 100).toFixed(2)}% to everything: ${xfmt(1 + eff * a)} now.</div></div>` +
      `<p>A reset sends your crew back to the surface. Cash, levels, mines, upgrades and managers start over. Samples, research, super managers, gems, achievements and fragments stay.</p>` +
      `<p>Earnings on this planet: <b>${money(lifeAll())}</b>. A reset now gives <b>+${fmt(c)}</b> samples (+${fmt(c * eff * 100)}% output). The next sample comes at ${money(nextLife)}.</p>` +
      `<button class="mbtn danger wide" data-act="prestige" ${c >= 1 ? '' : 'disabled'}>Reset for +${fmt(c)} samples</button>` +
      `<h3>Breakthroughs</h3><p class="note">One-off research paid with active samples. It lasts forever. ${S.brk.size} of ${BREAK.length} done.</p>` +
      brkList.map(b => row('', esc(b.name), b.kind === 'mine' ? `${MINES[b.k].name} x${b.mult}` : b.kind === 'all' ? `All mines x${b.mult}` : b.kind === 'lift' ? `Lift carries x${b.mult}` : b.kind === 'cart' ? `Cart carries x${b.mult}` : b.kind === 'ref' ? `Bars x${b.mult} value` : b.kind === 'tap' ? `Taps x${b.mult}` : `Offline earnings x${b.mult}`, smpBtn(`data-brk="${b.id}"`, b.cost))).join('') +
      `<h3>Sample Lab</h3><p class="note">Research with levels. It lasts through resets and expeditions.</p>` +
      LAB.map(n => {
        const l = labLv(S.lab, n.id), [now1, nxt] = labText(n.id, l), maxed = l >= n.max, cost = maxed ? 0 : labCost(n, l);
        const btn = maxed ? `<button class="buy sm" disabled><span class="c">Max</span></button>` : smpBtn(`data-lab="${n.id}"`, cost, 'Research');
        const tog = n.id === 'ledger' && l > 0 ? ` <button class="tog" data-act="ledger">${S.ledgerOn ? 'On' : 'Off'}</button>` : '';
        return row('', `${esc(n.name)} <span class="lvl">Lv ${l}/${n.max}</span>${tog}`, maxed ? `${esc(now1)}. Fully researched.` : `Now: ${esc(now1)}. Next: ${esc(nxt)}.`, btn);
      }).join('') +
      `<h3>Expedition</h3><div class="pbox"><div class="rt">You are on ${esc(pl.name)}</div><div class="rs">${esc(pl.text)}</div>` +
      `<div class="rs" style="margin-top:6px">${fmt(S.frag)} star fragments: ${xfmt(E.fragM)} on everything, ${xfmt(1 + FRAG_YIELD * S.frag)} core samples.</div></div>` +
      `<p>An expedition flies your company to <b>${esc(np.name)}</b>: ${esc(np.text)} It resets this run and your core samples. Research, super managers, gems, achievements and fragments stay.</p>` +
      (fr >= EXP_MIN ? `<p>Launching now gives <b>+${fr} star fragments</b>. ${fr >= Math.max(EXP_MIN, S.frag) ? 'That at least doubles your fragments, so now is a good time.' : `The next fragment comes at ${fmt(earnedForFrags(fr + 1))} earned samples.`}</p>`
        : `<p class="note">Expeditions open once you have earned ${fmt(FRAG_CFG.min)} core samples on this planet (${fmt(S.earned)} so far).</p>`) +
      `<button class="mbtn danger wide" data-act="expedition" ${fr >= EXP_MIN ? '' : 'disabled'}>Launch expedition (+${fr} fragments)</button>`;
  }
  if (key === ui.tabHTMLKey) return;
  ui.tabHTMLKey = key; el.innerHTML = html;
}
$('#otherTab').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.up) buyUpgrade(b.dataset.up);
  else if (b.dataset.mgr) hireManager(b.dataset.mgr);
  else if (b.dataset.abil) useAbility(b.dataset.abil);
  else if (b.dataset.lab) buyLab(b.dataset.lab);
  else if (b.dataset.sup) buySuper(b.dataset.sup);
  else if (b.dataset.brk) buyBreak(b.dataset.brk);
  else if (b.dataset.act === 'ledger') { S.ledgerOn = !S.ledgerOn; ui.tabHTMLKey = ''; renderTab(); }
  else if (b.dataset.act === 'expedition') { const f = fragsFor(S.earned), np = PLANETS[(S.planet + 1) % PLANETS.length]; openModal(`<h2>Launch an expedition?</h2><p>You fly to <b>${esc(np.name)}</b> and get +${f} star fragments (+${Math.round(f * FRAG_EFF * 100)}% on everything and +${Math.round(f * FRAG_YIELD * 100)}% core samples, forever). Your core samples and this run start over. Research, super managers, gems, achievements and fragments stay.</p><p class="note">${esc(np.text)}</p>`, [{ label: 'Launch', cls: 'danger', fn: expedition }, { label: 'Not yet', cls: 'primary' }]); }
  else if (b.dataset.act === 'buyall') buyAllUpgrades();
  else if (b.dataset.act === 'prestige') openModal(`<h2>Reset for core samples?</h2><p>You get +${fmt(claimable())} core samples (+${fmt(claimable() * sampleEff(S.lab) * 100)}% output, forever). Cash, levels, mines, upgrades and managers start over.${labLv(S.lab, 'union') ? ' Your hired crew stays (Union contract).' : ''}</p>`, [{ label: 'Reset and collect', cls: 'danger', fn: prestige }, { label: 'Keep playing', cls: 'primary' }]);
});
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));

// ---------- modals ----------
const modalEl = $('#modal'), mbox = $('#mbox');
let modalOpen = false;
function openModal(html, buttons) {
  mbox.innerHTML = html + '<div class="mrow">' + buttons.map((b, i) => `<button class="mbtn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('') + '</div>';
  mbox.querySelectorAll('.mbtn').forEach(el => el.onclick = () => { const b = buttons[+el.dataset.i]; if (!b.keep) closeModal(); if (b.fn) b.fn(el); });
  modalEl.hidden = false; modalOpen = true; layerOpen('modal', closeModal);
  const f = mbox.querySelector('.mbtn.primary') || mbox.querySelector('.mbtn'); if (f) f.focus();
}
function closeModal(fromBack) { if (!modalOpen) return; modalEl.hidden = true; modalOpen = false; if (fromBack !== true) layerClosed('modal'); }
modalEl.addEventListener('click', e => { if (e.target === modalEl) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && modalOpen) closeModal(); });
function welcomeModal(sec, gain, capped, manual) {
  openModal(`<h2>Welcome back</h2><p>You were away for ${fmtTime(sec)}. Your crew kept working and earned</p><p class="big">${money(gain)}</p>` + (capped ? `<p class="note">Offline earnings stop after ${offlineCap() / 3600} hours.</p>` : '') + (manual ? `<p class="note">Stations without crew only work while you tap them, so they earned nothing while you were away.</p>` : ''), [{ label: 'Collect', cls: 'primary', fn: () => SFX.buy() }]);
}
function menuModal() {
  openModal(`<h2>Strata</h2><p class="note">Version ${APP_VERSION}. Played ${fmtTime(S.play)}, ${fmt(S.taps)} taps, ${fmt(S.geodes)} geodes, ${S.runs} reset${S.runs === 1 ? '' : 's'}. Earned ${money(lifeAll())} on this planet.` +
    (cloud ? ' Progress saves to your Claude account, so it follows you between devices.' : storageOk ? ' Progress saves in this browser every 10 seconds.' : ' Saving is not available here, so use Export save to keep your progress.') + `</p><p class="note">Characters and scenery: Toon Characters and Background Elements by Kenney (kenney.nl, CC0). Font: Fredoka (SIL Open Font License).</p>`,
    [...(app.installEvt && !isStandalone() ? [{ label: 'Install app', cls: 'primary', fn: () => installApp() }] : []),
     ...(app.waiting ? [{ label: 'Update now', cls: 'primary', fn: applyUpdate }] : []),
     { label: 'Back up to file', fn: () => { save(true); toast(backupToFile() ? 'Backup saved to your downloads' : 'Your browser blocked the download. Use Export save instead.'); }, keep: true },
     { label: 'Restore from file', fn: () => restoreFromFile(d => { if (!d) { toast("That file isn't a Strata backup"); return; } closeModal(); if (d.v >= 4) applySave(d, false); else carryOver(d); toast('Backup restored'); }), keep: true },
     { label: 'Export save', fn: exportModal, keep: true }, { label: 'Import save', fn: importModal, keep: true }, { label: 'Reset everything', cls: 'danger', fn: resetModal, keep: true }, { label: 'Close', cls: 'primary' }]);
}
// the HUD shows an Install or Update button when there is something to do
function onAppState() {
  const b = $('#appBtn'); if (!b) return;
  if (app.waiting) { b.textContent = 'Update'; b.hidden = false; b.onclick = applyUpdate; }
  else if (app.installEvt && !isStandalone()) { b.textContent = 'Install'; b.hidden = false; b.onclick = () => installApp(); }
  else b.hidden = true;
}
function exportModal() {
  const code = btoa(unescape(encodeURIComponent(JSON.stringify(serialize()))));
  openModal(`<h2>Export save</h2><p class="note">Copy this code and keep it somewhere safe. Import it later to restore your mine.</p><textarea readonly id="saveCode">${code}</textarea>`,
    [{ label: 'Copy code', cls: 'primary', keep: true, fn: el => { const ta = $('#saveCode'); ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => el.textContent = 'Copied', () => el.textContent = 'Select and copy'); } catch (e) { el.textContent = 'Select and copy'; } } }, { label: 'Close' }]);
}
function importModal() {
  openModal(`<h2>Import save</h2><p class="note">Paste a code from Export save. A version 4 code replaces your mine; an older code carries its progress over.</p><textarea id="saveCode" placeholder="Paste your save code"></textarea><p class="note" id="impErr"></p>`,
    [{ label: 'Load save', cls: 'primary', keep: true, fn: () => {
      try { const d = JSON.parse(decodeURIComponent(escape(atob($('#saveCode').value.trim())))); if (!d || ![1, 2, 3, 4, 5].includes(d.v)) throw 0; if (d.v >= 4) applySave(d, false); else carryOver(d); closeModal(); }
      catch (e) { $('#impErr').textContent = "That code isn't a Strata save. Check that you copied all of it."; }
    } }, { label: 'Cancel' }]);
}
function resetModal() {
  openModal(`<h2>Reset everything?</h2><p>This wipes your mine, samples, research, super managers, gems, fragments and achievements, and can't be undone. Export your save first if you want a backup.</p>`,
    [{ label: 'Wipe everything', cls: 'danger', fn: () => { S = freshState(); S.v3done = true; crew.forEach(c => c.length = 0); shownCash = 0; refreshEco(); save(true); resize(); buildPanel(); setTab('mine'); updateUI(true); } }, { label: 'Keep playing', cls: 'primary' }]);
}

// ---------- save / load / offline ----------
let storageOk = true, loadedT = 0;
function serialize() {
  return { v: 4, t: Date.now(), cash: S.cash, life: S.life, lifePrev: S.lifePrev, un: S.un, taps: S.taps, play: S.play, geodes: S.geodes, runs: S.runs,
    lv: S.lv, stash: S.stash, shift: S.shift, lift: S.liftLv, cart: S.cartLv, ref: S.refLv, refQ: S.refQ, bin: S.bin + S.lift.cargo + S.cart.cargo, col: S.lift.col,
    bought: [...S.bought], mgr: [...S.mgr], auto: [...S.auto], sup: [...S.sup], brk: [...S.brk], gems: S.gems, cd: S.cd, act: S.act, earned: S.earned, spent: S.spent, lab: S.lab, ach: [...S.ach], frag: S.frag, planet: S.planet, exps: S.exps, allTime: S.allTime, ledgerOn: S.ledgerOn, stats: S.stats,
    contracts: S.contracts, cnt: S.cnt, nextContract: S.nextContract, nextEv: S.nextEv, buyMode: S.buyMode, muted: S.muted, seen: S.seen, goalDone: S.goalDone, rushEnd: S.rushEnd, rushMult: S.rushMult, tut: S.tut, v3done: S.v3done };
}
function num(v, d = 0) { return typeof v === 'number' && isFinite(v) && v >= 0 ? v : d; }
const ids = { up: new Set(UPGRADES.map(u => u.id)), mgr: new Set(MANAGERS.map(m => m.id)), lab: new Set(LAB.map(n => n.id)), sup: new Set(SUPERS.map(m => m.id)), brk: new Set(BREAK.map(b => b.id)), gem: new Set(GEMS.map(g => g.id)), auto: new Set(['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'gL', 'gC', 'gR']) };
function applyCommon(s, d) {
  s.lifePrev = num(d.lifePrev); s.taps = num(d.taps); s.play = num(d.play); s.geodes = num(d.geodes); s.runs = Math.floor(num(d.runs));
  s.ach = new Set((d.ach || []).filter(x => ACH.some(a => a.id === x))); s.frag = Math.floor(num(d.frag)); s.planet = Math.floor(num(d.planet)); s.exps = Math.floor(num(d.exps));
  s.ledgerOn = d.ledgerOn !== false; s.allTime = num(d.allTime, s.lifePrev + num(d.life));
  if (d.stats && typeof d.stats === 'object') for (const k in s.stats) s.stats[k] = num(d.stats[k], s.stats[k]);
  s.buyMode = clamp(Math.floor(num(d.buyMode)), 0, BUY_MODES.length - 1); s.muted = !!d.muted;
}
function applySave(d, offline, fromCloud) {
  const s = freshState();
  applyCommon(s, d);
  s.cash = num(d.cash); s.life = num(d.life);
  s.un = clamp(Math.floor(num(d.un, 1)), 1, NM);
  for (let k = 0; k < NM; k++) { s.lv[k] = Math.floor(num((d.lv || [])[k])); s.stash[k] = num((d.stash || [])[k]); s.shift[k] = Math.min(SHIFT, num((d.shift || [])[k])); }
  for (let k = 0; k < s.un; k++) s.lv[k] = Math.max(1, s.lv[k]);
  s.liftLv = Math.max(1, Math.floor(num(d.lift, 1))); s.cartLv = Math.max(1, Math.floor(num(d.cart, 1))); s.refLv = Math.floor(num(d.ref)); s.refQ = num(d.refQ);
  s.bin = num(d.bin); s.lift.col = clamp(Math.floor(num(d.col)), 0, NM - 1); s.cart.col = s.lift.col;
  s.bought = new Set((d.bought || []).filter(x => ids.up.has(x))); s.mgr = new Set((d.mgr || []).filter(x => ids.mgr.has(x))); s.auto = new Set((d.auto || []).filter(x => ids.auto.has(x)));
  s.sup = new Set((d.sup || []).filter(x => ids.sup.has(x))); s.brk = new Set((d.brk || []).filter(x => ids.brk.has(x)));
  if (d.gems && typeof d.gems === 'object') for (const id in d.gems) if (ids.gem.has(id)) s.gems[id] = Math.floor(num(d.gems[id]));
  if (d.lab && typeof d.lab === 'object') for (const id in d.lab) if (ids.lab.has(id)) s.lab[id] = clamp(Math.floor(num(d.lab[id])), 0, LAB.find(n => n.id === id).max);
  for (const o of ['cd', 'act']) if (d[o] && typeof d[o] === 'object') for (const id in d[o]) if (ids.mgr.has(id)) s[o][id] = num(d[o][id]);
  s.earned = Math.floor(num(d.earned)); s.spent = Math.min(s.earned, Math.floor(num(d.spent)));
  if (Array.isArray(d.contracts)) s.contracts = d.contracts.filter(c => c && typeof c.text === 'string' && isFinite(c.target) && isFinite(c.end) && c.reward).slice(0, CONTRACT_SLOTS);
  if (d.cnt && typeof d.cnt === 'object') { for (const k in s.cnt) if (k !== 'lv') s.cnt[k] = num(d.cnt[k]); if (Array.isArray(d.cnt.lv)) for (let k = 0; k < NM; k++) s.cnt.lv[k] = num(d.cnt.lv[k]); }
  s.nextContract = num(d.nextContract, 30); s.nextEv = num(d.nextEv, 150);
  s.seen = Math.max(s.un, Math.floor(num(d.seen, 1))); s.goalDone = !!d.goalDone; s.rushEnd = num(d.rushEnd); s.rushMult = num(d.rushMult, 1) || 1;
  s.tut = Math.floor(num(d.tut)); s.v3done = !!d.v3done;
  S = s; crew.forEach(c => c.length = 0); shownCash = S.cash;
  refreshEco(); resize(); buildPanel(); updateSound(); setTab(ui.tab); updateUI(true);
  if (offline && d.t) applyOffline((Date.now() - d.t) / 1000);
  save(!fromCloud);
}
// a v1-v3 save: samples are recomputed from its lifetime earnings (the curve changed), research is refunded, the run starts fresh
function carryOver(d) {
  const s = freshState(); applyCommon(s, d);
  const life = num(d.lifePrev) + num(d.life);
  s.lifePrev = life; s.earned = Math.floor(samplesFor(life) * sampleYield({}, s.frag, {})); s.spent = 0; s.v3done = true; s.tut = 0;
  s.stats.runStart = s.play;
  S = s; crew.forEach(c => c.length = 0); shownCash = 0;
  refreshEco(); resize(); buildPanel(); updateSound(); setTab('mine'); updateUI(true); save(true);
  toast(`Version 3 progress carried over: ${fmt(S.earned)} core samples, ${S.ach.size} achievements, ${S.frag} star fragments`);
}
function offerCarryOver(d) {
  const life = num(d.lifePrev) + num(d.life), smp = Math.floor(samplesFor(life) * sampleYield({}, Math.floor(num(d.frag)), {}));
  openModal(`<h2>Strata 4</h2><p>New art, a manual start, the refinery, contracts, events and gems. Core samples now come much more easily.</p><p>You have a version 3 mine. Carry it over to start with <b>${fmt(smp)} core samples</b> (recounted on the new curve, research refunded), ${(d.ach || []).length} achievements and ${Math.floor(num(d.frag))} star fragments. The run itself starts fresh. Your version 3 save stays untouched either way.</p>`,
    [{ label: 'Carry over', cls: 'primary', fn: () => carryOver(d) }, { label: 'Start fresh', fn: () => { S.v3done = true; save(true); } }]);
}
function applyOffline(sec) {
  if (!(sec > 10)) return;
  const used = Math.min(sec, offlineCap()), gain = baseIncome() * used * E.btO * gemMult(S.gems, 'off');
  if (gain > 0) earn(gain);
  const manual = !(isAuto('gL') && isAuto('gC'));
  if (sec > 60 && (gain > 0 || manual)) welcomeModal(sec, gain, sec > offlineCap(), manual);
}
function save(force) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(serialize())); storageOk = true; } catch (e) { storageOk = false; }
  cloudSave(force);
}
let cloud = null, cloudBusy = false, cloudLast = 0;
function withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); }
function cloudSave(force) {
  if (!cloud || cloudBusy) return;
  const t = Date.now(); if (!force && t - cloudLast < 20000) return;
  cloudBusy = true; cloudLast = t;
  Promise.resolve().then(() => cloud.set({ data: JSON.stringify(serialize()) })).catch(() => {}).finally(() => { cloudBusy = false; });
}
async function cloudInit() {
  try {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    const db = await window.claude.use('db'), user = await window.claude.use('user');
    if (!db || !user) return;
    const id = await withTimeout(Promise.resolve(user.id()), 10000); if (!id) return;
    const ref = db.doc('data/users/' + id + '/save4');
    const snap = await withTimeout(ref.get(), 10000);
    if (snap.exists) { const raw = snap.data() && snap.data().data, d = raw ? JSON.parse(raw) : null; if (d && d.v === 4 && num(d.t) > loadedT) { loadedT = d.t; applySave(d, true, true); } }
    else if (snap.metadata && snap.metadata.fromCache) return;
    else if (!S.v3done && S.life === 0 && S.runs === 0 && !modalOpen) {
      try { const old = await withTimeout(db.doc('data/users/' + id + '/save').get(), 8000); if (old.exists) { const raw = old.data() && old.data().data, d = raw ? JSON.parse(raw) : null; if (d && [1, 2, 3].includes(d.v)) offerCarryOver(d); } } catch (e) { /* no v3 cloud save */ }
    }
    cloud = ref; cloudSave(true);
  } catch (e) { /* stay on local saves */ }
}
function load() {
  let raw = null, old = null;
  try { raw = localStorage.getItem(SAVE_KEY); old = localStorage.getItem(V3_KEY); } catch (e) { storageOk = false; }
  let loaded = false;
  if (raw) { try { const d = JSON.parse(raw); loadedT = num(d.t); applySave(d, true); loaded = true; } catch (e) { /* corrupt save: start fresh */ } }
  if (!loaded) { refreshEco(); resize(); buildPanel(); setTab('mine'); updateUI(true); }
  // offer the v3 carry-over until the player chose, as long as this v4 mine is still brand new
  if (old && !S.v3done && S.runs === 0 && S.allTime < 1e6) { try { const d = JSON.parse(old); if (d && [1, 2, 3].includes(d.v)) offerCarryOver(d); } catch (e) { /* ignore */ } }
}

// ---------- wiring and main loop ----------
function updateSound() { $('#sndOn').style.display = S.muted ? 'none' : ''; $('#sndOff').style.display = S.muted ? '' : 'none'; }
$('#buyMode').onclick = () => { S.buyMode = (S.buyMode + 1) % BUY_MODES.length; audioInit(); tone(660, 0.04, 'triangle', 0.1); updateUI(true); };
$('#soundBtn').onclick = () => { S.muted = !S.muted; audioInit(); updateSound(); if (!S.muted) tone(880, 0.06, 'triangle', 0.25); };
$('#menuBtn').onclick = menuModal;
canvas.addEventListener('pointerdown', e => { if (e.button !== undefined && e.button !== 0) return; onCanvasTap(e); });
window.addEventListener('resize', () => { resize(); portraits.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
window.addEventListener('pagehide', () => save(true));
setInterval(save, 10000);
let lastNow = performance.now(), lastWall = Date.now(), uiAcc = 0, achAcc = 0, ledAcc = 0;
function frame(t) {
  let dt = (t - lastNow) / 1000; lastNow = t;
  const wall = Date.now(), wallDt = (wall - lastWall) / 1000; lastWall = wall;
  if (wallDt > 5) { applyOffline(wallDt); dt = 0; }
  dt = clamp(dt, 0, 0.25);
  refreshEco();
  let rem = dt; while (rem > 1e-6) { const h = Math.min(rem, 1 / 30); update(h); rem -= h; }
  updateFX(dt);
  shownCash = Math.abs(S.cash - shownCash) < Math.max(0.01, S.cash * 1e-6) ? S.cash : shownCash + (S.cash - shownCash) * Math.min(1, dt * 10);
  render();
  uiAcc += dt; if (uiAcc > 0.1) { uiAcc = 0; updateUI(); }
  achAcc += dt; if (achAcc > 1) { achAcc = 0; checkAch(); }
  ledAcc += dt; if (ledAcc > 2) { ledAcc = 0; ledgerTick(); }
  requestAnimationFrame(frame);
}
updateSky(); refreshEco();
load();
cloudInit();
if (document.fonts && document.fonts.load) document.fonts.load("600 12px 'Fredoka Strata'").then(() => { ui.cache.clear(); portraits.clear(); });
requestAnimationFrame(t => { lastNow = t; lastWall = Date.now(); requestAnimationFrame(frame); });
window.__strata = { get S() { return S; }, get E() { return E; }, baseIncome, buyLab, buySuper, buyBreak, expedition, checkAch, ledgerTick, ACH, buy, unlock, tapLayer, tapLift, tapCart, tapRefinery, automate, buildRefinery, save, update, applySave, carryOver, priceFor, refreshEco, buyUpgrade, hireManager, useAbility, prestige, hurry, spawnGeode, tapGeode, get geode() { return geode; }, setTab, claimable, startEvent, tapEvent, newContract, giveGem, render, resize };
