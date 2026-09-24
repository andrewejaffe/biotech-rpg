/* Situational Awareness: puzzle solver and finder.
 *
 * Load after the game scripts (art.js, gen/content.js, content.js, engine.js) and tools/simulate.js (it reuses
 * seeded(), smartFocus() and bestChoice()). New puzzles go in content/puzzles.json.
 *   solvePuzzle(p, n)      shortest winning line within n quarters, or null (deterministic engine)
 *   puzzleStats(p)         { minTurns, solution, randomWin, firstMoves, winningFirstMoves }
 *   findPuzzles(opts)      replays seeded careers, snapshots every quarter with the events that really came next,
 *                          and keeps positions where a win exists but random play almost never finds it.
 * A move is [focusKey, choiceIndex] for one quarter.
 */

function clonePuzzleState(s) {
  return typeof structuredClone === 'function' ? structuredClone(s) : JSON.parse(JSON.stringify(s));
}

function puzzleMoves(s, p) {
  const E = globalThis.BR.engine;
  const ev = globalThis.BR.content.events.find((e) => e.id === p.script[E.puzzleTurn(s)]);
  const moves = [];
  for (const f of E.availableFocus(s)) for (let c = 0; c < ev.choices.length; c++) moves.push([f.key, c]);
  return moves;
}

function stateKey(s) {
  const E = globalThis.BR.engine;
  return E.puzzleTurn(s) + '|' + JSON.stringify([s.rank, s.rankSince, s.stats, s.energy, s.rep, s.runway, s.program, s.maxStage,
    s.programNo, s.approvals, s.failures, s.failedAt, s.pipelineBoost, s.counters, s.flags]);
}

// Depth-first search for a winning line of at most n quarters. Losing positions are memoized.
function solvePuzzle(p, n, budget) {
  const E = globalThis.BR.engine;
  E.setDeterministic(true);
  E.setDifficulty('standard');
  const lost = new Set();
  let nodes = 0;
  const limit = budget || 400000;
  const search = (s) => {
    if (E.puzzleTurn(s) >= n) return null;
    const key = stateKey(s);
    if (lost.has(key)) return null;
    for (const [f, c] of puzzleMoves(s, p)) {
      if (++nodes > limit) throw new Error('budget');
      const t = clonePuzzleState(s);
      const st = E.puzzleStep(t, { ...p, turns: n }, f, c);
      if (st.result === 'win') return [[f, c]];
      if (st.result === 'lose') continue;
      const rest = search(t);
      if (rest) return [[f, c], ...rest];
    }
    lost.add(key);
    return null;
  };
  try {
    return search(E.puzzleStart(p));
  } finally {
    E.setDeterministic(false);
  }
}

// How forgiving is the position? Random play win rate and how many first moves still lead to a win.
function puzzleStats(p, samples) {
  const E = globalThis.BR.engine;
  let minTurns = null, solution = null;
  // A cash puzzle is judged only at the end, so its length is fixed.
  for (let n = p.goal.runway != null ? p.turns : 1; n <= p.turns; n++) {
    const line = solvePuzzle({ ...p, turns: n }, n);
    if (line) { minTurns = n; solution = line; break; }
  }
  E.setDeterministic(true);
  E.setDifficulty('standard');
  const pr = seeded(12345);
  let wins = 0;
  for (let i = 0; i < (samples || 400); i++) {
    const s = E.puzzleStart(p);
    let st = { result: 'ongoing' };
    while (st.result === 'ongoing') {
      const moves = puzzleMoves(s, p);
      const [f, c] = moves[Math.floor(pr() * moves.length)];
      st = E.puzzleStep(s, p, f, c);
    }
    if (st.result === 'win') wins++;
  }
  E.setDeterministic(false);
  // first moves that still win with best play afterwards
  let firstMoves = 0, winningFirstMoves = 0;
  if (minTurns) {
    const first = puzzleMoves(E.puzzleStart(p), p);
    firstMoves = first.length;
    for (const [f, c] of first) {
      E.setDeterministic(true);
      const s = E.puzzleStart(p);
      const st = E.puzzleStep(s, p, f, c);
      E.setDeterministic(false);
      if (st.result === 'win') { winningFirstMoves++; continue; }
      if (st.result === 'lose') continue;
      const sub = { ...p, start: s, script: p.script.slice(1), turns: p.turns - 1 };
      delete sub.start.puzzle;
      if (solvePuzzle(sub, p.turns - 1)) winningFirstMoves++;
    }
  }
  return { minTurns, solution, randomWin: wins / (samples || 400), firstMoves, winningFirstMoves };
}

