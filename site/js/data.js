// SCH4U course data — seed template for the built-in default subject.
const SCH4U_PRESET = {
  course: { code: "SCH4U", title: "Grade 12 Chemistry", totalHours: 110, finalHours: 7 },
  units: [
    {
      id: "u1",
      code: "Unit 1",
      title: "Organic Chemistry",
      hours: 23,
      overview: "Name, draw, and classify organic compounds, understand how different classes of organic molecules behave, and evaluate the impact of organic compounds on health and the environment.",
      lessons: [
        { id: "u1l1", name: "Introduction to Organic Compounds & Hydrocarbons", hours: 4, focus: "concept" },
        { id: "u1l2", name: "Alkanes, Alkenes, Alkynes & IUPAC Nomenclature", hours: 4, focus: "balanced" },
        { id: "u1l3", name: "Structural Isomers & Functional Groups", hours: 4, focus: "concept" },
        { id: "u1l4", name: "Reactions of Hydrocarbons (addition, substitution, combustion)", hours: 4, focus: "calc" },
        { id: "u1l5", name: "Alcohols, Carboxylic Acids, Esters & Other Functional Groups", hours: 4, focus: "concept" },
        { id: "u1l6", name: "Polymers & Environmental/Health Impact of Organic Compounds", hours: 3, focus: "concept" },
      ],
      calcTips: [
        "Build a personal 'reaction map' showing how one functional group converts to another — treat each arrow as a mini equation to balance.",
        "Practice naming compounds from structures AND drawing structures from names until both directions feel automatic.",
        "For combustion questions, write the balanced equation first, then solve like any Grade 11 stoichiometry problem.",
      ],
      conceptTips: [
        "Use a 3D molecule viewer or model kit to see why isomers differ — this unit rewards visual thinking.",
        "For every functional group, write one real-world example and one everyday impact.",
        "Summarize each functional-group family in your own words before checking the textbook definition.",
      ],
    },
    {
      id: "u2",
      code: "Unit 2",
      title: "Structure and Properties of Matter",
      hours: 22,
      overview: "Explore the forces that hold particles together, predict molecular shapes, and connect atomic and molecular structure to the physical properties and everyday uses of substances.",
      lessons: [
        { id: "u2l1", name: "Quantum Mechanics & Electron Configuration", hours: 5, focus: "concept" },
        { id: "u2l2", name: "VSEPR Theory & Molecular Shapes", hours: 5, focus: "balanced" },
        { id: "u2l3", name: "Intermolecular Forces & Physical Properties", hours: 4, focus: "concept" },
        { id: "u2l4", name: "Bonding: Ionic, Covalent Network & Metallic Substances", hours: 4, focus: "concept" },
        { id: "u2l5", name: "Case Studies: Relating Structure to Real-World Properties", hours: 4, focus: "balanced" },
      ],
      calcTips: [
        "Turn electron configuration into a repeatable step-by-step algorithm — practice with 10 elements in a row.",
        "Build a quick-reference table of electron-domain counts to shapes and bond angles, and drill it like a times table.",
        "Compare boiling/melting points numerically before explaining why they differ.",
      ],
      conceptTips: [
        "Draw and re-draw shapes freehand until you can picture them without looking — this is a spatial unit, not a calculation one.",
        "Make a comparison chart of the four bonding types with a real substance and use for each.",
        "Explain each concept out loud to a study partner — verbal explanation surfaces hidden gaps.",
      ],
    },
    {
      id: "u3",
      code: "Unit 3",
      title: "Energy Changes and Rates of Reaction",
      hours: 19,
      overview: "Study thermochemistry and reaction kinetics: how much energy reactions release or absorb, how fast reactions happen, and how both can be measured and predicted.",
      lessons: [
        { id: "u3l1", name: "Thermochemistry: Enthalpy & Hess's Law", hours: 5, focus: "calc" },
        { id: "u3l2", name: "Bond Energies & Calorimetry Calculations", hours: 5, focus: "calc" },
        { id: "u3l3", name: "Reaction Rates & Rate Laws", hours: 5, focus: "calc" },
        { id: "u3l4", name: "Collision Theory, Activation Energy & Catalysts", hours: 4, focus: "concept" },
      ],
      calcTips: [
        "The most calculation-dense unit — do at least one Hess's Law and one calorimetry problem every study session.",
        "Keep one formula sheet (q = mcΔT, rate laws, Hess's Law) and re-derive each formula once so you understand it, not just memorize it.",
        "Work backwards from a solved example's answer to see exactly which step you tend to miss.",
      ],
      conceptTips: [
        "Sketch the energy diagram by hand before calculating — it builds the intuition that makes the formulas make sense.",
        "Use a real analogy (a ball rolling over a hill) to explain activation energy and catalysts in your own words.",
        "Pair with a calculation-strong classmate: explain the 'why' while they check your numbers.",
      ],
    },
    {
      id: "u4",
      code: "Unit 4",
      title: "Chemical Systems and Equilibrium",
      hours: 22,
      overview: "Investigate how chemical systems reach and respond to equilibrium, including acid-base systems, and apply these ideas to industrial and natural processes.",
      lessons: [
        { id: "u4l1", name: "Dynamic Equilibrium & Le Chatelier's Principle", hours: 4, focus: "concept" },
        { id: "u4l2", name: "Equilibrium Constant (Kc) Calculations", hours: 5, focus: "calc" },
        { id: "u4l3", name: "Acids, Bases & pH Calculations", hours: 5, focus: "calc" },
        { id: "u4l4", name: "Acid-Base Equilibria (Ka / Kb & Buffers)", hours: 4, focus: "calc" },
        { id: "u4l5", name: "Industrial Applications & Solubility Equilibrium", hours: 4, focus: "concept" },
      ],
      calcTips: [
        "Build one ICE-table template you reuse for every equilibrium problem — consistent setup prevents most errors.",
        "Drill pH/pOH conversions until they take seconds, so you can spend energy on Ka/Kb and buffer problems.",
        "Check every answer by asking 'does this shift make sense?' — numerically right isn't the same as conceptually possible.",
      ],
      conceptTips: [
        "Predict the Le Chatelier shift in words first, then confirm with the math.",
        "Connect this unit to a real industrial process (e.g., the Haber process) to see why equilibrium control matters.",
        "Colour-code 'stress' vs 'shift' vs 'result' when working through examples.",
      ],
    },
    {
      id: "u5",
      code: "Unit 5",
      title: "Electrochemistry",
      hours: 17,
      overview: "Study oxidation-reduction reactions, how galvanic and electrolytic cells work, and the practical role of electrochemistry in batteries, corrosion, and industry.",
      lessons: [
        { id: "u5l1", name: "Oxidation Numbers & Balancing Redox Equations", hours: 4, focus: "calc" },
        { id: "u5l2", name: "Galvanic Cells & Electrode Potentials", hours: 5, focus: "calc" },
        { id: "u5l3", name: "Electrolytic Cells & Electrolysis Calculations", hours: 4, focus: "calc" },
        { id: "u5l4", name: "Applications: Batteries, Corrosion & Industry", hours: 4, focus: "concept" },
      ],
      calcTips: [
        "Master the half-reaction method as a repeatable checklist, not guesswork.",
        "Learn the logic of standard reduction potentials (higher E° = stronger oxidizing agent) — it makes cell-potential calculations intuitive.",
        "Practice electrolysis stoichiometry (Faraday's Law) with 3–4 worked problems — it's the most under-practiced type.",
      ],
      conceptTips: [
        "Draw and label a galvanic cell from memory (anode, cathode, salt bridge, electron flow) until the diagram explains itself.",
        "Connect galvanic cells to a real battery, and electrolytic cells to a real process like electroplating.",
        "Explain the difference between galvanic and electrolytic cells in one sentence before touching the calculations.",
      ],
    },
  ],
};

