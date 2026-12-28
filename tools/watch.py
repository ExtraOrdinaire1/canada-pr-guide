"""Notices when an official rules page changes after a person last read it.

A script must not rewrite immigration rules by itself, because a wrong sentence can cost someone their status.
So it does the part a script can do well: it compares each page, sentence by sentence, with the day it was read.
When something changed, the site puts a warning on every guide that uses the page, until a person has read it.

tools/state/pages.json   the fingerprint of every page on the day it was read (no page text is kept)
tools/state/changes.md   which pages changed, and the first new sentences, for the person who reads them
"""
import hashlib
import json
import re
import subprocess
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

from sources import DATE, Page

HERE = Path(__file__).resolve().parent
STATE, REPORT = HERE / 'state' / 'pages.json', HERE / 'state' / 'changes.md'
STAMP = re.compile(r'last (?:updated|modified|reviewed|update)|date modified|^updated:|^published:|screen reader|cookie|^share|feedback|did you find what you were looking for', re.I)

ONLY_DATE = re.compile(r'\W*(?:20\d\d-\d\d-\d\d|' + DATE + r')\W*')          # the day a page was changed, alone on its line


def wanted():
    """Every page to watch: [{url, ids, read}]. The list comes from the same data as the site."""
    p = subprocess.run(['node', str(HERE / 'watch_list.mjs')], capture_output=True, timeout=60)
    if p.returncode:
        raise RuntimeError(p.stderr.decode('utf-8', 'replace')[-400:])
    return json.loads(p.stdout.decode('utf-8'))


def last_read(pages, news):
    """A page counts as read on the latest day given for it, or for any guide that uses it."""
    for p in pages:
        p['read'] = max([p['read']] + [news.get('read', {}).get(i, '') for i in [p['url'], *p['ids']]])
    return pages


def sentences(raw, drop=''):
    """{fingerprint: sentence}. Dates of the page itself are left out, because they change without a new rule."""
    if raw[:5] == b'%PDF-':
        h = hashlib.sha1(raw).hexdigest()[:8]
        return {h: 'The PDF file was replaced.'}
    out = {}
    for line in Page(raw.decode('utf-8', 'replace')).lines:
        if ONLY_DATE.fullmatch(line) or (len(line) < 120 and STAMP.search(line)) or (drop and re.search(drop, line, re.I)):
            continue
        for x in re.split(r'(?<=[.!?;:])\s+', line):
            plain = re.sub(r'[^a-z0-9$%àâçéèêëîïôûùüÿœ]+', ' ', x.lower()).strip()
            if len(plain) > 2 and not STAMP.search(x):
                out[hashlib.sha1(plain.encode('utf-8')).hexdigest()[:8]] = x
    return out


def load():
    return json.loads(STATE.read_text(encoding='utf-8')) if STATE.exists() else {}


def compare(pages, state, raw, today):
    """pages: from wanted(). raw: {url: bytes or None}. Returns (state, flags, report).

    flags: {guide or Help page: [day the page changed, address]}, only where the change is newer than the last reading.
    """
    now = {p['url']: sentences(raw[p['url']], p.get('drop', '')) if raw.get(p['url']) else None for p in pages}
    # A new menu or notice shows up on many pages of one site at once. It says nothing about one program.
    fresh, lost, size = Counter(), Counter(), Counter()
    for u, cur in now.items():
        base = state.get(u, {}).get('base')
        if cur and base:
            host = urlparse(u).netloc
            size[host] += 1
            fresh.update((host, h) for h in cur.keys() - set(base))
            lost.update((host, h) for h in set(base) - cur.keys())
    common = lambda c, host, h: c[(host, h)] >= max(4, size[host] * .3)
    out, flags, report = {}, {}, []
    for p in pages:
        u, cur, old = p['url'], now[p['url']], dict(state.get(p['url'], {}))
        host = urlparse(u).netloc
        if not cur or len(cur) < 1:
            out[u] = old = odd(old, today)                          # no answer today
            if old['odd'] >= 3:
                report.append((u, p['ids'], f"has not answered for {old['odd']} days in a row", []))
            if old.get('changed'):
                flag(flags, p, old['changed'])
            continue
        if not old.get('base') or (old.get('changed') and p['read'] >= old['changed']):
            out[u] = {'base': sorted(cur), 'since': today}          # first visit, or a person has read the new version
            continue
        base = set(old['base'])
        new = [h for h in cur if h not in base and not common(fresh, host, h)]
        gone = [h for h in base if h not in cur and not common(lost, host, h)]
        same = len(base & cur.keys()) / len(base)
        if not new and not gone:
            out[u] = {k: old[k] for k in ('base', 'since')}         # unchanged, or changed back
            continue
        if same < .3 and (old.get('odd', 0) < 2 or old.get('on') == today) and len(base) > 1:
            out[u] = odd(old, today)                                # looks like another page: often a short outage, so wait 2 days
            if old.get('changed'):
                flag(flags, p, old['changed'])
            continue
        out[u] = {'base': old['base'], 'since': old['since'], 'changed': old.get('changed') or today, 'new': len(new), 'gone': len(gone)}
        flag(flags, p, out[u]['changed'])
        report.append((u, p['ids'], f"changed, first seen on {out[u]['changed']}: {len(new)} new and {len(gone)} removed sentences", [cur[h] for h in new][:6]))
    return out, flags, report


def odd(old, today):
    """One more day without a usable page. Several runs on one day count once."""
    return old if old.get('on') == today else {**old, 'odd': old.get('odd', 0) + 1, 'on': today}


def flag(flags, p, day):
    for i in p['ids']:
        if i not in flags or day > flags[i][0]:
            flags[i] = [day, p['url']]


def write(state):
    STATE.parent.mkdir(exist_ok=True)
    rows = [f'{json.dumps(u, ensure_ascii=False)}:{json.dumps(state[u], separators=(",", ":"))}' for u in sorted(state)]
    STATE.write_text('{\n' + ',\n'.join(rows) + '\n}\n', encoding='utf-8', newline='\n')


def forget(urls):
    """A person has read these pages: the next run takes what they say then as the version that was read."""
    write({u: v for u, v in load().items() if u not in urls})


def save(state, report, today):
    write(state)
    text = ['# Rule pages to read', '', 'Made by `tools/update.py`. Read each page, correct the guide if a rule changed, then run `python tools/update.py --read <address>`. A name in brackets works too, and stands for all pages of that guide.', '']
    if not report:
        text.append('Nothing to read. No official page changed since a person last read it.')
    for u, ids, what, words in report:
        text += [f'- [{", ".join(ids)}] {u} {what}'] + [f'  - {re.sub(r"[<>`*_]", "", x)[:200]}' for x in words]
    REPORT.write_text('\n'.join(text) + '\n', encoding='utf-8', newline='\n')
