"""Refresh js/data-ircc.js from official open data.

Run it any time after IRCC's monthly update (usually mid-month):
    python tools/build_data.py

Needs only Python 3.9+ (no packages). Downloads go to tools/cache/.
Sources: IRCC monthly open data and Statistics Canada table 17-10-0009.
"""
import csv, io, json, re, sys, zipfile
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / 'tools' / 'cache'
IRCC = 'https://www.ircc.canada.ca/opendata-donneesouvertes/data/'
FILES = {
    'pr': IRCC + 'EN_ODP-PR-ProvImmCat.xlsx',
    'pgwp': IRCC + 'EN_ODP-TR_to_PR-PGWP_PT_immcat.xlsx',
    'study': IRCC + 'EN_ODP_annual-TR-Study-IS_PT_study_level_year_end.xlsx',
    'ee': IRCC + 'EN_ODP-EE_Admissions-ImmCat.xlsx',
    'pop': 'https://www150.statcan.gc.ca/n1/tbl/csv/17100009-eng.zip',
}
PROV = {
    'Newfoundland and Labrador': 'NL', 'Prince Edward Island': 'PE', 'Nova Scotia': 'NS',
    'New Brunswick': 'NB', 'Quebec': 'QC', 'Ontario': 'ON', 'Manitoba': 'MB',
    'Saskatchewan': 'SK', 'Alberta': 'AB', 'British Columbia': 'BC', 'Yukon': 'YT',
    'Northwest Territories': 'NT', 'Nunavut': 'NU',
}
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'


