// Central persistence layer. Everything lives under one localStorage key so
// export/import/reset are single operations. v2 adds multi-subject support:
// each subject carries its own units, tasks, pomodoro log and study progress.
const STORE_KEY = "sch4u-companion-v1"; // key name kept for backward-compat continuity

function freshSubjectShell(overrides) {
  return {
    id: overrides.id,
    name: overrides.name,
    code: overrides.code || "",
    icon: overrides.icon || "\uD83D\uDCD8",
    accent: overrides.accent || "teal",
    builtin: !!overrides.builtin,
    createdAt: Date.now(),
    units: overrides.units || [],
    learnerType: null,
    study: { completedLessons: {} },
    pomodoro: {
      workMin: 25, breakMin: 5, longBreakMin: 15, cyclesBeforeLong: 4,
      sessionsToday: 0, totalSessions: 0, lastSessionDate: null, log: [],
    },
    tasks: [],
    flashcards: [],
    sageMessages: [],
  };
}

function seedDefaultSubject() {
  return freshSubjectShell({
    id: "sch4u",
    name: SCH4U_PRESET.course.title,
    code: SCH4U_PRESET.course.code,
    icon: "\uD83E\uDDEA",
    accent: "teal",
    builtin: true,
    units: SCH4U_PRESET.units,
  });
}

function defaultState() {
  const sch4u = seedDefaultSubject();
  return {
    version: 6,
    profile: { name: "", onboarded: false },
    theme: { mode: "auto", accent: "teal" },
    streak: { count: 0, lastActiveDate: null },
    activeSubjectId: sch4u.id,
    subjects: { [sch4u.id]: sch4u },
    habits: [],
    gamification: { xp: 0, badges: {}, awardedKeys: {}, xpLog: [], cardsReviewed: 0 },
    sage: { posX: null, posY: null, collapsed: false, voiceEnabled: false },
  };
}

function freshHabitShell(overrides) {
  return {
    id: overrides.id,
    name: overrides.name || "New Habit",
    icon: overrides.icon || "\u2728",
    accent: overrides.accent || "teal",
    linkedSubjectId: overrides.linkedSubjectId || null,
    createdAt: Date.now(),
    log: {},          // "YYYY-MM-DD" -> true
    frozenDates: {},   // "YYYY-MM-DD" -> true (streak-saver used)
    freezesAvailable: 1,
    maxFreezes: 3,
    lastFreezeStreakAwarded: 0,
    longestStreak: 0,
  };
}

function mergeHabit(saved) {
  const base = freshHabitShell({ id: saved.id });
  return {
    ...base,
    ...saved,
    log: saved.log && typeof saved.log === "object" ? saved.log : {},
    frozenDates: saved.frozenDates && typeof saved.frozenDates === "object" ? saved.frozenDates : {},
  };
}

function mergeSubject(def, saved) {
  if (!saved) return def;
  return {
    ...def,
    ...saved,
    study: { ...def.study, ...(saved.study || {}) },
    pomodoro: { ...def.pomodoro, ...(saved.pomodoro || {}) },
    tasks: Array.isArray(saved.tasks) ? saved.tasks : [],
    units: Array.isArray(saved.units) && saved.units.length ? saved.units : def.units,
    flashcards: Array.isArray(saved.flashcards) ? saved.flashcards : [],
    sageMessages: Array.isArray(saved.sageMessages) ? saved.sageMessages : [],
  };
}

