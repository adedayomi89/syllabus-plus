const CACHE_NAME = "syllabus-plus-v9";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./assets/logo.png",
  "./assets/favicon-32.png",
  "./js/vendor/pdf.min.js",
  "./js/vendor/pdf.worker.min.js",
  "./js/data.js",
  "./js/storage.js",
  "./js/gamification.js",
  "./js/theme.js",
  "./js/profile.js",
  "./js/study.js",
  "./js/flashcards.js",
  "./js/habits.js",
  "./js/pomodoro.js",
  "./js/matrix.js",
  "./js/parse-outline.js",
  "./js/subject-wizard.js",
  "./js/subject-switcher.js",
  "./js/weekly-review.js",
  "./js/sage.js",
  "./js/dashboard.js",
  "./js/app.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Cache-first for app shell, falling back to network; network-first fallback for anything uncached.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
