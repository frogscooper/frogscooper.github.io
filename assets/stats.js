// Live GitHub stats on the home profile card, fetched in the browser on every load.
// Same sources as scripts/gh.py, which bakes the fallback values every 2h:
//   <!-- gh-repos:start/end -->  my public non-fork repo count
//   <!-- merged:start/end -->    star counts on the "merged into" repo chips
// Errors and rate limits (60 requests/hour without a token) leave the baked values alone.
(() => {
  const USER = 'frogscooper', KEY = 'gh-stats:v1', TTL = 5 * 60 * 1000;
  const stars = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k`.replace('.0k', 'k') : String(n));

  const api = async (path) => {
    const r = await fetch('https://api.github.com' + path, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(`${r.status} ${path}`);
    return r.json();
  };

  // The nodes between <!-- name:start --> and <!-- name:end -->, or null if the markers are missing.
  const between = (name) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT);
    let start = null, n;
    while ((n = w.nextNode())) {
      const t = n.data.trim();
      if (t === name + ':start') start = n;
      else if (t === name + ':end' && start && start.parentNode === n.parentNode) return [start, n];
    }
    return null;
  };
  const fill = (name, html) => {
    const m = between(name);
    if (!m) return;
    const [start, end] = m, range = document.createRange();
    range.setStartAfter(start); range.setEndBefore(end);
    const fresh = range.createContextualFragment(html);
    const a = document.createElement('div'), b = document.createElement('div');
    a.append(range.cloneContents()); b.append(fresh.cloneNode(true));
    if (a.innerHTML === b.innerHTML) return;  // already current, nothing to swap
    range.deleteContents();
    end.before(fresh);
  };

  // owner/name of every "merged into" chip, from its PR search link
  const chips = () => [...document.querySelectorAll('.merged a.repo')].map((a) => ({
    a, name: new URL(a.href).pathname.split('/').slice(1, 3).join('/'),
  }));

  // Cached numbers are painted first, then the network fills in anything stale.
  const state = { t: 0, count: null, stars: {} };
  try { Object.assign(state, JSON.parse(sessionStorage.getItem(KEY) || 'null') || {}); } catch (e) {}
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };

  const paint = () => {
    if (state.count != null) fill('gh-repos', String(state.count));
    for (const { a, name } of chips()) {
      const n = state.stars[name.toLowerCase()];
      if (n == null) continue;
      a.title = `${n.toLocaleString('en-US')} stars`;
      const em = a.querySelector('em');
      if (em) em.textContent = `★ ${stars(n)}`;
    }
  };

  (async () => {
    paint();
    if (Date.now() - state.t < TTL) return;
    let all = [];
    for (let page = 1; page <= 10; page++) {  // 100 per page, same paging as scripts/gh.py
      const batch = await api(`/users/${USER}/repos?type=owner&per_page=100&page=${page}`);
      all = all.concat(batch);
      if (batch.length < 100) break;
    }
    state.count = all.filter((r) => !r.fork).length;
    const names = [...new Set(chips().map((c) => c.name))];
    const got = await Promise.allSettled(names.map((n) => api('/repos/' + n)));
    for (const g of got) if (g.status === 'fulfilled') state.stars[g.value.full_name.toLowerCase()] = g.value.stargazers_count;
    state.t = Date.now();
    save();
    paint();
  })().catch(() => {});  // offline or rate limited: keep whatever is already on the page
})();
