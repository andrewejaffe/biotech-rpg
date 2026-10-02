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
  const menu = E.availableFocus(s).map((f) => f.key);
  const pickIfOpen = (key) => (menu.includes(key) ? key : null);
  if (s.energy < 30) return 'rest';
  if (s.runway < 30 && menu.includes('fundraise')) return 'fundraise';
  const reqs = E.requirements(s).filter((r) => !r.ok);
  const needSkill = reqs.find((r) => !r.stage && r.label !== 'Reputation');
  if (needSkill) {
    const map = { Science: 'bench', Data: 'data', 'Top technical skill': s.cls === 'data' ? 'data' : s.cls === 'clinical' ? 'clinical' : 'bench', Clinical: 'clinical', Network: 'network', Leadership: 'lead', Business: 'biz', Runway: 'biz' };
    const want = pickIfOpen(map[needSkill.label]);
    if (want) return want;
  }
  // Only reputation missing: raise your profile (not twice in a row, when it is worth half), otherwise push the program.
  if (reqs.length && reqs.every((r) => r.label === 'Reputation') && menu.includes('profile') && s.lastProfile !== s.quarter - 1) return 'profile';
  if (reqs.find((r) => r.stage) || s.runway > 25) return 'program';
  return s.runway < 25 ? (pickIfOpen('biz') || 'program') : 'program';
}

// A rough value for an outcome, used by the expert bot to pick the best option in each event.
function utility(s, fx) {
  if (!fx) return 0;
  const E = globalThis.BR.engine;
  const sig = globalThis.BR.content.backgrounds[s.cls].signature;
  let u = (fx.rep || 0) * 1.0 + (fx.program || 0) * 1.6;
  u += (fx.runway || 0) * (s.runway < 40 ? 0.6 : 0.15);
  u += (fx.energy || 0) * (s.energy < 40 ? 0.5 : 0.15);
  for (const k of E.SKILLS) u += (fx[k] || 0) * (k === sig ? 3 : 4);
  u -= (fx.integrity || 0) * 30;
  if (fx.hop) u -= fx.hop * 40;
  return u;
}

// Expected value of each choice given the real odds of the skill check; returns the best index.
function bestChoice(s, ev) {
  const E = globalThis.BR.engine;
  let best = 0, bestU = -Infinity;
  ev.choices.forEach((c, i) => {
    let u;
    if (c.check) {
      const p = E.checkOdds(s, c.check.stat, c.check.dc);
      u = p * utility(s, c.ok.fx) + (1 - p) * utility(s, c.bad.fx);
    } else u = utility(s, c.res.fx);
    if (u > bestU) { bestU = u; best = i; }
  });
  return best;
}

// bots: 'expert' (sensible focus + best option in every event), 'average' (sensible focus, the best option
// in 60% of events and a random one otherwise), 'random' (everything random).
function play(cls, bot, seed) {
  const E = globalThis.BR.engine;
  E.setRng(seeded(seed));
  const pr = seeded(seed * 3 + 1);
  const s = E.newGame('Bot', cls);
  let guard = 0;
  while (!s.ended && guard++ < 1000) {
    const keys = E.availableFocus(s).map((f) => f.key);
    const focus = bot === 'random' ? keys[Math.floor(pr() * keys.length)] : smartFocus(s);
    E.applyFocus(s, focus);
    const ev = E.drawEvent(s);
    const dice = seeded(seed * 7 + s.quarter);
    const sensible = bot === 'expert' || (bot === 'average' && dice() < 0.6); // average players pick the best option 60% of the time
    const idx = sensible ? bestChoice(s, ev) : Math.floor(dice() * ev.choices.length);
    E.resolveChoice(s, ev, idx);
    s.pending.length = 0;
    const r = E.endQuarter(s);
    if (r.forced && r.forced.type === 'layoff') E.resolveChoice(s, r.forced.event, bot === 'expert' ? bestChoice(s, r.forced.event) : 0);
    s.pending.length = 0;
  }
  return s;
}

