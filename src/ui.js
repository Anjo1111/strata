// ---------- UI: HUD, dialogs, saves, settings, main loop ----------
const ui = { cache: new Map(), sheet: null, sheetPage: null, sheetKey: '', stBuilt: null, stF: null, stCrewKey: '', stDeltaKey: '' };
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
function iconLift() { return iconCanvas(x => { x.fillStyle = '#2A2018'; rrect(x, 0, 0, 24, 24, 5); x.fill(); x.save(); x.translate(12 - LIFT_X, -10); drawCage(x, 32, 0.7, BIOME[0].ore); drawCageFront(x, 32); x.restore(); }); }
function iconCart() { return iconCanvas(x => { x.fillStyle = '#5E8F4A'; rrect(x, 0, 0, 24, 24, 5); x.fill(); x.save(); x.translate(12 - 50, -SURF + 19); drawCartBody(x, 50, 0.8, BIOME[3].ore, 0); x.restore(); }); }
function iconRef() { return iconCanvas(x => { x.fillStyle = '#7FB6E0'; rrect(x, 0, 0, 24, 24, 5); x.fill(); x.save(); x.translate(12 - (REF_X + 16) * 0.62, -SURF * 0.62 + 22); x.scale(0.62, 0.62); drawRefinery(x, true, 1, 1, 0); x.restore(); }); }
function msInfo(L, list) { const nx = nextMs(L, list); if (!nx) return { p: 1, t: 'All milestones reached' }; const prev = [0].concat(list.map(e => e[0])).filter(m => m <= L).pop(); return { p: (L - prev) / (nx[0] - prev), t: `x${nx[1]} at Lv ${nx[0]}` }; }
function abilityLabel(id) {
  const a = abilityOf(id), t = now();
  if ((S.act[id] || 0) > t) return { t: `${a.name} ${fmtTime((S.act[id] - t) / 1000)}`, dis: true };
  if ((S.cd[id] || 0) > t) return { t: `${a.name} in ${fmtTime((S.cd[id] - t) / 1000)}`, dis: true };
  return { t: `${a.name}: x${a.mult} for ${a.dur}s`, dis: false };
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
  const sc = 48 * d / 26; x.setTransform(sc, 0, 0, sc, 0, 0); x.fillStyle = lk === 'super' ? '#FFE9A8' : lk === 'manager' ? '#E6DAF2' : '#E8D4B0'; x.fillRect(0, 0, 26, 26);
  drawToon(x, 13, 33, 0.3, { key: L.key, shirt: L.shirt, pants: L.pants, anim: 'idle', hat: L.hat, onBody: L.tie ? tieOn(L.tie) : null, face: L.face }, sc);
  const url = c.toDataURL(); portraits.set(id, url); return url;
}
function gemIcon(g, n) { const d = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas'); c.width = 40 * d; c.height = 40 * d; const x = c.getContext('2d'); x.scale(40 * d / 24, 40 * d / 24); x.globalAlpha = n ? 1 : 0.28; gem(x, 12, 11, 8.5, [g.col, shade(g.col, 0.45), shade(g.col, -0.3)], 0); return c.toDataURL(); }
const gemIcons = {};
// v4 names kept as thin wrappers
function buildPanel() { layoutOverlay(); ui.stBuilt = null; ui.sheetKey = ''; renderSheet(true); }
function renderTab() { ui.sheetKey = ''; ui.stCrewKey = ''; renderSheet(true); }
function setTab(t) { if (t === 'mine') closeSheet(); else openSheet(t === 'prestige' ? 'reset' : t === 'stats' ? 'more' : t, t === 'stats' ? 'stats' : undefined); }
function flashCard(type, k) {
  const id = type === 'shaft' ? 'g' + k : type === 'lift' ? 'gL' : type === 'cart' ? 'gC' : 'gR';
  if (type === 'locked' || (type === 'shaft' && k >= S.un)) { flashControl('open'); return; }
  if (type === 'ref' && S.refLv <= 0) { flashControl('build'); return; }
  const el = OV.els.get('lv-' + id); if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}

// ---------- goal ribbon ----------
function goalInfo() {
  if (S.tut === 0) return { t: 'Tap the Copper shaft so the miner starts a shift', p: 0, go: tutorShowNow };
  if (S.tut === 1) return { t: 'Tap the lift to bring the ore up', p: 0.15, go: tutorShowNow };
  if (S.tut === 2) return { t: 'Tap the cart to sell the ore at the market', p: 0.3, go: tutorShowNow };
  if (S.tut === 3) return { t: `Hire a cart driver with the round + next to the Cart (${money(autoCost('cart'))})`, p: S.cash / autoCost('cart'), go: () => flashControl('cr-gC') };
  if (S.tut === 4) return { t: `Hire a lift operator with the round + next to the Lift (${money(autoCost('lift'))})`, p: S.cash / autoCost('lift'), go: () => flashControl('cr-gL') };
  if (S.tut === 5) return { t: `Hire a foreman for the Copper shaft (${money(autoCost('g0'))})`, p: S.cash / autoCost('g0'), go: () => flashControl('cr-g0') };
  if (S.tut === 6) return { t: 'Tap the Copper level button to see its upgrades', p: 0.6, go: () => flashControl('lv-g0') };
  if (S.tut === 7) return { t: 'Buy a level for the Copper shaft', p: 0.7, go: () => openStation('g0') };
  for (let k = 0; k < S.un; k++) if (!isAuto('g' + k)) { const c = autoCost('g' + k); if (S.cash >= c * 0.3) return { t: `The ${MINES[k].name} shaft only digs while you tap it. A foreman costs ${money(c)}`, p: S.cash / c, go: () => flashControl('cr-g' + k) }; }
  if (S.refLv === 0 && S.un >= 3) return { t: `Build the refinery (${money(REF.build)}): bars sell for x${fmt(E.barV)}`, p: S.cash / REF.build, go: () => openStation('gR') };
  if (S.un < NM) { const d = MINES[S.un]; return { t: `Next: open the ${d.name} shaft (${money(Math.min(S.cash, d.cost))} of ${money(d.cost)})`, p: S.cash / d.cost, go: () => flashControl('open') }; }
  const c = claimable(), a = activeSamples(), fr = fragsFor(S.earned);
  if (fr >= Math.max(EXP_MIN, S.frag)) return { t: `An expedition now gives +${fr} star fragments`, p: 1, go: () => openSheet('reset', 'planets') };
  if (c >= Math.max(10, a * 0.5)) return { t: `Reset now for +${fmt(c)} core samples (+${fmt(c * sampleEff(S.lab) * 100)}% output)`, p: 1, go: () => openSheet('reset') };
  const minL = Math.min(...S.lv), nx = nextMs(minL, ALL_MS);
  if (nx) return { t: `Next: all shafts Lv ${nx[0]} for x${nx[1]} on every mine (lowest is Lv ${minL})`, p: minL / nx[0], go: () => openStation('g' + S.lv.indexOf(minL)) };
  return { t: 'Every milestone reached. Reset to grow further.', p: 1, go: () => openSheet('reset') };
}
$('#goal').onclick = () => { audioInit(); SFX.click(); const gi = goalInfo(); if (gi.go) gi.go(); };

// ---------- per-frame UI update (10 times a second) ----------
function updateUI(force) {
  setText($('#cash'), 'cash', money(shownCash));
  const manualAny = !(isAuto('gL') && isAuto('gC')) || MINES.some((_, k) => k < S.un && !isAuto('g' + k));
  setText($('#rate'), 'rate', money(E.income) + ' per second' + (manualAny ? ', more while you tap' : '') + (S.rushEnd > now() ? `  (x${S.rushMult} rush)` : ''));
  const gi = goalInfo(); setText($('#goalText'), 'goal', gi.t); $('#goalFill').style.width = (clamp(gi.p, 0, 1) * 100).toFixed(1) + '%';
  // dock badges
  const upN = UPGRADES.filter(u => !S.bought.has(u.id) && upgradeAvailable(u) && u.cost <= S.cash).length;
  const crN = MANAGERS.filter(m => !S.mgr.has(m.id) && (m.kind !== 'mine' || m.k < S.un) && (m.kind !== 'ref' || S.refLv > 0) && m.cost <= S.cash).length + SUPERS.filter(m => !S.sup.has(m.id) && m.cost <= activeSamples()).length;
  setText($('#bdg-upgrades'), 'bu', upN ? String(upN) : ''); setText($('#bdg-crew'), 'bmg', crN ? String(crN) : '');
  const dm = dailyState(), claimN = dm ? dm.list.filter(m => !m.claimed && missionProg(m) >= m.target).length + (dm.list.every(m => m.claimed) && !dm.chest ? 1 : 0) : 0;
  setText($('#bdg-tasks'), 'bt', claimN ? String(claimN) : S.contracts.length ? String(S.contracts.length) : ''); $('#bdg-tasks').classList.toggle('go', claimN > 0);
  const craftN = GEMS.slice(0, -1).filter(g => (S.gems[g.id] || 0) >= CRAFT_N).length;
  setText($('#bdg-gems'), 'bg', S.gemNew ? '+' + S.gemNew : craftN ? String(craftN) : '');
  const cl = claimable(), frb = fragsFor(S.earned), go = frb >= Math.max(EXP_MIN, S.frag);
  setText($('#bdg-reset'), 'bp', go ? 'Go!' : cl >= Math.max(10, activeSamples() * 0.5) ? '+' + fmt(cl) : ''); $('#bdg-reset').classList.toggle('go', go);
  setText($('#bdg-more'), 'bmo', app.waiting ? '1' : '');
  if (E.income > (S.stats.best || 0) && !(S.rushEnd > now())) S.stats.best = E.income;
  updateOverlay(force);
  if (ui.sheet && (force || ui.sheet.startsWith('st:') || (clock * 10 | 0) % 5 === 0)) renderSheet(false);
  tutorTick(force);
  if (!S.goalDone && S.un >= NM) { S.goalDone = true; save(true); fxConfetti(); openModal(`<h2>All eight mines open</h2><p>You reached Mythril. Push every shaft to the next all-shafts milestone, or reset for core samples to start a faster run.</p>`, [{ label: 'Keep digging', cls: 'primary', fn: () => SFX.fanfare() }]); }
}

// ---------- dialogs ----------
const modalEl = $('#modal'), mbox = $('#mbox');
let modalOpen = false;
function openModal(html, buttons) {
  mbox.innerHTML = html + '<div class="mrow">' + buttons.map((b, i) => `<button class="mbtn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('') + '</div>';
  mbox.querySelectorAll('.mbtn').forEach(el => el.onclick = () => { const b = buttons[+el.dataset.i]; SFX.click(); if (!b.keep) closeModal(); if (b.fn) b.fn(el); });
  modalEl.hidden = false; modalOpen = true; layerOpen('modal', closeModal);
  const f = mbox.querySelector('.mbtn.primary') || mbox.querySelector('.mbtn'); if (f) f.focus();
}
function closeModal(fromBack) { if (!modalOpen) return; modalEl.hidden = true; modalOpen = false; if (fromBack !== true) layerClosed('modal'); }
modalEl.addEventListener('click', e => { if (e.target === modalEl) closeModal(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (modalOpen) closeModal(); else if (ui.sheet) closeSheet();
});
// a short report after time away
function welcomeModal(sec, gain, capped, manual) {
  const used = Math.min(sec, offlineCap());
  const rows = [['Away for', fmtTime(sec)], ['Crew worked for', fmtTime(used) + (capped ? ' (the limit)' : '')], ['Income while away', money(gain / Math.max(1, used)) + '/s']];
  const dm = dailyState(), open = dm ? dm.list.filter(m => !m.claimed && missionProg(m) >= m.target).length : 0;
  openModal(`<h2>Welcome back</h2><p>Your crew kept working and earned</p><p class="big">${money(gain)}</p>` +
    `<table class="tbl"><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td></tr>`).join('')}</tbody></table>` +
    (capped ? `<p class="note">Offline earnings stop after ${offlineCap() / 3600} hours. The Night shift research in the Sample Lab makes that longer.</p>` : '') +
    (manual ? `<p class="note">Stations without crew only work while you tap them, so they earned nothing while you were away.</p>` : '') +
    (open ? `<p class="note">${open} daily mission${open === 1 ? ' is' : 's are'} ready to claim in Tasks.</p>` : ''),
    [{ label: 'Collect', cls: 'primary', fn: () => { SFX.coins(); fxCoinsFromCenter(10); } }]);
}
function exportModal() {
  const code = btoa(unescape(encodeURIComponent(JSON.stringify(serialize()))));
  openModal(`<h2>Copy save code</h2><p class="note">Copy this code and keep it somewhere safe. Paste it later, here or in the other version of Strata, to restore your mine.</p><textarea readonly id="saveCode">${code}</textarea>`,
    [{ label: 'Copy code', cls: 'primary', keep: true, fn: el => { const ta = $('#saveCode'); ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => el.textContent = 'Copied', () => el.textContent = 'Select and copy'); } catch (e) { el.textContent = 'Select and copy'; } } }, { label: 'Close' }]);
}
function importModal() {
  openModal(`<h2>Paste a save code</h2><p class="note">Paste a code from Copy save code. It replaces your mine. A code from version 3 or older carries its progress over.</p><textarea id="saveCode" placeholder="Paste your save code"></textarea><p class="note" id="impErr"></p>`,
    [{ label: 'Load save', cls: 'primary', keep: true, fn: () => { const d = parseBackup($('#saveCode').value); if (!d) { $('#impErr').textContent = "That code isn't a Strata save. Check that you copied all of it."; return; } closeModal(); loadBackup(d); } }, { label: 'Cancel' }]);
}
function loadBackup(d) { if (d.v >= 4) applySave(d, false); else carryOver(d); toast('Save loaded'); closeSheet(); }
function resetModal() {
  openModal(`<h2>Reset everything?</h2><p>This wipes your mine, samples, research, super managers, gems, fragments, missions and achievements, and can't be undone. Save a backup file first if you might want it back.</p>`,
    [{ label: 'Wipe everything', cls: 'danger', fn: () => { const set = S.set; S = freshState(); S.v3done = true; S.v5seen = true; S.set = set; crew.forEach(c => c.length = 0); shownCash = 0; refreshEco(); save(true); resize(); closeSheet(); buildPanel(); updateUI(true); } }, { label: 'Keep playing', cls: 'primary' }]);
}

