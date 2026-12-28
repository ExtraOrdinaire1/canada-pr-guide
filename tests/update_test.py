"""Tests of the daily update. No network: small pages shaped like the real ones, and pages that are broken on purpose.

    python -m unittest discover -s tests -p "*_test.py"
"""
import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
import sources as S  # noqa: E402
import update as U  # noqa: E402
import watch as W  # noqa: E402

TODAY = '2026-12-27'
table = lambda head, rows, before='': before + '<table><tr>' + ''.join(f'<th>{h}</th>' for h in head) + '</tr>' + ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows) + '</table>'
main = lambda body: f'<html><header>Menu 1 January 2020</header><main>{body}</main><footer>Last updated: May 1, 2020</footer></html>'


def alberta(year, total, used, left, up='December 16, 2026'):
    head = [f'{year} nomination allocation', f'{year} nominations issued', f'{year} nomination spaces remaining', 'Applications to be processed']
    one = lambda name: table(head + ['Currently assessing applications received on or before:'], [[f'{total // 2:,}', f'{used // 2:,}', str(left // 2), '254', 'October 9, 2026']], f'<p>Table 3. {name} nomination numbers for {year}</p>')
    draws = [[f'December {d}, 2026', 'Alberta Opportunity Stream', '55', '284'] for d in range(15, 8, -1)] + [['December 7, 2026', 'Alberta Express Entry Stream – Priority Sectors (Health care)', '60', 'Less than 10']]
    return main(f'<p>Last updated: {up}</p>' + table(head, [[f'{total:,}', f'{used:,}', f'{left:,}', '1,177']], '<p>Table 1.</p>') + one('Alberta Opportunity Stream') + one('Rural Renewal Stream')
                + table(['Stream or pathway', 'Number of expressions of interest currently in the selection pool'], [['Alberta Opportunity Stream', '18,701'], ['Total:', '29,284']]) + table(['Draw date', 'Worker stream', 'Minimum score of invited candidates', 'Number of invitations'], draws))


class Readers(unittest.TestCase):
    def test_merged_cells(self):
        p = S.Page(main('<h2>Rounds</h2><table><tr><th>Date</th><th>Type</th><th>Score</th></tr><tr><td rowspan="2">December 17, 2026</td><td>A</td><td>87</td></tr><tr><td>B</td><td>72</td></tr></table>'))
        self.assertEqual(p.rows()[0], ('Rounds', [['Date', 'Type', 'Score'], ['December 17, 2026', 'A', '87'], ['December 17, 2026', 'B', '72']]))
        self.assertNotIn('Menu', ' '.join(p.lines))

    def test_bc(self):
        rows = '<tr><td rowspan="2">December 17, 2026</td><td>Care: Childcare</td><td>Early childhood educators</td><td>87</td><td>106</td></tr><tr><td>Care: Health</td><td>All</td><td>72</td><td>41</td></tr><tr><td rowspan="2">December 10, 2026</td><td>Innovate: High Economic Impact</td><td>Minimum wage of $47/hour and $92,000/year, and NOC 0</td><td>N/A</td><td>332</td></tr><tr><td>Innovate: High Economic Impact</td><td>Points</td><td>123</td><td>395</td></tr>'
        items, live = S.bc_rounds([main(f'<table><tr><th>Date</th><th>ITA type</th><th>Selection factors</th><th>Minimum score</th><th>Number of invitations</th></tr>{rows}</table>')], TODAY)
        self.assertEqual((live['bc']['care']['min'], live['bc']['health']['min'], live['bc']['wage']['pay'], live['bc']['high']['min']), (87, 72, 47, 123))
        self.assertEqual(len(items), 2)

    def test_alberta_in_december_and_january(self):
        _, live = S.ab_numbers([alberta(2026, 6603, 6612, 0)], TODAY)
        self.assertEqual((live['ab']['spaces']['all']['left'], live['ab']['spaces']['ab-opp']['to'], live['ab']['pool']['all']), (0, '2026-10-09', 29284))
        _, live = S.ab_numbers([alberta(2027, 6700, 12, 6688, 'January 14, 2027')], '2027-01-15')
        self.assertEqual((live['ab']['spaces']['all'], live['ab']['up']), ({'year': 2027, 'total': 6700, 'used': 12, 'left': 6688}, '2027-01-14'))

    def test_alberta_starts_a_new_year_without_draws(self):
        page = alberta(2027, 6700, 0, 6700, 'January 14, 2027')
        empty = page[:page.rindex('<table>')] + table(['Draw date', 'Worker stream', 'Minimum score of invited candidates', 'Number of invitations'], []) + '</main></html>'
        _, new = S.ab_numbers([empty], '2027-01-15')
        self.assertEqual((new['ab']['spaces']['ab-opp']['left'], new['ab']['draws']), (3350, []))
        _, old = S.ab_numbers([alberta(2026, 6603, 6612, 0)], TODAY)
        both = U.with_older(old, new, '2027-01-15')['ab']
        self.assertEqual((both['spaces']['all']['year'], both['draws'][0]['d'], both['draws'][0]['min']), (2027, '2026-12-15', 55))   # new spaces, last known score
        with self.assertRaises(ValueError):                                                     # in June an empty list means that the page changed
            S.ab_numbers([empty.replace('January 14, 2027', 'June 14, 2027')], '2027-06-15')

    def test_older_rounds_stay_until_they_are_too_old(self):
        r = lambda d, n: {'d': d, 'g': 'nb-ee', 'n': n}
        self.assertEqual(U.with_older({'nb': {'rounds': [r('2026-12-18', 308), r('2025-06-01', 9)]}}, {'nb': {'rounds': [r('2027-01-20', 50)]}}, '2027-01-21')['nb']['rounds'], [r('2027-01-20', 50), r('2026-12-18', 308)])
        self.assertEqual(U.with_older({'nb': {'rounds': [r('2026-12-18', 308)]}}, {'nb': {'rounds': [r('2026-12-18', 310)]}}, TODAY)['nb']['rounds'], [r('2026-12-18', 310)])     # a corrected number wins
        bc = U.with_older({'bc': {'care': {'min': 87, 'd': '2026-12-17'}, 'vet': {'min': 70, 'd': '2025-02-01'}}}, {'bc': {'health': {'min': 74, 'd': '2027-01-20'}}}, '2027-01-21')['bc']
        self.assertEqual(sorted(bc), ['care', 'health'])

    def test_manitoba(self):
        post = lambda n, d, body: {'title': {'rendered': f'Expression of Interest Draw #{n}'}, 'link': f'https://immigratemanitoba.com/2026/12/draw-{n}/', 'date': d + 'T10:00:00', 'content': {'rendered': body}}
        job = '<p>Skilled Worker in Manitoba</p><p>Profiles declaring current employment in Manitoba in the broad occupational category listed below were considered.</p><p>Number of Letters of Advice to Apply issued: 1,182</p><p>Occupations considered in this draw:</p><p>2 – Natural and applied sciences</p><p>3 – Health occupations</p>'
        grad = '<p>Top Scoring profiles declaring that the applicant or their spouse have completed post-secondary education in Manitoba were considered.</p><p>Number of Letters of Advice to Apply issued: 734</p><p>Ranking score of lowest-ranked candidate invited: 816</p>'
        ask = '<p>Skilled Worker Stream</p><p>Profiles that declared being directly invited by the MPNP under a strategic recruitment initiative.</p><p>Number of Letters of Advice to Apply issued: 47</p><p>Notes</p><p>Number of Letters of Advice to Apply issued: 9</p>'
        posts = [post(280 + i, f'2026-12-{17 - i:02d}', job + grad + ask) for i in range(8)]
        posts = [{**p, 'title': {'rendered': f'Expression of Interest Draw #{286 - i}'}} for i, p in enumerate(posts)]
        _, live = S.mb_draws([json.dumps(posts)], TODAY)
        self.assertEqual(live['mb']['draws'][0], {'no': 286, 'd': '2026-12-17', 'r': [{'n': 1182, 'g': 'job', 'codes': ['2', '3']}, {'n': 734, 'min': 816, 'g': 'grad'}, {'n': 47, 'g': 'direct'}]})

    def test_ontario_scores_by_level(self):
        body = '<p>December 1: Ontario Workforce Priority Stream: Candidates in Healthcare occupations invited</p><p>On December 1, 2026, we issued 1,069 invitations to apply to candidates.</p><p>Candidates with a score of 89 and a job offer in one of the following TEER 0–3 codes received an invitation:</p><p>Candidates with a score of 83 and above and a job offer in one of the following TEER 4–5 codes received an invitation:</p>'
        items, live = S.ontario([main(body), ''], TODAY)
        self.assertEqual(live['on']['draws'], [{'d': '2026-12-01', 'g': 'health', 'n': 1069, 'hi': 89, 'lo': 83}])
        self.assertIn('83 for TEER 4–5', items[0]['x'])

    def test_city_rates_follow_the_date(self):
        names = [f'Town {i}, Ontario' for i in range(36)] + ['Regina, Saskatchewan', 'Halifax, Nova Scotia', 'Ottawa-Gatineau, Ontario/Quebec']
        page = main(table(['Census metropolitan area', 'Unemployment rate in effect from October 9, 2026, to January 7, 2027', 'Unemployment rate in effect from January 8, 2027, to April 8, 2027'], [[n, '6.5' if 'Regina' in n else '5.0', '5.5' if 'Regina' in n else '6.4' if 'Halifax' in n else '5.0'] for n in names]))
        _, live = S.lmia_city([page], TODAY)
        self.assertEqual((live['city']['until'], live['city']['rate']['SK']['Regina']), ('2027-01-07', 6.5))
        items, live = S.lmia_city([page], '2027-01-08')
        self.assertEqual((live['city']['until'], live['city']['rate']['SK']['Regina']), ('2027-04-08', 5.5))
        self.assertIn('No longer processed in Halifax. Processed again in Regina.', items[0]['x'])

    def test_newfoundland(self):
        rows = [['Date Issued', 'Number of ITAs Issued', 'Notes']] + [[f'{m} {d}, {y}', '20', 'NLPNP – 20'] for y in (2024, 2025) for m, d in (('March', 3), ('April', 4), ('May', 5), ('June', 6))]
        rows += [['December 1, 2026', '38', 'NLPNP – 28, AIP – 10'], ['December 7, 2026', '1,034', 'NLPNP – 1034'], ['December 15, 2026', '17', 'NLPNP – 12, AIP – 06']]
        items, live = S.nl_draws([main(table(rows[0], rows[1:]))], TODAY)
        self.assertEqual(live['nl']['draws'][:2], [{'d': '2026-12-15', 'n': 17, 'aip': 6}, {'d': '2026-12-07', 'n': 1034, 'aip': 0}])
        self.assertEqual(live['nl']['draws'][-1]['d'][:4], '2025')                              # this year and the last one
        self.assertEqual([x['x'] for x in items], ['Newfoundland and Labrador invited 38 people: 28 to its nominee program and 10 to the Atlantic program.', 'Newfoundland and Labrador invited 1,034 people to its nominee program.',
                                                   'Newfoundland and Labrador invited 17 people.'])   # 12 and 6 do not make 17, so only the total is told

    def test_quebec_with_a_number_missing(self):
        said = lambda n, w='people': f"<p>Number of invitations: the Ministère invited {n} {w} to apply for permanent selection.</p>"
        page = main('<h2>Stream 1: Highly qualified</h2><h3>Invitations for July 30, 2026</h3>' + said('1 105') + '<h3>Invitations for August 26 and 27, 2026</h3>' + said('87') + '<h2>Stream 2: Intermediate</h2><h3>Invitations for July 30, 2026</h3>' + said('296', 'persons') + '<h3>Invitations for August 26 and 27, 2026</h3>' + said('XXX'))
        items, live = S.qc_rounds([page, ''], TODAY)
        self.assertEqual(live['qc']['rounds'], [['2026-08-27', {'1': 87, '2': None}], ['2026-07-30', {'1': 1105, '2': 296}]])
        text = {x['d']: x['x'] for x in items}
        self.assertEqual(text['2026-07-30'], 'Quebec invited 1,401 people: 1,105 highly qualified workers and 296 intermediate and manual workers.')
        self.assertEqual(text['2026-08-27'], 'Quebec invited 87 highly qualified workers. Its page does not give the number of intermediate and manual workers.')

    def test_saskatchewan_windows(self):
        weeks = table(['SINP Category', 'Quarter 3, 2026'], [['Employment Offer', '2 weeks'], ['Existing Work Permit', '3 weeks']])
        slots = table(['Intake Window Open', 'Sector', 'Position Limit', 'Positions Used', 'Remaining'], [['Jan. 13, 2027 1:30 p.m.', 'Food Services', '300', '0', '300'], ['Jan. 12, 2027 9:30 a.m.', 'Trucking', '75', '12', '63']])
        page = main(weeks + '<p>We are continuing to plan for additional SINP intake opportunities in May and September 2027.</p>' + slots + table(['Nominee Sector', 'Allocation', 'Nominations YTD'], [['Priority', '4,125', '9'], ['Total', '5,500', '1,010']], '<p>Nominations Issued in 2027</p>'))
        _, live = S.sk_time([page], TODAY)
        self.assertEqual(live['sk']['windows'], [{'d': '2027-01-12', 'at': '9:30 a.m.', 's': 'Trucking', 'max': 75, 'used': 12}, {'d': '2027-01-13', 'at': '1:30 p.m.', 's': 'Food Services', 'max': 300, 'used': 0}])
        self.assertEqual((live['sk']['spaces'], live['sk']['plan']), ({'year': 2027, 'total': 5500, 'used': 1010}, 'May and September 2027'))
        _, live = S.sk_time([main(weeks)], TODAY)                                               # no windows on the page: still fine
        self.assertEqual((live['sk']['windows'], live['sk']['spaces'], live['sk']['plan']), ([], None, ''))

    def test_news_without_a_date_gets_the_day_it_was_seen(self):
        win = lambda *days: {'sk': {'windows': [{'d': d, 'at': '9:30 a.m.', 's': 'Retail', 'max': 1, 'used': 0} for d in days], 'spaces': {'year': 2027, 'total': 5500, 'used': 0}}}
        self.assertEqual(U.undated(win('2027-01-12'), win('2027-01-12'), '2027-01-02'), [])
        self.assertEqual(U.undated({'sk': {'quarter': '2026 Q3'}}, win('2027-01-12'), '2027-01-02'), [])      # the first time the script reads them
        x = U.undated(win('2027-01-12'), win('2027-01-12', '2027-05-04', '2027-05-05'), '2027-04-02')
        self.assertEqual([(i['d'], i['x']) for i in x], [('2027-04-02', 'Saskatchewan posted intake windows for food, hotel, retail and trucking employers: 4 May 2027 and 5 May 2027.')])
        ab = lambda y, n: {'ab': {'up': f'{y}-01-14', 'spaces': {'all': {'year': y, 'total': n, 'used': 0, 'left': n}}}}
        self.assertEqual([(i['d'], i['k'], i['t'], i['x']) for i in U.undated(ab(2026, 6603), ab(2027, 6700), '2027-01-15')], [('2027-01-14', 'AB', 'space', 'Alberta posted its nomination spaces for 2027: 6,700.')])

    def test_only_useful_news(self):
        for t in ('Permanent residence fees increasing on April 30, 2026', 'Simplifying the co-op work permit requirement for post-secondary international students', 'Express Entry updates make it easier for top researchers', '2027 provincial and territorial allocations under the international student cap'):
            self.assertTrue(S.wanted(t), t)
        for t in ('Minister Metlege Diab to make an announcement in Winnipeg', 'Statement on International Migrants Day', 'Client experience survey for passports issued in 2026', 'Canada is taking steps to responsibly manage our resettlement programs', 'Right of citizenship fee increasing soon', 'Temporary Technical Issues'):
            self.assertFalse(S.wanted(t), t)

    def test_outside_text_cannot_carry_code(self):
        x = S.item('k', TODAY, 'CA', 'rule', 'New <script>alert(1)</script> rule `${x}` &lt;img src=x&gt;', 'https://www.canada.ca/a.html')
        self.assertFalse(set('<>`') & set(x['x']))
        self.assertNotIn('${', x['x'])
        for bad in ('http://www.canada.ca/a', 'https://canada.ca.evil.com/a', 'javascript:alert(1)', 'https://evil.com/https://www.canada.ca/'):
            self.assertIsNone(U.HOSTS.match(bad), bad)

    def test_changed_layouts_are_refused(self):
        for sid, _, _, _, _, reader in S.SOURCES:
            for page in ('', main('<h1>We will be back soon</h1>'), '<html>', '[]', '{}'):
                with self.assertRaises(Exception, msg=f'{sid} accepted {page[:20]!r}'):
                    reader([page, page], TODAY)


class Pages(unittest.TestCase):
    URL = 'https://www.example.ca/rules'
    TEXT = ''.join(f'<p>Rule number {i} asks for {i} months of work in the province.</p>' for i in range(1, 12))

    def step(self, state, text, day, read='2026-12-26', url=None, pages=None):
        pages = pages or [{'url': url or self.URL, 'ids': ['xx-guide'], 'read': read}]
        raw = text if isinstance(text, dict) else {pages[0]['url']: text if text is None or isinstance(text, bytes) else main(text).encode()}
        return W.compare(pages, state, raw, day)

    def test_a_changed_rule_warns_until_it_is_read(self):
        s, flags, _ = self.step({}, self.TEXT, '2026-12-27')
        self.assertEqual(flags, {})
        s, flags, report = self.step(s, self.TEXT.replace('asks for 6 months', 'asks for 9 months'), '2027-01-03')
        self.assertEqual(flags, {'xx-guide': ['2027-01-03', self.URL]})
        self.assertIn('9 months', report[0][3][0])
        s, flags, _ = self.step(s, self.TEXT.replace('asks for 6 months', 'asks for 9 months'), '2027-01-09')
        self.assertEqual(flags['xx-guide'][0], '2027-01-03')                                   # the first day it was seen
        s, flags, _ = self.step(s, self.TEXT.replace('asks for 6 months', 'asks for 9 months'), '2027-01-10', read='2027-01-09')
        self.assertEqual(flags, {})                                                             # a person has read it
        _, flags, _ = self.step(s, self.TEXT.replace('asks for 6 months', 'asks for 9 months'), '2027-01-11', read='2027-01-09')
        self.assertEqual(flags, {})

    def test_changed_back_clears_itself(self):
        s, _, _ = self.step({}, self.TEXT, '2026-12-27')
        s, flags, _ = self.step(s, self.TEXT + '<p>A temporary notice about the holidays was added here.</p>', '2026-12-28')
        self.assertTrue(flags)
        _, flags, _ = self.step(s, self.TEXT, '2026-12-29')
        self.assertEqual(flags, {})

    def test_a_new_page_date_is_not_a_new_rule(self):
        s, _, _ = self.step({}, self.TEXT + '<p>Last updated: December 1, 2026</p>', '2026-12-27')
        _, flags, _ = self.step(s, self.TEXT + '<p>Last updated: January 5, 2027</p>', '2027-01-06')
        self.assertEqual(flags, {})

    def test_an_outage_is_not_a_change(self):
        s, _, _ = self.step({}, self.TEXT, '2026-12-27')
        for day in ('2026-12-28', '2026-12-29'):
            s, flags, _ = self.step(s, '<h1>The site is down for maintenance today</h1>', day)
            self.assertEqual(flags, {})
        s, flags, _ = self.step(s, self.TEXT, '2026-12-30')
        self.assertEqual(flags, {})
        s, flags, report = self.step(s, None, '2026-12-31')
        self.assertEqual((flags, report), ({}, []))

    def test_a_rewritten_page_is_a_change_after_two_days(self):
        s, _, _ = self.step({}, self.TEXT, '2026-12-27')
        new = ''.join(f'<p>Completely new sentence {i} about another way to apply.</p>' for i in range(20))
        seen = []
        for day in ('2026-12-28', '2026-12-29', '2026-12-30'):
            s, flags, _ = self.step(s, new, day)
            seen.append(bool(flags))
        self.assertEqual(seen, [False, False, True])

    def test_two_runs_on_one_day_count_as_one(self):
        s, _, _ = self.step({}, self.TEXT, '2026-12-27')
        new = ''.join(f'<p>Completely new sentence {i} about another way to apply.</p>' for i in range(20))
        seen = []
        for day in ('2026-12-28', '2026-12-28', '2026-12-29', '2026-12-29', '2026-12-30'):
            s, flags, _ = self.step(s, new, day)
            seen.append(bool(flags))
        self.assertEqual(seen, [False, False, False, False, True])
        s, _, _ = self.step({}, self.TEXT, '2026-12-27')
        for day in ('2026-12-28', '2026-12-28', '2026-12-29', '2026-12-29'):
            s, _, report = self.step(s, None, day)
            self.assertEqual(report, [])
        self.assertIn('3 days', self.step(s, None, '2026-12-30')[2][0][2])

    def test_a_new_menu_on_the_whole_site_is_not_a_change(self):
        urls = [f'https://www.example.ca/rules/{i}' for i in range(8)]
        pages = [{'url': u, 'ids': [f'g{i}'], 'read': '2026-12-26'} for i, u in enumerate(urls)]
        body = lambda i, extra='': main(self.TEXT.replace('province', f'province of page {i}') + extra).encode()
        s, _, _ = self.step({}, {u: body(i) for i, u in enumerate(urls)}, '2026-12-27', pages=pages)
        notice = '<p>Our offices are closed for the holidays until January 4.</p>'
        raw = {u: body(i, notice) for i, u in enumerate(urls)}
        raw[urls[3]] = main(self.TEXT.replace('province', 'province of page 3').replace('asks for 2 months', 'asks for 24 months') + notice).encode()
        _, flags, _ = self.step(s, raw, '2026-12-28', pages=pages)
        self.assertEqual(list(flags), ['g3'])                                                   # only the page with a real change

    def test_new_draws_on_a_rules_page_are_left_out(self):
        pages = [{'url': self.URL, 'ids': ['site-points'], 'read': '2026-12-26', 'drop': 'draw|invitation'}]
        s, _, _ = self.step({}, self.TEXT + '<p>Draw of November 18, 2026: 120 invitations</p>', '2026-12-27', pages=pages)
        s, flags, _ = self.step(s, self.TEXT + '<p>Draw of January 20, 2027: 90 invitations</p>', '2027-01-21', pages=pages)
        self.assertEqual(flags, {})
        _, flags, _ = self.step(s, self.TEXT + '<p>A job offer in Yellowknife is now worth 20 points less.</p>', '2027-01-22', pages=pages)
        self.assertEqual(list(flags), ['site-points'])

    def test_pdf(self):
        s, _, _ = self.step({}, b'%PDF-1.7 first', '2026-12-27')
        self.assertEqual(self.step(s, b'%PDF-1.7 first', '2026-12-28')[1], {})
        self.assertTrue(self.step(s, b'%PDF-1.7 second', '2026-12-28')[1])


class WholeRun(unittest.TestCase):
    """The real files, but every page answered by the test."""
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        d = Path(self.dir.name)
        self.keep = (U.LIVE, U.NEWS, U.get, U.warm, W.STATE, W.REPORT, W.wanted, U.HERE)
        # always the numbers of 27 December 2026, so that a real update never changes a test
        (d / 'data-live.js').write_text((ROOT / 'tests' / 'live-frozen.js').read_text(encoding='utf-8'), encoding='utf-8')
        U.save(d / 'data-news.js', 'NEWS', '', {'run': '2026-12-27', 'watched': 0, 'read': {}, 'changed': {}, 'pages': {}, 'sources': {}, 'items': []}, U.LONG)
        (d / 'state').mkdir()
        U.LIVE, U.NEWS, U.HERE = d / 'data-live.js', d / 'data-news.js', d
        W.STATE, W.REPORT = d / 'state' / 'pages.json', d / 'state' / 'changes.md'
        W.wanted = lambda: [{'url': 'https://www.example.ca/rules', 'ids': ['mb-over'], 'read': '2026-12-26'}]

    def tearDown(self):
        U.LIVE, U.NEWS, U.get, U.warm, W.STATE, W.REPORT, W.wanted, U.HERE = self.keep
        self.dir.cleanup()

    def run_with(self, get, *args):
        U.get, U.warm = get, lambda urls: None
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = U.main(list(args))
        return code, out.getvalue()

    def test_nothing_is_written_when_the_network_is_down(self):
        before = U.LIVE.read_text(encoding='utf-8'), U.NEWS.read_text(encoding='utf-8')
        with self.assertRaises(SystemExit):
            self.run_with(lambda u: None)
        self.assertEqual(before, (U.LIVE.read_text(encoding='utf-8'), U.NEWS.read_text(encoding='utf-8')))

    def test_one_source_down_keeps_its_old_numbers(self):
        old = U.load(U.LIVE, {})
        good = {'https://www.alberta.ca/aaip-processing-information': None}
        saved = S.SOURCES[:]
        try:                                                                                    # two sources: one answers, one does not
            S.SOURCES[:] = [s for s in saved if s[0] in ('ab-numbers', 'ns-counts')]
            ns = main(table(['Month', 'Selected'], [['November 2026', '628'], ['December 2026', '900']])).encode()
            code, text = self.run_with(lambda u: good.get(u, ns if 'eoi-selection' in u else b'<html></html>'))
        finally:
            S.SOURCES[:] = saved
        live, news = U.load(U.LIVE, {}), U.load(U.NEWS, {})
        self.assertEqual((code, live['ab'], live['ns']['2026-12']), (0, old['ab'], 900))
        self.assertTrue(news['sources']['ab-numbers'].get('bad'))
        self.assertNotIn('bad', news['sources']['ns-counts'])
        self.assertIn('Alberta spaces and draws did not answer', text)

    def test_an_older_copy_is_refused(self):
        self.assertLess(U.newest({'ab': {'up': '2026-11-01'}}), U.newest({'ab': {'up': '2026-12-16'}}))
        saved = S.SOURCES[:]
        old = U.load(U.LIVE, {})
        try:
            S.SOURCES[:] = [s for s in saved if s[0] in ('ab-numbers', 'ns-counts')]
            ns = main(table(['Month', 'Selected'], [['November 2026', '628'], ['December 2026', '900']])).encode()
            _, text = self.run_with(lambda u: alberta(2026, 6603, 5000, 1603, 'November 3, 2026').encode() if 'aaip' in u else ns if 'eoi-selection' in u else b'<html></html>')
        finally:
            S.SOURCES[:] = saved
        self.assertEqual(U.load(U.LIVE, {})['ab'], old['ab'])
        self.assertIn('older copy', text)

    def test_a_changed_page_is_named_until_someone_reads_it(self):
        url, saved = 'https://www.example.ca/rules', S.SOURCES[:]
        ns = main(table(['Month', 'Selected'], [['November 2026', '628'], ['December 2026', '900']])).encode()
        page = lambda extra='': main(Pages.TEXT + extra).encode()
        W.wanted = lambda: [{'url': url, 'ids': ['mb-over', 'site-points'], 'read': '2026-01-01'}]
        try:
            S.SOURCES[:] = [s for s in saved if s[0] == 'ns-counts']
            self.run_with(lambda u: ns if 'eoi-selection' in u else page())
            self.assertEqual(U.load(U.NEWS, {})['pages'], {})
            self.run_with(lambda u: ns if 'eoi-selection' in u else page('<p>You now need 24 months of work.</p>'))
            news = U.load(U.NEWS, {})
            self.assertEqual(news['pages'][url][1], ['mb-over', 'site-points'])
            self.assertEqual(sorted(news['changed']), ['mb-over', 'site-points'])
            line = next(x for x in news['items'] if x['t'] == 'page')
            self.assertEqual((line['g'], line['h'], line['u']), (['mb-over'], ['site-points'], url))
            self.assertIn('24 months', W.REPORT.read_text(encoding='utf-8'))
            self.run_with(lambda u: None, '--read', url)
            self.run_with(lambda u: ns if 'eoi-selection' in u else page('<p>You now need 24 months of work.</p>'))
            self.assertEqual((U.load(U.NEWS, {})['pages'], U.load(U.NEWS, {})['changed']), ({}, {}))
        finally:
            S.SOURCES[:] = saved

    def test_a_page_read_on_the_day_it_changed(self):
        url, saved = 'https://www.example.ca/rules', S.SOURCES[:]
        ns = main(table(['Month', 'Selected'], [['November 2026', '628'], ['December 2026', '900']])).encode()
        page = lambda extra='': main(Pages.TEXT + extra).encode()
        W.wanted = lambda: [{'url': url, 'ids': ['mb-over'], 'read': '2026-01-01'}]
        answer = lambda extra='': lambda u: ns if 'eoi-selection' in u else page(extra)
        try:
            S.SOURCES[:] = [s for s in saved if s[0] == 'ns-counts']
            self.run_with(answer())
            self.run_with(lambda u: None, '--read', url)                                        # read the new version before the robot noticed it
            self.run_with(answer('<p>You now need 24 months of work.</p>'))
            self.assertEqual(U.load(U.NEWS, {})['pages'], {})
            self.run_with(answer('<p>You now need 36 months of work.</p>'))                     # the next change is noticed again
            self.assertEqual(list(U.load(U.NEWS, {})['pages']), [url])
        finally:
            S.SOURCES[:] = saved

    def test_read_takes_only_known_names(self):
        with self.assertRaises(SystemExit):
            self.run_with(lambda u: None, '--read', 'no-such-guide')
        code, _ = self.run_with(lambda u: None, '--read', 'mb-over')
        self.assertEqual(code, 0)
        self.assertIn('mb-over', U.load(U.NEWS, {})['read'])


if __name__ == '__main__':
    unittest.main()
