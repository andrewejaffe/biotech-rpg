/* Game rules. Pure state-in / state-out logic with no DOM, so it can be simulated in Node. */
(function (root) {
  'use strict';
  const BR = (root.BR = root.BR || {});
  const C = () => BR.content;

  let rand = Math.random;
  const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
  // Deterministic mode (Situational Awareness puzzles): no luck anywhere that affects the game state.
  // Skill checks "take 10", ranges use their midpoint, event skill points always stick, readouts pass
  // when the odds favor them. The same moves always give the same result.
  let deterministic = false;
  const rv = (a, b) => (deterministic ? Math.floor((a + b) / 2) : ri(a, b));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const SKILLS = ['science', 'data', 'clinical', 'network', 'leadership', 'business'];
  const SKILL_CAP = 20;
  const MAX_QUARTERS = 120; // thirty-year career
  const START_AGE = 27;
  const LOW_ENERGY = 25;
  const PROGRAM_PACE = 0.6; // scales every positive program gain; a drug should take a career
  // Difficulty levers (the simulator sweeps these; the values here are the shipped ones).
  const TUNING = {
    dcOffset: 0,  // added to every skill-check DC
    repScale: 1,  // multiplies every positive reputation gain
    penaltyScale: 1, // multiplies every reputation and program setback
    burn: 3,      // runway lost per quarter
    regen: 8,     // energy regained per quarter
    skillEasy: 5,  // skill level from which new points stick less often (mastery is slow)...
    skillSlope: 0.09, // ...each level above it lowers that chance by this much...
    skillFloor: 0.25, // ...down to this floor
    sponsor: 0,   // share of the next role's reputation gap a sponsor adds each quarter once you are otherwise ready
    reqAdd: 0,    // added to every skill requirement on the ladders (capped at the skill maximum)
    trainBase: 7, // a training action needs d20 + specialty bonus >= trainBase: about 70% (more with your specialty)
    profileBase: 10, // Raise Your Profile: reputation on success is profileBase + profileStep x your rung (before repScale)...
    profileStep: 6, // ...halved if you did it last quarter too
  };
  const TUNING_BASE = { ...TUNING };
  // Applies a difficulty preset (unknown or missing names fall back to Standard) and returns the name used.
  function setDifficulty(name) {
    const all = C().difficulties;
    const key = all[name] ? name : 'standard';
    // drop levers only some presets set (the puzzle preset's repMult), so they don't leak into the next career
    for (const k of Object.keys(TUNING)) if (!(k in TUNING_BASE)) delete TUNING[k];
    Object.assign(TUNING, TUNING_BASE, all[key].tuning);
    return key;
  }
  const RUNWAY_PER_PROGRESS = 0.2; // real progress brings money in: investors follow the data
  const MILESTONE_RUNWAY = [0, 4, 5, 7, 8, 10, 12]; // financing that follows reaching each program stage
  // The company runs a pipeline: when a drug is approved or fails, the next program starts at discovery.
  // Clinical readouts can fail. GATE_ODDS[stage] is the base chance of *reaching* that stage from the one
  // before (4: Phase 1 succeeded, 5: Phase 2 succeeded, 6: Phase 3 succeeded and the FDA approved).
  const GATE_ODDS = { 4: 0.85, 5: 0.68, 6: 0.88 };
  const MAX_HEAD_START = 25; // progress banked for the next program can't skip past lead optimization
  const FUNDRAISE_BELOW = 85; // no point pitching investors when the tank is full
  const EVENT_SKILL_CHANCE = 0.5; // chance an event's skill point actually sticks

  const LABEL = {
    science: 'Science', data: 'Data', clinical: 'Clinical', network: 'Network', leadership: 'Leadership',
    business: 'Business', technical: 'Technical', energy: 'Energy', rep: 'Reputation',
    runway: 'Runway', program: 'Program',
  };

  const FOCUS = {
    bench: { label: 'Bench Work', desc: 'Run experiments. Builds Science and nudges the program forward.' },
    data: { label: 'Crunch Data', desc: 'Analyze, model, visualize. Builds Data and nudges the program forward.' },
    clinical: { label: 'Clinical Work', desc: 'Run trials, visit sites, talk to patients. Builds Clinical and nudges the program forward.' },
    network: { label: 'Network', desc: 'Coffees, conferences and LinkedIn. Builds Network and reputation.' },
    lead: { label: 'Lead & Mentor', desc: 'Grow your team. Builds Leadership and reputation.' },
    biz: { label: 'Business Development', desc: 'Deals, budgets, pitches. Builds Business and company runway.' },
    fundraise: { label: 'Fundraise', desc: 'Pitch investors, partners and grant committees. Spends energy, brings in runway (more as the drug advances).' },
    profile: { label: 'Raise Your Profile', desc: 'Present your work: a talk, a paper, the leadership review. Builds Reputation, more as you rise.' },
    program: { label: 'Push the Program', desc: 'Drive the drug program toward the clinic. Big program progress.' },
    rest: { label: 'Take a Breather', desc: 'Sleep, sunlight, and a vacation day. Restores a lot of Energy.' },
  };

  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const sign = (n) => (n > 0 ? '+' : '') + n;

  function stageOf(progress) {
    let idx = 0;
    C().stages.forEach((st, i) => { if (progress >= st.at) idx = i; });
    return idx;
  }

  const programName = (n) => `HX-${n}01`;

  // The career ladder for a class (all ladders have the same number of rungs).
  const ladder = (cls) => C().ladders[cls];

  // Per-class reputation multiplier (a preset can pin its own, as the puzzle rules do).
  const repMult = (s) => (TUNING.repMult && TUNING.repMult[s.cls]) || C().backgrounds[s.cls].repMult || 1;

  // A ladder skill requirement under the current difficulty. reqAdd raises the middle of the ladder but never pushes a
  // requirement past REQ_CEILING, so the top rungs (15 for CEO) stay reachable for every class. Runway is not scaled.
  const REQ_CEILING = 15;
  const reqFor = (k, n) => (k === 'runway' || n >= REQ_CEILING ? n : Math.min(REQ_CEILING, n + TUNING.reqAdd));

  // Value for checks and requirements: a skill, 'technical' (best of Science, Data, Clinical), or 'runway'.
  function skill(s, key) {
    if (key === 'technical') return Math.max(s.stats.science, s.stats.data, s.stats.clinical || 0);
    if (key === 'runway') return s.runway;
    return s.stats[key] || 0;
  }

  // Fills in anything an older save is missing (e.g. the Clinical skill).
  function migrate(s) {
    for (const k of SKILLS) if (s.stats[k] == null) s.stats[k] = 0;
    if (!s.difficulty) s.difficulty = 'standard';
    if (!s.programNo) {
      s.programNo = 1;
      s.programName = programName(1);
      s.bestStage = s.maxStage || 0;
      s.approvals = s.flags.approved ? 1 : 0;
      s.failures = 0;
      s.pipelineBoost = 0;
      s.failedAt = null;
    }
    return s;
  }

  function newGame(name, classKey, difficulty) {
    const bg = C().backgrounds[classKey];
    return {
      v: 2, name: (name || 'Dr. Anon').trim().slice(0, 24), cls: classKey, difficulty: difficulty || 'standard',
      quarter: 1, rank: 0, rankSince: 1,
      stats: { ...bg.stats },
      energy: 100, rep: 0, runway: 60, program: 0, maxStage: 0,
      programNo: 1, programName: programName(1), bestStage: 0, approvals: 0, failures: 0, pipelineBoost: 0, failedAt: null,
      flags: {}, seen: {}, recent: [],
      counters: { burnouts: 0, integrity: 0, contacts: 0, jobs: 1 },
      pending: [], log: [], ended: null,
    };
  }

  // ---------------------------------------------------------------- effects
  // Chance that a clinical readout succeeds. Seniority and technical depth help a little: better trial design,
  // better patient selection. Earlier stages always succeed.
  function gateOdds(s, stage) {
    const base = GATE_ODDS[stage];
    if (!base) return 1;
    return Math.min(0.97, base + Math.min(0.1, 0.02 * s.rank) + Math.min(0.08, 0.01 * Math.max(0, skill(s, 'technical') - 8)));
  }

  function checkStage(s) {
    if (s.failedAt) return; // this program is finished; the next one starts at the end of the quarter
    const stage = stageOf(s.program);
    while (s.maxStage < stage) {
      const next = s.maxStage + 1;
      if (deterministic ? gateOdds(s, next) < 0.5 : rand() >= gateOdds(s, next)) {
        s.failedAt = next - 1; // the readout of stage next-1 failed
        s.failures += 1;
        s.rep = Math.max(0, s.rep - 5);
        s.runway = clamp(s.runway - 8, 0, 100);
        s.pending.push({ type: 'programFailed', stage: next - 1, name: s.programName });
        return;
      }
      s.maxStage = next;
      s.bestStage = Math.max(s.bestStage || 0, next);
      const bonus = Math.round(4 * next * TUNING.repScale * repMult(s));
      s.rep += bonus;
      const funding = MILESTONE_RUNWAY[next] || 0;
      s.runway = clamp(s.runway + funding, 0, 100);
      if (next === C().stages.length - 1) { s.flags.approved = true; s.approvals += 1; }
      s.pending.push({ type: 'milestone', stage: next, rep: bonus, runway: funding, name: s.programName });
    }
  }

  // After an approval or a failed readout, the company moves its next program into development.
  function startNextProgram(s) {
    const reason = s.failedAt ? 'failed' : 'approved';
    const boost = Math.min(MAX_HEAD_START, s.pipelineBoost || 0);
    s.programNo += 1;
    s.programName = programName(s.programNo);
    s.program = boost;
    s.maxStage = stageOf(boost);
    s.failedAt = null;
    s.pipelineBoost = 0;
    s.pending.push({ type: 'newProgram', reason, name: s.programName, boost });
  }

  // opts.fromEvent: skill points from events are only sometimes earned, so focus actions matter.
  function applyFx(s, fx, opts) {
    const lines = [];
    fx = fx || {};
    opts = opts || {};
    const bump = (label, before, after) => { if (after !== before) lines.push(`${label} ${sign(after - before)}`); };

    for (const k of SKILLS) {
      if (!fx[k]) continue;
      if (opts.fromEvent && fx[k] > 0 && !deterministic && rand() >= EVENT_SKILL_CHANCE) continue;
      const before = s.stats[k] || 0;
      let gain = fx[k];
      // Mastery comes slowly: above SKILL_EASY each point sticks less often (never in puzzles, which have no luck).
      if (gain > 0 && !deterministic) {
        let kept = 0;
        for (let i = 0; i < gain; i++) {
          const level = before + kept;
          if (level < TUNING.skillEasy || rand() < Math.max(TUNING.skillFloor, 1 - (level - TUNING.skillEasy + 1) * TUNING.skillSlope)) kept++;
        }
        gain = kept;
      }
      s.stats[k] = clamp(before + gain, 0, SKILL_CAP);
      bump(LABEL[k], before, s.stats[k]);
    }
    if (fx.pivot && !s.puzzle) s.pending.push({ type: 'pivot' }); // the UI asks which field to move to
    if (fx.hop) {
      const lost = Math.floor(s.program * fx.hop);
      s.program -= lost;
      s.runway = 70;
      s.counters.jobs += 1;
      s.rankSince = s.quarter;
      if (lost) lines.push(`Program -${lost}`);
      lines.push('New employer: Runway reset');
    }
    if (fx.energy) { const b = s.energy; s.energy = clamp(b + fx.energy, 0, 100); bump(LABEL.energy, b, s.energy); }
    if (fx.rep) {
      // Positive gains are scaled by difficulty and by class; fractions round up at random so the scale is smooth.
      let gain = fx.rep;
      if (gain > 0) {
        const scaled = gain * TUNING.repScale * repMult(s);
        gain = deterministic ? Math.round(scaled) : Math.floor(scaled) + (rand() < scaled - Math.floor(scaled) ? 1 : 0);
      } else {
        gain = Math.round(gain * TUNING.penaltyScale); // setbacks hurt more (or less) on harder settings
      }
      const b = s.rep; s.rep = Math.max(0, b + gain); bump(LABEL.rep, b, s.rep);
    }
    if (fx.runway) { const b = s.runway; s.runway = clamp(b + fx.runway, 0, 100); bump(LABEL.runway, b, s.runway); }
    if (fx.program) {
      const gain = fx.program > 0 ? Math.max(1, Math.round(fx.program * PROGRAM_PACE)) : Math.round(fx.program * TUNING.penaltyScale);
      const b = s.program; s.program = clamp(b + gain, 0, 100); bump(LABEL.program, b, s.program);
      if (s.program > b) {
        const money = Math.round((s.program - b) * RUNWAY_PER_PROGRESS);
        if (money) { const rb = s.runway; s.runway = clamp(rb + money, 0, 100); bump(LABEL.runway, rb, s.runway); }
      }
    }
    if (fx.pipeline) {
      s.pipelineBoost = Math.max(0, (s.pipelineBoost || 0) + fx.pipeline);
      lines.push(`Next program head start ${sign(fx.pipeline)}`);
    }
    if (fx.contacts) s.counters.contacts += fx.contacts;
    if (fx.integrity) s.counters.integrity += fx.integrity;
    // Flags remember the quarter they were set, so chains can fire later. Either may be a list.
    for (const f of [].concat(fx.flag || [])) s.flags[f] = s.quarter;
    for (const f of [].concat(fx.unflag || [])) delete s.flags[f];
    checkStage(s);
    return lines;
  }

  // ---------------------------------------------------------------- checks
  // Everything that adds to a d20 roll for this stat.
  function checkMod(s, stat) {
    const sig = C().backgrounds[s.cls].signature;
    const sigBonus = stat === sig || (stat === 'technical' && (sig === 'science' || sig === 'data' || sig === 'clinical')) ? 1 : 0;
    const tired = s.energy < LOW_ENERGY ? -2 : 0;
    const mentor = s.flags.mentor ? 1 : 0;
    return { mod: skill(s, stat) + sigBonus + tired + mentor, tired: tired < 0 };
  }

  function roll(s, stat, dc) {
    dc += TUNING.dcOffset;
    const die = deterministic ? 10 : ri(1, 20);
    const { mod, tired } = checkMod(s, stat);
    const total = die + mod;
    const ok = die === 20 || (die !== 1 && total >= dc);
    return { stat, die, mod, total, dc, ok, crit: die === 20, fumble: die === 1, tired };
  }

  // Probability that a check succeeds (natural 20 always passes, natural 1 always fails).
  function checkOdds(s, stat, dc) {
    dc += TUNING.dcOffset;
    const { mod } = checkMod(s, stat);
    let n = 0;
    for (let die = 1; die <= 20; die++) if (die === 20 || (die !== 1 && die + mod >= dc)) n++;
    return n / 20;
  }

  // ---------------------------------------------------------------- what you can do this quarter
  const FOCUS_SKILL = { bench: 'science', data: 'data', clinical: 'clinical', network: 'network', lead: 'leadership', biz: 'business' };
  const FOCUS_ORDER = ['bench', 'data', 'clinical', 'network', 'lead', 'biz', 'fundraise', 'profile', 'program', 'rest'];
  const OPEN_AT = 3; // a non-core action opens up once you have at least this much of its skill
  const LOOKAHEAD = 2; // ...or when one of the next promotions needs it

  // Energy cost of a quarterly action for this class: core work is cheap, work outside your field is not.
  function focusCost(s, key) {
    if (key === 'rest') return 0;
    return C().backgrounds[s.cls].costs[key];
  }

  // Skills the next few promotions still need, as focus keys.
  function neededFocuses(s) {
    const need = new Set();
    const lad = ladder(s.cls);
    for (let i = 1; i <= LOOKAHEAD; i++) {
      const r = lad[s.rank + i];
      if (!r) break;
      for (const [k, n0] of Object.entries(r.req)) {
        const n = reqFor(k, n0);
        if (skill(s, k) >= n) continue;
        if (k === 'runway') need.add('biz');
        else if (k === 'technical') { need.add('bench'); need.add('data'); need.add('clinical'); }
        else for (const [fk, sk] of Object.entries(FOCUS_SKILL)) if (sk === k) need.add(fk);
      }
    }
    return need;
  }

  // The quarterly menu: your class's core actions, Push the Program and Rest are always there; other
  // actions appear once you have some skill in them, or when an upcoming promotion needs them.
  function availableFocus(s) {
    const bg = C().backgrounds[s.cls];
    const need = neededFocuses(s);
    const out = [];
    for (const key of FOCUS_ORDER) {
      const core = bg.core.includes(key);
      let reason = '';
      if (key === 'fundraise') { if (s.runway >= FUNDRAISE_BELOW) continue; reason = core ? 'core' : ''; }
      else if (key === 'profile') { if (s.puzzle) continue; } // puzzles keep the actions they were solved with
      else if (key === 'rest' || key === 'program' || core) reason = core ? 'core' : '';
      else if (need.has(key)) reason = 'needed';
      else if ((s.stats[FOCUS_SKILL[key]] || 0) >= OPEN_AT) reason = 'open';
      else continue;
      out.push({ key, ...FOCUS[key], cost: focusCost(s, key), core, needed: reason === 'needed', outside: !core && !['rest', 'program', 'fundraise', 'profile'].includes(key) && focusCost(s, key) >= 16, lowRunway: key === 'fundraise' && s.runway < 35 });
    }
    // core actions first, then the rest in a stable order
    return out.sort((a, b) => (b.core - a.core) || (FOCUS_ORDER.indexOf(a.key) - FOCUS_ORDER.indexOf(b.key)));
  }

  // ---------------------------------------------------------------- focus actions
  // Skill-training actions share one shape: a DC 10 check, +1 skill (+2 on a roll of 15+), +2 reputation.
  // Technical ones also nudge the program (more for the class whose specialty it is). Each line is
  // [setup, text on a strong roll, text otherwise].
  const TRAINING = {
    bench: { stat: 'science', program: true, lines: [
      ['You spend the quarter at the bench.', 'A clean, beautiful gel. Even the PI stops to look.', 'Long days, small wins.'],
      ['You run the assay six times.', 'The sixth run is the good one.', 'The results are consistent, if unspectacular.'],
    ] },
    data: { stat: 'data', program: true, lines: [
      ['You spend the quarter in notebooks and pipelines.', 'A surprising pattern emerges in the heatmap.', 'Cleaning data is 80% of the job.'],
      ['You refactor the analysis code.', 'Runtime drops from eight hours to eight minutes.', 'It runs. Mostly.'],
    ] },
    clinical: { stat: 'clinical', program: true, lines: [
      ['You spend the quarter on site visits and protocol calls.', 'A coordinator tells you yours is the only monitoring report she actually reads.', 'Forty-one signatures chased, thirty-nine caught.'],
      ['You sit in on patient visits and enrollment reviews.', 'A patient thanks you by name. You keep the note.', 'The clinic runs on coffee and stubbornness.'],
    ] },
    network: { stat: 'network', contacts: true, lines: [
      ['You spend the quarter on coffees and conference hallways.', 'Someone remembers your name from three years ago.', 'A few nice conversations, a lot of small talk.'],
      ['You attend an industry dinner.', 'You end up seated next to a partner at a top fund.', 'The chicken was dry, but the people were interesting.'],
    ] },
    lead: { stat: 'leadership', lines: [
      ['You spend the quarter on one-on-ones and career conversations.', 'Someone tells you it was the best manager feedback they have ever gotten.', 'Progress, one difficult conversation at a time.'],
      ['You coach a junior colleague through a rough patch.', 'They get promoted. They credit you.', 'They feel supported, and you feel drained.'],
    ] },
  };

  function applyFocus(s, key) {
    const cost = focusCost(s, key);
    let text, fx;

    const train = TRAINING[key];
    if (train) {
      // Practice does not always stick: the skill grows only on a successful roll (d20 + your specialty bonus
      // against trainBase; the skill itself does not help you get better at it), +2 on a natural 18+.
      const r = roll(s, train.stat, 10);
      const learned = deterministic ? true : r.die === 20 || (r.die !== 1 && r.die + (r.mod - skill(s, train.stat)) >= TUNING.trainBase);
      const extra = learned && r.die >= (deterministic ? 15 : 18) ? 1 : 0;
      fx = { [train.stat]: learned ? 1 + extra : 0, rep: 2, energy: -cost };
      if (train.program) fx.program = s.cls === key ? 3 : 1;
      if (train.contacts) fx.contacts = r.ok ? 1 : 0;
      const [setup, strong, usual] = pick(train.lines);
      text = `${setup} ${!learned ? 'It does not quite click this quarter.' : extra ? strong : usual}`;
    } else if (key === 'profile') {
      // Your specialty or your network carries the talk; senior people's visibility is worth more.
      const sig = C().backgrounds[s.cls].signature;
      const stat = s.stats.network > s.stats[sig] ? 'network' : sig;
      const r = roll(s, stat, 11 + s.rank);
      const again = s.lastProfile === s.quarter - 1;
      let gain = r.ok ? Math.round(TUNING.profileBase + TUNING.profileStep * s.rank) + (r.crit ? 3 : 0) : 1;
      if (again) gain = Math.ceil(gain / 2);
      s.lastProfile = s.quarter;
      fx = { rep: gain, network: r.ok && r.die >= 17 ? 1 : 0, energy: -cost };
      const venue = s.rank <= 1
        ? pick([`You present your work at the department meeting.`, `You give the lunch-and-learn nobody else volunteered for.`])
        : s.rank <= 3
          ? pick([`You present at a conference session.`, `You write up the work as a paper and present it to the leadership team.`])
          : pick([`You keynote an industry meeting.`, `You walk the board through the strategy, without notes.`]);
      text = `${venue} ${r.ok ? (r.crit ? 'People are still talking about it a week later.' : 'It lands. Your name comes up in rooms you are not in.') : 'It goes fine. Fine is forgettable.'}${again ? ' (Some of the audience saw your last one.)' : ''}`;
    } else if (key === 'fundraise') {
      // Business or Network, whichever you are better at, carries the pitch; later-stage programs raise more.
      const stat = s.stats.network > s.stats.business ? 'network' : 'business';
      const r = roll(s, stat, 12);
      const stage = stageOf(s.program);
      const raised = rv(4, 7) + Math.round(stage * 1.5) + (r.ok ? 5 : 0) + (r.crit ? 3 : 0) + (s.cls === 'business' ? 3 : 0);
      fx = { runway: raised, rep: r.ok ? 2 : 0, business: r.ok && r.die >= 15 ? 1 : 0, energy: -cost };
      const pitch = stage <= 1
        ? `You pitch angels and early funds on the science and the team.`
        : stage === 2
          ? `You pitch a crossover round on a clean IND-enabling package.`
          : stage <= 4
            ? `You pitch on real clinical data, which makes every investor much friendlier.`
            : `You pitch on late-stage data and a clear path to approval. Investors return your calls, some within the hour.`;
      text = `${pitch} ${r.ok ? (r.crit ? 'A lead investor commits at the end of the first meeting.' : 'A term sheet arrives after a handful of calls.') : 'Most of the meetings end in "keep us posted", but a small check arrives.'}`;
    } else if (key === 'biz') {
      const r = roll(s, 'business', 12);
      const bonus = s.cls === 'business' ? 4 : 0;
      fx = { business: 1, rep: 2, runway: (r.ok ? 10 : 4) + bonus, energy: -cost };
      text = pick([
        `You spend the quarter on financial models and partner calls. ${r.ok ? 'A small licensing deal lands.' : 'A promising lead cools off.'}`,
        `You build the budget deck. ${r.ok ? 'Finance is impressed by your discipline.' : 'Finance sends it back with 43 comments.'}`,
      ]);
    } else if (key === 'program') {
      // Business folk move the program with deals, partners and CROs instead of lab or code.
      const drive = s.cls === 'business' ? Math.floor(s.stats.business * 0.75) : skill(s, 'technical');
      let gain = rv(2, 4) + Math.floor(drive / 4) + Math.floor(s.rank / 2);
      const strapped = s.runway < 20;
      if (strapped) gain = Math.ceil(gain / 2);
      fx = { program: gain, rep: 2, energy: -cost };
      const stage = stageOf(s.program);
      const flavor = stage <= 1
        ? pick([`You chase the next round of compounds and assay data.`, `You push the medicinal chemists and the biologists into the same room.`])
        : stage === 2
          ? pick([`You march the candidate through toxicology, formulation and the IND checklist.`, `You herd the IND-enabling studies toward the finish line.`])
          : pick([`You push enrollment, monitoring and the next data cut.`, `You keep the sites, the CRO and the regulators pointed the same way.`]);
      text = `${flavor} ${strapped ? 'Low cash slows everything down.' : 'Timelines shorten, and the team believes.'}`;
    } else {
      fx = { energy: 35 };
      text = pick([
        `You take a week off. You remember what sunlight feels like.`,
        `You turn off Slack, sleep eight hours, and remember you have hobbies.`,
      ]);
    }
    const lines = applyFx(s, fx);
    return { text, effects: lines, key };
  }

  // ---------------------------------------------------------------- events
  // A class "track" event is open to that class from the start, and to everyone else
  // once they have built the matching skill (e.unlock, default 6).
  const TRACK_SKILL = { bench: 'science', data: 'data', clinical: 'clinical', business: 'business' };
  function trackOpen(s, e) {
    if (!e.track || e.track === s.cls) return true;
    return (s.stats[TRACK_SKILL[e.track]] || 0) >= (e.unlock || 6);
  }
  // Events tied to a pipeline phase are common while the drug program is in that phase and rare outside it,
  // so the story shifts from chemistry and assays to trials and filings as the pipeline advances.
  const PHASE_IN = 3;
  const PHASE_OUT = 0.12;
  function phaseFactor(s, e) {
    if (!e.phase) return 1;
    const [lo, hi] = C().phases[e.phase];
    const st = stageOf(s.program);
    return st >= lo && st <= hi ? PHASE_IN : PHASE_OUT;
  }
  // Events you have already met are much rarer than fresh ones (and rarer still the more often you have met
  // them), so repeats wait until most of what fits your rank and phase has come up.
  const SEEN_FACTOR = 0.08;
  function eventWeight(s, e) {
    let w = (e.weight || 1) * phaseFactor(s, e);
    if (e.track && e.track === s.cls && s.rank <= 3) w *= 2.5; // early careers lean on your class
    const times = +s.seen[e.id] || 0; // older saves stored `true`, which counts as once
    if (times) w *= Math.pow(SEEN_FACTOR, Math.min(times, 3));
    return w;
  }

  function drawEvent(s) {
    const eligible = (ignoreRecent) => C().events.filter((e) =>
      s.rank >= e.min && s.rank <= e.max &&
      !(e.once && s.seen[e.id]) &&
      (ignoreRecent || !s.recent.includes(e.id)) &&
      trackOpen(s, e) &&
      (!e.cond || e.cond(s)));
    let pool = eligible(false);
    if (!pool.length) pool = eligible(true);
    const total = pool.reduce((sum, e) => sum + eventWeight(s, e), 0);
    let r = rand() * total;
    let chosen = pool[pool.length - 1];
    for (const e of pool) { r -= eventWeight(s, e); if (r <= 0) { chosen = e; break; } }
    s.seen[chosen.id] = (+s.seen[chosen.id] || 0) + 1;
    s.recent.push(chosen.id);
    if (s.recent.length > 16) s.recent.shift();
    return chosen;
  }

  // A choice that can end in an integrity scandal (any outcome with fx.integrity).
  const riskyChoice = (ch) => [ch.res, ch.ok, ch.bad].some((o) => o && o.fx && o.fx.integrity);

  function resolveChoice(s, ev, idx) {
    const ch = ev.choices[idx];
    if (s.puzzle && riskyChoice(ch)) s.puzzle.cornerCut = true; // puzzles must be won cleanly
    let r = null;
    let outcome;
    if (ch.check) {
      r = roll(s, ch.check.stat, ch.check.dc);
      outcome = r.ok ? ch.ok : ch.bad;
    } else {
      outcome = ch.res;
    }
    const effects = applyFx(s, outcome.fx, { fromEvent: true });
    s.log.push({ q: s.quarter, title: ev.title, result: r ? (r.ok ? 'success' : 'setback') : 'done' });
    if (s.log.length > 40) s.log.shift();
    return { roll: r, text: outcome.text, effects, ok: r ? r.ok : null };
  }

  // ---------------------------------------------------------------- promotion
  function requirements(s) {
    const next = ladder(s.cls)[s.rank + 1];
    if (!next) return [];
    const list = [{ label: 'Reputation', need: next.rep, have: s.rep, ok: s.rep >= next.rep }];
    for (const [k, n0] of Object.entries(next.req)) {
      const n = reqFor(k, n0);
      const have = skill(s, k);
      list.push({ label: k === 'technical' ? 'Top technical skill' : LABEL[k], need: n, have, ok: have >= n });
    }
    const best = s.bestStage || 0; // the furthest any of your programs has reached
    if (next.stage > 0) {
      list.push({
        label: 'Pipeline reached: ' + C().stages[next.stage].name, need: next.stage, have: best, ok: best >= next.stage, stage: true,
      });
    }
    return list;
  }

  // Moving to another field (after a layoff, or an internal transfer). You keep your skills, reputation and history.
  // You keep your rung if you already meet the new ladder's skill requirements for it; otherwise you start one lower.
  function pivotRank(s, cls) {
    const rung = ladder(cls)[s.rank];
    const fits = Object.entries(rung.req).every(([k, n]) => skill(s, k) >= reqFor(k, n));
    return fits || s.rank === 0 ? s.rank : s.rank - 1;
  }
  function switchClass(s, cls) {
    const from = s.cls;
    const rank = pivotRank(s, cls);
    s.cls = cls;
    s.rank = rank;
    s.rankSince = s.quarter;
    s.sponsoredAt = null;
    s.flags.pivoted = (s.flags.pivoted || 0) + 1;
    return { from, to: cls, rank, title: ladder(cls)[rank].title };
  }

  // Reputation a sponsor adds each quarter: a share of the gap between this role's and the next role's
  // reputation bar, but only while every other requirement for the next role is met. Not in puzzles.
  function sponsorBonus(s) {
    const lad = ladder(s.cls);
    const next = lad[s.rank + 1];
    if (!next || s.puzzle || !TUNING.sponsor) return 0;
    const reqs = requirements(s);
    if (reqs[0].ok || !reqs.slice(1).every((r) => r.ok)) return 0;
    return Math.max(1, Math.round((next.rep - lad[s.rank].rep) * TUNING.sponsor));
  }

  // ---------------------------------------------------------------- end of quarter
  function score(s) {
    const skills = SKILLS.reduce((sum, k) => sum + s.stats[k], 0);
    return s.rank * 150 + s.rep + s.program * 2 + skills * 4 +
      (s.approvals || 0) * 200 + (s.rank === ladder(s.cls).length - 1 ? 500 : 0);
  }

  function approvedLine(s, none) {
    const n = s.approvals || 0;
    if (!n) return none;
    return n === 1 ? `A drug you helped build is on pharmacy shelves, helping patients. That is the whole point.`
      : `${n} drugs you helped build are on pharmacy shelves, helping patients. That is the whole point.`;
  }

  function ending(s, type) {
    const rankTitle = ladder(s.cls)[s.rank].title;
    const years = Math.floor((s.quarter - 1) / 4);
    const base = { type, score: score(s), rank: rankTitle, years };
    if (type === 'win') {
      return { ...base, title: 'You made it to the corner office!', art: 'crown', win: true,
        paras: [
          `After ${years} years you are CEO. The lab coat hangs behind the door, next to a framed photo of that first, failed gel.`,
          approvedLine(s, `Your pipeline is full of promise. There is always another program.`),
        ] };
    }
    if (type === 'burnout') {
      return { ...base, title: 'Burnout', art: 'skull',
        paras: [
          `You collapsed, again. This time you did not go back.`,
          `You now run a small goat farm and think about statistics only when the goats do something surprising. Some of your old coworkers visit; they are all jealous.`,
        ] };
    }
    if (type === 'integrity') {
      return { ...base, title: 'Reputation in Ruins', art: 'handout',
        paras: [
          `After three integrity scandals no lab, company or recruiter will return your calls.`,
          `You spend some time consulting, some time writing an essay about ethics, and quite a bit of time thinking about what you would do differently.`,
        ] };
    }
    return { ...base, title: 'Retirement', art: 'beach',
      paras: [
        `After thirty years in biotech you retire as a ${rankTitle}.`,
        approvedLine(s, `You did not get a drug across the finish line, but you helped many who did.`),
      ] };
  }

  // Advances the calendar. Returns { forced, ended } where forced may be {type:'burnout'|'layoff', ...}.
  function endQuarter(s) {
    const res = { notes: [], forced: null };

    // Burnout is checked before the quarterly rest
    if (s.energy <= 0) {
      s.counters.burnouts += 1;
      if (s.counters.burnouts >= 2) {
        s.ended = ending(s, 'burnout');
        return res;
      }
      s.quarter += 2;
      s.energy = 70;
      s.rep = Math.max(0, s.rep - 8);
      res.forced = { type: 'burnout' };
    } else {
      s.quarter += 1;
      s.energy = clamp(s.energy + TUNING.regen, 0, 100);
    }

    s.runway = clamp(s.runway - TUNING.burn, 0, 100);

    if (s.counters.integrity >= 3) {
      s.ended = ending(s, 'integrity');
      return res;
    }
    if (s.quarter > MAX_QUARTERS) {
      s.ended = ending(s, 'retire');
      return res;
    }
    if (s.failedAt || s.program >= 100) startNextProgram(s);
    if (!res.forced && s.runway <= 0) res.forced = { type: 'layoff', event: C().systemEvents.layoff };

    // Sponsorship: once you meet everything for the next role except reputation, someone senior starts making
    // the case for you, so the last stretch of reputation comes faster.
    const backing = sponsorBonus(s);
    if (backing) {
      if (s.sponsoredAt !== s.rank) { s.sponsoredAt = s.rank; s.pending.push({ type: 'sponsor', rep: backing }); }
      s.rep += backing;
    }

    // Promotion if every requirement is met and you have spent two quarters in the role
    if (s.rank < ladder(s.cls).length - 1 && s.quarter - s.rankSince >= 2 && requirements(s).every((r) => r.ok)) {
      s.rank += 1;
      s.rankSince = s.quarter;
      s.energy = clamp(s.energy + 15, 0, 100);
      s.pending.push({ type: 'promotion', rank: s.rank });
      if (s.rank === ladder(s.cls).length - 1) s.ended = ending(s, 'win');
    }
    return res;
  }


  // ---------------------------------------------------------------- Situational Awareness (puzzles)
  // A puzzle starts from a saved position with the next events scripted, and a goal to reach within N quarters.
  // A goal combines any of these (all must hold):
  //   { rank } reach that rung of your ladder | { stage } a program reaches that stage |
  //   { skill: { leadership: 8 } } raise skills to those levels |
  //   { runway } / { energy } finish the last quarter with at least that much (judged only at the end) |
  //   { minRunway } / { minEnergy } never end a quarter below that much (losing the moment you do).
  // Burning out, running out of cash, an integrity scandal or a failed readout loses the puzzle immediately.
  function puzzleStart(p) {
    const s = migrate(JSON.parse(JSON.stringify(p.start)));
    s.pending = []; s.log = []; s.recent = []; s.seen = {}; s.turn = null; s.ended = null;
    s.puzzle = { id: p.id, startQuarter: s.quarter, integrity: s.counters.integrity, burnouts: s.counters.burnouts, failures: s.failures || 0, jobs: s.counters.jobs, programNo: s.programNo, approvals: s.approvals || 0 };
    return s;
  }
  const puzzleTurn = (s) => s.quarter - s.puzzle.startQuarter; // quarters already played

  // Stage the puzzle's program has reached (an approval starts the next program, so count it as stage 6).
  function stageReached(s) {
    const z = s.puzzle;
    if (!z || s.programNo === z.programNo) return s.maxStage;
    return s.approvals > z.approvals ? C().stages.length - 1 : 0;
  }

  function goalMet(s, goal) {
    if (goal.rank != null && s.rank < goal.rank) return false;
    if (goal.stage != null && stageReached(s) < goal.stage) return false;
    if (goal.runway != null && s.runway < goal.runway) return false;
    if (goal.energy != null && s.energy < goal.energy) return false;
    for (const [k, n] of Object.entries(goal.skill || {})) if ((s.stats[k] || 0) < n) return false;
    return true;
  }
  // Goals judged only after the last quarter (how much you finish with), so the puzzle always runs its full length.
  const goalAtEnd = (goal) => goal.runway != null || goal.energy != null;

  // 'win', 'lose' (with a reason) or 'ongoing'. Checked after each quarter ends.
  function puzzleStatus(s, p) {
    const z = s.puzzle;
    if (s.counters.burnouts > z.burnouts) return { result: 'lose', reason: 'You burned out.' };
    if (s.counters.integrity > z.integrity) return { result: 'lose', reason: 'An integrity scandal ended your chances.' };
    if (z.cornerCut) return { result: 'lose', reason: 'You cut a corner. It might even have worked, but a puzzle win has to be clean.' };
    if (s.counters.jobs > z.jobs || s.runway <= 0) return { result: 'lose', reason: 'The company ran out of cash.' };
    if ((s.failures || 0) > z.failures) return { result: 'lose', reason: 'The program failed its readout.' };
    if (p.goal.minRunway != null && s.runway < p.goal.minRunway) return { result: 'lose', reason: `Runway fell below ${p.goal.minRunway}.` };
    if (p.goal.minEnergy != null && s.energy < p.goal.minEnergy) return { result: 'lose', reason: `Your energy fell below ${p.goal.minEnergy}.` };
    if (goalMet(s, p.goal) && (!goalAtEnd(p.goal) || puzzleTurn(s) >= p.turns)) return { result: 'win' };
    if (puzzleTurn(s) >= p.turns) return { result: 'lose', reason: 'You ran out of time.' };
    return { result: 'ongoing' };
  }

  // One full quarter in deterministic mode: focus, the scripted event and choice, end of quarter.
  function puzzleStep(s, p, focusKey, choiceIdx) {
    const ev = C().events.find((e) => e.id === p.script[puzzleTurn(s)]);
    applyFocus(s, focusKey);
    resolveChoice(s, ev, choiceIdx);
    endQuarter(s);
    s.pending.length = 0;
    return puzzleStatus(s, p);
  }

  const timeLabel = (s) => `Age ${START_AGE + Math.floor((s.quarter - 1) / 4)} - Year ${Math.floor((s.quarter - 1) / 4) + 1}, Q${((s.quarter - 1) % 4) + 1}`;

  BR.engine = {
    FOCUS, SKILLS, LABEL, MAX_QUARTERS, LOW_ENERGY, ladder, TUNING, checkOdds, setDifficulty,
    setRng(fn) { rand = fn || Math.random; },
    setDeterministic(on) { deterministic = !!on; },
    isDeterministic: () => deterministic,
    puzzleStart, puzzleTurn, puzzleStatus, puzzleStep, goalMet, goalAtEnd, stageReached, riskyChoice,
    newGame, migrate, applyFx, sponsorBonus, pivotRank, switchClass, availableFocus, focusCost, roll, applyFocus, drawEvent, resolveChoice, requirements, endQuarter,
    stageOf, skill, score, timeLabel, trackOpen, eventWeight, phaseFactor, gateOdds,
  };
  BR.engine.setDifficulty('standard');
})(typeof window !== 'undefined' ? window : globalThis);
