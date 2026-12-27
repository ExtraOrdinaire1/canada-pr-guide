// Page code: views, forms and charts. Scoring lives in calc.js, rules in data-rules.js, statistics in data-ircc.js.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n0 = x => Math.round(x).toLocaleString('en-CA'), n1 = x => x.toLocaleString('en-CA', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const P = RULES.prov, C = CALC, ALL = Object.keys(P);
  const KEY = 'canada-pr-guide';
  const main = $('#main');
  const fresh = () => ({ preset: 'all', weights: { ...C.PRESETS.all[1] }, profile: { ...C.DEFAULT }, edited: false, asIf: false, student: { prov: 'ON', level: 'two', field: 'office', clb: '7', fr: false }, kind: 'All', q: '', g: { prov: '', teer: '', offer: '', q: '' }, done: {}, find: { q: '', teer: 2, noc: '', sit: 'pgwp', study: 'ON', exp: '1', clb: '7', fr: false, wage: '' }, w: { where: '', prov: '', study: '', noc: '', teer: '', jobText: '', exp: '', age: '', clb: '', fr: '0', move: '', tie: '' }, wAt: 0, plan: '', ee: {}, fam: { a: 1, k: 0, eca: false }, lp: 'NB', cp: ['NB', 'AB', 'ON'], px: '', mv: { p: 'pgwp', j: 'hi' } });
  let S = fresh();

  const STATUS = { open: 'Open', limited: 'Limited', soon: 'Opens soon', full: '2026 spaces used', paused: 'Paused', closed: 'Closed', info: 'Not a program' };
  const tag = s => `<span class="tag ${s}">${STATUS[s]}</span>`;
  const provName = k => k === 'CA' ? 'Federal' : k === 'ATL' ? 'Atlantic Canada' : k === 'RUR' ? 'Chosen communities' : P[k].name;
  const provLink = k => P[k] ? `<a href="#province-${k.toLowerCase()}">${P[k].name}</a>` : provName(k);
  const third = k => P[k].src !== 'official';
  const weights = () => S.preset === 'own' ? S.weights : C.PRESETS[S.preset][1];
  const order = w => C.rank(w || weights());
  const PRESET_NOTE = {
    all: 'Best overall for a worker or graduate who can move.', stay: 'For students who will work where they studied.', move: 'For graduates of one province who will move to another.',
    semi: 'For jobs such as retail sales, food counter work, cleaning and general labour.', nojob: 'For people with no Canadian job yet.', own: 'Your own weights.',
  };

  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be blocked */ } }

  // ---------- Shared pieces ----------
  const chips = (name, items, now, label) => `<fieldset class="chips" id="${name}"><legend>${label}</legend>${items.map(([v, t]) => `<button type="button" class="chip" data-${name}="${v}" aria-pressed="${v === now}">${t}</button>`).join('')}</fieldset>`;
  const meter = (v, max, cut) => `<div class="meter" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i>${cut ? `<u style="left:${cut / max * 100}%"></u>` : ''}</div>`;

  function tileMap(list, none) {
    const at = { YT: [1, 1], NT: [1, 2], NU: [1, 3], BC: [2, 1], AB: [2, 2], SK: [2, 3], MB: [2, 4], ON: [2, 5], QC: [2, 6], NL: [2, 7], NB: [3, 6], PE: [3, 7], NS: [4, 7] };
    const pos = Object.fromEntries(list.map((r, i) => [r.k, i + 1]));
    return Object.entries(at).map(([k, [r, c]]) => {
      const n = pos[k], t = !n ? 0 : n <= 4 ? 1 : n <= 8 ? 2 : 3;
      return `<a class="tile t${t}" style="grid-area:${r}/${c}" href="#province-${k.toLowerCase()}" aria-label="${P[k].name}, ${n ? 'ranked ' + n : (none || 'No nominee program').toLowerCase()}"><b>${n || '–'}</b><span>${k}</span></a>`;
    }).join('') + '<li-list></li-list>';
  }
  const mapHtml = (list, none) => tileMap(list, none).replace('<li-list></li-list>', `<ul class="key"><li><i class="t1"></i>Ranked 1 to 4</li><li><i class="t2"></i>5 to 8</li><li><i class="t3"></i>9 to 11</li><li><i class="t0"></i>${none || 'No nominee program'}</li></ul>`);

  const rankRows = list => list.map((r, i) => {
    const p = P[r.k], s = C.stats[r.k];
    return `<li><a class="rk" href="#province-${r.k.toLowerCase()}"><b>${i + 1}</b><div><h3>${p.name}</h3><p>${p.verdict}</p><p class="stat num">${n0(s.avg)} landings a year, ${n1(s.per1k)} per 1,000 residents</p></div><div class="rk-score"><div><span>Score</span><strong class="num">${Math.round(r.score)} of 100</strong></div>${meter(r.score, 100)}</div></a></li>`;
  }).join('');

  // ---------- Home ----------
  function home() {
    const base = C.rank(C.PRESETS.all[1]), top = base.slice(0, 3).map(r => P[r.k].name);
    main.innerHTML = `${planBanner()}
    <div class="hero"><div class="wrap hero-in">
      <div><h1 tabindex="-1">Find your best province for permanent residence</h1>
        <p class="lead" style="margin-top:16px">Answer a few simple questions and get one clear plan: which program, what to do first, how long it takes and what it costs.</p>
        <div class="btns"><a class="btn" href="#start">Get my plan</a><a class="btn ghost" href="#teer">Search by job</a></div></div>
      <nav class="map" id="map" aria-label="Provinces by rank">${mapHtml(order())}</nav>
    </div></div>
    <section><div class="wrap"><h2>What do you want to do?</h2><ul class="start">
      <li><a href="#start"><h3>I don’t know where to begin</h3><p>Answer up to 9 short questions and get a plan made for you.</p></a></li>
      <li><a href="#permit"><h3>My work permit is ending</h3><p>Enter the date and see which programs still work in time, with real dates.</p></a></li>
      <li><a href="#learn"><h3>I want to understand how PR works</h3><p>The whole process in plain words, with times, costs and common questions.</p></a></li>
      <li><a href="#teer"><h3>I know my job</h3><p>Type it in and see every province ranked for that job.</p></a></li>
      <li><a href="#students"><h3>I study or studied in Canada</h3><p>See if it is easier to stay in your province or move.</p></a></li>
      <li><a href="#pnp"><h3>I picked a program and want the steps</h3><p>Open its guide and tick off each step as you go.</p></a></li>
      <li><a href="#calculator"><h3>I want my exact score</h3><p>Express Entry and six provinces, from one form.</p></a></li>
      <li><a href="#moving"><h3>I want to move to another province</h3><p>See where the work you have already done counts, and where you must start again.</p></a></li>
    </ul></div></section>
    <section id="ranking"><div class="wrap">
      <h2>Provinces ranked</h2>
      <p>${top[0]}, ${top[1]} and ${top[2]} lead overall. The order changes with your situation, so pick the one closest to yours.</p>
      ${chips('preset', Object.entries(C.PRESETS).map(([k, v]) => [k, v[0]]).concat(S.preset === 'own' ? [['own', 'My weights']] : []), S.preset, 'Rank for')}
      <p class="mute" id="preset-note">${PRESET_NOTE[S.preset]}</p>
      <ol class="ranks" id="ranks">${rankRows(order())}</ol>
      <p class="small" style="margin-top:16px">Quebec and Nunavut have no nominee program, so they are not ranked. ${provLink('QC')} runs its own system. Landings are people who became permanent residents through a nominee program or the Atlantic program, 2023 to 2025.</p>
      <details id="own"><summary>Set your own weights</summary><p>Move a slider to say how much each measure matters to you.</p><div class="sliders">${Object.entries(C.MEASURES).map(([k, [t, d]]) => `<div><label for="w-${k}"><span>${t}</span><span class="num" id="wv-${k}">${weights()[k] || 0}</span></label><input type="range" id="w-${k}" data-w="${k}" min="0" max="100" step="5" value="${weights()[k] || 0}"><small>${d}</small></div>`).join('')}</div></details>
      <details><summary>How the ranking works</summary><p>Each province gets 0 to 100 on every measure, then the measures are averaged with the weights above. Three measures come from government statistics: spaces, spaces per resident, and graduates who got PR. The other four are this guide’s own reading of the rules, scored 0 to 10. You can see each score and its reason below.</p><p>Overall weights: spaces 25, spaces per resident 25, rules for graduates of other provinces 15, rules for TEER 4–5 workers 15, rules for its own graduates 10, no job offer 10.</p>
      <div class="scroll"><table><caption>Rules scores out of 10, with reasons</caption><thead><tr><th>Province</th><th>Own graduates</th><th>Other graduates</th><th>TEER 4–5 workers</th><th>No job offer</th></tr></thead><tbody>${base.map(r => `<tr><th>${P[r.k].name}</th>${['in', 'out', 'semi', 'nojob'].map(m => `<td style="min-width:170px"><strong>${P[r.k].rules[m][0]}</strong> ${P[r.k].rules[m][1]}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
    </div></section>
    <section><div class="wrap two">
      <div><h2>Dates coming up</h2><ul class="when">${RULES.dates.map(([d, t]) => `<li><b>${d}</b><span>${t}</span></li>`).join('')}</ul></div>
      <div><h2>What changed in 2026</h2><ul class="when">${RULES.changes.map(([d, t]) => `<li><b>${d}</b><span>${t}</span></li>`).join('')}</ul></div>
    </div></section>`;
    main.onclick = e => {
      const b = e.target.closest('[data-preset]'); if (!b) return;
      S.preset = b.dataset.preset; refresh(true);
    };
    main.oninput = e => {
      const w = e.target.dataset.w; if (!w) return;
      if (S.preset !== 'own') { S.weights = { ...Object.fromEntries(Object.keys(C.MEASURES).map(k => [k, 0])), ...weights() }; S.preset = 'own'; }
      S.weights[w] = Number(e.target.value); $('#wv-' + w).textContent = e.target.value; refresh(false);
    };
    function refresh(sync) {
      $$('[data-preset]').forEach(b => b.setAttribute('aria-pressed', b.dataset.preset === S.preset));
      $('#preset-note').textContent = PRESET_NOTE[S.preset];
      const l = order(); $('#ranks').innerHTML = rankRows(l); $('#map').innerHTML = mapHtml(l);
      if (sync) for (const k of Object.keys(C.MEASURES)) { $('#w-' + k).value = weights()[k] || 0; $('#wv-' + k).textContent = weights()[k] || 0; }
      save();
    }
  }

  const streamsOf = k => k === 'NU' ? P.NU.streams.map(s => ['', ...s, 'TEER 0–3']) : GUIDES.of(k).map(g => [g.id, g.name, g.who, g.short, g.status, lv(g)]);

  // ---------- Province report ----------
  function province(k) {
    const p = P[k], s = C.stats[k], d = IRCC.prov[k], isR = !p.noPnp;
    const pos = Object.entries(C.PRESETS).map(([id, [t, w]]) => [t, C.rank(w).findIndex(r => r.k === k) + 1]);
    const list = C.rank(C.PRESETS.all[1]).map(r => r.k), i = list.indexOf(k);
    const g = C.grids[k] && C.grids[k](S.profile);
    const facts = { ...p.facts };
    if (isR) {
      facts['Landings a year, 2023–2025'] = `${n0(s.avg)} (${n1(s.per1k)} per 1,000 residents)`;
      facts['Landings since 2015'] = n0(s.total);
      if (s.trend !== null) facts['PNP landings, Jan–Oct 2026'] = `${n0(s.y26)}, ${s.trend >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(s.trend * 100))}% on the same months of 2025`;
      facts['Graduates who got PR'] = s.yield === null ? 'Too few students to compare' : `${n0(s.gradPr)} a year, ${n1(s.yield)} per 100 students`;
    }
    main.innerHTML = `
    <div class="phead"><div class="wrap"><a class="back" href="#home">All provinces</a><h1 tabindex="-1">${p.name}</h1><p class="prog">${p.prog}</p><p class="lead">${p.verdict}</p>
      ${isR ? `<ul class="pos">${pos.map(([t, n]) => `<li><b>${n}<span style="font-size:17px"> of 11</span></b>${t}</li>`).join('')}</ul>` : ''}</div></div>
    <section><div class="wrap">
      ${third(k) ? `<p class="note"><strong>Check these rules at the source.</strong> ${p.name}’s official site blocks automated reading, so this page relies on immigration news and consultant pages. The landing numbers are official IRCC data.</p>` : ''}
      <h2>Key numbers</h2><dl class="facts">${Object.entries(facts).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div></section>
    <section><div class="wrap"><h2>${isR ? 'New permanent residents by program' : 'New economic permanent residents'}, 2015 to 2026</h2><div id="c-prov"></div></div></section>
    <section><div class="wrap two"><div><h2>Who does well here</h2><ul>${p.best.map(x => `<li>${x}</li>`).join('')}</ul></div><div><h2>Watch out for</h2><ul>${p.watch.map(x => `<li>${x}</li>`).join('')}</ul></div></div></section>
    <section><div class="wrap"><h2>Every program</h2><p>Open a program for its checklist and step-by-step guide.</p><table class="stack"><thead><tr><th>Program</th><th>For</th><th>Main rules</th><th>Level</th><th>Status</th></tr></thead><tbody>${streamsOf(k).map(([id, a, b, c, st, lv]) => `<tr><th scope="row">${guideLink(id, a)}</th><td data-l="For">${b}</td><td data-l="Rules">${c}</td><td data-l="Level" style="white-space:nowrap">${lv}</td><td>${tag(st)}</td></tr>`).join('')}</tbody></table></div></section>
    <section><div class="wrap two"><div><h2>If you studied here</h2><p>${p.own}</p></div><div><h2>If you studied in another province</h2><p>${p.other}</p></div></div></section>
    <section><div class="wrap two"><div><h2>Step by step</h2><ol class="steps">${p.steps.map(x => `<li>${x}</li>`).join('')}</ol></div><div>
      ${g ? `<h2>Your score here</h2><p>${S.edited ? 'With the profile you entered' : 'With the example profile'} in the calculator:</p>${scoreBar(p.name, g, k)}<p style="margin-top:14px"><a href="#calculator">${S.edited ? 'Change your profile' : 'Enter your own details'}</a></p>` : isR ? `<h2>No public points grid</h2><p>${p.name} does not publish a cut-off score. It picks people by job, sector and local ties.</p><p><a href="#calculator">Check your Express Entry score</a></p>` : ''}
      <h3 style="margin-top:22px">${third(k) ? 'Official pages to confirm on' : 'Official pages'}</h3><ul>${p.links.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul></div></div></section>
    ${isR ? `<section><div class="wrap pager">${i > 0 ? `<a href="#province-${list[i - 1].toLowerCase()}">Ranked ${i}: ${P[list[i - 1]].name}</a>` : '<span></span>'}${i < 10 ? `<a href="#province-${list[i + 1].toLowerCase()}">Ranked ${i + 2}: ${P[list[i + 1]].name}</a>` : ''}</div></section>` : ''}`;
    stacked($('#c-prov'), IRCC.years, p.noPnp ? [['All economic programs', d.econ, 'c1']] : [['Provincial nominee', d.pnp, 'c1'], ['Atlantic program', d.aip, 'c2'], ['Canadian Experience Class', d.cec, 'c3'], ['Federal Skilled Worker', d.fsw, 'c4']].filter(x => x[1].some(v => v)));
  }

  function scoreBar(name, g, id) {
    const gap = g.cut ? g.total - g.cut : null;
    const say = id === 'BC' && g.wageRoute ? `Below the points line, but your wage meets the $47 an hour route.` : gap === null || !g.cut ? `No cut-off to compare: ${g.label || 'no recent round'}.` : gap >= 0 ? `${gap ? gap + ' above' : 'Exactly at'} ${g.cut} (${g.label}).` : `${-gap} below ${g.cut} (${g.label}).`;
    return `<div class="sc"><div class="sc-h"><strong>${name}</strong><b>${n0(g.total)} of ${n0(g.max)}</b></div>${meter(g.total, g.max, g.cut)}<p class="small">${say}</p>${g.parts ? `<details><summary>Points breakdown</summary>${breakdown(g.parts)}</details>` : ''}</div>`;
  }
  const breakdown = parts => `<table class="br"><tbody>${Object.entries(parts).map(([a, b]) => `<tr><td>${a[0].toUpperCase() + a.slice(1)}</td><td class="n">${b}</td></tr>`).join('')}</tbody></table>`;

  // ---------- Students ----------
  const SEL = { 1: 'Regular selection', 2: 'Competitive', 3: 'High cut-off or low priority' };
  const wait = m => m <= 0 ? 'No minimum work time' : m === 1 ? '1 month of work' : `${m} months of work`;
  function routeHtml(x) {
    const pj = x.proj && x.proj.cut ? `About ${n0(x.proj.value)} points ${x.proj.months ? `after ${x.proj.months} months` : 'when you start the job'}, against a cut-off of ${x.proj.cut}. ` : '';
    return `<div class="route"><h4>${guideLink(x.id, x.name)}</h4><div class="meta"><span><b>${wait(x.wait)}</b> first</span><span>${x.proj && x.proj.cut ? `Likely score ${x.proj.value >= x.proj.cut ? 'above' : 'below'} the cut-off` : SEL[x.sel]}</span><span>${provLink(x.prov)}</span></div><ul>${x.miss.map(m => `<li>${m.replace(/ \(you have [^)]*\)/g, '')}</li>`).join('')}</ul>${pj || x.note ? `<p>${pj}${x.note}</p>` : ''}</div>`;
  }
  function students() {
    const st = S.student, sel = (id, label, opts, v) => `<div class="f"><label for="st-${id}">${label}</label><select id="st-${id}" data-st="${id}">${opts.map(([a, b]) => `<option value="${a}"${a === v ? ' selected' : ''}>${b}</option>`).join('')}</select></div>`;
    const sorted = ALL.slice().sort((a, b) => P[a].name.localeCompare(P[b].name));
    main.innerHTML = `
    <section><div class="wrap"><h1 tabindex="-1">Your easiest route after you graduate</h1>
      <p class="lead" style="margin-top:14px">Choose where you study and the job you plan to do. Routes are sorted from least to most effort, for staying and for moving.</p>
      <div class="fields" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));margin-top:24px">
        ${sel('prov', 'I study in', sorted.filter(k => k !== 'NU').map(k => [k, P[k].name]), st.prov)}
        ${sel('level', 'My program', Object.entries(C.LEVELS).map(([k, v]) => [k, v[0]]), st.level)}
        ${sel('field', 'Job I will look for', Object.entries(C.FIELDS).map(([k, v]) => [k, v[0]]), st.field)}
        ${sel('clb', 'My English level', [['5', 'CLB 5 (IELTS 5.0)'], ['6', 'CLB 6 (IELTS 5.5)'], ['7', 'CLB 7 (IELTS 6.0)'], ['8', 'CLB 8 (IELTS 6.5, 7.5 listening)'], ['9', 'CLB 9 (IELTS 7.0, 8.0 listening)'], ['10', 'CLB 10 or higher']], st.clb)}
        <label class="ck"><input type="checkbox" data-st="fr"${st.fr ? ' checked' : ''}>I speak French at NCLC 7 or higher</label>
      </div></div></section>
    <div id="st-out"></div>
    <section><div class="wrap"><h2>Best first choice from every province</h2><p>For the program, job and language level you chose above.</p><table class="stack" id="st-table"></table></div></section>
    <section><div class="wrap two"><div><h2>Your work permit comes first</h2><ul>
      <li>Apply for the post-graduation work permit within 180 days of finishing.</li><li>A program under 2 years gives a permit as long as the program. Two years or more gives 3 years.</li><li>A master’s of 8 months or more gives 3 years.</li><li>You need a language test, and non-degree programs also need an eligible field of study.</li><li>You can get this permit only once in your life.</li></ul></div>
      <div><h2>Mistakes that cost graduates PR</h2><ul>
      <li>Moving to Alberta for its main stream. It takes a post-graduation permit only from an Alberta public institution.</li><li>Counting on the Atlantic work waiver with an Ontario diploma. Only recent graduates of Atlantic schools get it.</li><li>Counting part-time work during full-time studies for the Canadian Experience Class. It does not count.</li><li>Working in Quebec and planning to use the PEQ. It closed and will not reopen.</li><li>Paying for a job offer. It is illegal and can get you refused and banned.</li></ul></div></div></section>`;
    main.oninput = e => { const id = e.target.dataset.st; if (!id) return; st[id] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; draw(); save(); };
    main.onclick = null;
    draw();
    function draw() {
      const r = C.plan(st), a = r.stay[0], b = r.move[0], name = P[st.prov].name;
      const line = x => `<strong>${guideLink(x.id, x.name)}</strong>. ${x.wait <= 0 ? 'You can apply once you have the job.' : `You can apply after ${x.wait} months of work.`}${x.sel === 3 && x.proj && x.proj.cut ? ` The catch: your likely score is about ${x.proj.value} and the last cut-off was ${x.proj.cut}.` : ''}`;
      const atlGrad = ['NB', 'NS', 'PE', 'NL'].includes(st.prov), t5 = C.FIELDS[st.field][1][1] === '5', long = C.LEVELS[st.level][2] !== '1';
      const aip = t5 ? 'Not for this job. The program does not take TEER 5 work.' : atlGrad && long ? 'A strong option for you. Your Atlantic diploma can waive the year of work experience, so you mainly need a job offer from a designated employer.' : `Possible, but slower. ${atlGrad ? 'Your program is under 2 years' : 'Only recent graduates of Atlantic schools skip the work rule'}, so you need 1 year of paid work first. That work can be in any province. Then you need an offer from a designated employer. <a href="#moving">See who each province picks</a>.`;
      const better = a && b ? (b.effort < a.effort ? `Moving to ${provName(b.prov)} looks easier than staying.` : `Staying in ${name} looks easier than moving.`) : a ? `Staying in ${name} is your main option.` : b ? `Plan to move. ${name} has no realistic route for this profile.` : 'No route fits yet.';
      $('#st-out').innerHTML = `<section style="padding-top:0;border:0"><div class="wrap"><div class="say" aria-live="polite"><h3>${better}</h3>${a ? `<p>If you stay: ${line(a)}</p>` : ''}${b ? `<p>If you move: ${line(b)}</p>` : ''}</div>
        <div class="two" style="margin-bottom:34px"><div><h3>What about the Atlantic program?</h3><p>${aip}</p></div><div><h3>What about Alberta?</h3><p>${st.prov === 'AB' ? P.AB.own : P.AB.other} No 2026 spaces are left, and new ones are expected in early 2027.</p></div></div>
        <div class="two"><div><h2>Stay in ${name}</h2>${r.stay.length ? r.stay.map(routeHtml).join('') : `<p>${P[st.prov].own}</p>`}
          <h2 style="margin-top:30px">Federal, from anywhere outside Quebec</h2>${r.fed.map(routeHtml).join('') || '<p>Federal skilled worker routes need a TEER 0–3 job. A nominee program is your better bet.</p>'}
          <details><summary>${r.closed.length} routes closed to this profile</summary><ul>${r.closed.map(x => `<li><strong>${x.name}</strong>: ${x.miss[0]}</li>`).join('')}</ul></details></div>
          <div><h2>Move to another province</h2>${r.move.slice(0, 5).map(routeHtml).join('')}${r.move.length > 5 ? `<details><summary>${r.move.length - 5} more routes</summary>${r.move.slice(5).map(routeHtml).join('')}</details>` : ''}</div></div>
        <p class="small">Effort is this guide’s own estimate: months of work needed, plus 6 months if selection is competitive, or 12 if your likely score is below the last cut-off. It assumes you are 24, have a post-graduation permit and find a full-time job outside the biggest city.</p></div></section>`;
      const cell = x => x ? `${guideLink(x.id, x.name)} <span class="mute">(${x.wait <= 0 ? 'with a job' : x.wait + ' months'}${x.sel === 3 ? ', hard' : ''})</span>` : 'No realistic route';
      $('#st-table').innerHTML = `<thead><tr><th>You study in</th><th>Best if you stay</th><th>Best if you move</th><th>Easier</th></tr></thead><tbody>${sorted.filter(k => k !== 'NU').map(k => { const q = C.plan({ ...st, prov: k }), x = q.stay[0], y = q.move[0]; return `<tr><th scope="row">${provLink(k)}</th><td data-l="Stay">${cell(x)}</td><td data-l="Move">${cell(y)}</td><td data-l="Easier">${!x || (y && y.effort < x.effort) ? 'Move' : 'Stay'}</td></tr>`; }).join('')}</tbody>`;
    }
  }

  // ---------- Calculator ----------
  const provOpts = first => [['', first]].concat(ALL.slice().sort((a, b) => P[a].name.localeCompare(P[b].name)).map(k => [k, P[k].name]));
  const EDU = [['none', 'Less than high school'], ['hs', 'High school'], ['one', '1-year certificate'], ['two', '2-year diploma'], ['bach', 'Bachelor’s or 3 years'], ['twoplus', 'Two or more, one of 3 years'], ['masters', 'Master’s or professional'], ['phd', 'PhD']];
  const FORM = [
    ['You', [
      ['age', 'Age', 'num', { min: 16, max: 75 }], ['partner', 'Spouse or partner', 'sel', { opts: [['no', 'None, or not coming'], ['yes', 'Coming with me'], ['cit', 'Is a citizen or PR']] }],
      ['live', 'Where you live now', 'sel', { opts: [['XX', 'Outside Canada']].concat(provOpts('').slice(1)) }], ['permit', 'Your permit', 'sel', { opts: [['pgwp', 'Post-graduation'], ['study', 'Study permit'], ['work', 'Employer-specific work'], ['open', 'Other open work permit'], ['none', 'No Canadian permit']] }],
    ]],
    ['Education', [
      ['edu', 'Highest education', 'sel', { opts: EDU }], ['studyProv', 'Where you studied in Canada', 'sel', { opts: provOpts('I did not study in Canada') }],
      ['studyLen', 'Length of Canadian program', 'sel', { opts: [['1', '1 year'], ['2', '2 years'], ['3', '3 years or more'], ['m', 'Master’s or PhD']], show: p => p.studyProv }],
      ['grad', 'When you graduated', 'sel', { opts: [['1', 'Not yet, or under 1 year'], ['2', '1 to 2 years ago'], ['3', '2 to 3 years ago'], ['9', 'Over 3 years ago']], show: p => p.studyProv }],
      ['creds', 'Canadian credentials', 'sel', { opts: [['1', 'One'], ['2', 'Two or more']], show: p => p.studyProv }], ['pub', 'My Canadian school is public', 'ck', { show: p => p.studyProv }],
    ]],
    ['Work', [
      ['noc', 'Main job title or NOC code', 'noc', { wide: 1 }],
      ['canMonths', 'Months of skilled work in Canada', 'num', { min: 0, max: 240, hint: 'TEER 0–3, full-time, not while studying' }], ['forYears', 'Years of skilled work abroad', 'num', { min: 0, max: 40, hint: 'In the last 10 years' }],
      ['offer', 'Province of your job or job offer', 'sel', { opts: provOpts('No job or offer') }],
      ['jobMonths', 'Months in this job so far', 'num', { min: 0, max: 240, show: p => p.offer }],
      ['wage', 'Hourly wage ($)', 'num', { min: 0, max: 500, step: 0.5, show: p => p.offer }], ['area', 'Where the job is', 'sel', { opts: [['core', 'Toronto, Metro Vancouver, Calgary, Edmonton or Winnipeg'], ['near', 'Rest of the GTA, or the Fraser Valley'], ['other', 'Another city, town or rural area'], ['north', 'Northern Ontario']], wide: 1, show: p => p.offer }],
      ['income', 'Canadian income last year ($)', 'num', { min: 0, max: 2000000, step: 1000, hint: 'From your tax notice. Used by Ontario', show: p => p.offer === 'ON' }],
      ['cert', 'I hold a trade certificate or professional licence for this job', 'ck', { wide: 1 }],
    ]],
    ['Language', [
      ['test', 'English test', 'sel', { opts: [['clb', 'I know my CLB levels'], ['celpip', 'CELPIP General'], ['ielts', 'IELTS General Training'], ['pte', 'PTE Core']] }], ['fr', 'French level, lowest of four', 'sel', { opts: [['0', 'None or below NCLC 4'], ['4', 'NCLC 4'], ['5', 'NCLC 5'], ['6', 'NCLC 6'], ['7', 'NCLC 7'], ['8', 'NCLC 8'], ['9', 'NCLC 9'], ['10', 'NCLC 10 or higher']] }],
      ['four', '', 'four', { wide: 1 }],
    ]],
    ['Spouse or partner', [
      ['spEdu', 'Their education', 'sel', { opts: EDU }], ['spLang', 'Their language level, lowest of four', 'num', { min: 0, max: 12, hint: 'CLB or NCLC' }], ['spCan', 'Their years of skilled work in Canada', 'num', { min: 0, max: 40 }],
    ], p => p.partner === 'yes'],
    ['Family in Canada', [
      ['relative', 'Close relative who is a citizen or PR', 'sel', { opts: provOpts('None') }], ['sibling', 'A brother or sister in Canada is a citizen or PR', 'ck', {}],
    ]],
  ];
  const AB = [['r', 'Reading'], ['w', 'Writing'], ['l', 'Listening'], ['s', 'Speaking']];
  const nocOf = code => NOCS.find(x => x.code === code), nocName = code => (nocOf(code) || {}).title;
  function fieldHtml([id, label, type, o]) {
    const v = S.profile[id], w = o.wide ? ' wide' : '', hint = o.hint ? `<small>${o.hint}</small>` : '';
    if (type === 'ck') return `<div class="f${w}" data-f="${id}"><label class="ck"><input type="checkbox" id="f-${id}" data-p="${id}"${v ? ' checked' : ''}>${label}</label></div>`;
    if (type === 'sel') return `<div class="f${w}" data-f="${id}"><label for="f-${id}">${label}</label><select id="f-${id}" data-p="${id}">${o.opts.map(([a, b]) => `<option value="${a}"${String(v) === a ? ' selected' : ''}>${b}</option>`).join('')}</select>${hint}</div>`;
    if (type === 'four') return `<div class="f wide four" data-f="four">${AB.map(([a, b]) => `<div><label for="f-${a}">${b}</label><input type="number" id="f-${a}" data-p="${a}" inputmode="decimal" min="0" max="90" step="any" value="${esc(S.profile[a])}"><small id="clb-${a}"></small></div>`).join('')}</div>`;
    if (type === 'noc') return `<div class="f wide" data-f="noc"><label for="f-noc">${label}</label><input type="text" id="f-noc" data-p="noc" list="nocs" autocomplete="off" value="${esc(v + (nocName(v) ? ' ' + nocName(v) : ''))}"><datalist id="nocs">${NOCS.map(n => `<option value="${n.code} ${esc(n.title)}">`).join('')}</datalist><small id="noc-say"></small></div>`;
    return `<div class="f${w}" data-f="${id}"><label for="f-${id}">${label}</label><input type="number" inputmode="decimal" id="f-${id}" data-p="${id}" min="${o.min}" max="${o.max}" step="${o.step || 1}" value="${esc(v)}">${hint}</div>`;
  }
  function calculator() {
    main.innerHTML = `
    <section style="padding-bottom:20px"><div class="wrap"><h1 tabindex="-1">Your PR score calculator</h1><p class="lead" style="margin-top:14px">Fill in one form. You get your Express Entry score, the Canadian Experience Class check, six provincial scores and every route you match.</p>
      <p class="note" id="ex"${S.edited ? ' hidden' : ''}>This is an example: a 25-year-old Ontario college graduate working as a bookkeeper. Change any field to make it yours.</p></div></section>
    <div class="wrap calc" style="padding-bottom:44px"><form id="form" autocomplete="off">${FORM.map(([t, fs], i) => `<fieldset data-g="${i}"><legend>${t}</legend><div class="fields">${fs.map(fieldHtml).join('')}</div></fieldset>`).join('')}
      <div class="btns"><button type="button" class="btn ghost" id="reset">Reset form</button></div></form>
      <div id="out" tabindex="-1"></div></div>
    <div class="bar"><span><b class="num" id="bar-crs"></b> CRS points</span><button type="button" class="btn" id="jump">See results</button></div>`;
    const form = $('#form');
    form.onsubmit = e => e.preventDefault();
    const change = e => {
      const id = e.target.dataset.p; if (!id) return;
      let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (id === 'noc') {
        const m = v.trim().match(/^\d{5}/), hit = v.trim().length > 2 && C.findNoc(v).jobs[0];
        v = m ? m[0] : hit && hit.pts >= 40 ? hit.code : '';
      }
      if (id === 'test') {
        const to = C.TESTS[v]; AB.forEach(([a], i) => { const c = C.toClb(S.profile.test, i, S.profile[a]); S.profile[a] = to ? (to[Math.min(10, c)] ? to[Math.min(10, c)][i] : 0) : c; $('#f-' + a).value = S.profile[a]; });
      }
      S.profile[id] = v; S.edited = true; $('#ex').hidden = true; results(); save();
    };
    form.oninput = change;
    main.oninput = e => { if (e.target.id === 'asif') { S.asIf = e.target.checked; results(); save(); $('#asif').focus(); } };
    main.onclick = e => {
      if (e.target.id === 'reset') { S.profile = { ...C.DEFAULT }; S.edited = false; S.asIf = false; save(); calculator(); $('#main h1').focus(); }
      if (e.target.id === 'jump') { $('#out').scrollIntoView(); $('#out').focus({ preventScroll: true }); }
      if (e.target.id === 'copy') copy(e.target);
    };
    results();
  }
  function results() {
    const p = S.profile, d = C.derive(p);
    FORM.forEach(([, fs, show], i) => { if (show) $(`[data-g="${i}"]`).hidden = !show(p); fs.forEach(([id, , , o]) => { if (o.show) $(`[data-f="${id}"]`).hidden = !o.show(p); }); });
    $('#noc-say').textContent = d.valid ? `NOC ${d.noc}${nocName(d.noc) ? ' ' + nocName(d.noc) : ''}, TEER ${d.teer}${d.high >= 0 ? `. High-wage job in Express Entry (${['2', '1.5', '1.3'][d.high]} times the median wage)` : ''}` : 'Type a job title or a five-digit NOC code. Until then we assume TEER 3.';
    AB.forEach(([a], i) => { $('#clb-' + a).textContent = p.test === 'clb' ? '' : `CLB ${d.en[i] || 'below 4'}`; });
    const m = C.match(p), c = m.scores.crs, adv = C.advise(p), by = s => m.list.filter(x => x.status === s);
    const yes = by('yes'), near = by('near'), no = by('no'), cec = m.list.find(x => x.id === 'cec');
    $('#bar-crs').textContent = c.total;
    const grid = k => C.grids[k](S.asIf ? { ...p, offer: k, live: k, jobMonths: Number(p.jobMonths) || 0 } : p);
    const rt = x => `<div class="route"><h4>${guideLink(x.id, x.name)}</h4><div class="meta"><span>${provLink(x.prov)}</span>${x.score && x.score.cut ? `<span>You have <b>${n0(x.score.value)}</b>, last cut-off <b>${x.score.cut}</b>${x.score.value < x.score.cut ? ', too low for now' : ''}</span>` : ''}${x.wait > 0 ? `<span><b>${wait(x.wait)}</b> to go</span>` : ''}</div>${x.miss.length ? `<ul>${x.miss.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}${x.note ? `<p>${x.note}</p>` : ''}</div>`;
    const open = $$('#out details[open]').map(e => e.dataset.k);
    $('#out').innerHTML = `
      <div class="big"><b class="num" aria-live="polite">${c.total}</b><span><strong>Express Entry (CRS) score</strong><br><span class="mute">November 2026 criteria</span></span></div>
      <p>${cec.status === 'yes' ? `You meet the Canadian Experience Class rules. ${c.total >= RULES.cut.cec ? 'Your score is at or above' : `You are ${RULES.cut.cec - c.total} points below`} the last cut-off of ${RULES.cut.cec} (${RULES.cut.cecDate}).` : `You do not meet the Canadian Experience Class rules yet. Missing: ${cec.miss.map(t => t[0].toLowerCase() + t.slice(1)).join('; ')}.`.replace('missing: cLB', 'missing: CLB').replace(/([:;] )cLB/g, '$1CLB')}</p>
      <details data-k="crs"><summary>CRS breakdown</summary>${breakdown({ ...c.core, 'Spouse or partner': c.spouse, 'Skill combinations': c.transfer, ...c.extra })}<p class="small">${c.firstIsFrench ? 'French is scored as your first language. ' : ''}High-wage points assume your Canadian work was in the job you entered.</p></details>
      <h2 style="margin-top:26px">What would raise your score</h2>
      <ul class="gain">${adv.list.map(([t, g]) => `<li><b class="num">+${g}</b><span>${t}</span></li>`).join('') || '<li><b>0</b><span>You are close to the maximum for each factor.</span></li>'}</ul>
      ${adv.birthday > 0 ? `<p>Your next birthday will cost you ${adv.birthday} points.</p>` : ''}
      <h2 style="margin-top:30px">Points by program</h2>
      <label class="ck"><input type="checkbox" id="asif"${S.asIf ? ' checked' : ''}>Score each province as if my job were there</label>
      ${scoreBar('Federal Skilled Worker', { ...m.scores.fsw, cut: 67, label: 'pass mark' })}
      ${['ON', 'BC', 'AB', 'SK', 'MB', 'NT'].map(k => scoreBar(`${P[k].name}${third(k) ? ' (third-party grid)' : ''}`, grid(k), k)).join('')}
      <p class="small" style="margin-top:12px">The black mark on each bar is the most recent cut-off. For the Northwest Territories, education related to your job earns 100 points instead. The other provinces and Yukon publish no worker grid with cut-offs you can compare.</p>
      <h2 style="margin-top:30px">You meet the rules for: ${yes.length}</h2>${yes.length ? '<p>Meeting the rules lets you apply or enter the draw. Where a cut-off is shown, you also need to reach it.</p>' : ''}${yes.map(rt).join('') || '<p>No route is fully met yet. The next list shows what is missing.</p>'}
      <h2 style="margin-top:30px">Within reach: ${near.length}</h2>${near.slice(0, 6).map(rt).join('') || '<p>No other routes.</p>'}${near.length > 6 ? `<details data-k="near"><summary>${near.length - 6} more routes</summary>${near.slice(6).map(rt).join('')}</details>` : ''}
      <details data-k="no"><summary>${no.length} routes that do not fit you</summary><ul>${no.map(x => `<li><strong>${x.name}</strong>: ${x.miss[0]}</li>`).join('')}</ul></details>
      <div class="btns" style="margin-top:20px"><button type="button" class="btn ghost" id="copy">Copy my results</button></div>
      ${d.permit === 'none' || d.live === 'XX' ? `<p class="small" style="margin-top:14px">Federal Skilled Worker applicants without a Canadian job must show savings: $15,263 for one person, $19,001 for two, $23,360 for three and $28,362 for four.</p>` : ''}`;
    $$('#out details').forEach(e => { if (open.includes(e.dataset.k) && e.dataset.k) e.open = true; });
    explain($('#out'));
  }
  async function copy(btn) {
    const m = C.match(S.profile), s = m.scores;
    const t = [`Canada PR results, rules checked ${RULES.checked}`, `Express Entry CRS: ${s.crs.total}`, `Federal Skilled Worker: ${s.fsw.total} of 100 (pass 67)`, ...['ON', 'BC', 'AB', 'SK', 'MB', 'NT'].map(k => `${P[k].name}: ${s[k].total} of ${s[k].max}`), '', 'Meet the rules for:', ...m.list.filter(x => x.status === 'yes').map(x => '- ' + x.name), '', 'Within reach:', ...m.list.filter(x => x.status === 'near').map(x => `- ${x.name}: ${x.miss.join('; ')}`), '', 'Information only, not legal advice.'].join('\n');
    try { await navigator.clipboard.writeText(t); btn.textContent = 'Copied'; } catch (e) { btn.textContent = 'Copy was blocked'; }
    setTimeout(() => { btn.textContent = 'Copy my results'; }, 2000);
  }

  // ---------- PNP guides ----------
  const G = GUIDES;
  const levels = t => !t.length ? 'Business' : t.length === 6 ? 'TEER 0–5' : t.length === 1 ? `TEER ${t[0]}` : t.every((x, i) => !i || x === t[i - 1] + 1) ? `TEER ${t[0]}–${t.at(-1)}` : `TEER ${t.join(', ')}`;
  const OFFER = { job: 'Job offer needed', none: 'No job offer needed', biz: 'Own a business' };
  const guideLink = (id, text) => G.get(id) ? `<a href="#guide-${id}">${text}</a>` : text;
  const byName = ks => ks.slice().sort((a, b) => P[a].name.localeCompare(P[b].name));
  function pnp() {
    const opt = (v, t, now) => `<option value="${v}"${String(v) === String(now) ? ' selected' : ''}>${t}</option>`;
    main.innerHTML = `
    <section style="padding-bottom:22px"><div class="wrap"><h1 tabindex="-1">Every program, step by step</h1>
      <p class="lead" style="margin-top:14px">Open a province, then a program. Each guide shows what you need, how long it takes, what it costs and what to do in order. You can tick off each step. Not sure which one? <a href="#start">Answer a few questions</a> first.</p>
      <div class="fields wide4" style="margin-top:22px">
        <div class="f"><label for="g-prov">Province or territory</label><select id="g-prov" data-g="prov">${opt('', 'All', S.g.prov)}${byName(ALL.filter(k => k !== 'NU')).map(k => opt(k, P[k].name, S.g.prov)).join('')}</select></div>
        <div class="f"><label for="g-teer">My job level</label><select id="g-teer" data-g="teer">${opt('', 'Any level', S.g.teer)}${[0, 1, 2, 3, 4, 5].map(t => opt(t, `TEER ${t}: ${TEER[t][0]}`, S.g.teer)).join('')}</select></div>
        <div class="f"><label for="g-offer">Job offer</label><select id="g-offer" data-g="offer">${opt('', 'Show all', S.g.offer)}${opt('job', 'I have or can get a job offer', S.g.offer)}${opt('none', 'I have no job offer', S.g.offer)}${opt('biz', 'I want to run a business', S.g.offer)}</select></div>
        <div class="f"><label for="g-q">Search</label><input type="text" id="g-q" data-g="q" value="${esc(S.g.q)}" placeholder="graduate, health, French"></div>
      </div></div></section>
    <section style="padding-top:22px"><div class="wrap"><p class="count" id="g-n" aria-live="polite"></p><div id="g-list"></div>
      <p style="margin-top:26px"><a href="#learn-how">How a provincial nomination works</a></p></div></section>`;
    const draw = () => {
      const f = S.g, q = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hit = g => (f.teer === '' || g.teer.includes(Number(f.teer))) && (!f.offer || g.offer === f.offer) && q.every(w => [g.name, g.who, g.short, g.note, provName(g.prov), ...g.need].join(' ').toLowerCase().includes(w));
      const groups = byName(ALL.filter(k => k !== 'NU' && (!f.prov || k === f.prov))).map(k => [k, G.list.filter(g => g.prov === k && hit(g))]).filter(x => x[1].length);
      const side = G.list.filter(g => ['ATL', 'RUR'].includes(g.prov) && hit(g) && (!f.prov || G.of(f.prov).includes(g))), fedl = f.prov ? [] : G.list.filter(g => g.prov === 'CA' && hit(g));
      const n = groups.reduce((a, x) => a + x[1].length, 0) + side.length + fedl.length, open = n <= 12 || !!f.prov, all = [...groups.map(([k, l]) => [P[k].name + (k === 'QC' ? ' (own system, not a PNP)' : ''), l]), ...(side.length ? [['Community programs beside the PNP', side]] : []), ...(fedl.length ? [['Federal programs', fedl]] : [])];
      const row = g => `<li><a class="gr" href="#guide-${g.id}"><div><h3>${g.name}</h3><p>${g.short}.</p></div><div class="side">${tag(g.status)}<span>${lv(g)}</span>${g.teer.length ? `<span>${OFFER[g.offer]}</span>` : ''}</div></a></li>`;
      $('#g-n').textContent = n === 1 ? '1 program' : `${n} programs`;
      $('#g-list').innerHTML = all.map(([t, l]) => `<details class="pg"${open ? ' open' : ''}><summary><span>${t}</span><i>${l.length === 1 ? '1 program' : `${l.length} programs`}${l.some(g => g.status === 'open') ? '' : ', none fully open'}</i></summary><ul class="ranks">${l.map(row).join('')}</ul></details>`).join('') || '<p>No program matches. Try fewer filters.</p>';
    };
    main.oninput = e => { const k = e.target.dataset.g; if (!k) return; S.g[k] = e.target.value; draw(); save(); };
    main.onclick = null; draw();
  }

  // ---------- One guide ----------
  const lv = g => !g.teer.length && g.prov === 'CA' ? 'Any' : levels(g.teer);
  const eeOn = g => g.after === 'both' ? !!S.ee[g.id] : g.after === 'ee';
  const afterList = g => G.after[g.after === 'both' ? (S.ee[g.id] ? 'ee' : 'base') : g.after];
  const docsOf = g => g.id === 'spouse' ? [...g.docs, ...G.papers.filter(x => !/^(Language|Diplomas)/.test(x))] : [...g.docs, ...(g.teer.length ? G.work.slice(g.prov === 'CA' ? 1 : 0) : []), ...G.papers];
  const partsOf = g => [['n', g.need, 'What you need'], ['d', docsOf(g), 'Papers'], ['s', g.steps, 'What to do'], [eeOn(g) ? 'e' : 'b', afterList(g), 'After']];
  function progress(id) {
    const g = G.get(id); let done = 0, total = 0, next = '';
    for (const [pre, items] of partsOf(g)) items.forEach((t, i) => { total++; if (S.done[`${id}:${pre}${i}`]) done++; else if (!next) next = t; });
    return { g, done, total, next };
  }
  const months = (a, b) => a === b ? `${a} month${a === 1 ? '' : 's'}` : `${a} to ${b} months`;
  // Time from today to PR. Unknown provincial times are drawn hatched and named as unknown.
  function timeline(g, wait) {
    const p = LEARN.decide[g.prov], fed = g.id === 'spouse' ? [18, 27] : g.id === 'cec' ? [6, 6] : g.id === 'fsw' ? [9, 9] : g.id === 'french' ? [6, 9] : LEARN.irccId[g.id] || (g.after === 'both' ? (S.ee[g.id] ? [7, 7] : [13, 13]) : LEARN.ircc[g.after]);
    const bits = [];
    if (wait > 0) bits.push([g.id === 'cec' ? 'Skilled work in Canada' : 'Work in the job', wait, `${wait} months`, 'a']);
    if (g.prov !== 'CA') bits.push([g.prov === 'QC' ? 'Quebec decides' : g.prov === 'RUR' ? 'Community decides' : 'Province decides', p ? p[0] : g.prov === 'QC' ? 8 : 0, p ? p[1] : g.prov === 'QC' ? 'about 8 months' : 'not published', 'b']);
    else if (g.after === 'pool') bits.push(['Wait to be invited', 0, 'depends on your score', 'b']);
    bits.push(['IRCC decides', fed ? fed[1] : 0, fed ? `about ${months(...fed)}` : 'not published', 'c']);
    const known = bits.reduce((a, b) => a + b[1], 0), gap = bits.some(b => !b[1]);
    return `<div class="tl" role="img" aria-label="${bits.map(b => `${b[0]}: ${b[2]}`).join(', ')}">${bits.map(b => `<div class="tl-${b[3]}${b[1] ? '' : ' un'}" style="flex:${b[1] || 4} 1 0"></div>`).join('')}</div><ul class="tl-k">${bits.map(b => `<li><i class="tl-${b[3]}${b[1] ? '' : ' un'}"></i><span><strong>${b[0]}</strong><br>${b[2]}</span></li>`).join('')}</ul><p>${known ? `Plan for ${gap ? 'at least ' : 'about '}<strong>${Math.round(known)} months</strong>${gap ? ', plus the part with no published time' : ''}.` : ''}${g.prov !== 'CA' && g.after !== 'fed' ? ' Waiting for an invitation can add more.' : ''}</p>`;
  }
  const $$$ = r => r[0] === r[1] ? `$${n0(r[0])}` : `$${n0(r[0])} to $${n0(r[1])}`;
  function costBox(g) {
    const c = LEARN.cost(g, S.fam), sel = (id, label, max, v) => `<div class="f"><label for="fam-${id}">${label}</label><select id="fam-${id}" data-fam="${id}">${Array.from({ length: max + 1 - (id === 'a' ? 1 : 0) }, (_, i) => i + (id === 'a' ? 1 : 0)).map(i => `<option${i === Number(v) ? ' selected' : ''}>${i}</option>`).join('')}</select></div>`;
    return `<div class="fields">${sel('a', 'Adults', 2, S.fam.a)}${sel('k', 'Children', 5, S.fam.k)}</div>${g.id === 'spouse' ? '' : `<label class="ck"><input type="checkbox" data-fam="eca"${S.fam.eca ? ' checked' : ''}>I studied outside Canada</label>`}
      <table class="cost"><tbody>${c.rows.map(([t, r, n]) => `<tr><td>${t}${n ? `<small>${n}</small>` : ''}</td><td class="n">${r ? $$$(r) : '?'}</td></tr>`).join('')}<tr class="sum"><th scope="row">Total to plan for</th><td class="n"><strong>${$$$([c.low, c.high])}${c.missing ? '+' : ''}</strong></td></tr></tbody></table>`;
  }
  const bindCost = (el, g) => { el.innerHTML = costBox(g); };
  function empBox(k) {
    return `<div class="two"><div><h3>What the employer must do</h3><ul>${LEARN.employer[k].map(t => `<li>${t}.</li>`).join('')}</ul><h3 style="margin-top:20px">Where to look</h3><ul>${LEARN.jobLinks(k).map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul></div>
      <div><h3>A message to send after your interview</h3><pre class="msg" id="msg">${esc(LEARN.message(P[k].name))}</pre><button type="button" class="btn ghost" data-copy="msg">Copy message</button></div></div>`;
  }
  function guide(id) {
    const g = G.get(id), k = P[g.prov] ? g.prov : null, off = g.status === 'closed' || g.status === 'paused', fedOnly = g.prov === 'CA';
    const sib = (k ? G.list.filter(x => x.prov === k) : fedOnly ? G.list.filter(x => x.prov === 'CA') : G.list.filter(x => ['ATL', 'RUR'].includes(x.prov))).filter(x => x.id !== id);
    const check = (pre, items, num) => `<ul class="todo${num ? ' num' : ''}">${items.map((t, i) => `<li><label><input type="checkbox" data-done="${id}:${pre}${i}"${S.done[`${id}:${pre}${i}`] ? ' checked' : ''}>${num ? `<b>${i + 1}</b>` : ''}<span>${t}</span></label></li>`).join('')}</ul>`;
    const ol = l => `<ol class="steps">${l.map(x => `<li>${x}</li>`).join('')}</ol>`;
    const wait = g.wait;
    const score = k && C.grids[k] && g.teer.length && !off && !/^(bc-health|nt-fr|on-doc|mb-intern|ab-police|ab-health)$/.test(id) ? C.grids[k](S.profile) : null;
    main.innerHTML = `
    <div class="phead"><div class="wrap"><a class="back" href="#pnp">All guides</a><h1 tabindex="-1">${g.name}</h1><p class="prog">${k ? P[k].name : provName(g.prov)}. For ${lower(g.who)}.</p><p class="lead">${g.short}.</p>
      <ul class="pos txt"><li><b>${STATUS[g.status]}</b>Status</li><li><b>${lv(g)}</b>Job level</li>${g.teer.length ? `<li><b>${g.offer === 'job' ? 'Yes' : 'No'}</b>Job offer</li>` : ''}<li><b>${g.fee}</b>Fee</li>${fedOnly ? '' : `<li><b>${g.time}</b>Provincial decision</li>`}</ul>
      ${off ? '' : `<div class="btns" style="margin-top:22px"><button type="button" class="btn" id="follow"></button></div>`}</div></div>
    ${off ? `<section><div class="wrap"><p class="note"><strong>You cannot apply now.</strong> ${g.need[0]}.</p><h2>What to do instead</h2>${ol(g.steps)}</div></section>` : `
    <div class="prog-bar"><div class="wrap"><span id="pg-t" aria-live="polite"></span><div class="meter" aria-hidden="true"><i id="pg-b"></i></div></div></div>
    <section><div class="wrap">${k && third(k) ? `<p class="note"><strong>Check these rules at the source.</strong> ${P[k].name}’s official site blocks automated reading, so this guide relies on immigration news and consultant pages.</p>` : ''}${g.status === 'full' ? '<p class="note"><strong>All 2026 spaces are used.</strong> You can still register. Alberta expects to post its 2027 spaces early in the year.</p>' : ''}${g.note ? `<p class="note">${g.note}</p>` : ''}
      <div class="two"><div><h2>How long it takes</h2><div id="g-time">${timeline(g, wait)}</div>${k ? `<h3 style="margin-top:26px">Watch out in ${P[k].name}</h3><ul>${P[k].watch.map(x => `<li>${x}.</li>`).join('')}</ul>` : ''}</div><div><h2>What it costs</h2><div id="g-cost"></div></div></div></div></section>
    <section><div class="wrap"><div class="two"><div><h2>1. What you need</h2><p class="mute">Tick what you already have. Your ticks stay on this device.</p>${check('n', g.need)}</div>
      <div><h2>2. Papers to collect</h2><p class="mute">Start early. Some papers take weeks to arrive.</p>${check('d', docsOf(g))}</div></div></div></section>
    ${k && g.offer === 'job' && LEARN.employer[k] ? `<section><div class="wrap"><h2>Find an employer who will help</h2><p>Most people get stuck here. Ask after a good interview, and be open about your plan.</p>${empBox(k)}</div></section>` : ''}
    <section><div class="wrap narrow"><h2>3. What to do</h2><p class="mute">Do these in order and tick each one when it is done.</p>${check('s', g.steps, 1)}</div></section>
    ${afterList(g).length ? `<section><div class="wrap narrow"><h2>4. ${g.prov === 'QC' ? 'After Quebec selects you' : k ? 'After the province nominates you' : g.after === 'pool' ? 'When you are invited' : 'At the federal stage'}</h2>${g.after === 'both' ? `<fieldset class="chips" id="eesw"><legend>Do you have an Express Entry profile?</legend><button type="button" class="chip" data-ee="1">Yes, faster (7 months)</button><button type="button" class="chip" data-ee="">No (13 months)</button></fieldset>` : ''}<div id="g-after"></div></div></section>` : ''}`}
    <section><div class="wrap two"><div>${score ? `<h2>Your points</h2><p>${S.edited ? 'With the profile you entered' : 'With the example profile'} in the calculator:</p>${scoreBar(P[k].name, score, k)}<p style="margin-top:14px"><a href="#calculator">${S.edited ? 'Change your profile' : 'Enter your own details'}</a></p>` : ''}<h2${score ? ' style="margin-top:26px"' : ''}>${k && third(k) ? 'Official pages to confirm on' : 'Official pages'}</h2><ul>${g.links.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul><p class="small">Rules checked ${RULES.checked}.</p></div>
      <div><h2>${k ? `Other programs in ${P[k].name}` : fedOnly ? 'Other federal programs' : 'Other community programs'}</h2><ul>${sib.map(x => `<li>${guideLink(x.id, x.name)}${x.status === 'closed' ? ' (closed)' : ''}</li>`).join('')}</ul>${k ? `<p><a href="#province-${k.toLowerCase()}">Full report on ${P[k].name}</a></p>` : ''}<p><a href="#learn-questions">Common questions</a></p></div></div></section>`;
    if (off) { main.onclick = main.oninput = null; return; }
    const paint = () => {
      const p = progress(id), on = S.plan === id;
      $('#pg-t').innerHTML = `<strong>${p.done} of ${p.total} done</strong>`; $('#pg-b').style.width = p.done / p.total * 100 + '%';
      $('#follow').textContent = on ? 'Following. Tap to stop' : 'Follow this plan'; $('#follow').setAttribute('aria-pressed', on);
    };
    const after = () => { const el = $('#g-after'); if (!el) return; el.innerHTML = check(eeOn(g) ? 'e' : 'b', afterList(g), 1); $$('[data-ee]').forEach(b => b.setAttribute('aria-pressed', !!b.dataset.ee === !!S.ee[id])); $('#g-time').innerHTML = timeline(g, wait); explain(el); };
    bindCost($('#g-cost'), g); after(); paint();
    main.onclick = e => {
      if (e.target.id === 'follow') { S.plan = S.plan === id ? '' : id; paint(); save(); }
      const b = e.target.closest('[data-ee]'); if (b) { S.ee[id] = b.dataset.ee; after(); paint(); save(); }
      copyFrom(e);
    };
    main.oninput = e => {
      const d = e.target.dataset.done, f = e.target.dataset.fam;
      if (d) { if (e.target.checked) S.done[d] = 1; else delete S.done[d]; paint(); save(); }
      if (f) { S.fam[f] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value); bindCost($('#g-cost'), g); const el = $(`[data-fam="${f}"]`); if (el) el.focus(); save(); }
    };
  }
  async function copyFrom(e) {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    const t = b.textContent; try { await navigator.clipboard.writeText($('#' + b.dataset.copy).textContent); b.textContent = 'Copied'; } catch (x) { b.textContent = 'Copy was blocked. Select the text instead'; }
    setTimeout(() => { b.textContent = t; }, 2200);
  }

  // ---------- Start here ----------
  const inCa = w => w.where && w.where !== 'abroad';
  const QS = [
    { id: 'where', q: 'Where are you now?', o: [['work', 'Working in Canada', 'My permit names one employer'], ['pgwp', 'I graduated in Canada', 'I have a post-graduation work permit'], ['study', 'Studying in Canada', 'I have a study permit'], ['open', 'In Canada on another open permit', 'For example, a spousal permit'], ['abroad', 'Outside Canada', '']] },
    { id: 'prov', q: 'Which province do you live in?', when: inCa, prov: 1 },
    { id: 'study', q: w => w.where === 'study' ? 'Where is your school?' : 'Where did you study?', when: w => ['pgwp', 'study'].includes(w.where), prov: 1 },
    { id: 'job', q: 'What is your job?', h: 'Type the job you have, or the one you want. Not sure? Pick a level.' },
    { id: 'exp', q: w => inCa(w) ? 'How long have you worked in this job, for this employer?' : 'How long have you done this job?', o: [['0', 'Not started yet', ''], ['3', 'Under 6 months', ''], ['6', '6 to 11 months', ''], ['12', '1 year', ''], ['24', '2 years', ''], ['36', '3 years or more', '']] },
    { id: 'age', q: 'How old are you?', o: [['24', 'Under 30', ''], ['34', '30 to 39', ''], ['44', '40 to 49', ''], ['52', '50 or older', '']] },
    { id: 'clb', q: 'How good is your English?', h: 'Pick your lowest skill: reading, writing, listening or speaking.', o: [['4', 'Basic', 'Simple, everyday talk. CLB 4'], ['5', 'Fair', 'I manage most situations. CLB 5'], ['7', 'Good', 'I follow most conversations. CLB 7, about IELTS 6.0'], ['9', 'Very good', 'I am fluent. CLB 9, about IELTS 7.0'], ['0', 'I have not taken a test', 'We will plan with a fair level']], fr: 1 },
    { id: 'move', q: 'Would you move to another province?', h: 'Moving often makes PR easier.', when: w => inCa(w), o: [['yes', 'Yes, if it helps', ''], ['no', 'No, I want to stay', '']] },
    { id: 'tie', q: 'Is one of these true for you?', o: [['none', 'None of these', ''], ['spouse', 'My spouse or partner is a citizen or permanent resident', ''], ['mb', 'A close relative or friend lives in Manitoba and would support me', '']] },
  ];
  const asked = w => QS.filter(q => !q.when || q.when(w));
  const answered = (q, w) => q.id === 'job' ? (w.noc || w.teer !== '') : !!w[q.id];
  function start_() {
    const w = S.w, qs = asked(w), todo = qs.findIndex(q => !answered(q, w));
    if (S.wAt >= qs.length && todo < 0) return planView();
    const at = S.wAt < qs.length ? S.wAt : todo;
    const q = qs[at], text = typeof q.q === 'function' ? q.q(w) : q.q, opts = q.prov ? byName(ALL).map(k => [k, P[k].name, '']) : q.o;
    main.innerHTML = `<section class="wiz"><div class="wrap narrow">${at === 0 ? `<h1 tabindex="-1">Get your PR plan in 2 minutes</h1><p class="lead" style="margin:12px 0 24px">Answer a few simple questions. You get one clear plan, what to do first, how long it takes and what it costs.</p>` : ''}
      <p class="count" aria-live="polite">Question ${at + 1}${w.where ? ` of ${qs.length}` : ''}</p><div class="meter" aria-hidden="true" style="margin-bottom:24px"><i style="width:${(at + 1) / (w.where ? qs.length : 9) * 100}%"></i></div>
      <${at ? 'h1' : 'h2'} class="qh" tabindex="-1" id="qh">${text}</${at ? 'h1' : 'h2'}>${q.h ? `<p class="mute">${q.h}</p>` : ''}
      ${q.id === 'job' ? `<div class="find" style="margin-top:14px"><label for="w-q">Job title or NOC code</label><input type="text" id="w-q" autocomplete="off" value="${esc(w.jobText)}" placeholder="cook, nurse, 63200"><div id="w-hits" aria-live="polite"></div></div><p class="count">Or pick a level</p><div class="opts">${TEER.map((t, i) => `<button type="button" class="opt" data-tl="${i}" aria-pressed="${!w.noc && String(w.teer) === String(i)}"><b>${t[0]}</b><span>${t[1]}. TEER ${i}</span></button>`).join('')}</div>` : `<div class="opts${q.prov ? ' cols' : ''}">${opts.map(([v, t, s]) => `<button type="button" class="opt" data-v="${v}" aria-pressed="${w[q.id] === v}"><b>${t}</b>${s ? `<span>${s}</span>` : ''}</button>`).join('')}</div>`}
      ${q.fr ? `<div class="f" style="max-width:360px;margin-top:20px"><label for="w-fr">Do you speak French?</label><select id="w-fr">${[['0', 'No, or only a little'], ['5', 'Fair (NCLC 5)'], ['7', 'Good (NCLC 7 or higher)']].map(([v, t]) => `<option value="${v}"${String(w.fr) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}
      ${at ? '<div class="btns" style="margin-top:26px"><button type="button" class="btn ghost" id="w-back">Back</button></div>' : '<p class="small" style="margin-top:22px">Your answers stay on this device. This is information, not legal advice.</p>'}</div></section>`;
    const go = () => {
      const left = asked(w), miss = left.findIndex(x => !answered(x, w));
      if (S.wEdit) { S.wAt = miss < 0 ? left.length : miss; if (miss < 0) S.wEdit = false; } else S.wAt = left.indexOf(q) + 1;
      save(); start_(); scrollTo(0, 0); const h = $('#qh') || $('h1', main); if (h) h.focus({ preventScroll: true }); explain(main); };
    main.oninput = e => {
      if (e.target.id === 'w-fr') { w.fr = e.target.value; save(); }
      if (e.target.id === 'w-q') { w.jobText = e.target.value; const r = C.findNoc(w.jobText); $('#w-hits').innerHTML = w.jobText.trim().length < 2 ? '' : r.jobs.length ? hitList(r.jobs) : '<p class="small" style="margin:10px 0 0">No job found. Try a simpler word, or pick a level below.</p>'; }
    };
    main.onkeydown = e => { if (e.target.id === 'w-q' && e.key === 'Enter') { e.preventDefault(); const b = $('#w-hits [data-noc]'); if (b) b.click(); } };
    main.onclick = e => {
      const o = e.target.closest('[data-v]'), t = e.target.closest('[data-tl]'), n = e.target.closest('[data-noc]');
      if (e.target.id === 'w-back') { S.wAt = at - 1; save(); start_(); scrollTo(0, 0); return; }
      if (o) { w[q.id] = o.dataset.v; go(); }
      if (t) { w.noc = ''; w.teer = Number(t.dataset.tl); w.jobText = ''; go(); }
      if (n) { w.noc = n.dataset.noc; w.teer = Number(w.noc[1]); w.jobText = nocName(w.noc); go(); }
    };
  }
  const hitList = jobs => `<ul class="hits">${jobs.map(n => `<li><button type="button" data-noc="${n.code}"><b>${n.code}</b><span>${n.title}${n.via ? `<small>${esc(n.via)}</small>` : ''}</span><i>TEER ${n.code[1]}</i></button></li>`).join('')}</ul>`;
  const fitText = x => x.sel === 1 && x.proj && x.proj.cut ? 'Your likely score is above the last cut-off.' : FIT[x.sel][1];
  const FIT = { 1: ['Good fit', 'You can meet the rules. The province chooses by its own needs and publishes no score, so nobody can promise you will be picked.'], 2: ['Possible, but competitive', 'You can meet the rules, but the province chooses from many people.'], 3: ['Hard', 'You may meet the rules, but your likely score is under the last cut-off or your job has low priority.'] };
  const whenText = x => x.wait > 0 ? `after ${x.wait} more months of work` : x.need ? 'as soon as you have what is missing' : 'now';
  function planView() {
    const w = S.w, r = C.myPlan(w), b = r.best, g = b && G.get(b.id), here = inCa(w) ? w.prov : '';
    const alt = w.move === 'no' && (!b || b.sel === 3) ? C.myPlan({ ...w, move: 'yes' }).best : null;
    const where = b && (P[b.prov] ? P[b.prov].name : provName(b.prov)), moving = b && here && P[b.prov] && b.prov !== here;
    const first = [];
    if (w.clb === '0') first.push('Book a language test. It costs about $290 to $361 plus tax, and results last 2 years.');
    if (w.where === 'study') first.push('Apply for your post-graduation permit within 180 days of finishing your program.');
    if (b && b.id === 'spouse') first.push('Collect proof of your life together: leases, bills, photos and messages.');
    else if (b && b.prov === 'CA') first.push('Create your free Express Entry profile.');
    else if (b && (moving || !r.p.offer)) first.push(`Look for a full-time job in ${b.prov === 'ATL' ? 'Atlantic Canada with an approved employer' : where}. The guide has job sites and a message to send after your interview.`);
    else if (b && b.wait > 0) first.push(`Stay in your job for ${b.wait} more months and keep every pay stub.`);
    if (b && moving && r.p.offer && b.wait > 0 && b.miss.some(t => /Canadian Experience|related work|skilled work/.test(t))) first.push(`Keep your present job while you look. You need ${b.wait} more months of skilled work.`);
    if (b && b.id !== 'spouse' && w.where === 'abroad') first.push('Order a credential assessment (ECA) for your diploma. It costs about $264 plus delivery.');
    if (inCa(w)) first.push('<a href="#permit">Enter the date your permit ends</a> to see if this plan fits in time.');
    if (b) first.push('Open the full guide, tick what you already have and press “Follow this plan”.');
    const say = { where: { work: 'Working in Canada', pgwp: 'Post-graduation permit', study: 'Studying in Canada', open: 'Other open permit', abroad: 'Outside Canada' }[w.where], job: w.noc ? `${nocName(w.noc)} (TEER ${w.teer})` : `TEER ${w.teer}, ${TEER[w.teer][0].toLowerCase()}` };
    const label = q => q.id === 'job' ? say.job : q.prov ? P[w[q.id]].name : (q.o.find(o => o[0] === w[q.id]) || ['', ''])[1];
    const short = { where: 'Where you are', prov: 'Province', study: 'School', job: 'Job', exp: 'Experience', age: 'Age', clb: 'English', move: 'Would move', tie: 'Family' };
    main.innerHTML = b ? `
    <div class="hero"><div class="wrap"><p style="margin-bottom:8px">Your best option</p><h1 tabindex="-1">${g ? g.name : b.name}</h1><p class="lead" style="margin-top:12px">${where}. You can apply ${whenText(b)}.</p>
      <p><strong>${FIT[b.sel][0]}.</strong> ${b.id === 'spouse' ? 'You need no job, no points and no language test.' : b.id === 'cec' ? `Your estimated Express Entry score is ${r.crs}, and the last cut-off was ${RULES.cut.cec}.` : fitText(b)}${moving ? ` You would move from ${P[here].name}.` : ''}</p>
      <div class="btns"><a class="btn" href="#guide-${b.id}">Open the full guide</a><button type="button" class="btn ghost" id="w-again">Start again</button></div></div></div>
    <section><div class="wrap two"><div><h2>Do this first</h2><ol class="steps">${first.slice(0, 5).map(t => `<li>${t}</li>`).join('')}</ol>${b.miss.length ? `<h3 style="margin-top:22px">What you still need</h3><ul>${b.miss.map(t => `<li>${t.replace(/ \(you have [^)]*\)/g, '')}</li>`).join('')}</ul>` : ''}${b.note ? `<p class="small">${b.note}</p>` : ''}</div>
      <div>${g ? `<h2>How long it takes</h2>${timeline(g, b.wait)}` : ''}${g ? `<h2 style="margin-top:26px">What it costs</h2><div id="w-cost"></div>` : ''}</div></div></section>
    ${alt ? `<section><div class="wrap"><div class="say"><h3>Moving would make this easier</h3><p>If you could move, your best option would be <strong>${guideLink(alt.id, alt.name)}</strong> in ${provName(alt.prov)}. You could apply ${whenText(alt)}.</p></div></div></section>` : ''}
    ${r.back.length ? `<section><div class="wrap"><h2>Your backup options</h2><p>Keep one of these in mind in case the rules change.</p>${r.back.map(x => `<div class="route"><h4>${guideLink(x.id, G.get(x.id) ? G.get(x.id).name : x.name)}</h4><div class="meta"><span>${provLink(x.prov)}</span><span>${FIT[x.sel][0]}</span><span>Apply ${whenText(x)}</span></div><ul>${x.miss.map(t => `<li>${t.replace(/ \(you have [^)]*\)/g, '')}</li>`).join('')}</ul></div>`).join('')}</div></section>` : ''}
    <section><div class="wrap"><h2>Your answers</h2><p>Tap one to change it.</p><div class="ans">${asked(w).map((q, i) => `<button type="button" data-go="${i}"><small>${short[q.id]}</small><b>${label(q)}</b></button>`).join('')}</div>
      <p class="small" style="margin-top:16px">We assume ${r.teer <= 1 ? 'you have a degree' : r.teer <= 3 || ['pgwp', 'study'].includes(w.where) ? 'you have a 2-year diploma' : 'you finished high school'}, a usual wage for your job level and no criminal or health issues. For exact points, use the <a href="#calculator">calculator</a>. For every province side by side, use the <a href="#teer">TEER search</a>.</p></div></section>` : `
    <section><div class="wrap narrow"><h1 tabindex="-1">No program fits yet</h1><p class="lead" style="margin-top:12px">With these answers, no program is open to you in ${here ? P[here].name : 'Canada'} today.</p>${alt ? `<div class="say"><h3>Moving would open a door</h3><p><strong>${guideLink(alt.id, alt.name)}</strong> in ${provName(alt.prov)}. You could apply ${whenText(alt)}.</p></div>` : ''}<div class="btns"><button type="button" class="btn" id="w-again">Change my answers</button><a class="btn ghost" href="#teer">Search by job</a></div></div></section>`;
    main.oninput = e => { const f = e.target.dataset.fam; if (f) { S.fam[f] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value); bindCost($('#w-cost'), g); $(`[data-fam="${f}"]`).focus(); save(); } };
    main.onclick = e => { const j = e.target.closest('[data-go]'); if (j) { S.wAt = Number(j.dataset.go); S.wEdit = true; save(); start_(); scrollTo(0, 0); } if (e.target.id === 'w-again') { S.w = fresh().w; S.wAt = 0; save(); start_(); scrollTo(0, 0); } };
    if ($('#w-cost')) bindCost($('#w-cost'), g);
    explain(main);
  }
  function planBanner() {
    if (!S.plan || !G.get(S.plan)) return '';
    const p = progress(S.plan);
    return `<div class="mine"><div class="wrap"><div><strong>Your plan: ${p.g.name}</strong><span>${P[p.g.prov] ? P[p.g.prov].name + '. ' : ''}${p.done} of ${p.total} done. ${p.next ? `Next: ${p.next}${/[.!?]$/.test(p.next) ? '' : '.'}` : 'Everything is ticked.'}</span></div><a class="btn" href="#guide-${S.plan}">Continue</a></div></div>`;
  }

  // ---------- Does my work count in another province? ----------
  const COUNT = { yes: ['Counts', 'open'], part: ['Counts in part', 'limited'], no: ['Work there first', 'closed'], bar: ['Not for you', 'closed'] };
  function moving() {
    const m = S.mv;
    main.innerHTML = `
    <section style="padding-bottom:22px"><div class="wrap"><h1 tabindex="-1">Does my work count in another province?</h1><p class="lead" style="margin-top:14px">You worked in one province and want PR through another. Some programs accept that work. Others make you start again.</p>
      ${chips('mvp', [['pgwp', 'Post-graduation permit'], ['work', 'Employer-specific permit'], ['open', 'Other open permit']], m.p, 'My permit')}${chips('mvj', [['hi', 'TEER 0–3'], ['lo', 'TEER 4–5']], m.j, 'My job level')}<p class="small">Not sure of your level? <a href="#teer">Search your job</a>. These answers are for people who studied outside the province they want to move to.</p></div></section>
    <div id="mv-out"></div>
    <section id="moving-aip"><div class="wrap"><h2>The Atlantic program and the one-year rule</h2><div class="two"><div><h3>You studied outside Atlantic Canada</h3><p>You need 1 year (1,560 hours) of paid work in the last 5 years. <strong>It does not have to be in Atlantic Canada.</strong> Two years in Ontario meets this rule. The work must be at the same TEER level as the new job, or a more junior level.</p></div><div><h3>You studied in Atlantic Canada</h3><p>You can skip the year of work. Your program must be 2 years or longer, full-time, at a recognized school there. You must apply for PR less than 2 years after you finish, and have lived there for 16 of the last 24 months before you graduated.</p></div></div>
      <p><a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/atlantic-immigration/how-to-immigrate/work-experience.html">IRCC: work experience for the Atlantic program</a></p>
      <h3 style="margin-top:26px">Meeting the rule does not mean you are chosen</h3><p>Every candidate also needs a job offer from a designated employer, and the province’s support. This is who each province picks.</p>
      <table class="stack"><thead><tr><th>Province</th><th>Who it picks</th><th>Source</th></tr></thead><tbody>${LEARN.aipPicks.map(([k, t, u, o]) => `<tr><th scope="row">${provLink(k)}</th><td>${t}</td><td><a href="${u}">${o ? 'Official page' : 'News report'}</a></td></tr>`).join('')}</tbody></table></div></section>
    <section><div class="wrap narrow"><h2>Before you move</h2><ul><li>If your permit names your employer, you need a new work permit before you can start with another one. Ontario work can count, but the permit does not move with you.</li><li>A post-graduation permit lets you change employers and provinces.</li><li>You must truly plan to live in the province that nominates you.</li><li>Get the rule confirmed by the province or a licensed consultant before you quit a job. Rules change often, and these were read on ${RULES.checked}.</li></ul><p><a href="#start">Get a plan made for you</a>, or <a href="#permit">check it against your permit date</a>.</p></div></section>`;
    main.oninput = null;
    main.onclick = e => { const p = e.target.closest('[data-mvp]'), j = e.target.closest('[data-mvj]'); if (p) m.p = p.dataset.mvp; if (j) m.j = j.dataset.mvj; if (p || j) { main.querySelectorAll('[data-mvp]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mvp === m.p)); main.querySelectorAll('[data-mvj]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mvj === m.j)); draw(); save(); } };
    function draw() {
      const rows = LEARN.moving.map(r => ({ ...r, v: r[m.j][m.p][0], t: r[m.j][m.p][1], gid: m.j === 'lo' && r.lid ? r.lid : r.id })), o = { yes: 0, part: 1, no: 2, bar: 3 }, n = v => rows.filter(r => r.v === v).length;
      rows.sort((a, b) => o[a.v] - o[b.v]);
      $('#mv-out').innerHTML = `<section style="padding-top:0;border:0"><div class="wrap"><div class="say" aria-live="polite"><h3>${n('yes') > 4 ? 'Often, yes. You need a job offer there in most cases.' : 'Usually not. Most programs want you to work there first.'}</h3><p>Your work counts fully in ${n('yes')} programs, in part in ${n('part')}, and in ${n('no')} you must work there first. ${n('bar')} ${n('bar') === 1 ? 'is' : 'are'} not open to you.</p></div>
        <table class="stack mv"><thead><tr><th>Program</th><th>Your work</th><th>The rule</th><th>Source</th></tr></thead><tbody>${rows.map(r => `<tr><th scope="row"><a href="#guide-${r.gid}">${r.name}</a><small>${r.where}</small></th><td><span class="tag ${COUNT[r.v][1]}">${COUNT[r.v][0]}</span></td><td>${r.t}</td><td><a href="${r.src}">${r.official ? 'Official page' : 'Consultant page'}</a></td></tr>`).join('')}</tbody></table></div></section>`;
      explain($('#mv-out'));
    }
    draw(); explain(main);
  }

  // ---------- My permit is ending ----------
  const TZ = { AB: 'America/Edmonton', BC: 'America/Vancouver', MB: 'America/Winnipeg', NB: 'America/Moncton', NL: 'America/St_Johns', NS: 'America/Halifax', NT: 'America/Yellowknife', NU: 'America/Iqaluit', ON: 'America/Toronto', PE: 'America/Halifax', QC: 'America/Toronto', SK: 'America/Regina', YT: 'America/Whitehorse' };
  const dt = (n, long) => new Date(n * 864e5).toLocaleDateString('en-CA', { day: 'numeric', month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' });
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const span = n => { n = Math.abs(n); return n < 60 ? `${n} day${n === 1 ? '' : 's'}` : `${Math.round(n / 30.44)} months${n >= 60 && n < 400 ? ` (${n} days)` : ''}`; };
  const PDEF = { where: 'pgwp', prov: 'ON', study: 'ON', noc: '', teer: 2, exp: '12', age: '24', clb: '7', fr: '0', move: 'yes', tie: 'none' };
  const pw = () => { const o = { ...PDEF }; for (const k in PDEF) if (S.w[k] !== '' && S.w[k] !== undefined) o[k] = S.w[k]; if (o.where === 'abroad') o.where = 'pgwp'; if (!['pgwp', 'study'].includes(o.where)) o.study = ''; return o; };
  const PST = { safe: ['Fits', 'Even the slower case ends before your permit does.'], tight: ['Tight', 'The best case fits. The slower case does not.'], late: ['Too late', 'Even the best case ends after your permit does.'] };
  const based = f => `<span class="tag ${f ? 'open' : 'limited'}">${f ? 'Published times' : 'Our estimate'}</span>`;
  function permit() {
    const w = pw(), sel = (id, label, opts, v) => `<div class="f" data-pf="${id}"><label for="p-${id}">${label}</label><select id="p-${id}" data-pw="${id}">${opts.map(([a, b]) => `<option value="${a}"${String(v) === String(a) ? ' selected' : ''}>${b}</option>`).join('')}</select></div>`, provs = byName(ALL).map(k => [k, P[k].name]);
    main.innerHTML = `
    <section style="padding-bottom:26px"><div class="wrap"><h1 tabindex="-1">When does your work permit end?</h1><p class="lead" style="margin-top:14px">Enter the date. You will see which programs can still work in time, the best case with real dates, and how to keep working while you wait.</p>
      <div class="find" style="max-width:440px"><label for="p-date">Date on your permit</label><input type="date" id="p-date" value="${esc(S.px)}"></div><div id="p-sum" class="psum" aria-live="polite"></div>
      <div class="chips"><span class="lab">Just looking? Try</span>${[['3', '3 months left'], ['6', '6 months'], ['12', '1 year'], ['18', '18 months']].map(([m, t]) => `<button type="button" class="chip" data-try="${m}">${t}</button>`).join('')}</div>
      <div class="fields wide4">${sel('where', 'My permit', [['pgwp', 'Post-graduation permit'], ['work', 'Employer-specific permit'], ['open', 'Other open work permit'], ['study', 'Study permit']], w.where)}${sel('prov', 'I live in', provs, w.prov)}${sel('study', 'I studied in', provs, w.study || 'ON')}
        <div class="f"><label for="p-job">My job</label><input type="text" id="p-job" autocomplete="off" value="${esc(S.w.jobText || (w.noc ? nocName(w.noc) : ''))}" placeholder="cook, nurse, 63200"></div>
        ${sel('teer', 'Or my job level', TEER.map((t, i) => [i, `TEER ${i}: ${t[0]}`]), w.teer)}${sel('exp', 'Time with this employer', [['0', 'Not started'], ['3', 'Under 6 months'], ['6', '6 to 11 months'], ['12', '1 year'], ['24', '2 years'], ['36', '3 years or more']], w.exp)}${sel('clb', 'My English level', [['4', 'Basic (CLB 4)'], ['5', 'Fair (CLB 5)'], ['7', 'Good (CLB 7)'], ['9', 'Very good (CLB 9)'], ['0', 'No test yet']], w.clb)}${sel('move', 'I can move to another province', [['yes', 'Yes'], ['no', 'No']], w.move)}</div><div id="p-hits"></div>
      <p class="small">We also count: age ${w.age}, ${w.fr === '0' ? 'no French' : `French level ${w.fr}`}, ${{ none: 'no close family in Canada', spouse: 'a partner who is a citizen or permanent resident', mb: 'a relative or friend in Manitoba' }[w.tie]}. Change these in <a href="#start">Start here</a>. Your answers stay on this device.</p></div></section>
    <div id="p-out"></div>
    ${permitFacts()}`;
    main.oninput = e => {
      const t = e.target;
      if (t.id === 'p-date') { if (t.value && !/^20\d\d-/.test(t.value)) return; S.px = t.value; draw(); return save(); }
      if (t.id === 'p-job') { S.w.jobText = t.value; const r = C.findNoc(t.value); $('#p-hits').innerHTML = t.value.trim().length < 2 ? '' : r.jobs.length ? hitList(r.jobs.slice(0, 6)) : '<p class="small">No job found. Try a simpler word, or pick a level.</p>'; if (!t.value.trim()) { S.w.noc = ''; draw(); } return save(); }
      const k = t.dataset.pw; if (!k) return;
      S.w[k] = k === 'teer' ? Number(t.value) : t.value; if (k === 'teer') { S.w.noc = ''; S.w.jobText = ''; $('#p-job').value = ''; $('#p-hits').innerHTML = ''; }
      if (k !== 'study' && !S.w.study && ['pgwp', 'study'].includes(pw().where)) S.w.study = pw().study;
      draw(); save();
    };
    main.onclick = e => {
      const m = e.target.closest('[data-try]'), n = e.target.closest('[data-noc]');
      if (m) { const d = new Date(); d.setMonth(d.getMonth() + Number(m.dataset.try)); S.px = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; $('#p-date').value = S.px; draw(); save(); }
      if (n) { S.w.noc = n.dataset.noc; S.w.teer = Number(S.w.noc[1]); S.w.jobText = nocName(S.w.noc); $('#p-job').value = S.w.jobText; $('#p-teer').value = S.w.teer; $('#p-hits').innerHTML = ''; draw(); save(); }
      if (e.target.id === 'p-go') $('#p-out').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      copyFrom(e);
    };
    function draw() {
      const w = pw(), el = $('#p-out'); $('[data-pf=study]').hidden = !['pgwp', 'study'].includes(w.where);
      const sum = $('#p-sum');
      if (!S.px) { el.innerHTML = sum.innerHTML = ''; return; }
      const r = C.permitPlan(w, S.px, todayStr()), b = shown(r)[0];
      sum.innerHTML = `<p><strong>${r.days < 0 ? `Your permit ended ${span(r.days)} ago.` : `${span(r.days)} left.`}</strong> ${r.days < 0 ? '' : !b || b.status === 'late' ? 'No program finishes in time. Protect your right to work first.' : `Best case: ${(G.get(b.id) || b).name}, ${provName(b.prov)}.`}</p><button type="button" class="btn" id="p-go">See my dates and options</button>`;
      el.innerHTML = r.days < 0 ? expired(r) : result(r, w); explain(el);
    }
    draw();
  }
  const shown = r => r.list.filter(x => !(x.prov === 'CA' && x.sel === 3)); // leave out Express Entry when the score is below the last cut-off
  function expired(r) {
    const gone = -r.days, can = gone <= 90;
    return `<div class="hero" style="padding:36px 0"><div class="wrap"><h2 style="font-size:clamp(30px,4.4vw,44px)">Your permit ended ${span(r.days)} ago</h2><p class="lead">${can ? `You can still ask to restore your status until ${dt(r.restore, 1)}. That is ${span(r.restore - r.now)} from now.` : 'The 90 days to restore your status have passed.'}</p></div></div>
    <section><div class="wrap narrow"><h2>What to do now</h2><ol class="steps">${can ? '<li>Did you apply to extend before it ended? Then you may still be allowed to work until IRCC decides.</li><li>If you did not, stop working today. Working without permission can block your PR.</li><li>Apply to restore your status and get a new permit. The fee is $405.50.</li><li>Talk to a licensed consultant or lawyer this week.</li>' : '<li>Stop working if you have not already.</li><li>Talk to a lawyer or licensed consultant before you do anything else.</li><li>In most cases you must leave Canada and apply again from outside.</li>'}</ol><p><a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada/restore.html">IRCC: restore your status</a></p></div></section>`;
  }
  function gantt(r, list) {
    const top = Math.min(Math.max(r.end + 75, ...list.map(x => Math.min(x.safe[1], r.end + 270))), r.now + 1100), W = top - r.now, pc = n => Math.max(0, Math.min(100, (n - r.now) / W * 100));
    const ticks = []; const d = new Date(r.now * 864e5); const step = W > 760 ? 6 : W > 400 ? 3 : W > 200 ? 2 : 1;
    for (let y = d.getUTCFullYear(), m = d.getUTCMonth() + 1; ; m++) { const t = Date.UTC(y, m, 1) / 864e5; if (t > top - W * .04) break; if ((m % 12) % step === 0) ticks.push([t, MON[m % 12] + (m % 12 === 0 || !ticks.length ? ' ' + new Date(t * 864e5).getUTCFullYear() : '')]); }
    return `<div class="gt"><div class="gt-r gt-h" aria-hidden="true"><span></span><div class="gt-t">${ticks.map(([t, l]) => `<em style="left:${pc(t)}%"${pc(t) < 8 ? ' class="lft"' : ''}>${l}</em>`).join('')}</div><span></span></div>
      ${list.map(x => { const g = G.get(x.id); return `<div class="gt-r"><span><a href="#guide-${x.id}"><strong>${g ? g.name : x.name}</strong></a><small>${provName(x.prov)}</small></span><div class="gt-t" role="img" aria-label="Protected by ${dt(x.safe[0])} at best, ${dt(x.safe[1])} if slower"><i class="g-${x.status}" style="width:${pc(x.safe[0])}%"></i><i class="g-${x.status} sl" style="left:${pc(x.safe[0])}%;width:${pc(x.safe[1]) - pc(x.safe[0])}%"></i><u style="left:${pc(r.end)}%"></u></div><span><b class="st-${x.status}">${x.early ? 'Too late' : PST[x.status][0]}</b><small>${x.early ? 'Needs 4 months left' : dt(x.safe[0])}</small>${x.sel === 3 ? '<small>Harder to be picked</small>' : ''}</span></div>`; }).join('')}
      <ul class="legend" style="margin-top:14px"><li><i class="g-safe"></i>Best case</li><li><i class="g-safe sl"></i>Slower case</li><li><i style="width:3px;background:var(--ink);height:18px;border-radius:0"></i>Your permit ends</li></ul></div>`;
  }
  function result(r, w) {
    const list = shown(r), b = list[0], g = b && G.get(b.id), ok = list.filter(x => x.status !== 'late'), fits = ok.length, hard = ok.filter(x => x.sel === 3).length, pg = w.where === 'pgwp', name = x => (G.get(x.id) || x).name, late = b && b.status === 'late';
    if (!b) return `<section><div class="wrap narrow"><h2>No program fits these answers</h2><p>Try “Yes” for moving to another province, or change your job. Meanwhile, use the options below to keep your right to work.</p></div></section>${keepBox(w)}`;
    const award = b.prov === 'ATL' ? 'endorsed' : b.prov === 'RUR' ? 'recommended' : b.prov === 'CA' ? 'protected' : b.prov === 'QC' ? 'selected' : 'nominated';
    const head = late ? `Protect your right to work first` : `${name(b)}, ${provName(b.prov)}`;
    const mom = new Date((r.end + 1) * 864e5), tz = TZ[w.prov], local = mom.toLocaleString('en-CA', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: tz }).replace(/([ap])\.m\./, '$1m');
    const key = [[r.now, 'Today', `${span(r.days)} left on your permit.`],
      ...(w.where === 'work' || late ? [[r.lmiaStart[1], 'Start an LMIA for a high-wage job', 'Advertising plus 108 business days, the November 2026 average.'], [r.lmiaStart[0], 'Start an LMIA for a low-wage job', 'Advertising plus 80 business days, the November 2026 average.']] : []),
      ...(r.list.some(x => x.prov === 'NL') ? [[r.end - 122, 'Last day to apply to Newfoundland and Labrador', 'It wants at least 4 months left on your permit.']] : []),
      [r.ask30, 'IRCC’s advice: apply to extend by now', 'At least 30 days before the end.'], [r.two, 'Two-week rule starts', 'If your employer’s LMIA is still waiting, you can now apply to extend without it.'],
      [r.end, 'Your permit ends', `IRCC must get your application before midnight UTC. In ${P[w.prov].name} that is ${local}. Do it days earlier.`], [r.restore, 'Last day to restore your status', 'You cannot work during this time.']].sort((a, b) => a[0] - b[0]);
    const text = [`My permit ends ${dt(r.end, 1)} (${r.days} days left)`, '', ...(late ? [] : [`Best case: ${name(b)}, ${provName(b.prov)}`]), ...b.best.map(([t, n], i) => `- ${t}: ${dt(n)} (slower case ${dt(b.slow[i][1])})`), '', 'Key dates:', ...key.map(([n, t]) => `- ${dt(n)}: ${t}`), '', 'Estimates, not legal advice.'].join('\n');
    return `
    <div class="hero" style="padding:36px 0"><div class="wrap hero-in pm"><div><p style="margin-bottom:6px">${late ? 'No program finishes before your permit ends' : 'Your best case'}</p><h2 style="font-size:clamp(28px,4vw,42px)">${head}</h2>
      <p class="lead">${late ? `The closest is ${name(b)} in ${provName(b.prov)}. Even its best case is ${span(b.early ? b.left - (r.end - b.best.apply) : b.short)} too late.` : b.id === 'spouse' ? `Apply now. You could ask for an open work permit around ${dt(b.safe[0], 1)}.` : `You could be ${award} by ${dt(b.win[0], 1)} and have your next permit request in by ${dt(b.safe[0], 1)}.`}</p>
      <p>${late ? `${pg ? 'Get another work permit' : 'Extend your permit'} in time and these programs open up again.` : `That is <strong>${span(b.spare[0])} before</strong> your permit ends. ${PST[b.status][1]}${b.pr ? ` You could have PR around ${new Date(b.pr * 864e5).toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' })}.` : ''}`}</p>
      ${g ? `<div class="btns"><a class="btn" href="#guide-${b.id}">Open the guide</a><button type="button" class="btn ghost" data-copy="p-copy">Copy my dates</button></div>` : ''}</div>
      <div class="days"><b>${r.days}</b><span>days left</span><small>until ${dt(r.end, 1)}</small></div></div><pre id="p-copy" hidden>${esc(text)}</pre></div>
    ${r.days <= 45 ? `<section style="padding-bottom:0;border:0"><div class="wrap"><p class="note"><strong>${r.days < 3 ? 'Act today.' : 'Act this week.'}</strong> ${r.days ? `Your permit ends in ${span(r.days)}.` : 'Your permit ends today.'} ${pg ? 'A post-graduation permit usually cannot be extended, so ask for a different work permit before that day. If none fits, you can ask to stay as a visitor, but you must stop working.' : w.where === 'study' ? 'Apply to extend it, or for your post-graduation permit if you have finished, before anything else.' : 'Apply to extend it before anything else. IRCC says to do it at least 30 days early.'}</p></div></section>` : ''}
    <section><div class="wrap"><h2>Your options against the clock</h2><p>${fits ? `${fits === 1 ? '1 option' : `${fits} options`} can protect your right to work before your permit ends, if things go well.${hard ? ` For ${hard === fits ? (fits === 1 ? 'it' : 'all of them') : `${hard} of them`}, being picked is harder.` : ''}` : 'None of these can finish in time today.'} Each bar ends when you could ask for a nominee, bridging or program work permit.</p>${gantt(r, list.slice(0, 7))}
      ${list.length > 7 ? `<details><summary>${list.length - 7} more options</summary>${gantt(r, list.slice(7, 16))}</details>` : ''}${w.move === 'no' ? '<p class="small">You said you cannot move, so other provinces are left out.</p>' : ''}<p class="small">Express Entry on its own is shown only if your likely score reaches the last cut-off. Yours is about ${r.plan.crs}, and the last cut-off was ${RULES.cut.cec}.</p></div></section>
    <section><div class="wrap"><h2>${late ? 'What the closest option would look like' : 'Your best case, step by step'}</h2><p>${name(b)}, ${provName(b.prov)}. The best case means you find the job quickly and are picked in the next round. The slower case means you miss a round and meet the longest gap seen in 2026. Nobody can promise that you will be picked.</p>
      ${b.miss.length || w.clb === '0' ? `<h3>What you still need</h3><ul>${b.miss.map(t => `<li>${t}</li>`).join('')}${w.clb === '0' ? '<li>An approved language test. Book it this week, because every plan here needs it</li>' : ''}</ul>` : ''}
      <table class="stack"><thead><tr><th>Step</th><th>Best case</th><th>Slower case</th><th>Based on</th></tr></thead><tbody>${b.best.map(([t, n, f], i) => `<tr><th scope="row">${t}</th><td data-l="Best case" class="num">${dt(n)}</td><td data-l="Slower case" class="num">${dt(b.slow[i][1])}</td><td>${based(f)}</td></tr>`).join('')}${b.pr ? `<tr><th scope="row">IRCC decides and you become a permanent resident</th><td data-l="Best case" class="num">${dt(b.pr)}</td><td data-l="Slower case" class="num">${dt(b.prSlow)}</td><td>${based(1)}</td></tr>` : ''}</tbody></table>${b.note ? `<p class="small" style="margin-top:12px">${b.note}</p>` : ''}</div></section>
    <section><div class="wrap"><h2>Your key dates</h2><ul class="when kd">${key.map(([n, t, d]) => `<li class="${n < r.now ? 'past' : ''}"><b>${dt(n)}</b><span><strong>${t}</strong>${n < r.now ? ' <span class="tag">Passed</span>' : ''}<br>${d}</span></li>`).join('')}</ul><p>Check your passport too. IRCC cannot extend your permit past the day your passport ends.</p></div></section>
    ${keepBox(w)}`;
  }
  const keepBox = w => `<section><div class="wrap"><h2>How to keep your right to work</h2><p>Use these next to your PR plan. The first one matters most.</p><div class="kp">${LEARN.keep.filter(k => k[2].includes(w.where)).map(([t, d, , l], i) => `<div><h3>${i + 1}. ${t}</h3><p>${d}</p><p class="small">${l.map(([a, u]) => `<a href="${u}">${a}</a>`).join(', ')}</p></div>`).join('')}</div>${w.where === 'pgwp' ? '<p><strong>Post-graduation permits:</strong> you get one in your life, and it usually cannot be extended. If your program needs you to work longer, plan for a nominee, bridging, Atlantic or LMIA permit instead.</p>' : ''}</div></section>`;
  function permitFacts() {
    const pc = LEARN.pace, L = LEARN.lmia, bar = (t, n, max, u, s) => `<div><span>${t}${s ? `<small>${s}</small>` : ''}</span><div class="meter"><i style="width:${n / max * 100}%"></i></div><b class="num">${u}</b></div>`;
    const md = t => t ? `${+t.slice(3)} ${MON[+t.slice(0, 2) - 1]}` : '–';
    const rounds = [['Alberta Opportunity', pc['ab-opp'], 'ab-opp'], ['Alberta Rural Renewal', pc['ab-rural'], 'ab-rural'], ['Alberta Health Care Pathway', pc['ab-health'], 'ab-health'], ['Alberta Express Entry, construction', { gap: 35, max: 70, n: 9, first: '02-19' }, 'ab-ee'], ['Alberta Express Entry, farming', { gap: 23, max: 94, n: 10, first: '02-17' }, 'ab-ee'], ['Alberta Tech Pathway', pc['ab-tech'], 'ab-tech'], ['Alberta Law Enforcement', pc['ab-police'], 'ab-police'], ['BC Skilled Worker, care and building jobs', { ...pc['bc-sw'], first: '05-06' }, 'bc-sw'], ['Manitoba, skilled worker draws', pc.MB, 'mb-sw'], ['New Brunswick Skilled Worker', pc['nb-exp'], 'nb-exp'], ['New Brunswick Express Entry', pc['nb-ee'], 'nb-ee'], ['Newfoundland and Labrador', pc.NL, 'nl-sw'], ['Northwest Territories', { ...pc.NT, first: '03-25' }, 'nt-sw'], ['Nova Scotia', { monthly: 1, n: 11 }, 'ns-sw'], ['Ontario, since its June redesign', pc.ON, 'on-03'], ['Prince Edward Island', pc.PE, 'pe-sw'], ['Express Entry for nominees', { gap: 14, max: 28, n: 23, first: '01-05' }, ''], ['Express Entry, Canadian Experience Class', { ...pc.cec, first: '01-07' }, 'cec']];
    return `
    <section id="permit-facts"><div class="wrap"><h2>The facts behind these dates</h2><p>These are published numbers, checked on ${RULES.checked}. Where nobody publishes a number, the planner uses its own estimate and says so: 1 to 3 months to find a job, and 2 to 4 months for a province to decide. The slower case adds half again to a published decision time.</p>
      <h3 style="margin-top:26px">How often each program picked people in 2026</h3><div class="scroll"><table class="tight"><thead><tr><th>Program</th><th class="n">Rounds</th><th class="n">Usual gap</th><th class="n">Longest gap</th><th class="n">First round</th></tr></thead><tbody>${rounds.map(([t, p, id]) => `<tr><th scope="row">${id ? guideLink(id, t) : t}</th><td class="n">${p.n || '–'}</td><td class="n">${p.monthly ? 'Monthly' : p.n === 1 ? '–' : p.gap + ' days'}</td><td class="n">${p.n > 1 && p.max ? p.max + ' days' : '–'}</td><td class="n">${md(p.first)}</td></tr>`).join('')}</tbody></table></div><p class="small">Counted from each government’s own list of rounds to 18 December 2026. Alberta’s construction and farming rows include its 4 general priority-sector rounds, and its health row counts rounds outside Express Entry. Nova Scotia publishes a count for each month, January to November, not the dates. Manitoba and PEI counts come from news and consultant trackers. Saskatchewan has no draws for job-offer programs, and Yukon took applications from 19 to 30 January and 6 to 17 July.</p></div></section>
    <section><div class="wrap two"><div><h2>How long a province takes to decide</h2><div class="bars b2">${[['Saskatchewan, application', 14, '2 weeks', 'July to September 2026, after about 4 weeks to approve the job'], ['Alberta Health Care', 26, '26 days'], ['Alberta Rural Renewal', 32, '32 days'], ['Alberta Tourism', 35, '35 days'], ['Alberta Tech', 47, '47 days'], ['Alberta Opportunity', 68, '68 days'], ['British Columbia', 91, '3 months']].map(([t, n, u, s]) => bar(t, n, 91, u, s)).join('')}</div><p class="small">Alberta: age of the files it was assessing on 16 December 2026. New Brunswick, Nova Scotia, PEI, Newfoundland and Labrador, Ontario, Yukon and the Northwest Territories publish no time we could find. <a href="https://www.alberta.ca/aaip-processing-information">Alberta</a>, <a href="https://www.saskatchewan.ca/residents/moving-to-saskatchewan/live-in-saskatchewan/by-immigrating/saskatchewan-immigrant-nominee-program/sinp-processing-statistics">Saskatchewan</a>, <a href="https://www.welcomebc.ca/immigrate-to-b-c/skills-immigration">BC</a></p></div>
      <div><h2>How long an LMIA takes</h2><div class="bars b2">${[['Global Talent', L.talent], ['Seasonal farm workers', L.season], ['Farm jobs', L.farm], ['Low-wage jobs', L.low], ['High-wage jobs', L.high], ['To support PR', L.pr]].map(([t, n]) => bar(t, n, L.pr, `${n} days`)).join('')}</div><p class="small">Average business days in November 2026, after 14 days to 8 weeks of advertising. <a href="https://www.canada.ca/en/employment-social-development/services/foreign-workers/labour-market-impact-assessment-processing-times.html">Service Canada</a></p></div></div></section>
    <section><div class="wrap"><h2>What each province says about time left on your permit</h2><table class="stack"><thead><tr><th>Province</th><th>Rule</th><th>Source</th></tr></thead><tbody>${LEARN.left.map(([k, t, u, o]) => `<tr><th scope="row">${provLink(k)}</th><td>${t}</td><td><a href="${u}">${o ? 'Official page' : 'Consultant page'}</a></td></tr>`).join('')}</tbody></table></div></section>
    <section><div class="wrap two"><div><h2>You are not alone</h2><dl class="facts one">${LEARN.people.rows.map(([t, n]) => `<div><dt>${t}</dt><dd class="num">${n0(n)}</dd></div>`).join('')}</dl><p class="small">On ${LEARN.people.date}. These groups overlap. More than 1.18 million permits were due to end in 2026 and 2027, by IRCC’s count from July 2024, as <a href="https://moving2canada.com/features/work-permit-expiry-wave-canada/">Moving2Canada reported</a>. Source for the rest: <a href="${LEARN.people.src}">IRCC briefing to Parliament</a></p></div>
      <div><h2>Spaces and waiting lines</h2><dl class="facts one"><div><dt>Provincial nominee spaces planned for 2027</dt><dd class="num">95,000</dd></div><div><dt>Nominees waiting at IRCC, not through Express Entry</dt><dd class="num">88,800</dd></div><div><dt>Nominees waiting, through Express Entry</dt><dd class="num">14,300</dd></div><div><dt>Extra PR spaces for workers already in Canada, 2027</dt><dd class="num">Up to 100,000</dd></div><div><dt>Time to extend a work permit inside Canada</dt><dd>118 days</dd></div></dl><p class="small">The extra spaces are not a program you can apply to. <a href="https://www.canada.ca/en/immigration-refugees-citizenship/corporate/immigration-system/measures.html">IRCC measures</a>, the Levels Plan 2027–2029, and <a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/application/check-processing-times.html">IRCC processing times</a> from 7 and 9 December 2026.</p></div></div></section>`;
  }

  // ---------- Learn ----------
  const LSEC = [['how', 'How it works'], ['time', 'How long'], ['cost', 'Cost'], ['levels', 'Language and job levels'], ['jobs', 'Finding a job'], ['questions', 'Questions'], ['words', 'Word list']];
  function learn(sec) {
    const maxT = 27, T = C.TESTS;
    main.innerHTML = `
    <section style="padding-bottom:18px"><div class="wrap"><h1 tabindex="-1">PR explained in plain words</h1><p class="lead" style="margin-top:14px">New to this? Read the first part, then jump to what you need. Tap any dotted word on this site to see what it means.</p>
      <nav class="jump" aria-label="On this page">${LSEC.map(([i, t]) => `<a href="#learn-${i}">${t}</a>`).join('')}</nav></div></section>
    <section id="learn-how"><div class="wrap"><h2>How a provincial nomination works</h2><p>Two governments are involved. First a province says it wants you. Then the federal government checks you and gives you PR.</p>
      <ol class="path5"><li><b>Choose a program</b><span>One that fits your job, school or family.</span></li><li><b>Get the job or tie</b><span>Most programs ask for a job offer in the province.</span></li><li><b>Tell the province</b><span>Fill in a short form and wait to be picked.</span></li><li><b>Get nominated</b><span>Send the full application and pay the fee.</span></li><li><b>Apply to IRCC</b><span>The federal government decides. Then you are a permanent resident.</span></li></ol>
      <h3 style="margin-top:30px">The main roads to PR</h3><table class="stack"><thead><tr><th>Road</th><th>Who picks you</th><th>What matters most</th><th>Good for</th></tr></thead><tbody>
      <tr><th scope="row"><a href="#pnp">Provincial program (PNP)</a></th><td data-l="Who picks">A province</td><td data-l="What matters">A job there, and staying there</td><td data-l="Good for">Most workers and graduates</td></tr>
      <tr><th scope="row"><a href="#guide-cec">Express Entry</a></th><td data-l="Who picks">The federal government</td><td data-l="What matters">Your score: language, age, education, work</td><td data-l="Good for">High scores and French speakers</td></tr>
      <tr><th scope="row"><a href="#guide-aip">Atlantic program</a></th><td data-l="Who picks">An approved employer, then the province</td><td data-l="What matters">A job in one of 4 Atlantic provinces</td><td data-l="Good for">Atlantic graduates, TEER 0–4 workers</td></tr>
      <tr><th scope="row"><a href="#guide-rcip">Rural community program</a></th><td data-l="Who picks">A small community</td><td data-l="What matters">A job in one of 14 communities</td><td data-l="Good for">Any job level, from January 2027</td></tr>
      <tr><th scope="row"><a href="#guide-spouse">Family sponsorship</a></th><td data-l="Who picks">Your spouse or partner applies for you</td><td data-l="What matters">A real relationship</td><td data-l="Good for">Partners of citizens and permanent residents</td></tr></tbody></table></div></section>
    <section id="learn-time"><div class="wrap"><h2>How long IRCC takes</h2><p>This is only the last step. The time to find a job and be picked by a province comes before it.</p><div class="bars">${LEARN.times.map(([t, m, n]) => `<div><span>${t}<small>${n0(n)} people waiting</small></span><div class="meter"><i style="width:${m / maxT * 100}%"></i></div><b class="num">${m} months</b></div>`).join('')}</div><p class="small">From <a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/application/check-processing-times.html">IRCC’s processing times</a>, updated 7 December 2026. They change every month.</p></div></section>
    <section id="learn-cost"><div class="wrap two"><div><h2>What it costs</h2><p>Pick a province and your family size. Prices for tests, credential reports and medical exams are set by private companies, so they are ranges.</p><div class="f" style="max-width:340px"><label for="l-prov">Province</label><select id="l-prov">${byName(C.ranked).map(k => `<option value="${k}"${k === S.lp ? ' selected' : ''}>${P[k].name}</option>`).join('')}</select></div><ul style="margin-top:20px"><li>You do not pay everything at once. The federal fees come after the nomination.</li><li>IRCC can refund the $600 right of PR part if it refuses you.</li><li>You never pay an employer for a job.</li></ul></div><div id="l-cost"></div></div></section>
    <section id="learn-levels"><div class="wrap"><h2>Language levels</h2><p>Programs use your lowest score of the four skills. Scores below are the minimum for each level, in this order: reading, writing, listening, speaking.</p><table class="stack"><thead><tr><th>Level</th><th>What it means</th><th>IELTS General</th><th>CELPIP</th><th>PTE Core</th></tr></thead><tbody>${[4, 5, 6, 7, 8, 9, 10].map(l => `<tr><th scope="row">CLB ${l}</th><td>${LEARN.levels[l]}</td><td data-l="IELTS" class="num">${T.ielts[l].map(n1).join(', ')}</td><td data-l="CELPIP" class="num">${l} in each</td><td data-l="PTE Core" class="num">${T.pte[l].join(', ')}</td></tr>`).join('')}</tbody></table>
      <h2 style="margin-top:36px">Job levels (TEER)</h2><p>Look at the second digit of your NOC code. That is your TEER.</p><table class="stack"><thead><tr><th>TEER</th><th>Usually needs</th><th>Examples</th></tr></thead><tbody>${[['Restaurant manager, IT manager'], ['Accountant, engineer, registered nurse, software developer'], ['Electrician, bookkeeper, licensed practical nurse, food service supervisor'], ['Cook, truck driver, nurse aide, dental assistant'], ['Retail salesperson, receptionist, security guard, home support worker'], ['Cashier, cleaner, kitchen helper, farm labourer']].map((x, i) => `<tr><th scope="row">TEER ${i}: ${TEER[i][0]}</th><td data-l="Needs">${TEER[i][1]}</td><td data-l="Examples">${x[0]}</td></tr>`).join('')}</tbody></table><p style="margin-top:14px"><a href="#teer">Find the code for your job</a></p></div></section>
    <section id="learn-jobs"><div class="wrap two"><div><h2>Finding a job that leads to PR</h2><ol class="steps"><li>Pick 2 or 3 provinces that fit your job. The <a href="#teer">TEER search</a> ranks them.</li><li>Search the official job sites. Each province guide links to them.</li><li>Look for full-time, permanent jobs. Part-time, seasonal and contract jobs usually do not count.</li><li>Ask about PR support after a good first interview, not in your first message to a recruiter.</li><li>Check that the employer meets the province’s rules for age and size.</li><li>Get the offer in writing: title, duties, wage, hours and location.</li></ol><h3>Signs of a scam</h3><ul><li>They ask you to pay for the job or the offer letter.</li><li>They promise a nomination or PR. Nobody can promise that.</li><li>They write from a free email address and never meet you.</li></ul></div><div><h2>A message to send after your interview</h2><pre class="msg" id="msg">${esc(LEARN.message(''))}</pre><button type="button" class="btn ghost" data-copy="msg">Copy message</button></div></div></section>
    <section id="learn-questions"><div class="wrap narrow"><h2>Common questions</h2><div class="faq">${LEARN.faq.map(([q, a, l]) => `<details><summary>${q}</summary><p>${a}</p>${l ? `<p class="small"><a href="${l[1]}">${l[0]}</a></p>` : ''}</details>`).join('')}</div></div></section>
    <section id="learn-words"><div class="wrap"><h2>Word list</h2><dl class="words">${Object.entries(LEARN.terms).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([, [t, f, d]]) => `<div><dt>${t}${f ? ` <span>${f}</span>` : ''}</dt><dd>${d}</dd></div>`).join('')}</dl></div></section>`;
    const rep = () => G.list.find(x => x.prov === S.lp && x.offer === 'job' && !['closed', 'paused'].includes(x.status) && LEARN.fee(x)) || G.list.find(x => x.prov === S.lp && x.offer === 'job');
    bindCost($('#l-cost'), rep());
    main.oninput = e => { if (e.target.id === 'l-prov') { S.lp = e.target.value; bindCost($('#l-cost'), rep()); save(); } const f = e.target.dataset.fam; if (f) { S.fam[f] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value); bindCost($('#l-cost'), rep()); $(`[data-fam="${f}"]`).focus(); save(); } };
    main.onclick = copyFrom;
    if (sec && $('#learn-' + sec)) requestAnimationFrame(() => $('#learn-' + sec).scrollIntoView());
  }

  // ---------- Compare ----------
  function compare() {
    const opt = v => byName(C.ranked).map(k => `<option value="${k}"${k === v ? ' selected' : ''}>${P[k].name}</option>`).join('');
    main.innerHTML = `<section style="padding-bottom:20px"><div class="wrap"><h1 tabindex="-1">Compare provinces</h1><p class="lead" style="margin:14px 0 22px">Pick up to three and see them side by side.</p><div class="fields wide4">${[0, 1, 2].map(i => `<div class="f"><label for="cp-${i}">Province ${i + 1}</label><select id="cp-${i}" data-cp="${i}">${opt(S.cp[i])}</select></div>`).join('')}</div></div></section><section style="padding-top:20px;border:0"><div class="wrap"><table class="cmp" id="cmp"></table></div></section>`;
    const draw = () => {
      const ks = S.cp, pos = id => { const l = C.rank(C.PRESETS[id][1]).map(r => r.k); return k => `${l.indexOf(k) + 1} of 11`; };
      const rows = [['Overall rank', pos('all')], ['Rank for its own graduates', pos('stay')], ['Rank for graduates who move there', pos('move')], ['Rank for TEER 4–5 jobs', pos('semi')], ['Rank with no job offer', pos('nojob')], ['People landing each year', k => n0(C.stats[k].avg)], ['For every 1,000 residents', k => n1(C.stats[k].per1k)], ['Programs you can use today', k => G.list.filter(g => g.prov === k && ['open', 'limited', 'full'].includes(g.status)).length], ['Provincial fee', k => { const g = G.list.find(x => x.prov === k && x.offer === 'job' && LEARN.fee(x)); return g ? $$$(LEARN.fee(g)) : 'Not stated'; }], ['Time for the province to decide', k => LEARN.decide[k] ? LEARN.decide[k][1] : 'Not published'], ['If you studied there', k => P[k].rules.in[1]], ['If you studied elsewhere', k => P[k].rules.out[1]], ['TEER 4–5 jobs', k => P[k].rules.semi[1]], ['Without a job offer', k => P[k].rules.nojob[1]], ['Best for', k => P[k].best[0]], ['Watch out for', k => P[k].watch[0]]];
      $('#cmp').innerHTML = `<thead><tr><th></th>${ks.map(k => `<th scope="col">${provLink(k)}</th>`).join('')}</tr></thead><tbody>${rows.map(([t, f]) => `<tr><th scope="row">${t}</th>${ks.map(k => `<td>${f(k)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    };
    main.oninput = e => { const i = e.target.dataset.cp; if (i === undefined) return; S.cp[i] = e.target.value; draw(); save(); };
    main.onclick = null; draw();
  }

  // ---------- Tap a word to see what it means ----------
  const TW = Object.entries(LEARN.terms).flatMap(([k, t]) => t[3].map(w => [w, k])).sort((a, b) => b[0].length - a[0].length);
  const TRE = new RegExp(`(?<![\\w-])(${TW.map(x => x[0].replace(/[-]/g, '\\-')).join('|')})(?![\\w-])`, 'g'), TK = Object.fromEntries(TW);
  function explain(root) {
    if (!root) return;
    const secs = root.matches('section') ? [root] : [...root.querySelectorAll('section, .hero, .phead')]; if (!secs.length) secs.push(root);
    for (const s of secs) {
      const seen = new Set($$('.term', s).map(e => e.dataset.term)), nodes = [], tw = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
      while (tw.nextNode()) nodes.push(tw.currentNode);
      for (const n of nodes) {
        const el = n.parentElement; if (!n.data.trim() || !el || el.closest('a,button,h1,h2,h3,h4,select,option,summary,.tag,svg,thead,.pos,.msg,.words,datalist,.big') || (el.closest('label') && !el.closest('.todo'))) continue;
        const text = n.data; let last = 0, frag = null; TRE.lastIndex = 0;
        for (let m; (m = TRE.exec(text));) {
          const k = TK[m[1]]; if (seen.has(k)) continue; seen.add(k);
          frag = frag || document.createDocumentFragment(); frag.append(text.slice(last, m.index));
          const b = document.createElement('button'); b.type = 'button'; b.className = 'term'; b.dataset.term = k; b.textContent = m[1]; b.setAttribute('aria-label', `${m[1]}, what is this?`); frag.append(b); last = m.index + m[1].length;
        }
        if (frag) { frag.append(text.slice(last)); n.replaceWith(frag); }
      }
    }
  }
  const pop = $('#pop');
  function closePop() { if (!pop.hidden) { pop.hidden = true; const b = $('.term[aria-expanded=true]'); if (b) b.removeAttribute('aria-expanded'); } }
  document.addEventListener('click', e => {
    const b = e.target.closest('.term');
    if (!b) { if (!e.target.closest('#pop') || e.target.closest('a')) closePop(); return; }
    e.preventDefault(); e.stopPropagation();
    const was = b.getAttribute('aria-expanded'); closePop(); if (was) return;
    const [t, f, d] = LEARN.terms[b.dataset.term];
    pop.innerHTML = `<strong>${t}</strong>${f ? `<em>${f}</em>` : ''}<p>${d}</p><a href="#learn-words">See all words</a>`; pop.hidden = false; b.setAttribute('aria-expanded', 'true');
    const r = b.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(12, Math.min(document.documentElement.clientWidth - w - 12, r.left)) + 'px';
    pop.style.top = scrollY + (r.bottom + h + 16 > innerHeight && r.top > h + 16 ? r.top - h - 8 : r.bottom + 8) + 'px';
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const b = $('.term[aria-expanded=true]'); closePop(); if (b) b.focus(); } });

  // ---------- TEER search ----------
  const TEER = [['Management', 'Managers of any kind'], ['University', 'Jobs that usually need a degree'], ['College or supervisor', '2 years of college, an apprenticeship, or supervising'], ['Short college or training', 'Under 2 years of college, or 6 months of training'], ['High school', 'High school or a few weeks of training'], ['Short demonstration', 'No formal education needed']];
  const SIT = [['pgwp', 'Post-graduation permit'], ['work', 'Employer-specific permit'], ['open', 'Other open work permit'], ['abroad', 'Outside Canada, no permit']];
  const lower = t => /^(TEER|PEI|PGWP|NB|NS|BC|MB|SK|AB|Alberta|Manitoba|Saskatchewan|Nova|New|British|Ontario|Quebec|French|Memorial|International|NWT|TEER|Canada|Vancouver|Express|Atlantic|UPEI)/.test(t) ? t : t[0].toLowerCase() + t.slice(1);
  function teer() {
    const f = S.find, sel = (id, label, opts) => `<div class="f" data-w="${id}"><label for="t-${id}">${label}</label><select id="t-${id}" data-t="${id}">${opts.map(([a, b]) => `<option value="${a}"${String(f[id]) === String(a) ? ' selected' : ''}>${b}</option>`).join('')}</select></div>`;
    main.innerHTML = `
    <section style="padding-bottom:26px"><div class="wrap"><h1 tabindex="-1">Best province for your TEER or job</h1><p class="lead" style="margin-top:14px">Type a TEER level, a five-digit NOC code or a job title. Every province is ranked for that job.</p>
      <div class="find"><label for="t-q">TEER, NOC code or job title</label><input type="text" id="t-q" autocomplete="off" value="${esc(f.q)}" placeholder="4, 65201 or barista"><div id="t-hits" aria-live="polite"></div></div>
      <fieldset class="chips" style="margin-bottom:22px"><legend>Or pick a level</legend>${TEER.map((t, i) => `<button type="button" class="chip" data-lvl="${i}" title="${t[1]}">TEER ${i}: ${t[0]}</button>`).join('')}</fieldset>
      <div class="fields wide4">${sel('sit', 'My status', SIT)}${sel('study', 'Where I studied', byName(ALL.filter(k => k !== 'NU')).map(k => [k, P[k].name]))}${sel('exp', 'Experience in this job', [['0', 'None yet'], ['1', '1 year'], ['2', '2 years'], ['3', '3 years'], ['5', '5 years or more']])}${sel('clb', 'My English level', [['4', 'CLB 4'], ['5', 'CLB 5'], ['6', 'CLB 6'], ['7', 'CLB 7'], ['8', 'CLB 8'], ['9', 'CLB 9'], ['10', 'CLB 10 or higher']])}
        <div class="f"><label for="t-wage">Hourly wage, if you know it ($)</label><input type="number" id="t-wage" data-t="wage" inputmode="decimal" min="15" max="500" step="0.5" value="${esc(f.wage)}"></div><label class="ck"><input type="checkbox" data-t="fr"${f.fr ? ' checked' : ''}>I speak French at NCLC 7 or higher</label></div></div></section>
    <div id="t-out"></div>`;
    main.oninput = e => {
      if (e.target.id === 't-q') { f.q = e.target.value; hits(); return save(); }
      const k = e.target.dataset.t; if (!k) return; f[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; draw(); save();
    };
    main.onkeydown = e => { if (e.target.id === 't-q' && e.key === 'Enter') { e.preventDefault(); const r = C.findNoc(f.q); if (r.jobs[0]) pick(r.jobs[0].code); } };
    main.onclick = e => {
      const l = e.target.closest('[data-lvl]'), j = e.target.closest('[data-noc]');
      if (l) { f.teer = Number(l.dataset.lvl); f.noc = ''; f.q = ''; $('#t-q').value = ''; $('#t-hits').innerHTML = ''; draw(); save(); }
      if (j) pick(j.dataset.noc);
    };
    function pick(code) { const n = nocOf(code); f.noc = code; f.teer = Number(code[1]); f.q = `${code} ${n.title}`; $('#t-q').value = f.q; $('#t-hits').innerHTML = ''; draw(); save(); }
    function hits() {
      const r = C.findNoc(f.q);
      if (r.teer !== null) { f.teer = r.teer; f.noc = ''; $('#t-hits').innerHTML = ''; return draw(); }
      if (r.jobs.length === 1 && /^\d{5}/.test(f.q.trim())) { f.noc = r.jobs[0].code; f.teer = Number(f.noc[1]); $('#t-hits').innerHTML = ''; return draw(); }
      $('#t-hits').innerHTML = f.q.trim().length < 2 ? '' : r.jobs.length ? hitList(r.jobs) : '<p class="small" style="margin:10px 0 0">No job found. Try a simpler word, such as cook or driver.</p>';
    }
    function draw() {
      const r = C.teerRank(f), n = f.noc && nocOf(f.noc), ok = r.rows.filter(x => x.best), top = ok.slice(0, 3), what = n ? `${n.title} (NOC ${n.code}, TEER ${r.teer})` : `TEER ${r.teer} jobs`;
      $('[data-w=study]').hidden = f.sit !== 'pgwp';
      $$('[data-lvl]').forEach(b => b.setAttribute('aria-pressed', !f.noc && Number(b.dataset.lvl) === r.teer));
      const when = x => x.wait > 0 ? `after ${x.wait} months of work` : 'as soon as you have the job';
      const first = top[0];
      $('#t-out').innerHTML = `
      <div class="hero" style="padding:36px 0"><div class="wrap hero-in"><div aria-live="polite"><p style="margin-bottom:8px">Best for ${esc(what)}</p><h2 style="font-size:clamp(30px,4.4vw,44px)">${P[first.k].name}</h2><p class="lead">${first.best.name}. You can apply ${when(first.best)}.</p><p>Next: ${top.slice(1).map(x => P[x.k].name).join(', then ')}.</p></div>
        <nav class="map" aria-label="Provinces ranked for this job">${mapHtml(ok, 'Not open or no program')}</nav></div></div>
      <section><div class="wrap"><h2>All provinces for this job</h2><p>Sorted by how soon you could apply and how hard selection is, then by how many programs take you and how many spaces the province has.</p>
        <ol class="ranks">${r.rows.map((x, i) => provRow(x, i, when)).join('')}</ol>
        <p class="small" style="margin-top:16px">Ranking method: 55% time and difficulty of the easiest program, 15% number of programs open to you, 15% total spaces, 15% spaces per resident. This is this guide’s own method. It assumes you are 30, ${r.teer <= 1 ? 'hold a degree' : r.teer <= 3 || f.sit === 'pgwp' ? 'hold a 2-year diploma' : 'finished high school'}, earn $${r.base.wage} an hour and would work outside the biggest city.${r.qc.status !== 'no' ? ' Quebec is open to you too, through its own system.' : ' Quebec is left out, because it needs strong French.'}</p></div></section>
      <section><div class="wrap"><h2>Every TEER level at a glance</h2><p>Scores out of 100 for your situation, without a specific job.</p><div class="scroll"><table class="heat"><thead><tr><th>Province</th>${TEER.map((_, i) => `<th>TEER ${i}</th>`).join('')}</tr></thead><tbody>${grid()}</tbody></table></div></div></section>`;
      explain($('#t-out'));
    }
    function grid() {
      const cols = TEER.map((_, t) => Object.fromEntries(C.teerRank({ ...f, noc: '', teer: t, wage: '' }).rows.map(x => [x.k, x.score])));
      const avg = k => cols.reduce((a, c) => a + c[k], 0);
      return C.ranked.slice().sort((a, b) => avg(b) - avg(a)).map(k => `<tr><th scope="row">${provLink(k)}</th>${cols.map(c => `<td style="background:color-mix(in srgb,var(--red) ${Math.round(c[k] * .4)}%,transparent)">${Math.round(c[k])}</td>`).join('')}</tr>`).join('');
    }
    if (f.q && !f.noc) hits();
    draw();
  }
  function provRow(x, i, when) {
    const own = x.routes, b = x.best;
    return `<li class="tr"><div class="rk"><b>${b ? i + 1 : '–'}</b><div><h3><a href="#province-${x.k.toLowerCase()}">${P[x.k].name}</a></h3>${b ? `<p>${guideLink(b.id, b.name)}: apply ${when(b)}.${b.proj && b.proj.cut ? ` Likely score ${b.proj.value}, last cut-off ${b.proj.cut}.` : ''}${G.get(b.id).status !== 'open' ? ' ' + tag(G.get(b.id).status) : ''}</p>` : `<p>No program is open for this job and situation.</p>`}</div><div class="rk-score">${b ? `<div><span>Score</span><strong class="num">${Math.round(x.score)} of 100</strong></div>${meter(x.score, 100)}` : ''}</div></div>
      <details><summary>${own.length ? `What it takes in ${P[x.k].name}` : 'Why not'}</summary>${own.map(r => `<div class="route"><h4>${guideLink(r.id, r.name)}</h4><ul>${r.miss.map(m => `<li>${m.replace(/ \(you have [^)]*\)/g, '')}</li>`).join('')}</ul>${r.note ? `<p>${r.note}</p>` : ''}</div>`).join('')}${x.closed.length ? `<p style="margin-top:12px"><strong>Closed to you</strong></p><ul>${x.closed.map(c => `<li>${guideLink(c.id, c.name)}: ${c.why}</li>`).join('')}</ul>` : ''}</details></li>`;
  }

  // ---------- Pathways ----------
  function pathways() {
    const kinds = ['All', 'Work', 'Province', 'Family', 'Humanitarian', 'Business'];
    main.innerHTML = `
    <section><div class="wrap"><h1 tabindex="-1">Every way to get PR in Canada</h1><p class="lead" style="margin:14px 0 24px">Federal, regional and family routes first, then all ${G.list.filter(g => P[g.prov]).length} provincial programs, each with its own guide.</p>
      ${chips('kind', kinds.map(k => [k, k]), S.kind, 'Show')}<div id="paths"></div></div></section>
    <section><div class="wrap"><h2>Provincial programs</h2><div class="f" style="max-width:440px;margin-bottom:18px"><label for="q">Search by province, job or word</label><input type="text" id="q" value="${esc(S.q)}" placeholder="health, graduate, Saskatchewan"></div><p class="count" id="q-n" aria-live="polite"></p><table class="stack" id="q-t"></table></div></section>`;
    const list = () => { $('#paths').innerHTML = RULES.paths.filter(p => S.kind === 'All' || p[2] === S.kind).map(([n, st, , who, rule, now, url]) => `<article class="path"><div><h3>${n}</h3><p><strong>${who}.</strong> ${rule}.</p></div><div class="side">${tag(st)}<span>${now}</span><a href="${url}">${/cicnews/.test(url) ? 'News report' : 'Official page'}</a></div></article>`).join(''); };
    const table = () => {
      const q = S.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const rows = G.list.filter(g => P[g.prov]).filter(g => q.every(w => [P[g.prov].name, g.name, g.who, g.short, levels(g.teer)].join(' ').toLowerCase().includes(w)));
      $('#q-n').textContent = rows.length === 1 ? '1 program' : `${rows.length} programs`;
      $('#q-t').innerHTML = rows.length ? `<thead><tr><th>Program</th><th>Province</th><th>For</th><th>Main rules</th><th>Status</th></tr></thead><tbody>${rows.map(g => `<tr><th scope="row">${guideLink(g.id, g.name)}</th><td data-l="Province">${provLink(g.prov)}</td><td data-l="For">${g.who}</td><td data-l="Rules">${g.short}</td><td>${tag(g.status)}</td></tr>`).join('')}</tbody>` : '<tbody><tr><td>Nothing matches. Try a shorter word.</td></tr></tbody>';
    };
    main.onclick = e => { const b = e.target.closest('[data-kind]'); if (!b) return; S.kind = b.dataset.kind; $$('[data-kind]').forEach(x => x.setAttribute('aria-pressed', x === b)); list(); save(); };
    main.oninput = e => { if (e.target.id === 'q') { S.q = e.target.value; table(); save(); } };
    list(); table();
  }

  // ---------- Data ----------
  function data() {
    const T = Object.fromEntries(ALL.map(k => [k, IRCC.years.map((_, i) => IRCC.prov[k].pnp[i] + IRCC.prov[k].aip[i])]));
    const ks = C.ranked.slice().sort((a, b) => C.stats[b].total - C.stats[a].total), max = Math.max(...ks.flatMap(k => T[k]));
    const sum = i => ks.reduce((a, k) => a + T[k][i], 0), r26 = RULES.rounds2026;
    main.innerHTML = `
    <section><div class="wrap"><h1 tabindex="-1">Twelve years of PR data</h1><p class="lead" style="margin-top:14px">From IRCC’s open data files, January 2015 to October 2026. Provinces landed ${n0(sum(0))} people through nominee and Atlantic programs in 2015 and ${n0(sum(9))} in 2024.</p>
      <h2 style="margin-top:34px">People landing by province</h2><div class="scroll"><table class="heat"><caption>Nominee and Atlantic programs together. Darker means more people. 2026 covers January to October.</caption><thead><tr><th>Province</th>${IRCC.years.map(y => `<th>${y}</th>`).join('')}<th>Total</th></tr></thead><tbody>${ks.map(k => `<tr><th scope="row">${provLink(k)}</th>${T[k].map(v => `<td style="background:color-mix(in srgb,var(--red) ${Math.round(Math.sqrt(v / max) * 38)}%,transparent)">${n0(v)}</td>`).join('')}<td><strong>${n0(C.stats[k].total)}</strong></td></tr>`).join('')}</tbody></table></div></div></section>
    <section><div class="wrap"><h2>Express Entry cut-offs in 2026</h2><p>French speakers were invited with about 100 fewer points than the Canadian Experience Class. The line marks 3 November, when new high-wage points began.</p><div id="c-cut"></div>
      <details><summary>All ${r26.length} rounds of 2026</summary><div class="scroll"><table><thead><tr><th>Date</th><th>Round</th><th class="n">Invitations</th><th class="n">Cut-off</th></tr></thead><tbody>${r26.map(r => `<tr><td class="num">${day(r.d)}</td><td>${r.t === 'CEC' ? 'Canadian Experience Class' : r.t === 'PNP' ? 'Provincial nominees' : r.t}</td><td class="n">${n0(r.i)}</td><td class="n">${r.c}</td></tr>`).join('')}</tbody></table></div><p class="small">Provincial nominee cut-offs include the 600 points a nomination adds.</p></details></div></section>
    <section><div class="wrap"><h2>Middle cut-off each year</h2><p>Half of that year’s rounds were lower and half were higher. Gaps are years without that type of round.</p><div id="c-year"></div></div></section>
    <section><div class="wrap two"><div><h2>Spaces planned for 2027</h2>${RULES.levels.map(([t, v]) => `<div class="sc"><div class="sc-h"><span>${t}</span><b>${n0(v)}</b></div>${meter(v, 100000)}</div>`).join('')}<p class="small" style="margin-top:12px">Canada plans 380,000 new permanent residents a year from 2027 to 2029. The PNP can run from 83,000 to 106,000 in 2027.</p></div>
      <div><h2>Graduates who became PRs</h2><p>Post-graduation permit holders landing through the nominee or Atlantic program each year, per 100 post-secondary students in the province.</p>${ks.filter(k => C.stats[k].yield !== null).sort((a, b) => C.stats[b].yield - C.stats[a].yield).map(k => `<div class="sc" style="padding:8px 0"><div class="sc-h" style="margin-bottom:5px"><span>${P[k].name}</span><b>${n1(C.stats[k].yield)}</b></div>${meter(C.stats[k].yield, 30)}</div>`).join('')}<p class="small" style="margin-top:12px">Average of 2022 to 2024. Graduates are counted where they landed, which may not be where they studied.</p></div></div></section>`;
    const cat = r26.filter(r => !['CEC', 'French', 'PNP'].includes(r.t)), pt = r => ({ x: yday(r.d), y: r.c, t: `${day(r.d)}: ${r.t === 'CEC' ? 'Canadian Experience Class' : r.t}`, s: [['Cut-off', r.c], ['Invitations', n0(r.i)]] });
    plot($('#c-cut'), [['Canadian Experience Class', r26.filter(r => r.t === 'CEC').map(pt), 'c1', 1], ['French speakers', r26.filter(r => r.t === 'French').map(pt), 'c2', 1], ['Job categories', cat.map(pt), 'c3', 0]], { x: [0, 365], y: [150, 600], step: 75, ticks: ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'].map((m, i) => [yday(String(i * 2 + 1).padStart(2, '0') + '-01'), m]), mark: yday('11-03') });
    plot($('#c-year'), Object.entries(RULES.cutYears).map(([t, o], i) => [t, Object.entries(o).map(([y, c]) => ({ x: +y, y: c, t: `${t}, ${y}`, s: [['Middle cut-off', c]] })), 'c' + [4, 1, 2][i], 1]), { x: [2014.6, 2026.4], y: [380, 560], step: 30, ticks: [2015, 2017, 2019, 2021, 2023, 2025].map(y => [y, y]), gap: 1 });
  }
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = d => `${+d.slice(3)} ${MON[+d.slice(0, 2) - 1]}`, yday = d => (Date.UTC(2026, +d.slice(0, 2) - 1, +d.slice(3)) - Date.UTC(2026, 0, 1)) / 864e5;

  // ---------- Sources ----------
  function sources() {
    main.innerHTML = `<section><div class="wrap"><h1 tabindex="-1">Sources and limits</h1><p class="lead" style="margin-top:14px">Rules were checked on ${RULES.checked}. Landing numbers run to ${IRCC.through}.</p>
      <h2 style="margin-top:32px">What to be careful about</h2><ul>
      <li><strong>Four provinces were not read directly.</strong> The official sites of Ontario, Manitoba, Prince Edward Island and Yukon block automated reading. Their rules come from immigration news and consultant pages, and can contain mistakes.</li>
      <li><strong>Rules scores are opinions.</strong> The statistics are official. The 0 to 10 scores for how open the rules are belong to this guide, with a reason beside each one.</li>
      <li><strong>The TEER ranking is an estimate.</strong> It uses the published rules for each job code, but provinces can change priorities in any round.</li>
      <li><strong>Costs are ranges.</strong> Government fees are exact. Test, credential and medical prices are set by private companies and change by city.</li>
      <li><strong>Guides are a starting point.</strong> Provinces can ask for papers that are not on these lists. Always use the official checklist too.</li>
      <li><strong>Graduates are counted where they landed.</strong> IRCC does not publish the province where each new permanent resident studied.</li>
      <li><strong>Small numbers are rounded.</strong> IRCC rounds to the nearest 5 and hides counts from 1 to 5, which are treated as 0 here.</li>
      <li><strong>A calculator is an estimate.</strong> IRCC and the provinces decide the final score from your documents.</li></ul></div></section>
      ${RULES.sources.map(([t, l]) => `<section><div class="wrap"><h2>${t}</h2><ul>${l.map(([a, u]) => `<li><a href="${u}">${a}</a></li>`).join('')}</ul></div></section>`).join('')}
      <section><div class="wrap"><h2>Official provincial pages</h2><div class="two">${ALL.map(k => `<div><h3>${P[k].name}</h3><ul>${P[k].links.map(([a, u]) => `<li><a href="${u}">${a}</a></li>`).join('')}</ul></div>`).join('')}</div></div></section>`;
  }

  // ---------- Charts ----------
  const tip = $('#tip');
  function showTip(e, title, rows) {
    tip.innerHTML = `<b>${esc(title)}</b>${rows.map(([a, b]) => `<span><em style="font-style:normal">${esc(a)}</em>${esc(b)}</span>`).join('')}`; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14)) + 'px'; tip.style.top = Math.max(8, e.clientY - h - 14) + 'px';
  }
  const hideTip = () => { tip.hidden = true; };
  let redraw = [];
  const live = (el, fn) => { fn(); redraw.push([el, fn]); };
  const legend = s => s.length > 1 ? `<ul class="legend">${s.map(([t, , c]) => `<li><i style="background:var(--${c})"></i>${t}</li>`).join('')}</ul>` : '';
  function nice(max) { const p = 10 ** Math.floor(Math.log10(max || 1)); return [1, 2, 2.5, 5, 10].map(m => m * p).find(s => max / s <= 4.5) || 10 * p; }

  function stacked(el, xs, series) {
    el.innerHTML = `${legend(series)}<div class="chart" role="img" aria-label="Stacked bars by year. The table below has every value."></div><p class="small">2026 covers January to October.${series.length === 1 ? ' ' + series[0][0] + '.' : ''}</p><details><summary>Show as a table</summary><div class="scroll"><table><thead><tr><th>Year</th>${series.map(s => `<th class="n">${s[0]}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>${xs.map((x, i) => `<tr><th scope="row">${x}${x === 2026 ? ' (to Oct)' : ''}</th>${series.map(s => `<td class="n">${n0(s[1][i])}</td>`).join('')}<td class="n"><strong>${n0(series.reduce((a, s) => a + s[1][i], 0))}</strong></td></tr>`).join('')}</tbody></table></div></details>`;
    const box = $('.chart', el), tot = xs.map((_, i) => series.reduce((a, s) => a + s[1][i], 0)), st = nice(Math.max(...tot)), top = Math.ceil(Math.max(...tot, 1) / st) * st;
    live(box, () => {
      const W = box.clientWidth, H = 300, L = 54, B = 26, T = 22, y = v => T + (H - T - B) * (1 - v / top), step = (W - L) / xs.length, bw = Math.min(46, step * .68);
      let g = ''; for (let v = 0; v <= top; v += st) g += `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${n0(v)}</text>`;
      const peak = tot.indexOf(Math.max(...tot));
      xs.forEach((x, i) => {
        const cx = L + step * (i + .5); let a = 0;
        series.forEach(([, v, c], j) => { if (!v[i]) return; const y1 = y(a), y0 = y(a + v[i]); a += v[i]; const last = !series.slice(j + 1).some(s => s[1][i]), h = Math.max(1, y1 - y0 - (last ? 0 : 2)), r = last ? Math.min(4, h) : 0, l = cx - bw / 2, t = y1 - h; g += `<path fill="var(--${c})" d="M${l} ${y1}V${t + r}Q${l} ${t} ${l + r} ${t}H${l + bw - r}Q${l + bw} ${t} ${l + bw} ${t + r}V${y1}Z"/>`; });
        if (i === peak || i === xs.length - 1) g += `<text class="lbl" x="${cx}" y="${y(tot[i]) - 7}" text-anchor="middle">${n0(tot[i])}</text>`;
        if (W > 620 || i % 2 === 1) g += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${x}</text>`;
        g += `<rect data-i="${i}" x="${L + step * i}" y="0" width="${step}" height="${H}" fill="transparent"/>`;
      });
      box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}">${g}</svg>`;
    });
    box.onpointermove = box.onpointerdown = e => { const i = e.target.dataset.i; if (i === undefined) return hideTip(); showTip(e, xs[i] + (xs[i] === 2026 ? ', January to October' : ''), [...series.map(s => [s[0], n0(s[1][i])]), ['Total', n0(tot[i])]]); };
    box.onpointerleave = hideTip;
  }

  function plot(el, series, o) {
    el.innerHTML = `${legend(series)}<div class="chart" role="img" aria-label="Cut-off scores over time"></div>`;
    const box = $('.chart', el); let pts = [];
    live(box, () => {
      const W = box.clientWidth, H = 330, L = 42, B = 28, T = 12, R = 10, x = v => L + (W - L - R) * (v - o.x[0]) / (o.x[1] - o.x[0]), y = v => T + (H - T - B) * (1 - (v - o.y[0]) / (o.y[1] - o.y[0]));
      let g = ''; pts = [];
      for (let v = o.y[0]; v <= o.y[1]; v += o.step) g += `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${v}</text>`;
      o.ticks.forEach(([v, t]) => { g += `<text x="${x(v)}" y="${H - 6}" text-anchor="middle">${t}</text>`; });
      if (o.mark) g += `<line x1="${x(o.mark)}" x2="${x(o.mark)}" y1="${T}" y2="${H - B}" stroke="var(--ink)" stroke-width="1.5"/><text x="${x(o.mark) - 7}" y="${H - B - 8}" text-anchor="end">New points</text>`;
      series.forEach(([, ps, c, line]) => {
        const q = ps.slice().sort((a, b) => a.x - b.x);
        if (line) { let path = ''; q.forEach((p, i) => { const jump = !i || (o.gap && p.x - q[i - 1].x > o.gap); path += `${jump ? 'M' : 'L'}${x(p.x)} ${y(p.y)}`; }); g += `<path d="${path}" fill="none" stroke="var(--${c})" stroke-width="2" stroke-linejoin="round"/>`; }
        q.forEach(p => { g += `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="${line ? 4 : 5.5}" fill="var(--${c})" stroke="var(--bg)" stroke-width="2"/>`; pts.push([x(p.x), y(p.y), p]); });
      });
      box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}">${g}<circle id="hot" r="8" fill="none" stroke="var(--ink)" stroke-width="2" visibility="hidden"/></svg>`;
    });
    box.onpointermove = box.onpointerdown = e => {
      const b = box.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let best = null, bd = 1600;
      for (const p of pts) { const q = (p[0] - mx) ** 2 + (p[1] - my) ** 2; if (q < bd) { bd = q; best = p; } }
      const h = $('#hot', box); if (!best) { h.setAttribute('visibility', 'hidden'); return hideTip(); }
      h.setAttribute('cx', best[0]); h.setAttribute('cy', best[1]); h.setAttribute('visibility', 'visible'); showTip(e, best[2].t, best[2].s);
    };
    box.onpointerleave = () => { hideTip(); const h = $('#hot', box); if (h) h.setAttribute('visibility', 'hidden'); };
  }

  // ---------- Routing ----------
  const VIEWS = { home, start: start_, permit, moving, learn, compare, pnp, teer, students, calculator, pathways, data, sources };
  function route(first) {
    const id = location.hash.slice(1).toLowerCase(), m = id.match(/^province-([a-z]{2})$/), k = m && m[1].toUpperCase();
    const gd = id.match(/^guide-([a-z0-9-]+)$/), g = gd && GUIDES.get(gd[1]);
    const ls = id.match(/^learn-([a-z]+)$/);
    redraw = []; hideTip(); closePop(); main.onclick = main.oninput = main.onkeydown = null;
    const view = ls ? 'learn' : g ? 'guide' : k && P[k] ? 'province' : VIEWS[id] ? id : 'home';
    view === 'guide' ? guide(g.id) : view === 'province' ? province(k) : ls ? learn(ls[1]) : VIEWS[view]();
    explain(main);
    $$('#nav a').forEach(a => { const on = a.getAttribute('href') === '#' + (view === 'province' ? 'home' : view === 'guide' ? 'pnp' : view); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    if (first !== true && !ls) { scrollTo(0, 0); const h = $('h1', main); if (h) h.focus({ preventScroll: true }); }
  }
  let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => redraw.forEach(([el, fn]) => el.isConnected && fn()), 120); });
  addEventListener('hashchange', route); addEventListener('scroll', hideTip, { passive: true });
  $('#skip').onclick = e => { e.preventDefault(); main.focus(); };

  function start(saved) {
    let old = saved && saved.profile ? saved : null;
    if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* storage may be blocked */ }
    const f = fresh();
    if (old && old.profile) S = { ...f, ...old, profile: { ...f.profile, ...old.profile }, student: { ...f.student, ...old.student }, g: { ...f.g, ...old.g }, done: { ...old.done }, find: { ...f.find, ...old.find }, w: { ...f.w, ...old.w }, ee: { ...old.ee }, fam: { ...f.fam, ...old.fam }, cp: (old.cp || f.cp).slice(0, 3), mv: { ...f.mv, ...old.mv }, weights: { ...f.weights, ...old.weights } };
    if (S.preset !== 'own' && !C.PRESETS[S.preset]) S.preset = 'all';
    route(true);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => S);
  hot && hot.ready ? hot.ready(start) : start((hot && hot.data) || {});
})();
