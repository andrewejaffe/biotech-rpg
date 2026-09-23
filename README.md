# Biotech RPG: From Bench to Boardroom

A text and ASCII-art role-playing game about climbing the biotech career ladder, from Research Associate to CEO.

## Run it

```bash
python -m venv venv
venv\Scripts\activate        # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
flask --app app run --debug
```

Then open http://127.0.0.1:5000. For production: `gunicorn app:app`.

## How it works

Flask serves one page; the whole game runs in the browser and autosaves to `localStorage`.

| File | Role |
| --- | --- |
| `static/js/content.js` | Classes, the three career ladders, program stages, and the original events |
| `static/js/events_extra.js` | Batch 1 scenarios: class-track events and chains |
| `static/js/events_extra2.js` | Batch 2: class-specific chains, class one-offs, late-game events (add new events in a file like this, and list it in `templates/index.html` and `tools/simulate.js`) |
| `static/js/events_clinical.js` | Batch 3: Clinical & Medical chains and events, clinical-flavored events for everyone, more class scenarios |
| `static/js/events_portfolio.js` | Batch 5: class content for the pipeline era (clinical-stage bench work, junior and clinical data work, early-stage and medical-affairs clinical work, deals and marketed-product business), class chains, and senior portfolio decisions |
| `static/js/events_pipeline.js` | Batch 4: chemistry, discovery-analysis, preclinical, translational and late-stage scenarios, plus the pipeline-phase tags for all earlier events (load this file last) |
| `static/js/engine.js` | Rules: skill checks, effects, promotion, endings. No DOM code |
| `static/js/ui.js` | Screens, input, and the quarter loop |
| `static/js/art.js` | ASCII art library |
| `tools/simulate.js` | Balance check: plays many careers headlessly (`node tools/simulate.js`) |

## Game design

- **Classes:** Bench Scientist, Data Scientist, Clinical & Medical, Business & Strategy. Each has a signature skill (+1 on its checks) and a perk.
- **Quarterly menu depends on your class and skills:** you always get your class's core actions (cheap), Push the Program and Rest. Other actions open once you have skill 3 in them, or when one of your next two promotions needs them.
- **A pipeline, not one drug:** programs are named HX-101, HX-201, ... When a drug is approved, or a clinical readout fails (Phase 1 ~85%, Phase 2 ~68%, Phase 3 ~88% base odds, a little better with seniority and technical depth), the company starts its next program at discovery. Some choices bank a head start for the next program. Promotion requirements use the furthest stage any of your programs has reached.
- **Pipeline-dependent scenarios:** events carry a phase (discovery, preclinical, translation, clinical, late, launch). While the drug is in that phase they are common; outside it they are rare. Early on you see chemistry, assays and preclinical work; once the drug reaches the clinic the story shifts to trials, sites and filings.
- **Runway:** it drains each quarter. The **Fundraise** action (every class; cheapest for Business) brings it back up, more as the drug advances. Real program progress and stage milestones also bring a little money in.
- **Energy costs depend on class:** core work costs 8, adjacent work 12-14, and work outside your field 16-18.
- **Class-specific ladders:** each class climbs its own titles and promotion requirements (Bench: Research Associate to CSO; Data: Data Analyst to Chief Data & AI Officer; Business: Business Analyst to Chief Business Officer, gated on company funding). All three converge on the same CEO requirements.
- **Class tracks:** events tagged for a class favor that class early on, and open up to everyone once they build the matching skill.
- **Chains:** some choices set a flag that triggers a follow-up scenario a few quarters later.
- **Turn = one quarter:** pick a focus, face a random event, review, maybe get promoted. A career lasts 30 years (120 quarters).
- **Promotion** needs Reputation, skills, and a drug program that has reached a given stage. CEO requires an FDA-approved drug.
- **Ways it can end:** CEO win, retirement, burnout (twice), or three integrity scandals.

- **Difficulty:** pick Relaxed, Standard or Hard when you start a career (saved with the career). Presets tune reputation pace and check difficulty (`difficulties` in `content.js`, levers in `TUNING` in `engine.js`); each class also has a small `repMult` so all four classes are equally hard.

Run `node tools/simulate.js` to validate all event content (schema, chain flags, event pools per rank) and check balance. It plays an *expert* bot (best option in every event), an *average* bot (best option 60% of the time) and a *random* bot on every preset. Calibration targets on Standard: expert about 100%, average about 45%, random 0% reach CEO.

Balance numbers (reputation thresholds, `PROGRAM_PACE`, skill requirements) are provisional; use the simulator when changing them.


## Situational Awareness

A puzzle mode (title screen, *Situational Awareness*). Each puzzle is a real position from a simulated career, with the events that actually came next scripted in, and a goal to reach within N quarters: a promotion, a program milestone, or surviving a cash crunch. There is no luck: every skill check *takes 10* (10 + your modifier against the DC), ranges use their midpoint, and event skill points always stick, so the same moves always give the same result, like a chess puzzle.

- `static/js/puzzles.js`: the puzzles (start position, scripted events, goal, turns, hint, lesson, one winning line).
- `tools/find_puzzles.js`: the solver and finder. It replays seeded careers, snapshots every quarter, and keeps positions where a win exists in 2-6 quarters but the natural lines (the simulator's sensible player, and always pushing the program) lose, random play almost never wins, and few first moves still win. Load it in a page after the game scripts and `tools/simulate.js`; `startPuzzleJob(opts)` runs the search in the background.

## Scenario realism

[docs/realism_review.md](docs/realism_review.md) scores every scenario 1-10 for how likely it is to have really happened to someone in that role, and lists the 45 lowest-scoring scenarios that were rewritten for realism.

## License

Copyright 2026 Andrew Jaffe. Released under the [PolyForm Noncommercial License 1.0.0](LICENSE): you are free to use, copy and modify this game for noncommercial purposes. Commercial use requires a separate license from the author.
