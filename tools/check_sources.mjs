// Warns about old or missing sources.   node tools/check_sources.mjs           checks dates and gaps, needs no network
//                                       node tools/check_sources.mjs --links   also opens every outside link (about a minute)
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { devNull } from 'node:os';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), need = createRequire(import.meta.url), js = n => need(join(ROOT, 'js', n + '.js'));
const RULES = js('data-rules'), GUIDES = js('data-guides'), LEARN = js('data-learn'), WAITS = js('data-waits'), HIRING = js('data-hiring'), CHECK = js('check'), NEWS = js('data-news');
const now = Date.now(), days = d => Math.floor((now - Date.parse(d)) / 864e5), warn = [], bad = [], known = [], CI = !!process.env.GITHUB_ACTIONS;

if (days(RULES.read) > 90 && days(NEWS.run) > 7) warn.push(`The rules were last read ${days(RULES.read)} days ago, on ${RULES.checked}, and the daily program does not compare them any more.`);
// Prince Edward Island and Yukon block programs, so nothing tells us when their rules change.
const hand = GUIDES.list.filter(g => RULES.prov[g.prov] && RULES.prov[g.prov].src !== 'official' && !['closed', 'paused'].includes(g.status)).map(g => g.read).sort()[0];
if (hand && days(hand) > 45) warn.push(`The guides of Prince Edward Island and Yukon were last read ${days(hand)} days ago. Their sites block programs, so read their news and consultant pages again (see RULES.sources in js/data-rules.js).`);
for (const g of GUIDES.list) {
  if (days(g.read) > 90 && days(NEWS.run) > 7) warn.push(`Guide ${g.id} was last read ${days(g.read)} days ago.`);
  if (!g.links.length) bad.push(`Guide ${g.id} has no source.`);
  if (new URL(g.links[0][1]).pathname === '/') warn.push(`Guide ${g.id} points to a home page, not to its own rules.`);
}
const open = GUIDES.list.filter(g => RULES.prov[g.prov] && RULES.prov[g.prov].src !== 'official').length; if (open) known.push(`${open} guides are not confirmed on an official site (Prince Edward Island and Yukon).`);
for (const b of CHECK.BOOK) if (!/^https:/.test(b.src)) bad.push(`Program ${b.id} has no source.`);
if (!RULES.ahead(new Date().toISOString().slice(0, 10)).length) warn.push('No date is left under “Dates coming up”.');
if (days(NEWS.run) > 3) warn.push(`The daily update last ran on ${NEWS.run}. Look at “Daily update” under Actions on GitHub.`);
for (const [id, [d, u]] of Object.entries(NEWS.changed)) warn.push(`${id}: the official page changed on ${d}. Read ${u}, correct the guide, then run python tools/update.py --read ${id}`);
for (const s of Object.values(NEWS.sources)) if (s.bad && days(s.bad) > 6) warn.push(`${s.name} has not been readable since ${s.bad}: ${s.u}`);
if (Date.parse(LEARN.lowWage.until) < now) warn.push(`The LMIA city rates ended on ${LEARN.lowWage.until}.`);
if (days(WAITS.updated + ' UTC') > 45) warn.push(`IRCC waiting times are from ${WAITS.updated}. Run python tools/build_help.py.`);
if (HIRING.read && days(HIRING.read + ' UTC') > 120) warn.push(`Job numbers were read on ${HIRING.read}. Run python tools/build_hiring.py.`);