// Plays a puzzle with a fixed policy: 'sensible' (the simulator's focus heuristic and best-looking event option)
// or 'push' (always push the program when possible, best-looking event option). Returns true on a win.
function baselineWins(p, policy) {
  const E = globalThis.BR.engine;
  E.setDeterministic(true);
  E.setDifficulty('standard');
  try {
    const s = E.puzzleStart(p);
    let st = { result: 'ongoing' };
    while (st.result === 'ongoing') {
      const ev = globalThis.BR.content.events.find((e) => e.id === p.script[E.puzzleTurn(s)]);
      const menu = E.availableFocus(s).map((f) => f.key);
      const focus = policy === 'push' && menu.includes('program') && s.energy > 20 ? 'program' : smartFocus(s);
      st = E.puzzleStep(s, p, menu.includes(focus) ? focus : menu[0], bestChoice(s, ev));
    }
    return st.result === 'win';
  } finally {
    E.setDeterministic(false);
  }
}

// Replays seeded careers with the average-player policy and returns promising puzzle positions: a win exists,
// random play rarely finds it, the natural lines ('sensible' and 'push') both lose, and few first moves still win.
function findPuzzles(opts) {
  const o = puzzleOptions(opts);
  const found = [];
  for (const cand of puzzleCandidates(o)) {
    const hit = evaluateCandidate(cand, o);
    if (hit) found.push(hit);
  }
  return found;
}

function puzzleOptions(opts) {
  return Object.assign({ seeds: 12, seedStart: 0, every: 2, maxTurns: 5, maxRandom: 0.12, maxFirst: 0.35,
    classes: Object.keys(globalThis.BR.content.backgrounds) }, opts);
}

// Every (position, goal) pair from the replayed careers. Cheap: no searching yet.
function puzzleCandidates(opts) {
  const { engine: E } = globalThis.BR;
  const o = puzzleOptions(opts);
  const out = [];
  for (const cls of o.classes) {
    for (let k = o.seedStart; k < o.seedStart + o.seeds; k++) {
      const seed = 5000 + k * 97 + cls.length;
      E.setDeterministic(false);
      E.setDifficulty('standard');
      E.setRng(seeded(seed));
      const s = E.newGame('You', cls, 'standard');
      const snaps = [];
      for (let g = 0; g < 120 && !s.ended; g++) {
        const snap = clonePuzzleState(s);
        E.applyFocus(s, smartFocus(s)); s.pending.length = 0;
        const ev = E.drawEvent(s);
        snaps.push({ snap, ev: ev.id });
        const dice = seeded(seed * 7 + s.quarter);
        E.resolveChoice(s, ev, dice() < 0.6 ? bestChoice(s, ev) : Math.floor(dice() * ev.choices.length)); s.pending.length = 0;
        const r = E.endQuarter(s); if (r.forced && r.forced.type === 'layoff') E.resolveChoice(s, r.forced.event, 0); s.pending.length = 0;
      }
      for (let i = 2; i + o.maxTurns < snaps.length; i += o.every) {
        const start = snaps[i].snap;
        if (start.failedAt) continue;
        Object.assign(start, { seen: {}, log: [], recent: [], pending: [], turn: null, ended: null, name: 'You' });
        const script = snaps.slice(i, i + o.maxTurns + 3).map((x) => x.ev);
        const goals = [];
        if (start.rank < 7) goals.push({ kind: 'promotion', goal: { rank: start.rank + 1 } });
        if (start.maxStage < 6) goals.push({ kind: 'milestone', goal: { stage: start.maxStage + 1 } });
        if (start.runway < 35) goals.push({ kind: 'cash', goal: { runway: Math.min(60, start.runway + 15) }, fixed: 4 });
        for (const g of goals) {
          out.push({ id: `${cls}-${seed}-${i}-${g.kind}`, cls, kind: g.kind, goal: g.goal, start, script, turns: g.fixed || o.maxTurns, fixed: !!g.fixed, seed, at: i });
        }
      }
    }
  }
  return out;
}

// Searches one candidate; returns it with stats if it makes a good puzzle, otherwise null.
function evaluateCandidate(cand, opts) {
  const o = puzzleOptions(opts);
  const p = { ...cand };
  let st;
  try {
    // cheap filters first: must be winnable (not in 1), and the natural lines must lose
    let line = null;
    for (let n = p.fixed ? p.turns : 2; n <= cand.turns && !line; n++) { line = solvePuzzle({ ...p, turns: n }, n, 150000); if (line) p.turns = n; }
    if (!line || (!p.fixed && solvePuzzle({ ...p, turns: 1 }, 1))) return null;
    if (baselineWins(p, 'sensible') || baselineWins(p, 'push')) return null;
    st = puzzleStats(p, 250);
  } catch (e) { return null; } // search budget exceeded
  if (!st.minTurns || st.minTurns < 2) return null;
  if (st.randomWin > o.maxRandom) return null;
  if (st.winningFirstMoves / st.firstMoves > o.maxFirst) return null;
  return { ...p, stats: st };
}

