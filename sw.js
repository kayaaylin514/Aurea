// Aurea service worker: uygulamanın internetsiz de açılmasını sağlar.
const CACHE = "aurea-v210";
const FILES = ["./", "index.html", "styles.css", "app.js", "notion-recipes.js", "i18n.js", "theme.js", "db.js", "diet.js", "diet-library.js", "diet.css", "calendar.js", "calendar.css", "todo.js", "workout.js", "workout.css", "ideas.js", "ideas.css", "pagenotes.js", "mealprep.js", "water.js", "water.css", "sleep.js", "sleep.css", "period.js", "kit.js", "kit.css", "finance.js", "wishlist.js", "fashion.js", "books.js", "reader.js", "watch.js", "notes.js", "notes.css", "plates.js", "search.js", "backup.js", "settings.js", "hub.css", "assistant-nlu.js", "assistant.js", "assistant.css", "wellness.js", "wellness.css", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/pet.png", "icons/pet2.png", "icons/pet3.png", "icons/pet4.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
// Önce internetten en güncel hali dene (tarayıcı önbelleğini atlayarak), olmazsa kayıtlı kopyayı göster.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
