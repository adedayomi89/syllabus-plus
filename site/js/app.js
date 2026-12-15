const Router = (() => {
  const views = ["home", "study", "focus", "tasks", "habits", "settings"];
  const mounted = new Set();

  function go(view) {
    views.forEach((v) => {
      document.getElementById("view-" + v).classList.toggle("active", v === view);
    });
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === view);
    });
    if (!mounted.has(view)) {
      mounted.add(view);
      if (view === "home") mountDashboard();
      if (view === "study") { Study.mount(); Flashcards.mount(); }
      if (view === "focus") Pomodoro.mount();
      if (view === "tasks") Matrix.mount();
      if (view === "habits") Habits.mount();
      if (view === "settings") mountSettings();
    } else {
      if (view === "home") refreshDashboard();
      if (view === "settings") refreshSettingsStats();
      if (view === "habits") Habits.renderAll();
      if (view === "study") Flashcards.renderSummary();
    }
    window.location.hash = view;
  }

  // Called after the active subject changes (switch, create, delete) so every
  // already-mounted view picks up the new subject's data instead of stale DOM.
  function resyncActiveSubject() {
    if (mounted.has("study")) { Study.renderUnits(); Study.renderSelfCheck(); Flashcards.renderSummary(); }
    if (mounted.has("focus")) Pomodoro.resync();
    if (mounted.has("tasks")) Matrix.renderBoard();
    if (mounted.has("habits")) Habits.renderAll();
    if (mounted.has("home")) refreshDashboard();
    if (mounted.has("settings")) refreshSettingsStats();
    if (typeof WeeklyReview !== "undefined") WeeklyReview.renderHomeSummary();
    if (typeof Sage !== "undefined" && document.getElementById("sage-overlay")?.classList.contains("open")) {
      Sage.openChat();
    }
  }

  return { go, views, resyncActiveSubject };
})();

function mountSettings() {
  // theme mode
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === APP_STATE.theme.mode);
    btn.onclick = () => {
      setThemeMode(btn.dataset.mode);
      document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b === btn));
    };
  });
  // accent swatches
  const swatchWrap = document.getElementById("accent-swatches");
  swatchWrap.innerHTML = "";
  Object.entries(ACCENTS).forEach(([key, val]) => {
    const sw = document.createElement("button");
    sw.className = "swatch" + (APP_STATE.theme.accent === key ? " active" : "");
    sw.style.setProperty("--sw-color", val.hex);
    sw.title = val.name;
    sw.onclick = () => {
      setAccent(key);
      document.querySelectorAll("#accent-swatches .swatch").forEach((s) => s.classList.remove("active"));
      sw.classList.add("active");
    };
    swatchWrap.appendChild(sw);
  });

  document.getElementById("settings-add-subject").onclick = () => SubjectWizard.open();
  document.getElementById("export-btn").onclick = exportData;
  document.getElementById("reset-btn").onclick = resetData;

  const profileNameInput = document.getElementById("settings-profile-name");
  profileNameInput.value = APP_STATE.profile.name || "";
  document.getElementById("settings-profile-save").onclick = () => {
    setProfileName(profileNameInput.value);
    if (typeof refreshDashboard === "function") refreshDashboard();
  };
  profileNameInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") document.getElementById("settings-profile-save").click();
  });

  const notifBtn = document.getElementById("notif-btn");
  if ("Notification" in window) {
    updateNotifButton();
    notifBtn.onclick = async () => {
      await Notification.requestPermission();
      updateNotifButton();
    };
  } else {
    notifBtn.disabled = true;
    notifBtn.textContent = "Notifications not supported here";
  }

  refreshSettingsStats();
}

function refreshSettingsStats() {
  document.getElementById("settings-streak-text").textContent = `${APP_STATE.streak.count} day${APP_STATE.streak.count === 1 ? "" : "s"}`;
  document.getElementById("settings-subject-count").textContent = subjectList().length;

  const listEl = document.getElementById("settings-subject-list");
  listEl.innerHTML = "";
  subjectList().forEach((s) => {
    const { done, total } = Study.lessonHoursCompleted(s);
    const row = document.createElement("div");
    row.className = "settings-subject-row" + (s.id === APP_STATE.activeSubjectId ? " active" : "");
    row.innerHTML = `
      <span class="subject-icon" data-accent="${s.accent}">${s.icon}</span>
      <span class="settings-subject-text">
        <strong>${s.name}</strong>
        <span>${done}/${total}h \u00b7 ${s.pomodoro.totalSessions} sessions \u00b7 ${s.tasks.length} tasks</span>
      </span>
    `;
    const useBtn = document.createElement("button");
    useBtn.className = "ghost-btn";
    useBtn.textContent = s.id === APP_STATE.activeSubjectId ? "Active" : "Switch";
    useBtn.disabled = s.id === APP_STATE.activeSubjectId;
    useBtn.onclick = () => { setActiveSubject(s.id); Router.resyncActiveSubject(); };
    row.appendChild(useBtn);
    listEl.appendChild(row);
  });
}

function updateNotifButton() {
  const notifBtn = document.getElementById("notif-btn");
  if (Notification.permission === "granted") {
    notifBtn.textContent = "Notifications enabled \u2713";
    notifBtn.disabled = true;
  } else {
    notifBtn.textContent = "Enable break/focus notifications";
    notifBtn.disabled = false;
  }
}

function exportData() {
  const blob = new Blob([JSON.stringify(APP_STATE, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "study-companion-backup.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function resetData() {
  if (!confirm("This clears every subject, its progress, tasks, and timer history on this device. This can't be undone. Continue?")) return;
  localStorage.removeItem(STORE_KEY);
  window.location.reload();
}

// ---------- install prompt ----------
let deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.getElementById("install-btn");
  if (btn) btn.style.display = "inline-flex";
});

function mountInstallButton() {
  const btn = document.getElementById("install-btn");
  if (!btn) return;
  btn.onclick = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    btn.style.display = "none";
  };
}

// ---------- boot ----------
document.addEventListener("DOMContentLoaded", () => {
  applyTheme();
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => Router.go(btn.dataset.view));
  });
  mountInstallButton();
  SubjectSwitcher.mount();
  SubjectWizard.mount();
  Profile.mount();
  Gamification.mount();
  WeeklyReview.mount();
  Sage.mount();
  const initial = (window.location.hash || "#home").slice(1);
  Router.go(Router.views.includes(initial) ? initial : "home");
  Profile.maybeAutoOpen();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("SW registration failed", e));
  });
}
