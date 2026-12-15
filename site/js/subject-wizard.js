const SubjectWizard = (() => {
  let step = "upload"; // upload | details | review
  let metaGuess = { code: "", titleGuess: "" };
  let draftUnits = []; // [{id, title, lessons:[{id,name,hours,focus}]}]
  let chosenIcon = SUBJECT_ICONS[0];
  let chosenAccent = "teal";

  function uid() { return "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function els() {
    return {
      overlay: document.getElementById("wizard-overlay"),
      steps: {
        upload: document.getElementById("wiz-step-upload"),
        details: document.getElementById("wiz-step-details"),
        review: document.getElementById("wiz-step-review"),
      },
      dots: document.querySelectorAll(".wiz-dot"),
      backBtn: document.getElementById("wiz-back"),
      closeBtn: document.getElementById("wiz-close"),
      fileInput: document.getElementById("wiz-file-input"),
      dropZone: document.getElementById("wiz-drop-zone"),
      uploadStatus: document.getElementById("wiz-upload-status"),
      skipLink: document.getElementById("wiz-skip"),
      nameInput: document.getElementById("wiz-name"),
      codeInput: document.getElementById("wiz-code"),
      iconGrid: document.getElementById("wiz-icon-grid"),
      accentGrid: document.getElementById("wiz-accent-grid"),
      detailsNext: document.getElementById("wiz-details-next"),
      reviewList: document.getElementById("wiz-review-list"),
      addUnitBtn: document.getElementById("wiz-add-unit"),
      createBtn: document.getElementById("wiz-create"),
      reviewHint: document.getElementById("wiz-review-hint"),
    };
  }

  // ---------- step visibility ----------
  function showStep(name) {
    step = name;
    const e = els();
    Object.entries(e.steps).forEach(([key, el]) => el.classList.toggle("active", key === name));
    const order = ["upload", "details", "review"];
    e.dots.forEach((dot, i) => dot.classList.toggle("active", i <= order.indexOf(name)));
    e.backBtn.style.visibility = name === "upload" ? "hidden" : "visible";
    if (name === "review") renderReview();
  }

  function back() {
    if (step === "details") showStep("upload");
    else if (step === "review") showStep("details");
  }

  // ---------- upload step ----------
  async function handleFile(file) {
    const e = els();
    if (!file || file.type !== "application/pdf") {
      e.uploadStatus.textContent = "Please choose a PDF file.";
      e.uploadStatus.className = "wiz-status error";
      return;
    }
    e.uploadStatus.textContent = "Reading your course outline\u2026";
    e.uploadStatus.className = "wiz-status loading";
    try {
      const result = await OutlineParser.parseFile(file);
      metaGuess = { code: result.code, titleGuess: result.titleGuess };
      if (result.units.length > 0) {
        draftUnits = result.units.map((u) => ({
          id: uid(),
          title: u.title,
          overview: u.overview || "",
          lessons: u.lessons.map((l) => ({ id: uid(), ...l })),
        }));
        e.uploadStatus.textContent = `Found ${draftUnits.length} unit${draftUnits.length === 1 ? "" : "s"} \u2014 review and tweak them on the next screens.`;
        e.uploadStatus.className = "wiz-status success";
      } else {
        draftUnits = [blankUnit()];
        e.uploadStatus.textContent = "We read the file but couldn't confidently detect units \u2014 no problem, you can build them on the next screen.";
        e.uploadStatus.className = "wiz-status success";
      }
      prefillDetails();
      setTimeout(() => showStep("details"), 700);
    } catch (err) {
      console.warn("PDF parse failed", err);
      e.uploadStatus.textContent = "Couldn't read that PDF automatically. You can try another file, or build the subject manually.";
      e.uploadStatus.className = "wiz-status error";
    }
  }

  function blankUnit() {
    return { id: uid(), title: "New Unit", overview: "", lessons: [{ id: uid(), name: "Lesson 1", hours: 4, focus: "balanced" }] };
  }

  function skipUpload() {
    metaGuess = { code: "", titleGuess: "" };
    draftUnits = [blankUnit()];
    prefillDetails();
    showStep("details");
  }

  function prefillDetails() {
    const e = els();
    e.nameInput.value = metaGuess.titleGuess || "";
    e.codeInput.value = metaGuess.code || "";
  }

  // ---------- details step ----------
  function renderIconGrid() {
    const e = els();
    e.iconGrid.innerHTML = "";
    SUBJECT_ICONS.forEach((icon) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "icon-choice" + (icon === chosenIcon ? " active" : "");
      btn.textContent = icon;
      btn.onclick = () => { chosenIcon = icon; renderIconGrid(); };
      e.iconGrid.appendChild(btn);
    });
  }

  function renderAccentGrid() {
    const e = els();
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

  // ---------- review step ----------
  function syncDraftFromDOM() {
    const cards = document.querySelectorAll(".wiz-unit-card");
    cards.forEach((card, uIdx) => {
      if (!draftUnits[uIdx]) return;
      const titleInput = card.querySelector(".wiz-unit-title");
      if (titleInput) draftUnits[uIdx].title = titleInput.value;
      const overviewInput = card.querySelector(".wiz-unit-overview");
      if (overviewInput) draftUnits[uIdx].overview = overviewInput.value;
      const lessonRows = card.querySelectorAll(".wiz-lesson-row");
      lessonRows.forEach((row, lIdx) => {
        if (!draftUnits[uIdx].lessons[lIdx]) return;
        draftUnits[uIdx].lessons[lIdx].name = row.querySelector(".wiz-lesson-name").value;
        draftUnits[uIdx].lessons[lIdx].hours = parseFloat(row.querySelector(".wiz-lesson-hours").value) || 1;
        draftUnits[uIdx].lessons[lIdx].focus = row.querySelector(".wiz-lesson-focus").value;
      });
    });
  }

  function addUnit() { syncDraftFromDOM(); draftUnits.push(blankUnit()); renderReview(); }
  function removeUnit(idx) { syncDraftFromDOM(); draftUnits.splice(idx, 1); renderReview(); }
  function addLesson(uIdx) {
    syncDraftFromDOM();
    draftUnits[uIdx].lessons.push({ id: uid(), name: `Lesson ${draftUnits[uIdx].lessons.length + 1}`, hours: 2, focus: "balanced" });
    renderReview();
  }
  function removeLesson(uIdx, lIdx) {
    syncDraftFromDOM();
    draftUnits[uIdx].lessons.splice(lIdx, 1);
    renderReview();
  }

  function unitTotalHours(u) { return u.lessons.reduce((s, l) => s + (Number(l.hours) || 0), 0); }

  function renderReview() {
    const e = els();
    e.reviewList.innerHTML = "";
    if (draftUnits.length === 0) draftUnits.push(blankUnit());

    draftUnits.forEach((unit, uIdx) => {
      const card = document.createElement("div");
      card.className = "wiz-unit-card";

      const head = document.createElement("div");
      head.className = "wiz-unit-head";
      const titleInput = document.createElement("input");
      titleInput.className = "wiz-unit-title";
      titleInput.value = unit.title;
      titleInput.placeholder = "Unit title";
      const totalBadge = document.createElement("span");
      totalBadge.className = "wiz-unit-total";
      totalBadge.textContent = `${unitTotalHours(unit)}h`;
      const delUnitBtn = document.createElement("button");
      delUnitBtn.type = "button";
      delUnitBtn.className = "icon-btn";
      delUnitBtn.textContent = "\u2715";
      delUnitBtn.title = "Remove unit";
      delUnitBtn.onclick = () => removeUnit(uIdx);
      head.append(titleInput, totalBadge, delUnitBtn);

      const overviewInput = document.createElement("textarea");
      overviewInput.className = "wiz-unit-overview";
      overviewInput.rows = 2;
      overviewInput.placeholder = "Short description of this unit (optional)";
      overviewInput.value = unit.overview || "";

      const lessonsWrap = document.createElement("div");
      lessonsWrap.className = "wiz-lessons";
      unit.lessons.forEach((lesson, lIdx) => {
        const row = document.createElement("div");
        row.className = "wiz-lesson-row";
        row.innerHTML = `
          <input class="wiz-lesson-name" value="${escapeAttr(lesson.name)}" placeholder="Lesson name" />
          <input class="wiz-lesson-hours" type="number" min="1" max="40" value="${lesson.hours}" />
          <select class="wiz-lesson-focus">
            <option value="balanced">Balanced</option>
            <option value="calc">Calc-heavy</option>
            <option value="concept">Concept-heavy</option>
          </select>
          <button type="button" class="icon-btn wiz-lesson-del" title="Remove lesson">\u2715</button>
        `;
        row.querySelector(".wiz-lesson-focus").value = lesson.focus;
        row.querySelector(".wiz-lesson-del").onclick = () => removeLesson(uIdx, lIdx);
        lessonsWrap.appendChild(row);
      });

      const addLessonBtn = document.createElement("button");
      addLessonBtn.type = "button";
      addLessonBtn.className = "wiz-add-lesson";
      addLessonBtn.textContent = "+ Add lesson";
      addLessonBtn.onclick = () => addLesson(uIdx);

      card.append(head, overviewInput, lessonsWrap, addLessonBtn);
      e.reviewList.appendChild(card);
    });
  }

  function escapeAttr(str) {
    return String(str == null ? "" : str).replace(/"/g, "&quot;");
  }

  // ---------- finalize ----------
  function createSubjectFromDraft() {
    syncDraftFromDOM();
    const e = els();
    const name = e.nameInput.value.trim();
    if (!name) { showStep("details"); e.nameInput.focus(); return; }
    if (draftUnits.length === 0 || draftUnits.every((u) => u.lessons.length === 0)) {
      alert("Add at least one unit with one lesson before creating the subject.");
      return;
    }

    const units = draftUnits.map((u, i) => {
      const lessons = u.lessons.map((l, j) => ({
        id: `u${i + 1}l${j + 1}`,
        name: (l.name || `Lesson ${j + 1}`).trim(),
        hours: Math.max(1, Number(l.hours) || 1),
        focus: ["calc", "concept", "balanced"].includes(l.focus) ? l.focus : "balanced",
      }));
      return {
        id: `u${i + 1}`,
        code: `Unit ${i + 1}`,
        title: (u.title || `Unit ${i + 1}`).trim(),
        hours: lessons.reduce((s, l) => s + l.hours, 0),
        overview: (u.overview || "").trim(),
        lessons,
        calcTips: [],
        conceptTips: [],
      };
    });

    createSubject({
      name,
      code: e.codeInput.value.trim(),
      icon: chosenIcon,
      accent: chosenAccent,
      units,
    });
    if (typeof Gamification !== "undefined") Gamification.checkBadges();

    close();
    Router.resyncActiveSubject();
    Router.go("home");
  }

  // ---------- open / close ----------
  function reset() {
    step = "upload";
    metaGuess = { code: "", titleGuess: "" };
    draftUnits = [];
    chosenIcon = SUBJECT_ICONS[Math.floor(Math.random() * SUBJECT_ICONS.length)];
    chosenAccent = Object.keys(ACCENTS)[Math.floor(Math.random() * Object.keys(ACCENTS).length)];
    const e = els();
    e.fileInput.value = "";
    e.uploadStatus.textContent = "";
    e.uploadStatus.className = "wiz-status";
    e.nameInput.value = "";
    e.codeInput.value = "";
    renderIconGrid();
    renderAccentGrid();
  }

  function open() {
    reset();
    showStep("upload");
    document.getElementById("wizard-overlay").classList.add("open");
  }

  function close() {
    document.getElementById("wizard-overlay").classList.remove("open");
  }

  function mount() {
    const e = els();
    e.closeBtn.onclick = close;
    e.backBtn.onclick = back;
    e.dropZone.onclick = () => e.fileInput.click();
    e.fileInput.onchange = () => { if (e.fileInput.files[0]) handleFile(e.fileInput.files[0]); };
    ["dragover", "dragenter"].forEach((evt) => e.dropZone.addEventListener(evt, (ev) => { ev.preventDefault(); e.dropZone.classList.add("drag"); }));
    ["dragleave", "drop"].forEach((evt) => e.dropZone.addEventListener(evt, (ev) => { ev.preventDefault(); e.dropZone.classList.remove("drag"); }));
    e.dropZone.addEventListener("drop", (ev) => {
      const file = ev.dataTransfer.files && ev.dataTransfer.files[0];
      if (file) handleFile(file);
    });
    e.skipLink.onclick = (ev) => { ev.preventDefault(); skipUpload(); };
    e.detailsNext.onclick = () => {
      if (!e.nameInput.value.trim()) { e.nameInput.focus(); return; }
      showStep("review");
    };
    e.addUnitBtn.onclick = addUnit;
    e.createBtn.onclick = createSubjectFromDraft;
  }

  return { open, close, mount };
})();
