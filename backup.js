// ---------- Aurea yedekleme (Ayarlar → Yedekleme) ----------
// Tam yedek: tek .zip dosyası (sıkıştırmasız, her dosyanın CRC32 doğrulaması var; Finder'da da açılabilir).
//   manifest.json            → biçim, tarih, sayılar, IndexedDB kayıtlarının listesi (anahtar, dosya, tür, boyut, crc)
//   data/localStorage.json   → tüm localStorage anahtarları (ham metin, birebir)
//   photos/…, files/…        → IndexedDB "photos" ve "files" içindeki fotoğraf/PDF'ler
//   OKUBENI.txt
// Geri yükleme: önce dosyanın tamamı doğrulanır (biçim + her dosyanın CRC'si), sonra mevcut metin verisinin
//   güvenlik yedeği alınır, fotoğraflar yazılır (yazma bitmeden hiçbir şey silinmez), en son metin verisi yazılır.
// Otomatik yedek: metin verisinin anlık kopyası ayrı bir IndexedDB veritabanında ("aurea-backups" → "snaps"),
//   fotoğraflar hariç. Ana "aurea" veritabanının yapısı ve sürümü hiç değişmez.
// Ayarlar ve geçmiş: localStorage "aurea.backup" { auto, freq, keep, remind, lastFull, lastAuto, log: [] }
//   Bu anahtar geri yüklemede korunur (geçmiş kaybolmaz).
window.AureaBackup = (() => {
  const META = "aurea.backup";
  const FORMAT = "aurea-backup", VERSION = 1;
  const STORES = ["photos", "files"];
  const DAY = 864e5;
  const enc = new TextEncoder();

  // ---- anlık yedeklerin kendi küçük veritabanı ----
  const SDB = (() => {
    const ready = new Promise((res) => {
      try {
        const r = indexedDB.open("aurea-backups", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("snaps");
        r.onsuccess = () => res(r.result); r.onerror = () => res(null);
      } catch { res(null); }
    });
    const run = async (mode, fn) => {
      const db = await ready; if (!db) throw new Error("no-db");
      return new Promise((res, rej) => { const tx = db.transaction("snaps", mode); const q = fn(tx.objectStore("snaps")); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); });
    };
    return { put: (k, v) => run("readwrite", (s) => s.put(v, k)), get: (k) => run("readonly", (s) => s.get(k)),
      del: (k) => run("readwrite", (s) => s.delete(k)), all: () => run("readonly", (s) => s.getAll()) };
  })();

  // ---- ayarlar / geçmiş ----
  function meta() {
    let m = {};
    try { m = JSON.parse(localStorage.getItem(META)) || {}; } catch {}
    return Object.assign({ auto: true, freq: "daily", keep: 14, remind: 7, lastFull: 0, lastAuto: 0, log: [] }, m);
  }
  function saveMeta(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch {} }
  function log(entry) {
    const m = meta();
    m.log.unshift({ at: Date.now(), ...entry });
    m.log = m.log.slice(0, 100);
    if (entry.type === "full" && entry.ok !== false) m.lastFull = Date.now();
    saveMeta(m);
  }

  // ---- CRC32 ----
  const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8, crc = 0) {
    crc = ~crc >>> 0;
    for (let i = 0; i < u8.length; i++) crc = TABLE[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    return ~crc >>> 0;
  }
  const bytesOf = async (x) => (x instanceof Blob ? new Uint8Array(await x.arrayBuffer()) : typeof x === "string" ? enc.encode(x) : new Uint8Array(x));

  // ---- ZIP yazma (yöntem 0: sıkıştırmasız) ----
  function dosTime(d) {
    return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
      date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
  }
  // entries: [{ name, data: Blob|string|Uint8Array }] → Blob. onStep(i, n) ilerleme için.
  async function makeZip(entries, onStep) {
    if (entries.length > 65000) throw new Error("too many files");
    const parts = [], central = [];
    const { time, date } = dosTime(new Date());
    let offset = 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      // CRC'si önceden hesaplanmış dosyalar yeniden okunmaz
      const pre = e.crc != null && e.data instanceof Blob;
      const u8 = pre ? null : await bytesOf(e.data);
      const crc = pre ? e.crc : crc32(u8), name = enc.encode(e.name), size = pre ? e.data.size : u8.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
      h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, e.data instanceof Blob ? e.data : u8);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true);
      c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true);
      c.setUint32(42, offset, true);
      central.push(c.buffer, name);
      offset += 30 + name.length + size;
      if (offset > 0xFFFFFFFF) throw new Error("backup larger than 4 GB");
      e.crc = crc; e.size = size;
      if (onStep) onStep(i + 1, entries.length);
    }
    const cdSize = central.reduce((s, x) => s + x.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
  }

  // ---- ZIP okuma ----
  async function readZip(file) {
    const tailLen = Math.min(file.size, 22 + 65535);
    const tail = new DataView(await file.slice(file.size - tailLen).arrayBuffer());
    let p = -1;
    for (let i = tailLen - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { p = i; break; }
    if (p < 0) throw new Error("notzip");
    const count = tail.getUint16(p + 10, true), cdSize = tail.getUint32(p + 12, true), cdOff = tail.getUint32(p + 16, true);
    const cd = new DataView(await file.slice(cdOff, cdOff + cdSize).arrayBuffer());
    const dec = new TextDecoder();
    const list = new Map();
    let q = 0;
    for (let i = 0; i < count; i++) {
      if (cd.getUint32(q, true) !== 0x02014b50) throw new Error("badzip");
      const method = cd.getUint16(q + 10, true), crc = cd.getUint32(q + 16, true), size = cd.getUint32(q + 20, true);
      const nlen = cd.getUint16(q + 28, true), xlen = cd.getUint16(q + 30, true), clen = cd.getUint16(q + 32, true);
      const off = cd.getUint32(q + 42, true);
      const name = dec.decode(new Uint8Array(cd.buffer, q + 46, nlen));
      list.set(name, { name, method, crc, size, off });
      q += 46 + nlen + xlen + clen;
    }
    async function blob(name, type = "") {
      const e = list.get(name);
      if (!e) throw new Error("missing:" + name);
      if (e.method !== 0) throw new Error("compressed:" + name);
      const h = new DataView(await file.slice(e.off, e.off + 30).arrayBuffer());
      if (h.getUint32(0, true) !== 0x04034b50) throw new Error("badzip");
      const start = e.off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      return file.slice(start, start + e.size, type);
    }
    async function check(name) {
      const e = list.get(name);
      const u8 = new Uint8Array(await (await blob(name)).arrayBuffer());
      return u8.length === e.size && crc32(u8) === e.crc;
    }
    const text = async (name) => (await blob(name)).text();
    return { list, blob, text, check };
  }

  // ---- veriyi topla ----
  function lsAll() {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); }
    return o;
  }
  const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic", "application/pdf": "pdf" };
  const stamp = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;

  async function buildFull(onProgress = () => {}) {
    onProgress(t("bk.pCollect"));
    const ls = lsAll();
    const entries = [], recs = [], values = [];
    let bytes = 0;
    for (const st of STORES) {
      const all = await AureaDB.all(st);
      let n = 0;
      for (const [key, val] of all) {
        let data = val;
        if (val instanceof ArrayBuffer || ArrayBuffer.isView(val)) data = new Blob([val]);
        if (data instanceof Blob) {
          const file = `${st}/${String(++n).padStart(5, "0")}.${EXT[data.type] || "bin"}`;
          entries.push({ name: file, data });
          recs.push({ store: st, key, file, type: data.type || "", size: data.size, raw: !(val instanceof Blob) });
          bytes += data.size;
        } else values.push({ store: st, key, value: val }); // Blob olmayan değerler (beklenmez ama kaybolmasın)
      }
    }
    const manifest = {
      format: FORMAT, version: VERSION, createdAt: new Date().toISOString(), origin: location.origin,
      counts: { keys: Object.keys(ls).length, photos: recs.filter((r) => r.store === "photos").length, files: recs.filter((r) => r.store === "files").length, bytes },
      records: recs, values,
    };
    // Her dosyanın CRC'si bir kez hesaplanır, manifeste yazılır; arşiv kurulurken tekrar okunmaz
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i], u8 = await bytesOf(e.data);
      e.crc = crc32(u8); recs[i].crc = e.crc;
      onProgress(t("bk.pPack", { i: i + 1, n: entries.length }));
    }
    const lsText = JSON.stringify(ls);
    manifest.lsCrc = crc32(enc.encode(lsText));
    const readme = t("bk.readme", { date: new Date().toLocaleString(I18N.locale()) });
    const zip = await makeZip([{ name: "manifest.json", data: JSON.stringify(manifest, null, 1) }, { name: "data/localStorage.json", data: lsText }, ...entries, { name: "OKUBENI.txt", data: readme }]);
    return { zip, manifest, name: `Aurea-Yedek-${stamp()}.zip` };
  }

  // ---- dosya kaydet (Mac uygulamasında kayıt penceresi açılır) ----
  function saveFile(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  async function fullBackup(onProgress) {
    try {
      const { zip, manifest, name } = await buildFull(onProgress);
      api.saveFile(zip, name);
      log({ type: "full", name, size: zip.size, counts: manifest.counts });
      return { ok: true, name, size: zip.size, counts: manifest.counts };
    } catch (e) {
      log({ type: "full", ok: false, error: String(e.message || e) });
      return { ok: false, error: String(e.message || e) };
    }
  }

  // ---- doğrula ----
  async function inspect(file, onProgress = () => {}) {
    const z = await readZip(file);
    if (!z.list.has("manifest.json")) throw new Error("nomanifest");
    const m = JSON.parse(await z.text("manifest.json"));
    if (m.format !== FORMAT) throw new Error("notaurea");
    if (m.version > VERSION) throw new Error("newer");
    const bad = [];
    if (!(await z.check("data/localStorage.json"))) bad.push("data/localStorage.json");
    for (let i = 0; i < m.records.length; i++) {
      const r = m.records[i];
      if (!z.list.has(r.file) || !(await z.check(r.file)) || z.list.get(r.file).crc !== r.crc) bad.push(r.file);
      onProgress(t("bk.pVerify", { i: i + 1, n: m.records.length }));
    }
    const ls = JSON.parse(await z.text("data/localStorage.json"));
    return { z, m, ls, bad, ok: !bad.length };
  }

  // ---- otomatik / güvenlik anlık yedekleri (yalnızca metin verisi) ----
  async function snapshot(reason) {
    const data = lsAll(); delete data[META];
    const text = JSON.stringify(data);
    const at = Date.now();
    await SDB.put("snap:" + at, { at, reason, data, size: text.length, keys: Object.keys(data).length });
    await prune();
    if (reason === "auto") { const m = meta(); m.lastAuto = at; saveMeta(m); }
    log({ type: reason === "auto" ? "auto" : "snapshot", reason, size: text.length, counts: { keys: Object.keys(data).length } });
    return at;
  }
  async function snapshots() {
    const all = (await SDB.all()) || [];
    return all.filter((v) => v && v.at).sort((a, b) => b.at - a.at);
  }
  async function prune() {
    const keep = meta().keep || 14, list = await snapshots();
    const autos = list.filter((s) => s.reason === "auto"), others = list.filter((s) => s.reason !== "auto");
    for (const s of [...autos.slice(keep), ...others.slice(10)]) await SDB.del("snap:" + s.at);
  }
  async function autoTick() {
    const m = meta();
    if (!m.auto) return false;
    const gap = m.freq === "weekly" ? 7 * DAY : DAY;
    if (Date.now() - (m.lastAuto || 0) < gap - 36e5) return false;
    await snapshot("auto");
    return true;
  }

  // ---- geri yükle ----
  // Tam yedekten: fotoğraflar önce yazılır/üzerine yazılır, yedekte olmayanlar ancak hepsi yazıldıktan sonra silinir.
  async function restoreFull(info, onProgress = () => {}) {
    const { z, m, ls } = info;
    await snapshot("before-restore");
    const keep = localStorage.getItem(META);
    const want = { photos: new Set(), files: new Set() };
    for (let i = 0; i < m.records.length; i++) {
      const r = m.records[i];
      const b = await z.blob(r.file, r.type);
      const val = r.raw ? await b.arrayBuffer() : new Blob([await b.arrayBuffer()], { type: r.type });
      await AureaDB.put(r.store, r.key, val);
      want[r.store].add(r.key);
      onProgress(t("bk.pRestore", { i: i + 1, n: m.records.length }));
    }
    for (const v of m.values || []) { await AureaDB.put(v.store, v.key, v.value); want[v.store] && want[v.store].add(v.key); }
    for (const st of STORES) for (const k of (await AureaDB.keys(st)) || []) if (!want[st].has(k)) await AureaDB.del(st, k);
    writeLS(ls, keep);
    log({ type: "restore", name: info.fileName || "", counts: m.counts, from: m.createdAt });
  }
  function writeLS(data, keepMeta) {
    const old = Object.keys(lsAll());
    old.forEach((k) => { if (k !== META) localStorage.removeItem(k); });
    Object.entries(data).forEach(([k, v]) => { if (k !== META) localStorage.setItem(k, v); });
    if (keepMeta != null) localStorage.setItem(META, keepMeta);
  }
  // Anlık yedekten (metin verisi; fotoğraflara dokunmaz)
  async function restoreSnapshot(at) {
    const s = await SDB.get("snap:" + at);
    if (!s) throw new Error("missing");
    await snapshot("before-restore");
    writeLS(s.data, localStorage.getItem(META));
    log({ type: "restore", name: t("bk.snapName", { d: new Date(at).toLocaleString(I18N.locale()) }), counts: { keys: s.keys } });
  }

  // ---- dışa aktar (okunabilir JSON, fotoğrafsız) ----
  function exportJSON(keys) {
    const data = {};
    keys.forEach((k) => { const v = localStorage.getItem(k); if (v == null) return; try { data[k] = JSON.parse(v); } catch { data[k] = v; } });
    const blob = new Blob([JSON.stringify({ app: "Aurea", exportedAt: new Date().toISOString(), data }, null, 2)], { type: "application/json" });
    const name = `Aurea-Disa-Aktarim-${stamp()}.json`;
    api.saveFile(blob, name);
    log({ type: "export", name, size: blob.size, counts: { keys: Object.keys(data).length } });
    return name;
  }
  async function exportSnapshot(at) {
    const s = await SDB.get("snap:" + at);
    if (!s) return;
    const blob = new Blob([JSON.stringify({ app: "Aurea", snapshotAt: new Date(at).toISOString(), reason: s.reason, localStorage: s.data }, null, 2)], { type: "application/json" });
    api.saveFile(blob, `Aurea-Otomatik-Yedek-${stamp(new Date(at))}.json`);
  }

  const api = { meta, saveMeta, log, crc32, makeZip, readZip, buildFull, fullBackup, inspect, restoreFull, restoreSnapshot, snapshot, snapshots, autoTick, exportJSON, exportSnapshot, saveFile, lsAll, META };
  // Açılışta otomatik yedek (sayfa yüklendikten biraz sonra; açılışı yavaşlatmasın)
  setTimeout(() => { autoTick().catch(() => {}); }, 4000);
  return api;
})();
