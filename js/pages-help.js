// The Help pages and the small tools behind them. app.js hands over its helpers, the rules are in help.js and the words in data-help.js.
const HELPPAGES = (() => {
  // The person's answers in these tools. Every one starts empty.
  const blank = () => ({ pg: { ...HELP.blankPgwp(), cipText: '' }, pap: HELP.blankPapers(), lt: { noc: '', q: '', ticks: [], title: '', current: '', from: '', to: '', status: '', hours: '', pay: '', per: '', benefits: '' }, wt: { key: '', year: '', month: '', tkey: '', sent: '' }, sc: [], emp: '' });
  const merge = old => { const b = blank(), o = k => ({ ...b[k], ...old[k] }); return { pg: o('pg'), pap: o('pap'), lt: { ...o('lt'), ticks: [...((old.lt || {}).ticks || [])] }, wt: o('wt'), sc: [...(old.sc || [])], emp: old.emp || '' }; };

  // Large lists are separate files that load only when a page needs them.
  const asked = {};
  function need(name) {
    if (window.MORE && MORE[name]) return Promise.resolve(MORE[name]);
    return asked[name] = asked[name] || new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = `js/more/${name}.js`;
      s.onload = () => ok(MORE[name]); s.onerror = () => { delete asked[name]; s.remove(); no(new Error(name)); }; document.head.append(s);
    });
  }
  const FAILED = '<p class="err">This list did not load. Check your connection, then try again.</p>';
  const REPORTS = SITE.reports, SEND = !!navigator.share && !window.claude; // inside Claude the share menu is blocked

  const make = h => {
    const { $, $$, esc, n0, main, P, C, G, ctl, est, privacy, D, dl, dys, mo, listOf, lower, cap1, byName, hitList, nocName, nocOf, copyFrom, save, explain, todayStr, place, provName, ST, ALL, REPO, CK } = h, T = HELPTEXT, st = h.state;
    const src = l => l.length ? `<p class="small">${l.map(([t, u]) => `<a href="${u}">${t}</a>`).join(', ')}</p>` : '', bul = l => l.length ? `<ul>${l.map(t => `<li>${t}</li>`).join('')}</ul>` : '';
    // id: the name of this page in the daily check of official pages (tools/watch_list.mjs).
    const head = (t, lead, more, id) => `<section style="padding-bottom:22px"><div class="wrap"><h1 tabindex="-1">${t}</h1><p class="lead" style="margin-top:14px">${lead}</p>${id ? h.warn('help-' + id, 'This page') : ''}${more || ''}</div></section>`;
    const READ = 'Read on IRCC’s pages on 27 December 2026.';
    const tag = s => `<span class="tag ${ST[s][1]}">${ST[s][0]}</span>`;

    // ---------- One form for every tool. Questions are hidden, never redrawn, so nobody loses the box they are typing in ----------
    const cipCtl = (a, id) => `<div class="f"><label for="${id}">What is your field of study?</label><small>Type the name, or the six-digit CIP code. Your school can tell you the code, and the code decides.</small><input type="text" id="${id}" data-cip autocomplete="off" value="${esc(a.cipText)}" placeholder="computer science or 11.0701"><div id="${id}-hits" aria-live="polite"></div></div>`;
    const field = (Q, a, k, pre) => `<div class="q${Q[k].t === 'cip' || Q[k].wide ? ' wide' : ''}" data-q="${k}"${Q[k].when && !Q[k].when(a) ? ' hidden' : ''}>${Q[k].t === 'cip' ? cipCtl(a, `${pre}-${k}`) : ctl(k, Q[k], a[k], `${pre}-${k}`)}</div>`;
    const wrong = (f, v) => v === '' || f.t === 'text' ? '' : f.t === 'num' ? (Number(v) >= f.min && Number(v) <= f.max ? '' : `Enter a number from ${f.min} to ${n0(f.max)}.`) : f.t === 'date' ? ASK.wrong({}, 'end', v, todayStr()) === '' || (v >= '2010-01-01' && v < '2015-01-01') ? '' : ASK.wrong({}, 'end', v, todayStr()) : '';
    function bind(root, a, Q, draw) {
      const put = (k, v) => { a[k] = v; for (const x of Object.keys(Q)) { const el = $(`[data-q="${x}"]`, root); if (el) el.hidden = !!Q[x].when && !Q[x].when(a); } save(); draw(k); };
      const say = (t, msg) => { const er = $('#' + t.id + '-e'); if (er) er.textContent = msg; t.setAttribute('aria-invalid', !!msg); };
      root.addEventListener('input', e => { const t = e.target, k = t.dataset.me; if (!k || !Q[k]) return; const msg = wrong(Q[k], t.value); say(t, msg); put(k, msg ? '' : t.value); });
      root.addEventListener('focusout', e => { const t = e.target; if (t.type === 'date' && !t.value) say(t, t.validity.badInput ? ASK.REAL : ''); });
      root.addEventListener('click', e => { const b = e.target.closest('[data-set]'); if (!b) return; $$('[data-set]', b.parentElement).forEach(x => x.setAttribute('aria-pressed', x === b)); put(b.dataset.set, b.dataset.v); });
    }
    const line = l => `<ol class="line">${l.map(([d, t, x, cls]) => `<li class="${cls || (d < CK.toDay(todayStr()) ? 'gone' : '')}"><b>${D(d)}</b><span><strong>${t}</strong><br>${x}</span></li>`).join('')}</ol>`;

    // ---------- Help: start from the problem ----------
    function help() {
      main.innerHTML = `${head('What are you stuck on?', 'Pick the sentence that sounds like you.')}
      <section style="padding-top:0;border:0"><div class="wrap"><div class="two">${Object.entries(T.groups).map(([g, t]) => `<div><h2>${t}</h2><ul class="ask">${T.stuck.filter(x => x[0] === g).map(([, q, a, to]) => `<li><a href="#${to}"><b>${q}</b><span>${a}</span></a></li>`).join('')}</ul></div>`).join('')}</div></div></section>
      <section><div class="wrap"><h2>Why these problems</h2><p>We looked at what newcomers, students and auditors reported in 2026.</p><dl class="proof">${T.proof.map(([n, t, s, u]) => `<div><dt>${n}</dt><dd>${t}<small><a href="${u}">${s}</a></small></dd></div>`).join('')}</dl><p>Is something missing? <a href="#report">Tell us</a>.</p></div></section>`;
    }

    // ---------- Post-graduation work permit ----------
    const PG = [['Your program', ['school', 'kind', 'months', 'start', 'full', 'cls', 'p3', 'p3same']], ['Your permits', ['applied', 'cip', 'permit', 'had']], ['Language, dates and passport', ['clb', 'tested', 'done', 'pass']]];
    let programs = null, fields = null;
    const loadPrograms = () => need('programs').then(raw => { if (!programs) { programs = HELP.programs(raw); fields = Object.fromEntries(Object.values(programs).filter(p => p.ok).map(p => [p.c, p.ok])); } });
    function pgwp() {
      const a = st().pg, S = HELP.src;
      main.innerHTML = `${head('Will you get a post-graduation work permit?', 'Answer from your own papers. Each answer is put next to IRCC’s rule, and you see the dates you must not miss.', privacy(), 'pgwp')}
      <div class="wrap calc" style="padding-bottom:44px"><div id="g-form">${PG.map(([t, ks]) => `<h2 class="fh">${t}</h2><div class="fields">${ks.map(k => field(HELP.PQ, a, k, 'g')).join('')}</div>`).join('')}</div><div id="out" tabindex="-1"></div></div>
      <section><div class="wrap two"><div><h2>What surprises people</h2><ul>
        <li><strong>Your study permit can end early.</strong> It ends 90 days after you finish, even if a later date is printed on it.</li>
        <li><strong>You must stop working when you finish</strong>, unless you have applied for a work permit. <a href="#canwork-done">See when you can work</a>.</li>
        <li><strong>You get this permit once.</strong> Do not use it on a short program if a longer one comes next.</li>
        <li><strong>Two programs can count together.</strong> Each one must qualify and be at least 8 months long. This page checks one program at a time.</li>
        <li><strong>Your passport can cut it short.</strong> Renew it before you apply.</li></ul>
        <p class="small"><a href="${S.PG}about.html">How long the permit lasts</a>, <a href="${S.PG}eligibility.html">who can get it</a>, <a href="${S.PG}get-documents.html">papers you need</a>, <a href="${S.PG}apply.html">how to apply</a>. ${READ}</p></div>
      <div><h2>If you cannot get it</h2><ul>
        <li>An employer can support another kind of permit. <a href="#jobs">See who hires foreign workers for your job</a>.</li>
        <li>Some provinces nominate people with a job offer, and then give a letter for a work permit. <a href="#start">Check your options</a>.</li>
        <li>A new program that qualifies can give you this permit later, if you never had one.</li>
        <li>Talk to a licensed consultant or lawyer before your study permit ends.</li></ul></div></div></section>`;
      const draw = () => {
        const r = HELP.pgwp(a, todayStr(), fields), n = r.missing.length, el = $('#out'), blankForm = Object.keys(HELP.PQ).every(k => a[k] === '');
        if (blankForm) { el.innerHTML = '<div class="say"><h3>Your result</h3><p>Answer the questions to see it. Nothing is filled in for you.</p></div>'; return; }
        const title = { no: r.no.length === 1 ? 'One rule is not met' : `${r.no.length} rules are not met`, ask: 'Not complete yet', todo: 'Possible, but do this first', ok: 'You meet the rules we can compare' }[r.verdict], show = r.verdict === 'no' ? r.no : r.todo;
        const len = r.len === null ? '' : r.len === 36 ? '3 years' : `${r.len} months`;
        el.innerHTML = `<div class="result${n ? ' part' : ''}"><h2 aria-live="polite">${title}</h2>
          ${n ? `<p class="partial"><strong>Partial result.</strong> Still missing: ${listOf(r.missing.map(k => HELP.PQ[k].n))}.</p>` : ''}
          ${show.length ? `<ul class="gates">${show.map(c => `<li>${tag(c.st)}<span><strong>${c.label}.</strong> ${c.rule}. ${c.you}.</span></li>`).join('')}</ul>` : ''}
          ${r.also.length ? `<h3>Check these yourself</h3><ul class="gates">${r.also.map(c => `<li>${tag('also')}<span><strong>${c.label}.</strong> ${c.rule}. ${c.you}.</span></li>`).join('')}</ul>` : ''}
          ${len && r.verdict !== 'no' ? `<h3>If it is approved</h3><p>It can last up to <strong>${len}</strong>.${r.cut ? ` Your passport ends on ${D(r.pass)}, so the permit would stop there. Renew the passport first.` : ''}</p>` : ''}</div>
          ${r.dates.length ? `<h2 class="mt">Your dates</h2>${line(r.dates)}` : ''}
          <h2 class="mt">Every rule</h2><table class="stack ckt"><thead><tr><th>The rule</th><th>You</th><th>Result</th></tr></thead><tbody>${r.checks.map(c => `<tr><th scope="row"><small>${c.label}</small>${c.rule}${c.src ? ` <a href="${c.src}">Source</a>` : ''}</th><td data-l="You">${c.st === 'ask' ? 'Not entered' : c.you}</td><td>${tag(c.st)}</td></tr>`).join('')}</tbody></table>
          <p class="small">This compares your answers with IRCC’s written rules. An officer decides.</p>`;
        explain(el);
      };
      // The field of study list is large, so it loads when someone needs it.
      const inp = $('#g-cip'), hits = $('#g-cip-hits'), find = () => {
        if (inp.value.trim().length < 2) { hits.innerHTML = ''; return; } if (!programs) { hits.innerHTML = '<p class="small">Loading the list.</p>'; loadPrograms().then(() => { find(); draw(); }, () => { hits.innerHTML = FAILED; }); return; }
        const l = HELP.findProgram(programs, inp.value); hits.innerHTML = l.length ? `<ul class="hits cip">${l.map(p => `<li><button type="button" data-pick="${p.c}"><b>${HELP.dot(p.c)}</b><span>${p.t}${p.via ? `<small>${esc(p.via)}</small>` : ''}</span><i>${p.ok ? 'Counts' : 'Does not count'}</i></button></li>`).join('')}</ul>` : '<p class="small">No field found. Try a simpler word, or the code.</p>';
      };
      inp.oninput = () => { a.cipText = inp.value; a.cip = ''; save(); find(); draw(); };
      hits.onclick = e => { const b = e.target.closest('[data-pick]'); if (!b) return; a.cip = b.dataset.pick; a.cipText = `${HELP.dot(a.cip)} ${programs[a.cip].t}`; inp.value = a.cipText; hits.innerHTML = ''; save(); draw(); inp.focus(); };
      bind($('#g-form'), a, HELP.PQ, draw); if (a.cip && !programs) loadPrograms().then(draw, () => { hits.innerHTML = FAILED; }); draw(); explain($('#g-form'));
    }

    // ---------- Can I work? ----------
    const SAY = { yes: ['Yes', 'open'], limit: ['With limits', 'limited'], no: ['No', 'closed'] };
    function canwork(w) {
      const l = T.work.filter(x => x[0] === w);
      main.innerHTML = `${head('Can I work right now?', 'Choose who you are, then open the line that fits you.', `<nav class="chips" aria-label="Who are you?" style="margin-top:20px">${Object.entries(T.who).map(([k, t]) => `<a class="chip" href="#canwork-${k}"${k === w ? ' aria-current="true"' : ''}>${t}</a>`).join('')}</nav>`, 'canwork')}
      <section style="padding-top:0;border:0"><div class="wrap">${l.length ? `${l.map(([, q, v, a, more, show, s]) => `<details class="ckr cw"><summary><span class="nm"><b>${q}</b></span><span class="tag ${SAY[v][1]}">${SAY[v][0]}</span><span class="ln">${a}</span></summary><div class="ckb">${bul(more)}${show.length ? `<h4>What to show an employer</h4>${bul(show)}` : ''}${src(s)}</div></details>`).join('')}<p class="small" style="margin-top:18px">${READ}</p>` : '<div class="say"><p>Choose who you are above. Nothing is chosen for you.</p></div>'}
        <p class="note" style="margin-top:22px"><strong>Did you work without permission?</strong> Stop, and talk to a licensed consultant or lawyer before you apply for anything. It can block a permit or PR, and hiding it makes it worse.</p></div></section>`;
    }

    // ---------- Job code and employer letter ----------
    const LQ = {
      title: { t: 'text', q: 'Job title on your contract' }, current: { t: 'yn', q: 'Do you still work there?', o: () => [['yes', 'Yes'], ['no', 'No']] },
      from: { t: 'date', q: 'First day' }, to: { t: 'date', q: 'Last day', when: a => a.current === 'no' },
      status: { t: 'sel', q: 'Is the job permanent?', o: () => [['perm', 'Permanent'], ['temp', 'Temporary or contract']] }, hours: { t: 'num', q: 'Hours in a normal week', min: 1, max: 80, step: 'any' },
      pay: { t: 'num', q: 'Pay before tax ($)', min: 0, max: 1000000, step: 'any' }, per: { t: 'sel', q: 'That pay is for', o: () => [['hour', 'An hour'], ['year', 'A year']] },
      benefits: { t: 'text', q: 'Benefits', h: 'For example health insurance or a pension. Write “none” if there are none.' },
    };
    const NOCSRC = 'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/find-national-occupation-code.html';
    function letter() {
      const a = st().lt;
      main.innerHTML = `${head('Check your job code, then make the employer letter', 'IRCC compares your duties with the official ones. Your job title alone is not enough.', `${privacy()}<div class="find"><label for="lt-q">1. Your job title or NOC code</label><input type="text" id="lt-q" autocomplete="off" value="${esc(a.q)}" placeholder="65201 or barista"><div id="lt-hits" aria-live="polite"></div></div><div id="lt-mine"></div>`, 'letter')}
      <div id="lt-duty"></div>
      <section><div class="wrap"><h2>3. The letter</h2><p>Fill in what you know. What you leave empty stays in [brackets] for your employer.</p><div class="calc"><div id="lt-form"><div class="fields">${Object.keys(LQ).map(k => field(LQ, a, k, 'lt')).join('')}</div></div>
        <div><pre class="msg" id="lt-text"></pre><div class="btns"><button type="button" class="btn" data-copy="lt-text">Copy the letter</button></div></div></div></div></section>
      <section><div class="wrap two"><div><h2>What the letter must have</h2><p>This is the list IRCC’s officers use for Express Entry. A missing point can send your whole application back.</p>${bul(T.must)}<p class="small"><a href="${T.letterSrc}">The officers’ checklist</a>. ${READ}</p></div>
        <div><h2>Before you send it</h2><ul><li>Your employer must check and sign it. Never sign for someone else.</li><li>Every line must be true. False information can bar you from Canada for 5 years.</li><li>Use your own words for the duties. The official text only shows what to cover.</li><li>Ask for a letter from each employer you count, also when you leave a job.</li><li>Keep pay stubs, T4 slips and contracts as extra proof.</li></ul></div></div></section>`;
      let d = null;
      const text = () => { const all = d ? d.groups.flatMap(g => g.list) : []; $('#lt-text').textContent = HELP.letter(a, all.filter(x => a.ticks.includes(x.i)).map(x => x.t)); };
      const fit = () => {
        const el = $('#lt-fit'); if (!el || !d) return; if (!a.ticks.length) { el.innerHTML = '<p>Tick every line that is part of your job.</p>'; return; }
        const m = HELP.match(d, a.ticks), inG = m.name ? ` for “${m.name}”` : '';
        el.innerHTML = m.most ? `<h3>This code can fit</h3><p>You ticked ${m.got} of ${m.of} main duties${inG}. That is most of them. The description at the top must be true for you too.</p>` : `<h3>This code may not fit</h3><p>You ticked ${m.got} of ${m.of} main duties${inG}. IRCC says that the main duties must match what you did. If they do not, look for another code.</p>${d.others.length ? `<p>The official list says to look at these too:</p><ul class="hits">${d.others.filter(nocOf).map(c => `<li><button type="button" data-noc="${c}"><b>${c}</b><span>${nocName(c)}</span><i>TEER ${c[1]}</i></button></li>`).join('')}</ul>` : ''}`;
      };
      const duty = () => {
        const box = $('#lt-duty'), code = a.noc; d = null; text();
        const own = st().me.noc; $('#lt-mine').innerHTML = own && own !== code ? `<p>The job in your own answers: <button type="button" class="link" data-noc="${own}">${own} ${nocName(own)}</button></p>` : '';
        if (!code) { box.innerHTML = '<section style="padding-top:0;border:0"><div class="wrap"><div class="say"><p>Choose your job above to see its official duties.</p></div></div></section>'; return; }
        box.innerHTML = '<section style="padding-top:0;border:0"><div class="wrap"><p>Loading the duties.</p></div></section>';
        need('duties-' + code[0]).then(raw => {
          if (st().lt.noc !== code || !$('#lt-duty')) return; d = HELP.duties(raw, code);
          $('#lt-duty').innerHTML = `<section style="padding-top:0;border:0"><div class="wrap"><h2>2. Tick what you really do</h2><p><strong>NOC ${code}, TEER ${code[1]}: ${nocName(code)}.</strong> ${d.lead}</p><div class="calc"><div>${d.groups.map(g => `${g.name ? `<h3 class="mt">${g.name}</h3>` : ''}<ul class="todo tick">${g.list.map(x => `<li><label><input type="checkbox" data-duty="${x.i}"${a.ticks.includes(x.i) ? ' checked' : ''}><span>${x.t}</span></label></li>`).join('')}</ul>`).join('')}${d.notes.length ? `<p class="small">${d.notes.join(' ')}</p>` : ''}</div><div><div class="say" id="lt-fit" aria-live="polite"></div><p class="small"><a href="${NOCSRC}">IRCC on finding your code</a>, <a href="https://noc.esdc.gc.ca/">the official job list</a></p></div></div></div></section>`;
          fit(); text();
        }, () => { box.innerHTML = `<section style="padding-top:0;border:0"><div class="wrap">${FAILED}</div></section>`; });
      };
      const pick = code => { if (a.noc !== code) a.ticks = []; a.noc = code; a.q = `${code} ${nocName(code)}`; $('#lt-q').value = a.q; $('#lt-hits').innerHTML = ''; save(); duty(); };
      $('#lt-q').oninput = e => { a.q = e.target.value; const r = C.findNoc(a.q), v = a.q.trim(); if (a.noc) { a.noc = ''; a.ticks = []; duty(); } if (/^\d{5}$/.test(v) && nocOf(v)) return pick(v); $('#lt-hits').innerHTML = v.length < 2 ? '' : r.jobs.length ? hitList(r.jobs.slice(0, 8)) : '<p class="small">No job found. Try a simpler word.</p>'; save(); };
      $('#lt-q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const b = $('#lt-hits [data-noc]'); if (b) b.click(); } };
      main.onclick = e => { const b = e.target.closest('[data-noc]'); if (b) { const far = b.closest('#lt-fit'); pick(b.dataset.noc); if (far) $('#lt-q').scrollIntoView({ block: 'center' }); } copyFrom(e); };
      main.onchange = e => { const i = e.target.dataset.duty; if (i === undefined) return; const n = Number(i); a.ticks = e.target.checked ? [...a.ticks, n] : a.ticks.filter(x => x !== n); save(); fit(); text(); };
      bind($('#lt-form'), a, LQ, text); duty();
    }

    // ---------- When papers run out ----------
    function papers() {
      const a = st().pap, Q = { ...Object.fromEntries(Object.entries(HELP.PAPER).map(([k, p]) => [k, { t: 'date', q: p.q }])), plan: { t: 'date', q: 'Day you plan to apply for PR', h: 'Then you also see which papers are too old on that day.' } };
      main.innerHTML = `${head('When do my papers run out?', 'Enter only the dates you have. An old paper is a common reason for a returned application.', privacy(), 'papers')}
      <section style="padding-top:0;border:0"><div class="wrap"><div id="pp-form" class="fields wide4">${Object.keys(Q).map(k => field(Q, a, k, 'pp')).join('')}</div></div></section><div id="pp-out"></div>
      <section><div class="wrap"><h2>The rule for each paper</h2><table class="stack"><thead><tr><th>Paper</th><th>Rule</th><th>Source</th></tr></thead><tbody>${Object.values(HELP.PAPER).map(p => `<tr><th scope="row">${p.n}</th><td>${p.rule}</td><td><a href="${p.src}">IRCC</a></td></tr>`).join('')}</tbody></table><p class="small" style="margin-top:12px">${READ} A province can have its own limits, so check its guide too.</p></div></section>`;
      const draw = () => {
        const l = HELP.papers(a, todayStr()), el = $('#pp-out'); if (!l.length) { el.innerHTML = '<section style="padding-top:0;border:0"><div class="wrap"><div class="say"><p>Enter a date above to see when that paper runs out.</p></div></div></section>'; return; }
        const over = l.filter(x => x.st === 'no'), bad = l.filter(x => x.onPlan === false && x.st !== 'no'), first = l.find(x => x.st !== 'no'), nm = x => lower(x.n.split(',')[0]);
        el.innerHTML = `<section style="padding-top:0;border:0"><div class="wrap"><div class="say" aria-live="polite"><h3>${over.length ? `${over.length === 1 ? 'One paper has' : `${over.length} papers have`} run out` : bad.length ? `${bad.length === 1 ? 'One paper is' : `${bad.length} papers are`} not good enough on the day you apply` : 'Nothing has run out'}</h3>${over.length ? `<p>Get a new one: ${listOf(over.map(nm))}.</p>` : ''}${bad.length ? `<p>Not good enough on ${dl(a.plan)}: ${listOf(bad.map(nm))}. Get a new one first, or apply earlier.</p>` : ''}${first ? `<p>Next to run out: <strong>${nm(first)}</strong>, on ${D(first.until)}.</p>` : ''}</div>
          <table class="stack pp"><thead><tr><th>Paper</th><th>Good until</th><th>Time left</th>${a.plan ? '<th>On the day you apply</th>' : ''}</tr></thead><tbody>${l.map(x => `<tr><th scope="row">${x.n}</th><td data-l="Good until"><strong>${D(x.until)}</strong>${x.future ? '<small>The date you entered is in the future. Check it.</small>' : ''}</td><td data-l="Time left"><span class="tag ${x.st === 'no' ? 'closed' : x.st === 'todo' ? 'limited' : 'open'}">${x.left < 0 ? `Ended ${dys(-x.left)} ago` : dys(x.left)}</span></td>${a.plan ? `<td data-l="When you apply">${x.onPlan === null ? 'Not needed then' : x.onPlan ? 'Still good' : x.k === 'pass' ? '<strong>Less than 6 months left.</strong> Renew it' : '<strong>Too old</strong>'}</td>` : ''}</tr>`).join('')}</tbody></table>
          <p style="margin-top:14px">Your <a href="#permit">work permit page</a> uses the passport and language dates too.</p></div></section>`; explain(el);
      };
      bind($('#pp-form'), a, Q, draw); draw();
    }

    // ---------- Waiting ----------
    const TYPES = [
      ['Economic programs', { cec: 'Canadian Experience Class', fsw: 'Federal Skilled Worker', 'pnp-ee': 'Provincial nominee, through Express Entry', 'pnp-base': 'Provincial nominee, not through Express Entry', aip: 'Atlantic Immigration Program', qsw: 'Quebec skilled worker', caregiver: 'Caregivers', 'startup-visa': 'Start-up visa', 'self-employed': 'Self-employed' }],
      ['Family', { 'spousal-canada-roc': 'Spouse or partner in Canada, not Quebec', 'spousal-canada-quebec': 'Spouse or partner in Canada, in Quebec', 'spousal-abroad-roc': 'Spouse or partner outside Canada, going to any province but Quebec', 'spousal-abroad-quebec': 'Spouse or partner outside Canada, going to Quebec', 'dependants-abroad-roc': 'Dependent children, not Quebec', 'pgp-roc': 'Parents and grandparents, not Quebec' }],
      ['Other', { 'humanitarian-roc': 'Humanitarian and compassionate, not Quebec', 'citizen-grants': 'Citizenship' }],
    ];
    const SHORT = { work_extension: 'Work permit, extended or changed in Canada', study_extension: 'Study permit, extended in Canada', visitor_extension: 'Visitor record, or a longer visit', new_pr: 'First PR card', existing_pr: 'New or replaced PR card' };
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    function waiting() {
      const a = st().wt, W = HELP.waits(), y = Number(todayStr().slice(0, 4)), opt = (v, t, now) => `<option value="${v}"${String(v) === String(now) ? ' selected' : ''}>${t}</option>`, said = HELP.said;
      const Q = { sent: { t: 'date', q: 'Day you applied' } };
      main.innerHTML = `${head('How long will it take?', `See how many people are ahead of you. The numbers are IRCC’s own, from ${said(W.updated)}.`, `${privacy()}<nav class="jump" aria-label="On this page"><a href="#waiting-permits">Permits and PR cards</a><a href="#waiting-status">What my status means</a><a href="#waiting-steps">What happens after I apply</a><a href="#waiting-ends">Returned or refused</a></nav>`, 'waiting')}
      <section style="padding-top:0;border:0"><div class="wrap"><h2>PR and citizenship</h2><div class="fields wide4" id="w-pr"><div class="f"><label for="wt-key">What did you apply for?</label><select id="wt-key" data-wt="key">${opt('', 'Choose', a.key)}${TYPES.map(([g, o]) => `<optgroup label="${g}">${Object.entries(o).map(([k, t]) => opt(k, t, a.key)).join('')}</optgroup>`).join('')}</select></div>
        <div class="f"><label for="wt-month">Month you applied</label><select id="wt-month" data-wt="month">${opt('', 'Choose', a.month)}${MONTHS.map((m, i) => opt(i + 1, m, a.month)).join('')}</select></div><div class="f"><label for="wt-year">Year</label><select id="wt-year" data-wt="year">${opt('', 'Choose', a.year)}${Array.from({ length: 12 }, (_, i) => y - i).map(v => opt(v, v, a.year)).join('')}</select></div></div><div id="wt-out" aria-live="polite" style="margin-top:18px"></div></div></section>
      <section id="waiting-permits"><div class="wrap"><h2>Permits and PR cards</h2><p>For applications made inside Canada.</p><div class="fields wide4" id="w-tp"><div class="f"><label for="wt-tkey">What did you apply for?</label><select id="wt-tkey" data-wt="tkey">${opt('', 'Choose', a.tkey)}${Object.entries(SHORT).map(([k, t]) => opt(k, t, a.tkey)).join('')}</select></div>${field(Q, a, 'sent', 'wt')}</div><div id="wt-tout" aria-live="polite" style="margin-top:18px"></div></div></section>
      <section id="waiting-status"><div class="wrap"><h2>What my status means</h2><h3>The whole application</h3>${stTable(T.status.top)}<h3 class="mt">One part of it</h3>${stTable(T.status.part)}<p class="small" style="margin-top:12px"><a href="${T.status.src}">IRCC on what each status means</a>. ${READ}</p></div></section>
      <section id="waiting-steps"><div class="wrap two"><div><h2>After you send a PR application</h2><ol class="steps">${T.steps.map(([t, x]) => `<li><strong>${t}.</strong> ${x}</li>`).join('')}</ol></div><div><h2>Tell IRCC when this changes</h2>${bul(T.tell)}<p>Use the <a href="${T.ask.web}">web form</a> or your account. Ask about a delay only after the posted time has passed.</p>${src([['Processing times', T.ask.time], ['When the clock starts', T.ask.start], ['How to check your status', T.ask.how]])}</div></div></section>
      <section id="waiting-ends"><div class="wrap"><h2>Returned or refused</h2><p>These need different answers, and some have a short deadline.</p>${T.ends.map(([t, m, l, s]) => `<details class="grpd"><summary>${t}</summary><p>${m}</p>${bul(l)}${src(s)}</details>`).join('')}</div></section>`;
      const draw = () => {
        const el = $('#wt-out'), r = a.key && HELP.wait(a.key, a.year || y, a.month || 1), all = r ? `<p>A new application now takes <strong>${lower(r.now)}</strong>. ${cap1(lower(r.total))}.</p>` : '';
        if (!a.key) el.innerHTML = '<div class="say"><p>Choose what you applied for to see the time.</p></div>';
        else if (!a.month || !a.year) el.innerHTML = `<div class="say">${all}<p>Choose the month and year you applied to see your place in the line.</p></div>`;
        else {
          const when = `${MONTHS[a.month - 1]} ${a.year}`, ahead = r.ahead === null || r.ahead === undefined ? '' : `<p>About <strong>${n0(r.ahead)} people</strong> are ahead of you.</p>`;
          const t = { left: ['Your place in the line', `${ahead}<p>IRCC expects to take about <strong>${r.left} more ${r.left === 1 ? 'month' : 'months'}</strong>.</p>`], past: ['It is taking longer than usual', `${ahead}<p>Applications from ${when} should mostly be decided by now. Check that IRCC is not waiting for a paper from you, then ask with the <a href="${T.ask.web}">web form</a>.</p>`], years: ['A very long wait', `${ahead}<p>IRCC expects more than 10 years for this line.</p>`], none: ['No time for this month', `${ahead}<p>IRCC shows no time for applications from ${when}.</p>`], new: ['Too new to have a place in the line', `<p>IRCC’s numbers go up to ${MONTHS[Number(r.last.slice(5)) - 1]} ${r.last.slice(0, 4)}. Look again next month.</p>`], old: ['Older than IRCC’s list', `<p>IRCC no longer shows a time for ${when}. Ask with the <a href="${T.ask.web}">web form</a>.</p>`] }[r.kind];
          el.innerHTML = `<div class="say"><h3>${t[0]}</h3>${t[1]}${all}<p class="small">IRCC changes these numbers every month. They are not a promise.</p></div>`;
        }
        const to = $('#wt-tout'), p = a.tkey && a.sent ? HELP.permitWait(a.tkey, a.sent, todayStr()) : null;
        to.innerHTML = !a.tkey ? '<div class="say"><p>Choose what you applied for to see the time.</p></div>' : !p ? `<div class="say"><p>IRCC now takes about <strong>${W.temp[a.tkey]}</strong>. Enter the day you applied to see the date.</p></div>` : p.since < 0 ? '<div class="say"><p>That day is in the future. Check the date.</p></div>'
          : `<div class="say"><h3>${p.left >= 0 ? `Around ${D(p.by)}` : 'It is taking longer than usual'}</h3><p>IRCC’s time is ${p.text}, posted on ${said(p.updated)}. You applied ${dys(p.since)} ago${p.left >= 0 ? `, so about ${dys(p.left)} are left` : `. That is ${dys(-p.left)} more`}.</p>${p.left < 0 ? `<p>Ask with the <a href="${T.ask.web}">web form</a>. </p>` : ''}${a.tkey === 'work_extension' ? '<p>If you applied before your old permit ended, you can usually <a href="#canwork-work">keep working while you wait</a>.</p>' : ''}</div>`;
        explain(el); explain(to);
      };
      main.oninput = e => { const k = e.target.dataset.wt; if (!k) return; a[k] = e.target.value; save(); draw(); };
      bind($('#w-tp'), a, Q, draw); draw();
    }
    const stTable = l => `<table class="stack"><thead><tr><th>Status</th><th>What it means</th><th>What to do</th></tr></thead><tbody>${l.map(([s, m, d]) => `<tr><th scope="row">${s}</th><td data-l="Meaning">${m}</td><td data-l="What to do">${d}</td></tr>`).join('')}</tbody></table>`;

    // ---------- Scams ----------
    function scams() {
      const S = st();
      main.innerHTML = `${head('Is it real? Check before you pay', 'Tick everything that happened to you.')}
      <section style="padding-top:0;border:0"><div class="wrap calc"><div><ul class="todo tick">${T.signs.map((x, i) => `<li><label><input type="checkbox" data-sign="${i}"${S.sc.includes(i) ? ' checked' : ''}><span>${x[1]}</span></label></li>`).join('')}</ul></div><div id="sc-out" aria-live="polite"></div></div></section>
      <section><div class="wrap"><h2>Check it yourself, for free</h2><table class="stack"><thead><tr><th>Who</th><th>How</th><th>Where</th></tr></thead><tbody>${T.checks.map(([t, x, u]) => `<tr><th scope="row">${t}</th><td>${x}</td><td><a href="${u}">Open the list</a></td></tr>`).join('')}</tbody></table></div></section>
      <section><div class="wrap two"><div><h2>If it already happened</h2><ol class="steps"><li>Stop paying, and stop writing to them.</li><li>Keep every message, receipt and name.</li><li>If you paid by card or bank transfer, call your bank today.</li><li>Report it. You can do this even if you made a mistake too.</li><li>If false papers were sent for you, talk to a lawyer before you write to IRCC.</li></ol></div><div><h2>Where to report</h2><dl class="rep">${T.report.map(([t, w, u]) => `<div><dt>${t}</dt><dd><a href="${u}">${w}</a></dd></div>`).join('')}</dl><p class="small"><a href="${T.langs}">IRCC’s page on study permit fraud</a> comes in several languages. ${READ}</p></div></div></section>`;
      const draw = () => {
        const on = T.signs.filter((x, i) => S.sc.includes(i)), stop = on.filter(x => x[0] === 2).length;
        $('#sc-out').innerHTML = !on.length ? '<div class="say"><h3>Nothing ticked yet</h3><p>If no line fits, that does not prove it is real. Use the free checks below.</p></div>' : `<div class="say"><h3>${stop ? 'Stop. Do not pay or sign anything' : 'Check first, before you pay'}</h3><p>${stop ? `${stop === 1 ? 'One of these is a clear warning sign' : `${stop} of these are clear warning signs`}.` : 'This can be a warning sign. Use the free checks below.'}</p></div><ul class="gates one">${on.sort((x, y) => y[0] - x[0]).map(([, t, w]) => `<li><span><strong>${t}.</strong> ${w}</span></li>`).join('')}</ul>`;
      };
      main.onchange = e => { const i = e.target.dataset.sign; if (i === undefined) return; const n = Number(i); S.sc = e.target.checked ? [...S.sc, n] : S.sc.filter(x => x !== n); save(); draw(); }; draw();
    }

    // ---------- Report a mistake. Nothing is sent from here: the person sends it ----------
    function pageName(id) {
      const g = id && id.startsWith('guide-') && G.get(id.slice(6)), k = id && id.startsWith('province-') && id.slice(9).toUpperCase(); return g ? `Guide: ${place(g.name, g.name, g.prov)}${P[g.prov] ? '' : ` (${provName(g.prov)})`}` : k && P[k] ? `Province: ${P[k].name}` : id ? `Page: ${id}` : '';
    }
    function report(from) {
      const name = pageName(from), link = from ? `${SITE.url}#${from}` : '';
      main.innerHTML = `${head('Report a mistake', 'Wrong rule, old number, broken link? Write it here, then send it.')}
      <section style="padding-top:0;border:0"><div class="wrap narrow"><div class="fields col"><div class="f"><label for="rp-page">Which page or program?</label><input type="text" id="rp-page" value="${esc(name)}"></div><div class="f"><label for="rp-what">What is wrong?</label><small>Do not write your name, permit number or other personal details.</small><textarea id="rp-what" rows="5"></textarea></div><div class="f"><label for="rp-src">Official page that shows the right rule, if you know it</label><input type="text" id="rp-src" placeholder="https://"></div></div>
        <h2 class="mt">Your report</h2><pre class="msg" id="rp-text"></pre><div class="btns">${REPORTS ? '<a class="btn" id="rp-mail">Send by email</a>' : ''}${SEND ? `<button type="button" class="btn${REPORTS ? ' ghost' : ''}" id="rp-share">Send it</button>` : ''}<button type="button" class="btn${REPORTS || SEND ? ' ghost' : ''}" data-copy="rp-text">Copy it</button><a class="btn ghost" id="rp-git" href="${REPO}/issues/new?title=${encodeURIComponent(`Mistake. ${name || 'Page'}`)}">Open a GitHub issue</a></div>
        <p style="margin-top:16px">${REPORTS ? 'You do not need an account to send an email.' : 'No account? Send the copied text to the person who shared this site with you.'} For GitHub you need a free account, and everyone can read what you post. Paste your copied report there.</p><p>We compare each report with the official page. <a href="#sources-fix">What happens next</a>.</p></div></section>`;
      const draw = () => { const v = id => $('#' + id).value.trim(), t = `Mistake on Canada PR by province\nPage: ${v('rp-page') || '(not given)'}${link ? `\nLink: ${link}` : ''}\nRules read: ${RULES.checked}\n\nWhat is wrong: ${v('rp-what') || '(write it above)'}${v('rp-src') ? `\nOfficial page: ${v('rp-src')}` : ''}`; $('#rp-text').textContent = t; const m = $('#rp-mail'); if (m) m.href = `mailto:${REPORTS}?subject=${encodeURIComponent('Mistake on Canada PR by province')}&body=${encodeURIComponent(t)}`; };
      main.oninput = draw; main.onclick = e => { if (e.target.id === 'rp-share') navigator.share({ title: 'Mistake on Canada PR by province', text: $('#rp-text').textContent }).catch(() => { /* the person closed the menu */ }); copyFrom(e); }; draw();
    }

    // ---------- Employers approved to hire foreign workers, for one job in one province ----------
    const empRows = () => byName(ALL);
    function employers(code) {
      return `<section id="jobs-employers"><div class="wrap"><h2>Employers who hire foreign workers for this job</h2><p>These employers were approved to hire someone from abroad for this exact job, July 2025 to June 2026. They have been through this before, so they are a good place to ask.</p><div class="f" style="max-width:340px"><label for="em-prov">Province or territory</label><select id="em-prov"><option value="">Choose</option>${empRows().map(k => `<option value="${k}"${st().emp === k ? ' selected' : ''}>${P[k].name}</option>`).join('')}</select></div><div id="em-out" data-noc="${code}" aria-live="polite" style="margin-top:18px"></div></div></section>`;
    }
    function drawEmployers() {
      const el = $('#em-out'), k = st().emp; if (!el) return; const code = el.dataset.noc; if (!k) { el.innerHTML = '<p>Choose a province to see the list.</p>'; return; }
      el.innerHTML = '<p>Loading the list.</p>';
      need('employers-' + code[0]).then(raw => {
        if (!el.isConnected || st().emp !== k) return; const l = raw.split('\n').find(x => x.startsWith(`${code}${k}|`)), at = P[k].name;
        if (!l) { el.innerHTML = `<p>No employer in ${at} was approved for this exact job in that year.</p>`; return; }
        const [, n, ...rows] = l.split('|'), all = Number(n), show = 12, tr = x => { const [name, town, w] = x.split('^'), city = town === town.toLowerCase() || town === town.toUpperCase() ? town.toLowerCase().replace(/(^|[\s\-/.(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : town; return `<tr><th scope="row">${esc(name)}</th><td data-l="City">${esc(city)}</td><td data-l="Workers approved" class="num">${w}</td></tr>`; }, table = r => `<table class="stack em"><thead><tr><th>Employer</th><th>City</th><th>Workers approved</th></tr></thead><tbody>${r.map(tr).join('')}</tbody></table>`;
        el.innerHTML = `<p><strong>${all === 1 ? '1 employer' : `${n0(all)} employers`} in ${at}.</strong>${all > rows.length ? ` These are the ${rows.length} with the most approvals.` : ''}</p>${table(rows.slice(0, show))}${rows.length > show ? `<details class="grpd"><summary>${rows.length - show} more</summary>${table(rows.slice(show))}</details>` : ''}<ul style="margin-top:14px"><li>An approval in the past does not mean that they are hiring now. <a href="${LEARN.jobAds(code, k)}">See this job on Job Bank now</a>.</li><li>Search the employer’s own website, and apply there. Never pay for a job. <a href="#scams">Check if an offer is real</a>.</li><li>We list the name, the city and the number only, as the government published them.</li></ul><p class="small">Source: <a href="https://open.canada.ca/data/en/dataset/90fed587-1364-4f33-a9ee-208181dc0b97">Employment and Social Development Canada, employers with a positive LMIA</a>.</p>`;
      }, () => { el.innerHTML = FAILED; });
    }
    return { views: { help, pgwp, canwork, letter, papers, waiting, scams, report }, employers, drawEmployers, st };
  };
  make.blank = blank; make.merge = merge; make.need = need; return make;
})();
