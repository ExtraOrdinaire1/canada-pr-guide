"""How to read each official source: news, draws and numbers.

Every reader takes the text of its pages and today's date, and returns (items, live):
  items  news for the site, one dictionary each (see item() below)
  live   numbers that the scores and rules use, or {} when the source has none
A reader raises an error when a page does not look as expected. tools/update.py then keeps yesterday's data.

Only government pages are read. Prince Edward Island and Yukon block programs, so they are not in the list, on purpose.
"""
import html
import json
import re
from datetime import date, timedelta
from html.parser import HTMLParser
from statistics import median

IRCC = 'https://www.canada.ca/en/immigration-refugees-citizenship/'
ESDC = 'https://www.canada.ca/en/employment-social-development/services/foreign-workers/'
JSONS = 'https://www.canada.ca/content/dam/ircc/documents/json/'
NBP = 'https://www.gnb.ca/en/topic/family-home-community/immigration/'
QCP = 'https://www.quebec.ca/en/immigration/permanent/skilled-workers/skilled-worker-selection-program/invitation/'
SINP = 'https://www.saskatchewan.ca/residents/moving-to-saskatchewan/live-in-saskatchewan/by-immigrating/saskatchewan-immigrant-nominee-program/'
BCP = 'https://www.welcomebc.ca/immigrate-to-b-c/about-the-bc-provincial-nominee-program/'
NLI = 'https://www.gov.nl.ca/immigration/'
MONTHS = 'January February March April May June July August September October November December'.split()
MON = '(' + '|'.join(MONTHS) + ')'
DATE = MON + r'\s+(\d{1,2})\s*,\s*(20\d\d)'


# ---------- Reading pages ----------
class Page(HTMLParser):
    """The words of a page as lines, and its tables with merged cells filled in. Menus, scripts and hidden code are left out."""
    SKIP = {'script', 'style', 'nav', 'header', 'footer', 'svg', 'noscript', 'template', 'select', 'button', 'form'}
    BREAK = {'p', 'li', 'br', 'div', 'tr', 'h1', 'h2', 'h3', 'h4', 'h5', 'dt', 'dd', 'caption', 'table', 'section', 'ul', 'ol', 'summary', 'details', 'article', 'main', 'td', 'th'}

    def __init__(self, text, whole=False):
        super().__init__(convert_charrefs=True)
        self.skip, self.out, self.tables, self.table, self.links, self.href, self.stack = 0, [], [], None, [], None, []
        self.has_main = not whole and bool(re.search(r'<main[\s>]', text, re.I))
        self.inside = 0 if self.has_main else 1
        self.feed(text)
        self.close()
        self.lines = [x for x in (tidy(x) for x in ''.join(self.out).split('\n')) if x]

    def on(self):
        return self.inside and not self.skip

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'main':
            self.inside += 1
        if tag in self.SKIP:
            self.skip += 1
        if not self.on():
            return
        if tag in self.BREAK:
            self.out.append('\n')
        if tag == 'table':
            before = [x for x in ''.join(self.out[-60:]).split('\n') if x.strip()]
            self.table = {'caption': '', 'before': tidy(before[-1]) if before else '', 'rows': [], 'fill': {}, 'cell': None, 'in': 'table'}
            self.tables.append(self.table)
        elif self.table is not None:
            t = self.table
            if tag == 'tr':
                t['rows'].append([])
            elif tag in ('td', 'th') and t['rows']:
                num = lambda k: int(re.sub(r'\D', '', a.get(k) or '1') or 1)
                t['cell'] = {'text': [], 'row': min(num('rowspan'), 60), 'col': min(num('colspan'), 20)}
            elif tag == 'caption':
                t['in'] = 'caption'
        if tag == 'a' and a.get('href'):
            self.href = [a['href'], []]

    def handle_endtag(self, tag):
        if tag in self.SKIP and self.skip:
            self.skip -= 1
            return
        if tag == 'main' and self.has_main:
            self.inside = max(0, self.inside - 1)
        if not self.on():
            return
        if tag in self.BREAK:
            self.out.append('\n')
        t = self.table
        if t is not None:
            if tag in ('td', 'th') and t['cell'] is not None:
                self._cell()
            elif tag == 'caption':
                t['in'] = 'table'
            elif tag == 'table':
                self.table = None
        if tag == 'a' and self.href:
            self.links.append((self.href[0], tidy(''.join(self.href[1]))))
            self.href = None

    def _cell(self):
        t, c = self.table, self.table['cell']
        r, row = len(t['rows']) - 1, t['rows'][-1]
        while (r, len(row)) in t['fill']:
            row.append(t['fill'][(r, len(row))])
        text = tidy(' '.join(c['text']))
        for k in range(c['col']):
            at = len(row)
            row.append(text)
            for down in range(1, c['row']):
                t['fill'][(r + down, at)] = text
        t['cell'] = None

    def handle_data(self, data):
        if not self.on():
            return
        self.out.append(re.sub(r'\s+', ' ', data))
        if self.href:
            self.href[1].append(data)
        if self.table is not None:
            if self.table['cell'] is not None:
                self.table['cell']['text'].append(data)
            elif self.table['in'] == 'caption':
                self.table['caption'] += data

    def rows(self):
        """Tables as (title, rows). The title is the caption, or else the line just above the table. Merged cells are filled in."""
        out = []
        for t in self.tables:
            for r, row in enumerate(t['rows']):
                while (r, len(row)) in t['fill']:
                    row.append(t['fill'][(r, len(row))])
            out.append((tidy(t['caption']) or t['before'], [x for x in t['rows'] if x]))
        return out


def tidy(s):
    return re.sub(r'\s+', ' ', html.unescape(str(s)).replace('\u200b', '').replace('\ufeff', '')).strip()


def iso(text):
    """The first full date in a text, as 2026-12-17, or ''."""
    m = re.search(DATE, text)
    if not m:
        return ''
    try:
        return date(int(m[3]), MONTHS.index(m[1]) + 1, int(m[2])).isoformat()
    except ValueError:
        return ''


def num(text):
    m = re.search(r'\d[\d,]*', str(text))
    return int(m[0].replace(',', '')) if m else None


def back(today, days):
    return (date.fromisoformat(today) - timedelta(days=days)).isoformat()


def human(d):
    y, m, k = d.split('-')
    return f'{int(k)} {MONTHS[int(m) - 1]} {y}'


def item(key, d, where, kind, text, url, guides=()):
    """One piece of news. kind: draw (a round of invitations), rule (a rule, fee or date changed), space (yearly spaces), note (the rest)."""
    text = re.sub(r'[<>`\\]', '', tidy(text)).replace('—', ',').replace('${', '$ {')
    if len(text) > 260:
        text = text[:256].rsplit(' ', 1)[0].rstrip(',;:') + ' …'
    return {'i': key, 'd': d, 'k': where, 't': kind, 'x': text, 'u': url, **({'g': list(guides)} if guides else {})}


