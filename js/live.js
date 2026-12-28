// Turns the numbers that tools/update.py reads every day (data-live.js) into what the scores, rules and pages need.
// None of these facts is typed in anywhere else, so a new round or a new year changes the whole site at once.
const NOW = (() => {
  const L = typeof LIVE !== 'undefined' ? LIVE : require(process.env.LIVE_FILE || './data-live.js');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const n0 = x => Math.round(x).toLocaleString('en-CA'), num = iso => Date.parse(iso + 'T00:00:00Z') / 864e5, back = (iso, days) => new Date((num(iso) - days) * 864e5).toISOString().slice(0, 10);
  const day = iso => `${+iso.slice(8)} ${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`, short = iso => day(iso).slice(0, -5), long = iso => `${+iso.slice(8)} ${FULL[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
  const listOf = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
  const middle = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

  // ---------- Express Entry ----------
  const year = back(L.checked, 365), rounds = L.ee.rounds.filter(r => r[1] > year).map(([no, d, t, i, c]) => ({ no, d, t, i, c }));
  const cut = t => (L.ee.last[t] || [0])[0], cutDay = t => L.ee.last[t] ? day(L.ee.last[t][1]) : '';
  function pace(t) { const l = rounds.filter(r => r.t === t).map(r => num(r.d)), gaps = l.slice(1).map((x, i) => l[i] - x); return { n: l.length, gap: gaps.length ? middle(gaps) : null, max: gaps.length ? Math.max(...gaps) : null }; }
  const often = t => { const p = pace(t); return p.n > 1 ? `${p.n} rounds in the last 12 months, usually ${p.gap} days apart` : p.n ? '1 round in the last 12 months' : 'No round in the last 12 months'; };

  // ---------- Alberta ----------
  const A = L.ab, spaces = id => A.spaces[id] || A.spaces.all, full = id => spaces(id).left === 0, abYear = A.spaces.all.year;
  const drawsOf = id => A.draws.filter(d => d.g === id), abLast = id => drawsOf(id)[0] || null;
  const ab = {
    year: abYear, up: A.up, full, spaces, pool: id => A.pool[id] || 0, last: abLast,
    // Days between a file's arrival and the day Alberta wrote its page.
    decide: id => spaces(id).to ? num(A.up) - num(spaces(id).to) : null,
    shut: id => full(id) ? `Alberta used all its ${spaces(id).year} spaces for this program. New spaces should be posted in early ${spaces(id).year + 1}` : '',
    crowd: id => A.pool[id] ? `On ${long(A.up)} there were ${n0(A.pool[id])} people in this pool, for ${n0(spaces(id).total)} spaces in all of ${spaces(id).year}.` : '',
    scores: id => { const l = drawsOf(id).filter(d => d.d > back(A.up, 90)).map(d => d.min); return !l.length ? '' : l.length === 1 ? `The last round, on ${long(abLast(id).d)}, needed ${l[0]} of 100 points.` : `The last ${l.length} rounds needed ${Math.min(...l)} to ${Math.max(...l)} of 100 points.`; },
  };

  // ---------- British Columbia ----------
  const B = L.bc, BN = { care: 'childcare draw', health: 'health care draw', vet: 'veterinary draw', build: 'construction draw', high: 'Innovate draw' };
  const bc = { min: g => (B[g] || {}).min || 0, label: g => B[g] ? `${BN[g]}, ${day(B[g].d)}` : 'no recent round', wage: B.wage ? B.wage.pay : null, year: B.wage ? B.wage.year : null, wageDay: B.wage ? B.wage.d : '' };

  // ---------- Ontario ----------
  const O = L.on.draws, onOf = g => O.find(d => d.g === g) || {}, KNOWN = '2026-12-01'; // the rounds that js/check.js describes in words
  const on = { min: (g, low) => onOf(g)[low ? 'lo' : 'hi'] || 0, date: g => onOf(g).d ? day(onOf(g).d) : '', used: L.on.used && L.on.used > back(L.checked, 45) ? L.on.used : '', newer: O.filter(d => d.d > KNOWN)[0] || null, say: () => { const d = O.filter(x => x.d > KNOWN)[0]; return d ? ` Ontario held a newer round on ${long(d.d)}. Read who it took on the official page.` : ''; } };

  // ---------- Manitoba ----------
  const JOBS = { 0: 'senior management', 1: 'office', 2: 'science', 3: 'health', 4: 'education and social service', 5: 'arts and sport', 6: 'sales and service', 7: 'trades and transport', 8: 'farming', 9: 'manufacturing' };
  const M = L.mb.draws.filter(d => d.d > back(L.checked, 200)), segs = M.flatMap(x => x.r.map(r => ({ ...r, d: x.d }))), since = M.length ? long(M[M.length - 1].d) : '';
  const words = codes => { const big = codes.filter(c => c.length === 1).map(c => JOBS[c]); return big.length ? `${big[big.length - 1].includes(' and ') ? big.join(', ') : listOf(big)} jobs` : codes.includes('72') ? 'trades jobs' : codes.length === 1 ? 'your exact job' : 'a short list of jobs'; };
  const mb = {
    draws: L.mb.draws, since,
    // The newest round that fits this job, or graduates, or everyone. min is missing when the province published no lowest score.
    fit(noc, grad) { const job = noc && segs.find(r => r.g === 'job' && r.codes.some(c => noc.startsWith(c))); return job ? { ...job, why: 'job' } : grad && segs.find(r => r.g === 'grad') ? { ...segs.find(r => r.g === 'grad'), why: 'grad' } : segs.find(r => r.g === 'all') ? { ...segs.find(r => r.g === 'all'), why: 'all' } : null; },
    pick(noc, grad) {
      const t = 'Rounds are every 2 weeks, and take people who already work in Manitoba.';
      if (!noc) { const got = [...new Set(segs.filter(r => r.g === 'job').flatMap(r => r.codes.filter(c => c.length === 1).map(c => JOBS[c])))]; return ['', `${t} Each one takes certain job groups. Since ${since}: ${got.sort((a, b) => a.includes(' and ') - b.includes(' and ')).join(', ')} jobs.`]; }
      const f = mb.fit(noc, grad); if (!f) return ['low', `${t} Since ${since}, no round took this job.`];
      if (f.why === 'job') return [f.min ? 'points' : 'first', `${t} On ${long(f.d)} a round took ${f.codes.includes(noc) ? 'your exact job' : words(f.codes)}${f.min ? ` with at least ${f.min} points` : ''}.`];
      if (f.why === 'grad') return ['points', `${t} On ${long(f.d)} a round took Manitoba graduates with at least ${f.min} points.`];
      return ['low', `${t} Since ${since}, no round was only for this job. The last one open to every job, on ${long(f.d)}, needed ${f.min} points.`];
    },
    cut(noc, grad) { const f = mb.fit(noc, grad); return !f ? [0, 'no recent round for this job'] : f.min ? [f.min, `${f.why === 'job' ? words(f.codes) : f.why === 'grad' ? 'Manitoba graduates' : 'all jobs'}, ${day(f.d)}`] : [0, `the round of ${day(f.d)} for this job group published no lowest score`]; },
    outside() { const o = segs.find(r => r.g === 'over'); return o ? ['points', `On ${long(o.d)} a round took ${n0(o.n)} people in this stream${o.min ? `, with at least ${o.min} points` : ''}.`] : ['low', `Since ${since}, every round took people in this stream only if Manitoba had invited them directly, from one of its recruitment events.`]; },
  };

  // ---------- Other provinces ----------
  const T = L.nt, ntYear = T.draws[0].d.slice(0, 4), ahead = T.next && T.next.draw >= L.checked ? T.next : null;
  const nt = { min: T.draws[0].min, label: `lowest score, ${day(T.draws[0].d)}`, next: ahead, say: `${T.draws.filter(d => d.d.startsWith(ntYear)).length} rounds in ${ntYear}. ${ahead ? `The next one is on ${long(ahead.draw)}` : 'The next one is not announced'}` };
  const nsYear = Object.keys(L.ns).sort().pop().slice(0, 4), nsMonths = Object.keys(L.ns).filter(k => k.startsWith(nsYear)).sort(), nsSum = nsMonths.reduce((a, k) => a + L.ns[k], 0), mon = k => FULL[+k.slice(5) - 1], span = nsMonths.length > 1 ? `from ${mon(nsMonths[0])} to ${mon(nsMonths[nsMonths.length - 1])} ${nsYear}` : `in ${mon(nsMonths[0])} ${nsYear}`;
  const ns = { sum: nsSum, say: `It selected ${n0(nsSum)} people ${span}, across all its programs.` };

  // ---------- Saskatchewan: employers in food, hotels, retail and trucking can apply only in set windows ----------
  const K = L.sk, SECTOR = { Trucking: 'trucking', Retail: 'retail', Accommodations: 'hotels', 'Food Services': 'food services' }, win = K.windows || [], noYear = iso => long(iso).replace(/ \d{4}$/, '');
  const winDays = l => [...new Set(l.map(w => w.d))], winAt = (l, d) => [...new Set(l.filter(w => w.d === d).map(w => w.at))].map(t => [t, listOf(l.filter(w => w.d === d && w.at === t).map(w => SECTOR[w.s] || w.s.toLowerCase()))]);
  const winText = l => { const a = winDays(l).flatMap((d, n) => winAt(l, d).map(([t, who], i) => `${i ? `${t} that day` : `${n ? noYear(d) : long(d)} at ${t}`} for ${who}`)); return a.length > 2 ? `${a.slice(0, -1).join(', ')}, and ${a[a.length - 1]}` : a.join(' and '); };
  const sk = {
    ...K, next: today => winDays(win.filter(w => w.d >= today))[0] || '',
    say(today) { const l = win.filter(w => w.d >= today), old = winDays(win).slice(-3); return l.length ? `Next: ${winText(l)}${K.plan ? `. Then ${K.plan}, dates not set` : ''}` : `${old.length ? `The last windows were on ${listOf(old.map((d, i) => i < old.length - 1 ? noYear(d) : long(d)))}. ` : ''}${K.plan ? `Saskatchewan plans more in ${K.plan}, and has not posted the dates` : 'The next dates are not posted yet'}`; },
  };

  // ---------- IRCC's own waiting times (data-waits.js) ----------
  const W = typeof WAITS !== 'undefined' ? WAITS : require('./data-waits.js'), whole = t => Number((String(t).match(/\d[\d,]*/) || ['0'])[0].replace(/,/g, '')), dmy = t => day(new Date(Date.parse(t + ' UTC')).toISOString().slice(0, 10));
  const ircc = { m: k => whole(W.pr[k].now), n: k => whole(W.pr[k].total), temp: k => whole(W.temp[k]), updated: dmy(W.updated), permits: dmy(W.permits) };

  // ---------- Facts on the province pages, in the order they are shown ----------
  const total = (l, d) => l.filter(x => x.d === d).reduce((a, x) => a + x.n, 0), mbSum = x => x.r.reduce((a, r) => a + r.n, 0), seg = g => segs.find(r => r.g === g);
  const facts = {
    AB: () => ({ [`${abYear} allocation`]: `${n0(A.spaces.all.total)}${full('all') ? ', all used' : `, ${n0(A.spaces.all.left)} left on ${short(A.up)}`}`, 'Latest cut-offs': `${[['Opportunity', 'ab-opp'], ['Rural', 'ab-rural'], ['Express Entry', 'ab-ee']].filter(x => abLast(x[1])).map(([t, id]) => `${t} ${abLast(id).min}`).join(', ')} (of 100)`, 'Expressions waiting': n0(A.pool.all) }),
    BC: () => ({ 'Latest cut-offs': `${[['Innovate', 'high'], ['Childcare', 'care'], ['Construction', 'build'], ['Health', 'health']].filter(x => bc.min(x[1])).map(([t, g]) => `${t} ${bc.min(g)}`).join(', ')} (of 200)`, ...(bc.wage ? { 'Wage route': `$${bc.wage} an hour${bc.year ? ` and $${n0(bc.year)} a year` : ''} (${short(bc.wageDay)})` } : {}) }),
    ON: () => ({ 'Latest cut-offs': `${[['General', 'general'], ['health care', 'health'], ['French', 'french']].filter(x => on.min(x[1])).map(([t, g]) => `${t} ${on.min(g)}`).join(', ')} (of 132)`, 'Latest draw': `${day(O[0].d)}, ${n0(total(O, O[0].d))} invited` }),
    MB: () => ({ 'Latest draws': L.mb.draws.slice(0, 2).map(x => `${short(x.d)}: ${n0(mbSum(x))} invited`).join('. '), ...(seg('grad') || seg('all') ? { 'Latest cut-offs': `${[['Manitoba graduates', 'grad'], ['all jobs', 'all']].filter(x => seg(x[1])).map(([t, g]) => `${t} ${seg(g).min} (${short(seg(g).d)})`).join(', ')}, of 1,000` } : {}) }),
    NB: () => ({ 'Latest draws': `${day(L.nb.rounds[0].d)}: ${L.nb.rounds.filter(x => x.d === L.nb.rounds[0].d).map(x => `${n0(x.n)} ${{ 'nb-exp': 'Skilled Worker', 'nb-ee': 'Express Entry', 'nb-fr': 'French speakers', aip: 'Atlantic program' }[x.g]}`).join(', ')}` }),
    NS: () => ({ [`Selected in ${nsYear}`]: `${n0(nsSum)} by the end of ${mon(nsMonths[nsMonths.length - 1])} (PNP and Atlantic)` }),
    NL: () => { const l = L.nl.draws, y = l[0].d.slice(0, 4), all = l.filter(x => x.d.startsWith(y)), sum = f => all.reduce((a, x) => a + x[f], 0); return { [`Invitations in ${y}`]: `${n0(sum('n'))} (${n0(sum('n') - sum('aip'))} PNP and ${n0(sum('aip'))} Atlantic)`, 'Latest draw': `${day(l[0].d)}, ${n0(l[0].n)} invited` }; },
    QC: () => { const [d, r] = L.qc.rounds[0], n = Object.values(r); return n.includes(null) ? { 'Latest invitations': day(d) } : { 'Latest invitations': `${day(d)}, ${n0(n.reduce((a, b) => a + b, 0))} invited` }; },
    NT: () => ({ 'Latest cut-off': `${nt.min} (${short(T.draws[0].d)})`, 'Next draw': ahead ? `${day(ahead.draw)}, profiles due ${short(ahead.by)}` : 'Not announced' }),
    SK: () => { const w = K.weeks['Employment Offer'], q = K.quarter, s = K.spaces, n = sk.next(L.checked); return { ...(s ? { [`${s.year} allocation`]: `${n0(s.total)}, ${s.used ? `${n0(s.used)} issued` : 'none issued yet'}` } : {}), 'Next window for food, hotel, retail and trucking': n ? day(n) : 'Not posted', Processing: `${w} week${w === 1 ? '' : 's'} in ${['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'][+q.slice(-1) - 1]} ${q.slice(0, 4)}` }; },
  };
  // Dates ahead that the sources themselves give.
  const dates = [...(ahead ? [[ahead.by, `Last day to submit a profile for the Northwest Territories draw on ${long(ahead.draw).replace(/ \d{4}$/, '')}`]] : []), [back(L.city.until, -1), 'New city rates decide where low-wage LMIAs are processed'], ...winDays(win).map(d => [d, `Saskatchewan intake: ${winAt(win, d).map(([t, who]) => `${who} at ${t}`).join(', ')}`])];

  // since: a change whose first day the government gave in advance. It turns by itself on that day.
  // facts: a source that was just added has no numbers before its first run.
  return { checked: L.checked, since: d => L.checked >= d, day, short, long, back, n0, listOf, rounds, years: L.ee.years, cut, cutDay, pace, often, ab, bc, on, mb, nt, ns, sk, ircc, city: L.city, lmia: L.lmia, line: L.line, facts: k => facts[k] && L[k.toLowerCase()] ? facts[k]() : {}, dates };
})();
if (typeof module !== 'undefined') module.exports = NOW;
