"""Rebuild js/data-noc.js: every NOC 2021 job code with its title and example job names.

    python tools/build_noc.py [--offline]

Needs only Python 3.9+. Source: Statistics Canada, NOC 2021 Version 1.0.
"""
import csv, json, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / 'tools' / 'cache'
URL = 'https://www.statcan.gc.ca/en/subjects/standard/noc/2021/indexV1/noc-2021-v1.0-elements.csv'

CACHE.mkdir(parents=True, exist_ok=True)
src = CACHE / 'noc-elements.csv'
if '--offline' not in sys.argv or not src.exists():
    with urllib.request.urlopen(URL, timeout=90) as r:
        src.write_bytes(r.read())

jobs = {}
with open(src, encoding='utf-8-sig', newline='') as f:
    for row in csv.reader(f):
        if len(row) < 5 or not re.fullmatch(r'\d{5}', row[1].strip()):
            continue
        title, names = jobs.setdefault(row[1].strip(), (row[2].strip(), []))
        if row[3].startswith('Illustrative'):
            name = row[4].strip().replace('|', '/').replace(';', ',')
            if name and name.lower() not in title.lower():
                names.append(name)

assert len(jobs) == 516, f'expected 516 job groups, got {len(jobs)}'
lines = [f'{code}|{title}|{";".join(names)}' for code, (title, names) in sorted(jobs.items())]
out = ROOT / 'js' / 'data-noc.js'
out.write_text('// Made by tools/build_noc.py from Statistics Canada, NOC 2021 Version 1.0. One line per job group: code|title|example job names.\n'
               'const NOCS = `' + '\n'.join(lines).replace('\\', '').replace('`', '’').replace('${', '$ {') + "`.split('\\n').map(l => { const [code, title, ex] = l.split('|'); return { code, title, ex: ex ? ex.split(';') : [] }; });\n"
               "if (typeof module !== 'undefined') module.exports = NOCS;\n", encoding='utf-8', newline='\n')
print(len(jobs), 'job groups,', sum(len(n) for _, n in jobs.values()), 'example names,', out.stat().st_size, 'bytes')