// Quarter-by-quarter trace of a line (or of the 'sensible' player if no line is given), for writing hints.
function tracePuzzle(p, line) {
  const { engine: E, content: C } = globalThis.BR;
  E.setDeterministic(true);
  E.setDifficulty('standard');
  const s = E.puzzleStart(p);
  const brief = () => `E${s.energy} rep${s.rep} rw${s.runway} prog${s.program}(st${s.maxStage}) rank${s.rank} ` +
    E.SKILLS.map((k) => k.slice(0, 3) + s.stats[k]).join(' ') + ' | next: ' +
    E.requirements(s).filter((r) => !r.ok).map((r) => `${r.label} ${r.have}/${r.need}`).join(', ');
  const out = ['start ' + brief()];
  let st = { result: 'ongoing' };
  for (let i = 0; st.result === 'ongoing'; i++) {
    const ev = C.events.find((e) => e.id === p.script[E.puzzleTurn(s)]);
    const menu = E.availableFocus(s).map((f) => `${f.key}(${f.cost})`).join(' ');
    const [f, c] = line ? line[i] : [smartFocus(s), bestChoice(s, ev)];
    const ch = ev.choices[c];
    st = E.puzzleStep(s, p, f, c);
    out.push(`q${i + 1} menu[${menu}] -> ${f} | ${ev.id}: "${ch.label}"${ch.check ? ` (${ch.check.stat} DC${ch.check.dc})` : ''} => ${brief()} [${st.result}${st.reason ? ': ' + st.reason : ''}]`);
  }
  E.setDeterministic(false);
  return out.join('\n');
}

// Checks every shipped puzzle (BR.puzzles): the stored solution wins, nothing wins in fewer quarters, and the
// natural lines still lose. Run after changing content or rules; returns a list of problems (empty = all good).
function verifyPuzzles() {
  const { engine: E, content: C } = globalThis.BR;
  const problems = [];
  for (const p of globalThis.BR.puzzles || []) {
    const missing = p.script.filter((id) => !C.events.some((e) => e.id === id));
    if (missing.length) { problems.push(`${p.id}: unknown events ${missing.join(', ')}`); continue; }
    E.setDeterministic(true);
    E.setDifficulty('standard');
    const s = E.puzzleStart(p);
    let st = { result: 'ongoing' };
    for (const [f, c] of p.solution) {
      if (st.result !== 'ongoing') break;
      if (!E.availableFocus(s).some((x) => x.key === f)) { st = { result: 'lose', reason: `${f} not on the menu` }; break; }
      st = E.puzzleStep(s, p, f, c);
    }
    E.setDeterministic(false);
    if (st.result !== 'win') problems.push(`${p.id} ${p.title}: stored solution does not win (${st.reason || st.result})`);
    if (!p.goal.runway && p.turns > 1 && solvePuzzle({ ...p, turns: p.turns - 1 }, p.turns - 1)) problems.push(`${p.id} ${p.title}: winnable in ${p.turns - 1}`);
    if (baselineWins(p, 'sensible')) problems.push(`${p.id} ${p.title}: the sensible line wins`);
    if (baselineWins(p, 'push')) problems.push(`${p.id} ${p.title}: always pushing wins`);
  }
  return problems;
}

// Browser helper: works through candidates in small slices so the page stays responsive.
// Progress and results accumulate in globalThis.__puzzleJob.
function startPuzzleJob(opts) {
  const o = puzzleOptions(opts);
  const job = (globalThis.__puzzleJob = { queue: puzzleCandidates(o), done: 0, found: [], running: true });
  job.total = job.queue.length;
  const tick = () => {
    const t0 = Date.now();
    while (job.queue.length && Date.now() - t0 < 200) {
      const hit = evaluateCandidate(job.queue.shift(), o);
      job.done++;
      if (hit) job.found.push(hit);
    }
    if (job.queue.length) setTimeout(tick, 0); else job.running = false;
  };
  setTimeout(tick, 0);
  return job.total;
}

if (typeof module === 'undefined' || require.main !== module) {
  Object.assign(globalThis, { solvePuzzle, puzzleStats, findPuzzles, puzzleMoves, baselineWins, puzzleCandidates, evaluateCandidate, startPuzzleJob, tracePuzzle, verifyPuzzles });
}
