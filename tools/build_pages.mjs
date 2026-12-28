// Makes a plain page for every guide and province in p/, plus sitemap.xml, robots.txt and CHANGELOG.md, all from the same data as the site.
// Search engines and people without JavaScript can read these. Run: node tools/build_pages.mjs   (add --check to only test that they are up to date)
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), need = createRequire(import.meta.url), js = n => need(join(ROOT, 'js', n + '.js'));
const SITE = js('site'), RULES = js('data-rules'), GUIDES = js('data-guides'), LEARN = js('data-learn'), T = js('data-help'), HELP = js('help'), CHECK = js('check'), LOG = js('data-log'), NEWS = js('data-news'), NOW = js('live');
const P = RULES.prov, day = s => CHECK.fmt(CHECK.toDay(s)), cap = t => t[0].toUpperCase() + t.slice(1), esc = s => String(s).replace(/<[^>]+>/g, '').replace(/&(?!\w+;)/g, '&amp;').replace(/"/g, '&quot;');
const safe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// The warning when an official page changed after a person read it.
const moved = id => NEWS.changed[id] ? `<p class="note"><strong>The official page changed after we read it.</strong> We saw the change on ${NOW.long(NEWS.changed[id][0])}, and have not read it yet. Read <a href="${safe(NEWS.changed[id][1])}">the official page</a> first.</p>` : '';
const low = t => /^(TEER|PEI|PGWP|NB|NS|BC|MB|SK|AB|CLB|French|English|Alberta|Manitoba|Saskatchewan|Nova|New|British|Ontario|Quebec|International|NWT|Canada|Express|Atlantic|PR)/.test(t) ? t : t[0].toLowerCase() + t.slice(1);
const STATUS = { open: 'Open', limited: 'Limited', soon: 'Opens soon', full: `${NOW.ab.year} spaces used`, paused: 'Paused', closed: 'Closed' };
const where = g => g.prov === 'CA' ? 'Federal' : g.prov === 'ATL' ? 'Atlantic Canada' : g.prov === 'RUR' ? 'Chosen communities' : P[g.prov].name, official = g => !(P[g.prov] && P[g.prov].src !== 'official');
const level = t => !t.length ? '' : t.length === 6 ? 'TEER 0–5' : t.length === 1 ? `TEER ${t[0]}` : `TEER ${t[0]}–${t.at(-1)}`;
// Links inside the data point at the app. Guides and provinces have a plain page of their own.
const links = h => h.replace(/href="#(guide|province)-([a-z0-9-]+)"/g, 'href="$1-$2.html"').replace(/href="#(?!main")/g, 'href="../index.html#');
const ul = (l, n) => l && l.length ? `<${n ? 'ol class="steps"' : 'ul'}>${l.map(x => `<li>${x}${/[.!?]$|<\/p>$/.test(x) ? '' : '.'}</li>`).join('')}</${n ? 'ol' : 'ul'}>` : '';
const list = l => `<ul>${l.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul>`;

