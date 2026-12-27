// Scores and rankings. Program rules are in check.js. No page code here, so it can be tested in Node.
const CALC = (() => {
  const R = typeof RULES !== 'undefined' ? RULES : require('./data-rules.js');
  const D = typeof IRCC !== 'undefined' ? IRCC : require('./data-ircc.js').IRCC;

  const pick = (table, v) => { for (const [min, pts] of table) if (v >= min) return pts; return 0; };
  const cap = (v, max) => Math.min(v, max);
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

  // Lowest test score for each CLB level, in the order reading, writing, listening, speaking.
  const TESTS = {
    ielts: { 10: [8, 7.5, 8.5, 7.5], 9: [7, 7, 8, 7], 8: [6.5, 6.5, 7.5, 6.5], 7: [6, 6, 6, 6], 6: [5, 5.5, 5.5, 5.5], 5: [4, 5, 5, 5], 4: [3.5, 4, 4.5, 4] },
    pte: { 10: [88, 90, 89, 89], 9: [78, 88, 82, 84], 8: [69, 79, 71, 76], 7: [60, 69, 60, 68], 6: [51, 60, 50, 59], 5: [42, 51, 39, 51], 4: [33, 41, 28, 42] },
  };
  function toClb(test, ability, score) {
    const s = Number(score) || 0;
    if (!TESTS[test]) return Math.max(0, Math.min(12, Math.floor(s)));
    for (let lvl = 10; lvl >= 4; lvl--) if (s >= TESTS[test][lvl][ability]) return lvl;
    return 0;
  }

  // An empty record. Nothing is filled in for the person: blanks score 0 and the pages say what is missing.
  const DEFAULT = {
    age: '', partner: 'no', fam: 1, edu: 'none', studyProv: '', studyLen: '0', pub: false, grad: '', creds: '1',
    permit: 'none', live: '', noc: '', teer: '', canMonths: 0, forYears: 0,
    offer: '', jobMonths: 0, wage: 0, income: 0, area: '', cert: false,
    test: 'clb', r: 0, w: 0, l: 0, s: 0, fr: 0, sibling: false, relative: '', friendMb: false, spEdu: 'none', spLang: 0, spCan: 0,
  };
  const ATL = ['NB', 'NS', 'PE', 'NL'];
  const eduRank = { none: 0, hs: 1, one: 2, two: 3, bach: 4, twoplus: 5, masters: 6, phd: 7 };

  // Occupation groups that programs treat differently.
  const is = {
    health: n => n[0] === '3',
    care: n => n === '42202',
    tech: n => /^(20012|2122\d|2123\d|2131[01]|2222\d|22310)$/.test(n),
    build: n => /^(70010|7201[0-4]|72021|7210[2-6]|7220[01]|7230[0-2]|7231[01]|7232[01]|7240[0-2]|72406|7250[01]|7310[0-2]|7311[0-3]|73200|73400|73402|75110)$/.test(n), // clearly building work, not every trade
    farm: n => /^(8[0245]\d{3}|94140|94141|95106)$/.test(n),
    food: n => /^(6003[01]|6202[0124]|62200|6320[02]|6430[01]|64314|65200|65201|65210)$/.test(n),
    retail: n => /^(60020|62010|62101|64100|65100|65101|65102)$/.test(n),
    truck: n => /^7330\d$/.test(n),
    air: n => /^(72404|72600)$/.test(n),
    doctor: n => /^3110[012]$/.test(n),
    trade: n => /^(72[0-5]\d{2}|7[3]\d{3}|82\d{3}|83\d{3}|92\d{3}|93[013-9]\d{2}|6320\d|62200)$/.test(n),
  };

  const L = t => t.split(' ');
  const JOBS = {
    // Alberta: not accepted under Alberta Opportunity, and under Rural Renewal. Codes that are only partly excluded are left out.
    abNo: L('00010 40021 40030 40041 41100 41220 41221 51111 51122 43100 43109 53121 53122 53124 53200 63101 44100 44101 64321 55109 65109 65211 65229 65329 75200 85101 85102 85104 85110 85121'),
    abRuralNo: L('00010 41100 51111 51122 53121 53122 53124 53200 44100 44101 64321 55109 65229 85101'),
    abHealth: L('31100 31101 31102 31200 31202 31203 31301 31302 31303 32101 41300'),
    abTour: L('54100 60030 60031 62020 62200 63200 64300 64301 64314 64320 64322 65200 65201 65210 65310 65311 65312 65320'),
    // British Columbia: never eligible, eligible at a health authority, and the priority lists used in draws.
    bcNo: L('12100 12101 12200 13100 13110 13111 13112 62010 62020 63101 41302 42204'),
    bcCare: L('30010 31100 31101 31102 31110 31112 31120 31121 31200 31201 31202 31203 31204 31209 31300 31301 31302 31303 32101 32102 32103 32111 32112 32120 32121 32122 32123 32200 33101 33102 41300'),
    bcVet: L('31103 32104'), bcBuild: L('72106 72200 72201 72300 72301 72310 72400 72401 72402'),
    // Saskatchewan pathways, restricted job offers (12 August 2026) and the no-offer exclusion list (1 May 2024).
    skHealth: L('21100 30010 31100 31101 31102 31103 31110 31111 31112 31120 31121 31200 31201 31202 31203 31204 31209 31300 31301 31302 31303 32100 32101 32102 32103 32104 32109 32110 32111 32112 32120 32121 32122 32123 32124 32129 32200 32201 32209 33100 33101 33102 33103 33109 41300 41301 42201 44101'),
    skFarm: L('14401 75101 84120 85100 85101 85103 94140 94141 94143 94204 95106'),
    skTech: L('20012 21100 21101 21102 21109 21110 21112 21211 21220 21221 21222 21223 21230 21231 21232 21233 21234 21310 21311 21320 21322 21330 21331 21332 22100 22101 22110 22214 22220 22221 22222 22301'),
    skOfferNo: L('41302 42204 63210 63211'), skOfferLimit: L('10022 11202 12200 32200 32201 32209 41402 43200 43202'),
    skPoolNo: L('00010 00011 00014 10019 11100 11103 12104 12201 12203 13200 14103 21100 21102 21103 21109 21111 21201 21202 21332 21390 30010 31100 31101 31102 31110 31111 31112 31120 31121 31202 31204 31209 31300 31301 31302 31303 32100 32101 32103 32109 32110 32111 32200 32201 32209 40010 40011 40012 40019 40021 40040 40041 40042 41100 41101 41201 41220 41221 41301 41302 41310 41311 41407 42100 42101 42102 42200 42201 42204 43200 43201 43202 43203 43204 44200 50010 50011 50012 51100 51101 51102 51110 51111 51112 51113 51114 51120 51121 51122 52100 52110 52111 52112 52113 52114 52119 52120 52121 53100 53110 53111 53120 53121 53122 53123 53124 53125 53200 53201 53202 54100 55109 62010 62020 62023 62201 63100 63101 63210 63211 63220 64100 72022 72102 72204 72205 72302 72405 72406 72420 72600 72602 72603 72604 73202 73300 73301 73310 73400 73402 80022 83101 83120 83121 92013 92015 92020 92021 92022 92024 92101 93102'),
    nsBuild: L('70010 70011 72011 72014 72020 72102 72106 72200 72201 72310 72320 72401 72402 72500 73100 73102 73110 73200 73400 75101 75110 75119'),
    ntTrades: L('72310 72200 72300 72302 72401 72410 72106 72400 72404 72600 62200'),
  };
  const inList = (k, n) => JOBS[k].includes(n);
  // Atlantic program. PEI endorses only health care, construction and manufacturing. The others accept more jobs but choose some first:
  // New Brunswick by time worked there and health, education and construction; Nova Scotia health care and trades; Newfoundland health care and rural jobs.
  const building = n => is.build(n) || JOBS.nsBuild.includes(n), healthJob = n => is.health(n) || n === '44101';
  const aipNo = (k, n) => (k === 'NB' && ['14400', '60030', '62020', '94142'].includes(n)) || (k === 'NS' && n === '62020') || (k === 'PE' && !!n && !(healthJob(n) || building(n) || (is.trade(n) && !is.truck(n) && n[0] === '7') || (n[0] === '9' && !/^921/.test(n))));
  const nsFirst = n => is.health(n) || (is.trade(n) && !is.truck(n) && n[0] !== '6') || JOBS.nsBuild.includes(n);
  const aipSel = (k, n, months) => !n ? 2 : k === 'NB' ? (months >= 12 || healthJob(n) || building(n) || /^(4002[01]|412\d\d|4220[23]|43100)$/.test(n) ? 2 : 3) : k === 'NS' ? (nsFirst(n) ? 1 : months > 0 ? 2 : 3) : k === 'NL' ? (healthJob(n) ? 1 : n[0] === '6' ? 3 : 2) : 2;
  const aipWhy = { NB: 'New Brunswick chooses first by how long you have worked there, and health care, education and construction jobs. It is not approving new employers in 2026.', NS: 'Nova Scotia chooses health care and skilled trades first.', PE: 'PEI accepts only health care, construction and manufacturing jobs.', NL: 'Newfoundland and Labrador chooses health care and rural jobs first, and your permit needs 4 months left.' };

  // New Brunswick, notice of 3 February 2026: these jobs are refused in hotels and restaurants, or everywhere.
  const NB_FOOD = '60030 62020 62021 62024 62200 63200 63202 64300 64301 64314 65200 65201 65310'.split(' ');
  const NB_NEVER = '14400 60020 62010 62101 63201 64100 64409 65100 65101 65102 65202 94142'.split(' ');

  function derive(p) {
    p = { ...DEFAULT, ...p };
    const noc = String(p.noc || '').trim();
    const valid = /^\d{5}$/.test(noc);
    const teer = valid ? Number(noc[1]) : p.teer !== undefined && p.teer !== '' ? Number(p.teer) : 9; // 9: no job entered, so it earns nothing
    const en = [p.r, p.w, p.l, p.s].map((v, i) => toClb(p.test, i, v));
    const minEn = Math.min(...en), fr = Number(p.fr) || 0;
    const canMonths = Math.max(0, Number(p.canMonths) || 0), forYears = Math.max(0, Number(p.forYears) || 0);
    const jobMonths = p.offer ? Math.max(0, Number(p.jobMonths) || 0) : 0;
    const canYears = Math.floor(canMonths / 12);
    // jobMonths: time in the present job, wherever it is. there: the part of it worked in the province of the job offer.
    // worked(k): months worked in one province. Without a full work history, only work in the province where the person lives is known.
    const there = p.there === undefined ? jobMonths : Math.max(0, Number(p.there) || 0), worked = k => p.at ? p.at[k] || 0 : p.live === k ? canMonths : 0;
    return {
      ...p, there, worked, noc: valid ? noc : '', valid, teer, en, minEn, fr, best: Math.max(minEn, fr), canMonths, canYears, forYears, jobMonths,
      age: Number(p.age) || 0, wage: Number(p.wage) || 0, income: Number(p.income) || 0, len: p.studyLen === 'm' ? 3 : Number(p.studyLen) || 0,
      gradYears: Number(p.grad) || 9, edu: p.edu, er: eduRank[p.edu] || 0,
      spouse: p.partner === 'yes', skilledMonths: canMonths + forYears * 12, skilledYears: Math.floor(canMonths / 12 + forYears),
      high: valid ? R.high.findIndex(l => l.includes(noc)) : -1,
    };
  }

  // Express Entry points, criteria in force since 3 November 2026.
  function crs(p) {
    const d = derive(p), S = d.spouse, ageI = S ? 0 : 1;
    const AGE = { 18: [90, 99], 19: [95, 105], 30: [95, 105], 31: [90, 99], 32: [85, 94], 33: [80, 88], 34: [75, 83], 35: [70, 77], 36: [65, 72], 37: [60, 66], 38: [55, 61], 39: [50, 55], 40: [45, 50], 41: [35, 39], 42: [25, 28], 43: [15, 17], 44: [5, 6] };
    const age = d.age >= 20 && d.age <= 29 ? [100, 110][ageI] : (AGE[d.age] || [0, 0])[ageI];
    const edu = { none: [0, 0], hs: [28, 30], one: [84, 90], two: [91, 98], bach: [112, 120], twoplus: [119, 128], masters: [126, 135], phd: [140, 150] }[d.edu || 'none'][ageI];
    const l1 = c => pick([[10, [32, 34]], [9, [29, 31]], [8, [22, 23]], [7, [16, 17]], [6, [8, 9]], [4, [6, 6]], [0, [0, 0]]], c)[ageI];
    const l2 = c => pick([[9, 6], [7, 3], [5, 1]], c);
    const fr = [d.fr, d.fr, d.fr, d.fr], tot = (a, f) => a.reduce((x, c) => x + f(c), 0);
    const sec = a => cap(tot(a, l2), S ? 22 : 24);
    const enFirst = tot(d.en, l1) + sec(fr) >= tot(fr, l1) + sec(d.en);
    const first = enFirst ? d.en : fr, second = enFirst ? fr : d.en, low = Math.min(...first);
    const cy = Math.min(d.canYears, 5);
    const work = [[0, 0], [35, 40], [46, 53], [56, 64], [63, 72], [70, 80]][cy][ageI];
    const hiWork = d.canYears >= 1 && d.high >= 0 ? [70, 40, 20][d.high] : 0;
    const hiOffer = d.offer && d.high >= 0 ? [100, 70, 50][d.high] : 0;
    const labour = Math.max(work + hiWork, hiOffer);
    const core = { age, education: edu, 'first language': tot(first, l1), 'second language': sec(second), 'Canadian work and wage level': labour };
    let sp = 0;
    if (S) {
      const sl = pick([[9, 5], [7, 3], [5, 1]], Number(d.spLang) || 0) * 4;
      sp = { none: 0, hs: 2, one: 6, two: 7, bach: 8, twoplus: 9, masters: 10, phd: 10 }[d.spEdu || 'none'] + sl + [0, 5, 7, 8, 9, 10][Math.min(5, Number(d.spCan) || 0)];
    }
    const ps = d.er >= 2, hiEd = d.er >= 5;
    const langStep = low >= 9 ? 2 : low >= 7 ? 1 : 0, workStep = cy >= 2 ? 2 : cy;
    const pair = (big, step) => step ? (big ? 25 : 13) * (step === 2 ? (big ? 2 : 25 / 13) : 1) : 0;
    const eduT = ps ? cap(pair(hiEd, langStep) + pair(hiEd, workStep), 50) : 0;
    const forT = d.forYears >= 1 ? cap(pair(d.forYears >= 3, langStep) + pair(d.forYears >= 3, workStep), 50) : 0;
    const certT = d.cert && is.trade(d.noc) ? (low >= 7 ? 50 : low >= 5 ? 25 : 0) : 0;
    const transfer = cap(Math.round(eduT + forT + certT), 100);
    const french = d.fr >= 7 ? (d.minEn >= 5 ? 50 : 25) : 0;
    const study = d.studyProv ? (d.len >= 3 ? 30 : d.len >= 1 ? 15 : 0) : 0;
    const extra = { 'Brother or sister in Canada': d.sibling ? 15 : 0, 'French ability': french, 'Canadian education': study };
    const nom = p.nominated ? 600 : 0;
    const total = sum(core) + sp + transfer + cap(sum(extra) + nom, 600);
    return { total, core, coreTotal: sum(core), spouse: sp, transfer, eduT, forT, certT, extra, nom, firstIsFrench: !enFirst, low };
  }

  // Federal Skilled Worker selection grid, pass mark 67 of 100.
  function fsw(p) {
    const d = derive(p);
    const l = (a) => a.reduce((x, c) => x + pick([[9, 6], [8, 5], [7, 4]], c), 0);
    const fr = [d.fr, d.fr, d.fr, d.fr], enFirst = l(d.en) >= l(fr);
    const language = Math.max(l(d.en), l(fr)) + ((enFirst ? d.fr : d.minEn) >= 5 ? 4 : 0);
    const education = { none: 0, hs: 5, one: 15, two: 19, bach: 21, twoplus: 22, masters: 23, phd: 25 }[d.edu || 'none'];
    const experience = pick([[6, 15], [4, 13], [2, 11], [1, 9]], d.skilledYears);
    const age = d.age < 18 ? 0 : d.age <= 35 ? 12 : Math.max(0, 47 - d.age);
    const job = d.offer && d.teer <= 3 ? 10 : 0;
    const adapt = cap((d.spouse && Number(d.spLang) >= 4 ? 5 : 0) + (d.spouse && Number(d.spCan) >= 1 ? 5 : 0) + (d.studyProv && d.len >= 2 ? 5 : 0) + (d.canYears >= 1 ? 10 : 0) + (job ? 5 : 0) + (d.sibling || d.relative ? 5 : 0), 10);
    const parts = { language, education, experience, age, 'job offer': job, adaptability: adapt };
    return { total: sum(parts), parts, max: 100, pass: 67 };
  }

  const EXTRA = 600, CRS_MAX = 570 + 100 + EXTRA; // core factors, skill combinations, extra points
  // What each official grid counts that this calculator leaves out or simplifies. Shown beside every score.
  const UNASKED = {
    CRS: [],
    FSW: ['Your partner’s study in Canada, and a relative who lives here with your partner, are not counted'],
    ON: [],
    BC: ['BC counts only work related to the job. We count all your skilled work, so your real score can be lower'],
    AB: ['A job offer in police work, tourism or an endorsed rural community adds 6 points. We do not ask about it'],
    SK: ['Saskatchewan counts only work related to your job or training. We count all your skilled work, so your real score can be lower'],
    MB: ['An invitation under a Strategic Initiative adds 500 points. We do not ask about it', 'Manitoba takes away 100 points if your partner worked in another province, and 100 if your partner studied there. We do not ask about that'],
    NT: ['Education that matches your job can add up to 20 points. We do not ask about it'],
  };
  // Manitoba's first check for people outside the province: 60 of 100 points. https://immigratemanitoba.com/mpnp/skilled-worker/swo/eligibility/
  function mbOver(p) {
    const d = derive(p), y = Math.floor((p.work5 === undefined ? d.canMonths + d.forYears * 12 : p.work5) / 12), at = c => pick([[8, 20], [7, 18], [6, 16], [5, 14], [4, 12]], c);
    const parts = {
      language: at(d.best) + (Math.min(d.minEn, d.fr) >= 5 ? 5 : 0), age: d.age >= 21 && d.age <= 45 ? 10 : { 18: 4, 19: 6, 20: 8, 46: 8, 47: 6, 48: 4, 49: 2 }[d.age] || 0, work: [0, 8, 10, 12, 15][Math.min(4, y)],
      education: Math.max({ none: 0, hs: 0, one: 14, two: 20, bach: 20, twoplus: 20, masters: 25, phd: 25 }[d.edu], d.cert && is.trade(d.noc) ? 14 : 0),
      'Manitoba connection': Math.max(d.relative === 'MB' ? 20 : 0, d.worked('MB') >= 6 ? 12 : 0, d.studyProv === 'MB' ? (d.len >= 2 ? 12 : d.len >= 1 ? 10 : 0) : 0, d.friendMb ? 10 : 0),
    };
    return { total: sum(parts), parts, max: 100, pass: 60 };
  }
  // The same person with a new job offer in province k. Months worked somewhere else never count as months there.
  const asIf = (p, k) => p.offer === k ? p : { ...p, offer: k, there: 0 };
  const grids = {
    ON(p) {
      const d = derive(p), here = d.offer === 'ON', n = d.noc[0];
      const inOnt = d.live === 'ON' ? Math.max(d.worked('ON'), p.at ? 0 : d.jobMonths) : 0; // only for people who work in Ontario now
      const parts = {
        'job level': d.teer <= 1 ? 9 : d.teer <= 3 ? 6 : 0,
        'job type': { 3: 10, 7: 8, 2: 6, 0: 4, 1: 4, 4: 4, 8: 4, 9: 4, 5: 2, 6: 2 }[n] || 0,
        wage: pick([[40, 15], [35, 12], [30, 10], [25, 8], [20, 5]], d.wage),
        'time in job': here && d.there >= 6 ? (d.there > 24 ? 18 : d.there > 12 ? 15 : 12) : (inOnt > 24 ? 12 : inOnt > 12 ? 9 : inOnt >= 6 ? 6 : 0),
        earnings: pick([[80000, 10], [70000, 8], [50000, 6], [30000, 4]], d.income),
        permit: d.permit === 'study' ? 5 : d.permit === 'none' ? 0 : 10,
        education: { none: 0, hs: 0, one: 5, two: 5, bach: 6, twoplus: 6, masters: 8, phd: 10 }[d.edu],
        'Canadian credentials': d.studyProv ? (Number(d.creds) >= 2 ? 10 : 5) : 0,
        language: pick([[9, 15], [8, 12], [7, 8], [6, 4]], d.best),
        'official languages': d.minEn >= 6 && d.fr >= 6 ? 10 : d.best >= 6 ? 5 : 0,
        location: { core: 0, near: 5, other: 10, north: 15 }[d.area] || 0,
      };
      const health = is.health(d.noc), low = d.teer === 4 || d.teer === 5, french = d.fr >= 7;
      let cut = low ? 0 : 97, label = low ? 'no general draw for TEER 4–5 yet' : 'general draw, 1 Dec 2026';
      if (health) { cut = low ? 83 : 89; label = 'health care draw, 1 Dec 2026'; }
      if (french) { const f = low ? 75 : 92; if (!cut || f < cut) { cut = f; label = 'French-speaking draw, 1 Dec 2026'; } }
      return { total: sum(parts), parts, max: 132, cut, label };
    },
    BC(p) {
      const d = derive(p), here = d.offer === 'BC', y = d.skilledYears;
      const parts = {
        experience: cap(pick([[5, 20], [4, 16], [3, 12], [2, 8], [1, 4], [0, 1]], y) + (d.canYears >= 1 ? 10 : 0) + (here && d.there > 0 ? 10 : 0), 40),
        education: cap({ none: 0, hs: 0, one: 5, two: 5, bach: 15, twoplus: 15, masters: 22, phd: 27 }[d.edu] + (d.studyProv === 'BC' ? 8 : d.studyProv ? 6 : 0) + (d.cert ? 5 : 0), 40),
        language: cap(pick([[9, 30], [8, 25], [7, 20], [6, 15], [5, 10], [4, 5]], d.best) + (d.minEn >= 4 && d.fr >= 4 ? 10 : 0), 40),
        wage: Math.max(0, Math.min(55, Math.floor(d.wage) - 15)),
        location: !d.area || d.area === 'core' ? 0 : cap((d.area === 'near' ? 5 : 15) + (d.studyProv === 'BC' && d.pub ? 10 : 0), 25),
      };
      let cut = 123, label = 'Innovate draw, 10 Dec 2026';
      if (inList('bcCare', d.noc)) { cut = 72; label = 'health care draw, 17 Dec 2026'; }
      else if (inList('bcVet', d.noc)) { cut = 85; label = 'veterinary draw, 17 Dec 2026'; }
      else if (is.care(d.noc)) { cut = 87; label = 'childcare draw, 17 Dec 2026'; }
      else if (inList('bcBuild', d.noc)) { cut = 87; label = 'construction draw, 17 Dec 2026'; }
      const wageRoute = d.wage >= 47 && d.teer <= 3;
      return { total: sum(parts), parts, max: 200, cut, label, wageRoute };
    },
    AB(p) {
      const d = derive(p), here = d.offer === 'AB', tot = d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0);
      const parts = {
        education: Math.max({ none: 0, hs: 0, one: 4, two: 4, bach: 7, twoplus: 7, masters: 10, phd: 12 }[d.edu], d.cert && is.trade(d.noc) ? 7 : 0),
        'studied in Canada': d.studyProv === 'AB' ? 10 : d.studyProv ? 6 : 0,
        language: Math.max(pick([[6, 10], [5, 8], [4, 5]], d.minEn), pick([[6, 8], [5, 5], [4, 3]], d.fr)) + (d.minEn >= 4 && d.fr >= 4 ? 3 : 0),
        experience: tot >= 12 ? 11 : tot >= 6 ? 7 : tot > 0 ? 3 : 0,
        'Canadian experience': here && d.live === 'AB' && d.there >= 6 ? 10 : Math.max(d.canMonths, d.jobMonths) >= 6 ? 6 : 0,
        age: d.age < 18 ? 0 : d.age <= 20 ? 3 : d.age <= 34 ? 5 : d.age <= 49 ? 4 : 3,
        family: d.relative === 'AB' ? 8 : 0,
        'job offer': here ? 10 : 0,
        'priority offer': 0,
        location: here && (d.area === 'other' || d.area === 'north') ? 5 : 0,
        'licensed profession': here && d.cert ? 10 : 0,
      };
      return { total: sum(parts), parts, max: 100, cut: 55, label: 'Alberta Opportunity draw, 15 Dec 2026' };
    },
    SK(p) {
      const d = derive(p), y = d.skilledYears, old = Math.max(0, Math.min(5, y - 5));
      const lang = c => pick([[8, 20], [7, 18], [6, 16], [5, 14], [4, 12]], c), lang2 = c => pick([[8, 10], [7, 8], [6, 6], [5, 4], [4, 2]], c);
      const offer = d.offer === 'SK' && d.teer <= 3 ? 30 : 0;
      const link = (d.relative === 'SK' ? 20 : 0) + ((p.at ? p.sk5 : d.worked('SK')) >= 12 ? 5 : 0) + (d.studyProv === 'SK' ? 5 : 0);
      const parts = {
        education: Math.max({ none: 0, hs: 0, one: 12, two: 15, bach: 20, twoplus: 20, masters: 23, phd: 23 }[d.edu], d.cert && is.trade(d.noc) ? 20 : 0),
        'work in last 5 years': Math.min(y, 5) * 2,
        'work 6 to 10 years ago': old >= 2 ? old : 0,
        'first language': lang(d.best),
        'second language': lang2(Math.min(d.minEn, d.fr)),
        age: d.age < 18 ? 0 : d.age <= 21 ? 8 : d.age <= 34 ? 12 : d.age <= 45 ? 10 : d.age <= 50 ? 8 : 0,
        'Saskatchewan connection': cap(offer + link, 30),
      };
      return { total: sum(parts), parts, max: 110, cut: 60, label: 'pass mark' };
    },
    MB(p) {
      const d = derive(p), here = d.offer === 'MB', y = p.work5 === undefined ? d.skilledYears : Math.floor(p.work5 / 12); // any full-time work in the last 5 years
      const one = c => pick([[8, 25], [7, 22], [6, 20], [5, 17], [4, 12]], c);
      const enPts = d.en.reduce((a, c) => a + one(c), 0), frPts = one(d.fr) * 4;
      const ageT = { 18: 20, 19: 30, 20: 40, 46: 40, 47: 30, 48: 20, 49: 10 };
      // Only the best connection counts. https://immigratemanitoba.com/mpnp/apply/eoi/
      const adapt = Math.max(here && d.there >= 6 ? 500 : 0, d.relative === 'MB' ? 200 : 0, d.worked('MB') >= 6 ? 100 : 0, d.studyProv === 'MB' ? (d.len >= 2 ? 100 : 50) : 0, d.friendMb ? 50 : 0);
      const parts = {
        language: cap(Math.max(enPts, frPts) + (Math.min(d.minEn, d.fr) >= 5 ? 25 : 0), 125),
        age: d.age >= 21 && d.age <= 45 ? 75 : ageT[d.age] || 0,
        work: cap([0, 40, 50, 60, 75][Math.min(y, 4)], 75) + (here && d.cert ? 100 : 0),
        education: Math.max({ none: 0, hs: 0, one: 70, two: 100, bach: 110, twoplus: 115, masters: 125, phd: 125 }[d.edu], d.cert && is.trade(d.noc) ? 70 : 0),
        'Manitoba connection': cap(adapt + (here && d.area && d.area !== 'core' ? 50 : 0), 500),
        'ties to other provinces': (d.studyProv && d.studyProv !== 'MB' ? -100 : 0) + ((p.at ? Object.entries(p.at).some(([k, m]) => !['MB', 'XX'].includes(k) && m >= 1) : d.live && !['MB', 'XX'].includes(d.live) && d.canMonths >= 1) ? -100 : 0),
      };
      // Which round fits this job. Some rounds took every eligible profile in a job group, so no lowest score exists. https://immigratemanitoba.com/draws/
      const n = d.noc, [cut, label] = /^[234]/.test(n) ? [0, 'the round of 3 Dec 2026 for this job group published no lowest score'] : /^[89]/.test(n) ? [0, 'the round of 5 Nov 2026 for this job group published no lowest score'] : /^72/.test(n) ? [731, 'trades, 27 Aug 2026'] : d.studyProv === 'MB' ? [816, 'Manitoba graduates, 22 Oct 2026'] : [846, 'all jobs, 22 Oct 2026'];
      return { total: Math.max(0, sum(parts)), parts, max: 1000, cut, label, tie: adapt > 0 };
    },
    NT(p) {
      const d = derive(p), here = d.offer === 'NT', y = d.skilledYears + (d.teer > 3 ? Math.floor(d.jobMonths / 12) : 0), m = d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0);
      const one = c => pick([[8, 25], [7, 22], [6, 20], [5, 17], [4, 12]], c), enPts = d.en.reduce((a, c) => a + one(c), 0);
      const inNt = Math.floor(Math.max(d.worked('NT'), here ? d.there : 0) / 12);
      const parts = {
        language: Math.max(enPts, one(d.fr) * 4) + (Math.min(d.minEn, d.fr) >= 5 ? 25 : 0),
        age: d.age < 18 ? 0 : d.age <= 20 ? 40 : d.age <= 44 ? 50 : d.age <= 49 ? 30 : 10,
        'related work': y >= 5 ? 100 : y >= 4 ? 80 : y >= 3 ? 60 : y >= 2 ? 40 : m >= 12 ? 20 : m >= 6 ? 10 : 0,
        education: { none: 0, hs: 0, one: 20, two: 40, bach: 60, twoplus: 60, masters: 80, phd: 80 }[d.edu],
        'job level': here ? (d.teer <= 1 ? 100 : d.teer <= 3 ? 60 : d.teer <= 5 ? 30 : 0) : 0,
        'skilled trade offer': here && inList('ntTrades', d.noc) ? 40 : 0,
        'outside Yellowknife': here && (d.area === 'other' || d.area === 'north') ? 50 : 0,
        'work in the NWT': [0, 50, 75, 100][Math.min(3, inNt)],
        'employer-specific permit': here && d.permit === 'work' ? 50 : 0,
        'studied in the NWT': d.studyProv === 'NT' ? (d.len >= 2 ? 100 : 75) : 0,
        'family in the NWT': d.relative === 'NT' ? 30 : 0,
      };
      return { total: sum(parts), parts, max: 845, cut: 314, label: 'lowest score, 18 Nov 2026' };
    },
  };

  // What a single change would add to the CRS score.
  // Every line of the CRS score, in order. The lines always add up to the total, also when the 600-point limit cuts something off.
  function crsRows(p) {
    const c = crs(p), plus = sum(c.extra) + c.nom, rows = [['Age', c.core.age], ['Education', c.core.education], ['First language', c.core['first language']], ['Second language', c.core['second language']], ['Canadian work and wage level', c.core['Canadian work and wage level']], ['Spouse or partner', c.spouse], ['Skill combinations', c.transfer], ...Object.entries(c.extra)];
    if (c.nom) rows.push(['Nomination through Express Entry', c.nom]); if (plus > EXTRA) rows.push([`Over the ${EXTRA}-point limit on extra points`, EXTRA - plus]);
    return rows;
  }
  // A nomination through Express Entry adds 600, but all extra points together stop at 600. So the real gain is 600 minus the extra points already counted.
  function nomination(p) { const a = crs({ ...p, nominated: false }), b = crs({ ...p, nominated: true }); return { extra: sum(a.extra), limit: EXTRA, gain: b.total - a.total, from: a.total, to: b.total }; }
  function advise(p) {
    const base = crs(p).total, d = derive(p), out = [];
    const tryIt = (label, change) => { const g = crs({ ...p, ...change }).total - base; if (g > 0) out.push([label, g]); };
    tryIt('Get a nomination through Express Entry', { nominated: true });
    if (d.minEn < 9) tryIt('Reach CLB 9 in all four English abilities', { test: 'clb', r: Math.max(9, d.en[0]), w: Math.max(9, d.en[1]), l: Math.max(9, d.en[2]), s: Math.max(9, d.en[3]) });
    else if (d.minEn < 10) tryIt('Reach CLB 10 in all four English abilities', { test: 'clb', r: 10, w: 10, l: 10, s: 10 });
    if (d.fr < 7) tryIt('Learn French to NCLC 7', { fr: 7 });
    const next = 12 - (d.canMonths % 12);
    if (d.canYears < 5 && d.teer <= 3) tryIt(`Work ${next} more month${next > 1 ? 's' : ''} in a skilled job in Canada`, { canMonths: d.canMonths + next });
    const up = { hs: ['Finish a 2-year diploma', 'two'], one: ['Finish a second credential, one of them 3 years', 'twoplus'], two: ['Finish a bachelor’s degree', 'bach'], bach: ['Finish a master’s degree', 'masters'], twoplus: ['Finish a master’s degree', 'masters'] }[d.edu];
    if (up) tryIt(up[0], { edu: up[1] });
    out.sort((a, b) => b[1] - a[1]);
    const older = base - crs({ ...p, age: d.age + 1 }).total;
    return { list: out, birthday: older };
  }

  // Ranking
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const last3 = [2023, 2024, 2025].map(y => D.years.indexOf(y));
  const stats = {};
  for (const [k, v] of Object.entries(D.prov)) {
    const pa = D.years.map((_, i) => v.pnp[i] + v.aip[i]);
    const g = [2022, 2023, 2024];
    const st = avg(g.map(y => v.students[D.studyYears.indexOf(y)])), gr = avg(g.map(y => v.gradPnp[D.years.indexOf(y)] + v.gradAip[D.years.indexOf(y)]));
    const i26 = D.years.indexOf(2026);
    stats[k] = {
      avg: avg(last3.map(i => pa[i])), per1k: avg(last3.map(i => pa[i])) / v.pop * 1000, series: pa, total: pa.reduce((a, b) => a + b, 0),
      gradPr: gr, students: st, yield: st >= 1000 && v.gradPnp.some(x => x) ? gr / st * 100 : null, y26: v.pnp[i26], trend: v.pnpSamePeriodLastYear ? v.pnp[i26] / v.pnpSamePeriodLastYear - 1 : null,
    };
  }
  const ranked = Object.keys(R.prov).filter(k => !R.prov[k].noPnp);
  const MEASURES = {
    size: ['Spaces', 'Average number of people landing each year'],
    rate: ['Spaces per resident', 'Landings per 1,000 residents'],
    yield: ['Graduates who got PR', 'Graduates who became permanent residents, per 100 students'],
    in: ['Rules for its own graduates', 'Our reading of the rules, 0 to 10'],
    out: ['Rules for graduates of other provinces', 'Our reading of the rules, 0 to 10'],
    semi: ['Rules for TEER 4–5 workers', 'Our reading of the rules, 0 to 10'],
    nojob: ['Chances without a job offer', 'Our reading of the rules, 0 to 10'],
  };
  const PRESETS = {
    all: ['Overall', { size: 25, rate: 25, in: 10, out: 15, semi: 15, nojob: 10 }],
    stay: ['Student who will stay', { yield: 35, in: 45, rate: 20 }],
    move: ['Student ready to move', { out: 60, yield: 20, rate: 20 }],
    semi: ['TEER 4–5 worker', { semi: 60, rate: 25, size: 15 }],
    nojob: ['No job offer', { nojob: 70, size: 20, rate: 10 }],
  };
  const maxOf = f => Math.max(...ranked.map(f)), logMin = Math.log(100), logMax = Math.log(maxOf(k => stats[k].avg));
  function parts(k) {
    const s = stats[k], r = R.prov[k].rules;
    return {
      size: (Math.log(s.avg) - logMin) / (logMax - logMin) * 100, rate: s.per1k / maxOf(x => stats[x].per1k) * 100,
      yield: s.yield === null ? null : s.yield / maxOf(x => stats[x].yield || 0) * 100,
      in: r.in[0] * 10, out: r.out[0] * 10, semi: r.semi[0] * 10, nojob: r.nojob[0] * 10,
    };
  }
  function rank(weights) {
    return ranked.map(k => {
      const v = parts(k); let t = 0, w = 0;
      for (const [m, x] of Object.entries(weights)) if (x > 0 && v[m] !== null) { t += v[m] * x; w += x; }
      return { k, score: w ? t / w : 0, parts: v };
    }).sort((a, b) => b.score - a.score);
  }


  // TEER search: rank the provinces for one job level or one job code.
  const N = typeof NOCS !== 'undefined' ? NOCS : require('./data-noc.js');
  const G = typeof GUIDES !== 'undefined' ? GUIDES : require('./data-guides.js');
  const ALIAS = {
    'barista': '65201', 'psw': '33102 44101', 'personal support worker': '33102 44101', 'care aide': '33102', 'caregiver': '44101 44100', 'nanny': '44100', 'babysitter': '44100',
    'uber driver': '75200', 'uber': '75200', 'taxi': '75200', 'taxi driver': '75200', 'ride-share driver': '75200', 'grocery clerk': '65102', 'stocker': '65102',
    'shelf stocker': '65102', 'order picker': '65102 75101', 'warehouse worker': '75101 14400', 'warehouse': '75101 14400 70012', 'shipper': '14400', 'forklift': '75101', 'it support': '22221 22220',
    'help desk': '22221', 'technical support': '22221 22220', 'farm worker': '85100 85101', 'greenhouse worker': '85103', 'general labourer': '75110 95106 95109', 'labourer': '75110 95106 85101', 'construction worker': '75110 72310',
    'factory worker': '95106 95109 94140', 'production worker': '95106 95109', 'meat cutter': '94141 65202 63201', 'butcher': '63201 94141', 'dishwasher': '65201', 'kitchen helper': '65201', 'cook': '63200',
    'chef': '62200', 'waiter': '65200', 'waitress': '65200', 'server': '65200', 'bartender': '64301', 'receptionist': '14101', 'front desk': '64314 14101',
    'hotel': '60031 64314 65310', 'housekeeper': '65310 62021', 'cleaner': '65310 65312', 'janitor': '65312', 'gas station': '65101', 'store manager': '60020', 'restaurant manager': '60030',
    'food service supervisor': '62020', 'retail supervisor': '62010', 'shift supervisor': '62020 62010', 'hairdresser': '63210', 'barber': '63210', 'customer service': '64409 62023', 'customer service representative': '64409',
    'call centre agent': '64409', 'hr': '11200 12101 10011', 'hr manager': '10011', 'hr assistant': '12101 14102', 'accountant': '11100', 'bookkeeper': '12200', 'business analyst': '11201 21221',
    'data analyst': '21223 21211', 'software developer': '21232 21231', 'full stack developer': '21232 21234', 'programmer': '21232 21230', 'mechanic': '72410 72401 72400', 'driver': '73300 75201 75200', 'truck driver': '73300',
    'delivery driver': '75201', 'courier': '74102', 'painter': '73112', 'drywall': '73102', 'framer': '72310', 'landscaper': '85121 22114', 'nurse': '31301 32101 33102',
    'registered nurse': '31301', 'lpn': '32101', 'rn': '31301', 'doctor': '31102 31100', 'physician': '31102 31100', 'medical assistant': '33109 14101', 'dental assistant': '33100',
    'early childhood educator': '42202', 'ece': '42202', 'daycare': '42202', 'teacher': '41221 41220', 'teaching assistant': '43100', 'social worker': '41300', 'settlement worker': '42201',
    'community support worker': '42201', 'sales associate': '64100', 'salesperson': '64100', 'cashier': '65100', 'administrative assistant': '13110', 'office assistant': '14100', 'data entry': '14111',
    'dispatcher': '14404', 'logistics': '13201 12013', 'bank teller': '64400', 'real estate agent': '63101', 'insurance agent': '63100', 'security': '64410', 'security guard': '64410',
    'police officer': '42100', 'electrician': '72200 72201', 'welder': '72106', 'plumber': '72300', 'carpenter': '72310', 'pilot': '72600', 'project manager': '70010 11201',
  };
  function findNoc(q) {
    const s = String(q || '').trim().toLowerCase();
    const t = s.match(/^(?:teer|feer|level)?\s*([0-5])$/);
    if (t) return { teer: Number(t[1]), jobs: [] };
    if (!s) return { teer: null, jobs: [] };
    const code = s.match(/^\d{2,5}/);
    if (code) return { teer: null, jobs: N.filter(n => n.code.startsWith(code[0])).slice(0, 12) };
    const words = s.split(/[^a-z0-9’']+/).filter(w => w.length > 1), out = [];
    for (const n of N) {
      const title = n.title.toLowerCase(); let pts = 0, via = '';
      const known = ALIAS[s] ? ALIAS[s].split(' ').indexOf(n.code) : -1;
      if (known >= 0) pts = 100 - known;
      else if (words.length && words.every(w => title.includes(w))) pts = title.startsWith(s) ? 60 : 40;
      const hit = n.ex.find(e => e.toLowerCase() === s) || n.ex.find(e => e.toLowerCase().startsWith(s)) || (words.length && n.ex.find(e => words.every(w => e.toLowerCase().includes(w))));
      if (hit) { via = hit; pts = Math.max(pts, hit.toLowerCase() === s ? 90 : hit.toLowerCase().startsWith(s) ? 55 : 30); }
      if (pts) out.push({ ...n, pts, via });
    }
    return { teer: null, jobs: out.sort((a, b) => b.pts - a.pts || a.code.localeCompare(b.code)).slice(0, 12) };
  }
  return { asIf, mbOver, crsRows, nomination, CRS_MAX, EXTRA, UNASKED, aipNo, aipSel, toClb, findNoc, JOBS, DEFAULT, TESTS, derive, crs, fsw, grids, advise, stats, ranked, rank, parts, MEASURES, PRESETS, is };
})();
if (typeof module !== 'undefined') module.exports = CALC;
