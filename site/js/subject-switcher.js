const SubjectSwitcher = (() => {
  function row(subject) {
    const { done, total } = Study.lessonHoursCompleted(subject);
    const pct = total ? Math.round((done / total) * 100) : 0;
    const wrap = document.createElement("div");
    wrap.className = "subject-row" + (subject.id === APP_STATE.activeSubjectId ? " active" : "");

    const btn = document.createElement("button");
    btn.className = "subject-row-main";
    btn.innerHTML = `
      <span class="subject-icon" data-accent="${subject.accent}">${subject.icon}</span>
      <span class="subject-row-text">
        <strong>${subject.name}</strong>
        <span class="subject-row-sub">${subject.code ? subject.code + " \u00b7 " : ""}${pct}% complete</span>
      </span>
    `;
    btn.onclick = () => {
      setActiveSubject(subject.id);
      SubjectSwitcher.close();
      Router.resyncActiveSubject();
    };

    const del = document.createElement("button");
    del.className = "subject-row-del";
    del.setAttribute("aria-label", "Delete subject");
    del.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M6 7h12l-1 13H7L6 7zm3-3h6l1 2H8l1-2zM9 9v9m3-9v9m3-9v9" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
    del.onclick = (ev) => {
      ev.stopPropagation();
      if (confirm(`Delete "${subject.name}"? This removes its units, tasks, and timer history. This can't be undone.`)) {
        deleteSubject(subject.id);
        render();
        Router.resyncActiveSubject();
      }
    };

    wrap.append(btn, del);
    return wrap;
  }

  function render() {
    const list = document.getElementById("subject-switcher-list");
    if (!list) return;
    list.innerHTML = "";
    subjectList().forEach((s) => list.appendChild(row(s)));
  }

  function open() {
    render();
    document.getElementById("subject-switcher").classList.add("open");
    document.getElementById("subject-switcher-backdrop").classList.add("show");
  }

  function close() {
    document.getElementById("subject-switcher").classList.remove("open");
    document.getElementById("subject-switcher-backdrop").classList.remove("show");
  }

  function mount() {
    document.getElementById("subject-switcher-backdrop").onclick = close;
    document.getElementById("subject-switcher-add").onclick = () => { close(); SubjectWizard.open(); };
  }

  return { open, close, render, mount };
})();