// ---------- settings ----------
const SYS_REDUCED = REDUCED;
function applySettings() {
  const st = S.set;
  REDUCED = SYS_REDUCED || st.lowfx; FMT_SCI = !!st.sci;
  document.body.classList.toggle('lowfx', !!st.lowfx);
  setVolume(S.muted ? 0 : st.vol);
  ui.cache.clear(); updateSound(); resize();
}
function setSetting(id) {
  const st = S.set; audioInit();
  if (id === 'mute') S.muted = !S.muted;
  else if (id === 'vib') { st.vib = !st.vib; if (st.vib) vibrate(20); }
  else if (id === 'fmt0') st.sci = false; else if (id === 'fmt1') st.sci = true;
  else if (id === 'lowfx') st.lowfx = !st.lowfx;
  else if (id === 'hints') { st.hints = !st.hints; tutorTick(true); }
  applySettings(); SFX.click(); renderSheet(true); save();
}
function updateSound() { $('#sndOn').style.display = S.muted ? 'none' : ''; $('#sndOff').style.display = S.muted ? '' : 'none'; }

// ---------- save / load / offline ----------
let storageOk = true, loadedT = 0;
function serialize() {
  return { v: 5, t: Date.now(), cash: S.cash, life: S.life, lifePrev: S.lifePrev, un: S.un, taps: S.taps, play: S.play, geodes: S.geodes, runs: S.runs,
    lv: S.lv, stash: S.stash, shift: S.shift, lift: S.liftLv, cart: S.cartLv, ref: S.refLv, refQ: S.refQ, bin: S.bin + S.lift.cargo + S.cart.cargo, col: S.lift.col,
    bought: [...S.bought], mgr: [...S.mgr], auto: [...S.auto], sup: [...S.sup], brk: [...S.brk], gems: S.gems, cd: S.cd, act: S.act, earned: S.earned, spent: S.spent, lab: S.lab, ach: [...S.ach], frag: S.frag, planet: S.planet, exps: S.exps, allTime: S.allTime, ledgerOn: S.ledgerOn, stats: S.stats,
    contracts: S.contracts, cnt: S.cnt, nextContract: S.nextContract, nextEv: S.nextEv, buyMode: S.buyMode, muted: S.muted, seen: S.seen, goalDone: S.goalDone, rushEnd: S.rushEnd, rushMult: S.rushMult, tut: S.tut, v3done: S.v3done,
    set: S.set, daily: S.daily, cards: [...S.cards], v5seen: S.v5seen };
}
function num(v, d = 0) { return typeof v === 'number' && isFinite(v) && v >= 0 ? v : d; }
const ids = { up: new Set(UPGRADES.map(u => u.id)), mgr: new Set(MANAGERS.map(m => m.id)), lab: new Set(LAB.map(n => n.id)), sup: new Set(SUPERS.map(m => m.id)), brk: new Set(BREAK.map(b => b.id)), gem: new Set(GEMS.map(g => g.id)), auto: new Set(STATIONS) };
function applyCommon(s, d) {
  s.lifePrev = num(d.lifePrev); s.taps = num(d.taps); s.play = num(d.play); s.geodes = num(d.geodes); s.runs = Math.floor(num(d.runs));
  s.ach = new Set((d.ach || []).filter(x => ACH.some(a => a.id === x))); s.frag = Math.floor(num(d.frag)); s.planet = Math.floor(num(d.planet)); s.exps = Math.floor(num(d.exps));
  s.ledgerOn = d.ledgerOn !== false; s.allTime = num(d.allTime, s.lifePrev + num(d.life));
  if (d.stats && typeof d.stats === 'object') for (const k in s.stats) s.stats[k] = num(d.stats[k], s.stats[k]);
  s.buyMode = clamp(Math.floor(num(d.buyMode)), 0, BUY_MODES.length - 1); s.muted = !!d.muted;
  if (d.set && typeof d.set === 'object') { const st = s.set; st.vol = clamp(num(d.set.vol, st.vol), 0, 1); st.vib = d.set.vib !== false; st.sci = !!d.set.sci; st.lowfx = !!d.set.lowfx; st.hints = d.set.hints !== false; }
  s.daily = sanitizeDaily(d.daily); s.cards = new Set(Array.isArray(d.cards) ? d.cards.filter(x => typeof x === 'string') : []);
  s.v5seen = !!d.v5seen;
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
  if (d.v === 4) s.tut = s.tut >= 6 ? TUT_DONE : s.tut;   // version 4 players already know the basics
  S = s; crew.forEach(c => c.length = 0); shownCash = S.cash;
  if (d.v === 4) markKnownCards();
  applySettings(); refreshEco(); resize(); closeSheet(); buildPanel(); updateSound(); updateUI(true);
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
  applySettings(); refreshEco(); resize(); closeSheet(); buildPanel(); updateSound(); updateUI(true); save(true);
  toast(`Version 3 progress carried over: ${fmt(S.earned)} core samples, ${S.ach.size} achievements, ${S.frag} star fragments`);
}
function offerCarryOver(d) {
  const life = num(d.lifePrev) + num(d.life), smp = Math.floor(samplesFor(life) * sampleYield({}, Math.floor(num(d.frag)), {}));
  openModal(`<h2>Strata ${APP_VERSION}</h2><p>New art, a manual start, the refinery, contracts, events and gems. Core samples now come much more easily.</p><p>You have a version 3 mine. Carry it over to start with <b>${fmt(smp)} core samples</b> (recounted on the new curve, research refunded), ${(d.ach || []).length} achievements and ${Math.floor(num(d.frag))} star fragments. The run itself starts fresh. Your version 3 save stays untouched either way.</p>`,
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
    if (PWA_BUILD || !window.claude || typeof window.claude.use !== 'function') return;
    const db = await window.claude.use('db'), user = await window.claude.use('user');
    if (!db || !user) return;
    const id = await withTimeout(Promise.resolve(user.id()), 10000); if (!id) return;
    const ref = db.doc('data/users/' + id + '/save4');
    const snap = await withTimeout(ref.get(), 10000);
    if (snap.exists) { const raw = snap.data() && snap.data().data, d = raw ? JSON.parse(raw) : null; if (d && d.v >= 4 && num(d.t) > loadedT) { loadedT = d.t; applySave(d, true, true); } }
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
  if (!loaded) { applySettings(); refreshEco(); resize(); buildPanel(); updateUI(true); }
  // offer the v3 carry-over until the player chose, as long as this mine is still brand new
  if (old && !S.v3done && S.runs === 0 && S.allTime < 1e6) { try { const d = JSON.parse(old); if (d && [1, 2, 3].includes(d.v)) offerCarryOver(d); } catch (e) { /* ignore */ } }
}

// ---------- the HUD Install / Update button ----------
function onAppState() {
  const b = $('#appBtn'); if (!b) return;
  if (app.waiting) { b.textContent = 'Update'; b.hidden = false; b.onclick = applyUpdate; }
  else if (app.installEvt && !isStandalone()) { b.textContent = 'Install'; b.hidden = false; b.onclick = () => installApp(); }
  else b.hidden = true;
  if (ui.sheet === 'more') renderSheet(true);
}

// ---------- wiring and main loop ----------
$('#soundBtn').onclick = () => { S.muted = !S.muted; audioInit(); applySettings(); if (!S.muted) SFX.click(); save(); };
$('#setBtn').onclick = () => { if (ui.sheet === 'more' && ui.sheetPage === 'settings') closeSheet(); else openSheet('more', 'settings'); };
canvas.addEventListener('pointerdown', e => { if (e.button !== undefined && e.button !== 0) return; onCanvasTap(e); });
window.addEventListener('resize', () => { resize(); portraits.clear(); });
if (window.ResizeObserver) new ResizeObserver(() => resize()).observe($('#sceneWrap'));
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
  updateFX(dt); updateScreenFX(dt);
  shownCash = Math.abs(S.cash - shownCash) < Math.max(0.01, S.cash * 1e-6) ? S.cash : shownCash + (S.cash - shownCash) * Math.min(1, dt * 10);
  render();
  uiAcc += dt; if (uiAcc > 0.1) { uiAcc = 0; updateUI(); }
  achAcc += dt; if (achAcc > 1) { achAcc = 0; checkAch(); dailyTick(); cardsTick(); }
  ledAcc += dt; if (ledAcc > 2) { ledAcc = 0; ledgerTick(); }
  requestAnimationFrame(frame);
}
updateSky(); refreshEco();
load();
cloudInit();
if (document.fonts && document.fonts.load) document.fonts.load("600 12px 'Fredoka Strata'").then(() => { ui.cache.clear(); portraits.clear(); updateUI(true); });
requestAnimationFrame(t => { lastNow = t; lastWall = Date.now(); requestAnimationFrame(frame); });
onAppState();
window.__strata = { get S() { return S; }, get E() { return E; }, get ui() { return ui; }, baseIncome, buyLab, buySuper, buyBreak, expedition, checkAch, ledgerTick, ACH, buy, unlock, tapLayer, tapLift, tapCart, tapRefinery, automate, buildRefinery, save, update, applySave, carryOver, priceFor, refreshEco, buyUpgrade, hireManager, useAbility, prestige, hurry, spawnGeode, tapGeode, get geode() { return geode; }, setTab, claimable, startEvent, tapEvent, newContract, giveGem, render, resize,
  openSheet, closeSheet, openStation, layoutOverlay, updateOverlay, dailyState, claimMission, openChest, craftGem, missionProg, tutorTick, serialize, setSetting, fxConfetti };
