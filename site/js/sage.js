const Sage = (() => {
  const BUTTON_SIZE = 58;
  const EDGE_MARGIN = 10;
  // In the Windows/Android apps (window.APP_CONFIG exists only there) call the live site; on the website stay same-origin.
  const BACKEND_URL = (window.APP_CONFIG ? "https://syllabusplus.netlify.app" : "") + "/.netlify/functions/sage-chat";
  const BACKEND_TIMEOUT_MS = 7000;

  let dragState = null;
  let recognizer = null;
  let listening = false;

  // ---------- geometry ----------
  function viewportBounds() {
    const navH = document.querySelector(".bottom-nav")?.offsetHeight || 64;
    return {
      minX: EDGE_MARGIN,
      minY: EDGE_MARGIN + (parseInt(getComputedStyle(document.documentElement).getPropertyValue("--safe-top")) || 0),
      maxX: window.innerWidth - BUTTON_SIZE - EDGE_MARGIN,
      maxY: window.innerHeight - BUTTON_SIZE - navH - EDGE_MARGIN,
    };
  }

  function defaultPosition() {
    const b = viewportBounds();
    return { x: b.maxX, y: b.maxY };
  }

  function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

  function applyButtonPosition() {
    const btn = document.getElementById("sage-button");
    if (!btn) return;
    const collapsed = APP_STATE.sage.collapsed;
    btn.classList.toggle("collapsed", collapsed);
    if (collapsed) {
      const dockRight = (APP_STATE.sage.posX ?? defaultPosition().x) > window.innerWidth / 2;
      btn.classList.toggle("dock-right", dockRight);
      btn.classList.toggle("dock-left", !dockRight);
      btn.style.left = "";
      btn.style.top = (APP_STATE.sage.posY ?? defaultPosition().y) + "px";
      btn.style.right = dockRight ? "0px" : "";
      if (!dockRight) btn.style.left = "0px";
      return;
    }
    const b = viewportBounds();
    const x = clamp(APP_STATE.sage.posX ?? defaultPosition().x, b.minX, b.maxX);
    const y = clamp(APP_STATE.sage.posY ?? defaultPosition().y, b.minY, b.maxY);
    btn.style.right = "";
    btn.style.left = x + "px";
    btn.style.top = y + "px";
  }

  function savePosition(x, y) {
    APP_STATE.sage.posX = x;
    APP_STATE.sage.posY = y;
    persist();
  }

  // ---------- drag + tap ----------
  function onPointerDown(ev) {
    if (ev.target.closest("#sage-collapse-handle")) return; // handled separately
    const btn = document.getElementById("sage-button");
    if (APP_STATE.sage.collapsed) return; // collapsed pill isn't draggable
    const rect = btn.getBoundingClientRect();
    dragState = {
      startX: ev.clientX, startY: ev.clientY,
      originX: rect.left, originY: rect.top,
      moved: false,
    };
    btn.setPointerCapture(ev.pointerId);
  }

  function onPointerMove(ev) {
    if (!dragState) return;
    const dx = ev.clientX - dragState.startX;
    const dy = ev.clientY - dragState.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) dragState.moved = true;
    if (!dragState.moved) return;
    const b = viewportBounds();
    const x = clamp(dragState.originX + dx, b.minX, b.maxX);
    const y = clamp(dragState.originY + dy, b.minY, b.maxY);
    const btn = document.getElementById("sage-button");
    btn.style.left = x + "px";
    btn.style.top = y + "px";
    btn.style.right = "";
  }

  function onPointerUp(ev) {
    if (!dragState) return;
    const wasDrag = dragState.moved;
    if (wasDrag) {
      const btn = document.getElementById("sage-button");
      savePosition(parseFloat(btn.style.left), parseFloat(btn.style.top));
    }
    dragState = null;
    if (!wasDrag) openChat();
  }

  function toggleCollapse(ev) {
    ev.stopPropagation();
    APP_STATE.sage.collapsed = !APP_STATE.sage.collapsed;
    persist();
    applyButtonPosition();
  }

  function expandFromCollapsed() {
    if (!APP_STATE.sage.collapsed) return;
    APP_STATE.sage.collapsed = false;
    persist();
    applyButtonPosition();
  }

  // ---------- chat state ----------
  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str == null ? "" : String(str);
    return d.innerHTML;
  }

  function messagesFor(subject) { return subject ? subject.sageMessages : []; }

  function pushMessage(subject, msg) {
    subject.sageMessages.push(msg);
    if (subject.sageMessages.length > 200) subject.sageMessages.shift();
    persist();
  }

  function greetingMessage(subject) {
    return {
      role: "assistant",
      text: `Hi, I'm Sage \uD83E\uDD89 Ask me anything about ${subject.name}. I'll point you to the right spot in your syllabus and flashcards \u2014 and answer directly once I'm connected to an AI backend.`,
      ts: Date.now(),
    };
  }

  function renderMessages() {
    const subject = currentSubject();
    const wrap = document.getElementById("sage-messages");
    const subjectLabel = document.getElementById("sage-subject-label");
    if (!wrap) return;
    wrap.innerHTML = "";
    if (!subject) {
      subjectLabel.textContent = "No subject selected";
      wrap.innerHTML = `<p class="muted-line" style="padding:20px">Add or choose a subject first, then come back and ask away.</p>`;
      return;
    }
    subjectLabel.textContent = subject.name;
    let msgs = messagesFor(subject);
    if (msgs.length === 0) {
      pushMessage(subject, greetingMessage(subject));
      msgs = messagesFor(subject);
    }
    msgs.forEach((m) => wrap.appendChild(bubbleFor(m)));
    wrap.scrollTop = wrap.scrollHeight;
  }

  function bubbleFor(m) {
    const row = document.createElement("div");
    row.className = "sage-msg-row " + (m.role === "user" ? "from-user" : "from-sage");
    const bubble = document.createElement("div");
    bubble.className = "sage-bubble";
    bubble.innerHTML = `<p>${escapeHtml(m.text).replace(/\n/g, "<br>")}</p>`;
    if (m.sourceUnitId && m.sourceLabel) {
      const src = document.createElement("button");
      src.className = "sage-source-chip";
      src.innerHTML = `\uD83D\uDCD8 ${escapeHtml(m.sourceLabel)}`;
      src.onclick = () => { closeChat(); Router.go("study"); Study.openUnit(m.sourceUnitId); };
      bubble.appendChild(src);
    }
    if (m.role === "assistant" && "speechSynthesis" in window) {
      const speakBtn = document.createElement("button");
      speakBtn.className = "sage-speak-btn";
      speakBtn.setAttribute("aria-label", "Read aloud");
      speakBtn.innerHTML = "\uD83D\uDD0A";
      speakBtn.onclick = () => speak(m.text);
      bubble.appendChild(speakBtn);
    }
    row.appendChild(bubble);
    return row;
  }

  function speak(text) {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    } catch (e) { /* speech synthesis unavailable — silently skip */ }
  }

  // ---------- response engine ----------
  function buildSyllabusContext(subject) {
    return subject.units.map((u) => `${u.code}: ${u.title}`).join("; ");
  }

  async function askBackend(subject, question, history) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), BACKEND_TIMEOUT_MS);
    try {
      const res = await fetch(BACKEND_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          subjectName: subject.name,
          syllabus: buildSyllabusContext(subject),
          history: history.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !data.answer) return null;
      // The backend only ever names a unit by its code (e.g. "Unit 2") — never a
      // real id — so a prompt-injected or hallucinated code can't point anywhere
      // except a unit this subject actually has.
      let sourceUnitId = null, sourceLabel = null;
      if (data.sourceCode) {
        const match = subject.units.find((u) => u.code.toLowerCase() === String(data.sourceCode).toLowerCase());
        if (match) { sourceUnitId = match.id; sourceLabel = `${match.code}: ${match.title}`; }
      }
      return { text: data.answer, sourceUnitId, sourceLabel };
    } catch (e) {
      clearTimeout(timer);
      return null; // no backend configured yet, or offline — fall back locally
    }
  }

  const STOPWORDS = new Set(["the", "is", "a", "an", "of", "to", "in", "and", "what", "how", "why", "does", "do", "can", "explain", "i", "my", "for", "on", "are", "me", "you", "it", "this", "that"]);

  function localSyllabusSearch(subject, question) {
    const words = (question.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => w.length > 2 && !STOPWORDS.has(w));
    if (words.length === 0) return null;

    let best = null, bestScore = 0;
    subject.units.forEach((u) => {
      u.lessons.forEach((l) => {
        const haystack = `${u.title} ${u.overview || ""} ${l.name}`.toLowerCase();
        const score = words.reduce((s, w) => s + (haystack.includes(w) ? 1 : 0), 0);
        if (score > bestScore) { bestScore = score; best = { type: "lesson", unit: u, lesson: l }; }
      });
    });
    subject.flashcards.forEach((c) => {
      const haystack = `${c.front} ${c.back}`.toLowerCase();
      const score = words.reduce((s, w) => s + (haystack.includes(w) ? 1 : 0), 0);
      if (score > 0 && score >= bestScore) { bestScore = score; best = { type: "card", card: c }; } // ties favor a direct answer
    });
    return bestScore > 0 ? best : null;
  }

  function localFallbackResponse(subject, question) {
    const match = localSyllabusSearch(subject, question);
    if (!match) {
      return {
        text: "I can't fully answer that yet \u2014 real AI-powered answers aren't connected on this device. For now, try browsing your Study Guide, or ask your teacher. (Once Sage is connected to an AI backend, this will become a real answer.)",
        sourceUnitId: null, sourceLabel: null,
      };
    }
    if (match.type === "card") {
      return {
        text: `From one of your own flashcards \u2014 "${match.card.front}":\n\n${match.card.back}`,
        sourceUnitId: null, sourceLabel: null,
      };
    }
    return {
      text: `I found something relevant in your syllabus. Tap below to jump straight to it \u2014 once real AI answers are connected, I'll also explain it directly here.`,
      sourceUnitId: match.unit.id,
      sourceLabel: `${match.unit.code}: ${match.lesson.name}`,
    };
  }

  // ---------- send flow ----------
  let sending = false;

  async function sendMessage(text) {
    const subject = currentSubject();
    if (!subject || !text.trim() || sending) return;
    sending = true;
    pushMessage(subject, { role: "user", text: text.trim(), ts: Date.now() });
    renderMessages();
    setTyping(true);

    const history = messagesFor(subject);
    let reply = await askBackend(subject, text.trim(), history);
    if (!reply) reply = localFallbackResponse(subject, text.trim());

    setTyping(false);
    pushMessage(subject, { role: "assistant", text: reply.text, sourceUnitId: reply.sourceUnitId, sourceLabel: reply.sourceLabel, ts: Date.now() });
    renderMessages();
    if (APP_STATE.sage.voiceEnabled) speak(reply.text);
    sending = false;
  }

  function setTyping(on) {
    document.getElementById("sage-typing").classList.toggle("hidden", !on);
  }

  // ---------- voice input ----------
  function ensureRecognizer() {
    if (recognizer) return recognizer;
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) return null;
    recognizer = new Ctor();
    recognizer.continuous = false;
    recognizer.interimResults = true;
    recognizer.onresult = (ev) => {
      let transcript = "";
      for (let i = 0; i < ev.results.length; i++) transcript += ev.results[i][0].transcript;
      document.getElementById("sage-input").value = transcript;
    };
    recognizer.onend = () => { listening = false; updateMicButton(); };
    recognizer.onerror = () => { listening = false; updateMicButton(); };
    return recognizer;
  }

  function updateMicButton() {
    document.getElementById("sage-mic-btn").classList.toggle("listening", listening);
  }

  function toggleListening() {
    const r = ensureRecognizer();
    if (!r) return;
    if (listening) { r.stop(); listening = false; }
    else { try { r.start(); listening = true; } catch (e) { listening = false; } }
    updateMicButton();
  }

  // ---------- open / close ----------
  function openChat() {
    renderMessages();
    document.getElementById("sage-overlay").classList.add("open");
    document.getElementById("sage-input").focus();
  }
  function closeChat() {
    if (listening && recognizer) { recognizer.stop(); listening = false; }
    document.getElementById("sage-overlay").classList.remove("open");
  }

  // ---------- mount ----------
  function mount() {
    if (!APP_STATE.sage.posX) { const p = defaultPosition(); APP_STATE.sage.posX = p.x; APP_STATE.sage.posY = p.y; }
    applyButtonPosition();
    window.addEventListener("resize", applyButtonPosition);

    const btn = document.getElementById("sage-button");
    btn.addEventListener("pointerdown", onPointerDown);
    btn.addEventListener("pointermove", onPointerMove);
    btn.addEventListener("pointerup", onPointerUp);
    btn.addEventListener("click", (ev) => {
      if (APP_STATE.sage.collapsed) { ev.stopPropagation(); expandFromCollapsed(); }
    });
    document.getElementById("sage-collapse-handle").addEventListener("click", toggleCollapse);

    document.getElementById("sage-close").onclick = closeChat;
    document.getElementById("sage-overlay-backdrop")?.addEventListener("click", closeChat);

    const form = document.getElementById("sage-form");
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const input = document.getElementById("sage-input");
      const text = input.value;
      input.value = "";
      sendMessage(text);
    };

    const micBtn = document.getElementById("sage-mic-btn");
    if (window.SpeechRecognition || window.webkitSpeechRecognition) {
      micBtn.addEventListener("click", toggleListening);
    } else {
      micBtn.classList.add("hidden");
    }

    const voiceToggle = document.getElementById("sage-voice-toggle");
    voiceToggle.checked = APP_STATE.sage.voiceEnabled;
    voiceToggle.classList.toggle("hidden", !("speechSynthesis" in window));
    voiceToggle.onchange = () => { APP_STATE.sage.voiceEnabled = voiceToggle.checked; persist(); };
  }

  return { mount, openChat, closeChat };
})();
