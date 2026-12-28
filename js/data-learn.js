// Plain-language help: terms, common questions, times, costs and what employers must do. Checked 26 December 2026.
const LEARN = (() => {
  const NW = typeof NOW !== 'undefined' ? NOW : require('./live.js'); // numbers read every day by tools/update.py
  const CA = 'https://www.canada.ca/en/immigration-refugees-citizenship/';

  // key: [short name, full name, plain meaning, words on the page that should open it]
  const terms = {
    pr: ['PR', 'Permanent residence', 'The right to live, work and study anywhere in Canada for good. After it, you can later apply for citizenship.', []],
    pnp: ['PNP', 'Provincial Nominee Program', 'A province picks people it needs and recommends them to the federal government for PR. Each province has its own version and rules.', ['PNP']],
    nomination: ['Nomination', '', 'The province’s official “yes, we want this person”. It is not PR yet. You still apply to the federal government with it.', ['nomination', 'nominated']],
    ircc: ['IRCC', 'Immigration, Refugees and Citizenship Canada', 'The federal department that makes the final decision on every PR application.', ['IRCC']],
    ee: ['Express Entry', '', 'The federal online system for skilled workers. You make a free profile, get a score, and the highest scores are invited to apply for PR.', ['Express Entry']],
    crs: ['CRS', 'Comprehensive Ranking System', 'Your Express Entry score. Age, education, language and work all add points. Higher is better.', ['CRS']],
    cutoff: ['Cut-off', '', 'The lowest score that was invited in a round. If your score is the same or higher, you would have been invited.', ['cut-off', 'cut-offs']],
    eoi: ['Expression of interest', 'EOI', 'A short online form that tells a province you are interested. It is not an application. The province picks people from this pool.', ['expression of interest', 'Expression of Interest', 'expressions of interest']],
    ita: ['Invitation', 'ITA, or Letter of Advice to Apply in Manitoba', 'A message that says you may now send the full application. You usually have 15 to 60 days.', []],
    noc: ['NOC', 'National Occupational Classification', 'Canada’s list of all jobs. Every job has a five-digit code, such as 63200 for cooks. Programs use it to decide if your job counts.', ['NOC']],
    teer: ['TEER', 'Training, Education, Experience and Responsibilities', 'The skill level of a job, from 0 (managers) to 5 (short on-the-job training). It is the second digit of the NOC code: 63200 is TEER 3.', ['TEER']],
    clb: ['CLB', 'Canadian Language Benchmark', 'Canada’s scale for English. CLB 4 is basic, 7 is good, 9 is very good. You prove it with a test such as IELTS or CELPIP.', ['CLB']],
    nclc: ['NCLC', 'Niveaux de compétence linguistique canadiens', 'The same scale as CLB, but for French.', ['NCLC']],
    pgwp: ['PGWP', 'Post-graduation work permit', 'A work permit for people who finish an eligible program in Canada. It lets you work for almost any employer. You get it once.', ['PGWP', 'post-graduation work permit', 'post-graduation permit']],
    open: ['Open work permit', '', 'A permit that lets you work for almost any employer, such as a PGWP or a spousal permit.', ['open permit', 'open work permit', 'open work permits']],
    closed: ['Employer-specific work permit', 'Also called a closed permit', 'A permit that lets you work only for the employer named on it.', ['employer-specific']],
    lmia: ['LMIA', 'Labour Market Impact Assessment', 'A paper your employer gets from the government to show it could not find a Canadian for the job. With an open work permit you do not need one.', ['LMIA']],
    eca: ['ECA', 'Educational credential assessment', 'A report that says what your foreign diploma equals in Canada. You need it only for study outside Canada.', ['ECA', 'credential assessment', 'credential assessments']],
    cec: ['Canadian Experience Class', 'CEC', 'An Express Entry program for people with at least 1 year of skilled work in Canada.', ['Canadian Experience Class']],
    fsw: ['Federal Skilled Worker', 'FSW', 'An Express Entry program for skilled workers, including people who have never worked in Canada.', ['Federal Skilled Worker']],
    aip: ['Atlantic program', 'Atlantic Immigration Program (AIP)', 'A separate PR route for jobs in New Brunswick, Nova Scotia, PEI and Newfoundland and Labrador. The employer must be approved first.', ['Atlantic Immigration Program', 'Atlantic program']],
    designated: ['Designated employer', '', 'An employer the province or community has approved to hire through a program. Ask before you accept the job.', ['designated employer', 'designated employers']],
    funds: ['Settlement funds', 'Proof of funds', 'Savings that show you can support yourself when you arrive. Many people already working in Canada do not need them.', ['settlement funds', 'Settlement funds', 'proof of funds', 'Proof of funds']],
    status: ['Maintained status', '', 'If you ask to extend your permit before it ends, you can usually stay and keep working under the same conditions until you get an answer.', ['maintained status', 'Maintained status']],
    bowp: ['Bridging permit', 'Bridging open work permit', 'A permit that lets you keep working while IRCC decides on your PR application.', ['bridging permit']],
    regulated: ['Regulated job', '', 'A job you cannot do without a licence, such as nurse or electrician. Each province has its own licensing body.', ['regulated']],
    land: ['Landing', '', 'The moment you officially become a permanent resident.', ['landings', 'landed']],
    gta: ['GTA', 'Greater Toronto Area', 'Toronto, Durham, Halton, Peel and York.', ['GTA']],
  };

  // How long IRCC says each application takes: [name, months, people waiting], shortest first.
  const I = NW.ircc, times = [['Canadian Experience Class', 'cec'], ['Provincial nominee, through Express Entry', 'pnp-ee'], ['Federal Skilled Worker', 'fsw'], ['Quebec skilled worker', 'qsw'], ['Provincial nominee, not through Express Entry', 'pnp-base'], ['Spouse outside Canada, outside Quebec', 'spousal-abroad-roc'], ['Atlantic Immigration Program', 'aip'], ['Spouse in Canada, outside Quebec', 'spousal-canada-roc']]
    .map(([t, k]) => [t, I.m(k), I.n(k)]).sort((a, b) => a[1] - b[1]);
  const two = (...k) => { const m = k.map(I.m).sort((a, b) => a - b); return [m[0], m[m.length - 1]]; }; // shortest and longest, in months
  const ircc = { base: two('pnp-base'), ee: two('pnp-ee'), both: two('pnp-ee', 'pnp-base'), qc: two('qsw') };
  const irccId = { aip: two('aip'), spouse: two('spousal-abroad-roc', 'spousal-canada-roc'), cec: two('cec'), fsw: two('fsw'), french: two('cec', 'fsw') };
  // Province decision times that are published, in months.
  const skw = NW.sk.weeks['Employer Position Assessments'] + NW.sk.weeks['Employment Offer']; // first the job, then the person
  const decide = { SK: [Math.round(skw / 4.35 * 10) / 10, `about ${skw} weeks`], BC: [3, 'about 3 months'] };

  // Provincial fees in dollars: [low, high].
  const fee = g => {
    const m = { 'nb-biz': 2000, 'ns-biz': 2000, 'ns-gradbiz': 2000, 'mb-biz': 2500, 'pe-biz': 10000, 'bc-base': 3800, 'bc-regional': 3800, 'bc-strategic': 3800, 'ab-bizrural': 3500, 'ab-bizgrad': 3500, 'ab-bizforeign': 3500, 'ab-farm': null, 'sk-work': null, 'sk-stu': null, 'nb-crit': null };
    if (g.id in m) return m[g.id] === null ? null : [m[g.id], m[g.id]];
    const p = { AB: [1635, 1635], BC: [1750, 1750], MB: [500, 500], NB: [250, 250], NS: [1000, 1000], ON: [1500, 2000], PE: [300, 300], SK: [500, 500], RUR: [0, 0], CA: [0, 0] };
    return p[g.prov] || null;
  };
  // Money for one application. Test, credential and medical prices are set by private companies, so they are ranges.
  function cost(g, f) {
    const a = Math.max(1, Number(f.a) || 1), k = Math.max(0, Number(f.k) || 0), rows = [], pf = fee(g), done = () => { const known = rows.filter(r => r[1]); return { rows, low: known.reduce((s, r) => s + r[1][0], 0), high: known.reduce((s, r) => s + r[1][1], 0), missing: known.length < rows.length }; };
    if (g.id === 'spouse') { // the sponsor is a citizen or PR, so only the other partner and children pay
      rows.push([`Sponsorship and PR fee${k ? ', $180 for each child' : ''}`, [1260 + 180 * k, 1260 + 180 * k], ''], ['Fingerprints and photo (biometrics)', [85, 85], ''], [`Medical exam for ${k + 1 === 1 ? '1 person' : k + 1 + ' people'}`, [200 * (k + 1), 450 * (k + 1)], 'Price set by the doctor']);
      return done();
    }
    if (g.prov !== 'CA') rows.push(['Province’s fee', pf, pf ? '' : 'Not stated on the pages we read']);
    rows.push([`IRCC fee: $1,590 for each adult${k ? ', $270 for each child' : ''}`, [1590 * a + 270 * k, 1590 * a + 270 * k], '']);
    rows.push(['Fingerprints and photo (biometrics)', a > 1 ? [170, 170] : [85, 85], a > 1 ? 'Family maximum' : '']);
    rows.push(['One language test', [290, 361], 'Plus tax']);
    if (f.eca) rows.push(['Credential assessment for study outside Canada', [264, 264], 'Plus delivery and tax']);
    rows.push([`Medical exam for ${a + k === 1 ? '1 person' : a + k + ' people'}`, [200 * (a + k), 450 * (a + k)], 'Price set by the doctor']);
    return done();
  }

  // What the employer has to do or have, by province.
  const employer = {
    AB: ['Offer a full-time job of at least a year at a real Alberta workplace, not remote or from home', 'Sign the Employer Declaration and Authorization form if asked'],
    BC: ['Have been in business in BC for at least 1 year', 'Have 5 full-time staff in Metro Vancouver, or 3 elsewhere', 'Complete and sign the Employer Declaration Form'],
    MB: ['Give you a long-term, full-time job offer', 'Confirm in writing how long you have worked there'],
    NB: ['Have been active in New Brunswick for 24 months, and not be a hotel or restaurant', 'Complete form NB-004 Employment Information'],
    NL: ['Have been in business in the province for 2 years', 'Have 2 local full-time staff in St. John’s, or 1 elsewhere', 'Get a Job Vacancy Assessment if you have no work permit'],
    NS: ['Offer a permanent, full-time job at a fair wage', 'Complete the Employer Information Form (NSNP 200)'],
    NT: ['Register in the NWT Nominee Program online portal first', 'Send the application for you if you are picked'],
    ON: ['Have been in business for 3 years with enough revenue ($1 million in the GTA)', 'Have 5 full-time staff in the GTA, or 3 elsewhere', 'Register in the OINP Employer Portal and submit the job offer', 'Apply within 14 days if you are invited'],
    PE: ['Give you a full-time job offer and supporting papers', 'Get approval from the province first, if you are outside Canada'],
    SK: ['Register on OASIS and get the job approved (an Employer Position Assessment, about 4 weeks)'],
    YT: ['Apply for you during a short window, usually in January and July', 'Pay IRCC’s $230 employer fee'],
  };
  const JB = 'https://www.jobbank.gc.ca/';
  const boards = {
    AB: [['alis, Alberta’s job site', 'https://alis.alberta.ca/look-for-work/']], BC: [['WorkBC', 'https://www.workbc.ca/'], ['Health Match BC, for health jobs', 'https://www.healthmatchbc.org/']], MB: [['Immigrate Manitoba: work', 'https://immigratemanitoba.com/work/']],
    NB: [['NBjobs', 'https://www.nbjobs.ca/']], SK: [['SaskJobs', 'https://www.saskjobs.ca/']], ON: [['Employment Ontario', 'https://www.ontario.ca/page/employment-ontario']], PE: [['WorkPEI', 'https://www.workpei.ca/']],
  };
  // Live job ads for one job in one province. abroad = only jobs open to people without a Canadian work permit.
  const jobAds = (noc, k, abroad) => `${JB}jobsearch/jobsearch?fn21=${noc}&fprov=${k}${abroad ? '&fglo=1' : ''}`;
  const jobLinks = k => [[`Job Bank: jobs in this province`, `${JB}jobsearch/jobsearch?fprov=${k}`], ...(boards[k] || []), ['Job Bank: jobs open to people outside Canada', `${JB}findajob/foreign-candidates`]];

  // What each language level means, with the lowest test scores that reach it.
  const levels = { 4: 'Basic. Short, simple talk about daily life.', 5: 'Fair. You manage most everyday situations.', 6: 'Fairly good. You can explain problems at work.', 7: 'Good. You follow most conversations and write clear emails.', 8: 'Strong. You are comfortable in most jobs.', 9: 'Very good. You are fluent with few mistakes.', 10: 'Excellent.' };

  const faq = [
    ['I worked in Ontario for 2 years. Can I apply in another province?', 'Often, yes, if you get a job offer there. For TEER 0–3 jobs, your Ontario work counts in Nova Scotia, British Columbia and the Atlantic program, and in part in Saskatchewan. Alberta’s Rural Renewal counts it too, but a community must also choose you, and most were closed in December 2026. New Brunswick, Manitoba and PEI want you to work there first. The “Does my work count?” page lists every province.', null],
    ['I studied outside Atlantic Canada. Do I need a year of work in Atlantic Canada for the Atlantic program?', 'No. You need 1 year (1,560 hours) of paid work in the last 5 years, and it can be from any province. Only graduates of Atlantic schools can skip it. But each province chooses who to support, and New Brunswick looks first at how long you have worked there.', ['IRCC work experience rule', CA + 'services/immigrate-canada/atlantic-immigration/how-to-immigrate/work-experience.html']],
    ['Is a nomination the same as PR?', 'No. The province recommends you, and then the federal government (IRCC) checks your health, police record and papers. IRCC makes the final decision.', null],
    ['Do I need a job offer?', 'For most provincial programs, yes. The main exceptions are Express Entry, and Manitoba’s stream for people with a tie there. From August to December 2026 Manitoba used that stream only for people it had recruited itself. Saskatchewan has two programs without an offer, but no draws are scheduled for them.', null],
    ['Can I apply to more than one province?', 'You can often register interest in more than one, but you must honestly plan to live in the province you choose. Some provinces refuse people who already have an application or nomination elsewhere, so read the rules before you send a second full application.', null],
    ['Which is faster, Express Entry or a regular nomination?', `Express Entry. IRCC takes about ${I.m('pnp-ee')} months for nominees who use it and about ${I.m('pnp-base')} months for those who do not.`, ['IRCC processing times', CA + 'services/application/check-processing-times.html']],
    ['Can I keep working while I wait?', 'Often, yes. After IRCC confirms it received your PR application, you may be able to get a bridging open work permit. Your nomination must not restrict which employer you work for. If it does, ask the province for a work permit support letter.', ['Bridging open work permit', CA + 'services/work-canada/pr-work-permits/bridging.html']],
    ['What if my work permit ends soon?', 'Apply to extend it before it ends, so you can usually stay and keep working while you wait. A profile in Express Entry or a provincial pool does not extend your permit. Enter your date on the My permit page to see which programs still fit.'],
    ['A program wants 6 or 12 months of work there first. Do I still have time?', 'Count back from the day your permit ends. A 12-month rule is out of reach once you have less than 12 months left. For a 6-month rule you must start at least 6 months before the end, and earlier, because the province still needs time to pick you and decide. The My permit page works out these dates for you.', ['Extend a work permit', CA + 'services/work-canada/permit/temporary/extend/apply.html']],
    ['Can I change jobs after I am nominated?', 'Ask the province first. Most nominations are tied to your job. If you lose or leave the job, the province can withdraw the nomination, and IRCC will then refuse your PR application.', ['IRCC instructions on nominees', CA + 'corporate/publications-manuals/operational-bulletins-manuals/permanent-residence/economic-classes/provincial-nominees/examination-granting-permanent-residence-provincial-nominee.html']],
    ['Can I move to another province after I get PR?', 'Permanent residents have the right to live anywhere in Canada. But you must truly plan to live in the province that nominated you when you apply and when you land. Leaving at once can look like you were not honest, so keep proof of your real plans and get advice first.', null],
    ['Can my family come with me?', 'Yes. Your spouse or partner and your dependent children can be on the same application. You must list them all, even if they are not coming, and they need a medical exam too.', ['Medical exams', CA + 'services/application/medical-police/medical-exams/requirements-permanent-residents.html']],
    ['When do I do the medical exam?', 'With Express Entry: after your invitation and before you apply. For all other applications: wait for IRCC’s instructions, then do it within 30 days.', ['Medical exams', CA + 'services/application/medical-police/medical-exams/requirements-permanent-residents.html']],
    ['Do I need a consultant or lawyer?', 'No. You can do every step yourself. If you pay someone, they must be a licensed consultant (RCIC), a lawyer or a Quebec notary. Paying does not make your application faster.', ['Find a licensed consultant', 'https://college-ic.ca/protecting-the-public/find-an-immigration-consultant']],
    ['Someone wants money for a job offer. Is that normal?', 'No. Employers and recruiters may not charge you for a job. A false job offer can get you refused and banned. Walk away and report it.', ['Immigration fraud and scams', CA + 'services/protect-fraud.html']],
    ['How long are my test results good for?', 'Two years. They must still be valid when you create your profile and when you apply for PR.', ['Language results', CA + 'services/immigrate-canada/express-entry/documents/language-test.html']],
    ['What if I am refused?', 'Read the reason in the letter. Most provinces let you ask for a review if they made a mistake, within a short deadline. You can also fix the problem and apply again, or try another program.', null],
  ];

  const message = k => `Hello,

Thank you for speaking with me about the [job title] position. I enjoyed our talk and I would like to work with you.

I plan to build my life in ${k || '[province]'}, and I hope to become a permanent resident through the provincial nominee program. May I ask three questions?

1. Is this job full-time and permanent?
2. Would you be willing to support a provincial nominee application if I do well in the role?
3. How long has the company been in business in the province, and about how many full-time staff do you have?

I can send you a short list of what the program asks from an employer, and I would do most of the paperwork.

Thank you for your time,
[Your name]
[Phone and email]`;

  // How often each program picked people in 2026: n rounds, typical days between rounds (median), longest gap, first round of the year.
  // decide = days the province takes to decide, where it publishes that. Counted from the provinces' own lists of rounds up to 18 December 2026.
  // Alberta draws by sector, so each pathway has its own pace. ab-ee takes the longest gap of its three sectors.
  const NBS = { gap: 45, max: 118, n: 7, first: '02-11' };
  const pace = {
    'ab-opp': { gap: 18, max: 36, n: 18, first: '02-02', decide: 68 }, 'ab-rural': { gap: 22, max: 44, n: 15, first: '02-10', decide: 32 }, 'ab-tour': { gap: 62, max: 118, n: 5, first: '02-24', decide: 35 },
    'ab-health': { gap: 36, max: 71, n: 9, first: '01-27', decide: 26 }, 'ab-ee': { gap: 35, max: 97, n: 9, first: '02-17', decide: 51 }, 'ab-tech': { gap: 23, max: 33, n: 11, first: '01-29', decide: 47 }, 'ab-police': { gap: 49, max: 78, n: 6, first: '02-06', decide: 51 },
    'bc-sw': { gap: 28, max: 37, n: 9, decide: 91 }, 'bc-health': { gap: 0, decide: 91 },
    'nb-exp': NBS, 'nb-grad': NBS, 'nb-prio': NBS, 'nb-ee': { gap: 56, max: 92, n: 7, first: '02-02' }, 'nb-fr': { gap: 52, max: 87, n: 7, first: '02-02' },
    NL: { gap: 8, max: 30, n: 30, first: '03-06' }, NS: { gap: 30, max: 31, n: 11 }, NT: { gap: 62, max: 92, n: 5, first: '01-20' }, PE: { gap: 28, max: 35, n: 14, first: '01-15' },
    MB: { gap: 14, max: 28, n: 25 }, ON: { n: 1 }, SK: { gap: 0, before: 28, decide: 14 }, aip: { gap: 33, max: 50, n: 6 },
    cec: NW.pace('CEC'), french: NW.pace('French'),
  };
  for (const id of ['ab-opp', 'ab-rural', 'ab-tour', 'ab-health', 'ab-ee', 'ab-tech']) pace[id].decide = NW.ab.decide(id) || pace[id].decide;
  // LMIA averages in business days for one month, and the advertising that comes first, in calendar days.
  const lmia = { ...NW.lmia, ads: [14, 56] };
  // Low-wage LMIA applications are not processed in cities at 6% unemployment or more. Service Canada posts new city rates every 3 months.
  // line = the hourly pay that separates low-wage from high-wage. Both come from the daily numbers.
  const EW = 'https://www.canada.ca/en/employment-social-development/services/foreign-workers/';
  const lowWage = {
    until: NW.city.until, limit: 6, src: EW + 'refusal.html', lineSrc: EW + 'median-wage.html', line: NW.line.pay, city: NW.city.rate,
  };

  // What each province says about time left on your permit: [province, rule, source, official page read].
  const L = 'https://www.gov.nl.ca/immigration/', AL = 'https://www.alberta.ca/';
  const left = [
    ['NL', 'Your permit must have at least 4 months left when you apply. The same rule applies to its Atlantic program.', L + 'immigrating-to-newfoundland-and-labrador/provincial-nominee-program/applicants/skilled-worker/', 1],
    ['AB', 'For Alberta Opportunity, Rural Renewal and Tourism and Hospitality you need a valid permit when you apply and when you are assessed. Maintained status does not count. Some rural communities want 6 or 12 months left.', AL + 'aaip-alberta-opportunity-stream-eligibility', 1],
    ['SK', 'Food, hotel, retail and trucking workers can be put forward only with 6 months or less left on their permit. Other jobs have no such rule.', 'https://www.saskatchewan.ca/residents/moving-to-saskatchewan/live-in-saskatchewan/by-immigrating/saskatchewan-immigrant-nominee-program/browse-sinp-programs/applicants-with-saskatchewan-experience/applicants-with-existing-work-permit', 1],
    ['NS', 'In July 2026 it widened selection for people whose permits end in 2026 or earlier, if they had applied by 30 June 2026. Permit end dates can also affect the order files are processed.', 'https://liveinnovascotia.com/resources/update-nova-scotia-nominee-program-and-atlantic-immigration-program-2026-selection', 1],
    ['BC', 'It will not nominate you if you are out of status and did not apply to restore it within 90 days.', 'https://www.welcomebc.ca/immigrate-to-b-c/bc-pnp-si-program-guide-pdf', 1],
    ['ON', 'You need valid status if you are in Canada. Maintained status is accepted.', 'https://www.ontario.ca/page/ontario-workforce-priority-stream', 1],
    ['NB', 'You are responsible for keeping your permission to work at all times.', 'https://www.gnb.ca/en/topic/family-home-community/immigration/provincial-nominee-program.html', 1],
    ['NT', 'You need a valid work permit to enter the draw.', 'https://www.immigratenwt.ca/skilled-worker', 1],
    ['MB', 'Workers who got a Manitoba support letter in 2024 or 2025 can ask for a new one when their permit ends within 60 days, on a portal open since 21 December 2026. With it they can apply for an open permit of up to 2 years, until 31 December 2027. New people cannot join.', CA + 'services/work-canada/special-instructions/support-letter.html', 1],
    ['QC', 'Since 13 May 2026 it puts workers whose permits have ended or will end soon first in line. If it has invited you and your permit names your Quebec employer, IRCC can give you up to 12 more months.', 'https://www.quebec.ca/en/immigration/permanent/skilled-workers/skilled-worker-selection-program/applying', 1],
  ];
  // Does work done in another province count? hi = TEER 0-3, lo = TEER 4-5. Each answer is [yes | part | no | bar, why], where bar means the stream is closed to that person, or split by permit.
  // For someone who studied and worked elsewhere. Read from the pages linked on 26 December 2026; official = the government's own page.
  const SKP = 'https://www.saskatchewan.ca/residents/moving-to-saskatchewan/live-in-saskatchewan/by-immigrating/saskatchewan-immigrant-nominee-program/browse-sinp-programs/applicants-international-skilled-workers/', NBP = 'https://www.gnb.ca/en/topic/family-home-community/immigration/', IM = CA + 'services/immigrate-canada/', NLP = L + 'immigrating-to-newfoundland-and-labrador/provincial-nominee-program/applicants/', WM = 'https://wildmountainimmigration.com/pnp/';
  const all = x => ({ pgwp: x, work: x, open: x });
  const moving = [
    { id: 'aip', name: 'Atlantic Immigration Program', where: 'NB, NS, PEI and NL', src: IM + 'atlantic-immigration/how-to-immigrate/work-experience.html', official: 1,
      hi: all(['yes', '1 year (1,560 hours) of paid work in the last 5 years, in any province. You need an offer from a designated Atlantic employer, and the province must choose you.']), lo: all(['part', 'TEER 4 work counts for a TEER 4 offer. TEER 5 jobs are not accepted.']) },
    { id: 'cec', name: 'Express Entry: Canadian Experience Class', where: 'Any province except Quebec', src: IM + 'express-entry/who-can-apply/canadian-experience-class.html', official: 1,
      hi: all(['yes', '1 year of skilled work in any province in the last 3 years. No move and no job offer needed, but your score must reach the cut-off. The last one was ' + NW.cut('CEC') + '.']), lo: all(['bar', 'Only TEER 0–3 work counts.']) },
    { id: 'rcip', name: 'Rural Community Immigration Program', where: '14 communities, 5 of them in Ontario', src: IM + 'rural-franco-pilots/rural-immigration-program/eligibility/work-experience.html', official: 1,
      hi: all(['yes', '1 year of related work in the last 3 years, in any province. You need an offer from a designated employer in the community.']), lo: all(['yes', '1 year of related work in the last 3 years, in any province. For a TEER 5 offer it must be the same job code.']) },
    { id: 'ns-sw', name: 'Skilled Worker', where: 'Nova Scotia', src: 'https://liveinnovascotia.com/skilled-worker', official: 1,
      hi: all(['yes', '1 year of work related to the job. The rule does not limit it to Nova Scotia. You need a permanent offer there. Health care and skilled trades are chosen first.']), lo: all(['no', 'You need 6 months with the Nova Scotia employer first. Listed construction helper jobs are an exception.']) },
    { id: 'ab-rural', name: 'Rural Renewal Stream', where: 'Alberta', src: AL + 'aaip-rural-renewal-stream-eligibility', official: 1,
      hi: all(['part', 'The province counts 12 months of work in the last 18 from anywhere. But a community must endorse you first. In December 2026 most took nobody, and several want you to live and work there for 3 to 12 months first.']), lo: all(['no', 'TEER 4–5 workers must already live in Alberta on a valid work permit.']) },
    { id: 'ab-ee', name: 'Express Entry: priority sectors', where: 'Alberta', src: AL + 'aaip-alberta-express-entry-stream-eligibility', official: 1,
      hi: all(['yes', 'Construction, farming and aviation jobs only. Your work counts through your Express Entry profile. An Alberta job is needed only if the draw asks for one.']), lo: all(['bar', 'Express Entry takes TEER 0–3 work only.']) },
    { id: 'ab-opp', name: 'Alberta Opportunity Stream', where: 'Alberta', src: AL + 'aaip-alberta-opportunity-stream-eligibility', official: 1,
      hi: { pgwp: ['bar', 'Not open to a post-graduation permit from a school outside Alberta.'], work: ['part', '24 months in the same job in the last 30 counts, but you must be living and working in Alberta when you apply.'], open: ['bar', 'Most open permits, such as spousal permits, are not accepted.'] },
      lo: { pgwp: ['bar', 'Not open to a post-graduation permit from a school outside Alberta.'], work: ['part', '24 months in the same job in the last 30 counts, but you must be living and working in Alberta when you apply.'], open: ['bar', 'Most open permits, such as spousal permits, are not accepted.'] } },
    { id: 'bc-sw', name: 'Skilled Worker', where: 'British Columbia', src: 'https://www.welcomebc.ca/immigrate-to-b-c/bc-pnp-si-program-guide-pdf', official: 1,
      hi: all(['yes', '2 years of skilled work in the last 10, in Canada or abroad. You need an open-ended BC offer, and a high score or wage to be invited.']), lo: all(['bar', 'BC’s entry-level stream is closed.']) },
    { id: 'sk-offer', name: 'Employment Offer', where: 'Saskatchewan', src: SKP + 'international-skilled-worker-with-employment-offer', official: 1,
      hi: { pgwp: ['part', '1 year in the job in the last 10 is needed, and 6 months of it must be with the Saskatchewan employer because you hold an open permit.'], work: ['yes', '1 year in the job in the last 10, in any province. You need a permanent offer and 60 points.'], open: ['part', '1 year in the job in the last 10 is needed, and 6 months of it must be with the Saskatchewan employer because you hold an open permit.'] },
      lo: all(['bar', 'This stream is for TEER 0–3. Farm jobs have their own pathway, where 1 year of work in the last 3 counts.']) },
    { id: 'sk-health', name: 'Health Talent Pathway', where: 'Saskatchewan', src: SKP + 'health-talent-pathway', official: 1,
      hi: all(['yes', 'Listed health jobs only. 1 year in the job in the last 5, in any province, with related education and a permanent offer.']), lo: all(['part', 'Home support workers (NOC 44101) only. 1 year in the job in the last 5, in any province, with related education.']) },
    { id: 'nl-ee', name: 'Express Entry Skilled Worker', where: 'Newfoundland and Labrador', src: L + '4-express-entry-skilled-worker-category-eligibility-criteria/', official: 1,
      hi: all(['yes', 'Open to post-graduation permit holders. No work in the province is needed first. You need an offer there, an Express Entry profile and 67 points.']), lo: all(['bar', 'TEER 0–3 offers only.']) },
    { id: 'nl-grad', name: 'International Graduate', where: 'Newfoundland and Labrador', src: NLP + 'international-graduate/', official: 1,
      hi: { pgwp: ['no', 'If you studied elsewhere, you must first work in the province for 1 year, in a job directly related to your studies.'], work: ['bar', 'Only for post-graduation permit holders.'], open: ['bar', 'Only for post-graduation permit holders.'] },
      lo: { pgwp: ['no', 'If you studied elsewhere, you must first work in the province for 1 year. Only TEER 4 jobs in demand are accepted.'], work: ['bar', 'Only for post-graduation permit holders.'], open: ['bar', 'Only for post-graduation permit holders.'] } },
    { id: 'nl-sw', name: 'Skilled Worker', where: 'Newfoundland and Labrador', src: L + '4-skilled-worker-category-eligibility-criteria/', official: 1,
      hi: { pgwp: ['bar', 'Not open to post-graduation permit holders.'], work: ['yes', 'No minimum work time is stated. You need an offer there, and the training and experience the job asks for.'], open: ['yes', 'No minimum work time is stated. You need an offer there, and the training and experience the job asks for.'] },
      lo: { pgwp: ['bar', 'Not open to post-graduation permit holders.'], work: ['yes', 'No minimum work time is stated. You need an offer there and CLB 4. Any TEER level is accepted.'], open: ['yes', 'No minimum work time is stated. You need an offer there and CLB 4. Any TEER level is accepted.'] } },
    { id: 'nt-sw', lid: 'nt-el', name: 'Employer Driven Stream', where: 'Northwest Territories', src: 'https://www.immigratenwt.ca/skilled-worker', official: 1,
      hi: all(['yes', '1 year in the same or a similar job in the last 10. You need a territory employer and a valid work permit.']), lo: all(['no', 'You need 12 months in the same job with the territory employer first.']) },
    { id: 'yt-sw', lid: 'yt-ci', name: 'Yukon Nominee Program', where: 'Yukon', src: WM + 'yukon', official: 0,
      hi: all(['yes', 'About 1 year of related work. People with a year in Yukon are ahead of you in line, and the employer applies for you.']), lo: all(['no', 'Plan for 6 months in the job in Yukon. Sources disagree on whether work elsewhere counts.']) },
    { id: 'on-03', lid: 'on-45', name: 'Workforce Priority', where: 'Ontario', src: 'https://www.ontario.ca/page/ontario-workforce-priority-stream', official: 1,
      hi: all(['part', '2 years in the same job in the last 5, or a licence the law requires, can replace 6 months with the Ontario employer. But everyone invited so far had 13 months in the job.']), lo: all(['no', 'You need 9 months with the Ontario employer first.']) },
    { id: 'nb-exp', name: 'Skilled Worker and Express Entry', where: 'New Brunswick', src: NBP + 'provincial-nominee-program/skilled-worker-stream.html', official: 1,
      hi: all(['no', 'You must live in New Brunswick and work 6 months for the employer who supports you. Its Express Entry stream needs 12 months.']), lo: all(['no', 'You must live in New Brunswick and work 6 months for the employer who supports you.']) },
    { id: 'mb-sw', name: 'Skilled Worker in Manitoba', where: 'Manitoba', src: 'https://immigratemanitoba.com/mpnp/skilled-worker/swm/eligibility/', official: 1,
      hi: { pgwp: ['no', 'You must live and work in Manitoba first, for 12 months in a row with one employer, because you graduated in another province. You cannot apply while you work in another province.'], work: ['no', 'You must live and work in Manitoba first, for 6 months in a row with one employer, or 12 if you graduated in another province. You cannot apply while you work in another province.'], open: ['no', 'You must live and work in Manitoba first, for 6 months in a row with one employer, or 12 if you graduated in another province. You cannot apply while you work in another province.'] },
      lo: { pgwp: ['no', 'You must live and work in Manitoba first, for 12 months in a row with one employer, because you graduated in another province. You cannot apply while you work in another province.'], work: ['no', 'You must live and work in Manitoba first, for 6 months in a row with one employer, or 12 if you graduated in another province. You cannot apply while you work in another province.'], open: ['no', 'You must live and work in Manitoba first, for 6 months in a row with one employer, or 12 if you graduated in another province. You cannot apply while you work in another province.'] } },
    { id: 'pe-sw', lid: 'pe-cw', name: 'Labour Impact', where: 'Prince Edward Island', src: WM + 'prince-edward-island/labour-impact', official: 0,
      hi: all(['no', 'You must already be working for a PEI employer. Island graduates and priority jobs are chosen first.']), lo: all(['no', 'You need 6 months with the PEI employer first.']) },
    { id: 'qc-1', lid: 'qc-2', name: 'Skilled Worker Selection (PSTQ)', where: 'Quebec', src: 'https://www.quebec.ca/en/immigration/permanent/skilled-workers/skilled-worker-selection-program/requirements', official: 1,
      hi: all(['part', 'TEER 0–2: 1 year in the last 5, in Quebec or outside. TEER 3: 2 years, and one must be in Quebec. You need strong French.']), lo: all(['no', 'You need 2 years in the last 5, and at least one must be in Quebec. You need French.']) },
  ];
  // Who each Atlantic province picks for the Atlantic program: [province, text, source, official page read].
  const aipPicks = [
    ['NB', 'Looks first at how long you have worked in New Brunswick, and at health care, education and construction jobs. So with no New Brunswick work and another kind of job, your chance is low. It is not approving new employers for the rest of 2026.', NBP + 'important-notices.html', 1],
    ['NS', 'Picked mainly health care, skilled trades and other priority jobs in 2026. It selected 8,286 people from January to November, across its nominee and Atlantic programs.', 'https://liveinnovascotia.com/eoi-selection', 1],
    ['PE', 'Accepts health care, construction and manufacturing jobs only.', 'https://www.cicnews.com/2025/02/prince-edward-island-limits-atlantic-immigration-program-to-workers-in-three-sectors-0252007.html', 0],
    ['NL', 'Your permit needs at least 4 months left. For its own nominee program it puts health care and rural jobs first.', L + 'immigrating-to-newfoundland-and-labrador/atlantic-immigration-program/workers/', 1],
  ];
  // Ways to keep working while PR is under way: [title, what it is, who for, link].
  const W = CA + 'services/work-canada/';
  const keep = [
    ['Apply for your post-graduation permit', 'You have 180 days after your school confirms that you finished. Apply before your study permit ends if you can, so you may work while you wait.', ['study'], [['Post-graduation permit', CA + 'services/study-canada/work/after-graduation/eligibility.html']]],
    ['Send your next permit application before the last day', 'If IRCC gets your application to extend or change your work permit before it ends, you can stay and keep working under the same conditions until it decides. IRCC says to apply at least 30 days early. In-Canada extensions took about ' + I.temp('work_extension') + ' days on ' + I.permits + '.', ['work', 'pgwp', 'open'], [['How to extend', W + 'permit/temporary/extend/apply.html']]],
    ['Use the two-week rule if the LMIA is late', 'If your employer has sent a complete LMIA application but has no answer, you can still apply to extend when your permit has 2 weeks or less left.', ['work', 'pgwp', 'open'], [['How to extend', W + 'permit/temporary/extend/apply.html']]],
    // A fifth value names the only province where it applies.
    ['Quebec: up to 12 more months with the same employer', 'For workers whose permit names their Quebec employer. Quebec must have invited you under its Skilled Worker Selection Program, and you must have sent it your application for permanent selection (DSP). Your permit must still be valid, or have ended while you waited for an extension you asked for in time, or have ended on or after 13 March 2026. IRCC aims to answer in 30 days. Your spouse or partner in the same application can ask for an open permit. Open until 31 December 2027.', ['work'], [['IRCC notice of 23 December 2026', CA + 'news/notices/canada-extends-temporary-measure-support-workers-employers-quebec.html'], ['All conditions', CA + 'corporate/publications-manuals/operational-bulletins-manuals/temporary-residents/foreign-workers/public-policy-prospective-pr-quebec.html']], 'QC'],
    ['Manitoba: a new support letter', 'Only for people who got a Manitoba support letter in 2024 or 2025 and a work permit with it. If that permit has ended, or ends within 60 days, you can ask Manitoba for a new letter on its portal, open since 21 December 2026. You need a full-time job there, an active expression of interest, and no nomination yet. With the letter you ask IRCC for an open permit for Manitoba.', ['work', 'open'], [['Manitoba’s notice', 'https://immigratemanitoba.com/2026/12/manitoba-workforce-transition-bridge-temporary-public-policy-support-letter-application-portal-now-open/']], 'MB'],
    ['Nominee work permit', 'Once a province nominates you, it can give you a support letter for a permit tied to your employer. No LMIA is needed.', ['work', 'pgwp', 'open', 'study'], [['IRCC bulletin 699', CA + 'corporate/publications-manuals/operational-bulletins-manuals/bulletins-2026/699.html']]],
    ['Bridging open work permit', 'After you send your PR application as a nominee, you can ask for an open permit. Until 31 December 2027 you do not have to wait for IRCC’s receipt letter. The email that confirms you applied, plus proof you paid, is enough.', ['work', 'pgwp', 'open', 'study'], [['Bridging permit', W + 'pr-work-permits/bridging.html'], ['IRCC bulletin 699', CA + 'corporate/publications-manuals/operational-bulletins-manuals/bulletins-2026/699.html']]],
    ['Atlantic program work permit', 'With an offer from a designated employer and a referral letter from the province, you can get a 2-year permit for that employer. Your spouse can ask for an open permit.', ['work', 'pgwp', 'open', 'study'], [['Atlantic work permit', CA + 'services/immigrate-canada/atlantic-immigration/how-to-immigrate/temporary-work-permit.html']]],
    ['Open permit through your spouse or partner', 'Some spouses and partners of foreign workers in Canada can get an open permit. Check if yours qualifies.', ['work', 'pgwp', 'study'], [['Permits for family members', W + 'special-instructions/spouses-dependent-children.html']]],
    ['Stay as a visitor', 'You can apply for a visitor record to stay in Canada, but you must stop working.', ['work', 'pgwp', 'open', 'study'], [['Visitor record', CA + 'services/visit-canada/extend-stay.html']]],
    ['Restore your status', 'If your permit has already ended, you have 90 days to apply to restore it. You cannot work while you wait. The fee is $405.50 with a new work permit.', ['work', 'pgwp', 'open', 'study'], [['Restore your status', W + 'restore.html']]],
  ];
  // From IRCC's briefing to Parliament, 23 March 2026. These groups overlap, so they are not parts of one total.
  const people = { date: '31 January 2026', rows: [['Temporary workers in Canada', 1481590], ['People on a post-graduation permit', 488026], ['Spouses and dependants on open permits', 196803], ['People working while they wait for PR', 167000]], src: CA + 'corporate/transparency/committees/cimm-mar-23-2026/temporary-foreign-workers.html' };

  return { moving, aipPicks, pace, lmia, lowWage, left, keep, people, terms, times, ircc, irccId, decide, fee, cost, employer, jobLinks, jobAds, levels, faq, message };
})();
if (typeof module !== 'undefined') module.exports = LEARN;
