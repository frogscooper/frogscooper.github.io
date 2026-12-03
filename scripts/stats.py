# The "shipped" line on the home profile card:
#   python3 scripts/stats.py index.html
# Runs every 4h from .github/workflows/contrib.yml, or by hand. Fills <!-- shipped:start/end --> with
#   - tests: shallow-clones my public non-fork repos and counts test functions in them (Rust #[test],
#     Python def test_*, JS/TS it()/test(), C# [Test]/[Fact]). Parametrized cases count once, so
#     this is a floor, shown as "N+".
#   - PyPI downloads: pypistats only keeps 180 days, so every day it has is merged into
#     assets/stats.json and the total is summed from there; the count keeps growing past 180 days.
# Uses GITHUB_TOKEN for the repo listing if set.
import datetime, html, json, os, re, subprocess, sys, tempfile, urllib.request

USER = 'frogscooper'
SKIP = {'frogscooper.github.io', 'dotfiles'}
PYPI = ['agent-once']
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STORE = os.path.join(ROOT, 'assets', 'stats.json')
VENDOR = {'.git', 'node_modules', 'target', '.venv', 'venv', 'vendor', 'third_party', 'dist', 'build'}

def get(url, gh=False):
    h = {'User-Agent': USER + '-site'}
    if gh and os.environ.get('GITHUB_TOKEN'):
        h['Authorization'] = 'Bearer ' + os.environ['GITHUB_TOKEN']
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=30))

RUST = re.compile(r'#\[\s*(?:[\w:]+::)?test\b')
PY = re.compile(r'^\s*(?:async\s+)?def\s+test_?\w*\s*\(', re.M)
JS = re.compile(r'^\s*(?:it|test)(?:\.(?:each\([^\n]*?\)|only|concurrent))?\s*\(', re.M)
CS = re.compile(r'\[\s*(?:Test|Fact|Theory|TestMethod)\b')

def count(dirpath):
    n = 0
    for base, dirs, files in os.walk(dirpath):
        dirs[:] = [d for d in dirs if d not in VENDOR]
        in_tests = re.search(r'(^|/)(tests?|__tests__|spec)(/|$)', os.path.relpath(base, dirpath)) is not None
        for f in files:
            p = os.path.join(base, f)
            try:
                if f.endswith('.rs'):
                    n += len(RUST.findall(open(p, encoding='utf-8', errors='ignore').read()))
                elif f.endswith('.py') and (in_tests or f.startswith('test_') or f.endswith('_test.py')):
                    n += len(PY.findall(open(p, encoding='utf-8', errors='ignore').read()))
                elif re.search(r'\.(test|spec)\.[cm]?[jt]sx?$', f) or (in_tests and re.search(r'\.[cm]?[jt]sx?$', f)):
                    n += len(JS.findall(open(p, encoding='utf-8', errors='ignore').read()))
                elif f.endswith('.cs'):
                    n += len(CS.findall(open(p, encoding='utf-8', errors='ignore').read()))
            except OSError:
                pass
    return n

repos = [r for r in get(f'https://api.github.com/users/{USER}/repos?type=owner&per_page=100', gh=True)
         if not r['fork'] and r['name'] not in SKIP]
tests, per = 0, {}
with tempfile.TemporaryDirectory() as tmp:
    for r in repos:
        d = os.path.join(tmp, r['name'])
        if subprocess.run(['git', 'clone', '-q', '--depth=1', r['clone_url'], d], capture_output=True).returncode:
            continue
        per[r['name']] = count(d)
        tests += per[r['name']]

try:
    store = json.load(open(STORE, encoding='utf-8'))
except (OSError, ValueError):
    store = {}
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
store['tests'] = per
json.dump(store, open(STORE, 'w', encoding='utf-8', newline='\n'), separators=(',', ':'), sort_keys=True)

pkg = PYPI[0]
inner = (f'{tests:,}+ tests &middot; <a href="https://pypi.org/project/{html.escape(pkg)}/">{downloads:,} PyPI downloads</a>'
         f' &middot; ftfy-rs 20&ndash;500&times; faster')
path = sys.argv[1]
s = open(path, encoding='utf-8').read()
s2, n = re.subn(r'<!-- shipped:start -->.*?<!-- shipped:end -->',
                lambda m: f'<!-- shipped:start -->{inner}<!-- shipped:end -->', s, flags=re.S)
assert n == 1, 'shipped markers not found'
if s2 != s:
    open(path, 'w', encoding='utf-8').write(s2)
print(path, 'updated' if s2 != s else 'unchanged', f'{tests} tests', per, f'{downloads} downloads')
