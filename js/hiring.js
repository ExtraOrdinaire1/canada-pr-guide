// Where a job is easier to get. The measure is open jobs for every 100 people in that job, province by province.
// Open jobs: Statistics Canada, average of the last 4 quarters. People: 2021 Census, raised by how much each province's labour force has grown since.
// The census is used because it counts every province the same way. Job Bank's own counts do not, and its star ratings may not be compared between provinces.
const HIRE = (() => {
  const NEED = 4, FEW = 100, MORE = 1.2, FEWER = .8, COVER = .7, SHARE = .3;
  let D = null;
  const num = x => x === undefined || x === '' ? null : Number(x);
  function data() {
    if (D) return D;
    const H = typeof HIRING !== 'undefined' ? HIRING : typeof require === 'function' ? require('./data-hiring.js') : null;
    if (!H) return null;
    const cell = (c, k) => {
      const [open, q, people, outlook, why, low, pay, high, hired] = c.split(','), y = /y$/.test(pay || '');
      return { k, open: num(open), q: num(q) || 0, people: num(people) || 0, outlook: num(outlook), why: why || '', low: num(low), pay: num((pay || '').replace('y', '')), high: num(high), yearly: y, hired: num(hired) || 0 };
    };
    const row = s => Object.fromEntries(s.split(';').map((c, i) => [H.keys[i], cell(c, H.keys[i])])), job = {}, group = {};
    for (const l of H.jobs.split('\n')) { const [code, ca, was, count, asks, cells, areas] = l.split('|'); job[code] = { code, ca: num(ca), was: num(was), count: num(count), asks: asks.split(',').map(num), at: row(cells), areas }; }
    for (const l of H.groups.split('\n')) { const [code, title, ca, cells] = l.split('|'); group[code] = { code, title, ca: num(ca), at: row(cells) }; }
    return D = { ...H, job, group };
  }
  const now = (people, k) => people * data().prov[k].grow;
  const tier = r => r === null ? '' : r >= MORE ? 'more' : r <= FEWER ? 'fewer' : 'same';
  const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);

  // One job or group of jobs in every province. rate is null when there is no fair number.
  // part: the Canadian total is hidden, so the average is that of the provinces with a number.
  function table(x) {
    const d = data(), all = sum(d.keys, k => now(x.at[k].people, k)), on = d.keys.filter(k => x.at[k].q && now(x.at[k].people, k) >= FEW), part = !x.ca && on.length > 0, at = {};
    const ca = x.ca && all ? 100 * x.ca / all : part ? 100 * sum(on, k => x.at[k].open) / sum(on, k => now(x.at[k].people, k)) : null;
    for (const k of d.keys) {
      const c = x.at[k], people = now(c.people, k), rate = c.q && people >= FEW ? 100 * c.open / people : null, ratio = rate === null || !ca ? null : rate / ca;
      at[k] = { k, open: c.q ? c.open : null, quarters: Math.abs(c.q), rough: c.q < 0, people: Math.round(people), rate, ratio, tier: tier(ratio) };
    }
    return { ca, part, open: x.ca, people: Math.round(all), at };
  }
  const ranked = t => Object.values(t.at).filter(x => x.rate !== null).sort((a, b) => b.rate - a.rate);
  const find = code => { const d = data(); return d.job[code] || d.group[code]; };
  // All jobs together, the last fallback for a small province.
  const whole = k => { const p = data().prov, at = x => 100 * p[x].all / (p[x].people * p[x].grow); return { title: 'All jobs together', rate: at(k), ca: at('CA') }; };
  // The closest wider group with a number for this province.
  function near(code, k, from) {
    for (let n = Math.min(from, 4); n >= 1; n--) { const g = data().group[code.slice(0, n)], t = g && table(g); if (t && !t.part && t.at[k].rate !== null) return { title: g.title, rate: t.at[k].rate, ca: t.ca, tier: t.at[k].tier }; }
    const w = whole(k); return { ...w, tier: tier(w.rate / w.ca) };
  }
  // How this job compares with the average job in Canada. Two official worker counts exist; both must agree before we say more or fewer.
  function demand(j) {
    const t = table(j), avg = whole('CA').ca; if (!j.ca) return '';
    const a = t.ca / avg, b = j.count ? 100 * j.ca / j.count / avg : a, lo = Math.min(a, b), hi = Math.max(a, b);
    return lo >= MORE ? 'more' : hi <= FEWER ? 'fewer' : lo > FEWER && hi < MORE ? 'same' : '';
  }

  // Fills a gap from a wider group, scaled by how the job compares with that group across Canada. Only when the job is at least 30% of the group:
  // tested on known numbers, that lands within about 17%. For a smaller share it is no better than guessing the Canadian average, so the gap stays open.
  function guess(j, t) {
    const d = data(); if (!j.ca) return t;
    for (const k of d.keys) {
      const x = t.at[k]; if (x.rate !== null || x.people < FEW) continue;
      for (const n of [4, 3, 2]) {
        const g = d.group[j.code.slice(0, n)], y = g && g.ca && j.ca / g.ca >= SHARE && table(g); if (!y || y.at[k].rate === null) continue;
        const rate = y.at[k].rate * t.ca / y.ca; t.at[k] = { ...x, open: null, rate, ratio: rate / t.ca, tier: tier(rate / t.ca), rough: y.at[k].rough, est: g.title }; break;
      }
    }
    return t;
  }
  // The ranking for one job. If fewer than 4 provinces have a number for the exact job, similar jobs are compared instead.
  function job(code) {
    const d = data(), j = d.job[code]; if (!j) return null;
    let n = 5, x = j, t = guess(j, table(j));
    while (ranked(t).length < NEED && n > 1) { n--; const g = d.group[code.slice(0, n)]; if (g) { x = g; t = table(g); } }
    const list = ranked(t), own = table(j), on = new Set(list.map(r => r.k));
    return { code, exact: n === 5, title: n === 5 ? '' : x.title, ca: t.ca, part: t.part, open: t.open, change: n === 5 && j.was && j.ca ? j.ca / j.was - 1 : null, demand: demand(j), asks: j.asks, own,
      ranked: list, rest: d.keys.filter(k => !on.has(k)).map(k => ({ k, open: t.at[k].open, people: t.at[k].people, quarters: t.at[k].quarters, near: near(code, k, n - 1) })) };
  }
  // The ranking for a whole TEER level, added up from the 45 major groups. A province needs numbers for 70% of its people at that level.
  function teer(level) {
    const d = data(), gs = Object.values(d.group).filter(g => g.code.length === 2 && g.code[1] === String(level)), at = {}, caPeople = sum(gs, g => sum(d.keys, k => now(g.at[k].people, k))), ca = 100 * sum(gs, g => g.ca || 0) / caPeople;
    for (const k of d.keys) {
      const all = sum(gs, g => now(g.at[k].people, k)), ok = gs.filter(g => g.at[k].q), people = sum(ok, g => now(g.at[k].people, k)), open = sum(ok, g => g.at[k].open), cover = all ? people / all : 0;
      const rate = cover >= COVER ? 100 * open / people : null, ratio = rate === null ? null : rate / ca;
      at[k] = { k, open: ok.length ? open : null, people: Math.round(all), cover, rough: sum(ok.filter(g => g.at[k].q < 0), g => g.at[k].open) * 2 > open, rate, ratio, tier: tier(ratio) };
    }
    const list = ranked({ at }), on = new Set(list.map(r => r.k));
    return { level, ca, open: sum(gs, g => g.ca || 0), at, ranked: list, rest: d.keys.filter(k => !on.has(k)).map(k => { const w = whole(k); return { k, cover: at[k].cover, near: { ...w, tier: tier(w.rate / w.ca) } }; }) };
  }
  // Jobs at one level with the most open jobs for their size, using the larger of the two worker counts so nothing is overstated.
  const top = (level, n = 12, least = 400) => Object.values(data().job).filter(j => j.code[1] === String(level) && j.ca >= least).map(j => { const p = Math.max(table(j).people, j.count || 0); return { code: j.code, open: j.ca, rate: p ? 100 * j.ca / p : 0 }; }).sort((a, b) => b.rate - a.rate).slice(0, n);
  // Job Bank's rating of each area. Ratings may be compared inside one province, never between provinces.
  function areas(code, k) {
    const d = data(), j = d.job[code]; if (!j || !d.areas[k]) return [];
    let i = 0; for (const p of Object.keys(d.areas)) { if (p === k) break; i += d.areas[p].length; }
    return d.areas[k].map((name, n) => ({ name, r: Number(j.areas[i + n]) })).filter(a => a.r).sort((a, b) => b.r - a.r);
  }
  return { data, job, teer, top, areas, whole, table, find, tier, MORE, FEWER, NEED, FEW };
})();
if (typeof module !== 'undefined') module.exports = HIRE;
