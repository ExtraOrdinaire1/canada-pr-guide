"""The weekly reading. No program changes a rule here: a person, or Claude for a person, reads what changed and drafts the correction.
The draft stays in its own folder on this computer. Nothing reaches the website before the owner has approved it.

    python tools/weekly.py start              make or refresh the draft folder, then list what has to be read
    python tools/weekly.py read <address>     this changed page was read, and the draft is right about it ("news" for the list of news)
    python tools/weekly.py check              build the draft and run every test
    python tools/weekly.py publish            only after the owner said yes: test again, put the draft on the website, remove the warnings
    python tools/weekly.py live               after publish: wait until the website shows it
    python tools/weekly.py discard            only if the owner asks: throw the draft away

tools/cache/draft       the draft: a second working copy of this repository, on the branch draft-corrections
tools/cache/pages       the text of every rules page on the day it was last read, to show old and new sentences side by side
tools/cache/week.json   what is on the list, and what was read
"""
import difflib
import getpass
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import sources as S  # noqa: E402
import update as U  # noqa: E402
import watch  # noqa: E402

ROOT, BRANCH = HERE.parent, 'draft-corrections'
MADE = ['p', 'sitemap.xml', 'robots.txt', 'CHANGELOG.md']      # made by tools/build_pages.mjs, never part of a draft
ROBOT = ['js/data-live.js', 'js/data-news.js', 'js/data-waits.js', 'tools/state']


