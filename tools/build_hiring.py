"""Rebuild js/data-hiring.js: open jobs, workers, pay and outlook for every job in every province.

    python tools/build_hiring.py

Needs only Python 3.9+ (no packages). Run it in mid-March, June, September and December,
when Statistics Canada posts a new quarter of job vacancies.

Statistics Canada, asked cell by cell through its web data service:
  14-10-0444  open jobs by occupation and province, each quarter
  14-10-0443  what employers ask for in each occupation
  98-10-0449  2021 Census: people in each occupation, working or looking for work
  14-10-0287 and 14-10-0292  labour force and unemployment, provinces and territories
Employment and Social Development Canada, open data files:
  3-year Employment Outlooks, Job Bank wages, employers with a positive LMIA
"""
import csv, html, json, re, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from build_data import CACHE, PROV, ROOT, sheet

WDS = 'https://www150.statcan.gc.ca/t1/wds/rest/'
CKAN = 'https://open.canada.ca/data/api/action/package_show?id='
OUTLOOK, WAGES, LMIA = 'b0e112e9-cf53-4e79-8838-23cd98debe5b', 'adad580f-76b0-4502-bd05-20c125de9116', '90fed587-1364-4f33-a9ee-208181dc0b97'
KEYS = list(PROV.values())                       # NL PE NS NB QC ON MB SK AB BC YT NT NU
RATING = {'Very good': '5', 'Good': '4', 'Moderate': '3', 'Limited': '2', 'Very limited': '1'}
# Sentences Job Bank uses in every outlook: new positions, retirements, unemployed people with experience.
GROW = [('decline will', '1'), ('remain relatively stable', '2'), ('a few new positions', '3'), ('moderate number of new positions', '4'), ('several new positions', '5')]
RETIRE = [('Not many positions will become available due to ret', '1'), ('moderate number of positions will become available due to ret', '2'), ('Several positions will become available due to ret', '3')]
SEEK = [('small number of unemployed', '1'), ('moderate number of unemployed', '2'), ('several unemployed', '3')]
ASKS = [2, 31, 18, 28]                           # full-time, permanent, less than 1 year of experience, open 90 days or more


def ask(url, body=None, timeout=90):
    for k in range(4):
        try:
            req = urllib.request.Request(url, json.dumps(body).encode() if body is not None else None,
                                         {'Content-Type': 'application/json', 'User-Agent': 'open-data-refresh/1.0'})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:
            err = e
            time.sleep(1 + 2 * k)
    raise err


def cube(pid):
    """Member ids of a table: [{id: (code, name)} for each dimension]."""
    o = json.loads(ask(WDS + 'getCubeMetadata', [{'productId': pid}]))[0]['object']
    return [{m['memberId']: (m.get('classificationCode'), m['memberNameEn']) for m in d['member']} for d in o['dimension']]


def cells(pid, coords, n):
    """{coordinate: [(period, value or None, quality grade)]} for the last n periods."""
    full = {c + '.0' * (10 - len(c.split('.'))): c for c in coords}
    parts = [list(full)[i:i + 300] for i in range(0, len(full), 300)]
    out = {}
    with ThreadPoolExecutor(8) as ex:
        for raw in ex.map(lambda p: ask(WDS + 'getDataFromCubePidCoordAndLatestNPeriods', [{'productId': pid, 'coordinate': c, 'latestN': n} for c in p]), parts):
            for x in json.loads(raw):
                o = x.get('object')
                if x.get('status') == 'SUCCESS' and isinstance(o, dict):
                    out[full[o['coordinate']]] = [(d['refPer'][:7], d['value'], 'ABCDEF'[d['statusCode'] - 3] if 3 <= d['statusCode'] <= 8 else '') for d in o['vectorDataPoint']]
    return out


def places(geo):
    """Member id of Canada and of each province in a geography dimension. The province comes before its regions."""
    ids = {}
    for i, (_, name) in geo.items():
        k = 'CA' if name == 'Canada' else PROV.get(name)
        if k and k not in ids:
            ids[k] = i
    return ids