def named(where, title):
    """A government's own title, with the place in front unless the title already says it."""
    title = title.strip().rstrip('.')
    known = {'British Columbia': 'BC PNP|B\\.C\\.|British Columbia', 'Alberta': 'Alberta|AAIP', 'Ontario': 'Ontario(?!.s earnings)|OINP', 'Newfoundland and Labrador': 'Newfoundland'}.get(where, where)
    title = title[0].upper() + title[1:]
    return f'{title}.' if re.search(known, title) else f'{where}: {title}.'


def need(ok, why):
    if not ok:
        raise ValueError(why)


def group(words):
    words = list(words)
    return words[0] if len(words) == 1 else ', '.join(words[:-1]) + ' and ' + words[-1]


# ---------- What counts as news for someone who wants PR ----------
KEEP = re.compile(r'permanent residen|express entry|nominee|\bPNP\b|provinc|work permit|worker|employer|student|study|graduat|levels plan|immigration (?:system|levels|pilot|pathway|program|stream)|pathway|parents and grand|super visa|spous|common-law|\bfees?\b|labour market|\bLMIA\b|co-op|consultant|representative|francophone|french-speak|quebec|hong kong|haiti|sudan|palestin|ukrain|caregiver|rural|atlantic|allocation|public polic|temporary measure|high-wage|allotment|nominations?\b', re.I)
DROP = re.compile(r'survey|resettle|refugee|asylum|pre-removal|\bPRRA\b|passport|citizenship|board of directors|appointment|ebola|indigenous name|reviewer|ceremony|to make an announcement|to highlight|to announce|to participate|to attend|\bstatement\b|minister \S+ (?:\S+ )?highlights|, MP,|projects aimed|supporting new projects|join forces|food security|tax |child benefit|media advisory|information session|technical issue|website users|\bvideo\b|forum|immigration week|how to contact|mobility program –|foreign missions|electronic travel|help shape|have your say|year in review|newcomers. guide|fraud prevention month|statistical report', re.I)
wanted = lambda t: bool(KEEP.search(t)) and not DROP.search(t)
SPACE = re.compile(r'allocation|spaces|levels plan|nominations? (?:limit|cap)', re.I)
kind_of = lambda t: 'space' if SPACE.search(t) else 'rule'


# ---------- Canada ----------
EE = [('physician', 'Physicians', 'physicians with Canadian work experience'), ('senior manager', 'Senior managers', 'senior managers with Canadian work experience'), ('research', 'Researchers', 'researchers with Canadian work experience'), ('military', 'Military', 'skilled military recruits'),
      ('canadian experience', 'CEC', 'people in the Canadian Experience Class'), ('provincial nominee', 'PNP', 'people who already have a provincial nomination'), ('french', 'French', 'French speakers'), ('health', 'Healthcare', 'people in health care and social service jobs'),
      ('stem', 'STEM', 'people in science, technology, engineering and math jobs'), ('science, tech', 'STEM', 'people in science, technology, engineering and math jobs'), ('trade occupation', 'Trades', 'people in the trades'), ('trades occupation', 'Trades', 'people in the trades'), ('transport', 'Transport', 'people in transport jobs'),
      ('agri', 'Agriculture', 'people in farm and food jobs'), ('education', 'Education', 'people in education jobs'), ('federal skilled worker', 'FSW', 'Federal Skilled Workers'), ('federal skilled trade', 'FST', 'Federal Skilled Trades workers'), ('no program', 'All programs', 'people from all programs'), ('general', 'All programs', 'people from all programs')]


def ee_type(name):
    low = name.lower()
    return next(((a, b) for w, a, b in EE if w in low), (tidy(name.split(',')[0])[:40], tidy(name.split(',')[0]).lower()[:60]))


def express_entry(pages, today):
    """Every Express Entry round since 2015, from the file behind IRCC's own table."""
    rounds, years, items = [], {}, []
    for r in json.loads(pages[0])['rounds']:
        d, size, low = r['drawDate'][:10], num(r['drawSize']), num(r['drawCRS'])
        if not re.fullmatch(r'20\d\d-\d\d-\d\d', d) or size is None or low is None:
            continue
        t, words = ee_type(tidy(r['drawName']))
        n = num(r['drawNumber'])
        years.setdefault(t, {}).setdefault(d[:4], []).append(low)
        rounds.append([n, d, t, size, low])
        if d >= back(today, 120):
            extra = ', with the 600 points of the nomination included' if t == 'PNP' else ''
            items.append(item(f'ee-{n}', d, 'CA', 'draw', f'Express Entry invited {size:,} {words}. The lowest score was {low}{extra}.', IRCC + f'corporate/mandate/policies-operational-instructions-agreements/ministerial-instructions/express-entry-rounds/invitations.html?q={n}', {'CEC': ['cec'], 'French': ['french']}.get(t, ())))
    rounds.sort(key=lambda r: (r[1], r[0]), reverse=True)
    need(len(rounds) > 440 and rounds[0][1] >= back(today, 75), 'fewer rounds than before, or none lately')
    need(all(0 < r[4] < 1270 and 0 < r[3] < 40000 for r in rounds), 'a score or size is out of range')
    mid = {t: {y: int(median(v) + .5) for y, v in years.get(t, {}).items() if len(v) > 2} for t in ('All programs', 'CEC', 'French')}  # one or two rounds say little about a year
    return items, {'ee': {'rounds': [r for r in rounds if r[1] >= back(today, 400)], 'years': mid, 'last': {r[2]: [r[4], r[1]] for r in reversed(rounds)}}}


def ircc_notices(pages, today):
    p, items = Page(pages[0]), []
    text = pages[0]
    for m in re.finditer(r'(?is)<li[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>(.*?)</li>', text):
        title, d = tidy(re.sub(r'<[^>]+>', '', m[2])), iso(tidy(re.sub(r'<[^>]+>', ' ', m[2] + ' ' + m[3])))
        title = re.sub(r'^Notices?\s*[–:-]\s*', '', re.sub(DATE + r'\s*$', '', title)).strip()
        if d and d >= back(today, 400) and wanted(title):
            u = m[1] if m[1].startswith('http') else 'https://www.canada.ca' + m[1]
            items.append(item('ircc-' + u.rsplit('/', 1)[-1][:70].replace('.html', ''), d, 'CA', kind_of(title), title + '.', u))
    need(len(p.lines) > 40 and items, 'no notices found')
    return items, {}


