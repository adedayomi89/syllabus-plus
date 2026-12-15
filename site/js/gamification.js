const Gamification = (() => {
  const XP = { lesson: 10, session: 15, task: 5, habit: 8, badgeBonus: 25, card: 3 };

  // ---------- level curve ----------
  function xpNeeded(level) { return 100 + (level - 1) * 40; }

  function levelInfo(totalXP) {
    let level = 1;
    let remaining = totalXP;
    let needed = xpNeeded(level);
    while (remaining >= needed) {
      remaining -= needed;
      level += 1;
      needed = xpNeeded(level);
    }
    return { level, xpIntoLevel: remaining, xpForNext: needed, pct: Math.round((remaining / needed) * 100) };
  }

  // ---------- badges ----------
  function anyUnitComplete() {
    return Object.values(APP_STATE.subjects).some((s) =>
      s.units.length > 0 && s.units.every((u) => u.lessons.every((l) => s.study.completedLessons[l.id]))
    );
  }
  function anySubjectComplete() {
    return Object.values(APP_STATE.subjects).some((s) => {
      const total = s.units.reduce((sum, u) => sum + u.lessons.length, 0);
      if (total === 0) return false;
      return s.units.every((u) => u.lessons.every((l) => s.study.completedLessons[l.id]));
    });
  }
  function anyLessonDone() {
    return Object.values(APP_STATE.subjects).some((s) => Object.keys(s.study.completedLessons).length > 0);
  }
  function totalSessions() {
    return Object.values(APP_STATE.subjects).reduce((sum, s) => sum + s.pomodoro.totalSessions, 0);
  }
  function totalTasksDone() {
    return Object.values(APP_STATE.subjects).reduce((sum, s) => sum + s.tasks.filter((t) => t.done).length, 0);
  }
  function anyHabitStreak(min) {
    return APP_STATE.habits.some((h) => {
      const today = todayISO();
      let cursor = h.log[today] ? today : addDaysISO(today, -1);
      let count = 0;
      while (h.log[cursor] || h.frozenDates[cursor]) { count++; cursor = addDaysISO(cursor, -1); }
      return count >= min;
    });
  }
  function anyFreezeUsed() {
    return APP_STATE.habits.some((h) => Object.keys(h.frozenDates).length > 0);
  }

  const BADGES = [
    { id: "first_lesson", icon: "\uD83C\uDFAF", name: "First Steps", desc: "Complete your first lesson", check: anyLessonDone },
    { id: "first_session", icon: "\uD83D\uDD25", name: "Warm Up", desc: "Complete your first focus session", check: () => totalSessions() >= 1 },
    { id: "ten_sessions", icon: "\u23F1\uFE0F", name: "Deep Focus", desc: "Complete 10 focus sessions", check: () => totalSessions() >= 10 },
    { id: "first_task", icon: "\u2705", name: "Getting Things Done", desc: "Complete your first task", check: () => totalTasksDone() >= 1 },
    { id: "ten_tasks", icon: "\uD83D\uDDC2\uFE0F", name: "Task Slayer", desc: "Complete 10 tasks", check: () => totalTasksDone() >= 10 },
    { id: "first_habit", icon: "\uD83C\uDF31", name: "New Routine", desc: "Create your first habit", check: () => APP_STATE.habits.length >= 1 },
    { id: "habit_streak_7", icon: "\uD83D\uDCC5", name: "One Week Strong", desc: "Reach a 7-day habit streak", check: () => anyHabitStreak(7) },
    { id: "unit_complete", icon: "\uD83C\uDFC6", name: "Unit Champion", desc: "Finish every lesson in a unit", check: anyUnitComplete },
    { id: "subject_complete", icon: "\uD83C\uDF93", name: "Subject Master", desc: "Finish every lesson in a subject", check: anySubjectComplete },
    { id: "multi_subject", icon: "\uD83D\uDCDA", name: "Collector", desc: "Add a second subject", check: () => Object.keys(APP_STATE.subjects).length >= 2 },
    { id: "night_owl", icon: "\uD83C\uDF19", name: "Night Owl", desc: "Finish a focus session after 9 PM", check: (ctx) => ctx && ctx.sessionHour != null && (ctx.sessionHour >= 21 || ctx.sessionHour < 4) },
    { id: "early_bird", icon: "\uD83C\uDF05", name: "Early Bird", desc: "Finish a focus session before 7 AM", check: (ctx) => ctx && ctx.sessionHour != null && ctx.sessionHour >= 4 && ctx.sessionHour < 7 },
    { id: "level_5", icon: "\u2B50", name: "Rising Star", desc: "Reach Level 5", check: () => levelInfo(APP_STATE.gamification.xp).level >= 5 },
    { id: "freeze_used", icon: "\uD83E\uDDCA", name: "Ice Breaker", desc: "Use your first streak freeze", check: anyFreezeUsed },
    { id: "first_card", icon: "\uD83D\uDDC3\uFE0F", name: "Card Starter", desc: "Review your first flashcard", check: () => APP_STATE.gamification.cardsReviewed >= 1 },
    { id: "card_master", icon: "\uD83E\uDDE0", name: "Card Master", desc: "Review 50 flashcards", check: () => APP_STATE.gamification.cardsReviewed >= 50 },
  ];

  // ---------- celebration queue ----------
  let queue = [];
  let processing = false;

  function queueCelebration(item) {
    queue.push(item);
    if (!processing) processQueue();
  }

  function processQueue() {
    if (queue.length === 0) { processing = false; return; }
    processing = true;
    const item = queue.shift();
    showCelebration(item);
  }

  function showCelebration(item) {
    const modal = document.getElementById("celebrate-modal");
    const backdrop = document.getElementById("celebrate-backdrop");
    if (!modal) { processQueue(); return; }
    const iconEl = document.getElementById("celebrate-icon");
    const titleEl = document.getElementById("celebrate-title");
    const descEl = document.getElementById("celebrate-desc");
    if (item.type === "level") {
      iconEl.textContent = "\u2728";
      titleEl.textContent = `Level ${item.level}!`;
      descEl.textContent = "Your consistency is paying off \u2014 keep going.";
    } else {
      iconEl.textContent = item.badge.icon;
      titleEl.textContent = item.badge.name;
      descEl.textContent = item.badge.desc;
    }
    modal.classList.add("open");
    backdrop.classList.add("show");
    spawnConfetti();
  }

  function closeCelebration() {
    document.getElementById("celebrate-modal").classList.remove("open");
    document.getElementById("celebrate-backdrop").classList.remove("show");
    setTimeout(processQueue, 200);
  }

  function spawnConfetti() {
    const wrap = document.getElementById("celebrate-confetti");
    if (!wrap) return;
    wrap.innerHTML = "";
    const colors = ["#0E7C7B", "#C97A2B", "#6E4C8C", "#B2445E"];
    for (let i = 0; i < 18; i++) {
      const bit = document.createElement("span");
      bit.className = "confetti-bit";
      bit.style.left = Math.random() * 100 + "%";
      bit.style.background = colors[i % colors.length];
      bit.style.animationDelay = (Math.random() * 0.25) + "s";
      bit.style.transform = `rotate(${Math.random() * 360}deg)`;
      wrap.appendChild(bit);
    }
  }

  // ---------- core award logic ----------
  function awardXP(amount, key) {
    if (key) {
      if (APP_STATE.gamification.awardedKeys[key]) return false;
      APP_STATE.gamification.awardedKeys[key] = true;
    }
    const before = levelInfo(APP_STATE.gamification.xp).level;
    APP_STATE.gamification.xp += amount;
    APP_STATE.gamification.xpLog.push({ date: todayISO(), amount });
    if (APP_STATE.gamification.xpLog.length > 500) APP_STATE.gamification.xpLog.shift();
    const after = levelInfo(APP_STATE.gamification.xp).level;
    persist();
    if (after > before) queueCelebration({ type: "level", level: after });
    return true;
  }

  function checkBadges(ctx) {
    BADGES.forEach((b) => {
      if (APP_STATE.gamification.badges[b.id]) return;
      if (b.check(ctx)) {
        APP_STATE.gamification.badges[b.id] = new Date().toISOString();
        persist();
        awardXP(XP.badgeBonus, "badge:" + b.id);
        queueCelebration({ type: "badge", badge: b });
      }
    });
  }

  // ---------- public event hooks (called from other modules) ----------
  function onLessonComplete(subjectId, lessonId) {
    awardXP(XP.lesson, `lesson:${subjectId}:${lessonId}`);
    checkBadges();
    refreshWidgets();
  }
  function onSessionComplete(hour) {
    awardXP(XP.session, null);
    checkBadges({ sessionHour: hour });
    refreshWidgets();
  }
  function onTaskComplete(taskId) {
    awardXP(XP.task, `task:${taskId}`);
    checkBadges();
    refreshWidgets();
  }
  function onHabitComplete(habitId, date) {
    awardXP(XP.habit, `habit:${habitId}:${date}`);
    checkBadges();
    refreshWidgets();
  }
  function onCardReviewed() {
    APP_STATE.gamification.cardsReviewed += 1;
    awardXP(XP.card, null);
    checkBadges();
    refreshWidgets();
  }

  function refreshWidgets() {
    renderLevelBadge();
    if (document.getElementById("achievements-sheet")?.classList.contains("open")) renderAchievements();
  }

  // ---------- rendering ----------
  function renderLevelBadge() {
    const info = levelInfo(APP_STATE.gamification.xp);
    const chip = document.getElementById("dash-level-chip");
    if (chip) {
      chip.querySelector(".level-num").textContent = info.level;
      chip.querySelector(".level-bar-fill").style.width = info.pct + "%";
    }
  }

  function renderAchievements() {
    const info = levelInfo(APP_STATE.gamification.xp);
    document.getElementById("ach-level-num").textContent = info.level;
    document.getElementById("ach-xp-label").textContent = `${info.xpIntoLevel} / ${info.xpForNext} XP`;
    document.getElementById("ach-xp-bar").style.width = info.pct + "%";
    document.getElementById("ach-total-xp").textContent = APP_STATE.gamification.xp;

    const unlockedCount = Object.keys(APP_STATE.gamification.badges).length;
    document.getElementById("ach-badge-count").textContent = `${unlockedCount}/${BADGES.length}`;

    const grid = document.getElementById("ach-badge-grid");
    grid.innerHTML = "";
    BADGES.forEach((b) => {
      const unlocked = !!APP_STATE.gamification.badges[b.id];
      const cell = document.createElement("div");
      cell.className = "badge-cell" + (unlocked ? " unlocked" : "");
      cell.innerHTML = `
        <span class="badge-icon">${unlocked ? b.icon : "\uD83D\uDD12"}</span>
        <span class="badge-name">${b.name}</span>
      `;
      cell.title = unlocked ? b.desc : `${b.name} \u2014 ${b.desc}`;
      grid.appendChild(cell);
    });
  }

  function openAchievements() {
    renderAchievements();
    document.getElementById("achievements-sheet").classList.add("open");
    document.getElementById("achievements-backdrop").classList.add("show");
  }
  function closeAchievements() {
    document.getElementById("achievements-sheet").classList.remove("open");
    document.getElementById("achievements-backdrop").classList.remove("show");
  }

  function mount() {
    document.getElementById("dash-level-chip").onclick = openAchievements;
    document.getElementById("achievements-backdrop").onclick = closeAchievements;
    document.getElementById("celebrate-close").onclick = closeCelebration;
    document.getElementById("celebrate-backdrop").onclick = closeCelebration;
    renderLevelBadge();
    // catch up on any badges already earned before this feature existed
    checkBadges();
  }

  function checkBadgesAndRefresh() {
    checkBadges();
    refreshWidgets();
  }

  return { mount, onLessonComplete, onSessionComplete, onTaskComplete, onHabitComplete, onCardReviewed, checkBadges: checkBadgesAndRefresh, levelInfo, BADGES };
})();
