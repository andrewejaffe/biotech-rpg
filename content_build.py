"""Builds the game's content bundle from the YAML files in content/.

    python content_build.py          build static/gen/content.js (fails with a list of problems if content is invalid)

The Flask app calls ensure_built() on startup and whenever a page is served, so editing a YAML file and reloading the
page is enough during development. The bundle holds everything the browser needs: the game definition (game.yaml),
every event (content/events/*.yaml and content/chains/**/*.yaml, converted to the shape the engine uses) and the
Situational Awareness puzzles (puzzles.json).
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
CONTENT = os.path.join(ROOT, 'content')
OUT = os.path.join(ROOT, 'static', 'gen', 'content.js')

SKILLS = {'science', 'data', 'clinical', 'network', 'leadership', 'business'}
CHECK_SKILLS = SKILLS | {'technical'}
PUZZLE_GOALS = {'rank', 'stage', 'skill', 'runway', 'energy', 'minRunway', 'minEnergy'}  # see puzzleStatus in engine.js
EFFECTS = SKILLS | {'energy', 'rep', 'runway', 'program', 'pipeline', 'flag', 'unflag', 'integrity', 'contacts', 'hop',
                    'pivot'}
TRACKS = {'bench', 'data', 'clinical', 'business'}
WHEN = {'after', 'program_at_least', 'program_below', 'marketed', 'failed_before', 'all', 'any'}
EVENT_KEYS = {'id', 'title', 'art', 'track', 'unlock', 'phase', 'ranks', 'weight', 'once', 'when', 'text', 'choices'}


class ContentError(Exception):
    pass


def sources():
    """Every file that feeds the bundle, in a stable order."""
    files = [os.path.join(CONTENT, 'game.yaml'), os.path.join(CONTENT, 'puzzles.json')]
    for sub in ('events', 'chains'):
        for dirpath, _, names in sorted(os.walk(os.path.join(CONTENT, sub))):
            files += [os.path.join(dirpath, n) for n in sorted(names) if n.endswith(('.yaml', '.yml'))]
    return files


def _check_when(node, where, problems, flags_read):
    if not isinstance(node, dict) or not node:
        problems.append(f'{where}: "when" must be a mapping')
        return
    for k, v in node.items():
        if k not in WHEN:
            problems.append(f'{where}: unknown condition "{k}" (use one of {", ".join(sorted(WHEN))})')
        elif k in ('all', 'any'):
            if not isinstance(v, list) or not v:
                problems.append(f'{where}: "{k}" needs a list of conditions')
            else:
                for sub in v:
                    _check_when(sub, where, problems, flags_read)
        elif k == 'after':
            if not (isinstance(v, list) and len(v) == 2 and isinstance(v[0], str) and isinstance(v[1], int)):
                problems.append(f'{where}: "after" is [flag, quarters], e.g. after: [orphan, 2]')
            else:
                flags_read.add(v[0])
        elif k in ('program_at_least', 'program_below') and not isinstance(v, int):
            problems.append(f'{where}: "{k}" needs a number')


def _outcome(o, where, problems, flags_set):
    if not isinstance(o, dict) or not isinstance(o.get('text'), str):
        problems.append(f'{where}: needs text')
        return {'text': '', 'fx': {}}
    fx = o.get('effects') or {}
    if not isinstance(fx, dict):
        problems.append(f'{where}: "effects" must be a mapping')
        fx = {}
    for k, v in fx.items():
        if k not in EFFECTS:
            problems.append(f'{where}: unknown effect "{k}"')
        if k == 'flag':
            flags_set.update(v if isinstance(v, list) else [v])
    extra = set(o) - {'text', 'effects'}
    if extra:
        problems.append(f'{where}: unexpected keys {sorted(extra)}')
    return {'text': o['text'], 'fx': fx}


def _event(e, where, problems, flags_set, flags_read):
    """Validates one YAML event and converts it to the engine's shape."""
    if not isinstance(e, dict) or 'id' not in e:
        problems.append(f'{where}: every event needs an id')
        return None
    w = f'{where} [{e["id"]}]'
    for k in ('title', 'art', 'text', 'ranks', 'choices'):
        if k not in e:
            problems.append(f'{w}: missing "{k}"')
    extra = set(e) - EVENT_KEYS
    if extra:
        problems.append(f'{w}: unknown keys {sorted(extra)}')
    ranks = e.get('ranks')
    if not (isinstance(ranks, list) and len(ranks) == 2 and all(isinstance(r, int) for r in ranks) and 0 <= ranks[0] <= ranks[1] <= 7):
        problems.append(f'{w}: "ranks" is [min, max] between 0 and 7')
        ranks = [0, 7]
    if e.get('track') and e['track'] not in TRACKS:
        problems.append(f'{w}: unknown track "{e["track"]}"')
    if e.get('when') is not None:
        _check_when(e['when'], w, problems, flags_read)
    out = {'id': e['id'], 'title': e.get('title', ''), 'art': e.get('art', ''), 'min': ranks[0], 'max': ranks[1], 'text': e.get('text', '')}
    for k in ('track', 'unlock', 'phase', 'weight', 'once', 'when'):
        if e.get(k) is not None:
            out[k] = e[k]
    choices = e.get('choices') or []
    if len(choices) < 2:
        problems.append(f'{w}: needs at least 2 choices')
    out['choices'] = []
    for i, c in enumerate(choices):
        cw = f'{w} choice {i + 1}'
        if not isinstance(c, dict) or not isinstance(c.get('label'), str):
            problems.append(f'{cw}: needs a label')
            continue
        if 'check' in c:
            chk = c['check'] or {}
            if chk.get('skill') not in CHECK_SKILLS:
                problems.append(f'{cw}: check skill must be one of {sorted(CHECK_SKILLS)}')
            if not isinstance(chk.get('dc'), int):
                problems.append(f'{cw}: check needs a numeric dc')
            if 'success' not in c or 'failure' not in c:
                problems.append(f'{cw}: a check needs both success and failure')
            out['choices'].append({'label': c['label'], 'check': {'stat': chk.get('skill'), 'dc': chk.get('dc')},
                                   'ok': _outcome(c.get('success'), cw + ' success', problems, flags_set),
                                   'bad': _outcome(c.get('failure'), cw + ' failure', problems, flags_set)})
        elif 'result' in c:
            out['choices'].append({'label': c['label'], 'res': _outcome(c['result'], cw, problems, flags_set)})
        else:
            problems.append(f'{cw}: needs either "result" or "check" + "success" + "failure"')
    return out