def ircc_news(pages, today):
    items, entries = [], re.findall(r'(?s)<entry>(.*?)</entry>', pages[0])
    need(len(entries) > 5, 'the news feed is empty')
    for e in entries:
        f = lambda k: tidy(re.sub(r'<[^>]+>', '', html.unescape((re.search(rf'(?s)<{k}[^>]*>(.*?)</{k}>', e) or [0, ''])[1])))
        title, d, u = f('title'), (f('published') or f('updated'))[:10], (re.search(r'<link[^>]*href="([^"]+)"', e) or [0, ''])[1]
        if d >= back(today, 400) and wanted(title) and u.startswith('https://www.canada.ca/'):
            items.append(item('news-' + u.rsplit('/', 1)[-1][:70].replace('.html', ''), d, 'CA', kind_of(title), title + '.', html.unescape(u)))
    return items, {}


OFFICERS = re.compile(r'student|post-grad|work permit|workers|labour market|provincial nominee|\bPNP\b|rural|atlantic|francophone|express entry|spous|common-law|bridging|quebec|fee pages|\bfees?\b|medical exam|start-up|family member|public polic|economic class|permanent resident card', re.I)


def ircc_instructions(pages, today):
    """Changes to the instructions that IRCC gives its own officers. This is often the first place where a rule change shows."""
    rows, items = json.loads(pages[0])['pdu'], []
    need(len(rows) > 500, 'the list is too short')
    for r in rows:
        d, title = r.get('dataOrder', '')[:10], tidy(re.sub(r'<[^>]+>', '', r['title']))
        if d < back(today, 200) or d > today or not re.search(r'permanent-residence|temporary-resident', r['category']) or not OFFICERS.search(title) or DROP.search(title) or re.search(r'\[R\d|paragraph R\d', title):
            continue
        u = 'https://www.canada.ca' + re.sub(r'^/content/canadasite', '', r['link'])
        items.append(item('pdu-' + u.rsplit('/', 1)[-1][:70].replace('.html', ''), d, 'CA', 'rule', f'IRCC changed its instructions to officers: {title}.', u))
    return items, {}


CITY = {"St. John's": 'St. John’s', 'Québec': 'Quebec City', 'Montréal': 'Montreal', 'Belleville - Quinte West': 'Belleville–Quinte West', 'St. Catharines-Niagara': 'St. Catharines–Niagara', 'Kitchener-Cambridge-Waterloo': 'Kitchener–Cambridge–Waterloo', 'Abbotsford-Mission': 'Abbotsford–Mission'}
PROV = {'Newfoundland and Labrador': 'NL', 'Prince Edward Island': 'PE', 'Nova Scotia': 'NS', 'New Brunswick': 'NB', 'Quebec': 'QC', 'Ontario': 'ON', 'Manitoba': 'MB', 'Saskatchewan': 'SK', 'Alberta': 'AB', 'British Columbia': 'BC', 'Yukon': 'YT', 'Northwest Territories': 'NT', 'Nunavut': 'NU'}


def lmia_city(pages, today):
    """City unemployment rates that decide where low-wage LMIA applications are refused. New every 3 months."""
    rows = next((r for _, r in Page(pages[0]).rows() if r and re.search('census metropolitan area', r[0][0], re.I) and len(r) > 30), None)
    need(rows, 'the city table is missing')
    spans = [re.findall(DATE, h) for h in rows[0][1:]]
    need(all(len(s) == 2 for s in spans), 'the dates above the city table changed')
    as_iso = lambda t: date(int(t[2]), MONTHS.index(t[0]) + 1, int(t[1])).isoformat()
    spans = [(as_iso(a), as_iso(b)) for a, b in spans]
    now = max((k for k, s in enumerate(spans) if s[0] <= today), key=lambda k: spans[k][0], default=None)
    need(now is not None, 'no city rates for today')

    def read(col):
        out = {}
        for r in rows[1:]:
            name, _, prov = r[0].rpartition(', ')
            m = re.search(r'\d+(?:\.\d+)?', r[col + 1])
            if not name or not m:
                continue
            if name == 'Ottawa-Gatineau':
                out.setdefault('ON', {})['Ottawa'] = out.setdefault('QC', {})['Gatineau'] = float(m[0])
            elif prov in PROV:
                out.setdefault(PROV[prov], {})[CITY.get(name, name)] = float(m[0])
        return out
    rate, flat = read(now), lambda t: {c: v for p in t.values() for c, v in p.items()}
    need(len(flat(rate)) >= 38 and all(1 <= v <= 30 for v in flat(rate).values()), 'a city rate is missing or out of range')
    items, before = [], flat(read(now - 1)) if now else {}
    shut = sorted(c for c, v in flat(rate).items() if v >= 6 and before.get(c, 6) < 6)
    free = sorted(c for c, v in flat(rate).items() if v < 6 and before.get(c, 0) >= 6)
    if before:
        items.append(item('city-' + spans[now][0], spans[now][0], 'CA', 'rule', 'New city rates for low-wage LMIAs, until ' + human(spans[now][1]) + '.' + (f' No longer processed in {group(shut)}.' if shut else '') + (f' Processed again in {group(free)}.' if free else ''), ESDC + 'refusal.html'))
    return items, {'city': {'from': spans[now][0], 'until': spans[now][1], 'rate': rate}}


def lmia_time(pages, today):
    p = Page(pages[0])
    m = re.search(rf'business days for {MON} (20\d\d)', ' '.join(p.lines) + ' '.join(c for c, _ in p.rows()))
    rows = {r[0].lower(): num(r[1]) for _, t in p.rows() for r in t if len(r) > 1 and num(r[1]) is not None}
    find = lambda w: next((v for k, v in rows.items() if w in k), None)
    v = {'talent': find('global talent'), 'farm': find('agricultural stream'), 'season': find('seasonal'), 'high': find('high-wage'), 'low': find('low-wage'), 'pr': find('permanent resident')}
    need(m and all(x and 1 <= x <= 500 for x in v.values()), 'the LMIA times changed shape')
    return [], {'lmia': {**v, 'month': f'{m[1]} {m[2]}'}}


def lmia_line(pages, today):
    """The hourly pay that separates low-wage from high-wage, by province."""
    best = {}
    for _, rows in Page(pages[0]).rows():
        for r in rows[1:]:
            pay = [float(x.replace(',', '')) for x in re.findall(r'\$\s*(\d+(?:\.\d+)?)', ' '.join(r[1:]))]
            if r[0] in PROV and pay:
                best[PROV[r[0]]] = pay[-1]
    need(len(best) == 13 and all(20 <= v <= 90 for v in best.values()), 'the pay lines changed shape')
    m = re.search(r'(?:as of|effective|starting|since|beginning)\s+' + DATE, ' '.join(Page(pages[0]).lines), re.I)
    return [], {'line': {'pay': best, 'since': iso(m[0]) if m else ''}}


