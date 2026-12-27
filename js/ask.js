// Every question the site asks about a person: the words, the choices and when it is asked. Nothing has a default answer.
const ASK = (() => {
  const R = typeof RULES !== 'undefined' ? RULES : require('./data-rules.js');
  const T = typeof TOWNS !== 'undefined' ? TOWNS : require('./data-towns.js');
  const P = R.prov, ALL = Object.keys(P).sort((a, b) => P[a].name.localeCompare(P[b].name)), YN = [['yes', 'Yes'], ['no', 'No']];
  const blank = () => ({ permit: '', end: '', live: '', since: '', noc: '', teer: '', jobText: '', cert: '', working: '', start: '', hrs: '', town: '', support: '', anyPast: '', past: [], edu: '', studyProv: '', studyLen: '', studyEnd: '', studyPub: '', studyTown: '', test: '', clb: '', kind: '', r: '', w: '', l: '', s: '', fr: '', age: '', partner: '', relative: '', mb: '', move: '', offer: '', offerTown: '', offerFrom: '', wage: '', area: '', income: '', creds: '', sibling: '', spEdu: '', spLang: '', spCan: '' });
  const blankPast = () => ({ same: '', noc: '', teer: '', text: '', prov: '', from: '', to: '', hrs: '' });
  const provs = () => ALL.map(k => [k, P[k].name]), yesIn = () => ALL.map(k => [k, `Yes, in ${P[k].name}`]);
  const EDU = [['none', 'Less than high school'], ['hs', 'High school'], ['one', '1-year certificate'], ['two', '2-year diploma'], ['bach', 'Bachelor’s degree, or 3 years or more'], ['twoplus', 'Two or more, one of 3 years'], ['masters', 'Master’s or professional degree'], ['phd', 'PhD']];
  const PERMITS = [['pgwp', 'Post-graduation work permit'], ['lmia', 'For one employer, with an LMIA'], ['treaty', 'For one employer, without an LMIA (trade agreement, company transfer or Young Professionals)'], ['fmob', 'Francophone Mobility'], ['iec', 'Working holiday (International Experience Canada)'], ['spouse', 'Open permit as a spouse or partner'], ['cuaet', 'Open permit under a public policy, such as Ukraine'], ['vuln', 'Open permit for vulnerable workers'], ['open', 'Another open work permit'], ['study', 'Study permit'], ['none', 'I am outside Canada, or have no permit'], ['idk', 'I am not sure']];
  const CLB = [['0', 'Below CLB 4'], ['4', 'CLB 4'], ['5', 'CLB 5'], ['6', 'CLB 6'], ['7', 'CLB 7'], ['8', 'CLB 8'], ['9', 'CLB 9'], ['10', 'CLB 10 or higher']];
  const FR = [['0', 'I have no French test result'], ['4', 'NCLC 4'], ['5', 'NCLC 5'], ['6', 'NCLC 6'], ['7', 'NCLC 7'], ['8', 'NCLC 8'], ['9', 'NCLC 9'], ['10', 'NCLC 10 or higher']];
  const LENS = [['short', 'Under 1 year'], ['one', '1 year'], ['two', '2 years'], ['three', '3 years or more'], ['grad', 'Ontario College Graduate Certificate'], ['masters1', 'Master’s degree, under 2 years'], ['masters', 'Master’s degree, 2 years or more'], ['phd', 'PhD']];
  const studied = m => !!m.studyProv && m.studyProv !== 'no', works = m => m.working === 'yes', offered = m => !!m.offer && m.offer !== 'no', withNone = l => [...l, ['none', 'No, somewhere else']];
  // n: short name, s: section, q: question, t: kind of input, o: choices, when: asked only then, h: help.
  const F = {
    end: { n: 'the date your permit ends', s: 'permit', q: 'On what date does your permit end?', t: 'date', when: m => m.permit !== 'none', h: 'The date printed on the permit.' },
    permit: { n: 'your permit type', s: 'permit', q: 'Which permit do you have?', t: 'sel', o: () => PERMITS, h: 'If the permit names an employer, it is for one employer. Your employer can tell you if it had an LMIA.' },
    live: { n: 'where you live and work', s: 'place', q: 'Where do you live and work?', t: 'sel', o: () => [...provs(), ['XX', 'Outside Canada']] },
    since: { n: 'when you moved to New Brunswick', s: 'place', q: 'When did you start living in New Brunswick?', t: 'date', when: m => m.live === 'NB', h: 'New Brunswick counts how long you have lived there.' },
    job: { n: 'your job', s: 'job', q: 'What is your job?', t: 'job', h: 'The job you do now, or the one you want. Every program is checked for this job.' },
    cert: { n: 'if you hold a licence for the job', s: 'job', q: 'Do you hold a Canadian licence or trade certificate for this job?', t: 'sel', o: () => [['must', 'Yes, and the law requires it for this job'], ['yes', 'Yes, but the law does not require it'], ['no', 'No']], h: 'For example a nursing licence, or a certificate of qualification in a trade.' },
    working: { n: 'if you work in this job now', s: 'job', q: 'Are you working in this job now?', t: 'yn', o: () => YN },
    start: { n: 'when you started your job', s: 'job', q: 'When did you start with this employer?', t: 'date', when: works },
    hrs: { n: 'your weekly hours', s: 'job', q: 'How many hours do you work in a normal week?', t: 'num', min: 1, max: 80, step: 'any', when: works, h: 'Full-time means 30 hours or more. Half hours are fine, such as 37.5.' },
    town: { n: 'the community your job is in', s: 'job', q: m => m.live === 'AB' ? 'Is your job in one of these Alberta communities?' : 'Is your job in one of these places?', t: 'sel', o: m => withNone(T.places(m.live)), when: m => works(m) && T.places(m.live).length > 0, h: 'Some programs work only in named communities, and many of those want you to work there first.' },
    support: { n: 'if your employer will give you a permanent offer', s: 'job', q: 'Will your employer give you a permanent, full-time job offer for PR?', t: 'yn', o: () => [['yes', 'Yes'], ['no', 'No'], ['ask', 'I have not asked yet']], when: works },
    anyPast: { n: 'your earlier jobs', s: 'past', q: 'Have you had any other paid job in the last 10 years, in Canada or abroad?', t: 'yn', o: () => YN, h: 'Leave out work you did as a full-time student, self-employment and work without a permit. Most programs do not count it.' },
    past: { n: 'your earlier jobs', s: 'past', q: 'Your earlier jobs, with every box filled in', t: 'past', when: m => m.anyPast === 'yes' },
    edu: { n: 'your education', s: 'school', q: 'What is the highest education you have finished?', t: 'sel', o: () => EDU, h: 'If it is from outside Canada, you will need a credential assessment (ECA).' },
    studyProv: { n: 'where you studied', s: 'school', q: 'Did you study in Canada after high school?', t: 'sel', o: () => [['no', 'No'], ...yesIn().filter(x => x[0] !== 'NU')] },
    studyLen: { n: 'how long you studied', s: 'school', q: 'How long was that program?', t: 'sel', o: m => LENS.filter(x => x[0] !== 'grad' || m.studyProv === 'ON'), when: studied },
    studyEnd: { n: 'when you finished school', s: 'school', q: 'When did you finish it, or when will you?', t: 'date', when: studied },
    studyTown: { n: 'the community your school is in', s: 'school', q: 'Was the school in one of these places?', t: 'sel', o: m => withNone(T.places(m.studyProv)), when: m => studied(m) && T.places(m.studyProv).length > 0, h: 'Graduates of a school in the community itself can sometimes skip the year of work.' },
    studyPub: { n: 'if your school was public', s: 'school', q: 'Was it a public school?', t: 'yn', o: () => YN, when: m => studied(m) && (['AB', 'BC', 'PE'].includes(m.studyProv) || (!!m.studyTown && m.studyTown !== 'none')) },
    test: { n: 'your language test', s: 'lang', q: 'Have you taken an approved language test in the last 2 years?', t: 'yn', o: () => YN, h: 'IELTS General Training, CELPIP General, PTE Core, TEF Canada or TCF Canada.' },
    clb: { n: 'your English level', s: 'lang', q: 'What is your lowest English level of the four skills?', t: 'sel', o: () => CLB, when: m => m.test === 'yes', h: 'Not sure? <a href="#learn-levels">See which test scores match each level</a>.' },
    fr: { n: 'your French level', s: 'lang', q: 'What is your lowest French level of the four skills?', t: 'sel', o: () => FR },
    age: { n: 'your age', s: 'you', q: 'How old are you?', t: 'num', min: 16, max: 75, whole: 1 },
    partner: { n: 'if you have a partner', s: 'you', q: 'Do you have a spouse or partner?', t: 'sel', o: () => [['none', 'No'], ['cit', 'Yes, a citizen or permanent resident'], ['yes', 'Yes, coming with me'], ['not', 'Yes, but not coming to Canada']] },
    relative: { n: 'if you have a relative in Canada', s: 'you', q: 'Does a close relative who is a citizen or permanent resident live in Canada?', t: 'sel', o: () => [['no', 'No'], ...yesIn()], when: m => !(works(m) && m.permit !== 'none' && !['MB', 'XX', ''].includes(m.live)) },
    mb: { n: 'if someone in Manitoba would support you', s: 'you', q: 'Would a friend or distant relative who lives in Manitoba support your application?', t: 'yn', o: () => YN, when: m => F.relative.when(m) && !!m.relative && m.relative !== 'MB' && m.studyProv !== 'MB', h: 'Manitoba has a stream for people with a tie there. The person must be a citizen or permanent resident who has lived there for a year.' },
    move: { n: 'if you would move', s: 'move', q: 'Would you move to another province for PR?', t: 'yn', o: () => YN, when: m => m.live !== 'XX' },
    offer: { n: 'if you have a job offer', s: 'move', q: 'Do you have a written job offer from another employer?', t: 'sel', o: () => [['no', 'No'], ...yesIn()] },
    offerTown: { n: 'the community of your job offer', s: 'move', q: 'Is that job in one of these places?', t: 'sel', o: m => withNone(T.places(m.offer)), when: m => offered(m) && T.places(m.offer).length > 0 },
    offerFrom: { n: 'when you could start the new job', s: 'move', q: 'When could you start that job?', t: 'date', when: offered },
  };
  // Only the score calculator asks for these.
  const tested = m => m.test === 'yes' && !!m.kind, score = q => ({ q, t: 'num', min: 0, max: 90, step: 'any', when: tested }), couple = m => m.partner === 'yes';
  const FX = {
    kind: { q: 'Which English test did you take?', t: 'sel', o: () => [['clb', 'I know my four CLB levels'], ['celpip', 'CELPIP General'], ['ielts', 'IELTS General Training'], ['pte', 'PTE Core']], when: m => m.test === 'yes' },
    r: score('Reading score'), w: score('Writing score'), l: score('Listening score'), s: score('Speaking score'),
    creds: { q: 'How many Canadian credentials do you have?', t: 'sel', o: () => [['1', 'One'], ['2', 'Two or more']], when: studied },
    wage: { q: 'Hourly wage ($)', t: 'num', min: 0, max: 500, step: 'any' }, area: { q: 'Where is the job?', t: 'sel', o: () => [['core', 'Toronto, Metro Vancouver, Calgary, Edmonton or Winnipeg'], ['near', 'Rest of the GTA, or the Fraser Valley'], ['other', 'Another city, town or rural area'], ['north', 'Northern Ontario']] },
    income: { q: 'Canadian income last year ($)', t: 'num', min: 0, max: 2000000, step: 'any', when: m => m.live === 'ON' || m.offer === 'ON', h: 'From your tax notice. Ontario uses it.' },
    sibling: { n: 'if a brother or sister lives in Canada', q: 'Is a brother or sister in Canada a citizen or permanent resident?', t: 'yn', o: () => YN }, relative: { ...F.relative, when: m => !F.relative.when(m) },
    spEdu: { q: 'Your partner’s education', t: 'sel', o: () => EDU, when: couple }, spLang: { q: 'Your partner’s language level, lowest of four', t: 'num', min: 0, max: 12, whole: 1, when: couple }, spCan: { q: 'Your partner’s years of skilled work in Canada', t: 'num', min: 0, max: 40, when: couple },
  };
  const SECT = [['permit', 'Your permit'], ['place', 'Where you live'], ['job', 'Your job'], ['past', 'Earlier jobs'], ['school', 'School'], ['lang', 'Language'], ['you', 'You and your family'], ['move', 'Moving and job offers']];
  const asked = (me, s) => Object.keys(F).filter(k => (!s || F[k].s === s) && (!F[k].when || F[k].when(me)));
  const okPast = p => !!p.same && !!p.prov && !!p.from && !!p.to && p.hrs !== '' && (p.same === 'yes' || !!p.noc || p.teer !== '');
  const has = (me, k) => k === 'job' ? !!me.noc || me.teer !== '' : k === 'past' ? me.past.length > 0 && me.past.every(okPast) : me[k] !== '' && me[k] !== undefined;
  const count = (me, s) => { const a = asked(me, s); return [a.filter(k => has(me, k)).length, a.length]; };
  const name = k => k === 'noc' ? 'your exact job' : (F[k] || FX[k]).n;
  const text = (me, k) => k === 'noc' ? 'Your exact job' : typeof F[k].q === 'function' ? F[k].q(me) : F[k].q;
  // Stores one answer and clears answers that no longer apply, so nothing is left behind from an earlier choice.
  function set(me, k, v, row) {
    if (row !== undefined) { const p = me.past[row]; p[k] = v; if (k === 'teer') { p.noc = ''; p.text = ''; } if (k === 'same' && v === 'yes') Object.assign(p, { noc: '', teer: '', text: '' }); return; }
    me[k] = v;
    if (k === 'teer') { me.noc = ''; me.jobText = ''; } if (k === 'live') Object.assign(me, { town: '', since: '' }); if (k === 'offer') Object.assign(me, { offerTown: '', offerFrom: '' });
    if (k === 'studyProv') Object.assign(me, { studyTown: '' }, v === 'no' ? { studyLen: '', studyEnd: '', studyPub: '', creds: '' } : {}, me.studyLen === 'grad' && v !== 'ON' ? { studyLen: '' } : {});
    if (k === 'anyPast') me.past = v === 'yes' ? (me.past.length ? me.past : [blankPast()]) : []; if (k === 'test' && v === 'no') Object.assign(me, { clb: '', kind: '', r: '', w: '', l: '', s: '' });
    for (const x of Object.keys(F)) if (F[x].when && x !== 'past' && !F[x].when(me) && me[x] !== '' && !(x === 'relative')) me[x] = '';
  }
  // Score ranges of each English test: lowest, highest, step.
  const TESTS = { clb: [0, 12, 1, 'a CLB level'], celpip: [0, 12, 1, 'a CELPIP score'], ielts: [0, 9, .5, 'an IELTS score'], pte: [10, 90, 1, 'a PTE Core score'] };
  const REAL = 'This is not a full, real date. Check the day, month and year.';
  // What is wrong with an answer that cannot be true. Such an answer is not used.
  function wrong(me, k, v, today, row) {
    if (v === '') return ''; const f = row === undefined ? F[k] || FX[k] || {} : k === 'hrs' ? F.hrs : ['from', 'to'].includes(k) ? { t: 'date' } : {}, p = row === undefined ? null : me.past[row];
    if (f.t === 'num') {
      const n = Number(v), T = row === undefined && ['r', 'w', 'l', 's'].includes(k) && TESTS[me.kind];
      if (T) return !(n >= T[0] && n <= T[1]) || n / T[2] % 1 ? `Enter ${T[3]} from ${T[0]} to ${T[1]}${T[2] < 1 ? ', in steps of 0.5' : ''}.` : '';
      return !(n >= f.min && n <= f.max) ? `Enter a number from ${f.min} to ${f.max}.` : f.whole && n % 1 ? 'Enter a whole number.' : '';
    }
    if (f.t !== 'date') return '';
    if (!/^\d{4}-\d\d-\d\d$/.test(v) || v < '1950-01-01' || v > '2099-12-31' || new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) !== v) return REAL; if (['start', 'since', 'from'].includes(k) && v > today) return 'This date is in the future.';
    // No permit runs for 10 years and no school plan is that long, so a year like 2072 is a typing mistake.
    if (['end', 'studyEnd', 'offerFrom'].includes(k) && Number(v.slice(0, 4)) - Number(today.slice(0, 4)) > 10) return 'This is more than 10 years away. Check the year.'; if (k === 'end' && v < '2015-01-01') return 'This is many years ago. Check the year.';
    return p && ((k === 'to' && p.from && v < p.from) || (k === 'from' && p.to && p.to < v)) ? 'The last day is before the first day.' : '';
  }
  return { REAL, F, FX, SECT, EDU, PERMITS, LENS, blank, blankPast, asked, has, count, name, text, set, wrong, studied, works };
})();
if (typeof module !== 'undefined') module.exports = ASK;
