"""Rebuild the data behind the Help pages.

    python tools/build_help.py

Needs only Python 3.9+ (no packages). Run it each month after IRCC updates its waiting times,
and after tools/build_hiring.py when a new quarter of approved employers is posted.

  js/data-waits.js          people ahead and time left, by program and month of application (IRCC)
  js/more/programs.js       every field of study, and if it counts for a post-graduation work permit (Statistics Canada, IRCC)
  js/more/duties-0..9.js    what each job code does, by first digit of the code (Statistics Canada, NOC 2021)
  js/more/employers-0..9.js employers approved to hire foreign workers, by job and province (ESDC)

Files in js/more load only when a page needs them.
"""
import csv, html, io, json, re, time, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

from build_data import CACHE, PROV, ROOT, sheet
from build_hiring import LMIA, newest

STC = 'https://www.statcan.gc.ca/en/'
NOC = STC + 'subjects/standard/noc/2021/indexV1/noc-2021-v1.0-'
CIP = STC + 'statistical-programs/document/cip-cpe-2021-'
FIELDS = 'https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/work/after-graduation/eligibility/field-of-study.html'
WAITS = 'https://www.canada.ca/content/dam/ircc/documents/json/'
KEEP = 50                                        # employers listed for one job in one province
MONTHS = 60
CATS = {'Agriculture and agri-food': 'A', 'Education': 'E', 'Healthcare and social services': 'H', 'Science, technology, engineering and math (STEM)': 'S', 'Trade': 'T', 'Transport': 'P'}
WANTED = ['cec', 'fsw', 'pnp-ee', 'pnp-base', 'aip', 'qsw', 'spousal-canada-roc', 'spousal-canada-quebec', 'spousal-abroad-roc', 'spousal-abroad-quebec', 'dependants-abroad-roc', 'caregiver', 'humanitarian-roc', 'startup-visa', 'self-employed', 'pgp-roc', 'citizen-grants']
MORE = ROOT / 'js' / 'more'
# First words of short duties that would otherwise look like the name of a smaller group.
VERBS = set('''Enact Recruit Requisition Proofread Classify Quote Unpack Interpret Vaccinate Restore Bleach Renew Inoculate Execute Insert Reline Validate Reprogram
Sterilize Cast Rescue Witness Bathe Revise Codify Put Purge Draw Bake Frost Shave Trim Route Answer Wrap Refuel Pump Price Clear Sweep Disinfect Empty Fold Installs Co-sign Delay
Waterproof Cure Smooth Fumigate Mount Unload Plant Coat Visually Tally Slaughter Skin Number Oil'''.split())
# Names of smaller groups that start with a word also used as a verb.
NAMES = set('''Real estate service managers|Medical transcriptionists|File clerks|Survey interviewers|Physicists|Astronomers|Oceanographers|Biologists|Computer and telecommunications hardware engineers
Network system and data communication engineers|Agricultural and bio-resource engineers|Textile engineers|Chemical technologists|Chemical technicians|Plant protection inspectors|Landscape gardeners
Land survey technologists|Land survey technicians|Aerial survey and remote sensing technologists and technicians|Geographic information systems (GIS) technologists and technicians|Computer and network operators
Oil and gas drilling rig inspectors|Electrical and electronics engineering technologists|Electrical and electronics engineering technicians|Aircraft instrument mechanics and technicians
Aircraft electrical mechanics and technicians|Avionics mechanics and technicians|Avionics inspectors|Chiropodists and diploma or first-degree trained podiatrists|Occupational health nurses|Registered psychiatric nurses
Respiratory therapists|Physiotherapy assistants and occupational therapy assistants|Radiological technologists|Post-secondary teaching assistants|Research assistants|Occupational or industrial hygienists
Social policy researchers|Social survey researchers|Social services planners|By-law enforcement officers|Translators and translator-revisers|Sign language interpreters|Record producers|Conductors|Musicians
Library technicians|Graphic designers|Illustrators|Dancers|Theatre designers|Jewellers and related workers|Flight attendants|Customer services representatives in retail establishments|Contact centre agents
Retail loss prevention officers|Welders|Switch network installers and repairers|Textile machinery mechanics and repairers|Aircraft mechanics|Aircraft inspectors|Small electrical appliance servicers and repairers
Flight engineers|Flight service specialists|Flight dispatchers|Agricultural service contractors|Farm supervisors|Oil and gas well drillers and well servicers|Oil and gas well loggers, testers and related workers
Oil and gas well drilling workers|Oil and gas well services operators|Farm machinery operators|Water supply managers|Electrical power distribution managers|Water pollution control managers
Water treatment plant operators|Aircraft assemblers|Aircraft assembly inspectors|Concrete products forming and finishing machine operators and workers|Textile fibre, yarn, hide and pelt processing machine operators
Textile, hide and pelt dyeing and finishing machine operators|Process control operators|Machine operators|Inspectors and testers|Electrical fitters and wirers|Inspectors'''.replace('\n', '|').split('|'))


