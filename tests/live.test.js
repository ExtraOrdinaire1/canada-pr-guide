// The daily numbers and news: the last run left complete files, and the whole site follows when a new round or a new year arrives.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..'), eq = assert.equal, ok = assert.ok, LIVE = require('../js/data-live.js'), NEWS = require('../js/data-news.js'), OLD = require('./live-frozen.js'), G = require('../js/data-guides.js'), R = require('../js/data-rules.js'), NOW = require('../js/live.js'), NOCS = require('../js/data-noc.js');
let n = 0; const copy = o => JSON.parse(JSON.stringify(o)), DAY = /^20\d\d-\d\d-\d\d$/;
// Runs a piece of code with other daily numbers, in its own process.
function withLive(change, code) {
  const live = copy(OLD), f = path.join(os.tmpdir(), `live-test-${process.pid}-${n++}.js`); change(live); fs.writeFileSync(f, 'module.exports = ' + JSON.stringify(live));
  try { return JSON.parse(execFileSync(process.execPath, ['-e', `const N = require('./js/live.js'), R = require('./js/data-rules.js'), G = require('./js/data-guides.js'), C = require('./js/calc.js'), K = require('./js/check.js'), L = require('./js/data-learn.js'), { people } = require('./tests/people.js'); console.log(JSON.stringify((() => { ${code} })()))`], { cwd: ROOT, env: { ...process.env, LIVE_FILE: f }, encoding: 'utf8', maxBuffer: 3e7 })); } finally { fs.unlinkSync(f); }
}
const clean = t => ok(!/undefined|NaN|null|\[object/.test(t), t.slice(0, 200));

test('The last run left complete numbers', () => {
  ok(DAY.test(LIVE.checked)); eq(Object.keys(OLD).filter(k => !(k in LIVE)).join(), ''); ok(LIVE.ee.rounds.length > 30 && LIVE.ee.rounds.every(r => DAY.test(r[1]) && r[1] <= LIVE.checked && r[4] > 0 && r[4] < 1270));
  for (const c of R.cats) ok(c.cut > 0 && c.date, c.id); ok(R.cut.cec > 200 && R.cut.french > 200 && R.cut.pnp > 400); ok(NOW.ab.year >= 2026 && LIVE.ab.draws.length); ok(LIVE.city.until >= '2027-01-07'); eq(Object.keys(LIVE.line.pay).length, 13);
});
test('Every sentence made from the numbers is complete, for every job code', () => {
  for (const { code } of NOCS) for (const grad of [false, true]) { const [c, t] = NOW.mb.pick(code, grad), [cut, l] = NOW.mb.cut(code, grad); ok(['', 'first', 'points', 'low'].includes(c)); clean(t + l); ok(Number.isInteger(cut) && cut <= 1000); }
  for (const k of Object.keys(R.prov)) clean(JSON.stringify(R.prov[k].facts)); for (const id of ['ab-opp', 'ab-rural', 'ab-tour', 'ab-tech', 'ab-ee', 'ab-health']) clean([NOW.ab.crowd(id), NOW.ab.scores(id), NOW.ab.shut(id)].join(' ')); clean([NOW.nt.say, NOW.ns.say, NOW.on.say(), NOW.often('CEC'), NOW.often('French'), ...NOW.mb.outside()].join(' '));
});
test('No score or count of the daily numbers is typed by hand somewhere else', () => {
  const typed = ['data-rules', 'data-guides', 'data-learn', 'data-help', 'check', 'calc', 'app'].map(f => fs.readFileSync(path.join(ROOT, 'js', f + '.js'), 'utf8')).join('\n').replace(/changes: \[[\s\S]*?\n {2}\],/, '');
  for (const [t, [c, d]] of Object.entries(OLD.ee.last)) for (const w of [`cut-off ${c}\\b`, `round ${c}\\b`, `one was ${c}\\b`, `${c} on ${NOW.day(d)}`]) ok(!new RegExp(w, 'i').test(typed), `${t}: ${w}`);
  for (const n of [OLD.ab.pool['ab-opp'], OLD.ab.pool.all, OLD.nl.draws.filter(x => x.d.startsWith('2026')).reduce((a, x) => a + x.n, 0)]) ok(!typed.includes(NOW.n0(n)), NOW.n0(n));
});
test('Dates ahead: soonest first, and none that has passed', () => { for (const d of ['2026-12-27', '2027-01-13', '2027-06-01', '2030-01-01']) { const l = R.ahead(d); l.forEach((x, i) => { ok(x[2] >= d); if (i) ok(x[2] >= l[i - 1][2]); clean(x.join(' ')); }); } });

test('January: Alberta posts new spaces, and its programs open again by themselves', () => {
  const year = l => { for (const [k, s] of Object.entries(l.ab.spaces)) Object.assign(l.ab.spaces[k], { year: 2027, total: s.total, used: 1, left: k === 'ab-tour' ? 0 : s.total - 1 }); l.ab.up = '2027-01-14'; l.checked = '2027-01-15'; };
  const code = `const me = { ...people['Carpenter in Alberta with a trade certificate'] }, r = K.run(me, '2027-01-15'), x = r.list.find(y => y.id === 'ab-ee'); return { st: Object.fromEntries(G.list.filter(g => g.prov === 'AB').map(g => [g.id, g.status])), shut: x.shut, v: x.v, facts: R.prov.AB.facts, watch: R.prov.AB.watch[0], tour: N.ab.shut('ab-tour') };`;
  const now = withLive(year, code), was = withLive(() => {}, code);
  eq(was.st['ab-opp'], 'full'); ok(/used all its 2026 spaces/.test(was.shut)); ok(/No 2026 spaces are left/.test(was.watch));
  eq(now.st['ab-opp'], 'open'); eq(now.st['ab-tour'], 'full'); eq(now.shut, ''); eq(now.v, 'ready'); eq(now.facts['2027 allocation'], '6,603, 6,602 left on 14 Jan'); ok(!/spaces are left/.test(now.watch)); ok(/used all its 2027 spaces .* early 2028/.test(now.tour)); eq(now.st['ab-farm'], was.st['ab-farm']);
});
test('Dates that governments gave in advance turn by themselves', () => {
  const code = "const p = R.paths.find(x => x[0] === 'Rural Community Immigration Program'), t = N.checked; return { g: G.get('rcip').status, note: G.get('rcip').note, path: [p[1], p[5]], sk: N.sk.say(t), step: R.prov.SK.steps[2], nt: R.prov.NT.steps[2], ahead: R.ahead(t).map(x => x[2]) };";
  const a = withLive(() => {}, code), b = withLive(l => { l.checked = '2027-01-01'; }, code), c = withLive(l => { l.checked = '2027-01-21'; }, code);
  eq(a.g, 'soon'); assert.deepEqual(a.path, ['soon', 'Opens 1 Jan 2027. 5,500 spaces']); ok(a.ahead.includes('2027-01-01') && a.ahead.includes('2027-01-12')); ok(/^Next: 12 January 2027 at 9:30 a\.m\. for trucking and retail, 1:30 p\.m\. that day for hotels, and 13 January at 1:30 p\.m\. for food services/.test(a.sk)); ok(/by 18 January 2027 for the draw on 20 January 2027/.test(a.nt));
  eq(b.g, 'open'); assert.deepEqual(b.path, ['open', 'Open since 1 Jan 2027. 5,500 spaces']); ok(/^Open since 1 January 2027/.test(b.note));
  ok(/^The last windows were on 12 January and 13 January 2027\. Saskatchewan plans more in May and September 2027/.test(c.sk)); ok(c.step.includes('has not posted the dates')); ok(!/20 January/.test(c.nt)); ok(c.ahead.every(d => d >= '2027-01-21'));
});
test('A new Express Entry round changes the score everywhere', () => {
  const o = withLive(l => { l.checked = '2027-01-08'; l.ee.rounds.unshift([462, '2027-01-07', 'CEC', 5000, 541]); l.ee.last.CEC = [541, '2027-01-07']; }, "return { cut: R.cut.cec, day: R.cut.cecDate, step: G.get('cec').steps.join(' '), rule: K.one('cec', people['Software developer in British Columbia, master’s degree'], '2027-01-08').checks.find(c => c.label === 'Points').rule, often: N.often('CEC') };");
  eq(o.cut, 541); eq(o.day, '7 Jan 2027'); ok(o.step.includes('was 541, on 7 Jan 2027')); ok(/on 7 Jan 2027, needed 541/.test(o.rule)); ok(/rounds in the last 12 months/.test(o.often));
});
test('New draws in Manitoba, Ontario, BC and the North reach the scores and the rules', () => {
  const o = withLive(l => {
    l.nl.draws.unshift({ d: '2027-01-08', n: 1200, aip: 200 }); l.qc.rounds.unshift(['2026-12-26', { 1: 900, 2: 300, 3: 100, 4: 5 }]);
    l.mb.draws.unshift({ no: 287, d: '2026-12-26', r: [{ n: 300, g: 'job', codes: ['6'], min: 640 }, { n: 20, g: 'over', min: 70 }] }); l.on.draws.unshift({ d: '2026-12-26', g: 'general', n: 900, hi: 91, lo: 60 }); l.bc.high = { n: 200, min: 119, d: '2026-12-26' }; l.bc.wage = { n: 100, pay: 45, year: 90000, d: '2026-12-26' }; l.nt.next = null;
  }, "const g = k => { const x = C.grids[k]({ ...C.DEFAULT, noc: '63200', wage: 46 }); return [x.cut, x.label, x.wageRoute]; }, me = people['Cook in Ontario, graduate permit'], c = (id, l) => K.one(id, me, '2026-12-27').checks.filter(x => x.label === l).map(x => x.rule).join(' '); return { MB: g('MB'), ON: g('ON'), BC: g('BC'), over: c('mb-over', 'Who gets picked'), on: c('on-03', 'Who gets picked'), nt: c('nt-sw', 'When it picks'), facts: R.prov.NT.facts['Next draw'], nl: R.prov.NL.facts, qc: R.prov.QC.facts['Latest invitations'], low: C.grids.ON({ ...C.DEFAULT, noc: '65201' }).cut };");
  assert.deepEqual(o.MB.slice(0, 2), [640, 'sales and service jobs, 26 Dec 2026']); assert.deepEqual(o.ON.slice(0, 2), [91, 'general draw, 26 Dec 2026']); eq(o.low, 60); assert.deepEqual(o.BC, [119, 'Innovate draw, 26 Dec 2026', true]); ok(/took 20 people in this stream, with at least 70 points/.test(o.over)); ok(/newer round on 26 December 2026/.test(o.on)); ok(/not announced/.test(o.nt)); eq(o.facts, 'Not announced'); eq(o.nl['Invitations in 2027'], '1,200 (1,000 PNP and 200 Atlantic)'); eq(o.nl['Latest draw'], '8 Jan 2027, 1,200 invited'); eq(o.qc, '26 Dec 2026, 1,305 invited');
});
test('Ten people still get complete results with today’s real numbers', () => {
  const K = require('../js/check.js'), { people } = require('./people.js'); for (const [k, me] of Object.entries(people)) { const r = K.run(me, LIVE.checked); eq(r.list.length, K.BOOK.length, k); for (const x of r.list) clean(x.checks.map(c => `${c.rule} ${c.you || ''}`).join(' ') + (x.shut || '') + (x.why || '')); }
});

test('News: official links only, known places and programs, newest first', () => {
  const keys = new Set(), HOST = /^https:\/\/([a-z0-9-]+\.)*(canada\.ca|ontario\.ca|welcomebc\.ca|alberta\.ca|immigratemanitoba\.com|gnb\.ca|liveinnovascotia\.com|gov\.nl\.ca|immigratenwt\.ca|quebec\.ca|saskatchewan\.ca)\//; ok(DAY.test(NEWS.run) && NEWS.watched > 80); ok(NEWS.items.length > 20);
  NEWS.items.forEach((x, i) => { ok(!keys.has(x.i), x.i); keys.add(x.i); ok(DAY.test(x.d) && x.d <= NEWS.run, x.i); ok(['draw', 'rule', 'space', 'page'].includes(x.t), x.t); ok(x.k === 'CA' || R.prov[x.k], x.k); ok(HOST.test(x.u), x.u); ok(x.t === 'page' || (x.x.length > 5 && x.x.length < 262), x.i); ok(!/[<>`\\]|\$\{|—/.test(x.x), x.x); (x.g || []).forEach(id => ok(G.get(id), id)); if (i) ok(x.d <= NEWS.items[i - 1].d); });
  for (const s of Object.values(NEWS.sources)) ok(s.name && HOST.test(s.u) && (s.ok || s.bad), s.name); for (const [id, [d, u]] of Object.entries(NEWS.changed)) { ok(G.get(id) || /^(help|site)-/.test(id), id); ok(DAY.test(d) && HOST.test(u)); }
  for (const [u, [d, ids]] of Object.entries(NEWS.pages)) { ok(HOST.test(u) && DAY.test(d) && ids.length, u); for (const id of ids) ok(NEWS.changed[id], id); }
  ok(NEWS.items.length <= 400);
});
