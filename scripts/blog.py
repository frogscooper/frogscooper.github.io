# The devblog: Markdown in, static HTML out.
#   python3 scripts/blog.py
# Reads blog/_src/*.md (front matter: title, date, tags, summary), renders each with
# blog/_post.html into blog/<slug>.html, rebuilds blog/index.html and one page per tag under
# blog/tag/<tag>/, and refreshes the <!-- blog:start/end --> block in sitemap.xml.
# Stdlib only, plus the shared nav from scripts/nav.py. The generated HTML is committed, so
# GitHub Pages serves it like every other page; .github/workflows/blog.yml runs this on push.
# Markdown subset: headings, paragraphs, **bold**, *italic*, `code`, [links](url), images,
# fenced code blocks, ordered/unordered lists, blockquotes and --- rules.
import datetime, html, os, re
from nav import links, tabs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'blog', '_src')
BASE = 'https://frogscooper.dev'

def esc(s):
    return html.escape(str(s), quote=True)

# ---------- markdown ----------

def inline(s):
    codes = []
    def stash(m):
        codes.append(html.escape(m.group(1), quote=False))
        return f'\x00{len(codes) - 1}\x00'
    s = re.sub(r'`([^`]+)`', stash, s)
    s = html.escape(s, quote=False)
    s = re.sub(r'!\[([^\]]*)\]\(([^)\s]+)\)', r'<img src="\2" alt="\1" loading="lazy">', s)
    s = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', r'<a href="\2">\1</a>', s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)', r'<em>\1</em>', s)
    return re.sub(r'\x00(\d+)\x00', lambda m: f'<code>{codes[int(m.group(1))]}</code>', s)

def md(text):
    lines, out, i = text.split('\n'), [], 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        fence = re.match(r'^```(\w*)\s*$', line)
        if fence:
            lang, i, buf = fence.group(1), i + 1, []
            while i < len(lines) and not lines[i].startswith('```'):
                buf.append(lines[i]); i += 1
            i += 1
            cls = f' class="language-{lang}"' if lang else ''
            out.append(f'<pre><code{cls}>{html.escape(chr(10).join(buf), quote=False)}</code></pre>')
            continue
        h = re.match(r'^(#{1,6})\s+(.*)$', line)
        if h:
            n = len(h.group(1))
            out.append(f'<h{n}>{inline(h.group(2))}</h{n}>'); i += 1
            continue
        if re.match(r'^\s*(---+|\*\*\*+)\s*$', line):
            out.append('<hr>'); i += 1
            continue
        if line.startswith('>'):
            buf = []
            while i < len(lines) and lines[i].startswith('>'):
                buf.append(re.sub(r'^>\s?', '', lines[i])); i += 1
            out.append('<blockquote>\n' + md('\n'.join(buf)) + '\n</blockquote>')
            continue
        li = re.match(r'^\s*([-*+]|\d+\.)\s+', line)
        if li:
            ordered, items = li.group(1)[0].isdigit(), []
            while i < len(lines):
                m = re.match(r'^\s*([-*+]|\d+\.)\s+(.*)$', lines[i])
                if not m or m.group(1)[0].isdigit() != ordered:
                    break
                items.append(m.group(2)); i += 1
            tag = 'ol' if ordered else 'ul'
            out.append(f'<{tag}>' + ''.join(f'<li>{inline(x)}</li>' for x in items) + f'</{tag}>')
            continue
        buf = []
        while i < len(lines) and lines[i].strip() \
                and not re.match(r'^(#{1,6}\s|```|>|\s*([-*+]|\d+\.)\s)', lines[i]) \
                and not re.match(r'^\s*(---+|\*\*\*+)\s*$', lines[i]):
            buf.append(lines[i].strip()); i += 1
        out.append('<p>' + inline(' '.join(buf)) + '</p>')
    return '\n'.join(out)

