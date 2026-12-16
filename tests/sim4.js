// v4 rate-model simulator: one run with greedy ROI buying (automation, levels, refinery, upgrades, managers)
const G = require('./src/logic.js');
const MANUAL = +(process.env.MANUAL || 0.6);   // share of a manual station's output the player keeps going by tapping
function run(opt = {}) {
  const hours = opt.hours || 2, keepAuto = !!opt.union, X = opt.X || {};
  const st = { lv: new Array(8).fill(0), un: 1, lift: 1, cart: 1, ref: 0, bought: new Set(), mgr: new Set(), auto: new Set(), sup: X.sup || new Set(), brk: X.brk || new Set(),
    lab: X.lab || {}, ach: X.ach || 0, frag: X.frag || 0, planet: X.planet || 0, samples: X.samples || 0, gems: X.gems || {}, boost: 1 };
  const hs = G.HEAD_START[G.labLv(st.lab, 'start')];
  let cash = hs.cash, life = 0, t = 0; st.lv[0] = 1; for (let k = 1; k < hs.un; k++) st.lv[k] = 1; st.un = Math.max(1, hs.un);
  for (const s of st.sup) { const m = G.SUPERS.find(x => x.id === s); if (m) st.auto.add(m.kind === 'mine' ? 'g' + m.k : m.kind === 'lift' ? 'gL' : m.kind === 'cart' ? 'gC' : 'gR'); }
  if (keepAuto) for (const id of ['gL', 'gC', 'g0']) st.auto.add(id);
  const out = { open: [], inc: {}, buys: 0, autoT: {}, refT: null };
  const inc = s => { const a = G.econ(s), all = G.econ({ ...s, auto: null }); return a.income + MANUAL * Math.max(0, all.income - a.income); };
  const clone = () => ({ ...st, lv: [...st.lv], bought: new Set(st.bought), mgr: new Set(st.mgr), auto: new Set(st.auto) });
  while (t < hours * 3600) {
    let e0 = inc(st); if (t < 90) e0 += 2.5;    // early tapping
    cash += e0; life += e0; t += 1;
    for (let g = 0; g < 200; g++) {
      e0 = inc(st);
      if (st.un < 8) { const U = G.MINES[st.un].cost; if (U <= 180 * Math.max(e0, 0.1)) { if (cash >= U) { cash -= U; st.lv[st.un] = 1; st.un++; out.open.push(Math.round(t / 60)); continue; } else break; } }
      // automation first: a player hires a crew as soon as they can afford it
      let did = false;
      for (const id of ['gC', 'gL', ...st.lv.map((_, k) => 'g' + k).slice(0, st.un), 'gR']) { if (st.auto.has(id) || (id === 'gR' && !st.ref)) continue; const c = G.autoCost(id === 'gL' ? 'lift' : id === 'gC' ? 'cart' : id === 'gR' ? 'ref' : id); if (cash >= c && c <= Math.max(cash * 0.9, 30)) { cash -= c; st.auto.add(id); out.autoT[id] = Math.round(t); did = true; break; } }
      if (did) continue;
      const opts = [];
      for (let k = 0; k < st.un; k++) { const L = st.lv[k], c0 = G.shaftCost0(k, L), r = G.MINES[k].r, nm = G.nextMs(L, G.SHAFT_MS), n = nm ? nm[0] - L : 1; for (const m of new Set([1, n])) { const s = clone(); s.lv[k] += m; opts.push({ c: G.geo(c0, r, m), s }); } }
      for (const key of ['lift', 'cart']) { const L = st[key], c0 = key === 'lift' ? G.liftCost0(L) : G.cartCost0(L), r = G[key === 'lift' ? 'LIFT' : 'CART'].r, nm = G.nextMs(L, G.STATION_MS), n = nm ? nm[0] - L : 1; for (const m of new Set([1, n])) { const s = clone(); s[key] += m; opts.push({ c: G.geo(c0, r, m), s }); } }
      if (st.ref === 0) { const s = clone(); s.ref = 1; opts.push({ c: G.REF.build, s, up: true, ref: 1 }); }
      else { const L = st.ref, c0 = G.refCost0(L), nm = G.nextMs(L, G.STATION_MS), n = nm ? nm[0] - L : 1; for (const m of new Set([1, n])) { const s = clone(); s.ref += m; opts.push({ c: G.geo(c0, G.REF.r, m), s }); } }
      for (const m of G.MANAGERS) { if (st.mgr.has(m.id)) continue; if (m.kind === 'mine' && m.k >= st.un) continue; if (m.kind === 'ref' && !st.ref) continue; const s = clone(); s.mgr.add(m.id); opts.push({ c: m.cost, s, up: true }); }
      for (const u of G.UPGRADES) { if (st.bought.has(u.id)) continue; if (u.cost > cash + 600 * e0) break; if (u.kind === 'mine' && u.k >= st.un) continue; const s = clone(); s.bought.add(u.id); opts.push({ c: u.cost, s, up: true }); }
      let best = null, bs = -1;
      for (const o of opts) { if (o.c > cash + 300 * Math.max(e0, 1)) continue; const sc = (inc(o.s) - e0) / o.c * (o.auto ? 3 : 1); if (sc > bs) { bs = sc; best = o; } }
      if (!best || bs <= 0) best = opts.filter(o => !o.up).sort((a, b) => a.c - b.c)[0];
      if (best && cash >= best.c) { cash -= best.c; Object.assign(st, { lv: best.s.lv, lift: best.s.lift, cart: best.s.cart, ref: best.s.ref, bought: best.s.bought, mgr: best.s.mgr, auto: best.s.auto }); out.buys++; if (best.auto && !out.autoT[best.auto]) out.autoT[best.auto] = Math.round(t); if (best.ref && !out.refT) out.refT = Math.round(t / 60); } else break;
    }
    for (const m of [5, 10, 15, 30, 60, 90, 120, 180, 240, 300, 480]) if (t === m * 60) out.inc[m] = inc(st).toExponential(1);
  }
  out.life = life; out.final = st; out.lv = st.lv.join(','); out.income = inc(st);
  const e = G.econ(st); out.share = e.prod.map(p => Math.round(100 * p / Math.max(1e-300, e.mine))).join(',');
  out.refShare = e.refUse > 0 ? ((e.barV - 1) * e.refUse / e.income * 100).toFixed(0) + '%' : '-';
  return out;
}
module.exports = { run };
if (require.main === module) {
  const o = run({ hours: +(process.argv[2] || 2) });
  console.log('open (min):', o.open.join(' '), '| auto (s):', JSON.stringify(o.autoT), '| refinery min', o.refT);
  console.log('income:', JSON.stringify(o.inc), '| life', o.life.toExponential(2), '| samples', G.samplesFor(o.life), '| lv', o.lv, '| share', o.share, '| ref', o.refShare);
}
