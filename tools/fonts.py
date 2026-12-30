"""Cuts the three fonts (Google Fonts, OFL) down to the letters the game uses.
Usage: python3 tools/fonts.py <folder with OleoScriptSwashCaps-Bold.ttf, MouseMemoirs-Regular.ttf, Kreon[wght].ttf>"""
import subprocess, sys
for src, out in (('OleoScriptSwashCaps-Bold', 'OleoScript'), ('MouseMemoirs-Regular', 'MouseMemoirs'), ('Kreon[wght]', 'Kreon')):
    subprocess.run(['pyftsubset', f'{sys.argv[1]}/{src}.ttf', '--unicodes=U+0020-007E,U+00B7,U+00D7,U+2013,U+2018-201D,U+2026,U+00E9', '--flavor=woff2',
                    '--layout-features=kern,liga,lnum', f'--output-file=game/assets/fonts/{out}.woff2'], check=True)
