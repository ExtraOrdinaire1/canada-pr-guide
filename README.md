# Canada PR by province

A guide to permanent residence in Canada. It ranks all 11 provincial and territorial nominee programs, explains how to apply, and works out your score.

**Information, not legal advice.** This is not a government website. Rules were checked on 26 December 2026 and change often. Confirm on the official page, or with a licensed consultant (RCIC) or lawyer, before you apply or pay anyone.

## Open it

Download the repository and open `index.html` in a browser. There is nothing to install.

What you type in the calculator stays in your own browser. It is not sent anywhere.

## Files

| File | What it holds |
|---|---|
| `js/data-rules.js` | Program rules, cut-offs, dates and sources, entered by hand |
| `js/data-ircc.js` | Government statistics, 2015 to October 2026, made by the script below |
| `js/calc.js` | All scoring, matching and ranking |
| `js/app.js`, `css/site.css` | The pages and their look |
| `tests/calc.test.js` | Checks on the scoring |

## Update it

Refresh the statistics after IRCC's monthly update (needs Python 3.9 or later):

    python tools/build_data.py

Check the scoring after any change (needs Node.js 18 or later):

    node --test tests/calc.test.js

## Limits

- The official sites of Ontario, Manitoba, Prince Edward Island and Yukon blocked automated reading. Their rules come from immigration news and consultant pages and can contain mistakes.
- The 0 to 10 scores for how open each province's rules are, used in the ranking, are this guide's own opinion. The reasons are shown on the site.
- Statistics come from IRCC and Statistics Canada open data. IRCC rounds to the nearest 5.
