import asyncio, json, subprocess, sys, time, shutil, pathlib
from playwright.async_api import async_playwright
PORT = 8766
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'docs'; TMP = ROOT / 'scratch/site'
async def main():
    if TMP.exists(): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP)
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=TMP, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
            pg = await ctx.new_page()
            errs = []
            pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
            pg.on('console', lambda m: errs.append('console.' + m.type + ': ' + m.text) if m.type == 'error' else None)
            ok = lambda name, cond: print(('PASS ' if cond else 'FAIL ') + name)
            await pg.goto(f'http://localhost:{PORT}/'); await pg.wait_for_timeout(2500)
            E = lambda js: pg.evaluate(f"(() => {{ const s = __strata, S = s.S; {js} }})()")
            ctl = await pg.evaluate("navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL")
            ok(f'service worker controls the page {ctl}', bool(ctl))
            share = await pg.evaluate("!!document.querySelector('claude-share')"); ok('no claude-share element in the app build', not share)
            # Android back: closes the sheet, then the modal, without leaving the page
            await E("S.tut = TUT_DONE; s.openSheet('crew'); return 1;"); await pg.wait_for_timeout(300)
            await pg.go_back(); await pg.wait_for_timeout(400)
            st = await E("return [s.ui.sheet, location.href];"); ok(f'back closes the sheet {st}', st[0] is None and st[1].endswith('/'))
            await E("s.openSheet('more', 'settings'); openModal('<h2>x</h2>', [{label:'OK'}]); return 1;"); await pg.wait_for_timeout(300)
            await pg.go_back(); await pg.wait_for_timeout(400)
            st2 = await E("return [modalOpen, s.ui.sheet];"); ok(f'back closes the dialog first {st2}', st2 == [False, 'more'])
            await pg.go_back(); await pg.wait_for_timeout(400)
            st3 = await E("return [modalOpen, s.ui.sheet, location.href];"); ok(f'then the sheet {st3}', st3[0] is False and st3[1] is None and st3[2].endswith('/'))
            # closing by the X does not leave stray history entries: one back then leaves nothing to close
            await E("s.openSheet('gems'); return 1;"); await pg.wait_for_timeout(200)
            await E("document.querySelector('#sheetClose').click(); return 1;"); await pg.wait_for_timeout(400)
            hl = await pg.evaluate("history.length"); print('history length', hl)
            # offline
            await ctx.set_offline(True); await pg.reload(); await pg.wait_for_timeout(1500)
            off = await E("return typeof S.cash === 'number' && document.querySelectorAll('.ov').length > 5;"); ok('offline reload works', off)
            await ctx.set_offline(False)
            # update flow: publish a new sw.js, the page offers Update, tapping it reloads into the new version
            swt = (TMP / 'sw.js').read_text(); (TMP / 'sw.js').write_text(swt.replace("const CACHE = 'strata-", "const CACHE = 'strata-test2-").replace("k.startsWith('strata-') && k !== CACHE", "k.startsWith('strata') && k !== CACHE"))
            await pg.evaluate("app.swReg.update()"); await pg.wait_for_timeout(2500)
            up = await pg.evaluate("[!!app.waiting, !document.querySelector('#appBtn').hidden, document.querySelector('#appBtn').textContent]"); ok(f'update ready shows a button {up}', up[0] and up[1] and up[2] == 'Update')
            await E("S.cash = 7777; return 1;")
            await pg.evaluate("document.querySelector('#appBtn').click()")
            await pg.wait_for_timeout(3000)
            after = await pg.evaluate("(async () => [await caches.keys(), Math.round(__strata.S.cash), !!app.waiting])()")
            ok(f'update applied after reload {after}', any('test2' in k for k in after[0]) and after[1] >= 7777 and not after[2])
            print('errors', json.dumps(errs[:6]))
            await b.close()
    finally:
        srv.terminate()
asyncio.run(main())
