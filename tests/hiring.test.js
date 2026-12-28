// Job chances: the ranking, the gaps and the published limits, for every job code. Run every test with: node --test tests/*.test.js
process.env.LIVE_FILE = require('node:path').join(__dirname, 'live-frozen.js'); // draws and scores of 27 December 2026, so that a new round never changes a test
const { test } = require('node:test');
const eq = require('node:assert/strict').equal, ok = require('node:assert/strict').ok;
const H = require('../js/hiring.js'), RAW = require('../js/data-hiring.js'), N = require('../js/data-noc.js'), L = require('../js/data-learn.js'), R = require('../js/data-rules.js');
const D = H.data(), KEYS = D.keys, near = (a, b, d, m) => ok(Math.abs(a - b) <= d, `${m || ''} ${a} against ${b}`);
const line = c => RAW.jobs.split('\n').find(l => l.startsWith(c + '|')).split('|'), cell = (c, k) => line(c)[5].split(';')[KEYS.indexOf(k)].split(',');

test('Every job and province is there', () => {
  eq(Object.keys(D.job).length, 516); N.forEach(n => ok(D.job[n.code], n.code)); eq(KEYS.length, 13); eq(Object.keys(R.prov).sort().join(), KEYS.slice().sort().join());
  eq(Object.values(D.group).filter(g => g.code.length === 2).length, 45);
  const areas = Object.values(D.areas).reduce((a, x) => a + x.length, 0); eq(areas, 72); Object.values(D.job).forEach(j => eq(j.areas.length, areas, j.code));
  for (const k of ['CA', ...KEYS]) { const p = D.prov[k]; ok(p.ur > 1 && p.ur < 25 && p.grow > .9 && p.grow < 1.5 && p.all > 100, k); }
});
test('The parts add up to the totals Statistics Canada publishes', () => {
  // The ten broad groups against all jobs. A small rest has no job code.
  const broad = Object.values(D.group).filter(g => g.code.length === 1).reduce((a, g) => a + g.ca, 0); near(broad / D.prov.CA.all, .985, .02, 'broad groups');
  near(KEYS.reduce((a, k) => a + D.prov[k].all, 0) / D.prov.CA.all, 1, .005, 'provinces'); near(KEYS.reduce((a, k) => a + D.prov[k].people, 0) / D.prov.CA.people, 1, .001, 'census');
});
test('The measure, worked out by hand', () => {
  // Cooks in BC: open jobs, divided by the census count raised by the growth of BC's labour force.
  const [open, , people] = cell('63200', 'BC').map(Number), r = H.job('63200').ranked.find(x => x.k === 'BC'); near(r.rate, 100 * open / (people * D.prov.BC.grow), 1e-9); eq(r.open, open);
  const ca = 100 * Number(line('63200')[1]) / KEYS.reduce((a, k) => a + Number(cell('63200', k)[2] || 0) * D.prov[k].grow, 0); near(H.job('63200').ca, ca, 1e-9); near(r.ratio, r.rate / ca, 1e-9);
});
test('Every job gets an honest ranking', () => {
  let exact = 0, est = 0;
  for (const c of Object.keys(D.job)) {
    const r = H.job(c), all = [...r.ranked, ...r.rest].map(x => x.k); eq(new Set(all).size, 13, c); eq(all.length, 13, c); ok(r.ranked.length >= H.NEED, c); ok(r.ca > 0, c); if (r.exact) exact++; else ok(r.title, c);
    r.ranked.forEach((x, i) => {
      ok(isFinite(x.rate) && x.rate >= 0 && x.people >= H.FEW, c + x.k); if (i) ok(x.rate <= r.ranked[i - 1].rate, c); eq(x.tier, x.ratio >= 1.2 ? 'more' : x.ratio <= .8 ? 'fewer' : 'same', c + x.k);
      if (x.est) { est++; ok(r.exact && x.open === null, c); eq(D.job[c].at[x.k].q, 0, c); const g = Object.values(D.group).find(y => y.title === x.est && c.startsWith(y.code) && D.job[c].ca / y.ca >= .3); ok(g, `${c} ${x.k}: estimate from a group where the job is too small`); }
      else if (r.exact) { const q = Number(cell(c, x.k)[1]); ok(Math.abs(q) >= 2, c + x.k); eq(x.rough, q < 0, c + x.k); }
    });
    r.rest.forEach(x => ok(x.near.title && x.near.rate >= 0 && x.near.ca > 0 && x.near.tier, c + x.k));
  }
  ok(exact > 180 && exact < 516, 'exact ' + exact); ok(est > 0);
});
test('A hidden Canadian total is replaced by the average of the provinces with a number, and says so', () => {
  const l = Object.keys(D.job).map(H.job).filter(r => r.part); l.forEach(r => { ok(r.ranked.some(x => x.ratio >= 1) && r.ranked.some(x => x.ratio <= 1), r.code); eq(r.ranked.some(x => x.est), false); });
});
test('TEER levels', () => {
  for (const t of [0, 1, 2, 3, 4, 5]) {
    const r = H.teer(t); eq(r.ranked.length + r.rest.length, 13); ok(r.ranked.length >= 7, 'TEER ' + t); r.ranked.forEach(x => ok(x.cover >= .7)); r.rest.forEach(x => ok(x.cover < .7)); near(r.ca, 2.3, 1.2, 'TEER ' + t);
    const top = H.top(t); ok(top.length >= 5); top.forEach((x, i) => { eq(x.code[1], String(t)); ok(x.open >= 400); if (i) ok(x.rate <= top[i - 1].rate); });
  }
});
test('Job Bank ratings, pay and unemployment never change the order', () => {
  const j = D.job['63200'], was = H.job('63200').ranked.map(x => x.k + x.rate).join(), keep = JSON.stringify(j.at); for (const k of KEYS) Object.assign(j.at[k], { outlook: 1, pay: 99, low: 1, high: 99, hired: 9999 });
  eq(H.job('63200').ranked.map(x => x.k + x.rate).join(), was); j.at = JSON.parse(keep);
});
test('“More than the average job” needs both official worker counts to agree', () => {
  const avg = H.whole('CA').ca; let split = 0;
  for (const [c, j] of Object.entries(D.job)) { const r = H.job(c); if (!j.ca) { eq(r.demand, ''); continue; } const a = H.table(j).ca / avg, b = j.count ? 100 * j.ca / j.count / avg : a; if (r.demand === 'more') ok(a >= 1.2 && b >= 1.2, c); if (r.demand === 'fewer') ok(a <= .8 && b <= .8, c); if (!r.demand) split++; }
  ok(split > 0);
});
test('Areas are read from the right place', () => {
  // The last province with areas is BC, so its ratings are the last eight digits.
  const last = line('63200')[6].slice(-8); H.areas('63200', 'BC').forEach(a => eq(String(a.r), last[D.areas.BC.indexOf(a.name)], a.name)); eq(H.areas('63200', 'PE').length, 0);
  for (const k of Object.keys(D.areas)) { const l = H.areas('65201', k); ok(l.length <= D.areas[k].length); l.forEach((a, i) => i && ok(a.r <= l[i - 1].r)); }
});
test('Low-wage LMIA lines and city rates', () => {
  const W = L.lowWage; eq(Object.keys(W.line).sort().join(), KEYS.slice().sort().join()); Object.values(W.line).forEach(v => ok(v > 28 && v < 60)); const c = Object.values(W.city).flatMap(o => Object.values(o)); eq(c.length, 42); c.forEach(v => ok(v > 2 && v < 15)); eq(c.filter(v => v >= W.limit).length, 31); ok(/^\d{4}-\d\d-\d\d$/.test(W.until));
  for (const u of [W.src, W.lineSrc, L.jobAds('63200', 'SK'), L.jobAds('63200', 'SK', 1)]) ok(u.startsWith('https://')); ok(L.jobAds('63200', 'SK', 1).endsWith('fn21=63200&fprov=SK&fglo=1'));
});