# ---------- Ontario ----------
def ontario(pages, today):
    items, draws, used = [], [], ''
    for year, raw in zip((today[:4], str(int(today[:4]) - 1)), pages):
        if not raw:
            continue
        L = Page(raw).lines
        heads = [(i, m) for i, x in enumerate(L) for m in [re.fullmatch(MON + r' (\d{1,2}): (.{8,200})', x)] if m]
        heads = [h for n, h in enumerate(heads) if not any(h[1][0] == x[1][0] for x in heads[n + 1:])]
        for k, (i, m) in enumerate(heads):
            d, title = iso(f'{m[1]} {m[2]}, {year}'), m[3].strip()
            body = ' '.join(L[i + 1:heads[k + 1][0] if k + 1 < len(heads) else i + 60])
            url = f'https://www.ontario.ca/page/{year}-ontario-immigrant-nominee-program-updates'
            key = f'on-{d}-' + re.sub(r'\W+', '-', title.lower())[-46:].strip('-')
            n = re.search(r'issued ([\d,]+) invitations? to apply', body)
            if n and re.search('draw|invited|invitation', title, re.I):
                g = 'health' if re.search('health', title, re.I) else 'french' if re.search('franco|french', title, re.I) else 'general' if re.search('general', title, re.I) else 'other'
                got = {}
                for s, t in re.findall(r'score of (\d{2,3})(?: and above| or (?:higher|above|more))? and a job offer in .{0,60}?TEER (\d)', body):
                    got['lo' if int(t) >= 4 else 'hi'] = int(s)
                need(all(20 <= v <= 132 for v in got.values()), 'an Ontario score is out of range')
                draws.append({'d': d, 'g': g, 'n': num(n[1]), **got})
                who = {'health': 'people with health care jobs', 'french': 'French speakers', 'general': 'people in a general round', 'other': 'people'}[g]
                low = [f'{got[x]} for TEER {t}' for x, t in (('hi', '0–3'), ('lo', '4–5')) if x in got]
                items.append(item(key, d, 'ON', 'draw', f'Ontario invited {n[1]} {who}.' + (f' The lowest score was {group(low)}, of 132.' if low else ''), url, ['on-03', 'on-45']))
            elif d >= back(today, 400):
                if re.search('allocation reached', title, re.I):
                    used = max(used, d)
                items.append(item(key, d, 'ON', kind_of(title), named('Ontario', title), url, ['on-03', 'on-45'] if 'Workforce' in title or used == d else ()))
    need(items, 'no Ontario updates found')
    return items, {'on': {'draws': sorted(draws, key=lambda x: x['d'], reverse=True), 'used': used}}


# ---------- British Columbia ----------
def bc_news(pages, today):
    L, items = Page(pages[0]).lines, []
    for i, x in enumerate(L[:-1]):
        if re.fullmatch(DATE, x) and L[i + 1][:12] != 'Last updated':
            d, title = iso(x), L[i + 1]
            if d >= back(today, 400) and 12 < len(title) < 200 and not DROP.search(title):
                items.append(item(f'bc-{d}-' + re.sub(r'\W+', '-', title.lower())[:40].strip('-'), d, 'BC', kind_of(title), named('British Columbia', title), BCP + 'news'))
    need(any(re.fullmatch(DATE, x) for x in L), 'no dated BC news')
    return items, {}


BCG = [('childcare', 'care', 'childcare'), ('veterinary', 'vet', 'veterinary care'), ('health', 'health', 'health care'), ('construction', 'build', 'construction')]


def bc_rounds(pages, today):
    rows = next((r for _, r in Page(pages[0]).rows() if r and [c.lower() for c in r[0][:2]] == ['date', 'ita type']), None)
    need(rows, 'the BC table is missing')
    got = {}
    for r in rows[1:]:
        d = iso(r[0])
        if not d or len(r) < 5:
            continue
        g = next((k for w, k, _ in BCG if w in r[1].lower() and 'rural' not in r[1].lower()), 'high' if 'innovate' in r[1].lower() or 'high economic' in r[1].lower() else '')
        if not g:
            continue
        wage = re.search(r'\$(\d+(?:\.\d+)?)/hour(?: and \$([\d,]+))?', r[2])
        e = got.setdefault(d, {}).setdefault('wage' if wage else g, {'n': 0})
        score = num(r[3]) if re.search(r'\d', r[3]) else None
        if wage:
            e['pay'], e['year'] = float(wage[1]), num(wage[2] or '')
        elif score is not None:
            need(0 < score <= 200, 'a BC score is out of range')
            e['min'] = score
        e['n'] = max(e['n'], num(r[4]) or 0) if '<' not in r[4] else e['n']
    need(got and max(got) >= back(today, 120), 'no recent BC rounds')
    items, last = [], {}
    for d in sorted(got):
        parts = [f'{words} ({got[d][k]["min"]})' for _, k, words in BCG if 'min' in got[d].get(k, {})]
        for k, e in got[d].items():
            last[k] = {**e, 'd': d}
        if d < back(today, 120):
            continue
        if parts:
            items.append(item(f'bcr-{d}-a', d, 'BC', 'draw', f'British Columbia invited people in {group(parts)}. The number is the lowest score, out of 200.', BCP + 'invitations-to-apply', ['bc-sw']))
        h, w = got[d].get('high'), got[d].get('wage')
        if h or w:
            say = ([f'{w["n"]} people by wage (${w["pay"]:g} an hour or more)'] if w else []) + ([f'{h["n"]} by points ({h["min"]} of 200 or more)'] if h and 'min' in h else [])
            items.append(item(f'bcr-{d}-b', d, 'BC', 'draw', f'British Columbia invited high-wage workers: {group(say)}.', BCP + 'invitations-to-apply', ['bc-sw']))
    return items, {'bc': last}


# ---------- Alberta ----------
ABU, ABP = 'https://www.alberta.ca/aaip-updates', 'https://www.alberta.ca/aaip-processing-information'
ABS = [('opportunity', 'ab-opp', 'the Alberta Opportunity Stream'), ('rural renewal', 'ab-rural', 'the Rural Renewal Stream'), ('tourism', 'ab-tour', 'the Tourism and Hospitality Stream'), ('health care pathway', 'ab-health', 'the Dedicated Health Care Pathway'), ('tech pathway', 'ab-tech', 'the Accelerated Tech Pathway'), ('law enforcement', 'ab-police', 'the Law Enforcement Pathway'), ('priority sector', 'ab-ee', 'Alberta Express Entry')]


def ab_updates(pages, today):
    items = []
    for x in Page(pages[0]).lines:
        m = re.fullmatch(DATE + r': (.{8,220})', x)
        if m and (d := iso(x)) >= back(today, 400) and not DROP.search(m[4]):
            items.append(item(f'ab-{d}-' + re.sub(r'\W+', '-', m[4].lower())[:40].strip('-'), d, 'AB', kind_of(m[4]), named('Alberta', m[4]), ABU))
    need(items, 'no dated Alberta updates')
    return items, {}


