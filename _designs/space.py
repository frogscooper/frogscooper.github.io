# Builds the space redesigns (32 Mission Control, 33 Deep Field, 34 Orrery) from the live home page:
#   python3 _designs/space.py
# 33 Deep Field went live on 2026-11-30 as /assets/deep.css and /assets/deep.js; the live pages load
# those after instrument.css, so this strips them before laying each design's own files over.
# Each keeps the live Instrument layout (assets/pond.css + assets/instrument.css) and lays its own
# style.css over it, and swaps the live board (assets/instrument.js) for its own bg.js. Content, links
# and every demo stay the live ones, so rerun this after editing index.html. Hand-edit only
# NN-name/style.css and NN-name/bg.js; index.html is output. Only the home page is built.
import os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.join(ROOT, '_designs')
DESIGNS = {
    '32-mission': dict(cls='mission', color='#06090d',
                       fonts='family=Chakra+Petch:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600'),
    '33-deep-field': dict(cls='deep', color='#020308',
                          fonts='family=Syne:wght@600;700;800&family=IBM+Plex+Sans:wght@400;500;600'),
    '34-orrery': dict(cls='orrery', color='#efe7d6',
                      fonts='family=Fraunces:opsz,wght@9..144,500;9..144,700&family=IBM+Plex+Sans:wght@400;500;600'),
}


def sub(s, pat, rep, want, what):
    s2, n = re.subn(pat, rep, s)
    assert n == want, f'{what}: expected {want} change(s), got {n}'
    return s2


def build(name, d):
    base = f'/_designs/{name}/'
    s = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    s = sub(s, r'\n  <link rel="stylesheet" href="https://fonts\.googleapis\.com/css2\?family=IBM\+Plex\+Sans[^"]*">', '', 1, name + ' font')
    s = sub(s, r'\n  <link rel="stylesheet" href="/assets/deep\.css[^"]*">', '', 1, name + ' live css')
    s = sub(s, r'<link rel="stylesheet" href="/assets/instrument\.css[^"]*">',
            lambda m: m.group(0)
            + '\n  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?' + d['fonts'].replace('&', '&amp;') + '&amp;display=swap">'
            + f'\n  <link rel="stylesheet" href="{base}style.css">', 1, name + ' css')
    s = sub(s, r'<meta name="theme-color" content="[^"]*">', f'<meta name="theme-color" content="{d["color"]}">', 1, name + ' theme-color')
    s = sub(s, r'(<meta charset="utf-8">)', r'\1\n  <meta name="robots" content="noindex">', 1, name + ' noindex')
    s = sub(s, r'<script src="/assets/deep\.js[^"]*" defer></script>',
            f'<script src="/_designs/latte-gl.js" defer></script>\n  <script src="{base}bg.js" defer></script>', 1, name + ' background')
    s = sub(s, r'<body class="d-instrument d-deep page-home">', f'<body class="d-instrument d-{d["cls"]} page-home">', 1, name + ' body')
    s = sub(s, r'href="/"', f'href="{base}"', 2, name + ' home links')
    out = os.path.join(HERE, name, 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf-8', newline='\n').write(s)
    print('built', name)


for name, d in DESIGNS.items():
    build(name, d)
