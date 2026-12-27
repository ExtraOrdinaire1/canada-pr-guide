// All scoring and matching. No page code here, so it can be tested in Node.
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

  const DEFAULT = {
    age: 25, partner: 'no', fam: 1, edu: 'two', studyProv: 'ON', studyLen: '2', pub: true, grad: '1', creds: '1',
    permit: 'pgwp', live: 'ON', noc: '12200', canMonths: 8, forYears: 0,
    offer: 'ON', jobMonths: 8, wage: 27, income: 32000, area: 'near', cert: false,
    test: 'clb', r: 8, w: 7, l: 8, s: 8, fr: 0, sibling: false, relative: '', spEdu: 'none', spLang: 0, spCan: 0,
  };
  const ATL = ['NB', 'NS', 'PE', 'NL'];
  const eduRank = { none: 0, hs: 1, one: 2, two: 3, bach: 4, twoplus: 5, masters: 6, phd: 7 };

  // Occupation groups that programs treat differently.
  const is = {
    health: n => n[0] === '3',
    care: n => n === '42202',
    tech: n => /^(20012|2122\d|2123\d|2131[01]|2222\d|22310)$/.test(n),
    build: n => /^(70010|72\d{3}|73[0-4]\d{2}|75110)$/.test(n) && !/^(72404|7260\d|7330\d)$/.test(n),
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
  const aipNo = (k, n) => (k === 'NB' && ['14400', '60030', '62020', '94142'].includes(n)) || (k === 'NS' && n === '62020') || (k === 'PE' && !!n && !(healthJob(n) || building(n) || (n[0] === '9' && !/^921/.test(n))));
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
    const teer = valid ? Number(noc[1]) : p.teer !== undefined && p.teer !== '' ? Number(p.teer) : 3;
    const en = [p.r, p.w, p.l, p.s].map((v, i) => toClb(p.test, i, v));
    const minEn = Math.min(...en), fr = Number(p.fr) || 0;
    const canMonths = Math.max(0, Number(p.canMonths) || 0), forYears = Math.max(0, Number(p.forYears) || 0);
    const jobMonths = p.offer ? Math.max(0, Number(p.jobMonths) || 0) : 0;
    const canYears = Math.floor(canMonths / 12);
    return {
      ...p, noc: valid ? noc : '', valid, teer, en, minEn, fr, best: Math.max(minEn, fr), canMonths, canYears, forYears, jobMonths,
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
    const edu = { none: [0, 0], hs: [28, 30], one: [84, 90], two: [91, 98], bach: [112, 120], twoplus: [119, 128], masters: [126, 135], phd: [140, 150] }[d.edu][ageI];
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
      sp = { none: 0, hs: 2, one: 6, two: 7, bach: 8, twoplus: 9, masters: 10, phd: 10 }[d.spEdu] + sl + [0, 5, 7, 8, 9, 10][Math.min(5, Number(d.spCan) || 0)];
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
    const education = { none: 0, hs: 5, one: 15, two: 19, bach: 21, twoplus: 22, masters: 23, phd: 25 }[d.edu];
    const experience = pick([[6, 15], [4, 13], [2, 11], [1, 9]], d.skilledYears);
    const age = d.age < 18 ? 0 : d.age <= 35 ? 12 : Math.max(0, 47 - d.age);
    const job = d.offer && d.teer <= 3 ? 10 : 0;
    const adapt = cap((d.spouse && Number(d.spLang) >= 4 ? 5 : 0) + (d.spouse && Number(d.spCan) >= 1 ? 5 : 0) + (d.studyProv && d.len >= 2 ? 5 : 0) + (d.canYears >= 1 ? 10 : 0) + (job ? 5 : 0) + (d.sibling || d.relative ? 5 : 0), 10);
    const parts = { language, education, experience, age, 'job offer': job, adaptability: adapt };
    return { total: sum(parts), parts, max: 100, pass: 67 };
  }

  const grids = {
    ON(p) {
      const d = derive(p), here = d.offer === 'ON', n = d.noc[0];
      const inOnt = d.live === 'ON' ? Math.max(d.canMonths, d.jobMonths) : 0;
      const parts = {
        'job level': d.teer <= 1 ? 9 : d.teer <= 3 ? 6 : 0,
        'job type': { 3: 10, 7: 8, 2: 6, 0: 4, 1: 4, 4: 4, 8: 4, 9: 4, 5: 2, 6: 2 }[n] || 0,
        wage: pick([[40, 15], [35, 12], [30, 10], [25, 8], [20, 5]], d.wage),
        'time in job': here && d.jobMonths >= 6 ? (d.jobMonths > 24 ? 18 : d.jobMonths > 12 ? 15 : 12) : (inOnt > 24 ? 12 : inOnt > 12 ? 9 : inOnt >= 6 ? 6 : 0),
        earnings: pick([[80000, 10], [70000, 8], [50000, 6], [30000, 4]], d.income),
        permit: d.permit === 'study' ? 5 : d.permit === 'none' ? 0 : 10,
        education: { none: 0, hs: 0, one: 5, two: 5, bach: 6, twoplus: 6, masters: 8, phd: 10 }[d.edu],
        'Canadian credentials': d.studyProv ? (Number(d.creds) >= 2 ? 10 : 5) : 0,
        language: pick([[9, 15], [8, 12], [7, 8], [6, 4]], d.best),
        'official languages': d.minEn >= 6 && d.fr >= 6 ? 10 : d.best >= 6 ? 5 : 0,
        location: { core: 0, near: 5, other: 10, north: 15 }[d.area] || 0,
      };
      const health = is.health(d.noc), low = d.teer >= 4, french = d.fr >= 7;
      let cut = low ? 0 : 97, label = low ? 'no general draw for TEER 4–5 yet' : 'general draw, 1 Dec 2026';
      if (health) { cut = low ? 83 : 89; label = 'health care draw, 1 Dec 2026'; }
      if (french) { const f = low ? 75 : 92; if (!cut || f < cut) { cut = f; label = 'French-speaking draw, 1 Dec 2026'; } }
      return { total: sum(parts), parts, max: 132, cut, label };
    },
    BC(p) {
      const d = derive(p), here = d.offer === 'BC', y = d.skilledYears;
      const parts = {
        experience: cap(pick([[5, 20], [4, 16], [3, 12], [2, 8], [1, 4], [0, 1]], y) + (d.canYears >= 1 ? 10 : 0) + (here && d.jobMonths > 0 ? 10 : 0), 40),
        education: cap({ none: 0, hs: 0, one: 5, two: 5, bach: 15, twoplus: 15, masters: 22, phd: 27 }[d.edu] + (d.studyProv === 'BC' ? 8 : d.studyProv ? 6 : 0) + (d.cert ? 5 : 0), 40),
        language: cap(pick([[9, 30], [8, 25], [7, 20], [6, 15], [5, 10], [4, 5]], d.best) + (d.minEn >= 4 && d.fr >= 4 ? 10 : 0), 40),
        wage: Math.max(0, Math.min(55, Math.floor(d.wage) - 15)),
        location: d.area === 'core' ? 0 : cap((d.area === 'near' ? 5 : 15) + (d.studyProv === 'BC' && d.pub ? 10 : 0), 25),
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
        'Canadian experience': here && d.live === 'AB' && d.jobMonths >= 6 ? 10 : Math.max(d.canMonths, d.jobMonths) >= 6 ? 6 : 0,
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
      const link = (d.relative === 'SK' ? 20 : 0) + (d.live === 'SK' && d.canMonths >= 12 ? 5 : 0) + (d.studyProv === 'SK' ? 5 : 0);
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
      const d = derive(p), here = d.offer === 'MB', y = d.skilledYears;
      const one = c => pick([[8, 25], [7, 22], [6, 20], [5, 17], [4, 12]], c);
      const enPts = d.en.reduce((a, c) => a + one(c), 0), frPts = one(d.fr) * 4;
      const ageT = { 18: 20, 19: 30, 20: 40, 46: 40, 47: 30, 48: 20, 49: 10 };
      const adapt = here && d.jobMonths >= 6 ? 500 : d.relative === 'MB' ? 200 : d.studyProv === 'MB' ? (d.len >= 2 ? 100 : 50) : d.live === 'MB' && d.canMonths >= 6 ? 100 : 0;
      const parts = {
        language: cap(Math.max(enPts, frPts) + (Math.min(d.minEn, d.fr) >= 5 ? 25 : 0), 125),
        age: d.age >= 21 && d.age <= 45 ? 75 : ageT[d.age] || 0,
        work: cap([0, 40, 50, 60, 75][Math.min(y, 4)], 75) + (here && d.cert ? 100 : 0),
        education: { none: 0, hs: 0, one: 70, two: 100, bach: 110, twoplus: 115, masters: 125, phd: 125 }[d.edu],
        'Manitoba connection': cap(adapt + (here && d.area !== 'core' ? 50 : 0), 500),
        'ties to other provinces': (d.studyProv && d.studyProv !== 'MB' ? -100 : 0) + (d.live && d.live !== 'MB' && d.live !== 'XX' && d.canMonths >= 6 ? -100 : 0),
      };
      return { total: Math.max(0, sum(parts)), parts, max: 1000, cut: 816, label: 'lowest score, 22 Oct 2026' };
    },
    NT(p) {
      const d = derive(p), here = d.offer === 'NT', y = d.skilledYears + (d.teer > 3 ? Math.floor(d.jobMonths / 12) : 0), m = d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0);
      const one = c => pick([[8, 25], [7, 22], [6, 20], [5, 17], [4, 12]], c), enPts = d.en.reduce((a, c) => a + one(c), 0);
      const inNt = here ? Math.floor(d.jobMonths / 12) : 0;
      const parts = {
        language: Math.max(enPts, one(d.fr) * 4) + (Math.min(d.minEn, d.fr) >= 5 ? 25 : 0),
        age: d.age < 18 ? 0 : d.age <= 20 ? 40 : d.age <= 44 ? 50 : d.age <= 49 ? 30 : 10,
        'related work': y >= 5 ? 100 : y >= 4 ? 80 : y >= 3 ? 60 : y >= 2 ? 40 : m >= 12 ? 20 : m >= 6 ? 10 : 0,
        education: { none: 0, hs: 0, one: 20, two: 40, bach: 60, twoplus: 60, masters: 80, phd: 80 }[d.edu],
        'job level': here ? (d.teer <= 1 ? 100 : d.teer <= 3 ? 60 : 30) : 0,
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

  // Each route is a list of conditions. A hard miss closes the route, a soft miss is something the person can still get.
  function match(p) {
    const d = derive(p), out = [], scores = { crs: crs(p), fsw: fsw(p), ON: grids.ON(p), BC: grids.BC(p), AB: grids.AB(p), SK: grids.SK(p), MB: grids.MB(p), NT: grids.NT(p) };
    const grad = d.permit === 'pgwp' || d.permit === 'study';
    const at = x => d.offer === x, mo = x => at(x) ? d.jobMonths : 0;
    const need = (ok, text, wait = 0) => ({ ok: !!ok, text, wait, hard: false });
    const must = (ok, text) => ({ ok: !!ok, text, wait: 0, hard: true });
    const offer = x => need(at(x), `A full-time job offer in ${R.prov[x].name}`);
    const months = (x, n, text) => ({ ...need(mo(x) >= n, text || `${n} months in the job in ${R.prov[x].name} (you have ${mo(x)})`, n - mo(x)), there: true });
    const clb = n => need(d.best >= n, `CLB ${n} in all four abilities (your lowest is ${d.best})`);
    const school = (n, text) => need(d.er >= n, text);
    const skilled = must(d.teer <= 3, 'This route needs a TEER 0–3 job');
    const semi = must(d.teer >= 4, 'This route is for TEER 4–5 jobs');
    const related = (n, text) => need(d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0) >= n, text || `${n / 12} year${n > 12 ? 's' : ''} of related work experience`, n - d.skilledMonths - (d.teer > 3 ? d.jobMonths : 0));
    const onPermit = need(d.permit !== 'none', 'A work permit, because you must be working there when you apply');
    const pgwp = need(d.permit === 'pgwp', 'A post-graduation work permit');
    const add = (id, name, prov, conds, o = {}) => {
      const miss = conds.filter(c => !c.ok), hard = miss.filter(c => c.hard);
      const status = hard.length ? 'no' : miss.length ? 'near' : 'yes';
      const sc = o.score ? { value: o.score.total, cut: o.score.cut, max: o.score.max, label: o.score.label } : null;
      if (sc && o.cut !== undefined) { sc.cut = o.cut; sc.label = o.label; }
      out.push({ id, name, prov, status, miss: (hard.length ? hard : miss).map(c => c.text), wait: Math.max(0, ...miss.map(c => c.wait)), need: miss.length, local: miss.some(c => c.there), there: d.permit === 'none' && miss.some(c => c.there), note: o.note || '', score: sc, sel: o.sel || 2 });
    };
    const cecLang = d.teer <= 1 ? 7 : 5, C = scores.crs, ee = o => ({ score: { total: C.total, cut: o[0], max: 1200, label: o[1] }, ...o[2] });

    // Federal routes
    const cec = [skilled, need(d.canMonths >= 12, `12 months of skilled work in Canada within 3 years (you have ${d.canMonths})`, 12 - d.canMonths), clb(cecLang)];
    const fswC = [skilled, need(d.skilledMonths >= 12, '1 continuous year of skilled work', 12 - d.skilledMonths), clb(7), school(1, 'A high school diploma or higher'), need(scores.fsw.total >= 67, `67 points on the federal grid (you have ${scores.fsw.total})`)];
    add('cec', 'Canadian Experience Class', 'CA', cec, ee([R.cut.cec, `CEC round, ${R.cut.cecDate}`, { sel: 3, note: 'Full-time student work does not count. You must plan to live outside Quebec.' }]));
    add('fsw', 'Federal Skilled Worker', 'CA', fswC, ee([0, '', { sel: 3, note: 'No recent round for this program alone. It opens the category and PNP rounds.' }]));
    add('fst', 'Federal Skilled Trades', 'CA', [must(is.trade(d.noc) && !/^726/.test(d.noc), 'This route is for listed trades'), related(24, '2 years of trade experience in the last 5 years'), clb(5), need(d.offer || d.cert, 'A one-year job offer or a certificate of qualification')], ee([476, 'Trades round, 1 Oct 2026', { sel: 2 }]));
    const inPool = cec.every(c => c.ok) || fswC.every(c => c.ok);
    const poolC = need(inPool, 'Meet the Canadian Experience Class or Federal Skilled Worker rules first', Math.min(Math.max(0, 12 - d.canMonths), 12));
    add('french', 'Express Entry: French speakers', 'CA', [need(d.fr >= 7, 'French at NCLC 7 in all four abilities'), poolC], ee([R.cut.french, `French round, ${R.cut.frenchDate}`, { sel: 2 }]));
    for (const c of R.cats) if (c.codes.includes(d.noc)) {
      const exp = c.cdn ? need(d.canMonths >= 12, '12 months in this job in Canada', 12 - d.canMonths) : related(12, '12 months in this job within 3 years');
      add('cat-' + c.id, `Express Entry: ${c.name}`, 'CA', [exp, poolC], ee([c.cut, `${c.name} round, ${c.date}`, { sel: 2, note: c.id === 'edu' ? 'No education round was held in 2026.' : '' }]));
    }
    add('spouse', 'Spouse or partner sponsorship', 'CA', [must(d.partner === 'cit', 'Your partner must be a citizen or permanent resident')], { sel: 1, note: 'No points and no job needed.' });

    // Atlantic, rural and French-speaking community programs
    const atl = ATL.includes(d.offer) ? d.offer : ATL.includes(d.studyProv) ? d.studyProv : '';
    const aipOpen = ATL.filter(k => !aipNo(k, d.noc)), aipBest = ATL.includes(d.offer) ? aipSel(d.offer, d.noc, d.jobMonths) : Math.min(3, ...aipOpen.map(k => aipSel(k, d.noc, 0)));
    const waiver = ATL.includes(d.studyProv) && d.len >= 2 && d.pub && d.gradYears <= 2;
    add('aip', 'Atlantic Immigration Program', 'ATL', [must(d.teer <= 4, 'TEER 5 jobs are not accepted'), must(!aipNo(d.offer, d.noc), 'This province is not endorsing your job at present'), need(!!ATL.includes(d.offer), 'A job offer from a designated employer in an Atlantic province'),
      need(waiver || d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0) >= 12, '1 year (1,560 hours) of paid work in the last 5 years. Work in any province counts', 12 - d.skilledMonths - (d.teer > 3 ? d.jobMonths : 0)),
      clb(d.teer <= 3 ? 5 : 4), school(d.teer <= 1 ? 2 : 1, d.teer <= 1 ? 'A post-secondary credential of 1 year or more' : 'A high school diploma')],
      { sel: aipBest, note: (waiver ? 'Your Atlantic diploma waives the work rule if the program was 2 years or longer and you lived there 16 of the 24 months before graduating. ' : 'Work you did outside Atlantic Canada counts. ') + (ATL.includes(d.offer) ? aipWhy[d.offer] : 'Each province chooses who to support, so check which ones pick your job before you apply for work there.') + ' IRCC takes about 25 months.' });
    add('rcip', 'Rural Community Immigration Program', 'RUR', [need(false, 'A job offer from a designated employer in one of 14 communities, plus the community’s recommendation'), related(12, '1 year of related work in 3 years. Graduates of a school in the community can skip this'), clb(d.teer <= 1 ? 6 : d.teer <= 3 ? 5 : 4), school(1, 'A high school diploma')], { sel: 2, note: 'Opens 1 January 2027. Accepts every TEER level.' });
    add('fcip', 'Francophone Community Immigration Pilot', 'RUR', [must(d.fr >= 4, 'You need French'), need(false, 'A job offer from a designated employer in one of 6 communities, plus a recommendation'), need(d.fr >= 5, 'French at NCLC 5')], { sel: 2 });

    // New Brunswick
    const nbFood = must(!NB_FOOD.includes(d.noc), 'Hotel and restaurant jobs are not accepted'), nbJob = must(!NB_NEVER.includes(d.noc), 'New Brunswick is not inviting people in this job');
    add('nb-exp', 'NB Skilled Worker: NB Experience', 'NB', [nbFood, nbJob, offer('NB'), months('NB', 6), clb(4), school(1, 'A high school diploma'), must(d.age >= 19, 'You must be 19 or older')], { sel: 1, note: 'The rules do not mention where you studied. Confirm your permit is accepted.' });
    add('nb-grad', 'NB Skilled Worker: NB Graduates', 'NB', [must(d.studyProv === 'NB', 'Only for graduates of New Brunswick schools'), nbFood, nbJob, offer('NB'), need(d.live === 'NB', '6 months living in New Brunswick', 6), clb(4)], { sel: 1 });
    add('nb-ee', 'NB Express Entry: Employment in NB', 'NB', [skilled, nbFood, nbJob, offer('NB'), months('NB', 12), clb(7), must(d.age >= 19 && d.age <= 55, 'Age must be 19 to 55')], { sel: 1, note: 'Also needs 67 of 100 on New Brunswick’s grid.' });
    if (d.fr >= 4) add('nb-fr', 'NB Strategic Initiative for French speakers', 'NB', [need(d.fr >= 5, 'French at NCLC 5'), offer('NB'), need(d.live === 'NB' && d.jobMonths >= 12, '12 months living in New Brunswick', d.live === 'NB' ? 12 - d.jobMonths : 12), school(1, 'A high school diploma')], { sel: 1, note: 'Graduates of Université de Moncton or CCNB need 6 months, not 12.' });
    // Nova Scotia
    const teer5 = must(!(grad && d.teer === 5), 'TEER 5 work on a PGWP is not accepted'), nsTop = nsFirst(d.noc);
    add('ns-sw', 'NS Skilled Worker', 'NS', [must(!is.food(d.noc), 'Hotel and restaurant employers are paused'), teer5, offer('NS'), d.teer <= 3 ? related(12) : months('NS', 6), clb(d.teer <= 3 ? 5 : 4), school(1, 'A high school diploma'), must(d.age >= 21 && d.age <= 55, 'Age must be 21 to 55')], { sel: nsTop ? 1 : d.teer === 5 || (d.noc && !at('NS')) ? 3 : 2, note: (d.teer <= 3 ? 'Your year of work can be from any province. ' : '') + (nsTop ? 'Your job is in a group Nova Scotia chooses first.' : 'Health care and skilled trades are chosen first, so other jobs can wait a long time.') });
    if (inList('nsBuild', d.noc)) add('ns-build', 'NS Skilled Worker: Construction', 'NS', [offer('NS'), related(12), clb(d.teer <= 3 ? 5 : 4), must(d.age >= 21 && d.age <= 55, 'Age must be 21 to 55')], { sel: 1, note: 'The employer must be a construction company. Trade training can replace high school.' });
    if (is.doctor(d.noc)) add('ns-doc', 'Nova Scotia Physicians', 'NS', [need(at('NS'), 'A signed approved opportunity from Nova Scotia Health or the IWK')], { sel: 1 });
    add('ns-grad', 'NS Graduate', 'NS', [must(d.studyProv === 'NS', 'Only for Nova Scotia graduates'), must(['32102', '32124', '33102', '42202'].includes(d.noc), 'Open to four health and childcare jobs only'), offer('NS')], { sel: 1 });
    add('ns-ee', 'Nova Scotia Express Entry', 'NS', [skilled, must(d.noc !== '62020', 'Paused for food service supervisors'), must(!grad || d.studyProv === 'NS', 'PGWP work counts only if you studied in Nova Scotia'), months('NS', 12), clb(cecLang), must(d.age >= 21 && d.age <= 55, 'Age must be 21 to 55')], { sel: 2 });
    // Prince Edward Island
    const peTop = is.health(d.noc) || (is.trade(d.noc) && !is.truck(d.noc)) || is.care(d.noc) || d.noc[0] === '9', peLow = d.noc[0] === '6';
    add('pe-grad', 'PEI International Graduate', 'PE', [must(d.studyProv === 'PE', 'Only for PEI graduates'), pgwp, offer('PE')], { sel: 1, note: 'Needs a publicly funded PEI school.' });
    add('pe-sw', 'PEI Skilled Worker', 'PE', [skilled, { ...need(at('PE') && d.jobMonths > 0, 'A job you have already started with a PEI employer'), there: true }], { sel: d.studyProv === 'PE' || (peTop && !d.studyProv) ? 2 : 3, note: (peLow ? 'Sales and service workers may not be invited at present. ' : 'Island graduates and priority sectors are chosen first. ') + 'Also needs 50 points on PEI’s own grid. One guide says 2 years of work in the last 5 is needed, so confirm with PEI.' });
    add('pe-cw', 'PEI Critical Worker', 'PE', [semi, offer('PE'), months('PE', 6)], { sel: peLow ? 3 : 2, note: peLow ? 'Sales and service workers may not be invited at present.' : 'Island graduates and priority sectors are chosen first.' });
    // Newfoundland and Labrador
    add('nl-grad', 'NL International Graduate', 'NL', [must(grad, 'For people with a post-graduation work permit'), pgwp, must(d.teer <= 4, 'TEER 5 jobs are not accepted'), offer('NL'), d.studyProv === 'NL' ? need(true, '') : months('NL', 12, `1 year of work in Newfoundland and Labrador, in a job directly related to your studies (you have ${mo('NL')} months)`), d.teer === 4 ? clb(4) : need(true, '')], { sel: 1, note: 'Your permit needs at least 4 months left.' + (d.teer === 4 ? ' TEER 4 jobs must be in demand.' : '') });
    const nlSel = healthJob(d.noc) ? 1 : d.noc[0] === '6' ? 3 : 2, nlNote = 'Health care and rural jobs come first. Sales and service jobs near St. John’s can rank low. ';
    add('nl-sw', 'NL Skilled Worker', 'NL', [must(!grad, 'Not open to PGWP holders, who use International Graduate'), offer('NL'), need(d.permit !== 'none', 'An employer with an approved Job Vacancy Assessment'), d.teer >= 4 ? clb(4) : need(true, '')], { sel: nlSel, note: nlNote });
    add('nl-ee', 'NL Express Entry Skilled Worker', 'NL', [skilled, offer('NL'), school(2, 'A post-secondary credential'), poolC], { sel: nlSel, note: 'PGWP holders can use this one, and no Newfoundland work is needed first. Also needs 67 points on the province’s grid. ' + nlNote });
    // Ontario
    const truck = is.truck(d.noc), onGrad = d.studyProv === 'ON' && d.len >= 2 && d.gradYears <= 3 && !truck, onN = onGrad ? 3 : 6;
    const onOk = d.cert || d.skilledMonths >= 24 || mo('ON') >= onN;
    add('on-03', 'Ontario Workforce Priority: TEER 0–3', 'ON', [skilled, offer('ON'), need(onOk, `${onN} months in the job in Ontario (you have ${mo('ON')}), or 2 years in the occupation`, onN - mo('ON')), onGrad ? need(true, '') : clb(6), school(2, 'A post-secondary credential of 1 year or more')], { sel: 3, score: scores.ON, note: 'Everyone invited so far had at least 12 months with the employer.' });
    add('on-45', 'Ontario Workforce Priority: TEER 4–5', 'ON', [semi, offer('ON'), months('ON', 9), clb(4), school(1, 'A high school diploma')], { sel: 3, score: scores.ON, note: 'Only home support workers (NOC 44101) and French speakers have been drawn.' });
    if (is.doctor(d.noc)) add('on-doc', 'Ontario self-employed physicians', 'ON', [need(d.cert, 'OHIP billing rights and a CPSO certificate')], { sel: 3, score: scores.ON, note: 'No job offer needed.' });
    // Manitoba
    const mbN = d.studyProv && d.studyProv !== 'MB' ? 12 : 6;
    add('mb-sw', 'Skilled Worker in Manitoba', 'MB', [offer('MB'), months('MB', mbN), clb(4)], { sel: 2, score: scores.MB, note: mbN === 12 ? 'You need 12 months, not 6, because you studied in another province.' : '' });
    add('mb-career', 'Manitoba Career Employment Pathway', 'MB', [must(d.studyProv === 'MB', 'Only for Manitoba graduates'), must(d.gradYears <= 3, 'You must have graduated within 3 years'), offer('MB'), clb(7)], { sel: d.teer <= 3 && !is.food(d.noc) && !is.retail(d.noc) ? 1 : 3, note: 'The job must be on Manitoba’s in-demand list.' });
    add('mb-intern', 'Manitoba Graduate Internship Pathway', 'MB', [must(d.studyProv === 'MB' && d.er >= 6, 'Only for Manitoba master’s and PhD graduates'), need(false, 'A completed Mitacs internship in Manitoba')], { sel: 1, note: 'No job offer needed.' });
    add('mb-over', 'Manitoba Skilled Worker Overseas', 'MB', [must(d.relative === 'MB', 'You need a close relative or another Manitoba connection'), related(6, '6 months of full-time work in 5 years'), clb(4)], { sel: 2, note: 'No job offer needed.' });
    // Saskatchewan
    const sk60 = need(scores.SK.total >= 60, `60 points on the Saskatchewan grid (you have ${scores.SK.total})`), skOffer60 = need(scores.SK.total + (at('SK') ? 0 : 30) >= 60, '60 points on the Saskatchewan grid');
    const capped = is.food(d.noc) || is.retail(d.noc) || truck, health3 = d.noc[0] === '3';
    const skNote = (capped ? 'Your job type is capped. The employer must apply in a set intake (12–13 January 2027) and you need 6 months or less left on your permit. ' : '') + (inList('skOfferLimit', d.noc) ? 'Saskatchewan limits this job. Check the restricted list first. ' : '');
    const skJob = must(!inList('skOfferNo', d.noc), 'Saskatchewan does not accept this job'), skIn = must(!capped || d.permit !== 'none', 'Food, hotel, retail and trucking workers must already work in Saskatchewan'), skSel = capped ? 3 : 1;
    add('sk-stu', 'Saskatchewan Students', 'SK', [must(d.studyProv === 'SK', 'Only for Saskatchewan graduates'), skilled, skJob, offer('SK'), months('SK', 6, `780 hours of paid work in your field in Saskatchewan (about 6 months, you have ${mo('SK')})`)], { sel: skSel, note: skNote });
    const openPermit = grad || d.permit === 'open';
    add('sk-offer', 'Saskatchewan Employment Offer', 'SK', [skilled, must(!health3, 'Health workers must use the Health pathway'), must(!truck, 'Truck drivers must use Existing Work Permit'), skJob, skIn, offer('SK'), related(12), openPermit ? months('SK', 6, `6 months with the Saskatchewan employer, because you hold an open permit (you have ${mo('SK')})`) : need(true, ''), clb(4), skOffer60], { sel: skSel, score: at('SK') ? scores.SK : null, note: skNote });
    const noPg = must(!grad, 'Not open to post-graduation work permit holders');
    add('sk-demand', 'Saskatchewan Occupations In-Demand', 'SK', [noPg, skilled, must(!inList('skPoolNo', d.noc), 'This job is on the Excluded Occupation List'), related(12), clb(4), school(2, 'A post-secondary credential of 1 year or more'), sk60], { sel: 3, note: 'No job offer needed, but the province says no draws are scheduled.' });
    add('sk-work', 'Saskatchewan Existing Work Permit', 'SK', [must(d.permit === 'work', 'For employer-specific work permits only'), must(!health3 && d.noc !== '44101', 'Health workers must use the Health pathway'), skJob, offer('SK'), months('SK', 6, `780 hours with the employer (you have ${mo('SK')} months)`), d.teer >= 4 ? clb(4) : need(true, '')], { sel: skSel, note: skNote + (d.teer >= 4 ? 'TEER 4–5 needs an LMIA, Ukraine or Francophone Mobility permit.' : '') });
    const sector = n => need(mo('SK') >= 6 || d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0) >= 12, `6 months with the employer or 1 year of related work in ${n} years`, Math.min(6 - mo('SK'), 12 - d.skilledMonths));
    if (inList('skHealth', d.noc)) add('sk-health', 'Saskatchewan Health Talent Pathway', 'SK', [offer('SK'), sector(5), clb(5), ['33101', '33102', '33103', '33109', '44101'].includes(d.noc) ? school(2, 'A related program of 1 year (with 2 years of work) or any 2-year program') : school(3, 'A related 2-year diploma or degree')], { sel: 1, note: skNote });
    if (inList('skFarm', d.noc)) add('sk-farm', 'Saskatchewan Agriculture Talent Pathway', 'SK', [offer('SK'), sector(3), clb(4), school(1, 'A high school diploma')], { sel: 1 });
    if (inList('skTech', d.noc)) add('sk-tech', 'Saskatchewan Tech Talent Pathway', 'SK', [offer('SK'), sector(5), clb(5), school(3, 'A related 2-year diploma or degree')], { sel: 1 });
    // Alberta
    const abLang = clb(d.noc === '33102' ? 7 : d.teer <= 3 ? 5 : 4), abFull = 'No 2026 spaces are left. New ones are expected in early 2027.';
    const abWork = grad ? months('AB', 6, `6 months in a job in Alberta related to your studies (you have ${mo('AB')})`) : need(mo('AB') >= 12 || d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0) >= 24, `12 months in the job in Alberta (you have ${mo('AB')}), or 24 months in the same job anywhere in the last 30`, 12 - mo('AB'));
    add('ab-opp', 'Alberta Opportunity', 'AB', [must(!grad || (d.studyProv === 'AB' && d.pub), 'A post-graduation work permit counts only from an Alberta public institution'), must(d.permit !== 'open', 'Most open work permits, such as spousal permits, are not accepted'), must(!inList('abNo', d.noc), 'This job is on Alberta’s ineligible list'), { ...need(at('AB'), 'To be working full-time in Alberta when you apply'), there: true }, onPermit, abWork, abLang, school(1, 'A high school diploma')], { sel: 2, score: scores.AB, note: abFull + (d.noc === '42202' ? ' Early childhood educators need Level 2 or 3 certification.' : '') });
    add('ab-rural', 'Alberta Rural Renewal', 'AB', [must(!inList('abRuralNo', d.noc), 'This job is on Alberta’s ineligible list'), need(at('AB') && d.area !== 'core' && d.area !== 'near', 'A job offer and endorsement from a designated Alberta community'), need(d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0) >= 12, '12 months of related work in 18 months', 12 - d.skilledMonths - (d.teer > 3 ? d.jobMonths : 0)), { ...need(d.live === 'AB' || d.teer <= 3, 'Live and work in Alberta first, because TEER 4–5 workers elsewhere are not accepted', 6), there: true }, abLang, school(1, 'A high school diploma')], { sel: 2, score: scores.AB, cut: 52, label: 'Rural Renewal draw, 16 Dec 2026', note: abFull });
    const abSector = is.build(d.noc) || is.farm(d.noc) || is.air(d.noc), abNoEE = must(!inList('abNo', d.noc), 'This job is on Alberta’s ineligible list'), crs300 = need(C.total >= 300, `A CRS score of 300 (you have ${C.total})`);
    const abEE = { sel: 2, score: scores.AB, cut: 58, label: 'Priority sector draw, 17 Dec 2026', note: abFull };
    if (is.tech(d.noc)) add('ab-tech', 'Alberta Accelerated Tech Pathway', 'AB', [need(at('AB'), 'A job with an Alberta tech company'), poolC, crs300], { ...abEE, label: 'priority sector draw, 17 Dec 2026' });
    else if (['40040', '41310', '42100'].includes(d.noc)) add('ab-police', 'Alberta Law Enforcement Pathway', 'AB', [need(at('AB'), 'A job offer from an Alberta police service'), poolC, crs300], { sel: 1, note: abFull });
    else add('ab-ee', 'Alberta Express Entry', 'AB', [skilled, must(abSector, 'Draws cover construction, farming and aviation jobs only'), abNoEE, poolC, crs300], abEE);
    if (inList('abHealth', d.noc)) add('ab-health', 'Alberta Dedicated Health Care Pathway', 'AB', [offer('AB'), need(d.cert, 'Proof from the Alberta regulator that you can be licensed'), clb(5)], { sel: 1, note: abFull });
    if (inList('abTour', d.noc)) add('ab-tour', 'Alberta Tourism and Hospitality', 'AB', [must(d.permit === 'work', 'Only for people on an LMIA-based work permit'), need(at('AB'), 'A job with one approved Alberta tourism employer'), months('AB', 6), clb(4), school(1, 'A high school diploma')], { sel: 2, note: abFull });
    // British Columbia
    const bc = grids.BC(p), bcNote = bc.wageRoute ? 'Your wage meets the $47 an hour route used on 10 December.' : '';
    add('bc-sw', 'BC Skilled Worker', 'BC', [skilled, must(!inList('bcNo', d.noc), 'BC does not accept this job in any worker stream'), offer('BC'), related(24), clb(4)], { sel: 3, score: scores.BC, note: bcNote });
    if (d.noc[0] === '3' || ['41300', '41301', '42201'].includes(d.noc)) add('bc-health', 'BC Health Authority', 'BC', [need(at('BC'), 'An open-ended job with a BC public health authority, which must agree to support you'), clb(4)], { sel: 1, note: 'No points and no draw. You apply directly.' + (d.noc === '33102' ? ' Care aides must be on the BC registry.' : '') });
    // Territories
    add('yt-sw', 'Yukon Skilled Worker', 'YT', [skilled, need(at('YT'), 'A Yukon employer who applies for you'), related(12)], { sel: healthJob(d.noc) || mo('YT') >= 12 ? 2 : 3, note: 'Health care workers and people with a year in Yukon come first. Two intake windows a year. 2027 dates are not announced.' });
    add('yt-ci', 'Yukon Critical Impact Worker', 'YT', [semi, need(at('YT'), 'A Yukon employer who applies for you'), months('YT', 6, '6 months of work in the job. Sources disagree on whether it must be in Yukon, so plan to do it there'), clb(4)], { sel: 2, note: 'Two intake windows a year. 2027 dates are not announced.' });
    add('nt-sw', 'NWT Employer Driven: Skilled Worker', 'NT', [skilled, offer('NT'), onPermit, related(12)], { sel: 1, score: scores.NT, note: 'Next draw 20 January 2027.' });
    add('nt-el', 'NWT Employer Driven: Entry Level', 'NT', [semi, offer('NT'), months('NT', 12)], { sel: 1, score: scores.NT, note: 'Next draw 20 January 2027.' });
    if (d.fr >= 4) add('nt-fr', 'NWT Francophone Stream', 'NT', [offer('NT'), need(d.minEn >= 4, 'Test results in both French and English')], { sel: 1, note: 'First come, first served. No draw.' });
    // Quebec
    add(d.teer <= 2 ? 'qc-1' : 'qc-2', 'Quebec Skilled Worker Selection (PSTQ)', 'QC', [must(d.fr >= 4, 'French is essential'), need(d.fr >= (d.teer <= 2 ? 7 : 5), `Spoken French at level ${d.teer <= 2 ? 7 : 5}`), related(d.teer <= 2 ? 12 : 24), { ...need(d.teer <= 2 || (d.live === 'QC' && d.jobMonths + d.canMonths >= 12), '1 year of work in Quebec', 12), there: true }], { sel: 2, note: 'By invitation in Arrima.' });

    const rank = { yes: 0, near: 1, no: 2 };
    out.sort((a, b) => rank[a.status] - rank[b.status] || (a.wait + (a.sel - 1) * 6) - (b.wait + (b.sel - 1) * 6) || a.need - b.need);
    return { list: out, scores, d };
  }

  // Student planner: a new graduate with a PGWP, no job yet, choosing where to work.
  const FIELDS = {
    office: ['Bookkeeping or office admin', '12200', 27], business: ['Logistics, buying or finance', '12102', 31], tech: ['Software or IT', '21232', 42], nurse: ['Nursing or medical', '32101', 33],
    aide: ['Personal support or nurse aide', '33102', 24], child: ['Early childhood education', '42202', 25], trades: ['Skilled trades', '72200', 34],
    cook: ['Cook or restaurant', '63200', 19], retail: ['Retail or customer service', '64100', 18], truck: ['Truck driving', '73300', 27], farm: ['Farm or food processing', '85100', 20],
  };
  const LEVELS = { one: ['1-year certificate', 'one', '1'], two: ['2-year diploma', 'two', '2'], bach: ['Bachelor’s degree', 'bach', '3'], masters: ['Master’s degree', 'masters', 'm'], phd: ['PhD', 'phd', 'm'] };
  // Months of work needed, plus 6 if selection is competitive or 12 if the likely score is under the last cut-off.
  const byEffort = (a, b) => a.effort - b.effort || a.sel - b.sel || a.need - b.need;
  function effort(x, base, teer) {
    const y = { ...x };
    if (x.score && grids[x.prov]) {
      // Score on the first day the person can apply, or after 12 months if that is still too low.
      const cut = x.score.cut, had = base.offer === x.prov ? Number(base.jobMonths) || 0 : 0;
      const at = m => grids[x.prov]({ ...base, offer: x.prov, live: x.prov, jobMonths: had + m, canMonths: teer <= 3 ? Math.max(had + m, Number(base.canMonths) || 0) : 0, area: base.offer === x.prov ? base.area : 'other' });
      let t = x.wait, g = at(t);
      if (!cut || g.total < cut) { t = Math.max(12, x.wait); g = at(t); }
      y.proj = { value: g.total, cut, max: g.max, months: t };
      y.sel = !cut || g.total < cut ? (g.wageRoute ? 2 : 3) : g.total >= cut + g.max * .05 ? 1 : 2;
    } else if (x.score && x.prov === 'CA') {
      const t = Math.max(12, x.wait), g = crs({ ...base, offer: 'ON', jobMonths: t, canMonths: teer <= 3 ? t : 0 });
      y.proj = { value: g.total, cut: x.score.cut, max: 1200, months: t };
      y.sel = x.score.cut && g.total >= x.score.cut ? 2 : 3;
    }
    y.effort = (y.proj && y.sel < 3 ? y.proj.months : y.wait) + (y.sel - 1) * 6 + (y.there ? 6 : 0);
    return y;
  }
  function plan(st) {
    const f = FIELDS[st.field], l = LEVELS[st.level], c = Number(st.clb);
    const base = { ...DEFAULT, age: 24, partner: 'no', edu: l[1], studyProv: st.prov, studyLen: l[2], pub: true, grad: '1', creds: '1', permit: 'pgwp', live: st.prov, noc: f[1], canMonths: 0, forYears: 0, offer: '', jobMonths: 0, wage: f[2], income: f[2] * 2080, cert: false, test: 'clb', r: c, w: c, l: c, s: c, fr: st.fr ? 7 : 0, relative: '', sibling: false };
    const m = match(base), teer = Number(f[1][1]);
    const list = m.list.filter(x => x.status !== 'no' && !['spouse', 'fsw'].includes(x.id) && (st.fr || x.id !== 'french')).map(x => {
      const y = effort(x, base, teer);
      y.stay = x.prov === st.prov || (x.prov === 'ATL' && ATL.includes(st.prov));
      return y;
    }).sort(byEffort);
    return { stay: list.filter(x => x.stay), move: list.filter(x => !x.stay && x.prov !== 'CA'), fed: list.filter(x => x.prov === 'CA'), closed: m.list.filter(x => x.status === 'no' && x.prov !== 'CA') };
  }

  // What a single change would add to the CRS score.
  function advise(p) {
    const base = crs(p).total, d = derive(p), out = [];
    const tryIt = (label, change) => { const g = crs({ ...p, ...change }).total - base; if (g > 0) out.push([label, g]); };
    tryIt('Get a provincial nomination', { nominated: true });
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
  const WAGE = [48, 42, 30, 25, 21, 18];
  function teerRank(o) {
    const noc = /^\d{5}$/.test(o.noc || '') ? o.noc : '', teer = noc ? Number(noc[1]) : Number(o.teer), exp = Number(o.exp), inCanada = o.sit !== 'abroad', c = Number(o.clb) || 7, pg = o.sit === 'pgwp';
    const wage = Number(o.wage) || WAGE[teer];
    const base = { ...DEFAULT, age: 30, partner: 'no', edu: teer <= 1 ? 'bach' : teer <= 3 || pg ? 'two' : 'hs', studyProv: pg ? o.study : '', studyLen: pg ? (teer <= 1 ? '3' : '2') : '0', pub: true, grad: '1', creds: '1',
      permit: { work: 'work', pgwp: 'pgwp', open: 'open', abroad: 'none' }[o.sit], live: inCanada ? (pg ? o.study : '') : 'XX', noc, teer, canMonths: inCanada && teer <= 3 ? exp * 12 : 0, forYears: inCanada && teer <= 3 ? 0 : exp,
      offer: '', jobMonths: 0, wage, income: wage * 2080, area: 'other', cert: false, test: 'clb', r: c, w: c, l: c, s: c, fr: o.fr ? 7 : 0, sibling: false, relative: '' };
    const list = match(base).list, aip = list.find(x => x.id === 'aip');
    const rows = ranked.map(k => {
      const routes = list.filter(x => x.prov === k && x.status !== 'no').map(x => effort(x, base, teer));
      if (ATL.includes(k) && aip.status !== 'no' && !aipNo(k, noc) && !(k === 'NB' && !inCanada)) routes.push({ ...effort({ ...aip, sel: aipSel(k, noc, 0), note: (aip.note.startsWith('Work') ? 'Work you did outside Atlantic Canada counts. ' : '') + aipWhy[k] }, base, teer), prov: k });
      if (G.RCIP[k]) routes.push({ id: 'rcip', name: 'Rural Community Immigration Program', prov: k, status: 'near', wait: exp >= 1 ? 0 : 12, sel: 3, need: 2, effort: (exp >= 1 ? 0 : 12) + 25, miss: [`A job with a designated employer in ${G.RCIP[k]}`], note: 'Opens 1 January 2027. Each community sets its own priority jobs.' });
      routes.sort(byEffort);
      const closed = list.filter(x => x.prov === k && x.status === 'no').map(x => ({ name: x.name, id: x.id, why: x.miss[0] }));
      const own = routes.filter(x => x.id !== 'rcip'), best = routes[0], v = parts(k);
      const ease = best ? Math.max(0, 100 - best.effort * 100 / 36) : 0, choice = Math.min(3, own.length) / 3 * 100;
      return { k, routes, closed, best, onlyRural: !own.length && routes.length > 0, score: best ? ease * .55 + choice * .15 + v.size * .15 + v.rate * .15 : 0, ease };
    });
    rows.sort((a, b) => b.score - a.score);
    return { rows, teer, noc, base, qc: list.find(x => x.prov === 'QC') };
  }

  // Start-here planner: a short set of plain answers turned into one plan and its backups.
  const ENG = { 0: 5, 4: 4, 5: 5, 6: 6, 7: 7, 9: 9 };
  function myPlan(w) {
    const noc = /^\d{5}$/.test(w.noc || '') ? w.noc : '', teer = noc ? Number(noc[1]) : Number(w.teer), inCanada = w.where !== 'abroad', months = Number(w.exp) || 0, c = ENG[w.clb] || 5;
    const studied = ['pgwp', 'study'].includes(w.where), working = inCanada && w.where !== 'study' && months > 0 && !!w.prov && w.prov !== 'NU';
    const p = { ...DEFAULT, age: Number(w.age) || 28, partner: w.tie === 'spouse' ? 'cit' : 'no', edu: w.edu || (teer <= 1 ? 'bach' : teer <= 3 || studied ? 'two' : 'hs'), studyProv: studied ? w.study : '', studyLen: studied ? '2' : '0', pub: true, grad: '1', creds: '1',
      permit: { work: 'work', pgwp: 'pgwp', study: 'study', open: 'open', abroad: 'none' }[w.where], live: inCanada ? w.prov : 'XX', noc, teer, offer: working ? w.prov : '', jobMonths: working ? months : 0,
      canMonths: working && teer <= 3 ? months : 0, forYears: working ? 0 : Math.floor(months / 12), wage: WAGE[teer], income: working ? WAGE[teer] * 2080 * Math.min(1, months / 12) : 0, area: 'other', cert: false, test: 'clb', r: c, w: c, l: c, s: c, fr: Number(w.fr) || 0, sibling: false, relative: w.tie === 'mb' ? 'MB' : '' };
    const m = match(p), stayOnly = w.move === 'no' && inCanada, here = inCanada ? w.prov : '';
    const near = x => !here || x.prov === here || x.prov === 'CA' || (x.prov === 'ATL' && ATL.includes(here));
    const routes = m.list.filter(x => x.status !== 'no' && !['fsw', 'fst'].includes(x.id) && !x.id.startsWith('cat-') && (x.id !== 'fcip' || p.fr >= 5) && (x.id !== 'french' || p.fr >= 7)).map(x => {
      const y = effort(x, p, teer); y.here = here && near(y) && y.prov !== 'CA';
      if (x.id === 'rcip' || x.id === 'fcip') { y.sel = 3; y.effort += 19; }
      if (here && !y.here && y.prov !== 'CA') y.effort += 3; // moving has a cost of its own
      return y;
    }).filter(x => !stayOnly || near(x)).sort(byEffort);
    const fed = m.list.find(x => x.id === 'cec'), sure = routes.filter(x => x.prov !== 'CA' || x.sel < 3);
    const best = m.list.find(x => x.id === 'spouse' && x.status === 'yes') || sure[0] || routes[0] || null;
    const seen = new Set(best ? [best.prov] : []), back = [];
    for (const x of sure) if (best && x.id !== best.id && !seen.has(x.prov) && back.length < 3) { seen.add(x.prov); back.push(x); }
    return { p, teer, best, back, routes, crs: m.scores.crs.total, fed, here };
  }

  // Permit planner: put real dates on each route and compare them with the day the permit ends. All dates are whole days (UTC).
  const H = typeof LEARN !== 'undefined' ? LEARN : require('./data-learn.js');
  const DAY = 864e5, toDay = t => { const [y, m, d] = t.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; }, yearOf = n => new Date(n * DAY).getUTCFullYear(), M30 = 30.44;
  // Our own planning numbers, used only where nobody publishes one. Provinces that do publish take 2 weeks to 3 months.
  const GUESS = { job: [30, 90], decide: [60, 120], papers: [14, 30], send: [14, 30], receipt: [30, 90] };
  const LMIA_WAIT = [H.lmia.ads[0] + Math.round(H.lmia.low * 7 / 5), H.lmia.ads[1] + Math.round(H.lmia.high * 7 / 5)];
  const pace = x => H.pace[x.id] || H.pace[x.prov] || null;
  function schedule(x, w, p, today, end) {
    const capped = x.prov === 'SK' && x.sel === 3; // food, hotel, retail and trucking: set intakes, and 6 months or less left on the permit
    const pc = capped ? { ...pace(x), windows: ['01-12', '05-12', '09-12'] } : pace(x) || { gap: 0 }, g = G.get(x.id), steps = [[], []], at = [today, today], fed = x.prov === 'CA';
    const add = (label, a, b, fact) => { at[0] += a; at[1] += b; steps[0].push([label, at[0], fact]); steps[1].push([label, at[1], fact]); };
    const wait = Math.round(x.wait * M30), newJob = g && g.offer === 'job' && p.offer !== x.prov && !(x.prov === 'ATL' && ATL.includes(p.offer));
    if (x.id === 'spouse') { add('Send the sponsorship and PR application', 30, 60, 0); add('Get IRCC’s receipt, then ask for an open work permit', ...GUESS.receipt, 0); }
    else {
      if (newJob) {
        if (w.where === 'work' && x.local) add('Find a new employer and get an LMIA and a new permit', GUESS.job[0] + LMIA_WAIT[0], GUESS.job[1] + LMIA_WAIT[1], 0);
        else add(x.prov === 'ATL' ? 'Find a job with a designated employer' : x.prov === 'RUR' ? 'Find a job with a designated employer in the community' : x.id === 'ab-rural' ? 'Find a full-time job in a designated community' : 'Find a full-time job in the province', ...GUESS.job, 0);
      }
      if (wait > 0) { const left = x.local && newJob ? [wait, wait] : [Math.max(0, wait - (at[0] - today)), Math.max(0, wait - (at[1] - today))]; add(fed ? 'Reach 1 year of skilled work' : `Finish the ${x.wait} months of work it asks for`, ...left, 1); }
      if (x.id === 'ab-rural') add('Get the community’s endorsement letter', 14, 45, 0);
      if (pc.windows) { const next = n => { for (let y = yearOf(n); ; y++) for (const t of pc.windows) { const d = toDay(`${y}-${t}`); if (d >= n) return d; } }; const soon = capped ? end - 183 : 0, a = next(Math.max(at[0] + 7, soon)), b = next(Math.max(at[1] + 7, soon, a + 1)); add(capped ? 'Employer applies in a set intake (January, May and September)' : 'Employer applies in the next intake (2026 dates repeated)', a - at[0], b - at[1], 0); }
      if (pc.before) add('Province approves the job (Employer Position Assessment)', ...pc.before, 1);
      if (pc.gap) {
        const first = n => { const y = yearOf(n), f = pc.first && y > 2026 ? toDay(`${y}-${pc.first}`) : 0; return Math.max(n, f); };
        const a = first(at[0] + pc.gap), b = Math.max(first(at[1] + pc.max + pc.gap), a);
        add(fed ? 'Be invited in an Express Entry round' : 'Be picked in a round', a - at[0], b - at[1], pc.guess ? 0 : 1);
      }
      if (fed) { add('Send the PR application', 30, 60, 1); add('Get IRCC’s receipt, then ask for a bridging permit', ...GUESS.receipt, 0); }
      else {
        steps[0].apply = at[0]; steps[1].apply = at[1];
        if (!['rcip', 'fcip'].includes(x.id)) add('Send the full application', ...GUESS.papers, 0);
        const known = pc.decide; add(x.prov === 'QC' ? 'Quebec issues the selection certificate' : x.prov === 'RUR' ? 'Community recommends you' : x.prov === 'ATL' ? 'Province endorses you' : 'Province nominates you', known || GUESS.decide[0], pc.slow || (known ? Math.round(known * 1.5) : GUESS.decide[1]), known && !pc.guess ? 1 : 0);
        steps[0].win = at[0]; steps[1].win = at[1];
        add(x.prov === 'ATL' || x.prov === 'RUR' ? 'Ask for the program’s work permit' : 'Send the PR application and ask for a nominee or bridging permit', ...GUESS.send, 0);
      }
    }
    const months = x.id === 'spouse' ? 27 : x.id === 'cec' ? 6 : x.id === 'french' ? 6 : (H.irccId[x.id] || H.ircc[g.after] || [null])[0];
    return { best: steps[0], slow: steps[1], safe: at, win: [steps[0].win || at[0], steps[1].win || at[1]], pr: months ? at[0] + Math.round(months * M30) : null, prSlow: months ? at[1] + Math.round((g && g.after === 'both' ? 13 : months) * M30) : null, left: pc.left || 0 };
  }
  function permitPlan(w, expiry, today) {
    const end = toDay(expiry), now = toDay(today), r = myPlan(w), out = [];
    for (const x of r.routes) {
      if (['qc-4'].includes(x.id)) continue;
      const s = schedule(x, w, r.p, now, end), early = i => s.left && x.prov === 'NL' && s[i ? 'slow' : 'best'].apply + s.left > end;
      const ok = i => s.safe[i] <= end && !early(i);
      const status = ok(1) ? 'safe' : ok(0) ? 'tight' : 'late';
      out.push({ ...x, ...s, status, short: Math.max(0, s.safe[0] - end), early: early(0), spare: [end - s.safe[0], end - s.safe[1]] });
    }
    const order = { safe: 0, tight: 1, late: 3 }, key = x => (order[x.status] + (x.sel === 3 ? 2 : 0)) * 1e5 + x.safe[0] + (r.here && !x.here && x.prov !== 'CA' ? 30 : 0);
    out.sort((a, b) => key(a) - key(b));
    const ads = H.lmia.ads[0], lm = w.teer <= 3 || (w.noc && +w.noc[1] <= 3) ? H.lmia.high : H.lmia.low;
    return { end, now, days: end - now, list: out, best: out[0] || null, plan: r, lmiaStart: [end - ads - Math.round(H.lmia.low * 7 / 5), end - ads - Math.round(H.lmia.high * 7 / 5)], ask30: end - 30, two: end - 14, restore: end + 90, lmiaDays: lm };
  }

  return { aipNo, aipSel, permitPlan, toDay, GUESS, LMIA_WAIT, myPlan, teerRank, findNoc, JOBS, DEFAULT, TESTS, FIELDS, LEVELS, plan, derive, crs, fsw, grids, match, advise, toClb, stats, ranked, rank, parts, MEASURES, PRESETS, is };
})();
if (typeof module !== 'undefined') module.exports = CALC;