def ab_numbers(pages, today):
    p = Page(pages[0])
    T, up = p.rows(), re.search(r'Last updated: ' + DATE, ' '.join(p.lines))
    need(up, 'the date of the Alberta numbers is missing')
    up, spaces, pool, draws, items = iso(up[0]), {}, {}, [], []
    which = lambda s: next(((g, w) for a, g, w in ABS if a in s.lower()), ('', ''))
    for k, (cap, rows) in enumerate(T):
        head = ' | '.join(rows[0]).lower()
        y = re.search(r'(20\d\d) nomination allocation', head)
        if y:
            col = lambda w: next((i for i, c in enumerate(rows[0]) if w in c.lower()), None)
            a, b, c, e = col('nomination allocation'), col('nominations issued'), col('spaces remaining'), col('received on or before')
            for r in rows[1:]:
                if len(r) <= max(x for x in (a, b, c) if x is not None):
                    continue
                g = 'all' if k == 0 else which(cap + ' ' + r[0])[0]
                if g and num(r[a]) is not None and g not in spaces:
                    left = num(r[c]) if re.search(r'\d', r[c]) and '10' not in r[c].split() else None
                    spaces[g] = {'year': int(y[1]), 'total': num(r[a]), 'used': num(r[b]) if 'less' not in r[b].lower() else None, 'left': left if left is not None else max(0, num(r[a]) - (num(r[b]) or 0)), **({'to': iso(r[e])} if e is not None and len(r) > e and iso(r[e]) else {})}
        elif 'expressions of interest' in head:
            for r in rows[1:]:
                g = 'all' if r[0].lower().startswith('total') else which(r[0])[0]
                if g and num(r[1]) is not None:
                    pool.setdefault(g, num(r[1]))
        elif rows[0][0].lower() == 'draw date':
            for r in rows[1:]:
                d, (g, words) = iso(r[0]), which(r[1])
                if not d or not g or num(r[2]) is None:
                    continue
                need(0 < num(r[2]) <= 100, 'an Alberta score is out of range')
                part = re.search(r'\(([^)]+)\)', r[1])
                small = 'less' in r[3].lower()
                draws.append({'d': d, 'g': g, 'min': num(r[2]), 'n': None if small else num(r[3]), **({'part': part[1]} if part else {})})
                if d >= back(today, 120):
                    n = 'fewer than 10 people' if small else f'{num(r[3]):,} people'
                    items.append(item(f'abd-{d}-{g}' + ('-' + re.sub(r'\W+', '', part[1].lower())[:14] if part else '') + ('-ee' if 'non-express' not in r[1].lower() and g == 'ab-health' else ''), d, 'AB', 'draw', f'Alberta invited {n} for {words}{", " + part[1].lower() + " round" if part else ""}. The lowest score was {num(r[2])} of 100.', ABP, [g]))
    need({'all', 'ab-opp', 'ab-rural'} <= set(spaces) and pool.get('all'), 'the Alberta tables changed shape')
    need(draws or up[5:7] <= '03', 'the Alberta draws are missing')    # a new year can start with an empty list
    need(1000 < spaces['all']['total'] < 30000, 'the Alberta total is out of range')
    return items, {'ab': {'up': up, 'spaces': spaces, 'pool': pool, 'draws': draws[:120]}}


# ---------- Manitoba ----------
MBG = {'0': 'senior management', '1': 'office', '2': 'science', '3': 'health', '4': 'education and social service', '5': 'arts and sport', '6': 'sales and service', '7': 'trades and transport', '8': 'farming', '9': 'manufacturing'}


def mb_draws(pages, today):
    draws, items = [], []
    for p in json.loads(pages[0]):
        title, url, d = tidy(p['title']['rendered']), p['link'], p['date'][:10]
        no = re.search(r'Draw\s*#?\s*(\d+)', title)
        if not no or '/fr/' in url:
            continue
        text = '\n'.join(Page(p['content']['rendered'], whole=True).lines).split('\nNotes')[0]
        bits = re.split(r'Number of Letters of Advice to Apply issued:\s*([\d,]+)', text)
        rounds, only = [], re.search(r'Of the ([\d,]+) Letters of Advice to Apply issued', text)
        if len(bits) == 1 and only and 'directly invited' in text and 'employment in Manitoba' not in text:
            rounds = [{'n': num(only[1]), 'g': 'direct'}]
        for k in range(1, len(bits), 2):
            who, n, rest = bits[k - 1], num(bits[k]), bits[k + 1]
            who = '\n'.join(who.split('\n')[-4:]).lower()
            e = {'n': n}
            m = re.search(r'lowest-ranked candidate invited:\s*(\d+)', rest.split('Profiles')[0].split('Top Scoring')[0] if k + 2 < len(bits) else rest)
            if m:
                e['min'] = int(m[1])
            if 'directly invited' in who:
                e['g'] = 'direct'
            elif 'overseas' in who and 'worker in manitoba' not in who:
                e['g'] = 'over'
            elif 'ukraine' in who:
                e['g'] = 'ukraine'
            elif 'to be french' in who or 'french language test' in who:
                e['g'] = 'french'
            elif 'post-secondary education in manitoba' in who:
                e['g'] = 'grad'
            elif 'all eligible' in who:
                e['g'] = 'all'
            elif 'employment in manitoba' in who:
                e['g'] = 'job'
                own = who.rsplit('declaring current', 1)[-1]
                codes = re.findall(r'(?:broad occupational category|major group)\s+(\d{1,2})\b', own) + re.findall(r'(?m)^(\d{5}|\d{2}|\d)\s*[–-]\s', rest.split('Profiles')[0].split('Top scoring')[0].split('Top Scoring')[0])
                e['codes'] = sorted(set(codes))
                need(e['codes'], f'draw {no[1]} names no job group')
            else:
                e['g'] = 'other'
            rounds.append(e)
        need(rounds and all(0 < r.get('min', 1) <= 1000 for r in rounds), f'draw {no[1]} could not be read')
        draws.append({'no': int(no[1]), 'd': d, 'r': rounds})
        if d >= back(today, 200):
            say = []
            for r in rounds:
                low = f' (lowest score {r["min"]})' if 'min' in r else ''
                if r['g'] == 'job':
                    big, exact = [MBG[c] for c in r['codes'] if len(c) == 1], [c for c in r['codes'] if len(c) > 1]
                    words = (', '.join(big) if ' and ' in big[-1] else group(big)) + ' jobs' if big else 'trades jobs' if '72' in exact else f'{len(exact)} listed jobs' if len(exact) > 1 else 'one listed job'
                    say.append(f'{r["n"]:,} {"person" if r["n"] == 1 else "people"} who work there in {words}{low}')
                else:
                    say.append(f'{r["n"]:,} ' + {'direct': 'people it had recruited itself', 'ukraine': 'people from Ukraine who work there', 'french': 'French speakers', 'grad': 'people who studied there', 'all': 'people from all jobs', 'over': 'people outside the province', 'other': 'people in another group'}[r['g']] + low)
            only = all(r['g'] == 'direct' for r in rounds)
            items.append(item(f'mbd-{no[1]}', d, 'MB', 'draw', f'Manitoba invited {rounds[0]["n"]:,} people. It had recruited all of them itself.' if only else f'Manitoba invited {", ".join(say[:-1]) + ", and " + say[-1] if len(say) > 1 else say[0]}.', url, ['mb-sw', 'mb-over'] if only else ['mb-sw']))
    draws.sort(key=lambda x: x['no'], reverse=True)
    need(len(draws) >= 8 and draws[0]['d'] >= back(today, 75), 'no recent Manitoba draws')
    return items, {'mb': {'draws': [x for x in draws if x['d'] >= back(today, 260)]}}


