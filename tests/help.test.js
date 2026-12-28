// The rules behind the Help pages: post-graduation permit, paper dates, waiting times, duties and employers.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const H = require('../js/help.js'), T = require('../js/data-help.js'), W = require('../js/data-waits.js'), NOCS = require('../js/data-noc.js'), K = require('../js/check.js');
const eq = assert.equal, ok = assert.ok, today = '2026-12-27', more = n => require(path.join('..', 'js', 'more', n + '.js')), day = n => K.fmt(n);
const P = H.programs(more('programs')), F = Object.fromEntries(Object.values(P).filter(p => p.ok).map(p => [p.c, p.ok]));
const base = { ...H.blankPgwp(), school: 'yes', kind: 'college', months: '16', had: 'no', start: '2025-01-06', applied: '2024-11-20', full: 'yes', cls: 'yes', p3: 'no', cip: '470102', clb: '5', tested: '2025-06-01', done: '2026-12-10', permit: '2027-08-31', pass: '2030-01-01' };
const pg = (o, t = today) => H.pgwp({ ...base, ...o }, t, F), st = (r, l) => (r.checks.find(c => c.label === l) || {}).st;

test('An empty form says nothing but what is missing', () => { const r = H.pgwp(H.blankPgwp(), today, F); eq(r.verdict, 'ask'); eq(r.no.length, 0); eq(r.dates.length, 0); eq(r.len, null); });
test('A complete, good case is met', () => { const r = pg({}); eq(r.verdict, 'ok'); eq(r.len, 16); eq(r.missing.length, 0); });
test('Field of study matters only without a degree, and only from 1 November 2024', () => {
  eq(st(pg({ cip: '520201' }), 'Field of study'), 'no'); eq(st(pg({ cip: '' }), 'Field of study'), 'ask'); eq(st(pg({ cip: '520201', applied: '2024-10-31' }), 'Field of study'), 'ok'); eq(st(pg({ cip: '520201', kind: 'bach', clb: '7' }), 'Field of study'), 'ok');
  ok(H.needField({ kind: 'college', applied: '2024-11-01' })); ok(!H.needField({ kind: 'college', applied: '2024-10-31' })); ok(!H.needField({ kind: 'mast', applied: '2026-01-01' }));
});
test('Language: CLB 5 for colleges, CLB 7 for universities, results under 2 years old', () => {
  eq(st(pg({ clb: '4' }), 'Language'), 'todo'); eq(st(pg({ kind: 'uni', clb: '6' }), 'Language'), 'todo'); eq(st(pg({ kind: 'uni', clb: '7' }), 'Language'), 'ok'); eq(st(pg({ kind: 'mast', clb: '6' }), 'Language'), 'todo'); eq(st(pg({ tested: '2024-12-20' }), 'Language'), 'todo'); eq(st(pg({ clb: 'none', tested: '' }), 'Language'), 'todo'); eq(st(pg({ kind: 'flight' }), 'Language'), 'ok');
});
test('Length: under 8 months gives nothing, 24 months or a master’s gives 3 years', () => {
  eq(pg({ months: '7' }).verdict, 'no'); eq(pg({ months: '8' }).len, 8); eq(pg({ months: '23' }).len, 23); eq(pg({ months: '24' }).len, 36); eq(pg({ kind: 'mast', clb: '7', months: '12' }).len, 36); eq(pg({ kind: 'bach', clb: '7', months: '12' }).len, 12); eq(pg({ pass: '2027-11-15' }).cut, true);
});
test('Dates: 180 days to apply, 90 days until the study permit ends, 90 more to restore', () => {
  const r = pg({}); eq(day(r.last), '8 Jun 2027'); eq(day(r.end), '10 Mar 2027'); eq(day(pg({ permit: '2027-01-15' }).end), '15 Jan 2027'); eq(pg({}, '2027-06-08').verdict !== 'no', true); eq(pg({}, '2027-06-09').verdict, 'no');
  eq(st(pg({}, '2027-03-10'), 'Study permit'), 'ok'); eq(st(pg({}, '2027-03-11'), 'Study permit'), 'todo');
});
test('Class time, partnerships and earlier permits', () => {
  eq(pg({ had: 'yes' }).verdict, 'no'); eq(pg({ school: 'no' }).verdict, 'no'); eq(st(pg({ school: 'idk' }), 'School'), 'also'); eq(st(pg({ cls: 'no' }), 'In class'), 'no'); eq(st(pg({ cls: 'no', start: '2024-05-01', applied: '2024-01-10' }), 'In class'), 'also');
  eq(st(pg({ p3: 'yes', p3same: 'yes', start: '2024-05-15' }), 'Who taught it'), 'ok'); eq(st(pg({ p3: 'yes', p3same: 'yes', start: '2024-05-16' }), 'Who taught it'), 'no'); eq(st(pg({ p3: 'yes', p3same: 'no', start: '2023-02-01' }), 'Who taught it'), 'no'); eq(st(pg({ full: 'leave' }), 'Full-time'), 'also');
});
test('Fields of study: the full list, and a search that finds common names', () => {
  eq(Object.keys(P).length, 2120); eq(Object.keys(F).length, 1096); eq(H.findProgram(P, 'computer science')[0].c, '110701'); eq(H.findProgram(P, '52.0201')[0].c, '520201'); eq(H.findProgram(P, 'x').length, 0); ok(H.findProgram(P, 'nursing').length > 3);
});

