// Works out the results of the made-up people in tests/people.js.   node tools/golden.mjs   shows what changed, --write saves it.
// A change is saved only when js/data-log.js has a new entry with score: true, so no result can change without a public note.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const need = createRequire(import.meta.url), ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), at = join(ROOT, 'tests', 'golden.json');
const { results } = need(join(ROOT, 'tests', 'results.js')), LOG = need(join(ROOT, 'js', 'data-log.js'));
const now = results(), old = existsSync(at) ? JSON.parse(readFileSync(at, 'utf8')) : { log: 0, results: {} }, diff = [];
const walk = (a, b, path) => { if (a && b && typeof a === 'object' && typeof b === 'object') for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], [...path, k]); else if (a !== b) diff.push(`${path.join(' > ')}: ${JSON.stringify(a)} became ${JSON.stringify(b)}`); };
walk(old.results, now, []);
console.log(diff.length ? `${diff.length} changes\n${diff.slice(0, 40).join('\n')}` : 'No result changed.');
if (process.argv.includes('--write') && diff.length) {
  if (!LOG[0].score || LOG[0].id <= old.log) { console.error(`\nNot saved. Add an entry with score: true at the top of js/data-log.js first, with an id above ${old.log}.`); process.exit(1); }
  writeFileSync(at, JSON.stringify({ log: LOG[0].id, results: now }, null, 1) + '\n'); console.log(`\nSaved for change ${LOG[0].id}.`);
}