def get(url):
    """canada.ca answers Python's normal request and stalls on invented client names, so none is set."""
    for k in range(4):
        try:
            with urllib.request.urlopen(url, timeout=40) as r:
                return r.read()
        except Exception as e:
            err = e
            time.sleep(1 + k)
    raise err


table = lambda raw: list(csv.reader(io.StringIO(raw.decode('utf-8-sig'))))
clean = lambda s: re.sub(r'\s+', ' ', str(s)).replace('`', '’').replace('\\', '/').replace('${', '$ {').replace('|', '/').replace('^', ' ').strip()


def write(name, value, note):
    """One on-demand file. In a browser it lands in window.MORE[name], in Node it is the module."""
    MORE.mkdir(exist_ok=True)
    path = MORE / f'{name}.js'
    path.write_text(f'// Made by tools/build_help.py. {note}\n(m => {{ if (typeof module !== "undefined") module.exports = m; else (window.MORE = window.MORE || {{}})["{name}"] = m; }})(`{value}`);\n', encoding='utf-8', newline='\n')
    return path.stat().st_size


def waits(raw_flpt, raw_other):
    d, o = json.loads(raw_flpt), json.loads(raw_other)
    def ahead(t):
        n = re.search(r'\d[\d,]*', t)
        return '0' if t.startswith('Less') else n.group().replace(',', '') if n else ''
    def left(t):
        n = re.search(r'\d+', t)
        return 'm' if 'more time' in t else 'y' if 'years' in t else n.group() if n else ''
    out = {}
    for k in WANTED:
        months = sorted(x[-7:] for x in d['people-ahead'] if re.fullmatch(re.escape(k) + r'-\d{4}/\d\d', x))[-MONTHS:]
        out[k] = {'now': d['current-flpt'][k], 'total': d['total-people'][k], 'last': months[-1],
                  'rows': ';'.join(f"{ahead(d['people-ahead'][f'{k}-{m}'])},{left(d['wait-times'][f'{k}-{m}'])}" for m in months)}
    flat = {k: v for g in o.values() if isinstance(g, dict) for k, v in g.items()}
    info = {'updated': d['default-update']['flpt_lastupdated'], 'permits': o['default-update']['lastupdated'], 'pr': out,
            'temp': {k: flat[k] for k in ('work_extension', 'study_extension', 'visitor_extension', 'new_pr', 'existing_pr')}}
    js = '// Made by tools/build_help.py from IRCC’s processing time files. rows: one entry per month up to last, as people ahead, months left (m: past the usual time, y: more than 10 years).\n' \
         'const WAITS = ' + json.dumps(info, ensure_ascii=False, separators=(',', ':')).replace('},"', '},\n"') + ";\nif (typeof module !== 'undefined') module.exports = WAITS;\n"
    (ROOT / 'js' / 'data-waits.js').write_text(js, encoding='utf-8', newline='\n')
    return len(js), info['updated']