const FOCUS_LABEL = { calc: "Calculation-heavy", concept: "Concept-heavy", balanced: "Balanced" };

// Generic, safe starting tips for a freshly-added subject. The student/teacher
// can edit these once the subject is created — we never invent subject-specific
// claims we can't verify from the uploaded outline.
const DEFAULT_TIPS = {
  calc: [
    "Redo at least one worked example from this unit every study session until the steps feel automatic.",
    "Keep a running formula/reference sheet for this unit and re-derive each formula once so you understand it, not just memorize it.",
    "After solving a problem, check your answer by asking whether the size and units make sense.",
  ],
  concept: [
    "Summarize this unit's big idea in your own words before checking the textbook definition.",
    "Connect each new idea in this unit to a real-world example you already know.",
    "Explain the concept out loud to a study partner or yourself \u2014 gaps in explanation reveal gaps in understanding.",
  ],
};

// Curated icon + color choices offered when a student adds a new subject.
const SUBJECT_ICONS = ["\uD83D\uDCD8", "\uD83E\uDDEA", "\u03A3", "\uD83E\uDDEC", "\uD83C\uDF0D", "\uD83C\uDFA8", "\uD83D\uDCBB", "\uD83D\uDCDC", "\u269B\uFE0F", "\uD83D\uDD2C", "\uD83C\uDFDB\uFE0F", "\uD83D\uDCC8"];

// Curated icon choices offered when a student adds a new habit.
const HABIT_ICONS = ["\uD83D\uDD25", "\uD83D\uDCDA", "\uD83D\uDCA7", "\uD83D\uDECC", "\uD83E\uDDD8", "\uD83D\uDCF5", "\u270D\uFE0F", "\uD83C\uDFAF", "\uD83C\uDFC3", "\u23F0", "\uD83E\uDD57", "\u2728"];
