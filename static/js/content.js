/* Content loader: turns the generated bundle (static/gen/content.js, built from the YAML in content/ by
 * content_build.py) into BR.content and BR.puzzles.
 *
 * The only translation needed is `when`: YAML conditions are data, and here they become functions of the game
 * state. Vocabulary (a mapping with several keys means all of them must hold):
 *   after: [flag, n]       the chain flag was set at least n quarters ago
 *   program_at_least: n    current program progress >= n
 *   program_below: n       current program progress < n
 *   marketed: true         at least one drug approved
 *   failed_before: true    at least one program has failed
 *   all: [...] / any: [...]
 */
(function (root) {
  'use strict';
  const BR = (root.BR = root.BR || {});
  const data = root.BR_DATA;
  if (!data) throw new Error('Content bundle missing: run "python content_build.py"');

  const after = (s, flag, n) => !!s.flags[flag] && s.quarter - s.flags[flag] >= n;

  function compileWhen(node) {
    const tests = Object.entries(node).map(([k, v]) => {
      switch (k) {
        case 'after': return (s) => after(s, v[0], v[1]);
        case 'program_at_least': return (s) => s.program >= v;
        case 'program_below': return (s) => s.program < v;
        case 'marketed': return (s) => ((s.approvals || 0) >= 1) === v;
        case 'failed_before': return (s) => ((s.failures || 0) > 0) === v;
        case 'all': { const subs = v.map(compileWhen); return (s) => subs.every((f) => f(s)); }
        case 'any': { const subs = v.map(compileWhen); return (s) => subs.some((f) => f(s)); }
        default: throw new Error('Unknown condition: ' + k);
      }
    });
    return (s) => tests.every((f) => f(s));
  }

  const withCond = (e) => (e.when ? { ...e, cond: compileWhen(e.when) } : e);

  BR.content = {
    ...data.game,
    events: data.events.map(withCond),
    systemEvents: Object.fromEntries(Object.entries(data.systemEvents).map(([k, e]) => [k, withCond(e)])),
    compileWhen,
  };
  BR.puzzles = data.puzzles;
})(typeof window !== 'undefined' ? window : globalThis);
