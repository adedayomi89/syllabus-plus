const Habits = (() => {
  let activeHabitId = null; // habit currently open in the detail sheet
  let editingHabitId = null; // null = creating new habit

  // ---------- streak math ----------
  function computeStreak(habit) {
    const today = todayISO();
    let cursor = habit.log[today] ? today : addDaysISO(today, -1);
    let count = 0;
    while (habit.log[cursor] || habit.frozenDates[cursor]) {
      count++;
      cursor = addDaysISO(cursor, -1);
    }
    return count;
  }

  function canOfferFreeze(habit) {
    const yesterday = addDaysISO(todayISO(), -1);
    const dayBefore = addDaysISO(todayISO(), -2);
    const yesterdayMissed = !habit.log[yesterday] && !habit.frozenDates[yesterday];
    const hadStreakBefore = !!habit.log[dayBefore] || !!habit.frozenDates[dayBefore];
    return yesterdayMissed && hadStreakBefore && habit.freezesAvailable > 0;
  }

  function applyFreeze(habitId) {
    const h = findHabit(habitId);
    if (!h) return;
    const yesterday = addDaysISO(todayISO(), -1);
    h.frozenDates[yesterday] = true;
    h.freezesAvailable = Math.max(0, h.freezesAvailable - 1);
    persist();
    renderAll();
  }

  function maybeAwardFreeze(habit) {
    const streak = computeStreak(habit);
    if (streak > 0 && streak % 7 === 0 && streak > habit.lastFreezeStreakAwarded && habit.freezesAvailable < habit.maxFreezes) {
      habit.freezesAvailable += 1;
      habit.lastFreezeStreakAwarded = streak;
    }
    if (streak > habit.longestStreak) habit.longestStreak = streak;
  }

  // ---------- today toggle ----------
  function toggleToday(habitId) {
    const h = findHabit(habitId);
    if (!h) return;
    const today = todayISO();
    if (h.log[today]) {
      delete h.log[today];
    } else {
      h.log[today] = true;
      if (typeof Gamification !== "undefined") Gamification.onHabitComplete(h.id, today);
    }
    maybeAwardFreeze(h);
    persist();
    renderAll();
    if (typeof refreshDashboard === "function") refreshDashboard();
  }

  // Called from Pomodoro when a focus session completes for a linked subject.
  function autoCompleteForSubject(subjectId) {
    if (!subjectId) return;
    const today = todayISO();
    let changed = false;
    APP_STATE.habits.forEach((h) => {
      if (h.linkedSubjectId === subjectId && !h.log[today]) {
        h.log[today] = true;
        if (typeof Gamification !== "undefined") Gamification.onHabitComplete(h.id, today);
        maybeAwardFreeze(h);
        changed = true;
      }
    });
    if (changed) {
      persist();
      renderAll();
      if (typeof refreshDashboard === "function") refreshDashboard();
    }
  }

  // ---------- heatmap grid ----------
  function buildWeeks(habit, weeks) {
    const today = todayISO();
    const todayDow = new Date(today + "T00:00:00").getDay(); // 0 Sun .. 6 Sat
    const lastDate = addDaysISO(today, 6 - todayDow);
    const firstDate = addDaysISO(lastDate, -(weeks * 7 - 1));
    const createdDay = new Date(habit.createdAt).toISOString().slice(0, 10);

    const cols = [];
    let cursor = firstDate;
    for (let w = 0; w < weeks; w++) {
      const col = [];
      for (let d = 0; d < 7; d++) {
        let state;
        if (cursor > today) state = "future";
        else if (cursor < createdDay) state = "before";
        else if (habit.log[cursor]) state = "done";
        else if (habit.frozenDates[cursor]) state = "frozen";
        else if (cursor === today) state = "pending";
        else state = "missed";
        col.push({ date: cursor, state });
        cursor = addDaysISO(cursor, 1);
      }
      cols.push(col);
    }
    return cols;
  }

  function monthLabels(cols) {
    // place a label on the first week-column that enters a new month
    const labels = cols.map(() => "");
    let lastMonth = null;
    cols.forEach((col, i) => {
      const d = new Date(col[0].date + "T00:00:00");
      const m = d.getMonth();
      if (m !== lastMonth) {
        labels[i] = d.toLocaleDateString(undefined, { month: "short" });
        lastMonth = m;
      }
    });
    return labels;
  }

  function heatmapHtml(habit, weeks, { withMonths } = {}) {
    const cols = buildWeeks(habit, weeks);
    let html = '<div class="heatmap">';
    if (withMonths) {
      const labels = monthLabels(cols);
      html += '<div class="heatmap-months">';
      labels.forEach((l) => { html += `<span>${l}</span>`; });
      html += "</div>";
    }
    html += '<div class="heatmap-grid">';
    cols.forEach((col) => {
      html += '<div class="heatmap-col">';
      col.forEach((cell) => {
        html += `<span class="heatmap-cell hm-${cell.state}" title="${cell.date}"></span>`;
      });
      html += "</div>";
    });
    html += "</div></div>";
    return html;
  }

  // ---------- rendering: hub list ----------
  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str == null ? "" : String(str);
    return d.innerHTML;
  }

  function habitCard(habit) {
    const streak = computeStreak(habit);
    const doneToday = !!habit.log[todayISO()];
    const linked = habit.linkedSubjectId ? APP_STATE.subjects[habit.linkedSubjectId] : null;
    const offerFreeze = canOfferFreeze(habit);

    const card = document.createElement("div");
    card.className = "habit-card";
    card.innerHTML = `
      <div class="habit-card-top">
        <span class="habit-icon-badge" data-accent="${habit.accent}">${habit.icon}</span>
        <div class="habit-info">
          <strong>${escapeHtml(habit.name)}</strong>
          <span class="habit-sub">${streak > 0 ? `\uD83D\uDD25 ${streak} day${streak === 1 ? "" : "s"}` : "No streak yet"}${linked ? ` \u00b7 ${linked.icon} ${escapeHtml(linked.name)}` : ""}</span>
        </div>
        <button type="button" class="habit-check-btn${doneToday ? " done" : ""}" aria-label="Mark today done">
          ${doneToday ? '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M9 16.2l-3.5-3.5L4 14.2 9 19.2 20 8.2l-1.5-1.5z"/></svg>' : ""}
        </button>
      </div>
      ${offerFreeze ? `<div class="habit-freeze-banner">Missed yesterday \u2014 <button type="button" class="freeze-use-btn">Use streak freeze (${habit.freezesAvailable} left)</button></div>` : ""}
      <div class="habit-mini-wrap">${heatmapHtml(habit, 10)}</div>
    `;
    card.querySelector(".habit-check-btn").onclick = (ev) => { ev.stopPropagation(); toggleToday(habit.id); };
    const freezeBtn = card.querySelector(".freeze-use-btn");
    if (freezeBtn) freezeBtn.onclick = (ev) => { ev.stopPropagation(); applyFreeze(habit.id); };
    card.querySelector(".habit-mini-wrap").onclick = () => openDetail(habit.id);
    card.querySelector(".habit-info").onclick = () => openDetail(habit.id);
    return card;
  }

  function renderList() {
    const list = document.getElementById("habits-list");
    const empty = document.getElementById("habits-empty");
    if (!list) return;
    const habits = habitList();
    list.innerHTML = "";
    if (habits.length === 0) {
      empty.classList.remove("hidden");
      list.classList.add("hidden");
      return;
    }
    empty.classList.add("hidden");
    list.classList.remove("hidden");
    habits.forEach((h) => list.appendChild(habitCard(h)));
  }

  function renderSummary() {
    const habits = habitList();
    const today = todayISO();
    const doneCount = habits.filter((h) => h.log[today]).length;
    const best = habits.reduce((max, h) => Math.max(max, computeStreak(h)), 0);
    const doneEl = document.getElementById("habits-summary-done");
    const totalEl = document.getElementById("habits-summary-total");
    const bestEl = document.getElementById("habits-summary-best");
    if (doneEl) doneEl.textContent = doneCount;
    if (totalEl) totalEl.textContent = habits.length;
    if (bestEl) bestEl.textContent = best;
  }

  function renderAll() {
    renderSummary();
    renderList();
  }

  // ---------- detail sheet ----------
  function openDetail(habitId) {
    activeHabitId = habitId;
    const h = findHabit(habitId);
    if (!h) return;
    const streak = computeStreak(h);
    document.getElementById("habit-detail-title").textContent = `${h.icon} ${h.name}`;
    document.getElementById("habit-detail-streak").textContent = streak;
    document.getElementById("habit-detail-longest").textContent = h.longestStreak;
    document.getElementById("habit-detail-freezes").textContent = `${h.freezesAvailable}/${h.maxFreezes}`;
    document.getElementById("habit-detail-heatmap").innerHTML = heatmapHtml(h, 26, { withMonths: true });
    const sheet = document.getElementById("habit-detail-sheet");
    sheet.classList.add("open");
    document.getElementById("habit-detail-backdrop").classList.add("show");
    // scroll heatmap to the right (most recent) edge
    requestAnimationFrame(() => {
      const scroller = sheet.querySelector(".heatmap-grid");
      if (scroller) scroller.scrollLeft = scroller.scrollWidth;
    });
  }

  function closeDetail() {
    document.getElementById("habit-detail-sheet").classList.remove("open");
    document.getElementById("habit-detail-backdrop").classList.remove("show");
    activeHabitId = null;
  }

  // ---------- add / edit modal ----------
  let chosenIcon = HABIT_ICONS[0];
  let chosenAccent = "teal";

  function modalEls() {
    return {
      backdrop: document.getElementById("habit-modal-backdrop"),
      modal: document.getElementById("habit-modal"),
      title: document.getElementById("habit-modal-title"),
      nameInput: document.getElementById("habit-name-input"),
      iconGrid: document.getElementById("habit-icon-grid"),
      accentGrid: document.getElementById("habit-accent-grid"),
      subjectSelect: document.getElementById("habit-subject-select"),
      saveBtn: document.getElementById("habit-modal-save"),
      deleteBtn: document.getElementById("habit-modal-delete"),
    };
  }

  function renderIconGrid() {
    const e = modalEls();
    e.iconGrid.innerHTML = "";
    HABIT_ICONS.forEach((icon) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "icon-choice" + (icon === chosenIcon ? " active" : "");
      btn.textContent = icon;
      btn.onclick = () => { chosenIcon = icon; renderIconGrid(); };
      e.iconGrid.appendChild(btn);
    });
  }

  function renderAccentGrid() {
    const e = modalEls();
    e.accentGrid.innerHTML = "";
    Object.entries(ACCENTS).forEach(([key, val]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch" + (key === chosenAccent ? " active" : "");
      btn.style.setProperty("--sw-color", val.hex);
      btn.title = val.name;
      btn.onclick = () => { chosenAccent = key; renderAccentGrid(); };
      e.accentGrid.appendChild(btn);
    });
  }

  function renderSubjectSelect(selectedId) {
    const e = modalEls();
    e.subjectSelect.innerHTML = '<option value="">No linked subject</option>';
    subjectList().forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.textContent = `${s.icon} ${s.name}`;
      if (s.id === selectedId) opt.selected = true;
      e.subjectSelect.appendChild(opt);
    });
  }

  function openAddModal() {
    editingHabitId = null;
    chosenIcon = HABIT_ICONS[Math.floor(Math.random() * HABIT_ICONS.length)];
    chosenAccent = Object.keys(ACCENTS)[Math.floor(Math.random() * Object.keys(ACCENTS).length)];
    const e = modalEls();
    e.title.textContent = "New Habit";
    e.nameInput.value = "";
    e.deleteBtn.classList.add("hidden");
    renderIconGrid();
    renderAccentGrid();
    renderSubjectSelect(null);
    e.modal.classList.add("open");
    e.backdrop.classList.add("show");
    setTimeout(() => e.nameInput.focus(), 150);
  }

  function openEditModal(habitId) {
    const h = findHabit(habitId);
    if (!h) return;
    editingHabitId = habitId;
    chosenIcon = h.icon;
    chosenAccent = h.accent;
    const e = modalEls();
    e.title.textContent = "Edit Habit";
    e.nameInput.value = h.name;
    e.deleteBtn.classList.remove("hidden");
    renderIconGrid();
    renderAccentGrid();
    renderSubjectSelect(h.linkedSubjectId);
    e.modal.classList.add("open");
    e.backdrop.classList.add("show");
  }

  function closeModal() {
    const e = modalEls();
    e.modal.classList.remove("open");
    e.backdrop.classList.remove("show");
  }

  function saveModal() {
    const e = modalEls();
    const name = e.nameInput.value.trim();
    if (!name) { e.nameInput.focus(); return; }
    const linkedSubjectId = e.subjectSelect.value || null;
    if (editingHabitId) {
      updateHabit(editingHabitId, { name, icon: chosenIcon, accent: chosenAccent, linkedSubjectId });
    } else {
      createHabit({ name, icon: chosenIcon, accent: chosenAccent, linkedSubjectId });
      if (typeof Gamification !== "undefined") Gamification.checkBadges();
    }
    closeModal();
    renderAll();
  }

  function deleteFromModal() {
    if (!editingHabitId) return;
    if (confirm("Delete this habit and its history? This can't be undone.")) {
      deleteHabit(editingHabitId);
      closeModal();
      closeDetail();
      renderAll();
    }
  }

  // ---------- mount ----------
  function mount() {
    document.getElementById("habit-add-btn").onclick = openAddModal;
    document.getElementById("habits-empty-add").onclick = openAddModal;
    document.getElementById("habit-modal-close").onclick = closeModal;
    document.getElementById("habit-modal-backdrop").onclick = closeModal;
    document.getElementById("habit-modal-save").onclick = saveModal;
    document.getElementById("habit-modal-delete").onclick = deleteFromModal;

    document.getElementById("habit-detail-backdrop").onclick = closeDetail;
    document.getElementById("habit-detail-edit").onclick = () => { const id = activeHabitId; closeDetail(); openEditModal(id); };
    document.getElementById("habit-detail-delete").onclick = () => {
      if (!activeHabitId) return;
      if (confirm("Delete this habit and its history? This can't be undone.")) {
        deleteHabit(activeHabitId);
        closeDetail();
        renderAll();
      }
    };

    renderAll();
  }

  return { mount, renderAll, autoCompleteForSubject };
})();
