// Words for the Help pages, in plain language. Every rule was read on the page linked beside it on 27 December 2026.
const HELPTEXT = (() => {
  const S = 'https://www.canada.ca/en/immigration-refugees-citizenship/services/', PG = S + 'study-canada/work/after-graduation/', OFF = S + 'study-canada/work/work-off-campus.html', EX = S + 'work-canada/extend/', EE = S + 'immigrate-canada/express-entry/';
  const Q = n => `https://ircc.canada.ca/english/helpcentre/answer.asp?qnum=${n}`;

  // Where people get stuck: [group, the problem in their words, short answer, page].
  const stuck = [
    ['study', 'Will I get a post-graduation work permit, and for how long?', 'Check every rule against your own dates, and search your field of study.', 'pgwp'],
    ['study', 'How many hours can I work?', '24 a week off campus while classes are on. There are more limits in the breaks.', 'canwork-study'],
    ['study', 'I finished my course. Can I work now?', 'Only if you apply for a work permit before your study permit ends. It can end earlier than the printed date.', 'canwork-done'],
    ['study', 'Should I stay in my province or move?', 'Compare what each program asks from a new graduate.', 'students'],
    ['work', 'Which employers hire foreign workers for my job?', 'See the employers approved in the last year, by job and province.', 'jobs'],
    ['work', 'Is my job code right, and what must my employer write?', 'Tick what you really do, then make a letter with every point IRCC asks for.', 'letter'],
    ['work', 'My permit ends soon. Can I keep working?', 'Yes, if you apply before it ends and keep the same conditions.', 'canwork-work'],
    ['work', 'I want to change employers.', 'With an employer-specific permit you must ask first.', 'canwork-work'],
    ['work', 'Which programs still fit before my permit ends?', 'Enter the date and see the last day to start for each one.', 'permit'],
    ['work', 'My score is too low.', 'See which changes add the most points, and which programs do not use a score.', 'calculator'],
    ['apply', 'When do my papers run out?', 'Enter your dates and see what will be too old on the day you apply.', 'papers'],
    ['apply', 'I applied. How long will it take?', 'See how many people are ahead of you, from IRCC’s own numbers.', 'waiting'],
    ['apply', 'What does my application status mean?', 'Each status in plain words, and what to do.', 'waiting-status'],
    ['apply', 'My application came back, or was refused.', 'These are not the same thing. See what to do in each case.', 'waiting-ends'],
    ['safe', 'Is this job offer or consultant real?', 'Tick what happened and see the warning signs.', 'scams'],
  ];
  const groups = { study: 'I study, or just finished', work: 'I work, or want to', apply: 'I am applying, or waiting', safe: 'I am not sure who to trust' };
  // What the evidence says people struggle with: [number, what, source name, link].
  const proof = [
    ['43%', 'of 661 immigrants said long waiting times stress them most. Finding a job came next (40%), then high score cut-offs (30%).', 'Moving2Canada survey, June 2026', 'https://moving2canada.com/2026/06/moving2canada-community-survey-661-immigrants-canada/'],
    ['3', 'things clients asked IRCC to fix: faster processing, clearer updates on status and refusals, and early word about delays.', 'IRCC client survey 2025, briefing of March 2026', 'https://www.canada.ca/en/immigration-refugees-citizenship/corporate/transparency/committees/cimm-mar-23-2026/modernizing-canada-immigration-system.html'],
    ['153,000', 'students were flagged by their schools in 2023 and 2024 as possibly breaking their permit rules.', 'Auditor General, March 2026', 'https://www.canada.ca/en/auditor-general/our-work/audit-reports/auditor-general-report-2026-international-student-program-reforms.html'],
  ];

  // Can I work? [group, situation, yes | no | limit, answer, details, proof to show an employer, sources].
  const who = { study: 'I am a student', done: 'I just finished studying', work: 'I have a work permit', pr: 'I applied for PR, or plan to' };
  const work = [
    ['study', 'My program has not started yet', 'no', 'Not until your first day of classes.', ['This is true on and off campus, even if you are already in Canada.'], [], [['IRCC answer', Q(1471)]]],
    ['study', 'Classes are on, and the job is off campus', 'limit', 'Up to 24 hours a week, with all your jobs added together.', ['You must study full-time at a designated school, in a program of 6 months or more, and your study permit must say you may work.', 'Delivery apps, tips-based jobs and your own business count too. Keep a record of every hour.', 'If your permit still says 20 hours, the limit is 24.', 'Part-time students can work only in their last semester, and only if they were full-time until then.', 'Going over 24 hours breaks your permit rules. You can lose your status, and later permits can be refused.'], [], [['Work off campus', OFF]]],
    ['study', 'The job is on campus', 'yes', 'There is no limit on hours.', ['You must study full-time, and your permit must say you may work on campus.', 'It must be at your own campus. The employer can be the school, a professor, a student group or a business there.', 'Stop if you leave full-time studies, unless it is your last semester.'], [], [['Work on campus', S + 'study-canada/work/work-on-campus.html']]],
    ['study', 'My school is on a break', 'yes', 'Full-time is fine during a break your school sets.', ['The break must last at least 7 days in a row. A long weekend does not count.', 'At most 150 days in a row, and at most 180 days of full-time work in a calendar year.', 'If your program has no scheduled breaks, the 24-hour limit applies all year.'], [], [['IRCC answer', Q(503)]]],
    ['study', 'I have a co-op or internship', 'yes', 'College and university students no longer need a co-op permit.', ['This changed on 1 April 2026. An old co-op permit still works until it ends.', 'The placement must be required by your program, with a letter from your school, and be at most half of the program.', 'High school students still need a co-op work permit.', 'Co-op work does not count for the Canadian Experience Class.'], [], [['Student work placements', S + 'study-canada/work/intern.html']]],
    ['study', 'I am on a leave, or between two schools', 'no', 'Not on or off campus until you study again.', ['An approved leave can last up to 150 days. You keep your status, but you cannot work.', 'You must ask IRCC for a new study permit before you change college or university.'], [], [['Study permit conditions', S + 'study-canada/study-permit/while-you-study/study-permit-conditions.html']]],
    ['study', 'I work online for a company outside Canada', 'yes', 'Allowed, and it does not use up your 24 hours.', ['You must still meet the rules of your study permit.', 'It does not count as Canadian experience. That needs a Canadian employer.'], [], [['Work off campus', OFF]]],

    ['done', 'I finished, and have not applied for a work permit', 'no', 'Stop the day your school confirms that you finished.', ['The letter, transcript or email from your school counts, not the graduation ceremony.', 'You can work again as soon as you apply for a work permit, if you apply before your study permit ends.', 'Your study permit ends on the printed date or 90 days after you finish, whichever comes first.'], [], [['Working after you finish', Q(1472)], ['When a study permit ends', Q(755)]]],
    ['done', 'I applied for my post-graduation permit before my study permit ended', 'yes', 'Full-time, until IRCC decides.', ['You must have finished the program, been allowed to work off campus, and never gone over your hours.', 'You may keep working even after the date on IRCC’s letter has passed.', 'If IRCC refuses, stop the same day.'], ['Your completion letter or transcript', 'Your study permit', 'The receipt from IRCC, dated before your study permit ended', 'The letter IMM 0127, if IRCC sent you one'], [['IRCC answer', Q(1181)], ['What to show an employer', Q(1507)]]],
    ['done', 'My study permit ended before I applied', 'no', 'Not until the new permit is approved.', ['You have 90 days after it ends to apply and restore your student status. You pay two fees.', 'After 90 days you must leave Canada. You can still apply from outside, within 180 days of finishing.'], [], [['How to apply', PG + 'apply.html']]],
    ['done', 'I finished, and will start another program', 'yes', 'Full-time between the two programs.', ['You need written proof that you finished, and a letter of acceptance for a new full-time program.', 'The new program must start within 150 days of the day your school confirmed that you finished.', 'Your study permit must be valid, or you applied to extend it before it ended.'], [], [['Work off campus', OFF]]],
    ['done', 'I want to travel while I wait', 'limit', 'You can keep working when you return, but you need a valid visa or eTA to get back in.', ['A permit is not a visa. If your visa has ended, get a new one before you return.', 'Carry proof that you applied, such as the receipt.', 'You cannot apply for a post-graduation permit at the border.'], [], [['IRCC answer', Q(1309)]]],

    ['work', 'My permit is still valid', 'limit', 'Yes, within the rules printed on it.', ['If it names an employer, you can work only for that employer.', 'An open permit lets you work for almost anyone.', 'Look at where a place or job is printed. Under “Conditions” or “Remarks” you must follow it. Under “Additional information” you do not.'], [], [['Which employers', Q(165)], ['Where it is printed', Q(1414)]]],
    ['work', 'I applied to extend it before it ended', 'yes', 'Under the same conditions, until IRCC decides.', ['This is called maintained status. Stay with the same employer and job if your permit names one.', 'Do not leave Canada if you need to work. When you come back you cannot work until the new permit is approved.', 'You may keep working after the date on IRCC’s letter, and even if your SIN has expired.'], ['The letter in your IRCC account that says you can keep working (WP-EXT)', 'Your old work permit', 'If you applied on paper: a copy of the application, the fee receipt and the courier tracking'], [['After you extend', EX + 'after-apply.html'], ['Leaving Canada', S + 'admissibility-enforcement/consequences-unauthorized-work.html'], ['Expired SIN', Q(1505)]]],
    ['work', 'It ended, and I had not applied', 'no', 'Stop now. You have 90 days to ask for your status back.', ['You cannot work until you get the new permit. Approval is not guaranteed.', 'After 90 days you must leave Canada.'], [], [['IRCC answer', Q(192)]]],
    ['work', 'I want to change employers', 'limit', 'With an open permit, yes, any time. With an employer-specific permit, not before IRCC says so.', ['First apply for a new permit for the new employer.', 'Then use IRCC’s web form to ask to start early. Put the code PPCHANGEWORK2020 in your message.', 'IRCC says it answers in about 10 to 15 days. Wait for that email before your first day.'], ['The email from IRCC that lets you start'], [['Changing jobs or employers', EX + 'change-jobs-employers.html']]],
    ['work', 'I lost my job', 'limit', 'You can stay until your permit ends, but an employer-specific permit does not let you work for anyone else.', ['Get a new offer and apply for a new permit.', 'Do not start until the permit is approved, or IRCC emails you that you may.'], [], [['If you lose your job', EX + 'change-jobs-employers.html']]],
    ['work', 'I applied to become a student or visitor instead', 'no', 'Stop on the day your work permit ends.', ['You can stay while you wait, but you cannot work or study until you get the new permit.'], [], [['IRCC answer', Q(188)]]],
    ['work', 'I want to take a course while I work', 'limit', 'Up to 6 months, without a study permit, until 31 December 2027.', ['IRCC tells eligible work permit holders that they may do this. It ends after 6 months, or when your work permit ends if that is sooner.', 'Full-time studies still need a study permit.'], [], [['IRCC notice of 9 September 2026', 'https://www.canada.ca/en/immigration-refugees-citizenship/news/notices/economic-growth-public-services-contributions-temporary-workers.html']]],
    ['work', 'My boss treats me badly or takes my pay', 'yes', 'You may get an open permit so you can leave.', ['It is for people with an employer-specific permit who are abused or at risk of abuse at work.', 'Abuse can be physical, sexual, mental or about money. In an emergency call 911.'], [], [['Permit for vulnerable workers', S + 'work-canada/special-instructions/vulnerable-workers.html']]],

    ['pr', 'I have an Express Entry profile, or an invitation', 'no', 'Neither one lets you work or stay.', ['You still need a valid work permit. Extend it on time.'], [], [['If your permit ends after an invitation', Q(1135)]]],
    ['pr', 'I sent my PR application, and my permit ends soon', 'limit', 'The application alone does not let you work. A bridging open work permit can.', ['For Express Entry you can ask when your work permit has 4 months or less left and is still valid.', 'You must be in Canada and waiting for a decision on your PR application.'], [], [['IRCC answer', Q(676)], ['Bridging permit', S + 'work-canada/pr-work-permits/bridging.html']]],
    ['pr', 'I am in Canada as a visitor', 'no', 'A visitor visa or eTA does not let you work.', ['Most visitors cannot apply for a work permit from inside Canada.', 'Working without permission can lead to removal, a 5-year ban and refused applications, including PR.'], [], [['Working without permission', S + 'admissibility-enforcement/consequences-unauthorized-work.html']]],
  ];

  // Status words in IRCC's application tracker: [status, meaning, what to do].
  const status = {
    top: [
      ['Received', 'IRCC has your application and is checking that nothing is missing.', 'Nothing yet. Keep a copy of everything you sent.'],
      ['In progress', 'It is complete, and IRCC is still reviewing it.', 'Look at “Your next steps” in the tracker often. Answer requests fast.'],
      ['Closed', 'It was approved, refused, or you withdrew it. It also says this if you did not answer in time.', 'Read the message in your account. IRCC contacts you before it closes a file.'],
    ],
    part: [
      ['Not started', 'IRCC has not looked at this part yet. Files often wait in line for a long time.', 'Nothing. It does not mean something is wrong.'],
      ['Waiting on you', 'IRCC needs a paper or an answer from you.', 'Send it now. Late papers are one of the main reasons for delays.'],
      ['In progress', 'IRCC is reviewing this part.', 'Nothing.'],
      ['Completed', 'This part is done.', 'Nothing. The other parts may still take time.'],
      ['Exempted', 'You do not need this part.', 'Nothing.'],
    ],
    src: Q(1611),
  };
  // After you send a PR application: [step, what happens].
  const steps = [
    ['You send it', 'The clock starts the day IRCC gets a complete application.'],
    ['IRCC checks it is complete', 'If a paper is missing, it comes back and you get your fees back.'],
    ['You get a receipt', 'Status updates appear only after this letter or email.'],
    ['Fingerprints and photo', 'You have 30 days from the letter. You need new ones for every PR application.'],
    ['Health, police and background checks', 'Security checks do not show in the tracker. It can look as if nothing happens.'],
    ['Decision', 'IRCC tells you in your account. If it is yes, you get a Confirmation of Permanent Residence. It cannot be extended.'],
  ];
  const tell = ['A birth, adoption, marriage, separation, divorce or death in the family', 'A new address, phone number or email', 'A new job, a lost job or a changed job offer', 'A new diploma or new language results', 'Your province took back its nomination, or you no longer plan to live there', 'A new consultant or lawyer, or you stopped using one', 'A mistake or a missing paper in what you sent'];
  // How an application can end: [what, meaning, what to do, sources].
  const ends = [
    ['It came back as incomplete', 'This is not a refusal. Something was missing, so IRCC did not review it. Your fees come back.', ['Read the letter to see what was missing.', 'Fix it and send everything again. The clock starts again on that day.', 'With Express Entry you need a new profile and a new invitation.'], [['Returned applications', Q(1492)], ['The checklist officers use', 'https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/permanent-residence/express-entry/applications-received-on-after-january-1-2016-completeness-check.html']]],
    ['It was refused', 'IRCC reviewed it and decided that you do not meet a rule. The letter says which one.', ['You can apply again at any time, unless the letter says you cannot.', 'Apply again only with something new that answers the reason. The same papers bring the same answer.', 'Check the last day of your permit right away. A refusal can end your right to work.'], [['Applying again', Q('023')]]],
    ['A study, work or visitor permit was refused', 'There is no appeal for these.', ['Apply again with new information, or ask the Federal Court to look at the decision.'], [['After a temporary refusal', Q(1675)]]],
    ['You think the officer made a mistake', 'You can ask the Federal Court for leave and judicial review.', ['The deadline is short: 15 days for decisions made in Canada, 60 days for decisions made outside, from the day you were told.', 'Speak to a lawyer in the first few days.'], [['Federal Court guide', 'https://www.fct-cf.ca/en/pages/representing-yourself/practice-guides/how-to-file-an-application-for-leave-and-for-judicial-review-immigration']]],
    ['IRCC says you gave false information', 'You can be barred from Canada for 5 years, even if someone else filled in the form.', ['Get a lawyer before you answer. The deadline in the letter is usually short.'], [['Being honest with IRCC', EE + 'after-apply.html']]],
  ];
  const ask = { web: 'https://www.canada.ca/en/immigration-refugees-citizenship/corporate/contact-ircc/web-form.html', time: S + 'application/check-processing-times.html', start: Q(1474), how: Q('068') };

  // What an employer letter must have, from the list officers use.
  const must = ['Company letterhead, with address, phone number and email', 'Your full name', 'Every job title you had there, with the dates', 'What you did in each job', 'Hours a week', 'Pay for a year, plus benefits', 'If you still work there or not', 'Name, title and signature of your supervisor or the personnel officer'];
  const letterSrc = 'https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/permanent-residence/express-entry/applications-received-on-after-january-1-2016-completeness-check.html';

  // Warning signs. 2 = stop at once, 1 = check first.
  const signs = [
    [2, 'They asked me to pay for a job offer, an LMIA or a work permit', 'IRCC lists this as a sign of fraud. No employer or recruiter may charge you for a job.'],
    [2, 'They promised me PR, a visa or a nomination', 'Nobody can promise that. Only government officers decide.'],
    [2, 'They told me to use a job, letter or bank record that is not real', 'You are responsible for your application, even if someone else fills it in. You can be barred for 5 years.'],
    [2, 'They want gift cards, a prepaid card, Western Union, MoneyGram or a transfer to a person', 'IRCC never takes fees this way. You pay IRCC only on its own website.'],
    [2, 'They said I will be arrested or deported if I do not pay now', 'IRCC never threatens people over unpaid fees. Hang up.'],
    [2, 'They say they are from IRCC, but write from Gmail, Hotmail, Yahoo or social media', 'IRCC never uses free email or social media to contact you.'],
    [2, 'I must give back part of my pay, or work for a room and food', 'IRCC lists free room and board for work as a warning sign. Your pay must match your contract.'],
    [1, 'They offer a special deal or faster processing', 'Fees and speed are the same for everyone. Paying someone does not make it faster.'],
    [1, 'They are not on the list of licensed consultants or lawyers', 'Only a licensed consultant, a lawyer, a Quebec notary or an Ontario paralegal may charge you for advice.'],
    [1, 'They said every school or program leads to a post-graduation work permit', 'It is not true. Check your own program first.'],
    [1, 'They do not want me to see my own application', 'Ask for a copy of everything. Read it before it is sent.'],
    [1, 'They contacted me first, on social media', 'IRCC warns about sending papers or money through social media.'],
  ];
  const checks = [
    ['A consultant', 'Search the public register. The name must be active.', 'https://college-ic.ca/protecting-the-public/find-an-immigration-consultant'],
    ['A lawyer or paralegal', 'Search the law society of the province.', S + 'immigration-citizenship-representative/choose/authorized.html'],
    ['A school', 'Find it on IRCC’s list, and look at “Offers PGWP-eligible programs”.', S + 'study-canada/study-permit/prepare/designated-learning-institutions-list.html'],
    ['An employer', 'See who broke the rules, and who is banned from hiring.', S + 'work-canada/employers-non-compliant.html'],
    ['A website', 'Real government sites end in canada.ca or .gc.ca. Forms and guides are free.', Q(1206)],
  ];
  const report = [
    ['Money lost, fake emails, calls or websites', 'Canadian Anti-Fraud Centre, and your local police', S + 'protect-fraud/report-fraud.html'],
    ['A fake job, a sold LMIA or a false marriage', 'Border Watch Line of the Canada Border Services Agency', S + 'protect-fraud/report-fraud.html'],
    ['A bad consultant', 'College of Immigration and Citizenship Consultants', 'https://college-ic.ca/protecting-the-public'],
    ['Abuse at work', 'You may get an open permit to leave that job', S + 'work-canada/special-instructions/vulnerable-workers.html'],
  ];
  const langs = S + 'protect-fraud/study-permit-fraud.html';

  return { stuck, groups, proof, who, work, status, steps, tell, ends, ask, must, letterSrc, signs, checks, report, langs };
})();
if (typeof module !== 'undefined') module.exports = HELPTEXT;
