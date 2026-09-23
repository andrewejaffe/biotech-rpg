/* Batch 5: pipeline-era scenarios.
 *
 * The company now runs a pipeline of programs (HX-101, HX-201, ...), so this file adds:
 *   - class content aimed at the gaps the simulator found: Bench work once the drug is in patients, junior and
 *     clinical-stage Data work, early-stage and medical-affairs Clinical work, translation-stage and
 *     marketed-product Business work;
 *   - two or three chains per class, several of which bank progress for the next program (fx.pipeline);
 *   - senior (rank 4+) versions of early-phase work: portfolio decisions instead of pipetting.
 * Events gated on `s.approvals >= 1` concern a drug already on the market.
 * Load before events_pipeline.js (which only tags events that have no phase of their own).
 */
(function (root) {
  'use strict';
  const BR = root.BR;
  const { fixed, test, out, after } = BR.content.helpers;
  const marketed = (s) => (s.approvals || 0) >= 1;

  const extra = [
    // ================================================================== BENCH
    // --- Chain: reverse translation (patient samples reveal the next program) ---
    {
      id: 'nonresponder_samples', title: `The Non-Responders`, art: 'tubes', track: 'bench', unlock: 7, phase: 'clinical', min: 2, max: 6,
      text: `The trial has banked tumor biopsies from patients who did not respond to your drug. Nobody has time to look at them. The samples sit in a -80 freezer with a label that says "Later".`,
      choices: [
        fixed(`Propose a small reverse-translation project`,
          `You get a modest budget and a freezer shelf. The samples start telling their story, slowly.`, { science: 1, energy: -8, flag: 'revtrans' }),
        test(`Pitch it as a way to find the next indication`, 'business', 12,
          out(`Leadership likes the idea of a second bite at the apple. You get the budget and a steering committee.`, { business: 1, rep: 4, flag: 'revtrans' }),
          out(`"Great idea, not this year." The freezer label stays accurate.`, { energy: -2 })),
        fixed(`Leave them for the academic collaborators`,
          `The academics publish a nice paper in two years. You are in the acknowledgments.`, { network: 1 }),
      ],
    },
    {
      id: 'revtrans_mechanism', title: `A Resistance Mechanism`, art: 'microscope', min: 2, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'revtrans', 2),
      text: `Half of the non-responders share the same pathway switched on. It looks like a resistance mechanism, and it looks druggable. Your notebook now has three exclamation marks in it, which is a personal record.`,
      choices: [
        test(`Validate it in cell models before telling anyone`, 'science', 13,
          out(`Knocking down the pathway restores sensitivity in three models. It is real.`, { science: 1, rep: 6, flag: 'revtrans_hit', unflag: 'revtrans' }),
          out(`Two models agree, one refuses. You write "probably real" and mean it.`, { science: 1, energy: -8, flag: 'revtrans_hit', unflag: 'revtrans' })),
        test(`Check it against the clinical data with a biostatistician`, 'data', 12,
          out(`The pathway signature predicts non-response with an AUC of 0.81. The statistician says "huh" in a good way.`, { data: 1, rep: 6, flag: 'revtrans_hit', unflag: 'revtrans' }),
          out(`The signal is there but noisy. You keep going anyway.`, { energy: -6, flag: 'revtrans_hit', unflag: 'revtrans' })),
        fixed(`Present it at group meeting as a curiosity`,
          `People nod. Nobody acts. You learn something about how to pitch.`, { rep: 1, unflag: 'revtrans' }),
      ],
    },
    {
      id: 'revtrans_program', title: `The Next Program Writes Itself`, art: 'pill', min: 3, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'revtrans_hit', 2),
      text: `The research committee asks whether your resistance pathway should become the company's next program. You have a target, a biomarker, and a population of patients who need it. You also have a chemistry team that is currently free.`,
      choices: [
        test(`Make the case to the research committee`, 'leadership', 13,
          out(`The committee approves it as the next program. Chemistry starts a hit-finding campaign on Monday.`, { rep: 8, leadership: 1, pipeline: 15, unflag: 'revtrans_hit' }),
          out(`It goes on the list, behind two other ideas. Still, it is on the list.`, { rep: 3, pipeline: 6, unflag: 'revtrans_hit' })),
        test(`Start the tool compounds now on a shoestring`, 'science', 13,
          out(`A cheap tool compound confirms the biology in mice. The next program will start with a running head start.`, { science: 1, rep: 6, pipeline: 18, unflag: 'revtrans_hit' }),
          out(`The tool compound is dirty and inconclusive. You bank what you learned.`, { pipeline: 5, energy: -8, unflag: 'revtrans_hit' })),
        fixed(`Publish it and let the field take it`,
          `A strong paper, many citations, and three competitors start programs on "your" target.`, { rep: 7, network: 1, unflag: 'revtrans_hit' }),
      ],
    },

    // --- Chain: the backup compound ---
    {
      id: 'backup_compound', title: `Keep the Backup Alive?`, art: 'flask', track: 'bench', unlock: 6, phase: 'preclinical', min: 1, max: 5,
      text: `Your lead compound is heading toward the clinic. A second, structurally different compound from the same project is almost as good. Finance wants to know why you are still spending money on "the understudy".`,
      choices: [
        test(`Argue for a lean backup program`, 'science', 12,
          out(`You keep two chemists and a small budget on the backup. It is cheap insurance.`, { science: 1, rep: 3, runway: -2, flag: 'backup' }),
          out(`You get half a chemist. It is a very determined half.`, { runway: -1, flag: 'backup' })),
        fixed(`Freeze it: document everything and store the samples`,
          `The compound goes into the freezer with an excellent report. Future you will be grateful.`, { energy: -4, flag: 'backup' }),
        fixed(`Drop it and focus on the lead`,
          `Focus is a strategy. So is hope.`, { runway: 2 }),
      ],
    },
    {
      id: 'backup_rescue', title: `The Understudy Goes On`, art: 'flask', min: 2, max: 7, once: true, weight: 9,
      cond: (s) => after(s, 'backup', 3) && (s.failures || 0) > 0 && s.program < 15,
      text: `A program has failed, and the company needs a new candidate fast. Someone remembers the backup compound you kept alive. The freezer still has 40 grams. Your report is still readable.`,
      choices: [
        test(`Restart the backup and fill the data gaps quickly`, 'science', 12,
          out(`The backup moves straight into lead optimization with a full data package. Months saved.`, { program: 10, rep: 8, science: 1, unflag: 'backup' }),
          out(`The backup needs more work than hoped, but it is still a head start.`, { program: 5, rep: 3, unflag: 'backup' })),
        fixed(`Hand it to the new program team with your notes`,
          `The new team is thrilled. You get credited in a slide titled "Institutional Memory".`, { program: 7, rep: 5, leadership: 1, unflag: 'backup' }),
      ],
    },

    // --- Bench one-offs: the drug is in patients, or on the market ---
    {
      id: 'pk_assay_validation', title: `The PK Assay Has to Be Validated`, art: 'tubes', track: 'bench', unlock: 7, phase: 'translation', min: 1, max: 5,
      text: `Patient blood samples need to be measured with an assay validated to regulatory standards: accuracy, precision, stability, and a freeze-thaw test that takes three weeks by definition. The bioanalytical CRO has quoted six months.`,
      choices: [
        test(`Validate it in-house with a tight plan`, 'science', 13,
          out(`Your validation report passes QA on the first review. The clinical team gets their data a quarter early.`, { program: 3, science: 1, rep: 6, energy: -10 }),
          out(`The stability run fails, and freeze-thaw has to be repeated. Three more weeks.`, { energy: -10, program: 1 })),
        test(`Negotiate a faster timeline with the CRO`, 'business', 12,
          out(`A rush fee and a clear scope cut the timeline to three months.`, { program: 2, business: 1, runway: -3 }),
          out(`The CRO agrees to "prioritize", which changes nothing.`, { energy: -4 })),
        fixed(`Accept the six months`,
          `The first patients' samples wait in the freezer. So does the dose-escalation decision.`, { program: -1 }),
      ],
    },
    {
      id: 'biomarker_assay_clinic', title: `It Worked in Mice`, art: 'microscope', track: 'bench', unlock: 7, phase: 'clinical', min: 2, max: 6,
      text: `Your target-engagement biomarker worked beautifully in mouse tissue. In the first ten patient samples, eight are below the detection limit. The clinical team asks, carefully, whether the drug is doing anything at all.`,
      choices: [
        test(`Rework the assay for human samples`, 'science', 14,
          out(`A more sensitive readout shows clear target engagement at the second dose level. The dose-escalation committee exhales.`, { program: 4, science: 1, rep: 8 }),
          out(`Sensitivity improves, but only for the highest doses. The picture stays murky.`, { program: 1, energy: -10 })),
        test(`Work with the sites on sample handling`, 'clinical', 12,
          out(`The samples were sitting at room temperature for hours. A new handling protocol fixes most of it.`, { program: 3, clinical: 1, rep: 6 }),
          out(`Handling improves, but the old samples are lost.`, { energy: -6 })),
        fixed(`Report that the assay is not fit for purpose`,
          `An honest call. The trial continues without a biomarker, and with a little less confidence.`, { rep: 2 }),
      ],
    },
    {
      id: 'commercial_tech_transfer', title: `Tech Transfer to the Commercial Site`, art: 'building', track: 'bench', unlock: 8, phase: 'late', min: 3, max: 7,
      text: `The manufacturing process has to move from the clinical supplier to a larger commercial manufacturer. Their scientists are excellent, their equipment is different, and their first engineering batch is 4% out of specification on purity.`,
      choices: [
        test(`Fly out and troubleshoot with their team`, 'science', 14,
          out(`A mixing-time difference explains it. Batch two is perfect, and you now have friends at the plant.`, { program: 4, science: 1, rep: 7, energy: -10 }),
          out(`You find two causes and fix one. Batch two is better, but not there yet.`, { program: 1, energy: -12 })),
        test(`Run the comparability package with the quality team`, 'leadership', 13,
          out(`A clean comparability report satisfies the regulators that the new process makes the same drug.`, { program: 3, leadership: 1, rep: 6 }),
          out(`The comparability data need one more study. The launch plan slides a quarter.`, { program: -1, energy: -8 })),
        fixed(`Push the timeline and hope the next batch is fine`,
          `It is fine. Mostly. Quality opens a deviation with your name on it.`, { rep: -2 }),
      ],
    },
    {
      id: 'instrument_capex', title: `The Instrument Request`, art: 'microscope', track: 'bench', unlock: 7, min: 3, max: 6,
      text: `Your group needs a new mass spectrometer. It costs as much as a small house, the sales rep is extremely friendly, and the capital request form has fourteen fields, one of which is "strategic alignment".`,
      choices: [
        test(`Build a business case with usage data and payback`, 'business', 12,
          out(`You show that outsourcing costs more within two years. The request is approved.`, { business: 1, rep: 5, program: 2, runway: -4 }),
          out(`Finance approves a refurbished model instead. It works. It also beeps.`, { runway: -2, rep: 1 })),
        test(`Share the instrument with two other groups to split the cost`, 'network', 12,
          out(`Three groups, one instrument, one booking calendar. Everyone wins, and the core facility is born.`, { network: 1, rep: 5, runway: -2 }),
          out(`The other groups say yes and then book it every Tuesday forever.`, { energy: -4 })),
        fixed(`Keep sending samples to the CRO`,
          `No capital spend, and a two-week turnaround on every experiment.`, { program: -1, runway: 1 }),
      ],
    },
    {
      id: 'stability_oos', title: `Out of Specification at 18 Months`, art: 'document', track: 'bench', unlock: 8, min: 3, max: 7, cond: marketed,
      text: `A routine stability test on a marketed batch comes back out of specification at the 18-month timepoint. The product may need a shorter shelf life, a recall, or a very good explanation. The quality head wants an answer by Friday.`,
      choices: [
        test(`Lead the laboratory investigation`, 'science', 15,
          out(`It was an analytical error: a degraded reference standard. The retest is clean and the investigation closes with no product impact.`, { rep: 9, science: 1 }),
          out(`The result is real. A shorter shelf life is filed. Painful, but handled properly.`, { rep: 3, runway: -5, energy: -8 })),
        test(`Coordinate the response with quality and regulatory`, 'leadership', 14,
          out(`The response is fast, calm, and fully documented. The regulator accepts the plan without questions.`, { rep: 8, leadership: 1 }),
          out(`The response is thorough but slow. A field alert report is filed late.`, { rep: -2, energy: -8 })),
        fixed(`Retest until you get a passing result`,
          `This is called testing into compliance, and regulators have a word for it. The word is not "good".`, { rep: -10, integrity: 1 }),
      ],
    },
    {
      id: 'cell_line_drift', title: `The Cells Have Changed`, art: 'flask', track: 'bench', unlock: 6, phase: 'early', min: 0, max: 2,
      text: `The cell line your whole assay depends on has been passaged 60 times. It no longer responds to the positive control the way it did in your thesis-era data. The lab's frozen stock is labeled "early?" in handwriting no one recognizes.`,
      choices: [
        test(`Authenticate and re-derive a clean, low-passage bank`, 'science', 11,
          out(`STR profiling confirms identity, and a fresh master bank restores the assay window. You set a passage limit and a labeling rule.`, { science: 1, rep: 5 }),
          out(`The "early?" vials are the wrong line entirely. You buy a new stock and lose a month.`, { energy: -10 })),
        fixed(`Order a fresh vial from the cell bank`,
          `Two weeks and a shipping fee later, the assay works again.`, { runway: -1, energy: -4 }),
        fixed(`Adjust the analysis to the new response`,
          `The numbers look fine. The comparison to last year's data does not.`, { rep: -2 }),
      ],
    },
    {
      id: 'core_facility_head', title: `Running the Core`, art: 'building', track: 'bench', unlock: 9, min: 4, max: 7,
      text: `You now oversee the company's shared lab facilities: sequencing, imaging, mass spec and the vivarium. Every program believes its samples are the most urgent. The queue is six weeks long and politically charged.`,
      choices: [
        test(`Set transparent priority rules tied to program milestones`, 'leadership', 14,
          out(`A clear, published policy ends most arguments. Turnaround drops to two weeks.`, { rep: 8, leadership: 1, program: 2 }),
          out(`The policy is clear. Two VPs ask for exceptions on day one.`, { rep: 2, energy: -8 })),
        test(`Automate sample intake and tracking`, 'data', 13,
          out(`A simple LIMS and barcodes cut the handling time in half. Techs send you a thank-you cake.`, { data: 1, rep: 7, runway: -3 }),
          out(`The software rollout is bumpy. The techs keep the paper backup.`, { energy: -8 })),
        fixed(`Hire two more technicians`,
          `The queue shrinks. The budget does too.`, { runway: -5, program: 1 }),
      ],
    },

    // ================================================================== DATA
    // --- Chain: database lock ---
    {
      id: 'db_lock', title: `Database Lock`, art: 'document', track: 'data', unlock: 7, phase: 'clinical', min: 1, max: 6, cond: (s) => s.program >= 45,
      text: `Database lock is in two weeks. There are 1,400 open data queries, three sites that have not responded since spring, and a statistical analysis plan that was last updated before the protocol amendment.`,
      choices: [
        test(`Run a disciplined query-resolution sprint`, 'data', 13,
          out(`Daily triage, site calls and a shared tracker bring the open queries under 20. The database locks on time and clean.`, { data: 1, rep: 7, flag: 'lock_clean' }),
          out(`The database locks with 60 open queries documented as unresolved. Not ideal, but defensible.`, { energy: -10, flag: 'lock_messy' })),
        test(`Escalate the silent sites through the clinical team`, 'network', 12,
          out(`The clinical lead calls the investigators personally. The data arrive within a week.`, { network: 1, rep: 5, flag: 'lock_clean' }),
          out(`Two sites respond, one does not. Its data are locked as-is.`, { energy: -6, flag: 'lock_messy' })),
        fixed(`Lock on schedule and fix issues after`,
          `The timeline holds. The unresolved issues will show up in the analysis.`, { rep: -1, flag: 'lock_messy' }),
      ],
    },
    {
      id: 'topline_day', title: `Topline Day`, art: 'chart', min: 2, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'lock_clean', 1) || after(s, 'lock_messy', 1),
      text: `The unblinded data land on the secure server at 7 AM. You have six hours to produce the topline tables before the executive team meets. The programs you wrote months ago are about to run on real data for the first time.`,
      choices: [
        test(`Run the pre-specified analysis exactly as written`, 'data', 13,
          out(`Every table runs on the first try and matches the independent double programming. The meeting starts on time.`, { data: 1, rep: 8, unflag: ['lock_clean', 'lock_messy'] }),
          out(`One table fails on a variable name that changed. You fix it in 40 minutes with your heart in your throat.`, { rep: 3, energy: -8, unflag: ['lock_clean', 'lock_messy'] })),
        test(`Brief the executives on what the numbers can and cannot say`, 'leadership', 13,
          out(`Your careful framing prevents two over-interpretations and one press-release disaster.`, { leadership: 1, rep: 7, unflag: ['lock_clean', 'lock_messy'] }),
          out(`The CEO hears only the number they wanted. You spend the afternoon walking it back.`, { energy: -8, unflag: ['lock_clean', 'lock_messy'] })),
        fixed(`Send the tables and let the clinicians interpret`,
          `The tables are right. The interpretation is somebody else's problem, until it is yours.`, { rep: 1, unflag: ['lock_clean', 'lock_messy'] }),
      ],
    },
    {
      id: 'site_outlier', title: `Site 114`, art: 'chart', min: 2, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'lock_messy', 2),
      text: `A post-hoc check shows that one site, Site 114, has an implausibly large treatment effect and almost no variability. Remove it and the result shrinks noticeably. Nobody wants to say the word "fabrication" out loud.`,
      choices: [
        test(`Run a formal data-integrity analysis and report it to quality`, 'data', 14,
          out(`Your analysis is careful and specific. An audit confirms problems at the site; the sensitivity analysis goes into the submission and the regulators appreciate the candor.`, { rep: 10, data: 1 }),
          out(`The analysis is inconclusive. The audit is scheduled, and you wait.`, { rep: 3, energy: -8 })),
        test(`Ask the clinical operations team what they know`, 'clinical', 12,
          out(`The monitor had flagged the site months ago and nobody followed up. Now they do.`, { clinical: 1, rep: 6 }),
          out(`Clinical operations is defensive. The question goes up the chain without you.`, { energy: -6 })),
        fixed(`Leave the site in: the analysis plan did not exclude it`,
          `Technically correct. The regulator's own analysis finds it anyway, and asks why you did not.`, { rep: -8, integrity: 1 }),
      ],
    },

    // --- Chain: post-marketing safety signal ---
    {
      id: 'safety_signal', title: `A Signal in the Reports`, art: 'chart', track: 'data', unlock: 7, min: 2, max: 7, cond: marketed,
      text: `Spontaneous adverse-event reports for your marketed drug show a disproportionate number of liver enzyme elevations. The disproportionality score just crossed the threshold. It could be real, or it could be one enthusiastic physician who reports everything.`,
      choices: [
        test(`Do a careful signal evaluation with the safety physicians`, 'data', 13,
          out(`You de-duplicate the reports, check the exposure data, and find a plausible but modest signal. The evaluation is the kind regulators like.`, { data: 1, rep: 6, flag: 'signal_real' }),
          out(`The data are too sparse to call. You recommend active monitoring.`, { energy: -6, flag: 'signal_unclear' })),
        test(`Look for the pattern in real-world claims data`, 'business', 12,
          out(`A licensed claims database gives you 40,000 treated patients. The signal is small but real.`, { business: 1, rep: 5, runway: -3, flag: 'signal_real' }),
          out(`The data license takes two months to negotiate.`, { runway: -3, flag: 'signal_unclear' })),
        fixed(`Wait for the next periodic safety report`,
          `The next report is in five months. The signal does not wait for it.`, { rep: -3, flag: 'signal_unclear' }),
      ],
    },
    {
      id: 'safety_label_change', title: `The Label Change`, art: 'document', min: 3, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'signal_real', 2),
      text: `The regulator agrees the liver signal is real and asks for a label update: a new warning and a recommendation to monitor liver enzymes. Commercial is worried about sales. Medical is worried about patients.`,
      choices: [
        test(`Draft clear, proportionate labeling and a physician letter`, 'clinical', 13,
          out(`The warning is accurate and easy to follow. Prescribers adapt, sales barely move, and patients are safer.`, { clinical: 1, rep: 9, unflag: 'signal_real' }),
          out(`The label is fine, but the physician letter confuses people. A clarification follows.`, { rep: 2, energy: -6, unflag: 'signal_real' })),
        test(`Negotiate the wording with the regulator`, 'business', 14,
          out(`You keep the warning precise without overstating the risk. Both sides are satisfied.`, { business: 1, rep: 6, runway: 3, unflag: 'signal_real' }),
          out(`The regulator does not move. Negotiating cost you goodwill.`, { rep: -3, unflag: 'signal_real' })),
        fixed(`Resist the change for as long as possible`,
          `Eventually it happens anyway, with a stronger warning and a news story about the delay.`, { rep: -8, runway: -4, unflag: 'signal_real' }),
      ],
    },
    {
      id: 'safety_signal_cleared', title: `The Signal Fades`, art: 'chart', min: 3, max: 7, once: true, weight: 7,
      cond: (s) => after(s, 'signal_unclear', 3),
      text: `Six months of active monitoring later, the liver signal has faded. Most reports traced back to one clinic that was also prescribing another hepatotoxic drug. The safety committee asks for a closing report.`,
      choices: [
        test(`Write a rigorous closing analysis`, 'data', 12,
          out(`Your report is so clear that it becomes the company's template for signal closure.`, { data: 1, rep: 6, unflag: 'signal_unclear' }),
          out(`The report is solid and ends up in the drawer with the others.`, { rep: 2, unflag: 'signal_unclear' })),
        fixed(`Share the lessons with the prescribing clinic`,
          `The clinic changes its co-prescribing practice. Nobody will ever know how many livers you saved.`, { network: 1, rep: 4, unflag: 'signal_unclear' }),
      ],
    },

    // --- Chain: AI governance ---
    {
      id: 'model_audit', title: `Who Approved This Model?`, art: 'document', track: 'data', unlock: 8, min: 3, max: 7,
      text: `Internal audit discovers that six machine-learning models are influencing decisions across the company, from compound prioritization to site selection. None has documentation, validation records, or an owner who still works here.`,
      choices: [
        test(`Build a model inventory and a lightweight validation process`, 'data', 14,
          out(`A one-page model card for each model, plus a quarterly review. Audit is delighted and so, surprisingly, are the modelers.`, { data: 1, rep: 8, flag: 'ai_gov' }),
          out(`The inventory finds nine models, not six. The process is right; the backlog is long.`, { energy: -10, flag: 'ai_gov' })),
        test(`Convene a cross-functional governance group`, 'leadership', 13,
          out(`Legal, quality, IT and science agree on simple rules. It is the most productive committee you have ever sat on.`, { leadership: 1, rep: 6, flag: 'ai_gov' }),
          out(`The group meets, agrees on principles, and schedules another meeting.`, { energy: -6, flag: 'ai_gov' })),
        fixed(`Retire every model without documentation`,
          `Three teams lose tools they depended on. The complaints arrive within the hour.`, { rep: -3 }),
      ],
    },
    {
      id: 'ai_inspection', title: `The Inspector Asks About the Algorithm`, art: 'document', min: 4, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'ai_gov', 3),
      text: `During a regulatory inspection, the inspector notices that trial sites were selected with the help of a model and asks to see its validation records. Your governance work is about to be tested.`,
      choices: [
        test(`Walk the inspector through the model card and validation`, 'data', 13,
          out(`The inspector reads it, asks two questions, and moves on. That is what a good inspection looks like.`, { data: 1, rep: 9, unflag: 'ai_gov' }),
          out(`One validation record is missing. It is a minor observation, fixed in a week.`, { rep: 2, energy: -6, unflag: 'ai_gov' })),
        fixed(`Let quality handle it with your documents`,
          `Quality presents your documents well. You get a thank-you note, and the inspection ends without findings.`, { rep: 5, unflag: 'ai_gov' }),
      ],
    },

    // --- Data one-offs: early career and clinical stage ---
    {
      id: 'sql_queue', title: `The Request Queue`, art: 'coffee', track: 'data', unlock: 6, min: 0, max: 2,
      text: `You have 23 open data requests. Most are "quick pulls". One asks for "all the data". Another was submitted by someone who left the company in March. Your manager asks why the queue keeps growing.`,
      choices: [
        test(`Build a self-service dashboard for the top five requests`, 'data', 11,
          out(`Half the requests disappear in a month. The other half get better, because people now know what they are asking for.`, { data: 1, rep: 6 }),
          out(`The dashboard works, but nobody uses it until you demo it twice.`, { data: 1, energy: -6 })),
        test(`Set up a simple intake form and triage with your manager`, 'leadership', 10,
          out(`Clear priorities and a two-line form. The queue becomes a list instead of a mood.`, { leadership: 1, rep: 4 }),
          out(`The form gets filled in with "urgent" on every request.`, { energy: -4 })),
        fixed(`Work late and clear the queue`,
          `The queue is empty on Friday. It is full again by Tuesday.`, { energy: -12, rep: 2 }),
      ],
    },
    {
      id: 'excel_error', title: `The Spreadsheet in the Board Deck`, art: 'chart', track: 'data', unlock: 6, min: 0, max: 3,
      text: `While checking a board slide, you find that its main chart comes from a spreadsheet where a lookup silently matched the wrong rows. The error has been in three previous board decks. The deck goes out tomorrow.`,
      choices: [
        test(`Fix it, quantify the impact, and tell your manager tonight`, 'data', 11,
          out(`The corrected number is smaller but still positive. Your manager is grateful you caught it before the board did.`, { data: 1, rep: 7 }),
          out(`You fix it, but the impact takes a week to fully understand.`, { rep: 3, energy: -8 })),
        fixed(`Quietly fix the chart and say nothing about the old decks`,
          `The new deck is right. The old ones are wrong forever, and one day someone will compare them.`, { rep: -2 }),
        test(`Rebuild the analysis in code so it cannot happen again`, 'data', 12,
          out(`A tested script replaces the spreadsheet. The board numbers are reproducible for the first time.`, { data: 1, rep: 5, energy: -6 }),
          out(`The script works, but the finance team keeps using the spreadsheet anyway.`, { energy: -6 })),
      ],
    },
    {
      id: 'only_data_person', title: `The Only Data Person`, art: 'coffee', track: 'data', unlock: 6, min: 0, max: 2,
      text: `You are the only person at the company who can write code. In a single week you are asked to analyze a screen, fix the printer server, build a slide template, and explain p-values to the CFO.`,
      choices: [
        test(`Push back on the IT tasks and protect the science work`, 'leadership', 10,
          out(`You explain the trade-off politely and clearly. IT support is outsourced, and your job is analysis again.`, { leadership: 1, rep: 4 }),
          out(`The printer is still your problem. At least now everyone knows it is not your job.`, { energy: -4 })),
        test(`Teach two scientists enough coding to help themselves`, 'data', 11,
          out(`Two scientists can now run basic analyses. Your requests drop by a third.`, { data: 1, rep: 5, leadership: 1 }),
          out(`The scientists try hard. One of them now messages you every time an error appears.`, { energy: -6 })),
        fixed(`Do everything`,
          `You are indispensable and exhausted.`, { energy: -14, rep: 2 }),
      ],
    },
    {
      id: 'sap_writing', title: `The Statistical Analysis Plan`, art: 'document', track: 'data', unlock: 7, phase: 'translation', min: 1, max: 5,
      text: `The statistical analysis plan must be finalized before any data are unblinded. The clinicians want twelve secondary endpoints. The regulator wants the primary analysis to be airtight. You want everyone to agree on how missing data are handled before, not after.`,
      choices: [
        test(`Write a tight plan with clear estimands and sensitivity analyses`, 'data', 13,
          out(`Every endpoint has a defined estimand, and missing data have a plan. The regulator accepts it without comments.`, { data: 1, rep: 7, program: 2 }),
          out(`The plan is solid, but two secondary endpoints are ambiguous. You amend it later.`, { energy: -6, program: 1 })),
        test(`Negotiate the endpoint list down with the clinicians`, 'clinical', 12,
          out(`Twelve secondary endpoints become five meaningful ones. The trial is better powered for what matters.`, { clinical: 1, rep: 6 }),
          out(`The clinicians keep eleven. The multiplicity section becomes long.`, { energy: -6 })),
        fixed(`Include everything and adjust for multiplicity later`,
          `"Later" is when the regulator asks how you controlled the error rate.`, { rep: -3 }),
      ],
    },
    {
      id: 'missing_data', title: `Missing Data`, art: 'chart', track: 'data', unlock: 7, phase: 'clinical', min: 2, max: 6,
      text: `Thirty percent of patients in one arm dropped out before the primary timepoint, mostly because of side effects. The primary analysis assumes the missing data are missing at random. You are fairly sure they are not.`,
      choices: [
        test(`Run tipping-point and reference-based sensitivity analyses`, 'data', 14,
          out(`The result survives every plausible assumption. You can say that with confidence, and the regulator can check it.`, { data: 1, rep: 8, program: 2 }),
          out(`The result holds under most assumptions and breaks under the most pessimistic one. You report both.`, { data: 1, rep: 4 })),
        test(`Work with the clinical team to recover follow-up data`, 'clinical', 13,
          out(`Sites contact dropouts for a final assessment. You recover half the missing data.`, { clinical: 1, rep: 6, program: 1 }),
          out(`Few patients respond. The effort is right, and the data stay missing.`, { energy: -6 })),
        fixed(`Report only the primary analysis`,
          `The regulator asks for the sensitivity analyses anyway, and wonders why you did not include them.`, { rep: -4 }),
      ],
    },
    {
      id: 'unblinding_day', title: `The Unblinding Leak`, art: 'phone', track: 'data', unlock: 8, phase: 'clinical', min: 3, max: 6, cond: (s) => s.program >= 45,
      text: `An email from the randomization vendor with treatment codes has been sent to a distribution list that includes two study managers. They say they did not open it. The trial is still ongoing.`,
      choices: [
        test(`Document the breach and assess the impact on trial integrity`, 'data', 13,
          out(`Access logs confirm the attachment was never opened. Your impact assessment is filed, and the trial continues cleanly.`, { data: 1, rep: 7 }),
          out(`One attachment was opened. The two managers are moved off the study and the breach is reported.`, { rep: 3, energy: -8 })),
        test(`Coordinate the response with quality and the vendor`, 'leadership', 13,
          out(`The vendor fixes the distribution list, and a new blinding process is in place within a week.`, { leadership: 1, rep: 6 }),
          out(`The vendor is slow to respond. The fix takes a month.`, { energy: -6 })),
        fixed(`Ask the managers to delete the email and move on`,
          `An auditor finds it a year later. The question "why was this not documented?" has no good answer.`, { rep: -6, integrity: 1 }),
      ],
    },

    // ================================================================== CLINICAL
    // --- Chain: natural history study becomes an external control ---
    {
      id: 'natural_history', title: `Nobody Knows How the Disease Progresses`, art: 'document', track: 'clinical', unlock: 6, phase: 'early', min: 0, max: 4,
      text: `For your rare disease, there is no good data on how patients progress without treatment. Without that, it will be hard to design a trial or show that the drug changes anything. A patient foundation offers to help start a natural history study.`,
      choices: [
        test(`Design the study with the foundation and three expert centers`, 'clinical', 12,
          out(`A simple protocol with standardized assessments. Patients enroll eagerly; the foundation says it has waited years for this.`, { clinical: 1, rep: 6, flag: 'nh' }),
          out(`The protocol takes longer than planned, but the study launches.`, { energy: -8, flag: 'nh' })),
        test(`Fund it as a pre-competitive consortium with other companies`, 'business', 12,
          out(`Three companies share the cost and the data. Nobody owns it and everybody benefits.`, { business: 1, rep: 5, runway: -2, flag: 'nh' }),
          out(`The consortium agreement takes nine months of legal review.`, { runway: -2, energy: -6, flag: 'nh' })),
        fixed(`Rely on published case reports`,
          `There are 40 case reports, measured 40 different ways.`, { rep: -1 }),
      ],
    },
    {
      id: 'nh_growing', title: `The Registry Grows`, art: 'chart', min: 1, max: 6, once: true, weight: 7,
      cond: (s) => after(s, 'nh', 4),
      text: `The natural history study now has 150 patients followed for two years. The data show that a walking test declines steadily, which makes it a candidate endpoint. Academic groups are asking for access.`,
      choices: [
        test(`Publish the first analysis and share the data responsibly`, 'clinical', 12,
          out(`The paper becomes the standard reference for the disease. Your company is now the natural partner for anyone working in it.`, { clinical: 1, rep: 7, network: 1, flag: 'nh_mature', unflag: 'nh' }),
          out(`The paper takes a year to get through review, but the data are solid.`, { rep: 3, flag: 'nh_mature', unflag: 'nh' })),
        test(`Validate the walking test as an endpoint with the regulator`, 'data', 13,
          out(`The regulator agrees in a formal meeting that the endpoint is acceptable. That alone is worth years.`, { data: 1, rep: 7, flag: 'nh_mature', unflag: 'nh' }),
          out(`The regulator wants more validation data. The study continues.`, { energy: -6, flag: 'nh_mature', unflag: 'nh' })),
      ],
    },
    {
      id: 'nh_external_control', title: `An External Control Arm`, art: 'chart', min: 2, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'nh_mature', 3) && s.program >= 40,
      text: `Your pivotal study in this rare disease could use the natural history data as an external comparison, so fewer patients have to receive placebo. The regulator is open to it, provided the populations are truly comparable.`,
      choices: [
        test(`Build a rigorous matched external control`, 'data', 14,
          out(`Careful matching and pre-specified methods convince the regulator. Half as many patients get placebo.`, { program: 6, data: 1, rep: 9 }),
          out(`The regulator accepts it as supportive evidence, not the primary comparison. Still helpful.`, { program: 3, rep: 4 })),
        test(`Make the patient case to the regulator`, 'clinical', 14,
          out(`Patient testimony about placebo burden, together with the data, carries the day.`, { program: 5, clinical: 1, rep: 8 }),
          out(`The regulator is sympathetic but asks for a small randomized arm anyway.`, { program: 2, rep: 3 })),
      ],
    },

    // --- Chain: expanded access ---
    {
      id: 'expanded_access', title: `A Request for Expanded Access`, art: 'phone', track: 'clinical', unlock: 7, phase: 'clinical', min: 2, max: 6, cond: (s) => s.program >= 45,
      text: `A physician writes on behalf of a patient who does not qualify for the trial and has no other options. They ask for access to your drug under an expanded access program. Supply is limited, and the safety data are still early.`,
      choices: [
        test(`Set up a fair expanded access policy and evaluate the request`, 'clinical', 13,
          out(`Clear criteria and an independent review. The patient qualifies and receives the drug under a single-patient protocol.`, { clinical: 1, rep: 7, flag: 'ea_yes' }),
          out(`The policy takes three weeks to finalize. The request is approved, but late.`, { energy: -8, flag: 'ea_yes' })),
        fixed(`Decline: the trial must come first`,
          `A defensible decision that you will think about for a long time.`, { energy: -6, flag: 'ea_no' }),
        test(`Check whether a nearby trial site can enroll the patient under an amendment`, 'network', 12,
          out(`A site agrees to open a small expansion cohort. The patient enrolls properly, with full monitoring.`, { network: 1, rep: 6, flag: 'ea_yes' }),
          out(`No site can take them. You decline, with regret.`, { flag: 'ea_no' })),
      ],
    },
    {
      id: 'ea_outcome', title: `The Patient Is Doing Better`, art: 'document', min: 2, max: 7, once: true, weight: 7,
      cond: (s) => after(s, 'ea_yes', 2),
      text: `The expanded access patient is doing better. The treating physician writes a thank-you note. Then three more requests arrive, and a patient advocacy group asks whether you will publish your expanded access policy.`,
      choices: [
        test(`Publish the policy and a simple request process`, 'clinical', 12,
          out(`A transparent policy, posted online with a contact address. Requests become manageable and fair.`, { clinical: 1, rep: 7, unflag: 'ea_yes' }),
          out(`The policy is published, and a wave of requests arrives. You staff up.`, { energy: -8, rep: 3, unflag: 'ea_yes' })),
        fixed(`Handle requests case by case`,
          `Flexible, and inconsistent. An advocacy group notices the inconsistency.`, { rep: -1, unflag: 'ea_yes' }),
      ],
    },
    {
      id: 'ea_public', title: `The Campaign`, art: 'phone', min: 2, max: 7, once: true, weight: 7,
      cond: (s) => after(s, 'ea_no', 2),
      text: `The patient's family has started an online campaign asking your company to reconsider. It has 40,000 signatures and a local news segment. Your decision was reasonable. It does not look reasonable on television.`,
      choices: [
        test(`Meet with the family and explain the decision honestly`, 'clinical', 14,
          out(`A hard, human conversation. The family does not agree, but they understand. You create an expanded access policy the next month.`, { clinical: 1, rep: 5, energy: -8 }),
          out(`The meeting goes badly. The campaign continues.`, { rep: -4, energy: -10 })),
        test(`Issue a clear public statement and a policy`, 'leadership', 13,
          out(`Your statement explains the trade-off with compassion. Most coverage becomes fair.`, { leadership: 1, rep: 4 }),
          out(`The statement reads like a legal document. The coverage gets worse.`, { rep: -5 })),
        fixed(`Say nothing publicly`,
          `The story runs for two more weeks without your side of it.`, { rep: -6 }),
      ],
    },

    // --- Chain: label expansion ---
    {
      id: 'label_expansion', title: `A Second Indication`, art: 'document', track: 'clinical', unlock: 8, min: 3, max: 7, cond: marketed,
      text: `Physicians are reporting that your marketed drug helps patients with a related condition. Using it that way is off-label. A trial could add the new indication to the label, and open the drug to many more patients.`,
      choices: [
        test(`Design an efficient trial for the new indication`, 'clinical', 14,
          out(`A lean, well-powered trial design with a clear endpoint. The board approves it.`, { clinical: 1, rep: 6, runway: -4, flag: 'lx' }),
          out(`The design is sound, but expensive. It is approved with a smaller budget.`, { runway: -4, energy: -6, flag: 'lx' })),
        test(`Support an investigator-initiated study instead`, 'network', 12,
          out(`An academic group runs a solid study with your drug supply and funding. Lower cost, slower data.`, { network: 1, rep: 5, runway: -1, flag: 'lx' }),
          out(`The academic group is enthusiastic but slow. The study is still recruiting a year later.`, { runway: -1 })),
        fixed(`Leave it off-label`,
          `The drug is used anyway, without trial data to guide dosing. That bothers you.`, { rep: -1 }),
      ],
    },
    {
      id: 'lx_result', title: `The Label Expansion Readout`, art: 'trophy', min: 3, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'lx', 5),
      text: `The label expansion trial reads out. The drug works in the new indication, with a safety profile similar to the original. The submission goes in, and the approval follows a year later.`,
      choices: [
        fixed(`Thank the investigators and patients`,
          `A letter to every site and a community update. The investigators become partners for the next program.`, { rep: 8, network: 1, runway: 8 }),
        test(`Plan the launch in the new indication with commercial`, 'business', 13,
          out(`A focused launch reaches the right specialists fast. Revenue from the new indication funds the next two programs.`, { business: 1, rep: 7, runway: 15 }),
          out(`The launch is slower than planned, but steady.`, { runway: 8, rep: 3 })),
      ],
    },

    // --- Clinical one-offs: early stage and medical affairs ---
    {
      id: 'sample_access', title: `Patient Samples`, art: 'freezer', track: 'clinical', unlock: 6, phase: 'early', min: 0, max: 3,
      text: `The discovery team needs tissue from patients with the disease to confirm the target is expressed. The hospital biobank has samples, but the consent forms from ten years ago may not cover commercial research.`,
      choices: [
        test(`Review the consent language with the biobank and legal`, 'clinical', 11,
          out(`About two thirds of the samples are covered. That is enough, and fully above board.`, { clinical: 1, rep: 5, program: 2 }),
          out(`The consent does not cover commercial use. You need a new collection protocol.`, { energy: -6 })),
        test(`Set up a new prospective collection with clear consent`, 'network', 11,
          out(`Two clinics agree to collect fresh samples with modern consent. Slower, cleaner, and useful for years.`, { network: 1, rep: 4, program: 1 }),
          out(`One clinic joins. The collection is slow.`, { energy: -4 })),
        fixed(`Use the samples and sort out consent later`,
          `Compliance finds out during due diligence. The data are unusable and the delay is worse.`, { rep: -6, integrity: 1 }),
      ],
    },
    {
      id: 'site_feasibility', title: `The Feasibility Survey`, art: 'document', track: 'clinical', unlock: 6, phase: 'translation', min: 0, max: 4,
      text: `You send a feasibility questionnaire to 60 potential trial sites. Forty respond. Every one of them says it can enroll 20 patients a year. Historically, sites enroll about a third of what they promise.`,
      choices: [
        test(`Check each site's claims against its past performance`, 'clinical', 12,
          out(`You pick 25 sites with real track records. Enrollment later lands within 10% of your forecast.`, { clinical: 1, rep: 6, program: 2 }),
          out(`The track-record data are patchy. You pick the best you can.`, { energy: -6, program: 1 })),
        test(`Use real-world data to find where the patients actually are`, 'data', 12,
          out(`Claims data show the patients are concentrated in regions nobody surveyed. You add three high-yield sites.`, { data: 1, rep: 6, program: 2 }),
          out(`The data license is slow. You go with the survey.`, { energy: -4 })),
        fixed(`Take the survey answers at face value`,
          `Enrollment runs at a third of the plan, exactly as history predicted.`, { program: -2 }),
      ],
    },
    {
      id: 'msl_field', title: `In the Field`, art: 'plane', track: 'clinical', unlock: 6, min: 2, max: 6, cond: marketed,
      text: `You spend a month with the medical science liaisons, visiting physicians who prescribe the drug. They ask hard, specific questions about dosing in kidney impairment that the label does not answer.`,
      choices: [
        test(`Collect the questions and propose a dedicated study`, 'clinical', 12,
          out(`A small pharmacokinetic study in kidney impairment is approved. The label gets a dosing table two years later.`, { clinical: 1, rep: 7 }),
          out(`The study is approved but deprioritized.`, { rep: 2 })),
        test(`Summarize what the existing data can say`, 'data', 11,
          out(`A careful analysis of the existing data gives physicians interim guidance, clearly labeled as such.`, { data: 1, rep: 5 }),
          out(`The data are too thin to say much.`, { energy: -4 })),
        fixed(`Answer only what the label covers`,
          `Compliant and unhelpful. The physicians stop asking you.`, { rep: -1 }),
      ],
    },
    {
      id: 'publication_plan', title: `The Publication Plan`, art: 'document', track: 'clinical', unlock: 7, min: 2, max: 7,
      text: `The trial produced one primary paper and enough secondary analyses for nine more. Authorship arguments have started. A former investigator wants to present subgroup results at a conference before the primary paper is out.`,
      choices: [
        test(`Set a clear publication plan and authorship criteria`, 'clinical', 12,
          out(`A written plan, standard authorship criteria, and an agreed sequence. The arguments mostly stop.`, { clinical: 1, rep: 6, leadership: 1 }),
          out(`The plan helps, but two investigators still dispute their order.`, { energy: -6 })),
        test(`Negotiate with the investigator directly`, 'network', 12,
          out(`They agree to wait for the primary paper in exchange for leading the subgroup paper. Everyone wins.`, { network: 1, rep: 5 }),
          out(`They present anyway. The primary journal is not amused.`, { rep: -3 })),
        fixed(`Let everyone publish what they want`,
          `Eleven papers, two contradictory. A reviewer asks which one to believe.`, { rep: -3 }),
      ],
    },
    {
      id: 'iis_request', title: `The Investigator-Initiated Study`, art: 'document', track: 'clinical', unlock: 7, min: 2, max: 7, cond: marketed,
      text: `An academic investigator proposes a study of your drug in a population your company never planned to test. They need drug supply and partial funding. The idea is good. The budget is optimistic.`,
      choices: [
        test(`Review the protocol and support a revised version`, 'clinical', 12,
          out(`A stronger protocol with a realistic budget. The study answers a real question and the investigator becomes an ally.`, { clinical: 1, rep: 6, network: 1, runway: -2 }),
          out(`The revisions take months. The investigator gets impatient.`, { runway: -1, energy: -6 })),
        fixed(`Provide drug only, no funding`,
          `The study starts slowly and struggles to recruit.`, { rep: 2 }),
        fixed(`Decline`,
          `The investigator runs it with a competitor's drug instead.`, { rep: -1 }),
      ],
    },
    {
      id: 'phase4_commitment', title: `The Post-Marketing Commitment`, art: 'document', track: 'clinical', unlock: 8, min: 3, max: 7, cond: marketed,
      text: `As a condition of approval, the company committed to a long-term safety study. It is now two years behind schedule. The regulator has sent a letter asking, politely, where it is.`,
      choices: [
        test(`Redesign recruitment and put the study back on track`, 'clinical', 14,
          out(`A registry-based design and new sites catch up a year of the delay. The regulator accepts the new timeline.`, { clinical: 1, rep: 8 }),
          out(`Recruitment improves, but the delay is still a year. The regulator notes it in the public database.`, { rep: -2, energy: -8 })),
        test(`Negotiate a revised commitment with the regulator`, 'business', 13,
          out(`A revised design that answers the same safety question more efficiently is agreed.`, { business: 1, rep: 6, runway: 2 }),
          out(`The regulator says no. The original study continues.`, { energy: -6 })),
        fixed(`Keep going as planned`,
          `The study falls another six months behind.`, { rep: -4 }),
      ],
    },
    {
      id: 'translational_plan', title: `Which Patients First?`, art: 'chart', track: 'clinical', unlock: 7, phase: 'preclinical', min: 1, max: 5,
      text: `The preclinical data suggest the drug works best when a specific mutation is present. The first-in-human study could enroll everyone or only mutation carriers. Testing for the mutation adds cost and time.`,
      choices: [
        test(`Design a biomarker-selected cohort alongside the all-comers cohort`, 'clinical', 13,
          out(`Both cohorts, one protocol. The early data show a clear signal in carriers.`, { clinical: 1, rep: 7, program: 3 }),
          out(`The selected cohort enrolls slowly because the test takes two weeks.`, { program: 1, energy: -6 })),
        test(`Work with a diagnostics partner on the test`, 'business', 12,
          out(`A partner provides the test at cost, in exchange for companion diagnostic rights.`, { business: 1, rep: 5, program: 2 }),
          out(`The partner wants too much. You use a lab-developed test for now.`, { energy: -4 })),
        fixed(`Enroll everyone and look at the mutation later`,
          `Simpler. The signal, if it is there, will be diluted.`, { program: 1, rep: -1 }),
      ],
    },

    // ================================================================== BUSINESS
    // --- Chain: option deal ---
    {
      id: 'option_offer', title: `An Option to License`, art: 'handshake', track: 'business', unlock: 7, phase: 'translation', min: 2, max: 6,
      text: `A large pharma company offers an upfront payment now for the option to license your program after the Phase 2 data. If they exercise, you get a large payment and royalties. If not, the rights come back to you, along with the fact that they walked away.`,
      choices: [
        test(`Negotiate a strong option fee and clear exercise terms`, 'business', 13,
          out(`A meaningful upfront payment, a defined data package for the decision, and a fair exercise fee. The board approves unanimously.`, { runway: 15, business: 1, rep: 7, flag: 'option' }),
          out(`The upfront is smaller than you wanted, but the structure is sound.`, { runway: 8, rep: 2, flag: 'option' })),
        test(`Check the partner's track record of exercising options`, 'network', 12,
          out(`They exercise about half their options, and they are good partners when they do. You sign with confidence.`, { runway: 10, network: 1, rep: 4, flag: 'option' }),
          out(`The history is mixed. You sign anyway, with some worry.`, { runway: 8, flag: 'option' })),
        fixed(`Decline and keep full ownership`,
          `You keep all the upside and all the risk. The CFO starts planning the next financing.`, { rep: 1 }),
      ],
    },
    {
      id: 'option_decision', title: `The Option Decision`, art: 'boardroom', min: 3, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'option', 3) && s.program >= 60,
      text: `The Phase 2 data package has been delivered. The partner has 90 days to decide whether to exercise the option. Their team has asked for three more analyses and a meeting with your chief medical officer.`,
      choices: [
        test(`Run a disciplined, responsive diligence process`, 'business', 14,
          out(`Every question is answered within 48 hours. They exercise the option: a large payment and a partner for Phase 3.`, { runway: 30, rep: 10, business: 1, unflag: 'option' }),
          out(`They decline. The rights return to you, and you keep the upfront payment.`, { rep: -2, unflag: 'option' })),
        test(`Prepare a competing offer from a second company`, 'network', 14,
          out(`A second bidder improves the terms. The partner exercises at a higher price.`, { runway: 35, rep: 10, network: 1, unflag: 'option' }),
          out(`The second company is interested but slow. The partner declines anyway.`, { rep: -1, unflag: 'option' })),
      ],
    },

    // --- Chain: unsolicited bid ---
    {
      id: 'unsolicited_bid', title: `The Unsolicited Offer`, art: 'money', track: 'business', unlock: 9, min: 5, max: 7,
      text: `A larger company sends a letter offering to buy yours at a 40% premium to the share price. The board has fiduciary duties, the founders have feelings, and the employees have already seen the news on social media.`,
      choices: [
        test(`Run a proper process: hire advisors and test the market`, 'business', 16,
          out(`Two more bidders appear. The final price is a 65% premium, and the board is united.`, { runway: 20, rep: 10, business: 1, flag: 'bid' }),
          out(`No other bidders appear. The board weighs the original offer.`, { rep: 2, energy: -8, flag: 'bid' })),
        test(`Make the case to the board that the company is worth more alone`, 'leadership', 15,
          out(`Your case is persuasive. The board rejects the offer and the stock rises on the vote of confidence.`, { rep: 8, leadership: 1, flag: 'bid' }),
          out(`The board is split. Major shareholders begin calling.`, { energy: -10, flag: 'bid' })),
        fixed(`Recommend accepting immediately`,
          `A quick decision. Some shareholders sue, arguing the board did not look for better offers.`, { rep: -4, runway: 5 }),
      ],
    },
    {
      id: 'bid_aftermath', title: `The Shareholder Vote`, art: 'boardroom', min: 5, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'bid', 2),
      text: `The acquisition question goes to a shareholder vote. Proxy advisors are publishing recommendations. Your largest investor wants a call. Employees want to know whether they will have jobs.`,
      choices: [
        test(`Communicate openly with employees throughout`, 'leadership', 15,
          out(`Weekly updates and honest answers. Attrition during the process is almost zero.`, { leadership: 1, rep: 9, unflag: 'bid' }),
          out(`People appreciate the updates, but several key scientists leave anyway.`, { rep: 2, program: -2, unflag: 'bid' })),
        test(`Win over the largest investors`, 'network', 15,
          out(`The large investors back the board's recommendation. The vote passes comfortably.`, { network: 1, rep: 8, runway: 10, unflag: 'bid' }),
          out(`The vote is close and bruising, but it passes.`, { rep: 1, energy: -10, unflag: 'bid' })),
      ],
    },

    // --- Chain: patent cliff ---
    {
      id: 'patent_cliff', title: `Seven Years Left`, art: 'chart', track: 'business', unlock: 8, min: 3, max: 7, cond: marketed,
      text: `The main patent on your marketed drug expires in seven years. After that, generics will take most of the revenue within months. The board asks what the plan is.`,
      choices: [
        test(`Build a lifecycle plan: new formulation, new indications, pipeline timing`, 'business', 14,
          out(`A credible plan that times the next program's launch to replace the revenue. The board approves it.`, { business: 1, rep: 8, flag: 'cliff' }),
          out(`The plan is reasonable, but the pipeline timing is tight.`, { rep: 3, energy: -6, flag: 'cliff' })),
        test(`Accelerate the next program to fill the gap`, 'leadership', 13,
          out(`More resources move to the next program, and its timeline shortens by a year.`, { leadership: 1, pipeline: 8, rep: 5, flag: 'cliff' }),
          out(`The acceleration helps a little. Moving people between programs is harder than it looks.`, { pipeline: 3, energy: -6, flag: 'cliff' })),
        fixed(`File secondary patents on every small improvement`,
          `A dozen minor patents. Critics call it evergreening, and a newspaper agrees.`, { rep: -4, runway: 3, flag: 'cliff' }),
      ],
    },
    {
      id: 'generic_entry', title: `The Generics Arrive`, art: 'money', min: 4, max: 7, once: true, weight: 8,
      cond: (s) => after(s, 'cliff', 6),
      text: `The patent has expired and four generic versions launched on the same day. Sales of your drug fall by 80% in two quarters. The company still has the same number of employees.`,
      choices: [
        test(`Restructure calmly around the pipeline`, 'leadership', 15,
          out(`A hard but fair restructuring, done once. The company emerges smaller and focused.`, { leadership: 1, rep: 8, runway: 8, energy: -10 }),
          out(`The restructuring is necessary and painful. Morale drops for a year.`, { rep: 1, runway: 8, energy: -12 })),
        test(`Launch an authorized generic to keep some of the revenue`, 'business', 14,
          out(`Your own generic captures a third of the generic market. The revenue cliff becomes a slope.`, { business: 1, rep: 5, runway: 12 }),
          out(`The authorized generic arrives late and captures little.`, { runway: 3 })),
      ],
    },

    // --- Business one-offs: translation stage and marketed product ---
    {
      id: 'crossover_round', title: `The Crossover Round`, art: 'money', track: 'business', unlock: 7, phase: 'translation', min: 2, max: 6,
      text: `With the IND nearly ready, public-market investors are willing to invest privately before an IPO. They ask detailed questions about the Phase 1 design, the competitive landscape, and your cash runway through Phase 2.`,
      choices: [
        test(`Build a tight investor story around clinical milestones`, 'business', 14,
          out(`The round is oversubscribed. Cash now lasts through the Phase 2 readout.`, { runway: 25, business: 1, rep: 8 }),
          out(`The round closes, smaller than hoped, and at a modest valuation.`, { runway: 12, rep: 2 })),
        test(`Bring the clinical lead to the investor meetings`, 'clinical', 13,
          out(`The clinical lead's clear answers about trial design win over two skeptical funds.`, { runway: 20, clinical: 1, rep: 6 }),
          out(`The clinical lead is thorough and long-winded. The investors glaze over.`, { runway: 8, energy: -4 })),
        fixed(`Wait for the Phase 1 data before raising`,
          `A higher valuation later, if the data are good. A tighter budget now, regardless.`, { runway: -2 }),
      ],
    },
    {
      id: 'cmo_contract', title: `The Manufacturing Contract`, art: 'building', track: 'business', unlock: 7, phase: 'translation', min: 2, max: 6,
      text: `You need a contract manufacturer for clinical supply. The best one has a year-long waiting list. The available one had a regulatory warning letter last year. A third offers a slot in six months, at a price that includes the word "premium".`,
      choices: [
        test(`Negotiate the premium slot with milestone-based payments`, 'business', 13,
          out(`Payments tied to delivered batches make the premium bearable. Supply arrives on time.`, { business: 1, rep: 5, program: 2, runway: -4 }),
          out(`The price barely moves. You pay it.`, { runway: -7, program: 1 })),
        test(`Audit the available manufacturer to see whether it has fixed its problems`, 'science', 13,
          out(`Your audit finds that the warning-letter issues are fixed and verified. You sign, saving months.`, { science: 1, rep: 5, program: 3 }),
          out(`The audit finds lingering problems. You walk away.`, { energy: -6 })),
        fixed(`Join the waiting list at the best manufacturer`,
          `Excellent quality, one year from now.`, { program: -2 }),
      ],
    },
    {
      id: 'comps_table', title: `The Comparables Table`, art: 'chart', track: 'business', unlock: 6, phase: 'early', min: 0, max: 2,
      text: `Your manager needs a table of comparable deals for a board meeting: upfront payments, milestones and royalties for similar programs over the last five years. Half the deals have undisclosed terms. The meeting is in three days.`,
      choices: [
        test(`Build it from filings, press releases and a paid database`, 'business', 11,
          out(`A clean, sourced table with clear notes on what is estimated. The board uses it to set a floor price.`, { business: 1, rep: 5 }),
          out(`The table is thorough, but two of the comparables turn out to be poor matches.`, { energy: -6, rep: 1 })),
        test(`Call contacts at banks for the undisclosed terms`, 'network', 11,
          out(`Two bankers share rough ranges off the record. The table is much more useful.`, { network: 1, rep: 4 }),
          out(`Nobody shares anything. You use ranges from public data.`, { energy: -4 })),
        fixed(`Use last year's table and update what you can`,
          `It is fine, mostly. One deal in the table has since been terminated.`, { rep: -1 }),
      ],
    },
    {
      id: 'launch_sequence', title: `Which Countries First?`, art: 'plane', track: 'business', unlock: 9, phase: 'launch', min: 4, max: 7, cond: (s) => s.program >= 80,
      text: `Approval is expected soon in the US and Europe. Each country sets its price differently, and launching in a low-price country first can pull down prices elsewhere through reference pricing. The commercial team has a spreadsheet with 31 tabs.`,
      choices: [
        test(`Sequence the launches to protect pricing`, 'business', 15,
          out(`A careful sequence protects the price in key markets while patients in most countries get access within two years.`, { business: 1, rep: 8, runway: 10 }),
          out(`The sequence works, but two countries delay reimbursement longer than planned.`, { runway: 4, rep: 2 })),
        test(`Partner with a regional company for smaller markets`, 'network', 14,
          out(`A regional partner takes on twenty smaller markets for a share of revenue. Access widens fast.`, { network: 1, rep: 7, runway: 6 }),
          out(`The partner is slow to file. Access in those markets lags.`, { runway: 2 })),
        fixed(`Launch everywhere at once`,
          `Simple and fast. The low-price countries set the reference price for everyone.`, { runway: -4, rep: 1 }),
      ],
    },
    {
      id: 'exus_partner', title: `The Partner in Japan`, art: 'handshake', track: 'business', unlock: 8, min: 3, max: 7, cond: marketed,
      text: `A Japanese pharmaceutical company wants to license your marketed drug for Japan. They know the regulatory system and have a strong sales force. They also want the rights to China, which you had not planned to give away.`,
      choices: [
        test(`Negotiate Japan-only rights with a good royalty`, 'business', 14,
          out(`Japan-only rights, a solid upfront payment and royalties. You keep China for later.`, { runway: 15, business: 1, rep: 7 }),
          out(`They insist on China too. You agree, at a higher price.`, { runway: 18, rep: 2 })),
        test(`Build the relationship slowly with a visit to Tokyo`, 'network', 13,
          out(`Two days of meetings and a very long dinner. Trust grows, and the terms improve accordingly.`, { network: 1, rep: 6, runway: 12 }),
          out(`The visit is pleasant. The terms do not change.`, { runway: 8, energy: -6 })),
        fixed(`Keep the rights and plan to launch in Japan yourselves`,
          `You will need a local team, a local trial, and about four years.`, { runway: -2 }),
      ],
    },
    {
      id: 'royalty_sale', title: `Selling the Royalty`, art: 'money', track: 'business', unlock: 9, min: 4, max: 7, cond: marketed,
      text: `A royalty investment fund offers a large cash payment today in exchange for the royalties your partner pays you on a marketed drug. The money would fund the next program through Phase 2. The royalty stream would be gone.`,
      choices: [
        test(`Negotiate a capped deal where the royalty returns to you after a threshold`, 'business', 15,
          out(`A cap at 1.8 times their investment. You get the cash now and the royalty back later.`, { runway: 30, business: 1, rep: 8 }),
          out(`They agree to a higher cap. It is still a good deal.`, { runway: 25, rep: 3 })),
        fixed(`Sell it outright`,
          `The cash funds the pipeline. The royalty would have been worth more, eventually.`, { runway: 30, rep: 1 }),
        fixed(`Keep the royalty and raise equity instead`,
          `Dilution for the shareholders, and a steady income that remains yours.`, { runway: 15, rep: -1 }),
      ],
    },

    // ================================================================== SENIOR, EARLY PHASE: portfolio decisions
    {
      id: 'portfolio_review', title: `The Portfolio Review`, art: 'boardroom', phase: 'early', min: 4, max: 7,
      text: `Twelve research projects compete for the budget of eight. Each team leader has five minutes and one slide. Every slide ends with the words "high unmet need".`,
      choices: [
        test(`Rank projects on clear criteria: biology, tractability, differentiation`, 'leadership', 14,
          out(`Four projects are stopped, with respect and clear reasons. The remaining eight are properly funded. Research morale holds.`, { leadership: 1, rep: 8, program: 3 }),
          out(`The ranking is sound, but one stopped project had a vocal champion on the board.`, { rep: 2, energy: -8 })),
        test(`Use data from past projects to calibrate the odds`, 'data', 14,
          out(`Your analysis of the company's own history shows which early signals predicted success. The review becomes much less political.`, { data: 1, rep: 8, program: 2 }),
          out(`The history is too short to be conclusive. Still, it starts a good habit.`, { data: 1, rep: 2 })),
        fixed(`Cut every budget by a third`,
          `Nobody is stopped, and nobody has enough money to succeed.`, { rep: -2, program: -1 }),
      ],
    },
    {
      id: 'target_committee', title: `The Target Selection Committee`, art: 'microscope', phase: 'discovery', min: 4, max: 7,
      text: `The committee must choose the next target to take into drug discovery. The genetics evidence favors one target, the chemistry team favors another that "looks tractable", and a board member favors a third after reading an article about it.`,
      choices: [
        test(`Weigh the human genetics evidence most heavily`, 'technical', 14,
          out(`Targets with human genetic support are roughly twice as likely to succeed. The committee agrees, and the program starts on solid ground.`, { rep: 8, program: 3 }),
          out(`The genetics target turns out to be hard to drug. The chemists are polite about it.`, { rep: 2, energy: -6 })),
        test(`Ask for a small tractability experiment on the top two targets`, 'science', 13,
          out(`A quick screen finds good starting points for the genetics target. Both camps are satisfied.`, { science: 1, rep: 6, program: 2 }),
          out(`Both screens are weak. The decision comes down to judgment anyway.`, { energy: -6 })),
        fixed(`Choose the board member's target`,
          `The board member is pleased. The scientists are not.`, { rep: -3, leadership: -1 }),
      ],
    },
    {
      id: 'research_budget_split', title: `Platform or Programs?`, art: 'money', phase: 'early', min: 4, max: 7,
      text: `The research budget can go to the discovery platform, which feeds every future program, or to accelerating the current program. The platform team argues long-term. The program team argues survival.`,
      choices: [
        test(`Split it with explicit milestones for each side`, 'leadership', 14,
          out(`Clear milestones make the trade-off visible. Both teams deliver, and the next program starts with a head start.`, { leadership: 1, rep: 7, pipeline: 8 }),
          out(`The split works, but the platform milestones slip.`, { pipeline: 3, energy: -6 })),
        test(`Fund the platform with a partnership`, 'business', 14,
          out(`A partner pays for access to the platform. You fund it without touching the program budget.`, { business: 1, runway: 12, pipeline: 6, rep: 6 }),
          out(`The partner wants exclusivity over too much of the platform. You pass.`, { energy: -6 })),
        fixed(`Put everything into the current program`,
          `The current program speeds up. The next one will start from scratch.`, { program: 3, rep: 1 }),
      ],
    },
    {
      id: 'head_of_chemistry', title: `Hiring a Head of Chemistry`, art: 'handshake', phase: 'discovery', min: 4, max: 7,
      text: `Your head of chemistry is retiring. The two finalists are a brilliant medicinal chemist from big pharma who has never managed more than five people, and an experienced leader from a CRO who is excellent at delivery but less creative.`,
      choices: [
        test(`Hire the pharma chemist and pair them with a strong operations lead`, 'leadership', 14,
          out(`The pairing works well: creative design and reliable delivery. The next series of compounds is the best in years.`, { leadership: 1, rep: 7, pipeline: 6, program: 2 }),
          out(`The chemist struggles with management for a year before finding their feet.`, { energy: -8, rep: 1 })),
        test(`Check references deeply through your network`, 'network', 13,
          out(`References reveal that the CRO leader had built creative teams before. You hire them with confidence.`, { network: 1, rep: 6, program: 2 }),
          out(`The references are all glowing and all unhelpful.`, { energy: -4 })),
        fixed(`Promote the most senior internal chemist`,
          `A safe choice. Things continue as before, which is good and bad.`, { rep: 1 }),
      ],
    },
    {
      id: 'research_offsite', title: `The Research Strategy Offsite`, art: 'building', phase: 'early', min: 5, max: 7,
      text: `The leadership team spends two days deciding the company's research strategy for the next five years. There are sticky notes. There are breakout groups. There is a facilitator who keeps asking what you would do if money were no object.`,
      choices: [
        test(`Focus the company on two disease areas`, 'leadership', 15,
          out(`A clear, focused strategy. Everyone can explain it in one sentence, which is the real test.`, { leadership: 1, rep: 9, pipeline: 6 }),
          out(`The strategy is focused, but two senior scientists feel left out.`, { rep: 3, energy: -6 })),
        test(`Bring external experts to challenge the plan`, 'network', 14,
          out(`Two outside experts point out a gap in the competitive analysis. The strategy is better for it.`, { network: 1, rep: 7 }),
          out(`The experts each recommend their own specialty.`, { energy: -4 })),
        fixed(`Keep all current areas and add one more`,
          `Everyone is happy at the offsite. The budget is less happy afterwards.`, { rep: 1, runway: -3 }),
      ],
    },
    {
      id: 'kill_decision', title: `Stop It Now or Later?`, art: 'skull', phase: 'preclinical', min: 4, max: 7,
      text: `A preclinical program has consumed two years and shows only modest efficacy in animals. The team believes one more study will prove it. You have seen this pattern before.`,
      choices: [
        test(`Stop it and move the team to a stronger program`, 'leadership', 14,
          out(`A hard, clean decision. The team is disappointed for a week and productive for a year.`, { leadership: 1, rep: 8, pipeline: 5 }),
          out(`The decision is right, but two scientists leave in protest.`, { rep: 2, energy: -8 })),
        test(`Define one decisive experiment with a pre-agreed stop criterion`, 'science', 13,
          out(`The experiment gives a clear answer: stop. Because the criterion was agreed in advance, nobody argues.`, { science: 1, rep: 7, pipeline: 3 }),
          out(`The result is borderline, exactly at the criterion. The argument begins again.`, { energy: -8 })),
        fixed(`Give it one more year`,
          `One more year becomes two.`, { runway: -5, rep: -1 }),
      ],
    },
    {
      id: 'academic_alliance', title: `The University Alliance`, art: 'handshake', phase: 'discovery', min: 4, max: 7,
      text: `A leading university proposes a five-year alliance: your funding and drug-discovery expertise, their biology and first look at new targets. Their tech transfer office has already drafted a term sheet that gives them most of the intellectual property.`,
      choices: [
        test(`Negotiate a fair split of rights and a joint steering committee`, 'business', 14,
          out(`A balanced agreement. The alliance produces two new target ideas in its first year.`, { business: 1, rep: 7, pipeline: 6, runway: -3 }),
          out(`The agreement is fair but slow to finalize.`, { runway: -3, energy: -6 })),
        test(`Start with two small projects to build trust`, 'network', 13,
          out(`The small projects go well, and the alliance grows naturally from there.`, { network: 1, rep: 6, pipeline: 4 }),
          out(`The projects are fine but unremarkable. The alliance stalls.`, { energy: -4 })),
        fixed(`Decline and keep research in-house`,
          `The university partners with a competitor instead.`, { rep: -1 }),
      ],
    },
    {
      id: 'modality_bet', title: `A New Modality`, art: 'flask', phase: 'discovery', min: 5, max: 7,
      text: `Your scientists want to move into a new therapeutic modality: RNA-based drugs that could reach targets small molecules cannot. It would require new people, new equipment, and three years before the first candidate.`,
      choices: [
        test(`Build it through a small acquisition`, 'business', 15,
          out(`You buy a small company with the platform and the people. The new modality is running within a year.`, { business: 1, rep: 8, pipeline: 8, runway: -8 }),
          out(`The acquisition is expensive and the integration is slow.`, { runway: -10, energy: -8 })),
        test(`Grow it internally with a dedicated team`, 'leadership', 14,
          out(`A small team, protected budget, and clear milestones. The first candidate arrives on schedule.`, { leadership: 1, rep: 7, pipeline: 6, runway: -4 }),
          out(`The team makes progress, but slower than planned.`, { runway: -4, pipeline: 2 })),
        fixed(`Stay focused on small molecules`,
          `Focus has value. So does being early to a new field.`, { rep: 0 }),
      ],
    },
  ];

  BR.content.events.push(...extra);
})(typeof window !== 'undefined' ? window : globalThis);
