"""Packs the chosen Kenney sound effects (CC0) into src/sounds.js as base64 mono Ogg Vorbis.

The source packs come from OpenGameArt (all by Kenney, CC0):
  Interface Sounds  https://opengameart.org/content/interface-sounds        (kenney_interfaceSounds.zip)
  50 RPG sound effects  https://opengameart.org/node/21999                   (RPGsounds_Kenney.zip)
  85 Short music jingles  https://opengameart.org/node/22000                 (jingleSounds_Kenney.zip)
Run: python3 tools/sounds.py <folder with the unzipped packs>
The trimmed files are also kept in assets/sounds/ so the build does not need the packs again.
"""
import base64, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/sounds'
PICK = {
    'pick': 'rpg/OGG/chop.ogg',                 # pickaxe on rock when you tap a shaft
    'coins': 'rpg/OGG/handleCoins2.ogg',        # cart sells at the market
    'coinsBig': 'rpg/OGG/handleCoins.ogg',      # big payouts: geodes, contracts, offline earnings
    'buy': 'iface/Audio/confirmation_001.ogg',  # a level or an upgrade
    'click': 'iface/Audio/click_001.ogg',       # interface buttons
    'select': 'iface/Audio/select_001.ogg',     # toggles and tabs
    'open': 'iface/Audio/open_001.ogg',         # a sheet slides up
    'close': 'iface/Audio/close_001.ogg',       # a sheet closes
    'deny': 'iface/Audio/error_004.ogg',        # not enough cash
    'ability': 'iface/Audio/maximize_006.ogg',  # a manager ability
    'geode': 'iface/Audio/glass_001.ogg',       # a geode cracks
    'gem': 'iface/Audio/pluck_002.ogg',         # a gem drops
    'hurry': 'rpg/OGG/metalClick.ogg',          # lift or cart sent by hand
    'drop': 'iface/Audio/drop_002.ogg',         # ore into the crate after a tap
    'jMilestone': 'jingles/OGG/jingles_STEEL/jingles_STEEL09.ogg',
    'jUnlock': 'jingles/OGG/jingles_STEEL/jingles_STEEL02.ogg',
    'jAch': 'jingles/OGG/jingles_PIZZA/jingles_PIZZA16.ogg',
    'jContract': 'jingles/OGG/jingles_PIZZA/jingles_PIZZA04.ogg',
    'jMission': 'jingles/OGG/jingles_PIZZA/jingles_PIZZA02.ogg',
    'jPrestige': 'jingles/OGG/jingles_SAX/jingles_SAX02.ogg',
}


def main(src):
    OUT.mkdir(parents=True, exist_ok=True)
    src = pathlib.Path(src)
    for name, rel in PICK.items():
        dst = OUT / f'{name}.ogg'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src / rel), '-af', 'silenceremove=start_periods=1:start_threshold=-50dB',
                        '-ac', '1', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '3', str(dst)], check=True)
    write_js()


def write_js():
    parts, total = [], 0
    for name in PICK:
        b = (OUT / f'{name}.ogg').read_bytes(); total += len(b)
        parts.append(f"  {name}: '{base64.b64encode(b).decode()}',")
    (ROOT / 'src/sounds.js').write_text('// Kenney sound effects and jingles (CC0, www.kenney.nl), mono Ogg Vorbis, packed by tools/sounds.py\nconst SND = {\n' + '\n'.join(parts) + '\n};\n')
    print(f'{len(PICK)} sounds, {total:,} bytes')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
