const Flashcards = (() => {
  let reviewQueue = [];
  let reviewIndex = 0;
  let revealed = false;
  let editingCardId = null;

  function uid() { return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function blankCard() {
    return {
      id: uid(), front: "", back: "", lessonId: null, createdAt: Date.now(),
      interval: 0, repetitions: 0, easeFactor: 2.5, dueDate: todayISO(), lastReviewed: null,
    };
  }

  function cardsFor(subject) { return subject ? subject.flashcards : []; }

  function dueCards(subject) {
    const today = todayISO();
    return cardsFor(subject).filter((c) => c.dueDate <= today);
  }

  // ---------- SM-2 ----------
  function applySM2(card, quality) {
    if (quality < 3) {
      card.repetitions = 0;
      card.interval = 1;
    } else {
      if (card.repetitions === 0) card.interval = 1;
      else if (card.repetitions === 1) card.interval = 6;
      else card.interval = Math.round(card.interval * card.easeFactor);
      card.repetitions += 1;
    }
    card.easeFactor = Math.max(1.3, card.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
    card.dueDate = addDaysISO(todayISO(), card.interval);
    card.lastReviewed = todayISO();
  }

  // ---------- CRUD ----------
  function addCard({ front, back, lessonId }) {
    const s = currentSubject();
    if (!s) return;
    const card = blankCard();
    card.front = front.trim();
    card.back = back.trim();
    card.lessonId = lessonId || null;
    s.flashcards.push(card);
    persist();
    if (typeof Gamification !== "undefined") Gamification.checkBadges();
  }

  function updateCard(id, patch) {
    const s = currentSubject();
    const c = s && s.flashcards.find((x) => x.id === id);
    if (!c) return;
    Object.assign(c, patch);
    persist();
  }

  function deleteCard(id) {
    const s = currentSubject();
    if (!s) return;
    s.flashcards = s.flashcards.filter((x) => x.id !== id);
    persist();
  }

  function lessonLabel(subject, lessonId) {
    if (!lessonId) return null;
    for (const u of subject.units) {
      const l = u.lessons.find((x) => x.id === lessonId);
      if (l) return `${u.code}: ${l.name}`;
    }
    return null;
  }

  // ---------- study-tab summary ----------
  function renderSummary() {
    const s = currentSubject();
    const dueCountEl = document.getElementById("cards-due-count");
    if (!dueCountEl) return; // view not mounted
    const due = s ? dueCards(s).length : 0;
    const total = s ? s.flashcards.length : 0;
    document.getElementById("cards-due-count").textContent = due;
    document.getElementById("cards-total-count").textContent = total;
    const reviewBtn = document.getElementById("cards-review-btn");
    reviewBtn.disabled = due === 0;
    reviewBtn.textContent = due > 0 ? `Review ${due} Due` : "Nothing Due";
  }

  // ---------- review session ----------
  function startReview() {
    const s = currentSubject();
    if (!s) return;
    reviewQueue = dueCards(s).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    reviewIndex = 0;
    revealed = false;
    if (reviewQueue.length === 0) return;
    document.getElementById("review-overlay").classList.add("open");
    renderReviewCard();
  }

  function closeReview() {
    document.getElementById("review-overlay").classList.remove("open");
    renderSummary();
    if (typeof refreshDashboard === "function") refreshDashboard();
  }

  function renderReviewCard() {
    const s = currentSubject();
    const total = reviewQueue.length;
    const doneEl = document.getElementById("review-progress");
    const frontEl = document.getElementById("review-front");
    const backWrap = document.getElementById("review-back-wrap");
    const backEl = document.getElementById("review-back");
    const showBtn = document.getElementById("review-show-btn");
    const rateRow = document.getElementById("review-rate-row");
    const lessonTag = document.getElementById("review-lesson-tag");
    const complete = document.getElementById("review-complete");
    const cardFace = document.getElementById("review-card-face");

    if (reviewIndex >= total) {
      cardFace.classList.add("hidden");
      showBtn.classList.add("hidden");
      rateRow.classList.add("hidden");
      complete.classList.remove("hidden");
      document.getElementById("review-complete-count").textContent = total;
      return;
    }
    complete.classList.add("hidden");
    cardFace.classList.remove("hidden");
    const c = reviewQueue[reviewIndex];
    doneEl.textContent = `${reviewIndex + 1} / ${total}`;
    frontEl.textContent = c.front;
    backEl.textContent = c.back;
    const label = lessonLabel(s, c.lessonId);
    lessonTag.textContent = label || "";
    lessonTag.classList.toggle("hidden", !label);
    revealed = false;
    backWrap.classList.add("hidden");
    showBtn.classList.remove("hidden");
    rateRow.classList.add("hidden");
  }

  function reveal() {
    revealed = true;
    document.getElementById("review-back-wrap").classList.remove("hidden");
    document.getElementById("review-show-btn").classList.add("hidden");
    document.getElementById("review-rate-row").classList.remove("hidden");
  }

  function rate(quality) {
    const c = reviewQueue[reviewIndex];
    applySM2(c, quality);
    persist();
    if (typeof Gamification !== "undefined") Gamification.onCardReviewed();
    reviewIndex += 1;
    renderReviewCard();
  }

  // ---------- manage sheet ----------
  function renderManageList() {
    const s = currentSubject();
    const list = document.getElementById("cards-manage-list");
    const empty = document.getElementById("cards-manage-empty");
    if (!list) return;
    list.innerHTML = "";
    const cards = s ? s.flashcards : [];
    if (cards.length === 0) {
      empty.classList.remove("hidden");
      list.classList.add("hidden");
      return;
    }
    empty.classList.add("hidden");
    list.classList.remove("hidden");
    cards.forEach((c) => {
      const row = document.createElement("div");
      row.className = "card-manage-row";
      const label = lessonLabel(s, c.lessonId);
      row.innerHTML = `
        <div class="card-manage-text">
          <strong>${escapeHtml(c.front)}</strong>
          <span>${label ? escapeHtml(label) + " \u00b7 " : ""}due ${c.dueDate}</span>
        </div>
        <button type="button" class="icon-btn card-edit-btn">\u270F\uFE0F</button>
      `;
      row.querySelector(".card-edit-btn").onclick = () => openEditModal(c.id);
      list.appendChild(row);
    });
  }

  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str == null ? "" : String(str);
    return d.innerHTML;
  }

  function openManage() {
    renderManageList();
    document.getElementById("cards-manage-sheet").classList.add("open");
    document.getElementById("cards-manage-backdrop").classList.add("show");
  }
  function closeManage() {
    document.getElementById("cards-manage-sheet").classList.remove("open");
    document.getElementById("cards-manage-backdrop").classList.remove("show");
  }

  // ---------- add/edit modal ----------
  function lessonOptions(selectedId) {
    const s = currentSubject();
    const sel = document.getElementById("card-lesson-select");
    sel.innerHTML = '<option value="">General (not linked)</option>';
    if (!s) return;
    s.units.forEach((u) => {
      u.lessons.forEach((l) => {
        const opt = document.createElement("option");
        opt.value = l.id;
        opt.textContent = `${u.code}: ${l.name}`;
        if (l.id === selectedId) opt.selected = true;
        sel.appendChild(opt);
      });
    });
  }

  function openAddModal() {
    editingCardId = null;
    document.getElementById("card-modal-title").textContent = "New Flashcard";
    document.getElementById("card-front-input").value = "";
    document.getElementById("card-back-input").value = "";
    lessonOptions(null);
    document.getElementById("card-modal-delete").classList.add("hidden");
    document.getElementById("card-modal").classList.add("open");
    document.getElementById("card-modal-backdrop").classList.add("show");
  }

  function openEditModal(id) {
    const s = currentSubject();
    const c = s && s.flashcards.find((x) => x.id === id);
    if (!c) return;
    editingCardId = id;
    document.getElementById("card-modal-title").textContent = "Edit Flashcard";
    document.getElementById("card-front-input").value = c.front;
    document.getElementById("card-back-input").value = c.back;
    lessonOptions(c.lessonId);
    document.getElementById("card-modal-delete").classList.remove("hidden");
    document.getElementById("card-modal").classList.add("open");
    document.getElementById("card-modal-backdrop").classList.add("show");
  }

  function closeCardModal() {
    document.getElementById("card-modal").classList.remove("open");
    document.getElementById("card-modal-backdrop").classList.remove("show");
  }

  function saveCardModal() {
    const front = document.getElementById("card-front-input").value.trim();
    const back = document.getElementById("card-back-input").value.trim();
    if (!front || !back) return;
    const lessonId = document.getElementById("card-lesson-select").value || null;
    if (editingCardId) updateCard(editingCardId, { front, back, lessonId });
    else addCard({ front, back, lessonId });
    closeCardModal();
    renderManageList();
    renderSummary();
  }

  function deleteCardModal() {
    if (!editingCardId) return;
    if (confirm("Delete this flashcard? This can't be undone.")) {
      deleteCard(editingCardId);
      closeCardModal();
      renderManageList();
      renderSummary();
    }
  }

  // ---------- mount ----------
  function mount() {
    document.getElementById("cards-review-btn").onclick = startReview;
    document.getElementById("cards-manage-btn").onclick = openManage;
    document.getElementById("cards-manage-backdrop").onclick = closeManage;
    document.getElementById("cards-manage-add").onclick = openAddModal;

    document.getElementById("review-close").onclick = closeReview;
    document.getElementById("review-show-btn").onclick = reveal;
    document.getElementById("review-again").onclick = () => rate(1);
    document.getElementById("review-good").onclick = () => rate(4);
    document.getElementById("review-easy").onclick = () => rate(5);
    document.getElementById("review-complete-close").onclick = closeReview;

    document.getElementById("card-modal-close").onclick = closeCardModal;
    document.getElementById("card-modal-backdrop").onclick = closeCardModal;
    document.getElementById("card-modal-save").onclick = saveCardModal;
    document.getElementById("card-modal-delete").onclick = deleteCardModal;

    renderSummary();
  }

  return { mount, renderSummary, dueCards, cardsFor };
})();
