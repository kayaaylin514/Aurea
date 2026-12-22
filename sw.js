// Aurea service worker: uygulamanın internetsiz de açılmasını sağlar.
const CACHE = "aurea-v211";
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
// Hatalı yanıtlar (404 / 5xx — ör. site güncellenirken) asla kaydedilmez ve kayıtlı kopya varsa o kullanılır;
// bağlantı yavaşsa 6 sn sonra kayıtlı kopya gösterilir. Böylece sayfa stil dosyaları olmadan açılmaz.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const same = new URL(req.url).origin === self.location.origin;
  const cached = () => caches.match(req).then((r) => r || (same ? caches.match(req, { ignoreSearch: true }) : undefined));
  e.respondWith((async () => {
    const net = fetch(req, { cache: "no-cache" }).then((res) => {
      if (res && (res.ok || (!same && res.type === "opaque"))) { // yazı tipleri (Google Fonts) opak gelir
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    });
    let timer;
    const slow = new Promise((r) => { timer = setTimeout(r, 6000); });
    try {
      const res = await Promise.race([net, slow.then(() => null)]);
      if (res && (res.ok || (!same && res.type === "opaque"))) return res;
      const c = await cached();
      if (c) return c;
      return res || (await net);
    } catch (err) {
      const c = await cached();
      if (c) return c;
      throw err;
    } finally { clearTimeout(timer); }
  })());
});
