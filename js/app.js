// Page code: views, forms and charts. Questions are in ask.js, program checks in check.js, scores in calc.js.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n0 = x => Math.round(x).toLocaleString('en-CA'), n1 = x => x.toLocaleString('en-CA', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const P = RULES.prov, C = CALC, ALL = Object.keys(P);
  const KEY = 'canada-pr-guide';
  const main = $('#main');
  // me holds the person's own answers. It starts empty and nothing is ever filled in for them.
  const fresh = () => ({ v: 2, me: ASK.blank(), step: 0, preset: 'all', weights: { ...C.PRESETS.all[1] }, asIf: false, sj: { q: '', teer: '', noc: '', permit: '', studyProv: '', fr: '', by: 'easy' }, kind: 'All', q: '', g: { prov: '', teer: '', offer: '', q: '' }, done: {}, plan: '', ee: {}, fam: { a: 1, k: 0, eca: false }, lp: '', cp: ['', '', ''], mv: { p: '', j: '' }, ...HELPPAGES.blank(), ...NEWSPAGE.blank() });
  let S = fresh();

  const STATUS = { open: 'Open', limited: 'Limited', soon: 'Opens soon', full: `${NOW.ab.year} spaces used`, paused: 'Paused', closed: 'Closed', info: 'Not a program' };
  const tag = s => `<span class="tag ${s}">${STATUS[s]}</span>`;
  const provName = k => k === 'CA' ? 'Federal' : k === 'ATL' ? 'Atlantic Canada' : k === 'RUR' ? 'Chosen communities' : P[k].name;
  const provLink = k => P[k] ? `<a href="#province-${k.toLowerCase()}">${P[k].name}</a>` : provName(k);
  const third = k => P[k].src !== 'official';
  const weights = () => S.preset === 'own' ? S.weights : C.PRESETS[S.preset][1];
  const order = w => C.rank(w || weights());
  const PRESET_NOTE = {
    all: 'For a worker or graduate who can move.', stay: 'For students who will work where they studied.', move: 'For graduates of one province who will move to another.',
    semi: 'For jobs such as retail sales, food counter work, cleaning and general labour.', nojob: 'For people with no Canadian job yet.', own: 'Your own weights.',
  };

  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be blocked */ } }

  // ---------- Shared pieces ----------
  const nocOf = code => NOCS.find(x => x.code === code), nocName = code => (nocOf(code) || {}).title;
  const chips = (name, items, now, label) => `<fieldset class="chips" id="${name}"><legend>${label}</legend>${items.map(([v, t]) => `<button type="button" class="chip" data-${name}="${v}" aria-pressed="${v === now}">${t}</button>`).join('')}</fieldset>`;
  const meter = (v, max, cut) => `<div class="meter" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i>${cut ? `<u style="left:${cut / max * 100}%"></u>` : ''}</div>`;

  // Every number this guide works out itself wears this badge, with a link to the method.
  const est = (how, text) => `<a class="est" href="#sources-${how}">${text || 'Estimate'}</a>`;
  // Counts come from the data, so they are the same on every page.
  const SCOPE = (() => {
    const L = GUIDES.list, rest = L.filter(g => !CHECK.has(g.id)), off = g => ['closed', 'paused'].includes(g.status), shut = rest.filter(off).length, biz = rest.filter(g => !off(g) && g.offer === 'biz').length, both = L.length - rest.length;
    return { guides: L.length, checked: CHECK.BOOK.length, both, draws: CHECK.BOOK.length - both, rest: rest.length, biz, shut, other: rest.length - biz - shut };
  })();
  const scopeHtml = () => `<ul><li><strong>${SCOPE.guides} guides</strong> explain a program step by step.</li><li><strong>${SCOPE.checked} programs</strong> can be compared with your answers: ${SCOPE.both} that have a guide, and ${SCOPE.draws} Express Entry draws for certain jobs.</li><li><strong>${SCOPE.rest} guides are for reading only.</strong> ${SCOPE.biz} are for business owners, ${SCOPE.shut} are closed or paused, and ${SCOPE.other} need details we do not ask for.</li><li><strong>Quebec</strong> picks its own immigrants. We compare your answers with ${CHECK.BOOK.filter(b => /^qc-/.test(b.id)).length} of its ${GUIDES.list.filter(g => g.prov === 'QC').length} streams. <strong>Nunavut</strong> has no nominee program.</li><li><strong>Not compared:</strong> refugee claims, humanitarian cases, adoption, and sponsoring parents or children. <a href="#pathways">Every way to get PR</a> lists them.</li></ul>`;

  const privacy = () => `<div class="priv"><p><strong>Your answers stay in this browser.</strong> They are not sent anywhere. On a shared computer, clear them when you finish. <a href="#sources-privacy">More</a></p><button type="button" class="btn ghost" data-clear="ask">Clear my answers</button></div>`;
  // Clears every tool at once: answers, ticks and plans. The first tap asks, the second one clears.
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-clear]'); if (!b) return; const box = b.closest('.priv'), k = b.dataset.clear;
    if (k === 'ask') { box.innerHTML = '<p><strong>Clear everything?</strong> This removes every answer, tick and plan you saved on this site. It cannot be undone.</p><div class="btns"><button type="button" class="btn" data-clear="yes">Yes, clear everything</button><button type="button" class="btn ghost" data-clear="no">Keep my answers</button></div>'; $('[data-clear="no"]', box).focus(); }
    if (k === 'no') { box.outerHTML = privacy(); $('[data-clear]').focus(); }
    if (k === 'yes') { S = fresh(); try { localStorage.removeItem(KEY); } catch (x) { /* storage may be blocked */ } route(); const p = $('.priv p'); if (p) { p.innerHTML = '<strong>Cleared.</strong> Every answer, tick and plan is gone from this browser.'; p.tabIndex = -1; p.setAttribute('role', 'status'); p.focus({ preventScroll: true }); } }
  });

  function tileMap(list, none) {
    const at = { YT: [1, 1], NT: [1, 2], NU: [1, 3], BC: [2, 1], AB: [2, 2], SK: [2, 3], MB: [2, 4], ON: [2, 5], QC: [2, 6], NL: [2, 7], NB: [3, 6], PE: [3, 7], NS: [4, 7] };
    const pos = Object.fromEntries(list.map((r, i) => [r.k, i + 1]));
    return Object.entries(at).map(([k, [r, c]]) => {
      const n = pos[k], t = !n ? 0 : n <= 4 ? 1 : n <= 8 ? 2 : 3;
      return `<a class="tile t${t}" style="grid-area:${r}/${c}" href="#province-${k.toLowerCase()}" aria-label="${P[k].name}, ${n ? 'ranked ' + n : (none || 'No nominee program').toLowerCase()}"><b>${n || '–'}</b><span>${k}</span></a>`;
    }).join('') + '<li-list></li-list>';
  }
  const mapHtml = (list, none) => tileMap(list, none).replace('<li-list></li-list>', `<ul class="key"><li><i class="t1"></i>Ranked 1 to 4</li><li><i class="t2"></i>5 to 8</li><li><i class="t3"></i>9 to ${Math.max(11, list.length)}</li><li><i class="t0"></i>${none || 'No nominee program'}</li></ul>`);

  const rankRows = list => list.map((r, i) => {
    const p = P[r.k], s = C.stats[r.k];
    return `<li><a class="rk" href="#province-${r.k.toLowerCase()}"><b>${i + 1}</b><div><h3>${p.name}</h3><p>${p.verdict}</p><p class="stat num">${n0(s.avg)} landings a year, ${n1(s.per1k)} per 1,000 residents</p></div><div class="rk-score"><div><span>Our estimate</span><strong class="num">${Math.round(r.score)} of 100</strong></div>${meter(r.score, 100)}</div></a></li>`;
  }).join('');
  // The sentence above the list is written from the list itself, so the two can never disagree.
  const rankSay = l => `For “${S.preset === 'own' ? 'My weights' : C.PRESETS[S.preset][0]}”, ${listOf(l.slice(0, 3).map(r => P[r.k].name))} come first.`;

  // ---------- Home ----------
  function home() {
    main.innerHTML = `${planBanner()}
    <div class="hero"><div class="wrap hero-in">
      <div><h1 tabindex="-1">Find a way to permanent residence that fits you</h1>
        <p class="lead" style="margin-top:16px">Answer questions about your permit, job, school and language. We compare your answers with the written rules of ${SCOPE.checked} programs, and show what fits, what is missing and how much time you have.</p>
        <div class="btns"><a class="btn" href="#start">Check my options</a><a class="btn ghost" href="#help">I have a problem</a></div></div>
      <nav class="map" id="map" aria-label="Provinces by rank">${mapHtml(order())}</nav>
    </div></div>
    <section><div class="wrap"><h2>Three steps</h2><ol class="path5 path3"><li><b><a href="#start">Check your options</a></b><span>Eight short groups of questions. You see every rule next to your own answer.</span></li><li><b><a href="#jobs">Find a job that leads to PR</a></b><span>See where your job is easier to get, and which employers hire foreign workers.</span></li><li><b><a href="#pnp">Follow the guide</a></b><span>Open your program, collect the papers and tick off each step.</span></li></ol></div></section>
    <section><div class="wrap"><h2>Or go straight to your question</h2><ul class="start">
      <li><a href="#permit"><h3>My work permit is ending</h3><p>Enter the date and see which programs still fit in time.</p></a></li>
      <li><a href="#pgwp"><h3>Will I get a post-graduation work permit?</h3><p>Check every rule against your own dates and field of study.</p></a></li>
      <li><a href="#canwork"><h3>Can I work right now?</h3><p>Short answers for students, workers and people waiting for PR.</p></a></li>
      <li><a href="#waiting"><h3>I applied. How long will it take?</h3><p>See how many people are ahead of you, and what your status means.</p></a></li>
      <li><a href="#students"><h3>Should I stay in my province or move?</h3><p>Compare what each program asks from a new graduate.</p></a></li>
      <li><a href="#calculator"><h3>What is my score?</h3><p>Estimates for Express Entry and six provinces, from one form.</p></a></li>
      <li><a href="#moving"><h3>Does my work count in another province?</h3><p>See where it counts, and where you must start again.</p></a></li>
      <li><a href="#learn"><h3>How does PR work?</h3><p>The whole process in plain words, with times and costs.</p></a></li>
    </ul></div></section>
    <section id="ranking"><div class="wrap">
      <h2 tabindex="-1">Provinces ranked</h2>
      <p><span id="rank-say" aria-live="polite">${rankSay(order())}</span> The order changes with your situation, so pick the one closest to yours.</p>
      <p class="mute">${est('ranking')} This is our own ranking, not an official one. Landing data to ${IRCC.through}. Rules read on ${RULES.checked}.</p>
      ${chips('preset', Object.entries(C.PRESETS).map(([k, v]) => [k, v[0]]).concat(S.preset === 'own' ? [['own', 'My weights']] : []), S.preset, 'Rank for')}
      <p class="mute" id="preset-note">${PRESET_NOTE[S.preset]}</p>
      <ol class="ranks" id="ranks">${rankRows(order())}</ol>
      <p class="small" style="margin-top:16px">Quebec and Nunavut have no nominee program, so they are not ranked. ${provLink('QC')} runs its own system. Landings are people who became permanent residents through a nominee program or the Atlantic program, 2023 to 2025.</p>
      <details id="own"><summary>Set your own weights</summary><p>Move a slider to say how much each measure matters to you.</p><div class="sliders">${Object.entries(C.MEASURES).map(([k, [t, d]]) => `<div><label for="w-${k}"><span>${t}</span><span class="num" id="wv-${k}">${weights()[k] || 0}</span></label><input type="range" id="w-${k}" data-w="${k}" min="0" max="100" step="5" value="${weights()[k] || 0}"><small>${d}</small></div>`).join('')}</div></details>
      ${rankMethod()}
    </div></section>
    <section id="scope"><div class="wrap"><h2>What this site covers</h2>${scopeHtml()}</div></section>
    <section><div class="wrap two">
      <div><h2>Latest news</h2>${NP.home(6)}<p><a href="#news">All news and draws</a></p></div>
      <div><h2>Dates coming up</h2><ul class="when">${RULES.ahead(todayStr()).slice(0, 7).map(([d, t]) => `<li><b>${d}</b><span>${t}</span></li>`).join('')}</ul></div>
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
      const l = order(); $('#ranks').innerHTML = rankRows(l); $('#map').innerHTML = mapHtml(l); $('#rank-say').textContent = rankSay(l);
      if (sync) for (const k of Object.keys(C.MEASURES)) { $('#w-' + k).value = weights()[k] || 0; $('#wv-' + k).textContent = weights()[k] || 0; }
      save();
    }
  }
  const rankMethod = () => `<details><summary>How the ranking works</summary><p>Each province gets 0 to 100 on every measure, then the measures are averaged with the weights above. Three measures come from government statistics: spaces, spaces per resident, and graduates who got PR. The other four are this guide’s own reading of the rules, scored 0 to 10. You can see each score and its reason below.</p><p>“${C.PRESETS.all[0]}” uses these weights: ${Object.entries(C.PRESETS.all[1]).map(([k, v]) => `${lower(C.MEASURES[k][0])} ${v}`).join(', ')}.</p>
      <div class="scroll"><table><caption>Rules scores out of 10, with reasons. This guide’s own opinion.</caption><thead><tr><th>Province</th><th>Own graduates</th><th>Other graduates</th><th>TEER 4–5 workers</th><th>No job offer</th></tr></thead><tbody>${C.rank(C.PRESETS.all[1]).map(r => `<tr><th>${P[r.k].name}</th>${['in', 'out', 'semi', 'nojob'].map(m => `<td style="min-width:170px"><strong>${P[r.k].rules[m][0]}</strong> ${P[r.k].rules[m][1]}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

  const streamsOf = k => k === 'NU' ? P.NU.streams.map(s => ['', ...s, 'TEER 0–3']) : GUIDES.of(k).map(g => [g.id, g.name, g.who, g.short, g.status, lv(g)]);

  // ---------- Province report ----------
  function province(k) {
    const p = P[k], s = C.stats[k], d = IRCC.prov[k], isR = !p.noPnp;
    const pos = Object.entries(C.PRESETS).map(([id, [t, w]]) => [t, C.rank(w).findIndex(r => r.k === k) + 1]);
    const list = C.rank(C.PRESETS.all[1]).map(r => r.k), i = list.indexOf(k);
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
    ${NP.forProv(k, 4) ? `<section><div class="wrap">${NP.forProv(k, 4)}</div></section>` : ''}
    <section><div class="wrap"><h2>${isR ? 'New permanent residents by program' : 'New economic permanent residents'}, 2015 to 2026</h2><div id="c-prov"></div></div></section>
    <section><div class="wrap two"><div><h2>Who does well here</h2><ul>${p.best.map(x => `<li>${x}</li>`).join('')}</ul></div><div><h2>Watch out for</h2><ul>${p.watch.map(x => `<li>${x}</li>`).join('')}</ul></div></div></section>
    <section><div class="wrap"><h2>Every program</h2><p>Open a program for its checklist and step-by-step guide.</p><table class="stack"><thead><tr><th>Program</th><th>For</th><th>Main rules</th><th>Level</th><th>Status</th></tr></thead><tbody>${streamsOf(k).map(([id, a, b, c, st, lv]) => `<tr><th scope="row">${guideLink(id, a)}</th><td data-l="For">${b}</td><td data-l="Rules">${c}</td><td data-l="Level" style="white-space:nowrap">${lv}</td><td>${tag(st)}</td></tr>`).join('')}</tbody></table></div></section>
    <section><div class="wrap two"><div><h2>If you studied here</h2><p>${p.own}</p></div><div><h2>If you studied in another province</h2><p>${p.other}</p></div></div></section>
    <section><div class="wrap two"><div><h2>Step by step</h2><ol class="steps">${p.steps.map(x => `<li>${x}</li>`).join('')}</ol></div><div>
      ${C.grids[k] ? gridScore(k) : isR ? `<h2>No public points grid</h2><p>${p.name} does not publish a cut-off score. It picks people by job, sector and local ties.</p>` : ''}
      <h3 style="margin-top:22px">${third(k) ? 'Official pages to confirm on' : 'Official pages'}</h3><ul>${p.links.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul>${plain(`province-${k.toLowerCase()}`)}<p><a href="#report-province-${k.toLowerCase()}">Tell us about a mistake on this page</a></p></div></div></section>
    ${isR ? `<section><div class="wrap pager">${i > 0 ? `<a href="#province-${list[i - 1].toLowerCase()}">Ranked ${i}: ${P[list[i - 1]].name}</a>` : '<span></span>'}${i < 10 ? `<a href="#province-${list[i + 1].toLowerCase()}">Ranked ${i + 2}: ${P[list[i + 1]].name}</a>` : ''}</div></section>` : ''}`;
    stacked($('#c-prov'), IRCC.years, p.noPnp ? [['All economic programs', d.econ, 'c1']] : [['Provincial nominee', d.pnp, 'c1'], ['Atlantic program', d.aip, 'c2'], ['Canadian Experience Class', d.cec, 'c3'], ['Federal Skilled Worker', d.fsw, 'c4']].filter(x => x[1].some(v => v)));
  }

  // What points alone do not show. Printed beside each score.
  const GATE = {
    CRS: () => 'IRCC invites the highest scores in the pool. Reaching a past cut-off does not promise an invitation.',
    FSW: () => '67 points only let you enter the pool. You also need 1 year of continuous skilled work and CLB 7.',
    ON: () => 'You also need a job offer that Ontario accepts, from an employer who registers it.',
    BC: () => 'You also need a job offer in BC.',
    AB: () => 'Each Alberta program has its own rules. The points only set the order.',
    SK: () => '60 points only let you apply. Most programs also need a job offer there.',
    MB: g => `<strong>You also need a connection to Manitoba:</strong> 6 months in a job there, past work or study there, a relative or friend there, or an invitation from the province. ${g.tie ? 'Your answers show one.' : 'Your answers show none, so Manitoba cannot take you yet.'}`,
    NT: () => 'You also need a job with an employer in the territory.',
  };
  // A provincial score from the person's own answers, or a link to enter them.
  function gridScore(k) {
    if (!started()) return `<h2>Your points here</h2><p>Enter your details to estimate your points in ${P[k].name}.</p><p><a href="#calculator">Enter my details</a></p>`;
    const { p, missing } = CK.profile(CK.read(S.me, todayStr())), part = missing.length > 0;
    return `<h2>Your points here${part ? ', so far' : ''}</h2>${part ? partial(missing) : ''}<p>${p.offer === k ? 'From your answers.' : `From your answers, as if you had a new job offer in ${inProv(k)} for the same job.`}</p>${scoreBar(P[k].name, C.grids[k](C.asIf(p, k)), k, part)}<p style="margin-top:14px"><a href="#calculator">Change my answers</a></p>`;
  }
  // Shown inside the result itself while required answers are missing, so nobody reads a half score as a real one.
  const partial = missing => `<p class="partial"><strong>Partial result.</strong> Still missing: ${listOf(names(missing))}. Missing answers count as 0, so this is not your score yet.</p>`;
  function scoreBar(name, g, id, part) {
    const gap = g.cut ? g.total - g.cut : null, mark = id === 'SK' || id === 'FSW' ? 'Pass mark' : 'Last cut-off';
    const say = id === 'BC' && g.wageRoute ? `Your wage meets the $${NOW.bc.wage} an hour route, which does not use points.` : gap === null || !g.cut ? `No cut-off to compare: ${g.label || 'no recent round'}.` : `${mark} ${g.cut}${/pass mark/.test(g.label) ? '' : ` (${g.label})`}.${part ? '' : gap === 0 ? ' You are exactly at it.' : gap > 0 ? ` You are ${gap} above.` : ` You are ${-gap} below.`}`;
    const left = C.UNASKED[id] || [];
    return `<div class="sc${part ? ' part' : ''}"><div class="sc-h"><strong>${name}</strong><b>${n0(g.total)} of ${n0(g.max)}${part ? ' so far' : ''}</b></div>${meter(g.total, g.max, g.cut)}<p class="small">${est('score')} on ${GRID[id] ? `<a href="${GRID[id][1]}">the official grid</a>` : 'the official grid'}. ${say}</p>${GATE[id] ? `<p class="small gate">${GATE[id](g)}</p>` : ''}${g.parts ? `<details><summary>Points, line by line</summary>${breakdown(Object.entries(g.parts), g.total)}${left.length ? `<p class="small">${left.join('. ')}.</p>` : '<p class="small">Every factor on the official grid is counted.</p>'}</details>` : ''}</div>`;
  }
  // The lines always add up to the total printed under them.
  const breakdown = (rows, total) => `<table class="br"><tbody>${rows.map(([a, b]) => `<tr><td>${cap1(a)}</td><td class="n">${b < 0 ? '−' + -b : b}</td></tr>`).join('')}<tr class="sum"><th scope="row">Total</th><td class="n"><strong>${n0(total)}</strong></td></tr></tbody></table>`;

  // ---------- Students ----------
  // One program for someone who has not worked in the province: what it needs, and how long you must work there first.
  const yrs = n => n % 12 ? mo(n) : n === 12 ? '1 year' : `${n / 12} years`;
  function needText(x) {
    const a = [], offer = x.checks.some(c => c.label === 'Job offer' && c.st !== 'ok');
    if (x.months) a.push(`Work ${yrs(x.months)} there first${x.alt ? `, ${x.alt}` : ''}`); else if (x.there) a.push('You must already work there'); else if (offer) a.push('Job offer needed');
    if (x.any > x.months) a.push(`${yrs(x.any)} of ${x.sure ? 'work first' : 'past work'}${x.from ? `, from ${x.from}` : ''}${x.alt && !x.months ? `, ${x.alt}` : ''}`);
    const only = x.checks.find(c => c.st === 'ask' && c.only && !/^With /.test(c.rule)); if (only) a.unshift(`Only with ${lower(only.rule)}`);
    const pm = x.checks.find(c => c.st === 'ask' && c.field === 'permit' && c.rule.length < 70); if (pm) a.push(pm.rule);
    return (a.length ? a : ['No job offer and no set work time']).join('. ') + '.';
  }
  const CHT = { first: ['Your job is picked first', 'open'], low: ['Others are picked first', 'closed'], points: ['Your score decides', 'limited'], cap: ['Few spaces for this kind of employer', 'limited'], town: ['The community decides', 'limited'], '': ['Regular selection', ''] };
  const progRow = x => `<details class="ckr"><summary><span class="nm"><b>${x.name}</b>${from(x)}</span><span class="tag ${CHT[x.chance][1]}">${CHT[x.chance][0]}</span><span class="ln">${needText(x)}${x.shut ? ` ${x.shut}.` : ''}</span></summary><div class="ckb"><h4>What it asks for</h4><ul>${x.needs.map(t => `<li>${t}</li>`).join('')}</ul>${picked(x) ? `<p>${picked(x)}</p>` : ''}${srcLine(x)}</div></details>`;
  function students() {
    main.innerHTML = `<section style="padding-bottom:24px"><div class="wrap"><h1 tabindex="-1">Stay or move after you graduate?</h1><p class="lead" style="margin-top:14px">Tell us where you study and the job you want. We compare every program for a new graduate with a post-graduation permit and no work experience yet. Not sure you will get that permit? <a href="#pgwp">Check it first</a>.</p>${privacy()}<div id="s-form" data-pre="s"></div></div></section><div id="s-out"></div>
    <section><div class="wrap two"><div><h2>Your work permit comes first</h2><ul>
      <li>Apply for the post-graduation work permit within 180 days of finishing.</li><li>A program under 2 years gives a permit as long as the program. Two years or more gives 3 years.</li><li>A master’s of 8 months or more gives 3 years.</li><li>You need a language test, and non-degree programs also need an eligible field of study.</li><li>You can get this permit only once in your life.</li></ul></div>
      <div><h2>Mistakes that cost graduates PR</h2><ul>
      <li>Moving to Alberta for its main stream. It takes a post-graduation permit only from an Alberta public school.</li><li>Counting on an Alberta rural community without asking it first. Most were closed in December 2026, and many want you to live there already.</li><li>Applying to Manitoba while you work in another province. It does not accept that.</li><li>Counting on the Atlantic work waiver with a diploma from another region. Only recent graduates of Atlantic schools get it.</li><li>Counting part-time work during full-time studies for the Canadian Experience Class. It does not count.</li><li>Paying for a job offer. It is illegal and can get you refused and banned.</li></ul></div></div></section>`;
    const keys = ['studyProv', 'studyLen', 'studyTown', 'studyPub', 'job', 'test', 'clb', 'fr'], box = $('#s-form'), m = S.me;
    const paint = (id, v) => { box.innerHTML = `<div class="fields">${keys.filter(k => !F[k].when || F[k].when(m)).map(k => k === 'job' ? jobCtl(m, 's-job', undefined, 'What job do you want after you graduate?', '') : ctl(k, k === 'studyProv' ? { ...F[k], q: 'Where do you study?', o: () => byName(ALL.filter(x => x !== 'NU')).map(x => [x, P[x].name]) } : k === 'studyLen' ? { ...F[k], q: 'How long is your program?' } : F[k], m[k], `s-${k}`)).join('')}</div>`; explain(box); refocus(id, v); };
    const draw = () => {
      const miss = [!ASK.studied(m) && 'where you study', !m.studyLen && 'how long your program is', !has('job') && 'the job you want'].filter(Boolean), el = $('#s-out');
      if (miss.length) { el.innerHTML = `<section style="padding-top:0;border:0"><div class="wrap"><div class="say"><p>Tell us ${listOf(miss)} to see your options.</p></div></div></section>`; return; }
      const k = m.studyProv, atl = CK.ATL.includes(k), l = CK.job({ ...m, permit: 'pgwp', live: k, working: 'no', studyEnd: todayStr(), anyPast: 'no', past: [], offer: '', age: '', partner: '', end: '', want: atl ? k : '' }, todayStr()).filter(x => x.id !== 'spouse'), ok = l.filter(x => !x.no).sort(CK.easier), stay = ok.filter(x => x.prov === k || (x.prov === 'ATL' && atl)), fed = ok.filter(x => ['CA', 'RUR'].includes(x.prov)), move = ok.filter(x => !stay.includes(x) && !fed.includes(x)), open = x => x.filter(y => !y.only && y.off)[0], a = open(stay), b = open(move);
      const head = a && b ? CK.easier(b, a) < 0 ? `Moving to ${inProv(b.prov)} asks for less than staying` : `Staying in ${inProv(k)} asks for less than moving` : a ? `Staying in ${inProv(k)} is your main option` : b ? 'Plan to move' : 'No provincial program takes this yet', col = (t, x) => `<h2>${t}</h2>${x.length ? x.slice(0, 6).map(progRow).join('') + (x.length > 6 ? `<details class="grpd"><summary>${x.length - 6} more</summary>${x.slice(6).map(progRow).join('')}</details>` : '') : '<p>No program fits.</p>'}`;
      const left = keys.filter(x => (!F[x].when || F[x].when(m)) && !has(x));
      el.innerHTML = `<section style="padding-top:0;border:0"><div class="wrap"><div class="say" aria-live="polite"><h3>${head}</h3>${left.length ? `<p class="partial"><strong>Partial result.</strong> Still missing: ${listOf(names(left))}. Programs that need them can still drop out.</p>` : ''}${a ? `<p>If you stay: <strong>${guideLink(a.id, a.name)}</strong>. ${needText(a)}</p>` : ''}${b ? `<p>If you move: <strong>${place(guideLink(b.id, b.name), b.name, b.prov)}</strong>. ${needText(b)}</p>` : ''}</div>
        <div class="two"><div>${col(`Stay in ${inProv(k)}`, stay)}<div style="margin-top:30px">${col('Federal and community programs', fed)}</div></div><div>${col('Move to another province', move)}</div></div>
        <p class="small" style="margin-top:20px">Sorted by how much work you need first, then by who each province picks first. That order is ${est('teer', 'our own estimate')}. Programs for only some people, and programs whose official page we could not read, come lower. When you have a job, <a href="#start">check every rule with your dates</a>.</p><details class="grpd"><summary>${l.filter(x => x.no).length} programs that do not fit</summary><ul>${l.filter(x => x.no).map(x => `<li><strong>${full(x)}</strong>: ${x.no}</li>`).join('')}</ul></details></div></section>`; explain(el);
    };
    paint(); bindForm(box, (again, id, v) => { if (again) paint(id, v); draw(); }); draw();
  }

  // ---------- Calculator ----------
  function calculator() {
    main.innerHTML = `
    <section style="padding-bottom:20px"><div class="wrap"><h1 tabindex="-1">Estimate your PR points</h1><p class="lead" style="margin-top:14px">You get estimates for Express Entry and six provinces, on the official grids. Nothing is filled in for you. These are the same details as on the other pages, so you enter them once.</p>${privacy()}</div></section>
    <div class="wrap calc" style="padding-bottom:44px"><div id="c-form" class="secs" data-pre="c"></div><div id="out" tabindex="-1"></div></div>
    <div class="bar"><span id="bar-crs"></span><button type="button" class="btn" id="jump">See results</button></div>`;
    main.onclick = e => { if (e.target.id === 'jump') { $('#out').scrollIntoView(); $('#out').focus({ preventScroll: true }); } if (e.target.id === 'asif') { S.asIf = e.target.checked; scores(); save(); } copyFrom(e); };
    blocks($('#c-form'), 'c', scores, true); scores();
  }
  function scores() {
    const { p, missing, more } = CK.profile(CK.read(S.me, todayStr())), c = C.crs(p), adv = C.advise(p), f = C.fsw(p), part = missing.length > 0, N = C.nomination(p), MAX = n0(C.CRS_MAX);
    $('#bar-crs').innerHTML = part ? `Not complete. ${missing.length === 1 ? '1 answer' : `${missing.length} answers`} missing` : `<b class="num">${c.total}</b> CRS points, estimate`;
    const grid = k => C.grids[k](S.asIf ? C.asIf(p, k) : p), bars = [['Federal Skilled Worker', { ...f, cut: 67, label: 'pass mark' }, 'FSW'], ...['ON', 'BC', 'AB', 'SK', 'MB', 'NT'].map(k => [P[k].name, grid(k), k])];
    const keep = $$('#out details[open]').map(e => e.dataset.k);
    $('#out').innerHTML = `
      <div class="result${part ? ' part' : ''}"><h2>Express Entry (CRS) score</h2>
        ${part ? `${partial(missing)}<p>${n0(c.total)} points from your answers so far, of ${MAX}.</p>` : `<div class="big"><b class="num" aria-live="polite">${c.total}</b><span>of ${MAX} ${est('score')}<br><span class="mute">Official criteria of 3 November 2026</span></span></div>
        <p>${c.total >= RULES.cut.cec ? 'This is at or above' : `This is ${RULES.cut.cec - c.total} points below`} the last Canadian Experience Class cut-off, ${RULES.cut.cec} on ${RULES.cut.cecDate}. ${GATE.CRS()}</p>${more.length ? `<p>These answers are still empty and can only add points: ${listOf(names(more))}.</p>` : ''}`}
        <details data-k="crs"><summary>Points, line by line</summary>${breakdown(C.crsRows(p), c.total)}<p class="small">${c.firstIsFrench ? 'French is scored as your first language. ' : ''}High-wage points count your Canadian work as work in the job you entered.${S.me.kind ? '' : ' We used your lowest level for all four skills. Enter each test score for a closer number.'} IRCC decides the final score from your papers.</p></details></div>
      ${part ? '' : `<h2 style="margin-top:30px">What would change your score most</h2><p>${est('score', 'What if')} Each line changes one thing and keeps the rest of your answers as they are.</p><ul class="gain">${adv.list.map(([t, g]) => `<li><b class="num">+${g}</b><span>${t}</span></li>`).join('') || '<li><b>0</b><span>You are close to the maximum for each factor.</span></li>'}</ul>${adv.birthday > 0 ? `<p>Your next birthday takes away ${adv.birthday} points.</p>` : ''}
      <h3 style="margin-top:24px">What a nomination adds</h3><p>A nomination <strong>through Express Entry</strong> is worth ${N.limit} points. All extra points together stop at ${N.limit}. ${N.extra ? `You already have ${N.extra} extra points, so you gain ${N.limit} − ${N.extra} = <strong>${N.gain}</strong>.` : `You have no other extra points, so you gain all <strong>${N.gain}</strong>.`} Your score would go from ${n0(N.from)} to ${n0(N.to)}.</p><p>A <strong>regular nomination</strong> adds no CRS points at all. You apply to IRCC directly, outside Express Entry. <a href="#learn-kinds">See the difference</a>.</p>`}
      <h2 style="margin-top:30px">Points by program</h2><label class="ck"><input type="checkbox" id="asif"${S.asIf ? ' checked' : ''}>Estimate each province as if I had a new job offer there</label>
      ${bars.map(([t, g, k]) => scoreBar(t, g, k, part)).join('')}
      <p class="small" style="margin-top:12px">The mark on each bar is the pass mark or the last cut-off. Ontario, BC and Alberta also count your wage and where the job is, under “For points only”. The other provinces and Yukon publish no worker grid with cut-offs you can compare.</p>
      <div class="say" style="margin-top:26px"><h3>Points are only half of it</h3><p>Compare your answers with every program’s written rules.</p><p><a class="btn" href="#start">Check my options</a></p></div>
      <div class="btns"><button type="button" class="btn ghost" data-copy="c-copy">Copy my points</button></div><pre id="c-copy" hidden>${esc([`Canada PR points, estimate. Rules read ${RULES.checked}`, ...(part ? [`PARTIAL: still missing ${listOf(names(missing))}`] : []), `Express Entry CRS: ${c.total} of ${MAX}${part ? ' so far' : ''}`, ...bars.map(([t, g]) => `${t}: ${g.total} of ${g.max}${part ? ' so far' : ''}`), '', 'These are estimates, not official scores or legal advice.'].join('\n'))}</pre>`;
    $$('#out details').forEach(e => { if (e.dataset.k && keep.includes(e.dataset.k)) e.open = true; });
    explain($('#out'));
  }

  // ---------- PNP guides ----------
  const G = GUIDES;
  const levels = t => !t.length ? 'Business' : t.length === 6 ? 'TEER 0–5' : t.length === 1 ? `TEER ${t[0]}` : t.every((x, i) => !i || x === t[i - 1] + 1) ? `TEER ${t[0]}–${t.at(-1)}` : `TEER ${t.join(', ')}`;
  const OFFER = { job: 'Job offer needed', none: 'No job offer needed', biz: 'Own a business' };
  // Where the rules of a guide were read and when, the date the page shows for itself, and changes with a published start date. What is not known is said.
  const dl = iso => D(CK.toDay(iso)), offPage = g => !(P[g.prov] && third(g.prov));
  const srcDates = g => offPage(g) ? `We read these rules on <a data-plain href="${g.links[0][1]}">the official page</a> on ${dl(g.read)}. ${g.printed ? `The page was last updated on ${dl(g.printed)}.` : 'The page does not say when it was last updated.'}` : `<strong>Not confirmed on the official site.</strong> We read these rules on consultant and news pages on ${dl(g.read)}, because the official site blocks automated reading.`;
  const sinceBox = g => `<h3 style="margin-top:22px">When the rules started</h3>${g.since.length ? `<ul>${g.since.map(([d, t, u]) => `<li><strong>${dl(d)}:</strong> ${lower(t)}. <a href="${u}">Source</a></li>`).join('')}</ul><p class="small">For its other rules the government gives no start date that we could find.</p>` : '<p>The government gives no start date for these rules that we could find.</p>'}`;
  const plain = id => `<p><a href="${SITE.url}p/${id}.html">Plain page to print or send</a></p>`;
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
    const p = LEARN.decide[g.prov], fed = LEARN.irccId[g.id] || (g.after === 'both' ? LEARN.ircc[S.ee[g.id] ? 'ee' : 'base'] : LEARN.ircc[g.after]);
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
      <table class="cost"><caption>Price for ${S.fam.a === 1 ? '1 adult' : `${S.fam.a} adults`}${S.fam.k ? ` and ${S.fam.k === 1 ? '1 child' : `${S.fam.k} children`}` : ''}</caption><tbody>${c.rows.map(([t, r, n]) => `<tr><td>${t}${n ? `<small>${n}</small>` : ''}</td><td class="n">${r ? $$$(r) : '?'}</td></tr>`).join('')}<tr class="sum"><th scope="row">Total to plan for</th><td class="n"><strong>${$$$([c.low, c.high])}${c.missing ? '+' : ''}</strong></td></tr></tbody></table><p class="small">Federal fees from <a href="https://ircc.canada.ca/english/information/fees/fees.asp">IRCC’s fee list</a>.</p>`;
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
    const score = k && C.grids[k] && g.teer.length && !off && !/^(bc-health|nt-fr|on-doc|mb-intern|ab-police|ab-health)$/.test(id), fit = off ? '' : ownCheck(id);
    main.innerHTML = `
    <div class="phead"><div class="wrap"><a class="back" href="#pnp">All guides</a><h1 tabindex="-1">${g.name}</h1><p class="prog">${k ? P[k].name : provName(g.prov)}. For ${lower(g.who)}.</p><p class="lead">${g.short}.</p>
      <p class="srcd">${srcDates(g)}</p>
      <ul class="pos txt"><li><b>${STATUS[g.status]}</b>Status</li><li><b>${lv(g)}</b>Job level</li>${g.teer.length ? `<li><b>${g.offer === 'job' ? 'Yes' : 'No'}</b>Job offer</li>` : ''}<li><b>${g.fee}</b>Fee</li>${fedOnly ? '' : `<li><b>${g.time}</b>Provincial decision</li>`}</ul>
      ${off ? '' : `<div class="btns" style="margin-top:22px"><button type="button" class="btn" id="follow"></button></div>`}</div></div>
    ${off ? `<section><div class="wrap"><p class="note"><strong>You cannot apply now.</strong> ${g.need[0]}.</p><h2>What to do instead</h2>${ol(g.steps)}</div></section>` : `
    <div class="prog-bar"><div class="wrap"><span id="pg-t" aria-live="polite"></span><div class="meter" aria-hidden="true"><i id="pg-b"></i></div></div></div>
    <section><div class="wrap">${NP.warn(id)}${k && third(k) ? `<p class="note"><strong>Check these rules at the source.</strong> ${P[k].name}’s official site blocks automated reading, so this guide relies on immigration news and consultant pages.</p>` : ''}${g.status === 'full' ? `<p class="note"><strong>All ${NOW.ab.year} spaces are used.</strong> You can still register. Alberta expects to post its ${NOW.ab.year + 1} spaces early in the year.</p>` : ''}${g.note ? `<p class="note">${g.note}</p>` : ''}
      <div class="two"><div><h2>How long it takes</h2><p class="mute">${est('time')} From published times. They change every month.</p><div id="g-time">${timeline(g, wait)}</div>${k ? `<h3 style="margin-top:26px">Watch out in ${P[k].name}</h3><ul>${P[k].watch.map(x => `<li>${x}.</li>`).join('')}</ul>` : ''}</div><div><h2>What it costs</h2><p class="mute">${est('cost')} Government fees are fixed. Tests and exams vary.</p><div id="g-cost"></div></div></div></div></section>
    ${fit ? `<section><div class="wrap">${fit}</div></section>` : ''}
    ${NP.forGuide(id, 3) ? `<section><div class="wrap">${NP.forGuide(id, 3)}</div></section>` : ''}
    ${id === 'ab-rural' ? townTable(evaluate(), true) : ''}
    <section><div class="wrap"><div class="two"><div><h2>1. What you need</h2><p class="mute">Tick what you already have. Your ticks stay on this device.</p>${check('n', g.need)}</div>
      <div><h2>2. Papers to collect</h2><p class="mute">Start early. Some papers take weeks to arrive, and others run out. <a href="#papers">Check your dates</a>.</p>${check('d', docsOf(g))}</div></div></div></section>
    ${k && g.offer === 'job' && LEARN.employer[k] ? `<section><div class="wrap"><h2>Find an employer who will help</h2><p>Most people get stuck here. Ask after a good interview, and be open about your plan. <a href="#jobs">See which employers hire foreign workers for your job</a>, or <a href="#letter">make the letter your employer must sign</a>.</p>${empBox(k)}</div></section>` : ''}
    <section><div class="wrap narrow"><h2>3. What to do</h2><p class="mute">Do these in order and tick each one when it is done.</p>${check('s', g.steps, 1)}</div></section>
    ${afterList(g).length ? `<section><div class="wrap narrow"><h2>4. ${g.prov === 'QC' ? 'After Quebec selects you' : k ? 'After the province nominates you' : g.after === 'pool' ? 'When you are invited' : 'At the federal stage'}</h2>${g.after === 'both' ? `<fieldset class="chips" id="eesw"><legend>Do you have an Express Entry profile?</legend><button type="button" class="chip" data-ee="1">Yes, faster (${LEARN.ircc.ee[0]} months)</button><button type="button" class="chip" data-ee="">No (${LEARN.ircc.base[0]} months)</button></fieldset>` : ''}<div id="g-after"></div></div></section>` : ''}`}
    <section><div class="wrap two"><div>${score ? gridScore(k) : ''}<h2${score ? ' style="margin-top:26px"' : ''}>${k && third(k) ? 'Official pages to confirm on' : 'Official pages'}</h2><ul>${g.links.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul><p>${srcDates(g)}</p>${sinceBox(g)}<p><a href="#report-guide-${id}">Tell us about a mistake on this page</a></p>${plain(`guide-${id}`)}</div>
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
      const q = e.target.closest('[data-goto]'); if (q) goTo(q.dataset.goto);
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

  // ---------- My details: one record, shared by every page. Nothing is filled in for the person ----------
  const CK = CHECK, SECT = ASK.SECT, YN = [['yes', 'Yes'], ['no', 'No']], F = ASK.F;
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const has = k => ASK.has(S.me, k), count = s => ASK.count(S.me, s), qText = k => ASK.text(S.me, k), started = () => !!S.me.permit || has('job') || !!S.me.live;

  function ctl(k, f, v, id, row) {
    const at = `id="${id}" data-me="${k}"${row === undefined ? '' : ` data-row="${row}"`}`, q = typeof f.q === 'function' ? f.q(S.me) : f.q, help = f.h ? `<small>${f.h}</small>` : '';
    if (f.t === 'yn') return `<fieldset class="f yn" id="${id}"><legend>${q}</legend>${help}<div>${f.o(S.me).map(([a, b]) => `<button type="button" class="chip" data-set="${k}" data-v="${a}"${row === undefined ? '' : ` data-row="${row}"`} aria-pressed="${v === a}">${b}</button>`).join('')}</div></fieldset>`;
    if (f.t === 'sel') return `<div class="f"><label for="${id}">${q}</label>${help}<select ${at}><option value="">Choose</option>${f.o(S.me).map(([a, b]) => `<option value="${a}"${String(v) === a ? ' selected' : ''}>${b}</option>`).join('')}</select></div>`;
    return `<div class="f"><label for="${id}">${q}</label>${help}<input type="${f.t === 'date' ? 'date' : f.t === 'text' ? 'text' : 'number'}" ${at} value="${esc(v === undefined ? '' : v)}" aria-describedby="${id}-e"${f.t === 'num' ? ` inputmode="decimal" min="${f.min}" max="${f.max}" step="${f.step || 1}"` : ''}><em class="err" id="${id}-e" role="alert"></em></div>`;
  }
  function jobCtl(o, id, row, q, h) {
    const r = row === undefined ? '' : ` data-row="${row}"`, text = o.noc ? `${o.noc} ${nocName(o.noc)}` : row === undefined ? o.jobText : o.text;
    return `<div class="f wide"><label for="${id}">${q}</label>${h ? `<small>${h}</small>` : ''}<input type="text" id="${id}" data-job="1"${r} autocomplete="off" value="${esc(text || '')}" placeholder="Type a job title or five-digit code"><div id="${id}-hits" aria-live="polite"></div>${o.noc ? `<p class="got"><strong>NOC ${o.noc}, TEER ${o.noc[1]}</strong> ${nocName(o.noc)}</p>` : ''}</div>
      ${o.noc ? '' : `<div class="f"><label for="${id}-t">Or choose the TEER level, if that is all you know</label><small>The exact job gives a much better answer. Many programs refuse or prefer certain jobs.</small><select id="${id}-t" data-me="teer"${r}><option value="">Choose</option>${TEER.map((t, i) => `<option value="${i}"${String(o.teer) === String(i) ? ' selected' : ''}>TEER ${i}: ${t[0]}</option>`).join('')}</select></div>`}`;
  }
  function pastHtml(pre) {
    const one = (p, i) => `<div class="past"><h4>Earlier job ${i + 1}</h4><div class="fields">
      ${ctl('same', { q: 'Was it the same kind of job as the one above?', t: 'yn', o: () => YN }, p.same, `${pre}-same${i}`, i)}
      ${p.same === 'no' ? jobCtl(p, `${pre}-pj${i}`, i, 'What was the job?', '') : ''}
      ${ctl('prov', { q: 'Where was it?', t: 'sel', o: F.live.o }, p.prov, `${pre}-prov${i}`, i)}
      ${ctl('hrs', { q: 'Hours in a normal week', t: 'num', min: 1, max: 80, step: 'any' }, p.hrs, `${pre}-hrs${i}`, i)}
      ${ctl('from', { q: 'First day', t: 'date' }, p.from, `${pre}-from${i}`, i)}${ctl('to', { q: 'Last day', t: 'date' }, p.to, `${pre}-to${i}`, i)}</div>
      <button type="button" class="link" data-del="${i}">Remove this job</button></div>`;
    return `<div class="f wide">${S.me.past.map(one).join('')}${S.me.past.length < 6 ? `<button type="button" class="btn ghost" data-add="1" id="${pre}-add">Add another job</button>` : ''}</div>`;
  }
  const secHtml = (s, pre) => `<div class="fields">${ASK.asked(S.me, s).map(k => k === 'job' ? jobCtl(S.me, `${pre}-job`, undefined, F.job.q, F.job.h) : k === 'past' ? pastHtml(pre) : ctl(k, F[k], S.me[k], `${pre}-${k}`)).join('')}</div>`;

  // Listens to a form. after(true) means the questions themselves may have changed.
  function bindForm(root, after) {
    const at = t => t.dataset.row === undefined ? undefined : Number(t.dataset.row), rec = t => at(t) === undefined ? S.me : S.me.past[at(t)];
    const put = (t, k, v) => { ASK.set(S.me, k, v, at(t)); save(); };
    const choose = (t, code, id) => { const o = rec(t); o.noc = code; o.teer = Number(code[1]); o[o === S.me ? 'jobText' : 'text'] = nocName(code); save(); after(true, id); };
    root.addEventListener('input', e => {
      const t = e.target, k = t.dataset.me;
      if (t.dataset.job) {
        const o = rec(t), had = o.noc, v = t.value.trim(); o[o === S.me ? 'jobText' : 'text'] = t.value; if (had) { o.noc = ''; o.teer = ''; }
        if (/^\d{5}$/.test(v) && nocOf(v)) return choose(t, v, t.id);
        const r = C.findNoc(t.value); $('#' + t.id + '-hits').innerHTML = v.length < 2 ? '' : r.jobs.length ? hitList(r.jobs.slice(0, 8), t.dataset.row) : '<p class="small">No job found. Try a simpler word, or choose the level.</p>'; save(); if (had) after(false); return;
      }
      if (!k) return;
      const er = $('#' + t.id + '-e'), msg = ASK.wrong(S.me, k, t.value, todayStr(), at(t)); if (er) { er.textContent = msg; t.setAttribute('aria-invalid', !!msg); }
      put(t, k, msg ? '' : t.value); after(t.tagName === 'SELECT', t.id);
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-set]'), n = e.target.closest('[data-noc]'), d = e.target.closest('[data-del]'), a = e.target.closest('[data-add]');
      if (b) { put(b, b.dataset.set, b.dataset.v); after(true, b.closest('fieldset').id, b.dataset.v); }
      if (n) choose(n, n.dataset.noc, n.closest('.f').querySelector('input').id);
      if (a) { S.me.past.push(ASK.blankPast()); save(); after(true, a.id); }
      if (d) { S.me.past.splice(Number(d.dataset.del), 1); if (!S.me.past.length) S.me.anyPast = ''; save(); after(true, root.dataset.pre + '-anyPast'); }
    });
    // A half-typed or impossible date gives the page an empty value, so the browser is asked if something is there.
    root.addEventListener('focusout', e => { const t = e.target, er = t.type === 'date' && $('#' + t.id + '-e'); if (er && !t.value) { const bad = t.validity.badInput; er.textContent = bad ? ASK.REAL : ''; t.setAttribute('aria-invalid', bad); } });
    root.addEventListener('keydown', e => { if (e.target.dataset.job && e.key === 'Enter') { e.preventDefault(); const b = $('#' + e.target.id + '-hits [data-noc]'); if (b) b.click(); } });
  }
  const refocus = (id, v) => { if (!id) return; const el = $('#' + id); if (!el) return; const b = el.tagName === 'FIELDSET' ? $(v === undefined ? 'button' : `[data-v="${v}"]`, el) : el; if (b && b.focus) b.focus({ preventScroll: true }); };

  // ---------- Results: every program against the answers ----------
  const VT = { ready: ['Rules met now', 'open'], later: ['Rules met on a known date', 'open'], todo: ['Something to do first', 'open'], offer: ['Job offer needed', 'limited'], work: ['Work there first', 'limited'], ask: ['Answer needed', 'info'], late: ['Not enough time', 'closed'], no: ['Not open to you', 'closed'] };
  const ST = { ok: ['Met', 'open'], soon: ['Not yet', 'limited'], todo: ['To do', 'limited'], offer: ['Needed', 'limited'], start: ['Not yet', 'limited'], more: ['Not yet', 'limited'], ask: ['Answer needed', 'info'], also: ['Check yourself', ''], info: ['Good to know', ''], low: ['Below last round', 'closed'], late: ['Too late', 'closed'], no: ['Not met', 'closed'] };
  const D = n => CK.fmt(n), dys = n => `${n0(n)} day${n === 1 ? '' : 's'}`, mo = n => `${n} month${n === 1 ? '' : 's'}`, cap1 = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  const names = l => [...new Set(l.map(ASK.name))], listOf = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`, someOf = (a, n) => listOf(a.length > n + 1 ? [...a.slice(0, n), `${a.length - n} more`] : a), orOf = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}`;
  const inProv = k => k === 'NT' ? 'the Northwest Territories' : k === 'CA' ? 'Canada' : k === 'RUR' ? 'a chosen community' : provName(k);
  // A program with its province, unless the name already says it.
  const place = (text, name, k) => !P[k] || name.includes(provName(k)) ? text : `${text}, ${provName(k)}`, full = x => place(x.name, x.name, x.prov);
  const picked = x => (x.checks.find(c => c.label === 'Who gets picked') || {}).rule || '';
  const waitText = x => { const w = x.waits, a = []; if (w.before) a.push(`about ${dys(w.before)} to approve the job`); if (w.gap) a.push(`usually ${dys(w.gap)} between rounds`); if (w.decide) a.push(`about ${dys(w.decide)} for a decision`); return a.length ? cap1(listOf(a)) : ''; };
  // The last day that still works. Where a wait is not published the real last day is earlier, and nobody can say by how much.
  const latest = x => `by <b>${D(x.startBy)}</b> at the ${x.waits.unpub.length ? 'very latest. Some waits are not published, so aim much earlier' : 'latest'}.`;
  const from = x => `<small>${provName(x.prov)}${x.off ? '' : '. Not confirmed on the official site'}</small>`;
  const line = x => ({
    ready: () => x.shut ? `You meet the written rules. ${x.shut}.` : x.chance === 'low' ? `You meet the written rules, but ${x.checks.some(c => c.label === 'Points' && c.st === 'low') ? 'your score is below the last round' : 'others are picked first'}.` : 'You meet the written rules now.',
    later: () => `First day you can apply: <b>${D(x.first)}</b>.`,
    todo: () => { const c = x.checks.find(y => y.st === 'todo') || {}; return `Still to do: ${lower(c.rule || '')}. ${c.you}.`; },
    offer: () => `${x.first > x.now ? `First day you could apply: <b>${D(x.first)}</b>. ` : ''}${x.startBy === null ? 'Get a job offer there first.' : x.short ? 'The rules fit, but the published waits do not.' : `Have the job offer ${latest(x)}`}${x.id === 'ab-rural' ? ' Ask the community first. Many are closed, and some want you to work there already.' : ''}`,
    work: () => `${x.need ? `${mo(x.need)} of work there first. ` : 'You must be working there when you apply. '}${x.startBy === null ? '' : x.short ? 'The rules fit, but the published waits do not.' : `Start ${latest(x)}`}`,
    ask: () => `Missing: ${listOf(names(x.asks))}.`,
    late: () => `${x.why}.`, no: () => `${x.why}.`,
  })[x.v]();
  const checkTable = x => `<table class="stack ckt"><thead><tr><th>The rule</th><th>You</th><th>Result</th></tr></thead><tbody>${x.checks.map(c => `<tr><th scope="row"><small>${c.label}</small>${c.rule}${c.src ? ` <a href="${c.src}">Source</a>` : ''}</th><td data-l="You">${c.st === 'ask' ? `Not entered: ${ASK.name(c.field)}` : c.you || (c.st === 'also' ? 'Not asked here' : '')}</td><td>${c.st === 'info' ? '' : `<span class="tag ${ST[c.st][1]}">${ST[c.st][0]}</span>`}</td></tr>`).join('')}</tbody></table>`;
  const timeBox = x => ['no', 'ask'].includes(x.v) ? '' : `<dl class="facts tm"><div><dt>First day you can apply</dt><dd>${x.v === 'late' ? 'Not before your permit ends' : x.v === 'offer' && x.first <= x.now ? 'As soon as you have the offer' : x.v === 'work' ? `${D(x.first)}, ${x.tied ? 'with a new permit as fast as possible' : 'if you started today'}` : x.first <= x.now ? 'Now' : D(x.first)}</dd></div>${x.room === null || x.v === 'late' ? '' : `<div><dt>Time left then on your permit</dt><dd>${dys(x.room)}</dd></div>`}${waitText(x) ? `<div><dt>Published waits after that</dt><dd>${waitText(x)}</dd></div>` : ''}${x.waits.unpub.length ? `<div><dt>Not published</dt><dd>${cap1(listOf(x.waits.unpub))}</dd></div>` : ''}</dl>`;
  const srcLine = x => `<p class="small">Rules from <a data-plain href="${x.src}">${x.off ? 'the official page' : 'a consultant’s page'}</a>, read on ${G.get(x.id) ? NOW.long(G.get(x.id).read) : RULES.checked}.${x.off ? '' : ' The official site blocks automated reading, so confirm these there.'}${NEWSPAGE.changed(x.id) ? ` <strong>The page has changed since, on ${NOW.day(NEWSPAGE.changed(x.id)[0])}. Read it first.</strong>` : ''}${G.get(x.id) ? ` <a href="#guide-${x.id}">Open the step-by-step guide</a>` : ''}</p>`;
  const row = (x, open) => `<details class="ckr" data-k="${x.id}"${open ? ' open' : ''}><summary><span class="nm"><b>${x.name}</b>${from(x)}</span><span class="tag ${VT[x.v][1]}">${VT[x.v][0]}</span><span class="ln">${line(x)}</span></summary><div class="ckb">${checkTable(x)}${timeBox(x)}${srcLine(x)}</div></details>`;
  const evaluate = () => { const r = CK.run(S.me, todayStr()); r.list.forEach(x => { x.now = r.d.now; }); return r; };

  function missingBox(r) {
    if (!r.basic.length) return '';
    return `<div class="say" aria-live="polite"><h3>Answer ${r.basic.length === 1 ? 'one more question' : `these ${r.basic.length} questions`} first</h3><p>These answers decide almost every program, so there is no result without them.</p><ul>${r.basic.map(k => `<li><button type="button" class="link" data-goto="${k}">${qText(k)}</button></li>`).join('')}</ul></div>`;
  }
  function timeline2(r) {
    const l = r.good.slice(0, 9); if (r.d.end === null || !l.length) return '';
    const now = r.d.now, top = r.d.end + Math.max(21, Math.round((r.d.end - now) * .09)), pc = n => Math.max(0, Math.min(100, (n - now) / (top - now) * 100)), ticks = [], d0 = new Date(now * 864e5), W = top - now, step = (W > 760 ? 6 : W > 400 ? 3 : W > 200 ? 2 : 1) * (innerWidth < 760 && W <= 760 ? 2 : 1);
    for (let y = d0.getUTCFullYear(), m = d0.getUTCMonth() + 1; ; m++) { const t = Date.UTC(y, m, 1) / 864e5; if (t > top - W * .04) break; if ((m % 12) % step === 0) ticks.push([t, MON[m % 12] + (m % 12 === 0 || !ticks.length ? ' ' + new Date(t * 864e5).getUTCFullYear() : '')]); }
    return `<h2>How much time is left for each one</h2><p>The striped part is the time before you can apply. The solid part is the waiting time the province publishes. The rest is what you have left for everything nobody publishes.</p><div class="gt"><div class="gt-r gt-h" aria-hidden="true"><span></span><div class="gt-t">${ticks.map(([t, x]) => `<em style="left:${pc(t)}%"${pc(t) < 8 ? ' class="lft"' : ''}>${x}</em>`).join('')}</div><span></span></div>
      ${l.map(x => { const a = pc(x.first), b = pc(Math.min(top, x.first + x.known)), c = x.short ? 'g-tight' : 'g-safe'; return `<div class="gt-r"><span><strong>${x.name}</strong><small>${provName(x.prov)}</small></span><div class="gt-t" role="img" aria-label="Can apply from ${D(x.first)}. ${dys(x.room)} left on the permit then."><i class="${c} sl" style="width:${a}%"></i><i class="${c}" style="left:${a}%;width:${Math.max(0, b - a)}%"></i><u style="left:${pc(r.d.end)}%"></u></div><span><b class="${x.short ? 'st-tight' : 'st-safe'}">${dys(x.room)} left</b><small>${x.v === 'work' ? 'if you start today' : x.v === 'offer' ? 'with an offer today' : 'when you can apply'}</small></span></div>`; }).join('')}
      <ul class="legend" style="margin-top:14px"><li><i class="g-safe sl"></i>Before you can apply</li><li><i class="g-safe"></i>Published waits</li>${l.some(x => x.short) ? '<li><i class="g-tight"></i>Waits do not fit</li>' : ''}<li><i style="width:3px;background:var(--ink);height:18px;border-radius:0"></i>Your permit ends</li></ul></div>`;
  }
  function townTable(r, always) {
    const x = r.list.find(y => y.id === 'ab-rural'), d = r.d, dated = d.end !== null; if (!always && (!x || x.v === 'no')) return '';
    const TS = { no: ['Not now', 'closed'], queue: ['Waiting list', 'limited'], open: ['No closing notice', 'open'], ask: ['Unknown', ''] }, n = f => TOWNS.rural.filter(f).length;
    const body = l => l.map(t => { const y = CK.town(t, d), m = Array.isArray(t.m) ? `${t.m[0]} or ${t.m[1]} months` : t.m ? mo(t.m) : t.here ? 'You must already live there' : 'None published'; return `<tr${d.me.town === t.id ? ' class="mine-row"' : ''}><th scope="row">${t.name}${t.also ? `<small>${t.also}</small>` : ''}</th><td data-l="Taking people"><span class="tag ${TS[t.st][1]}">${TS[t.st][0]}</span><small>${t.say}</small></td><td data-l="Work there first">${m}${t.left ? `<small>Permit: ${mo(t.left)} left</small>` : ''}${t.lo ? `<small>${t.lo}</small>` : ''}${t.plus ? `<small>${t.plus}</small>` : ''}</td>${dated ? `<td data-l="For your date">${y.text}</td>` : ''}<td><a href="${t.src}">${t.off ? 'Its own page' : t.id === 'bonnyville' ? 'News report' : 'Page to check'}</a></td></tr>`; }).join('');
    const cut = always ? 13 : 6, rank = { queue: 0, open: 1, no: 2, ask: 3 }, l = TOWNS.rural.slice().sort((a, b) => (d.me.town === b.id) - (d.me.town === a.id) || rank[a.st] - rank[b.st]);
    const head = `<thead><tr><th>Community</th><th>Taking people?</th><th>Work there first</th>${dated ? '<th>For your date</th>' : ''}<th>Source</th></tr></thead>`;
    return `<section id="towns"><div class="wrap"><h2>Alberta’s Rural Renewal communities</h2><p>The province accepts work from anywhere, but the community decides first, and each one has its own rules. We checked all 31 on ${RULES.checked}. ${n(t => t.st === 'no')} were not taking applications, ${n(t => t.here)} want you to live or work there first, and for ${n(t => t.st === 'ask')} we found no current status. Always ask the community before you accept a job.${dated ? '' : ' <a href="#permit">Enter the date your permit ends</a> to see what is still possible in each one.'}</p><table class="stack towns">${head}<tbody>${body(l.slice(0, cut))}</tbody></table><details><summary>${l.length - cut} more communities</summary><table class="stack towns">${head}<tbody>${body(l.slice(cut))}</tbody></table></details></div></section>`;
  }
  // What to do first, taken only from rules that apply to this person: the closest program, what it still needs, then a backup.
  function firstSteps(r) {
    const out = [], b = r.best || r.hard, me = S.me, end = r.d.end, now = r.d.now, g = r.good.filter(x => x.chance !== 'low' && !x.short), l = b ? [b, ...g.filter(x => x !== b).slice(0, 4)] : [], at = full;
    if (end !== null && end - now <= 45) out.push(`Your permit ends in ${dys(end - now)}. Apply to extend it, or for another permit, before anything else.`);
    if (b && b.v === 'ready') out.push(`Check the points marked “Check yourself” first. Then open the guide for ${G.get(b.id) ? `<a href="#guide-${b.id}">${at(b)}</a>` : at(b)} and start your application. ${b.chance === 'low' ? 'You may not be picked, so plan a second option too.' : ''}`);
    if (b && b.v === 'later') out.push(`Keep working full-time. You meet the rules for ${at(b)} on ${D(b.first)}.`);
    if (b && b.v === 'offer') out.push(`Look for a job in ${b.prov === 'ATL' ? 'New Brunswick, Nova Scotia, PEI or Newfoundland and Labrador, with a designated employer' : b.prov === 'RUR' ? 'one of the chosen communities, with a designated employer' : inProv(b.prov)}.${b.startBy === null ? '' : ` Have the offer ${latest(b)}`}`);
    if (b && b.v === 'work') out.push(`${b.need ? `Start a job in ${inProv(b.prov)}` : `Move to ${inProv(b.prov)} and start a job there`}${b.startBy === null ? '.' : ` ${latest(b)}`} ${b.need ? `The rule is ${mo(b.need)} of work there first.` : ''}`);
    const lang = l.flatMap(x => x.checks.filter(c => c.label === 'Language' && c.st === 'todo').map(c => Number((c.rule.match(/CLB (\d+)/) || [])[1]))).filter(Boolean);
    if (lang.length) out.push(me.test === 'no' ? `Book an approved language test. Aim for CLB ${Math.max(...lang)} or higher.` : `Raise your lowest language skill from CLB ${me.clb} to ${Math.min(...lang)}.`);
    if (me.support === 'ask' && l.some(x => x.checks.some(c => c.label === 'Job offer' && c.st === 'todo'))) out.push('Ask your employer if it will give you a permanent, full-time job offer.');
    const back = l.filter(x => x !== b && ['offer', 'work', 'later', 'ready', 'todo'].includes(x.v)).slice(0, 2);
    if (back.length) out.push(`Keep a second plan: ${back.map(x => `${at(x)} (${x.v === 'work' ? `start work${x.startBy === null ? ' there' : ` by ${D(x.startBy)}`}` : x.v === 'offer' ? `job offer${x.startBy === null ? '' : ` by ${D(x.startBy)}`}` : x.v === 'later' ? `from ${D(x.first)}` : x.v === 'ready' ? 'rules met now' : 'see what is missing'})`).join(' or ')}.`);
    if (end !== null && end - now > 45) out.push(`Apply for your next permit by ${D(end - 30)}. IRCC says to do it at least 30 days before the end.`);
    return out;
  }
  // What still stands between the person and a program, in the order they should read it: unmet rules, missing answers, then points only they can check.
  function gateList(x) {
    const g = CK.gates(x), li = (c, t, cls) => `<li><span class="tag ${cls}">${t}</span><span><strong>${c.label}.</strong> ${c.rule}.${c.you && c.st !== 'also' ? ` ${c.you}.` : ''}</span></li>`;
    const all = [...g.must.map(c => li(c, ST[c.st][0], ST[c.st][1])), ...g.ask.map(c => `<li><span class="tag info">Answer needed</span><span><strong>${c.label}.</strong> ${c.rule}. <button type="button" class="link" data-goto="${c.field}">Answer it</button></span></li>`), ...g.self.map(c => li(c, 'Check yourself', ''))];
    return { n: g.must.length + g.ask.length, self: g.self.length, html: all.length ? `<ul class="gates">${all.join('')}</ul>` : '<p>Every written rule we can compare is met.</p>' };
  }
  function results(r) {
    if (r.basic.length) return `<section style="border:0"><div class="wrap">${missingBox(r)}</div></section>`;
    const b = r.best || r.hard, end = r.d.end, asks = Object.keys(r.asks), steps = firstSteps(r), g = b && gateList(b), of = vs => r.list.filter(x => vs.includes(x.v)), wait = of(['ask']).length;
    // “You meet the rules” is said only when nothing we can compare is open. Everything else is a path with conditions.
    const met = !!b && b.v === 'ready' && g.n === 0 && b.chance !== 'low' && !b.shut, dated = !!b && b.v === 'later' && r.best === b;
    const kick = !b ? 'Your result' : met ? 'You meet the written rules we can compare' : dated ? 'You can meet the written rules on a known date' : r.best ? 'The closest path. It still has conditions' : 'No strong option yet. The closest path is';
    const title = b ? full(b) : wait ? 'More answers needed' : end === null ? 'No program fits these answers' : 'No program fits before your permit ends';
    const lead = b ? `${line(b)}${b.off ? '' : ' We could not confirm its rules on the official site.'}` : wait ? `${wait} programs cannot be compared yet.` : end === null ? 'With these answers, no program’s written rules can be met.' : `With these answers, no program’s written rules can be met by ${D(end)}. Protect your right to work first, then try again with a longer permit.`;
    const groups = [['Rules met now, or on a known date', ['ready', 'later']], ['Something to do first', ['todo']], ['You need a job offer there first', ['offer']], ['You must work there first', ['work']], ['We need another answer', ['ask']]], shutG = [['There is not enough time', ['late']], ['Not open to you', ['no']]];
    return `<div class="hero" style="padding:36px 0"><div class="wrap hero-in pm"><div><p style="margin-bottom:6px">${kick}</p><h2 style="font-size:clamp(28px,4vw,42px)">${title}</h2><p class="lead">${lead}</p>
      ${wait ? `<div class="partial"><p><strong>Partial result.</strong> ${wait === 1 ? '1 program still needs' : `${wait} programs still need`} an answer from you, so this can change.</p><p>${asks.slice(0, 6).map(a => `<button type="button" class="link" data-goto="${a}">${qText(a)}</button>`).join('')}</p></div>` : ''}
      ${b && !met ? `<p><strong>${g.n === 0 ? 'Nothing we can compare is missing' : g.n === 1 ? '1 condition is still open' : `${g.n} conditions are still open`}.</strong> ${g.self ? `${g.self === 1 ? '1 more point' : `${g.self} more points`} you must check yourself.` : ''}</p>` : ''}${b && picked(b) ? `<p>${picked(b)}</p>` : ''}
      <div class="btns">${b && G.get(b.id) ? `<a class="btn" href="#guide-${b.id}">Open the guide</a>` : ''}<button type="button" class="btn ghost" data-share="result">Share this result</button></div></div>${end === null ? '' : `<div class="days"><b>${Math.max(0, end - r.d.now)}</b><span>days left</span><small>until ${D(end)}</small></div>`}</div></div>
      <div id="share"></div>${endNote(r)}
      <section><div class="wrap two"><div>${b ? `<h2>${met ? 'Check these before you apply' : 'What is still missing'}</h2><p>For ${full(b)}.</p>${g.html}` : '<h2>What this means</h2><p>Open the groups below to see which rule stops each program.</p>'}</div><div><h2>Then do this</h2><ol class="steps">${steps.map(s => `<li>${s}</li>`).join('')}</ol><p><a href="#jobs">See which provinces have the most open jobs for your work</a></p></div></div></section>
      ${whatPanel()}
      ${b ? `<section><div class="wrap"><h2>${met ? 'This program, rule by rule' : 'The closest path, rule by rule'}</h2><p>${full(b)}.</p>${NP.warn(b.id, 'This result')}${checkTable(b)}${timeBox(b)}${srcLine(b)}${NP.forGuide(b.id, 2).replace('<h2>', '<h3 class="mt">').replace('</h2>', '</h3>')}</div></section>` : ''}
      ${timeline2(r) ? `<section><div class="wrap">${timeline2(r)}</div></section>` : ''}
      <section><div class="wrap"><h2>All ${r.list.length} programs</h2><p>Open one to see each rule and your result. Meeting the rules lets you apply. It does not mean you are picked.</p>${groups.map(([t, vs]) => of(vs).length ? `<h3 class="grp">${t} <span>${of(vs).length}</span></h3>${of(vs).map(x => row(x)).join('')}` : '').join('')}${shutG.map(([t, vs]) => of(vs).length ? `<details class="grpd"><summary>${t}: ${of(vs).length}</summary>${of(vs).map(x => row(x)).join('')}</details>` : '').join('')}
        <h3 style="margin-top:26px">How we compared them</h3><p>${est('checker', 'Our method')} We used only your answers and published numbers. Where nobody publishes a time, we say so. Rules were read on ${RULES.checked}. Confirm them before you quit a job, move or pay.</p></div></section>
      ${townTable(r)}`;
  }

  // Warnings worked out from the end date and the permit. They stay on every result until the answers change.
  function endNote(r) {
    const end = r.d.end, left = end === null ? null : end - r.d.now, study = S.me.permit === 'study' ? '<section style="border:0;padding-bottom:0"><div class="wrap"><p class="note"><strong>You study now, and most programs need a job first.</strong> These results use only the permit you have today. After you finish you may get a work permit that gives you more time. <a href="#pgwp">Check if you will get it</a>, then <a href="#students">see what fits a graduate</a>.</p></div></section>' : '';
    if (left === null || left > 90) return study;
    return `${study}<section style="border:0;padding-bottom:0"><div class="wrap"><p class="note"><strong>${left === 0 ? 'Your permit ends today.' : `Your permit ends in ${dys(left)}.`}</strong> ${left > 30 ? `Apply for your next permit by ${D(end - 30)}. IRCC says to do it at least 30 days before the end.` : 'IRCC says to apply at least 30 days before the end, so apply now.'} If IRCC gets your application before the permit ends, you can usually keep working under the same conditions while you wait. <a href="#canwork-work">See when you can work</a>.</p></div></section>`;
  }
  const outcome = r => r.d.end !== null && r.d.end < r.d.now ? expired(r) : results(r);

  // ---------- What would change the result most ----------
  // Every program is checked again for each change, so this is filled in just after the page, and typing stays fast.
  let later = 0;
  const whatPanel = () => { clearTimeout(later); later = setTimeout(() => { const el = $('#what-if'); if (el) { el.innerHTML = whatHtml(); el.hidden = !el.innerHTML; explain(el); } }, 160); return '<section id="what-if" hidden></section>'; };
  function whatHtml() {
    const l = CK.whatIf(S.me, todayStr()).slice(0, 5); if (!l.length) return '';
    const say = (t, a) => a.length ? `${t}: ${someOf(a.map(full), 4)}.` : '';
    return `<div class="wrap"><h2>What would change this most</h2><p>${est('checker', 'What if')} Each line changes one answer on a copy and compares every program again. Your own answers stay the same.</p><ul class="wif">${l.map(x => `<li><strong>${x.label}</strong><span>${[say('Then the rules we can compare are met', x.met), say('Opens a new path', x.open), x.lost.length ? `${say('No longer in time', x.lost)}` : ''].filter(Boolean).join(' ')}</span></li>`).join('')}</ul></div>`;
  }

  // ---------- A result to share. The warnings are part of the card, and no answer is put in a link ----------
  function cardText(r) {
    const b = r.best || r.hard, g = b && CK.gates(b), end = r.d.end, wait = r.list.filter(x => x.v === 'ask').length, strip = t => t.replace(/<[^>]+>/g, '');
    const L = [`Canada PR: my result on ${D(r.d.now)}`]; if (end !== null) L.push(`Permit ends ${D(end)}. ${dys(Math.max(0, end - r.d.now))} left.`);
    if (wait) L.push(`PARTIAL RESULT: ${wait} programs still need an answer.`);
    if (b) { L.push('', `Closest path: ${full(b)}`); if (b.v !== 'todo') L.push(line(b)); if (g.must.length) L.push('Still missing:', ...g.must.map(c => `- ${c.label}: ${c.rule}`)); if (g.self.length) L.push('To check myself:', ...g.self.map(c => `- ${c.label}: ${c.rule}`)); } else L.push('', 'No program fits these answers.');
    const more = r.good.filter(x => x !== b).slice(0, 4); if (more.length) L.push('', 'Other paths:', ...more.map(x => `- ${full(x)}: ${line(x)}`));
    return [...L, '', `An estimate from my own answers. Rules read ${RULES.checked}. Not legal advice, and not a promise that I would be picked.`, SITE.url].map(strip);
  }
  // Inside Claude the share menu and downloads are blocked, so only “Copy text” is offered there.
  const FREE = !window.claude, SEND = FREE && !!navigator.share;
  function openShare() {
    const L = cardText(evaluate()), box = $('#share');
    box.innerHTML = `<section style="padding-bottom:0;border:0"><div class="wrap narrow"><h2>Share this result</h2><p>This is everything that is shared. Your other answers stay on this device.</p><pre class="msg" id="card">${esc(L.join('\n'))}</pre><div class="btns">${SEND ? '<button type="button" class="btn" data-share="send">Send</button>' : ''}<button type="button" class="btn${SEND ? ' ghost' : ''}" data-copy="card">Copy text</button>${FREE ? '<button type="button" class="btn ghost" data-share="image">Save as picture</button>' : ''}</div></div></section>`;
    box.scrollIntoView({ block: 'start' });
  }
  function shareClick(e) {
    const b = e.target.closest('[data-share]'); if (!b) return; const k = b.dataset.share;
    if (k === 'result') return openShare(); const L = $('#card').textContent.split('\n');
    if (k === 'send') return navigator.share({ title: 'My Canada PR result', text: L.join('\n') }).catch(() => { /* the person closed the menu */ });
    const c = document.createElement('canvas'), x = c.getContext('2d'), W = 1080, M = 72, wrap = (t, font) => { x.font = font; const out = []; let cur = ''; for (const w of t.split(' ')) { if (cur && x.measureText(`${cur} ${w}`).width > W - 2 * M) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; } return [...out, cur]; };
    const rows = L.flatMap((t, i) => { const big = i === 0, font = big ? '800 50px Overpass, Arial' : /^(Closest path|PARTIAL|Still missing|To check|Other paths)/.test(t) ? '700 32px "Source Sans 3", Arial' : '400 30px "Source Sans 3", Arial'; return t ? wrap(t, font).map((y, j, a) => [y, font, big ? 60 : j === a.length - 1 ? 46 : 40]) : [['', font, 22]]; });
    c.width = W; c.height = 2 * M + 14 + rows.reduce((a, y) => a + y[2], 0); x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, c.height); x.fillStyle = '#c8102e'; x.fillRect(0, 0, W, 14); x.fillStyle = '#221b1c'; x.textBaseline = 'top';
    let y = M + 14; for (const [t, font, h] of rows) { x.font = font; x.fillText(t, M, y); y += h; }
    c.toBlob(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = 'canada-pr-result.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  }

  // Small version for one program, used on the guides.
  function ownCheck(id) {
    if (!CK.has(id)) return ''; const r = CK.run(S.me, todayStr()), x = r.list.find(y => y.id === id); x.now = r.d.now;
    if (!started()) return `<div class="say"><h3>Does it fit you?</h3><p>Answer a few questions and we check every rule of this program against your own dates, job and province.</p><p><a class="btn" href="#start">Enter my details</a></p></div>`;
    return `<h2>Your answers against each rule</h2><p><span class="tag ${VT[x.v][1]}">${VT[x.v][0]}</span> ${line(x)}</p>${checkTable(x)}${timeBox(x)}${srcLine(x)}<p><a href="#start">Change my answers</a></p>`;
  }
  // Takes the person to a question, on whichever page is open.
  function goTo(k) {
    const key = k === 'noc' ? 'job' : k, s = F[key].s;
    if (location.hash.slice(1) === 'permit') { const d = $(`#sec-${s}`); if (d) d.open = true; const el = $(`#p-${key}`) || d; if (el) { el.scrollIntoView({ block: 'center' }); refocus(el.id); } }
    else { S.step = SECT.findIndex(x => x[0] === s); save(); if (location.hash.slice(1) === 'start') { start_(); scrollTo(0, 0); refocus(`w-${key}`); } else location.hash = 'start'; }
  }

  // ---------- Start here: the same questions, one group at a time ----------
  function start_() {
    if (S.step >= SECT.length) return doneView();
    const [s, t] = SECT[S.step];
    const paint = (id, v) => {
      const [a, n] = count(s);
      main.innerHTML = `<section class="wiz"><div class="wrap narrow">${S.step === 0 ? '<h1 tabindex="-1">Check your PR options</h1><p class="lead" style="margin:12px 0 22px">Eight short steps. Nothing is filled in for you. If you do not know something, leave it empty and the result will say which programs need it.</p>' + privacy() : ''}
        <p class="count">Step ${S.step + 1} of ${SECT.length}</p><div class="meter" aria-hidden="true" style="margin-bottom:22px"><i style="width:${(S.step + 1) / SECT.length * 100}%"></i></div><${S.step ? 'h1' : 'h2'} class="qh" tabindex="-1" id="qh">${t}</${S.step ? 'h1' : 'h2'}>
        <div id="w-form" data-pre="w">${secHtml(s, 'w')}</div><p class="small" id="w-n" aria-live="polite">${a} of ${n} answered</p>
        <div class="btns" style="margin-top:22px"><button type="button" class="btn" id="w-next">${S.step === SECT.length - 1 ? 'See my results' : 'Next'}</button>${S.step ? '<button type="button" class="btn ghost" id="w-back">Back</button>' : ''}</div>${S.step === 0 ? '<p class="small" style="margin-top:22px">This is information, not legal advice.</p>' : ''}</div></section>`;
      explain(main); bindForm($('#w-form'), (again, i, w) => { if (again) paint(i, w); else { const c = count(s); $('#w-n').textContent = `${c[0]} of ${c[1]} answered`; } }); refocus(id, v);
    };
    main.onclick = e => { const n = e.target.id; if (n !== 'w-next' && n !== 'w-back') return; S.step += n === 'w-next' ? 1 : -1; save(); start_(); scrollTo(0, 0); const h = $('#qh') || $('h1', main) || $('h2', main); if (h) h.focus({ preventScroll: true }); };
    paint();
  }
  function doneView() {
    const r = evaluate();
    main.innerHTML = `<section style="padding-bottom:22px"><div class="wrap"><h1 tabindex="-1">Your PR options</h1><p class="lead" style="margin-top:12px">Your answers next to the written rules of ${r.list.length} programs.</p>${privacy()}<details><summary>Change my answers</summary><div class="ans">${SECT.map(([s, t], i) => { const [x, y] = count(s); return `<button type="button" data-step="${i}"><small>${x} of ${y} answered</small><b>${t}</b></button>`; }).join('')}</div></details><div class="btns"><a class="btn ghost" href="#permit">See my permit dates</a></div></div></section><div id="out">${outcome(r)}</div>`;
    main.onclick = e => { const s = e.target.closest('[data-step]'), g = e.target.closest('[data-goto]'); if (s) { S.step = Number(s.dataset.step); save(); start_(); scrollTo(0, 0); } if (g) goTo(g.dataset.goto); shareClick(e); copyFrom(e); };
  }
  const hitList = (jobs, rowN) => `<ul class="hits">${jobs.map(n => `<li><button type="button" data-noc="${n.code}"${rowN === undefined ? '' : ` data-row="${rowN}"`}><b>${n.code}</b><span>${n.title}${n.via ? `<small>${esc(n.via)}</small>` : ''}</span><i>TEER ${n.code[1]}</i></button></li>`).join('')}</ul>`;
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
    <section style="padding-bottom:22px"><div class="wrap"><h1 tabindex="-1">Does my work count in another province?</h1><p class="lead" style="margin-top:14px">You worked in one province and want PR through another. Some programs accept that work. Others make you start again.</p>${privacy()}
      ${chips('mvp', [['pgwp', 'Post-graduation permit'], ['work', 'Employer-specific permit'], ['open', 'Other open permit']], m.p, 'My permit')}${chips('mvj', [['hi', 'TEER 0–3'], ['lo', 'TEER 4–5']], m.j, 'My job level')}<p class="small">Not sure of your level? <a href="#teer">Search your job</a>. These answers are for people who studied outside the province they want to move to. To compare your own dates and jobs, <a href="#start">answer the full questions</a>.</p></div></section>
    <div id="mv-out"></div>
    <section id="moving-aip"><div class="wrap"><h2>The Atlantic program and the one-year rule</h2><div class="two"><div><h3>You studied outside Atlantic Canada</h3><p>You need 1 year (1,560 hours) of paid work in the last 5 years. <strong>It does not have to be in Atlantic Canada.</strong> Two years in Ontario meets this rule. The work must be at the same TEER level as the new job, or a more junior level.</p></div><div><h3>You studied in Atlantic Canada</h3><p>You can skip the year of work. Your program must be 2 years or longer, full-time, at a recognized school there. You must apply for PR less than 2 years after you finish, and have lived there for 16 of the last 24 months before you graduated.</p></div></div>
      <p><a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/atlantic-immigration/how-to-immigrate/work-experience.html">IRCC: work experience for the Atlantic program</a></p>
      <h3 style="margin-top:26px">Meeting the rule does not mean you are chosen</h3><p>Every candidate also needs a job offer from a designated employer, and the province’s support. This is who each province picks.</p>
      <table class="stack"><thead><tr><th>Province</th><th>Who it picks</th><th>Source</th></tr></thead><tbody>${LEARN.aipPicks.map(([k, t, u, o]) => `<tr><th scope="row">${provLink(k)}</th><td>${t}</td><td><a href="${u}">${o ? 'Official page' : 'News report'}</a></td></tr>`).join('')}</tbody></table></div></section>
    <section><div class="wrap narrow"><h2>Before you move</h2><ul><li>If your permit names your employer, you need a new work permit before you can start with another one. Ontario work can count, but the permit does not move with you.</li><li>A post-graduation permit lets you change employers and provinces.</li><li>You must truly plan to live in the province that nominates you.</li><li>Get the rule confirmed by the province or a licensed consultant before you quit a job. Rules change often, and these were read on ${RULES.checked}.</li></ul><p><a href="#start">Check every rule with your own answers</a>, or <a href="#permit">start with your permit date</a>.</p></div></section>`;
    main.oninput = null;
    main.onclick = e => { const p = e.target.closest('[data-mvp]'), j = e.target.closest('[data-mvj]'); if (p) m.p = p.dataset.mvp; if (j) m.j = j.dataset.mvj; if (p || j) { main.querySelectorAll('[data-mvp]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mvp === m.p)); main.querySelectorAll('[data-mvj]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mvj === m.j)); draw(); save(); } };
    function draw() {
      if (!m.p || !m.j) { $('#mv-out').innerHTML = `<section style="padding-top:0;border:0"><div class="wrap"><div class="say"><p>Choose your ${[!m.p && 'permit', !m.j && 'job level'].filter(Boolean).join(' and ')} above to see the answer.</p></div></div></section>`; return; }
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
  const span = n => { n = Math.abs(n); return n < 60 ? dys(n) : `${Math.round(n / 30.44)} months${n < 400 ? ` (${n} days)` : ''}`; };
  // The whole form on one page, one folding block per group of questions.
  function blocks(box, pre, after, extra) {
    const todo = SECT.map(s => s[0]).filter(s => { const [a, n] = count(s); return a < n; }), open = new Set(extra ? todo.concat('points') : todo.slice(0, 3)), all = extra ? [...SECT, ['points', 'For points only']] : SECT;
    const inner = s => s === 'points' ? `<div class="fields">${Object.entries(ASK.FX).filter(([, f]) => !f.when || f.when(S.me)).map(([k, f]) => ctl(k, f, S.me[k], `${pre}-${k}`)).join('')}</div>` : secHtml(s, pre);
    const say = s => { if (s === 'points') return 'Optional'; const [a, n] = count(s); return a === n ? 'Done' : `${a} of ${n} answered`; };
    const paint = (id, v) => {
      const shown = all.filter(([s]) => s === 'points' || ASK.asked(S.me, s).length);
      box.innerHTML = shown.map(([s, t], i) => `<details class="sec" id="${pre === 'p' ? 'sec' : pre + '-sec'}-${s}" data-s="${s}"${open.has(s) ? ' open' : ''}><summary><span>${t}</span><i id="${pre}-n-${s}">${say(s)}</i></summary>${inner(s)}${!extra && i < shown.length - 1 ? `<button type="button" class="btn ghost" data-next="${shown[i + 1][0]}">Next: ${lower(shown[i + 1][1])}</button>` : ''}</details>`).join('');
      explain(box); refocus(id, v);
    };
    paint();
    box.addEventListener('toggle', e => { const s = e.target.dataset && e.target.dataset.s; if (s) e.target.open ? open.add(s) : open.delete(s); }, true);
    box.addEventListener('click', e => { const n = e.target.closest('[data-next]'); if (!n) return; const d = $(`[data-s="${n.dataset.next}"]`, box); d.open = true; d.scrollIntoView({ block: 'start' }); $('summary', d).focus({ preventScroll: true }); });
    bindForm(box, (again, id, v) => { if (again) paint(id, v); else all.forEach(([s]) => { const el = $(`#${pre}-n-${s}`); if (el) el.textContent = say(s); }); after(); });
  }
  function permit() {
    main.innerHTML = `
    <section style="padding-bottom:26px"><div class="wrap"><h1 tabindex="-1">When does your work permit end?</h1><p class="lead" style="margin-top:14px">Enter the date, your job and your work history. We compare every program’s written rules with your dates. Nothing is filled in for you.</p>${privacy()}<div id="p-form" class="secs" data-pre="p"></div></div></section>
    <div id="p-out"></div>${permitFacts()}`;
    const draw = () => {
      const keep = $$('#p-out details[open]').map(e => e.dataset.k).filter(Boolean), r = evaluate(), el = $('#p-out'), end = r.d.end;
      el.innerHTML = end !== null && end < r.d.now ? outcome(r) : `${r.basic.length && end !== null ? countdown(r) : ''}${r.basic.length ? `<section style="border:0"><div class="wrap">${missingBox(r)}</div></section>` : results(r)}${end !== null ? backLine(r) + dateTable(r) : ''}${S.me.permit && S.me.permit !== 'none' ? keepBox() : ''}`;
      $$('#p-out details').forEach(e => { if (keep.includes(e.dataset.k)) e.open = true; }); explain(el);
    };
    blocks($('#p-form'), 'p', draw);
    main.onclick = e => { const g = e.target.closest('[data-goto]'); if (g) goTo(g.dataset.goto); shareClick(e); copyFrom(e); };
    draw();
  }
  const countdown = r => `<div class="hero" style="padding:32px 0"><div class="wrap hero-in pm"><div><h2 style="font-size:clamp(28px,4vw,42px)">You have ${span(r.d.end - r.d.now)} left</h2><p class="lead">Answer the questions above to see which programs still fit.</p></div><div class="days"><b>${r.d.end - r.d.now}</b><span>days left</span><small>until ${D(r.d.end)}</small></div></div></div>`;
  function expired(r) {
    const gone = r.d.now - r.d.end, can = gone <= 90;
    return `<div class="hero" style="padding:36px 0"><div class="wrap"><h2 style="font-size:clamp(30px,4.4vw,44px)">Your permit ended ${span(gone)} ago</h2><p class="lead">${can ? `You can still ask to restore your status until ${D(r.d.end + 90)}. That is ${span(r.d.end + 90 - r.d.now)} from now.` : 'The 90 days to restore your status have passed.'}</p></div></div>
    <section><div class="wrap narrow"><h2>What to do now</h2><ol class="steps">${can ? '<li>Did you apply to extend before it ended? Then you may still be allowed to work until IRCC decides.</li><li>If you did not, stop working today. Working without permission can block your PR.</li><li>Apply to restore your status and get a new permit. The fee is $405.50.</li><li>Talk to a licensed consultant or lawyer this week.</li>' : '<li>Stop working if you have not already.</li><li>Talk to a lawyer or licensed consultant before you do anything else.</li><li>In most cases you must leave Canada and apply again from outside.</li>'}</ol><p><a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada/restore.html">IRCC: restore your status</a></p></div></section>`;
  }
  // What an end date alone rules in or out. It uses only the date and published waits, nothing about the person.
  function dateTable(r) {
    const end = r.d.end, now = r.d.now, all = Object.fromEntries(r.list.map(x => [x.id, x])), late = ' <span class="tag">Too late now</span>';
    const item = (by, [id, who]) => { const x = all[id], real = by - x.known; return `<li>${place(guideLink(id, G.get(id).name), G.get(id).name, x.prov)}${who ? ` (${who})` : ''}${by < now || !x.known ? '' : real < now ? ': too late once published waits are added' : `: by ${D(real)} with published waits`}</li>`; };
    const nl = CK.addM(end, -4), cap = CK.addM(end, -6);
    return `<section><div class="wrap"><h2>What this date means for each work rule</h2><p>This is for someone who has not worked in the province yet. It uses only your date.</p><table class="stack dt"><thead><tr><th>The rule</th><th>Last day to start</th><th>Programs with this rule</th></tr></thead><tbody>
      ${CK.FIRST.map(([m, l]) => { const by = CK.addM(end, -m); return `<tr><th scope="row">${m === 12 ? '12 months' : mo(m)} there first</th><td data-l="Last day to start"><b>${D(by)}</b>${by < now ? late : ''}</td><td><ul>${l.map(x => item(by, x)).join('')}</ul></td></tr>`; }).join('')}
      <tr><th scope="row">4 months left on your permit when you apply</th><td>Apply by <b>${D(nl)}</b>${nl < now ? late : ''}</td><td>Every program in ${provLink('NL')}</td></tr>
      <tr><th scope="row">6 months or less left on your permit</th><td>From <b>${D(cap)}</b></td><td>Food, hotel, retail and trucking employers in ${provLink('SK')}, only in set intake windows</td></tr>
      <tr><th scope="row">Rules set by a community</th><td>Different in each one</td><td>${guideLink('ab-rural', 'Rural Renewal Stream')}, Alberta. <a href="#guide-ab-rural">See all 31 communities</a>. Some want 3, 6 or 12 months there, and some want 6 or 12 months left on your permit</td></tr>
      <tr><th scope="row">No work there first</th><td>No start date</td><td>You need a job offer, and past work can be from elsewhere: ${[['aip', ''], ['rcip', ''], ['bc-sw', ''], ['ns-sw', 'TEER 0–3'], ['nt-sw', ''], ['nl-ee', '']].map(([id, w]) => `${['aip', 'rcip'].includes(id) ? guideLink(id, G.get(id).name) : place(guideLink(id, G.get(id).name), G.get(id).name, G.get(id).prov)}${w ? ` (${w})` : ''}`).join('; ')}</td></tr></tbody></table><p class="small">Most provinces also need time to pick you and decide, and many publish no time for that. Start well before the last day.</p></div></section>`;
  }
  // Everything that depends on the end date, counted backwards from it. It is worked out again whenever the date changes.
  function backLine(r) {
    const end = r.d.end, now = r.d.now, me = S.me, prov = P[me.live] ? me.live : '', open = id => r.list.some(x => x.id === id && x.v !== 'no'), tied = ['lmia', 'treaty', 'fmob'].includes(me.permit), L = LEARN.lmia, back = m => CK.addM(end, -m);
    const local = prov ? new Date((end + 1) * 864e5).toLocaleString('en-CA', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: TZ[prov] }).replace(/([ap])\.m\./, '$1m') : '';
    const first = CK.FIRST.map(([m, l]) => [back(m), `Last day to start where ${mo(m)} of work there come first`, `${someOf(l.map(([id]) => full(r.list.find(x => x.id === id))), 3)}. Start earlier: the province also needs time to pick you and decide.`]);
    const key = [[end + 90, 'Last day to restore your status', 'You cannot work during this time.'],
      [end, 'Your permit ends', `IRCC must get your application before midnight UTC. ${local ? `In ${P[prov].name} that is ${local}. ` : ''}Do it days earlier.`],
      [end - 14, 'Two-week rule starts', 'If your employer’s LMIA is still waiting, you can now apply to extend without it.'], [end - 30, 'Apply for your next permit by now', 'IRCC says at least 30 days before the end.'],
      ...(tied || (!r.basic.length && !r.good.length) ? [[end - L.ads[0] - Math.round(L.low * 7 / 5), 'Start an LMIA for a low-wage job by now', `2 weeks of advertising plus ${L.low} business days, the ${L.month} average. Low-wage applications are not processed in cities with ${LEARN.lowWage.limit}% unemployment or more, with some exceptions. <a href="${LEARN.lowWage.src}">See the list</a>`], [end - L.ads[0] - Math.round(L.high * 7 / 5), 'Start an LMIA for a high-wage job by now', `2 weeks of advertising plus ${L.high} business days, the ${L.month} average.`]] : []),
      ...(['nl-sw', 'nl-ee', 'nl-grad'].some(open) ? [[back(4), 'Last day to apply to Newfoundland and Labrador', 'Your permit must still have 4 months left.']] : []),
      ...(r.d.noc && (C.is.food(r.d.noc) || C.is.retail(r.d.noc) || C.is.truck(r.d.noc)) && ['sk-work', 'sk-offer'].some(open) ? [[back(6), 'First day Saskatchewan can take you, for food, hotel, retail or trucking employers', `They can apply only when you have 6 months or less left, and only in a set window. ${NOW.sk.say(todayStr())}.`]] : []),
      ...(S.pap.pass ? [[CK.toDay(S.pap.pass), 'Your passport ends', 'IRCC cannot extend your permit past this day. Renew the passport first.']] : []), ...(S.pap.test ? [[CK.addM(CK.toDay(S.pap.test), 24) - 1, 'Last day your language results are good', 'After this day you need a new test for a PR application.']] : []),
      ...first, [now, 'Today', `${span(end - now)} left on your permit.`, 1]].sort((a, b) => b[0] - a[0]);
    const gap = n => { const d = end - n; return d === 0 ? '' : d < 0 ? `${dys(-d)} after` : d < 60 ? `${dys(d)} before` : `${Math.round(d / 30.44)} months before`; };
    return `<section id="timeline"><div class="wrap"><h2>Counting back from the day your permit ends</h2><p>Read it from the bottom up. Grey lines are days that have passed.</p><ol class="line">${key.map(([n, t, x, today]) => `<li class="${today ? 'now' : n < now ? 'gone' : ''}"><b>${D(n)}<small>${gap(n)}</small></b><span><strong>${t}</strong>${n < now ? ' <span class="tag">Passed</span>' : ''}<br>${x}</span></li>`).join('')}</ol><p>${S.pap.pass ? '' : 'Check your passport too. IRCC cannot extend your permit past the day your passport ends. '}<a href="#papers">Enter the dates of your papers</a> to add them here.</p></div></section>`;
  }
  const keepBox = () => { const p = S.me.permit, kind = p === 'pgwp' || p === 'study' ? p : ['lmia', 'treaty', 'fmob'].includes(p) ? 'work' : 'open'; return `<section><div class="wrap"><h2>How to keep your right to work</h2><p>Use these next to your PR plan.</p><div class="kp">${LEARN.keep.filter(k => k[2].includes(kind) && (!k[4] || k[4] === S.me.live)).map(([t, d, , l], i) => `<div><h3>${i + 1}. ${t}</h3><p>${d}</p><p class="small">${l.map(([a, u]) => `<a href="${u}">${a}</a>`).join(', ')}</p></div>`).join('')}</div>${kind === 'pgwp' ? '<p><strong>Post-graduation permits:</strong> you get one in your life, and it usually cannot be extended. If your program needs you to work longer, plan for a nominee, bridging, Atlantic or LMIA permit instead.</p>' : ''}</div></section>`; };
  function permitFacts() {
    const pc = LEARN.pace, L = LEARN.lmia, bar = (t, n, max, u, s) => `<div><span>${t}${s ? `<small>${s}</small>` : ''}</span><div class="meter"><i style="width:${n / max * 100}%"></i></div><b class="num">${u}</b></div>`;
    const md = t => t ? `${+t.slice(3)} ${MON[+t.slice(0, 2) - 1]}` : '–';
    const rounds = [['Alberta Opportunity', pc['ab-opp'], 'ab-opp'], ['Alberta Rural Renewal', pc['ab-rural'], 'ab-rural'], ['Alberta Health Care Pathway', pc['ab-health'], 'ab-health'], ['Alberta Express Entry, construction', { gap: 35, max: 70, n: 9, first: '02-19' }, 'ab-ee'], ['Alberta Express Entry, farming', { gap: 23, max: 94, n: 10, first: '02-17' }, 'ab-ee'], ['Alberta Tech Pathway', pc['ab-tech'], 'ab-tech'], ['Alberta Law Enforcement', pc['ab-police'], 'ab-police'], ['BC Skilled Worker, care and building jobs', { ...pc['bc-sw'], first: '05-06' }, 'bc-sw'], ['Manitoba', pc.MB, 'mb-sw'], ['New Brunswick Skilled Worker', pc['nb-exp'], 'nb-exp'], ['New Brunswick Express Entry', pc['nb-ee'], 'nb-ee'], ['Newfoundland and Labrador', pc.NL, 'nl-sw'], ['Northwest Territories', { ...pc.NT, first: '03-25' }, 'nt-sw'], ['Nova Scotia', { monthly: 1, n: 11 }, 'ns-sw'], ['Ontario, since its June redesign', pc.ON, 'on-03'], ['Prince Edward Island', pc.PE, 'pe-sw'], ['Express Entry for nominees, last 12 months', NOW.pace('PNP'), ''], ['Canadian Experience Class, last 12 months', pc.cec, 'cec']];
    const wk = NOW.sk.weeks, weeks = n => `${n} week${n === 1 ? '' : 's'}`, abd = (t, id) => { const n = NOW.ab.decide(id); return n === null ? null : [t, n, `${n} days`]; };
    const decide = [['Saskatchewan, application', wk['Employment Offer'] * 7, weeks(wk['Employment Offer']), `${NOW.facts('SK').Processing.replace(/^.* in /, '')}${wk['Employer Position Assessments'] ? `, after about ${weeks(wk['Employer Position Assessments'])} to approve the job` : ''}`], abd('Alberta Health Care', 'ab-health'), abd('Alberta Rural Renewal', 'ab-rural'), abd('Alberta Tourism', 'ab-tour'), abd('Alberta Tech', 'ab-tech'), abd('Alberta Opportunity', 'ab-opp'), ['British Columbia', 91, '3 months']].filter(Boolean).sort((x, y) => x[1] - y[1]);
    return `
    <section id="permit-facts"><div class="wrap"><h2>The facts behind these dates</h2><p>These are published numbers, checked on ${RULES.checked}. The planner uses nothing else. Where nobody publishes a time, it says so.</p>
      <h3 style="margin-top:26px">How often each program picked people</h3><div class="scroll"><table class="tight"><thead><tr><th>Program</th><th class="n">Rounds</th><th class="n">Usual gap</th><th class="n">Longest gap</th><th class="n">First round</th></tr></thead><tbody>${rounds.map(([t, p, id]) => `<tr><th scope="row">${id ? guideLink(id, t) : t}</th><td class="n">${p.n || '–'}</td><td class="n">${p.monthly ? 'Monthly' : p.n === 1 ? '–' : p.gap + ' days'}</td><td class="n">${p.n > 1 && p.max ? p.max + ' days' : '–'}</td><td class="n">${md(p.first)}</td></tr>`).join('')}</tbody></table></div><p class="small">Provinces are counted for 2026, from each government’s own list of rounds to 18 December. Express Entry is counted for the last 12 months. Alberta’s construction and farming rows include its 4 general priority-sector rounds, and its health row counts rounds outside Express Entry. Nova Scotia publishes a count for each month, January to November, not the dates. Manitoba’s official list shows a round every 14 days from August to December. Its total for the year and PEI’s count come from news and consultant trackers. Saskatchewan has no rounds for job-offer programs, and Yukon took applications from 19 to 30 January and 6 to 17 July.</p></div></section>
    <section><div class="wrap two"><div><h2>How long a province takes to decide</h2><div class="bars b2">${decide.map(([t, n, u, s]) => bar(t, n, decide[decide.length - 1][1], u, s)).join('')}</div><p class="small">Alberta: age of the files it was assessing on ${NOW.long(NOW.ab.up)}. New Brunswick, Nova Scotia, PEI, Newfoundland and Labrador, Ontario, Manitoba, Yukon and the Northwest Territories publish no time we could find. <a href="https://www.alberta.ca/aaip-processing-information">Alberta</a>, <a href="https://www.saskatchewan.ca/residents/moving-to-saskatchewan/live-in-saskatchewan/by-immigrating/saskatchewan-immigrant-nominee-program/sinp-processing-statistics">Saskatchewan</a>, <a href="https://www.welcomebc.ca/immigrate-to-b-c/skills-immigration">BC</a></p></div>
      <div><h2>How long an LMIA takes</h2><div class="bars b2">${[['Global Talent', L.talent], ['Seasonal farm workers', L.season], ['Farm jobs', L.farm], ['Low-wage jobs', L.low], ['High-wage jobs', L.high], ['To support PR', L.pr]].map(([t, n]) => bar(t, n, L.pr, `${n} days`)).join('')}</div><p class="small">Average business days in ${L.month}, after 14 days to 8 weeks of advertising. <a href="https://www.canada.ca/en/employment-social-development/services/foreign-workers/labour-market-impact-assessment-processing-times.html">Service Canada</a></p></div></div></section>
    <section><div class="wrap"><h2>What each province says about time left on your permit</h2><table class="stack"><thead><tr><th>Province</th><th>Rule</th><th>Source</th></tr></thead><tbody>${LEARN.left.map(([k, t, u, o]) => `<tr><th scope="row">${provLink(k)}</th><td>${t}</td><td><a href="${u}">${o ? 'Official page' : 'Consultant page'}</a></td></tr>`).join('')}</tbody></table></div></section>
    <section><div class="wrap two"><div><h2>You are not alone</h2><dl class="facts one">${LEARN.people.rows.map(([t, n]) => `<div><dt>${t}</dt><dd class="num">${n0(n)}</dd></div>`).join('')}</dl><p class="small">On ${LEARN.people.date}. These groups overlap. More than 1.18 million permits were due to end in 2026 and 2027, by IRCC’s count from July 2024, as <a href="https://moving2canada.com/features/work-permit-expiry-wave-canada/">Moving2Canada reported</a>. Source for the rest: <a href="${LEARN.people.src}">IRCC briefing to Parliament</a></p></div>
      <div><h2>Spaces and waiting lines</h2><dl class="facts one"><div><dt>Provincial nominee spaces planned for 2027</dt><dd class="num">95,000</dd></div><div><dt>Nominees waiting at IRCC, not through Express Entry</dt><dd class="num">${n0(NOW.ircc.n('pnp-base'))}</dd></div><div><dt>Nominees waiting, through Express Entry</dt><dd class="num">${n0(NOW.ircc.n('pnp-ee'))}</dd></div><div><dt>Extra PR spaces for workers already in Canada, 2027</dt><dd class="num">Up to 100,000</dd></div><div><dt>Time to extend a work permit inside Canada</dt><dd>${NOW.ircc.temp('work_extension')} days</dd></div></dl><p class="small">The extra spaces are not a program you can apply to. <a href="https://www.canada.ca/en/immigration-refugees-citizenship/corporate/immigration-system/measures.html">IRCC measures</a>, the Levels Plan 2027–2029, and <a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/application/check-processing-times.html">IRCC processing times</a> from ${NOW.ircc.updated} and ${NOW.ircc.permits}.</p></div></div></section>`;
  }

  // ---------- Learn ----------
  const LSEC = [['how', 'How it works'], ['kinds', 'Two kinds of nomination'], ['time', 'How long'], ['cost', 'Cost'], ['levels', 'Language and job levels'], ['jobs', 'Finding a job'], ['questions', 'Questions'], ['words', 'Word list']];
  function learn() {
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
    <section id="learn-kinds"><div class="wrap"><h2>Two kinds of nomination</h2><p>Both lead to PR. They work differently at the federal stage, and only one adds points.</p><table class="stack"><thead><tr><th></th><th>Through Express Entry</th><th>Regular</th></tr></thead><tbody>
      <tr><th scope="row">Also called</th><td data-l="Express Entry">Enhanced nomination</td><td data-l="Regular">Base nomination</td></tr>
      <tr><th scope="row">Who can use it</th><td data-l="Express Entry">People who already qualify for an Express Entry profile. The skilled work must be TEER 0–3</td><td data-l="Regular">Everyone the program accepts, also in TEER 4–5 jobs</td></tr>
      <tr><th scope="row">CRS points</th><td data-l="Express Entry">600, but all extra points together stop at 600. If you already have 45 for a sister here and a Canadian diploma, you gain 555</td><td data-l="Regular">None. The CRS score is not used</td></tr>
      <tr><th scope="row">What happens next</th><td data-l="Express Entry">You accept it in your profile, then wait for the next round for nominees. There were ${NOW.pace('PNP').n} in the last 12 months</td><td data-l="Regular">You apply to IRCC directly, before the date on the certificate</td></tr>
      <tr><th scope="row">IRCC’s time now</th><td data-l="Express Entry">About ${LEARN.ircc.ee[0]} months</td><td data-l="Regular">About ${LEARN.ircc.base[0]} months</td></tr></tbody></table><p style="margin-top:14px">Ask the province which kind a program gives before you apply. The <a href="#calculator">points page</a> shows what a nomination would add for you.</p></div></section>
    <section id="learn-time"><div class="wrap"><h2>How long IRCC takes</h2><p>This is only the last step. The time to find a job and be picked by a province comes before it.</p><div class="bars">${LEARN.times.map(([t, m, n]) => `<div><span>${t}<small>${n0(n)} people waiting</small></span><div class="meter"><i style="width:${m / maxT * 100}%"></i></div><b class="num">${m} months</b></div>`).join('')}</div><p class="small">From <a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/application/check-processing-times.html">IRCC’s processing times</a>, updated ${NOW.ircc.updated}. They change every month.</p></div></section>
    <section id="learn-cost"><div class="wrap two"><div><h2>What it costs</h2><p>Choose a province, then your family size. Prices for tests, credential reports and medical exams are set by private companies, so they are ranges.</p><div class="f" style="max-width:340px"><label for="l-prov">Province</label><select id="l-prov"><option value="">Choose</option>${byName(C.ranked).map(k => `<option value="${k}"${k === S.lp ? ' selected' : ''}>${P[k].name}</option>`).join('')}</select></div><ul style="margin-top:20px"><li>You do not pay everything at once. The federal fees come after the nomination.</li><li>IRCC can refund the $600 right of PR part if it refuses you.</li><li>You never pay an employer for a job.</li></ul></div><div id="l-cost"></div></div></section>
    <section id="learn-levels"><div class="wrap"><h2>Language levels</h2><p>Programs use your lowest score of the four skills. Scores below are the minimum for each level, in this order: reading, writing, listening, speaking.</p><table class="stack"><thead><tr><th>Level</th><th>What it means</th><th>IELTS General</th><th>CELPIP</th><th>PTE Core</th></tr></thead><tbody>${[4, 5, 6, 7, 8, 9, 10].map(l => `<tr><th scope="row">CLB ${l}</th><td>${LEARN.levels[l]}</td><td data-l="IELTS" class="num">${T.ielts[l].map(n1).join(', ')}</td><td data-l="CELPIP" class="num">${l} in each</td><td data-l="PTE Core" class="num">${T.pte[l].join(', ')}</td></tr>`).join('')}</tbody></table>
      <h2 style="margin-top:36px">Job levels (TEER)</h2><p>Look at the second digit of your NOC code. That is your TEER.</p><table class="stack"><thead><tr><th>TEER</th><th>Usually needs</th><th>Examples</th></tr></thead><tbody>${[['Restaurant manager, IT manager'], ['Accountant, engineer, registered nurse, software developer'], ['Electrician, bookkeeper, licensed practical nurse, food service supervisor'], ['Cook, truck driver, nurse aide, dental assistant'], ['Retail salesperson, receptionist, security guard, home support worker'], ['Cashier, cleaner, kitchen helper, farm labourer']].map((x, i) => `<tr><th scope="row">TEER ${i}: ${TEER[i][0]}</th><td data-l="Needs">${TEER[i][1]}</td><td data-l="Examples">${x[0]}</td></tr>`).join('')}</tbody></table><p style="margin-top:14px"><a href="#teer">Find the code for your job</a></p></div></section>
    <section id="learn-jobs"><div class="wrap two"><div><h2>Finding a job that leads to PR</h2><ol class="steps"><li>Pick 2 or 3 provinces. See where your job is <a href="#jobs">easier to get</a>, then check the <a href="#teer">PR rules for it</a>.</li><li>Search the official job sites. Each province guide links to them.</li><li>Look for full-time, permanent jobs. Part-time, seasonal and contract jobs usually do not count.</li><li>Ask about PR support after a good first interview, not in your first message to a recruiter.</li><li>Check that the employer meets the province’s rules for age and size.</li><li>Get the offer in writing: title, duties, wage, hours and location.</li></ol><h3>Signs of a scam</h3><ul><li>They ask you to pay for the job or the offer letter.</li><li>They promise a nomination or PR. Nobody can promise that.</li><li>They write from a free email address and never meet you.</li></ul></div><div><h2>A message to send after your interview</h2><pre class="msg" id="msg">${esc(LEARN.message(''))}</pre><button type="button" class="btn ghost" data-copy="msg">Copy message</button></div></div></section>
    <section id="learn-questions"><div class="wrap narrow"><h2>Common questions</h2><div class="faq">${LEARN.faq.map(([q, a, l]) => `<details><summary>${q}</summary><p>${a}</p>${l ? `<p class="small"><a href="${l[1]}">${l[0]}</a></p>` : ''}</details>`).join('')}</div></div></section>
    <section id="learn-words"><div class="wrap"><h2>Word list</h2><dl class="words">${Object.entries(LEARN.terms).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([, [t, f, d]]) => `<div><dt>${t}${f ? ` <span>${f}</span>` : ''}</dt><dd>${d}</dd></div>`).join('')}</dl></div></section>`;
    const rep = () => G.list.find(x => x.prov === S.lp && x.offer === 'job' && !['closed', 'paused'].includes(x.status) && LEARN.fee(x)) || G.list.find(x => x.prov === S.lp && x.offer === 'job');
    const cost = () => { S.lp ? bindCost($('#l-cost'), rep()) : $('#l-cost').innerHTML = ''; }; cost();
    main.oninput = e => { if (e.target.id === 'l-prov') { S.lp = e.target.value; cost(); save(); } const f = e.target.dataset.fam; if (f) { S.fam[f] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value); cost(); $(`[data-fam="${f}"]`).focus(); save(); } };
    main.onclick = copyFrom;
  }

  // ---------- Compare ----------
  function compare() {
    const opt = v => '<option value="">Choose</option>' + byName(C.ranked).map(k => `<option value="${k}"${k === v ? ' selected' : ''}>${P[k].name}</option>`).join('');
    main.innerHTML = `<section style="padding-bottom:20px"><div class="wrap"><h1 tabindex="-1">Compare provinces</h1><p class="lead" style="margin:14px 0 8px">Choose up to three and see them side by side.</p><p class="mute" style="margin-bottom:22px">${est('ranking')} Ranks are our own, out of 11 provinces and territories. Landing data to ${IRCC.through}. Rules read on ${RULES.checked}.</p><div class="fields wide4">${[0, 1, 2].map(i => `<div class="f"><label for="cp-${i}">Province ${i + 1}</label><select id="cp-${i}" data-cp="${i}">${opt(S.cp[i])}</select></div>`).join('')}</div></div></section><section style="padding-top:20px;border:0"><div class="wrap"><table class="cmp" id="cmp"></table></div></section>`;
    const draw = () => {
      const ks = S.cp.filter(k => P[k]); if (!ks.length) { $('#cmp').innerHTML = '<tbody><tr><td>Choose a province above to start.</td></tr></tbody>'; return; }
      const pos = id => { const l = C.rank(C.PRESETS[id][1]).map(r => r.k); return k => `${l.indexOf(k) + 1} of 11`; };
      const rows = [['Overall rank', pos('all')], ['Rank for its own graduates', pos('stay')], ['Rank for graduates who move there', pos('move')], ['Rank for TEER 4–5 jobs', pos('semi')], ['Rank with no job offer', pos('nojob')], ['People landing each year', k => n0(C.stats[k].avg)], ['For every 1,000 residents', k => n1(C.stats[k].per1k)], ['Programs you can use today', k => G.list.filter(g => g.prov === k && ['open', 'limited', 'full'].includes(g.status)).length], ['Provincial fee', k => { const g = G.list.find(x => x.prov === k && x.offer === 'job' && LEARN.fee(x)); return g ? $$$(LEARN.fee(g)) : 'Not stated'; }], ['Time for the province to decide', k => LEARN.decide[k] ? LEARN.decide[k][1] : 'Not published'], ['If you studied there', k => P[k].rules.in[1]], ['If you studied elsewhere', k => P[k].rules.out[1]], ['TEER 4–5 jobs', k => P[k].rules.semi[1]], ['Without a job offer', k => P[k].rules.nojob[1]], ['Best for', k => P[k].best[0]], ['Watch out for', k => P[k].watch[0]]];
      $('#cmp').style.setProperty('--n', ks.length); $('#cmp').innerHTML = `<thead><tr><th></th>${ks.map(k => `<th scope="col">${provLink(k)}</th>`).join('')}</tr></thead><tbody>${rows.map(([t, f]) => `<tr><th scope="row">${t}</th>${ks.map(k => `<td>${f(k)}</td>`).join('')}</tr>`).join('')}</tbody>`;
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
          const b = document.createElement('button'); b.type = 'button'; b.className = 'term'; b.dataset.term = k; b.textContent = m[1]; b.setAttribute('aria-label', `${m[1]}, what is this?`); last = m.index + m[1].length;
          const tail = (text.slice(last).match(/^[.,;:)!?”]+/) || [''])[0]; // keeps the full stop on the same line as the word
          if (tail) { const w = document.createElement('span'); w.className = 'nb'; w.append(b, tail); frag.append(w); last += tail.length; } else frag.append(b);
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
  const lower = t => /^(TEER|PEI|PGWP|NB|NS|BC|MB|SK|AB|CLB|French|English|Alberta|Manitoba|Saskatchewan|Nova|New|British|Ontario|Quebec|Memorial|International|NWT|Canada|Vancouver|Express|Atlantic|UPEI|PR)/.test(t) ? t : t[0].toLowerCase() + t.slice(1);
  // The job box on “PR by job” and “Job chances”. A job entered on one page stays on the other. It starts empty.
  const FIND = () => `<div class="find"><label for="t-q">TEER, NOC code or job title</label><input type="text" id="t-q" autocomplete="off" value="${esc(S.sj.q)}" placeholder="4, 65201 or barista"><div id="t-hits" aria-live="polite"></div></div>
      <div id="t-mine"></div><fieldset class="chips" style="margin-bottom:22px"><legend>Or pick a level</legend>${TEER.map((t, i) => `<button type="button" class="chip" data-lvl="${i}" title="${t[1]}">TEER ${i}: ${t[0]}</button>`).join('')}</fieldset>
      <div class="fields" id="t-more"></div>`;
  const who = () => ({ permit: S.sj.permit, studyProv: S.sj.studyProv || (S.sj.permit && S.sj.permit !== 'pgwp' ? 'no' : '') });
  const EMPTY = '<section style="padding-top:0;border:0"><div class="wrap"><div class="say"><p>Type or choose a job above to see the ranking. Nothing is chosen for you.</p></div></div></section>';
  function bindFind(draw, help, click) {
    const f = S.sj;
    const extra = () => { $('#t-more').innerHTML = `<div class="f"><label for="t-permit">Permit, if you want to narrow it</label>${help ? `<small>${help}</small>` : ''}<select id="t-permit" data-t="permit"><option value="">Any permit</option>${ASK.PERMITS.filter(x => x[0] !== 'idk').map(([a, b]) => `<option value="${a}"${f.permit === a ? ' selected' : ''}>${b}</option>`).join('')}</select></div>${f.permit === 'pgwp' ? `<div class="f"><label for="t-studyProv">Where you studied</label>${help ? '<small>Some provinces ask for this before they nominate you.</small>' : ''}<select id="t-studyProv" data-t="studyProv"><option value="">Choose</option>${byName(ALL.filter(k => k !== 'NU')).map(k => `<option value="${k}"${f.studyProv === k ? ' selected' : ''}>${P[k].name}</option>`).join('')}</select></div>` : ''}${help ? `<div class="f"><label for="t-fr">Could you do this job in French?</label><small>French is the normal language of work in Quebec.</small><select id="t-fr" data-t="fr"><option value="">Choose</option>${YN.map(([a, b]) => `<option value="${a}"${f.fr === a ? ' selected' : ''}>${b}</option>`).join('')}</select></div>` : ''}`; };
    const show = () => {
      $$('[data-lvl]').forEach(b => b.setAttribute('aria-pressed', !f.noc && b.dataset.lvl === f.teer));
      $('#t-mine').innerHTML = has('job') && S.me.noc && S.me.noc !== f.noc ? `<p>The job in your own answers: <button type="button" class="link" data-noc="${S.me.noc}">${S.me.noc} ${nocName(S.me.noc)}</button></p>` : '';
      draw(); save();
    };
    const set = (noc, teer) => { f.noc = noc; f.teer = teer; $('#t-hits').innerHTML = ''; show(); };
    const pick = code => { f.q = `${code} ${nocName(code)}`; $('#t-q').value = f.q; set(code, code[1]); };
    const hits = () => {
      const r = C.findNoc(f.q), q = f.q.trim();
      if (!q) return set('', '');
      if (r.teer !== null) return set('', String(r.teer));
      if (r.jobs.length === 1 && /^\d{5}/.test(q)) return set(r.jobs[0].code, r.jobs[0].code[1]);
      $('#t-hits').innerHTML = q.length < 2 ? '' : r.jobs.length ? hitList(r.jobs) : '<p class="small" style="margin:10px 0 0">No job found. Try a simpler word, such as cook or driver.</p>';
    };
    main.oninput = e => {
      if (e.target.id === 't-q') { f.q = e.target.value; hits(); return save(); }
      const k = e.target.dataset.t; if (!k) return; f[k] = e.target.value; if (k === 'permit') { if (f.permit !== 'pgwp') f.studyProv = ''; extra(); $('#t-permit').focus(); } show();
    };
    main.onkeydown = e => { if (e.target.id === 't-q' && e.key === 'Enter') { e.preventDefault(); const r = C.findNoc(f.q); if (r.jobs[0]) pick(r.jobs[0].code); } };
    main.onclick = e => {
      const l = e.target.closest('[data-lvl]'), j = e.target.closest('[data-noc]');
      if (l) { f.q = ''; $('#t-q').value = ''; set('', l.dataset.lvl); }
      if (j) { const far = j.closest('#t-out'); pick(j.dataset.noc); if (far) { scrollTo(0, 0); $('#t-q').focus({ preventScroll: true }); } }
      if (click) click(e);
    };
    extra(); show(); if (f.q && !f.noc && f.teer === '') hits();
  }
  function teer() {
    main.innerHTML = `
    <section style="padding-bottom:26px"><div class="wrap"><h1 tabindex="-1">PR rules by job, province by province</h1><p class="lead" style="margin-top:14px">Type a TEER level, a five-digit NOC code or a job title. We rank every province by its PR rules for that job, for someone who does not work there yet. To see where the job itself is easier to get, open <a href="#jobs">job chances</a>.</p>${privacy()}
      ${FIND()}</div></section>
    <div id="t-out"></div>`;
    const f = S.sj;
    function draw() {
      if (f.teer === '') { $('#t-out').innerHTML = EMPTY; return; }
      const rows = CK.provinces({ noc: f.noc, teer: f.teer, ...who() }, todayStr()), n = f.noc && nocOf(f.noc), ok = rows.filter(x => x.best), top = ok.slice(0, 3), t = Number(f.teer), what = n ? `${n.title} (NOC ${n.code}, TEER ${t})` : `TEER ${t} jobs`, a = top[0];
      const fed = CK.job({ noc: f.noc, teer: f.teer, permit: f.permit, studyProv: f.studyProv }, todayStr()).filter(x => ['CA', 'RUR'].includes(x.prov) && !x.no && !x.only).sort(CK.easier);
      $('#t-out').innerHTML = `
      ${a ? `<div class="hero" style="padding:36px 0"><div class="wrap hero-in"><div aria-live="polite"><p style="margin-bottom:8px">Asks for the least, for ${esc(what)}</p><h2 style="font-size:clamp(30px,4.4vw,44px)">${P[a.k].name}</h2><p class="lead">${a.best.name}. ${needText(a.best)}</p>${top.length > 1 ? `<p>Next: ${top.slice(1).map(x => P[x.k].name).join(', then ')}.</p>` : ''}</div>
        <nav class="map" aria-label="Provinces ranked for this job">${mapHtml(ok, 'Not open or no program')}</nav></div></div>` : `<section><div class="wrap"><div class="say"><h3>No provincial program takes this</h3><p>Try another permit, or see the federal options below.</p></div></div></section>`}
      <section><div class="wrap">${f.noc ? '' : '<p class="note"><strong>This is for the whole TEER level, not for your job.</strong> A program can accept one TEER 4 job and refuse another. With a five-digit NOC code we use the lists each province publishes for that exact code.</p>'}<h2>All provinces for this ${f.noc ? 'job' : 'level'}</h2><p class="mute">${est('teer')} Our own points out of 100, from the written rules read on ${RULES.checked}. They are not official and they are not your score.${f.noc ? ` This list is for NOC ${f.noc} only.` : ''}</p><p>Sorted by how long you must work there first, how much past work you need and if the province picks your job first, then by how many programs take you and how many spaces the province has.</p>
        <ol class="ranks">${rows.map((x, i) => provRow(x, i)).join('')}</ol>
        <p class="small" style="margin-top:16px">Programs whose official page we could not read get a lower score. It uses only the rules for this job${f.permit ? ' and permit' : ''}. Your age, language, school and experience are not assumed, so they are listed as things you need. <a href="#start">Check every rule with your own answers</a>.</p></div></section>
      ${fed.length ? `<section><div class="wrap"><h2>Federal and community programs for this job</h2>${fed.map(progRow).join('')}</div></section>` : ''}
      <section><div class="wrap"><h2>Every TEER level at a glance</h2><p>${est('teer')} Our own points out of 100 for each level, without a specific job.</p><div class="scroll"><table class="heat"><thead><tr><th>Province</th>${TEER.map((_, i) => `<th>TEER ${i}</th>`).join('')}</tr></thead><tbody>${grid()}</tbody></table></div></div></section>`;
      explain($('#t-out'));
    }
    function grid() {
      const cols = TEER.map((_, t) => Object.fromEntries(CK.provinces({ teer: String(t), ...who() }, todayStr()).map(x => [x.k, x.score]))), avg = k => cols.reduce((a, c) => a + c[k], 0);
      return C.ranked.slice().sort((a, b) => avg(b) - avg(a)).map(k => `<tr><th scope="row">${provLink(k)}</th>${cols.map(c => `<td style="background:color-mix(in srgb,var(--red) ${Math.round(c[k] * .4)}%,transparent)">${Math.round(c[k])}</td>`).join('')}</tr>`).join('');
    }
    bindFind(draw);
  }
  function provRow(x, i) {
    const b = x.best;
    return `<li class="tr"><div class="rk"><b>${b ? i + 1 : '–'}</b><div><h3><a href="#province-${x.k.toLowerCase()}">${P[x.k].name}</a></h3>${b ? `<p>${guideLink(b.id, b.name)}. ${needText(b)} <span class="tag ${CHT[b.chance][1]}">${CHT[b.chance][0]}</span></p>` : '<p>No program is open for this job and permit.</p>'}</div><div class="rk-score">${b ? `<div><span>Our estimate</span><strong class="num">${Math.round(x.score)} of 100</strong></div>${meter(x.score, 100)}` : ''}</div></div>
      <details class="grpd"><summary>${b ? `What ${P[x.k].name} asks for` : 'Why not'}</summary>${x.routes.map(progRow).join('')}${x.closed.length ? `<p style="margin-top:12px"><strong>Closed for this job or permit</strong></p><ul>${x.closed.map(c => `<li>${guideLink(c.id, c.name)}: ${c.no}</li>`).join('')}</ul>` : ''}</details></li>`;
  }

  // ---------- Job chances: where a job is easier to get ----------
  const TIER = { more: ['More than average', 'open'], same: ['About average', ''], fewer: ['Fewer than average', 'limited'] };
  const STAR = { 5: 'Very good', 4: 'Good', 3: 'Moderate', 2: 'Limited', 1: 'Very limited' }, SEEK = { 1: 'A small number', 2: 'A moderate number', 3: 'Several' };
  const money = (c, v) => c.yearly ? `$${n0(v)}` : `$${v.toFixed(2)}`, payText = c => c && c.pay ? `${money(c, c.pay)} ${c.yearly ? 'a year' : 'an hour'}` : '';
  const hirer = p => ['lmia', 'treaty', 'fmob', 'none'].includes(p) ? 'yes' : p && p !== 'study' ? 'no' : '';
  function jobs() {
    main.innerHTML = `
    <section style="padding-bottom:26px"><div class="wrap"><h1 tabindex="-1">Where is it easier to get a job?</h1><p class="lead" style="margin-top:14px">Enter your job or TEER level. We rank the provinces by how many jobs are open for every 100 people in that job. The numbers come from Statistics Canada and Job Bank.</p>${privacy()}
      ${FIND()}</div></section>
    <div id="t-out"></div>`;
    if (!HIRE.data()) return numbersLater();
    main.onchange = e => { if (e.target.id === 'em-prov') { S.emp = e.target.value; save(); HP.drawEmployers(); } };
    bindFind(drawJobs, 'It decides if an employer needs an LMIA to hire you.', e => { const b = e.target.closest('[data-by]'); if (b) { S.sj.by = b.dataset.by; drawJobs(); save(); $(`[data-by="${S.sj.by}"]`).focus({ preventScroll: true }); } });
  }
  // The numbers are a separate file, so the rest of the site opens without waiting for them.
  function numbersLater() {
    const s = $('#hiring-data'), on = () => location.hash.slice(1) === 'jobs', say = t => { if (on()) $('#t-out').innerHTML = `<section style="padding-top:0;border:0"><div class="wrap"><div class="say"><p>${t}</p></div></div></section>`; };
    say('Loading the job numbers.');
    s.addEventListener('load', () => { if (on()) { jobs(); explain(main); } }, { once: true }); s.addEventListener('error', () => say('The job numbers did not load. Check your connection, then reload this page.'), { once: true });
  }
  function drawJobs() {
    const f = S.sj, out = $('#t-out'), H = HIRE.data(); if (f.teer === '') { out.innerHTML = EMPTY; return; }
    const n = f.noc && nocOf(f.noc), r = n ? HIRE.job(f.noc) : HIRE.teer(f.teer), J = n ? H.job[f.noc] : null, these = !n ? 'at this level' : r.exact ? 'in this job' : 'in these jobs', what = n ? `${n.title} (NOC ${n.code}, TEER ${f.teer})` : `TEER ${f.teer} jobs`;
    const pnp = Object.fromEntries(CK.provinces({ noc: f.noc, teer: f.teer, ...who() }, todayStr()).map(x => [x.k, x])), qc = CK.job({ noc: f.noc, teer: f.teer, permit: f.permit, studyProv: f.studyProv }, todayStr()).find(x => x.prov === 'QC' && !x.no);
    const prText = (k, long) => { const b = k === 'QC' ? qc : pnp[k] && pnp[k].best; return k === 'NU' ? 'Nunavut has no nominee program.' : !b ? `No program there takes ${n ? 'this job' : 'this level'}${f.permit ? ' with your permit' : ''}.` : `${guideLink(b.id, b.name)}. ${needText(b)}${b.off ? '' : ' Not confirmed on the official site.'}${long ? ` <span class="tag ${CHT[b.chance][1]}">${CHT[b.chance][0]}</span>` : ''}`; };
    const ur = k => H.prov[k].ur, high = k => ur(k) >= 1.2 * ur('CA'), up = r.ranked.filter(x => x.tier === 'more' && (f.fr !== 'no' || x.k !== 'QC')), count = x => x.open === null ? x.rate * x.people / 100 : x.open, about = v => n0(v >= 1000 ? Math.round(v / 10) * 10 : Math.max(5, Math.round(v / 5) * 5));
    const doubt = x => [x.est ? 'its number is an estimate from similar jobs' : x.rough ? 'its number is rough' : '', count(x) < 60 ? `only about ${about(count(x))} of these jobs are open there` : '', high(x.k) ? `unemployment there is ${n1(ur(x.k))}%` : ''].filter(Boolean);
    const a = up.find(x => !doubt(x).length) || up[0], sure = a && !doubt(a).length, over = sure ? up.slice(0, up.indexOf(a)) : [], also = up.filter(x => x !== a && !over.includes(x)), num = x => `${n1(x.rate)}${x.est ? ', estimate' : x.rough ? ', rough number' : ''}`;
    // Quebec first is little help to someone who does not speak French, so the best province outside it is named too, unless they said they do.
    const best = l => l.find(x => !doubt(x).length) || l[0], away = r.ranked.filter(x => x.k !== 'QC'), other = a && a.k === 'QC' && f.fr !== 'yes' ? best(away.filter(x => x.tier === 'more')) || best(away) : null, qcUp = f.fr === 'no' && r.ranked.find(x => x.k === 'QC' && x.tier === 'more');
    const first = up.filter(x => pnp[x.k] && pnp[x.k].best && pnp[x.k].best.chance === 'first').map(x => P[x.k].name), ch = n && r.change !== null ? Math.round(r.change * 100) : 0;
    const avg = r.part ? 'The average of the provinces with a number' : 'The Canadian average', list = r.ranked.map((x, i) => ({ ...x, i })), pay = k => J && J.at[k].pay ? J.at[k].pay / (J.at[k].yearly ? 2080 : 1) : 0;
    if (n && f.by === 'most') list.sort((x, y) => count(y) - count(x)); if (n && f.by === 'pay') list.sort((x, y) => pay(y.k) - pay(x.k));
    const max = Math.max(...list.map(x => x.rate)), need = hirer(f.permit);
    out.innerHTML = `
      <div class="hero" style="padding:36px 0"><div class="wrap hero-in"><div aria-live="polite"><p style="margin-bottom:8px">${sure ? 'Best odds with solid numbers, for ' : a ? 'Best odds, but less certain, for ' : ''}${esc(what)}</p><h2 style="font-size:clamp(30px,4.4vw,44px)">${a ? P[a.k].name : qcUp ? 'No province outside Quebec stands out' : 'No province stands out'}</h2>
        <p class="lead">${a ? `${n1(a.rate)} open jobs for every 100 people ${these}. ${avg} is ${n1(r.ca)}.` : `${qcUp ? 'No other province' : 'No province'} is far above average. ${avg} is ${n1(r.ca)} open jobs for every 100 people ${these}. Compare pay and PR rules instead.`}</p>${other ? `<p>French is the normal language of work in Quebec. Outside Quebec, ${other.tier === 'more' ? `the best is ${P[other.k].name} (${num(other)})` : `no province is well above average. The closest is ${P[other.k].name} (${num(other)})`}.</p>` : ''}${a && !sure ? `<p>Be careful: ${listOf(doubt(a))}.</p>` : ''}${also.some(x => x !== other) ? `<p>Also well above average: ${listOf(also.filter(x => x !== other).slice(0, 4).map(x => `${P[x.k].name} (${num(x)})`))}.</p>` : ''}${over.slice(0, 3).map(x => `<p>${P[x.k].name} ranks higher (${n1(x.rate)}), but ${listOf(doubt(x))}.</p>`).join('')}${first.length ? `<p>${listOf(first)} also ${first.length === 1 ? 'picks' : 'pick'} this job first for PR.</p>` : ''}</div>
        <nav class="map" aria-label="Provinces ranked by open jobs">${mapHtml(r.ranked, 'Not ranked')}</nav></div></div>
      <section><div class="wrap">${n ? '' : '<p class="note"><strong>This is for the whole TEER level.</strong> Jobs at one level differ a lot. Enter your job title for a much better answer.</p>'}${n && !r.exact ? `<p class="note"><strong>This compares similar jobs.</strong> Too few provinces have a published number for this exact job, so we used its wider group: ${r.title}.</p>` : ''}
        ${n && J.ca ? `<p>Across Canada, about ${about(J.ca)} of these jobs are open${Math.abs(ch) >= 5 ? `, ${ch > 0 ? 'up' : 'down'} ${Math.abs(ch)}% from the year before` : ''}.${r.demand ? ` ${{ more: 'That is more for each worker than in the average job, so you start with better odds.', fewer: 'That is fewer for each worker than in the average job, so expect competition everywhere.', same: 'For each worker, that is close to the average job.' }[r.demand]}` : ''}</p>` : ''}
        <h2>Provinces ranked</h2><p class="mute">${est('jobs')} Open jobs for every 100 people, averaged from ${H.from} to ${H.to}. ${n ? r.exact ? `This list is for NOC ${n.code} only.` : 'This list is for a group of similar jobs.' : 'This list is for the whole TEER level.'}</p><p>The black mark on each bar is ${avg[0].toLowerCase() + avg.slice(1)}. “More” and “fewer” mean a gap of at least 20%.</p>
        ${n ? chips('by', [['easy', 'Easiest first'], ['most', 'Most open jobs'], ['pay', 'Highest pay']], f.by || 'easy', 'Sort by') : ''}
        <ol class="ranks">${list.map(x => { const c = J && J.at[x.k], ex = n && !r.exact && r.own.at[x.k], ads = n ? LEARN.jobAds(f.noc, x.k) : ''; return `<li class="tr"><div class="rk"><b>${x.i + 1}</b><div><h3><a href="#province-${x.k.toLowerCase()}">${P[x.k].name}</a></h3><p class="tags"><span class="tag ${TIER[x.tier][1]}">${TIER[x.tier][0]}</span>${x.est ? '<span class="tag">Estimate</span>' : x.rough ? '<span class="tag">Rough number</span>' : ''}${x.k === 'QC' && f.fr !== 'yes' ? '<span class="tag limited">French needed</span>' : ''}</p>
          <p>About ${about(count(x))} open jobs${n && !r.exact ? ' in the group' : ''}.${c && c.pay ? ` Usual pay ${payText(c)}.` : ''} Unemployment ${n1(ur(x.k))}%${high(x.k) ? ', well above the Canadian average' : ''}.</p><p><strong>PR:</strong> ${prText(x.k, 1)}</p></div>
          <div class="rk-score"><div><span>Open for every 100 people</span><strong class="num">${n1(x.rate)}</strong></div>${meter(x.rate, max, r.ca)}</div></div>
          ${n ? `<details class="grpd"><summary>More about ${P[x.k].name}</summary><dl class="facts">
            ${ex && ex.rate !== null ? `<div><dt>This exact job</dt><dd>${n1(ex.rate)} open for every 100 people</dd></div>` : ''}<div><dt>People ${these}</dt><dd>About ${n0(Math.round(x.people / 10) * 10)}</dd></div>
            ${c.pay ? `<div><dt>Pay, low to high</dt><dd>${c.low ? money(c, c.low) : '?'} to ${c.high ? money(c, c.high) : '?'} ${c.yearly ? 'a year' : 'an hour'}</dd></div>` : ''}
            ${c.outlook ? `<div><dt>Job Bank’s outlook, ${H.outlook}</dt><dd>${STAR[c.outlook]}, compared with other jobs there</dd></div>` : ''}${SEEK[c.why[2]] ? `<div><dt>Unemployed people with this experience</dt><dd>${SEEK[c.why[2]]}, says Job Bank</dd></div>` : ''}
            <div><dt>Foreign workers approved for this job</dt><dd>${c.hired ? n0(c.hired) : 'None'}, ${H.approved[0]} to ${H.approved[1]}</dd></div></dl>
            ${areaText(f.noc, x.k)}${x.est ? `<p>Statistics Canada does not publish this job’s number here. We estimated it from ${x.est}.</p>` : ''}
            <ul class="lnk"><li><a href="${ads}">These jobs on Job Bank now</a></li>${need === 'no' ? '' : `<li><a href="${LEARN.jobAds(f.noc, x.k, 1)}">Only jobs open to people without a Canadian permit</a></li>`}${LEARN.jobLinks(x.k).slice(1, -1).filter(l => f.noc[0] === '3' || !/health/i.test(l[0])).map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul></details>` : ''}</li>`; }).join('')}</ol>
        <p style="margin-top:18px"><a href="#teer">See every PR program for ${n ? 'this job' : 'this level'}</a>, or <a href="#start">check the rules with your own answers</a>.</p></div></section>
      ${r.rest.length ? `<section><div class="wrap"><h2>Not ranked</h2><p>${n ? 'Statistics Canada publishes no reliable number for this job here, so it has no rank here. The closest wider group is shown instead.' : 'Too many numbers are missing at this level, so we show all jobs together instead.'}</p><table class="stack nr"><thead><tr><th>Province</th><th>Closest number we have</th><th>Unemployment</th><th>PR</th></tr></thead><tbody>${r.rest.map(x => `<tr><th scope="row">${provLink(x.k)}</th><td>${n && x.people < HIRE.FEW ? `${x.people ? `Only about ${Math.max(5, Math.round(x.people / 5) * 5)} people do ${r.exact ? 'this job' : 'these jobs'} here. ` : ''}` : ''}${x.near.title}: ${n1(x.near.rate)} open for every 100 people. Canada: ${n1(x.near.ca)}.${J && J.at[x.k].pay ? ` Usual pay ${payText(J.at[x.k])}.` : ''}</td><td data-l="Unemployment">${n1(ur(x.k))}%</td><td data-l="PR">${prText(x.k)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
      ${n ? HP.employers(n.code) : `<section><div class="wrap"><h2>TEER ${f.teer} jobs with the most openings</h2><p>Across Canada, for the number of people in each job. Choose one to rank the provinces for it.</p><ul class="hits">${HIRE.top(f.teer).map(x => `<li><button type="button" data-noc="${x.code}"><b>${x.code}</b><span>${nocName(x.code)}</span><i>${n1(x.rate)} for every 100</i></button></li>`).join('')}</ul></div></section>`}
      ${need === 'no' ? '' : lmiaBox(n, J, need)}
      ${n && r.asks.some(x => x !== null) ? `<section><div class="wrap"><h2>What employers offer and ask for</h2><p>Share of the open jobs across Canada. Most PR programs need a full-time, permanent job.</p><dl class="facts">${[['Full-time', 0], ['Permanent', 1], ['Ask for less than 1 year of experience', 2], ['Open for 90 days or more', 3]].filter(([, i]) => r.asks[i] !== null).map(([t, i]) => `<div><dt>${t}</dt><dd class="num">${r.asks[i]}%</dd></div>`).join('')}</dl><p>Some jobs need a licence from the province before you can start, such as nurse, teacher and many trades. <a href="https://www.jobbank.gc.ca/findajob/foreign-candidates">Check your job on Job Bank</a>.</p></div></section>` : ''}
      <section><div class="wrap"><h2>Every TEER level at a glance</h2><p>Open jobs for every 100 people. Darker means more than the Canadian average for that level. A dash means too few numbers are published.</p>${glance()}</div></section>
      <section><div class="wrap narrow"><h2>How this works</h2><ul><li><strong>Open jobs.</strong> Statistics Canada asks about 100,000 workplaces every 3 months. We average ${H.from} to ${H.to}.</li><li><strong>People in the job.</strong> The 2021 Census, raised by how much each province’s labour force has grown since. It is the only count made the same way everywhere.</li><li><strong>The order.</strong> More open jobs for every 100 people means fewer people for each opening. Pay, unemployment and PR rules are shown but do not change the order.</li><li><strong>Rough number.</strong> Statistics Canada says to use it with caution, or published only 2 of the 4 quarters.</li><li><strong>Estimate.</strong> The number for this job is hidden, so we worked it out from similar jobs. We do this only when the job is at least 30% of the wider group. On jobs with a known number, it was usually within about 17%.</li><li><strong>Not used for the order.</strong> Job Bank’s star ratings, because Job Bank says they cannot be compared between provinces.</li></ul>
        <h3 style="margin-top:22px">What is not counted</h3><p>Self-employed work, jobs in private homes and religious groups, and federal, provincial and territorial government offices. A high rank does not promise you a job.</p>
        <p class="small">Open jobs ${H.from} to ${H.to}, unemployment ${H.month}, pay ${H.wages}, read on ${H.read}. <a href="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410044401">Open jobs</a>, <a href="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810044901">census</a>, <a href="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410028701">unemployment</a>, <a href="https://open.canada.ca/data/en/dataset/adad580f-76b0-4502-bd05-20c125de9116">pay</a>, <a href="https://open.canada.ca/data/en/dataset/b0e112e9-cf53-4e79-8838-23cd98debe5b">outlook</a>, <a href="https://www.jobbank.gc.ca/trend-analysis/search-job-outlooks/frequently-asked-questions">Job Bank on comparing ratings</a>.</p></div></section>`;
    explain(out); HP.drawEmployers();
  }
  // Areas inside one province, best rated first.
  function areaText(noc, k) {
    const l = HIRE.areas(noc, k); if (!l.length) return '';
    return `<p><strong>Areas in ${inProv(k)}, by Job Bank’s outlook.</strong> ${[5, 4, 3, 2, 1].map(r => [r, l.filter(a => a.r === r).map(a => a.name)]).filter(x => x[1].length).map(([r, a]) => `${STAR[r]}: ${listOf(a)}.`).join(' ')}</p>`;
  }
  function lmiaBox(n, J, need) {
    const L = LEARN.lowWage, H = HIRE.data(), old = todayStr() > L.until, exempt = n && (n.code === '42202' || /^8[0-5]/.test(n.code));
    const rows = ALL.map(k => k).sort((a, b) => P[a].name.localeCompare(P[b].name)).map(k => {
      const c = J && J.at[k], city = Object.entries(L.city[k] || {}), shut = city.filter(x => x[1] >= L.limit), open = city.filter(x => x[1] < L.limit), hourly = c && c.pay ? c.pay / (c.yearly ? 2080 : 1) : 0, hi = hourly >= L.line[k];
      const got = n ? J.at[k].hired : Object.values(H.job).filter(j => j.code[1] === S.sj.teer).reduce((t, j) => t + j.at[k].hired, 0);
      return `<tr><th scope="row">${P[k].name}</th><td data-l="Low-wage below">$${L.line[k].toFixed(2)}${hourly ? `<small>Usual pay ${payText(c)}: ${hi ? 'high-wage' : 'low-wage'}</small>` : ''}</td><td data-l="Low-wage not processed in">${shut.length ? listOf(shut.sort((a, b) => b[1] - a[1]).map(([t, u]) => `${t} (${n1(u)}%)`)) : 'No city'}</td><td data-l="Still processed in">${open.length ? `${listOf(open.map(x => x[0]))}, and places outside the listed cities` : shut.length ? 'Places outside the listed cities' : 'All places'}</td><td data-l="Workers approved" class="num">${n0(got)}</td></tr>`;
    }).join('');
    const body = `<p>An LMIA is the government’s approval to hire a foreign worker. If you have an open permit, you do not need one.</p><ul><li>Pay below the province’s line is “low-wage”. Pay at or above it is “high-wage”.</li><li>Low-wage applications are not processed in cities with ${L.limit}% unemployment or more.</li><li>${exempt ? '<strong>Your job is an exception to the city limit.</strong> So are' : 'Exceptions to the city limit:'} farm jobs, construction, food manufacturing, hospitals, nursing homes, some home care, early childhood educators, and jobs of 120 days or less.</li></ul>
      ${old ? `<p class="note"><strong>These city rates ended on ${D(CK.toDay(L.until))}.</strong> Check the <a href="${L.src}">current list</a> before you rely on it.</p>` : ''}<table class="stack lm"><thead><tr><th>Province</th><th>Low-wage below</th><th>Low-wage not processed in</th><th>Still processed in</th><th class="n">Workers approved</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="small">City rates apply until ${D(CK.toDay(L.until))}, then new ones are posted. Workers approved are positions on positive LMIAs, ${H.approved[0]} to ${H.approved[1]}, and not all of them led to a permit. <a href="${L.src}">City rates and exceptions</a>, <a href="${L.lineSrc}">pay lines</a>, <a href="https://open.canada.ca/data/en/dataset/90fed587-1364-4f33-a9ee-208181dc0b97">approved employers</a>.</p>`;
    return need === 'yes' ? `<section id="jobs-lmia"><div class="wrap"><h2>Your employer will usually need an LMIA</h2>${body}</div></section>` : `<section id="jobs-lmia"><div class="wrap"><h2>If an employer needs an LMIA to hire you</h2><p>This applies if you have no open work permit. Choose your permit above, or open the rules here.</p><details class="grpd"><summary>LMIA rules by province</summary>${body}</details></div></section>`;
  }
  function glance() {
    const H = HIRE.data(), cols = TEER.map((_, t) => HIRE.teer(t)), all = k => HIRE.whole(k).rate, cell = (v, ca) => v === null ? '<td>–</td>' : `<td style="background:color-mix(in srgb,var(--red) ${Math.round(Math.max(0, Math.min(1, (v / ca - .6) / 1.1)) * 40)}%,transparent)">${n1(v)}</td>`;
    const row = (name, k) => `<tr><th scope="row">${name}</th>${cell(all(k), all('CA'))}${cols.map(c => cell(k === 'CA' ? c.ca : c.at[k].rate, c.ca)).join('')}</tr>`;
    return `<div class="scroll"><table class="heat"><thead><tr><th>Province</th><th>All jobs</th>${TEER.map((_, i) => `<th>TEER ${i}</th>`).join('')}</tr></thead><tbody>${H.keys.slice().sort((a, b) => all(b) - all(a)).map(k => row(provLink(k), k)).join('')}${row('<strong>Canada</strong>', 'CA')}</tbody></table></div>`;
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
    const sum = i => ks.reduce((a, k) => a + T[k][i], 0), last = RULES.rounds, from = NOW.back(NOW.checked, 365), x0 = CK.toDay(from), at = d => CK.toDay(d) - x0, newer = at('2026-11-03') > 0, half = t => { const v = last.filter(r => r.t === t).map(r => r.c).sort((a, b) => a - b); return v[v.length >> 1]; }, less = Math.round((half('CEC') - half('French')) / 10) * 10;
    main.innerHTML = `
    <section><div class="wrap"><h1 tabindex="-1">Twelve years of PR data</h1><p class="lead" style="margin-top:14px">From IRCC’s open data files, January 2015 to October 2026. Provinces landed ${n0(sum(0))} people through nominee and Atlantic programs in 2015 and ${n0(sum(9))} in 2024.</p>
      <h2 style="margin-top:34px">People landing by province</h2><div class="scroll"><table class="heat"><caption>Nominee and Atlantic programs together. Darker means more people. 2026 covers January to October.</caption><thead><tr><th>Province</th>${IRCC.years.map(y => `<th>${y}</th>`).join('')}<th>Total</th></tr></thead><tbody>${ks.map(k => `<tr><th scope="row">${provLink(k)}</th>${T[k].map(v => `<td style="background:color-mix(in srgb,var(--red) ${Math.round(Math.sqrt(v / max) * 38)}%,transparent)">${n0(v)}</td>`).join('')}<td><strong>${n0(C.stats[k].total)}</strong></td></tr>`).join('')}</tbody></table></div></div></section>
    <section><div class="wrap"><h2>Express Entry cut-offs in the last 12 months</h2><p>${less > 0 ? `French speakers were usually invited with about ${less} fewer points than the Canadian Experience Class. ` : ''}${newer ? 'The line marks 3 November 2026, when new high-wage points began.' : ''}</p><div id="c-cut"></div>
      <details><summary>All ${last.length} rounds of the last 12 months</summary><div class="scroll"><table><thead><tr><th>Date</th><th>Round</th><th class="n">Invitations</th><th class="n">Cut-off</th></tr></thead><tbody>${last.map(r => `<tr><td class="num">${NOW.day(r.d)}</td><td>${r.t === 'CEC' ? 'Canadian Experience Class' : r.t === 'PNP' ? 'Provincial nominees' : r.t}</td><td class="n">${n0(r.i)}</td><td class="n">${r.c}</td></tr>`).join('')}</tbody></table></div><p class="small">Provincial nominee cut-offs include the 600 points a nomination adds.</p></details></div></section>
    <section><div class="wrap"><h2>Middle cut-off each year</h2><p>Half of that year’s rounds were lower and half were higher. Gaps are years without that type of round.</p><div id="c-year"></div></div></section>
    <section><div class="wrap two"><div><h2>Spaces planned for 2027</h2>${RULES.levels.map(([t, v]) => `<div class="sc"><div class="sc-h"><span>${t}</span><b>${n0(v)}</b></div>${meter(v, 100000)}</div>`).join('')}<p class="small" style="margin-top:12px">Canada plans 380,000 new permanent residents a year from 2027 to 2029. The PNP can run from 83,000 to 106,000 in 2027.</p></div>
      <div><h2>Graduates who became PRs</h2><p>Post-graduation permit holders landing through the nominee or Atlantic program each year, per 100 post-secondary students in the province.</p>${ks.filter(k => C.stats[k].yield !== null).sort((a, b) => C.stats[b].yield - C.stats[a].yield).map(k => `<div class="sc" style="padding:8px 0"><div class="sc-h" style="margin-bottom:5px"><span>${P[k].name}</span><b>${n1(C.stats[k].yield)}</b></div>${meter(C.stats[k].yield, 30)}</div>`).join('')}<p class="small" style="margin-top:12px">Average of 2022 to 2024. Graduates are counted where they landed, which may not be where they studied.</p></div></div></section>`;
    const cat = last.filter(r => !['CEC', 'French', 'PNP'].includes(r.t)), pt = r => ({ x: at(r.d), y: r.c, t: `${NOW.day(r.d)}: ${r.t === 'CEC' ? 'Canadian Experience Class' : r.t}`, s: [['Cut-off', r.c], ['Invitations', n0(r.i)]] }), of = t => last.filter(r => r.t === t).map(pt);
    const firsts = Array.from({ length: 13 }, (_, i) => { const d = new Date(Date.UTC(+from.slice(0, 4), +from.slice(5, 7) + i, 1)); return [d.getTime() / 864e5 - x0, MON[d.getUTCMonth()]]; }).filter(([x]) => x > 4 && x < 361).filter((_, i) => i % 2 === 0), top = Math.max(600, Math.ceil(Math.max(...cat.map(r => r.c), ...last.filter(r => r.t !== 'PNP').map(r => r.c)) / 75) * 75);
    plot($('#c-cut'), [['Canadian Experience Class', of('CEC'), 'c1', 1], ['French speakers', of('French'), 'c2', 1], ['Job categories', cat.map(pt), 'c3', 0]], { x: [0, 365], y: [150, top], step: 75, ticks: firsts, ...(newer ? { mark: at('2026-11-03') } : {}) });
    const all = Object.values(RULES.cutYears).flatMap(o => Object.values(o)), end = Math.max(...Object.values(RULES.cutYears).flatMap(o => Object.keys(o).map(Number))), lo = Math.floor((Math.min(...all) - 5) / 30) * 30, hi = Math.ceil((Math.max(...all) + 5) / 30) * 30;
    plot($('#c-year'), Object.entries(RULES.cutYears).map(([t, o], i) => [t, Object.entries(o).map(([y, c]) => ({ x: +y, y: c, t: `${t}, ${y}`, s: [['Middle cut-off', c]] })), 'c' + [4, 1, 2][i], 1]), { x: [2014.6, end + .4], y: [lo, hi], step: 30, ticks: Array.from({ length: (end - 2015 >> 1) + 1 }, (_, i) => 2015 + i * 2).map(y => [y, y]), gap: 1 });
  }
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // ---------- Sources ----------
  // The official page behind each points grid, and the date of the rules in it.
  const GRID = RULES.grids;
  const REPO = SITE.repo;
  function sources() {
    const guideRow = g => `<tr><th scope="row">${guideLink(g.id, g.name)}</th><td data-l="Read on">${dl(g.read)}</td><td data-l="Page updated">${offPage(g) ? g.printed ? dl(g.printed) : 'No date on the page' : 'Not confirmed on the official site'}</td><td data-l="In force since">${g.since.length ? g.since.map(([d, t, u]) => `<a href="${u}">${dl(d)}</a>: ${lower(t)}`).join('<br>') : 'Not published'}</td></tr>`;
    const groups = [...byName(ALL.filter(k => k !== 'NU')).map(k => [P[k].name, G.list.filter(g => g.prov === k)]), ['Federal, Atlantic and community programs', G.list.filter(g => !P[g.prov])]];
    main.innerHTML = `<section><div class="wrap"><h1 tabindex="-1">Sources and limits</h1><p class="lead" style="margin-top:14px">Rules were read on ${RULES.checked}. Landing numbers run to ${IRCC.through}.</p>
      <nav class="jump" aria-label="On this page">${[['limits', 'What to be careful about'], ['method', 'How we work things out'], ['scope', 'What is covered'], ['dates', 'When each rule was read'], ['log', 'Changes to this site'], ['fix', 'Who runs this, and mistakes'], ['privacy', 'Privacy'], ['pages', 'Official pages']].map(([i, t]) => `<a href="#sources-${i}">${t}</a>`).join('')}</nav></div></section>
      <section id="sources-limits"><div class="wrap"><h2>What to be careful about</h2><ul>
      <li><strong>This site is not official.</strong> Only IRCC and the provinces decide. Meeting the written rules lets you apply. It does not mean you are picked or accepted.</li>
      <li><strong>Two provinces were not read directly.</strong> The official sites of Prince Edward Island and Yukon block automated reading. Their rules come from consultant and news pages. They are marked “Not confirmed on the official site” and come after programs we could read.</li>
      <li><strong>Some rules are not checked.</strong> We compare what you enter. Rules about your employer, your savings or a provincial score are marked “Check yourself”.</li>
      <li><strong>Alberta’s communities change often.</strong> We read the pages of ${TOWNS.rural.filter(t => t.off).length} of the 31 communities. For ${TOWNS.rural.filter(t => t.st === 'ask').length} we found no current status. Ask the community before you accept a job.</li>
      <li><strong>Many dates are not published.</strong> ${NOW.ab.full('all') ? `Alberta has not posted its ${NOW.ab.year + 1} spaces. ` : ''}Ontario gives no date for its next round${NOW.sk.plan ? `, and Saskatchewan none for its windows in ${NOW.sk.plan}` : ''}.</li>
      <li><strong>Job chances are averages.</strong> Statistics Canada hides numbers it cannot rely on, so small provinces are often estimated or not ranked. A high rank means more open jobs for each worker. It does not promise you a job.</li>
      <li><strong>Guides are a starting point.</strong> Provinces can ask for papers that are not on these lists. Always use the official checklist too.</li>
      <li><strong>Graduates are counted where they landed.</strong> IRCC does not publish the province where each new permanent resident studied.</li>
      <li><strong>Small numbers are rounded.</strong> IRCC rounds to the nearest 5 and hides counts from 1 to 5, which are treated as 0 here.</li></ul></div></section>
      <section id="sources-method"><div class="wrap"><h2>How we work things out</h2><p>Everything marked “Estimate” is worked out here. This is how.</p>
        <h3 id="sources-ranking" class="mt">The ranking of provinces</h3><p>Each province gets 0 to 100 on seven measures, and the measures are averaged with the weights you choose. Three measures come from government statistics: people landing, people landing per 1,000 residents, and graduates who got PR. The other four are our own reading of the rules, from 0 to 10, with a reason beside each score. Change the weights and the order changes. <a href="#rankings">See the ranking</a>.</p>
        <h3 id="sources-teer" class="mt">PR rules by job</h3><p>Points out of 100: 55 for how long you must work there first, how much past work you need and if the province picks your job first; 15 for the number of programs that take you; 15 for the province’s spaces; 15 for its spaces per resident. A program whose official page we could not read gets fewer points. With a five-digit NOC code we use the job lists each province publishes. With a TEER level alone, a program can still refuse your job.</p>
        <h3 id="sources-jobs" class="mt">Job chances</h3><p>Open jobs divided by the people who do that job, from Statistics Canada. The <a href="#jobs">job chances page</a> explains the averages and when a number is an estimate.</p>
        <h3 id="sources-score" class="mt">Points and scores</h3><p>We add up the points of the official grids below from your answers. A real score can differ, because an officer decides from your papers. What we leave out or simplify is listed here.</p>
        <table class="stack"><thead><tr><th>Grid</th><th>Highest score</th><th>Version</th><th>Left out or simplified</th></tr></thead><tbody>${Object.entries(GRID).map(([k, [t, u, v]]) => `<tr><th scope="row"><a href="${u}">${t}</a></th><td data-l="Highest score" class="num">${n0(k === 'CRS' ? C.CRS_MAX : k === 'FSW' ? 100 : C.grids[k](C.DEFAULT).max)}</td><td data-l="Version">${v}</td><td data-l="Left out">${C.UNASKED[k].length ? `${C.UNASKED[k].join('. ')}.` : 'Nothing'}</td></tr>`).join('')}</tbody></table>
        <p class="small">Express Entry: 570 points for you and your partner together, 100 for skill combinations and up to 600 extra points make ${n0(C.CRS_MAX)}.</p>
        <h3 id="sources-checker" class="mt">Your options, rule by rule</h3><p>Each of the ${SCOPE.checked} programs has a list of written rules. We put each rule next to your answer. A program says “Rules met now” only when no rule we can compare is open. Programs are sorted by what is still missing, then by who the province picks first. “What if” lines change one answer on a copy and compare every program again.</p>
        <h3 id="sources-time" class="mt">Times</h3><p>We add the published times: the province’s, then IRCC’s from ${HELP.said(WAITS.updated)}. If a province publishes none, we say so and leave a gap. Nobody publishes how long you wait to be invited.</p>
        <h3 id="sources-cost" class="mt">Costs</h3><p>Government fees are the official ones. Tests, diploma reports and medical exams are private prices that differ by city, so they are ranges.</p></div></section>
      <section id="sources-scope"><div class="wrap"><h2>What is covered</h2>${scopeHtml()}</div></section>
      <section id="sources-dates"><div class="wrap"><h2>When each rule was read</h2><p>For every guide: the day we read it, the date the official page shows for itself, and rules with a published start date.</p>${groups.map(([t, l]) => `<details class="grpd"><summary>${t}: ${l.length === 1 ? '1 guide' : `${l.length} guides`}</summary><table class="stack rd"><thead><tr><th>Guide</th><th>We read it on</th><th>Page last updated</th><th>In force since</th></tr></thead><tbody>${l.map(guideRow).join('')}</tbody></table></details>`).join('')}</div></section>
      <section id="sources-log"><div class="wrap narrow"><h2>Changes to this site</h2>${LOG.map(l => `<h3 class="mt">${dl(l.date)}: ${lower(l.title)}</h3><ul>${l.items.map(t => `<li>${t}</li>`).join('')}</ul>`).join('')}</div></section>
      <section id="sources-fix"><div class="wrap narrow"><h2>Who runs this, and mistakes</h2><p>One person runs this site as a volunteer project, through the GitHub account <a href="${REPO}">ExtraOrdinaire1</a>. It is not a government, a law firm or a consultant, and nobody pays for a place in a ranking.</p>
        <h3>If something is wrong</h3><p><a class="btn" href="#report">Report a mistake</a></p><ul><li>We compare your report with the official page.</li><li>If the site is wrong, we correct it and add it to the list of changes above, with the date.</li><li>If the official page does not settle it, we say so on the guide.</li></ul>
        <h3>How often it is updated</h3><ul><li>Every morning a program reads official news, draws, scores and waiting times, and puts them on the site. <a href="#news">See the news</a>.</li><li>It also compares ${NEWS.watched} official rules pages with the day we read them. When one changes, the guide shows a warning until the change has been read and a person has approved the correction. A rule never changes here by itself.</li><li>The sites of Prince Edward Island and Yukon cannot be compared by a program. Their guides say so, and we read them again by hand.</li><li>Landing statistics come in every month, and open jobs every 3 months.</li><li>If the program stops for a week, every page says so by itself.</li></ul></div></section>
      <section id="sources-privacy"><div class="wrap narrow"><h2>Privacy</h2><ul><li>Your answers, ticks and plans are saved only in this browser, so you find them again next time.</li><li>There are no accounts, ads, cookies or visitor counts. No page sends your answers anywhere.</li><li>The letters on the page come from Google Fonts. Google can see your internet address, but not your answers.</li><li>GitHub hosts the site and can see that you visited it.</li><li>Links go to other sites, which have their own rules.</li></ul>${privacy()}</div></section>
      <div id="sources-pages">${RULES.sources.map(([t, l]) => `<section><div class="wrap"><h2>${t}</h2><ul>${l.map(([a, u]) => `<li><a href="${u}">${a}</a></li>`).join('')}</ul></div></section>`).join('')}
      <section><div class="wrap"><h2>Official provincial pages</h2><div class="two">${ALL.map(k => `<div><h3>${P[k].name}</h3><ul>${P[k].links.map(([a, u]) => `<li><a href="${u}">${a}</a></li>`).join('')}</ul></div>`).join('')}</div></div></section></div>`;
    main.onclick = copyFrom;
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
      box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}">${g}<circle class="hot" r="8" fill="none" stroke="var(--ink)" stroke-width="2" visibility="hidden"/></svg>`;
    });
    box.onpointermove = box.onpointerdown = e => {
      const b = box.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let best = null, bd = 1600;
      for (const p of pts) { const q = (p[0] - mx) ** 2 + (p[1] - my) ** 2; if (q < bd) { bd = q; best = p; } }
      const h = $('.hot', box); if (!best) { h.setAttribute('visibility', 'hidden'); return hideTip(); }
      h.setAttribute('cx', best[0]); h.setAttribute('cy', best[1]); h.setAttribute('visibility', 'visible'); showTip(e, best[2].t, best[2].s);
    };
    box.onpointerleave = () => { hideTip(); const h = $('.hot', box); if (h) h.setAttribute('visibility', 'hidden'); };
  }

  // ---------- Routing ----------
  const NP = NEWSPAGE({ $, $$, esc, main, P, G, byName, save, ALL, FREE, REPO, state: () => S });
  const HP = HELPPAGES({ $, $$, esc, n0, main, P, C, CK, G, ctl, est, privacy, D, dl, dys, mo, listOf, lower, cap1, byName, hitList, nocName, nocOf, copyFrom, save, explain, todayStr, guideLink, place, provName, full, ST, ALL, REPO, refocus, warn: NP.warn, state: () => S });
  if (NEWSPAGE.any()) new MutationObserver(() => NEWSPAGE.stamp(main)).observe(main, { childList: true, subtree: true });
  const VIEWS = { home, news: NP.news, rankings: home, start: start_, permit, moving, learn, compare, pnp, teer, jobs, students, calculator, pathways, data, sources, ...HP.views };
  // The menu: five parts, and every page inside its part. The second row and the list at the bottom of the page are made from it, so no page can be lost.
  const MENU = [
    ['start', 'Start here', [['start', 'Check my options'], ['permit', 'My permit date'], ['calculator', 'My points'], ['moving', 'Does my work count?']]],
    ['jobs', 'Jobs', [['jobs', 'Where jobs are easier'], ['teer', 'PR rules by job'], ['letter', 'Job code and letter']]],
    ['pnp', 'Programs', [['pnp', 'All guides'], ['rankings', 'Provinces ranked'], ['compare', 'Compare provinces'], ['pathways', 'Every way to get PR'], ['news', 'News and draws'], ['data', 'PR numbers']]],
    ['students', 'Students', [['students', 'Stay or move'], ['pgwp', 'Work permit after study'], ['canwork-study', 'Work while you study']]],
    ['help', 'Help', [['help', 'Common problems'], ['canwork', 'Can I work?'], ['waiting', 'Waiting times'], ['papers', 'Paper dates'], ['scams', 'Scams'], ['learn', 'How PR works'], ['sources', 'Sources and limits'], ['report', 'Report a mistake']]],
  ];
  const PART = { province: 'rankings', guide: 'pnp' }, WIDE = matchMedia('(min-width: 641px)'); // on a phone the second row folds into one line
  WIDE.addEventListener('change', () => { const d = $('#sub details'); if (d) d.open = WIDE.matches; });
  function menu(view, id) {
    const at = id === 'canwork-study' ? id : PART[view] || view, part = MENU.find(m => m[2].some(x => x[0] === at)), sub = $('#sub');
    $$('#nav a').forEach(a => { const on = !!part && a.getAttribute('href') === '#' + part[0]; on ? a.setAttribute('aria-current', at === part[0] ? 'page' : 'true') : a.removeAttribute('aria-current'); });
    sub.hidden = !part; sub.innerHTML = part ? `<details class="wrap"${WIDE.matches ? ' open' : ''}><summary><span>${part[1]}: <b>${(part[2].find(x => x[0] === at) || [])[1]}</b></span></summary><ul>${part[2].map(([h, t]) => `<li><a href="#${h}"${h === at ? ' aria-current="page"' : ''}>${t}</a></li>`).join('')}</ul></details>` : '';
  }
  function route(first) {
    const id = location.hash.slice(1).toLowerCase(), m = id.match(/^province-([a-z]{2})$/), k = m && m[1].toUpperCase();
    const gd = id.match(/^guide-([a-z0-9-]+)$/), g = gd && GUIDES.get(gd[1]);
    const ls = id.match(/^(learn|sources|waiting|canwork|report|news)-([a-z0-9-]+)$/);
    redraw = []; hideTip(); closePop(); main.onclick = main.oninput = main.onkeydown = main.onchange = null;
    const view = ls ? ls[1] : g ? 'guide' : k && P[k] ? 'province' : VIEWS[id] ? id : 'home';
    view === 'guide' ? guide(g.id) : view === 'province' ? province(k) : ls ? VIEWS[ls[1]](ls[2]) : VIEWS[view]();
    explain(main); menu(view, id); old();
    const h = $('h1', main), at = view === 'rankings' ? $('#ranking') : ls && ls[1] !== 'report' && document.getElementById(id); document.title = `${view !== 'home' && h ? h.textContent + ' | ' : ''}Canada PR by province`;
    if (at) { // an address of one section: go there, and once more when the letters have loaded, because they move the page
      at.scrollIntoView(); if (first === true) { if (document.fonts) document.fonts.ready.then(() => { if (at.isConnected) at.scrollIntoView(); }); return; }
      const t = /^H\d$/.test(at.tagName) ? at : $('h2, h3', at); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } return;
    }
    if (first !== true) { scrollTo(0, 0); if (h) h.focus({ preventScroll: true }); }
  }
  // A site nobody updates must say so by itself: the daily numbers after a week, and then also rules that were read more than 90 days ago.
  // While the daily program runs, a rules page that changed carries its own warning. A copy inside Claude never updates.
  function old() {
    const now = CK.toDay(todayStr()), a = now - CK.toDay(RULES.read), b = now - CK.toDay(NEWS.run), el = $('#old'), l = [a > 90 && b > 7 && `<strong>These rules are ${a} days old.</strong> We last read them on ${RULES.checked}. Check the official page before you rely on anything here.`, b > 7 && `<strong>News, scores and waiting times are ${b} days old.</strong> ${FREE ? 'The daily update has stopped, so check the official pages.' : `<a href="${SITE.url}">Open the public site</a> for today’s numbers.`}`].filter(Boolean);
    el.hidden = !l.length; el.innerHTML = l.length ? `<div class="wrap">${l.join('<br>')}</div>` : '';
  }
  $('#pages').innerHTML = MENU.map(([, t, l]) => `<div><h3>${t}</h3><ul>${l.map(([h, x]) => `<li><a href="#${h}">${x}</a></li>`).join('')}</ul></div>`).join('');
  let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => redraw.forEach(([el, fn]) => el.isConnected && fn()), 120); });
  addEventListener('hashchange', route); addEventListener('scroll', hideTip, { passive: true });
  $('#skip').onclick = e => { e.preventDefault(); main.focus(); };

  function start(saved) {
    let old = saved && saved.me ? saved : null;
    if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* storage may be blocked */ }
    const f = fresh();
    // Older saves held example answers the person never gave, so only their ticks and followed plan are kept.
    if (old && old.v === 2 && old.me) S = { ...f, ...old, me: { ...f.me, ...old.me, past: (old.me.past || []).map(p => ({ ...ASK.blankPast(), ...p })) }, sj: { ...f.sj, ...old.sj }, g: { ...f.g, ...old.g }, done: { ...old.done }, ee: { ...old.ee }, fam: { ...f.fam, ...old.fam }, cp: (old.cp || f.cp).slice(0, 3), mv: { ...f.mv, ...old.mv }, weights: { ...f.weights, ...old.weights }, ...HELPPAGES.merge(old), nw: { ...f.nw, ...old.nw } };
    else if (old && old.done) S = { ...f, done: { ...old.done }, plan: old.plan || '', ee: { ...old.ee } };
    if (S.preset !== 'own' && !C.PRESETS[S.preset]) S.preset = 'all';
    route(true);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => S);
  hot && hot.ready ? hot.ready(start) : start((hot && hot.data) || {});
})();
