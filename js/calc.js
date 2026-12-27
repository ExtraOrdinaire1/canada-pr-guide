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
    food: n => /^(6003[01]|6202[02]|62200|6320[012]|64300|65200|65201|65210)$/.test(n),
    retail: n => /^(60020|62010|64100|65100|65102)$/.test(n),
    truck: n => /^7330\d$/.test(n),
    air: n => /^(72404|72600)$/.test(n),
    trade: n => /^(72[0-5]\d{2}|7[3]\d{3}|82\d{3}|83\d{3}|92\d{3}|93[013-9]\d{2}|6320\d|62200)$/.test(n),
  };

  // New Brunswick, notice of 3 February 2026: these jobs are refused in hotels and restaurants, or everywhere.
  const NB_FOOD = '60030 62020 62021 62024 62200 63200 63202 64300 64301 64314 65200 65201 65310'.split(' ');
  const NB_NEVER = '14400 60020 62010 62101 63201 64100 64409 65100 65101 65102 65202 94142'.split(' ');

  function derive(p) {
    p = { ...DEFAULT, ...p };
    const noc = String(p.noc || '').trim();
    const valid = /^\d{5}$/.test(noc);
    const teer = valid ? Number(noc[1]) : 3;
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
      if (is.health(d.noc)) { cut = 72; label = 'health care draw, 17 Dec 2026'; }
      else if (is.care(d.noc)) { cut = 87; label = 'childcare draw, 17 Dec 2026'; }
      else if (is.build(d.noc)) { cut = 87; label = 'construction draw, 17 Dec 2026'; }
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
  };

  // Each route is a list of conditions. A hard miss closes the route, a soft miss is something the person can still get.
  function match(p) {
    const d = derive(p), out = [], scores = { crs: crs(p), fsw: fsw(p), ON: grids.ON(p), BC: grids.BC(p), AB: grids.AB(p), SK: grids.SK(p), MB: grids.MB(p) };
    const grad = d.permit === 'pgwp' || d.permit === 'study';
    const at = x => d.offer === x, mo = x => at(x) ? d.jobMonths : 0;
    const need = (ok, text, wait = 0) => ({ ok: !!ok, text, wait, hard: false });
    const must = (ok, text) => ({ ok: !!ok, text, wait: 0, hard: true });
    const offer = x => need(at(x), `A full-time job offer in ${R.prov[x].name}`);
    const months = (x, n, text) => need(mo(x) >= n, text || `${n} months in the job in ${R.prov[x].name} (you have ${mo(x)})`, n - mo(x));
    const clb = n => need(d.best >= n, `CLB ${n} in all four abilities (your lowest is ${d.best})`);
    const school = (n, text) => need(d.er >= n, text);
    const skilled = must(d.teer <= 3, 'This route needs a TEER 0–3 job');
    const semi = must(d.teer >= 4, 'This route is for TEER 4–5 jobs');
    const related = (n, text) => need(d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0) >= n, text || `${n / 12} year${n > 12 ? 's' : ''} of related work experience`, n - d.skilledMonths - (d.teer > 3 ? d.jobMonths : 0));
    const noFood = must(!is.food(d.noc), 'Food and accommodation employers are not accepted');
    const pgwp = need(d.permit === 'pgwp', 'A post-graduation work permit');
    const add = (id, name, prov, conds, o = {}) => {
      const miss = conds.filter(c => !c.ok), hard = miss.filter(c => c.hard);
      const status = hard.length ? 'no' : miss.length ? 'near' : 'yes';
      const sc = o.score ? { value: o.score.total, cut: o.score.cut, max: o.score.max, label: o.score.label } : null;
      if (sc && o.cut !== undefined) { sc.cut = o.cut; sc.label = o.label; }
      out.push({ id, name, prov, status, miss: (hard.length ? hard : miss).map(c => c.text), wait: Math.max(0, ...miss.map(c => c.wait)), need: miss.length, note: o.note || '', score: sc, sel: o.sel || 2 });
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
    const waiver = ATL.includes(d.studyProv) && d.len >= 2 && d.pub && d.gradYears <= 2;
    add('aip', 'Atlantic Immigration Program', 'ATL', [must(d.teer <= 4, 'TEER 5 jobs are not accepted'), need(!!ATL.includes(d.offer), 'A job offer from a designated employer in an Atlantic province'),
      need(waiver || d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0) >= 12, '1,560 hours of related work (1 year). Recent graduates of Atlantic 2-year programs can skip this', 12 - d.skilledMonths - (d.teer > 3 ? d.jobMonths : 0)),
      clb(d.teer <= 3 ? 5 : 4), school(d.teer <= 1 ? 2 : 1, d.teer <= 1 ? 'A post-secondary credential of 1 year or more' : 'A high school diploma')],
      { sel: 2, note: (waiver ? 'Your Atlantic diploma waives the work rule if the program was 2 years or longer and you lived there 16 of the 24 months before graduating. ' : '') + (atl === 'NB' ? 'New Brunswick is not designating new employers for now. ' : '') + 'IRCC takes about 25 months.' });
    add('rcip', 'Rural Community Immigration Program', 'RUR', [need(false, 'A job offer from a designated employer in one of 14 communities, plus the community’s recommendation'), related(12, '1 year of related work in 3 years. Graduates of a school in the community can skip this'), clb(d.teer <= 1 ? 6 : d.teer <= 3 ? 5 : 4), school(1, 'A high school diploma')], { sel: 2, note: 'Opens 1 January 2027. Accepts every TEER level.' });
    add('fcip', 'Francophone Community Immigration Pilot', 'RUR', [must(d.fr >= 4, 'You need French'), need(false, 'A job offer from a designated employer in one of 6 communities, plus a recommendation'), need(d.fr >= 5, 'French at NCLC 5')], { sel: 2 });

    // New Brunswick
    const nbFood = must(!NB_FOOD.includes(d.noc), 'Hotel and restaurant jobs are not accepted'), nbJob = must(!NB_NEVER.includes(d.noc), 'New Brunswick is not inviting people in this job');
    add('nb-exp', 'NB Skilled Worker: NB Experience', 'NB', [nbFood, nbJob, offer('NB'), months('NB', 6), clb(4), school(1, 'A high school diploma'), must(d.age >= 19, 'You must be 19 or older')], { sel: 1, note: 'The rules do not mention where you studied. Confirm your permit is accepted.' });
    add('nb-grad', 'NB Skilled Worker: NB Graduates', 'NB', [must(d.studyProv === 'NB', 'Only for graduates of New Brunswick schools'), nbFood, nbJob, offer('NB'), need(d.live === 'NB', '6 months living in New Brunswick', 6), clb(4)], { sel: 1 });
    add('nb-ee', 'NB Express Entry: Employment in NB', 'NB', [skilled, nbFood, nbJob, offer('NB'), months('NB', 12), clb(7), must(d.age >= 19 && d.age <= 55, 'Age must be 19 to 55')], { sel: 1, note: 'Also needs 67 of 100 on New Brunswick’s grid.' });
    // Nova Scotia
    const teer5 = must(!(grad && d.teer === 5), 'TEER 5 work on a PGWP is not accepted');
    add('ns-sw', 'NS Skilled Worker', 'NS', [noFood, teer5, offer('NS'), d.teer <= 3 ? related(12) : months('NS', 6), clb(d.teer <= 3 ? 5 : 4), school(1, 'A high school diploma'), must(d.age >= 21 && d.age <= 55, 'Age must be 21 to 55')], { sel: 2, note: 'Health care and skilled trades are chosen first.' });
    add('ns-grad', 'NS Graduate', 'NS', [must(d.studyProv === 'NS', 'Only for Nova Scotia graduates'), must(['32102', '32124', '33102', '42202'].includes(d.noc), 'Open to four health and childcare jobs only'), offer('NS')], { sel: 1 });
    add('ns-ee', 'Nova Scotia Express Entry', 'NS', [skilled, must(!grad || d.studyProv === 'NS', 'PGWP work counts only if you studied in Nova Scotia'), months('NS', 12), clb(cecLang), must(d.age >= 21 && d.age <= 55, 'Age must be 21 to 55')], { sel: 2 });
    // Prince Edward Island
    add('pe-grad', 'PEI International Graduate', 'PE', [must(d.studyProv === 'PE', 'Only for PEI graduates'), pgwp, offer('PE')], { sel: 1, note: 'Needs a publicly funded PEI school.' });
    add('pe-sw', 'PEI Skilled Worker', 'PE', [skilled, offer('PE')], { sel: d.studyProv === 'PE' ? 2 : 3, note: 'Island graduates and priority sectors are chosen first. Also needs 50 points on PEI’s own grid. No minimum work time was stated in the pages we read.' });
    add('pe-cw', 'PEI Critical Worker', 'PE', [semi, offer('PE'), months('PE', 6)], { sel: 2, note: 'Sales and service jobs have low priority.' });
    // Newfoundland and Labrador
    add('nl-grad', 'NL International Graduate', 'NL', [must(grad, 'For people with a post-graduation work permit'), pgwp, must(d.teer <= 4, 'TEER 5 jobs are not accepted'), offer('NL'), d.studyProv === 'NL' ? need(true, '') : months('NL', 12, `1 year of work in Newfoundland and Labrador, in a job directly related to your studies (you have ${mo('NL')} months)`)], { sel: 1, note: 'Your permit needs at least 4 months left.' });
    add('nl-sw', 'NL Skilled Worker', 'NL', [must(!grad, 'Not open to PGWP holders, who use International Graduate'), offer('NL')], { sel: 1 });
    add('nl-ee', 'NL Express Entry Skilled Worker', 'NL', [skilled, offer('NL'), school(2, 'A post-secondary credential'), poolC], { sel: 1, note: 'Also needs 67 points on the province’s grid.' });
    // Ontario
    const onGrad = d.studyProv === 'ON' && d.len >= 2 && d.gradYears <= 3, onN = onGrad ? 3 : 6;
    const onOk = d.cert || d.skilledMonths >= 24 || mo('ON') >= onN;
    add('on-03', 'Ontario Workforce Priority: TEER 0–3', 'ON', [skilled, offer('ON'), need(onOk, `${onN} months in the job in Ontario (you have ${mo('ON')}), or 2 years in the occupation`, onN - mo('ON')), onGrad ? need(true, '') : clb(6), school(2, 'A post-secondary credential of 1 year or more')], { sel: 3, score: scores.ON, note: 'Everyone invited so far had at least 12 months with the employer.' });
    add('on-45', 'Ontario Workforce Priority: TEER 4–5', 'ON', [semi, offer('ON'), months('ON', 9), clb(4), school(1, 'A high school diploma')], { sel: 3, score: scores.ON, note: 'Only health care and French-speaking candidates have been drawn.' });
    // Manitoba
    const mbN = d.studyProv && d.studyProv !== 'MB' ? 12 : 6;
    add('mb-sw', 'Skilled Worker in Manitoba', 'MB', [offer('MB'), months('MB', mbN), clb(4)], { sel: 2, score: scores.MB, note: mbN === 12 ? 'You need 12 months, not 6, because you studied in another province.' : '' });
    add('mb-career', 'Manitoba Career Employment Pathway', 'MB', [must(d.studyProv === 'MB', 'Only for Manitoba graduates'), must(d.gradYears <= 3, 'You must have graduated within 3 years'), offer('MB'), clb(7)], { sel: d.teer <= 3 && !is.food(d.noc) && !is.retail(d.noc) ? 1 : 3, note: 'The job must be on Manitoba’s in-demand list.' });
    add('mb-intern', 'Manitoba Graduate Internship Pathway', 'MB', [must(d.studyProv === 'MB' && d.er >= 6, 'Only for Manitoba master’s and PhD graduates'), need(false, 'A completed Mitacs internship in Manitoba')], { sel: 1, note: 'No job offer needed.' });
    add('mb-over', 'Manitoba Skilled Worker Overseas', 'MB', [must(d.relative === 'MB', 'You need a close relative or another Manitoba connection'), related(6, '6 months of full-time work in 5 years'), clb(4)], { sel: 2, note: 'No job offer needed.' });
    // Saskatchewan
    const sk60 = need(scores.SK.total >= 60, `60 points on the Saskatchewan grid (you have ${scores.SK.total})`);
    const skOffer60 = need(scores.SK.total + (at('SK') ? 0 : 30) >= 60, '60 points on the Saskatchewan grid');
    const capped = is.food(d.noc) || is.retail(d.noc) || is.truck(d.noc), skNote = capped ? 'Your job type is capped, so apply in a set intake (12–13 January 2027).' : '';
    add('sk-stu', 'Saskatchewan Students', 'SK', [must(d.studyProv === 'SK', 'Only for Saskatchewan graduates'), skilled, offer('SK'), months('SK', 6, `780 hours of paid work in your field in Saskatchewan (about 6 months, you have ${mo('SK')})`)], { sel: 1, note: skNote });
    add('sk-offer', 'Saskatchewan Employment Offer', 'SK', [skilled, offer('SK'), related(12), clb(4), skOffer60], { sel: 1, score: at('SK') ? scores.SK : null, note: skNote });
    const noPg = must(!grad, 'Not open to post-graduation work permit holders');
    add('sk-demand', 'Saskatchewan Occupations In-Demand', 'SK', [noPg, skilled, must(!capped, 'Food, retail and trucking jobs are not accepted here'), related(12), clb(4), school(2, 'A post-secondary credential of 1 year or more'), sk60], { sel: 2, score: scores.SK, note: 'No job offer needed. Your occupation must not be on the excluded list.' });
    add('sk-work', 'Saskatchewan Existing Work Permit', 'SK', [must(d.permit === 'work', 'For employer-specific work permits only'), offer('SK'), months('SK', 6, `780 hours with the employer (you have ${mo('SK')} months)`), clb(4)], { sel: 1, note: skNote });
    const sector = n => need(mo('SK') >= 6 || d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0) >= 12, `6 months with the employer or 1 year of related work in ${n} years`, Math.min(6 - mo('SK'), 12 - d.skilledMonths));
    if (is.health(d.noc)) add('sk-health', 'Saskatchewan Health Talent Pathway', 'SK', [offer('SK'), sector(5), clb(5), school(2, 'A related post-secondary credential')], { sel: 1 });
    if (is.farm(d.noc)) add('sk-farm', 'Saskatchewan Agriculture Talent Pathway', 'SK', [offer('SK'), sector(3), clb(4), school(1, 'A high school diploma')], { sel: 1 });
    if (is.tech(d.noc)) add('sk-tech', 'Saskatchewan Tech Talent Pathway', 'SK', [offer('SK'), sector(5), clb(5), school(2, 'A related post-secondary credential')], { sel: 1 });
    // Alberta
    const abLang = clb(d.noc === '33102' ? 7 : d.teer <= 3 ? 5 : 4), abFull = 'No 2026 spaces are left. New ones are expected in early 2027.';
    const abWork = grad ? months('AB', 6, `6 months in a job in Alberta related to your studies (you have ${mo('AB')})`) : need(mo('AB') >= 12 || d.skilledMonths >= 24, `12 months in the job in Alberta (you have ${mo('AB')}), or 24 months in Canada or abroad`, 12 - mo('AB'));
    add('ab-opp', 'Alberta Opportunity', 'AB', [must(!grad || (d.studyProv === 'AB' && d.pub), 'A post-graduation work permit counts only from an Alberta public institution'), offer('AB'), abWork, abLang, school(1, 'A high school diploma')], { sel: 2, score: scores.AB, note: abFull });
    add('ab-rural', 'Alberta Rural Renewal', 'AB', [need(at('AB') && d.area !== 'core' && d.area !== 'near', 'A job offer and endorsement from a designated Alberta community'), need(d.skilledMonths + (d.teer > 3 ? d.jobMonths : 0) >= 12, '12 months of related work in 18 months', 12 - d.skilledMonths - (d.teer > 3 ? d.jobMonths : 0)), need(d.live === 'AB' || d.teer <= 3, 'Live in Alberta first, because TEER 4–5 workers elsewhere are not accepted'), abLang, school(1, 'A high school diploma')], { sel: 2, score: scores.AB, cut: 52, label: 'Rural Renewal draw, 16 Dec 2026', note: abFull });
    const abSector = is.health(d.noc) || is.tech(d.noc) || is.build(d.noc) || is.farm(d.noc) || is.air(d.noc) || d.noc === '42100';
    add('ab-ee', 'Alberta Express Entry', 'AB', [must(abSector, 'Draws cover priority sectors only: health, tech, construction, farming, aviation and police'), poolC, need(C.total >= 300, `A CRS score of 300 (you have ${C.total})`)], { sel: 2, score: scores.AB, cut: 58, label: 'Priority sector draw, 17 Dec 2026', note: abFull });
    if (is.health(d.noc)) add('ab-health', 'Alberta Dedicated Health Care Pathway', 'AB', [offer('AB'), clb(d.noc === '33102' ? 7 : 5)], { sel: 2, note: abFull });
    // British Columbia
    const bc = grids.BC(p), bcNote = bc.wageRoute ? 'Your wage meets the $47 an hour route used on 10 December.' : '';
    add('bc-sw', 'BC Skilled Worker', 'BC', [skilled, offer('BC'), related(24), clb(4)], { sel: 3, score: scores.BC, note: bcNote });
    if (is.health(d.noc)) add('bc-health', 'BC Health Authority', 'BC', [skilled, need(at('BC'), 'An open-ended job offer from a BC health authority'), clb(4)], { sel: 2, score: scores.BC });
    // Territories
    add('yt-sw', 'Yukon Skilled Worker', 'YT', [skilled, need(at('YT'), 'A Yukon employer who applies for you'), related(12)], { sel: 2, note: 'Two intake windows a year. 2027 dates are not announced.' });
    add('yt-ci', 'Yukon Critical Impact Worker', 'YT', [semi, need(at('YT'), 'A Yukon employer who applies for you'), related(6, '6 months of related work'), clb(4)], { sel: 2, note: 'Two intake windows a year. 2027 dates are not announced.' });
    add('nt-sw', 'NWT Employer Driven: Skilled Worker', 'NT', [skilled, offer('NT'), related(12)], { sel: 1, note: 'Next draw 20 January 2027.' });
    add('nt-el', 'NWT Employer Driven: Entry Level', 'NT', [semi, offer('NT'), months('NT', 12)], { sel: 1, note: 'Next draw 20 January 2027.' });
    // Quebec
    add('qc', 'Quebec Skilled Worker Selection (PSTQ)', 'QC', [must(d.fr >= 4, 'French is essential'), need(d.fr >= (d.teer <= 2 ? 7 : 5), `Spoken French at level ${d.teer <= 2 ? 7 : 5}`), related(d.teer <= 2 ? 12 : 24)], { sel: 2, note: 'By invitation in Arrima.' });

    const rank = { yes: 0, near: 1, no: 2 };
    out.sort((a, b) => rank[a.status] - rank[b.status] || (a.wait + (a.sel - 1) * 6) - (b.wait + (b.sel - 1) * 6) || a.need - b.need);
    return { list: out, scores, d };
  }

  // Student planner: a new graduate with a PGWP, no job yet, choosing where to work.
  const FIELDS = {
    office: ['Office, accounting or business', '12200', 27], tech: ['Software or IT', '21232', 42], nurse: ['Nursing or medical', '32101', 33],
    aide: ['Personal support or nurse aide', '33102', 24], child: ['Early childhood education', '42202', 25], trades: ['Skilled trades', '72200', 34],
    cook: ['Cook or restaurant', '63200', 19], retail: ['Retail or customer service', '64100', 18], truck: ['Truck driving', '73300', 27], farm: ['Farm or food processing', '85100', 20],
  };
  const LEVELS = { one: ['1-year certificate', 'one', '1'], two: ['2-year diploma', 'two', '2'], bach: ['Bachelor’s degree', 'bach', '3'], masters: ['Master’s degree', 'masters', 'm'], phd: ['PhD', 'phd', 'm'] };
  function plan(st) {
    const f = FIELDS[st.field], l = LEVELS[st.level], c = Number(st.clb);
    const base = { ...DEFAULT, age: 24, partner: 'no', edu: l[1], studyProv: st.prov, studyLen: l[2], pub: true, grad: '1', creds: '1', permit: 'pgwp', live: st.prov, noc: f[1], canMonths: 0, forYears: 0, offer: '', jobMonths: 0, wage: f[2], income: f[2] * 2080, cert: false, test: 'clb', r: c, w: c, l: c, s: c, fr: st.fr ? 7 : 0, relative: '', sibling: false };
    const m = match(base), teer = Number(f[1][1]);
    const list = m.list.filter(x => x.status !== 'no' && !['spouse', 'fsw'].includes(x.id) && (st.fr || x.id !== 'french')).map(x => {
      const y = { ...x };
      if (x.score && grids[x.prov]) {
        // Score on the first day the person can apply, or after 12 months if that is still too low.
        const cut = x.score.cut, at = m => grids[x.prov]({ ...base, offer: x.prov, live: x.prov, jobMonths: m, canMonths: teer <= 3 ? m : 0, area: 'other' });
        let t = x.wait, g = at(t);
        if (!cut || g.total < cut) { t = Math.max(12, x.wait); g = at(t); }
        y.proj = { value: g.total, cut, max: g.max, months: t };
        y.sel = !cut || g.total < cut ? 3 : g.total >= cut + g.max * .05 ? 1 : 2;
      } else if (x.score && x.prov === 'CA') {
        const t = Math.max(12, x.wait), g = crs({ ...base, offer: 'ON', jobMonths: t, canMonths: teer <= 3 ? t : 0 });
        y.proj = { value: g.total, cut: x.score.cut, max: 1200, months: t };
        y.sel = x.score.cut && g.total >= x.score.cut ? 2 : 3;
      }
      y.stay = x.prov === st.prov || (x.prov === 'ATL' && ATL.includes(st.prov));
      y.effort = (y.proj && y.sel < 3 ? y.proj.months : y.wait) + (y.sel - 1) * 6;
      return y;
    }).sort((a, b) => a.effort - b.effort || a.sel - b.sel || a.need - b.need);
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

  return { DEFAULT, TESTS, FIELDS, LEVELS, plan, derive, crs, fsw, grids, match, advise, toClb, stats, ranked, rank, parts, MEASURES, PRESETS, is };
})();
if (typeof module !== 'undefined') module.exports = CALC;