function loadState() {
  const def = defaultState();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw);

    // --- migrate a pre-subjects (v1) single-course save ---
    if (!parsed.subjects) {
      const legacy = seedDefaultSubject();
      legacy.study = { ...legacy.study, ...(parsed.study || {}) };
      legacy.pomodoro = { ...legacy.pomodoro, ...(parsed.pomodoro || {}) };
      legacy.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
      legacy.learnerType = parsed.learnerType ?? null;
      return {
        version: 6,
        profile: { ...def.profile, ...(parsed.profile || {}) },
        theme: { ...def.theme, ...(parsed.theme || {}) },
        streak: { ...def.streak, ...(parsed.streak || {}) },
        activeSubjectId: legacy.id,
        subjects: { [legacy.id]: legacy },
        habits: Array.isArray(parsed.habits) ? parsed.habits.map(mergeHabit) : [],
        gamification: {
          ...def.gamification,
          ...(parsed.gamification || {}),
          xpLog: Array.isArray(parsed.gamification && parsed.gamification.xpLog) ? parsed.gamification.xpLog : [],
        },
        sage: { ...def.sage, ...(parsed.sage || {}) },
      };
    }

    // --- v2 merge ---
    const subjects = {};
    Object.keys(parsed.subjects).forEach((id) => {
      const base = id === "sch4u" ? seedDefaultSubject() : freshSubjectShell({ id });
      subjects[id] = mergeSubject(base, parsed.subjects[id]);
    });
    if (Object.keys(subjects).length === 0) {
      const d = seedDefaultSubject();
      subjects[d.id] = d;
    }
    const activeSubjectId = subjects[parsed.activeSubjectId] ? parsed.activeSubjectId : Object.keys(subjects)[0];

    return {
      version: 6,
      profile: { ...def.profile, ...(parsed.profile || {}) },
      theme: { ...def.theme, ...(parsed.theme || {}) },
      streak: { ...def.streak, ...(parsed.streak || {}) },
      activeSubjectId,
      subjects,
      habits: Array.isArray(parsed.habits) ? parsed.habits.map(mergeHabit) : [],
      gamification: {
        ...def.gamification,
        ...(parsed.gamification || {}),
        badges: (parsed.gamification && parsed.gamification.badges) || {},
        awardedKeys: (parsed.gamification && parsed.gamification.awardedKeys) || {},
        xpLog: Array.isArray(parsed.gamification && parsed.gamification.xpLog) ? parsed.gamification.xpLog : [],
      },
      sage: { ...def.sage, ...(parsed.sage || {}) },
    };
  } catch (e) {
    console.warn("Could not read saved data, starting fresh.", e);
    return def;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("Could not save data.", e);
  }
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// Call once per app-open to keep the streak accurate.
function touchStreak(state) {
  const today = todayISO();
  if (state.streak.lastActiveDate === today) return state;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (state.streak.lastActiveDate === yesterday) {
    state.streak.count += 1;
  } else if (state.streak.lastActiveDate !== today) {
    state.streak.count = 1;
  }
  state.streak.lastActiveDate = today;
  return state;
}

// App-wide singleton state, loaded once.
let APP_STATE = loadState();
APP_STATE = touchStreak(APP_STATE);
saveState(APP_STATE);

function persist() {
  saveState(APP_STATE);
}

// ---------- profile helpers ----------
function setProfileName(name) {
  APP_STATE.profile.name = (name || "").trim();
  APP_STATE.profile.onboarded = true;
  persist();
}

function skipProfileOnboarding() {
  APP_STATE.profile.onboarded = true;
  persist();
}

// ---------- subject helpers ----------
function currentSubject() {
  return APP_STATE.subjects[APP_STATE.activeSubjectId] || null;
}

function subjectList() {
  return Object.values(APP_STATE.subjects).sort((a, b) => a.createdAt - b.createdAt);
}

function uidSubject() {
  return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function createSubject({ name, code, icon, accent, units }) {
  const id = uidSubject();
  const subject = freshSubjectShell({ id, name, code, icon, accent, units });
  APP_STATE.subjects[id] = subject;
  APP_STATE.activeSubjectId = id;
  persist();
  return subject;
}

function setActiveSubject(id) {
  if (!APP_STATE.subjects[id]) return;
  APP_STATE.activeSubjectId = id;
  persist();
}

function deleteSubject(id) {
  delete APP_STATE.subjects[id];
  if (APP_STATE.activeSubjectId === id) {
    const remaining = Object.keys(APP_STATE.subjects);
    APP_STATE.activeSubjectId = remaining[0] || null;
  }
  persist();
}

// ---------- date helpers ----------
function addDaysISO(iso, delta) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

// ---------- habit helpers ----------
function uidHabit() {
  return "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function habitList() {
  return APP_STATE.habits.slice().sort((a, b) => a.createdAt - b.createdAt);
}

function findHabit(id) {
  return APP_STATE.habits.find((h) => h.id === id) || null;
}

function createHabit({ name, icon, accent, linkedSubjectId }) {
  const habit = freshHabitShell({ id: uidHabit(), name, icon, accent, linkedSubjectId });
  APP_STATE.habits.push(habit);
  persist();
  return habit;
}

function updateHabit(id, patch) {
  const h = findHabit(id);
  if (!h) return;
  Object.assign(h, patch);
  persist();
}

function deleteHabit(id) {
  APP_STATE.habits = APP_STATE.habits.filter((h) => h.id !== id);
  persist();
}