def fetch(item):
    name, url = item
    path = CACHE / (name + Path(url).suffix)
    req = urllib.request.Request(url, headers={'User-Agent': 'open-data-refresh/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        path.write_bytes(r.read())
    return name, path


def sheet(path):
    """First worksheet as a list of {column index: text}."""
    z = zipfile.ZipFile(path)
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).iter(NS + 'si'):
            shared.append(''.join(t.text or '' for t in si.iter(NS + 't')))
    rows = []
    for r in ET.fromstring(z.read('xl/worksheets/sheet1.xml')).iter(NS + 'row'):
        d = {}
        for c in r.iter(NS + 'c'):
            v, inline = c.find(NS + 'v'), c.find(NS + 'is')
            if v is None and inline is None:
                continue
            col = 0
            for ch in re.match(r'[A-Z]+', c.get('r')).group():
                col = col * 26 + ord(ch) - 64
            if inline is not None:
                d[col - 1] = ''.join(t.text or '' for t in inline.iter(NS + 't'))
            else:
                d[col - 1] = shared[int(v.text)] if c.get('t') == 's' else v.text
        rows.append(d)
    return rows


def num(x):
    """IRCC prints '--' for 1 to 5 people; count those as 0."""
    x = str(x or '').replace(',', '').strip()
    try:
        return round(float(x))
    except ValueError:
        return 0


def by_province(rows):
    """{province code: {category: [one total per year]}} for a monthly IRCC table."""
    totals, months, year_at = {}, {}, {}
    for r in rows[2:5]:
        for k, v in r.items():
            v = str(v).strip()
            if re.fullmatch(r'\d{4}', v):
                year_at[k] = v
            m = re.fullmatch(r'(\d{4}) Total', v)
            if m:
                totals[m.group(1)] = k
    for r in rows[3:5]:
        for k, v in r.items():
            if str(v).strip() in ('Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'):
                y = max((c for c in year_at if c <= k), default=None)
                if y is not None:
                    months.setdefault(year_at[y], []).append(k)
    years = sorted(totals)
    out, block = {}, {}
    for r in rows[5:]:
        labels = [v for k, v in sorted(r.items()) if k < 4 and v and not re.fullmatch(r'[\d,\-\s]+', str(v))]
        if not labels:
            continue
        name = re.sub(r'\s*-?\s*Total$', '', labels[-1].strip())
        is_total = name != labels[-1].strip()
        vals = {'year': [num(r.get(totals[y])) for y in years],
                'months': {y: [num(r.get(c)) for c in sorted(months.get(y, []))] for y in years[-2:]}}
        if is_total and name in PROV:
            block['ALL'] = vals
            out[PROV[name]] = block
            block = {}
        else:
            block.setdefault(name, vals)
    return years, out


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    offline = '--offline' in sys.argv
    if offline:
        paths = {n: CACHE / (n + Path(u).suffix) for n, u in FILES.items()}
    else:
        with ThreadPoolExecutor(5) as ex:
            paths = dict(ex.map(fetch, FILES.items()))

    pr_rows = sheet(paths['pr'])
    years, pr = by_province(pr_rows)
    _, pg = by_province(sheet(paths['pgwp']))
    ee_years, ee = by_province(sheet(paths['ee']))
    through = re.search(r'- (\w+ \d{4})\s*$', pr_rows[0][0]).group(1)

    study_rows = sheet(paths['study'])
    ycol = {str(v): k for k, v in study_rows[2].items() if re.fullmatch(r'\d{4}', str(v))}
    study_years = [y for y in sorted(ycol) if int(y) >= 2015]
    study, last = {}, None
    for r in study_rows[3:]:
        lab = [v for k, v in sorted(r.items()) if k < 2 and v]
        if not lab:
            continue
        if lab[-1] == 'Post Secondary':
            last = [num(r.get(ycol[y])) for y in study_years]
        name = re.sub(r'\s*-?\s*Total$', '', lab[-1])
        if name in PROV and name != lab[-1]:
            study[PROV[name]] = last

    zf = zipfile.ZipFile(paths['pop'])
    rows = list(csv.DictReader(io.TextIOWrapper(zf.open('17100009.csv'), encoding='utf-8-sig')))
    pop_date = max(x['REF_DATE'] for x in rows)
    pop = {PROV[x['GEO']]: int(x['VALUE']) for x in rows if x['REF_DATE'] == pop_date and x['GEO'] in PROV}

    zero = [0] * len(years)
    get = lambda src, p, c: src.get(p, {}).get(c, {}).get('year', zero)
    add = lambda a, b: [x + y for x, y in zip(a, b)]
    data = {}
    for p in PROV.values():
        pnp = pr[p].get('Provincial Nominee Program', {'year': zero, 'months': {}})
        n_now = len(pnp['months'].get(years[-1], []))
        same_last = sum(pnp['months'].get(years[-2], [])[:n_now])
        data[p] = {
            'pnp': pnp['year'],
            'aip': add(get(pr, p, 'Atlantic Immigration Programs'), get(pr, p, 'Atlantic Immigration Pilot Programs')),
            'cec': get(pr, p, 'Canadian Experience'),
            'fsw': add(get(pr, p, 'Skilled Worker'), get(pr, p, 'Skilled Trade')),
            'econ': pr[p]['Economic']['year'],
            'all': pr[p]['ALL']['year'],
            'gradPnp': get(pg, p, 'Provincial Nominee Program'),
            'gradAip': add(get(pg, p, 'Atlantic Immigration Programs'), get(pg, p, 'Atlantic Immigration Pilot Programs')),
            'gradCec': get(pg, p, 'Canadian Experience'),
            'gradAll': pg.get(p, {}).get('ALL', {}).get('year', zero),
            'eePnp': get(ee, p, 'Provincial Nominee Program'),
            'students': study.get(p, []),
            'pop': pop[p],
            'pnpSamePeriodLastYear': same_last,
        }
    out = {'through': through, 'years': [int(y) for y in years], 'studyYears': [int(y) for y in study_years],
           'popDate': pop_date, 'prov': data}
    js = '// Generated by tools/build_data.py. Do not edit by hand.\nconst IRCC = ' + \
         json.dumps(out, separators=(',', ':')).replace('"prov":{', '"prov":{\n').replace('},"', '},\n"') + ';\n' + \
         "if (typeof module !== 'undefined') module.exports = { IRCC };\n"
    (ROOT / 'js').mkdir(exist_ok=True)
    (ROOT / 'js' / 'data-ircc.js').write_text(js, encoding='utf-8')
    print('Wrote js/data-ircc.js, data through', through)
    for p, d in data.items():
        print(p, 'PNP', d['pnp'], '| same months last year', d['pnpSamePeriodLastYear'])


if __name__ == '__main__':
    main()