def newest(pkg, pattern, count=1):
    """The newest English files of an open data set whose name matches, oldest first."""
    found = {}
    for r in json.loads(ask(CKAN + pkg))['result']['resources']:
        name = r['name_translated']['en'] if r.get('name_translated') else r['name']
        m = re.search(pattern, name)
        if m and 'en' in r['language']:
            url = r['url'] if r['url'].startswith('http') else 'https://open.canada.ca' + r['url']
            if re.search(r'_fr[_.]|-fr[-.]', url) is None:
                found[m.group(1)] = url
    keys = sorted(found)[-count:]
    assert len(keys) == count, (pattern, sorted(found))
    out = []
    for k in keys:
        path = CACHE / f'hiring-{re.sub(r"[^0-9A-Za-z]+", "-", k)}{Path(found[k]).suffix}'
        path.write_bytes(ask(found[k], timeout=180))
        out.append((k, path))
    return out


def average(points, quarters):
    """(mean of the published quarters, how many, negative when the number is rough) or None if fewer than 2."""
    got = [(v, g) for q, v, g in points if q in quarters and v is not None]
    if len(got) < 2:
        return None
    rough = len(got) == 2 or sum(g in 'EF' for _, g in got) * 2 > len(got)
    return round(sum(v for v, _ in got) / len(got)), -len(got) if rough else len(got)


