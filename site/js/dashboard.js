function greetingForNow() {
  const h = new Date().getHours();
  const base = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const name = APP_STATE.profile.name;
  return name ? `${base}, ${name}` : base;
}

function nextUncompletedLesson(subject) {
  for (const u of subject.units) {
    for (const l of u.lessons) {
      if (!subject.study.completedLessons[l.id]) return { unit: u, lesson: l };
    }
  }
  return null;
}

function refreshDashboard() {
  const greet = document.getElementById("dash-greeting");
  if (!greet) return; // view not mounted
  const subject = currentSubject();

  greet.textContent = greetingForNow();
  document.getElementById("dash-streak").textContent = APP_STATE.streak.count;

  const chip = document.getElementById("dash-subject-chip");
  if (chip) {
    chip.innerHTML = subject
      ? `<span class="chip-icon">${subject.icon}</span><span>${subject.name}</span><span class="chip-caret">\u203A</span>`
      : `<span>Choose a subject</span><span class="chip-caret">\u203A</span>`;
  }

  renderHabitsPreview();
  if (typeof WeeklyReview !== "undefined") WeeklyReview.renderHomeSummary();

  if (!subject) {
    document.getElementById("dash-empty")?.classList.remove("hidden");
    document.getElementById("dash-content")?.classList.add("hidden");
    return;
  }
  document.getElementById("dash-empty")?.classList.add("hidden");
  document.getElementById("dash-content")?.classList.remove("hidden");

  const { done, total } = Study.lessonHoursCompleted(subject);
  document.getElementById("dash-hours-done").textContent = done;
  document.getElementById("dash-hours-total").textContent = total;
  document.getElementById("dash-course-bar").style.width = total ? `${Math.round((done / total) * 100)}%` : "0%";

  document.getElementById("dash-pomo-today").textContent = subject.pomodoro.sessionsToday;
  document.getElementById("dash-pomo-total").textContent = subject.pomodoro.totalSessions;

  const doNowCount = subject.tasks.filter((t) => t.quadrant === "q1" && !t.done).length;
  const openCount = subject.tasks.filter((t) => !t.done).length;
  document.getElementById("dash-do-now").textContent = doNowCount;
  document.getElementById("dash-tasks-open").textContent = openCount;

  const nextEl = document.getElementById("dash-next-lesson");
  const next = nextUncompletedLesson(subject);
  if (next) {
    nextEl.innerHTML = `<strong>${next.unit.code}:</strong> ${next.lesson.name} <span class="lesson-hours">${next.lesson.hours}h</span>`;
  } else if (subject.units.length === 0) {
    nextEl.innerHTML = `No units yet \u2014 add some from the Study tab.`;
  } else {
    nextEl.innerHTML = "You've been through every lesson \u2014 nice work. Time to review for the final. \uD83C\uDF89";
  }
}

function renderHabitsPreview() {
  const row = document.getElementById("dash-habits-row");
  if (!row) return;
  const habits = typeof habitList === "function" ? habitList() : [];
  if (habits.length === 0) {
    row.innerHTML = `<button class="habits-preview-cta" id="dash-habits-cta">Start your first habit \u2192</button>`;
    document.getElementById("dash-habits-cta").onclick = () => { Router.go("habits"); };
    return;
  }
  const today = todayISO();
  row.innerHTML = "";
  habits.slice(0, 8).forEach((h) => {
    const dot = document.createElement("button");
    dot.className = "habit-dot" + (h.log[today] ? " done" : "");
    dot.setAttribute("data-accent", h.accent);
    dot.title = h.name;
    dot.textContent = h.icon;
    dot.onclick = () => { Router.go("habits"); };
    row.appendChild(dot);
  });
}

function mountDashboard() {
  document.getElementById("dash-go-study").onclick = () => Router.go("study");
  document.getElementById("dash-go-focus").onclick = () => Router.go("focus");
  document.getElementById("dash-go-tasks").onclick = () => Router.go("tasks");
  document.getElementById("dash-subject-chip").onclick = () => SubjectSwitcher.open();
  document.getElementById("dash-habits-see-all").onclick = () => Router.go("habits");
  document.getElementById("dash-add-subject-empty")?.addEventListener("click", () => SubjectWizard.open());
  refreshDashboard();
}
