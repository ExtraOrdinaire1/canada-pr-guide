"""The daily update. Reads official news, draws, scores and waiting times, and watches every rules page.

    python tools/update.py                 read everything and write the files below
    python tools/update.py --dry           show what would change, write nothing
    python tools/update.py --read <address>  a person has read this changed page: remove its warnings. The name of a guide works too, like mb-over

Needs Python 3.9+ and Node.js 18+, no packages. GitHub runs it every morning (.github/workflows/update.yml).

What it changes by itself   js/data-live.js   scores, draws, spaces, LMIA rates and times
                            js/data-waits.js  IRCC waiting times
                            js/data-news.js   news, and which official pages changed
What it never changes       the rules in js/check.js and the guides. If a page changes, the guide shows a warning until a person has read it.

If a source does not answer, or its page looks different, yesterday's numbers stay and the News page names the source.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import sources as S  # noqa: E402
import watch  # noqa: E402

JS = HERE.parent / 'js'
LIVE, NEWS = JS / 'data-live.js', JS / 'data-news.js'
KEEP_DAYS, KEEP_DRAWS, KEEP_ITEMS = 400, 200, 400     # how long rules and draws stay on the News page, and how many at most
HOSTS = re.compile(r'^https://([a-z0-9-]+\.)*(canada\.ca|ontario\.ca|welcomebc\.ca|alberta\.ca|immigratemanitoba\.com|gnb\.ca|liveinnovascotia\.com|gov\.nl\.ca|immigratenwt\.ca|quebec\.ca|saskatchewan\.ca)/')
lines, slots = {}, threading.Lock()                   # at most 3 requests at once to one site
SAVED = os.environ.get('UPDATE_PAGES')                 # to rehearse: a folder with saved pages. UPDATE_TODAY=2027-01-08 sets another day


def day():
    """Today in Toronto, or the day of a rehearsal."""
    return os.environ.get('UPDATE_TODAY') or (datetime.now(timezone.utc) - timedelta(hours=5)).date().isoformat()


def get(url):
    """The bytes of a page, or None. curl handles compression and slow sites the same way on every computer."""
    copy = Path(SAVED) / hashlib.sha1(url.encode()).hexdigest()[:16] if SAVED else None
    if copy and copy.exists():
        return copy.read_bytes() or None
    body = ready[url] if url in ready else fetch(url)
    if copy:
        copy.parent.mkdir(parents=True, exist_ok=True)
        copy.write_bytes(body or b'')
    return body


ready = {}                                             # pages already here, None for a page that does not exist


def warm(urls):
    """Fetches many pages at once: 3 connections for each site, 6 for canada.ca, as one browser would. fetch() tries again what fails."""
    sites = {}
    if SAVED:
        return
    for u in dict.fromkeys(urls):
        sites.setdefault(urlparse(u).netloc, []).append(u)
    wide = lambda site: 6 if site == 'www.canada.ca' else 3
    lots = [l[k::wide(site)] for site, l in sites.items() for k in range(wide(site)) if l[k::wide(site)]]
    with tempfile.TemporaryDirectory() as tmp:
        def run(job):
            n, lot = job
            out = [Path(tmp) / f'{n}-{i}' for i in range(len(lot))]
            p = subprocess.run(['curl', '-sSL', '--compressed', '-m', '12', '-w', '%{http_code}\\n', '-K', '-'], input='\n'.join(f'url = "{u}"\noutput = "{f.as_posix()}"' for u, f in zip(lot, out)).encode(), capture_output=True)
            for u, f, code in zip(lot, out, p.stdout.decode().split()):
                if code == '200' and f.exists() and f.stat().st_size:
                    ready[u] = f.read_bytes()
                elif code in ('404', '410'):
                    ready[u] = None
        with ThreadPoolExecutor(len(lots) or 1) as ex:
            list(ex.map(run, enumerate(lots)))


def fetch(url):
    host = urlparse(url).netloc
    with slots:
        gate = lines.setdefault(host, threading.Semaphore(3))
    for k in range(3):
        with gate:
            p = subprocess.run(['curl', '-sSL', '--compressed', '-m', '40', '-w', '\n%{http_code}', url], capture_output=True)
        body, _, code = p.stdout.rpartition(b'\n')
        if code == b'200' and body:
            return body
        if code in (b'404', b'410'):
            return None
        time.sleep(1.5 * (k + 1))
    return None


def load(path, empty):
    """The data inside one of our own files: everything between the first '= ' and the last ';'."""
    if not path.exists():
        return empty
    text = path.read_text(encoding='utf-8')
    return json.loads(text[text.index(' = ') + 3:text.rindex(';\nif (typeof module')])


def save(path, name, note, data, keys):
    """One line for each entry of the long lists, so that a change is easy to see in the history."""
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    parts = []
    for k, v in data.items():
        if k in keys and isinstance(v, list):
            parts.append(f'{dump(k)}:[\n' + ',\n'.join(dump(x) for x in v) + '\n]')
        elif k in keys:
            parts.append(f'{dump(k)}:{{\n' + ',\n'.join(f'{dump(a)}:{dump(b)}' for a, b in v.items()) + '\n}')
        else:
            parts.append(f'{dump(k)}:{dump(v)}')
    path.write_text(f'// Made by tools/update.py. Do not edit by hand. {note}\nconst {name} = {{\n' + ',\n'.join(parts) + f'\n}};\nif (typeof module !== \'undefined\') module.exports = {name};\n', encoding='utf-8', newline='\n')


def newest(live):
    """A date or number that may only grow. If it goes back, the page we got is an old copy."""
    k, v = next(iter(live.items()))
    return {'ee': lambda: v['rounds'][0][1], 'ab': lambda: v['up'], 'mb': lambda: v['draws'][0]['d'], 'bc': lambda: max(x['d'] for x in v.values()), 'on': lambda: max([x['d'] for x in v['draws']] + ['']), 'nt': lambda: v['draws'][0]['d'], 'city': lambda: v['from'],
            'nb': lambda: v['rounds'][0]['d'], 'ns': lambda: max(v), 'qc': lambda: v['rounds'][0][0], 'sk': lambda: v['quarter'], 'waits': lambda: v}.get(k, lambda: '')()


def with_older(old, data, today):
    """A province may start an empty list every January. Rounds we already have from the last 400 days stay."""
    k, since = next(iter(data)), S.back(today, 400)
    a, b = old.get(k), data[k]
    if not a:
        return data
    lists = {'ab': ('draws', lambda x: (x['d'], x['g'], x.get('part', '')), 120), 'on': ('draws', lambda x: (x['d'], x['g']), 40), 'mb': ('draws', lambda x: x['no'], 30), 'nt': ('draws', lambda x: x['d'], 12), 'nb': ('rounds', lambda x: (x['d'], x['g']), 24), 'qc': ('rounds', lambda x: x[0], 14)}
    if k in lists:
        name, key, most = lists[k]
        day, seen = (lambda x: x[0]) if k == 'qc' else (lambda x: x['d']), {key(x) for x in b[name]}
        b[name] = sorted(b[name] + [x for x in a[name] if key(x) not in seen and day(x) >= since], key=day, reverse=True)[:most]
    if k == 'bc':
        b.update({g: e for g, e in a.items() if g not in b and e['d'] >= since})
    return data


def undated(old, live, today):
    """News that the official page gives without a date: the day it was first seen, or the day of the page."""
    out, a, b = [], old.get('sk', {}), live.get('sk', {})
    new = sorted({w['d'] for w in b.get('windows', []) if w['d'] >= today} - {w['d'] for w in a.get('windows', [])}) if 'windows' in a else []
    if new:
        out.append(S.item(f'sk-window-{new[0]}', today, 'SK', 'rule', f'Saskatchewan posted intake windows for food, hotel, retail and trucking employers: {S.group(map(S.human, new))}.', S.SINP + 'sinp-processing-statistics', ['sk-offer', 'sk-work']))
    for k, d, name, u in (('ab', live.get('ab', {}).get('up', today), 'Alberta', S.ABP), ('sk', today, 'Saskatchewan', S.SINP + 'sinp-processing-statistics')):
        was, now = ((x.get(k, {}).get('spaces') or {}) for x in (old, live))
        was, now = (x.get('all', x) for x in (was, now))
        if was.get('year') and now.get('year', 0) > was['year']:
            out.append(S.item(f'{k}-spaces-{now["year"]}', d, k.upper(), 'space', f'{name} posted its nomination spaces for {now["year"]}: {now["total"]:,}.', u))
    return out


def read_source(src, today):
    """(items, live, problem) for one source."""
    sid, _, _, _, urls, reader = src
    raw = []
    for u in urls(today):
        b = get(u.lstrip('?'))
        if b is None and not u.startswith('?'):
            return [], {}, 'did not answer', raw
        raw.append(b.decode('utf-8', 'replace') if b else '')
    if not any(raw):
        return [], {}, 'did not answer', raw
    try:
        items, live = reader(raw, today)
        for x in items:
            S.need(HOSTS.match(x['u']) and re.fullmatch(r'20\d\d-\d\d-\d\d', x['d']) and x['x'], 'a news item has no official link')
        return [x for x in items if x['d'] <= today], live, '', raw
    except Exception as e:                            # a changed page must never stop the other sources
        return [], {}, f'could not be read: {e}'[:160], raw


def main(args):
    sys.stdout.reconfigure(encoding='utf-8') if hasattr(sys.stdout, 'reconfigure') else None
    today, start = day(), time.time()
    old, news = load(LIVE, {}), load(NEWS, {'run': '', 'read': {}, 'changed': {}, 'sources': {}, 'items': []})

    if args[:1] == ['--read']:
        names = args[1:]
        pages = watch.wanted()
        known = {i for p in pages for i in [p['url'], *p['ids']]}
        if not names or not set(names) <= known:
            sys.exit('Write addresses or names of guides after --read. Now waiting:' + (''.join(f'\n  {u} ({", ".join(v[1])})' for u, v in news.get('pages', {}).items()) or ' none'))
        news['read'].update({n: today for n in names})
        save(NEWS, 'NEWS', NOTE_NEWS, news, LONG)
        watch.forget({p['url'] for p in pages if {p['url'], *p['ids']} & set(names)})
        print(f'Noted: read on {today}. The next update removes the warning.')
        return 0

    pages = watch.last_read(watch.wanted(), news)
    warm([p['url'] for p in pages] + [u.lstrip('?') for s in S.SOURCES for u in s[4](today)])
    with ThreadPoolExecutor(24) as ex:
        jobs = {s[0]: ex.submit(read_source, s, today) for s in S.SOURCES}
        raw = dict(zip([p['url'] for p in pages], ex.map(lambda p: get(p['url']), pages)))
        got = {k: j.result() for k, j in jobs.items()}

    live, items, status, notes = dict(old), {x['i']: x for x in news['items']}, {}, []
    for sid, name, where, show, _, _ in S.SOURCES:
        new, data, problem, texts = got[sid]
        was = news['sources'].get(sid, {})
        if not problem and data and next(iter(data)) in old and newest(data) < newest({next(iter(data)): old[next(iter(data))]}):
            problem = 'sent an older copy than we have'
        if problem:
            status[sid] = {'name': name, 'k': where, 'u': show, 'ok': was.get('ok', ''), 'bad': was.get('bad') or today}
            notes.append(f'{name} {problem}')
            continue
        status[sid] = {'name': name, 'k': where, 'u': show, 'ok': today}
        if sid == 'waits':
            if data['waits'] != old.get('waits') and '--dry' not in args:
                import build_help
                build_help.waits(*texts)
        for k, v in (with_older(old, data, today) if data else {}).items():
            live[k] = v
        for x in new:
            items[x['i']] = x

    for x in undated(old, live, today):
        items.setdefault(x['i'], x)

    state, changed, report = watch.compare(pages, watch.load(), raw, today)
    for p in pages:
        c = state[p['url']].get('changed')
        if c == today:
            guides = [i for i in p['ids'] if not OWN.match(i)]
            key = 'page-' + re.sub(r'\W+', '-', urlparse(p['url']).path)[-60:].strip('-') + '-' + c
            items[key] = {'i': key, 'd': c, 'k': 'CA', 't': 'page', 'x': '', 'u': p['url'], 'g': guides, **({'h': [i for i in p['ids'] if OWN.match(i)]} if len(guides) < len(p['ids']) else {})}
    keep = lambda x: x['d'] >= S.back(today, KEEP_DRAWS if x['t'] == 'draw' else KEEP_DAYS)
    items = sorted((x for x in items.values() if keep(x)), key=lambda x: (x['d'], x['i']), reverse=True)[:KEEP_ITEMS]

    before = {x['i'] for x in news['items']}
    added = [x for x in items if x['i'] not in before]
    moved = [k for k in live if live[k] != old.get(k)]
    print(f'{today}: {len(added)} new items, numbers changed: {", ".join(moved) or "none"}, pages changed since read: {len(report)}, sources without an answer: {len(notes)}. {time.time() - start:.0f} seconds.')
    for x in added[:40]:
        print(f'  {x["d"]} {x["k"]} {x["t"]}: {x["x"] or "page changed: " + x["u"]}')
    for n in notes:
        print(f'  Note: {n}')
    for u, ids, what, _ in report:
        print(f'  Read: {u} {what} ({", ".join(ids)})')
    if '--dry' in args:
        return 0
    if len(notes) > len(S.SOURCES) / 2:
        sys.exit('More than half of the sources did not answer, so nothing was written.')
    moved_pages = {p['url']: [state[p['url']]['changed'], p['ids']] for p in pages if state[p['url']].get('changed')}
    live = {'checked': today, **{k: v for k, v in live.items() if k != 'checked'}}
    save(LIVE, 'LIVE', 'Numbers from official pages, used by the scores and rules.', live, ())
    save(NEWS, 'NEWS', NOTE_NEWS, {'run': today, 'watched': len(pages), 'read': news['read'], 'changed': dict(sorted(changed.items())), 'pages': moved_pages, 'sources': status, 'items': items}, LONG)
    watch.save(state, report, today)
    (HERE / 'state' / 'summary.txt').write_text(f'Daily update {today}: {len(added)} news, {len(moved)} numbers, {len(moved_pages)} pages to read\n', encoding='utf-8', newline='\n')
    return 0


OWN = re.compile(r'(help|site)-')                       # names of our own pages, not of a guide
LONG = ('items', 'sources', 'changed', 'pages')
NOTE_NEWS = 'items: i key, d day, k place, t kind, x words, u official page, g guides, h other pages. pages: official pages that changed after a person read them. changed: the same, by guide.'
if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
