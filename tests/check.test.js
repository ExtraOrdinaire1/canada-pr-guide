// Program rules against made-up people. Today is always 26 December 2026, the day the rules were read. Run every test with: node --test tests/*.test.js
process.env.LIVE_FILE = require('node:path').join(__dirname, 'live-frozen.js'); // draws and scores of 27 December 2026, so that a new round never changes a test
const { test } = require('node:test');
const eq = require('node:assert/strict').equal, ok = require('node:assert/strict').ok;
const K = require('../js/check.js'), A = require('../js/ask.js'), TW = require('../js/data-towns.js'), G = require('../js/data-guides.js'), R = require('../js/data-rules.js'), N = require('../js/data-noc.js'), H = require('../js/data-learn.js'), C = require('../js/calc.js');
const T = '2026-12-26', END = '2027-10-10', NOW = K.toDay(T);
// An electrician who finished a 2-year Ontario diploma in December 2024 and has worked in Ontario since 15 January 2025.
const on = { ...A.blank(), end: END, permit: 'pgwp', live: 'ON', noc: '72200', teer: 2, cert: 'no', working: 'yes', start: '2025-01-15', hrs: '40', town: 'none', support: 'yes', anyPast: 'no', edu: 'two', studyProv: 'ON', studyLen: 'two', studyEnd: '2024-12-15', studyTown: 'none', test: 'yes', clb: '7', fr: '0', age: '27', partner: 'none', move: 'yes', offer: 'no' };
const lmia = { ...on, permit: 'lmia', studyProv: 'no', studyLen: '', studyEnd: '', studyTown: '' };
const one = (id, o) => K.one(id, { ...on, ...o }, T), at = (id, base, o) => K.one(id, { ...base, ...o }, T), chk = (x, label) => x.checks.filter(c => c.label === label).map(c => c.st), day = x => K.fmt(x);
const inProv = (k, start, o) => ({ ...on, live: k, start, ...o });