def plain(text):
    s = re.sub(r'```.*?```', ' ', text, flags=re.S)
    s = re.sub(r'!\[[^\]]*\]\([^)]*\)', ' ', s)
    s = re.sub(r'\[([^\]]+)\]\([^)]*\)', r'\1', s)
    s = re.sub(r'[#>*_`]', '', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s[:157] + '…' if len(s) > 157 else s

# ---------- posts ----------

def slugify(tag):
    return re.sub(r'[^a-z0-9]+', '-', tag.lower()).strip('-')

def datefmt(d):
    return d.strftime('%b %d %Y').lower()

def read(name):
    return open(os.path.join(ROOT, 'blog', name), encoding='utf-8').read()

def load(path):
    s = open(path, encoding='utf-8').read()
    m = re.match(r'^---\r?\n(.*?)\r?\n---\r?\n(.*)$', s, re.S)
    assert m, f'{path}: needs front matter'
    meta = {}
    for line in m.group(1).splitlines():
        key, _, value = line.partition(':')
        if key.strip():
            meta[key.strip().lower()] = value.strip()
    body = m.group(2).strip() + '\n'
    return {
        'slug': os.path.splitext(os.path.basename(path))[0],
        'title': meta['title'],
        'date': datetime.date.fromisoformat(meta['date']),
        'tags': [t.strip() for t in meta.get('tags', '').split(',') if t.strip()],
        'summary': meta.get('summary') or plain(body),
        'content': md(body),
    }

def tags_of(p):
    return ' '.join(f'<a class="tag" href="/blog/tag/{slugify(t)}/">{esc(t)}</a>' for t in p['tags'])

def item(p):
    meta = f'<time datetime="{p["date"]}">{datefmt(p["date"])}</time>'
    if p['tags']:
        meta += ' · ' + esc(', '.join(p['tags']))
    return (f'        <li><a class="title" href="/blog/{p["slug"]}.html">{esc(p["title"])}</a>'
            f'<span class="meta">{meta}</span><p>{esc(p["summary"])}</p></li>')

def fill(tpl, here, **kw):
    s = re.sub(r'(<!-- nav:start -->).*?(<!-- nav:end -->)',
               lambda m: m.group(1) + tabs(here) + m.group(2), tpl, flags=re.S)
    s = re.sub(r'(<!-- links:start -->).*?(<!-- links:end -->)',
               lambda m: m.group(1) + links() + m.group(2), s, flags=re.S)
    for k, v in kw.items():
        s = s.replace('{{' + k + '}}', str(v))
    left = re.search(r'\{\{(\w+)\}\}', s)
    assert not left, f'unfilled placeholder {left.group(0)} on {here}'
    return s

def write(path, s):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w', encoding='utf-8', newline='\n').write(s)

# ---------- build ----------

post_tpl, index_tpl = read('_post.html'), read('_index.html')
posts = sorted((load(os.path.join(SRC, f)) for f in os.listdir(SRC) if f.endswith('.md')),
               key=lambda p: (p['date'], p['title']), reverse=True)
by_tag = {}
for p in posts:
    for t in p['tags']:
        by_tag.setdefault(t, []).append(p)
tag_count = {t: len(v) for t, v in by_tag.items()}

expected = set()
for p in posts:
    url = f'/blog/{p["slug"]}.html'
    expected.add(f'blog/{p["slug"]}.html')
    write(os.path.join(ROOT, 'blog', p['slug'] + '.html'), fill(
        post_tpl, url,
        title=esc(p['title']), description=esc(p['summary']), url=BASE + url,
        iso=p['date'], date=datefmt(p['date']),
        dateline=f'<time datetime="{p["date"]}">{datefmt(p["date"])}</time>' + (' · ' + esc(', '.join(p['tags'])) if p['tags'] else ''),
        content=p['content'], tags=tags_of(p)))

def cloud():
    chips = ''.join(f'<a class="tag" href="/blog/tag/{slugify(t)}/">{esc(t)} <span>{n}</span></a>'
                    for t, n in sorted(tag_count.items()))
    return (f'    <section class="shelf">\n      <div class="sec-head"><h2>Tags</h2><span>{len(tag_count)}</span></div>\n'
            f'      <div class="tag-cloud">{chips}</div>\n    </section>')

def listing(title, heading, intro, crumb, url, items, tags):
    return fill(index_tpl, url, title=esc(title), description=esc(intro), url=BASE + url,
                crumb=crumb, heading=esc(heading), intro=esc(intro),
                posts='\n'.join(item(p) for p in items), tags=tags)

index_url = '/blog/'
expected.add('blog/index.html')
write(os.path.join(ROOT, 'blog', 'index.html'), listing(
    'Devblog', 'Devblog', 'Notes from the workshop: what I build, what breaks, and what I learn.',
    '<a href="/">frogscooper</a> / blog /', index_url, posts, cloud()))

for t, ps in sorted(by_tag.items()):
    url = f'/blog/tag/{slugify(t)}/'
    expected.add(f'blog/tag/{slugify(t)}/index.html')
    write(os.path.join(ROOT, 'blog', 'tag', slugify(t), 'index.html'), listing(
        f'Tagged: {t}', f'Tagged: {t}', f'{len(ps)} post{"s" if len(ps) != 1 else ""}.',
        '<a href="/">frogscooper</a> / <a href="/blog/">blog</a> / tag /', url, ps, cloud()))

# remove pages this build no longer produces (a renamed post or a dropped tag)
def stale(path):
    return os.path.relpath(path, ROOT).replace(os.sep, '/') not in expected

for f in os.listdir(os.path.join(ROOT, 'blog')):
    p = os.path.join(ROOT, 'blog', f)
    if f.endswith('.html') and not f.startswith('_') and stale(p):
        os.remove(p)
tagroot = os.path.join(ROOT, 'blog', 'tag')
if os.path.isdir(tagroot):
    for d in os.listdir(tagroot):
        p = os.path.join(tagroot, d, 'index.html')
        if os.path.exists(p) and stale(p):
            os.remove(p)
            if not os.listdir(os.path.join(tagroot, d)):
                os.rmdir(os.path.join(tagroot, d))

# sitemap: keep the generated URLs between the markers
path = os.path.join(ROOT, 'sitemap.xml')
s = open(path, encoding='utf-8').read()
urls = [index_url] + [f'/blog/{p["slug"]}.html' for p in posts] + [f'/blog/tag/{slugify(t)}/' for t in sorted(by_tag)]
inner = '\n' + ''.join(f'  <url><loc>{BASE}{u}</loc></url>\n' for u in urls) + '  '
s2, n = re.subn(r'<!-- blog:start -->.*?<!-- blog:end -->',
                lambda m: '<!-- blog:start -->' + inner + '<!-- blog:end -->', s, flags=re.S)
assert n == 1, 'sitemap: blog markers not found'
if s2 != s:
    open(path, 'w', encoding='utf-8', newline='\n').write(s2)

# homepage: keep the latest posts between the home-blog markers
home_path = os.path.join(ROOT, 'index.html')
hs = open(home_path, encoding='utf-8').read()
if '<!-- home-blog:start -->' in hs:
    def home_row(p):
        tags = esc(' · '.join(p['tags'])) if p['tags'] else 'devblog'
        return (
            f'          <a class="note-item" href="/blog/{p["slug"]}.html">\n'
            f'            <div class="note-top">\n'
            f'              <span class="note-pill tag">{tags}</span>\n'
            f'              <time class="note-meta" datetime="{p["date"]}">{datefmt(p["date"])}</time>\n'
            f'            </div>\n'
            f'            <h4>{esc(p["title"])}</h4>\n'
            f'            <div class="note-foot">\n'
            f'              <span>devblog</span>\n'
            f'              <span class="note-arrow">→</span>\n'
            f'            </div>\n'
            f'          </a>'
        )
    rows = '\n' + '\n'.join(home_row(p) for p in posts[:4]) + '\n          '
    hs2, hn = re.subn(r'<!-- home-blog:start -->.*?<!-- home-blog:end -->',
                      lambda m: '<!-- home-blog:start -->' + rows + '<!-- home-blog:end -->', hs, flags=re.S)
    assert hn == 1, 'index.html: home-blog markers not found'
    if hs2 != hs:
        open(home_path, 'w', encoding='utf-8', newline='\n').write(hs2)

print(f'{len(posts)} posts, {len(by_tag)} tags -> blog/')
