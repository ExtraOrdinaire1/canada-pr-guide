# Canada PR by province

**https://extraordinaire1.github.io/canada-pr-guide/**

A guide to permanent residence in Canada. It has:

- a checker for 55 programs: you enter your permit, job, work history, school and language, and see every rule next to your own answer, with the open conditions first
- a work permit page: enter the day your permit ends, then see the dates counted back from it and which programs still fit
- points estimates for Express Entry and six provinces, line by line, with what would change them most
- a step-by-step guide with tick boxes for 85 programs, each with its official page and the day it was read
- job chances: which provinces have the most open jobs for every 100 people in a job, and which employers were approved to hire foreign workers for it
- help with common problems: the post-graduation work permit, when you may work, the employer letter, paper dates, waiting times, application statuses and scams
- a plain page for every program and province in `p/`, for search engines, printing and people without JavaScript

**Information, not legal advice.** This is not a government website. Rules were read on 26 December 2026 and change often. Confirm on the official page, or with a licensed consultant (RCIC) or lawyer, before you apply or pay anyone.

## Nothing is assumed

Every question starts empty. If an answer is missing, the site names it, and marks the result as partial. A program is called open to you only when no rule the site can compare is missing. Numbers the site works out itself are marked “Estimate”, with a link to the method. Where a government does not publish a time or a date, the site says so.

What you type stays in your own browser. It is not sent anywhere, and one button clears it.

## Run your own copy

Download the repository and open `index.html` in a browser. There is nothing to install.

## Files

| File | What it holds |
|---|---|
| `js/site.js` | The address of the site, and where mistake reports go |
| `js/data-guides.js` | The guide for every program, when it was read, and when its rules started |
| `js/data-rules.js` | Province facts, cut-offs, dates and sources, entered by hand |
| `js/data-learn.js` | Word list, common questions, times, costs, what employers must do, and how often each program picks people |
| `js/data-help.js`, `js/help.js` | The words and the rules of the Help pages |
| `js/data-towns.js` | Alberta’s 31 rural communities and the federal community programs |
| `js/data-log.js` | Every change to the site that people should know about |
| `js/data-ircc.js`, `js/data-noc.js`, `js/data-hiring.js`, `js/data-waits.js`, `js/more/` | Government data, made by the scripts in `tools/` |
| `js/ask.js` | Every question the site asks, when it is asked, and what counts as a mistake |
| `js/check.js` | The rules of 55 programs, compared one by one with the answers |
| `js/calc.js`, `js/hiring.js` | Scores and rankings |
| `js/app.js`, `js/pages-help.js`, `css/site.css` | The pages and their look |
| `p/`, `sitemap.xml`, `CHANGELOG.md` | Made by `tools/build_pages.mjs`. Do not edit by hand |
| `tests/` | The tests, and ten made-up people whose results are written down in `golden.json` |

## Update it

After any change (Node.js 18 or later):

    node tools/build_pages.mjs
    node --test tests/*.test.js

**When a score or a result changes,** the test for the ten made-up people fails. See what changed with `node tools/golden.mjs`. If it is right, add an entry with `score: true` to `js/data-log.js`, then run it again with `--write`.

**Statistics** (Python 3.9 or later):

| When | Run |
|---|---|
| IRCC posts new landing numbers, monthly | `python tools/build_data.py` |
| Statistics Canada posts a new quarter, mid-March, June, September and December | `python tools/build_hiring.py` |
| IRCC posts new waiting times, monthly, or a new list of fields of study or employers | `python tools/build_help.py` |

**Rules read by hand:** after reading them again, change `read` and `checked` in `js/data-rules.js` and the dates in `js/data-guides.js`. Service Canada changes the city unemployment rates for low-wage LMIAs every 3 months, next on 8 January 2027. Enter them under `lowWage` in `js/data-learn.js`.

`node tools/check_sources.mjs` lists what is old or missing. Add `--links` to try every outside link. GitHub runs the tests on every change, and the links every night.

## Two things only the owner can add

- **A place for reports.** Put an email address in `reports` in `js/site.js`. The report page then shows “Send by email”, which needs no account.
- **Your own domain.** Add it in the GitHub Pages settings, change `url` in `js/site.js` and the two addresses in `index.html`, then run `node tools/build_pages.mjs`. Every page, the sitemap and the shared cards follow. Old links with `#` keep working.

## Limits

- The official sites of Prince Edward Island and Yukon block automated reading. Their rules come from consultant and news pages and are marked as not confirmed.
- Rules about employers, savings and some provincial grids cannot be compared with the answers. They are marked “Check yourself”.
- Alberta’s communities change their status often. No current status was found for 10 of the 31.
- The 0 to 10 scores for how open each province’s rules are, and the method behind the ranking of PR rules by job, are this guide’s own opinion. Both are explained on the site.
- The “Does my work count?” rules live in `moving` and `aipPicks` in `js/data-learn.js`. A test checks that they agree with `js/check.js`, so change both together.
- Waiting times are published numbers only. After a new round, update `pace` in `js/data-learn.js` and the waits in `js/check.js`.
- Job chances use open jobs divided by people in the job. Statistics Canada hides unreliable numbers, so 292 of the 516 jobs are compared through a wider group, and some provinces are estimated or not ranked. The page says which.
- The employer list shows approvals from July 2025 to June 2026, at most 50 employers for each job and province. An approval does not mean that the employer is hiring now.
