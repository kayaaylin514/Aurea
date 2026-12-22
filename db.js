// ---------- Aurea dosya deposu (IndexedDB) ----------
// Fotoğraf ve PDF gibi büyük dosyalar burada saklanır.
// "photos": tarif fotoğrafları, "files": diyet listeleri gibi ekler,
// "backups": otomatik metin yedekleri (Ayarlar → Yedekleme). Sürüm 3 yalnızca yeni depo ekler; eski depolara dokunmaz.
window.AureaDB = (() => {
  const STORES = ["photos", "files", "backups"];
  const ready = new Promise((resolve) => {
    try {
      const req = indexedDB.open("aurea", 3);
      req.onupgradeneeded = () => {
        const db = req.result;
        STORES.forEach((s) => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); });
      };
      req.onsuccess = () => {
        const db = req.result;
        // Başka bir pencere veritabanını yükseltirse bağlantıyı bırak (yükseltme beklemede kalmasın)
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });

  async function run(store, mode, fn) {
    const db = await ready;
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req && req.result);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function all(store) {
    const db = await ready;
    if (!db) return [];
    return new Promise((resolve) => {
      const out = [];
      const req = db.transaction(store).objectStore(store).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return resolve(out);
        out.push([c.key, c.value]);
        c.continue();
      };
      req.onerror = () => resolve(out);
    });
  }

  return {
    put: (store, key, value) => run(store, "readwrite", (s) => s.put(value, key)),
    get: (store, key) => run(store, "readonly", (s) => s.get(key)),
    del: (store, key) => run(store, "readwrite", (s) => s.delete(key)),
    keys: (store) => run(store, "readonly", (s) => s.getAllKeys()),
    all,
  };
})();
