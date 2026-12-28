// Every score and verdict of the made-up people, as plain data.
process.env.LIVE_FILE = require('node:path').join(__dirname, 'live-frozen.js'); // draws and scores of 27 December 2026, so that a new round never changes a test
const K = require('../js/check.js'), C = require('../js/calc.js'), H = require('../js/hiring.js'), { people, today } = require('./people.js');
const GRIDS = ['ON', 'BC', 'AB', 'SK', 'MB', 'NT'];
function one(me) {
  const { p, missing } = K.profile(K.read(me, today)), r = K.run(me, today), n = C.nomination(p);
  return {
    missing, crs: C.crs(p).total, lines: Object.fromEntries(C.crsRows(p)), nomination: n.gain, fsw: C.fsw(p).total,
    grids: Object.fromEntries(GRIDS.map(k => { const g = C.grids[k](p), o = C.grids[k](C.asIf(p, k)); return [k, `${g.total} of ${g.max}, with an offer there ${o.total}`]; })),
    closest: r.best ? r.best.id : r.hard ? `${r.hard.id}, not strong` : 'none', programs: Object.fromEntries(r.list.map(x => [x.id, x.v]).sort((a, b) => a[0].localeCompare(b[0]))),
  };
}
const results = () => ({
  ...Object.fromEntries(Object.entries(people).map(([k, m]) => [k, one(m)])),
  'Order of provinces, overall': Object.fromEntries(Object.keys(C.PRESETS).map(k => [k, C.rank(C.PRESETS[k][1]).map(r => r.k).join(' ')])),
  'PR rules by job': Object.fromEntries(['63200', '64100', '33102', '72310', '65201'].map(noc => [noc, K.provinces({ noc, teer: noc[1] }, today).map(x => `${x.k} ${Math.round(x.score)}`).join(', ')])),
  'Job chances': Object.fromEntries(['63200', '64100', '33102', '72310'].map(noc => [noc, H.job(noc).ranked.map(x => `${x.k} ${x.rate.toFixed(1)}`).join(', ')])),
});
module.exports = { results, one };
