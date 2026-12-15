const Pomodoro = (() => {
  const RING_CIRCUMFERENCE = 2 * Math.PI * 120; // matches SVG r=120

  let phase = "work"; // work | break | longBreak
  let cycleCount = 0; // completed work sessions since last long break
  let running = false;
  let paused = false;
  let endTime = null; // epoch ms
  let remainingAtPause = null; // ms
  let tickHandle = null;

  function subj() { return currentSubject(); }

  function minutesFor(p) {
    const s = subj().pomodoro;
    if (p === "work") return s.workMin;
    if (p === "break") return s.breakMin;
    return s.longBreakMin;
  }

  function phaseLabel(p) {
    if (p === "work") return "Focus";
    if (p === "break") return "Short Break";
    return "Long Break";
  }

  function totalMsForPhase() {
    return minutesFor(phase) * 60 * 1000;
  }

  function els() {
    return {
      ring: document.getElementById("pomo-ring-progress"),
      time: document.getElementById("pomo-time"),
      phaseLabel: document.getElementById("pomo-phase"),
      startBtn: document.getElementById("pomo-start"),
      pauseBtn: document.getElementById("pomo-pause"),
      resetBtn: document.getElementById("pomo-reset"),
      skipBtn: document.getElementById("pomo-skip"),
      sessionsToday: document.getElementById("pomo-sessions-today"),
      cycleDots: document.getElementById("pomo-cycle-dots"),
      workInput: document.getElementById("pomo-work-min"),
      breakInput: document.getElementById("pomo-break-min"),
      longInput: document.getElementById("pomo-long-min"),
      cyclesInput: document.getElementById("pomo-cycles"),
      subjectLabel: document.getElementById("pomo-subject-label"),
    };
  }

  function fmt(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function chime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const now = ctx.currentTime;
      [0, 0.18, 0.36].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = i === 2 ? 880 : 660;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.3);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.32);
      });
    } catch (e) { /* audio not available — silently skip */ }
  }

  function render() {
    const e = els();
    if (!e.time || !subj()) return; // view not mounted or no active subject
    const remaining = running && !paused ? endTime - Date.now() : (remainingAtPause ?? totalMsForPhase());
    e.time.textContent = fmt(remaining);
    e.phaseLabel.textContent = phaseLabel(phase);
    if (e.subjectLabel) e.subjectLabel.textContent = subj().icon + " " + subj().name;
    const frac = 1 - Math.max(0, Math.min(1, remaining / totalMsForPhase()));
    e.ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - frac));
    e.startBtn.style.display = running && !paused ? "none" : "inline-flex";
    e.startBtn.textContent = paused ? "Resume" : "Start";
    e.pauseBtn.style.display = running && !paused ? "inline-flex" : "none";
    e.sessionsToday.textContent = subj().pomodoro.sessionsToday;
    e.cycleDots.innerHTML = "";
    const cyclesBeforeLong = subj().pomodoro.cyclesBeforeLong;
    for (let i = 0; i < cyclesBeforeLong; i++) {
      const dot = document.createElement("span");
      dot.className = "cycle-dot" + (i < cycleCount ? " filled" : "");
      e.cycleDots.appendChild(dot);
    }
    document.body.classList.toggle("pomo-active", running && !paused && phase === "work");
  }

  function tick() {
    if (!running || paused) return;
    const remaining = endTime - Date.now();
    if (remaining <= 0) {
      completePhase();
      return;
    }
    render();
    tickHandle = requestAnimationFrame(tick);
  }

  function completePhase() {
    running = false;
    chime();
    const s = subj();
    if (phase === "work") {
      cycleCount += 1;
      s.pomodoro.sessionsToday += 1;
      s.pomodoro.totalSessions += 1;
      s.pomodoro.log.push({ date: todayISO(), minutes: minutesFor("work") });
      if (s.pomodoro.log.length > 200) s.pomodoro.log.shift();
      persist();
      if (typeof Habits !== "undefined") Habits.autoCompleteForSubject(s.id);
      if (typeof Gamification !== "undefined") Gamification.onSessionComplete(new Date().getHours());
      phase = cycleCount >= s.pomodoro.cyclesBeforeLong ? "longBreak" : "break";
      if (phase === "longBreak") cycleCount = 0;
    } else {
      phase = "work";
    }
    remainingAtPause = null;
    render();
    if (typeof refreshDashboard === "function") refreshDashboard();
    if (window.Notification && Notification.permission === "granted") {
      try { new Notification(phaseLabel(phase) + " time", { body: "Tap to return to your study guide.", icon: "icons/icon-192.png" }); } catch (e) {}
    }
  }

  function start() {
    if (paused && remainingAtPause != null) {
      endTime = Date.now() + remainingAtPause;
    } else {
      endTime = Date.now() + totalMsForPhase();
    }
    running = true;
    paused = false;
    remainingAtPause = null;
    if (tickHandle) cancelAnimationFrame(tickHandle);
    tick();
  }

  function pause() {
    if (!running) return;
    paused = true;
    running = false;
    remainingAtPause = Math.max(0, endTime - Date.now());
    if (tickHandle) cancelAnimationFrame(tickHandle);
    render();
  }

  function reset() {
    running = false;
    paused = false;
    remainingAtPause = null;
    if (tickHandle) cancelAnimationFrame(tickHandle);
    render();
  }

  function skip() {
    if (tickHandle) cancelAnimationFrame(tickHandle);
    running = true;
    completePhase();
    running = false;
  }

  function applySettingsFromInputs() {
    const e = els();
    const s = subj().pomodoro;
    s.workMin = clampInt(e.workInput.value, 1, 90, s.workMin);
    s.breakMin = clampInt(e.breakInput.value, 1, 60, s.breakMin);
    s.longBreakMin = clampInt(e.longInput.value, 1, 90, s.longBreakMin);
    s.cyclesBeforeLong = clampInt(e.cyclesInput.value, 1, 12, s.cyclesBeforeLong);
    persist();
    if (!running) { remainingAtPause = null; render(); }
  }

  function clampInt(val, min, max, fallback) {
    const n = parseInt(val, 10);
    if (Number.isNaN(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function resetTodayIfNewDay() {
    const s = subj();
    if (!s) return;
    if (s.pomodoro.lastSessionDate !== todayISO()) {
      s.pomodoro.sessionsToday = 0;
      s.pomodoro.lastSessionDate = todayISO();
      persist();
    }
  }

  // Called whenever the active subject changes so the timer reflects the new subject.
  function resync() {
    running = false;
    paused = false;
    remainingAtPause = null;
    phase = "work";
    cycleCount = 0;
    if (tickHandle) cancelAnimationFrame(tickHandle);
    resetTodayIfNewDay();
    const e = els();
    if (e.time && subj()) {
      e.workInput.value = subj().pomodoro.workMin;
      e.breakInput.value = subj().pomodoro.breakMin;
      e.longInput.value = subj().pomodoro.longBreakMin;
      e.cyclesInput.value = subj().pomodoro.cyclesBeforeLong;
      render();
    }
  }

  function mount() {
    resetTodayIfNewDay();
    const e = els();
    e.ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    e.workInput.value = subj().pomodoro.workMin;
    e.breakInput.value = subj().pomodoro.breakMin;
    e.longInput.value = subj().pomodoro.longBreakMin;
    e.cyclesInput.value = subj().pomodoro.cyclesBeforeLong;
    e.startBtn.onclick = start;
    e.pauseBtn.onclick = pause;
    e.resetBtn.onclick = reset;
    e.skipBtn.onclick = skip;
    [e.workInput, e.breakInput, e.longInput, e.cyclesInput].forEach((input) => {
      input.addEventListener("change", applySettingsFromInputs);
    });
    render();
  }

  return { mount, render, resync, get isRunning() { return running && !paused; } };
})();