function page(file, title, about, crumbs, body, app) {
  const url = SITE.url + 'p/' + file, full = `${title} | Canada PR by province`, t = full.length > 74 ? `${title.replace(': rules and steps', '')} | Canada PR` : full;
  return [`p/${file}`, links(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(t)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(about)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(about)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Overpass:wght@700;800;900&amp;family=Source+Sans+3:wght@400;600;700&amp;display=swap">
<link rel="stylesheet" href="../css/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap top-in"><a class="brand" href="../index.html"><span>Canada PR by province</span></a><nav aria-label="Main"><ul id="nav"><li><a href="../index.html#start">Start here</a></li><li><a href="../index.html#jobs">Jobs</a></li><li><a href="index.html">Programs</a></li><li><a href="../index.html#students">Students</a></li><li><a href="../index.html#help">Help</a></li></ul></nav></div></header>
<main id="main" class="plain"><div class="wrap narrow">
<p class="crumbs">${crumbs.map(([n, u]) => `<a href="${u}">${n}</a>`).join(', ')}</p>
${body}
${app ? `<p><a class="btn" href="../index.html#${app[0]}">${app[1]}</a></p>` : ''}
</div></main>
<footer class="foot"><div class="wrap"><p><strong>Information, not legal advice.</strong> This is not a government website. Rules were read on ${RULES.checked} and can change without notice. Before you apply or pay anyone, confirm on the official page or with a licensed consultant (RCIC) or lawyer.</p><p><a href="../index.html#sources">Sources and limits</a>, <a href="../index.html#report-${file.replace('.html', '')}">report a mistake on this page</a>.</p></div></footer>
</body>
</html>
`)];
}

const out = [], HOME = ['Canada PR by province', '../index.html'], ALLP = ['All programs', 'index.html'];
const dates = g => `${official(g) ? `<p>We read these rules on <a href="${g.links[0][1]}">the official page</a> on ${day(g.read)}. ${g.printed ? `The page was last updated on ${day(g.printed)}.` : 'The page does not say when it was last updated.'}</p>` : `<p>We read these rules on consultant and news pages on ${day(g.read)}. Confirm them on the official page below.</p>`}${g.since.length ? `<h3>When the rules started</h3><ul>${g.since.map(([d, t, u]) => `<li><strong>${day(d)}:</strong> ${low(t)}. <a href="${u}">Source</a></li>`).join('')}</ul>` : ''}`;

for (const g of GUIDES.list) {
  const k = P[g.prov] ? g.prov : '', off = ['closed', 'paused'].includes(g.status), name = k && !g.name.includes(P[k].name) ? `${g.name}, ${P[k].name}` : g.name;
  const docs = off ? [] : g.id === 'spouse' ? [...g.docs, ...GUIDES.papers.filter(x => !/^(Language|Diplomas)/.test(x))] : [...g.docs, ...(g.teer.length ? GUIDES.work.slice(g.prov === 'CA' ? 1 : 0) : []), ...GUIDES.papers];
  const after = off ? '' : g.after === 'both' ? `<h2>After the nomination, with an Express Entry profile</h2>${ul(GUIDES.after.ee, 1)}<h2>After the nomination, without one</h2>${ul(GUIDES.after.base, 1)}` : GUIDES.after[g.after].length ? `<h2>${g.prov === 'QC' ? 'After Quebec selects you' : k ? 'After the nomination' : g.after === 'pool' ? 'When you are invited' : 'At the federal stage'}</h2>${ul(GUIDES.after[g.after], 1)}` : '';
  const facts = [['Status', STATUS[g.status]], ['Job level', level(g.teer)], ['Job offer', g.teer.length ? g.offer === 'job' ? 'Needed' : 'Not needed' : ''], ['Fee', g.fee], ['Time to decide', g.prov === 'CA' ? '' : g.time]].filter(x => x[1]);
  out.push(page(`guide-${g.id}.html`, `${name}: rules and steps`, `${g.short}. ${STATUS[g.status]} on ${day(g.read)}. What you need, papers, steps, fee and the official page.`, [HOME, ALLP, ...(k ? [[P[k].name, `province-${k.toLowerCase()}.html`]] : [])],
    `<h1>${g.name}</h1><p class="lead">${where(g)}. For ${low(g.who)}. ${g.short}.</p><dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>${moved(g.id)}${off ? `<p class="note"><strong>You cannot apply now.</strong> ${g.need[0]}.</p>` : ''}${official(g) ? '' : `<p class="note"><strong>Not confirmed on the official site.</strong> It blocks automated reading, so these rules come from consultant and news pages.</p>`}${g.note ? `<p class="note">${g.note}</p>` : ''}
${off ? `<h2>What to do instead</h2>${ul(g.steps, 1)}` : `<h2>What you need</h2>${ul(g.need)}<h2>Papers to collect</h2>${ul(docs)}<h2>What to do</h2>${ul(g.steps, 1)}${after}`}
<h2>Where this comes from</h2>${dates(g)}<h3>Official pages</h3>${list(g.links)}`, [`guide-${g.id}`, CHECK.has(g.id) ? 'Compare it with my answers' : 'Open the guide with tick boxes']));
}

for (const [k, p] of Object.entries(P)) {
  const l = GUIDES.of(k), own = k === 'NU' ? [] : l;
  out.push(page(`province-${k.toLowerCase()}.html`, `${p.name}: PR programs, rules and dates`, `${p.verdict} Every ${p.name} program with its rules, status, fee and official page.`, [HOME, ALLP],
    `<h1>${p.name}</h1><p class="lead">${p.prog}. ${p.verdict}</p>${p.src !== 'official' ? `<p class="note"><strong>Check these rules at the source.</strong> ${p.name}’s official site blocks automated reading, so this page relies on immigration news and consultant pages.</p>` : ''}
<dl class="facts">${Object.entries(p.facts).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
${own.length ? `<h2>Programs</h2><ul>${own.map(g => `<li><a href="guide-${g.id}.html">${g.name}</a> (${low(STATUS[g.status])}): ${low(g.short)}.</li>`).join('')}</ul>` : ''}
<h2>Who does well here</h2>${ul(p.best)}<h2>Watch out for</h2>${ul(p.watch)}<h2>If you studied here</h2><p>${p.own}</p><h2>If you studied in another province</h2><p>${p.other}</p><h2>Step by step</h2>${ul(p.steps, 1)}<h2>${p.src !== 'official' ? 'Official pages to confirm on' : 'Official pages'}</h2>${list(p.links)}`, [`province-${k.toLowerCase()}`, 'Open the full report']));
}

const src = l => l.length ? `<p class="small">${l.map(([t, u]) => `<a href="${u}">${t}</a>`).join(', ')}</p>` : '', SAY = { yes: 'Yes', limit: 'With limits', no: 'No' };
out.push(page('can-i-work.html', 'Can I work in Canada right now?', 'Short answers for students, graduates, workers and PR applicants: hours, breaks, changing employers, and working while you wait. Each with its IRCC page.', [HOME], `<h1>Can I work in Canada right now?</h1><p class="lead">Short answers from IRCC’s own pages, read on 27 December 2026.</p>${moved('help-canwork')}${Object.entries(T.who).map(([w, t]) => `<h2>${t}</h2>${T.work.filter(x => x[0] === w).map(([, q, v, a, more, show, s]) => `<h3>${q}</h3><p><strong>${SAY[v]}.</strong> ${a}</p>${ul(more)}${show.length ? `<p>What to show an employer:</p>${ul(show)}` : ''}${src(s)}`).join('')}`).join('')}`, ['canwork', 'Open the short version']));
out.push(page('questions.html', 'Common questions about PR in Canada', 'Plain answers about moving between provinces, the Atlantic program, work permits, points, fees and job offers for permanent residence.', [HOME], `<h1>Common questions</h1>${LEARN.faq.map(([q, a, l]) => `<h2>${q}</h2><p>${a}</p>${l ? src([l]) : ''}`).join('')}`, ['learn-questions', 'Open them in the guide']));
out.push(page('papers.html', 'When do PR papers run out?', 'How long a language test, ECA, medical exam, police certificate, invitation and nomination stay good for a Canadian PR application.', [HOME], `<h1>When do PR papers run out?</h1><p class="lead">An old paper is a common reason for a returned application.</p>${Object.values(HELP.PAPER).map(p => `<h2>${p.n}</h2><p>${p.rule} <a href="${p.src}">IRCC</a></p>`).join('')}`, ['papers', 'Check my own dates']));
const st = l => l.map(([s, m, d]) => `<h3>${s}</h3><p>${m} ${d}</p>`).join('');
out.push(page('application-status.html', 'What an IRCC application status means', 'Received, in progress, not started, waiting on you, closed: what each status means, what to do, and what to do after a return or a refusal.', [HOME], `<h1>What an IRCC application status means</h1>${moved('help-waiting')}<h2>The whole application</h2>${st(T.status.top)}<h2>One part of it</h2>${st(T.status.part)}<p class="small"><a href="${T.status.src}">IRCC on each status</a></p><h2>After you send a PR application</h2>${ul(T.steps.map(([t, x]) => `<strong>${t}.</strong> ${x}`), 1)}<h2>Returned or refused</h2>${T.ends.map(([t, m, l, s]) => `<h3>${t}</h3><p>${m}</p>${ul(l)}${src(s)}`).join('')}`, ['waiting', 'See how many people are ahead of me']));

const KIND = { draw: 'Draw', rule: 'Rule or date', space: 'Spaces', page: 'Rules page changed' }, place = x => x.k === 'CA' ? 'Canada' : P[x.k].name, words = x => x.t !== 'page' ? safe(x.x) : `The official page about ${(x.g || []).map(id => GUIDES.get(id)).filter(Boolean).map(g => g.name).join(', ') || 'a Help answer'} changed.`;
out.push(page('news.html', 'Immigration news and draws in Canada', `Draws, lowest scores, rule changes and yearly spaces from official pages of Canada and the provinces, read every morning. Last checked on ${NOW.long(NEWS.run)}.`, [HOME], `<h1>Immigration news and draws in Canada</h1><p class="lead">From ${Object.keys(NEWS.sources).length} official pages. Last checked on ${NOW.long(NEWS.run)}.</p><ul class="when">${NEWS.items.slice(0, 60).map(x => `<li><b>${NOW.day(x.d)}</b><span><strong>${place(x)}. ${KIND[x.t]}.</strong> ${words(x)} <a href="${safe(x.u)}">Official page</a></span></li>`).join('')}</ul>`, ['news', 'See all news, by province']));

const groups = [...Object.keys(P).sort((a, b) => P[a].name.localeCompare(P[b].name)).map(k => [k, P[k].name, GUIDES.list.filter(g => g.prov === k)]), ['', 'Atlantic and community programs', GUIDES.list.filter(g => ['ATL', 'RUR'].includes(g.prov))], ['', 'Federal programs', GUIDES.list.filter(g => g.prov === 'CA')]];
out.push(page('index.html', 'All PR programs in Canada, by province', `${GUIDES.list.length} guides to provincial nominee, Atlantic, rural and federal PR programs, with rules, papers, steps and official pages.`, [HOME], `<h1>All PR programs in Canada, by province</h1><p class="lead">${GUIDES.list.length} guides with rules, papers, steps and the official page. Read on ${RULES.checked}.</p><p>More: <a href="can-i-work.html">Can I work right now?</a>, <a href="papers.html">when papers run out</a>, <a href="application-status.html">what my status means</a>, <a href="questions.html">common questions</a>, <a href="news.html">news and draws</a>.</p>${groups.map(([k, t, l]) => `<h2>${k ? `<a href="province-${k.toLowerCase()}.html">${t}</a>` : t}</h2>${l.length ? `<ul>${l.map(g => `<li><a href="guide-${g.id}.html">${g.name}</a> (${low(STATUS[g.status])})</li>`).join('')}</ul>` : '<p>No nominee program.</p>'}`).join('')}`, ['start', 'Check which ones fit me']));

const urls = [[SITE.url, NEWS.run], ...out.map(([f]) => [SITE.url + f, f === 'p/news.html' ? NEWS.run : LOG[0].date])];
out.push(['sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`]);
out.push(['robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE.url}sitemap.xml\n`]);
out.push(['CHANGELOG.md', `# Changes\n\nMade from \`js/data-log.js\` by \`tools/build_pages.mjs\`. “Scores” marks changes that can alter a result.\n\n${LOG.map(l => `## ${l.date}: ${l.title}${l.score ? ' (scores)' : ''}\n\n${l.items.map(t => `- ${t.replace(/<[^>]+>/g, '')}`).join('\n')}\n`).join('\n')}`]);

const check = process.argv.includes('--check'), stale = [], made = new Set(out.map(x => x[0])), old = existsSync(join(ROOT, 'p')) ? readdirSync(join(ROOT, 'p')).map(f => 'p/' + f).filter(f => !made.has(f)) : [];
for (const [f, t] of out) { const at = join(ROOT, f), same = existsSync(at) && readFileSync(at, 'utf8').replace(/\r\n/g, '\n') === t; if (same) continue; stale.push(f); if (!check) { mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, t); } }
if (!check) old.forEach(f => rmSync(join(ROOT, f)));
if (check && (stale.length || old.length)) { console.error(`Out of date: ${[...stale, ...old].slice(0, 8).join(', ')}${stale.length + old.length > 8 ? ` and ${stale.length + old.length - 8} more` : ''}. Run node tools/build_pages.mjs`); process.exit(1); }
console.log(check ? `${out.length} files are up to date.` : `${out.length} files, ${stale.length} changed.`);