test('Papers run out on the right day', () => {
  const f = o => Object.fromEntries(H.papers({ ...H.blankPapers(), ...o }, today).map(x => [x.k, x]));
  eq(day(f({ test: '2025-06-01' }).test.until), '31 May 2027'); eq(day(f({ police: '2026-08-15' }).police.until), '15 Feb 2027'); eq(day(f({ ita: '2026-12-01' }).ita.until), '30 Jan 2027'); eq(day(f({ eca: '2021-10-01' }).eca.until), '30 Sep 2026'); eq(f({ eca: '2021-10-01' }).eca.st, 'no');
  eq(f({ pass: '2027-05-15', plan: '2027-03-01' }).pass.onPlan, false); eq(f({ pass: '2027-09-15', plan: '2027-03-01' }).pass.onPlan, true); eq(f({ ita: '2026-12-01', plan: '2027-03-01' }).ita.onPlan, null); eq(H.papers(H.blankPapers(), today).length, 0);
});
test('Waiting: every line of IRCC’s file gives a clear answer', () => {
  for (const [k, p] of Object.entries(W.pr)) { const [y, m] = p.last.split('/').map(Number); for (let i = 0; i < 150; i++) { const d = new Date(Date.UTC(y, m - 1 + 2 - i, 1)), r = H.wait(k, d.getUTCFullYear(), d.getUTCMonth() + 1); ok(['new', 'old', 'past', 'years', 'none', 'left'].includes(r.kind), k); if (r.kind === 'left') ok(Number.isInteger(r.left) && r.left >= 0); if (i < 2) eq(r.kind, 'new'); } }
  const w = H.permitWait('work_extension', '2026-08-01', today); eq(w.since, 148); eq(w.left, w.days - 148); assert.match(H.said(W.updated), /^\d+ [A-Z][a-z]+ 20\d\d$/);
});

test('Every job has duties, and the match looks for most of them', () => {
  const codes = NOCS.map(n => n.code); let n = 0; for (const c of codes) { const d = H.duties(more('duties-' + c[0]), c); if (!d) continue; n++; ok(d.lead.length > 20 && d.groups.length && d.groups.every(g => g.list.length), c); d.others.forEach(o => ok(/^\d{5}$/.test(o), c)); } eq(n, codes.length);
  const d = H.duties(more('duties-6'), '63200'), all = d.groups[0].list.map(x => x.i); eq(H.match(d, all.slice(0, 2)).most, false); eq(H.match(d, all).most, true); eq(H.match(d, []).got, 0);
});
test('The letter never invents a fact', () => {
  const blank = H.letter({}, []); ok((blank.match(/\[/g) || []).length > 14); ok(!/undefined|NaN|null/.test(blank)); const f = H.letter({ title: 'Cook', current: 'yes', from: '2025-06-15', status: 'perm', hours: '37.5', pay: '21.5', per: 'hour', benefits: 'none' }, ['Prepare meals']);
  ok(f.includes('has worked') && f.includes('15 Jun 2025') && f.includes('37.5 hours a week') && f.includes('$21.5 an hour') && f.includes('[In your own words: prepare meals]')); ok(f.includes('[your full name'));
});
test('Employers: a name, a city and a number for each, and no contact details', () => {
  let rows = 0; for (let i = 0; i < 10; i++) for (const l of more('employers-' + i).split('\n')) { const [k, n, ...e] = l.split('|'); ok(/^\d{5}(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)$/.test(k), k); ok(Number(n) >= e.length && e.length <= 50); for (const x of e) { eq(x.split('^').length, 3, x); ok(!/\S@\S+\.\w|\d{3}[-. ]\d{3}[-. ]\d{4}/.test(x), x); rows++; } } ok(rows > 15000);
});
test('Every Help answer has a source and a known page', () => {
  T.work.forEach(w => { eq(w.length, 7); ok(T.who[w[0]] && ['yes', 'no', 'limit'].includes(w[2])); ok(w[6].length && w[6].every(s => /^https:/.test(s[1])), w[1]); }); T.stuck.forEach(s => ok(T.groups[s[0]] && s[3])); T.signs.forEach(s => ok([1, 2].includes(s[0]) && s[2])); T.ends.forEach(e => ok(e[3].length));
});
