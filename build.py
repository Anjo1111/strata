"""Builds Strata from src/.

docs/            the installable web app for GitHub Pages (index.html, manifest, service worker, icons)
build/artifact.html   the same game as one file for the claude.ai artifact (no service worker, cloud saves on)

Run: python3 build.py
"""
import base64, hashlib, json, pathlib, shutil

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / 'src'
VERSION = '5.0.0'
ORDER = ['toon.js', 'bgimg.js', 'sounds.js', 'logic.js', 'gfx.js', 'toonrig.js', 'audio.js', 'game.js', 'render.js', 'actions.js', 'pwa.js', 'fx.js',
         'overlay.js', 'sheets.js', 'tutorial.js', 'features.js', 'ui.js']
ICONS = ['icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-32.png']
PWA_HEAD = """<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Strata">
<meta name="description" content="A cartoon idle mining game. Dig eight mines, hire crews and managers, smelt bars, collect gems and fly to new planets. Works offline.">"""


def page(pwa):
    font = base64.b64encode((ROOT / 'fonts/fredoka-latin-wght-normal.woff2').read_bytes()).decode()
    css = (SRC / 'style.css').read_text().replace('__FONT__', font)
    js = '\n'.join((SRC / f).read_text() for f in ORDER)
    pre = f"const PWA_BUILD = {'true' if pwa else 'false'}, APP_VERSION = '{VERSION}';\n"
    html = (SRC / 'index.template.html').read_text()
    html = html.replace('__PWA_HEAD__', PWA_HEAD if pwa else '').replace('__CSS__', css).replace('__JS__', pre + js)
    if pwa:
        html = html.replace('<claude-share></claude-share>', '')
    return html


def main():
    docs, build = ROOT / 'docs', ROOT / 'build'
    if docs.exists():
        shutil.rmtree(docs)
    (docs / 'icons').mkdir(parents=True)
    build.mkdir(exist_ok=True)
    html = page(True)
    (docs / 'index.html').write_text(html)
    for name in ICONS:
        src = ROOT / 'assets/icons' / name
        if src.exists():
            shutil.copy(src, docs / 'icons' / name)
    (docs / 'manifest.webmanifest').write_text((SRC / 'manifest.json').read_text())
    (docs / '.nojekyll').write_text('')
    shell = ['./', 'index.html', 'manifest.webmanifest'] + ['icons/' + n for n in ICONS if (docs / 'icons' / n).exists()]
    digest = hashlib.sha256(html.encode() + json.dumps(shell).encode()).hexdigest()[:10]
    sw = (SRC / 'sw.template.js').read_text().replace('__VERSION__', f'{VERSION}-{digest}').replace('__SHELL__', json.dumps(shell))
    (docs / 'sw.js').write_text(sw)
    art = page(False)
    (build / 'artifact.html').write_text(art)
    print(f'docs/index.html {len(html):,} chars, build/artifact.html {len(art):,} chars, sw {VERSION}-{digest}')


if __name__ == '__main__':
    main()
