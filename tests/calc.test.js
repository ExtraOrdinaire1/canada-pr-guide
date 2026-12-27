// Run with: node --test tests/calc.test.js
const { test } = require('node:test');
const eq = require('node:assert/strict').equal, ok = require('node:assert/strict').ok;
const C = require('../js/calc.js'), R = require('../js/data-rules.js'), { IRCC } = require('../js/data-ircc.js'), G = require('../js/data-guides.js'), N = require('../js/data-noc.js'), H = require('../js/data-learn.js');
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
  eq(C.grids.NT({ ...top, studyProv: 'NT', offer: 'NT', live: 'NT', relative: 'NT', jobMonths: 36, noc: '72404', age: 30 }).total, 785); // TEER 2 trade: 40 less for job level, 20 less for unrelated education
  for (const k of ['ON', 'BC', 'AB', 'SK', 'MB', 'NT']) { const g = C.grids[k](blank); ok(g.total >= 0 && g.total <= 20, k + ' blank ' + g.total); }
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
  for (const [k, p] of Object.entries(R.prov)) { ok((k === 'NU' ? p.streams : G.of(k)).length && p.steps.length && p.links.length, k); eq(IRCC.prov[k].pnp.length, 12); }
  eq(R.rounds2026.length, 73); eq(R.rounds2026.at(-1).n, 389); R.rounds2026.forEach((r, i) => { eq(r.n, 461 - i); ok(r.c > 100 && r.i > 0); });
  const all = R.high.flat(); eq(new Set(all).size, all.length); [...all, ...R.cats.flatMap(c => c.codes)].forEach(c => ok(N.some(n => n.code === c), 'not a real NOC: ' + c));
  for (const [k, l] of Object.entries(C.JOBS)) l.forEach(c => ok(N.some(n => n.code === c), k + ' ' + c));
  eq(N.length, 516);
  R.paths.forEach(p => { eq(p.length, 7); ok(p[6].startsWith('https://')); });
  const cec = R.rounds2026.filter(r => r.t === 'CEC'); eq(cec.length, 19); eq(cec.reduce((a, r) => a + r.i, 0), 63750);
  const fr = R.rounds2026.filter(r => r.t === 'French'); eq(fr.length, 14); eq(fr.reduce((a, r) => a + r.i, 0), 69500);
});
test('Every guide is complete and every matched route has one', () => {
  const ids = G.list.map(g => g.id); eq(new Set(ids).size, ids.length);
  for (const g of G.list) {
    ok(R.prov[g.prov] || ['ATL', 'RUR', 'CA'].includes(g.prov), g.id); ok(['open', 'limited', 'full', 'paused', 'closed', 'soon'].includes(g.status), g.id); ok(['job', 'none', 'biz'].includes(g.offer), g.id);
    ok(g.name && g.who && g.short && g.need.length && g.steps.length && (g.after === 'both' || G.after[g.after]), g.id); g.links.forEach(l => ok(l[1].startsWith('https://'), g.id)); ok(!/[.;]$/.test(g.short), g.id + ' short ends with a stop');
    if (!['closed', 'paused', 'limited'].includes(g.status) && g.offer !== 'biz') ok(g.need.length >= 2 && g.steps.length >= 3, g.id);
    ok(!/undefined/.test(JSON.stringify(g)), g.id);
  }
  const seen = new Set();
  for (const n of N) for (const permit of ['pgwp', 'work', 'none']) for (const x of C.match({ ...C.DEFAULT, noc: n.code, permit, fr: 7, cert: true }).list) seen.add(x.id);
  for (const id of seen) ok(ids.includes(id) || /^(cec|fsw|fst|french|spouse|cat-)/.test(id), 'no guide for ' + id);
  for (const k of C.ranked) ok(G.of(k).length >= 4, k);
});
test('Job lists agree with the guides', () => {
  const t = (k, id) => C.JOBS[k].forEach(c => ok(G.get(id).teer.includes(+c[1]), id + ' ' + c));
  t('skHealth', 'sk-health'); t('skFarm', 'sk-farm'); t('skTech', 'sk-tech'); t('nsBuild', 'ns-build'); t('abTour', 'ab-tour'); t('abHealth', 'ab-health');
  eq(C.JOBS.nsBuild.length, 22); eq(C.JOBS.bcBuild.length, 9); eq(C.JOBS.bcCare.length + C.JOBS.bcVet.length + 1 + 2, 36); // the province counts 36 care jobs
  eq(R.rounds2026.filter(r => r.t === 'PNP').length, 23);
});
test('Province rules by occupation', () => {
  const p = { ...C.DEFAULT, studyProv: '', permit: 'work', canMonths: 24, jobMonths: 12, live: 'BC', offer: 'BC' };
  eq(find({ ...p, noc: '12200' }, 'bc-sw').status, 'no'); eq(find({ ...p, noc: '72200' }, 'bc-sw').status, 'yes'); eq(find({ ...p, noc: '33102' }, 'bc-health').status, 'yes');
  const sk = { ...p, live: 'SK', offer: 'SK' };
  eq(find({ ...sk, noc: '32101' }, 'sk-offer').status, 'no'); eq(find({ ...sk, noc: '32101' }, 'sk-health').status, 'yes'); eq(find({ ...sk, noc: '73300' }, 'sk-offer').status, 'no'); eq(find({ ...sk, noc: '73300' }, 'sk-work').status, 'yes');
  eq(find({ ...sk, noc: '21232', permit: 'pgwp', studyProv: 'ON', jobMonths: 5 }, 'sk-offer').status, 'near'); eq(find({ ...sk, noc: '63210' }, 'sk-offer').status, 'no');
  eq(find({ ...sk, noc: '85100', canMonths: 0 }, 'sk-farm').status, 'yes');
  const ab = { ...p, live: 'AB', offer: 'AB' };
  eq(find({ ...ab, noc: '85101' }, 'ab-opp').status, 'no'); eq(find({ ...ab, noc: '72200', permit: 'open' }, 'ab-opp').status, 'no'); eq(find({ ...ab, noc: '65200' }, 'ab-tour').status, 'yes');
  eq(find({ ...p, offer: 'NB', live: 'NB', noc: '14400' }, 'aip').status, 'no'); eq(find({ ...p, offer: 'NS', live: 'NS', noc: '14400' }, 'aip').status, 'yes');
});
test('TEER search', () => {
  eq(C.findNoc('4').teer, 4); eq(C.findNoc('TEER 2').teer, 2); eq(C.findNoc('barista').jobs[0].code, '65201'); eq(C.findNoc('65201').jobs[0].code, '65201'); eq(C.findNoc('truck driver').jobs[0].code, '73300'); eq(C.findNoc('zzzz').jobs.length, 0);
  for (let teer = 0; teer < 6; teer++) for (const sit of ['pgwp', 'work', 'open', 'abroad']) for (const exp of ['0', '1', '5']) {
    const r = C.teerRank({ teer, sit, study: 'ON', exp, clb: '7' }); eq(r.rows.length, 11); ok(r.rows[0].best, `${teer} ${sit}`);
    r.rows.forEach((x, i) => { ok(x.score >= 0 && x.score <= 100, x.k + x.score); ok(!i || r.rows[i - 1].score >= x.score); x.routes.forEach(y => ok(G.get(y.id), y.id)); });
  }
  for (const n of N) { const r = C.teerRank({ noc: n.code, sit: 'pgwp', study: 'ON', exp: '1', clb: '7' }); eq(r.teer, +n.code[1]); ok(r.rows[0].best, n.code); }
  const nb = C.teerRank({ noc: '65100', sit: 'work', exp: '1', clb: '7' }).rows.find(x => x.k === 'NB'); ok(!nb.routes.some(x => x.id.startsWith('nb-')));
});
test('Start-here planner answers every combination without breaking', () => {
  let n = 0;
  for (const where of ['work', 'pgwp', 'study', 'open', 'abroad']) for (const prov of where === 'abroad' ? [''] : Object.keys(R.prov)) for (const teer of [0, 1, 2, 3, 4, 5]) for (const exp of ['0', '6', '24']) for (const clb of ['0', '4', '9']) for (const move of ['yes', 'no']) {
    const r = C.myPlan({ where, prov, study: 'ON', noc: '', teer, exp, age: '34', clb, fr: '0', move, tie: 'none' }); n++;
    if (r.best) { ok(G.get(r.best.id), r.best.id); ok(Number.isFinite(r.best.effort) && r.best.wait >= 0 && r.best.wait <= 24, `${where} ${prov} ${teer} ${r.best.id} ${r.best.wait}`); }
    if (move === 'yes' || where === 'abroad') ok(r.best, `${where} ${prov} ${teer} ${exp} ${clb}`);
    if (move === 'no' && r.best && where !== 'abroad') ok([prov, 'CA'].includes(r.best.prov) || (r.best.prov === 'ATL' && ['NB', 'NS', 'PE', 'NL'].includes(prov)) || r.best.prov === 'RUR', `${prov} ${r.best.id}`);
    r.back.forEach(x => ok(x.id !== r.best.id));
  }
  ok(n > 5000);
  eq(C.myPlan({ where: 'work', prov: 'ON', teer: 2, exp: '12', age: '24', clb: '7', fr: '0', move: 'yes', tie: 'spouse' }).best.id, 'spouse');
  eq(C.myPlan({ where: 'work', prov: 'NB', teer: 4, noc: '64409', exp: '12', age: '24', clb: '7', fr: '0', move: 'yes', tie: 'none' }).best.prov !== 'NB', true); // refused job in NB
  eq(C.myPlan({ where: 'work', prov: 'NB', teer: 2, noc: '72310', exp: '12', age: '24', clb: '7', fr: '0', move: 'no', tie: 'none' }).best.wait, 0);
});
test('Costs add up', () => {
  const c = H.cost(G.get('nb-exp'), { a: 1, k: 0, eca: false }); eq(c.low, 250 + 1590 + 85 + 290 + 200); eq(c.high, 250 + 1590 + 85 + 361 + 450);
  const f = H.cost(G.get('ns-sw'), { a: 2, k: 2, eca: true }); eq(f.low, 1000 + 3180 + 540 + 170 + 290 + 264 + 800);
  eq(H.cost(G.get('spouse'), { a: 1, k: 1 }).low, 1260 + 180 + 85 + 400); eq(H.cost(G.get('cec'), { a: 1, k: 0 }).rows.length, 4); eq(H.cost(G.get('nl-sw'), { a: 1, k: 0 }).missing, true);
  for (const g of G.list) { const x = H.cost(g, { a: 1, k: 0 }); ok(x.low > 0 && x.high >= x.low, g.id); }
  for (const k of C.ranked) ok(H.employer[k].length && H.jobLinks(k).length >= 2, k);
  for (const [k, t] of Object.entries(H.terms)) ok(t.length === 4 && t[2].length > 20, k);
});
test('Permit planner puts dates in order and compares them with the day the permit ends', () => {
  const T = '2026-12-26', w = { where: 'pgwp', prov: 'ON', study: 'ON', noc: '', teer: 2, exp: '12', age: '24', clb: '7', fr: '0', move: 'yes', tie: 'none' };
  eq(C.toDay('2027-03-01') - C.toDay('2027-02-28'), 1); eq(C.toDay('2028-03-01') - C.toDay('2028-02-28'), 2); // leap year
  const plan = (o, e) => C.permitPlan({ ...w, ...o }, e, T);
  eq(plan({}, '2027-12-26').days, 365); eq(plan({}, '2026-12-26').days, 0); eq(plan({}, '2026-12-01').days, -25);
  const r = plan({}, '2027-12-31'); eq(r.ask30, C.toDay('2027-12-01')); eq(r.two, C.toDay('2027-12-17')); eq(r.restore, C.toDay('2028-03-30'));
  let n = 0;
  for (const where of ['work', 'pgwp', 'study', 'open']) for (const prov of Object.keys(R.prov)) for (const job of [{ teer: 1 }, { teer: 4 }, { noc: '65201' }, { noc: '73300' }, { noc: '31301' }]) for (const exp of ['0', '6', '24']) for (const move of ['yes', 'no']) {
    let last = null;
    for (const e of ['2027-01-20', '2027-06-30', '2028-06-30']) {
      const q = plan({ where, prov, exp, move, ...job }, e); n++;
      for (const x of q.list) {
        ok(x.safe[0] >= q.now && x.safe[0] <= x.safe[1], `${x.id} ${x.safe}`); eq(x.best.length, x.slow.length);
        x.best.forEach((s, i) => { ok(Number.isInteger(s[1]) && s[1] <= x.slow[i][1], `${x.id} ${s[0]}`); ok(!i || s[1] >= x.best[i - 1][1]); });
        ok(x.win[0] <= x.safe[0]); if (x.status === 'safe') ok(x.safe[1] <= q.end); if (x.status === 'late') ok(x.safe[0] > q.end || x.early); ok(!x.pr || x.pr > x.safe[0]);
      }
      const fits = q.list.filter(x => x.status !== 'late').length; if (last !== null) ok(fits >= last, `more time never means fewer options: ${where} ${prov} ${JSON.stringify(job)} ${exp} ${e}`); last = fits;
    }
  }
  ok(n > 4000);
  const nl = plan({ prov: 'NL', study: 'NL', move: 'no' }, '2027-03-31').list.find(x => x.prov === 'NL'); eq(nl.early, true); eq(nl.status, 'late'); // needs 4 months left
  const sk = plan({ where: 'work', prov: 'SK', noc: '73300' }, '2027-12-31').list.find(x => x.id === 'sk-work'); ok(sk.best[0][1] >= C.toDay('2027-12-31') - 183, 'capped jobs wait until 6 months are left');
  const at = (o, id) => plan(o, '2028-12-31').list.find(x => x.id === id);
  eq(at({ where: 'work' }, 'ns-sw').safe[0], at({}, 'ns-sw').safe[0]); // an offer is enough there, so no new permit is needed first
  const moved = plan({ where: 'work' }, '2028-12-31').list.filter(x => x.best[0][0].includes('LMIA')); ok(moved.length > 0); moved.forEach(x => { ok(x.local, x.id); ok(x.best[0][1] - r.now >= 100, x.id); }); // work in the province first means a new permit first
  eq(plan({ tie: 'spouse' }, '2027-12-31').list.some(x => x.id === 'spouse'), true);
  for (const [k, x] of Object.entries(H.pace)) ok(!x.max || x.max >= x.gap, k); // the longest gap is never shorter than the usual one
  for (const k of Object.keys(H.pace)) ok(R.prov[k] || G.get(k), k); for (const [k] of H.left) ok(R.prov[k], k);
});
test('Work done in another province: the page and the matcher agree', () => {
  const NOCS = { hi: { 'sk-health': '32101' }, lo: {} }, off = { aip: 'NS', cec: 'ON', rcip: 'ON' }; let n = 0;
  for (const r of H.moving) for (const j of ['hi', 'lo']) for (const permit of ['pgwp', 'work', 'open']) {
    const [v, why] = r[j][permit], id = j === 'lo' && r.lid ? r.lid : r.id, noc = NOCS[j][r.id] || (j === 'hi' ? '72310' : '75110');
    ok(['yes', 'part', 'no', 'bar'].includes(v) && why.length > 15 && /^https/.test(r.src), id); ok(G.get(id), id);
    // Two years in Ontario after studying there, with an offer in hand but not one day worked in the new province.
    const prov = off[r.id] || G.get(id).prov, there = prov === 'ON' && !off[r.id];
    const p = { ...C.DEFAULT, age: 27, edu: 'two', studyProv: permit === 'pgwp' ? (there ? 'NS' : 'ON') : '', studyLen: permit === 'pgwp' ? '2' : '0', grad: '1', permit, live: there ? 'NS' : 'ON', noc, offer: prov, jobMonths: 0, canMonths: j === 'hi' ? 24 : 0, forYears: j === 'hi' ? 0 : 2, clb: 7, test: 'clb', r: 7, w: 7, l: 7, s: 7, fr: 7, area: 'other' };
    const x = C.match(p).list.find(q => q.id === id); if (!x) continue; n++;
    if (v === 'yes') ok(x.status !== 'no' && !x.local, `${id} ${j} ${permit}: page says counts, matcher says ${x.status} ${x.miss}`);
    if (v === 'no') ok(x.status === 'no' || x.local, `${id} ${j} ${permit}: page says work there first, matcher says ${x.status} ${x.miss}`);
    if (v === 'bar') eq(x.status, 'no', `${id} ${j} ${permit} ${x.miss}`);
  }
  ok(n > 90, String(n));
});
test('Atlantic program: outside work counts, and each province picks its own', () => {
  const on = { ...C.DEFAULT, age: 27, edu: 'two', studyProv: 'ON', studyLen: '2', grad: '1', permit: 'pgwp', live: 'ON', offer: 'NB', canMonths: 24, jobMonths: 0, test: 'clb', r: 7, w: 7, l: 7, s: 7 };
  const aip = o => find({ ...on, ...o }, 'aip');
  eq(aip({ noc: '72310' }).status, 'yes'); eq(aip({ noc: '72310', canMonths: 6 }).status, 'near'); eq(aip({ noc: '72310', canMonths: 6 }).local, false); // short of a year, but any province can fill it
  eq(aip({ noc: '72310', canMonths: 0, studyProv: 'NB' }).status, 'yes'); // Atlantic graduate skips the year
  eq(aip({ noc: '13100', offer: 'NB' }).sel, 3); eq(aip({ noc: '13100', offer: 'NB', jobMonths: 12 }).sel, 2); eq(aip({ noc: '31301', offer: 'NB' }).sel, 2);
  eq(aip({ noc: '13100', offer: 'PE' }).status, 'no'); eq(aip({ noc: '72310', offer: 'PE' }).status, 'yes'); eq(aip({ noc: '73300', offer: 'PE' }).status, 'no'); eq(aip({ noc: '94142', offer: 'NB' }).status, 'no');
  eq(aip({ noc: '63200', offer: '' }).sel, 3); eq(aip({ noc: '72310', offer: '' }).sel, 1); // cooks are grouped with trades federally, but no Atlantic province picks them first
  eq(find({ ...on, offer: 'PE', noc: '72310' }, 'pe-sw').local, true); // an offer alone is not enough in PEI
  eq(find({ ...on, permit: 'work', studyProv: '', offer: '', noc: '72310' }, 'ab-opp').local, true); // must be working in Alberta
  eq(find({ ...on, offer: 'NS', noc: '13100' }, 'ns-sw').status, 'yes'); eq(find({ ...on, offer: '', noc: '13100' }, 'ns-sw').sel, 3);
});
