import asyncio, json
from playwright.async_api import async_playwright
ROOT = __import__('pathlib').Path(__file__).resolve().parent.parent
URL = (ROOT / 'build/artifact.html').as_uri()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append('console.' + m.type + ': ' + m.text) if m.type == 'error' else None)
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        E = lambda js: pg.evaluate(f"(() => {{ const s = __strata, S = s.S; {js} }})()")
        ok = lambda name, cond: print(('PASS ' if cond else 'FAIL ') + name)
        # sounds decode
        await E("audioInit(); return true;"); await pg.wait_for_timeout(1500)
        n = await E("return Object.keys(SBUF).length;"); ok(f'sounds decoded {n}/20', n == 20)
        # daily missions
        await E("S.tut = TUT_DONE; S.allTime = 5000; S.v5seen = true; ['v5','contracts','geode','refinery','event','manager','gems','missions','reset','supers','expedition'].forEach(c => S.cards.add(c)); return 1;")
        d = await E("const d = s.dailyState(); return d && { day: d.day, n: d.list.length, kinds: d.list.map(m => m.kind), streak: d.streak };")
        ok(f'daily missions created {d}', d and d['n'] == 3)
        # complete all three by bumping counters, claim, chest
        await E("const d = s.dailyState(); for (const m of d.list) { m.base -= m.target; } return 1;")
        gems0 = await E("return Object.values(S.gems).reduce((a,b)=>a+b,0);")
        await E("const d = s.dailyState(); for (const m of d.list) s.claimMission(m.id); return 1;")
        cl = await E("return s.dailyState().list.every(m => m.claimed);"); ok('all missions claimed', cl)
        await pg.wait_for_timeout(300)
        await E("closeModal(); s.openChest(); return 1;"); await pg.wait_for_timeout(300)
        ch = await E("const d = s.dailyState(); return { chest: d.chest, streak: d.streak, last: d.lastChest, shown: d.streakShown };")
        gems1 = await E("return Object.values(S.gems).reduce((a,b)=>a+b,0);")
        ok(f'chest opened {ch}, gems {gems0}->{gems1}', ch['chest'] and ch['streak'] == 1 and gems1 == gems0 + 2)
        # next day: streak continues; a skipped day resets it
        await E("closeModal(); const d = S.daily; const y = new Date(Date.now() - 864e5); d.day = dayStr(y); d.lastChest = dayStr(y); d.streak = 3; return 1;")
        nd = await E("const d = s.dailyState(); return { day: d.day, streak: d.streak, chest: d.chest, next: chestDay(d) };")
        ok(f'new day keeps streak {nd}', nd['streak'] == 3 and not nd['chest'] and nd['next'] == 4)
        await E("const d = S.daily; const y = new Date(Date.now() - 3 * 864e5); d.day = dayStr(y); d.lastChest = dayStr(y); d.streak = 5; return 1;")
        nd2 = await E("const d = s.dailyState(); return { streak: d.streak, next: chestDay(d), shown: d.streakShown };")
        ok(f'missed days reset streak {nd2}', nd2['streak'] == 0 and nd2['next'] == 1)
        # gem crafting
        await E("S.gems.quartz = 6; S.gems.amethyst = 0; s.craftGem('quartz'); return 1;")
        g = await E("return [S.gems.quartz, S.gems.amethyst, S.stats.crafted];"); ok(f'craft 5 quartz -> amethyst {g}', g[0] == 1 and g[1] == 1 and g[2] >= 1)
        await E("s.craftGem('quartz'); return 1;")
        g2 = await E("return [S.gems.quartz, S.gems.amethyst];"); ok(f'craft refused without 5 {g2}', g2 == [1, 1])
        # settings
        await E("s.setSetting('fmt1'); return 1;")
        f = await E("return money(1.5e15);"); ok(f'scientific numbers {f}', f == '$1.50e15')
        await E("s.setSetting('fmt0'); return 1;")
        f2 = await E("return money(1.5e15);"); ok(f'short numbers {f2}', f2 == '$1.5Qa')
        await E("s.setSetting('lowfx'); return 1;")
        lf = await E("return [REDUCED, document.body.classList.contains('lowfx')];"); ok(f'fewer effects {lf}', lf == [True, True])
        await E("s.setSetting('lowfx'); s.setSetting('mute'); return 1;")
        mu = await E("return [S.muted, master.gain.value];"); ok(f'mute {mu}', mu[0] and mu[1] == 0)
        await E("s.setSetting('mute'); return 1;")
        # save roundtrip
        await E("S.cash = 12345; S.daily.streak = 4; s.save(true); return 1;")
        await pg.reload(); await pg.wait_for_timeout(1500)
        rt = await E("return { cash: Math.round(S.cash), streak: S.daily && S.daily.streak, crafted: S.stats.crafted, cards: S.cards.size, set: S.set, tut: S.tut };")
        ok(f'save roundtrip {rt}', rt['cash'] >= 12345 and rt['crafted'] >= 1 and rt['cards'] >= 10 and rt['tut'] == 9)
        # a version 4 save: tutorial done, known cards marked, data kept
        await E("""const d = s.serialize(); d.v = 4; delete d.set; delete d.daily; delete d.cards; delete d.v5seen; d.tut = 6; d.runs = 2; d.stats.contracts = 3; d.geodes = 5; s.applySave(d, false); return 1;""")
        await pg.wait_for_timeout(300)
        v = await E("return { tut: S.tut, v5seen: S.v5seen, cards: [...S.cards].sort(), runs: S.runs };")
        ok(f'v4 save loads {v}', v['tut'] == 9 and 'contracts' in v['cards'] and 'geode' in v['cards'] and 'reset' in v['cards'] and not v['v5seen'])
        await pg.wait_for_timeout(7500)
        card = await E("return modalOpen ? document.querySelector('#mbox h2').textContent : null;")
        ok(f'v5 welcome card shown: {card}', card == 'Welcome to Strata 5')
        await E("closeModal(); return 1;")
        # prestige keeps settings, missions, cards
        await E("S.set.sci = true; S.lifePrev = 1e15; s.prestige(); return 1;"); await pg.wait_for_timeout(500)
        pr = await E("return { runs: S.runs, sci: S.set.sci, cards: S.cards.size, daily: !!S.daily, tut: S.tut };")
        ok(f'prestige keeps settings and cards {pr}', pr['runs'] == 3 and pr['sci'] and pr['cards'] >= 6 and pr['tut'] == 9)
        await E("S.set.sci = false; applySettings(); return 1;")
        # sheets open/close and dock state
        for nm in ['upgrades', 'crew', 'tasks', 'gems', 'reset', 'more']:
            await E(f"s.openSheet('{nm}'); return 1;"); await pg.wait_for_timeout(150)
        st = await E("return [s.ui.sheet, document.querySelector('#dock button[data-sheet=more]').getAttribute('aria-pressed')];"); ok(f'dock state {st}', st == ['more', 'true'])
        await E("s.closeSheet(); return 1;")
        # station buy via hold: 600ms hold buys several levels
        await E("S.cash = 1e9; s.openStation('g0'); return 1;"); await pg.wait_for_timeout(500)
        lv0 = await E("return S.lv[0];")
        r = await E("const r = document.querySelector('#sheetBody .bigbuy').getBoundingClientRect(); return [r.left + r.width/2, r.top + r.height/2];")
        await pg.mouse.move(r[0], r[1]); await pg.mouse.down(); await pg.wait_for_timeout(1200); await pg.mouse.up()
        lv1 = await E("return S.lv[0];"); ok(f'hold to buy {lv0} -> {lv1}', lv1 - lv0 >= 5)
        # crew circle hires, ability bolt fires
        await E("s.closeSheet(); S.cash = 1e12; return 1;")
        await E("document.querySelector('#ov-cr-g1') && 0; return 1;")
        un = await E("return S.un;")
        if un < 2: await E("s.unlock(1); return 1;")
        await pg.wait_for_timeout(300)
        await E("document.querySelector('#ov-cr-g1').click(); return 1;"); await pg.wait_for_timeout(200)
        a = await E("return isAuto('g1');"); ok('crew circle hires a foreman', a)
        await E("s.hireManager('g1'); S.cd.g1 = 0; s.updateOverlay(true); return 1;"); await pg.wait_for_timeout(200)
        rd = await E("return document.querySelector('#ov-cr-g1').className;"); ok(f'bolt shows when ready: {rd}', 'ready' in rd)
        await E("document.querySelector('#ov-cr-g1').click(); return 1;"); await pg.wait_for_timeout(200)
        ac = await E("return [(S.act.g1 || 0) > Date.now(), document.querySelector('#ov-cr-g1').className];"); ok(f'ability used from the circle {ac}', ac[0] and 'act' in ac[1])
        print('errors', json.dumps(errs[:8]))
        await b.close()
asyncio.run(main())
