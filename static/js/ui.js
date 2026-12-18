/* UI controller: renders screens, handles input, and drives the quarter loop. */
(function () {
  'use strict';
  const BR = window.BR;
  const E = BR.engine;
  const C = BR.content;
  const $ = (id) => document.getElementById(id);

  const SAVE_KEY = 'biotech-rpg-save-v2';
  const TYPE_STEP_MS = 12;
  const CHARS_PER_STEP = 3;

  let state = null;
  let choices = []; // currently visible, enabled-or-not choices
  let choicesReady = false;
  let finishTyping = null; // set while text is being typed
  let puzzle = null; // the Situational Awareness puzzle being played, or null in a normal career
  const SOLVED_KEY = 'biotech-rpg-sa-solved';

  // ---------------------------------------------------------------- persistence
  function save() {
    if (puzzle) return; // puzzles never touch the career save
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      // An ended career is kept until its ending screen has been shown (that screen clears the save).
      return s && s.v === 2 && C.backgrounds[s.cls] ? E.migrate(s) : null;
    } catch (e) { return null; }
  }
  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- anonymous play stats
  // Counts like "a data scientist career ended at CEO on Standard". No ids, cookies or personal data (see stats.py).
  // Only the Flask-served page has a stats endpoint (data-stats on <body>); the static build has none and sends nothing.
  const STATS_URL = document.body.dataset.stats;
  // The static site has no server; it counts the same events with GoatCounter instead (no cookies). Its script
  // counts the page view itself, and loads async, so events from before it is ready wait in a short queue.
  const GOATCOUNTER = document.body.dataset.goatcounter;
  const gcQueue = [];
  function gcSend(path) {
    const gc = window.goatcounter;
    if (gc && gc.count) gc.count({ path, title: path, event: true });
    else if (gcQueue.push(path) === 1) {
      const flush = setInterval(() => {
        if (!(window.goatcounter && window.goatcounter.count)) return;
        clearInterval(flush);
        gcQueue.splice(0).forEach(gcSend);
      }, 500);
      setTimeout(() => { clearInterval(flush); gcQueue.length = 0; }, 30000); // blocked or offline: give up quietly
    }
  }

  function track(type, fields) {
    if (GOATCOUNTER) {
      if (type !== 'visit') try { gcSend([type, ...Object.values(fields)].join('/')); } catch (e) { /* best-effort */ }
      return;
    }
    if (!STATS_URL) return;
    try {
      const body = JSON.stringify({ type, ...fields });
      if (navigator.sendBeacon) navigator.sendBeacon(STATS_URL, new Blob([body], { type: 'application/json' }));
      else fetch(STATS_URL, { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
    } catch (e) { /* stats are best-effort */ }
  }

  // ---------------------------------------------------------------- small helpers
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  function bar(value, max, width) {
    const filled = Math.round((Math.max(0, Math.min(max, value)) / max) * width);
    return '[' + '#'.repeat(filled) + '-'.repeat(width - filled) + ']';
  }

  // ---------------------------------------------------------------- status panel
  function renderStatus() {
    const box = $('status');
    if (!state) { box.hidden = true; return; }
    box.hidden = false;
    box.replaceChildren();

    const rank = E.ladder(state.cls)[state.rank];
    const bg = C.backgrounds[state.cls];
    box.append(el('h2', '', state.name));
    box.append(el('div', 'sub', `${rank.title} - ${bg.name}`));
    box.append(el('div', 'sub', `${E.timeLabel(state)} - ${(C.difficulties[state.difficulty] || C.difficulties.standard).label}`));

    const meter = (label, value, max, extra, tone) => {
      const row = el('div', 'row');
      row.append(el('span', '', label.padEnd(8)));
      row.append(el('span', 'bar' + (tone ? ' ' + tone : ''), bar(value, max, 12)));
      row.append(el('span', '', extra));
      box.append(row);
    };
    const stage = C.stages[E.stageOf(state.program)];
    const next = E.ladder(state.cls)[state.rank + 1];
    meter('Energy', state.energy, 100, String(state.energy).padStart(3), state.energy < E.LOW_ENERGY ? 'danger' : state.energy < 50 ? 'warn' : '');
    meter('Runway', state.runway, 100, String(state.runway).padStart(3), state.runway < 20 ? 'danger' : state.runway < 40 ? 'warn' : '');
    meter('Program', state.program, 100, String(state.program).padStart(3), '');
    box.append(el('div', 'sub', `  ${state.programName}: ${stage.name}`));
    if (state.approvals) box.append(el('div', 'sub', `  Approved drugs: ${state.approvals}`));
    if (next) meter('Rep', Math.min(state.rep, next.rep), next.rep, `${state.rep}/${next.rep}`, '');
    else box.append(el('div', '', `Rep      ${state.rep}`));

    box.append(el('h3', '', 'Skills'));
    for (const k of E.SKILLS) {
      const row = el('div', 'row');
      row.append(el('span', '', E.LABEL[k]));
      row.append(el('span', k === bg.signature ? 'perk' : '', String(state.stats[k]) + (k === bg.signature ? ' *' : '')));
      box.append(row);
    }
    box.append(el('div', 'perk', `* ${bg.perk.name}`));
    box.append(el('div', 'sub', `Technical = your best of Science, Data, Clinical`));

    if (puzzle) {
      box.append(el('h3', '', 'Puzzle of the Day'));
      box.append(el('div', 'perk', goalText(puzzle)));
      box.append(el('div', '', `Quarter ${Math.min(puzzle.turns, E.puzzleTurn(state) + 1)} of ${puzzle.turns}`));
    }

    if (next) {
      box.append(el('h3', '', `Next: ${next.title}`));
      for (const r of E.requirements(state)) {
        const line = r.stage
          ? `${r.ok ? '[x]' : '[ ]'} ${r.label}`
          : `${r.ok ? '[x]' : '[ ]'} ${r.label} ${r.have}/${r.need}`;
        box.append(el('div', 'req ' + (r.ok ? 'ok' : 'no'), line));
      }
      const backing = E.sponsorBonus(state);
      if (backing) box.append(el('div', 'perk', `Sponsor backing you: Reputation +${backing}/quarter`));
    }

    if (state.log.length) {
      const d = el('details');
      d.append(el('summary', '', 'Career log'));
      const ul = el('ul');
      for (const entry of state.log.slice(-10).reverse()) {
        ul.append(el('li', '', `Q${entry.q} ${entry.title} (${entry.result})`));
      }
      d.append(ul);
      box.append(d);
    }

    const btn = el('button', 'menu-btn', puzzle ? 'Leave puzzle' : 'Return to title');
    btn.type = 'button';
    btn.addEventListener('click', () => (puzzle ? leavePuzzle() : (state = null, titleScreen()))); // careers resume from the autosave
    box.append(btn);
  }

  // ---------------------------------------------------------------- generic screen
  /* screen: { art, title, paras: [{text, cls}|string], roll, effects: [string], extra: Node, compact, choices: [...] }
   * choice: { label, sub, tag, disabled, pick } */
  function show(screen) {
    if (finishTyping) finishTyping();
    renderStatus();
    choicesReady = false;
    choices = screen.choices || [];

    $('art').textContent = screen.art ? BR.art[screen.art] || '' : '';
    $('title').textContent = screen.title || '';
    $('effects').replaceChildren();
    $('choices').replaceChildren();
    renderRoll(screen.roll);

    const text = $('text');
    text.replaceChildren();
    const paras = (screen.paras || []).map((p) => (typeof p === 'string' ? { text: p } : p));
    const nodes = paras.map((p) => { const n = el('p', p.cls || ''); text.append(n); return n; });

    const reveal = () => {
      for (const eff of screen.effects || []) {
        const tone = /\+\d/.test(eff) ? ' up' : /-\d/.test(eff) ? ' down' : '';
        $('effects').append(el('span', 'chip' + tone, eff));
      }
      renderChoices(screen);
    };

    let pi = 0;
    let ci = 0;
    let timer = null;
    const complete = () => {
      clearInterval(timer);
      nodes.forEach((n, i) => { n.textContent = paras[i].text; n.classList.remove('cursor'); });
      finishTyping = null;
      reveal();
    };
    if (!nodes.length) { reveal(); return; }
    finishTyping = complete;
    nodes[0].classList.add('cursor');
    timer = setInterval(() => {
      const p = paras[pi];
      ci = Math.min(p.text.length, ci + CHARS_PER_STEP);
      nodes[pi].textContent = p.text.slice(0, ci);
      if (ci >= p.text.length) {
        nodes[pi].classList.remove('cursor');
        pi += 1; ci = 0;
        if (pi >= nodes.length) { clearInterval(timer); finishTyping = null; reveal(); return; }
        nodes[pi].classList.add('cursor');
      }
    }, TYPE_STEP_MS);
  }

  // 'Technical' checks use your best of Science, Data and Clinical; say which one.
  function statName(stat) {
    if (stat !== 'technical') return E.LABEL[stat];
    const best = ['science', 'data', 'clinical'].reduce((a, k) => (state.stats[k] > state.stats[a] ? k : a), 'science');
    return `Technical (your ${E.LABEL[best]})`;
  }

  function renderRoll(r) {
    const box = $('rollbox');
    if (!r) { box.hidden = true; return; }
    box.hidden = false;
    box.className = r.ok ? 'win' : 'lose';
    box.replaceChildren();
    const mods = [`${statName(r.stat)} ${r.mod >= 0 ? '+' : ''}${r.mod}`];
    if (r.tired) mods.push('(exhausted: -2 included)');
    const dice = E.isDeterministic() ? 'take 10' : `d20 [${r.die}]`;
    box.append(el('span', '', `${statName(r.stat)} check: ${dice} ${mods.join(' ')} = ${r.total} vs DC ${r.dc}  `));
    const verdict = r.crit ? 'CRITICAL SUCCESS' : r.fumble ? 'CRITICAL FAIL' : r.ok ? 'SUCCESS' : 'FAILURE';
    box.append(el('span', 'verdict', verdict));
  }

  function renderChoices(screen) {
    const list = $('choices');
    list.replaceChildren();
    list.classList.toggle('compact', !!screen.compact);
    if (screen.extra) {
      const li = el('li');
      li.append(screen.extra);
      list.append(li);
    }
    choices.forEach((c, i) => {
      const li = el('li');
      const b = el('button');
      b.type = 'button';
      b.disabled = !!c.disabled;
      const n = el('span', 'n', String(i + 1));
      const body = el('span');
      body.append(document.createTextNode(c.label));
      if (c.tag) body.append(el('span', 'tag', c.tag));
      if (c.sub) body.append(el('span', 'sub', c.sub));
      b.append(n, body);
      b.addEventListener('click', () => choose(i));
      li.append(b);
      list.append(li);
    });
    choicesReady = true;
    // Only focus text inputs; auto-focusing a choice would make Enter (used to skip typing) pick it.
    const input = list.querySelector('input');
    if (input) input.focus({ preventScroll: true });
  }

  function choose(i) {
    const c = choices[i];
    if (!choicesReady || !c || c.disabled) return;
    choicesReady = false;
    c.pick();
  }

  document.addEventListener('keydown', (ev) => {
    if (ev.target && ev.target.tagName === 'INPUT') return;
    if (finishTyping && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); finishTyping(); return; }
    if (!choicesReady) return;
    if (/^[1-9]$/.test(ev.key)) choose(parseInt(ev.key, 10) - 1);
  });
  $('stage').addEventListener('click', (ev) => {
    if (finishTyping && !ev.target.closest('button')) finishTyping();
  });

  const cont = (fn, label) => [{ label: label || 'Continue', pick: fn }];

  // ---------------------------------------------------------------- title & setup
  function titleScreen() {
    state = null;
    const saved = loadSave();
    const opts = [];
    if (saved) {
      opts.push({
        label: 'Continue career',
        sub: `${saved.name}, ${E.ladder(saved.cls)[saved.rank].title} - ${E.timeLabel(saved)}`,
        pick: () => { state = saved; E.setDifficulty(saved.difficulty); resume(); },
      });
    }
    opts.push({ label: 'New career', pick: nameScreen });
    const daily = todaysPuzzle();
    opts.push({ label: 'Puzzle of the Day', tag: solvedToday() ? 'solved' : '', sub: `${daily.title} (${C.backgrounds[daily.cls].name}): ${goalText(daily)}.`, pick: puzzleOfTheDay });
    opts.push({ label: 'How to play', pick: howToScreen });
    show({
      art: 'title',
      paras: [{ text: 'Climb the ladder from lab bench to corner office. Grow your skills, protect your energy, keep the company funded, and get a drug across the finish line.', cls: 'lead' }],
      choices: opts,
    });
  }

  function howToScreen() {
    show({
      art: 'helix',
      title: 'How to play',
      paras: [
        `Each turn is one quarter of your career. Pick a focus, then something happens: an experiment goes sideways, a recruiter calls, the FDA sends a letter.`,
        `Skill checks roll a d20 and add the relevant skill. Beat the DC and you succeed. Exhaustion (Energy under ${E.LOW_ENERGY}) costs you -2 on every roll.`,
        `Promotion needs enough Reputation, the right skills, and a drug program that has reached a certain stage. Watch the "Next" box on the left. Raise Your Profile builds Reputation directly, and practice only sticks on a good roll, so plan both.`,
        `A layoff, an internal transfer or a rotation can let you change fields. Your skills and reputation come with you.`,
        `Keep Energy above zero (burn out twice and it's over), keep Runway above zero (or the company runs out of cash), and keep your integrity: three scandals end your career.`,
        `Your career lasts thirty years. Your progress saves automatically in this browser.`,
        { text: `The game counts a few anonymous totals (careers started, how they end, puzzles solved) to see what people play. No cookies, no personal data.`, cls: 'note' },
      ],
      choices: cont(titleScreen, 'Back'),
    });
  }

  function nameScreen() {
    const form = el('form');
    const input = el('input');
    input.type = 'text';
    input.maxLength = 24;
    input.placeholder = 'Dr. ...';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Your name');
    const go = el('button', 'go', 'Continue');
    go.type = 'submit';
    form.append(input, go);
    form.addEventListener('submit', (e) => { e.preventDefault(); classScreen(input.value.trim() || 'Dr. Anon'); });
    show({
      art: 'helix',
      title: 'Who are you?',
      paras: ['Every career starts with a name badge that misspells it. What should it say?'],
      extra: form,
      choices: [],
    });
  }

  function classScreen(name) {
    const opts = Object.entries(C.backgrounds).map(([key, bg]) => ({
      label: bg.name,
      tag: `Perk: ${bg.perk.name}`,
      sub: `${bg.blurb} ` + E.SKILLS.map((k) => `${E.LABEL[k]} ${bg.stats[k]}`).join(', ') + '.',
      pick: () => confirmClass(name, key),
    }));
    opts.push({ label: 'Back', pick: nameScreen });
    show({
      art: 'tubes',
      title: 'Choose your starting path',
      paras: [`Welcome, ${name}. Where do you start?`],
      choices: opts,
    });
  }

  function confirmClass(name, key) {
    const bg = C.backgrounds[key];
    show({
      art: bg.art,
      title: bg.name,
      paras: [
        bg.blurb,
        { text: `Perk: ${bg.perk.name}. ${bg.perk.desc}`, cls: 'lead' },
        `You have just been hired as a ${E.ladder(key)[0].title} at a small, hungry biotech called Helixir Therapeutics. The pipeline consists of one promising molecule and a lot of optimism.`,
      ],
      choices: [
        { label: 'Choose difficulty', pick: () => difficultyScreen(name, key) },
        { label: 'Choose a different path', pick: () => classScreen(name) },
      ],
    });
  }

  function difficultyScreen(name, key) {
    const opts = Object.entries(C.difficulties).filter(([, d]) => !d.hidden).map(([dkey, d]) => ({
      label: d.label,
      tag: dkey === 'standard' ? 'recommended' : '',
      sub: d.blurb,
      pick: () => {
        E.setDifficulty(dkey); state = E.newGame(name, key, dkey); save();
        track('career_start', { cls: key, difficulty: dkey });
        planQuarter();
      },
    }));
    opts.push({ label: 'Back', pick: () => confirmClass(name, key) });
    show({
      art: 'crown',
      title: 'How hard should the climb be?',
      paras: [`You can't change this mid-career, but you can always start another one.`],
      choices: opts,
    });
  }

  // ---------------------------------------------------------------- quarter loop
  function planQuarter() {
    if (state.ended && !puzzle) return endingScreen();
    save();
    const rank = E.ladder(state.cls)[state.rank];
    const stage = C.stages[E.stageOf(state.program)];
    const paras = [
      { text: `${E.timeLabel(state)}. ${rank.title} at Helixir Therapeutics. Drug program ${state.programName}: ${stage.name} (${state.program}%).`, cls: 'lead' },
      'What will you focus on this quarter?',
    ];
    if (puzzle) paras.splice(1, 0, { text: `${goalText(puzzle)}. Quarters left: ${puzzle.turns - E.puzzleTurn(state)}.`, cls: 'lead' });
    if (state.energy < E.LOW_ENERGY) paras.push({ text: 'You are running on fumes. Skill checks suffer a -2 penalty until you recover.', cls: 'note' });
    if (state.runway < 25) paras.push({ text: 'Finance keeps sending ominous calendar invites. Runway is dangerously low.', cls: 'note' });
    const bg = C.backgrounds[state.cls];
    const perkFocus = { bench: 'science', data: 'data', clinical: 'clinical', biz: 'business', fundraise: 'business' };
    const opts = E.availableFocus(state).map((f) => {
      const cost = f.cost ? `-${f.cost} energy` : '+35 energy';
      const notes = [];
      if (f.core) notes.push('your specialty: cheap');
      if (f.needed) notes.push('needed for an upcoming promotion');
      if (f.outside) notes.push('outside your field: costly');
      if (f.lowRunway) notes.push('runway is low');
      if (perkFocus[f.key] === bg.signature) notes.push(bg.perk.name);
      return {
        label: f.label,
        tag: cost,
        sub: f.desc + (notes.length ? ` (${notes.join('; ')})` : ''),
        pick: () => takeFocus(f.key),
      };
    });
    show({ art: rank.art, title: 'Plan your quarter', paras, choices: opts, compact: true });
  }

  /* Where the player is inside a quarter lives in state.turn and is saved after every step, so reloading
   * the page resumes the same event (or the same dice result) instead of letting the player reroll it:
   *   null                                     planning the quarter (nothing random has happened yet)
   *   { step: 'event',  eventId, note, system } an event is waiting for a choice (system: the layoff event)
   *   { step: 'result', eventId, system, result } the outcome of that choice is on screen
   *   { step: 'wrap' }                         event done; milestone/promotion screens, then end the quarter
   *   { step: 'closing' }                      quarter already ended; show what is left, then plan the next */
  const eventsById = {};
  for (const e of C.events.concat(Object.values(C.systemEvents))) eventsById[e.id] = e;

  function setTurn(turn) {
    state.turn = turn;
    save();
  }

  function resume() {
    const t = state.turn;
    const ev = t && t.eventId && eventsById[t.eventId];
    if (!t) return planQuarter();
    if (t.step === 'event' && ev) return runEvent(ev, t.note, t.system);
    if (t.step === 'result' && ev) return resultScreen(ev, t.result, t.system);
    if (t.step === 'closing') return drainPending(finishQuarter);
    return afterEvent(); // 'wrap', or an event that no longer exists in the content
  }

  function takeFocus(key) {
    const res = E.applyFocus(state, key);
    const ev = puzzle ? eventsById[puzzle.script[E.puzzleTurn(state)]] : E.drawEvent(state);
    const note = { text: `${E.FOCUS[key].label}: ${res.text}` + (res.effects.length ? `\n> ${res.effects.join(' | ')}` : ''), cls: 'note' };
    setTurn({ step: 'event', eventId: ev.id, note, system: false });
    runEvent(ev, note, false);
  }

  function runEvent(ev, note, system) {
    const paras = [];
    if (note) paras.push(note);
    paras.push(ev.text);
    const opts = ev.choices.map((c, i) => ({
      label: c.label,
      tag: c.check ? `${statName(c.check.stat)} DC ${c.check.dc + E.TUNING.dcOffset}` : '',
      pick: () => {
        const result = E.resolveChoice(state, ev, i);
        setTurn({ step: 'result', eventId: ev.id, system, result });
        resultScreen(ev, result, system);
      },
    }));
    show({ art: ev.art, title: ev.title, paras, choices: opts });
  }

  function resultScreen(ev, r, system) {
    const next = () => {
      if (system) { setTurn({ step: 'closing' }); drainPending(finishQuarter); } else afterEvent();
    };
    show({ art: ev.art, title: ev.title, roll: r.roll, paras: [r.text], effects: r.effects, choices: cont(next) });
  }

  function afterEvent() {
    setTurn({ step: 'wrap' });
    drainPending(closeQuarter);
  }

  function closeQuarter() {
    const res = E.endQuarter(state);
    if (puzzle) {
      const st = E.puzzleStatus(state, puzzle);
      state.pending = state.pending.filter((p) => p.type !== 'newProgram');
      return drainPending(() => (st.result === 'ongoing' ? planQuarter() : puzzleResult(st)));
    }
    if (res.forced && res.forced.type === 'layoff') {
      setTurn({ step: 'event', eventId: res.forced.event.id, note: null, system: true });
      return runEvent(res.forced.event, null, true);
    }
    setTurn({ step: 'closing' });
    if (res.forced && res.forced.type === 'burnout') return burnoutScreen(() => drainPending(finishQuarter));
    drainPending(finishQuarter);
  }

  function finishQuarter() {
    state.turn = null;
    if (state.ended) return endingScreen();
    planQuarter();
  }

  function drainPending(next) {
    const p = state.pending.shift();
    if (!p) return next();
    if (p.type === 'milestone') return milestoneScreen(p, () => drainPending(next));
    if (p.type === 'programFailed') return failedScreen(p, () => drainPending(next));
    if (p.type === 'newProgram') return newProgramScreen(p, () => drainPending(next));
    if (p.type === 'sponsor') return sponsorScreen(p, () => drainPending(next));
    if (p.type === 'pivot') return pivotScreen(() => drainPending(next));
    return promotionScreen(p, () => drainPending(next));
  }

  // ---------------------------------------------------------------- special screens
  const MILESTONE_TEXT = [
    '',
    `The biology finally makes sense. A validated target and a handful of real hits: the program has a pulse.`,
    `After a hundred failed compounds, one series stands out. It's potent, selective, and doesn't kill the mice. Lead optimization is done.`,
    `Toxicology is clean enough. You file the IND and the FDA lets you dose a human for the first time. Someone brings champagne to the freezer room.`,
    `Phase 1 is a success: safe, tolerable, and, hint of a signal. The board goes quiet in the good way.`,
    `Phase 2 shows real efficacy. Analysts start using words like "best in class." Your competitors start using words like "well".`,
    `The pivotal trial reads out positive. The world starts paying attention, and the NDA is on its way to the FDA.`,
  ];

  function milestoneScreen(p, next) {
    const isApproval = p.stage === C.stages.length - 1;
    const st = C.stages[p.stage];
    show({
      art: isApproval ? 'approved' : p.stage >= 4 ? 'document' : 'pill',
      title: isApproval ? `FDA APPROVAL: ${p.name || ''}` : `${p.name ? p.name + ' ' : ''}milestone: ${st.name}`,
      paras: [
        isApproval
          ? `The letter arrives. Approved. A drug you helped invent will now help real patients. Nothing in your career will ever top this moment (though a CEO title might come close).`
          : MILESTONE_TEXT[p.stage],
      ],
      effects: [`Reputation +${p.rep}`, ...(p.runway ? [`Runway +${p.runway}`] : [])],
      choices: cont(next),
    });
  }

  const FAILED_TEXT = {
    3: `The Phase 1 data come back. The drug is safe enough, but the exposure is nowhere near what the models promised. Raising the dose raises the side effects. The team spends a long, quiet afternoon agreeing that there is no path forward.`,
    4: `The Phase 2 topline arrives at 6:12 AM. The primary endpoint is missed, and not by a hair. The subgroups tell no convincing story. By noon the board has agreed to discontinue the program. Most drugs fail here. Knowing that does not help.`,
    5: `The pivotal trial misses. Years of work, hundreds of patients, and the answer is no. The press release is two paragraphs long. Somebody leaves a single flower on the reception desk.`,
  };

  function failedScreen(p, next) {
    show({
      art: 'skull',
      title: `${p.name} is discontinued`,
      paras: [FAILED_TEXT[p.stage] || FAILED_TEXT[4], { text: 'Everyone who worked on it learned something. The company picks the next program from the pipeline.', cls: 'note' }],
      effects: ['Reputation -5', 'Runway -8'],
      choices: cont(next),
    });
  }

  function newProgramScreen(p, next) {
    const why = p.reason === 'failed'
      ? `The company regroups and moves its next molecule into development.`
      : `With a drug on the market, the company can afford a new bet. Research proposes the next molecule.`;
    show({
      art: 'pill',
      title: `New program: ${p.name}`,
      paras: [
        `${why} ${p.name} starts at ${C.stages[E.stageOf(p.boost || 0)].name}.`,
        p.boost ? { text: `Work you did earlier gives it a head start (${p.boost}% of the way).`, cls: 'lead' } : { text: 'Back to the beginning: target biology, assays and a whiteboard full of arrows.', cls: 'note' },
      ],
      choices: cont(next),
    });
  }

  function promotionScreen(p, next) {
    const r = E.ladder(state.cls)[p.rank];
    if (!puzzle) track('promotion', { cls: state.cls, rank: p.rank });
    show({
      art: r.art,
      title: `PROMOTION: ${r.title}`,
      paras: [
        `Your name is on the announcement email. Congratulations, you are now ${/^[AEIOU]/i.test(r.title) ? 'an' : 'a'} ${r.title}.`,
        r.blurb,
      ],
      effects: ['Energy +15'],
      choices: cont(next),
    });
  }

  const SPONSOR_TEXT = [
    `Your manager closes the door. "You're already doing the next job. I'm going to start saying that in rooms you're not in."`,
    `A senior leader you barely know asks you to present at their staff meeting. Afterwards: "I didn't know we had someone like you. Let's fix that."`,
    `Your skip-level puts your name on the talent review slide, in the box labeled "ready now".`,
  ];

  function sponsorScreen(p, next) {
    const target = E.ladder(state.cls)[state.rank + 1];
    show({
      art: 'handshake',
      title: 'Someone is in your corner',
      paras: [
        SPONSOR_TEXT[state.rank % SPONSOR_TEXT.length],
        `You meet every requirement for ${target.title} except reputation. Until you get there, your sponsor adds reputation every quarter.`,
      ],
      effects: [`Reputation +${p.rep} per quarter until promoted`],
      choices: cont(next),
    });
  }

  // Changing fields: pick a new class. Skills, reputation and history carry over; the rung may drop by one.
  function pivotScreen(next) {
    const here = C.backgrounds[state.cls];
    const opts = Object.entries(C.backgrounds).filter(([k]) => k !== state.cls).map(([k, bg]) => {
      const rank = E.pivotRank(state, k);
      const title = E.ladder(k)[rank].title;
      return {
        label: `Become ${/^[AEIOU]/i.test(title) ? 'an' : 'a'} ${title}`,
        tag: bg.name,
        sub: `${rank < state.rank ? 'One rung lower: you do not have the skills for the same level yet. ' : ''}${bg.perk.name}: ${bg.perk.desc}`,
        pick: () => {
          E.switchClass(state, k);
          track('pivot', { cls: k });
          save();
          next();
        },
      };
    });
    opts.push({ label: `Stay a ${here.name}`, sub: 'Same field, new company.', pick: next });
    show({
      art: 'plane',
      title: 'A new direction?',
      paras: [
        `You could keep doing what you do, or use this moment to change fields. Everything you have learned comes with you: your skills, your reputation, your network. Your title, your specialty and your daily work change.`,
      ],
      choices: opts,
    });
  }

  function burnoutScreen(next) {
    show({
      art: 'coffee',
      title: 'Burnout',
      paras: [
        `You stop mid-sentence in a meeting. You cannot remember what you were saying, and you cannot remember why it mattered.`,
        `Your manager gives you a sabbatical. Two quarters later you come back rested, a little humbled, and a little behind. If it happens again, it might be for good.`,
      ],
      effects: ['Reputation -8', 'Two quarters pass', 'Energy restored'],
      choices: cont(next),
    });
  }

  function endingScreen() {
    const end = state.ended;
    clearSave();
    track('career_end', { cls: state.cls, difficulty: state.difficulty, ending: end.type, rank: state.rank });
    const stats = [
      `Final rank: ${end.rank}`,
      `Career length: ${end.years} years`,
      `Drugs approved: ${state.approvals || 0} (programs run: ${state.programNo}, failed: ${state.failures || 0})`,
      `Score: ${end.score}`,
    ];
    show({
      art: end.art,
      title: end.title,
      paras: [...end.paras, { text: stats.join('\n'), cls: 'lead' }],
      choices: [
        { label: 'Start a new career', pick: () => { state = null; titleScreen(); } },
      ],
    });
  }


  // ---------------------------------------------------------------- Situational Awareness
  // Short puzzles taken from real (simulated) careers: a position, the events that really came next, and a goal to
  // reach within N quarters. No luck: every skill check takes 10, so the same moves always give the same result.
  const puzzlesById = {};
  for (const p of BR.puzzles) puzzlesById[p.id] = p;

  function solvedSet() {
    try { return new Set(JSON.parse(localStorage.getItem(SOLVED_KEY) || '[]')); } catch (e) { return new Set(); }
  }
  function markSolved(id) {
    const s = solvedSet(); s.add(id);
    try { localStorage.setItem(SOLVED_KEY, JSON.stringify([...s])); } catch (e) { /* ignore */ }
  }

  function goalText(p) {
    const s = p.start;
    const g = p.goal;
    const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
    const aims = [];
    if (g.rank != null) aims.push(`get promoted to ${E.ladder(p.cls)[g.rank].title}`);
    if (g.stage != null) aims.push(`get ${s.programName} to ${C.stages[g.stage].name}`);
    const skills = Object.entries(g.skill || {}).map(([k, n]) => `${E.LABEL[k]} to ${n}`);
    if (skills.length) aims.push(`raise ${and(skills)}`);
    const finish = [];
    if (g.runway != null) finish.push(`${g.runway} runway`);
    if (g.energy != null) finish.push(`${g.energy} energy`);
    const floors = [];
    if (g.minRunway != null) floors.push(`runway fall below ${g.minRunway}`);
    if (g.minEnergy != null) floors.push(`your energy fall below ${g.minEnergy}`);
    let text;
    if (aims.length) {
      text = `${aims.join(' and ')} within ${p.turns} quarters`;
      if (finish.length) text += `, finishing with at least ${and(finish)}`;
    } else {
      text = `finish ${p.turns} quarters with at least ${and(finish)}${g.runway != null && g.energy == null ? ', without a layoff' : ''}`;
    }
    if (floors.length) text += `, without letting ${floors.join(' or ')} at the end of any quarter`;
    return text[0].toUpperCase() + text.slice(1);
  }

  // ---------------------------------------------------------------- Puzzle of the Day
  // One puzzle per (local) calendar day, the same for everyone; the order is a fixed shuffle so classes alternate.
  // Solving today's puzzle extends a streak kept in this browser.
  const DAILY_KEY = 'biotech-rpg-daily';
  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayNumber = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const DAILY_ORDER = (() => {
    const ids = BR.puzzles.map((p) => p.id).sort();
    let a = 20261002; // fixed seed: the schedule only changes when puzzles are added
    const r = () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    // no class two days running: swap in the next puzzle of a different class
    const cls = (id) => puzzlesById[id].cls;
    for (let i = 1; i < ids.length; i++) {
      if (cls(ids[i]) !== cls(ids[i - 1])) continue;
      const j = ids.findIndex((id, k) => k > i && cls(id) !== cls(ids[i - 1]));
      if (j > 0) [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    return ids;
  })();
  const todaysPuzzle = () => puzzlesById[DAILY_ORDER[dayNumber(new Date()) % DAILY_ORDER.length]];
  function dailyRecord() {
    try { return JSON.parse(localStorage.getItem(DAILY_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  const solvedToday = () => dailyRecord().last === dayKey(new Date());
  function recordDailyWin() {
    const rec = dailyRecord();
    const today = dayKey(new Date());
    if (rec.last !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      rec.streak = rec.last === dayKey(yesterday) ? (rec.streak || 0) + 1 : 1;
      rec.best = Math.max(rec.best || 0, rec.streak);
      rec.last = today;
      try { localStorage.setItem(DAILY_KEY, JSON.stringify(rec)); } catch (e) { /* ignore */ }
    }
    return rec;
  }
  function untilTomorrow() {
    const now = new Date();
    const mins = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 60000);
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }
  function streakText() {
    const rec = dailyRecord();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const alive = rec.last === dayKey(new Date()) || rec.last === dayKey(yesterday);
    const streak = alive ? rec.streak || 0 : 0;
    return `Streak: ${streak} day${streak === 1 ? '' : 's'}${rec.best ? ` (best ${rec.best})` : ''}.`;
  }

  function puzzleOfTheDay() {
    puzzleBrief(todaysPuzzle());
  }

  function puzzleBrief(p) {
    E.setDeterministic(false);
    puzzle = null;
    state = null;
    const s = p.start;
    const rank = E.ladder(p.cls)[s.rank];
    show({
      art: rank.art,
      title: `Puzzle of the Day: ${p.title}`,
      paras: [
        { text: `A real moment from a simulated career where a few quarters of choices decide everything, like a chess puzzle. The events that come next are fixed and there is no luck: every skill check "takes 10", so it succeeds when 10 + your modifier meets the DC. ${solvedToday() ? 'Solved today: play it again any time.' : ''} ${streakText()} A new puzzle in ${untilTomorrow()}.`, cls: 'note' },
        p.brief,
        { text: `Goal: ${goalText(p)}.`, cls: 'lead' },
        { text: `You are ${/^[AEIOU]/i.test(rank.title) ? 'an' : 'a'} ${rank.title} (${C.backgrounds[p.cls].name}). Energy ${s.energy}, runway ${s.runway}, reputation ${s.rep}, ${s.programName} at ${C.stages[E.stageOf(s.program)].name} (${s.program}%).`, cls: 'note' },
      ],
      choices: [
        { label: 'Start', pick: () => startPuzzle(p) },
        { label: 'Hint', pick: () => show({ art: rank.art, title: p.title, paras: [{ text: p.hint, cls: 'lead' }], choices: [{ label: 'Start', pick: () => startPuzzle(p) }, { label: 'Back', pick: () => puzzleBrief(p) }] }) },
        { label: 'Back', pick: titleScreen },
      ],
    });
  }

  function startPuzzle(p) {
    E.setDifficulty('puzzle');
    E.setDeterministic(true);
    puzzle = p;
    state = E.puzzleStart(p);
    state.name = 'You';
    track('puzzle_start', { puzzle: p.id });
    planQuarter();
  }

  function leavePuzzle() {
    E.setDeterministic(false);
    puzzle = null;
    state = null;
    puzzleOfTheDay();
  }

  function solutionText(p) {
    return p.solution.map(([f, c], i) => {
      const ev = eventsById[p.script[i]];
      return `Quarter ${i + 1}: ${E.FOCUS[f].label}, then "${ev.choices[c].label}" (${ev.title})`;
    }).join('\n');
  }

  function puzzleResult(st) {
    const p = puzzle;
    const used = E.puzzleTurn(state);
    E.setDeterministic(false);
    const again = () => startPuzzle(p);
    const toTitle = () => { puzzle = null; state = null; titleScreen(); };
    track('puzzle_end', { puzzle: p.id, result: st.result === 'win' ? 'win' : 'lose' });
    if (st.result === 'win') {
      markSolved(p.id);
      if (p === todaysPuzzle()) recordDailyWin();
      show({
        art: 'trophy',
        title: 'Solved!',
        paras: [`${goalText(p)}: done in ${used} quarter${used === 1 ? '' : 's'}.`, { text: p.lesson, cls: 'lead' }, { text: `${streakText()} Come back tomorrow for a new puzzle (in ${untilTomorrow()}).`, cls: 'note' }],
        choices: [{ label: 'Back to the title screen', pick: toTitle }],
      });
    } else {
      show({
        art: 'skull',
        title: 'Not this time',
        paras: [st.reason, { text: `Hint: ${p.hint}`, cls: 'note' }],
        choices: [
          { label: 'Try again', pick: again },
          { label: 'Show a winning line', pick: () => show({ art: 'document', title: 'One winning line', paras: [solutionText(p), { text: p.lesson, cls: 'lead' }], choices: [{ label: 'Try it', pick: again }, { label: 'Back to the title screen', pick: toTitle }] }) },
          { label: 'Back to the title screen', pick: toTitle },
        ],
      });
    }
  }

  // ---------------------------------------------------------------- go
  track('visit', {});
  titleScreen();
})();
