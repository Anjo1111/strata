import asyncio, json, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800})
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' else None)
        url = 'file:///home/claude/strata4/dist/index.html'
        # 1) v3 save present, no v4 save -> carry-over offer
        v3 = {'v': 3, 't': int(time.time()*1000) - 60000, 'cash': 5e9, 'life': 5e14, 'lifePrev': 1e15, 'un': 6, 'lv': [300,200,150,100,50,10,0,0], 'ach': ['open1','open2','open3','tap100'], 'frag': 2, 'planet': 1, 'exps': 1, 'runs': 7, 'taps': 1234, 'play': 36000, 'geodes': 40, 'allTime': 3e15, 'lab': {'rich': 3}, 'earned': 300, 'spent': 100, 'stats': {'best': 1e10}}
        await pg.goto(url); await pg.evaluate("localStorage.clear()")
        await pg.evaluate(f"localStorage.setItem('strata-save-v1', {json.dumps(json.dumps(v3))})")
        await pg.reload(); await pg.wait_for_timeout(900)
        txt = await pg.inner_text('#mbox'); print('offer shown:', 'Carry over' in txt, '|', txt[:160].replace('\n',' '))
        await pg.click('text=Carry over'); await pg.wait_for_timeout(400)
        st = await pg.evaluate("(()=>{const S=__strata.S;return {earned:S.earned,spent:S.spent,lab:S.lab,ach:S.ach.size,frag:S.frag,planet:S.planet,runs:S.runs,un:S.un,cash:S.cash,v3done:S.v3done}})()")
        print('carried over:', st, 'expected earned ~', round(40*((1.5e15/1e12)**0.22)*1.1))
        await pg.reload(); await pg.wait_for_timeout(700)
        print('no second offer:', await pg.evaluate("document.querySelector('#modal').hidden"))
        # 2) offline earnings with automated stations (applySave with an old timestamp, as on a later visit)
        await pg.evaluate("(()=>{const s=__strata,S=s.S; S.lv[0]=50; ['g0','gL','gC'].forEach(id=>S.auto.add(id)); s.refreshEco();})()")
        inc = await pg.evaluate("__strata.baseIncome()")
        cash0 = await pg.evaluate("__strata.S.cash")
        await pg.evaluate("(()=>{const d=serialize(); d.t=Date.now()-7200*1000; __strata.applySave(d, true);})()"); await pg.wait_for_timeout(300)
        cash1 = await pg.evaluate("__strata.S.cash")
        print('offline 2h: income', round(inc,2), 'gain', round(cash1-cash0), 'expected ~', round(inc*7200), '| modal:', (await pg.inner_text('#mbox'))[:50].replace('\n',' '))
        await pg.evaluate("closeModal()")
        # 3) manual stations earn nothing offline
        await pg.evaluate("(()=>{const s=__strata,S=s.S; S.auto.clear(); s.refreshEco();})()")
        c0 = await pg.evaluate("__strata.S.cash")
        await pg.evaluate("(()=>{const d=serialize(); d.t=Date.now()-3600*1000; __strata.applySave(d, true);})()"); await pg.wait_for_timeout(300)
        print('manual offline gain', round(await pg.evaluate("__strata.S.cash") - c0), '| modal note:', 'only work while you tap' in (await pg.inner_text('#mbox')))
        await pg.evaluate("closeModal()")
        # 4) export / import roundtrip
        code = await pg.evaluate("btoa(unescape(encodeURIComponent(JSON.stringify(serialize()))))")
        await pg.evaluate("(()=>{__strata.S.earned = 1; })()")
        await pg.evaluate(f"(()=>{{ importModal(); document.querySelector('#saveCode').value = {json.dumps(code)}; }})()")
        await pg.click('text=Load save'); await pg.wait_for_timeout(300)
        print('import restored earned:', await pg.evaluate("__strata.S.earned"))
        # 5) expedition
        await pg.evaluate("(()=>{const S=__strata.S; S.earned = 2e6; S.spent = 0;})()")
        f = await pg.evaluate("fragsFor(__strata.S.earned)")
        await pg.evaluate("__strata.expedition()"); await pg.wait_for_timeout(300)
        print('expedition: frags', f, '->', await pg.evaluate("(()=>{const S=__strata.S;return {frag:S.frag,planet:S.planet,earned:S.earned,exps:S.exps}})()"))
        # 6) ledger
        await pg.evaluate("(()=>{const s=__strata,S=s.S; S.lab.ledger=3; S.ledgerOn=true; S.cash=1e9; s.refreshEco(); s.ledgerTick();})()")
        print('ledger bought:', await pg.evaluate("(()=>{const S=__strata.S;return {auto:[...S.auto],lv0:S.lv[0],upg:S.bought.size}})()"))
        print('errors', errs[:6])
        await b.close()
asyncio.run(main())
