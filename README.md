# Canada PR by province

A guide to permanent residence in Canada. It has:

- a short question-and-answer planner that gives one clear plan, with first steps, time and cost
- a work permit page: enter the day your permit ends and see the best case with real dates, which programs still fit, and how to keep working
- a page on moving: which provinces accept work you did somewhere else, with a source for every rule
- a step-by-step guide with tick boxes for every PNP program and the main federal ones
- all 11 provincial and territorial nominee programs, ranked and compared side by side
- plain-word explanations: tap any dotted word to see what it means
- a search that ranks the provinces for any TEER level, NOC code or job title
- a student planner for staying or moving
- score calculators for Express Entry and six provincial grids

**Information, not legal advice.** This is not a government website. Rules were checked on 26 December 2026 and change often. Confirm on the official page, or with a licensed consultant (RCIC) or lawyer, before you apply or pay anyone.

## Open it

**https://extraordinaire1.github.io/canada-pr-guide/**

To run your own copy, download the repository and open `index.html` in a browser. There is nothing to install.

What you type in the calculator stays in your own browser. It is not sent anywhere.

## Files

| File | What it holds |
|---|---|
| `js/data-guides.js` | The step-by-step guide for every program |
| `js/data-rules.js` | Province facts, cut-offs, dates and sources, entered by hand |
| `js/data-ircc.js` | Government statistics, 2015 to October 2026, made by the script below |
| `js/data-learn.js` | Word list, common questions, times, costs, what employers must do, and how often each program picks people |
| `js/data-noc.js` | Every official job code with example titles, made by `tools/build_noc.py` |
| `js/calc.js` | All scoring, matching and ranking, with the job lists each province publishes |
| `js/app.js`, `css/site.css` | The pages and their look |
| `tests/calc.test.js` | Checks on the scoring |

## Update it

Refresh the statistics after IRCC's monthly update (needs Python 3.9 or later):

    python tools/build_data.py

Check the scoring after any change (needs Node.js 18 or later):

    node --test tests/calc.test.js

## Limits

- The official sites of Ontario, Manitoba, Prince Edward Island and Yukon blocked automated reading. Their rules come from immigration news and consultant pages and can contain mistakes.
- The 0 to 10 scores for how open each province's rules are, and the method behind the TEER ranking, are this guide's own opinion. Both are explained on the site.
- The “Does my work count?” rules live in `moving` and `aipPicks` in `js/data-learn.js`. A test checks that they agree with the matcher in `js/calc.js`, so change both together.
- The permit page mixes published times with this guide's own estimates, such as how long it takes to find a job. Every step says which one it is. After a new year or a new round, update `pace` and `lmia` in `js/data-learn.js`.
- Statistics and job codes come from IRCC and Statistics Canada open data. IRCC rounds to the nearest 5.
