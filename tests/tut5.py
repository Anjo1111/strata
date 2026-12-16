import asyncio, json
from playwright.async_api import async_playwright
ROOT = __import__('pathlib').Path(__file__).resolve().parent.parent
URL = (ROOT / 'build/artifact.html').as_uri()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append('console.' + m.type + ': ' + m.text) if m.type == 'error' else None)
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        S = lambda expr: pg.evaluate(f"(() => {{ const S = __strata.S; return {expr}; }})()")
        async def tap_world(x, y):
            sx, sy = await pg.evaluate(f"worldToScreen({x}, {y})")
            await pg.touchscreen.tap(sx, sy)
        async def tap_el(sel):
            r = await pg.evaluate(f"(() => {{ const e = document.querySelector('{sel}'); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return [r.left + r.width/2, r.top + r.height/2]; }})()")
            if not r: print('missing', sel); return False
            await pg.touchscreen.tap(r[0], r[1]); return True
        async def tut_visible():
            return await pg.evaluate("(() => { const t = document.querySelector('#tutor'); return !t.hidden && document.querySelector('#tutText').textContent; })()")
        print('step', await S('S.tut'), 'hint:', await tut_visible())
        await pg.screenshot(path='t0.png')
        # one manual cycle: dig, lift, cart
        async def cycle():
            await tap_world(100, 92 + 35)
            for _ in range(40):
                await pg.wait_for_timeout(250)
                if await S('S.stash[0] > 0.5'): break
            await pg.wait_for_timeout(1500)
            y = await S('liftY(S.lift.d)')
            await tap_world(19, y - 14)
            for _ in range(60):
                await pg.wait_for_timeout(250)
                if await S("S.bin > 0.01 && S.lift.phase === 'wait'"): break
            x = await S('S.cart.x')
            await tap_world(x + 4, 84 - 12)
            for _ in range(60):
                await pg.wait_for_timeout(250)
                if await S("S.cart.phase === 'wait'"): break
        await tap_world(100, 92 + 35)
        await pg.wait_for_timeout(2200)
        print('after shaft tap: step', await S('S.tut'), 'stash', await S('S.stash[0]'), 'hint:', await tut_visible())
        await pg.screenshot(path='t1.png')
        y = await S('liftY(S.lift.d)')
        await tap_world(19, y - 14)
        for _ in range(60):
            await pg.wait_for_timeout(250)
            if await S("S.bin > 0.01 && S.lift.phase === 'wait'"): break
        await pg.wait_for_timeout(1200)
        print('after lift: step', await S('S.tut'), 'bin', await S('S.bin'), 'hint:', await tut_visible())
        await pg.screenshot(path='t2.png')
        x = await S('S.cart.x')
        await tap_world(x + 4, 84 - 12)
        for _ in range(60):
            await pg.wait_for_timeout(250)
            if await S("S.cart.phase === 'wait' && S.cash > 0"): break
        print('after cart: step', await S('S.tut'), 'cash', await S('S.cash'))
        n = 0
        while await S('S.cash < 15') and n < 12:
            await cycle(); n += 1
        print('cycles to $15:', n, 'cash', await S('S.cash'), 'play time', await S('Math.round(S.play)'))
        await pg.wait_for_timeout(2600)
        print('hint at step 3:', await tut_visible())
        await pg.screenshot(path='t3.png')
        await tap_el('#ov-cr-gC'); await pg.wait_for_timeout(500)
        print('cart driver hired:', await S("isAuto('gC')"), 'step', await S('S.tut'))
        n = 0
        while await S('S.cash < 25') and n < 30:
            await tap_world(100, 92 + 35); await pg.wait_for_timeout(1500)
            y = await S('liftY(S.lift.d)'); await tap_world(19, y - 14); await pg.wait_for_timeout(2500); n += 1
        await tap_el('#ov-cr-gL'); await pg.wait_for_timeout(500)
        print('lift operator hired:', await S("isAuto('gL')"), 'step', await S('S.tut'), 'loops', n, 'time', await S('Math.round(S.play)'))
        n = 0
        while await S('S.cash < autoCost("g0")') and n < 40:
            await tap_world(100, 92 + 35); await pg.wait_for_timeout(2000); n += 1
        await pg.wait_for_timeout(2600)
        await pg.screenshot(path='t5.png')
        await tap_el('#ov-cr-g0'); await pg.wait_for_timeout(500)
        print('foreman hired:', await S("isAuto('g0')"), 'step', await S('S.tut'), 'loops', n, 'time', await S('Math.round(S.play)'))
        await pg.wait_for_timeout(1500)
        print('hint at step 6:', await tut_visible())
        await tap_el('#ov-lv-g0'); await pg.wait_for_timeout(1200)
        print('sheet:', await S('__strata.ui.sheet'), 'step', await S('S.tut'), 'hint:', await tut_visible())
        await pg.screenshot(path='t7.png')
        for _ in range(30):
            if await S('S.cash >= priceFor("shaft", 0).cost'): break
            await pg.wait_for_timeout(1000)
        await tap_el('#sheetBody .bigbuy'); await pg.wait_for_timeout(600)
        print('level now', await S('S.lv[0]'), 'step', await S('S.tut'))
        await tap_el('#sheetClose'); await pg.wait_for_timeout(500)
        await pg.evaluate("__strata.S.cash = 400")
        await pg.wait_for_timeout(1500)
        print('hint at step 8:', await tut_visible())
        await pg.screenshot(path='t8.png')
        await tap_el('#ov-open'); await pg.wait_for_timeout(800)
        print('un', await S('S.un'), 'step', await S('S.tut'), 'TUT_DONE', await S('TUT_DONE'))
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path='t9.png')
        print('errors', json.dumps(errs[:8]))
        await b.close()
asyncio.run(main())
