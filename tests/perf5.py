import asyncio, json
from playwright.async_api import async_playwright
ROOT = __import__('pathlib').Path(__file__).resolve().parent.parent
URL = (ROOT / 'build/artifact.html').as_uri()
SETUP = """(() => { const s = __strata, S = s.S;
  S.cash = 3e20; S.un = 8; const L=[400,320,260,200,150,110,80,60]; for (let k=0;k<8;k++) { S.lv[k]=L[k]; S.stash[k]=1e15*(k+1); }
  S.liftLv=400; S.cartLv=380; S.refLv=300; S.refQ=5e17; S.bin=2e17; S.tut=9; S.earned=5000; S.runs=4; S.goalDone=true; S.v5seen = true; S.planet = 4; S.exps = 1;
  ['g0','g1','g2','g3','g4','g5','g6','g7','gL','gC','gR'].forEach(id=>S.auto.add(id)); ['g4','g5','gL','gC'].forEach(id=>S.mgr.add(id)); S.sup.add('s6'); S.sup.add('s7');
  ['contracts','geode','refinery','event','manager','gems','missions','reset','supers','expedition','v5'].forEach(c => S.cards.add(c));
  crew.forEach(c => c.length = 0); s.refreshEco(); s.resize(); s.layoutOverlay();
})()"""
async def run(w, h, dpr, scroll):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        mobile = w < 600
        ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, is_mobile=mobile, has_touch=mobile)
        pg = await ctx.new_page()
        await pg.goto(URL); await pg.wait_for_timeout(1000)
        await pg.evaluate(SETUP); await pg.wait_for_timeout(1500)
        await pg.evaluate(f"document.querySelector('#sceneWrap').scrollTop = {scroll}"); await pg.wait_for_timeout(800)
        r = await pg.evaluate("""(() => { const t = []; for (let i = 0; i < 60; i++) { const a = performance.now(); render(); t.push(performance.now() - a); } t.sort((a,b)=>a-b);
           const u = []; for (let i = 0; i < 30; i++) { const a = performance.now(); updateUI(true); u.push(performance.now() - a); } u.sort((a,b)=>a-b);
           return { render_med: t[30].toFixed(2), render_p95: t[57].toFixed(2), ui_med: u[15].toFixed(2), canvas: canvas.width + 'x' + canvas.height }; })()""")
        fps = await pg.evaluate("""new Promise(res => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res((n / 2).toFixed(0)); } requestAnimationFrame(f); })""")
        print(w, h, 'dpr', dpr, 'scroll', scroll, r, 'fps', fps)
        await b.close()
async def main():
    await run(412, 915, 3, 0)
    await run(412, 915, 3, 600)
    await run(1366, 768, 1, 0)
asyncio.run(main())