def programs(struct, elem, page):
    ok, own = defaultdict(set), {}
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', page.decode('utf-8', 'replace'), re.S):
        c = [html.unescape(re.sub(r'<[^>]+>|\s+', ' ', x)).strip() for x in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
        if len(c) >= 5 and re.fullmatch(r'\d\d\.\d{4}', c[1]):
            ok[c[1]].add(CATS[c[0]])
            own[c[1]] = clean(c[2])
    assert len(ok) > 900, 'the list of accepted fields of study changed shape'
    names = defaultdict(list)
    for r in table(elem)[1:]:
        if r[3].startswith('Illustrative') and len(names[r[1]]) < 8:
            names[r[1]].append(clean(r[4]).replace(';', ','))
    rows = [(r[2], clean(r[4])) for r in table(struct)[1:] if r[0] == '3']
    extra = sorted(set(ok) - {c for c, _ in rows})  # on IRCC's list but not in the Statistics Canada file
    assert len(extra) < 10, extra
    rows = sorted(rows + [(c, own[c]) for c in extra])
    text = '\n'.join(f"{c.replace('.', '')}|{t}|{';'.join(x for x in names[c] if x.lower() not in t.lower())}|{''.join(sorted(ok[c])) if c in ok else ''}" for c, t in rows)
    return len(ok), len(rows), extra, write('programs', text, 'Each line: field of study code | name | other names | A agriculture, E education, H health, S science and technology, T trades, P transport if it counts for a post-graduation work permit.')


def duties(struct, elem):
    lead = {r[2].strip(): clean(r[4]) for r in table(struct)[1:] if r[1] == 'Unit Group'}
    job, out = defaultdict(list), defaultdict(list)
    rows = [r for r in table(elem)[1:] if re.fullmatch(r'\d{5}', r[1].strip())]
    for r in rows:
        if r[3] == 'Main duties':
            job[r[1].strip()].append(clean(r[4]))
        elif r[3].startswith('Exclusion'):
            m = re.search(r'\(See (\d{5})', r[4])
            if m and m.group(1) != r[1].strip() and m.group(1) not in out[r[1].strip()]:
                out[r[1].strip()].append(m.group(1))
    # A short line that does not start with a verb is the name of a smaller group inside the job, such as “Kitchen helpers”.
    verbs = VERBS | {x.split()[0].rstrip(',') for v in job.values() for x in v[1:] if len(x) >= 60 or x.endswith('.')}
    files, count = defaultdict(list), 0
    for c, v in sorted(job.items()):
        parts = []
        for x in v[1:]:
            head = x in NAMES or len(x) < 70 and not x.endswith('.') and x.split()[0].rstrip(',') not in verbs
            if head or re.search(r' may specialize in ', x):
                parts.append('#' + x.rstrip(':') if head else '~' + x)
            else:
                parts.append(x.rstrip('.')); count += 1
        files[c[0]].append(f"{c}|{lead[c]}|{'^'.join(parts)}|{','.join(out[c][:8])}")
    assert len(job) == 516 and len(lead) >= 516
    size = {d: write(f'duties-{d}', '\n'.join(l), 'Each line: job code | description | main duties, where # names a smaller group and ~ is a note | codes to look at instead.') for d, l in files.items()}
    return count, size


def employers(paths):
    tot, name = defaultdict(int), {}
    for _, p in paths:
        for r in sheet(p):
            k, m = PROV.get(str(r.get(0, '')).strip()), re.match(r'\s*(\d{5})', str(r.get(4, '')))
            if not (k and m):
                continue
            who, a = clean(r.get(2, '')), re.match(r'^(.*),\s*[A-Z]{2}\b', clean(r.get(3, '')))
            city = a.group(1).split(',')[-1].strip() if a else ''
            key = (m.group(1), k, who.lower(), city.lower())
            name.setdefault(key, (who, city))
            tot[key] += round(float(r.get(7) or 0))
    by = defaultdict(list)
    for key, n in tot.items():
        by[key[:2]].append((n, *name[key]))
    files, shown = defaultdict(list), 0
    for (c, k), l in sorted(by.items()):
        l.sort(key=lambda x: (-x[0], x[1]))
        shown += len(l[:KEEP])
        files[c[0]].append(f"{c}{k}|{len(l)}|" + '|'.join(f'{w}^{t}^{n}' for n, w, t in l[:KEEP]))
    size = {d: write(f'employers-{d}', '\n'.join(l), f'Employers with a positive LMIA, {paths[0][0]} to {paths[-1][0]}. Each line: job code and province | number of employers | name^city^workers approved, largest first.') for d, l in files.items()}
    return len(tot), shown, size


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    start = time.time()
    urls = [WAITS + 'flpt-en.json', WAITS + 'data-ptime-non-country-en.json', CIP + 'structure-v1-eng.csv', CIP + 'element-v1-eng.csv', FIELDS, NOC + 'classification-structure.csv', NOC + 'elements.csv']
    with ThreadPoolExecutor(8) as ex:
        a = [ex.submit(get, u) for u in urls]
        b = ex.submit(newest, LMIA, r'^(\d{4}Q\d).*[Pp]ositive', 4)
        flpt, other, cs, ce, page, ns, ne = [x.result() for x in a]
        paths = b.result()
    print('waiting times', waits(flpt, other))
    print('programs that count, all programs, bytes', programs(cs, ce, page))
    print('duties, bytes', duties(ns, ne))
    print('employers, listed, bytes', employers(paths))
    print(round(time.time() - start), 's')


if __name__ == '__main__':
    main()