// Checks every event for schema mistakes and dangling chain flags; returns a list of problems.
function validateContent() {
  const BR = globalThis.BR;
  const { content: C, art, engine: E } = BR;
  const errs = [];
  const ids = new Set();
  const checkStats = new Set([...E.SKILLS, 'technical']);
  const fxKeys = new Set([...E.SKILLS, 'energy', 'rep', 'runway', 'program', 'pipeline', 'flag', 'unflag', 'integrity', 'contacts', 'hop', 'pivot']);
  const setFlags = new Set();
  const readFlags = new Set();
  const fxOf = (where, fx) => {
    for (const k of Object.keys(fx || {})) {
      if (!fxKeys.has(k)) errs.push(`${where}: unknown effect "${k}"`);
      if (k === 'flag') for (const f of [].concat(fx[k])) setFlags.add(f);
    }
  };
  for (const e of C.events.concat(Object.values(C.systemEvents))) {
    const w = e.id;
    if (ids.has(e.id)) errs.push(`${w}: duplicate id`);
    ids.add(e.id);
    if (!e.title || !e.text) errs.push(`${w}: missing title/text`);
    if (!art[e.art]) errs.push(`${w}: unknown art "${e.art}"`);
    if (!(e.min <= e.max)) errs.push(`${w}: bad rank range`);
    if (e.track && !['bench', 'data', 'clinical', 'business'].includes(e.track)) errs.push(`${w}: bad track`);
    if (e.phase && !C.phases[e.phase]) errs.push(`${w}: unknown phase "${e.phase}"`);
    if (!e.choices || e.choices.length < 2) errs.push(`${w}: needs 2+ choices`);
    const walk = (n) => { if (!n) return; if (n.after) readFlags.add(n.after[0]); (n.all || []).concat(n.any || []).forEach(walk); };
    walk(e.when);
    (e.choices || []).forEach((c, i) => {
      const cw = `${w}[${i}]`;
      if (!c.label) errs.push(`${cw}: no label`);
      if (c.check) {
        if (!checkStats.has(c.check.stat)) errs.push(`${cw}: bad check stat "${c.check.stat}"`);
        if (typeof c.check.dc !== 'number') errs.push(`${cw}: bad dc`);
        if (!c.ok || !c.bad) errs.push(`${cw}: check needs ok and bad`);
        for (const o of [c.ok, c.bad]) { if (o) { if (!o.text) errs.push(`${cw}: outcome without text`); fxOf(cw, o.fx); } }
      } else if (c.res) {
        if (!c.res.text) errs.push(`${cw}: result without text`);
        fxOf(cw, c.res.fx);
      } else errs.push(`${cw}: needs res or check`);
    });
  }
  for (const f of readFlags) if (!setFlags.has(f)) errs.push(`chain flag "${f}" is read but never set`);
  return errs;
}

// How many events each class can see at each rank at the start (ignores conds and skill unlocks).
function poolReport() {
  const { content: C, engine: E } = globalThis.BR;
  const lines = ['event pool by rank (class at starting skills):'];
  for (const cls of Object.keys(C.backgrounds)) {
    const s = E.newGame('x', cls);
    const counts = C.ladders[cls].map((_, r) => {
      s.rank = r;
      return C.events.filter((e) => r >= e.min && r <= e.max && E.trackOpen(s, e)).length;
    });
    lines.push(`  ${cls.padEnd(9)} ${counts.map((n) => String(n).padStart(3)).join('')}   (ranks 0-${C.ladders[cls].length - 1})`);
  }
  return lines.join('\n');
}

// Share of drawn events by phase for each pipeline stage (does the mix shift as the drug advances?).
function stageMixReport() {
  const { content: C, engine: E } = globalThis.BR;
  const lines = ['event mix by pipeline stage (share of draws: early / translation / clinical+ / no phase):'];
  const groups = { early: 'early', discovery: 'early', preclinical: 'early', translation: 'translation', clinical: 'clinical', late: 'clinical', launch: 'clinical' };
  C.stages.forEach((st, i) => {
    const s = E.newGame('x', 'bench');
    s.rank = 3;
    s.program = st.at;
    const share = { early: 0, translation: 0, clinical: 0, none: 0 };
    const N = 1500;
    for (let k = 0; k < N; k++) {
      s.recent = [];
      const ev = E.drawEvent(s);
      share[ev.phase ? groups[ev.phase] : 'none']++;
    }
    const pct = (n) => String(Math.round((n / N) * 100)).padStart(3) + '%';
    lines.push(`  ${String(i)} ${st.name.padEnd(22)} ${pct(share.early)} ${pct(share.translation)} ${pct(share.clinical)} ${pct(share.none)}`);
  });
  return lines.join('\n');
}

