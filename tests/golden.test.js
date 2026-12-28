// The results of ten made-up people are written down in golden.json. Any change in a score or verdict fails here first.
process.env.LIVE_FILE = require('node:path').join(__dirname, 'live-frozen.js'); // draws and scores of 27 December 2026, so that a new round never changes a test
const test = require('node:test'), assert = require('node:assert/strict');
const golden = require('./golden.json'), LOG = require('../js/data-log.js'), { results } = require('./results.js'), { people, today } = require('./people.js');
const K = require('../js/check.js'), C = require('../js/calc.js'), now = results();

test('No score or verdict changed without being written down', () => {
  for (const k of Object.keys(now)) assert.deepEqual(now[k], golden.results[k], `${k}: a result changed. Run "node tools/golden.mjs" to see it. If it is right, add an entry to js/data-log.js, then run it with --write`);
  assert.deepEqual(Object.keys(golden.results), Object.keys(now));
});
test('The saved results belong to a public change note', () => { const l = LOG.find(x => x.id === golden.log); assert.ok(l && l.score, 'golden.json must name an entry of js/data-log.js with score: true'); });
test('The change log is in order', () => LOG.forEach((l, i) => { assert.equal(l.id, LOG.length - i); assert.match(l.date, /^\d{4}-\d\d-\d\d$/); assert.ok(l.title && l.items.length); if (i) assert.ok(l.date <= LOG[i - 1].date); }));

test('Every CRS line adds up to the total, also at the 600-point limit', () => {
  for (const me of Object.values(people)) { const { p } = K.profile(K.read(me, today)); for (const nominated of [false, true]) { const q = { ...p, nominated }, r = C.crsRows(q); assert.equal(r.reduce((a, x) => a + x[1], 0), C.crs(q).total); } }
});
test('A nomination gains 600 minus the extra points already counted', () => {
  for (const me of Object.values(people)) { const { p } = K.profile(K.read(me, today)), n = C.nomination(p); assert.equal(n.gain, 600 - n.extra); assert.equal(n.to - n.from, n.gain); assert.ok(n.to <= C.CRS_MAX); }
});
test('Every provincial grid adds up and stays inside its limit', () => {
  for (const me of Object.values(people)) for (const k of ['ON', 'BC', 'AB', 'SK', 'MB', 'NT']) { const { p } = K.profile(K.read(me, today)); for (const q of [p, C.asIf(p, k)]) { const g = C.grids[k](q), s = Object.values(g.parts).reduce((a, b) => a + b, 0); assert.equal(g.total, Math.max(0, s)); assert.ok(g.total <= g.max, `${k} ${g.total}`); } }
});
test('Work in one province never counts as work in another', () => {
  const { p } = K.profile(K.read(people['Cook in Ontario, graduate permit'], today)), mb = C.grids.MB(C.asIf(p, 'MB'));
  assert.equal(mb.parts['Manitoba connection'], 0); assert.equal(mb.tie, false); assert.deepEqual(p.at, { ON: 18 });
});
test('A program is met only when no rule we can compare is open', () => {
  for (const me of Object.values(people)) for (const x of K.run(me, today).list) { const g = K.gates(x); if (x.v === 'ready') assert.equal(g.must.filter(c => c.st !== 'low').length + g.ask.length, 0, x.id); if (['todo', 'offer', 'work', 'no'].includes(x.v)) assert.ok(g.must.length, x.id); }
});
test('What if never touches the answers, and names only better results', () => {
  for (const me of Object.values(people)) { const was = JSON.stringify(me), l = K.whatIf(me, today); assert.equal(JSON.stringify(me), was); for (const x of l) assert.ok(x.met.length + x.open.length); }
});