if (process.argv.includes('--links')) {
  const files = [...readdirSync(join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f), 'index.html', 'README.md'], where = new Map();
  for (const f of files) for (const m of readFileSync(join(ROOT, f), 'utf8').matchAll(/https:\/\/[^\s'"`<>)\\$]+/g)) { const u = m[0].replace(/[.,;]+$/, '').split('#')[0]; if (!/fonts\.g|github\.io|\/issues\/new|w3\.org|qnum=$/.test(u)) where.set(u, f); }
  // Links built from pieces in the data, as people see them on the pages.
  const deep = o => { if (typeof o === 'string') { if (/^https:\/\/\S+$/.test(o)) where.set(o.split('#')[0], where.get(o) || 'data'); } else if (o && typeof o === 'object') Object.values(o).forEach(deep); };
  [RULES, GUIDES.list, js('data-help'), js('data-towns'), LEARN.aipPicks, LEARN.moving, LEARN.left, LEARN.keep, LEARN.faq, LEARN.lowWage, CHECK.BOOK.map(b => b.src)].forEach(deep);
  // Addresses cut off in the source, such as 'https://…/services/', are only beginnings of real ones.
  const all = [...where.keys()], urls = all.filter(u => !all.some(v => v !== u && v.startsWith(u) && u.endsWith('/')) || GUIDES.list.some(g => g.links.some(l => l[1] === u)));
  const code = u => new Promise(ok => execFile('curl', ['-sSL', '--compressed', '-o', devNull, '-m', '25', '-w', '%{http_code}', u], (e, out) => ok(Number(out) || 0)));
  // One curl opens many links of a site one after the other over the same connection: faster, and gentler on the site, than a new one each time.
  // 3 connections for each site, 6 for canada.ca, as one browser would, and at most 24 at once.
  const NONE = process.platform === 'win32' ? 'NUL' : '/dev/null', site = u => new URL(u).host, lanes = [], res = [];
  for (const h of new Set(urls.map(site))) { const l = urls.filter(u => site(u) === h), n = h === 'www.canada.ca' ? 6 : 3; for (let k = 0; k < n; k++) if (l[k]) lanes.push(l.filter((_, x) => x % n === k)); }
  const lane = l => new Promise(ok => { const p = execFile('curl', ['-sSL', '--compressed', '-m', '15', '-w', '%{http_code}\\n', '-K', '-'], { maxBuffer: 1e7 }, (e, out) => ok((out || '').trim().split(/\s+/).map(Number))); p.stdin.end(l.map(u => `url = "${u}"\noutput = "${NONE}"`).join('\n')); });
  lanes.sort((a, b) => b.length - a.length); // the longest first, so that they do not hold up the end
  await Promise.all(Array.from({ length: 24 }, async () => { for (let l; (l = lanes.shift());) { const codes = await lane(l); for (const [x, u] of l.entries()) res.push([u, codes[x] || await code(u)]); } }));
  // These sites refuse every program, so their silence says nothing about the link.
  const SHY = /^https:\/\/(www150\.statcan\.gc\.ca\/t1\/tbl1|yukon\.ca|www\.princeedwardisland\.ca|www\.celpip\.ca|www\.stpaul\.ca)\//;
  const dead = res.filter(r => [404, 410].includes(r[1])), silent = res.filter(r => ![404, 410].includes(r[1]) && (r[1] < 200 || r[1] >= 400)), shut = silent.filter(r => !SHY.test(r[0]));
  if (silent.length > shut.length) known.push(`${silent.length - shut.length} links are on sites that refuse programs (Statistics Canada tables, Yukon, CELPIP, St. Paul). Open them by hand now and then.`);
  dead.forEach(([u, c]) => bad.push(`Dead link (${c}) in ${where.get(u)}: ${u}`)); if (shut.length) warn.push(`${shut.length} links did not answer a program, so open them by hand: ${shut.slice(0, 12).map(r => `${r[0]} (${r[1]})`).join(', ')}`);
  console.log(`${res.length} links tried, ${dead.length} dead, ${shut.length} without an answer that should have one.`);
}
const say = (l, kind) => l.forEach(t => console.log(CI ? `::${kind}::${t}` : `${kind === 'error' ? 'PROBLEM' : 'Note'}: ${t}`)); known.forEach(t => console.log(`Known: ${t}`)); say(warn, 'warning'); say(bad, 'error');
console.log(`${bad.length} problems, ${warn.length} notes.`); process.exit(bad.length ? 1 : 0);
