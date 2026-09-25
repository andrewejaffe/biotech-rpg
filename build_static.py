"""Builds the game as plain static files, so it can be hosted without a Python server, or played offline.

    python build_static.py         # writes dist/
    python build_static.py --zip   # also biotech-rpg-offline.zip: unzip, open index.html, play

The game already runs entirely in the browser; the Flask app only builds the content bundle, serves one page and
collects the anonymous stats. This script does the first two ahead of time: it validates and builds the content,
renders templates/index.html with relative asset paths, and copies the static files next to it. The result works
from any static host (GitHub Pages, Cloudflare Pages, Netlify, S3, plain nginx), in a subfolder, or opened
directly from disk as index.html. The static build sends no stats (there is no server to receive them).
"""
import argparse
import os
import re
import shutil
import sys
import zipfile

from flask import render_template

import content_build
from app import app

ROOT = os.path.dirname(os.path.abspath(__file__))
ASSETS = ['css/style.css', 'js/art.js', 'gen/content.js', 'js/content.js', 'js/engine.js', 'js/ui.js']


def build(out):
    events = content_build.build()
    if os.path.isdir(out):
        shutil.rmtree(out)
    for name in ASSETS:
        dest = os.path.join(out, 'static', name)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        shutil.copy2(os.path.join(app.static_folder, name), dest)

    def asset(filename):
        # Relative, so the site works in a subfolder and from file://; the version tag busts caches on redeploy.
        mtime = int(os.path.getmtime(os.path.join(app.static_folder, filename)))
        return f'static/{filename}?v={mtime}'

    with app.test_request_context():
        html = render_template('index.html', asset=asset, stats=False)
    with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(html)
    open(os.path.join(out, '.nojekyll'), 'w').close()  # GitHub Pages: serve files as they are
    return events


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--out', default=os.path.join(ROOT, 'dist'), help='output folder (default: dist)')
    parser.add_argument('--zip', action='store_true', help='also write biotech-rpg-offline.zip next to the folder')
    args = parser.parse_args(argv)
    try:
        events = build(args.out)
    except content_build.ContentError as e:
        sys.exit(str(e))
    print(f'built {args.out}: {events} events')
    if args.zip:
        archive = os.path.join(os.path.dirname(os.path.abspath(args.out)), 'biotech-rpg-offline.zip')
        with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:  # unzips to a biotech-rpg/ folder
            for dirpath, _, names in os.walk(args.out):
                for name in names:
                    path = os.path.join(dirpath, name)
                    arcname = os.path.join('biotech-rpg', os.path.relpath(path, args.out))
                    if name == 'index.html':  # no cache-busting tags offline: plain file paths are the safest
                        with open(path, encoding='utf-8') as f:
                            z.writestr(arcname, re.sub(r'\?v=\d+', '', f.read()))
                    else:
                        z.write(path, arcname)
        print(f'wrote {archive}')


if __name__ == '__main__':
    main()
