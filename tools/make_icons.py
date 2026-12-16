"""Renders the app icons from the game's own Kenney miner head (CC0) into assets/icons/.

Needs a built docs/index.html (python3 build.py) and Playwright with Chrome.
Run: python3 tools/make_icons.py   then python3 build.py again to copy them into docs/.
"""
import asyncio, base64, io, pathlib, sys
from PIL import Image
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/icons'

DRAW = r"""
(args) => {
  const [size, maskable] = args;
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  x.save();
  if (!maskable) { x.beginPath(); x.roundRect(0, 0, size, size, size * 0.22); x.clip(); }
  const g = x.createLinearGradient(0, 0, 0, size); g.addColorStop(0, '#FFDB6E'); g.addColorStop(0.6, '#FFAE3A'); g.addColorStop(1, '#F39126');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  // soft sunburst behind the miner
  x.save(); x.translate(size / 2, size * 0.47); x.fillStyle = 'rgba(255,248,214,0.22)';
  for (let i = 0; i < 14; i++) { x.rotate(Math.PI * 2 / 14); x.beginPath(); x.moveTo(0, 0); x.lineTo(-size * 0.075, -size * 0.9); x.lineTo(size * 0.075, -size * 0.9); x.closePath(); x.fill(); }
  x.restore();
  // rock strata
  const bands = [['#A36B45', 0.71], ['#82543A', 0.79], ['#633F2A', 0.87], ['#47301F', 0.945]];
  for (const [col, y0] of bands) {
    x.fillStyle = col; x.beginPath(); x.moveTo(0, size);
    for (let i = 0; i <= 16; i++) x.lineTo(size * i / 16, size * (y0 + 0.011 * Math.sin(i * 1.3 + y0 * 31)));
    x.lineTo(size, size); x.closePath(); x.fill();
  }
  const gemAt = (gx, gy, r, col) => { x.save(); x.translate(size * gx, size * gy); x.rotate(0.5); x.fillStyle = col; x.fillRect(-r * size, -r * size, 2 * r * size, 2 * r * size); x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(-r * size, -r * size, r * size, r * size * 0.7); x.restore(); };
  if (!maskable) { gemAt(0.13, 0.84, 0.022, '#4FE0FF'); gemAt(0.86, 0.9, 0.02, '#FF5C8A'); gemAt(0.8, 0.77, 0.016, '#7CF0A0'); }
  else { gemAt(0.2, 0.8, 0.02, '#4FE0FF'); gemAt(0.8, 0.84, 0.018, '#FF5C8A'); }
  // the miner: head plus hard hat with lamp, drawn off-screen first so it can get an outline
  const k = size * (maskable ? 0.0088 : 0.0112);
  const pad = Math.ceil(size * 0.06), W = Math.ceil(66 * k) + 2 * pad, H = Math.ceil(58 * k) + 2 * pad;
  const off = document.createElement('canvas'); off.width = W; off.height = H; const o = off.getContext('2d');
  o.translate(pad + 33 * k, pad + 47 * k); o.scale(k, k);
  const part = toonPart('malePerson', null, null, null, 'head', k);
  o.drawImage(part.cv, part.x0, part.y0, part.w, part.h);
  hardHat('miner', true)(o);
  // outline: the silhouette in dark brown, stamped around the figure
  const sil = document.createElement('canvas'); sil.width = W; sil.height = H; const s = sil.getContext('2d');
  s.drawImage(off, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#3B2414'; s.fillRect(0, 0, W, H);
  const cx = size * 0.5 - (pad + 33 * k) - 0.5 * k, cy = size * (maskable ? 0.5 : 0.47) - (pad + 47 * k) + 18 * k;
  x.fillStyle = 'rgba(59,36,20,0.28)'; x.beginPath(); x.ellipse(size * 0.5, cy + pad + 47 * k + 10 * k, 26 * k, 5 * k, 0, 0, Math.PI * 2); x.fill();
  const ow = size * 0.016;
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; x.drawImage(sil, cx + Math.cos(a) * ow, cy + Math.sin(a) * ow); }
  x.drawImage(off, cx, cy);
  // lamp glow
  const lx = cx + pad + 33 * k, ly = cy + pad + 47 * k - 35.5 * k, lg = x.createRadialGradient(lx, ly, 0, lx, ly, 14 * k);
  lg.addColorStop(0, 'rgba(255,255,235,0.95)'); lg.addColorStop(0.35, 'rgba(255,246,190,0.55)'); lg.addColorStop(1, 'rgba(255,240,160,0)');
  x.fillStyle = lg; x.beginPath(); x.arc(lx, ly, 14 * k, 0, Math.PI * 2); x.fill();
  x.restore();
  return c.toDataURL('image/png');
}
"""


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page()
        await pg.goto((ROOT / 'docs/index.html').as_uri())
        await pg.wait_for_timeout(1200)
        imgs = {}
        for name, mask in (('any', False), ('maskable', True)):
            url = await pg.evaluate(DRAW, [1024, mask])
            imgs[name] = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGBA')
        await b.close()
    a, m = imgs['any'], imgs['maskable']
    a.save(OUT / 'icon-1024.png')
    m.save(OUT / 'icon-maskable-1024.png')
    for sz in (512, 192):
        a.resize((sz, sz), Image.LANCZOS).save(OUT / f'icon-{sz}.png')
        m.resize((sz, sz), Image.LANCZOS).save(OUT / f'icon-maskable-{sz}.png')
    m.resize((180, 180), Image.LANCZOS).convert('RGB').save(OUT / 'apple-touch-icon.png')
    a.resize((32, 32), Image.LANCZOS).save(OUT / 'favicon-32.png')
    print('icons written to', OUT)


if __name__ == '__main__':
    asyncio.run(main())
