// v4 multi-run chain: resets, sample spending (Lab / breakthroughs / super managers), gems, expeditions
const { run } = require('./sim4.js'); const G = require('./src/logic.js');
const RUNS = +process.argv[2] || 16, HOURS = +process.argv[3] || 2, EXPED = process.argv[4] !== 'noexp';
const CONTRACT_SMP = +(process.env.CSMP || 0.12);   // contracts (0.5% of earned each) and rare veins (1%) add ~12% of earned per 2h run
if (process.env.K) G.SAMPLE_CFG.k = +process.env.K; if (process.env.POW) G.SAMPLE_CFG.pow = +process.env.POW; if (process.env.BASE) G.SAMPLE_CFG.base = +process.env.BASE;
let lab = {}, brk = new Set(), sup = new Set(), gems = {}, earned = 0, spent = 0, lifeExp = 0, frag = 0, planet = 0, ach = 4, tot = 0;
const gemW = G.GEMS.reduce((a, g) => a + g.w, 0);
for (let r = 1; r <= RUNS; r++) {
  const active = earned - spent;
  const o = run({ hours: HOURS, union: G.labLv(lab, 'union') > 0, X: { lab, brk, sup, gems, ach, frag, planet, samples: active } });
  lifeExp += o.life; tot += HOURS;
  for (const g of G.GEMS) gems[g.id] = (gems[g.id] || 0) + 40 * HOURS * g.w / gemW;
  const ent = Math.floor(G.samplesFor(lifeExp) * G.sampleYield(lab, frag, gems)); let gain = Math.max(0, ent - earned) + Math.floor(CONTRACT_SMP * earned); earned += gain;
  // spend: best income ratio per purchase, judged on the run's final state
  const ref = o.final; const bought = [];
  const incOf = (o2) => G.econ({ ...ref, ...o2 }).income;
  for (let i = 0; i < 80; i++) {
    const A = earned - spent, base = incOf({ lab, brk, sup, samples: A, gems, frag, ach }); let best = null;
    const consider = (c, o2, tag, bonus = 1) => { if (c > A) return; const v = incOf({ lab, brk, sup, gems, frag, ach, ...o2, samples: A - c }) / base * bonus; if (!best || v > best.v) best = { v, c, tag, o2 }; };
    for (const b of G.BREAK) if (!brk.has(b.id)) consider(b.cost, { brk: new Set([...brk, b.id]) }, b.id, b.kind === 'tap' || b.kind === 'off' ? 1.01 : 1);
    for (const s of G.SUPERS) if (!sup.has(s.id)) consider(s.cost, { sup: new Set([...sup, s.id]) }, s.id, 1.01);
    for (const n of G.LAB) { const l = G.labLv(lab, n.id); if (l >= n.max) continue; const c = G.labCost(n, l); const bonus = n.id === 'union' ? 2 : n.id === 'survey' ? 1.04 : n.id === 'start' ? 1.03 : ['night', 'eye', 'tap', 'auto', 'ledger'].includes(n.id) ? 1.01 : 1; consider(c, { lab: { ...lab, [n.id]: l + 1 } }, n.id + (l + 1), bonus); }
    if (!best || best.v < 1.01) break;
    spent += best.c; bought.push(best.tag); if (best.o2.lab) lab = best.o2.lab; if (best.o2.brk) brk = best.o2.brk; if (best.o2.sup) sup = best.o2.sup;
  }
  const fr = G.fragsFor(earned); let exp = '';
  if (EXPED && fr >= Math.max(+(process.env.EXPMIN || 4), frag)) { frag += fr; exp = ` >>> EXPEDITION +${fr} (total ${frag}) to ${G.PLANETS[(planet + 1) % 5].name}`; earned = 0; spent = 0; lifeExp = 0; planet++; }
  ach = Math.min(55, ach + 3);
  console.log(`run${String(r).padStart(2)} t=${String(tot).padStart(3)}h ${G.PLANETS[planet % 5].name.padEnd(7)} act ${String(active).padStart(7)} | open ${o.open.join(' ').padEnd(20)} | inc ${o.income.toExponential(1)} | +${gain} smp (earned ${earned}) | bought ${bought.join(' ')}${exp}`);
}
console.log('final lab', JSON.stringify(lab), 'brk', brk.size, 'sup', sup.size);
