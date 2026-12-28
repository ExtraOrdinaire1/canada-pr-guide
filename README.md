# Canada PR by province

**https://extraordinaire1.github.io/canada-pr-guide/**

A guide to permanent residence in Canada. It has:

- a checker for 55 programs: you enter your permit, job, work history, school and language, and see every rule next to your own answer, with the open conditions first
- a work permit page: enter the day your permit ends, then see the dates counted back from it and which programs still fit
- points estimates for Express Entry and six provinces, line by line, with what would change them most
- a step-by-step guide with tick boxes for 85 programs, each with its official page and the day it was read
- job chances: which provinces have the most open jobs for every 100 people in a job, and which employers were approved to hire foreign workers for it
- news and draws from 25 official pages, read every day, for Canada and each province
- help with common problems: the post-graduation work permit, when you may work, the employer letter, paper dates, waiting times, application statuses and scams
- a plain page for every program and province in `p/`, for search engines, printing and people without JavaScript

**Information, not legal advice.** This is not a government website. Rules were read on 26 December 2026 and change often. Confirm on the official page, or with a licensed consultant (RCIC) or lawyer, before you apply or pay anyone.

## Nothing is assumed

Every question starts empty. If an answer is missing, the site names it, and marks the result as partial. A program is called open to you only when no rule the site can compare is missing. Numbers the site works out itself are marked “Estimate”, with a link to the method. Where a government does not publish a time or a date, the site says so.

What you type stays in your own browser. It is not sent anywhere, and one button clears it.

## News and numbers update by themselves

Twice a day GitHub runs `tools/update.py` (`.github/workflows/update.yml`, free for a public repository). It does three things:

1. **News.** It reads 25 official pages of IRCC, Service Canada, ten provinces and territories, and writes the News page.
2. **Numbers.** It copies Express Entry rounds and scores, provincial draws, spaces left in Alberta and Saskatchewan, intake dates, LMIA city rates and pay lines, and waiting times. Points estimates, program statuses, province facts and dates follow by themselves.
3. **Rules.** It compares about 160 official rules pages, sentence by sentence, with the day a person last read them. If one changed, every guide, score or answer that relies on it shows a warning.

**It never rewrites a rule.** A program can copy a number, but it cannot judge what a new rule means for someone's status. The page has to be read, and a person has to approve the correction.

Then the whole site is tested. If a test fails, nothing is published and GitHub emails the owner. If a source does not answer, yesterday's numbers stay and the News page names the source.

**When a page changed,** work in a separate draft folder, about once a week. Nothing reaches the website before the owner has approved the draft:

    python tools/weekly.py start              makes the draft folder, and lists every changed page with its old and new sentences
    python tools/weekly.py read <address>     this page was read, and the draft is right about it
    python tools/weekly.py check              builds the draft and runs every test
    python tools/weekly.py publish            after the owner said yes: tests again, publishes, and removes the warnings

In the draft, correct the guide (`js/data-guides.js`) and the rule (`js/check.js`), add an entry to `js/data-log.js`, and commit. `publish` stops if a page changed again since it was read, if a test fails, or if the draft holds a name or folder of your computer.

GitHub can start it hours late, so the times are not exact. The robot saves its work in this repository, so run `git pull` before you change anything.

**To stop it:** open Actions on GitHub, choose "Daily update", then "Disable workflow". The site warns its visitors when the numbers are more than 7 days old.

## Run your own copy

Download the repository and open `index.html` in a browser. There is nothing to install.

## Files

| File | What it holds |
|---|---|
| `js/site.js` | The address of the site, and where mistake reports go |
| `js/data-guides.js` | The guide for every program, when it was read, and when its rules started |
| `js/data-rules.js` | Province facts, every way to get PR, dates and sources, entered by hand |
| `js/data-learn.js` | Word list, common questions, times, costs, what employers must do, and how often each program picks people |
| `js/data-help.js`, `js/help.js` | The words and the rules of the Help pages |
| `js/data-towns.js` | Alberta’s 31 rural communities and the federal community programs |
| `js/data-log.js` | Every change to the site that people should know about |
| `js/data-live.js`, `js/data-news.js`, `js/data-waits.js`, `tools/state/` | Scores, draws, news and waiting times, written every day by `tools/update.py`. Do not edit by hand |
| `js/live.js` | Turns those numbers into scores, sentences and dates for the whole site |
| `tools/sources.py`, `tools/watch.py` | How each official page is read, and how a changed rules page is noticed |
| `tools/weekly.py` | The weekly reading: old and new sentences side by side, a draft, and publishing it after approval |
| `js/data-ircc.js`, `js/data-noc.js`, `js/data-hiring.js`, `js/more/` | Government data, made by the scripts in `tools/` |
| `js/ask.js` | Every question the site asks, when it is asked, and what counts as a mistake |
| `js/check.js` | The rules of 55 programs, compared one by one with the answers |
| `js/calc.js`, `js/hiring.js` | Scores and rankings |
| `js/app.js`, `js/pages-help.js`, `js/pages-news.js`, `css/site.css` | The pages and their look |
| `p/`, `sitemap.xml`, `CHANGELOG.md` | Made by `tools/build_pages.mjs`. Do not edit by hand |
| `tests/` | The tests, and ten made-up people whose results are written down in `golden.json` |

## Update it

After any change (Node.js 18 or later):

    node tools/build_pages.mjs
    node --test tests/*.test.js
    python -m unittest discover -s tests -p "*_test.py"

**When a score or a result changes,** the test for the ten made-up people fails. See what changed with `node tools/golden.mjs`. If it is right, add an entry with `score: true` to `js/data-log.js`, then run it again with `--write`.

**Statistics** (Python 3.9 or later):

| When | Run |
|---|---|
| IRCC posts new landing numbers, monthly | `python tools/build_data.py` |
| Statistics Canada posts a new quarter, mid-March, June, September and December | `python tools/build_hiring.py` |
| IRCC posts a new list of fields of study, or Service Canada a new list of employers | `python tools/build_help.py` |

**Rules read by hand:** after reading them again, change `read` and `checked` in `js/data-rules.js` and the dates in `js/data-guides.js`.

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
- Waiting times are published numbers only. How often each program picks people (`pace` in `js/data-learn.js`) updates by itself for Express Entry. For the provinces it was counted by hand up to 18 December 2026.
- Saskatchewan has no news list that a program can read, so its rules pages are watched instead.
- Job chances use open jobs divided by people in the job. Statistics Canada hides unreliable numbers, so 292 of the 516 jobs are compared through a wider group, and some provinces are estimated or not ranked. The page says which.
- The employer list shows approvals from July 2025 to June 2026, at most 50 employers for each job and province. An approval does not mean that the employer is hiring now.
