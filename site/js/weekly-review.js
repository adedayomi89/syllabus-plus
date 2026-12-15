const WeeklyReview = (() => {
  function weekRange(offset) {
    const end = addDaysISO(todayISO(), -7 * offset);
    const start = addDaysISO(end, -6);
    return { start, end };
  }

  function computeStats(offset) {
    const { start, end } = weekRange(offset);
    let minutes = 0, sessions = 0, lessons = 0, tasksDone = 0, habitCheckins = 0, xp = 0;
    const dailyMinutes = {};
    for (let i = 0; i < 7; i++) dailyMinutes[addDaysISO(start, i)] = 0;
    const perSubjectMinutes = {};

    Object.values(APP_STATE.subjects).forEach((s) => {
      s.pomodoro.log.forEach((entry) => {
        if (entry.date >= start && entry.date <= end) {
          minutes += entry.minutes;
          sessions += 1;
          dailyMinutes[entry.date] = (dailyMinutes[entry.date] || 0) + entry.minutes;
          perSubjectMinutes[s.id] = (perSubjectMinutes[s.id] || 0) + entry.minutes;
        }
      });
      Object.values(s.study.completedLessons).forEach((ts) => {
        const d = String(ts).slice(0, 10);
        if (d >= start && d <= end) lessons += 1;
      });
      s.tasks.forEach((t) => {
        if (t.done && t.completedAt) {
          const d = new Date(t.completedAt).toISOString().slice(0, 10);
          if (d >= start && d <= end) tasksDone += 1;
        }
      });
    });
    APP_STATE.habits.forEach((h) => {
      Object.keys(h.log).forEach((d) => { if (d >= start && d <= end) habitCheckins += 1; });
    });
    (APP_STATE.gamification.xpLog || []).forEach((e) => { if (e.date >= start && e.date <= end) xp += e.amount; });

    return {
      start, end, minutes, hours: Math.round((minutes / 60) * 10) / 10,
      sessions, lessons, tasksDone, habitCheckins, xp, dailyMinutes, perSubjectMinutes,
    };
  }

  function deltaLabel(curr, prev) {
    if (prev === 0) return curr > 0 ? "New this week" : "No activity last week either";
    const pct = Math.round(((curr - prev) / prev) * 100);
    if (pct === 0) return "Same as last week";
    return (pct > 0 ? "\u2191 " : "\u2193 ") + Math.abs(pct) + "% vs last week";
  }

  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str == null ? "" : String(str);
    return d.innerHTML;
  }

  function renderBarChart(dailyMinutes) {
    const wrap = document.getElementById("review-chart");
    wrap.innerHTML = "";
    const dates = Object.keys(dailyMinutes).sort();
    const max = Math.max(1, ...dates.map((d) => dailyMinutes[d]));
    dates.forEach((d) => {
      const mins = dailyMinutes[d];
      const pct = Math.round((mins / max) * 100);
      const dayLabel = new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2);
      const isToday = d === todayISO();
      const col = document.createElement("div");
      col.className = "chart-col";
      col.innerHTML = `
        <span class="chart-mins">${mins > 0 ? mins : ""}</span>
        <div class="chart-bar-track"><div class="chart-bar-fill${isToday ? " today" : ""}" style="height:${mins > 0 ? Math.max(6, pct) : 0}%"></div></div>
        <span class="chart-day${isToday ? " today" : ""}">${dayLabel}</span>
      `;
      wrap.appendChild(col);
    });
  }

  function renderSubjectBreakdown(perSubjectMinutes) {
    const wrap = document.getElementById("review-subject-list");
    wrap.innerHTML = "";
    const entries = Object.entries(perSubjectMinutes).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
      wrap.innerHTML = `<p class="muted-line">No focus sessions logged this week yet.</p>`;
      return;
    }
    const max = Math.max(1, ...entries.map(([, m]) => m));
    entries.forEach(([subjectId, mins]) => {
      const s = APP_STATE.subjects[subjectId];
      if (!s) return;
      const row = document.createElement("div");
      row.className = "subject-bar-row";
      const pct = Math.round((mins / max) * 100);
      const hrs = Math.round((mins / 60) * 10) / 10;
      row.innerHTML = `
        <span class="subject-bar-icon" data-accent="${s.accent}">${s.icon}</span>
        <span class="subject-bar-name">${escapeHtml(s.name)}</span>
        <div class="subject-bar-track"><div class="subject-bar-fill" style="width:${pct}%"></div></div>
        <span class="subject-bar-hrs">${hrs}h</span>
      `;
      wrap.appendChild(row);
    });
  }

  function renderHomeSummary() {
    const card = document.getElementById("dash-week-card");
    if (!card) return;
    const cur = computeStats(0);
    document.getElementById("dash-week-hours").textContent = cur.hours;
    document.getElementById("dash-week-sessions").textContent = cur.sessions;
    document.getElementById("dash-week-tasks").textContent = cur.tasksDone;
  }

  function renderFull() {
    const cur = computeStats(0);
    const prev = computeStats(1);

    document.getElementById("review-hours").textContent = cur.hours;
    document.getElementById("review-sessions").textContent = cur.sessions;
    document.getElementById("review-lessons").textContent = cur.lessons;
    document.getElementById("review-tasks").textContent = cur.tasksDone;
    document.getElementById("review-habits").textContent = cur.habitCheckins;
    document.getElementById("review-xp").textContent = cur.xp;

    document.getElementById("review-hours-delta").textContent = deltaLabel(cur.hours, prev.hours);
    document.getElementById("review-sessions-delta").textContent = deltaLabel(cur.sessions, prev.sessions);

    renderBarChart(cur.dailyMinutes);
    renderSubjectBreakdown(cur.perSubjectMinutes);
  }

  function open() {
    renderFull();
    document.getElementById("review-sheet").classList.add("open");
    document.getElementById("review-sheet-backdrop").classList.add("show");
  }
  function close() {
    document.getElementById("review-sheet").classList.remove("open");
    document.getElementById("review-sheet-backdrop").classList.remove("show");
  }

  function mount() {
    document.getElementById("dash-week-see-all").onclick = open;
    document.getElementById("review-sheet-backdrop").onclick = close;
    renderHomeSummary();
  }

  return { mount, open, close, renderHomeSummary };
})();
