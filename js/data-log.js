// What changed on this site, newest first. The Sources page shows it, and "node tools/changelog.mjs" writes CHANGELOG.md from it.
// score: true means results or points can differ from before. tests/golden.test.js fails until such a change has its own entry here.
const LOG = [
  { id: 5, date: '2026-12-27', score: true, title: 'News every morning, and numbers that update by themselves', items: [
    'New page: news and draws from 25 official pages, for Canada and each province.',
    'Express Entry scores, provincial draws, spaces left in Alberta and Saskatchewan, intake dates, waiting times and LMIA city rates now come straight from the official pages, every morning.',
    'About 160 official rules pages are compared with the day we read them. If one changes, every guide, score or answer that relies on it shows a warning until the change has been read and a person has approved the correction.',
    'New: how some workers in Quebec can get up to 12 more months, how Manitoba renews its support letters, and taking a course while you work.',
    'New in the list of ways to get PR: the pilot for French-speaking students, which opens for PR in winter 2027, and the Hong Kong pathways, closed since 31 August 2026.',
    'Rural and French-speaking community programs: long-haul truck drivers do not qualify. In the rural program you also need valid status until you become a permanent resident.',
  ] },
  { id: 4, date: '2026-12-27', score: true, title: 'Clearer results, and help with common problems', items: [
    'Results now start with the conditions that are still open. A program is called open to you only when no rule we can compare is missing.',
    'Every score shows its maximum, the pass mark or last cut-off with its date, and a link to how we work it out. Scores stay marked as partial until every needed answer is in.',
    'Manitoba’s points now count a friend or distant relative there (50), a trade certificate (70), and all full-time work of the last 5 years.',
    'Corrected: an estimate for another province no longer counts months you worked somewhere else as months there.',
    'Manitoba’s chances now follow the rounds it held from August to December 2026: which job groups it took, and that it invited people outside the province only when it recruited them itself.',
    'Saskatchewan’s 60 of 110 points and Manitoba’s 60 of 100 points are now worked out from your answers. A Canadian program counts for points only after you finish it.',
    'Corrected: Express Entry results now say that you must plan to live outside Quebec.',
    'Corrected: Manitoba’s business program is open, not paused. The rules for its student entrepreneurs and Mitacs interns are now complete.',
    'New pages: post-graduation permit check, can I work, employer letter, paper dates, waiting times, scams, and employers who hire foreign workers.',
    'Each guide says where and when its rules were read, and since when they apply where the government says so.',
    'One button clears every answer. There is a page to report a mistake.',
  ] },
  { id: 3, date: '2026-12-27', score: false, title: 'Where a job is easier to get', items: ['New page that ranks the provinces by open jobs for every 100 people, for any job code or TEER level.'] },
  { id: 2, date: '2026-12-26', score: true, title: 'Every program compared with your own answers', items: [
    'You enter your permit date, job and history, and see every rule next to your answer. Nothing is filled in for you.',
    'Corrected: where work from another province counts for the Atlantic program, PEI, Alberta and Nova Scotia.',
  ] },
  { id: 1, date: '2026-12-26', score: true, title: 'First version', items: ['Rankings, a guide for every program, a student planner and score calculators.'] },
];
if (typeof module !== 'undefined') module.exports = LOG;
