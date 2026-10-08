/* Game checks for CI:   python content_build.py && node tools/ci_check.js
 *
 * Loads the built content and the engine exactly as the browser does, then checks:
 *   - content validation (art names, chain flags, schema) from tools/simulate.js
 *   - every class finishes whole careers under every bot without getting stuck
 *   - an expert player still reaches CEO on Standard most of the time (catches balance-breaking changes):
 *     at least 85% overall and 70% in every class (15 careers per class, so one class can swing by a career or two)
 *   - events rarely repeat in the first five years of a career
 *   - every Situational Awareness puzzle still verifies
 * Exits with status 1 and a list of problems if anything fails.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
for (const f of ['static/js/art.js', 'static/gen/content.js', 'static/js/content.js', 'static/js/engine.js', 'tools/simulate.js', 'tools/find_puzzles.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
}

function runCiChecks(log) {
  const { engine: E, content: C } = globalThis.BR;
  const problems = [];
  E.setDifficulty('standard');
  const freshTuning = JSON.stringify(E.TUNING); // before any puzzle has run

  const content = validateContent();
  problems.push(...content.map((p) => 'content: ' + p));
  log(`content: ${C.events.length} events, ${content.length} problems`);

  E.setDifficulty('standard');
  let expertWins = 0, expertRuns = 0;
  for (const bot of ['expert', 'average', 'random']) {
    for (const cls of Object.keys(C.backgrounds)) {
      let wins = 0, stuck = 0;
      const runs = 15;
      for (let i = 0; i < runs; i++) {
        const s = play(cls, bot, i * 7919 + 13);
        if (!s.ended) stuck++;
        if (s.ended && s.ended.win) wins++;
      }
      if (stuck) problems.push(`careers: ${stuck} ${bot} ${cls} careers never ended`);
      if (bot === 'expert') { expertWins += wins; expertRuns += runs; }
      if (bot === 'expert' && wins / runs < 0.7) problems.push(`balance: expert ${cls} reached CEO in only ${wins}/${runs} careers on Standard`);
      log(`careers: ${bot.padEnd(7)} ${cls.padEnd(9)} CEO ${wins}/${runs}`);
    }
  }

  if (expertWins / expertRuns < 0.85) problems.push(`balance: expert reached CEO in only ${expertWins}/${expertRuns} careers on Standard`);

  // Repeats: in the first 5 years (20 quarters) of a career, a player should almost never meet the same event twice.
  let repeats = 0;
  const careers = 20;
  for (const cls of Object.keys(C.backgrounds)) {
    for (let i = 0; i < careers; i++) {
      E.setRng(seeded(i * 104729 + 7));
      const s = E.newGame('Bot', cls);
      const met = new Set();
      for (let q = 0; q < 20 && !s.ended; q++) {
        E.applyFocus(s, smartFocus(s));
        const ev = E.drawEvent(s);
        if (met.has(ev.id)) repeats++;
        met.add(ev.id);
        E.resolveChoice(s, ev, bestChoice(s, ev));
        s.pending.length = 0;
        const r = E.endQuarter(s);
        if (r.forced && r.forced.type === 'layoff') E.resolveChoice(s, r.forced.event, 0);
        s.pending.length = 0;
      }
    }
  }
  const perCareer = repeats / (careers * Object.keys(C.backgrounds).length);
  if (perCareer > 0.5) problems.push(`repeats: ${perCareer.toFixed(2)} repeated events per career in the first 5 years (limit 0.5)`);
  log(`repeats: ${perCareer.toFixed(2)} repeated events per career in the first 5 years`);

  const puzzles = verifyPuzzles();
  problems.push(...puzzles.map((p) => 'puzzle: ' + p));
  log(`puzzles: ${(globalThis.BR.puzzles || []).length} checked, ${puzzles.length} problems`);

  // After a puzzle, a normal difficulty must restore exactly its own levers (a player may start a career next).
  E.setDifficulty('puzzle');
  E.setDifficulty('standard');
  if (JSON.stringify(E.TUNING) !== freshTuning) problems.push('tuning: puzzle levers leak into the next career');
  return problems;
}

if (typeof module !== 'undefined' && require.main === module) {
  const problems = runCiChecks(console.log);
  if (problems.length) {
    console.error('\nFAILED:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('\nAll game checks passed.');
}
