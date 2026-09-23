/* Game content: backgrounds, career ladder, program stages and events.
 *
 * Event shape:
 *   { id, title, art, min, max, weight?, once?, cond?(state), text, choices: [...] }
 * Choice shape (either a fixed result or a d20 check):
 *   { label, res: {text, fx} }
 *   { label, check: {stat, dc}, ok: {text, fx}, bad: {text, fx} }
 * fx keys: science, data, clinical, network, leadership, business, energy, rep, runway, program,
 *          flag, unflag, integrity, contacts, hop (fraction of program lost changing jobs)
 * phase: optional pipeline phase (see `phases`); events favor their phase and are rare outside it.
 * check stats: any skill, or 'technical' (the best of Science, Data and Clinical).
 */
(function (root) {
  'use strict';
  const BR = (root.BR = root.BR || {});

  // Each class has a signature stat: +1 on every check made with it, plus a perk the engine applies.
  // core = quarterly actions that are always on offer for the class; costs = energy per action for that class
  // (core actions are cheap, adjacent ones cost more, outside-your-field ones cost the most).
  const backgrounds = {
    bench: {
      name: 'Bench Scientist',
      art: 'bench',
      blurb: 'Pipettes, gels, cell culture. You have golden hands and a lab notebook that other people actually understand.',
      stats: { science: 5, data: 1, clinical: 0, network: 1, leadership: 2, business: 1 },
      signature: 'science',
      repMult: 0.99,
      core: ['bench'],
      costs: { bench: 8, data: 12, clinical: 12, network: 14, lead: 12, biz: 16, fundraise: 16, program: 14 },
      perk: { name: 'Golden Hands', desc: '+1 to Science checks. Bench Work moves the program forward twice as much.' },
    },
    data: {
      name: 'Data Scientist',
      art: 'chart',
      blurb: 'Python, statistics and machine learning applied to biology. You find the signal everyone else missed in the noise.',
      stats: { science: 2, data: 5, clinical: 0, network: 1, leadership: 1, business: 1 },
      signature: 'data',
      repMult: 0.972,
      core: ['data'],
      costs: { bench: 12, data: 8, clinical: 14, network: 14, lead: 12, biz: 16, fundraise: 16, program: 14 },
      perk: { name: 'Signal in the Noise', desc: '+1 to Data checks. Crunching Data moves the program forward twice as much.' },
    },
    business: {
      name: 'Business & Strategy',
      art: 'boardroom',
      blurb: 'Business development, finance or strategy. You speak fluent "term sheet" and can find funding in a desert.',
      stats: { science: 1, data: 1, clinical: 0, network: 3, leadership: 2, business: 3 },
      signature: 'business',
      repMult: 1.078,
      core: ['biz', 'network', 'fundraise'],
      costs: { bench: 18, data: 18, clinical: 18, network: 8, lead: 12, biz: 8, fundraise: 10, program: 14 },
      perk: { name: 'Deal Maker', desc: '+1 to Business checks. Business Development and Fundraising bring in extra runway.' },
    },
    clinical: {
      name: 'Clinical & Medical',
      art: 'document',
      blurb: 'Trial protocols, site visits, patient stories. You are where a drug actually meets a human being, and you know how many forms that takes.',
      stats: { science: 2, data: 1, clinical: 4, network: 1, leadership: 1, business: 1 },
      signature: 'clinical',
      repMult: 1.0,
      core: ['clinical'],
      costs: { bench: 12, data: 14, clinical: 8, network: 12, lead: 12, biz: 16, fundraise: 16, program: 14 },
      perk: { name: 'Bedside Manner', desc: '+1 to Clinical checks. Clinical Work moves the program forward twice as much.' },
    },
  };

  const stages = [
    { at: 0, name: 'Target Discovery' },
    { at: 15, name: 'Lead Optimization' },
    { at: 30, name: 'IND-Enabling Studies' },
    { at: 45, name: 'Phase 1' },
    { at: 60, name: 'Phase 2' },
    { at: 80, name: 'Phase 3' },
    { at: 100, name: 'FDA Approved' },
  ];

  // Each class climbs its own ladder: different titles and different promotion requirements
  // (rep = reputation needed, req = minimum skills, stage = drug-program stage index; the pseudo-skill
  // 'technical' is the best of Science, Data and Clinical, and 'runway' is the company's cash runway).
  // Every ladder has the same length, so an event's min/max rank works for all classes, and every
  // ladder ends at the same CEO rung, so anyone can win.
  const CEO = {
    title: 'CEO', rep: 545, req: { leadership: 15, business: 15, technical: 8 }, stage: 6, art: 'crown',
    blurb: 'The buck stops here. So does the cash burn.',
  };
  const ladders = {
    // Lab path: science first, then people, then the business.
    bench: [
      { title: 'Research Associate', rep: 0, req: {}, stage: 0, art: 'bench',
        blurb: 'Your job: make the experiments work. Everyone else\'s job: take the credit.' },
      { title: 'Scientist', rep: 40, req: { science: 6 }, stage: 0, art: 'microscope',
        blurb: 'You now design your own experiments and own the results, good and bad.' },
      { title: 'Senior Scientist', rep: 90, req: { science: 8 }, stage: 0, art: 'flask',
        blurb: 'People bring you their broken assays. You have opinions about buffer.' },
      { title: 'Associate Director, Research', rep: 155, req: { science: 8, leadership: 4 }, stage: 1, art: 'tubes',
        blurb: 'A team of your own, a budget spreadsheet, and meetings about meetings.' },
      { title: 'Director of Research', rep: 235, req: { leadership: 7, network: 6 }, stage: 2, art: 'boardroom',
        blurb: 'You run a program. Your calendar runs you.' },
      { title: 'VP, R&D', rep: 325, req: { leadership: 10, business: 8, network: 7 }, stage: 3, art: 'building',
        blurb: 'You present to the board and you dream in Gantt charts.' },
      { title: 'Chief Scientific Officer', rep: 430, req: { business: 12, network: 10, leadership: 12 }, stage: 4, art: 'trophy',
        blurb: 'The science of the whole company rests on your (very stylish) shoulders.' },
      CEO,
    ],
    // Computational path: data mastery, then learn the biology, then the business.
    data: [
      { title: 'Data Analyst', rep: 0, req: {}, stage: 0, art: 'chart',
        blurb: 'You clean data other people generated. It is 80% of the job and 100% of the blame.' },
      { title: 'Data Scientist', rep: 40, req: { data: 6 }, stage: 0, art: 'chart',
        blurb: 'You choose the methods now. Biologists nod politely when you say "regularization".' },
      { title: 'Senior Data Scientist', rep: 90, req: { data: 8 }, stage: 0, art: 'coffee',
        blurb: 'Your code is the reference implementation. Your notebooks are still a mess.' },
      { title: 'Associate Director, Computational Biology', rep: 155, req: { data: 8, leadership: 4 }, stage: 1, art: 'tubes',
        blurb: 'You lead a team of people who are better at Python than you. You are better at meetings.' },
      { title: 'Director of Data Science', rep: 235, req: { leadership: 7, science: 4, network: 5 }, stage: 2, art: 'boardroom',
        blurb: 'You finally know what a knockout mouse is. You also know what a budget is.' },
      { title: 'VP, Data & AI', rep: 325, req: { leadership: 10, business: 8, network: 7 }, stage: 3, art: 'building',
        blurb: 'The board asks you about "AI strategy". You have opinions and a slide with a neural network on it.' },
      { title: 'Chief Data & AI Officer', rep: 430, req: { business: 12, network: 10, leadership: 12, science: 6 }, stage: 4, art: 'trophy',
        blurb: 'Every decision in the company now passes through a dashboard you approved.' },
      CEO,
    ],
    // Dealmaker path: funding leads the way; the company must be well financed at each step.
    business: [
      { title: 'Business Analyst', rep: 0, req: {}, stage: 0, art: 'money',
        blurb: 'You build models in spreadsheets nobody else wants to open.' },
      { title: 'BD Associate', rep: 40, req: { business: 5 }, stage: 0, art: 'handshake',
        blurb: 'You take the first calls with partners. You learn to say "exciting" with a straight face.' },
      { title: 'BD Manager', rep: 90, req: { business: 7, network: 5 }, stage: 0, art: 'phone',
        blurb: 'You own relationships now. Your phone never stops.' },
      { title: 'Associate Director, Corporate Development', rep: 155, req: { business: 8, network: 6, runway: 40 }, stage: 0, art: 'boardroom',
        blurb: 'Deals are your currency, and a well-funded company is your credential.' },
      { title: 'Director of Corporate Development', rep: 235, req: { business: 10, network: 7, runway: 45 }, stage: 1, art: 'money',
        blurb: 'You negotiate licenses, partnerships, and lunch orders, in that order of difficulty.' },
      { title: 'VP, Business Development', rep: 325, req: { business: 12, network: 8, leadership: 8, runway: 50 }, stage: 2, art: 'building',
        blurb: 'You bring in the money that keeps the science alive. The scientists are grateful, mostly.' },
      { title: 'Chief Business Officer', rep: 430, req: { business: 14, network: 10, leadership: 12, runway: 55 }, stage: 3, art: 'trophy',
        blurb: 'Every partnership, financing, and acquisition runs through your office and your calendar.' },
      CEO,
    ],
    // Clinical path: trial operations first; your career rides on how far the drug gets in the clinic.
    clinical: [
      { title: 'Clinical Research Associate', rep: 0, req: {}, stage: 0, art: 'document',
        blurb: 'You monitor sites, chase signatures, and know every coordinator by their coffee order.' },
      { title: 'Senior Clinical Research Associate', rep: 40, req: { clinical: 5 }, stage: 0, art: 'phone',
        blurb: 'You train the new CRAs. You have opinions about source-document verification.' },
      { title: 'Clinical Trial Manager', rep: 90, req: { clinical: 7 }, stage: 0, art: 'tubes',
        blurb: 'A whole trial is yours: sites, vendors, budgets, and a spreadsheet with 40 tabs.' },
      { title: 'Associate Director, Clinical Operations', rep: 155, req: { clinical: 8, leadership: 4 }, stage: 1, art: 'boardroom',
        blurb: 'You run several trials and several people. Meetings are your unit of measurement.' },
      { title: 'Director of Clinical Development', rep: 235, req: { clinical: 9, leadership: 6, science: 4 }, stage: 3, art: 'boardroom',
        blurb: 'You design the trials now, not just run them. Endpoints keep you up at night.' },
      { title: 'VP, Clinical Development', rep: 325, req: { clinical: 11, leadership: 9, network: 6 }, stage: 4, art: 'building',
        blurb: 'You speak to regulators as often as you speak to your family. Both conversations involve paperwork.' },
      { title: 'Chief Medical Officer', rep: 430, req: { clinical: 13, leadership: 12, business: 9, network: 9 }, stage: 5, art: 'trophy',
        blurb: 'The patients, the doctors, and the FDA all have your phone number. Only one of them calls at 2 AM.' },
      CEO,
    ],
  };

  // Shorthand builders keep the event list readable.
  const fixed = (label, text, fx) => ({ label, res: { text, fx } });
  const test = (label, stat, dc, ok, bad) => ({ label, check: { stat, dc }, ok, bad });
  const out = (text, fx) => ({ text, fx });

  const events = [
    // ------------------------------------------------------------------ early career
    {
      id: 'mycoplasma', track: 'bench', unlock: 6, title: 'Mycoplasma!', art: 'flask', min: 0, max: 2,
      text: `The cell culture room smells faintly of despair. Your cells look... off. A quick PCR confirms it: mycoplasma. Your milestone experiment is due in two weeks.`,
      choices: [
        fixed('Toss everything, thaw fresh vials, and start over',
          `Painful, but clean. You lose a week and gain a reputation for doing things properly.`,
          { energy: -15, rep: 3, science: 1 }),
        test('Try to rescue the cultures with antibiotics', 'science', 12,
          out(`The treatment works. Nobody ever needs to know how close it was.`, { rep: 4, program: 1, science: 1 }),
          out(`The contamination persists and spreads to a neighbor's plates. Apology cookies are baked.`, { rep: -3, energy: -10 })),
        test('Borrow clean cells from the lab down the hall', 'network', 10,
          out(`A friendly postdoc hands over a vial. You owe her lunch for a year.`, { network: 1, rep: 2, energy: -4 }),
          out(`Their cells are contaminated too. That explains the smell.`, { rep: -2, energy: -10 })),
      ],
    },
    {
      id: 'journal_club', title: 'Journal Club', art: 'document', min: 0, max: 3,
      text: `It is your turn to present at journal club. The paper is dense, the senior scientists are hungry, and someone has already whispered "I have some concerns about the stats."`,
      choices: [
        test('Dive into the methods and defend the paper', 'science', 12,
          out(`You spot a flaw before anyone else does. Heads nod approvingly.`, { rep: 5, science: 1 }),
          out(`You get a key detail wrong. The silence is loud.`, { rep: -2, energy: -5 })),
        fixed('Present it safely, slides straight from the abstract',
          `Nobody remembers it, which is the point.`, { rep: 1 }),
        test('Turn it into a lively discussion', 'leadership', 10,
          out(`The room comes alive. Even the grumpy PI asks a question.`, { rep: 4, leadership: 1 }),
          out(`Discussion derails into a debate about lunch. Time runs out.`, { rep: 0, energy: -3 })),
      ],
    },
    {
      id: 'irreproducible', title: 'It Does Not Replicate', art: 'chart', min: 0, max: 3,
      text: `Your exciting result from last quarter is not reproducible. Three repeats, three different answers. The group meeting slide with the beautiful bar chart is already in a draft manuscript.`,
      choices: [
        fixed('Report it honestly and propose troubleshooting',
          `It stings, but your manager appreciates the candor. Science is a marathon, not a Western blot.`,
          { rep: 4, program: -2, energy: -8, science: 1 }),
        test('Quietly drop the worst replicate', 'business', 14,
          out(`You get away with it. You sleep poorly anyway.`, { rep: 3, program: 1, integrity: 0 }),
          out(`Someone notices the missing data. Your integrity is now a formal topic of conversation.`, { rep: -15, integrity: 1, energy: -10 })),
        fixed('Ask for help redesigning the experiment',
          `A senior colleague adds a control you never thought of. It's humbling and useful.`,
          { network: 1, science: 1, energy: -8 }),
        test('Re-analyze the raw data with a proper statistical model', 'data', 12,
          out(`A mixed-effects model reveals a plate-position artifact. The real effect is smaller but genuine. You get to write the honest version of the story.`, { rep: 6, data: 1, program: 1, energy: -6 }),
          out(`The stats confirm the bad news, in more decimal places than anyone wanted.`, { rep: 1, data: 1, energy: -10 })),
      ],
    },
    {
      id: 'batch_effect', track: 'data', unlock: 6, title: 'Batch Effect', art: 'chart', min: 0, max: 4,
      text: `Your clustering shows two beautiful, tight groups. Everyone is thrilled about a "new subtype". You notice the groups line up perfectly with which technician ran the samples.`,
      choices: [
        test('Correct for the batch effect and re-run the analysis', 'data', 12,
          out(`The subtypes vanish, but a smaller, real signal appears underneath. Your careful work saves the team from a public embarrassment.`, { rep: 7, data: 1, program: 2 }),
          out(`The correction eats the signal too. Ambiguity all round.`, { rep: 1, data: 1, energy: -8 })),
        test('Ask the bench team to re-run a randomized plate layout', 'network', 11,
          out(`The wet-lab team is glad to help. The new run is clean, and you get a reputation as someone who makes both sides better.`, { network: 1, rep: 4, leadership: 1, energy: -6 }),
          out(`They are swamped. The re-run is postponed indefinitely.`, { energy: -4 })),
        fixed('Present the subtypes and hope no one asks',
          `A postdoc asks about the technician column. You have never wanted a floor to swallow you more.`, { rep: -6, integrity: 1 }),
      ],
    },
    {
      id: 'ml_model', track: 'data', unlock: 6, title: 'The Model That Works Too Well', art: 'chart', min: 1, max: 6,
      text: `Your machine-learning model predicts compound activity with 98% accuracy. The team wants to base the next round of synthesis on it. Something feels off.`,
      choices: [
        test('Audit the training data for leakage', 'data', 13,
          out(`Duplicate compounds across train and test sets. Fixed, the model is a modest but real 74%. Everyone trusts it more for the transparency.`, { rep: 6, data: 1, program: 2 }),
          out(`You find nothing conclusive. The model goes ahead with a big asterisk.`, { program: 1, energy: -8 })),
        test('Validate it with a blinded experiment at the bench', 'science', 13,
          out(`Wet-lab confirms 8 out of 10 top predictions. The model earns its stripes.`, { program: 4, science: 1, data: 1, rep: 5 }),
          out(`Only 2 of 10 hold up. The team goes back to the drawing board.`, { program: -1, energy: -8, data: 1 })),
        fixed('Ship it and celebrate the win',
          `The synthesis round produces mostly duds. Nobody blames the model. Yet.`, { program: -2, rep: -3, runway: -3 }),
      ],
    },
    {
      id: 'freezer', track: 'bench', unlock: 6, title: 'The -80 Alarm', art: 'freezer', min: 0, max: 3,
      text: `2:14 AM. Your phone buzzes: freezer alarm. The -80 that holds three years of samples is warming. Nobody else has picked up.`,
      choices: [
        fixed('Drive in and move the samples yourself',
          `You save most of them, and your sleep schedule takes the hit. Word gets around.`,
          { energy: -20, rep: 6 }),
        test('Call facilities and talk them through it', 'network', 10,
          out(`A facilities tech you once helped shows up in ten minutes. Crisis averted.`, { network: 1, rep: 3, energy: -4 }),
          out(`Nobody answers until 6 AM. Some samples are lost.`, { rep: -6 })),
        fixed('Mute the phone and go back to sleep',
          `You wake up to a group email with a subject line in ALL CAPS. Ouch.`,
          { rep: -8, program: -2, energy: 8 }),
      ],
    },
    {
      id: 'poster', title: 'Poster Session', art: 'plane', min: 0, max: 3,
      text: `You are presenting a poster at a big meeting. Between the coffee and the free tote bags, you spot a scientist whose papers you have quoted for years, standing alone.`,
      choices: [
        test('Walk over and introduce yourself', 'network', 11,
          out(`They love your poster. You leave with a business card and an open invitation to visit their lab.`, { network: 2, rep: 4, contacts: 1 }),
          out(`They are polite, distracted, and looking over your shoulder. You survive.`, { network: 0, energy: -4 })),
        fixed('Stick to the poster and talk to whoever comes by',
          `A few thoughtful conversations. You make a couple of useful contacts.`, { network: 1, rep: 2 }),
        fixed('Skip the reception and rest at the hotel',
          `The bed is wonderful. Your network is unchanged.`, { energy: 15 }),
      ],
    },
    {
      id: 'intern', title: 'The Struggling Intern', art: 'tubes', min: 0, max: 3,
      text: `The summer intern you have been assigned has just mislabeled 96 samples. They look like they are about to cry.`,
      choices: [
        test('Sit down and teach them a labeling system', 'leadership', 10,
          out(`They get it. By August they are running your assays better than you did at their age.`, { leadership: 1, rep: 3, energy: -5, flag: 'mentored_intern' }),
          out(`Your explanation confuses them further, but at least you tried.`, { leadership: 1, energy: -8 })),
        fixed('Relabel the samples yourself overnight',
          `You fix it, but the intern learns nothing and you get no sleep.`, { energy: -14, rep: 1 }),
        fixed('Tell them to figure it out',
          `The intern stops asking questions. This will not end well.`, { rep: -3, leadership: -1 }),
      ],
    },
    {
      id: 'new_assay', track: 'bench', unlock: 6, title: 'A Better Assay', art: 'tubes', min: 0, max: 3,
      text: `You have an idea: a cheaper, faster assay that could cut screening time in half. It's a gamble on your own time.`,
      choices: [
        test('Build it after hours and validate it', 'science', 13,
          out(`It works! The whole team switches to your assay. Your name goes on the SOP.`, { science: 1, rep: 6, program: 3 }),
          out(`It's a promising failure. You learn a lot; the team politely nods.`, { science: 1, energy: -12 })),
        fixed('Pitch it to your manager and let them decide',
          `They like it and add it to next quarter's plan. You get partial credit.`, { rep: 2, program: 1 }),
        fixed('Keep doing things the old way',
          `Nothing changes. Nothing breaks. Nothing happens.`, {}),
      ],
    },
    {
      id: 'happy_hour', title: 'Happy Hour with the VP', art: 'handshake', min: 0, max: 4,
      text: `Friday happy hour. The VP of Research is at the bar, uncharacteristically alone, ordering a seltzer.`,
      choices: [
        test('Ask about their career path', 'network', 12,
          out(`They tell a great story about their first failed program. They remember your name Monday.`, { network: 1, rep: 5 }),
          out(`You accidentally ask a question about their ex-employer. Awkward.`, { rep: -2 })),
        fixed('Stay with the team and keep it casual',
          `Fun, low stakes, and you feel a little more like part of the crew.`, { leadership: 1, energy: 5 }),
        fixed('Leave early and get some sleep',
          `You wake up rested. The social capital ledger stays flat.`, { energy: 10 }),
      ],
    },
    {
      id: 'authorship', title: 'Authorship Dispute', art: 'document', min: 0, max: 2,
      text: `A draft manuscript circulates. Your name is missing from the author list, though you did nearly half the experiments.`,
      choices: [
        test('Politely but firmly bring it up with the PI', 'leadership', 11,
          out(`The PI is embarrassed, adds you as co-first author, and thanks you for speaking up.`, { rep: 7, leadership: 1 }),
          out(`You end up as the fourth author, which is technically a win. The tension lingers.`, { rep: 1, energy: -8 })),
        test('Get a mentor to advocate for you', 'network', 11,
          out(`Your mentor makes one phone call. Suddenly there is a spot for you.`, { rep: 6, network: 1 }),
          out(`Your mentor is too busy. You have to settle for an acknowledgment.`, { rep: 0 })),
        fixed('Let it go and focus on the next project',
          `You keep the peace and lose a line on your CV.`, { energy: 5, rep: -1 }),
      ],
    },
    // ------------------------------------------------------------------ mid career
    {
      id: 'cro', track: 'business', unlock: 6, title: 'Choosing a CRO', art: 'money', min: 2, max: 5,
      text: `The program needs a contract research organization for its next round of studies. Three proposals sit on your desk: bargain, premium, or do it in-house.`,
      choices: [
        test('Go with the low-cost CRO and manage them tightly', 'business', 13,
          out(`Careful oversight pays off. You save cash and the data are solid.`, { runway: 8, program: 3, business: 1, rep: 3 }),
          out(`Delays and sloppy data. You spend the quarter chasing emails.`, { runway: -4, program: -1, energy: -10, rep: -2 })),
        fixed('Pay for the premium CRO',
          `Beautiful reports, on time, at a price that makes finance wince.`, { runway: -8, program: 5, rep: 3 }),
        test('Run it in-house with your own team', 'leadership', 13,
          out(`Your team steps up. Morale and results both go up.`, { program: 4, leadership: 1, rep: 4, energy: -10 }),
          out(`The team is overloaded, and the results are late.`, { program: 1, energy: -14, rep: -1 })),
      ],
    },
    {
      id: 'tox_signal', title: 'Tox Signal', art: 'mouse', min: 2, max: 6, cond: (s) => s.program >= 20,
      text: `The rat GLP-tox study shows an unexpected liver enzyme bump at the high dose. Not dramatic, but it is there. Regulatory affairs is asking what you plan to do about it.`,
      choices: [
        test('Model the exposure-response and design a follow-up study', 'technical', 14,
          out(`The follow-up shows the effect is reversible and dose-dependent. The team relaxes.`, { program: 4, science: 1, rep: 5, runway: -3 }),
          out(`The follow-up muddies the water. You lose a quarter.`, { program: -3, runway: -5, energy: -8 })),
        fixed('Pause and reassess the whole dosing plan',
          `Cautious and slow. It costs a few months but nobody gets hurt.`, { program: -1, runway: -3, rep: 2 }),
        test('Downplay it in the update deck', 'business', 15,
          out(`The deck goes over smoothly. You are not sure you did the right thing.`, { program: 2, rep: 2, integrity: 0 }),
          out(`A regulator reads the appendix. You get a stern letter and a very public correction.`, { rep: -14, integrity: 1, program: -4 })),
      ],
    },
    {
      id: 'budget_cut', title: 'Budget Cut', art: 'money', min: 2, max: 5,
      text: `Finance announces a 15% cut across R&D. Your team's headcount plan is now fiction. Meetings have been scheduled with "Reprioritization" in the title.`,
      choices: [
        test('Reprioritize ruthlessly and cut the weakest project', 'business', 13,
          out(`You cut a beloved but stalled project and reallocate the money. The program moves faster.`, { program: 3, business: 1, rep: 4 }),
          out(`The wrong project gets cut. Someone eventually notices.`, { program: -2, rep: -3 })),
        test('Fight for the budget with senior leadership', 'network', 13,
          out(`A friendly VP backs you. Your budget is intact.`, { runway: 4, rep: 5, network: 1 }),
          out(`You burn political capital and still lose.`, { rep: -4, energy: -8 })),
        fixed('Let go of a contractor and keep moving',
          `It is the right call for the budget and a terrible feeling for the humans involved.`, { runway: 5, leadership: 1, energy: -8 }),
      ],
    },
    {
      id: 'recruiter', title: 'The Recruiter Calls', art: 'phone', min: 1, max: 5, weight: 0.8,
      text: `An unfamiliar number. It's a recruiter for a hot Series B startup working on a modality your current company keeps calling "too risky." They offer more equity, a fancier title... and a shorter runway.`,
      choices: [
        fixed('Take the job',
          `You pack your desk. The new place has better snacks, a nice title, and a pipeline that is half in your head. Program progress carries over partially.`,
          { hop: 0.3, rep: 8, business: 1, network: 1, energy: -10, runway: 0 }),
        test('Use the offer to negotiate a raise', 'network', 12,
          out(`Your boss finds a sudden budget miracle. You get a promotion-sized raise and a public thank-you.`, { rep: 8, runway: 0, energy: 5 }),
          out(`They call your bluff. Awkward.`, { rep: -4 })),
        fixed('Politely decline',
          `Loyalty noted. Your boss buys you a coffee.`, { rep: 2 }),
      ],
    },
    {
      id: 'team_conflict', title: 'Two Alphas', art: 'boardroom', min: 2, max: 6,
      text: `Two of your best scientists are no longer speaking to each other. One says the other stole a figure. The other says the first one is a "cancer on the team".`,
      choices: [
        test('Mediate a frank conversation between them', 'leadership', 13,
          out(`After two hours and a lot of tissues, they agree on a shared plan. The team applauds you.`, { leadership: 2, rep: 5, energy: -8 }),
          out(`The mediation goes sideways. One of them takes a job elsewhere.`, { leadership: 1, rep: -3, program: -2 })),
        fixed('Separate them onto different projects',
          `Peace at the cost of some inefficiency.`, { program: -1, energy: -4, leadership: 1 }),
        fixed('Send it to HR',
          `HR handles it, slowly. You avoid the fallout and the credit.`, { energy: 0, rep: 0 }),
      ],
    },
    {
      id: 'patent', track: 'business', unlock: 6, title: 'Patent Race', art: 'document', min: 1, max: 5,
      text: `A competitor is presenting at a conference next month. You have a novel method that may be patentable, but the filing takes real effort and legal fees.`,
      choices: [
        test('Fast-track a provisional patent', 'business', 12,
          out(`You file just in time. The IP position is strong, and finance is thrilled.`, { rep: 6, runway: 3, business: 1 }),
          out(`The filing has gaps. IP counsel is not happy.`, { rep: -1, energy: -10 })),
        fixed('Publish first, patent never',
          `A nice paper and a big citation count, but no moat.`, { rep: 4, science: 1, runway: -2 }),
        fixed('Hand it off to legal and move on',
          `It goes into the queue. Something will happen, eventually.`, { rep: 1 }),
      ],
    },
    {
      id: 'reorg', title: 'Reorg!', art: 'boardroom', min: 2, max: 6,
      text: `An all-hands is called. Slides show a new org chart. Your boss is now reporting to someone you have never met. There is a lot of talk about "synergy".`,
      choices: [
        test('Get ahead of it and meet the new leaders', 'network', 12,
          out(`A coffee with the new head of R&D turns into a solid working relationship.`, { rep: 6, network: 1 }),
          out(`They never reply. You wonder what they say about you.`, { rep: -1, energy: -4 })),
        test('Keep your team calm and shipping', 'leadership', 12,
          out(`Your team stays focused while others flail. Leadership notices.`, { rep: 6, leadership: 1, program: 2 }),
          out(`Morale dips and two people update their LinkedIn.`, { rep: -2, program: -1 })),
        fixed('Keep your head down and hope it blows over',
          `It blows over. Eventually.`, { energy: 2 }),
      ],
    },
    {
      id: 'kol', title: 'A KOL Wants to Collaborate', art: 'handshake', min: 2, max: 6,
      text: `A renowned academic, a true key opinion leader, has read your poster and wants to collaborate. Their lab holds rare patient samples that could de-risk your target.`,
      choices: [
        test('Negotiate a smart, balanced collaboration', 'business', 13,
          out(`A tidy agreement gives you access to the samples and them a co-authorship. Everybody's happy.`, { program: 4, network: 1, rep: 5 }),
          out(`Legal takes six months. The moment passes.`, { program: 0, energy: -6 })),
        test('Charm them with an in-person visit', 'network', 12,
          out(`Dinner goes brilliantly. They become an advisor and a friend.`, { network: 2, program: 3, rep: 4 }),
          out(`They cancel at the last minute. The trip costs you money.`, { runway: -2, energy: -6 })),
        fixed('Say thanks, not now',
          `You have enough on your plate. They will remember that, maybe.`, { energy: 3 }),
      ],
    },
    {
      id: 'ind_meeting', title: 'Pre-IND Meeting', art: 'document', min: 3, max: 5, once: true, cond: (s) => s.program >= 25,
      text: `The FDA has granted you a pre-IND meeting. Regulatory affairs has prepared a 200-page briefing book. Half the questions are about a study you have not finished yet.`,
      choices: [
        test('Lead the scientific discussion yourself', 'technical', 14,
          out(`Your command of the data wins over the reviewers. They give clear, actionable guidance.`, { program: 8, rep: 8, science: 1 }),
          out(`You stumble over a question about metabolites. The feedback is stern.`, { program: 2, rep: -2 })),
        test('Let regulatory lead and strategize the outcomes', 'business', 14,
          out(`Smooth. The FDA is satisfied and the path forward is clear.`, { program: 7, rep: 6, business: 1 }),
          out(`A key request slips through. You must run an extra study.`, { program: 0, runway: -4 })),
        fixed('Ask for a written response only',
          `Safe, slower, and less informative.`, { program: 3 }),
      ],
    },
    {
      id: 'key_hire', title: 'The Key Hire', art: 'handshake', min: 3, max: 6,
      text: `You have a headcount for one senior hire. One candidate is a brilliant but abrasive scientist. Another is a steady, collaborative operator with a lighter CV.`,
      choices: [
        test('Hire the brilliant scientist and manage the ego', 'leadership', 13,
          out(`They deliver a breakthrough in three months. The abrasive part is real, but manageable.`, { program: 5, rep: 5, leadership: 1 }),
          out(`Two people resign the first quarter. The breakthrough never comes.`, { program: -1, rep: -4, leadership: 1 })),
        fixed('Hire the steady operator',
          `They make the whole team better. The program advances at a comfortable pace.`, { program: 3, leadership: 1, rep: 2 }),
        fixed('Leave the position open and save the money',
          `The team is stretched and morale is worse. Finance loves you.`, { runway: 6, energy: -6, rep: -1 }),
      ],
    },
    // ------------------------------------------------------------------ senior
    {
      id: 'phase1_dlt', title: 'Dose-Limiting Toxicity', art: 'chart', min: 4, max: 7, cond: (s) => s.program >= 45,
      text: `A Phase 1 patient has a dose-limiting toxicity at the second dose level. The Safety Review Committee is meeting tomorrow morning. Investors have already noticed the unusual conference-call invite.`,
      choices: [
        test('Propose a protocol amendment with new monitoring', 'technical', 16,
          out(`The committee agrees. The study continues with a tighter safety net, and the data start looking good.`, { program: 6, rep: 8, science: 1 }),
          out(`The committee wants a clinical hold. You lose months.`, { program: -6, runway: -8, rep: -3 })),
        fixed('Pause dosing and investigate first',
          `The safe choice. You lose time and gain credibility with regulators.`, { program: -2, rep: 5, runway: -4 }),
        test('Keep going and argue it is unrelated', 'leadership', 17,
          out(`The committee reluctantly agrees. Somehow it works out this time.`, { program: 5, rep: 3, integrity: 0 }),
          out(`A second event follows. The FDA places the program on hold.`, { program: -10, rep: -12, runway: -10, integrity: 1 })),
      ],
    },
    {
      id: 'board', title: 'Board Meeting', art: 'boardroom', min: 4, max: 7,
      text: `Quarterly board meeting. Your pipeline slide is on page 27. Somebody has just asked, "Why is this taking so long?"`,
      choices: [
        test('Give a crisp, data-driven presentation', 'business', 16,
          out(`You stick the landing. The Chair says "excellent" twice, which for them is a standing ovation.`, { rep: 10, business: 1, runway: 5 }),
          out(`The numbers do not tie to the last deck. Awkward silence and follow-up questions.`, { rep: -4, energy: -8 })),
        test('Tell the story of the science and the patients', 'leadership', 16,
          out(`The room goes quiet. The board sees the vision.`, { rep: 9, leadership: 1, program: 2 }),
          out(`One director checks their watch. It does not go well.`, { rep: -2, energy: -6 })),
        fixed('Delegate the presentation to your best direct report',
          `They shine. The board remembers their name and, mostly, yours.`, { rep: 4, leadership: 1, energy: 4 }),
      ],
    },
    {
      id: 'fundraise', title: 'The Roadshow', art: 'plane', min: 4, max: 7,
      text: `Runway is looking thin. It's time for a financing roadshow: 25 meetings in 10 days, each with a partner who will ask why your target isn't crowded (or is).`,
      choices: [
        test('Pitch relentlessly across every fund', 'business', 16,
          out(`A lead investor commits, others follow. You close the round with a decent valuation.`, { runway: 40, rep: 10, business: 1, energy: -18 }),
          out(`Several passes, one soft interest. You limp back with a small bridge.`, { runway: 12, energy: -18, rep: -1 })),
        test('Lean on your network for warm intros', 'network', 15,
          out(`Warm intros make all the difference. Two term sheets land in one week.`, { runway: 35, network: 1, rep: 8, energy: -10 }),
          out(`A friend's friend takes a call... and passes.`, { runway: 8, energy: -10 })),
        fixed('Cut burn and stretch the runway instead',
          `A quiet quarter of belt-tightening. The team notices.`, { runway: 10, program: -2, rep: -2 }),
      ],
    },
    {
      id: 'acquisition', title: 'Big Pharma Comes Calling', art: 'handshake', min: 5, max: 7, once: true,
      text: `A large pharma company wants to acquire the program. The offer is generous, but you'd lose independence. Or you can walk away and try to go all the way alone.`,
      choices: [
        fixed('Accept the deal',
          `The cash lands. You stay on as head of the program inside the acquirer. It's safer, but less swashbuckling.`,
          { runway: 100, rep: 15, business: 1, program: 4, hop: 0 }),
        test('Negotiate a better price', 'business', 18,
          out(`They come back with another 30%. The board is delighted.`, { runway: 100, rep: 22, business: 2, program: 4 }),
          out(`They walk. The board is unhappy.`, { rep: -10, runway: -8 })),
        fixed('Decline and keep building',
          `You bet on yourself. Your team cheers; your CFO sweats.`, { rep: 5, leadership: 1, runway: -8 }),
      ],
    },
    {
      id: 'competitor', title: 'A Competitor Appears', art: 'chart', min: 3, max: 7,
      text: `A well-funded rival announced a nearly identical mechanism. Their press release used the word "first". It's on the front page of every trade newsletter.`,
      choices: [
        test('Accelerate to stay ahead', 'leadership', 14,
          out(`The team rallies, and you hit the next milestone two months early.`, { program: 6, rep: 5, energy: -14 }),
          out(`The rush causes mistakes. Quality suffers.`, { program: 1, rep: -3, energy: -14 })),
        test('Differentiate with a better target profile', 'technical', 15,
          out(`A cleverly designed biomarker strategy makes your asset look better on paper and in the clinic.`, { program: 4, science: 1, rep: 6 }),
          out(`Your differentiation is real, but expensive to prove.`, { runway: -6, program: 1 })),
        fixed('Try to partner with the competitor',
          `An awkward but productive conversation. You leave with an NDA and a hint of hope.`, { network: 1, business: 1, rep: 2 }),
      ],
    },
    {
      id: 'adcomm', title: 'Advisory Committee', art: 'document', min: 5, max: 7, once: true, cond: (s) => s.program >= 60,
      text: `The FDA convenes an advisory committee to discuss your drug. It is livestreamed. Patients are in the audience. A panelist has just raised an eyebrow at your survival curve.`,
      choices: [
        test('Present the data yourself', 'technical', 17,
          out(`Your command of the data and the patient stories carries the room. The panel votes 11 to 3 in favor.`, { program: 12, rep: 15, science: 1 }),
          out(`A question about a subgroup analysis sends you into a spiral. The vote is close.`, { program: 3, rep: 0, energy: -12 })),
        test('Put your best clinician up front', 'leadership', 16,
          out(`Your clinical lead is brilliant, and you look like a wise executive.`, { program: 10, rep: 12, leadership: 1 }),
          out(`The clinician goes off script. The committee is skeptical.`, { program: 2, rep: -4 })),
        fixed('Ask for a postponement to strengthen the package',
          `The FDA grants it. Your investors do not love the delay.`, { program: 2, runway: -8, rep: -2 }),
      ],
    },
    {
      id: 'rif', title: 'Reduction in Force', art: 'handout', min: 4, max: 7,
      text: `The CFO has run the numbers. To reach the next milestone the company must cut 20% of headcount. You get to influence who is on the list.`,
      choices: [
        test('Handle it with transparency and care', 'leadership', 15,
          out(`You deliver hard news respectfully. Those staying trust you; those leaving write recommendations.`, { leadership: 2, rep: 6, runway: 12, energy: -14 }),
          out(`Rumors leak before you finish. Trust is shaken.`, { runway: 12, rep: -4, energy: -14 })),
        fixed('Push back and cut executive pay first',
          `A bold move. Some cheer; some roll their eyes.`, { rep: 4, runway: 6, leadership: 1, business: 0 }),
        fixed('Let HR run it',
          `Cold but efficient. Nobody thanks you.`, { runway: 12, rep: -3 }),
      ],
    },
    {
      id: 'activist', title: 'Activist Investor', art: 'money', min: 6, max: 7,
      text: `An activist fund has taken a 6% stake in the company and released an open letter calling for a "strategic review." They want a sale, a pivot, or your job.`,
      choices: [
        test('Publicly defend the strategy with data', 'business', 19,
          out(`Shareholders side with you. The activist's letter ages like milk.`, { rep: 14, business: 2, runway: 10 }),
          out(`The stock drops and the pressure builds.`, { rep: -8, runway: -10 })),
        test('Negotiate a board seat and a truce', 'network', 18,
          out(`A seat and a smile. The activist quiets down, mostly.`, { rep: 9, network: 1, energy: -8 }),
          out(`They take the seat, and the room gets tense.`, { rep: -2, energy: -8 })),
        fixed('Ignore the letter',
          `A brave choice and a foolish one. The rumor mill has a field day.`, { rep: -6, energy: -4 }),
      ],
    },
    {
      id: 'leak', title: 'The Story in the Trade Press', art: 'document', min: 5, max: 7,
      text: `A trade publication reports, citing "people familiar with the matter", that your trial has been paused. It is half true: one site paused enrollment after a staffing change. The stock is down 12% before lunch and the phones are ringing.`,
      choices: [
        test('Issue a clear, factual statement quickly', 'leadership', 17,
          out(`A short statement explains what happened at the one site. The stock recovers most of the drop by the close.`, { rep: 9, leadership: 1 }),
          out(`The statement is accurate but late, and the story has already spread.`, { rep: -5, energy: -10 })),
        fixed('Investigate how internal information got out',
          `You find that a vendor email was forwarded too widely. Access is tightened. Some colleagues feel suspected.`, { rep: -1, energy: -10 }),
        fixed('Let investor relations handle it',
          `A standard statement goes out. It is fine, and it costs a day of confusion.`, { runway: -3 }),
      ],
    },
    {
      id: 'keynote', title: 'Keynote Invitation', art: 'plane', min: 3, max: 7,
      text: `You are invited to give a keynote at a major industry conference. The audience includes investors, journalists, and probably your future co-founder.`,
      choices: [
        test('Give the talk of your life', 'leadership', 15,
          out(`Standing ovation. Three unsolicited job offers and two term-sheet DMs arrive by dinner.`, { rep: 12, network: 2, leadership: 1 }),
          out(`The slides freeze at slide 4. You improvise gamely.`, { rep: 1, network: 1, energy: -8 })),
        fixed('Send a deputy instead',
          `They do fine. You do not get the visibility.`, { leadership: 1, energy: 6 }),
        fixed('Decline politely',
          `You are busy, and that is fair.`, { energy: 4 }),
      ],
    },
    // ------------------------------------------------------------------ anywhere
    {
      id: 'lucky_paper', title: 'Accepted With Minor Revisions', art: 'trophy', min: 0, max: 7, weight: 0.35,
      text: `A manuscript you contributed to, submitted months ago and nearly forgotten, comes back from a well-regarded journal: accepted with minor revisions. Two reviewers liked it. The third wants one more control, which you already have.`,
      choices: [
        fixed('Turn the revisions around quickly and celebrate', `The paper is published a month later. A few groups get in touch about collaborating.`, { rep: 10, network: 1 }),
        fixed('Use the momentum to propose a follow-up project',
          `The publication gives your follow-up idea credibility, and it gets a small budget.`, { rep: 6, program: 3, science: 1 }),
      ],
    },
    {
      id: 'imposter', title: 'Imposter Syndrome', art: 'coffee', min: 0, max: 7, weight: 0.7,
      text: `At 11 PM, staring at a spreadsheet, you realize that everyone around you seems to know what they are doing. Maybe you are the only one making it up as you go.`,
      choices: [
        test('Call your mentor', 'network', 8,
          out(`Your mentor laughs kindly: "Everyone feels that. The trick is to do it anyway." You feel a hundred pounds lighter.`, { energy: 15, rep: 1, flag: 'mentor' }),
          out(`Straight to voicemail. You leave a rambling message.`, { energy: 0 })),
        fixed('Push through and finish the spreadsheet',
          `The spreadsheet is fine. You are wrecked.`, { energy: -12, rep: 2 }),
        fixed('Close the laptop and go for a walk',
          `The air smells like rain. The spreadsheet can wait.`, { energy: 20 }),
      ],
    },
    {
      id: 'shortage', title: 'Reagent Shortage', art: 'tubes', min: 0, max: 7, weight: 0.8,
      text: `The vendor you rely on for a critical reagent has a six-month backlog. Your entire team's plan depends on it.`,
      choices: [
        test('Call around and source it from another vendor', 'network', 12,
          out(`A friend at another biotech gives you half their stock in exchange for a favor to be named later.`, { network: 1, rep: 3, program: 1 }),
          out(`Nobody has any. You end up rerouting your experiments.`, { program: -1, energy: -8 })),
        test('Redesign the experiment around what you have', 'science', 13,
          out(`Your workaround is elegant. It's now the official protocol.`, { science: 1, rep: 5, program: 2 }),
          out(`The new design is noisy. You spend weeks debugging.`, { program: -2, energy: -10 })),
        fixed('Pay the broker\'s premium',
          `Expensive, but effective.`, { runway: -6, program: 1 }),
      ],
    },
    {
      id: 'mentor_offer', title: 'A Mentor Appears', art: 'handshake', min: 0, max: 4, once: true, weight: 0.8,
      text: `A senior director you barely know pulls you aside after a meeting. "I like how you think. Want to grab coffee once a month? I'll tell you what I wish I knew at your age."`,
      choices: [
        fixed('Say yes right away',
          `Those coffees become the best career investment you have ever made.`, { network: 1, rep: 3, flag: 'mentor' }),
        fixed('Say yes, but only if there is time',
          `You reschedule twice and lose momentum. Still valuable, though.`, { network: 1, rep: 1 }),
        fixed('Politely decline',
          `Maybe next time. Or not.`, {}),
      ],
    },
  ];

  const systemEvents = {
    layoff: {
      id: 'layoff', title: 'Out of Runway', art: 'handout', min: 0, max: 7,
      text: `The all-hands invite says "Important Update." The company has run out of cash. The CEO uses the phrase "difficult decision" four times. Boxes are being distributed.`,
      choices: [
        fixed('Take the severance and find a new job',
          `Three weeks of stress and a dozen coffees later, you land somewhere new. Some of your program work follows you, some does not.`,
          { hop: 0.5, rep: -4, energy: -10, network: 1 }),
        test('Help with a bridge financing to keep the doors open', 'business', 14,
          out(`Your pitch and your team's data buy another few quarters. The company survives, barely.`, { runway: 40, rep: 10, business: 1 }),
          out(`The bridge falls apart. You are out of a job with your name on a failed pitch.`, { hop: 0.5, rep: -8, energy: -10 })),
      ],
    },
  };

  // Difficulty presets: tuning values the engine applies for the whole career (see TUNING in engine.js).
  // Calibrated with tools/simulate.js: an expert bot, an average bot (best option ~60% of the time) and a random bot.
  const difficulties = {
    relaxed: {
      label: 'Relaxed',
      blurb: 'A forgiving climb. Careers usually reach the top in about twenty years. Good for exploring the scenarios.',
      tuning: { repScale: 0.78, dcOffset: 0 },
    },
    standard: {
      label: 'Standard',
      blurb: 'The intended challenge. Most careers take nearly the full thirty years, and sloppy choices cost you the corner office.',
      tuning: { repScale: 0.525, dcOffset: 1 },
    },
    hard: {
      label: 'Hard',
      blurb: 'For people who read every option. Reputation comes slowly, checks are tougher, and the clock is unforgiving.',
      tuning: { repScale: 0.49, dcOffset: 2 },
    },
  };

  // Pipeline phases: the program stages (indexes into `stages`) where an event naturally happens.
  // An event with a `phase` is favored while the drug program is inside that range and rare outside it.
  // (0 Target Discovery, 1 Lead Optimization, 2 IND-Enabling, 3 Phase 1, 4 Phase 2, 5 Phase 3, 6 Approved)
  const phases = {
    early: [0, 2],       // discovery through preclinical: chemistry, biology, assays, animal work
    discovery: [0, 1],
    preclinical: [1, 2],
    translation: [2, 3], // getting to the clinic: IND, manufacturing, first-in-human
    clinical: [3, 5],    // trials
    late: [4, 6],        // late-stage trials, filing and launch
    launch: [5, 6],
  };

  // Chain helper: true once `flag` was set at least n quarters ago.
  const after = (s, flag, n) => !!s.flags[flag] && s.quarter - s.flags[flag] >= n;

  BR.content = { backgrounds, stages, difficulties, phases, ladders, events, systemEvents, helpers: { fixed, test, out, after } };
})(typeof window !== 'undefined' ? window : globalThis);
