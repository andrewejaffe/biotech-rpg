"""Anonymous play counters and the private /stats page.

The game posts small events to /api/event (a career started, a promotion, how a career ended, a puzzle attempt).
Only daily totals are stored: no IP addresses, no cookies, nothing that identifies a player. Every field is checked
against the game's own lists (classes, difficulties, puzzle ids), so the table can only ever hold a small, fixed set
of counters however much anyone posts.

/stats shows the totals. It is protected with HTTP basic auth: any user name, and the password in the STATS_PASSWORD
environment variable. Without STATS_PASSWORD the page does not exist (404). The database lives at STATS_DB, by
default data/stats.sqlite3 next to this file.
"""
import datetime
import hmac
import json
import os
import sqlite3
from collections import defaultdict

import yaml
from flask import Blueprint, Response, abort, render_template, request

ROOT = os.path.dirname(os.path.abspath(__file__))
bp = Blueprint('stats', __name__)


def _load_game():
    with open(os.path.join(ROOT, 'content', 'game.yaml'), encoding='utf-8') as f:
        game = yaml.safe_load(f)
    with open(os.path.join(ROOT, 'content', 'puzzles.json'), encoding='utf-8') as f:
        puzzles = json.load(f)
    return game, puzzles


GAME, PUZZLES = _load_game()
CLASSES = {k: v['name'] for k, v in GAME['backgrounds'].items()}
DIFFICULTIES = {k: v['label'] for k, v in GAME['difficulties'].items() if not v.get('hidden')}
PUZZLE_TITLES = {p['id']: p['title'] for p in PUZZLES}
RUNGS = len(next(iter(GAME['ladders'].values())))
ENDINGS = {'win': 'Reached CEO', 'retire': 'Retired', 'burnout': 'Burned out', 'integrity': 'Integrity scandals'}

# Each event type and the fields it carries, with the values each field may take.
FIELDS = {
    'cls': set(CLASSES),
    'difficulty': set(DIFFICULTIES),
    'rank': {str(i) for i in range(RUNGS)},
    'ending': set(ENDINGS),
    'puzzle': set(PUZZLE_TITLES),
    'result': {'win', 'lose'},
}
EVENTS = {
    'visit': [],
    'career_start': ['cls', 'difficulty'],
    'promotion': ['cls', 'rank'],
    'career_end': ['cls', 'difficulty', 'ending', 'rank'],
    'puzzle_start': ['puzzle'],
    'puzzle_end': ['puzzle', 'result'],
    'pivot': ['cls'],
}


def _db():
    path = os.environ.get('STATS_DB') or os.path.join(ROOT, 'data', 'stats.sqlite3')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    con = sqlite3.connect(path, timeout=5)
    con.execute('CREATE TABLE IF NOT EXISTS counts (day TEXT, key TEXT, n INTEGER, PRIMARY KEY (day, key))')
    return con


def _key(payload):
    """The counter key for a valid event (e.g. 'career_end|data|standard|win|7'), or None."""
    if not isinstance(payload, dict) or payload.get('type') not in EVENTS:
        return None
    parts = [payload['type']]
    for field in EVENTS[payload['type']]:
        value = str(payload.get(field, ''))
        if value not in FIELDS[field]:
            return None
        parts.append(value)
    return '|'.join(parts)


@bp.route('/api/event', methods=['POST'])
def event():
    if (request.content_length or 0) > 1000:
        abort(413)
    key = _key(request.get_json(force=True, silent=True))
    if not key:
        abort(400)
    day = datetime.date.today().isoformat()
    con = _db()
    with con:
        # Two statements rather than an upsert, which needs a newer SQLite than some servers ship.
        con.execute('INSERT OR IGNORE INTO counts VALUES (?, ?, 0)', (day, key))
        con.execute('UPDATE counts SET n = n + 1 WHERE day = ? AND key = ?', (day, key))
    con.close()
    return '', 204


def _authorized():
    password = os.environ.get('STATS_PASSWORD')
    if not password:
        abort(404)
    auth = request.authorization
    return bool(auth and auth.password and hmac.compare_digest(auth.password.encode(), password.encode()))


def _rate(part, whole):
    return f'{round(100 * part / whole)}%' if whole else '-'


@bp.route('/stats')
def stats_page():
    if not _authorized():
        return Response('Sign in to see the stats.', 401, {'WWW-Authenticate': 'Basic realm="Biotech RPG stats"'})
    con = _db()
    rows = con.execute('SELECT day, key, n FROM counts').fetchall()
    con.close()

    today = datetime.date.today()
    windows = {'Today': 0, '7 days': 6, '30 days': 29, 'All time': None}
    totals = {w: defaultdict(int) for w in windows}  # window -> event type -> count
    by_key = defaultdict(int)  # all-time count per full key
    daily = defaultdict(lambda: defaultdict(int))  # day -> event type -> count
    for day, key, n in rows:
        kind = key.split('|')[0]
        age = (today - datetime.date.fromisoformat(day)).days
        for w, span in windows.items():
            if span is None or age <= span:
                totals[w][kind] += n
        by_key[key] += n
        daily[day][kind] += n

    def count(kind, **match):
        """All-time total of one event type, filtered on some of its fields."""
        fields = EVENTS[kind]
        total = 0
        for key, n in by_key.items():
            parts = key.split('|')
            if parts[0] == kind and all(parts[1 + fields.index(f)] == v for f, v in match.items()):
                total += n
        return total

    summary = [
        (label, [totals[w][kind] for w in windows])
        for label, kind in [('Visits (page loads)', 'visit'), ('Careers started', 'career_start'),
                            ('Promotions', 'promotion'), ('Careers finished', 'career_end'),
                            ('Puzzle attempts', 'puzzle_start'), ('Puzzles finished', 'puzzle_end'),
                            ('Career changes', 'pivot')]
    ]
    classes = []
    for cls, name in CLASSES.items():
        started, finished = count('career_start', cls=cls), count('career_end', cls=cls)
        ceo = count('career_end', cls=cls, ending='win')
        classes.append((name, started, finished, ceo, _rate(ceo, finished)))
    difficulties = []
    for d, label in DIFFICULTIES.items():
        started, finished = count('career_start', difficulty=d), count('career_end', difficulty=d)
        ceo = count('career_end', difficulty=d, ending='win')
        difficulties.append((label, started, finished, ceo, _rate(ceo, finished)))
    endings = [(label, count('career_end', ending=e)) for e, label in ENDINGS.items()]
    rungs = [(r, count('promotion', rank=str(r)), count('career_end', rank=str(r))) for r in range(1, RUNGS)]
    puzzles = []
    for pid, title in PUZZLE_TITLES.items():
        tries, wins = count('puzzle_start', puzzle=pid), count('puzzle_end', puzzle=pid, result='win')
        puzzles.append((title, tries, wins, _rate(wins, tries)))

    days = [(today - datetime.timedelta(days=i)).isoformat() for i in range(29, -1, -1)]
    peak = max([daily[d]['visit'] for d in days] + [1])
    activity = [(d[5:], daily[d]['visit'], daily[d]['career_start'], '#' * round(30 * daily[d]['visit'] / peak))
                for d in days]

    return render_template('stats.html', windows=list(windows), summary=summary, classes=classes,
                           difficulties=difficulties, endings=endings, rungs=rungs, puzzles=puzzles,
                           activity=activity, generated=datetime.datetime.now().strftime('%Y-%m-%d %H:%M'))
