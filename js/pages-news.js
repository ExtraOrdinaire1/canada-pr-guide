// The News page, the short news lists on other pages, and the warning when an official page changed after a person read it.
// tools/update.py writes the data (data-news.js) every morning. Texts come from outside, so everything is escaped here.
const NEWSPAGE = (() => {
  const N = NEWS, KIND = { draw: ['Draw', 'open'], rule: ['Rule or date', 'limited'], space: ['Spaces', 'limited'], page: ['Rules page changed', 'closed'] };
  const changed = id => N.changed[id] || null; // [day the official page changed, address]
  const PAGES = N.pages || {}; // every official page that changed after we read it: address, then [day, where we use it]
  // Our own pages that rely on official pages without being a guide: the words for a sentence, and the address on this site.
  const OWN = {
    'help-pgwp': ['the post-graduation work permit', 'pgwp'], 'help-canwork': ['who may work', 'canwork'], 'help-papers': ['paper dates', 'papers'], 'help-letter': ['the employer letter', 'letter'], 'help-waiting': ['waiting and refusals', 'waiting'],
    'site-points': ['how points are counted', 'calculator'], 'site-paths': ['a route to PR', 'pathways'], 'site-permit': ['work permits', 'permit'], 'site-moving': ['moving between provinces', 'moving'], 'site-aip': ['who the Atlantic provinces pick', 'moving'], 'site-costs': ['federal fees', 'learn-cost'], 'site-questions': ['a common question', 'learn-questions'],
  };
  // The page of ours that explains the subject of an official title.
  const TOPIC = [
    [/Rural Community/i, 'guide-rcip', 'Our guide'], [/Francophone Community/i, 'guide-fcip', 'Our guide'], [/Atlantic Immigration/i, 'guide-aip', 'Our guide'], [/Hong Kong|start-up|caregiver|Parents and Grandparents|Francophone Minority/i, 'pathways', 'Our page on all PR routes'],
    [/post-graduation|PGWP/i, 'pgwp', 'Our graduate permit check'], [/student|study permit|co-op/i, 'students', 'Our student page'], [/Levels Plan|predictable immigration system/i, 'data', 'Our PR numbers'], [/LMIA|Labour Market Impact/i, 'jobs', 'Our job page'], [/\bfees?\b/i, 'learn-cost', 'Our page on costs'],
    [/medical exam/i, 'papers', 'Our page on paper dates'], [/Quebec/i, 'province-qc', 'Our Quebec page'], [/Manitoba/i, 'province-mb', 'Our Manitoba page'], [/Express Entry/i, 'calculator', 'Our points calculator'], [/work permit|temporary workers|offer of employment/i, 'canwork', 'Our page on who may work'],
  ];

  const make = h => {
    const { $, $$, esc, main, P, G, byName, save, ALL, FREE, REPO, state } = h, day = NOW.day, long = NOW.long;
    const where = k => k === 'CA' ? 'Canada' : P[k].name;
    const names = ids => NOW.listOf((ids || []).map(id => { const g = G.get(id); return g ? esc(P[g.prov] && !g.name.includes(P[g.prov].name) ? `${g.name}, ${P[g.prov].name}` : g.name) : ''; }).filter(Boolean));
    const place = x => x.t === 'page' && x.g && x.g.length ? (G.get(x.g[0]) || {}).prov : x.k, prov = x => P[place(x)] ? place(x) : 'CA';
    const say = x => {
      if (x.t !== 'page') return esc(x.x);
      const what = names(x.g) || NOW.listOf((x.h || []).filter(k => OWN[k]).map(k => OWN[k][0])), open = PAGES[x.u] && PAGES[x.u][0] <= x.d;
      return `The official page about ${what} changed. ${open ? 'We have not read the change yet, so check it yourself.' : 'We have read it since.'}`;
    };
    // self: the page this line is on, so that it does not link to itself.
    const see = (x, self) => {
      const id = (x.g || []).find(i => G.get(i)), own = (x.h || []).find(k => OWN[k]), t = x.t !== 'page' && TOPIC.find(r => r[0].test(x.x));
      const [to, name] = id ? [`guide-${id}`, 'Our guide'] : own ? [OWN[own][1], 'Our page'] : t ? [t[1], t[2]] : P[x.k] ? [`province-${x.k.toLowerCase()}`, `Our ${P[x.k].name} page`] : [];
      return to && to !== self ? ` <a href="#${to}">${name}</a>` : '';
    };
    const line = (x, bare, self) => `<li><b>${day(x.d)}</b><span>${bare ? '' : `<span class="tag">${where(prov(x))}</span> `}<span class="tag ${KIND[x.t][1]}">${KIND[x.t][0]}</span> ${say(x)} <a href="${esc(x.u)}">Official page</a>${(x.g || []).some(i => self === `guide-${i}`) ? '' : see(x, self)}</span></li>`;
    const list = (l, bare, self) => `<ul class="when nw">${l.map(x => line(x, bare, self)).join('')}</ul>`;
    const now = N.run, fresh = (x, days) => x.d >= NOW.back(now, days);

    // Short lists for the home page, a province, a program and a result.
    const home = n => list(N.items.filter(x => x.t !== 'draw').slice(0, n - 2).concat(N.items.filter(x => x.t === 'draw').slice(0, 2)).sort((a, b) => b.d.localeCompare(a.d)));
    const forProv = (k, n) => { const l = N.items.filter(x => prov(x) === k && fresh(x, 365)).slice(0, n); return l.length ? `<h2>Latest news</h2>${list(l, 1, `province-${k.toLowerCase()}`)}<p><a href="#news-${k.toLowerCase()}">All news for ${P[k].name}</a></p>` : ''; };
    const forGuide = (id, n) => { const l = N.items.filter(x => (x.g || []).includes(id) && fresh(x, 300)).slice(0, n); return l.length ? `<h2>Latest news for this program</h2>${list(l, 1, `guide-${id}`)}` : ''; };
    const warn = (id, what) => { const c = changed(id); return c ? `<p class="note"><strong>The official page changed after we read it.</strong> We saw the change on ${long(c[0])}, and have not read it yet. ${what || 'This guide'} may be out of date, so read <a href="${esc(c[1])}">the official page</a> first.</p>` : ''; };

    const KINDS = [['', 'Everything'], ['draw', 'Draws'], ['rule', 'Rules and dates'], ['space', 'Spaces'], ['page', 'Changed rules pages']];
    let shown = 30;
    function news(sec) {
      const S = state(), f = S.nw, k0 = sec && sec.toUpperCase(); if (k0 && (P[k0] || k0 === 'CA')) { f.k = k0; f.t = ''; } shown = 30;
      const src = Object.values(N.sources), quiet = src.filter(s => s.bad), flags = Object.entries(PAGES).sort((a, b) => b[1][0].localeCompare(a[1][0]));
      main.innerHTML = `<section style="padding-bottom:22px"><div class="wrap"><h1 tabindex="-1">News and draws</h1><p class="lead" style="margin-top:14px">Read every morning from ${src.length} official pages of Canada and the provinces. Last checked on ${long(now)}.</p>
        ${FREE ? '' : `<p class="note"><strong>This copy does not update by itself.</strong> The public site does, every morning: <a href="${SITE.url}#news">open the latest news</a>.</p>`}
        <div class="fields" style="max-width:420px;grid-template-columns:1fr"><div class="f"><label for="nw-k">Show news for</label><select id="nw-k"><option value="">Canada and every province</option><option value="CA"${f.k === 'CA' ? ' selected' : ''}>Canada (federal)</option>${byName(ALL.filter(k => N.items.some(x => prov(x) === k))).map(k => `<option value="${k}"${f.k === k ? ' selected' : ''}>${P[k].name}</option>`).join('')}</select></div></div>
        <fieldset class="chips" style="margin:18px 0 0"><legend>About</legend>${KINDS.map(([v, t]) => `<button type="button" class="chip" data-nw="${v}" aria-pressed="${f.t === v}">${t}</button>`).join('')}</fieldset></div></section>
        <section style="padding-top:0;border:0"><div class="wrap" id="nw-out" aria-live="polite"></div></section>
        <section id="news-pages"><div class="wrap"><h2>Rules pages that changed after we read them</h2>${flags.length ? `<p>${flags.length === 1 ? 'One page' : `${flags.length} pages`}. Our pages below show a warning until the change has been read and a person has approved what we say about it.</p><table class="stack"><thead><tr><th>Where we use it</th><th>Change seen on</th><th>Page</th></tr></thead><tbody>${flags.map(([u, [d, ids]]) => `<tr><th scope="row">${ids.filter(i => G.get(i) || OWN[i]).map(i => G.get(i) ? `<a href="#guide-${i}">${names([i])}</a>` : `<a href="#${OWN[i][1]}">${OWN[i][0].replace(/^./, c => c.toUpperCase())}</a>`).join('<br>')}</th><td data-l="Seen on">${day(d)}</td><td><a href="${esc(u)}">Official page</a></td></tr>`).join('')}</tbody></table>` : `<p>None. We compare ${N.watched} official pages with the day we read them, and no rule on them has changed.</p>`}</div></section>
        <section><div class="wrap two"><div><h2>What updates by itself</h2><ul><li>This news list</li><li>Express Entry rounds and scores</li><li>Draws and lowest scores of Alberta, British Columbia, Manitoba, Ontario and the Northwest Territories</li><li>Spaces left in Alberta, and if its programs are open</li><li>IRCC, LMIA, Alberta and Saskatchewan waiting times</li><li>The cities where low-wage LMIAs are not processed, and the pay lines</li></ul></div>
          <div><h2>What a person must approve first</h2><p>A program can copy a number. It cannot judge what a new rule means for you, so a rule never changes here by itself. When an official page changes, the guide shows a warning. Changed pages are read regularly and corrections are drafted. They go on the site only after a person has approved them.</p><p><a href="#sources-fix">How we correct mistakes</a></p></div></div></section>
        <section><div class="wrap"><h2>Big changes in 2026</h2><ul class="when">${RULES.changes.map(([d, t]) => `<li><b>${d}</b><span>${t}</span></li>`).join('')}</ul></div></section>
        <section id="news-sources"><div class="wrap"><h2>Where this comes from</h2>${quiet.length ? `<p class="note"><strong>${quiet.length === 1 ? 'One page' : `${quiet.length} pages`} could not be read today.</strong> The numbers from the last good day are still shown.</p>` : ''}<table class="stack"><thead><tr><th>Source</th><th>Place</th><th>Last read</th></tr></thead><tbody>${src.map(s => `<tr><th scope="row"><a href="${esc(s.u)}">${esc(s.name)}</a></th><td data-l="Place">${where(s.k)}</td><td data-l="Last read">${s.ok ? day(s.ok) : 'Not yet'}${s.bad ? `. <strong>No answer since ${day(s.bad)}</strong>` : ''}</td></tr>`).join('')}</tbody></table>
          <p style="margin-top:14px"><strong>Not included:</strong> the official sites of Prince Edward Island and Yukon block programs. Look there yourself: <a href="${P.PE.links[0][1]}">Prince Edward Island</a>, <a href="${P.YT.links[0][1]}">Yukon</a>. Saskatchewan has no news list we can read, so we watch its rules pages instead.</p></div></section>`;
      const draw = () => {
        const l = N.items.filter(x => (!f.k || prov(x) === f.k) && (!f.t || x.t === f.t)), part = l.slice(0, shown); let month = '';
        $('#nw-out').innerHTML = l.length ? `<p class="count">${l.length === 1 ? '1 item' : `${l.length} items`}</p>${part.map(x => { const m = x.d.slice(0, 7), head = m !== month ? `${month ? '</ul>' : ''}<h2 class="mt">${long(x.d).replace(/^\d+ /, '')}</h2><ul class="when nw">` : ''; month = m; return head + line(x, !!f.k); }).join('')}</ul>${l.length > shown ? `<button type="button" class="btn ghost" id="nw-more">Show older news</button>` : ''}` : '<div class="say"><p>No news of this kind in the last months.</p></div>';
      };
      main.onchange = e => { if (e.target.id === 'nw-k') { f.k = e.target.value; shown = 30; draw(); save(); } };
      main.onclick = e => { const b = e.target.closest('[data-nw]'); if (b) { f.t = b.dataset.nw; shown = 30; $$('[data-nw]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); save(); } if (e.target.id === 'nw-more') { shown += 40; draw(); } };
      draw();
    }
    return { news, home, forProv, forGuide, warn };
  };
  // Marks every link on the page that leads to an official page with an unread change: points, costs, permit tips, answers.
  make.any = () => Object.keys(PAGES).length > 0;
  make.stamp = root => {
    for (const a of root.querySelectorAll('a[href^="https:"]:not([data-seen])')) {
      a.dataset.seen = 1; const p = PAGES[a.getAttribute('href').split('#')[0]]; if (!p || a.closest('.nw, .note, #news-pages') || a.hasAttribute('data-plain')) continue; // these places say it in words
      const s = document.createElement('span'); s.className = 'tag limited moved'; s.textContent = `Changed on ${NOW.day(p[0])}, not read yet`;
      const n = a.nextSibling, dot = n && n.nodeType === 3 && n.data.match(/^[.,;:)]+/); // after the full stop, not before it
      if (dot) { n.splitText(dot[0].length); n.after(' ', s); } else a.after(' ', s);
    }
  };
  make.changed = changed; make.blank = () => ({ nw: { k: '', t: '' } }); return make;
})();