def pick(text, table):
    return next((d for s, d in table if s in text), '0')


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    start = time.time()

    def vacancies():
        geo, noc, _ = cube(14100444)
        where, codes = places(geo), {i: c for i, (c, _) in noc.items() if c}
        total = next(i for i, (_, n) in noc.items() if n.startswith('Total'))
        return noc, where, codes, total, cells(14100444, [f'{g}.{n}.1' for g in where.values() for n in [*codes, total]], 8)

    def wishes():
        _, noc, _, _ = cube(14100443)
        asked = {c: i for i, (c, _) in noc.items() if c and len(c) == 5}
        return asked, cells(14100443, [f'1.{i}.{a}.2' for i in asked.values() for a in ASKS], 4)

    def census():
        geo, _, _, _, occ, _ = cube(98100449)
        where, ids = places(geo), {}
        for i, (_, n) in occ.items():
            m = re.match(r'(\d+) ', n)
            if m or n == 'All occupations':
                ids[m.group(1) if m else 'T'] = i
        return where, ids, cells(98100449, [f'{g}.1.1.1.{o}.{s}' for g in where.values() for o in ids.values() for s in (2, 3)], 1)

    def force():
        a, b = places(cube(14100287)[0]), places(cube(14100292)[0])
        return a, b, cells(14100287, [f'{g}.{c}.1.1.1.1' for g in a.values() for c in (2, 7)], 12), cells(14100292, [f'{g}.{c}.1.1.1.1' for g in b.values() for c in (2, 8)], 12)

    # The tables and files do not depend on each other, so they are read at the same time.
    with ThreadPoolExecutor(7) as ex:
        jobs_ = [ex.submit(f) for f in (vacancies, wishes, census, force)]
        files = [ex.submit(newest, OUTLOOK, r'^(\d{4}-\d{4}) Employment Outlooks\s*-\s*NOC 2021'), ex.submit(newest, WAGES, r'^(\d{4}) Wages'), ex.submit(newest, LMIA, r'^(\d{4}Q\d).*[Pp]ositive', 4)]
    (noc, where, codes, total, vac), (asked, want), (cwhere, cocc, cen), (lgeo, tgeo, lf, tf) = [j.result() for j in jobs_]
    (span, opath), (wyear, wpath), lpaths = files[0].result()[0], files[1].result()[0], files[2].result()

    # ---- Statistics Canada ----
    title = {c: noc[i][1] for i, c in codes.items()}
    periods = sorted({p for v in vac.values() for p, _, _ in v})
    now, before = periods[-4:], periods[-8:-4]
    open_at = lambda c, k, q=None: average(vac.get(f'{where[k]}.{c}.1', []), q or now)

    share = lambda c, a: next((str(round(sum(x) / len(x))) for x in [[v for _, v, _ in want.get(f'1.{asked[c]}.{a}.2', []) if v is not None]] if len(x) >= 2), '')

    def people(c, k):
        """People with this job in the 2021 Census, working or looking for work."""
        if c not in cocc:
            return 0
        return round(sum((cen.get(f'{cwhere[k]}.1.1.1.{cocc[c]}.{s}') or [(0, 0, 0)])[0][1] or 0 for s in (2, 3)))

    prov, month = {}, ''
    for k in ['CA', *KEYS]:
        src, i, rate = (lf, lgeo[k], 7) if k in lgeo else (tf, tgeo[k], 8)
        size = [v for _, v, _ in src[f'{i}.2.1.1.1.1'] if v]
        month, unemployed, _ = src[f'{i}.{rate}.1.1.1.1'][-1]
        prov[k] = {'grow': round(1000 * sum(size) / len(size) / people('T', k), 3), 'ur': unemployed, 'all': open_at(total, k)[0], 'people': people('T', k)}

    # ---- Job Bank and ESDC files ----
    rate, why, area, names, counted = {}, {}, {}, {}, {}
    for r in sheet(opath)[1:]:
        code, k, er, text = r[0][4:], r[5].replace('YK', 'YT'), r[6], html.unescape(r.get(3, ''))
        if er.endswith('00') or k in ('PE', 'YT', 'NT', 'NU'):
            rate[code, k], why[code, k] = RATING.get(r[2], ''), pick(text, GROW) + pick(text, RETIRE) + pick(text, SEEK)
            m = re.search(r'pproximately ([\d,]+) people work', re.sub(r'<[^>]+>', ' ', text))
            counted[code] = counted.get(code, 0) + (int(m.group(1).replace(',', '')) if m else 0)
        else:
            names.setdefault(k, {})[er] = re.sub(r'\s+-\s+', '–', r[7].strip())
            area[code, k, er] = RATING.get(r[2], '0')
    areas = {k: dict(sorted(names[k].items())) for k in KEYS if k in names}

    # The wage file has its own short names. Provinces with one area have a single row, the others a row with a two-digit area code.
    pay, whole = {}, {k: k for k in KEYS} | {'NAT': 'CA', 'PEI': 'PE', 'YK': 'YT', 'NWT': 'NT'}
    with open(wpath, encoding='utf-8-sig', errors='replace', newline='') as f:
        for r in csv.DictReader(f):
            k = whole[r['prov']]
            if len(r['ER_Code_Code_RE']) == 4 or k in ('PE', 'YT', 'NT', 'NU'):
                y = 'y' if r['Annual_Wage_Flag_Salaire_annuel'] == '1' else ''
                v = [r[h].strip() for h in ('Low_Wage_Salaire_Minium', 'Median_Wage_Salaire_Median', 'High_Wage_Salaire_Maximal')]
                pay[r['NOC_CNP'][4:], k] = [f'{float(x):g}' if x else '' for x in v] + [y]

    hired = {}
    for _, path in lpaths:
        for r in sheet(path):
            k, m = PROV.get(str(r.get(0, '')).strip()), re.match(r'\s*(\d{5})', str(r.get(4, '')))
            if k and m:
                hired[m.group(1), k] = hired.get((m.group(1), k), 0) + round(float(r.get(7) or 0))

    # ---- Write ----
    ids = {c: i for i, c in codes.items()}
    jobs = sorted(c for c in ids if len(c) == 5)
    assert len(jobs) == 516, len(jobs)
    lines = []
    for c in jobs:
        ca, was = open_at(ids[c], 'CA'), open_at(ids[c], 'CA', before)
        row = []
        for k in KEYS:
            v = open_at(ids[c], k) or ('', '')
            p = pay.get((c, k), ['', '', '', ''])
            row.append(','.join(map(str, [v[0], v[1], people(c, k) or '', rate.get((c, k), ''), why.get((c, k), '000').replace('000', ''), p[0], p[1] + (p[3] if p[1] else ''), p[2], hired.get((c, k), '')])).rstrip(','))
        lines.append('|'.join([c, str(ca[0]) if ca else '', str(was[0]) if was else '', str(counted.get(c) or ''), ','.join(share(c, a) for a in ASKS) if c in asked else '', ';'.join(row), ''.join(area.get((c, k, er), '0') for k in areas for er in areas[k])]))
    groups = []
    for c in sorted(c for c in ids if len(c) < 5):
        ca = open_at(ids[c], 'CA')
        groups.append('|'.join([c, title[c], str(ca[0]) if ca else '', ';'.join(','.join(map(str, [*(open_at(ids[c], k) or ('', '')), people(c, k) or ''])).rstrip(',') for k in KEYS)]))
    say = lambda p: time.strftime('%B %Y', time.strptime(p, '%Y-%m'))
    end = lambda p: say(f'{p[:4]}-{int(p[5:]) + 2:02d}')
    quarter = lambda q, last: f"{['January', 'April', 'July', 'October'][int(q[5]) - 1] if not last else ['March', 'June', 'September', 'December'][int(q[5]) - 1]} {q[:4]}"
    info = {'read': f'{time.localtime().tm_mday} {time.strftime("%B %Y")}', 'from': say(now[0]), 'to': end(now[-1]), 'month': say(month), 'outlook': span.replace('-', '–'), 'wages': wyear,
            'approved': [quarter(lpaths[0][0], 0), quarter(lpaths[-1][0], 1)], 'keys': KEYS, 'prov': prov, 'areas': {k: list(v.values()) for k, v in areas.items()}}
    js = ('// Made by tools/build_hiring.py from Statistics Canada and ESDC open data. Do not edit by hand.\n'
          '// jobs: code | open jobs in Canada | the year before | workers counted by Job Bank | % full-time, permanent, under 1 year of experience, open 90 days | one cell per province | outlook of each area\n'
          '// cell: open jobs, quarters published (negative: rough), people in the 2021 Census, outlook 1 to 5, reasons, low pay, usual pay (y: a year), high pay, foreign workers approved\n'
          '// groups: code | name | open jobs in Canada | one cell per province: open jobs, quarters published, people\n'
          f'var HIRING = Object.assign({json.dumps(info, ensure_ascii=False, separators=(",", ":"))}, {{\njobs: `' + '\n'.join(lines) + '`,\ngroups: `' + '\n'.join(groups) + "`\n});\nif (typeof module !== 'undefined') module.exports = HIRING;\n")
    assert '${' not in js and '\\' not in js
    out = ROOT / 'js' / 'data-hiring.js'
    out.write_text(js, encoding='utf-8', newline='\n')
    print(f'{out.name}: {out.stat().st_size / 1024:.0f} KB in {time.time() - start:.0f} s. Open jobs {info["from"]} to {info["to"]}, unemployment {info["month"]}, outlook {span}, wages {wyear}, approvals {info["approved"]}')
    print({k: (v['all'], v['grow'], v['ur']) for k, v in prov.items()})
    assert all(sum((c, k) in pay for c in jobs) == 516 for k in ['CA', *KEYS]), 'the wage file changed'
    print('jobs with a number in 4 or more provinces:', sum(sum(open_at(ids[c], k) is not None for k in KEYS) >= 4 for c in jobs), '| pay known', {k: sum(1 for c in jobs if pay[c, k][1]) for k in KEYS}, '| areas', {k: len(v) for k, v in areas.items()})


if __name__ == '__main__':
    main()
