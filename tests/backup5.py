import asyncio, json, subprocess, sys, time, pathlib
from playwright.async_api import async_playwright
PORT = 8767
ROOT = pathlib.Path(__file__).resolve().parent.parent
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=ROOT / 'docs', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            ctx = await b.new_context(viewport={'width': 412, 'height': 915}, accept_downloads=True)
            pg = await ctx.new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(f'http://localhost:{PORT}/'); await pg.wait_for_timeout(1500)
            await pg.evaluate("(() => { const S = __strata.S; S.tut = TUT_DONE; S.cash = 98765; S.lv[0] = 33; __strata.openSheet('more', 'backup'); })()"); await pg.wait_for_timeout(500)
            async with pg.expect_download() as dl:
                await pg.click('[data-act=backupfile]')
            d = await dl.value; path = ROOT / 'scratch' / d.suggested_filename; await d.save_as(path)
            data = json.loads(path.read_text()); print('download', d.suggested_filename, 'v', data['v'], 'cash', round(data['cash']), 'lv0', data['lv'][0])
            await pg.evaluate("(() => { const S = __strata.S; S.cash = 1; S.lv[0] = 2; })()")
            async with pg.expect_file_chooser() as fc:
                await pg.click('[data-act=restorefile]')
            ch = await fc.value; await ch.set_files(str(path)); await pg.wait_for_timeout(800)
            r = await pg.evaluate("[Math.round(__strata.S.cash), __strata.S.lv[0]]"); print('restored', r, 'PASS' if r[0] >= 98765 and r[1] == 33 else 'FAIL')
            print('errors', errs)
            await b.close()
    finally:
        srv.terminate()
asyncio.run(main())
