// Checks what a person entered against each program's written rules, one rule at a time.
// It never fills in a missing answer: a rule that needs one says which answer is missing.
// Rules read on 26 December 2026. src is the page a rule came from, off is 1 when that page is the government's own.
const CHECK = (() => {
  const R = typeof RULES !== 'undefined' ? RULES : require('./data-rules.js');
  const C = typeof CALC !== 'undefined' ? CALC : require('./calc.js');
  const G = typeof GUIDES !== 'undefined' ? GUIDES : require('./data-guides.js');
  const T = typeof TOWNS !== 'undefined' ? TOWNS : require('./data-towns.js');
  const Q = typeof ASK !== 'undefined' ? ASK : require('./ask.js');
  const H = typeof LEARN !== 'undefined' ? LEARN : require('./data-learn.js');
  const HI = [0, 1, 2, 3], LO = [4, 5], ATL = ['NB', 'NS', 'PE', 'NL'];
  const { JOBS, is } = C, has = (k, n) => JOBS[k].includes(n);
  const pname = k => k === 'NT' ? 'the Northwest Territories' : k === 'CA' ? 'Canada' : k === 'ATL' ? 'Atlantic Canada' : k === 'RUR' ? 'a chosen community' : R.prov[k].name;

  // ---------- Dates, as whole days in UTC ----------
  const DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const toDay = t => { const [y, m, d] = t.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };
  const fmt = n => { const d = new Date(n * DAY); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const addM = (n, m) => { const d = new Date(n * DAY), day = d.getUTCDate(), y = d.getUTCFullYear(), k = d.getUTCMonth() + m; const last = new Date(Date.UTC(y, k + 1, 0)).getUTCDate(); return Date.UTC(y, k, Math.min(day, last)) / DAY; };
  const mths = n => `${n} month${n === 1 ? '' : 's'}`;

  // ---------- What the person entered ----------
  // Shortest LMIA in Service Canada's figures: 2 weeks of advertising, then the low-wage average, turned from business days into calendar days.
  const LMIA = H.lmia.ads[0] + Math.round(H.lmia.low * 7 / 5), TIED = ['lmia', 'treaty', 'fmob', 'none'];
  const EDU = { none: 0, hs: 1, one: 2, two: 3, bach: 4, twoplus: 5, masters: 6, phd: 7 };
  const EDUN = { none: 'less than high school', hs: 'high school', one: 'a 1-year certificate', two: 'a 2-year diploma', bach: 'a bachelor’s or 3-year program', twoplus: 'two or more credentials', masters: 'a master’s', phd: 'a PhD' };
  const PERMIT = { pgwp: 'a post-graduation permit', lmia: 'an employer permit with an LMIA', treaty: 'an employer permit without an LMIA', fmob: 'a Francophone Mobility permit', spouse: 'an open permit as a spouse or partner', cuaet: 'an open permit under a public policy, such as Ukraine', vuln: 'an open permit for vulnerable workers', iec: 'a working holiday permit', open: 'another open permit', study: 'a study permit', none: 'no Canadian permit' };
  const LEN = { short: 0, one: 1, two: 2, three: 3, grad: 1, masters1: 1, masters: 2, phd: 3 }, HIGHER = ['masters1', 'masters', 'phd'];
  const num = v => v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v);
  const date = v => /^\d{4}-\d\d-\d\d$/.test(v || '') ? toDay(v) : null;
  function read(me, today) {
    const now = toDay(today), noc = /^\d{5}$/.test(me.noc || '') ? me.noc : '', teer = noc ? Number(noc[1]) : num(me.teer);
    const working = me.working === 'yes' ? true : me.working === 'no' ? false : null, began = working ? date(me.start) : null, jobs = [];
    // Work done as a full-time student does not count, so the present job counts from the day the studies ended.
    const studied = me.studyProv && me.studyProv !== 'no' ? me.studyProv : '', studyEnd = date(me.studyEnd), late = !!studied && began !== null && studyEnd !== null && studyEnd > began, start = !late ? began : Math.min(studyEnd, now), student = me.permit === 'study' && (studyEnd === null || studyEnd > now);
    if (working && start !== null && me.live && !student) jobs.push({ cur: true, same: true, noc, teer, prov: me.live, from: Math.min(start, now), to: null, hrs: num(me.hrs) });
    let half = 0; // earlier jobs that are only partly filled in are left out and reported
    for (const p of me.past || []) {
      const from = date(p.from), to = date(p.to), n = p.same === 'yes' ? noc : /^\d{5}$/.test(p.noc || '') ? p.noc : '', t = p.same === 'yes' ? teer : n ? Number(n[1]) : num(p.teer);
      if (!p.prov || !p.same || from === null || to === null || to < from || num(p.hrs) === null || (p.same === 'no' && t === null)) { half++; continue; }
      jobs.push({ cur: false, same: p.same === 'yes', noc: n, teer: t, prov: p.prov, from, to: Math.min(to, now), hrs: num(p.hrs) });
    }
    const four = ['r', 'w', 'l', 's'].map((a, i) => num(me[a]) === null || !me.kind ? null : C.toClb(me.kind, i, me[a]));
    const clb = me.test === 'yes' ? (four.every(x => x !== null) ? Math.min(...four) : num(me.clb)) : null, fr = num(me.fr);
    return { me, now, began, late, student, end: me.permit === 'none' ? null : date(me.end), permit: me.permit || '', live: me.live || '', noc, teer, working, start, hrs: working ? num(me.hrs) : null, jobs, half, four, clb, fr, best: clb === null && !fr ? null : Math.max(clb || 0, fr || 0),
      edu: me.edu ? EDU[me.edu] : null, age: num(me.age), studied, noStudy: me.studyProv === 'no', len: me.studyLen ? LEN[me.studyLen] : null, studyEnd, offerAt: me.offer && me.offer !== 'no' ? me.offer : '', offerFrom: date(me.offerFrom), since: date(me.since) };
  }

  // Full-time days (30 hours a week) of work that satisfy ok, in the win months before day at. With pt, shorter weeks count by their share of 30 hours.
  function tally(d, at, win, ok, pt) {
    const lo = win ? addM(at, -win) : -1e9, marks = [];
    for (const j of d.jobs) {
      if (!ok(j) || j.hrs === null) continue;
      const w = j.hrs >= 30 ? 1 : pt ? Math.max(0, j.hrs) / 30 : 0, a = Math.max(j.from, lo), b = Math.min(j.to === null ? at : j.to, at);
      if (w && b > a) marks.push([a, w], [b, -w]);
    }
    marks.sort((x, y) => x[0] - y[0]);
    let sum = 0, cur = 0, last = 0;
    for (const [t, w] of marks) { sum += Math.min(1, Math.max(0, cur)) * (t - last); cur += w; last = t; }
    return sum;
  }
  const enough = m => m * 30.4375 - 2, inMonths = days => Math.floor((days + 2) / 30.4375);
  // First day the work is enough, counting the present job forward if it qualifies. Null when it never is.
  function reach(d, m, win, ok, pt) {
    if (tally(d, d.now, win, ok, pt) >= enough(m)) return d.now;
    const cur = d.jobs.find(j => j.cur);
    if (!cur || !ok(cur) || !cur.hrs || (!pt && cur.hrs < 30)) return null;
    if (cur.hrs >= 30 && !d.jobs.some(j => j !== cur && ok(j) && (!win || j.to > addM(d.now, -win)))) return addM(cur.from, m);
    for (let t = d.now + 1; t < d.now + 2200; t++) if (tally(d, t, win, ok, pt) >= enough(m)) return t;
    return null;
  }

  // Record in the shape the score calculators use. missing lists what a score still needs.
  function profile(d) {
    const me = d.me, sk = j => j.teer !== null && j.teer <= 3, m = ok => inMonths(tally(d, d.now, 120, ok, 1)), at = d.offerAt || (d.working ? d.live : '');
    const done = d.studied && !(d.studyEnd !== null && d.studyEnd > d.now) ? d.studied : ''; // a program counts only after it is finished
    const four = d.four.every(x => x !== null) ? d.four : [d.clb, d.clb, d.clb, d.clb].map(x => x || 0);
    const missing = [d.age === null && 'age', d.edu === null && 'edu', (d.clb === null && !d.fr) && 'test', !me.partner && 'partner', d.working === null && 'working', (d.working && d.start === null) && 'start', (d.working && d.hrs === null) && 'hrs', d.teer === null && 'job'].filter(Boolean);
    // Unanswered questions that can only add points.
    const more = [!me.anyPast && 'anyPast', !me.studyProv && 'studyProv', !me.fr && 'fr', !me.cert && 'cert', !me.sibling && 'sibling'].filter(Boolean);
    return { missing, more, p: { ...C.DEFAULT, age: d.age === null ? '' : d.age, partner: { cit: 'cit', yes: 'yes' }[me.partner] || 'no', edu: me.edu || 'none', studyProv: done, studyLen: done ? { short: '0', one: '1', two: '2', three: '3', grad: '1', masters1: 'm', masters: 'm', phd: 'm' }[me.studyLen] || '0' : '0', pub: me.studyPub === 'yes', creds: me.creds || '1',
      permit: d.permit === 'pgwp' || d.permit === 'study' || d.permit === 'none' ? d.permit : ['lmia', 'treaty', 'fmob'].includes(d.permit) ? 'work' : d.permit ? 'open' : 'none', live: d.live, noc: d.noc, teer: d.teer === null ? '' : d.teer,
      at: Object.fromEntries([...new Set(d.jobs.map(j => j.prov))].map(k => [k, Math.max(0, inMonths(tally(d, d.now, 120, j => j.prov === k, 1)))])), sk5: Math.max(0, inMonths(tally(d, d.now, 60, j => j.prov === 'SK', 0))),
      work5: Math.max(0, inMonths(tally(d, d.now, 60, () => true, 0))), canMonths: Math.max(0, m(j => j.prov !== 'XX' && sk(j))), forYears: Math.max(0, Math.floor(m(j => j.prov === 'XX' && sk(j)) / 12)), offer: at, jobMonths: d.working && d.start !== null && !d.offerAt ? Math.max(0, inMonths(d.now - d.start)) : 0,
      wage: me.wage || 0, income: me.income || 0, area: me.area || '', cert: me.cert === 'yes' || me.cert === 'must', test: 'clb', r: four[0], w: four[1], l: four[2], s: four[3], fr: d.fr || 0, sibling: me.sibling === 'yes', relative: me.relative && me.relative !== 'no' ? me.relative : '', friendMb: me.mb === 'yes', spEdu: me.spEdu || 'none', spLang: me.spLang || 0, spCan: me.spCan || 0 } };
  }

  // ---------- Building blocks for rules ----------
  const levels = l => l.length === 6 ? 'any TEER level' : l.length === 1 ? `TEER ${l[0]}` : l.length === 2 && l[1] === l[0] + 1 ? `TEER ${l[0]} or ${l[1]}` : `TEER ${l[0]} to ${l[l.length - 1]}`;
  // chance: first (picked first), points or town (a score or a community decides), cap (a small share of spaces), low (others first), '' (regular).
  // st: ok met, soon met on a known date, todo something to do, offer needs a job offer, start must work there first, more needs more work,
  //     ask answer missing, also cannot be checked here, info a fact, late too late, no not open to this person.
  function kit(d) {
    const out = [], info = { by: d.end, start: null, more: 0, offer: false, chance: '', gap: null, decide: null, before: null, unpub: [], shut: '', through: false };
    const put = (st, label, rule, you, o) => { out.push({ st, label, rule, you: you || '', ...o }); }, ask = (field, label, rule) => put('ask', label, rule, '', { field });
    const here = prov => !!d.working && [].concat(prov).includes(d.live), own = prov => here(prov) && d.me.support !== 'no';
    const k = {
      d, out, info, put, ask, own, here,
      also: (label, rule) => put('also', label, rule), fact: (label, rule, src) => put('info', label, rule, '', src ? { src } : {}),
      teer(list) { const rule = `The job is ${levels(list)}`; d.teer === null ? ask('job', 'Job level', rule) : put(list.includes(d.teer) ? 'ok' : 'no', 'Job level', rule, `Your job is TEER ${d.teer}`); },
      jobNot(bad, rule, why) { !d.noc ? ask('noc', 'Your exact job', rule) : bad(d.noc) ? put('no', 'Your exact job', rule, why) : put('ok', 'Your exact job', rule, 'Your job is not on the refused list'); },
      jobIn(good, rule, why) { !d.noc ? put('ask', 'Your exact job', rule, '', { field: 'noc', only: 1 }) : good(d.noc) ? put('ok', 'Your exact job', rule, 'Your job is on the list') : put('no', 'Your exact job', rule, why || 'Your job is not on the list'); },
      permit(no, rule) { !d.permit || d.permit === 'idk' ? ask('permit', 'Permit type', rule) : no[d.permit] ? put('no', 'Permit type', rule, no[d.permit]) : put('ok', 'Permit type', rule, `You hold ${PERMIT[d.permit]}`); },
      // The permit must still have m months left on the day of applying.
      left(m, who) {
        if (d.permit === 'none') return; const rule = `Your permit still has at least ${mths(m)} left when you apply${who ? ` to ${who}` : ''}`;
        if (d.end === null) return ask(d.permit && d.permit !== 'idk' ? 'end' : 'permit', 'Time left on your permit', rule);
        const by = addM(d.end, -m); info.by = Math.min(info.by, by);
        by < d.now ? put('late', 'Time left on your permit', rule, `Your permit ends ${fmt(d.end)}, so the last day was ${fmt(by)}`) : put('ok', 'Time left on your permit', rule, `Apply by ${fmt(by)}`);
      },
      leftMax(m) {
        const rule = `Your permit has ${mths(m)} or less left`; if (d.permit === 'none') return put('info', 'Time left on your permit', rule); if (d.end === null) return ask(d.permit && d.permit !== 'idk' ? 'end' : 'permit', 'Time left on your permit', rule);
        const from = addM(d.end, -m); from <= d.now ? put('ok', 'Time left on your permit', rule, `Your permit ends ${fmt(d.end)}`) : put('soon', 'Time left on your permit', rule, `You can use this from ${fmt(from)}`, { date: from });
      },
      // The permit must stay valid until the province decides, so the decision has to come before it ends.
      through() { info.through = true; put('info', 'Your permit during the wait', 'You hold a valid permit when you apply and when the province decides. Maintained status does not count'); },
      offer(prov, what, o = {}) {
        if (!d.live) return ask('live', 'Job offer', `${what} in ${o.where || pname([].concat(prov)[0])}`); if (d.working === null) return ask('working', 'Job offer', `${what} in ${o.where || pname([].concat(prov)[0])}`);
        const list = [].concat(prov), where = o.where || (list.length > 1 ? 'one of these provinces' : pname(list[0])), rule = `${what} in ${where}`;
        if (o.inTown ? o.inTown() : here(prov)) {
          if (o.noSupport) return put('ok', 'Job offer', rule, 'You work there now');
          const s = d.me.support; if (!s) return ask('support', 'Job offer', rule);
          if (s === 'yes') return put('ok', 'Job offer', rule, 'Your employer will give you this');
          if (s === 'ask') return put('todo', 'Job offer', rule, 'Ask your employer if they will give you this');
          info.offer = true; return put('offer', 'Job offer', rule, 'Your employer will not, so you need another one');
        }
        if (o.offerOk ? o.offerOk() : list.includes(d.offerAt)) return put('ok', 'Job offer', rule, 'You have an offer there');
        if (!list.includes(d.live) && d.live !== 'XX') { if (d.me.move === 'no') return put('no', 'Job offer', rule, 'You do not want to move to another province'); if (!d.me.move) { info.offer = true; return ask('move', 'Job offer', rule); } }
        info.offer = true; put('offer', 'Job offer', rule, 'You do not have one yet');
      },
      // m months with one employer in the province, full-time. Work elsewhere does not count.
      same(prov, m, o = {}) {
        const rule = o.rule || `${mths(m)} of full-time work for the same employer in ${pname(prov)}`; if (own(prov) && d.student) { info.start = Math.max(info.start || 0, m); return put('start', 'Work there first', rule, 'Work done as a full-time student does not count', { m }); } if (!d.live) return ask('live', 'Work there first', rule); if (d.working === null) return ask('working', 'Work there first', rule);
        if (own(prov)) {
          if (d.start === null) return ask('start', 'Work there first', rule); if (d.hrs === null) return ask('hrs', 'Work there first', rule);
          if (d.hrs < 30) return put('no', 'Work there first', rule, `You work ${d.hrs} hours a week. Full-time is 30 or more`);
          const t = addM(d.start, m); return t <= d.now ? put('ok', 'Work there first', rule, `You started on ${fmt(d.start)}`) : put('soon', 'Work there first', rule, `You reach ${mths(m)} on ${fmt(t)} if you stay full-time${d.late ? '. We count from the day you finished your studies' : ''}`, { date: t });
        }
        info.start = Math.max(info.start || 0, m); put('start', 'Work there first', rule, here(prov) ? `With a new employer you need ${mths(m)} from the day you start` : `You have no work there yet, so you need ${mths(m)} from the day you start`, { m });
      },
      // m months in the province with any employers.
      inside(prov, m, win, ok, rule) {
        if (!d.live) return ask('live', 'Work there first', rule); if (d.working === null) return ask('working', 'Work there first', rule);
        const f = j => j.prov === prov && ok(j), have = inMonths(tally(d, d.now, win, f, 0));
        if (here(prov)) {
          if (d.start === null) return ask('start', 'Work there first', rule); if (d.hrs === null) return ask('hrs', 'Work there first', rule);
          const t = reach(d, m, win, f, 0); if (t !== null) return t <= d.now ? put('ok', 'Work there first', rule, `You have about ${mths(have)}`) : put('soon', 'Work there first', rule, `You have about ${mths(have)} and reach it on ${fmt(t)} if you stay full-time`, { date: t });
        }
        const lack = Math.max(1, m - Math.max(0, have)); info.start = Math.max(info.start || 0, lack); put('start', 'Work there first', rule, have > 0 ? `You have about ${mths(have)} there, so ${lack} more are needed` : `You have no work there yet, so you need ${mths(m)} from the day you start`, { m: lack });
      },
      // Must be working in the province on the day of applying, with no set number of months.
      now(prov, rule) { if (!d.live) return ask('live', 'Work there first', rule); if (d.working === null) return ask('working', 'Work there first', rule); if (own(prov)) return put('ok', 'Work there first', rule, 'You work there now'); info.start = info.start || 0; put('start', 'Work there first', rule, d.live !== '' && [].concat(prov).includes(d.live) ? 'You live there, but you must start the job before you can apply' : 'You must move and start the job before you can apply', { m: 0 }); },
      // General experience, from anywhere the rule allows.
      exp({ m, win, ok, pt = 0, rule, alt, from = 'any province or country' }) {
        const L = 'Work experience'; if (d.working === null) return ask('working', L, rule); if (d.working && !d.live) return ask('live', L, rule); if (d.working && d.start === null) return ask('start', L, rule); if (d.working && d.hrs === null && ok(d.jobs.find(j => j.cur) || {})) return ask('hrs', L, rule);
        const have = Math.max(0, inMonths(tally(d, d.now, win, ok, pt))), t = reach(d, m, win, ok, pt);
        if (t !== null && t <= d.now) return put('ok', L, rule, `You have about ${mths(Math.min(have, win || 999))} that count`);
        if (!d.me.anyPast) return put('ask', L, rule, '', { field: 'anyPast', any: m, alt, from });
        if (d.half) return ask('past', L, rule);
        if (t !== null) return put('soon', L, rule, `You have about ${mths(have)} that count and reach it on ${fmt(t)} if you keep working`, { date: t });
        info.more = Math.max(info.more, m - have); put('more', L, rule, `You have about ${mths(have)} that count, so ${m - have} more are needed`, { m: m - have, any: m - have, alt, from });
      },
      done: (m, win, ok) => tally(d, d.now, win, ok, 1) >= enough(m),
      // Recent graduates of a place who do not need the work experience, until a last day.
      skip(rule, last) {
        if (last) info.by = info.by === null ? last : Math.min(info.by, last);
        d.studyEnd > d.now ? put('soon', 'Work experience', rule, `You finish on ${fmt(d.studyEnd)}`, { date: d.studyEnd }) : put('ok', 'Work experience', rule, last ? `Use this before ${fmt(last)}` : 'You are a graduate of that place');
      },
      lang(n, o = {}) {
        const rule = `${o.word || `CLB ${n} or higher`} in all four skills, from a test taken in the last 2 years`, x = o.en ? d.clb : d.best;
        if (!d.me.test && !(x >= n)) return ask('test', 'Language', rule); if (x !== null && x >= n) return put('ok', 'Language', rule, `Your lowest level is ${x}`);
        if (d.me.test === 'no') return put('todo', 'Language', rule, 'Take an approved test. We cannot know your level before that'); if (d.clb === null) return ask('clb', 'Language', rule);
        put('todo', 'Language', rule, `Raise your lowest skill from ${d.clb} to ${n} and test again`);
      },
      french(n, rule) { d.fr === null ? put('ask', 'French', rule, '', { field: 'fr', only: 1 }) : d.fr >= n ? put('ok', 'French', rule, `Your French is at level ${d.fr}`) : put('no', 'French', rule, d.fr ? `Your French is at level ${d.fr}` : 'You said you have no French test result'); },
      edu(n, rule) { d.edu === null ? ask('edu', 'School', rule) : put(d.edu >= n ? 'ok' : 'no', 'School', rule, `You have ${EDUN[d.me.edu]}`); },
      age(a, b) { const rule = b ? `Age ${a} to ${b}` : `Age ${a} or older`; d.age === null ? ask('age', 'Age', rule) : put(d.age >= a && (!b || d.age <= b) ? 'ok' : 'no', 'Age', rule, `You are ${d.age}`); },
      schoolIn(list, rule, o = {}) {
        if (!d.studied && !d.noStudy) return put('ask', 'School', rule, '', { field: 'studyProv', only: 1 }); if (d.noStudy || !list.includes(d.studied)) return put('no', 'School', rule, d.noStudy ? 'You did not study in Canada' : `You studied in ${pname(d.studied)}`);
        if (o.years) { if (d.studyEnd === null) return ask('studyEnd', 'School', rule); if (addM(d.studyEnd, o.years * 12) < d.now) return put('no', 'School', rule, `You finished on ${fmt(d.studyEnd)}`); }
        if (o.len) { if (d.len === null) return ask('studyLen', 'School', rule); if (d.len < o.len) return put('no', 'School', rule, 'Your program was too short'); }
        if (o.pub) { if (!d.me.studyPub) return ask('studyPub', 'School', rule); if (d.me.studyPub === 'no') return put('no', 'School', rule, 'Your school was not public'); }
        if (d.studyEnd === null && d.permit === 'study') return ask('studyEnd', 'School', rule); if (d.studyEnd !== null && d.studyEnd > d.now) return put('soon', 'School', rule, `You finish on ${fmt(d.studyEnd)}`, { date: d.studyEnd });
        put('ok', 'School', rule, `You studied in ${pname(d.studied)}`);
      },
      // Months already lived in the province.
      lived(prov, m) {
        const rule = `Living in ${pname(prov)} for the last ${mths(m)}`; if (!d.live) return ask('live', 'Living there', rule); if (d.live !== prov) { info.start = Math.max(info.start || 0, m); return put('start', 'Living there', rule, 'You do not live there yet', { m }); }
        const from = Math.min(d.since === null ? 1e9 : d.since, d.working && d.began !== null ? d.began : 1e9); if (from === 1e9) return ask('since', 'Living there', rule);
        const t = addM(from, m); if (t > d.now && d.since === null) return ask('since', 'Living there', rule);
        t <= d.now ? put('ok', 'Living there', rule, `There since at least ${fmt(from)}`) : put('soon', 'Living there', rule, `You reach it on ${fmt(t)}`, { date: t });
      },
      chance(v, rule, src) { info.chance = v; if (rule) put('info', 'Who gets picked', rule, '', src ? { src } : {}); },
      // Express Entry score against the last round.
      crs(cut, what) {
        const { p, missing, more } = profile(d), rule = `A high enough Express Entry score. ${what} needed ${cut}`;
        if (missing.length) { info.chance = 'points'; return put('also', 'Points', `${rule}. Answer the questions on age, school, language, work and family to see yours`); }
        const n = C.crs(p).total; info.chance = n >= cut ? 'first' : 'low'; put(n >= cut ? 'ok' : 'low', 'Points', rule, `Yours is about ${n}${n < cut && more.length ? `. You can still add points by answering: ${more.map(Q.name).join(', ')}` : ''}`);
      },
      // A score that cannot be worked out yet: name the missing answer, or the test that must come first.
      points(missing, rule) { const m = missing.find(x => x !== 'test') || 'test'; m !== 'test' ? ask(m, 'Points', rule) : d.me.test === 'no' ? put('todo', 'Points', rule, 'Take an approved language test first. It decides most of the points') : ask(d.me.test ? 'clb' : 'test', 'Points', rule); },
      // A fixed minimum score that the program itself requires.
      crsMin(cut) { const { p, missing } = profile(d), rule = `An Express Entry score of at least ${cut}`; if (missing.length) return k.points(missing, rule); const n = C.crs(p).total; put(n >= cut ? 'ok' : 'no', 'Points', rule, `Yours is about ${n}`); },
      // Entry to the Express Entry pool, through whichever federal program fits first.
      pool() {
        const rule = 'A profile in the Express Entry pool, through one of its three programs';
        const c = [['Canadian Experience Class', cecRule], ['Federal Skilled Worker', fswRule], ['Federal Skilled Trades', fstRule]].map(([n, f]) => { const s = kit(d); f(s); return { n, ...sum(s.out) }; });
        const b = ['ok', 'soon', 'todo', 'ask', 'offer', 'more', 'no'].map(st => c.filter(x => x.st === st).sort((a, z) => (a.date || 0) - (z.date || 0) || (a.m || 0) - (z.m || 0) || (a.any || 0) - (z.any || 0))[0]).find(Boolean);
        if (b.st === 'ok') return put('ok', 'Express Entry', rule, `You fit the ${b.n}`);
        if (b.st === 'soon') return put('soon', 'Express Entry', rule, `You fit the ${b.n} on ${fmt(b.date)} if you keep working`, { date: b.date });
        if (b.st === 'todo') return put('todo', 'Express Entry', rule, `${b.n}: ${b.you}`);
        if (b.st === 'offer') return put('todo', 'Express Entry', rule, `${b.n}: you need a job offer or a trade certificate`);
        if (b.st === 'ask') return put('ask', 'Express Entry', rule, '', { field: b.field, any: b.any, from: b.from });
        if (b.st === 'more') { info.more = Math.max(info.more, b.m); return put('more', 'Express Entry', rule, `${b.n}: ${b.you}`, { m: b.m, any: b.any || b.m, from: b.from }); }
        put('no', 'Express Entry', rule, `${b.n}: ${b.you}`);
      },
      // Express Entry is for people who plan to live outside Quebec.
      outside() {
        const L = 'Where you will live', rule = 'A plan to live outside Quebec, which picks its own immigrants'; if (d.live !== 'QC') return put('also', L, rule); info.away = true;
        d.me.move === 'no' ? put('no', L, rule, 'You live in Quebec and do not want to move') : d.me.move === '' ? ask('move', L, rule) : put('also', L, rule, 'You live in Quebec now, so you must move to another province');
      },
      // A language test whose level the program does not publish.
      tested(rule) { !d.me.test ? ask('test', 'Language', rule) : d.me.test === 'no' ? put('todo', 'Language', rule, 'Take an approved test first') : put('also', 'Language', rule); },
      // A points grid with a pass mark. A better language test is named when it alone could close the gap.
      grid(score, pass, rule) {
        const { p, missing } = profile(d); if (missing.length) return k.points(missing, rule); const n = score(p); if (n >= pass) return put('ok', 'Points', rule, `You have about ${n}`);
        const best = score({ ...p, r: 9, w: 9, l: 9, s: 9 }); put(best >= pass ? 'todo' : 'no', 'Points', rule, `You have about ${n}${best >= pass ? '. A higher language level could close the gap' : ''}`);
      },
      // Published waits after you can apply, in days. unpub names the steps nobody publishes a time for.
      waits({ gap = null, decide = null, before = null, unpub = [] }) { Object.assign(info, { gap, decide, before, unpub }); },
      shut(text) { info.shut = text; put('info', 'When it picks', text); }, when(text) { put('info', 'When it picks', text); },
    };
    return k;
  }
  // One state for a set of checks: the worst one that matters.
  function sum(out) {
    const f = st => out.filter(x => x.st === st), bad = f('no')[0] || f('late')[0], w = out.filter(x => x.any).sort((a, b) => b.any - a.any)[0] || {}, need = { any: w.any || 0, from: w.from };
    if (bad) return { st: 'no', you: bad.you || bad.rule }; if (f('ask')[0]) return { st: 'ask', field: f('ask')[0].field, ...need };
    if (f('offer')[0]) return { st: 'offer', you: f('offer')[0].you };
    const m = [...f('more'), ...f('start')]; if (m.length) return { st: 'more', m: Math.max(...m.map(x => x.m)), you: m[0].you, ...need };
    if (f('soon')[0]) { const s = f('soon').sort((a, b) => b.date - a.date)[0]; return { st: 'soon', date: s.date, you: s.you }; }
    return f('todo')[0] ? { st: 'todo', you: f('todo')[0].you } : { st: 'ok' };
  }

  // ---------- Federal programs ----------
  const skilled = j => j.teer !== null && j.teer <= 3;
  const cecRule = k => { k.teer(HI); k.exp({ m: 12, win: 36, pt: 1, ok: j => j.prov !== 'XX' && skilled(j), from: 'any province', rule: '1 year of paid TEER 0–3 work in Canada in the last 3 years, in any province' }); if (k.d.teer !== null) k.lang(k.d.teer <= 1 ? 7 : 5); };
  const fswRule = k => {
    k.teer(HI); k.exp({ m: 12, win: 120, pt: 1, ok: j => j.same, rule: '1 year without a break in the same TEER 0–3 job in the last 10 years, in Canada or abroad' }); k.lang(7); k.edu(1, 'High school or higher');
    const { p, missing } = profile(k.d); if (!missing.length) { const n = C.fsw(p).total; k.put(n >= 67 ? 'ok' : 'no', 'Points', '67 of 100 points on the federal grid', `You have about ${n}`); } else k.points(missing, '67 of 100 points on the federal grid');
  };
  const fstRule = k => { k.jobIn(n => is.trade(n) && !/^726|^932/.test(n), 'A skilled trade, such as construction, maintenance, cooking or machine operation'); k.exp({ m: 24, win: 60, pt: 1, ok: j => j.same, rule: '2 years of work in the trade in the last 5 years' }); k.lang(5); if (['yes', 'must'].includes(k.d.me.cert)) k.put('ok', 'Job offer', 'A one-year job offer or a trade certificate', 'You hold a certificate'); else if (!k.d.me.cert && !k.d.offerAt && !k.d.working) k.ask('cert', 'Job offer', 'A one-year job offer or a trade certificate'); else k.offer(Object.keys(R.prov).filter(x => x !== 'QC'), 'A full-time offer of at least 1 year, or a trade certificate,', { where: 'Canada outside Quebec' }); };

  // ---------- The rule book ----------
  const CA = 'https://www.canada.ca/en/immigration-refugees-citizenship/', IM = CA + 'services/immigrate-canada/', AB = 'https://www.alberta.ca/', ABP = AB + 'aaip-processing-information', SK = 'https://www.saskatchewan.ca/residents/moving-to-saskatchewan/live-in-saskatchewan/by-immigrating/saskatchewan-immigrant-nominee-program/', SI = SK + 'browse-sinp-programs/applicants-international-skilled-workers/', SE = SK + 'browse-sinp-programs/applicants-with-saskatchewan-experience/';
  const ON = 'https://www.ontario.ca/page/ontario-workforce-priority-stream', ONU = 'https://www.ontario.ca/page/2026-ontario-immigrant-nominee-program-updates', MB = 'https://immigratemanitoba.com/mpnp/', NB = 'https://www.gnb.ca/en/topic/family-home-community/immigration/', NBG = 'https://www.gnb.ca/content/dam/GNB3/t/fhc-fmc/immigration/docs/', NS = 'https://liveinnovascotia.com/', NL = 'https://www.gov.nl.ca/immigration/', WM = 'https://wildmountainimmigration.com/pnp/', NT = 'https://www.immigratenwt.ca/', QC = 'https://www.quebec.ca/en/immigration/permanent/skilled-workers/skilled-worker-selection-program/requirements', BC = 'https://www.welcomebc.ca/immigrate-to-b-c/';
  const BOOK = [], rule = (id, src, off, run, o = {}) => BOOK.push({ id, src, off, run, ...o });

  rule('cec', IM + 'express-entry/who-can-apply/canadian-experience-class.html', 1, k => {
    cecRule(k); k.outside(); k.crs(R.cut.cec, `The last round, on ${R.cut.cecDate},`); k.waits({ gap: 14 }); k.when('19 rounds in 2026, usually 14 days apart');
  });
  rule('french', IM + 'express-entry/rounds-invitations/category-based-selection.html', 1, k => { k.french(7, 'French at NCLC 7 in all four skills'); k.pool(); k.outside(); k.crs(R.cut.french, `The last round, on ${R.cut.frenchDate},`); k.waits({ gap: 21 }); k.when('14 rounds in 2026, usually 21 days apart'); });
  for (const c of R.cats) rule('cat-' + c.id, IM + 'express-entry/rounds-invitations/category-based-selection.html', 1, k => {
    k.jobIn(n => c.codes.includes(n), 'A job on the federal list for this group'); k.exp({ m: 12, win: 36, pt: 1, ok: j => j.same && (!c.cdn || j.prov !== 'XX'), from: c.cdn ? 'any province' : undefined, rule: `1 year in the job in the last 3 years${c.cdn ? ', in Canada' : ', in Canada or abroad'}` }); k.pool(); k.outside(); k.crs(c.cut, `The last round, on ${c.date},`); k.waits({ unpub: ['the date of the next round'] });
  }, { name: `Express Entry: ${c.name}`, prov: 'CA' });
  rule('spouse', IM + 'family-sponsorship/spouse-partner-children.html', 1, k => {
    const p = k.d.me.partner; !p ? k.put('ask', 'Your partner', 'A spouse or partner who is a citizen or permanent resident', '', { field: 'partner', only: 1 }) : k.put(p === 'cit' ? 'ok' : 'no', 'Your partner', 'A spouse or partner who is a citizen or permanent resident', p === 'cit' ? 'You said yes' : 'You said no');
    k.fact('No job needed', 'No job offer, points or language test'); k.waits({ unpub: ['how fast IRCC sends the receipt you need for an open work permit'] }); if (p === 'cit') k.chance('first');
  });

  // ---------- Atlantic, rural and French-speaking communities ----------
  rule('aip', IM + 'atlantic-immigration/how-to-immigrate/work-experience.html', 1, k => {
    const d = k.d, at = ATL.includes(d.live) && d.working ? d.live : ATL.includes(d.offerAt) ? d.offerAt : d.me.want || '';
    k.teer([0, 1, 2, 3, 4]);
    if (at) k.jobNot(n => C.aipNo(at, n), `A job ${pname(at)} is supporting now`, at === 'PE' ? 'PEI supports only health care, construction and manufacturing jobs' : `${pname(at)} is not supporting this job now`);
    if (at === 'NB' && d.live === 'XX' && d.noc) { const r = 'From abroad, New Brunswick supports only people its own government recruits, in health care, education and construction', p = C.aipSel('NB', d.noc, 0) === 2; k.put(p ? 'also' : 'no', 'People outside Canada', r, p ? '' : 'Your job is not in one of these groups'); }
    if (at === 'PE') k.also('Your employer', 'The employer is in health care, construction or manufacturing');
    k.offer(ATL, 'A full-time, year-round offer from a designated employer', { where: 'New Brunswick, Nova Scotia, PEI or Newfoundland and Labrador' });
    const rule = '1 year (1,560 hours) of paid work in the last 5 years, from any province or country, at the level of the new job or a more junior one', grad = 'Atlantic graduates skip the year of work if the program took 2 years or longer and they apply for PR less than 2 years after they finish', okJ = j => j.teer !== null && d.teer !== null && j.teer >= d.teer && j.teer <= 4;
    if (!ATL.includes(d.studied) || k.done(12, 60, okJ) || (d.len !== null && d.len < 2) || (d.studyEnd !== null && addM(d.studyEnd, 24) <= d.now)) k.exp({ m: 12, win: 60, pt: 1, ok: okJ, rule });
    else if (d.len === null || d.studyEnd === null) k.put('ask', 'Work experience', grad, '', { field: d.len === null ? 'studyLen' : 'studyEnd', any: 12, from: 'any province or country', alt: 'unless you finished a 2-year Atlantic program less than 2 years ago' });
    else { k.skip(grad, addM(d.studyEnd, 24)); k.also('Your studies', 'You were a full-time student, and lived in Atlantic Canada for at least 16 of the 24 months before you graduated'); }
    if (d.teer !== null) { k.lang(d.teer === 4 ? 4 : 5); k.edu(d.teer <= 1 ? 2 : 1, d.teer <= 1 ? 'A post-secondary program of at least 1 year' : 'High school or higher'); }
    if (at === 'NL') k.left(4);
    k.also('Settlement plan', 'A free settlement plan from an approved agency, before the province supports you');
    if (d.noc) {
      const months = at && d.live === at && d.start !== null ? inMonths(d.now - d.start) : 0, s = at ? C.aipSel(at, d.noc, months) : Math.min(...ATL.filter(x => !C.aipNo(x, d.noc)).map(x => C.aipSel(x, d.noc, 0)), 3);
      k.chance(s === 1 ? 'first' : s === 3 ? 'low' : '', { NB: 'New Brunswick looks first at how long you have worked there, and at health care, education and construction. It is not approving new employers in 2026.', NS: 'Nova Scotia picks mainly health care, skilled trades and other priority jobs.', PE: 'PEI takes only health care, construction and manufacturing.', NL: 'Newfoundland and Labrador puts health care and rural jobs first in its own program.' }[at] || 'Each province picks its own. New Brunswick looks first at time worked there. PEI takes only health, construction and manufacturing. Nova Scotia picks mainly health and trades.', NB + 'important-notices.html');
    }
    k.waits({ gap: at === 'NB' ? 33 : null, unpub: ['how long the province takes to support you'] }); k.fact('Afterwards', 'Once the province supports you, you can ask for a 2-year work permit for that employer. IRCC takes about 25 months for PR');
  });
  const inTown = (k, list) => () => !!k.d.working && list.some(t => t[0] === k.d.me.town && t[2] === k.d.live), offTown = (k, list) => () => list.some(t => t[0] === k.d.me.offerTown && t[2] === k.d.offerAt);
  const RTEER = { 0: [0, 1, 2, 3], 1: [0, 1, 2, 3], 2: [1, 2, 3, 4], 3: [2, 3, 4], 4: [2, 3, 4] };
  const townRule = (list, words) => k => {
    const d = k.d, near = list.some(t => t[2] === d.live);
    k.offer([...new Set([...(near ? [d.live] : []), ...(near && d.me.move === 'no' ? [] : list.map(t => t[2]))])], 'An offer from a designated employer', { where: words, inTown: inTown(k, list), offerOk: offTown(k, list) });
    const okJ = j => (j.noc === '31301' && ['33102', '44101'].includes(d.noc)) || (j.teer !== null && d.teer !== null && (d.teer === 5 ? j.same : RTEER[d.teer].includes(j.teer))), rule = '1 year (1,560 hours) of related paid work in the last 3 years, from any province or country';
    const grad = 'Graduates of a public school in the community skip the year of work. The program took 2 years or longer, or it was a master’s or PhD, and they apply for PR within 18 months of finishing', st = d.me.studyTown, there = list.some(t => t[2] === d.studied), other = [d.me.town, d.me.offerTown].filter(x => x && list.some(t => t[0] === x));
    if (!there || k.done(12, 36, okJ) || (d.len !== null && d.len < 2 && !HIGHER.includes(d.me.studyLen)) || (d.studyEnd !== null && addM(d.studyEnd, 18) <= d.now) || (st && !list.some(t => t[0] === st)) || (st && other.length && !other.includes(st)) || d.me.studyPub === 'no') k.exp({ m: 12, win: 36, pt: 1, ok: okJ, rule });
    else if (!st || d.len === null || d.studyEnd === null || !d.me.studyPub) k.put('ask', 'Work experience', grad, '', { field: !st ? 'studyTown' : d.len === null ? 'studyLen' : d.studyEnd === null ? 'studyEnd' : 'studyPub', any: 12, from: 'any province or country', alt: 'unless you graduated from a public school in the community' });
    else { k.skip(grad, addM(d.studyEnd, 18)); k.also('Your studies', `The job is in ${list.find(t => t[0] === st)[1]}, where you studied full-time and lived for at least 16 of your last 24 months of study`); }
    if (!d.working || d.permit === 'none') k.also('Savings', 'Proof of money to support your family: $10,507 for one person, $13,080 for two. Not needed if you already work in Canada with a valid permit');
  };
  const OPENS = toDay('2027-01-01');
  rule('rcip', IM + 'rural-franco-pilots/rural-immigration-program/eligibility/work-experience.html', 1, k => {
    townRule(T.rcip, 'one of 14 communities, 5 of them in Ontario')(k); if (k.d.teer !== null) k.lang(k.d.teer <= 1 ? 6 : k.d.teer <= 3 ? 5 : 4); k.edu(1, 'High school or higher');
    k.also('The community', 'A recommendation from the community. It checks that your job is in one of its priority sectors'); k.chance('town', 'Each community names its own priority sectors and jobs, and has a limited number of spaces. Ask the community if your job counts before you accept anything.'); k.waits({ unpub: ['how long the community takes'] }); if (k.d.now < OPENS) k.put('soon', 'Opening date', 'The permanent program opens on 1 January 2027', 'You can apply from then', { date: OPENS }); k.fact('Afterwards', 'After you apply for PR you can ask for a 2-year work permit for that employer');
  });
  rule('fcip', IM + 'rural-franco-pilots/franco-immigration/eligibility.html', 1, k => { k.french(5, 'French at NCLC 5 in all four skills'); townRule(T.fcip, 'one of 6 French-speaking communities')(k); k.edu(1, 'High school or higher'); k.also('The community', 'A recommendation from the community'); k.chance('town', 'Each community names its own priority sectors and jobs, and has a limited number of spaces. Ask the community if your job counts before you accept anything.'); k.waits({ unpub: ['how long the community takes'] }); });

  // ---------- Ontario ----------
  const onTrade = n => /^(72[0-57-9]|73|82|83|93[013-9]|6320|62200)/.test(n);
  // Different jobs whose work Ontario still accepts: engineers for technicians, pharmacists for assistants, nurses for aides.
  const onRel = (n, m) => (/^223/.test(n) && /^213/.test(m)) || (n === '33103' && m === '31120') || (n === '33102' && ['32101', '31301'].includes(m));
  const on13 = k => { const d = k.d, t = k.own('ON') && d.start !== null ? addM(d.start, 13) : null; return t === null ? '' : t <= d.now ? ' You have that much time in the job.' : ` You reach 13 months on ${fmt(t)}.`; };
  // Ontario's score needs the wage, the place and last year's income. Without them the page says so instead of guessing.
  const onPoints = (k, cut) => {
    const d = k.d, me = d.me, { p, missing } = profile(d), rule = `The last round needed ${cut} points on Ontario’s own grid`;
    if (missing.length || num(me.wage) === null || !me.area || num(me.income) === null) return k.also('Points', `${rule}. To see yours, add your wage, work area and income in <a href="#calculator">the calculator</a>`);
    const n = C.grids.ON({ ...p, offer: 'ON', live: d.live || 'ON' }).total; k.put(n >= cut ? 'ok' : 'low', 'Points', rule, `Yours is about ${n}`); if (n < cut) k.info.chance = 'low';
  };
  rule('on-03', ON, 1, k => {
    const d = k.d; k.teer(HI); k.offer('ON', 'A permanent, full-time job offer'); k.also('Your employer', 'At least 3 years in business, with enough revenue and staff for its area');
    const grad = d.studied === 'ON' && (d.len >= 2 || ['grad', ...HIGHER].includes(d.me.studyLen)) && d.studyEnd !== null && addM(d.studyEnd, 36) > d.now, truck = ['73300', '73301'].includes(d.noc), lic = d.me.cert === 'must' && !truck, n = grad && !truck ? 3 : 6;
    const words = `${n} months in a row in the job in the last year${truck ? '' : ', or 2 years in the same job in the last 5 years, or a licence the law requires for the job'}`, rel = j => j.same || onRel(d.noc, j.noc), t2 = truck ? null : reach(d, 24, 60, rel, 1);
    if (lic) k.put('ok', 'Work experience', words, 'You hold a licence the law requires');
    else if (d.studied === 'ON' && (d.len === null || d.studyEnd === null)) k.put('ask', 'Work experience', words, '', { field: d.len === null ? 'studyLen' : 'studyEnd', m: truck ? 6 : 3, alt: truck ? '' : 'or 6 months if you are not a recent Ontario graduate' });
    else if (t2 !== null && t2 <= d.now) k.put('ok', 'Work experience', words, 'You have 2 years in the same job');
    else if (!d.live) k.ask('live', 'Work experience', words); else if (d.working === null) k.ask('working', 'Work experience', words);
    else if (d.working && d.start === null) k.ask('start', 'Work experience', words); else if (d.working && d.hrs === null) k.ask('hrs', 'Work experience', words);
    else if (d.noc && !truck && !d.me.cert && !(k.own('ON') && d.start !== null && addM(d.start, n) <= d.now)) k.put('ask', 'Work experience', words, '', { field: 'cert', m: n, alt: 'or bring 2 years in the same job, or hold a licence the law requires' });
    else if (t2 !== null && t2 < (k.own('ON') ? addM(d.start, n) : addM(d.now, n))) k.put('soon', 'Work experience', words, `You reach 2 years in the same job on ${fmt(t2)} if you keep working`, { date: t2 });
    else k.same('ON', n, { rule: words });
    if (grad) { k.put('ok', 'Language', 'A language test, unless you graduated in Ontario in the last 3 years', 'You are a recent Ontario graduate'); if (d.studyEnd > d.now) k.put('soon', 'School', 'You have finished the program', `You finish on ${fmt(d.studyEnd)}`, { date: d.studyEnd }); } else if (!d.noc) k.ask('noc', 'Language', 'CLB 6, or CLB 5 for listed skilled trades'); else k.lang(onTrade(d.noc) ? 5 : 6);
    if (d.noc === '33102') k.also('School', 'An Ontario college certificate of at least 1 year, for nurse aides'); else if (d.noc && lic) k.put('ok', 'School', 'A post-secondary program of at least 1 year, or a licence the law requires for the job', 'You hold the licence'); else if (d.noc) k.edu(onTrade(d.noc) ? 1 : 2, onTrade(d.noc) ? 'High school or higher' : 'A post-secondary program of at least 1 year');
    k.fact('Your permit during the wait', 'Maintained status is accepted');
    const t13 = k.own('ON') && d.start !== null ? addM(d.start, 13) : k.info.start !== null || k.info.offer ? addM(d.now, 13) : null;
    k.chance(t13 !== null && t13 > d.now ? 'low' : 'points', `The only rounds so far were on 1 December 2026. They took people with at least 13 months in the job. The score had to be 97 for most jobs, 89 for health jobs and 92 for French speakers.${on13(k)}`, ONU);
    if (d.noc) onPoints(k, is.health(d.noc) ? 89 : d.fr >= 6 ? 92 : 97);
    k.waits({ unpub: ['the date of the next round', 'how long Ontario takes to decide'] }); k.when('2026 spaces ran out on 22 December. New applications count toward 2027. The next round is not announced');
  });
  rule('on-45', ON, 1, k => {
    const d = k.d; k.teer(LO); k.offer('ON', 'A permanent, full-time job offer'); k.also('Your employer', 'At least 3 years in business, with enough revenue and staff for its area'); k.same('ON', 9, { rule: '9 months of full-time work in the job in the last 2 years, for the same employer and place' }); k.lang(4); k.edu(1, 'High school or higher'); k.fact('Your permit during the wait', 'Maintained status is accepted');
    k.chance(d.noc && d.noc !== '44101' && !(d.fr >= 6) ? 'low' : k.own('ON') && d.start !== null && addM(d.start, 13) <= d.now ? 'points' : 'low', `For TEER 4–5, the rounds on 1 December 2026 took only home support workers (83 points) and some French speakers (75 points), with 13 months in the job.${on13(k)}`, ONU); if (d.noc === '44101' || d.fr >= 6) onPoints(k, d.noc === '44101' ? 83 : 75); k.waits({ unpub: ['the date of the next round', 'how long Ontario takes to decide'] }); k.when('2026 spaces ran out on 22 December. The next round is not announced');
  });

  // ---------- British Columbia ----------
  const bcFirst = n => has('bcCare', n) || has('bcVet', n) || has('bcBuild', n) || is.care(n);
  rule('bc-sw', BC + 'bc-pnp-si-program-guide-pdf', 1, k => {
    const d = k.d; k.teer(HI); k.jobNot(n => has('bcNo', n), 'A job BC accepts. It refuses 12 office, sales and religious jobs', 'BC does not accept this job'); k.offer('BC', 'A full-time job offer with no end date'); k.exp({ m: 24, win: 120, pt: 1, ok: skilled, rule: '2 years of full-time TEER 0–3 work in the last 10 years, in Canada or abroad' });
    if (d.teer !== null) d.teer <= 1 ? k.fact('Language', 'No test is needed to register for a TEER 0–1 job, but a test adds points') : k.lang(4); k.also('Family income', 'At least $31,264 a year for one person in Metro Vancouver, or $26,057 elsewhere');
    const w = num(d.me.wage); if (d.noc) k.chance(bcFirst(d.noc) ? 'first' : w !== null && w >= 47 ? 'points' : 'low', 'Rounds since May 2026 took health care, childcare, veterinary and construction jobs, and people with very high points or a wage of $47 an hour or more.', BC + 'about-the-bc-provincial-nominee-program/invitations-to-apply');
    k.waits({ gap: 28, decide: 91 }); k.when('Rounds were usually 28 days apart in 2026');
  });
  rule('bc-health', BC + 'bc-pnp-si-program-guide-pdf', 1, k => { k.teer(HI); k.jobIn(n => n[0] === '3' || ['41300', '41301', '42201'].includes(n), 'A health job, or social worker, counsellor or community service worker'); k.offer('BC', 'A full-time job offer with no end date from a public health authority'); k.also('Your employer', 'The health authority agrees to support your application'); if (k.d.teer >= 2) k.lang(4); k.waits({ gap: 0, decide: 91 }); k.chance('first', 'No points and no round. You apply directly.'); });

  // ---------- Alberta ----------
  const ABUSED = 'Alberta used all its 2026 spaces. New spaces should be posted in early 2027';
  rule('ab-opp', AB + 'aaip-alberta-opportunity-stream-eligibility', 1, k => {
    const d = k.d, pg = d.permit === 'pgwp', cur = j => j.same;
    k.permit({ spouse: 'Open permits for spouses are not accepted', open: 'Most other open permits are not accepted', study: 'A study permit is not accepted', none: 'You need a valid work permit first' }, 'An accepted permit: LMIA, trade agreement, company transfer, working holiday, Francophone Mobility, some public policies, or a post-graduation permit from an Alberta public school');
    if (pg) k.schoolIn(['AB'], 'With a post-graduation permit: a program at an Alberta public school, in the field of the job', { pub: 1 }); k.jobNot(n => has('abNo', n), 'A job that is not on Alberta’s refused list', 'This job is on Alberta’s refused list');
    k.offer('AB', 'A full-time job'); k.now('AB', 'You already live and work in Alberta when you apply');
    if (pg) k.inside('AB', 6, 18, cur, '6 months of full-time work in the job in Alberta in the last 18 months');
    else {
      const words = '12 months in the job in Alberta in the last 18, or 24 months in the same job anywhere in the last 30', t2 = reach(d, 24, 30, cur, 0), t1 = k.here('AB') ? reach(d, 12, 18, j => cur(j) && j.prov === 'AB', 0) : null, t = [t1, t2].filter(x => x !== null).sort((a, b) => a - b)[0];
      if (d.working === null) k.ask('working', 'Work experience', words); else if (d.working && d.start === null) k.ask('start', 'Work experience', words); else if (d.working && d.hrs === null) k.ask('hrs', 'Work experience', words);
      else if (t !== undefined && t <= d.now) k.put('ok', 'Work experience', words, t2 !== null && t2 <= d.now ? 'You have 24 months in the same job' : 'You have 12 months in Alberta');
      else if (!d.me.anyPast) k.put('ask', 'Work experience', words, '', { field: 'anyPast', m: 12, alt: 'or bring 24 months in the same job from anywhere' }); else if (t !== undefined && (k.here('AB') || t2 !== null)) k.put('soon', 'Work experience', words, `You reach it on ${fmt(t)} if you keep working full-time`, { date: t });
      else { k.info.start = Math.max(k.info.start || 0, 12); k.put('start', 'Work experience', words, 'You need 12 months in Alberta from the day you start', { m: 12 }); }
    }
    if (d.teer !== null) k.lang(d.noc === '33102' ? 7 : d.teer <= 3 ? 5 : 4); k.edu(1, 'High school or higher'); k.through();
    k.chance('points', 'In December 2026 there were 18,701 people in this pool, for 3,497 spaces in the whole year. Rounds since October needed 55 to 59 of 100 points.', ABP); k.waits({ gap: 18, decide: 68 }); k.shut(ABUSED);
  });
  // Level of past work Alberta accepts for each job level, from its table.
  const ATEER = { 0: [0, 1], 1: [0, 1, 2], 2: [1, 2, 3, 4], 3: [1, 2, 3, 4], 4: [2, 3, 4, 5] };
  rule('ab-rural', AB + 'aaip-rural-renewal-stream-eligibility', 1, k => {
    const d = k.d, inT = () => !!d.working && d.live === 'AB' && !!T.get(d.me.town), offT = () => d.offerAt === 'AB' && !!T.get(d.me.offerTown), t = inT() ? T.get(d.me.town) : offT() ? T.get(d.me.offerTown) : null;
    k.jobNot(n => has('abRuralNo', n), 'A job that is not on Alberta’s refused list', 'This job is on Alberta’s refused list');
    if (d.teer === null) k.ask('job', 'Job level', 'TEER 0 to 3, or TEER 4 or 5 if you already live in Alberta'); else if (d.teer <= 3) k.put('ok', 'Job level', 'TEER 0 to 3, or TEER 4 or 5 if you already live in Alberta', `Your job is TEER ${d.teer}`); else if (!d.live) k.ask('live', 'Job level', 'TEER 0 to 3, or TEER 4 or 5 if you already live in Alberta'); else if (d.live === 'AB') k.put('ok', 'Job level', 'TEER 0 to 3, or TEER 4 or 5 if you already live in Alberta', 'You live in Alberta'); else { k.info.start = k.info.start || 0; k.put('start', 'Job level', 'TEER 0 to 3, or TEER 4 or 5 if you already live in Alberta', `Your job is TEER ${d.teer}, so you must live and work in Alberta first`, { m: 0 }); }
    if (d.live === 'AB' && d.working && !d.me.town) k.ask('town', 'Job offer', 'A full-time job in one of 31 designated communities'); else k.offer('AB', 'A full-time job', { where: 'one of 31 designated communities in Alberta', inTown: inT, offerOk: offT });
    const okJ = j => j.teer !== null && d.teer !== null && (d.teer === 5 ? j.same : ATEER[d.teer].includes(j.teer)), grad = 'Post-graduation permit holders skip the 12 months if they finished a 2-year program in the same community', st = d.me.studyTown;
    if (d.permit !== 'pgwp' || d.studied !== 'AB' || tally(d, d.now, 18, okJ, 0) >= enough(12) || (d.len !== null && d.len < 2) || (st && !T.get(st)) || (st && t && t.id !== st)) k.exp({ m: 12, win: 18, ok: okJ, rule: '12 months of full-time work in the last 18 months, in Alberta, another province or abroad' });
    else if (!st || d.len === null) k.put('ask', 'Work experience', grad, '', { field: !st ? 'studyTown' : 'studyLen', any: 12, from: 'any province or country', alt: 'unless you finished a 2-year program in the same community' }); else k.skip(grad, null);
    if (is.trade(d.noc)) k.also('Licence', 'If this is a compulsory trade in Alberta, you hold a certificate that Alberta recognizes');
    if (t) {
      const m = Array.isArray(t.m) ? t.m[1] : t.m, want = `${t.name}: ${m ? `${mths(m)} living and working there first${Array.isArray(t.m) ? ` (its page also says ${t.m[0]} months)` : ''}` : t.here ? 'you already live or work there' : 'no minimum time there is published'}`;
      if (m) { if (inT()) { if (d.start === null) k.ask('start', 'The community', want); else { const x = addM(d.start, m); x <= d.now ? k.put('ok', 'The community', want, `You started on ${fmt(d.start)}`) : k.put('soon', 'The community', want, `You reach it on ${fmt(x)}`, { date: x }); } } else { k.info.start = Math.max(k.info.start || 0, m); k.put('start', 'The community', want, `You need ${mths(m)} there from the day you start`, { m }); } }
      else k.put(t.here && !inT() ? 'start' : 'also', 'The community', want, t.here && !inT() ? 'You must move there first' : '', { m: 0 });
      if (t.here && !inT()) k.info.start = k.info.start || 0; if (t.left) k.left(t.left, t.name); k.fact('Is it open?', `${t.name}: ${t.say}`, t.src); if (t.plus) k.also('Its own rules', t.plus);
    } else k.fact('The community', `Each community decides who it supports. Of the 31, ${T.rural.filter(x => x.here).length} want you to live or work there first, for up to 12 months, and ${T.rural.filter(x => x.st === 'no').length} are not taking applications now`, T.LIST);
    if (d.teer !== null) k.lang(d.teer <= 3 ? 5 : 4); k.edu(1, 'High school or higher'); k.through();
    k.chance(t && t.st !== 'no' && inT() ? '' : 'low', 'Alberta nominated 1,057 people through this stream in all of 2026. Each community gets a small yearly number of letters.', ABP); k.waits({ gap: 22, decide: 32, unpub: ['how long the community takes to give you its letter'] }); k.shut(ABUSED);
  });
  rule('ab-tour', AB + 'tourism-and-hospitality-stream-eligibility', 1, k => {
    k.permit({ pgwp: 'A post-graduation permit is not accepted', treaty: 'Only permits with an LMIA are accepted', fmob: 'Only permits with an LMIA are accepted', spouse: 'Open permits are not accepted', iec: 'Only permits with an LMIA are accepted', cuaet: 'Open permits are not accepted', vuln: 'Open permits are not accepted', open: 'Open permits are not accepted', study: 'A study permit is not accepted', none: 'You need a valid work permit first' }, 'A work permit based on an LMIA'); k.jobIn(n => has('abTour', n), 'One of 18 listed tourism, hotel and restaurant jobs');
    k.offer('AB', 'A full-time job with an approved tourism or hotel employer'); k.same('AB', 6); k.lang(4); k.edu(1, 'High school or higher'); k.through(); k.chance('points', 'In December 2026 there were 2,517 people in this pool, for 156 spaces in the whole year.', ABP); k.waits({ gap: 62, decide: 35 }); k.shut(ABUSED);
  });
  rule('ab-health', AB + 'dedicated-health-care-pathway', 1, k => { k.jobIn(n => has('abHealth', n), 'A listed health profession: doctor, nurse, practical nurse, physician assistant, physiotherapist, occupational therapist, clinical social worker or psychologist'); k.offer('AB', 'A job offer from a health employer'); k.also('Licence', 'Proof from the Alberta regulator that you can practise there'); k.lang(5); k.chance('first', 'Health care is a first priority for Alberta.', ABP); k.waits({ gap: 36, decide: 26 }); k.shut(ABUSED); });
  rule('ab-ee', AB + 'aaip-alberta-express-entry-stream-eligibility', 1, k => { k.teer(HI); const n = k.d.noc, sure = !!n && (is.build(n) || is.air(n) || ['80020', '80021', '82030'].includes(n)) && !has('abNo', n), maybe = !!n && !sure && (is.trade(n) || is.farm(n)), w = 'A construction, farming or aviation job. Alberta does not publish the job codes it counts'; k.put(!n ? 'ask' : sure ? 'ok' : maybe ? 'also' : 'no', 'Your exact job', w, sure ? 'Your job is in one of these groups' : maybe ? 'Your job may not count. Ask Alberta first' : n ? 'Your job is not in one of these groups' : '', n ? {} : { field: 'noc', only: 1 }); k.pool(); k.crsMin(300); k.also('Alberta in your profile', 'Your Express Entry profile says you want to live in Alberta'); if (k.d.live !== 'AB' && k.d.me.move === 'no') k.put('no', 'Living there', 'A plan to live in Alberta', 'You do not want to move to another province'); k.waits({ gap: 35, decide: 51 }); k.chance(maybe ? 'low' : '', 'You do not need an Alberta job unless the round asks for one.', ABP); k.shut(ABUSED); });
  rule('ab-tech', AB + 'aaip-alberta-express-entry-stream-eligibility', 1, k => { k.jobIn(n => is.tech(n), 'A job on Alberta’s technology list'); k.offer('AB', 'A full-time job or offer from a technology company'); k.pool(); k.crsMin(300); k.waits({ gap: 23, decide: 47 }); k.chance('', 'In December 2026 there were 1,722 people in this pool.', ABP); k.shut(ABUSED); });
  rule('ab-police', AB + 'aaip-alberta-express-entry-stream-eligibility', 1, k => { k.jobIn(n => ['40040', '41310', '42100'].includes(n), 'A police job'); k.offer('AB', 'An offer from an Alberta police service that recruited you from abroad'); k.pool(); k.crsMin(300); k.waits({ gap: 49, decide: 51 }); k.shut(ABUSED); });

  // ---------- Saskatchewan ----------
  const capped = n => is.food(n) || is.retail(n) || is.truck(n), OPEN = ['pgwp', 'spouse', 'open', 'cuaet', 'vuln', 'iec'];
  const skCap = k => { if (!k.d.noc || !capped(k.d.noc)) return; k.now('SK', 'Food, hotel, retail and trucking: you already work for this employer with valid status'); k.leftMax(6); k.shut('Employers can apply only in set windows. Next: 12 January 2027 at 9:30 a.m. for trucking and retail, 1:30 p.m. that day for hotels, and 13 January at 1:30 p.m. for food services. Then May and September, dates not set'); };
  const skPick = k => { const n = k.d.noc; if (n) k.chance(capped(n) ? 'cap' : n[0] === '3' || /^(720[12][01]|7201|721|722|723|724|725|731|732|734)/.test(n) || has('skTech', n) || has('skFarm', n) ? 'first' : '', capped(n) ? 'Employers in food, hotels, retail and trucking share at most 25% of the 5,500 spaces for 2027. The limit follows the employer’s business, not the job title.' : 'At least half of the 5,500 spaces for 2027 go to health care, farming, skilled trades, mining, manufacturing, energy and technology.', SK + 'immigration-faqs'); k.also('Your employer', 'The province approves the job first, with an Employer Position Assessment'); k.waits({ before: 28, gap: 0, decide: 14 }); if (!n || !capped(n)) k.when('Open all year. No rounds'); };
  const skBad = k => k.jobNot(n => has('skOfferNo', n), 'A job Saskatchewan accepts', 'Saskatchewan does not accept this job');
  rule('sk-offer', SI + 'international-skilled-worker-with-employment-offer', 1, k => {
    const d = k.d; k.teer(HI); k.jobNot(n => has('skOfferNo', n) || n[0] === '3' || is.truck(n), 'Not a health job or truck driver, which have their own streams, and not on the refused list', d.noc[0] === '3' ? 'Health workers must use the Health Talent Pathway' : is.truck(d.noc) ? 'Truck drivers must use Existing Work Permit' : 'Saskatchewan does not accept this job');
    k.offer('SK', 'A permanent, full-time job offer'); k.exp({ m: 12, win: 120, pt: 1, ok: j => j.same, rule: '1 year of paid work in the job in the last 10 years, anywhere' });
    if (!d.permit || d.permit === 'idk') k.ask('permit', 'Work there first', 'Open permit holders: 6 months of that year with the Saskatchewan employer'); else if (OPEN.includes(d.permit)) k.same('SK', 6, { rule: 'Because your permit is open: 6 months of that year with the Saskatchewan employer' });
    k.lang(4); k.grid(p => C.grids.SK(C.asIf(p, 'SK')).total, 60, '60 of 110 points on Saskatchewan’s grid'); skCap(k); skPick(k);
  });
  rule('sk-work', SE + 'applicants-with-existing-work-permit', 1, k => {
    const d = k.d; k.permit({ pgwp: 'Post-graduation permits must use Students or Employment Offer', spouse: 'Open permits for spouses are not accepted', study: 'A study permit is not accepted', none: 'You need a valid work permit first', ...((d.teer >= 4 || ['73300', '65200'].includes(d.noc)) ? Object.fromEntries(['treaty', 'open', 'iec'].map(x => [x, 'This job needs an LMIA, Ukraine or Francophone Mobility permit'])) : {}) }, 'A valid work permit that is not a post-graduation or spousal permit');
    k.jobNot(n => n[0] === '3' || n === '44101' || has('skOfferNo', n), 'Not a health job, and not on the refused list', d.noc[0] === '3' || d.noc === '44101' ? 'Health and home support workers must use the Health Talent Pathway' : 'Saskatchewan does not accept this job');
    k.offer('SK', 'A permanent, full-time job offer'); k.same('SK', 6, { rule: '6 months in a row (780 hours) for this Saskatchewan employer' }); if (d.teer >= 4) k.lang(4); skCap(k); skPick(k);
  });
  rule('sk-stu', SE + 'students', 1, k => { k.permit({ ...Object.fromEntries(['lmia', 'treaty', 'fmob', 'spouse', 'open', 'iec'].map(x => [x, 'Only post-graduation, study, Ukraine or vulnerable-worker permits are accepted'])), none: 'You need a permit first' }, 'A post-graduation, study, Ukraine or vulnerable-worker permit'); k.schoolIn(['SK'], 'A certificate, diploma or degree from a Saskatchewan school'); k.teer(HI); skBad(k); k.offer('SK', 'A permanent, full-time job offer in your field'); if (k.d.permit === 'study') k.also('Your employer', 'With a study permit, the employer must be in health, farming, skilled trades, technology, energy, mining or manufacturing'); k.inside('SK', 6, 0, j => j.same, '6 months (780 hours) of paid work in your field in Saskatchewan'); skCap(k); skPick(k); });
  const skSector = (k, m, win) => { const w = `6 months with the Saskatchewan employer, or 1 year in the job in the last ${win / 12} years, anywhere`; if (k.own('SK') && k.d.start !== null && addM(k.d.start, 6) <= k.d.now && k.d.hrs >= 30) k.put('ok', 'Work experience', w, `You started on ${fmt(k.d.start)}`); else k.exp({ m, win, ok: j => j.same, rule: w, alt: 'or 6 months with the Saskatchewan employer' }); };
  rule('sk-health', SI + 'health-talent-pathway', 1, k => { const n = k.d.noc; k.jobIn(x => has('skHealth', x), 'A listed health job'); k.offer('SK', 'A permanent, full-time health job offer'); skSector(k, 12, 60); k.lang(5); const aide = ['33101', '33102', '33103', '33109', '44101'].includes(n); if (n) k.edu(aide ? 2 : 3, aide ? 'A related 1-year program with 2 years of work in the job, or any 2-year program' : 'A related 2-year diploma or a degree'); skPick(k); });
  rule('sk-tech', SI + 'sinp-innovation-tech-talent-pathway', 1, k => { k.jobIn(x => has('skTech', x), 'A listed technology or science job'); k.offer('SK', 'A permanent, full-time technology job offer'); skSector(k, 12, 60); k.lang(5); k.edu(3, 'A related 2-year diploma or a degree'); skPick(k); });
  rule('sk-farm', SI + 'agriculture-talent-pathway', 1, k => { k.jobIn(x => has('skFarm', x), 'One of 11 listed farm and food jobs'); k.offer('SK', 'A permanent, full-time farm job offer'); skSector(k, 12, 36); k.lang(4); k.edu(1, 'High school or higher'); skPick(k); });
  rule('sk-demand', SI + 'international-skilled-worker-occupations-in-demand', 1, k => { k.permit({ pgwp: 'Post-graduation permit holders cannot use this stream' }, 'Any status except a post-graduation permit'); k.teer(HI); k.jobNot(n => has('skPoolNo', n), 'A job that is not on the Excluded Occupation List', 'This job is on the Excluded Occupation List'); k.exp({ m: 12, win: 120, ok: j => j.same, rule: '1 year of full-time work in the job in the last 10 years, related to your studies' }); k.lang(4); k.edu(2, 'A related post-secondary program'); if (k.d.live !== 'SK' && k.d.me.move === 'no') k.put('no', 'Living there', 'A plan to live in Saskatchewan', 'You do not want to move to another province'); k.grid(p => C.grids.SK({ ...p, offer: '' }).total, 60, '60 of 110 points on Saskatchewan’s grid'); k.also('Savings', 'Settlement funds for your family size'); k.chance('low', 'No job offer is needed, but the province says no rounds are planned.', SK + 'immigration-faqs'); k.waits({ unpub: ['if it will hold a round'] }); k.shut('No rounds are planned'); });

  // ---------- Manitoba ----------
  const mbAll = k => { const p = k.d.me.partner; if (!p) k.ask('partner', 'Your partner', 'You are not married to a citizen or permanent resident'); else k.put(p === 'cit' ? 'no' : 'ok', 'Your partner', 'You are not married to a citizen or permanent resident', p === 'cit' ? 'Use spouse sponsorship instead' : 'You are not'); k.also('Other applications', 'You have no active application with another province or a federal program. An Express Entry profile is fine'); };
  // Who the rounds took from 13 August to 17 December 2026, from the province's own list.
  const mbPick = k => {
    const n = k.d.noc, t = 'Rounds are every 2 weeks, and take people who already work in Manitoba.';
    const [c, w] = !n ? ['', 'Each one takes certain job groups. Since August 2026: health, science, education, social services, farming, manufacturing and trades.'] : /^[234]/.test(n) ? ['first', 'On 3 December 2026 the round took science, health, education and social service jobs.'] : /^[89]/.test(n) ? ['first', 'On 5 November 2026 the round took farming, natural resource and manufacturing jobs.'] : n === '73301' ? ['first', 'On 27 August 2026 a round took bus drivers.']
      : /^72/.test(n) ? ['points', 'On 27 August 2026 a round took trades jobs with at least 731 points.'] : k.d.studied === 'MB' ? ['points', 'On 22 October 2026 a round took Manitoba graduates with at least 816 points.'] : ['low', 'From August to December 2026 only one round was open to every job, on 22 October. It needed 846 points.'];
    k.chance(c, `${t} ${w}`, 'https://immigratemanitoba.com/draws/');
  };
  rule('mb-sw', MB + 'skilled-worker/swm/eligibility/', 1, k => {
    const d = k.d; k.permit({ none: 'You need a Manitoba job and a valid work permit first', study: 'You need a work permit' }, 'A valid work permit');
    k.now('MB', 'You live and work in Manitoba. People who live and work in another province cannot apply'); k.offer('MB', 'A long-term, full-time job offer');
    const far = d.studied && d.studied !== 'MB'; if (!d.studied && !d.noStudy) k.put('ask', 'Work there first', '6 months in a row with the employer, or 12 if you graduated in another province', '', { field: 'studyProv', m: 6 }); else k.same('MB', far ? 12 : 6, { rule: far ? '12 months in a row with the employer, because you graduated in another province' : '6 months in a row with the employer' });
    if (d.teer >= 4) k.lang(4); else if (d.teer !== null) k.also('Language', 'Enough English or French for the job'); mbAll(k); k.also('Ties', 'Your job in Manitoba is a stronger tie than any tie to another province');
    mbPick(k); k.waits({ gap: 14, unpub: ['how long Manitoba takes to decide'] });
  });
  rule('mb-career', MB + 'ies/cep/eligibility/', 1, k => { k.schoolIn(['MB'], 'A full-time Manitoba program of at least 1 year, finished in the last 3 years', { years: 3, len: 1 }); k.now('MB', 'You live and work full-time in Manitoba with a valid work permit'); k.offer('MB', 'A full-time job offer of at least 1 year'); k.teer(HI); k.lang(7); mbAll(k); k.also('In-demand job', 'Your job is on Manitoba’s In-Demand Occupations List and fits your studies'); k.waits({ gap: 14, unpub: ['how long Manitoba takes to decide'] }); });
  rule('mb-over', MB + 'skilled-worker/swo/eligibility/', 1, k => {
    const d = k.d, rule = 'You are not a temporary worker living and working in another province'; if (d.working === null || !d.live) k.ask(d.live ? 'working' : 'live', 'Where you are', rule); else if (d.working && d.permit !== 'none' && !['MB', 'XX'].includes(d.live)) k.put('no', 'Where you are', rule, `You live and work in ${pname(d.live)}`); else k.put('ok', 'Where you are', rule, 'You are not');
    mbAll(k); const r = d.me.relative, tie = 'A relative or friend who lives in Manitoba and supports you, or past study there, or 6 months of past work there', was = d.jobs.some(j => !j.cur && j.prov === 'MB' && j.hrs >= 30 && j.to - j.from >= 181);
    if (d.studied === 'MB' || was) k.put('ok', 'Manitoba connection', tie, was ? 'You worked there before' : 'You studied there'); else if (r === 'MB' || d.me.mb === 'yes') k.put('ok', 'Manitoba connection', tie, r === 'MB' ? 'You have a relative there' : 'Someone there supports you'); else if (!r || !d.me.mb) k.put('ask', 'Manitoba connection', tie, '', { field: r ? 'mb' : 'relative', only: 1 }); else k.put('no', 'Manitoba connection', tie, 'You have none of these');
    if (d.teer >= 4) k.lang(4); { const r60 = '60 of 100 points for language, age, work, finished education and your connection'; k.out.some(c => c.label === 'Manitoba connection' && c.st === 'ok') ? k.grid(p => C.mbOver(p).total, 60, r60) : k.also('Points', r60); } k.also('Savings', 'Settlement funds for your family size');
    k.chance('low', 'From August to December 2026, every round took people in this stream only if Manitoba had invited them directly, from one of its recruitment events.', 'https://immigratemanitoba.com/draws/'); k.waits({ gap: 14, unpub: ['how long Manitoba takes to decide'] });
  });

  // ---------- New Brunswick ----------
  const NBF = '60030 62020 62021 62024 62200 63200 63202 64300 64301 64314 65200 65201 65310'.split(' '), NBN = '14400 60020 62010 62101 63201 64100 64409 65100 65101 65102 65202 94142 95106 95107'.split(' ');
  const nbJob = k => { k.jobNot(n => NBN.includes(n), 'A job New Brunswick is inviting', 'New Brunswick is not inviting anyone in this job'); if (NBF.includes(k.d.noc)) { k.also('Your employer', 'The employer is not a hotel, restaurant or caterer. New Brunswick invites nobody from that sector'); k.info.chance = 'low'; } };
  const nbWait = (k, gap) => k.waits({ gap, unpub: ['how long New Brunswick takes to decide'] });
  rule('nb-exp', NBG + 'guide-new-brunswick-experience.pdf', 1, k => { nbJob(k); k.offer('NB', 'A full-time, year-round job'); k.also('Your employer', 'Active in New Brunswick for at least 2 years'); k.same('NB', 6); k.lived('NB', 6); k.lang(4); k.edu(1, 'High school or higher'); k.age(19); nbWait(k, 45); k.when('7 rounds in 2026, usually 45 days apart. The longest gap was 118 days'); });
  rule('nb-grad', NBG + 'guide-new-brunswick-graduates.pdf', 1, k => { k.schoolIn(['NB'], 'A New Brunswick program that qualifies for a post-graduation permit'); nbJob(k); k.offer('NB', 'A full-time, year-round job or offer'); k.lived('NB', 6); k.lang(4); k.age(19); nbWait(k, 45); });
  rule('nb-ee', NBG + 'guide-employment-in-nb.pdf', 1, k => { k.teer(HI); nbJob(k); k.offer('NB', 'A full-time, year-round job', { noSupport: true }); k.inside('NB', 12, 0, skilled, '12 months of full-time TEER 0–3 work in New Brunswick, up to now'); k.lived('NB', 12); k.pool(); k.lang(7); k.edu(1, 'High school or higher'); k.age(19, 55); k.also('Points', '67 of 100 points on New Brunswick’s grid'); nbWait(k, 56); k.when('7 rounds in 2026, usually 56 days apart'); });
  rule('nb-fr', NB + 'provincial-nominee-program/strategic-initiative.html', 1, k => {
    k.french(5, 'French at NCLC 5 in all four skills'); nbJob(k); k.offer('NB', 'A permanent, full-time job'); k.lived('NB', 12); k.also('Other ties', 'Graduates of Université de Moncton or CCNB need 6 months there instead of 12. A letter of interest from the province, or remote work from New Brunswick for a Canadian employer, can also count');
    if (k.d.studied !== 'NB') k.exp({ m: 12, win: 60, pt: 1, ok: () => true, rule: '1 year of work in the last 5 years. New Brunswick graduates do not need it' }); k.edu(1, 'High school or higher'); k.also('Points', '65 of 100 points on New Brunswick’s grid'); nbWait(k, 52); k.when('7 rounds in 2026, usually 52 days apart');
  });

  // ---------- Nova Scotia ----------
  const nsPick = k => { const n = k.d.noc; if (n) { const s = C.aipSel('NS', n, k.here('NS') ? 1 : 0); k.chance(s === 1 ? 'first' : s === 3 ? 'low' : '', 'Nova Scotia picks mainly health care, skilled trades and other priority jobs. It selected 8,286 people from January to November 2026, across all its programs.', NS + 'eoi-selection'); } k.waits({ gap: 30, unpub: ['how long Nova Scotia takes to decide'] }); k.when('It picks people every month'); };
  const nsExp = k => k.exp({ m: 12, win: 60, pt: 1, ok: j => j.same, rule: '12 full months and 1,560 hours of paid work related to the job in the last 5 years. The guide does not say where', from: '' });
  rule('ns-sw', NS + 'sites/default/files/2026-02/Guide-NSNP-Skilled-Worker-English.pdf', 1, k => {
    const d = k.d; if (d.permit === 'study') k.put('no', 'Permit type', 'You are not studying now', 'Current students cannot use this stream'); if (d.teer === 5 && d.permit === 'pgwp') k.put('no', 'Job level', 'With a post-graduation permit, the job is TEER 0 to 4', 'Your job is TEER 5');
    if (is.food(d.noc)) { k.also('Your employer', 'The employer is not a hotel or restaurant. That sector has been paused since April 2024'); }
    k.offer('NS', 'A permanent, full-time job offer'); k.also('Your employer', 'Active in Nova Scotia for at least 2 years'); nsExp(k); if (d.teer === null) k.ask('job', 'Work there first', 'TEER 4–5: 6 months already worked for this employer'); else if (d.teer >= 4) k.same('NS', 6, { rule: 'TEER 4–5: 6 months of paid work for this Nova Scotia employer' });
    if (d.teer !== null) k.lang(d.teer <= 3 ? 5 : 4); k.edu(1, 'High school or higher'); k.age(21, 55); nsPick(k); if (is.food(d.noc)) k.info.chance = 'low';
  });
  rule('ns-build', NS + 'sites/default/files/2026-02/Guide-NSNP-Skilled-Worker-English.pdf', 1, k => { k.jobIn(n => has('nsBuild', n), 'One of 22 listed construction jobs'); k.offer('NS', 'A permanent, full-time offer from a construction company'); nsExp(k); if (k.d.teer !== null) k.lang(k.d.teer <= 3 ? 5 : 4); { const r = 'High school, or a finished construction training program'; k.d.edu === 0 ? k.also('School or training', r) : k.edu(1, r); } k.age(21, 55); nsPick(k); });
  rule('ns-ee', NS + 'express-entry', 1, k => { const d = k.d; k.teer(HI); if (d.noc === '62020') k.put('no', 'Your exact job', 'Not food service supervisor', 'This job is paused'); if (!d.permit) k.ask('permit', 'School', 'With post-graduation permit work, you must have studied in Nova Scotia'); else if (d.permit === 'pgwp') k.schoolIn(['NS'], 'With post-graduation permit work, you must have studied in Nova Scotia'); if (d.live !== 'NS' && d.me.move === 'no') k.put('no', 'Living there', 'Work in Nova Scotia', 'You do not want to move to another province'); k.inside('NS', 12, 0, skilled, '1 year of TEER 0–3 work in Nova Scotia'); if (d.teer !== null) k.lang(d.teer <= 1 ? 7 : 5); k.pool(); k.edu(1, 'High school or higher'); k.age(21, 55); nsPick(k); });
  rule('ns-grad', NS + 'nova-scotia-graduate', 1, k => { k.jobIn(n => ['32102', '32124', '33102', '42202'].includes(n), 'Paramedic, pharmacy technician, nurse aide or early childhood educator'); k.schoolIn(['NS'], 'A related Nova Scotia program, finished in the last 3 years', { years: 3 }); k.offer('NS', 'A permanent, full-time offer in that job'); k.lang(5); k.edu(1, 'High school or higher'); k.age(19, 55); nsPick(k); k.info.chance = ''; });

  // ---------- Prince Edward Island (official site blocks automated reading) ----------
  const peWho = n => is.health(n) || (is.trade(n) && !is.truck(n) && n[0] === '7') || is.care(n) || n[0] === '9' ? 'first' : n[0] === '6' ? 'low' : '', pePick = k => { const w = peWho(k.d.noc || '0'); if (k.d.noc) k.chance(w === 'first' && !k.own('PE') && k.d.studied !== 'PE' ? '' : w, 'People already working on the island and Island graduates come first, in health care, trades, manufacturing and childcare. Sales and service jobs may not be invited.', WM + 'prince-edward-island/labour-impact'); k.waits({ gap: 28, unpub: ['how long PEI takes to decide'] }); k.when('14 rounds in 2026, about one a month'); };
  rule('pe-sw', WM + 'prince-edward-island/labour-impact', 0, k => { k.teer(HI); k.now('PE', 'You already work for a PEI employer'); k.offer('PE', 'A full-time job offer'); k.also('Points and work', '50 points on PEI’s own grid. One guide also asks for 2 years of work in the last 5'); pePick(k); });
  rule('pe-cw', WM + 'prince-edward-island/labour-impact', 0, k => { k.teer(LO); k.offer('PE', 'A full-time job offer'); k.same('PE', 6); k.also('Points', '50 points on PEI’s own grid'); pePick(k); });
  rule('pe-grad', WM + 'prince-edward-island/labour-impact', 0, k => { k.schoolIn(['PE'], 'A degree or diploma from a public PEI school', { pub: 1 }); k.permit(Object.fromEntries(Object.keys(PERMIT).filter(x => x !== 'pgwp').map(x => [x, 'Only post-graduation permits are accepted'])), 'A post-graduation permit'); k.offer('PE', 'A full-time job offer'); pePick(k); k.info.chance = 'first'; });

  // ---------- Newfoundland and Labrador ----------
  const nlPick = k => { const n = k.d.noc; if (n) k.chance(is.health(n) || n === '44101' ? 'first' : n[0] === '6' ? 'low' : '', 'Health care comes first, then jobs in rural areas. Sales and service jobs near St. John’s can rank low.', NL + 'expression-of-interest-model-prioritization-criteria/'); k.waits({ gap: 8, unpub: ['how long the province takes to decide'] }); k.when('30 rounds from March to December 2026, usually 8 days apart'); };
  const nlOffer = k => { k.offer('NL', 'A full-time job or offer of at least 1 year'); if (!k.here('NL')) k.also('Your employer', 'The employer has a valid Job Vacancy Assessment (JVA) from the province, unless your permit already covers this job'); };
  rule('nl-sw', NL + '4-skilled-worker-category-eligibility-criteria/', 1, k => { k.permit({ pgwp: 'Post-graduation permits must use International Graduate or Express Entry' }, 'Any permit except a post-graduation permit'); if (k.d.permit === 'study') k.fact('Your next permit', 'Once you hold a post-graduation permit, you can no longer use this stream'); nlOffer(k); k.left(4); k.also('Training', 'The training, skills or licence the job asks for. No minimum work time is written'); if (k.d.teer === null) k.ask('job', 'Language', 'CLB 4 for TEER 4–5 jobs'); else if (k.d.teer >= 4) k.lang(4); k.age(21, 59); nlPick(k); });
  rule('nl-ee', NL + '4-express-entry-skilled-worker-category-eligibility-criteria/', 1, k => { k.teer(HI); nlOffer(k); k.pool(); k.left(4); k.edu(2, 'A post-secondary degree or diploma'); k.age(21, 59); k.also('Points', '67 points on the province’s grid'); nlPick(k); });
  rule('nl-grad', NL + 'immigrating-to-newfoundland-and-labrador/provincial-nominee-program/applicants/international-graduate/', 1, k => {
    const d = k.d; k.permit(Object.fromEntries(Object.keys(PERMIT).filter(x => x !== 'pgwp').map(x => [x, 'Only post-graduation permits are accepted'])), 'A post-graduation permit'); k.teer([0, 1, 2, 3, 4]); nlOffer(k);
    if (!d.studied && !d.noStudy) k.ask('studyProv', 'Work there first', '1 year of work in the province if you studied outside it'); else if (d.studied !== 'NL') k.inside('NL', 12, 0, j => j.same, '1 year of work in the province, because you studied outside it'); k.also('Your field', 'The job is related to what you studied'); k.left(4); if (d.teer === 4) k.lang(4); k.age(21, 59); nlPick(k);
  });

  // ---------- Territories ----------
  const ytPick = k => { const n = k.d.noc; if (n) k.chance(is.health(n) || (k.own('YT') && k.d.start !== null && addM(k.d.start, 12) <= k.d.now) ? '' : 'low', 'Yukon had 282 spaces in 2026. Health workers and people with a year in Yukon come first.', WM + 'yukon'); k.waits({ unpub: ['the next intake window', 'how long Yukon takes to decide'] }); k.shut('2026 had two short windows, in January and July. The 2027 windows are not announced'); };
  rule('yt-sw', WM + 'yukon/skilled-worker', 0, k => { k.teer(HI); k.offer('YT', 'A full-time job offer'); k.also('Your employer', 'The employer applies for you, in a short intake window'); k.exp({ m: 12, win: 120, pt: 1, ok: j => j.same, rule: 'About 1 year of related work' }); k.tested('A test at the level the job needs'); ytPick(k); });
  rule('yt-ci', WM + 'yukon/critical-impact-worker', 0, k => { k.teer(LO); k.offer('YT', 'A permanent, full-time job offer'); k.also('Your employer', 'The employer applies for you, in a short intake window'); k.same('YT', 6, { rule: '6 months of recent work in the job. Sources disagree on whether it must be in Yukon, so we use the stricter reading' }); k.lang(4); k.edu(1, 'High school or higher'); ytPick(k); });
  const ntPick = k => { k.chance('points', 'Employers of the highest-scoring people are invited. Points come from language, age, work, school and ties to the territory.', NT + 'expression-interest'); k.waits({ gap: 62, unpub: ['how long the territory takes to decide'] }); k.when('5 rounds in 2026. The next one is on 20 January 2027'); };
  rule('nt-sw', NT + 'skilled-worker', 1, k => { k.teer(HI); k.offer('NT', 'A full-time job'); k.permit({ none: 'You need a valid work permit first' }, 'A valid work permit'); k.exp({ m: 12, win: 120, ok: j => j.same, rule: '1 year of full-time work in the same or a similar job in the last 10 years' }); k.tested('A test at the level the job needs'); ntPick(k); });
  rule('nt-el', NT + 'entry-levelsemi-skilled-occupations', 1, k => { k.teer(LO); k.offer('NT', 'A full-time job'); k.permit({ none: 'You need a valid work permit first' }, 'A valid work permit'); k.same('NT', 12, { rule: '12 months of full-time work in the same job for this employer' }); k.tested('A test at the level the job needs'); ntPick(k); });

  // ---------- Quebec ----------
  const qcMove = k => { if (k.d.live !== 'QC' && k.d.me.move === 'no') k.put('no', 'Living there', 'A plan to live in Quebec', 'You do not want to move to another province'); k.waits({ unpub: ['the date of the next invitations'] }); };
  rule('qc-1', QC, 1, k => { k.teer([0, 1, 2]); k.french(7, 'Spoken French at level 7, and written French at level 5'); k.exp({ m: 12, win: 60, pt: 1, ok: j => j.same, rule: '1 year in your main job in the last 5 years, in Quebec or outside' }); k.edu(2, 'A diploma of at least 1 year that leads to a job'); qcMove(k); });
  rule('qc-2', QC, 1, k => { k.teer([3, 4, 5]); k.french(5, 'Spoken French at level 5'); k.inside('QC', 12, 60, j => j.same, '2 years in your main job in the last 5 years, and at least 1 of them in Quebec'); k.exp({ m: 24, win: 60, pt: 1, ok: j => j.same, rule: '2 years in your main job in the last 5 years' }); k.edu(1, 'High school or higher'); qcMove(k); });

  // ---------- One program against one person ----------
  const RANK = { ready: 0, later: 1, todo: 1, offer: 2, work: 3, ask: 4, late: 6, no: 7 };
  function close(b, d) {
    const k = kit(d); b.run(k);
    const g = G.get(b.id), i = k.info, c = k.out, f = st => c.filter(x => x.st === st), no = f('no')[0], gone = f('late')[0], asks = [...new Set(f('ask').map(x => x.field))], prov = b.prov || g.prov;
    const need = i.start !== null || i.more ? Math.max(i.start || 0, i.more) : null, offered = !!d.offerAt && f('offer').length === 0, free = d.student && d.studyEnd !== null ? Math.max(d.now, d.studyEnd) : d.now, base = offered && d.offerFrom !== null ? Math.max(free, d.offerFrom) : free;
    const tied = need !== null && (i.start !== null || i.more > 0) && TIED.includes(d.permit) ? LMIA : 0;
    if (tied) c.push({ st: 'info', label: 'A new work permit first', rule: `${d.permit === 'none' ? 'You need a work permit before you can start' : 'Your permit names your employer, so you need a new permit before you can start another job'}. An LMIA took at least about ${LMIA} days in November 2026: 2 weeks of advertising and ${H.lmia.low} business days`, you: '', src: 'https://www.canada.ca/en/employment-social-development/services/foreign-workers/labour-market-impact-assessment-processing-times.html' });
    if (d.permit === 'study' && (need !== null || i.offer)) {
      c.push({ st: 'info', label: 'A work permit first', rule: 'You need a work permit, such as a post-graduation permit, before you can work full-time', you: '' });
      const f = need === null || !d.student || d.studyEnd !== null ? '' : d.studied ? 'studyEnd' : d.noStudy ? '' : 'studyProv'; if (f) { c.push({ st: 'ask', label: 'A work permit first', rule: 'Work counts from the day your studies end', you: '', field: f }); asks.push(f); }
    }
    let first = Math.max(d.now, ...f('soon').map(x => x.date)); if (need !== null) first = Math.max(first, addM(base + tied, need));
    const by = i.by, over = by !== null && first > by, known = (i.before || 0) + (i.gap || 0) + (i.decide || 0), pub = [i.before, i.gap, i.decide].some(x => x !== null && x > 0);
    const v = no ? 'no' : gone || over ? 'late' : asks.length ? 'ask' : need !== null ? 'work' : i.offer ? 'offer' : first > d.now ? 'later' : f('todo').length ? 'todo' : 'ready';
    const room = by === null ? null : by - first, startBy = by === null ? null : (need ? addM(by, -need) : by) - known, short = room !== null && room < known && !['no', 'late'].includes(v);
    const why = no ? no.you || no.rule : gone ? `${gone.rule}. ${gone.you}` : over ? `${need ? `You would need ${mths(need)} of work ${i.start ? 'there' : 'first'}${tied ? `, after a new work permit. An LMIA alone takes about ${LMIA} days, so the earliest end is ${fmt(first)}` : `. Even if you started ${base > d.now ? `on ${fmt(base)}` : 'today'}, that ends on ${fmt(first)}`}` : `The first day you could apply is ${fmt(first)}`}. ${by === d.end ? 'Your permit ends on' : 'You must apply by'} ${fmt(by)}` : '';
    return { id: b.id, prov, home: prov === d.live || (prov === 'ATL' && ATL.includes(d.live)), name: b.name || g.name, src: b.src, off: b.off, status: g ? g.status : 'open', v, why, checks: c, asks, first, by, room, known, pub, startBy, short, need, tied, offer: i.offer, chance: ['no', 'late'].includes(v) ? '' : i.chance, waits: { before: i.before, gap: i.gap, decide: i.decide, unpub: i.unpub }, shut: i.shut, through: i.through, away: !!i.away };
  }
  const weight = x => RANK[x.v] + (RANK[x.v] <= 3 ? (x.chance === 'low' ? 2.6 : ['points', 'town', 'cap'].includes(x.chance) ? (RANK[x.v] >= 2 ? 1.6 : .5) : x.chance === 'first' ? -.4 : 0) + (x.short ? 1.5 : 0) + (x.shut ? .5 : 0) + (x.off ? 0 : .8) + (x.away ? .6 : 0) - (x.home ? .2 : 0) : 0); // staying where you live is easier than moving
  const BASIC = ['permit', 'live', 'job', 'working'];
  function run(me, today) {
    const d = read(me, today), list = BOOK.map(b => close(b, d)).sort((a, b) => weight(a) - weight(b) || (b.room || 0) - (a.room || 0) || (a.need || 0) - (b.need || 0));
    const good = list.filter(x => RANK[x.v] <= 3), best = good.find(x => x.off && !x.short && x.chance !== 'low' && (['ready', 'later', 'todo'].includes(x.v) || x.chance === 'first' || x.chance === '')) || null, asks = {}; // never a program whose official page could not be read
    for (const x of list) for (const a of x.asks) if (x.v === 'ask') asks[a] = (asks[a] || 0) + 1;
    // Answers without which almost nothing can be checked.
    const basic = [d.permit !== 'none' && d.end === null && 'end', !d.permit && 'permit', !d.live && 'live', d.teer === null && 'job', d.working === null && 'working', d.working && d.start === null && 'start', d.working && d.hrs === null && 'hrs'].filter(Boolean);
    return { d, list, good, best, hard: best ? null : good[0] || null, asks, basic, of: v => list.filter(x => x.v === v) };
  }
  // What an Alberta community's own rules mean for this person's date.
  function town(t, d) {
    const m = Array.isArray(t.m) ? t.m : t.m ? [t.m] : [], by = d.end === null ? null : t.left ? addM(d.end, -t.left) : d.end, inside = d.working && d.live === 'AB' && d.me.town === t.id, from = inside && d.start !== null ? d.start : d.now;
    if (by === null) return { st: 'ask', text: 'Enter the date your permit ends' };
    if (t.left && by < d.now) return { st: 'late', text: `Too late. Your permit needed ${mths(t.left)} left, so the last day was ${fmt(by)}` };
    const lo = d.teer !== null && d.teer >= 4 && d.live !== 'AB' ? 'TEER 4–5: you must live and work in Alberta first. ' : '';
    if (m.length) { const a = m.map(x => addM(from, x)); if (a[0] > by) return { st: 'late', text: `Too late. ${mths(m[0])} there would end on ${fmt(a[0])}, after ${fmt(by)}` }; const last = m.map(x => addM(by, -x)); return inside && a[a.length - 1] <= d.now ? { st: 'ok', text: 'You have enough time there' } : inside ? { st: 'soon', text: `You reach it on ${fmt(a[a.length - 1])}` } : { st: 'start', text: m.length > 1 && last[1] < d.now ? `${lo}Start by ${fmt(last[0])} at the latest if ${mths(m[0])} is enough. If it is ${mths(m[1])}, it is already too late` : `${lo}Start there by ${fmt(last[last.length - 1])} at the very latest` }; }
    return { st: t.here && !inside ? 'start' : 'also', text: `${lo}${t.here && !inside ? 'You must live there first. ' : ''}${t.left ? `Apply by ${fmt(by)}` : 'No minimum time is published'}` };
  }
  // The rules for a job on its own, for someone who does not work in the province yet. Nothing personal is assumed: missing answers stay on the list of needs.
  // months: work that must be done there first. any: past work that may come from elsewhere. alt: the other way to meet the work rule.
  function job(q, today, ids) {
    const d = read({ ...q, working: q.working || 'no', live: q.live || 'OT', move: 'yes', anyPast: q.anyPast || '' }, today); // OT: some other place, so nothing in the province counts yet
    return BOOK.filter(b => !ids || ids.includes(b.id)).map(b => { const x = close(b, d), no = x.checks.find(c => c.st === 'no'); return { ...x, no: no ? no.you || no.rule : '', only: x.checks.some(c => c.st === 'ask' && c.only), months: Math.max(0, ...x.checks.filter(c => c.st === 'start' || (c.st === 'ask' && c.m)).map(c => c.m)), any: Math.max(0, ...x.checks.filter(c => c.any).map(c => c.any)), from: (x.checks.filter(c => c.any).sort((a, b) => b.any - a.any)[0] || {}).from, alt: (x.checks.find(c => c.alt && c.st !== 'ok') || {}).alt || '', there: x.checks.some(c => c.st === 'start'), sure: q.anyPast === 'no', needs: x.checks.filter(c => !['ok', 'info', 'no', 'low'].includes(c.st)).map(c => c.rule) }; });
  }
  // Every province ranked for a job by its own rules. Programs that fit only some people (graduates, French speakers, relatives, listed jobs) never decide the rank.
  const PEN = { first: 0, '': 4, points: 6, town: 6, cap: 8, low: 14 }, effort = x => (x.sure ? Math.max(x.months, x.any) : x.months + x.any / 6) + PEN[x.chance] + (x.shut ? 2 : 0) + (x.off ? 0 : 12), easier = (a, b) => (a.only ? 1 : 0) - (b.only ? 1 : 0) || effort(a) - effort(b) || a.months - b.months; // 12 more when the official page could not be read
  function provinces(q, today) {
    const l = job(q, today), top = m => Math.max(...C.ranked.map(k => C.stats[k][m])), A = top('avg'), B = top('per1k');
    return C.ranked.map(k => {
      const own = l.filter(x => x.prov === k).concat(ATL.includes(k) ? job({ ...q, want: k }, today, ['aip']) : []), routes = own.filter(x => !x.no).sort(easier), open = routes.filter(x => !x.only), best = open.find(x => x.off) || open[0] || null;
      return { k, best, routes, closed: own.filter(x => x.no), score: best ? .55 * Math.max(0, 100 - effort(best) * 3.5) + .15 * Math.min(100, open.length * 25) + 15 * Math.sqrt(C.stats[k].avg / A) + 15 * C.stats[k].per1k / B : 0 };
    }).sort((a, b) => b.score - a.score);
  }
  // Programs by the months you must first work there, for someone who starts from zero: [months, [[program, who], ...]]. The tests compare this list with the rules above.
  const FIRST = [
    [12, [['nb-ee', ''], ['nb-fr', 'living there'], ['ns-ee', ''], ['nt-el', ''], ['mb-sw', 'if you graduated in another province'], ['nl-grad', 'if you studied outside the province'], ['ab-opp', 'or 24 months in the same job elsewhere'], ['qc-2', 'and 2 years in total']]],
    [9, [['on-45', '']]],
    [6, [['nb-exp', ''], ['nb-grad', 'living there'], ['mb-sw', 'if you did not graduate in another province'], ['sk-work', ''], ['sk-offer', 'with an open permit'], ['sk-stu', ''], ['ab-tour', 'with an LMIA permit'], ['ab-opp', 'with an Alberta graduate’s permit'], ['ns-sw', 'for TEER 4–5 jobs'], ['pe-cw', ''], ['on-03', 'or 2 years in the same job, or a required licence']]],
    [3, [['on-03', 'for recent Ontario graduates']]],
  ];
  // What still stands between the person and one program. must: rules not met yet, ask: answers we need, self: points only the person can check.
  function gates(x) {
    const of = l => x.checks.filter(c => l.includes(c.st));
    return { must: of(['no', 'late', 'todo', 'offer', 'start', 'more', 'soon', 'low']), ask: of(['ask']), self: of(['also']), met: of(['ok']).length, all: x.checks.filter(c => c.st !== 'info').length };
  }
  // Changes one answer at a time on a copy and checks every program again. The person's own answers are never touched.
  const SCORE = { ready: 4, later: 3, todo: 2, offer: 2, work: 1 };
  function whatIf(me, today) {
    const A = typeof ASK !== 'undefined' ? ASK : require('./ask.js'), base = run(me, today), was = Object.fromEntries(base.list.map(x => [x.id, SCORE[x.v] || 0])), out = [], now = toDay(today);
    const iso = n => new Date(n * 864e5).toISOString().slice(0, 10), copy = f => { const m = JSON.parse(JSON.stringify(me)); f(m); return m; };
    const add = (label, m, day) => {
      const r = run(m, day || today), up = r.list.filter(x => (SCORE[x.v] || 0) > was[x.id] && x.v !== 'ask'), met = up.filter(x => ['ready', 'later'].includes(x.v)), open = up.filter(x => !['ready', 'later'].includes(x.v) && !was[x.id]), lost = r.list.filter(x => was[x.id] && !SCORE[x.v]);
      if (met.length + open.length) out.push({ label, met, open, lost, points: met.length * 3 + open.length - lost.length });
    };
    if (base.basic.length) return out;
    const clb = me.test === 'yes' ? Number(me.clb) || 0 : 0;
    for (const n of [5, 7, 9]) if (clb < n && (me.test === 'no' || me.clb !== '')) add(`English at CLB ${n} or higher`, copy(m => { A.set(m, 'test', 'yes'); A.set(m, 'clb', String(n)); }));
    if ((Number(me.fr) || 0) < 7) add('French at NCLC 7 or higher', copy(m => A.set(m, 'fr', '7')));
    if (me.working === 'yes' && me.support !== 'yes') add('A permanent job offer from your employer', copy(m => A.set(m, 'support', 'yes')));
    if (me.move === 'no') add('Being ready to move to another province', copy(m => A.set(m, 'move', 'yes')));
    if (me.live && me.live !== 'XX' && (!me.offer || me.offer === 'no')) for (const k of ['NB', 'NS', 'NL', 'SK', 'AB', 'BC', 'MB', 'ON', 'PE'].filter(k => k !== me.live)) add(`A written job offer in ${R.prov[k].name}`, copy(m => { A.set(m, 'move', 'yes'); A.set(m, 'offer', k); A.set(m, 'offerFrom', today); }));
    if (me.working === 'yes') add('6 more months in the same job', me, iso(addM(now, 6)));
    if (me.end) add('A work permit that lasts 1 year longer', copy(m => { m.end = iso(addM(toDay(me.end), 12)); }));
    return out.sort((a, b) => b.points - a.points);
  }
  return { gates, whatIf, run, read, job, provinces, FIRST, easier, town, one: (id, me, today) => close(BOOK.find(b => b.id === id), read(me, today)), has: id => BOOK.some(b => b.id === id), profile, tally, reach, addM, toDay, fmt, mths, BOOK, PERMIT, EDUN, BASIC, LMIA, weight, inMonths, HI, LO, ATL };
})();
if (typeof module !== 'undefined') module.exports = CHECK;