test('Nothing is filled in, and nothing is suggested until the person answers', () => {
  for (const [k, v] of Object.entries(A.blank())) ok(v === '' || (Array.isArray(v) && !v.length), k + ' has a default'); for (const [k, v] of Object.entries(A.blankPast())) eq(v, '', k);
  for (const me of [A.blank(), { ...A.blank(), end: END }]) { const r = K.run(me, T); eq(r.list.length, 55); r.list.forEach(x => eq(x.v, 'ask', x.id)); eq(r.best, null); eq(r.good.length, 0); }
  eq(K.run(A.blank(), T).basic.join(), 'end,permit,live,job,working'); eq(K.run({ ...A.blank(), permit: 'none' }, T).basic.includes('end'), false);
  for (const [k, f] of Object.entries({ ...A.F, ...A.FX })) { ok(f.q || f.t === 'past', k); if (f.t === 'sel') f.o({ ...on, offer: 'AB', studyProv: 'AB' }).forEach(([v, t]) => ok(v !== '' && t.length > 0, `${k}: an empty choice must not count as an answer`)); }
  for (const k of Object.keys(A.F)) ok(A.name(k).length > 3, k);
});
test('Dates', () => {
  eq(day(K.addM(K.toDay('2027-10-10'), -6)), '10 Apr 2027'); eq(day(K.addM(K.toDay('2027-08-31'), -6)), '28 Feb 2027'); eq(day(K.addM(K.toDay('2027-12-31'), 2)), '29 Feb 2028'); eq(K.toDay('2028-03-01') - K.toDay('2028-02-28'), 2); eq(K.toDay(END) - NOW, 288);
});
test('A permit that ends on 10 October 2027, for someone with no work in the new province', () => {
  // A 6-month rule: start by 10 April at the very latest, earlier once the published waits are added.
  const sk = one('sk-offer'); eq(sk.v, 'work'); eq(sk.need, 6); eq(day(sk.startBy), '27 Feb 2027'); eq(day(one('nb-exp').startBy), '24 Feb 2027');
  const mb = at('mb-sw', lmia, { permit: 'open' }); eq(mb.need, 6); eq(day(mb.startBy), '27 Mar 2027');
  // A 12-month rule cannot be met any more.
  for (const id of ['mb-sw', 'nb-ee', 'nl-grad']) { const x = one(id); eq(x.v, 'late', id); ok(/26 Dec 2027/.test(x.why), x.why); }
  // Newfoundland and Labrador wants 4 months left.
  const nl = one('nl-ee'); eq(nl.v, 'offer'); eq(day(nl.by), '10 Jun 2027'); eq(one('nl-ee', { end: '2027-04-20' }).v, 'late');
  // Ontario work counts for these, so only the offer is missing.
  for (const id of ['aip', 'rcip', 'ns-sw', 'ab-rural', 'nt-sw']) eq(one(id).v, 'offer', id);
  eq(one('on-03').v, 'ready'); eq(one('ab-opp').v, 'no');
  // Someone who starts from zero today cannot reach 12 months anywhere by then.
  const zero = { working: 'no', start: '', hrs: '', support: '', town: '', anyPast: 'no' };
  for (const id of ['aip', 'rcip', 'ab-rural', 'ns-sw', 'sk-offer', 'cec']) eq(one(id, zero).v, 'late', id);
  // An employer permit must be replaced before a new job, which takes about 126 days with an LMIA.
  eq(K.LMIA, 126); const tied = at('sk-work', lmia); eq(tied.v, 'late'); ok(/after a new work permit/.test(tied.why)); eq(at('sk-work', lmia, { end: '2028-10-10' }).v, 'work');
});
test('The list of “work there first” rules agrees with the checker', () => {
  const who = { 'mb-sw': { 12: {}, 6: { studyProv: 'MB' } }, 'ab-opp': { 12: lmia, 6: { studyProv: 'AB', studyPub: 'yes' } }, 'sk-work': { 6: lmia }, 'ab-tour': { 6: { ...lmia, noc: '63200', teer: 3 } }, 'sk-stu': { 6: { studyProv: 'SK' } }, 'nb-grad': { 6: { studyProv: 'NB' } }, 'nb-fr': { 12: { fr: '7' } }, 'ns-ee': { 12: { studyProv: 'NS' } }, 'nt-el': { 12: { noc: '75110', teer: 5 } }, 'on-45': { 9: { noc: '75110', teer: 5 } }, 'pe-cw': { 6: { noc: '75110', teer: 5 } }, 'ns-sw': { 6: { noc: '75110', teer: 5, permit: 'lmia' } }, 'qc-2': { 12: { noc: '75110', teer: 5, fr: '7' } }, 'on-03': { 6: lmia, 3: {} } };
  const none = { live: 'XX', working: 'no', start: '', hrs: '', support: '', town: '', end: '2030-01-01' };
  for (const [m, l] of K.FIRST) for (const [id] of l) { const x = one(id, { ...((who[id] || {})[m] || {}), ...none }); eq(Math.max(0, ...x.checks.filter(c => c.st === 'start').map(c => c.m)), m, `${id}: ${m} months, ${x.v} ${x.why}`); }
});
test('Alberta communities set their own rules', () => {
  const n = f => TW.rural.filter(f).length; eq(TW.rural.length, 31); eq(TW.rcip.length, 14); eq(TW.fcip.length, 6); eq(n(t => t.st === 'no'), 16); eq(n(t => t.st === 'ask'), 10); eq(n(t => t.here), 7);
  eq(new Set(TW.rural.map(t => t.id)).size, 31); TW.rural.forEach(t => { ok(/^https/.test(t.src) && t.say.length > 10 && ['no', 'queue', 'open', 'ask'].includes(t.st), t.id); if (t.m) ok(t.here, t.id); });
  const say = (id, o) => K.town(TW.get(id), K.read({ ...on, ...o }, T));
  eq(say('jasper').st, 'late'); eq(say('innisfail').st, 'late'); eq(say('trochu').st, 'late'); eq(say('edson').text, 'Start there by 10 Apr 2027 at the very latest'); ok(/by 10 Jan 2027 at the latest if 3 months is enough.*already too late/.test(say('westlock').text));
  eq(say('edson', { live: 'AB', town: 'edson', start: '2026-08-01' }).text, 'You reach it on 1 Feb 2027'); eq(say('edson', { live: 'AB', town: 'edson', start: '2026-01-05' }).st, 'ok'); eq(say('edson', { end: '' }).st, 'ask');
  // The checker uses the rule of the community the person works in.
  const e = at('ab-rural', inProv('AB', '2026-08-01', { town: 'edson', anyPast: 'yes', past: [{ same: 'yes', noc: '', teer: '', text: '', prov: 'ON', from: '2025-01-10', to: '2026-07-20', hrs: '40' }] })); eq(chk(e, 'The community')[0], 'soon'); eq(day(e.first), '1 Feb 2027');
  eq(one('ab-rural', { noc: '65201', teer: 5 }).v, 'work'); eq(one('ab-rural', { noc: '44101', teer: 4 }).v, 'no'); // TEER 4–5 must live in Alberta first, and home support is refused
  // Graduates skip the year of work only in the community where they studied.
  const g = { live: 'AB', studyProv: 'AB', studyTown: 'medhat', studyEnd: '2026-10-01', start: '2026-10-05' };
  eq(chk(at('ab-rural', on, { ...g, town: 'medhat' }), 'Work experience')[0], 'ok'); eq(chk(at('ab-rural', on, { ...g, town: 'edson' }), 'Work experience')[0], 'soon'); eq(chk(at('ab-rural', on, { ...g, town: 'medhat', studyLen: 'one' }), 'Work experience')[0], 'soon');
  for (const k of Object.keys(R.prov)) TW.places(k).forEach(p => ok(p[0] && p[1], k));
});
test('A post-graduation permit from another province', () => {
  const ab = inProv('AB', '2025-08-01', { town: 'none' }); eq(at('ab-opp', ab).v, 'no'); eq(at('ab-opp', ab, { studyProv: 'AB', studyPub: 'yes' }).v, 'ready'); eq(at('ab-opp', ab, { studyProv: 'AB', studyPub: 'no' }).v, 'no'); eq(at('ab-opp', ab, { studyProv: 'AB' }).v, 'ask');
  eq(at('ab-opp', ab, { permit: 'lmia' }).v, 'ready'); eq(at('ab-opp', ab, { permit: 'iec' }).v, 'ready'); eq(at('ab-opp', ab, { permit: 'spouse' }).v, 'no');
  const sk = inProv('SK', '2025-08-01'); eq(at('sk-stu', sk).v, 'no'); eq(at('sk-demand', sk).v, 'no'); eq(at('sk-work', sk).v, 'no'); eq(at('sk-offer', sk).v, 'ready'); const nw = at('sk-offer', inProv('SK', '2026-09-01')); eq(nw.v, 'later'); eq(day(nw.first), '1 Sep 2027'); eq(nw.short, true); // the rules fit, but the published waits no longer do
  eq(at('sk-stu', sk, { studyProv: 'SK' }).v, 'ready'); eq(at('sk-stu', sk, { studyProv: 'SK', permit: 'vuln' }).v, 'ready'); eq(at('sk-stu', sk, { studyProv: 'SK', permit: 'lmia' }).v, 'no');
  eq(at('nb-exp', inProv('NB', '2026-06-20', { since: '2026-06-01' })).v, 'ready'); eq(at('mb-sw', inProv('MB', '2026-02-01')).v, 'later'); eq(at('mb-sw', inProv('MB', '2025-12-20')).v, 'ready'); eq(at('mb-sw', inProv('MB', '2025-12-20'), { partner: 'cit' }).v, 'no');
  eq(at('ns-ee', inProv('NS', '2025-10-01')).v, 'no'); eq(at('nl-sw', inProv('NL', '2025-10-01')).v, 'no'); eq(at('nl-grad', inProv('NL', '2026-02-01')).v, 'later'); eq(at('nl-grad', inProv('NL', '2025-12-01')).v, 'ready');
});
test('Manitoba is closed to people who work in another province, whatever their family', () => {
  eq(one('mb-over', { relative: 'MB' }).v, 'no'); const out = { permit: 'none', end: '', live: 'XX', studyProv: 'no', studyLen: '', studyEnd: '', studyTown: '' };
  eq(one('mb-over', { ...out, relative: 'MB' }).v, 'ready'); eq(one('mb-over', { ...out, relative: 'no', mb: 'yes' }).v, 'ready'); eq(one('mb-over', { ...out, relative: 'no', mb: 'no' }).v, 'no'); eq(one('mb-over', { ...out, relative: 'no' }).v, 'ask'); eq(one('mb-over', { ...out, relative: 'MB', partner: 'cit' }).v, 'no');
});
test('Ontario: 3 months, 6 months, 2 years or a required licence', () => {
  const s = (o, base) => at('on-03', base || on, o); eq(s({ start: '2026-09-20' }).v, 'ready'); eq(s({ start: '2026-10-20' }).v, 'later'); eq(day(s({ start: '2026-10-20' }).first), '20 Jan 2027');
  eq(s({ start: '2026-09-20' }, lmia).v, 'later'); eq(s({ start: '2026-06-20' }, lmia).v, 'ready'); eq(s({ start: '2026-12-01', cert: 'must' }, lmia).v, 'ready'); eq(s({ start: '2026-12-01', cert: '' }, lmia).v, 'ask');
  const past = { anyPast: 'yes', past: [{ same: 'yes', noc: '', teer: '', text: '', prov: 'BC', from: '2024-01-01', to: '2026-11-20', hrs: '40' }] }; eq(s({ start: '2026-12-01', ...past }, lmia).v, 'ready'); // 2 years in the same job, in another province
  eq(s({ noc: '73300', teer: 3, start: '2026-09-20', cert: 'must' }).v, 'later'); // no shortcut for truck drivers
  eq(chk(s({ test: 'no', clb: '' }), 'Language')[0], 'ok'); eq(s({ test: 'no', clb: '' }, lmia).v, 'todo'); eq(s({ support: 'no' }).v, 'offer'); eq(s({ support: 'ask' }).v, 'todo');
  // Rounds so far took only people with 13 months in the job.
  eq(s({ start: '2026-06-01' }).chance, 'low'); eq(s({ start: '2025-11-20' }).chance, 'points'); eq(at('on-45', lmia, { noc: '75110', teer: 5, start: '2026-04-20' }).v, 'later'); eq(at('on-45', lmia, { noc: '75110', teer: 5, start: '2026-03-01' }).v, 'ready');
  // The score needs the wage, place and income. Without them it is not guessed.
  eq(chk(s({}), 'Points')[0], 'also'); eq(['ok', 'low'].includes(chk(s({ wage: '32', area: 'other', income: '61000' }), 'Points')[0]), true);
});
test('Atlantic program: any province’s work counts, and only Atlantic graduates skip it', () => {
  const nb = { offer: 'NB', offerTown: 'none' }; eq(one('aip', nb).v, 'ready'); const short = { start: '2026-06-01', ...nb }; eq(one('aip', short).v, 'later'); eq(day(one('aip', short).first), '1 Jun 2027');
  const grad = { ...short, studyProv: 'NB', studyEnd: '2026-05-20', studyTown: 'none' }; eq(one('aip', grad).v, 'ready'); eq(day(one('aip', grad).by), '10 Oct 2027'); eq(one('aip', { ...grad, studyLen: 'masters1' }).v, 'later'); eq(one('aip', { ...grad, studyEnd: '2024-12-01' }).v, 'later'); eq(one('aip', { ...grad, studyLen: '' }).v, 'ask');
  eq(one('aip', { ...nb, noc: '75110', teer: 5 }).v, 'no'); eq(one('aip', { ...nb, noc: '94142', teer: 4 }).v, 'no'); eq(one('aip', { offer: 'PE', noc: '13100', teer: 3 }).v, 'no'); eq(one('aip', { offer: 'PE' }).v, 'ready'); eq(one('aip', { offer: 'PE', noc: '73300', teer: 3 }).v, 'no');
  eq(one('aip', { ...nb, noc: '13100', teer: 3 }).chance, 'low'); eq(one('aip', { ...nb, noc: '31301', teer: 1 }).chance, ''); eq(one('aip', { offer: 'NS' }).chance, 'first');
  // Junior work counts for a senior job, never the other way round.
  const past = (teer, o) => one('aip', { ...nb, noc: '', teer: 3, working: 'no', start: '', hrs: '', support: '', anyPast: 'yes', past: [{ same: 'no', noc: '', teer, text: '', prov: 'XX', from: '2023-01-01', to: '2025-06-01', hrs: '40' }], ...o }); eq(chk(past(4), 'Work experience')[0], 'ok'); eq(chk(past(1), 'Work experience')[0], 'more');
});
test('Rural communities: related work, or a public school in the same community', () => {
  const rc = o => K.one('rcip', { ...on, ...o }, '2027-01-04'), nb = { offer: 'ON', offerTown: 'sudbury' }, x = one('rcip', { ...nb, live: 'BC' }); eq(x.v, 'later'); eq(day(x.first), '1 Jan 2027'); eq(rc({ ...nb, live: 'BC' }).v, 'ready'); // the permanent program opens on 1 January 2027
  const g = { ...nb, live: 'BC', start: '2026-11-01', studyTown: 'sudbury', studyPub: 'yes', studyEnd: '2026-08-20' };
  eq(rc(g).v, 'ready'); eq(rc({ ...g, studyPub: 'no' }).v, 'late'); eq(rc({ ...g, studyTown: 'timmins' }).v, 'late'); eq(rc({ ...g, studyPub: '' }).v, 'ask'); eq(rc({ ...g, studyEnd: '2025-05-01', start: '2025-12-01' }).v, 'ready');
  eq(rc({ offer: 'ON', offerTown: 'none', live: 'BC' }).v, 'offer'); eq(one('fcip', nb).v, 'no'); eq(one('fcip', { ...nb, fr: '6', live: 'BC' }).v, 'ready');
});
test('Study work, part-time work and earlier jobs', () => {
  eq(one('cec', { permit: 'study', studyEnd: '2027-04-30', start: '2025-01-15' }).v !== 'ready', true); eq(one('cec').v, 'ready'); eq(one('cec', { start: '2026-02-01' }).v, 'later'); eq(one('cec', { start: '2026-02-01', hrs: '15' }).v, 'late');
  const late = one('on-03', { start: '2024-01-10', studyEnd: '2026-11-01' }); eq(late.v, 'later'); eq(day(late.first), '1 Feb 2027'); // counted from the end of the studies
  eq(one('nb-exp', { live: 'NB', start: '2026-01-05', hrs: '25', since: '2026-01-01' }).v, 'no'); const half = { ...A.blankPast(), same: 'yes', prov: 'BC' }; eq(one('cec', { start: '2026-06-01', anyPast: 'yes', past: [half] }).v, 'ask');
  eq(one('cec', { start: '2026-06-01', anyPast: 'yes', past: [{ same: 'yes', noc: '', teer: '', text: '', prov: 'BC', from: '2025-01-01', to: '2025-09-01', hrs: '40' }] }).v, 'ready');
});
test('Province rules by job', () => {
  const bc = { ...lmia, live: 'BC' }; eq(at('bc-sw', bc, { noc: '12200', start: '2024-01-15' }).v, 'no'); eq(at('bc-sw', bc, { start: '2024-10-15' }).v, 'ready'); eq(at('bc-sw', bc).v, 'later'); eq(at('bc-health', bc, { noc: '33102', teer: 3 }).v, 'ready');
  const sk = { ...lmia, live: 'SK', town: 'none' }; eq(at('sk-offer', sk, { noc: '32101' }).v, 'no'); eq(at('sk-health', sk, { noc: '32101' }).v, 'ready'); eq(at('sk-offer', sk, { noc: '73300', teer: 3 }).v, 'no'); eq(at('sk-offer', sk, { noc: '63210', teer: 3 }).v, 'no'); eq(at('sk-farm', sk, { noc: '85100', teer: 5 }).v, 'ready');
  const tr = at('sk-work', sk, { noc: '73300', teer: 3 }); eq(tr.v, 'later'); eq(day(tr.first), '10 Apr 2027'); eq(at('sk-work', sk, { noc: '73300', teer: 3, permit: 'open' }).v, 'no'); eq(at('sk-work', sk, { noc: '73300', teer: 3, permit: 'vuln' }).v, 'later'); eq(at('sk-work', sk, { noc: '44101', teer: 4 }).v, 'no');
  const ab = { ...lmia, live: 'AB', town: 'none' }; eq(at('ab-opp', ab, { noc: '85101', teer: 5 }).v, 'no'); eq(at('ab-tour', ab, { noc: '65200', teer: 5 }).v, 'ready'); eq(at('ab-tour', ab, { noc: '65200', teer: 5, permit: 'open' }).v, 'no'); const mv = at('ab-opp', lmia); eq(mv.v, 'work'); eq(day(mv.first), '1 May 2027'); // 24 months in the same job counts, but you must be working in Alberta, after a new permit
  eq(one('spouse', { partner: 'cit' }).v, 'ready'); eq(one('spouse').v, 'no'); eq(one('pe-sw').v, 'work'); eq(one('qc-1').v, 'no');
});
test('“Best case” is kept for programs a person can count on', () => {
  // With no job there yet, a community program or a points draw is an option, never the best case.
  const cook = { ...on, noc: '63200', teer: 3, start: '2026-02-20', clb: '5', test: 'yes' }, r = K.run(cook, T); eq(r.best, null); ok(r.good.some(x => x.id === 'rcip' && x.v === 'offer')); ok(r.hard);
  const own = K.run({ ...on, noc: '33102', teer: 3, town: 'sudbury', studyTown: 'sudbury', studyPub: 'yes', studyEnd: '2026-06-20', start: '2026-09-01' }, T); eq(own.best.id, 'rcip'); // already working in the community, and studied there
  for (const x of [K.run(on, T), K.run(lmia, T)]) if (x.best) ok(['ready', 'later', 'todo'].includes(x.best.v) || ['first', ''].includes(x.best.chance), x.best.id);
  // Alberta publishes no job codes for its construction rounds, so only clear cases count.
  eq(chk(one('ab-ee', { noc: '72310' }), 'Your exact job')[0], 'ok'); eq(chk(one('ab-ee', { noc: '72410' }), 'Your exact job')[0], 'also'); eq(one('ab-ee', { noc: '72410' }).chance, 'low'); eq(one('ab-ee', { noc: '12200' }).v, 'no');
  const out = { permit: 'none', end: '', live: 'XX', offer: 'NB', offerTown: 'none' }; eq(one('aip', { ...out, noc: '12200' }).v, 'no'); ok(one('aip', out).v !== 'no'); // from abroad, New Brunswick recruits by itself
});
test('A program whose official page could not be read is never the best option', () => {
  for (const o of [{}, { live: 'PE', start: '2025-06-01' }, { live: 'YT', start: '2025-06-01' }, { live: 'PE', studyProv: 'PE', studyPub: 'yes', start: '2025-06-01' }]) { const r = K.run({ ...on, ...o }, T); ok(!r.best || r.best.off, r.best && r.best.id); }
  for (const x of K.BOOK) { ok(/^https/.test(x.src), x.id); eq(!x.off, /^(pe|yt)-/.test(x.id), x.id); ok(G.get(x.id) || /^cat-/.test(x.id), x.id); }
});
test('More time never means fewer options', () => {
  for (const base of [on, lmia, inProv('AB', '2026-05-01'), inProv('SK', '2026-08-01', { noc: '63200', teer: 3 }), { ...on, working: 'no', start: '', hrs: '', support: '' }]) { let last = -1; for (const end of ['2027-01-20', '2027-06-30', '2027-10-10', '2028-06-30', '2029-06-30']) { const n = K.run({ ...base, end }, T).good.length; ok(n >= last, `${end}: ${n} after ${last}`); last = n; } }
});
test('Job search ranks every province for every job, using only the rules', () => {
  for (const q of [...N.map(n => ({ noc: n.code })), ...[0, 1, 2, 3, 4, 5].map(t => ({ teer: String(t) }))]) {
    const r = K.provinces(q, T); eq(r.length, 11); r.forEach((x, i) => { ok(x.score >= 0 && x.score <= 100, x.k); ok(!i || r[i - 1].score >= x.score); }); ok(r[0].best, JSON.stringify(q));
  }
  const nb = K.provinces({ noc: '65100' }, T).find(x => x.k === 'NB'); eq(nb.routes.some(x => x.id.startsWith('nb-')), false);
  const ab = K.job({ noc: '63200' }, T).find(x => x.id === 'ab-opp'); eq(ab.months, 12); eq(ab.there, true); ok(/24 months/.test(ab.alt)); eq(K.job({ noc: '72200' }, T).find(x => x.id === 'bc-sw').any, 24);
  eq(K.job({ noc: '72200', permit: 'pgwp', studyProv: 'ON' }, T).find(x => x.id === 'ab-opp').no.length > 5, true);
});
test('Work done in another province: the page and the checker agree', () => {
  const NOCS = { 'sk-health': ['32101', ''] }, off = { aip: 'NS', cec: 'ON', rcip: 'ON' }, towns = { ON: 'sudbury', AB: 'medhat' }; let n = 0;
  for (const r of H.moving) for (const j of ['hi', 'lo']) for (const permit of ['pgwp', 'work', 'open']) {
    const [v, why] = r[j][permit], id = j === 'lo' && r.lid ? r.lid : r.id, noc = (NOCS[r.id] || [])[j === 'hi' ? 0 : 1] || (j === 'hi' ? '72310' : '75110');
    ok(['yes', 'part', 'no', 'bar'].includes(v) && why.length > 15 && /^https/.test(r.src), id); ok(G.get(id), id); if (!K.has(id)) continue; n++;
    // Two years in one province after studying there, with an offer elsewhere but not one day worked in that new place.
    const prov = off[r.id] || G.get(id).prov, home = prov === 'ON' ? 'BC' : 'ON', x = one(id, { permit: permit === 'work' ? 'lmia' : permit, live: home, studyProv: permit === 'pgwp' ? home : 'no', studyPub: 'yes', studyLen: permit === 'pgwp' ? 'two' : '', studyEnd: permit === 'pgwp' ? '2024-10-01' : '', studyTown: permit === 'pgwp' ? 'none' : '', noc, teer: Number(noc[1]), start: '2024-11-01', fr: '7', end: '2029-12-31', offer: prov, offerTown: towns[prov] || 'none' });
    const first = x.checks.some(c => c.st === 'start'); if (v === 'yes') ok(x.v !== 'no' && !first, `${id} ${j} ${permit}: the page says it counts, the checker says ${x.v} ${x.why}`);
    if (v === 'no') ok(x.v === 'no' || first, `${id} ${j} ${permit}: the page says work there first, the checker says ${x.v}`); if (v === 'bar') eq(x.v, 'no', `${id} ${j} ${permit}`);
  }
  ok(n > 90, String(n)); for (const [k, x] of Object.entries(H.pace)) { ok(!x.max || x.max >= x.gap, k); ok(R.prov[k] || G.get(k), k); } for (const [k] of H.left) ok(R.prov[k], k);
});
test('The checker uses the same published waits that the permit page shows', () => {
  const me = id => ({ ...on, offer: /^nb/.test(id) ? 'NB' : 'no', noc: { 'ab-tour': '65200', 'ab-health': '31301', 'ab-tech': '21232', 'ab-police': '42100' }[id] || '72200' });
  for (const x of K.BOOK) { const p = H.pace[x.id] || H.pace[{ mb: 'MB', nl: 'NL', ns: 'NS', nt: 'NT', pe: 'PE', sk: 'SK' }[x.id.slice(0, 2)]]; if (!p || ['aip', 'sk-demand', 'bc-health'].includes(x.id)) continue; const w = K.one(x.id, me(x.id), T).waits; eq(w.gap, p.gap, x.id + ' gap'); eq(w.decide, p.decide === undefined ? null : p.decide, x.id + ' decision'); eq(w.before, p.before === undefined ? null : p.before, x.id + ' before'); }
  eq(K.one('aip', { ...on, offer: 'NB', offerTown: 'none' }, T).waits.gap, H.pace.aip.gap);
});
test('Changing an answer clears the answers that depended on it', () => {
  const m = { ...on, past: [], live: 'AB', town: 'edson', offer: 'ON', offerTown: 'sudbury', offerFrom: '2027-02-01', studyLen: 'grad' }; A.set(m, 'live', 'BC'); eq(m.town, ''); A.set(m, 'offer', 'no'); eq(m.offerTown + m.offerFrom, ''); A.set(m, 'studyProv', 'BC'); eq(m.studyLen, ''); A.set(m, 'working', 'no'); eq(m.start + m.hrs + m.support, ''); A.set(m, 'test', 'no'); eq(m.clb, '');
  A.set(m, 'anyPast', 'yes'); eq(m.past.length, 1); A.set(m, 'anyPast', 'no'); eq(m.past.length, 0); A.set(m, 'permit', 'none'); eq(m.end, ''); A.set(m, 'studyProv', 'no'); eq(m.studyEnd + m.studyTown, '');
  eq(A.wrong(m, 'age', '5', T).length > 0, true); eq(A.wrong(m, 'age', '27', T), ''); eq(A.wrong(m, 'start', '2027-05-01', T).length > 0, true); eq(A.wrong(m, 'end', '0002-10-10', T).length > 0, true); eq(A.wrong(m, 'end', END, T), '');
});
test('Random people: every missing answer has a question on the page, and no result breaks', () => {
  let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = a => a[Math.floor(rnd() * a.length)], when = (a, b) => new Date((NOW + Math.round(a + (b - a) * rnd())) * 864e5).toISOString().slice(0, 10);
  for (let n = 0; n < 1500; n++) {
    const me = A.blank(), fill = rnd();
    for (let pass = 0; pass < 3; pass++) for (const k of A.asked(me)) {
      if (rnd() > fill || A.has(me, k)) continue; const f = A.F[k];
      if (k === 'job') { me.noc = pick(N).code; me.teer = Number(me.noc[1]); if (rnd() < .2) { me.noc = ''; me.teer = String(me.teer); } } else if (k === 'past') Object.assign(me.past[0], { same: pick(['yes', 'no']), prov: pick(['ON', 'AB', 'XX', 'NS']), from: when(-2500, -900), to: when(-880, -5), hrs: pick(['40', '20', '']), teer: String(Math.floor(rnd() * 6)) });
      else A.set(me, k, f.t === 'date' ? (k === 'end' ? when(-40, 900) : k === 'studyEnd' ? when(-1500, 300) : k === 'offerFrom' ? when(0, 120) : when(-2000, -3)) : f.t === 'num' ? String(Math.floor(f.min + rnd() * (f.max - f.min))) : pick(f.o(me))[0]);
    }
    const r = K.run(me, T), shown = A.asked(me); r.basic.forEach(b => ok(shown.includes(b), 'hidden question: ' + b));
    for (const x of r.list) {
      if (x.v === 'ask') for (const a of x.asks) { const q = a === 'noc' ? 'job' : a; ok(shown.includes(q), `${x.id} needs ${a}, which is not on the page`); ok(!A.has(me, q) || a === 'noc' || me.permit === 'idk', `${x.id} asks ${a} again`); }
      ok(!/undefined|NaN|null|\[object/.test([x.why, ...x.checks.flatMap(c => [c.rule, c.you, c.label])].join()), x.id); if (K.weight(x) < 4 || ['ready', 'later', 'todo', 'offer', 'work'].includes(x.v)) { ok(x.first >= r.d.now, x.id); ok(x.by === null || x.first <= x.by, x.id); } if (x.v === 'late') ok(x.by !== null, x.id);
    }
  }
});
