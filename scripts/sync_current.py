# Sync the "currently" text from index.html's profile card to other pages.
#   python3 scripts/sync_current.py
# Runs from .github/workflows/prs.yml (or by hand).
import re, sys

HOME = 'index.html'
TARGETS = ['research/index.html', 'contact/index.html']

src = open(HOME, encoding='utf-8').read()
m = re.search(r'<dt>currently</dt><dd>(.*?)</dd>', src, flags=re.S)
if not m:
    sys.exit(f'{HOME}: could not find <dt>currently</dt><dd>...</dd>')
current = m.group(1).strip()

for path in TARGETS:
    s = open(path, encoding='utf-8').read()
    s2, n = re.subn(
        r'(<span class="k">current</span><p>)(.*?)(</p>)',
        lambda match: match.group(1) + current + match.group(3),
        s,
        count=1,
        flags=re.S,
    )
    assert n == 1, f'{path}: could not find <span class="k">current</span><p>...</p>'
    if s2 != s:
        open(path, 'w', encoding='utf-8', newline='\n').write(s2)
    print(path, 'updated' if s2 != s else 'unchanged')
