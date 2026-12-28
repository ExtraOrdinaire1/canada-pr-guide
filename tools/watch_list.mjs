// Prints every official rule page behind the site, for tools/watch.py: guides, rule checker, Help pages, points, costs, permit tips and answers.
// Each line of the list: address, the guides and pages that use it, the day a person last read it, and (drop) words of lines that change all the time.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const need = createRequire(import.meta.url), ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), js = n => need(join(ROOT, 'js', n + '.js'));
const RULES = js('data-rules'), GUIDES = js('data-guides'), CHECK = js('check'), T = js('data-help'), HELP = js('help'), LEARN = js('data-learn'), out = new Map();
// Lists of rounds and news change all the time and have their own readers in tools/sources.py. Home pages say nothing about one rule.
const skip = u => { const { pathname, host } = new URL(u); return pathname === '/' || /\/draws\/|processing-information|invitation|aaip-updates|program-updates|\/news|processing-times|web-form|check-processing|\/20\d\d\/\d\d\//.test(pathname) || !/(\.ca|^immigratemanitoba\.com|^liveinnovascotia\.com)$/.test(host) || /princeedwardisland|yukon\.ca|college-ic|wildmountain|chkimm|moving2canada|cicnews/.test(host); };
const add = (u, id, read) => { if (!/^https:/.test(u)) return; const url = u.split('#')[0]; if (skip(url)) return; const e = out.get(url) || { url, ids: [], read }; if (!e.ids.includes(id)) e.ids.push(id); if (read < e.read) e.read = read; out.set(url, e); };
const official = g => !(RULES.prov[g.prov] && RULES.prov[g.prov].src !== 'official');
for (const g of GUIDES.list) if (official(g)) g.links.forEach(l => add(l[1], g.id, g.read));
for (const b of CHECK.BOOK) { const g = GUIDES.get(b.id); if (b.off && g) add(b.src, b.id, g.read); }
const H = '2026-12-27', deep = (o, id, read = HELP.read || H) => { if (typeof o === 'string') add(o, id, read); else if (o && typeof o === 'object') Object.values(o).forEach(x => deep(x, id, read)); };
T.work.forEach(w => deep(w[6], 'help-canwork')); T.ends.forEach(e => deep(e[3], 'help-waiting')); deep(T.letterSrc, 'help-letter'); deep(T.status.src, 'help-waiting'); Object.values(HELP.PAPER).forEach(p => deep(p.src, 'help-papers'));
['eligibility.html', 'eligibility/field-of-study.html', 'get-documents.html', 'apply.html', 'about.html'].forEach(p => add(HELP.src.PG + p, 'help-pgwp', HELP.read || H));
// Other parts of the site. 'site-…' says where a change matters; the link itself is marked on every page that shows it.
const IM = 'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/';
const own = {
  'site-points': [...Object.values(RULES.grids).map(g => g[1]), IM + 'check-score/high-wage.html', IM + 'rounds-invitations/category-based-selection.html', ...RULES.prov.AB.links.map(l => l[1]).filter(u => /points-grid/.test(u))],
  'site-paths': RULES.paths.map(p => p[6]), 'site-permit': [LEARN.keep.map(k => k[3]), LEARN.left.filter(l => l[3]).map(l => l[2])], 'site-moving': LEARN.moving.filter(m => m.official).map(m => m.src), 'site-aip': LEARN.aipPicks.filter(a => a[3]).map(a => a[2]),
  'site-costs': 'https://ircc.canada.ca/english/information/fees/fees.asp', 'site-questions': LEARN.faq.map(f => f[2]),
};
for (const [id, l] of Object.entries(own)) deep(l, id, RULES.read);
const DROP = { 'https://www.immigratenwt.ca/expression-interest': 'draw|invitation|range of|scheduled' };
for (const [u, words] of Object.entries(DROP)) if (out.has(u)) out.get(u).drop = words;
process.stdout.write(JSON.stringify([...out.values()]));
