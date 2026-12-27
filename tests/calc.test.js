// Run with: node --test tests/calc.test.js
const { test } = require('node:test');
const eq = require('node:assert/strict').equal, ok = require('node:assert/strict').ok;
const C = require('../js/calc.js'), R = require('../js/data-rules.js'), { IRCC } = require('../js/data-ircc.js');
const lang = n => ({ test: 'clb', r: n, w: n, l: n, s: n });
const blank = { ...C.DEFAULT, studyProv: '', studyLen: '0', offer: '', jobMonths: 0, canMonths: 0, forYears: 0, live: 'XX', permit: 'none', edu: 'none', cert: false, ...lang(0), wage: 0, income: 0, noc: '65201', age: 60 };
const find = (p, id) => C.match(p).list.find(x => x.id === id);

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
  const top = { ...blank, age: 30, edu: 'phd', ...lang(10), fr: 10, canMonths: 60, forYears: 10, jobMonths: 25, wage: 80, income: 90000, cert: true, area: 'north', permit: 'work', creds: '2', noc: '31102', studyLen: '3' };
  const at = k => C.grids[k]({ ...top, studyProv: k, offer: k, live: k, relative: k });
  eq(at('ON').total, 132); eq(at('SK').total, 110); eq(at('BC').total, 200);
  eq(at('AB').total, 94); // the last 6 points need a tourism, police or endorsed rural offer
  eq(at('MB').total, 1000);
  for (const k of ['ON', 'BC', 'AB', 'SK', 'MB']) { const g = C.grids[k](blank); ok(g.total >= 0 && g.total <= 20, k + ' blank ' + g.total); }
});
test('Test scores convert to CLB', () => {
  eq(C.toClb('ielts', 2, 8), 9); eq(C.toClb('ielts', 2, 7.5), 8); eq(C.toClb('ielts', 0, 6), 7); eq(C.toClb('ielts', 0, 3), 0);
  eq(C.toClb('pte', 1, 88), 9); eq(C.toClb('pte', 0, 60), 7); eq(C.toClb('celpip', 0, 9), 9); eq(C.toClb('clb', 0, ''), 0);
});
test('Canadian Experience Class limits', () => {
  const p = { ...blank, canMonths: 12, noc: '12200', ...lang(5), live: 'ON', permit: 'pgwp' };
  eq(find(p, 'cec').status, 'yes'); eq(find({ ...p, canMonths: 11 }, 'cec').status, 'near'); eq(find({ ...p, noc: '21232' }, 'cec').status, 'near');
  eq(find({ ...p, noc: '64100' }, 'cec').status, 'no');
});
test('A post-graduation permit from another province', () => {
  const p = { ...C.DEFAULT, studyProv: 'ON', live: 'AB', offer: 'AB', jobMonths: 14, canMonths: 14, area: 'other', ...lang(7) };
  eq(find(p, 'ab-opp').status, 'no'); eq(find(p, 'ab-rural').status, 'yes'); eq(find({ ...p, studyProv: 'AB' }, 'ab-opp').status, 'yes');
  eq(find({ ...p, permit: 'work' }, 'ab-opp').status, 'yes');
  eq(find({ ...p, offer: 'SK' }, 'sk-stu').status, 'no'); eq(find({ ...p, offer: 'SK' }, 'sk-demand').status, 'no'); eq(find({ ...p, offer: 'SK' }, 'sk-offer').status, 'yes');
  eq(find({ ...p, offer: 'NB', jobMonths: 6 }, 'nb-exp').status, 'yes'); eq(find({ ...p, offer: 'NB', noc: '63200' }, 'nb-exp').status, 'no'); eq(find({ ...p, offer: 'NB', noc: '65100' }, 'nb-ee').status, 'no');
  eq(find({ ...p, offer: 'MB', jobMonths: 11 }, 'mb-sw').status, 'near'); eq(find({ ...p, offer: 'MB', jobMonths: 12 }, 'mb-sw').status, 'yes');
  eq(find({ ...p, offer: 'NS' }, 'ns-ee').status, 'no'); eq(find({ ...p, offer: 'NL' }, 'nl-sw').status, 'no'); eq(find({ ...p, offer: 'NL', jobMonths: 11 }, 'nl-grad').status, 'near');
});
test('Atlantic work waiver is for Atlantic graduates only', () => {
  const p = { ...C.DEFAULT, offer: 'NS', jobMonths: 0, canMonths: 0, ...lang(7) };
  eq(find({ ...p, studyProv: 'NS' }, 'aip').status, 'yes'); eq(find({ ...p, studyProv: 'ON' }, 'aip').status, 'near'); eq(find({ ...p, studyProv: 'NS', grad: '3' }, 'aip').status, 'near');
  eq(find({ ...p, studyProv: 'NS', noc: '65201' }, 'aip').status, 'no');
});
test('Ontario needs 3 months from recent graduates and 6 from others', () => {
  const p = { ...C.DEFAULT, offer: 'ON', jobMonths: 3, canMonths: 3, ...lang(7) };
  eq(find(p, 'on-03').status, 'yes'); eq(find({ ...p, studyProv: 'MB' }, 'on-03').status, 'near'); eq(find({ ...p, studyProv: 'MB', jobMonths: 6 }, 'on-03').status, 'yes');
});
test('Student planner covers every province, job, level and language', () => {
  for (const prov of Object.keys(R.prov)) for (const level of Object.keys(C.LEVELS)) for (const field of Object.keys(C.FIELDS)) for (const clb of ['5', '7', '9']) {
    const r = C.plan({ prov, level, field, clb, fr: false }); ok(r.move.length > 0, [prov, level, field, clb].join());
    for (const x of [...r.stay, ...r.move, ...r.fed]) ok(Number.isFinite(x.effort) && x.name && R.prov[x.prov] || ['CA', 'ATL', 'RUR'].includes(x.prov));
  }
  ok(!C.plan({ prov: 'ON', level: 'two', field: 'office', clb: '7' }).move.some(x => x.id === 'ab-opp'));
});
test('Ranking is stable and complete', () => {
  for (const [, w] of Object.values(C.PRESETS)) { const r = C.rank(w); eq(r.length, 11); eq(Object.values(w).reduce((a, b) => a + b), 100); r.forEach(x => ok(x.score >= 0 && x.score <= 100)); }
  eq(C.rank({ rate: 100 })[0].k, 'PE'); eq(C.rank({ size: 100 })[0].k, 'ON');
});
test('Data tables are complete', () => {
  for (const [k, p] of Object.entries(R.prov)) { ok(p.streams.length && p.steps.length && p.links.length, k); p.streams.forEach(s => { eq(s.length, 4); ok(['open', 'limited', 'full', 'paused', 'closed'].includes(s[3]), k + s[0]); }); eq(IRCC.prov[k].pnp.length, 12); }
  eq(R.rounds2026.length, 73); eq(R.rounds2026.at(-1).n, 389); R.rounds2026.forEach((r, i) => { eq(r.n, 461 - i); ok(r.c > 100 && r.i > 0); });
  const all = R.high.flat(); eq(new Set(all).size, all.length); [...all, ...R.cats.flatMap(c => c.codes), ...R.noc.map(n => n[0])].forEach(c => ok(/^\d{5}$/.test(c), c));
  R.paths.forEach(p => { eq(p.length, 7); ok(p[6].startsWith('https://')); });
  const cec = R.rounds2026.filter(r => r.t === 'CEC'); eq(cec.length, 19); eq(cec.reduce((a, r) => a + r.i, 0), 63750);
  const fr = R.rounds2026.filter(r => r.t === 'French'); eq(fr.length, 14); eq(fr.reduce((a, r) => a + r.i, 0), 69500);
});
