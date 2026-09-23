/* Balance check: plays many careers headlessly and reports how they end.
 *   node tools/simulate.js [runs]      (or load this file in a page that already loaded the game scripts
 *                                       and call runSimulation(200))
 * "smart" bot chases the next promotion's missing requirements and rests when tired;
 * "random" bot picks everything at random. */

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smartFocus(s) {
  const E = globalThis.BR.engine;
  if (s.energy < 30) return 'rest';
  const reqs = E.requirements(s).filter((r) => !r.ok);
  const needSkill = reqs.find((r) => !r.stage && r.label !== 'Reputation');
  if (needSkill) {
    const map = { Science: 'bench', Data: 'data', 'Science/Data': s.cls === 'data' ? 'data' : 'bench', Network: 'network', Leadership: 'lead', Business: 'biz' };
    return map[needSkill.label];
  }
  if (reqs.find((r) => r.stage) || s.runway > 25) return 'program';
  return s.runway < 25 ? 'biz' : 'program';
}

function play(cls, bot, seed) {
  const E = globalThis.BR.engine;
  E.setRng(seeded(seed));
  const pr = seeded(seed * 3 + 1);
  const s = E.newGame('Bot', cls);
  let guard = 0;
  while (!s.ended && guard++ < 1000) {
    const keys = Object.keys(E.FOCUS);
    const focus = bot === 'smart' ? smartFocus(s) : keys[Math.floor(pr() * keys.length)];
    E.applyFocus(s, focus);
    const ev = E.drawEvent(s);
    E.resolveChoice(s, ev, Math.floor(seeded(seed + s.quarter)() * ev.choices.length));
    s.pending.length = 0;
    const r = E.endQuarter(s);
    if (r.forced && r.forced.type === 'layoff') E.resolveChoice(s, r.forced.event, 0);
    s.pending.length = 0;
  }
  return s;
}

function runSimulation(runs, log) {
  const { engine: E, content: C } = globalThis.BR;
  const out = [];
  for (const bot of ['smart', 'random']) {
    for (const cls of Object.keys(C.backgrounds)) {
      const ends = {};
      let rankSum = 0, quarterSum = 0, wins = 0, approved = 0;
      for (let i = 0; i < runs; i++) {
        const s = play(cls, bot, i * 7919 + 13);
        ends[s.ended.type] = (ends[s.ended.type] || 0) + 1;
        rankSum += s.rank;
        quarterSum += s.quarter;
        if (s.ended.win) wins++;
        if (s.flags.approved) approved++;
      }
      out.push(
        `${bot.padEnd(6)} ${cls.padEnd(9)} avg rank ${(rankSum / runs).toFixed(1)}  avg quarters ${(quarterSum / runs).toFixed(0)}  ` +
        `CEO ${((wins / runs) * 100).toFixed(0)}%  approved ${((approved / runs) * 100).toFixed(0)}%  ends ${JSON.stringify(ends)}`
      );
    }
  }
  if (log) out.forEach((l) => log(l));
  return out.join('\n');
}

if (typeof module !== 'undefined' && require.main === module) {
  const path = require('path');
  const fs = require('fs');
  const vm = require('vm');
  for (const f of ['art', 'content', 'engine']) {
    vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', f + '.js'), 'utf8'), { filename: f });
  }
  runSimulation(parseInt(process.argv[2] || '200', 10), console.log);
} else {
  globalThis.runSimulation = runSimulation;
}
