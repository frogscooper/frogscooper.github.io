import re, json, sys, datetime
s = open(sys.argv[1], encoding='utf-8').read()
heading = re.search(r'([\d,]+)\s*contributions\s*in the last year', s)
heading_total = int(heading.group(1).replace(',', '')) if heading else None
# GitHub has shuffled td attributes before, so read date/id/level by name.
cells = {}
for td in re.findall(r'<td\b[^>]*\bContributionCalendar-day\b[^>]*>', s):
    d = re.search(r'data-date="([\d-]+)"', td)
    i = re.search(r'\bid="([^"]+)"', td)
    l = re.search(r'data-level="(\d+)"', td)
    if d and i and l:
        cells[i.group(1)] = (d.group(1), l.group(1))
assert cells, 'no contribution day cells found'
tips = {m.group(1): m.group(2) for m in re.finditer(r'for="(contribution-day-component-\d+-\d+)"[^>]*>([^<]*)<', s)}
days = {}
for cid, (d, l) in cells.items():
    t = tips[cid]
    n = 0 if t.startswith('No contributions') else int(re.match(r'([\d,]+)', t).group(1).replace(',', ''))
    days[d] = [n, int(l)]
ordered = sorted(days)
start = datetime.date.fromisoformat(ordered[0])
for i, d in enumerate(ordered):
    assert d == (start + datetime.timedelta(days=i)).isoformat(), ('gap in calendar', d)
day_sum = sum(v[0] for v in days.values())
# The last-year heading can cover data-from/data-to even when the drawn week grid
# starts later. On 2026-12-20 the heading still counted 2025-12-14..20 (7 contribs)
# after those squares dropped off, so 840 vs a calendar sum of 833.
span_from = re.search(r'data-from="([\d-]+)', s)
span_to = re.search(r'data-to="([\d-]+)', s)
covers_heading = bool(span_from and span_to and ordered[0] == span_from.group(1) and ordered[-1] == span_to.group(1))
if heading_total is not None and covers_heading:
    assert day_sum == heading_total, (day_sum, heading_total)
elif heading_total is not None and day_sum != heading_total:
    print('heading', heading_total, 'calendar', day_sum, ordered[0], ordered[-1])
total = day_sum
out = {"user": "frogscooper", "total": total, "from": min(days), "to": max(days),
       "fetched": datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
       "days": [[d] + days[d] for d in ordered]}
try:  # nothing new: leave the file alone so the scheduled job doesn't commit a bare timestamp
    old = json.load(open(sys.argv[2], encoding='utf-8'))
except (OSError, ValueError):
    old = None
if old and old.get('total') == total and old.get('days') == out['days']:
    print('unchanged', total)
    sys.exit(0)
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
print(total, out['from'], out['to'], len(days), 'active days', sum(1 for v in days.values() if v[0]), 'max', max(v[0] for v in days.values()))