def git(*args, at=ROOT, must=True):
    p = subprocess.run(['git', '-C', str(at), *args], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if must and p.returncode:
        sys.exit(f'git {" ".join(args)} failed: {(p.stderr or p.stdout).strip()[-600:]}')
    return p.stdout.strip() if not p.returncode else ''


MAIN = Path(git('rev-parse', '--path-format=absolute', '--git-common-dir', must=False) or ROOT / '.git').parent      # the folder the owner works in
CACHE = MAIN / 'tools' / 'cache'
DRAFT, COPIES, WEEK = CACHE / 'draft', CACHE / 'pages', CACHE / 'week.json'


def week():
    return json.loads(WEEK.read_text(encoding='utf-8')) if WEEK.exists() else {'date': '', 'news': '', 'open': {}, 'read': {}}


def keep(w):
    CACHE.mkdir(parents=True, exist_ok=True)
    WEEK.write_text(json.dumps(w, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')


def mark(raw, drop=''):
    """One short code for everything a page says, to notice if it changes again before the draft is approved."""
    return hashlib.sha1(''.join(sorted(watch.sentences(raw, drop))).encode()).hexdigest()[:16]


def text_of(raw):
    """The lines of a page or PDF that can carry a rule. Dates of the page itself are left out."""
    if raw[:5] == b'%PDF-':
        tool = shutil.which('pdftotext') or next((str(x) for x in [Path(shutil.which('git') or '.').parent / 'pdftotext.exe'] if x.exists()), None)
        out = subprocess.run([tool, '-layout', '-', '-'], input=raw, capture_output=True).stdout.decode('utf-8', 'replace') if tool else ''
        return [re.sub(r'\s+', ' ', x).strip() for x in out.splitlines() if x.strip()]
    return [x for x in watch.Page(raw.decode('utf-8', 'replace')).lines if not watch.ONLY_DATE.fullmatch(x) and not (len(x) < 120 and watch.STAMP.search(x))]


def compare_text(old, new, most=60):
    """Only what differs: '-' the page no longer says this, '+' it says this now."""
    out = [f'{x[0]} {x[1:401]}' for x in difflib.unified_diff(old, new, lineterm='', n=0) if x[:1] in '+-' and x[:3] not in ('+++', '---')]
    return out[:most] + ([f'({len(out) - most} more lines)'] if len(out) > most else [])


def start():
    git('fetch', '-q', 'origin', 'main')
    git('worktree', 'prune')
    if not (DRAFT / '.git').exists():
        known = git('rev-parse', '-q', '--verify', f'refs/heads/{BRANCH}', must=False)
        git('worktree', 'add', '-q', *([str(DRAFT), BRANCH] if known else ['-b', BRANCH, str(DRAFT), 'origin/main']), at=MAIN)
    ahead = git('log', '--format=%ad %s', '--date=short', 'origin/main..HEAD', at=DRAFT)
    loose = git('status', '--porcelain', at=DRAFT)
    print(f'Draft folder: {DRAFT.as_posix()}')
    if loose:
        print('It holds changes that were never saved. Look at them first; nothing was refreshed:\n' + loose)
    elif ahead:
        print('A draft is still waiting for the owner’s answer. Add to it, do not start a new one:\n  ' + ahead.replace('\n', '\n  '))
        if subprocess.run(['git', '-C', str(DRAFT), 'rebase', '-q', 'origin/main'], capture_output=True).returncode:
            git('rebase', '--abort', at=DRAFT, must=False)
            print('It no longer fits the newest version of the site. Bring it up to date by hand before you go on.')
    else:
        git('reset', '-q', '--hard', 'origin/main', at=DRAFT)
    print(flush=True)
    return subprocess.run([sys.executable, str(DRAFT / 'tools' / 'weekly.py'), 'list'], cwd=DRAFT).returncode


def links():
    """How the last link check on GitHub ended. Its result is public, so this needs no sign-in."""
    repo = re.search(r"repo: 'https://github\.com/([^']+)'", (ROOT / 'js' / 'site.js').read_text(encoding='utf-8'))
    if U.SAVED or not repo:
        return []
    try:
        r = json.loads(subprocess.run(['curl', '-sS', '-m', '15', f'https://api.github.com/repos/{repo[1]}/actions/workflows/links.yml/runs?status=completed&per_page=1'], capture_output=True).stdout)['workflow_runs'][0]
    except (ValueError, KeyError, IndexError):
        return []
    return [f'The link check on GitHub failed on {S.human(r["created_at"][:10])}. "node tools/check_sources.mjs --links" names the dead link. Find its new address on the official site and put it in the draft.'] if r['conclusion'] == 'failure' else []


def listing():
    """What has to be read. Runs in the draft folder, so that it knows the newest version of the site."""
    today, news, w = U.day(), U.load(U.NEWS, {}), week()
    pages, state = watch.last_read(watch.wanted(), news), watch.load()
    U.warm([p['url'] for p in pages])
    with ThreadPoolExecutor(12) as ex:
        raw = dict(zip([p['url'] for p in pages], ex.map(lambda p: U.get(p['url']), pages)))
    after, _, _ = watch.compare(pages, state, raw, today)
    COPIES.mkdir(parents=True, exist_ok=True)
    copy = lambda u: COPIES / (hashlib.sha1(u.encode()).hexdigest()[:16] + '.txt')
    changed = [p for p in pages if raw[p['url']] and (after[p['url']].get('changed') or p['url'] in w['read'])]
    silent = [p for p in pages if after[p['url']].get('odd', 0) >= 3 or not raw[p['url']]]

    print(f'1. RULES PAGES THAT CHANGED: {len(changed)} of {len(pages)}')
    listed = {}
    for p in changed:
        u, cur = p['url'], watch.sentences(raw[p['url']], p.get('drop', ''))
        listed[u] = {'ids': p['ids'], 'day': after[u].get('changed') or w['open'].get(u, {}).get('day') or today, 'mark': mark(raw[u], p.get('drop', ''))}
        done = w['read'].get(u) == listed[u]['mark']
        print(f'\n{u}\n  Used in: {", ".join(p["ids"])}. Change first seen on {listed[u]["day"]}.' + (' Already read for the waiting draft.' if done else ' IT CHANGED AGAIN after it was read for the waiting draft. Read it again:' if u in w['read'] else ''))
        if done:
            continue
        base = set(state.get(u, {}).get('base', []))
        lines = compare_text(copy(u).read_text(encoding='utf-8').split('\n'), text_of(raw[u])) if copy(u).exists() else []
        print('\n'.join(f'  {x}' for x in lines or ['The old text is not on this computer. New sentences:'] + [f'+ {cur[h][:400]}' for h in cur if h not in base][:40]))
    for p in pages:                                             # remember what the unchanged pages say, for a later comparison
        u = p['url']
        if raw[u] and u not in listed and 'odd' not in after[u]:
            copy(u).write_text('\n'.join(text_of(raw[u])), encoding='utf-8', newline='\n')

    since = max(S.back(w['news'], 2) if w['news'] else S.back(today, 9), S.back(today, 60))
    fresh = [x for x in news['items'] if x['t'] in ('rule', 'space') and x['d'] >= since]
    print(f'\n2. NEWS ABOUT RULES AND SPACES since {S.human(since)}: {len(fresh)}')
    for x in fresh:
        print(f'  {x["d"]} {x["k"]}: {x["x"]}\n     {x["u"]}')

    print('\n3. OTHER THINGS TO LOOK AT')
    words = re.search(r"KNOWN = '(20\d\d-\d\d-\d\d)'", (ROOT / 'js' / 'live.js').read_text(encoding='utf-8'))
    ontario = max([d['d'] for d in U.load(U.LIVE, {}).get('on', {}).get('draws', [])] + [''])
    more = [f'Ontario held a round on {S.human(ontario)}. The words in js/check.js still describe {S.human(words[1])} (KNOWN in js/live.js).'] if words and ontario > words[1] else []
    more += [f'{s["name"]} has not answered since {s["bad"]}: {s["u"]}' for s in news['sources'].values() if s.get('bad') and s['bad'] <= S.back(today, 3)]
    more += [f'This rules page did not answer: {p["url"]} ({", ".join(p["ids"])})' for p in silent]
    more += links()
    more += [x for x in subprocess.run(['node', str(HERE / 'check_sources.mjs')], capture_output=True, text=True, encoding='utf-8').stdout.splitlines() if x and 'the official page changed' not in x and not re.match(r'\d+ problems|Known:', x)]
    print('\n'.join(f'  - {x}' for x in more) or '  Nothing.')
    keep({'date': today, 'news': w['news'], 'open': listed, 'read': {u: m for u, m in w['read'].items() if listed.get(u, {}).get('mark') == m}})
    if not changed and not fresh and not more:
        print('\nNothing to read this week.')
    return 0


def read(names):
    w = week()
    for n in names:
        if n == 'news':
            w['news'] = w['date']
        elif n in w['open']:
            w['read'][n] = w['open'][n]['mark']
        else:
            sys.exit(f'{n} is not on this week’s list. On the list: {", ".join(w["open"]) or "no page"}, news')
    keep(w)
    print(f'Read: {len(w["read"])} of {len(w["open"])} changed pages. News read up to {w["news"] or "no day yet"}. The warnings go away when the draft is published.')
    return 0


def tests():
    """Every test, at the same time. Returns the names of those that failed, with their first lines."""
    jobs = [['node', '--test', str(f)] for f in sorted((ROOT / 'tests').glob('*.test.js'))] + [[sys.executable, '-m', 'unittest', 'discover', '-s', 'tests', '-p', '*_test.py']]
    env = {k: v for k, v in os.environ.items() if not k.startswith('UPDATE_')}      # a rehearsal day must not reach the tests
    with ThreadPoolExecutor(len(jobs)) as ex:
        done = list(ex.map(lambda j: subprocess.run(j, cwd=ROOT, env=env, capture_output=True, text=True, encoding='utf-8', errors='replace'), jobs))
    bad = [f'{Path(j[-1]).name}:\n' + '\n'.join([x for x in (p.stdout + p.stderr).splitlines() if re.match(r'✖|\s*AssertionError|FAIL|ERROR', x)][:12]) for j, p in zip(jobs, done) if p.returncode]
    print(f'Tests: {len(jobs) - len(bad)} of {len(jobs)} files pass.')
    return bad


def built():
    p = subprocess.run(['node', 'tools/build_pages.mjs'], cwd=ROOT, capture_output=True, text=True, encoding='utf-8')
    if p.returncode:
        sys.exit('The plain pages could not be made:\n' + p.stderr[-900:])


def check():
    built()
    bad = tests()
    print('\n'.join(bad))
    print('Ten made-up people: ' + subprocess.run(['node', 'tools/golden.mjs'], cwd=ROOT, capture_output=True, text=True, encoding='utf-8').stdout.strip())
    git('checkout', '-q', '--', *MADE)                           # these pages are made again when the draft is published
    git('clean', '-fdq', 'p')
    print('\nIn the draft, not saved yet:\n' + (git('status', '--porcelain') or '  nothing'))
    print('Saved in the draft:\n' + (git('diff', '--stat', 'origin/main', 'HEAD') or '  nothing'))
    return 1 if bad else 0


def private(text):
    """Names, addresses and folders of this computer must never reach a public repository."""
    own = {getpass.getuser(), Path.home().name, git('config', '--global', 'user.name', must=False), git('config', '--global', 'user.email', must=False)}
    return [x for x in own if len(x) > 3 and x.lower() in text.lower()] + re.findall(r'[A-Za-z]:[\\/]+Users[\\/]+\w+', text)


def publish():
    if git('status', '--porcelain'):
        sys.exit('The draft holds changes that are not saved. Look at them, then git add and git commit, and show the owner the full draft again.')
    w = week()
    git('fetch', '-q', 'origin', 'main')
    mine = git('log', '--format=%s', 'origin/main..HEAD')
    touched = [f for f in git('diff', '--name-only', 'origin/main...HEAD').splitlines() if f.startswith(('p/', *ROBOT))]
    if touched:
        sys.exit('These files are made by scripts and must not be in a draft: ' + ', '.join(touched))
    if not mine and not w['read']:
        sys.exit('There is nothing to publish.')
    if private(git('diff', 'origin/main...HEAD') + git('log', '--format=%B', 'origin/main..HEAD')):
        sys.exit('The draft holds a name, an address or a folder of this computer. Nothing was published.')
    drop = {p['url']: p.get('drop', '') for p in watch.wanted()}
    U.warm(list(w['read']))
    again = [u for u, m in w['read'].items() if not U.get(u) or mark(U.get(u), drop.get(u, '')) != m]
    if again:
        sys.exit('These pages changed again, or did not answer, since they were read. Read them again and show the owner the new draft:\n  ' + '\n  '.join(again))
    if subprocess.run(['git', '-C', str(ROOT), 'rebase', '-q', 'origin/main'], capture_output=True).returncode:
        git('rebase', '--abort', must=False)
        sys.exit('The draft no longer fits the newest version of the site. Nothing was published.')

    head, was = git('rev-parse', 'HEAD'), U.load(U.NEWS, {}).get('pages', {})
    undo = lambda why: (git('reset', '-q', '--hard', head), git('clean', '-fdq', 'p'), sys.exit(why + '\nNothing was published. The draft is still there.'))
    silent = [p['url'] for p in watch.wanted() if p['url'] in was and p['url'] not in w['read'] and p['read'] >= was[p['url']][0]]
    if silent:
        sys.exit('The draft gives these pages a new reading day, but they were not marked as read. Use "weekly.py read" for each one that was read:\n  ' + '\n  '.join(silent))
    mine = [u for u in w['read'] if u in {p['url'] for p in watch.wanted()}]      # a correction can replace the address of a page
    if mine and subprocess.run([sys.executable, 'tools/update.py', '--read', *mine], cwd=ROOT).returncode:
        undo('The pages could not be marked as read.')
    if subprocess.run([sys.executable, 'tools/update.py'], cwd=ROOT).returncode:
        undo('The official pages did not answer.')
    built()
    bad = tests()
    if bad:
        undo('A test failed:\n' + '\n'.join(bad))
    git('add', '-A', 'js', 'tests', 'tools/state', *MADE)
    if git('diff', '--cached', '--name-only'):
        git('commit', '-q', '-m', f'Approved corrections: {len(w["read"])} official page{"" if len(w["read"]) == 1 else "s"} read')
    if subprocess.run(['git', '-C', str(ROOT), 'push', '-q', 'origin', 'HEAD:main'], capture_output=True).returncode:
        undo('GitHub did not take it, perhaps because the site was changed a moment ago. Run publish again.')
    print(f'Sent to GitHub: {git("log", "-1", "--format=%h")}. Now run "python tools/weekly.py live".')
    keep({**w, 'open': {}, 'read': {}})
    if git('branch', '--show-current', at=MAIN) == 'main' and not git('status', '--porcelain', at=MAIN):
        git('pull', '-q', '--rebase', 'origin', 'main', at=MAIN, must=False)
    return 0


def live():
    site, start_at = re.search(r"url: '([^']+)'", (ROOT / 'js' / 'site.js').read_text(encoding='utf-8'))[1], time.time()
    want = {f: (ROOT / f).read_bytes() for f in ('js/data-log.js', 'js/data-news.js', 'js/data-guides.js', 'js/check.js')}
    while time.time() - start_at < 90:
        if all(subprocess.run(['curl', '-sS', '-m', '20', f'{site}{f}?t={time.time():.0f}'], capture_output=True).stdout == b for f, b in want.items()):
            print(f'Live on {site}')
            return 0
        time.sleep(10)
    print('The website does not show it yet. GitHub can take a few minutes: run this again.')
    return 1


def discard():
    print('Thrown away:\n' + (git('log', '--format=%h %s', 'origin/main..HEAD') or '  nothing was saved') + '\n' + git('status', '--porcelain'))
    git('reset', '-q', '--hard', 'origin/main')
    git('clean', '-fdq', 'p', 'js', 'tests')
    keep({**week(), 'read': {}})
    return 0


def main(args):
    sys.stdout.reconfigure(encoding='utf-8')
    what, rest = (args or [''])[0], args[1:]
    if what == 'start':
        return start()
    if what == 'read' and rest:
        return read(rest)
    steps = {'list': listing, 'check': check, 'publish': publish, 'live': live, 'discard': discard}
    if what in steps:
        if ROOT != DRAFT:                                        # these work only on the draft, never on the owner's own folder
            if not (DRAFT / 'tools' / 'weekly.py').exists():
                sys.exit('There is no draft yet. Run "python tools/weekly.py start" first.')
            return subprocess.run([sys.executable, str(DRAFT / 'tools' / 'weekly.py'), what], cwd=DRAFT).returncode
        return steps[what]()
    print(__doc__)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
