const Profile = (() => {
  function els() {
    return {
      backdrop: document.getElementById("onboard-backdrop"),
      modal: document.getElementById("onboard-modal"),
      input: document.getElementById("onboard-name"),
      saveBtn: document.getElementById("onboard-save"),
      skipLink: document.getElementById("onboard-skip"),
    };
  }

  function open() {
    const e = els();
    e.input.value = APP_STATE.profile.name || "";
    e.modal.classList.add("open");
    e.backdrop.classList.add("show");
    setTimeout(() => e.input.focus(), 150);
  }

  function close() {
    const e = els();
    e.modal.classList.remove("open");
    e.backdrop.classList.remove("show");
  }

  function save() {
    const e = els();
    setProfileName(e.input.value);
    close();
    if (typeof refreshDashboard === "function") refreshDashboard();
  }

  function skip() {
    skipProfileOnboarding();
    close();
  }

  function maybeAutoOpen() {
    if (!APP_STATE.profile.onboarded) open();
  }

  function mount() {
    const e = els();
    e.saveBtn.onclick = save;
    e.skipLink.onclick = (ev) => { ev.preventDefault(); skip(); };
    e.backdrop.onclick = skip; // dismiss outside the card = same as "skip for now"
    e.input.addEventListener("keydown", (ev) => { if (ev.key === "Enter") save(); });
  }

  return { open, close, save, skip, maybeAutoOpen, mount };
})();