// Win rates for each difficulty preset (overall across classes) and the median quarter of a win.
function presetReport(runs) {
  const { content: C, engine: E } = globalThis.BR;
  const lines = ['difficulty presets: CEO rate (median winning quarter), all classes:'];
  for (const dkey of Object.keys(C.difficulties).filter((k) => !C.difficulties[k].hidden)) {
    E.setDifficulty(dkey);
    const cells = [];
    for (const bot of ['expert', 'average', 'random']) {
      let wins = 0, total = 0; const q = [];
      for (const cls of Object.keys(C.backgrounds)) {
        for (let i = 0; i < runs; i++) { const s = play(cls, bot, i * 7919 + 13); total++; if (s.ended.win) { wins++; q.push(s.quarter); } }
      }
      q.sort((a, b) => a - b);
      cells.push(`${bot} ${String(Math.round((wins / total) * 100)).padStart(3)}%${q.length ? ` (q${q[Math.floor(q.length / 2)]})` : ''}`);
    }
    lines.push(`  ${dkey.padEnd(9)} ${cells.join('   ')}`);
  }
  E.setDifficulty('standard');
  return lines.join('\n');
}

function runSimulation(runs, log) {
  const { engine: E, content: C } = globalThis.BR;
  const out = [];
  const problems = validateContent();
  out.push(problems.length ? 'CONTENT PROBLEMS:\n  ' + problems.join('\n  ') : `content OK (${C.events.length} events)`);
  out.push(poolReport());
  out.push(stageMixReport());
  out.push(presetReport(Math.max(60, Math.floor(runs / 2))));
  out.push('detailed results at Standard difficulty:');
  for (const bot of ['expert', 'average', 'random']) {
    for (const cls of Object.keys(C.backgrounds)) {
      const ends = {};
      let rankSum = 0, quarterSum = 0, wins = 0, approved = 0, hops = 0, approvals = 0, programs = 0;
      const winQuarters = [];
      for (let i = 0; i < runs; i++) {
        const s = play(cls, bot, i * 7919 + 13);
        ends[s.ended.type] = (ends[s.ended.type] || 0) + 1;
        rankSum += s.rank;
        quarterSum += s.quarter;
        if (s.ended.win) { wins++; winQuarters.push(s.quarter); }
        if (s.flags.approved) approved++;
        approvals += s.approvals; programs += s.programNo;
        hops += s.counters.jobs - 1; // times the company ran out of runway (or you took a recruiter's offer)
      }
      out.push(
        `${bot.padEnd(7)} ${cls.padEnd(9)} avg rank ${(rankSum / runs).toFixed(1)}  avg quarters ${(quarterSum / runs).toFixed(0)}  ` +
        `CEO ${((wins / runs) * 100).toFixed(0)}% (median q${(winQuarters.sort((a, b) => a - b)[Math.floor(winQuarters.length / 2)] || 0)})  approved ${((approved / runs) * 100).toFixed(0)}%  drugs/career ${(approvals / runs).toFixed(1)}  programs/career ${(programs / runs).toFixed(1)}  job changes/career ${(hops / runs).toFixed(2)}  ends ${JSON.stringify(ends)}`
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
  require('child_process').execFileSync('python', [path.join(__dirname, '..', 'content_build.py')], { stdio: 'inherit' });
  for (const f of ['js/art', 'gen/content', 'js/content', 'js/engine']) {
    vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', f + '.js'), 'utf8'), { filename: f });
  }
  runSimulation(parseInt(process.argv[2] || '200', 10), console.log);
} else {
  globalThis.runSimulation = runSimulation;
}
