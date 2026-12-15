const QUADRANTS = {
  q1: { title: "Do Now", subtitle: "Urgent & Important", tone: "danger" },
  q2: { title: "Plan & Schedule", subtitle: "Important, Not Urgent", tone: "teal" },
  q3: { title: "Quick Tasks", subtitle: "Urgent, Not Important", tone: "amber" },
  q4: { title: "Later / Drop", subtitle: "Not Urgent, Not Important", tone: "muted" },
};

const Matrix = (() => {
  let activeAddQuadrant = null;
  let activeSheetTaskId = null;

  function subj() { return currentSubject(); }

  function uid() {
    return "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function tasksFor(qKey) {
    return subj().tasks.filter((t) => t.quadrant === qKey).sort((a, b) => a.createdAt - b.createdAt);
  }

  function addTask(text, quadrant) {
    const trimmed = text.trim();
    if (!trimmed) return;
    subj().tasks.push({ id: uid(), text: trimmed, quadrant, done: false, createdAt: Date.now() });
    persist();
    renderBoard();
    if (typeof refreshDashboard === "function") refreshDashboard();
  }

  function toggleDone(id) {
    const t = subj().tasks.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    if (t.done) {
      t.completedAt = Date.now();
      if (typeof Gamification !== "undefined") Gamification.onTaskComplete(t.id);
    }
    persist();
    renderBoard();
    if (typeof refreshDashboard === "function") refreshDashboard();
  }

  function moveTask(id, quadrant) {
    const t = subj().tasks.find((x) => x.id === id);
    if (!t) return;
    t.quadrant = quadrant;
    persist();
    renderBoard();
  }

  function deleteTask(id) {
    const s = subj();
    s.tasks = s.tasks.filter((x) => x.id !== id);
    persist();
    renderBoard();
    if (typeof refreshDashboard === "function") refreshDashboard();
  }

  function taskCard(t) {
    const card = document.createElement("div");
    card.className = "task-card" + (t.done ? " done" : "");
    card.draggable = true;
    card.dataset.id = t.id;

    const check = document.createElement("button");
    check.className = "task-check";
    check.setAttribute("aria-label", t.done ? "Mark as not done" : "Mark as done");
    check.innerHTML = t.done
      ? '<svg viewBox="0 0 24 24" width="15" height="15"><path fill="currentColor" d="M9 16.2l-3.5-3.5L4 14.2 9 19.2 20 8.2l-1.5-1.5z"/></svg>'
      : "";
    check.onclick = () => toggleDone(t.id);

    const label = document.createElement("span");
    label.className = "task-text";
    label.textContent = t.text;

    const more = document.createElement("button");
    more.className = "task-more";
    more.setAttribute("aria-label", "Task options");
    more.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="5" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="19" r="1.8" fill="currentColor"/></svg>';
    more.onclick = () => openTaskSheet(t.id);

    card.append(check, label, more);

    card.addEventListener("dragstart", (ev) => {
      ev.dataTransfer.setData("text/plain", t.id);
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => card.classList.remove("dragging"));
    return card;
  }

  function renderBoard() {
    if (!subj()) return;
    Object.keys(QUADRANTS).forEach((qKey) => {
      const list = document.getElementById("quad-list-" + qKey);
      const countEl = document.getElementById("quad-count-" + qKey);
      if (!list) return;
      list.innerHTML = "";
      const tasks = tasksFor(qKey);
      countEl.textContent = tasks.length;
      if (tasks.length === 0) {
        const empty = document.createElement("p");
        empty.className = "quad-empty";
        empty.textContent = "No tasks here yet.";
        list.appendChild(empty);
      } else {
        tasks.forEach((t) => list.appendChild(taskCard(t)));
      }
    });
  }

  function openAddModal(quadrant) {
    activeAddQuadrant = quadrant;
    const modal = document.getElementById("task-modal");
    document.getElementById("task-modal-title").textContent = "Add to \u201C" + QUADRANTS[quadrant].title + "\u201D";
    document.getElementById("task-input").value = "";
    modal.classList.add("open");
    document.getElementById("task-modal-backdrop").classList.add("show");
    document.getElementById("task-input").focus();
  }

  function closeAddModal() {
    document.getElementById("task-modal").classList.remove("open");
    document.getElementById("task-modal-backdrop").classList.remove("show");
    activeAddQuadrant = null;
  }

  function openTaskSheet(id) {
    activeSheetTaskId = id;
    const t = subj().tasks.find((x) => x.id === id);
    if (!t) return;
    const sheet = document.getElementById("task-sheet");
    document.getElementById("task-sheet-title").textContent = t.text;
    const moveWrap = document.getElementById("task-sheet-moves");
    moveWrap.innerHTML = "";
    Object.keys(QUADRANTS).forEach((qKey) => {
      if (qKey === t.quadrant) return;
      const btn = document.createElement("button");
      btn.className = "sheet-btn";
      btn.textContent = "Move to " + QUADRANTS[qKey].title;
      btn.onclick = () => { moveTask(id, qKey); closeTaskSheet(); };
      moveWrap.appendChild(btn);
    });
    sheet.classList.add("open");
    document.getElementById("task-sheet-backdrop").classList.add("show");
  }

  function closeTaskSheet() {
    document.getElementById("task-sheet").classList.remove("open");
    document.getElementById("task-sheet-backdrop").classList.remove("show");
    activeSheetTaskId = null;
  }

  function mount() {
    document.querySelectorAll(".quad-add").forEach((btn) => {
      btn.onclick = () => openAddModal(btn.dataset.quad);
    });
    document.querySelectorAll(".quad-list").forEach((list) => {
      list.addEventListener("dragover", (ev) => ev.preventDefault());
      list.addEventListener("drop", (ev) => {
        ev.preventDefault();
        const id = ev.dataTransfer.getData("text/plain");
        moveTask(id, list.dataset.quad);
      });
    });
    document.getElementById("task-modal-close").onclick = closeAddModal;
    document.getElementById("task-modal-backdrop").onclick = closeAddModal;
    document.getElementById("task-form").onsubmit = (ev) => {
      ev.preventDefault();
      addTask(document.getElementById("task-input").value, activeAddQuadrant);
      closeAddModal();
    };
    document.getElementById("task-sheet-backdrop").onclick = closeTaskSheet;
    document.getElementById("task-sheet-delete").onclick = () => {
      if (activeSheetTaskId) deleteTask(activeSheetTaskId);
      closeTaskSheet();
    };
    document.getElementById("task-sheet-done").onclick = () => {
      if (activeSheetTaskId) toggleDone(activeSheetTaskId);
      closeTaskSheet();
    };
    renderBoard();
  }

  return { mount, renderBoard };
})();
