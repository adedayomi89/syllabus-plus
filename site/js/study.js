const Study = (() => {
  let editingUnitId = null;
  let editingKind = null; // "calc" | "concept"

  function lessonHoursCompleted(subject) {
    const s = subject || currentSubject();
    let done = 0, total = 0;
    if (!s) return { done, total };
    s.units.forEach((u) => u.lessons.forEach((l) => {
      total += l.hours;
      if (s.study.completedLessons[l.id]) done += l.hours;
    }));
    return { done, total };
  }

  function unitProgress(subject, unit) {
    const total = unit.lessons.reduce((sum, l) => sum + l.hours, 0);
    const done = unit.lessons.reduce((sum, l) => sum + (subject.study.completedLessons[l.id] ? l.hours : 0), 0);
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  function toggleLesson(id) {
    const s = currentSubject();
    if (!s) return;
    if (s.study.completedLessons[id]) {
      delete s.study.completedLessons[id];
    } else {
      s.study.completedLessons[id] = new Date().toISOString();
      if (typeof Gamification !== "undefined") Gamification.onLessonComplete(s.id, id);
    }
    persist();
    renderUnits();
    if (typeof refreshDashboard === "function") refreshDashboard();
  }

  function lessonRow(lesson) {
    const s = currentSubject();
    const row = document.createElement("label");
    row.className = "lesson-row";
    const checked = !!s.study.completedLessons[lesson.id];
    row.innerHTML = `
      <input type="checkbox" ${checked ? "checked" : ""} />
      <span class="lesson-name">${escapeHtml(lesson.name)}</span>
      <span class="lesson-hours">${lesson.hours}h</span>
      <span class="focus-pill focus-${lesson.focus}">${FOCUS_LABEL[lesson.focus] || "Balanced"}</span>
    `;
    row.querySelector("input").addEventListener("change", () => toggleLesson(lesson.id));
    return row;
  }

  function tipsBlock(subject, unit) {
    const learner = subject.learnerType;
    const wrap = document.createElement("div");
    wrap.className = "tips-grid";

    const calcTips = (unit.calcTips && unit.calcTips.length) ? unit.calcTips : DEFAULT_TIPS.calc;
    const conceptTips = (unit.conceptTips && unit.conceptTips.length) ? unit.conceptTips : DEFAULT_TIPS.concept;

    const calcBox = document.createElement("div");
    calcBox.className = "tips-box tips-calc" + (learner === "calc" ? " highlighted" : "");
    calcBox.innerHTML = `
      <div class="tips-box-head">
        <h4>\uD83E\uDDEE If you're strong with calculations</h4>
        <button type="button" class="tips-edit-btn" data-unit="${unit.id}" data-kind="calc">Edit</button>
      </div>
    `;
    const cUl = document.createElement("ul");
    calcTips.forEach((t) => { const li = document.createElement("li"); li.textContent = t; cUl.appendChild(li); });
    calcBox.appendChild(cUl);

    const conceptBox = document.createElement("div");
    conceptBox.className = "tips-box tips-concept" + (learner === "concept" ? " highlighted" : "");
    conceptBox.innerHTML = `
      <div class="tips-box-head">
        <h4>\uD83D\uDCA1 If you prefer concepts & ideas</h4>
        <button type="button" class="tips-edit-btn" data-unit="${unit.id}" data-kind="concept">Edit</button>
      </div>
    `;
    const pUl = document.createElement("ul");
    conceptTips.forEach((t) => { const li = document.createElement("li"); li.textContent = t; pUl.appendChild(li); });
    conceptBox.appendChild(pUl);

    calcBox.querySelector(".tips-edit-btn").onclick = (ev) => { ev.stopPropagation(); openTipsEditor(unit.id, "calc"); };
    conceptBox.querySelector(".tips-edit-btn").onclick = (ev) => { ev.stopPropagation(); openTipsEditor(unit.id, "concept"); };

    wrap.append(calcBox, conceptBox);
    return wrap;
  }

  function chevronSvg() {
    return `<svg class="unit-chevron" viewBox="0 0 24 24" fill="none"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function unitCard(subject, unit) {
    const prog = unitProgress(subject, unit);
    const card = document.createElement("section");
    card.className = "unit-card";
    card.dataset.unitId = unit.id;
    const header = document.createElement("button");
    header.className = "unit-header";
    header.innerHTML = `
      <div class="unit-header-text">
        <span class="unit-code">${escapeHtml(unit.code)}</span>
        <h3>${escapeHtml(unit.title)}</h3>
        <p class="unit-overview">${escapeHtml(unit.overview || "")}</p>
      </div>
      <div class="unit-header-right">
        <div class="unit-progress-ring" style="--pct:${prog.pct}">
          <span>${prog.pct}%</span>
        </div>
        ${chevronSvg()}
      </div>
    `;
    const body = document.createElement("div");
    body.className = "unit-body";
    const lessonsWrap = document.createElement("div");
    lessonsWrap.className = "lessons-wrap";
    unit.lessons.forEach((l) => lessonsWrap.appendChild(lessonRow(l)));
    const progressLine = document.createElement("p");
    progressLine.className = "unit-progress-line";
    progressLine.textContent = `${prog.done} / ${prog.total} hours read`;
    body.append(progressLine, lessonsWrap, tipsBlock(subject, unit));

    header.addEventListener("click", () => card.classList.toggle("open"));
    card.append(header, body);
    return card;
  }

  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str == null ? "" : String(str);
    return d.innerHTML;
  }

  function renderUnits() {
    const container = document.getElementById("units-container");
    if (!container) return;
    const subject = currentSubject();
    container.innerHTML = "";
    if (!subject || subject.units.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>No units yet for this subject.</p></div>`;
      const bar = document.getElementById("study-overall-bar");
      const label = document.getElementById("study-overall-label");
      if (bar) bar.style.width = "0%";
      if (label) label.textContent = "0 / 0 hours";
      return;
    }
    subject.units.forEach((u) => container.appendChild(unitCard(subject, u)));
    const { done, total } = lessonHoursCompleted(subject);
    const bar = document.getElementById("study-overall-bar");
    const label = document.getElementById("study-overall-label");
    if (bar) bar.style.width = total ? `${Math.round((done / total) * 100)}%` : "0%";
    if (label) label.textContent = `${done} / ${total} hours \u00b7 ${total ? Math.round((done / total) * 100) : 0}% through the course`;
  }

  function setLearnerType(type) {
    const s = currentSubject();
    if (!s) return;
    s.learnerType = s.learnerType === type ? null : type;
    persist();
    renderUnits();
    renderSelfCheck();
  }

  function renderSelfCheck() {
    const s = currentSubject();
    document.querySelectorAll(".learner-btn").forEach((btn) => {
      btn.classList.toggle("active", s && btn.dataset.type === s.learnerType);
    });
  }

  // ---------- tips editor ----------
  function openTipsEditor(unitId, kind) {
    const s = currentSubject();
    const unit = s.units.find((u) => u.id === unitId);
    if (!unit) return;
    editingUnitId = unitId;
    editingKind = kind;
    const current = kind === "calc"
      ? (unit.calcTips && unit.calcTips.length ? unit.calcTips : DEFAULT_TIPS.calc)
      : (unit.conceptTips && unit.conceptTips.length ? unit.conceptTips : DEFAULT_TIPS.concept);

    document.getElementById("tips-modal-title").textContent =
      (kind === "calc" ? "\uD83E\uDDEE Calculation tips \u2014 " : "\uD83D\uDCA1 Concept tips \u2014 ") + unit.title;
    document.getElementById("tips-modal-textarea").value = current.join("\n");
    document.getElementById("tips-modal").classList.add("open");
    document.getElementById("tips-modal-backdrop").classList.add("show");
  }

  function closeTipsEditor() {
    document.getElementById("tips-modal").classList.remove("open");
    document.getElementById("tips-modal-backdrop").classList.remove("show");
    editingUnitId = null;
    editingKind = null;
  }

  function saveTipsEditor() {
    const s = currentSubject();
    const unit = s.units.find((u) => u.id === editingUnitId);
    if (!unit) { closeTipsEditor(); return; }
    const lines = document.getElementById("tips-modal-textarea").value
      .split("\n").map((l) => l.trim()).filter(Boolean);
    if (editingKind === "calc") unit.calcTips = lines;
    else unit.conceptTips = lines;
    persist();
    closeTipsEditor();
    renderUnits();
  }

  function resetTipsEditor() {
    const kind = editingKind;
    document.getElementById("tips-modal-textarea").value = (kind === "calc" ? DEFAULT_TIPS.calc : DEFAULT_TIPS.concept).join("\n");
  }

  function mountTipsEditor() {
    document.getElementById("tips-modal-close").onclick = closeTipsEditor;
    document.getElementById("tips-modal-backdrop").onclick = closeTipsEditor;
    document.getElementById("tips-modal-save").onclick = saveTipsEditor;
    document.getElementById("tips-modal-reset").onclick = resetTipsEditor;
  }

  // Opens (and scrolls to) a specific unit card — used by Sage's "found this in
  // your syllabus" deep-links so a tapped answer lands the student right on
  // the relevant unit instead of just naming it.
  function openUnit(unitId) {
    renderUnits();
    requestAnimationFrame(() => {
      const card = document.querySelector(`.unit-card[data-unit-id="${unitId}"]`);
      if (!card) return;
      card.classList.add("open");
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function mount() {
    document.querySelectorAll(".learner-btn").forEach((btn) => {
      btn.onclick = () => setLearnerType(btn.dataset.type);
    });
    mountTipsEditor();
    renderSelfCheck();
    renderUnits();
    const first = document.querySelector(".unit-card");
    if (first) first.classList.add("open");
  }

  return { mount, renderUnits, renderSelfCheck, lessonHoursCompleted, openUnit };
})();
