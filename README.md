# Canada PR by province

A guide to permanent residence in Canada. It has:

- a checker for 55 programs: you enter your permit, job, work history, school and language, and see every rule next to your own answer
- a work permit page: enter the day your permit ends and see the last day to start work under each program's rules, which programs still fit, and how to keep working
- the status and own conditions of Alberta's 31 rural communities
- a page on moving: which provinces accept work you did somewhere else, with a source for every rule
- a step-by-step guide with tick boxes for every PNP program and the main federal ones
- all 11 provincial and territorial nominee programs, ranked and compared side by side
- plain-word explanations: tap any dotted word to see what it means
- job chances: enter a TEER level, NOC code or job title and see which provinces have the most open jobs for every 100 people in that job, with pay, unemployment, live job ads and LMIA limits
- a search that ranks the provinces by their PR rules for any TEER level, NOC code or job title
- a student planner for staying or moving
- score calculators for Express Entry and six provincial grids

**Information, not legal advice.** This is not a government website. Rules were checked on 26 December 2026 and change often. Confirm on the official page, or with a licensed consultant (RCIC) or lawyer, before you apply or pay anyone.

## Nothing is assumed

Every question starts empty. If an answer is missing, the site names it instead of guessing, and it suggests nothing until the main questions are answered. Where a government does not publish a waiting time, the site says so.

## Open it

**https://extraordinaire1.github.io/canada-pr-guide/**

To run your own copy, download the repository and open `index.html` in a browser. There is nothing to install.

What you type stays in your own browser. It is not sent anywhere.

## Files

| File | What it holds |
|---|---|
| `js/data-guides.js` | The step-by-step guide for every program |
| `js/data-rules.js` | Province facts, cut-offs, dates and sources, entered by hand |
| `js/data-ircc.js` | Government statistics, 2015 to October 2026, made by the script below |
| `js/data-learn.js` | Word list, common questions, times, costs, what employers must do, and how often each program picks people |
| `js/data-noc.js` | Every official job code with example titles, made by `tools/build_noc.py` |
| `js/data-hiring.js` | Open jobs, workers, pay and outlook for 516 jobs in 13 provinces and territories, made by `tools/build_hiring.py` |
| `js/hiring.js` | The job chances ranking, and when a number is too weak to rank |
| `js/data-towns.js` | Alberta's 31 rural communities and the federal community programs, with each one's own conditions |
| `js/ask.js` | Every question the site asks, and when it is asked |
| `js/check.js` | The rules of 55 programs, checked one by one against the answers |
| `js/calc.js` | All scoring and ranking, with the job lists each province publishes |
| `js/app.js`, `css/site.css` | The pages and their look |
| `tests/calc.test.js` | Checks on the scores and data |
| `tests/check.test.js` | Checks on the program rules, with dates and random people |
| `tests/hiring.test.js` | Checks on the job chances ranking, for every job code |

## Update it

Refresh the statistics after IRCC's monthly update (needs Python 3.9 or later):

    python tools/build_data.py

Refresh the job numbers in mid-March, June, September and December, when Statistics Canada posts a new quarter:

    python tools/build_hiring.py

Service Canada changes the city unemployment rates for low-wage LMIAs every 3 months, next on 8 January 2027. Enter them by hand under `lowWage` in `js/data-learn.js`. After the end date, the page warns that they are old.

Run the checks after any change (needs Node.js 18 or later):

    node --test tests/*.test.js

## Limits

- The official sites of Prince Edward Island and Yukon block automated reading. Their rules come from consultant and news pages, are marked as not confirmed, and are never shown as the best option.
- Alberta's communities change their status often. No current status was found for 10 of the 31. Read them again in early 2027, when new spaces are posted.
- The 0 to 10 scores for how open each province's rules are, and the method behind the TEER ranking, are this guide's own opinion. Both are explained on the site.
- The “Does my work count?” rules live in `moving` and `aipPicks` in `js/data-learn.js`. A test checks that they agree with `js/check.js`, so change both together.
- Waiting times are published numbers only. After a new year or a new round, update `pace` and `lmia` in `js/data-learn.js` and the waits in `js/check.js`.
- Job chances use open jobs divided by people in the job. Statistics Canada hides unreliable numbers, so 292 of the 516 jobs are compared through a wider group of similar jobs, and some provinces are estimated or not ranked. The page says which. Job Bank’s star ratings are not used for the order, because Job Bank says they cannot be compared between provinces.
- Statistics and job codes come from IRCC and Statistics Canada open data. IRCC rounds to the nearest 5.
