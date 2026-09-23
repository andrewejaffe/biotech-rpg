/* Situational Awareness puzzles.
 *
 * Each puzzle is a real position from a simulated career (found by tools/find_puzzles.js): the full game state
 * at the start of a quarter, the events that actually came next (script), and a goal to reach within `turns`
 * quarters. Play is deterministic (see engine.js), so `solution` is one line that wins; the finder also checked
 * that the natural lines lose, random play almost never wins, and only a few first moves keep a win possible.
 * `source` records the class, seed and quarter the position came from.
 */
(function (root) {
  'use strict';
  const BR = root.BR;
  BR.puzzles = [
  {
    "id": "sa01",
    "title": "Running on Fumes",
    "cls": "bench",
    "turns": 2,
    "goal": {
      "stage": 4
    },
    "brief": "You are VP of R&D and you are exhausted: energy 23. HX-401 sits at 47%, deep in Phase 1, and the board wants to see it enter Phase 2 (60%) before the next financing, two quarters from now.",
    "hint": "Exhaustion costs you 2 on skill checks. It does not stop you from working, and burnout only happens at zero.",
    "lesson": "Resting is the reflex when you are tired, and here it is the trap: it spends one of your only two quarters. Pushing twice takes energy down to about 10 but carries HX-401 into Phase 2. Energy is a budget to spend on the goal, not a number to keep high.",
    "script": [
      "security_phish",
      "clinical_site_snafu"
    ],
    "solution": [
      [
        "program",
        0
      ],
      [
        "program",
        0
      ]
    ],
    "source": "bench-5005-92-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "bench",
      "difficulty": "standard",
      "quarter": 93,
      "rank": 5,
      "rankSince": 90,
      "stats": {
        "science": 20,
        "data": 1,
        "clinical": 0,
        "network": 7,
        "leadership": 13,
        "business": 11
      },
      "energy": 23,
      "rep": 344,
      "runway": 73,
      "program": 47,
      "maxStage": 3,
      "programNo": 4,
      "programName": "HX-401",
      "bestStage": 6,
      "approvals": 1,
      "failures": 2,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "approved": true,
        "revtrans_hit": 90,
        "scaleup_good": 91
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 2,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa02",
    "title": "Ten Points Short",
    "cls": "business",
    "turns": 2,
    "goal": {
      "rank": 3
    },
    "brief": "You are a BD Manager, 10 reputation short of Associate Director of Corporate Development (145 of 155). Every other requirement is already met. Two quarters.",
    "hint": "Look at the first event before you choose your focus. Which skill does its best option test, and how close are you to passing it by taking 10?",
    "lesson": "The candidate-nomination event tests Leadership, and you were exactly one point short of passing it by taking 10. A quarter of Lead & Mentor raised Leadership first, so the check passed and paid far more reputation than pushing the program. Build the skill a coming check needs just before you need it.",
    "script": [
      "candidate_nomination",
      "deck_bloat"
    ],
    "solution": [
      [
        "lead",
        0
      ],
      [
        "network",
        0
      ]
    ],
    "source": "business-5105-47-promotion",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "business",
      "difficulty": "standard",
      "quarter": 48,
      "rank": 2,
      "rankSince": 31,
      "stats": {
        "science": 3,
        "data": 1,
        "clinical": 0,
        "network": 7,
        "leadership": 4,
        "business": 15
      },
      "energy": 62,
      "rep": 145,
      "runway": 47,
      "program": 17,
      "maxStage": 1,
      "programNo": 2,
      "programName": "HX-201",
      "bestStage": 4,
      "approvals": 0,
      "failures": 1,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "option": 33
      },
      "counters": {
        "burnouts": 0,
        "integrity": 1,
        "contacts": 2,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa03",
    "title": "The Last Mile",
    "cls": "business",
    "turns": 2,
    "goal": {
      "stage": 6
    },
    "brief": "HX-201 is at 89% in Phase 3. An investor wants you to pivot to \"the obesity thing\" and the biotech market is crashing. You are Director of Corporate Development. Get the drug approved within two quarters.",
    "hint": "At 89%, every program point counts. When an event offers choices, ask which option actually moves the program.",
    "lesson": "Business instincts say protect the cash, and in a normal quarter they would be right. But the goal was approval, and in the crash only rallying the team protected the core program. In a race to a milestone, take the event options that move the program, even when another option looks safer for the company.",
    "script": [
      "investor_pivot",
      "market_crash"
    ],
    "solution": [
      [
        "program",
        0
      ],
      [
        "program",
        1
      ]
    ],
    "source": "business-5202-74-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "business",
      "difficulty": "standard",
      "quarter": 75,
      "rank": 4,
      "rankSince": 71,
      "stats": {
        "science": 4,
        "data": 2,
        "clinical": 1,
        "network": 18,
        "leadership": 9,
        "business": 18
      },
      "energy": 43,
      "rep": 253,
      "runway": 87,
      "program": 89,
      "maxStage": 5,
      "programNo": 2,
      "programName": "HX-201",
      "bestStage": 5,
      "approvals": 0,
      "failures": 1,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "mentored_intern": 11,
        "cold_a": 66,
        "option": 57
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 1,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa04",
    "title": "So Close to Approval",
    "cls": "clinical",
    "turns": 2,
    "goal": {
      "stage": 6
    },
    "brief": "You are a Clinical Trial Manager. HX-101 is at 91% in Phase 3 and approval is within reach. Energy is 28, and the next two quarters bring a 36-hour experiment and a leading clinician who wants to collaborate.",
    "hint": "You are tired, not broken. What does a quarter of rest actually cost you here? And which event options add program progress?",
    "lesson": "Resting felt responsible but spent half your time. The time course hid a trap: sleeping in the hallway would have drained your last energy, and skipping time points costs progress, so recruiting friends was the safe option. Two pushes, then the in-person visit to the clinician, added the final points. Relationships move trials.",
    "script": [
      "marathon_experiment",
      "kol"
    ],
    "solution": [
      [
        "program",
        1
      ],
      [
        "program",
        1
      ]
    ],
    "source": "clinical-5008-35-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "clinical",
      "difficulty": "standard",
      "quarter": 36,
      "rank": 2,
      "rankSince": 31,
      "stats": {
        "science": 2,
        "data": 2,
        "clinical": 11,
        "network": 5,
        "leadership": 4,
        "business": 1
      },
      "energy": 28,
      "rep": 125,
      "runway": 39,
      "program": 91,
      "maxStage": 5,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 5,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "mentor": 8,
        "letter": 20,
        "enroll_a": 28,
        "ae_handled": 33,
        "nh_mature": 34
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa05",
    "title": "Sharpen the Axe",
    "cls": "bench",
    "turns": 3,
    "goal": {
      "stage": 1
    },
    "brief": "You are a Research Associate, three quarters into the job. HX-101 is at 5% and your manager wants a validated target and real hits (Lead Optimization, 15%) within three quarters. You have plenty of energy.",
    "hint": "How much Push the Program achieves depends on your best technical skill, in steps of four. Where is your Science right now?",
    "lesson": "Push the Program scales with your best technical skill: every four points add one to each push. At Science 6 you were two points short of the next step. One quarter of Bench Work, plus succeeding at the new-assay project, took Science to 8, and each later push was one point stronger. Invest first, then push.",
    "script": [
      "new_assay",
      "paper_that_wasnt",
      "journal_club"
    ],
    "solution": [
      [
        "bench",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ]
    ],
    "source": "bench-5102-2-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "bench",
      "difficulty": "standard",
      "quarter": 3,
      "rank": 0,
      "rankSince": 1,
      "stats": {
        "science": 6,
        "data": 1,
        "clinical": 0,
        "network": 1,
        "leadership": 2,
        "business": 1
      },
      "energy": 94,
      "rep": 4,
      "runway": 55,
      "program": 5,
      "maxStage": 0,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 0,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {},
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa06",
    "title": "The Milestone Bonus",
    "cls": "bench",
    "turns": 3,
    "goal": {
      "rank": 6
    },
    "brief": "You are VP of R&D, 20 reputation short of Chief Scientific Officer. HX-501 is at 26% in Lead Optimization and your energy is 40. Three quarters.",
    "hint": "Ordinary work earns a few points of reputation. What pays a lump sum, and how far is HX-501 from it?",
    "lesson": "Each new program stage pays a reputation bonus. Three pushes carried HX-501 through IND-enabling studies and into Phase 1, and the two milestone bonuses closed the gap. Resting in the middle, the sensible move at energy 16, cost the second milestone.",
    "script": [
      "fundraise",
      "salt_screen",
      "kill_decision"
    ],
    "solution": [
      [
        "program",
        1
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ]
    ],
    "source": "bench-5005-110-promotion",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "bench",
      "difficulty": "standard",
      "quarter": 111,
      "rank": 5,
      "rankSince": 90,
      "stats": {
        "science": 20,
        "data": 1,
        "clinical": 0,
        "network": 11,
        "leadership": 17,
        "business": 15
      },
      "energy": 40,
      "rep": 410,
      "runway": 95,
      "program": 26,
      "maxStage": 1,
      "programNo": 5,
      "programName": "HX-501",
      "bestStage": 6,
      "approvals": 1,
      "failures": 3,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "approved": true,
        "revtrans_hit": 90,
        "scaleup_good": 91,
        "dir_ally": 101,
        "revtrans": 102
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 4,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa07",
    "title": "Phase 3 or Bust",
    "cls": "data",
    "turns": 3,
    "goal": {
      "stage": 5
    },
    "brief": "You are a Data Scientist. HX-101 is at 68% in Phase 2 and the Phase 3 decision (80%) is three quarters away. Your energy is 24.",
    "hint": "Three pushes cost 42 energy and you regain 8 each quarter. Which event options give a little energy back?",
    "lesson": "Event options that give a little energy back (the modest site-visit lunch, and reporting the variation with a caveat) made three pushes in a row affordable while exhausted. Exhaustion only weakens skill checks, and those options had none. The rest in quarter one looked safe but made Phase 3 unreachable.",
    "script": [
      "coordinator_potluck",
      "dashboard_demand",
      "ghost_signal"
    ],
    "solution": [
      [
        "program",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        2
      ]
    ],
    "source": "data-5198-23-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "data",
      "difficulty": "standard",
      "quarter": 24,
      "rank": 1,
      "rankSince": 16,
      "stats": {
        "science": 3,
        "data": 12,
        "clinical": 0,
        "network": 1,
        "leadership": 4,
        "business": 2
      },
      "energy": 24,
      "rep": 73,
      "runway": 40,
      "program": 68,
      "maxStage": 4,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 4,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "ghost_fixed": 16,
        "lock_clean": 17
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa08",
    "title": "Don't Chase the Runway",
    "cls": "data",
    "turns": 3,
    "goal": {
      "rank": 2
    },
    "brief": "You need 13 more reputation to become Senior Data Scientist. Runway is 24 and finance is nervous. Your energy is 28. Three quarters.",
    "hint": "Your class's core action costs 8 energy, exactly what you regain each quarter.",
    "lesson": "Crunch Data costs the same 8 energy you recover every quarter, so you could do it indefinitely. Each quarter it raised Data, which let the data-flavored event options pass and pay reputation. Runway at 24 was not the goal, and three quarters of burn could not sink the company.",
    "script": [
      "nb_final_v7",
      "batch_effect",
      "ml_model"
    ],
    "solution": [
      [
        "data",
        0
      ],
      [
        "data",
        0
      ],
      [
        "data",
        0
      ]
    ],
    "source": "data-5198-29-promotion",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "data",
      "difficulty": "standard",
      "quarter": 30,
      "rank": 1,
      "rankSince": 16,
      "stats": {
        "science": 3,
        "data": 12,
        "clinical": 0,
        "network": 2,
        "leadership": 5,
        "business": 2
      },
      "energy": 28,
      "rep": 77,
      "runway": 24,
      "program": 2,
      "maxStage": 0,
      "programNo": 2,
      "programName": "HX-201",
      "bestStage": 4,
      "approvals": 0,
      "failures": 1,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "ghost_fixed": 16,
        "lock_clean": 17,
        "ghost_lead": 26
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa09",
    "title": "Budget the Energy",
    "cls": "data",
    "turns": 3,
    "goal": {
      "stage": 4
    },
    "brief": "You are Associate Director of Computational Biology. HX-301 is at 47% in Phase 1 and needs to reach Phase 2 (60%) within three quarters. Energy 48.",
    "hint": "Push the Program costs 14. Is it better to push, push and then rest, or to start with something cheaper that still moves the program?",
    "lesson": "Opening with a cheap Crunch Data quarter still nudged the program and kept enough energy for pushes in quarters two and three. Pushing first forced a rest at exactly the wrong moment. The order of your moves matters as much as the moves.",
    "script": [
      "ind_writing_marathon",
      "dashboard_demand",
      "open_data_request"
    ],
    "solution": [
      [
        "data",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ]
    ],
    "source": "data-5101-59-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "data",
      "difficulty": "standard",
      "quarter": 60,
      "rank": 3,
      "rankSince": 48,
      "stats": {
        "science": 4,
        "data": 20,
        "clinical": 0,
        "network": 5,
        "leadership": 8,
        "business": 4
      },
      "energy": 48,
      "rep": 206,
      "runway": 38,
      "program": 47,
      "maxStage": 3,
      "programNo": 3,
      "programName": "HX-301",
      "bestStage": 4,
      "approvals": 0,
      "failures": 2,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "ghost_lead": 35,
        "lock_clean": 42
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 2,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa10",
    "title": "First Patients",
    "cls": "clinical",
    "turns": 3,
    "goal": {
      "stage": 3
    },
    "brief": "You are a Senior Clinical Research Associate. HX-101 is at 36% and the team is racing to dose the first patient (Phase 1, 45%) within three quarters. Runway is 33, and finance keeps sending calendar invites.",
    "hint": "Compare Clinical Work with Push the Program for your class: energy cost, program progress, and what it does for your skills.",
    "lesson": "In the first two quarters Clinical Work moved HX-101 as far as pushing did, for about half the energy. The final push, together with the biomarker-cohort option, crossed into Phase 1. The sensible player spent the last quarter fundraising, and the runway was never the goal.",
    "script": [
      "irreproducible",
      "happy_hour",
      "translational_plan"
    ],
    "solution": [
      [
        "clinical",
        2
      ],
      [
        "clinical",
        0
      ],
      [
        "program",
        0
      ]
    ],
    "source": "clinical-5105-14-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "clinical",
      "difficulty": "standard",
      "quarter": 15,
      "rank": 1,
      "rankSince": 13,
      "stats": {
        "science": 3,
        "data": 1,
        "clinical": 7,
        "network": 4,
        "leadership": 1,
        "business": 1
      },
      "energy": 73,
      "rep": 42,
      "runway": 33,
      "program": 36,
      "maxStage": 2,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 2,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "nh": 11
      },
      "counters": {
        "burnouts": 0,
        "integrity": 1,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa11",
    "title": "Keep the Lights On",
    "cls": "bench",
    "turns": 4,
    "goal": {
      "runway": 45
    },
    "brief": "The company is burning cash: runway 30. The CEO has asked every leader to help bring it to at least 45 within four quarters, without layoffs. You are a Scientist with energy 23, and a promotion is tantalizingly close.",
    "hint": "Decide what the goal is. Then look for event options that cost no runway, and remember that fundraising gets harder when you are exhausted.",
    "lesson": "The sensible player got distracted by a promotion one point away and pushed the program in the last quarter, leaving runway at 29. Resting first restored enough energy to fundraise three quarters in a row, and the event options chosen cost no money. Pick the goal and serve it.",
    "script": [
      "mycoplasma",
      "new_assay",
      "fragment_screen",
      "remote_chemistry_cro"
    ],
    "solution": [
      [
        "rest",
        2
      ],
      [
        "fundraise",
        0
      ],
      [
        "fundraise",
        0
      ],
      [
        "fundraise",
        0
      ]
    ],
    "source": "bench-5199-38-cash",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "bench",
      "difficulty": "standard",
      "quarter": 39,
      "rank": 1,
      "rankSince": 20,
      "stats": {
        "science": 16,
        "data": 1,
        "clinical": 0,
        "network": 2,
        "leadership": 3,
        "business": 1
      },
      "energy": 23,
      "rep": 79,
      "runway": 30,
      "program": 5,
      "maxStage": 0,
      "programNo": 2,
      "programName": "HX-201",
      "bestStage": 4,
      "approvals": 0,
      "failures": 1,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "gladys": 1,
        "mentored_intern": 21,
        "orphan_hit": 37
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa12",
    "title": "Milestone Timing",
    "cls": "bench",
    "turns": 4,
    "goal": {
      "rank": 4
    },
    "brief": "You are Associate Director of Research, 22 reputation short of Director. A new program, HX-301, has just started. Runway is 24, and it is tempting to spend your time fundraising. Four quarters.",
    "hint": "Runway of 24 will survive four quarters of burn. What earns reputation fastest, and can HX-301 reach its first milestone in time?",
    "lesson": "Fundraising solved a problem you did not have yet. Cheap Bench Work earned steady reputation, and pushing in the last two quarters carried HX-301 into Lead Optimization just in time: its milestone bonus put you over the line.",
    "script": [
      "orphan_paper",
      "irb_delay",
      "budget_cut",
      "lead_series_pick"
    ],
    "solution": [
      [
        "bench",
        0
      ],
      [
        "bench",
        1
      ],
      [
        "program",
        1
      ],
      [
        "program",
        0
      ]
    ],
    "source": "bench-5005-65-promotion",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "bench",
      "difficulty": "standard",
      "quarter": 66,
      "rank": 3,
      "rankSince": 49,
      "stats": {
        "science": 20,
        "data": 1,
        "clinical": 0,
        "network": 6,
        "leadership": 9,
        "business": 2
      },
      "energy": 72,
      "rep": 213,
      "runway": 24,
      "program": 0,
      "maxStage": 0,
      "programNo": 3,
      "programName": "HX-301",
      "bestStage": 6,
      "approvals": 1,
      "failures": 1,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "backup": 34,
        "revtrans": 37,
        "approved": true,
        "lead_strong": 45,
        "orphan_hit": 53
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 1,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa13",
    "title": "Off-Specialty",
    "cls": "data",
    "turns": 4,
    "goal": {
      "stage": 2
    },
    "brief": "You are a Data Analyst. HX-101 is at 16% and needs to enter IND-enabling studies (30%) within four quarters. Energy 62.",
    "hint": "Your specialty is not always the right tool. Which event options move the program, and can you pass them by taking 10?",
    "lesson": "Pushing every quarter was right, but the event choices decided it. The assay bridging study tests Science, your weak skill, yet taking 10 still passes it, and it moved the program more than the data-flavored option. HX-101 reached 30% with nothing to spare.",
    "script": [
      "assay_transfer",
      "ghost_signal",
      "only_data_person",
      "sql_queue"
    ],
    "solution": [
      [
        "program",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ]
    ],
    "source": "data-5101-5-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "data",
      "difficulty": "standard",
      "quarter": 6,
      "rank": 0,
      "rankSince": 1,
      "stats": {
        "science": 3,
        "data": 8,
        "clinical": 0,
        "network": 1,
        "leadership": 1,
        "business": 1
      },
      "energy": 62,
      "rep": 17,
      "runway": 55,
      "program": 16,
      "maxStage": 1,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 1,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {},
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa14",
    "title": "Money Follows Milestones",
    "cls": "data",
    "turns": 4,
    "goal": {
      "runway": 44
    },
    "brief": "Runway is 29. The CEO wants it at 44 or more after four quarters. You are a Data Scientist, HX-201 is at 10%, just short of its first milestone, and your energy is 39.",
    "hint": "Every milestone brings in financing. How far is HX-201 from its next one?",
    "lesson": "Pushing HX-201 over the Lead Optimization line in the first quarter triggered financing (and a promotion) before you started pitching. Three quarters of fundraising, even exhausted by the end, then closed the gap. Fundraising first left the milestone, and its money, out of reach.",
    "script": [
      "hit_triage",
      "vacation_email",
      "assay_transfer",
      "single_cell_atlas"
    ],
    "solution": [
      [
        "program",
        0
      ],
      [
        "fundraise",
        0
      ],
      [
        "fundraise",
        0
      ],
      [
        "fundraise",
        0
      ]
    ],
    "source": "data-5101-26-cash",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "data",
      "difficulty": "standard",
      "quarter": 27,
      "rank": 1,
      "rankSince": 14,
      "stats": {
        "science": 4,
        "data": 11,
        "clinical": 0,
        "network": 1,
        "leadership": 3,
        "business": 2
      },
      "energy": 39,
      "rep": 84,
      "runway": 29,
      "program": 10,
      "maxStage": 0,
      "programNo": 2,
      "programName": "HX-201",
      "bestStage": 3,
      "approvals": 0,
      "failures": 1,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "ghost_fixed": 17,
        "lock_clean": 18
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa15",
    "title": "Work Your Network",
    "cls": "business",
    "turns": 4,
    "goal": {
      "rank": 1
    },
    "brief": "You are a Business Analyst, 11 reputation short of BD Associate. Energy 36. Four quarters.",
    "hint": "Your class has three cheap core actions. Which one pays reputation every quarter without ever forcing you to rest?",
    "lesson": "Network is a core action for you: 8 energy, and reputation every quarter. Pushing the program cost nearly twice as much energy, forced a rest, and paid about the same reputation. Four quarters of networking, with event options that suited your skills, got you promoted.",
    "script": [
      "market_sizing",
      "assay_transfer",
      "irreproducible",
      "pharma_lunch"
    ],
    "solution": [
      [
        "network",
        0
      ],
      [
        "network",
        0
      ],
      [
        "network",
        0
      ],
      [
        "network",
        1
      ]
    ],
    "source": "business-5105-11-promotion",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "business",
      "difficulty": "standard",
      "quarter": 12,
      "rank": 0,
      "rankSince": 1,
      "stats": {
        "science": 2,
        "data": 1,
        "clinical": 0,
        "network": 3,
        "leadership": 3,
        "business": 6
      },
      "energy": 36,
      "rep": 29,
      "runway": 56,
      "program": 16,
      "maxStage": 1,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 1,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {},
      "counters": {
        "burnouts": 0,
        "integrity": 1,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa16",
    "title": "Fuel Stops",
    "cls": "business",
    "turns": 4,
    "goal": {
      "stage": 5
    },
    "brief": "You are a BD Manager. HX-101 is at 65% in Phase 2 and must reach Phase 3 (80%) within four quarters. Energy is 38: not enough for four pushes on its own.",
    "hint": "Four pushes cost 56 energy. Look for event options that give energy back or cost none.",
    "lesson": "Pushing all four quarters was the only way; the question was whether you could afford it. Energy fell to about 12 but never to zero, and trusting the medical writer at the end gave a little back. The sensible rest in quarter three cost the milestone.",
    "script": [
      "site_budget_negotiation",
      "spinout_idea",
      "deck_bloat",
      "medical_writer"
    ],
    "solution": [
      [
        "program",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        2
      ]
    ],
    "source": "business-5008-32-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "business",
      "difficulty": "standard",
      "quarter": 33,
      "rank": 2,
      "rankSince": 27,
      "stats": {
        "science": 2,
        "data": 1,
        "clinical": 0,
        "network": 11,
        "leadership": 5,
        "business": 11
      },
      "energy": 38,
      "rep": 119,
      "runway": 63,
      "program": 65,
      "maxStage": 4,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 4,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "mentor": 19,
        "spin_funded": 32
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 1,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa17",
    "title": "A Detour Through the Lab",
    "cls": "business",
    "turns": 4,
    "goal": {
      "rank": 5
    },
    "brief": "You are Director of Corporate Development, 30 reputation short of VP of Business Development. HX-301 is at 22% and you have energy 63. Four quarters.",
    "hint": "Bench Work is expensive for you, but look at the first event: which option could you pass with a little more Science?",
    "lesson": "Bench Work costs a business player 18 energy, but it lifted Science just enough to pass the NOAEL bridging-study option by taking 10. That extra progress carried HX-301 into Phase 1 in the final quarter, and the milestone bonus made the promotion. The sensible player tried the technical option without the skill and failed it.",
    "script": [
      "noael_debate",
      "cro",
      "candidate_nomination",
      "option_offer"
    ],
    "solution": [
      [
        "bench",
        1
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ]
    ],
    "source": "business-5105-74-promotion",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "business",
      "difficulty": "standard",
      "quarter": 75,
      "rank": 4,
      "rankSince": 66,
      "stats": {
        "science": 3,
        "data": 1,
        "clinical": 0,
        "network": 12,
        "leadership": 8,
        "business": 19
      },
      "energy": 63,
      "rep": 295,
      "runway": 87,
      "program": 22,
      "maxStage": 1,
      "programNo": 3,
      "programName": "HX-301",
      "bestStage": 6,
      "approvals": 1,
      "failures": 1,
      "pipelineBoost": 6,
      "failedAt": null,
      "flags": {
        "dir_ally": 64,
        "approved": true
      },
      "counters": {
        "burnouts": 0,
        "integrity": 1,
        "contacts": 2,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa18",
    "title": "Your Specialty Moves the Program",
    "cls": "clinical",
    "turns": 4,
    "goal": {
      "stage": 2
    },
    "brief": "You are a Clinical Research Associate in your first two years. HX-101 is at 16% and needs to enter IND-enabling studies (30%) within four quarters.",
    "hint": "Compare Clinical Work and Push the Program for your class: energy cost and program progress. Then use the clinical event options.",
    "lesson": "Clinical Work moves the program nearly as far as pushing for about half the energy, and it raises Clinical, which makes the clinical event options pass and add more progress. Two quarters of Clinical Work, then two pushes, got there. Validating the discount antibody did not cost you the milestone.",
    "script": [
      "patient_journey_map",
      "remote_chemistry_cro",
      "mentor_offer",
      "sketchy_vendor"
    ],
    "solution": [
      [
        "clinical",
        0
      ],
      [
        "clinical",
        1
      ],
      [
        "program",
        0
      ],
      [
        "program",
        1
      ]
    ],
    "source": "clinical-5008-5-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "clinical",
      "difficulty": "standard",
      "quarter": 6,
      "rank": 0,
      "rankSince": 1,
      "stats": {
        "science": 2,
        "data": 1,
        "clinical": 6,
        "network": 2,
        "leadership": 1,
        "business": 1
      },
      "energy": 76,
      "rep": 21,
      "runway": 52,
      "program": 16,
      "maxStage": 1,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 1,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "nh": 3
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa19",
    "title": "First Promotion",
    "cls": "clinical",
    "turns": 5,
    "goal": {
      "rank": 1
    },
    "brief": "You are a Clinical Research Associate, 21 reputation short of Senior CRA. Energy 76. Five quarters.",
    "hint": "Five pushes will exhaust you. Which action earns reputation and program progress while keeping your energy steady?",
    "lesson": "Three quarters of Clinical Work (cheap for you, and it made the clinical event options pass) built reputation without draining energy, and two pushes at the end added the rest. Pushing every quarter left you two points short.",
    "script": [
      "natural_history",
      "authorship",
      "remote_chemistry_cro",
      "pharma_lunch",
      "sample_access"
    ],
    "solution": [
      [
        "clinical",
        0
      ],
      [
        "clinical",
        0
      ],
      [
        "clinical",
        1
      ],
      [
        "program",
        1
      ],
      [
        "program",
        0
      ]
    ],
    "source": "clinical-5202-5-promotion",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "clinical",
      "difficulty": "standard",
      "quarter": 6,
      "rank": 0,
      "rankSince": 1,
      "stats": {
        "science": 4,
        "data": 1,
        "clinical": 6,
        "network": 2,
        "leadership": 1,
        "business": 1
      },
      "energy": 76,
      "rep": 19,
      "runway": 53,
      "program": 15,
      "maxStage": 1,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 1,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {},
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  },
  {
    "id": "sa20",
    "title": "The Long Push",
    "cls": "clinical",
    "turns": 5,
    "goal": {
      "stage": 4
    },
    "brief": "You are a Senior Clinical Research Associate. HX-101 is at 45% in Phase 1 and must reach Phase 2 (60%) within five quarters. Energy 41.",
    "hint": "You cannot afford five pushes and a rest. Open with something cheaper, then push without stopping, and prefer event options that cost no energy.",
    "lesson": "A cheap Clinical Work quarter first, then four pushes in a row, with energy running down to about 10 and never to zero. The sensible player rested at energy 29 in quarter three and fell two points short. Plan the whole sequence before the first move.",
    "script": [
      "ind_writing_marathon",
      "pi_ghost",
      "patient_letter",
      "journal_club",
      "pharma_lunch"
    ],
    "solution": [
      [
        "clinical",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ],
      [
        "program",
        0
      ]
    ],
    "source": "clinical-5008-17-milestone",
    "start": {
      "v": 2,
      "name": "You",
      "cls": "clinical",
      "difficulty": "standard",
      "quarter": 18,
      "rank": 1,
      "rankSince": 16,
      "stats": {
        "science": 2,
        "data": 2,
        "clinical": 7,
        "network": 3,
        "leadership": 2,
        "business": 1
      },
      "energy": 41,
      "rep": 53,
      "runway": 44,
      "program": 45,
      "maxStage": 3,
      "programNo": 1,
      "programName": "HX-101",
      "bestStage": 3,
      "approvals": 0,
      "failures": 0,
      "pipelineBoost": 0,
      "failedAt": null,
      "flags": {
        "nh": 3,
        "mentor": 8
      },
      "counters": {
        "burnouts": 0,
        "integrity": 0,
        "contacts": 0,
        "jobs": 1
      }
    }
  }
];
})(typeof window !== 'undefined' ? window : globalThis);
