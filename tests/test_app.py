"""App and content-pipeline tests (run with: pytest)."""
import ast
import glob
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