def build():
    import yaml  # imported here so the app can still serve a previously built bundle without PyYAML

    problems, events, system = [], [], {}
    flags_set, flags_read, seen = set(), set(), {}
    game = yaml.safe_load(open(os.path.join(CONTENT, 'game.yaml'), encoding='utf-8'))
    puzzles = json.load(open(os.path.join(CONTENT, 'puzzles.json'), encoding='utf-8'))
    for path in sources()[2:]:
        rel = os.path.relpath(path, ROOT).replace(os.sep, '/')
        try:
            docs = yaml.safe_load(open(path, encoding='utf-8')) or []
        except yaml.YAMLError as ex:
            problems.append(f'{rel}: YAML error: {ex}')
            continue
        if not isinstance(docs, list):
            problems.append(f'{rel}: the file must be a list of events (each starting with "- id: ...")')
            continue
        for e in docs:
            ev = _event(e, rel, problems, flags_set, flags_read)
            if not ev:
                continue
            if ev['id'] in seen:
                problems.append(f'{rel} [{ev["id"]}]: duplicate id (also in {seen[ev["id"]]})')
            seen[ev['id']] = rel
            ev['file'] = rel
            if rel.endswith('events/system.yaml'):
                system[ev['id']] = ev
            else:
                events.append(ev)
    for f in sorted(flags_read - flags_set):
        problems.append(f'chain flag "{f}" is waited on (after: [{f}, ...]) but no choice ever sets it')
    ids = {e['id'] for e in events}
    for p in puzzles:
        for eid in p.get('script', []):
            if eid not in ids:
                problems.append(f'content/puzzles.json [{p.get("id")}]: unknown event "{eid}"')
        goal = p.get('goal') or {}
        for k in sorted(set(goal) - PUZZLE_GOALS):
            problems.append(f'content/puzzles.json [{p.get("id")}]: unknown goal "{k}"')
        for k in sorted(set(goal.get('skill') or {}) - SKILLS):
            problems.append(f'content/puzzles.json [{p.get("id")}]: unknown skill "{k}" in the goal')
        if not goal:
            problems.append(f'content/puzzles.json [{p.get("id")}]: no goal')
    if problems:
        raise ContentError('\n'.join(problems))

    bundle = {'game': game, 'events': events, 'systemEvents': system, 'puzzles': puzzles}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    tmp = OUT + '.tmp'
    with open(tmp, 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* Generated by content_build.py from content/. Do not edit: edit the YAML instead. */\n')
        f.write("(typeof window !== 'undefined' ? window : globalThis).BR_DATA = ")
        json.dump(bundle, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    os.replace(tmp, OUT)
    return len(events)


def ensure_built():
    """Rebuilds the bundle if it is missing or any content file is newer. Keeps a stale bundle if PyYAML is missing."""
    newest = max(os.path.getmtime(p) for p in sources())
    if os.path.exists(OUT) and os.path.getmtime(OUT) >= newest:
        return
    try:
        build()
    except ImportError:
        if not os.path.exists(OUT):
            raise RuntimeError('PyYAML is not installed: run "pip install -r requirements.txt"')
        print('content_build: PyYAML missing, serving the existing bundle', file=sys.stderr)


if __name__ == '__main__':
    try:
        n = build()
    except ContentError as ex:
        print('Content problems:\n' + str(ex), file=sys.stderr)
        sys.exit(1)
    print(f'built {os.path.relpath(OUT, ROOT)}: {n} events')