def mb_news(pages, today):
    items, posts = [], json.loads(pages[0])
    need(len(posts) > 5, 'no Manitoba posts')
    for p in posts:
        title, d = tidy(p['title']['rendered']), p['date'][:10]
        if '/fr/' in p['link'] or d < back(today, 400) or DROP.search(title):
            continue
        g = ['mb-biz'] if 'Business Investor' in title else ['mb-career'] if 'Career Employment' in title else ()
        items.append(item('mb-' + p['link'].rstrip('/').rsplit('/', 1)[-1][:70], d, 'MB', kind_of(title), named('Manitoba', title), p['link'], g))
    return items, {}


# ---------- Atlantic provinces ----------
def nb_notices(pages, today):
    L, items, u = Page(pages[0]).lines, [], NBP + 'important-notices.html'
    for i, x in enumerate(L):
        m = re.fullmatch(r'Effective ' + DATE, x)
        if m and i and 12 < len(L[i - 1]) < 170 and (d := iso(x)) >= back(today, 400):
            title = L[i - 1]
            g = ['nb-fr'] if 'Strategic' in title else ['aip'] if re.search('employer designation|endorsement', title, re.I) else ['nb-exp', 'nb-grad', 'nb-ee'] if 'Skilled Worker' in title else ()
            items.append(item(f'nb-{d}-' + re.sub(r'\W+', '-', title.lower())[:40].strip('-'), d, 'NB', 'rule', named('New Brunswick', title) + f' In force since {human(d)}.', u, g))
    need(any('Effective' in x for x in L), 'no dated notices from New Brunswick')
    return list({x['i']: x for x in items}.values()), {}


def nb_rounds(pages, today):
    items, got, u = [], [], NBP + 'invitation-selection-rounds.html'
    text = '\n'.join(Page(pages[0]).lines)
    for stream, g in (('New Brunswick Skilled Worker stream', ['nb-exp', 'nb-grad']), ('New Brunswick Express Entry stream', ['nb-ee']), ('Strategic Initiative stream', ['nb-fr']), ('New Brunswick Strategic Initiative', ['nb-fr']), ('Atlantic Immigration Program', ['aip'])):
        for part in re.split(rf'(?m)^{stream}$', text)[1:]:
            d, n = re.search(r'Date of draw\s+([^\n]+)', part), re.search(r'(?:Invitations issued|Applications selected)\s+([\d,]+)', part)
            if not d or not n or n.start() > 1500 or not iso(re.sub(r'(\d+)(?:,? \d+)*,? and (\d+),', r'\2,', d[1])):
                continue
            when = iso(re.sub(r'(\d+)(?:,? \d+)*,? and (\d+),', r'\2,', d[1]))
            got.append({'d': when, 'g': g[0], 'n': num(n[1])})
            if when >= back(today, 200):
                verb = 'selected' if g[0] == 'aip' else 'invited'
                items.append(item(f'nbr-{when}-{g[0]}', when, 'NB', 'draw', f'New Brunswick {verb} {n[1]} {"applications for the" if g[0] == "aip" else "people in its"} {stream.replace("New Brunswick ", "").replace("Strategic Initiative stream", "Strategic Initiative")}{" for French speakers" if g[0] == "nb-fr" else ""}.', u, g))
    need(got, 'no New Brunswick rounds found')
    return list({x['i']: x for x in items}.values()), {'nb': {'rounds': sorted({(x['d'], x['g']): x for x in got}.values(), key=lambda x: x['d'], reverse=True)[:12]}}


def ns_updates(pages, today):
    L, items, u = Page(pages[0]).lines, [], 'https://liveinnovascotia.com/nova-scotia-nominee-program'
    for i, x in enumerate(L[:-1]):
        m = re.match(r'UPDATE: ' + DATE, x)
        if m and (d := iso(x)) >= back(today, 400):
            say = re.split(r'(?<=[.])\s', (x[m.end():].strip() + ' ' + L[i + 1]).strip())[0]
            if not DROP.search(say):
                items.append(item(f'ns-{d}', d, 'NS', kind_of(say), say, u, ['ns-sw', 'ns-ee']))
    need(any(x.startswith('UPDATE:') for x in L), 'no dated updates from Nova Scotia')
    return items, {}


