/* Game rules. Pure state-in / state-out logic with no DOM, so it can be simulated in Node. */
(function (root) {
  'use strict';
  const BR = (root.BR = root.BR || {});
  const C = () => BR.content;

  let rand = Math.random;
  const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const SKILLS = ['science', 'data', 'network', 'leadership', 'business'];
  const SKILL_CAP = 20;
  const MAX_QUARTERS = 120; // thirty-year career
  const START_AGE = 27;
  const LOW_ENERGY = 25;
  const PROGRAM_PACE = 0.6; // scales every positive program gain; a drug should take a career
  const EVENT_SKILL_CHANCE = 0.5; // chance an event's skill point actually sticks

  const LABEL = {
    science: 'Science', data: 'Data', network: 'Network', leadership: 'Leadership',
    business: 'Business', technical: 'Science/Data', energy: 'Energy', rep: 'Reputation',
    runway: 'Runway', program: 'Program',
  };

  const FOCUS = {
    bench: { label: 'Bench Work', cost: 12, desc: 'Run experiments. Builds Science and nudges the program forward.' },
    data: { label: 'Crunch Data', cost: 12, desc: 'Analyze, model, visualize. Builds Data and nudges the program forward.' },
    network: { label: 'Network', cost: 8, desc: 'Coffees, conferences and LinkedIn. Builds Network and reputation.' },
    lead: { label: 'Lead & Mentor', cost: 10, desc: 'Grow your team. Builds Leadership and reputation.' },
    biz: { label: 'Business Development', cost: 10, desc: 'Deals, budgets, pitches. Builds Business and company runway.' },
    program: { label: 'Push the Program', cost: 15, desc: 'Drive the drug program toward the clinic. Big program progress.' },
    rest: { label: 'Take a Breather', cost: 0, desc: 'Sleep, sunlight, and a vacation day. Restores a lot of Energy.' },
  };

  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const sign = (n) => (n > 0 ? '+' : '') + n;

  function stageOf(progress) {
    let idx = 0;
    C().stages.forEach((st, i) => { if (progress >= st.at) idx = i; });
    return idx;
  }

  // The career ladder for a class (all ladders have the same number of rungs).
  const ladder = (cls) => C().ladders[cls];

  // Value for checks and requirements: a skill, 'technical' (better of Science and Data), or 'runway'.
  function skill(s, key) {
    if (key === 'technical') return Math.max(s.stats.science, s.stats.data);
    if (key === 'runway') return s.runway;
    return s.stats[key];
  }

  function newGame(name, classKey) {
    const bg = C().backgrounds[classKey];
    return {
      v: 2, name: (name || 'Dr. Anon').trim().slice(0, 24), cls: classKey,
      quarter: 1, rank: 0, rankSince: 1,
      stats: { ...bg.stats },
      energy: 100, rep: 0, runway: 60, program: 0, maxStage: 0,
      flags: {}, seen: {}, recent: [],
      counters: { burnouts: 0, integrity: 0, contacts: 0, jobs: 1 },
      pending: [], log: [], ended: null,
    };
  }

  // ---------------------------------------------------------------- effects
  function checkStage(s) {
    const stage = stageOf(s.program);
    while (s.maxStage < stage) {
      s.maxStage += 1;
      const bonus = 4 * s.maxStage;
      s.rep += bonus;
      if (s.maxStage === C().stages.length - 1) s.flags.approved = true;
      s.pending.push({ type: 'milestone', stage: s.maxStage, rep: bonus });
    }
  }

  // opts.fromEvent: skill points from events are only sometimes earned, so focus actions matter.
  function applyFx(s, fx, opts) {
    const lines = [];
    fx = fx || {};
    opts = opts || {};
    const bump = (label, before, after) => { if (after !== before) lines.push(`${label} ${sign(after - before)}`); };

    for (const k of SKILLS) {
      if (!fx[k]) continue;
      if (opts.fromEvent && fx[k] > 0 && rand() >= EVENT_SKILL_CHANCE) continue;
      const before = s.stats[k];
      s.stats[k] = clamp(before + fx[k], 0, SKILL_CAP);
      bump(LABEL[k], before, s.stats[k]);
    }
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
    if (fx.rep) { const b = s.rep; s.rep = Math.max(0, b + fx.rep); bump(LABEL.rep, b, s.rep); }
    if (fx.runway) { const b = s.runway; s.runway = clamp(b + fx.runway, 0, 100); bump(LABEL.runway, b, s.runway); }
    if (fx.program) {
      const gain = fx.program > 0 ? Math.max(1, Math.round(fx.program * PROGRAM_PACE)) : fx.program;
      const b = s.program; s.program = clamp(b + gain, 0, 100); bump(LABEL.program, b, s.program);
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
  function roll(s, stat, dc) {
    const die = ri(1, 20);
    const sig = C().backgrounds[s.cls].signature;
    const sigBonus = stat === sig || (stat === 'technical' && (sig === 'science' || sig === 'data')) ? 1 : 0;
    const tired = s.energy < LOW_ENERGY ? -2 : 0;
    const mentor = s.flags.mentor ? 1 : 0;
    const mod = skill(s, stat) + sigBonus + tired + mentor;
    const total = die + mod;
    const ok = die === 20 || (die !== 1 && total >= dc);
    return { stat, die, mod, total, dc, ok, crit: die === 20, fumble: die === 1, tired: tired < 0 };
  }

  // ---------------------------------------------------------------- focus actions
  function applyFocus(s, key) {
    const f = FOCUS[key];
    let text, fx;

    if (key === 'bench') {
      const r = roll(s, 'science', 10);
      const extra = r.ok && r.die >= 15 ? 1 : 0;
      fx = { science: 1 + extra, rep: 2, program: s.cls === 'bench' ? 3 : 1, energy: -f.cost };
      text = pick([
        `You spend the quarter at the bench. ${extra ? 'A clean, beautiful gel. Even the PI stops to look.' : 'Long days, small wins.'}`,
        `You run the assay six times. ${extra ? 'The sixth run is the good one.' : 'The results are consistent, if unspectacular.'}`,
      ]);
    } else if (key === 'data') {
      const r = roll(s, 'data', 10);
      const extra = r.ok && r.die >= 15 ? 1 : 0;
      fx = { data: 1 + extra, rep: 2, program: s.cls === 'data' ? 3 : 1, energy: -f.cost };
      text = pick([
        `You spend the quarter in notebooks and pipelines. ${extra ? 'A surprising pattern emerges in the heatmap.' : 'Cleaning data is 80% of the job.'}`,
        `You refactor the analysis code. ${extra ? 'Runtime drops from eight hours to eight minutes.' : 'It runs. Mostly.'}`,
      ]);
    } else if (key === 'network') {
      const r = roll(s, 'network', 10);
      const extra = r.ok && r.die >= 15 ? 1 : 0;
      fx = { network: 1 + extra, rep: 1, energy: -f.cost, contacts: r.ok ? 1 : 0 };
      text = pick([
        `You spend the quarter on coffees and conference hallways. ${extra ? 'Someone remembers your name from three years ago.' : 'A few nice conversations, a lot of small talk.'}`,
        `You attend an industry dinner. ${extra ? 'You end up seated next to a partner at a top fund.' : 'The chicken was dry, but the people were interesting.'}`,
      ]);
    } else if (key === 'lead') {
      const r = roll(s, 'leadership', 10);
      const extra = r.ok && r.die >= 15 ? 1 : 0;
      fx = { leadership: 1 + extra, rep: 2, energy: -f.cost };
      text = pick([
        `You spend the quarter on one-on-ones and career conversations. ${extra ? 'Someone tells you it was the best manager feedback they have ever gotten.' : 'Progress, one difficult conversation at a time.'}`,
        `You coach a junior colleague through a rough patch. ${extra ? 'They get promoted. They credit you.' : 'They feel supported, and you feel drained.'}`,
      ]);
    } else if (key === 'biz') {
      const r = roll(s, 'business', 12);
      const bonus = s.cls === 'business' ? 4 : 0;
      fx = { business: 1, rep: 1, runway: (r.ok ? 10 : 4) + bonus, energy: -f.cost };
      text = pick([
        `You spend the quarter on financial models and partner calls. ${r.ok ? 'A small licensing deal lands.' : 'A promising lead cools off.'}`,
        `You build the budget deck. ${r.ok ? 'Finance is impressed by your discipline.' : 'Finance sends it back with 43 comments.'}`,
      ]);
    } else if (key === 'program') {
      // Business folk move the program with deals, partners and CROs instead of lab or code.
      const drive = s.cls === 'business' ? Math.floor(s.stats.business * 0.75) : skill(s, 'technical');
      let gain = ri(2, 4) + Math.floor(drive / 4) + Math.floor(s.rank / 2);
      const strapped = s.runway < 20;
      if (strapped) gain = Math.ceil(gain / 2);
      fx = { program: gain, rep: 2, energy: -f.cost };
      text = `You drive the drug program hard this quarter. ${strapped ? 'Low cash slows everything down.' : 'Timelines shorten, and the team believes.'}`;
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
  const TRACK_SKILL = { bench: 'science', data: 'data', business: 'business' };
  function trackOpen(s, e) {
    if (!e.track || e.track === s.cls) return true;
    return s.stats[TRACK_SKILL[e.track]] >= (e.unlock || 6);
  }
  function eventWeight(s, e) {
    let w = e.weight || 1;
    if (e.track && e.track === s.cls && s.rank <= 3) w *= 2.5; // early careers lean on your class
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
    s.seen[chosen.id] = true;
    s.recent.push(chosen.id);
    if (s.recent.length > 12) s.recent.shift();
    return chosen;
  }

  function resolveChoice(s, ev, idx) {
    const ch = ev.choices[idx];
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
    for (const [k, n] of Object.entries(next.req)) {
      const have = skill(s, k);
      list.push({ label: LABEL[k], need: n, have, ok: have >= n });
    }
    const stage = stageOf(s.program);
    if (next.stage > 0) {
      list.push({
        label: 'Program: ' + C().stages[next.stage].name, need: next.stage, have: stage, ok: stage >= next.stage, stage: true,
      });
    }
    return list;
  }

  // ---------------------------------------------------------------- end of quarter
  function score(s) {
    const skills = SKILLS.reduce((sum, k) => sum + s.stats[k], 0);
    return s.rank * 150 + s.rep + s.program * 2 + skills * 4 +
      (s.flags.approved ? 200 : 0) + (s.rank === ladder(s.cls).length - 1 ? 500 : 0);
  }

  function ending(s, type) {
    const rankTitle = ladder(s.cls)[s.rank].title;
    const years = Math.floor((s.quarter - 1) / 4);
    const base = { type, score: score(s), rank: rankTitle, years };
    if (type === 'win') {
      return { ...base, title: 'You made it to the corner office!', art: 'crown', win: true,
        paras: [
          `After ${years} years you are CEO. The lab coat hangs behind the door, next to a framed photo of that first, failed gel.`,
          s.flags.approved ? `The drug you built is helping patients today. That is the whole point.` : `Your pipeline is full of promise. There is always another program.`,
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
        s.flags.approved ? `A drug you helped build is on pharmacy shelves. Not many people can say that.` : `You did not get a drug across the finish line, but you helped many who did.`,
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
      s.energy = clamp(s.energy + 8, 0, 100);
    }

    s.runway = clamp(s.runway - 3, 0, 100);

    if (s.counters.integrity >= 3) {
      s.ended = ending(s, 'integrity');
      return res;
    }
    if (s.quarter > MAX_QUARTERS) {
      s.ended = ending(s, 'retire');
      return res;
    }
    if (!res.forced && s.runway <= 0) res.forced = { type: 'layoff', event: C().systemEvents.layoff };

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

  const timeLabel = (s) => `Age ${START_AGE + Math.floor((s.quarter - 1) / 4)} - Year ${Math.floor((s.quarter - 1) / 4) + 1}, Q${((s.quarter - 1) % 4) + 1}`;

  BR.engine = {
    FOCUS, SKILLS, LABEL, MAX_QUARTERS, LOW_ENERGY, ladder,
    setRng(fn) { rand = fn || Math.random; },
    newGame, applyFx, roll, applyFocus, drawEvent, resolveChoice, requirements, endQuarter,
    stageOf, skill, score, timeLabel, trackOpen, eventWeight,
  };
})(typeof window !== 'undefined' ? window : globalThis);
