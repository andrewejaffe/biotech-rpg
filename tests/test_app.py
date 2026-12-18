"""App and content-pipeline tests (run with: pytest)."""
import ast
import glob
import json
import os
import re
import shutil

import pytest

import content_build

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def test_content_builds():
    assert content_build.build() > 250


def test_every_python_file_parses_on_python_39():
    # The production server runs Python 3.9; newer syntax would take the site down.
    for path in glob.glob(os.path.join(ROOT, '*.py')) + glob.glob(os.path.join(ROOT, 'tests', '*.py')):
        ast.parse(open(path, encoding='utf-8').read(), filename=path, feature_version=(3, 9))


def test_content_mistakes_are_reported_with_file_and_event(tmp_path, monkeypatch):
    shutil.copytree(os.path.join(ROOT, 'content'), tmp_path / 'content')
    monkeypatch.setattr(content_build, 'CONTENT', str(tmp_path / 'content'))
    monkeypatch.setattr(content_build, 'ROOT', str(tmp_path))
    monkeypatch.setattr(content_build, 'OUT', str(tmp_path / 'out.js'))
    path = tmp_path / 'content' / 'events' / 'workplace.yaml'
    text = path.read_text(encoding='utf-8')
    path.write_text(re.sub(r'check: \{skill: network', 'check: {skill: netwrok', text, count=1), encoding='utf-8')
    with pytest.raises(content_build.ContentError) as err:
        content_build.build()
    assert 'content/events/workplace.yaml' in str(err.value)
    assert 'check skill must be one of' in str(err.value)


def test_puzzle_goal_mistakes_are_reported(tmp_path, monkeypatch):
    shutil.copytree(os.path.join(ROOT, 'content'), tmp_path / 'content')
    monkeypatch.setattr(content_build, 'CONTENT', str(tmp_path / 'content'))
    monkeypatch.setattr(content_build, 'ROOT', str(tmp_path))
    monkeypatch.setattr(content_build, 'OUT', str(tmp_path / 'out.js'))
    path = tmp_path / 'content' / 'puzzles.json'
    puzzles = json.loads(path.read_text(encoding='utf-8'))
    puzzles[0]['goal'] = {'stage': 4, 'minRunwy': 10, 'skill': {'leadersip': 8}}
    path.write_text(json.dumps(puzzles), encoding='utf-8')
    with pytest.raises(content_build.ContentError) as err:
        content_build.build()
    assert 'unknown goal "minRunwy"' in str(err.value)
    assert 'unknown skill "leadersip"' in str(err.value)


@pytest.fixture()
def client():
    from app import app
    app.config['TESTING'] = True
    return app.test_client()


def test_health(client):
    res = client.get('/healthz')
    assert res.status_code == 200
    assert res.get_json() == {'status': 'ok'}


def test_page_and_versioned_assets(client):
    res = client.get('/')
    assert res.status_code == 200
    html = res.get_data(as_text=True)
    urls = re.findall(r'(?:src|href)="(/static/[^"]+\?v=\d+)"', html)
    names = [u.split('?')[0] for u in urls]
    for needed in ('/static/gen/content.js', '/static/js/content.js', '/static/js/engine.js', '/static/js/ui.js'):
        assert needed in names, f'{needed} missing from the page'
    for url in urls:
        asset = client.get(url)
        assert asset.status_code == 200, url
        assert 'max-age=31536000' in asset.headers.get('Cache-Control', ''), url


@pytest.fixture()
def stats_client(tmp_path, monkeypatch):
    monkeypatch.setenv('STATS_DB', str(tmp_path / 'stats.sqlite3'))
    monkeypatch.setenv('STATS_PASSWORD', 'letmein')
    from app import app
    app.config['TESTING'] = True
    return app.test_client()


def test_events_are_counted_and_shown_on_the_stats_page(stats_client):
    events = [
        {'type': 'visit'},
        {'type': 'career_start', 'cls': 'data', 'difficulty': 'standard'},
        {'type': 'promotion', 'cls': 'data', 'rank': 1},
        {'type': 'career_end', 'cls': 'data', 'difficulty': 'standard', 'ending': 'win', 'rank': 7},
        {'type': 'puzzle_start', 'puzzle': 'sa02'},
        {'type': 'puzzle_end', 'puzzle': 'sa02', 'result': 'win'},
    ]
    for e in events:
        assert stats_client.post('/api/event', json=e).status_code == 204
    res = stats_client.get('/stats', auth=('me', 'letmein'))
    assert res.status_code == 200
    html = res.get_data(as_text=True)
    assert 'Data Scientist' in html and '100%' in html  # one finished data career, and it reached CEO
    assert 'Ten Points Short' in html


def test_events_outside_the_game_vocabulary_are_rejected(stats_client):
    for bad in [{'type': 'visit2'}, {'type': 'career_start', 'cls': 'wizard', 'difficulty': 'standard'},
                {'type': 'career_start', 'cls': 'data'}, {'type': 'promotion', 'cls': 'data', 'rank': 99}, 'nonsense']:
        assert stats_client.post('/api/event', json=bad).status_code == 400
    assert stats_client.post('/api/event', data='x' * 2000, content_type='application/json').status_code == 413


def test_stats_page_needs_the_password(stats_client, monkeypatch):
    assert stats_client.get('/stats').status_code == 401
    assert stats_client.get('/stats', auth=('me', 'wrong')).status_code == 401
    monkeypatch.delenv('STATS_PASSWORD')
    assert stats_client.get('/stats', auth=('me', 'letmein')).status_code == 404  # no password set: no page


def test_flask_page_reports_stats(client):
    assert 'data-stats="/api/event"' in client.get('/').get_data(as_text=True)


def test_static_build_is_self_contained(tmp_path):
    import build_static
    out = tmp_path / 'site'
    build_static.main(['--out', str(out), '--zip'])
    html = (out / 'index.html').read_text(encoding='utf-8')
    assert 'data-stats' not in html  # no server, so no stats
    refs = re.findall(r'(?:src|href)="([^"]+)"', html)
    assert refs and all(r.startswith('static/') for r in refs), refs  # relative: works in a subfolder and offline
    for ref in refs:
        assert (out / ref.split('?')[0]).is_file(), ref
    import zipfile
    with zipfile.ZipFile(tmp_path / 'biotech-rpg-offline.zip') as z:
        assert 'biotech-rpg/index.html' in z.namelist()
        assert '?v=' not in z.read('biotech-rpg/index.html').decode()


def test_static_build_counts_with_goatcounter_but_the_offline_zip_does_not(tmp_path):
    import build_static
    import zipfile
    out = tmp_path / 'site'
    build_static.main(['--out', str(out), '--zip', '--goatcounter', 'biotechrpg'])
    html = (out / 'index.html').read_text(encoding='utf-8')
    assert 'src="https://gc.zgo.at/count.js"' in html
    assert 'data-goatcounter="https://biotechrpg.goatcounter.com/count"' in html
    assert 'data-stats' not in html
    with zipfile.ZipFile(tmp_path / 'biotech-rpg-offline.zip') as z:
        offline = z.read('biotech-rpg/index.html').decode()
    assert 'goatcounter' not in offline.lower() and 'gc.zgo.at' not in offline
    with pytest.raises(SystemExit):
        build_static.main(['--out', str(tmp_path / 'x'), '--goatcounter', 'https://evil.example/'])