def ns_counts(pages, today):
    got, items = {}, []
    for _, rows in Page(pages[0]).rows():
        for r in rows:
            m = re.fullmatch(MON + r' (20\d\d)', r[0])
            if m and len(r) > 1 and num(r[1]) is not None:
                got[f'{m[2]}-{MONTHS.index(m[1]) + 1:02d}'] = num(r[1])
    need(len(got) >= 1, 'the Nova Scotia table is missing')
    for ym, n in got.items():
        y, m = map(int, ym.split('-'))
        end = (date(y + m // 12, m % 12 + 1, 1) - timedelta(days=1)).isoformat()
        if back(today, 200) <= end <= today:
            items.append(item(f'nsr-{ym}', end, 'NS', 'draw', f'Nova Scotia selected {n:,} people in {MONTHS[m - 1]}, across all its programs.', 'https://liveinnovascotia.com/eoi-selection', ['ns-sw', 'ns-ee', 'ns-build']))
    return items, {'ns': got}


def nl_draws(pages, today):
    """Every round, oldest first: date, invitations, and a note such as "NLPNP – 12, AIP – 5"."""
    rows, draws, items, u = next((r for _, r in Page(pages[0]).rows() if r and 'Date Issued' in r[0]), []), [], [], NLI + 'invitations-to-apply-updates/'
    need(len(rows) > 10, 'the Newfoundland table is missing')
    for r in rows[1:]:
        d, n, a, own = iso(r[0]), num(r[1]), re.search(r'AIP\s*[–-]\s*(\d+)', r[2]), re.search(r'NLPNP\s*[–-]\s*(\d+)', r[2])
        need(d and n is not None and (a or own), 'a row of the Newfoundland table could not be read')
        a, own = int(a[1]) if a else 0, int(own[1]) if own else 0
        fits = a + own == n                           # a typing mistake on the page must not reach the reader
        draws.append({'d': d, 'n': n, 'aip': min(a, n)})
        if d >= back(today, 200):
            who = 'to its nominee program' if not a else 'to the Atlantic program' if not own else f'{own} to its nominee program and {a} to the Atlantic program'
            items.append(item(f'nlr-{d}', d, 'NL', 'draw', f'Newfoundland and Labrador invited {n:,} people{"" if not fits else f": {who}" if a and own else f" {who}"}.', u, (['nl-grad', 'nl-sw', 'nl-ee'] if own else []) + (['aip'] if a else [])))
    draws.sort(key=lambda x: x['d'], reverse=True)
    return items, {'nl': {'draws': [x for x in draws if x['d'] >= f'{int(draws[0]["d"][:4]) - 1}-01-01']}}


def nl_news(pages, today):
    items, entries = [], re.findall(r'(?s)<item>(.*?)</item>', pages[0])
    need(entries, 'the news feed is empty')
    for e in entries:
        f = lambda k: tidy(re.sub(r'<!\[CDATA\[|\]\]>', '', (re.search(rf'(?s)<{k}>(.*?)</{k}>', e) or [0, ''])[1]))
        title, m = f('title'), re.search(r'(\d{1,2}) (\w{3})\w* (20\d\d)', f('pubDate'))
        if m and re.search(r'immigra|nominee|newcomer', title, re.I) and not DROP.search(title):
            d = f'{m[3]}-{[x[:3] for x in MONTHS].index(m[2]) + 1:02d}-{int(m[1]):02d}'
            items.append(item('nl-' + f('link').rstrip('/').rsplit('/', 1)[-1][:60], d, 'NL', kind_of(title), named('Newfoundland and Labrador', title), f('link')))
    return items, {}


# ---------- North, Prairies and Quebec ----------
def nt_draws(pages, today):
    text, url = '\n'.join(Page(pages[0]).lines), 'https://www.immigratenwt.ca/expression-interest'
    draws, items = [], []
    for part in re.split(r'Date of The Draw:', text, flags=re.I)[1:]:
        d, n, r = iso(part[:60]), re.search(r'Number of Invitations:\s*([\d,]+)', part), re.search(r'Range of Expression of Interest Scores:\s*(\d+)\s*[-–]\s*(\d+)', part)
        need(d and n and r, 'a draw of the Northwest Territories could not be read')
        lo, hi = sorted((int(r[1]), int(r[2])))
        need(0 < lo <= hi <= 845, 'a score of the Northwest Territories is out of range')
        draws.append({'d': d, 'n': num(n[1]), 'min': lo})
        if d >= back(today, 200):
            items.append(item(f'nt-{d}', d, 'NT', 'draw', f'The Northwest Territories invited {n[1]} people. The lowest score was {lo} of 845.', url, ['nt-sw', 'nt-el', 'nt-ee']))
    need(draws, 'no draws from the Northwest Territories')
    m = re.search(r'draw is scheduled for ' + DATE + r'.{0,160}?by ' + DATE, text, re.S)
    ahead = re.findall(DATE, m[0]) if m else []
    ahead = [date(int(y), MONTHS.index(a) + 1, int(b)).isoformat() for a, b, y in ahead]
    draws.sort(key=lambda x: x['d'], reverse=True)
    return items, {'nt': {'draws': draws[:12], 'next': {'draw': ahead[0], 'by': ahead[1]} if len(ahead) == 2 and ahead[0] >= today else None}}


def nt_news(pages, today):
    L, items = Page(pages[0]).lines, []
    for i, x in enumerate(L[:-1]):
        if re.fullmatch(DATE, x) and (d := iso(x)) >= back(today, 400) and not DROP.search(L[i + 1]):
            items.append(item(f'ntn-{d}', d, 'NT', kind_of(L[i + 1]), L[i + 1].rstrip('.') + '.', 'https://www.immigratenwt.ca/newsroom'))
    need(any(re.fullmatch(DATE, x) for x in L), 'no dated news from the Northwest Territories')
    return items, {}


def qc_rounds(pages, today):
    """Quebec invites by stream. Each round has several groups with their own scores, so only the number of people is used."""
    year = today[:4] if pages[0] else str(int(today[:4]) - 1)
    L, stream, items, rounds = Page(pages[0] or pages[1]).lines, '', [], {}
    words = {'1': 'highly qualified workers', '2': 'intermediate and manual workers', '3': 'in regulated professions', '4': 'with exceptional talent'}
    for i, x in enumerate(L):
        m = re.match(r'Stream\s+(\d)\s*:', x)
        if m:
            stream = m[1]
        if stream and x.startswith('Invitations for'):
            d, n = iso(re.sub(r'(\d+) and (\d+),', r'\2,', x)), re.search(r'invited\s+([\d,\s]+?)\s*(?:people|persons)', ' '.join(L[i + 1:i + 4]))
            if d:                                     # the page sometimes says "invited XXX people" until the number is known
                rounds.setdefault(d, {})[stream] = int(re.sub(r'\D', '', n[1])) if n else None
    need(any(n for v in rounds.values() for n in v.values()), 'no Quebec rounds found')
    for d, v in rounds.items():
        known, blank = {k: n for k, n in sorted(v.items()) if n is not None}, [k for k in sorted(v) if v[k] is None]
        if d >= back(today, 200) and known:
            parts = group(f'{n:,} {words[k]}' for k, n in known.items())
            say = f'Quebec invited {parts}. Its page does not give the number of {group(words[k].replace("in ", "").replace("with ", "people with ") for k in blank)}.' if blank else f'Quebec invited {sum(known.values()):,} people: {parts}.'
            items.append(item(f'qc-{d}', d, 'QC', 'draw', say, QCP + year, [f'qc-{k}' for k in sorted(v)]))
    return items, {'qc': {'rounds': [[d, rounds[d]] for d in sorted(rounds, reverse=True)[:12]]}}


SHORT = re.compile(r'\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\b\.?')
in_full = lambda s: SHORT.sub(lambda m: next(x for x in MONTHS if x.startswith(m[1][:3])), s)


def sk_time(pages, today):
    """Waiting times, the intake windows for food, hotel, retail and trucking employers, and the nominations of the year."""
    p, got, windows, spaces = Page(pages[0]), {}, [], None
    text = ' '.join(p.lines)
    m, plan = re.search(r'Quarter (\d), (20\d\d)', text), re.search(r'additional SINP intake \w+ in ([A-Z][a-z]+(?:(?:,| and|, and) [A-Z][a-z]+)* 20\d\d)', text)
    for title, rows in p.rows():
        head, y = ' '.join(rows[0]) if rows else '', re.search(r'Nominations Issued in (20\d\d)', title)
        for r in rows[1:]:
            d = iso(in_full(r[0]))
            if 'Intake Window' in head and d and len(r) > 3 and num(r[2]) is not None:
                at = re.search(r'\d{1,2}(?::\d\d)?\s*[ap]\.m\.', r[0])
                windows.append({'d': d, 'at': at[0] if at else '', 's': r[1], 'max': num(r[2]), 'used': num(r[3]) or 0})
            if y and r[0].startswith('Total') and len(r) > 2 and num(r[1]):
                spaces = {'year': int(y[1]), 'total': num(r[1]), 'used': num(r[2]) or 0}
        for r in rows:
            w = re.search(r'(\d+(?:\.\d+)?)\s*week', r[-1])
            if w and len(r) > 1:
                got.setdefault(r[0], float(w[1]))
    need(m and {'Employment Offer', 'Existing Work Permit'} <= set(got) and all(0 < v <= 60 for v in got.values()), 'the Saskatchewan times changed shape')
    return [], {'sk': {'quarter': f'{m[2]} Q{m[1]}', 'weeks': got, 'windows': sorted(windows, key=lambda w: w['d']), 'spaces': spaces, 'plan': plan[1] if plan else ''}}


def waits(pages, today):
    """IRCC's own waiting times. Only checked here; tools/build_help.py turns them into js/data-waits.js."""
    a, b = (json.loads(x) for x in pages)
    d = iso(a['default-update']['flpt_lastupdated'])
    need(d and iso(b['default-update']['lastupdated']) and len(a['current-flpt']) > 10, 'the waiting times changed shape')
    return [], {'waits': d}


# ---------- The list ----------
year = lambda t, k=0: str(int(t[:4]) - k)
# id, name for people, place, page to show, pages to read ('?' marks one that may not exist yet), reader
SOURCES = [
    ('ee', 'Express Entry rounds', 'CA', IRCC + 'corporate/mandate/policies-operational-instructions-agreements/ministerial-instructions/express-entry-rounds.html', lambda t: [JSONS + 'ee_rounds_123_en.json'], express_entry),
    ('ircc-notices', 'IRCC notices', 'CA', IRCC + 'news/notices.html', lambda t: [IRCC + 'news/notices.html'], ircc_notices),
    ('ircc-news', 'IRCC news releases', 'CA', 'https://www.canada.ca/en/immigration-refugees-citizenship/news.html', lambda t: ['https://api.io.canada.ca/io-server/gc/news/en/v2?dept=departmentofcitizenshipandimmigration&sort=publishedDate&orderBy=desc&pick=60&format=atom'], ircc_news),
    ('ircc-officers', 'IRCC instructions to officers', 'CA', IRCC + 'corporate/publications-manuals/operational-bulletins-manuals.html', lambda t: [JSONS + 'pdi/pdu-en.json'], ircc_instructions),
    ('waits', 'IRCC waiting times', 'CA', IRCC + 'services/application/check-processing-times.html', lambda t: [JSONS + 'flpt-en.json', JSONS + 'data-ptime-non-country-en.json'], waits),
    ('lmia-city', 'LMIA city rates', 'CA', ESDC + 'refusal.html', lambda t: [ESDC + 'refusal.html'], lmia_city),
    ('lmia-time', 'LMIA processing times', 'CA', ESDC + 'labour-market-impact-assessment-processing-times.html', lambda t: [ESDC + 'labour-market-impact-assessment-processing-times.html'], lmia_time),
    ('lmia-line', 'LMIA pay lines', 'CA', ESDC + 'median-wage.html', lambda t: [ESDC + 'median-wage.html'], lmia_line),
    ('on', 'Ontario program updates', 'ON', 'https://www.ontario.ca/page/ontario-immigrant-nominee-program-oinp', lambda t: [f'?https://www.ontario.ca/page/{year(t)}-ontario-immigrant-nominee-program-updates', f'?https://www.ontario.ca/page/{year(t, 1)}-ontario-immigrant-nominee-program-updates'], ontario),
    ('bc-news', 'BC program news', 'BC', BCP + 'news', lambda t: [BCP + 'news'], bc_news),
    ('bc-rounds', 'BC invitations', 'BC', BCP + 'invitations-to-apply', lambda t: [BCP + 'invitations-to-apply'], bc_rounds),
    ('ab-updates', 'Alberta program updates', 'AB', ABU, lambda t: [ABU], ab_updates),
    ('ab-numbers', 'Alberta spaces and draws', 'AB', ABP, lambda t: [ABP], ab_numbers),
    ('mb-draws', 'Manitoba draws', 'MB', 'https://immigratemanitoba.com/draws/', lambda t: ['https://immigratemanitoba.com/wp-json/wp/v2/posts?per_page=30&categories=56'], mb_draws),
    ('mb-news', 'Manitoba news', 'MB', 'https://immigratemanitoba.com/news/', lambda t: ['https://immigratemanitoba.com/wp-json/wp/v2/posts?per_page=30&categories=27'], mb_news),
    ('nb-notices', 'New Brunswick notices', 'NB', NBP + 'important-notices.html', lambda t: [NBP + 'important-notices.html'], nb_notices),
    ('nb-rounds', 'New Brunswick rounds', 'NB', NBP + 'invitation-selection-rounds.html', lambda t: [NBP + 'invitation-selection-rounds.html'], nb_rounds),
    ('ns-updates', 'Nova Scotia updates', 'NS', 'https://liveinnovascotia.com/nova-scotia-nominee-program', lambda t: ['https://liveinnovascotia.com/nova-scotia-nominee-program'], ns_updates),
    ('ns-counts', 'Nova Scotia selections', 'NS', 'https://liveinnovascotia.com/eoi-selection', lambda t: ['https://liveinnovascotia.com/eoi-selection'], ns_counts),
    ('nl-draws', 'Newfoundland and Labrador invitations', 'NL', NLI + 'invitations-to-apply-updates/', lambda t: [NLI + 'invitations-to-apply-updates/'], nl_draws),
    ('nl-news', 'Newfoundland and Labrador releases', 'NL', 'https://www.gov.nl.ca/releases/', lambda t: ['https://www.gov.nl.ca/releases/feed/'], nl_news),
    ('nt-draws', 'Northwest Territories draws', 'NT', 'https://www.immigratenwt.ca/expression-interest', lambda t: ['https://www.immigratenwt.ca/expression-interest'], nt_draws),
    ('nt-news', 'Northwest Territories news', 'NT', 'https://www.immigratenwt.ca/newsroom', lambda t: ['https://www.immigratenwt.ca/newsroom'], nt_news),
    ('sk-time', 'Saskatchewan processing times', 'SK', SINP + 'sinp-processing-statistics', lambda t: [SINP + 'sinp-processing-statistics'], sk_time),
    ('qc-rounds', 'Quebec invitations', 'QC', QCP.rstrip('/'), lambda t: ['?' + QCP + year(t), '?' + QCP + year(t, 1)], qc_rounds),
]
