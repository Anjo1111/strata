# v4 balance bot: plays the real game loop (fast-forwarded) with a simple greedy player model
import asyncio, json, sys
from playwright.async_api import async_playwright
JS = r'''async ([mins, dt, activeMin]) => {
 const st = __strata, S = () => st.S, ev = [], out = []; let t = 0;
 S().buyMode = 0;
 const steps = Math.round(mins * 60 / dt), tapEvery = Math.round(0.35 / dt);
 const AUTO = id => isAuto(id);
 for (let step = 0; step < steps; step++) {
   const s = S(), active = t < activeMin * 60;
   if (active && step % tapEvery === 0) {
     for (let k = s.un - 1; k >= 0; k--) if (!AUTO('g' + k)) { st.tapLayer(k, 110, 92 + 62 * k + 40); break; }
     if (!AUTO('gL') && s.lift.phase === 'wait') st.tapLift();
     if (!AUTO('gC') && s.cart.phase === 'wait' && s.bin > 0.01) st.tapCart();
     if (s.refLv > 0 && !AUTO('gR') && s.refBurn <= 0 && s.refQ > 0.01) st.tapRefinery();
   }
   if (step % Math.round(1 / dt) === 0) {
     if (st.geode && Math.random() < 0.5) st.tapGeode();
     if (s.ev && s.ev.type === 'cave') st.tapEvent(96, 92 + 62 * s.ev.k + 46);
     if (s.ev && s.ev.type === 'vein' && Math.random() < 0.5) st.tapEvent(140, 92 + 62 * s.ev.k + 34);
     if (s.ev && s.ev.type === 'inv' && s.ev.st === 'wait' && Math.random() < 0.5) st.tapEvent(s.ev.x, 74);
   }
   st.refreshEco(); st.update(dt); t += dt;
   if (step % Math.round(1 / dt) === 0) {
     st.refreshEco();
     for (let g = 0; g < 60; g++) {
       const s = S(), E = st.E, inc = Math.max(E.income, 0.5);
       // automation first
       let did = false;
       for (const id of ['gC', 'gL', ...MINES.map((_, k) => 'g' + k).slice(0, s.un), ...(s.refLv ? ['gR'] : [])]) { if (AUTO(id)) continue; const c = autoCost(id === 'gL' ? 'lift' : id === 'gC' ? 'cart' : id === 'gR' ? 'ref' : id); if (s.cash >= c) { st.automate(id); ev.push([+(t / 60).toFixed(1), 'auto ' + id]); did = true; break; } }
       if (did) continue;
       if (s.un < MINES.length) { const U = MINES[s.un].cost; if (U <= 180 * inc) { if (s.cash >= U) { st.unlock(s.un); ev.push([+(t / 60).toFixed(1), 'open ' + MINES[s.un - 1].name]); st.refreshEco(); continue; } else break; } }
       const base = { lv: [...s.lv], un: s.un, lift: s.liftLv, cart: s.cartLv, ref: s.refLv, bought: new Set(s.bought), mgr: new Set(s.mgr), auto: autoSet(), sup: s.sup, brk: s.brk, lab: s.lab, ach: s.ach.size, frag: s.frag, planet: s.planet, samples: s.earned - s.spent, gems: s.gems, boost: 1, act: {} };
       const e0 = econ(base).income; let best = null, bs = 0;
       const tryOpt = (c, mod, act) => { if (c > s.cash + 300 * Math.max(e0, 1)) return; const b2 = { ...base, lv: [...base.lv], bought: new Set(base.bought), mgr: new Set(base.mgr) }; mod(b2); const sc = (econ(b2).income - e0) / c; if (sc > bs) { bs = sc; best = { c, act }; } };
       for (let k = 0; k < s.un; k++) { const c = shaftCost0(k, s.lv[k]); tryOpt(c, b => b.lv[k]++, () => st.buy('shaft', k)); const nm = nextMs(s.lv[k], SHAFT_MS); if (nm) { const n = nm[0] - s.lv[k]; tryOpt(geo(c, MINES[k].r, n), b => b.lv[k] += n, () => { S().buyMode = 3; st.buy('shaft', k); S().buyMode = 0; }); } }
       tryOpt(liftCost0(s.liftLv), b => b.lift++, () => st.buy('lift')); tryOpt(cartCost0(s.cartLv), b => b.cart++, () => st.buy('cart'));
       for (const k of ['lift', 'cart']) { const L = k === 'lift' ? s.liftLv : s.cartLv; const nm = nextMs(L, STATION_MS); if (nm) { const n = nm[0] - L; const c = geo(k === 'lift' ? liftCost0(L) : cartCost0(L), 1.06, n); tryOpt(c, b => b[k] += n, () => { S().buyMode = 3; st.buy(k); S().buyMode = 0; }); } }
       if (s.refLv === 0) tryOpt(REF.build, b => { b.ref = 1; b.auto = new Set([...b.auto, 'gR']); }, () => { st.buildRefinery(); ev.push([+(t / 60).toFixed(1), 'refinery']); });
       else { tryOpt(refCost0(s.refLv), b => b.ref++, () => st.buy('ref')); const nm = nextMs(s.refLv, STATION_MS); if (nm) { const n = nm[0] - s.refLv; tryOpt(geo(refCost0(s.refLv), REF.r, n), b => b.ref += n, () => { S().buyMode = 3; st.buy('ref'); S().buyMode = 0; }); } }
       for (const u of UPGRADES) { if (s.bought.has(u.id) || !upgradeAvailable(u)) continue; tryOpt(u.cost, b => b.bought.add(u.id), () => st.buyUpgrade(u.id)); }
       for (const m of MANAGERS) { if (s.mgr.has(m.id) || (m.kind === 'mine' && m.k >= s.un) || (m.kind === 'ref' && !s.refLv)) continue; tryOpt(m.cost, b => b.mgr.add(m.id), () => st.hireManager(m.id)); }
       if (!best || s.cash < best.c) break; best.act(); st.refreshEco();
     }
   }
   if (step % Math.round(300 / dt) === 0 || step === steps - 1) { const s = S(); st.checkAch(); out.push({ min: Math.round(t / 60), inc: st.E.income.toExponential(2), life: s.life.toExponential(2), lv: s.lv.join(','), ref: s.refLv, ll: s.liftLv + '/' + s.cartLv, upg: s.bought.size, mgr: s.mgr.size, claim: st.claimable(), con: s.stats.contracts, gems: Object.values(s.gems).reduce((a, b) => a + b, 0), ach: s.ach.size }); }
 }
 return { out, ev };
}'''
async def main():
    mins = float(sys.argv[1]) if len(sys.argv) > 1 else 120
    mins2 = float(sys.argv[2]) if len(sys.argv) > 2 else 60
    active = float(sys.argv[3]) if len(sys.argv) > 3 else 15
    nocon = len(sys.argv) > 4 and sys.argv[4] == 'nocon'
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/claude/strata4/dist/index.html'); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelector('#modal').hidden = true")
        if nocon: await pg.evaluate("window.__noContracts = true")
        res = await pg.evaluate(JS, [mins, 0.1, active])
        print('run1 events', res['ev'][:40])
        for o in res['out']: print(' ', o)
        runs = int(sys.argv[5]) if len(sys.argv) > 5 else 2
        for r in range(2, runs + 1):
            print('prestige ->', await pg.evaluate("""()=>{const c=__strata.claimable(); __strata.prestige(); const S=__strata.S;
              const order=['L:union','L:start','L:rich','L:hyd','L:crew','B:b1m0','B:b1m1','S:s0','B:b1L','B:b1C','L:rich','L:hyd','B:b1m2','S:sC','S:sL','L:geo','L:survey','B:b1m3','S:s1','B:b1R','L:mgr','B:b1A','S:s2','B:b1m4'];
              for (let pass=0; pass<3; pass++) for (const o of order) { const [t,id]=o.split(':'); const act=S.earned-S.spent;
                if (t==='L') { const n=LAB.find(x=>x.id===id); const l=labLv(S.lab,id); if (l<n.max && labCost(n,l)<=0.3*act) __strata.buyLab(id); }
                else if (t==='B') { const b=BREAK.find(x=>x.id===id); if (!S.brk.has(id) && b.cost<=0.3*act) __strata.buyBreak(id); }
                else { const m=SUPERS.find(x=>x.id===id); if (!S.sup.has(id) && m.cost<=0.3*act) __strata.buySuper(id); } }
              return {claimed:c,earned:S.earned,spent:S.spent,lab:JSON.stringify(S.lab),brk:[...S.brk].join(' '),sup:[...S.sup].join(' ')};}"""))
            res = await pg.evaluate(JS, [mins2, 0.1, 1])
            print(f'run{r} opens', [e for e in res['ev'] if e[1].startswith('open')][-3:])
            for o in res['out']:
                if o['min'] in (10, 20, 30, 45, 60, 90, 120): print(' ', o)
        print('errors:', errs[:5])
        await b.close()
asyncio.run(main())
