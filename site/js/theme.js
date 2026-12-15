const ACCENTS = {
  teal: { name: "Teal", hex: "#0E7C7B" },
  amber: { name: "Ember", hex: "#C97A2B" },
  plum: { name: "Plum", hex: "#6E4C8C" },
  rose: { name: "Rose", hex: "#B2445E" },
};

function applyTheme() {
  const mode = APP_STATE.theme.mode; // light | dark | auto
  const accent = APP_STATE.theme.accent;
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = mode === "auto" ? (prefersDark ? "dark" : "light") : mode;
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.setAttribute("data-accent", accent);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", resolved === "dark" ? "#0F1620" : "#F5F2EA");
}

function setThemeMode(mode) {
  APP_STATE.theme.mode = mode;
  persist();
  applyTheme();
}

function setAccent(accent) {
  APP_STATE.theme.accent = accent;
  persist();
  applyTheme();
}

if (window.matchMedia) {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (APP_STATE.theme.mode === "auto") applyTheme();
  });
}
