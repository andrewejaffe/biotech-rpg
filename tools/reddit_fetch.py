"""Download Reddit threads as plain text, as raw material for writing new scenarios.

Uses Reddit's official API with app-only (read-only) OAuth, so no Reddit password is needed. One-time setup:
create a "script" app at https://www.reddit.com/prefs/apps, then set its credentials in your shell:

    REDDIT_CLIENT_ID      the string under the app's name
    REDDIT_CLIENT_SECRET  the app's "secret"

Usage:

    python tools/reddit_fetch.py URL [URL ...]
    python tools/reddit_fetch.py saved.json [saved.json ...]

No API access yet? Open a thread in your browser with ".json" added to the end of its URL (for example
https://www.reddit.com/r/biotech/comments/qu5va6/.json), save the page, and pass the saved file instead.

Each thread is saved as notes/reddit/<id>.txt (git-ignored): the post, then every comment with its score,
indented by depth. The stories are other people's writing: use them as inspiration for original scenarios, and
never copy them into the game.
"""
import base64
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

USER_AGENT = "script:biotech-rpg-scenario-research:0.1 (by /u/ntlaxboy)"
OUT = Path(__file__).resolve().parent.parent / "notes" / "reddit"


def token():
    cid = os.environ.get("REDDIT_CLIENT_ID")
    secret = os.environ.get("REDDIT_CLIENT_SECRET")
    if not cid or not secret:
        sys.exit("Set REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET first (see the top of this file).")
    req = urllib.request.Request(
        "https://www.reddit.com/api/v1/access_token",
        data=b"grant_type=client_credentials",
        headers={
            "Authorization": "Basic " + base64.b64encode(f"{cid}:{secret}".encode()).decode(),
            "User-Agent": USER_AGENT,
        },
    )
    with urllib.request.urlopen(req) as r:
        return json.load(r)["access_token"]


def get(path, tok, **params):
    url = "https://oauth.reddit.com" + path + "?" + urllib.parse.urlencode({"raw_json": 1, **params})
    req = urllib.request.Request(url, headers={"Authorization": f"bearer {tok}", "User-Agent": USER_AGENT})
    with urllib.request.urlopen(req) as r:
        return json.load(r)


def thread_id(url):
    m = re.search(r"/comments/([a-z0-9]+)", url)
    if not m:
        sys.exit(f"Not a Reddit thread URL: {url}")
    return m.group(1)


def walk(children, lines, depth=0):
    for c in children:
        if c.get("kind") != "t1":
            continue  # "load more" stubs are skipped
        d = c["data"]
        body = d.get("body", "").strip()
        if body and body not in ("[deleted]", "[removed]"):
            pad = "    " * depth
            lines.append(f"{pad}[{d.get('score', 0)}] " + body.replace("\n", "\n" + pad))
            lines.append("")
        replies = d.get("replies")
        if isinstance(replies, dict):
            walk(replies["data"]["children"], lines, depth + 1)


def main(urls):
    if not urls:
        sys.exit(__doc__)
    OUT.mkdir(parents=True, exist_ok=True)
    tok = None
    for url in urls:
        if Path(url).is_file():  # a thread saved from the browser as .json
            post, comments = json.loads(Path(url).read_text(encoding="utf-8"))
            tid = post["data"]["children"][0]["data"]["id"]
        else:
            tok = tok or token()
            tid = thread_id(url)
            post, comments = get(f"/comments/{tid}", tok, limit=500, depth=10, sort="top")
        p = post["data"]["children"][0]["data"]
        lines = [p["title"], f"r/{p['subreddit']}  score {p['score']}  {p['num_comments']} comments", ""]
        if p.get("selftext"):
            lines += [p["selftext"].strip(), ""]
        lines += ["-" * 60, ""]
        walk(comments["data"]["children"], lines)
        path = OUT / f"{tid}.txt"
        path.write_text("\n".join(lines), encoding="utf-8")
        print(f"{path.relative_to(OUT.parent.parent)}: {p['title']}")
        time.sleep(1)  # stay well under the rate limit


if __name__ == "__main__":
    main(sys.argv[1:])
