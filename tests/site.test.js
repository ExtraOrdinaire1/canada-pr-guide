// Promises the site makes about itself: counts, privacy, honest words, working addresses and up-to-date plain pages.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), js = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')), code = js.map(f => [f, read('js/' + f)]), ours = code.filter(([f]) => f !== 'data-news.js'); // ours: without the titles that governments wrote
const R = require('../js/data-rules.js'), G = require('../js/data-guides.js'), K = require('../js/check.js'), SITE = require('../js/site.js'), ASK = require('../js/ask.js'), html = read('index.html'), readme = read('README.md'), app = read('js/app.js'), help = read('js/pages-help.js');
const eq = assert.equal, ok = assert.ok;

test('Every script exists and loads in the page', () => { const s = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]); s.forEach(f => ok(fs.existsSync(path.join(ROOT, f)), f)); js.forEach(f => ok(s.includes('js/' + f), `${f} is not in index.html`)); });
test('Counts and dates in the text match the data', () => {
  ok(html.includes(`the written rules of ${K.BOOK.length} Canadian PR programs`)); ok(readme.includes(`a checker for ${K.BOOK.length} programs`)); ok(html.includes(`Rules were read on ${R.checked}`)); ok(readme.includes(`Rules were read on ${R.checked}`));
  eq(new Date(R.read + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }), R.checked);
  ok(!/\b(?:85|55) (?:guides|programs)/.test(app), 'counts on the pages must come from the data');
});
test('Nothing the person types can leave the browser', () => {
  for (const [f, t] of code) ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|gtag|googletagmanager|document\.cookie/.test(t), `${f} can send data`);
  ok(!/location\.(?:search|href)\s*=/.test(app + help), 'answers must not go into an address'); eq([...html.matchAll(/<script[^>]+src="https?:/g)].length, 0);
});
test('No promises the site cannot keep', () => { for (const [f, t] of [...ours, ['index.html', html], ['README.md', readme]]) ok(!/best case|never guess|exact (?:score|total|chance)|guaranteed?\b|your best option|best province for you/i.test(t.replace(/not (?:a )?guaranteed?/gi, '')), f); });
test('No long dashes in anything people read', () => { for (const [f, t] of [...ours, ['index.html', html], ['README.md', readme], ['CHANGELOG.md', read('CHANGELOG.md')]]) ok(!t.includes('—'), f); });
test('Every address that ever worked still works', () => {
  const views = app.slice(app.indexOf('const VIEWS = {'), app.indexOf('};', app.indexOf('const VIEWS = {'))) + help.slice(help.lastIndexOf('return { views: {'));
  for (const v of ['home', 'start', 'permit', 'moving', 'learn', 'compare', 'pnp', 'teer', 'jobs', 'students', 'calculator', 'pathways', 'data', 'sources', 'rankings', 'help', 'pgwp', 'canwork', 'letter', 'papers', 'waiting', 'scams', 'report']) ok(new RegExp(`\\b${v}\\b`).test(views), v);
  for (const s of ['how', 'kinds', 'time', 'cost', 'levels', 'jobs', 'questions', 'words']) ok(app.includes(`id="learn-${s}"`), s); for (const s of ['ranking', 'teer', 'jobs', 'score', 'checker', 'time', 'cost', 'limits', 'method', 'scope', 'dates', 'log', 'fix', 'privacy']) ok(app.includes(`id="sources-${s}"`), s);
});
test('Five parts in the main menu, and every page in one of them', () => {
  eq((html.match(/<ul id="nav">[\s\S]*?<\/ul>/)[0].match(/<li>/g) || []).length, 5); const menu = app.slice(app.indexOf('const MENU = ['), app.indexOf('const PART')); for (const v of ['start', 'permit', 'calculator', 'moving', 'jobs', 'teer', 'letter', 'pnp', 'rankings', 'compare', 'pathways', 'data', 'students', 'pgwp', 'help', 'canwork', 'waiting', 'papers', 'scams', 'learn', 'sources', 'report']) ok(menu.includes(`['${v}',`), v);
});
test('Every guide says where and when its rules were read', () => {
  for (const g of G.list) { ok(/^\d{4}-\d\d-\d\d$/.test(g.read), g.id); ok(g.links.length && g.links.every(l => /^https:/.test(l[1])), g.id); ok(g.printed === '' || (g.printed >= '2020-01-01' && g.printed <= g.read), g.id); g.since.forEach(s => { ok(/^\d{4}-\d\d-\d\d$/.test(s[0]) && s[1] && /^https:/.test(s[2]), g.id); }); }
});
test('Every question starts empty', () => { const b = ASK.blank(); for (const [k, v] of Object.entries(b)) ok(v === '' || (Array.isArray(v) && !v.length), k); });
test('Hours can be 37.5, and impossible answers say why', () => {
  const w = (k, v, m = {}) => ASK.wrong({ ...ASK.blank(), ...m }, k, v, '2026-12-27'); eq(w('hrs', '37.5'), ''); eq(w('end', '2027-10-10'), ''); ok(w('hrs', '99')); ok(w('age', '27.5')); eq(w('end', '2027-02-30'), ASK.REAL); ok(/10 years/.test(w('end', '2072-10-10'))); ok(/future/.test(w('start', '2027-01-01'))); ok(/IELTS/.test(w('r', '85', { kind: 'ielts' }))); eq(w('r', '6.5', { kind: 'ielts' }), ''); eq(w('r', '85', { kind: 'pte' }), '');
});
test('The plain pages, sitemap and change log are up to date', () => { execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build_pages.mjs'), '--check'], { stdio: 'pipe' }); ok(html.includes(`<link rel="canonical" href="${SITE.url}">`)); ok(read('sitemap.xml').includes(`<loc>${SITE.url}</loc>`)); });
test('Each plain page has its own title, description, address and content', () => {
  const dir = path.join(ROOT, 'p'), seen = new Set(); for (const f of fs.readdirSync(dir)) { const t = fs.readFileSync(path.join(dir, f), 'utf8'), title = t.match(/<title>(.*?)<\/title>/)[1]; ok(!seen.has(title), title); seen.add(title); ok(t.includes(`<link rel="canonical" href="${SITE.url}p/${f}">`), f); ok(t.match(/name="description" content="([^"]{50,})"/), f); eq((t.match(/<h1/g) || []).length, 1, f); }
  for (const g of G.list) ok(fs.readFileSync(path.join(dir, `guide-${g.id}.html`), 'utf8').includes(g.need[0]), g.id);
});
