# Game content

Everything the game says and every scenario it can throw at a player lives here, as YAML. You do not need to touch
any code to add or change a scenario. Save a file, reload the game page, and the change is live: the app rebuilds
its content bundle automatically (or run `python content_build.py` yourself to check your work).

```
content/
  game.yaml              classes, career ladders, program stages, pipeline phases, difficulty presets
  events/                standalone scenarios, one file per domain
    research.yaml          discovery and preclinical science: targets, assays, chemistry, animal work
    development.yaml       IND, manufacturing, CMC, scale-up
    data.yaml              analysis, pipelines, models, statistics, clinical data
    clinical.yaml          trials, sites, patients, safety, regulators, medical affairs
    business.yaml          deals, licensing, financing mechanics, pricing, commercial strategy
    late_stage.yaml        late trials, filing, launch, a marketed drug
    company.yaml           board, investors, markets, reorgs, layoffs (reaches every class)
    workplace.yaml         colleagues, conferences, career, office life (reaches every class)
    system.yaml            events the engine triggers itself (the layoff)
  chains/<domain>/       multi-part stories, one file per chain
  puzzles.json           Situational Awareness puzzles (generated; see tools/find_puzzles.js)
```

Put a scenario in the domain it is *about*. Which classes see it is controlled by fields on the event (`track`,
`ranks`), not by the file it lives in. Files can hold events in any order, and you can add new files: every `.yaml`
file under `events/` and `chains/` is loaded.

## A scenario

```yaml
- id: freezer_alarm                 # unique, lowercase_with_underscores; never change it once players have saves
  title: "The -80 Alarm"
  art: freezer                      # a picture from static/js/art.js (bench, microscope, flask, tubes, freezer,
                                    #   mouse, pill, building, boardroom, money, document, approved, phone,
                                    #   trophy, coffee, chart, plane, handshake, skull, handout, crown, beach, helix)
  track: bench                      # optional: bench, data, clinical or business (see "Who sees it")
  unlock: 6                         # optional: skill level at which other classes start seeing a track event
  phase: early                      # optional: pipeline phase (see "When it happens")
  ranks: [0, 3]                     # career rungs where it can appear: 0 = entry level ... 7 = CEO
  weight: 0.8                       # optional: how common (default 1)
  once: true                        # optional: at most once per career
  text: >-
    2:14 AM. Your phone buzzes: freezer alarm. The -80 that holds three years of samples is warming.
    Nobody else has picked up.
  choices:
    - label: "Drive in and move the samples yourself"
      result:                       # a choice with no dice roll
        text: >-
          You save most of them, and your sleep schedule takes the hit. Word gets around.
        effects: {energy: -20, rep: 6}
    - label: "Call facilities and talk them through it"
      check: {skill: network, dc: 10}   # a d20 roll + the skill against the DC
      success:
        text: >-
          A facilities tech you once helped shows up in ten minutes. Crisis averted.
        effects: {network: 1, rep: 3, energy: -4}
      failure:
        text: >-
          Nobody answers until 6 AM. Some samples are lost.
        effects: {rep: -6}
```

Text after `>-` can run over several lines; line breaks become spaces. Quotes and apostrophes need no escaping there.
Give every event two or three choices. Checks can use `science`, `data`, `clinical`, `network`, `leadership`,
`business`, or `technical` (the player's best of Science, Data and Clinical). DCs of 10-12 suit junior roles, 13-15
mid-career, 16-19 senior decisions; the difficulty preset adds up to 2.

### Effects

| Key | Meaning |
| --- | --- |
| `science`, `data`, `clinical`, `network`, `leadership`, `business` | change a skill (+1 is a lot; from events, only half of skill gains stick in a normal career) |
| `rep` | reputation (promotions need it). Typical: +2 to +10 |
| `energy` | energy. Typical: -4 to -20; resting is +35 |
| `runway` | company cash runway (0-100). Running out means a layoff |
| `program` | drug program progress (0-100; stages at 15, 30, 45, 60, 80, 100) |
| `pipeline` | head start banked for the company's *next* program |
| `integrity: 1` | an integrity scandal (three end the career). Use for cutting corners that get caught |
| `flag` / `unflag` | set or clear chain flags (a name, or a list of names) |
| `hop` | change jobs (fraction of program progress lost) |
| `contacts` | bookkeeping for networking |

## Who sees it

- No `track`: every class can meet it.
- `track: bench | data | clinical | business`: that class sees it from its first day, and it appears more often in
  their early career. Other classes see it once their matching skill (Science, Data, Clinical or Business) reaches
  `unlock` (default 6).
- `ranks: [min, max]` limits it to certain career stages. Match the role: a junior should not be making board
  decisions, and a CEO should not be relabeling tubes.

## When it happens

`phase` ties a scenario to where the company's drug program is. While the program is in that phase the scenario is
common; outside it, rare. Leave it out for scenarios that can happen any time (people, office life, markets).

| Phase | Program stages |
| --- | --- |
| `discovery` | target discovery, lead optimization |
| `early` | target discovery through IND-enabling studies |
| `preclinical` | lead optimization, IND-enabling studies |
| `translation` | IND-enabling studies, Phase 1 |
| `clinical` | Phase 1 to Phase 3 |
| `late` | Phase 2 to approval |
| `launch` | Phase 3 and approval |

For finer control, `when` adds conditions (several keys = all must hold; use `any:` or `all:` lists to combine):

```yaml
  when: {program_at_least: 45}                         # the drug is in the clinic
  when: {program_at_least: 45, program_below: 80}      # between Phase 1 and Phase 3
  when: {marketed: true}                               # the company has an approved drug
  when: {failed_before: true}                          # a program has failed before
  when: {after: [orphan, 2]}                           # chain: flag "orphan" set at least 2 quarters ago
  when: {any: [{after: [ae_clear, 2]}, {after: [ae_hold, 2]}]}
```

## Chains (multi-part stories)

A choice sets a flag; a later event waits for it with `when: {after: [flag, quarters]}`, usually with `once: true`
and a high `weight` (5-8) so it shows up soon after the delay, and its outcomes `unflag` it. Branches work by setting
different flags in different outcomes. Keep each chain in its own file under `chains/<domain>/`, so the whole story
reads top to bottom. See `chains/research/orphan_protein.yaml` for a branching example.

## Checking your work

- `python content_build.py` validates everything and names the file, event and choice of each problem: missing
  fields, unknown skills or effects, bad ranks, duplicate ids, and chain flags that are waited on but never set.
- `node tools/simulate.js` (or the browser equivalent, see the main README) also checks art names, reports how many
  scenarios each class can see at each rank and stage, and plays thousands of careers to check balance.
- If you changed events used by a Situational Awareness puzzle, run `verifyPuzzles()` from `tools/find_puzzles.js`.
- [docs/realism_review.md](../docs/realism_review.md) explains the realism bar: would this plausibly happen to
  someone in that role?
