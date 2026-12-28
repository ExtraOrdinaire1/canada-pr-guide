// Scores, rankings, data and costs. Run every test with: node --test tests/*.test.js
process.env.LIVE_FILE = require('node:path').join(__dirname, 'live-frozen.js'); // draws and scores of 27 December 2026, so that a new round never changes a test
const { test } = require('node:test');
const eq = require('node:assert/strict').equal, ok = require('node:assert/strict').ok;
const C = require('../js/calc.js'), R = require('../js/data-rules.js'), { IRCC } = require('../js/data-ircc.js'), G = require('../js/data-guides.js'), N = require('../js/data-noc.js'), H = require('../js/data-learn.js');
const lang = n => ({ test: 'clb', r: n, w: n, l: n, s: n });
const blank = { ...C.DEFAULT, live: 'XX', ...lang(0), noc: '65201', age: 60 };

test('CRS maximums match the official tables', () => {
  const best = { ...blank, age: 25, edu: 'phd', ...lang(10), fr: 10, canMonths: 60, forYears: 3, noc: '31102', studyProv: 'ON', studyLen: 'm', sibling: true };
  const a = C.crs(best); eq(a.coreTotal, 570); eq(a.core['Canadian work and wage level'], 150); eq(a.transfer, 100); eq(a.total, 570 + 100 + 15 + 50 + 30);
  const b = C.crs({ ...best, partner: 'yes', spEdu: 'phd', spLang: 9, spCan: 5 }); eq(b.coreTotal, 530); eq(b.spouse, 40);
  eq(C.crs({ ...best, nominated: true }).total, 1200 + 70);
});
test('CRS sample profiles worked out by hand', () => {
  // 29, bachelor's, CLB 9, 1 year in Canada as an accounting technician, 3-year Canadian degree:
  // 110 + 120 + 124 + 40 = 394; education 25 (language) + 13 (work) = 38; study 30. Total 462.
  eq(C.crs({ ...blank, age: 29, edu: 'bach', ...lang(9), canMonths: 12, noc: '12200', studyProv: 'BC', studyLen: '3' }).total, 462);
  // Same person as a software developer (1.5 times the median wage): 40 more.
  eq(C.crs({ ...blank, age: 29, edu: 'bach', ...lang(9), canMonths: 12, noc: '21232', studyProv: 'BC', studyLen: '3' }).total, 502);
  // 35, master's, CLB 7, 3 years abroad: 77 + 135 + 68 = 280; education 25, foreign work 25. Total 330.
  eq(C.crs({ ...blank, age: 35, edu: 'masters', ...lang(7), forYears: 3 }).total, 330);
  // A job offer in a 2x occupation beats 1 year of ordinary work.
  eq(C.crs({ ...blank, age: 35, noc: '21330', offer: 'BC' }).core['Canadian work and wage level'], 100);
});
test('French can be the first language, and the French bonus depends on English', () => {
  const f = C.crs({ ...blank, fr: 8, ...lang(0) }); eq(f.firstIsFrench, true); eq(f.extra['French ability'], 25);
  eq(C.crs({ ...blank, fr: 7, ...lang(5) }).extra['French ability'], 50); eq(C.crs({ ...blank, fr: 6, ...lang(9) }).extra['French ability'], 0);
});
test('Age points at the edges', () => {
  const at = a => C.crs({ ...blank, age: a }).core.age;
  eq(at(17), 0); eq(at(18), 99); eq(at(20), 110); eq(at(29), 110); eq(at(30), 105); eq(at(44), 6); eq(at(45), 0);
});
test('Federal Skilled Worker grid', () => {
  const m = C.fsw({ ...blank, age: 30, edu: 'phd', ...lang(9), fr: 5, forYears: 6, offer: 'ON', noc: '21232', sibling: true });
  eq(m.total, 100); eq(C.fsw({ ...blank, age: 46 }).parts.age, 1); eq(C.fsw({ ...blank, age: 47 }).parts.age, 0); eq(C.fsw({ ...blank, age: 36 }).parts.age, 11);
});
test('Provincial grid maximums', () => {
  const top = { ...blank, age: 30, edu: 'phd', ...lang(10), fr: 10, canMonths: 60, forYears: 10, jobMonths: 25, wage: 80, income: 90000, cert: true, area: 'north', permit: 'work', creds: '2', noc: '31102', studyLen: '3', pub: true };
  const at = k => C.grids[k]({ ...top, studyProv: k, offer: k, live: k, relative: k });
  eq(at('ON').total, 132); eq(at('SK').total, 110); eq(at('BC').total, 200);
  eq(at('AB').total, 94); // the last 6 points need a tourism, police or endorsed rural offer
  eq(at('MB').total, 1000);
  eq(C.grids.NT({ ...top, studyProv: 'NT', offer: 'NT', live: 'NT', relative: 'NT', jobMonths: 36, noc: '72404', age: 30 }).total, 785); // TEER 2 trade: 40 less for job level, 20 less for unrelated education
  for (const k of ['ON', 'BC', 'AB', 'SK', 'MB', 'NT']) { const g = C.grids[k](blank); ok(g.total >= 0 && g.total <= 20, k + ' blank ' + g.total); }
});
test('Test scores convert to CLB', () => {
  eq(C.toClb('ielts', 2, 8), 9); eq(C.toClb('ielts', 2, 7.5), 8); eq(C.toClb('ielts', 0, 6), 7); eq(C.toClb('ielts', 0, 3), 0);
  eq(C.toClb('pte', 1, 88), 9); eq(C.toClb('pte', 0, 60), 7); eq(C.toClb('celpip', 0, 9), 9); eq(C.toClb('clb', 0, ''), 0);
});
test('Ranking is stable and complete', () => {
  for (const [, w] of Object.values(C.PRESETS)) { const r = C.rank(w); eq(r.length, 11); eq(Object.values(w).reduce((a, b) => a + b), 100); r.forEach(x => ok(x.score >= 0 && x.score <= 100)); }
  eq(C.rank({ rate: 100 })[0].k, 'PE'); eq(C.rank({ size: 100 })[0].k, 'ON');
});
test('Data tables are complete', () => {
  for (const [k, p] of Object.entries(R.prov)) { ok((k === 'NU' ? p.streams : G.of(k)).length && p.steps.length && p.links.length, k); eq(IRCC.prov[k].pnp.length, 12); }
  const y26 = R.rounds.filter(r => r.d >= '2026'); eq(y26.length, 73); eq(y26.at(-1).no, 389); y26.forEach((r, i) => { eq(r.no, 461 - i); ok(r.c > 100 && r.i > 0); });
  const all = R.high.flat(); eq(new Set(all).size, all.length); [...all, ...R.cats.flatMap(c => c.codes)].forEach(c => ok(N.some(n => n.code === c), 'not a real NOC: ' + c));
  for (const [k, l] of Object.entries(C.JOBS)) l.forEach(c => ok(N.some(n => n.code === c), k + ' ' + c));
  eq(N.length, 516);
  R.paths.forEach(p => { eq(p.length, 7); ok(p[6].startsWith('https://')); });
  const cec = y26.filter(r => r.t === 'CEC'); eq(cec.length, 19); eq(cec.reduce((a, r) => a + r.i, 0), 63750);
  const fr = y26.filter(r => r.t === 'French'); eq(fr.length, 14); eq(fr.reduce((a, r) => a + r.i, 0), 69500);
});
test('Every guide is complete', () => {
  const ids = G.list.map(g => g.id); eq(new Set(ids).size, ids.length);
  for (const g of G.list) {
    ok(R.prov[g.prov] || ['ATL', 'RUR', 'CA'].includes(g.prov), g.id); ok(['open', 'limited', 'full', 'paused', 'closed', 'soon'].includes(g.status), g.id); ok(['job', 'none', 'biz'].includes(g.offer), g.id);
    ok(g.name && g.who && g.short && g.need.length && g.steps.length && (g.after === 'both' || G.after[g.after]), g.id); g.links.forEach(l => ok(l[1].startsWith('https://'), g.id)); ok(!/[.;]$/.test(g.short), g.id + ' short ends with a stop');
    if (!['closed', 'paused', 'limited'].includes(g.status) && g.offer !== 'biz') ok(g.need.length >= 2 && g.steps.length >= 3, g.id);
    ok(!/undefined/.test(JSON.stringify(g)), g.id);
  }
  for (const k of C.ranked) ok(G.of(k).length >= 4, k);
});
test('Job lists agree with the guides', () => {
  const t = (k, id) => C.JOBS[k].forEach(c => ok(G.get(id).teer.includes(+c[1]), id + ' ' + c));
  t('skHealth', 'sk-health'); t('skFarm', 'sk-farm'); t('skTech', 'sk-tech'); t('nsBuild', 'ns-build'); t('abTour', 'ab-tour'); t('abHealth', 'ab-health');
  eq(C.JOBS.nsBuild.length, 22); eq(C.JOBS.bcBuild.length, 9); eq(C.JOBS.bcCare.length + C.JOBS.bcVet.length + 1 + 2, 36); // the province counts 36 care jobs
  eq(R.rounds.filter(r => r.t === 'PNP').length, 23);
});
test('Costs add up', () => {
  const c = H.cost(G.get('nb-exp'), { a: 1, k: 0, eca: false }); eq(c.low, 250 + 1590 + 85 + 290 + 200); eq(c.high, 250 + 1590 + 85 + 361 + 450);
  const f = H.cost(G.get('ns-sw'), { a: 2, k: 2, eca: true }); eq(f.low, 1000 + 3180 + 540 + 170 + 290 + 264 + 800);
  eq(H.cost(G.get('spouse'), { a: 1, k: 1 }).low, 1260 + 180 + 85 + 400); eq(H.cost(G.get('cec'), { a: 1, k: 0 }).rows.length, 4); eq(H.cost(G.get('nl-sw'), { a: 1, k: 0 }).missing, true);
  for (const g of G.list) { const x = H.cost(g, { a: 1, k: 0 }); ok(x.low > 0 && x.high >= x.low, g.id); }
  for (const k of C.ranked) ok(H.employer[k].length && H.jobLinks(k).length >= 2, k);
  for (const [k, t] of Object.entries(H.terms)) ok(t.length === 4 && t[2].length > 20, k);
});
test('An empty form scores nothing', () => {
  for (const v of [C.crs(C.DEFAULT).total, C.fsw(C.DEFAULT).total, ...['ON', 'AB', 'SK', 'MB', 'NT'].map(k => C.grids[k](C.DEFAULT).total)]) eq(v, 0);
  eq(C.grids.BC(C.DEFAULT).total, 1); // BC gives 1 point for less than a year of work
});
test('Job search finds codes and titles', () => {
  eq(C.findNoc('4').teer, 4); eq(C.findNoc('TEER 2').teer, 2); eq(C.findNoc('barista').jobs[0].code, '65201'); eq(C.findNoc('65201').jobs[0].code, '65201'); eq(C.findNoc('truck driver').jobs[0].code, '73300'); eq(C.findNoc('zzzz').jobs.length, 0);
});
