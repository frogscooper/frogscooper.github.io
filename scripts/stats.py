# PyPI downloads on the home profile card ("shipped" line):
#   python3 scripts/stats.py index.html
# Runs every 2h from .github/workflows/contrib.yml, or by hand. Fills <!-- downloads:start/end -->.
# pypistats only keeps 180 days, so every day it has is merged into assets/stats.json and the total is
# summed from there; the count keeps growing past 180 days. Mirror downloads are left out.
import html, json, os, re, sys, urllib.request

PYPI = ['agent-once']
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STORE = os.path.join(ROOT, 'assets', 'stats.json')

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'frogscooper-site'})
    return json.load(urllib.request.urlopen(req, timeout=30))

try:
    store = json.load(open(STORE, encoding='utf-8'))
except (OSError, ValueError):
    store = {}
store.pop('tests', None)
dl = store.setdefault('pypi', {})
for pkg in PYPI:
    days = dl.setdefault(pkg, {})
    try:
        for row in get(f'https://pypistats.org/api/packages/{pkg}/overall?mirrors=false')['data']:
            if row['category'] == 'without_mirrors':
                days[row['date']] = row['downloads']   # a day can be revised upward, never down
    except OSError as e:
        print('pypistats failed for', pkg, e)
downloads = sum(sum(days.values()) for days in dl.values())
json.dump(store, open(STORE, 'w', encoding='utf-8', newline='\n'), separators=(',', ':'), sort_keys=True)

inner = f'<a href="https://pypi.org/project/{html.escape(PYPI[0])}/">{downloads:,} PyPI downloads</a>'
path = sys.argv[1]
s = open(path, encoding='utf-8').read()
s2, n = re.subn(r'<!-- downloads:start -->.*?<!-- downloads:end -->',
                lambda m: f'<!-- downloads:start -->{inner}<!-- downloads:end -->', s, flags=re.S)
assert n == 1, 'downloads markers not found'
if s2 != s:
    open(path, 'w', encoding='utf-8').write(s2)
print(path, 'updated' if s2 != s else 'unchanged', f'{downloads} downloads')
