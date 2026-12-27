// Rules behind the Help pages: post-graduation permit, paper dates, waiting times and job duties. No page code here.
// Every answer starts empty. A missing answer is named, and nothing is filled in for it. Rules read on IRCC's own pages on 27 December 2026.
const HELP = (() => {
  const CK = typeof CHECK !== 'undefined' ? CHECK : require('./check.js'), day = CK.toDay, add = CK.addM, D = CK.fmt;
  const S = 'https://www.canada.ca/en/immigration-refugees-citizenship/services/', PG = S + 'study-canada/work/after-graduation/', EE = S + 'immigrate-canada/express-entry/';
  const YN = [['yes', 'Yes'], ['no', 'No']], YNI = [...YN, ['idk', 'I am not sure']];

  // ---------- Post-graduation work permit ----------
  const FIELD = day('2024-11-01'), INCLASS = day('2024-09-01'), COVID = day('2022-09-01'), SAME = day('2024-05-15'), OTHER = day('2023-01-31');
  const KIND = { bach: 'Bachelor’s degree', mast: 'Master’s degree', phd: 'Doctoral degree', uni: 'Another university program, such as a certificate or diploma', college: 'College, polytechnic or other program', flight: 'Flight school', lang: 'English or French courses only' };
  const degree = k => ['bach', 'mast', 'phd'].includes(k), level = k => k === 'college' ? 5 : 7;
  // The field of study only matters without a degree, when the study permit was asked for on or after 1 November 2024.
  const needField = a => ['uni', 'college'].includes(a.kind) && !!a.applied && day(a.applied) >= FIELD;
  const PQ = {
    school: { n: 'your school', t: 'yn', q: 'Does your school offer programs that lead to this permit?', h: `On <a href="${S}study-canada/study-permit/prepare/designated-learning-institutions-list.html">IRCC’s school list</a>, look at “Offers PGWP-eligible programs”.`, o: () => YNI },
    kind: { n: 'your program type', t: 'sel', q: 'What did you study, or are you studying?', o: () => Object.entries(KIND) },
    months: { n: 'the length of the program', t: 'num', min: 1, max: 96, q: 'How many months is the full program?', h: 'Use the normal length, even if you finished early.' },
    had: { n: 'if you had this permit before', t: 'yn', q: 'Have you had a post-graduation work permit before?', o: () => YN },
    start: { n: 'the day the program started', t: 'date', q: 'What day did the program start?' },
    applied: { n: 'the day you applied for your study permit', t: 'date', q: 'What day did you apply for your study permit?', h: 'It is on the receipt from IRCC. If you had more than one permit, ask your school which date counts.' },
    full: { n: 'if you studied full-time', t: 'sel', q: 'Were you a full-time student in every semester?', h: 'Part-time is fine in the last one.', o: () => [['yes', 'Yes'], ['leave', 'No, but my school approved a leave'], ['no', 'No']] },
    cls: { n: 'if you studied in class', t: 'yn', q: 'Did you do at least half of the program in class in Canada?', o: () => YN },
    p3: { n: 'if a private college taught the program', t: 'yn', q: 'Did a private college teach the program for a public college?', o: () => YNI },
    p3same: { n: 'if both colleges are in one province', t: 'yn', q: 'Are both colleges in the same province?', o: () => YN, when: a => a.p3 === 'yes' },
    cip: { n: 'your field of study', t: 'cip', q: 'What is your field of study?', when: needField },
    clb: { n: 'your language level', t: 'sel', q: 'What is the lowest level on your language test?', h: 'The lowest of reading, writing, listening and speaking, as a CLB level (or NCLC for French).', o: () => [['none', 'I have not taken a test'], ['4', 'CLB 4 or lower'], ['5', 'CLB 5'], ['6', 'CLB 6'], ['7', 'CLB 7 or higher']], when: a => !['flight', 'lang'].includes(a.kind) },
    tested: { n: 'the date of your test results', t: 'date', q: 'What is the date on your test results?', when: a => !['flight', 'lang'].includes(a.kind) && !!a.clb && a.clb !== 'none' },
    done: { n: 'the day you finish', t: 'date', q: 'What day did your school confirm that you finished?', h: 'The letter, transcript or email. Still studying? Enter the day you expect it.' },
    permit: { n: 'the end of your study permit', t: 'date', q: 'What end date is printed on your study permit?' },
    pass: { n: 'the end of your passport', t: 'date', q: 'What day does your passport end?' },
  };
  const blankPgwp = () => Object.fromEntries(Object.keys(PQ).map(k => [k, '']));
  const asked = a => Object.keys(PQ).filter(k => !PQ[k].when || PQ[k].when(a));

  // fields = { code: categories } for every program, or null while the list is not loaded.
  function pgwp(a, today, fields) {
    const now = day(today), out = [], put = (label, rule, st, you, src, f) => out.push({ label, rule, st, you, src, field: f }), need = (label, rule, f, src) => put(label, rule, 'ask', '', src, f);
    const done = a.done ? day(a.done) : null, start = a.start ? day(a.start) : null, applied = a.applied ? day(a.applied) : null, m = a.months === '' ? null : Number(a.months), el = PG + 'eligibility.html';
    const yes = (f, label, rule, src, bad, badYou = 'No', okYou = 'Yes') => !a[f] ? need(label, rule, f, src) : a[f] === bad ? put(label, rule, 'no', badYou, src) : put(label, rule, 'ok', okYou, src);

    if (a.school === 'idk') put('School', 'The school must offer programs that lead to this permit', 'also', 'You are not sure. Check IRCC’s list', el); else yes('school', 'School', 'The school must offer programs that lead to this permit', el, 'no');
    if (!a.kind) need('Program', 'Language courses and general interest courses do not count', 'kind', el); else put('Program', a.kind === 'flight' ? 'You need a Canadian commercial pilot’s licence, or an instructor’s rating and a job offer from a flight training centre' : 'Language courses and general interest courses do not count', a.kind === 'lang' ? 'no' : a.kind === 'flight' ? 'also' : 'ok', KIND[a.kind], el);
    if (m === null) need('Length', 'At least 8 months long', 'months', el); else put('Length', 'At least 8 months long (900 hours in Quebec)', m >= 8 ? 'ok' : 'no', `${m} months`, el);
    yes('had', 'First time', 'You can get this permit only once', el, 'yes', 'You had one before', 'You never had one');
    const FT = 'Full-time in every semester. The last one can be part-time';
    if (!a.full) need('Full-time', FT, 'full', el); else put('Full-time', FT, a.full === 'yes' ? 'ok' : a.full === 'no' ? 'no' : 'also', a.full === 'yes' ? 'Yes' : a.full === 'no' ? 'No' : 'A leave of up to 150 days is fine with proof from your school', el);

    // Studying in class: the rule depends on the earlier of the program start and the study permit application.
    const lock = start !== null && applied !== null ? Math.min(start, applied) : null, CL = 'At least half of the program in class in Canada';
    if (!a.cls) need('In class', CL, 'cls', el);
    else if (a.cls === 'yes') put('In class', CL, 'ok', 'Yes', el);
    else if (lock === null) need('In class', CL, start === null ? 'start' : 'applied', el);
    else if (lock >= INCLASS) put('In class', CL, 'no', 'No', el);
    else if (lock >= COVID) put('In class', 'You started between September 2022 and August 2024: at least half must be done inside Canada, in class or online', 'also', 'Check this with your school', el);
    else put('In class', 'You started before September 2022: a special rule for online study during COVID-19 applies', 'also', 'Read the rule on IRCC’s page', el);

    const P3 = 'Programs that a private college teaches for a public college mostly do not count';
    if (a.p3 === 'idk') put('Who taught it', P3, 'also', 'You are not sure. Ask your school', el);
    else if (a.p3 !== 'yes') yes('p3', 'Who taught it', P3, el, '-', '', 'Not a partnership program');
    else if (!a.p3same) need('Who taught it', P3, 'p3same', el);
    else if (start === null) need('Who taught it', P3, 'start', el);
    else { const lim = a.p3same === 'yes' ? SAME : OTHER; put('Who taught it', `They count only if you started by ${D(lim)}`, start <= lim ? 'ok' : 'no', `You started on ${D(start)}`, el); }

    // Language: the results must be less than 2 years old on the day you apply.
    const when = done === null ? now : Math.max(now, done), LR = a.kind ? `CLB ${level(a.kind)} or higher in all four skills, with results less than 2 years old when you apply` : 'CLB 5 or 7 in all four skills, depending on your program', gd = PG + 'get-documents.html#language';
    if (a.kind === 'flight') put('Language', 'No language test for flight school graduates', 'ok', 'Not needed', gd);
    else if (a.kind && a.kind !== 'lang') {
      if (!a.clb) need('Language', LR, 'clb', gd);
      else if (a.clb === 'none') put('Language', LR, 'todo', 'No test yet. Book one now', gd);
      else if (Number(a.clb) < level(a.kind)) put('Language', LR, 'todo', `CLB ${a.clb}${a.clb === '4' ? ' or lower' : ''}. Take the test again`, gd);
      else if (!a.tested) need('Language', LR, 'tested', gd);
      else { const end = add(day(a.tested), 24) - 1; put('Language', LR, end >= when ? 'ok' : 'todo', end >= when ? `Good until ${D(end)}` : `Your results are too old after ${D(end)}. Take the test again`, gd); }
    } else if (!a.kind) need('Language', LR, 'kind', gd);

    // Field of study.
    const fs = PG + 'eligibility/field-of-study.html', FR = 'Without a degree, the program must be in an accepted field of study';
    if (!a.kind || a.kind === 'lang') { if (!a.kind) need('Field of study', FR, 'kind', fs); }
    else if (degree(a.kind) || a.kind === 'flight') put('Field of study', degree(a.kind) ? 'No field of study rule for degrees' : 'No field of study rule for flight school', 'ok', KIND[a.kind], fs);
    else if (applied === null) need('Field of study', FR, 'applied', fs);
    else if (applied < FIELD) put('Field of study', 'Not needed if you applied for your study permit before 1 November 2024', 'ok', `You applied on ${D(applied)}`, fs);
    else if (!a.cip) need('Field of study', FR, 'cip', fs);
    else if (!fields) put('Field of study', FR, 'also', 'The list is still loading', fs);
    else put('Field of study', FR, fields[a.cip] ? 'ok' : 'no', fields[a.cip] ? `${dot(a.cip)} is on IRCC’s list` : `${dot(a.cip)} is not on IRCC’s list today. It can still count if it was on the list the day you applied for your study permit`, fs);

    // Dates. A study permit ends on its printed date or 90 days after the program ends, whichever is first.
    const last = done === null ? null : done + 180, permit = a.permit ? day(a.permit) : null, end = done === null || permit === null ? null : Math.min(permit, done + 90), ap = PG + 'apply.html', TL = 'Apply within 180 days of the day your school confirms that you finished';
    if (done === null) need('Time limit', TL, 'done', el); else put('Time limit', TL, now > last ? 'no' : 'ok', now > last ? `It ended on ${D(last)}` : `Last day: ${D(last)}`, el);
    const SP = 'Your study permit must be valid at some point in those 180 days';
    if (permit === null) need('Study permit', SP, 'permit', el);
    else if (done === null) need('Study permit', SP, 'done', el);
    else if (permit < done) put('Study permit', SP, 'also', `It ends on ${D(permit)}, before you finish. Extend it before that day`, el);
    else if (now > last) put('Study permit', SP, 'ok', `It ended on ${D(end)}`, el);
    else if (now <= end) put('Study permit', SP, 'ok', `It really ends on ${D(end)}${end < permit ? ', 90 days after you finish' : ''}`, el);
    else if (now <= end + 90) put('Study permit', 'After it ends you have 90 days to apply and restore your student status', 'todo', `It ended on ${D(end)}. Restore your status by ${D(end + 90)}`, ap);
    else put('Study permit', 'After 90 days you must leave Canada, and can apply only from outside', 'todo', `The 90 days ended on ${D(end + 90)}`, ap);

    // How long the permit can be.
    const len = m === null || !a.kind || m < 8 ? null : a.kind === 'mast' || m >= 24 ? 36 : m, pass = a.pass ? day(a.pass) : null, full = len === null ? null : add(when, len), cut = pass !== null && full !== null && pass < full;
    const missing = [...new Set(out.filter(c => c.st === 'ask').map(c => c.field))], no = out.filter(c => c.st === 'no'), todo = out.filter(c => c.st === 'todo'), also = out.filter(c => c.st === 'also');
    const dates = [];
    if (done !== null && now <= last) {
      const ends = end !== null && permit >= done;
      dates.push([done, now < done ? 'You finish' : 'You finished', 'Stop working when your school confirms it, unless you have already applied for a work permit.']);
      if (ends) dates.push([end, 'Your study permit really ends', `${end < permit ? 'This is 90 days after you finish. The later date printed on the permit no longer counts.' : 'This is the date printed on it.'} Apply before this day and you can work full-time while you wait.`]);
      if (ends && end + 90 < last) dates.push([end + 90, 'Last day to restore your student status', 'You pay two fees, and cannot work until the new permit comes.']);
      dates.push([last, 'Last day to apply for this permit', 'IRCC refuses applications after 180 days. After your status ends, you can apply only from outside Canada.']);
      if (a.tested && a.clb !== 'none') dates.push([add(day(a.tested), 24) - 1, 'Your language results get too old', 'You need new results if you apply after this day.']);
      if (pass !== null) dates.push([pass, 'Your passport ends', 'Your work permit cannot go past this day. You can extend it later with a new passport.']);
      dates.sort((x, y) => x[0] - y[0]);
    }
    return { checks: out, missing, no, todo, also, verdict: no.length ? 'no' : missing.length ? 'ask' : todo.length ? 'todo' : 'ok', len, full, pass, cut, dates, done, end, last, now };
  }
  const dot = c => `${c.slice(0, 2)}.${c.slice(2)}`;

  // Every field of study: { code: { t: name, x: other names, ok: categories } }.
  const programs = raw => Object.fromEntries(raw.split('\n').map(l => { const [c, t, x, ok] = l.split('|'); return [c, { c, t, x: x ? x.split(';') : [], ok }]; }));
  function findProgram(list, q) {
    const s = String(q || '').trim().toLowerCase(), code = s.replace(/[.\s]/g, ''); if (s.length < 2) return [];
    if (/^\d{2,6}$/.test(code)) return Object.values(list).filter(p => p.c.startsWith(code)).slice(0, 12);
    const words = s.split(/[^a-z0-9’'é]+/).filter(w => w.length > 1), out = []; if (!words.length) return [];
    for (const p of Object.values(list)) {
      const t = p.t.toLowerCase(), names = [t, ...p.x.map(x => x.toLowerCase())], exact = names.find(n => n === s), first = names.find(n => n.startsWith(s)), all = names.find(n => words.every(w => n.includes(w))); let pts = exact ? 100 : first ? 70 : all ? 50 : 0;
      if (!pts) continue; if ((exact || first || all) === t) pts += 8; if (/other$/.test(t)) pts -= 12; out.push({ ...p, pts, via: (exact || first || all) === t ? '' : p.x.find(x => x.toLowerCase() === (exact || first || all)) || '' });
    }
    return out.sort((x, y) => y.pts - x.pts || x.t.length - y.t.length).slice(0, 12);
  }

  // ---------- When papers run out ----------
  const PAPER = {
    test: { n: 'Language test', q: 'Date on your language test results', months: 24, rule: 'Must be less than 2 years old when you make your profile and when you apply. IRCC refuses PR applications with old results.', src: EE + 'documents/language-test.html' },
    eca: { n: 'Foreign diploma report (ECA)', q: 'Date your ECA report was issued', months: 60, rule: 'Accepted for 5 years.', src: EE + 'documents/education-assessment.html' },
    med: { n: 'Medical exam', q: 'Date of your immigration medical exam', months: 12, rule: 'Good for 12 months. It must be valid when you apply through Express Entry and when you become a permanent resident. If you live in Canada, an exam from the last 5 years may be used again.', src: EE + 'apply-permanent-residence.html' },
    police: { n: 'Police certificate, country where you live now', q: 'Date it was issued, for the country where you live now', months: 6, rule: 'At most 6 months old on the day you apply. You never need one for Canada. For other countries it must be newer than your last stay of 6 months or more.', src: EE + 'documents/police-certificates.html' },
    profile: { n: 'Express Entry profile', q: 'Day you submitted your Express Entry profile', months: 12, rule: 'It ends after 12 months without an invitation. Then you can make a new one.', src: EE + 'apply-permanent-residence.html' },
    ita: { n: 'Invitation to apply (Express Entry)', q: 'Date of your invitation to apply', days: 60, rule: 'You have 60 days to send the full application. If you do nothing, your profile leaves the pool.', src: EE + 'apply-permanent-residence.html' },
    nom: { n: 'Provincial nomination', q: 'End date on your nomination certificate', end: 1, rule: 'Send your PR application before the date printed on it.', src: S + 'immigrate-canada/provincial-nominees.html' },
    pass: { n: 'Passport', q: 'End date of your passport', end: 1, rule: 'IRCC says to renew it if it ends within 6 months of the day you apply. A work or study permit cannot go past it.', src: EE + 'documents.html' },
  };
  const blankPapers = () => ({ ...Object.fromEntries(Object.keys(PAPER).map(k => [k, ''])), plan: '' });
  // left = days until it runs out. onPlan says if it is still good on the day the person plans to apply.
  function papers(a, today) {
    const now = day(today), plan = a.plan ? day(a.plan) : null;
    return Object.entries(PAPER).filter(([k]) => a[k]).map(([k, p]) => {
      const d = day(a[k]), until = p.end ? d : p.days ? d + p.days : add(d, p.months) - (k === 'police' ? 0 : 1), left = until - now, by = k === 'pass' && plan !== null ? add(plan, 6) : plan;
      return { k, ...p, date: d, until, left, st: left < 0 ? 'no' : left <= 60 ? 'todo' : 'ok', future: !p.end && d > now, onPlan: plan === null || ['profile', 'ita'].includes(k) ? null : until >= by };
    }).sort((x, y) => x.until - y.until);
  }

  // ---------- Waiting times ----------
  const said = t => D(Math.floor(Date.parse(t + ' UTC') / 864e5)); // “December 7, 2026” as this site writes dates
  const W = () => typeof WAITS !== 'undefined' ? WAITS : require('./data-waits.js');
  const ym = s => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)) - 1;
  // For a PR application: people ahead and months left, for the month it was sent.
  function wait(key, year, month) {
    const p = W().pr[key], rows = p.rows.split(';'), last = ym(p.last), at = Number(year) * 12 + Number(month) - 1, i = rows.length - 1 - (last - at), base = { now: p.now, total: p.total, last: p.last, updated: W().updated };
    if (at > last) return { ...base, kind: 'new' }; if (i < 0) return { ...base, kind: 'old' };
    const [ahead, left] = rows[i].split(','); return { ...base, kind: left === 'm' ? 'past' : left === 'y' ? 'years' : left === '' ? 'none' : 'left', ahead: ahead === '' ? null : Number(ahead), left: /^\d+$/.test(left) ? Number(left) : null };
  }
  // For an application inside Canada: the usual number of days, counted from the day it was sent.
  function permitWait(key, sent, today) { const t = W().temp[key], n = parseInt(t, 10), d = day(sent), now = day(today); return { text: t, days: n, by: d + n, left: d + n - now, since: now - d, updated: W().permits }; }

  // ---------- Job duties ----------
  // { lead, groups: [{ name, list: [{ i, t }] }], notes, others }
  function duties(raw, code) {
    const l = raw.split('\n').find(x => x.startsWith(code + '|')); if (!l) return null;
    const [, lead, list, others] = l.split('|'), groups = [], notes = []; let g = null, i = 0;
    for (const x of list.split('^')) { if (x[0] === '#') { g = { name: x.slice(1), list: [] }; groups.push(g); } else if (x[0] === '~') notes.push(x.slice(1)); else { if (!g) { g = { name: '', list: [] }; groups.push(g); } g.list.push({ i: i++, t: x }); } }
    return { code, lead, groups: groups.filter(x => x.list.length), notes, others: others ? others.split(',') : [], n: i };
  }
  // IRCC asks for the actions in the description and most of the main duties. When a code covers several jobs, the best matching one counts.
  function match(d, ticks) {
    const on = new Set(ticks), l = d.groups.map(g => { const got = g.list.filter(x => on.has(x.i)).length, of = g.list.length; return { name: g.name, got, of, most: got * 2 > of }; });
    return l.sort((x, y) => y.most - x.most || (x.most ? y.got - x.got : y.got / y.of - x.got / x.of))[0];
  }
  // A letter with every point IRCC lists. Blanks stay in square brackets so nobody sends an invented fact.
  function letter(o, list) {
    const b = (v, t) => v ? v : `[${t}]`, now = o.current === 'yes', date = v => v ? D(day(v)) : '', pay = o.pay ? `$${Number(o.pay).toLocaleString('en-CA')} ${o.per === 'hour' ? 'an hour' : o.per === 'year' ? 'a year' : '[a year or an hour]'} before tax` : '[pay before tax, for a year or an hour]';
    return `[Company letterhead]\n\n[Date]\n\nTo Immigration, Refugees and Citizenship Canada\n\nThis letter confirms that [your full name, as in your passport] ${now ? 'has worked' : o.current === 'no' ? 'worked' : '[has worked or worked]'} for [company name] as ${b(o.title, 'job title')} from ${b(date(o.from), 'first day')} to ${now ? 'today' : b(date(o.to), 'last day')}.\n\nJob title: ${b(o.title, 'job title')}\nStatus: ${b({ perm: 'permanent', temp: 'temporary' }[o.status], 'permanent or temporary')}\nHours: ${b(o.hours, 'number')} hours a week\nPay: ${pay}\nBenefits: ${b(o.benefits, 'benefits, or none')}\nPlace of work: [address]\n\nMain duties:\n${list.length ? list.map(t => `- [In your own words: ${t[0].toLowerCase() + t.slice(1)}]`).join('\n') : '- [each main duty, in your own words]'}\n\nPlease contact me if you have questions.\n\n[Signature]\n[Name and title of your supervisor or the personnel officer]\n[Company address, phone number and email]`;
  }

  return { PQ, KIND, blankPgwp, asked, needField, pgwp, programs, findProgram, dot, PAPER, blankPapers, papers, wait, permitWait, waits: W, said, duties, match, letter, src: { S, PG, EE } };
})();
if (typeof module !== 'undefined') module.exports = HELP;
