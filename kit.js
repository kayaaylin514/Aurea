// ---------- Aurea ortak araçlar ----------
// Wishlist, Moda, Kitaplık ve Giderler sayfalarının paylaştığı küçük yardımcılar:
// kimlik üretme, fotoğraf/dosya deposu (IndexedDB), açılır pencere, fotoğraf seçip sürükleyerek konumlandırma,
// para biçimi ve iki dokunuşla silme.
window.AureaKit = (() => {
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

  function store(key, fallback) {
    let data = fallback;
    try { const d = JSON.parse(localStorage.getItem(key)); if (d && typeof d === "object") data = Object.assign(fallback, d); } catch {}
    return { data, save() { try { localStorage.setItem(key, JSON.stringify(data)); } catch {} } };
  }

  // ---- dosyalar (IndexedDB) ----
  const urls = new Map();
  function setURL(key, blob) {
    if (urls.has(key)) URL.revokeObjectURL(urls.get(key));
    if (blob) urls.set(key, URL.createObjectURL(blob)); else urls.delete(key);
  }
  const url = (key) => urls.get(key) || "";
  async function putBlob(st, key, blob) { await AureaDB.put(st, key, blob); setURL(key, blob); }
  async function getBlob(st, key) { return AureaDB.get(st, key); }
  async function delBlob(st, key) { await AureaDB.del(st, key); setURL(key, null); }
  // Bir fotoğrafı başka anahtara gerçek kopya olarak yazar (baytlar okunur; orijinale bağlı referans kalmaz).
  // Depoda yoksa ekranda gösterilen hâlinden alınır. Başarılıysa true döner.
  async function copyBlob(st, from, to) {
    let b = null;
    try { b = await getBlob(st, from); } catch {}
    if (!b && url(from)) { try { b = await (await fetch(url(from))).blob(); } catch {} }
    if (!b) return false;
    const fresh = new Blob([await b.arrayBuffer()], { type: b.type || "image/jpeg" });
    await putBlob(st, to, fresh);
    const chk = await getBlob(st, to);
    return !!(chk && chk.size === fresh.size);
  }
  // Bir sayfanın tüm fotoğraflarını yükler ("wish:", "cloth:" gibi önekle)
  async function loadPhotos(prefix) {
    for (const [k, b] of await AureaDB.all("photos")) if (String(k).startsWith(prefix) && !urls.has(k)) setURL(k, b);
  }
  // Tarayıcı yer açmak için dosyaları silmesin diye kalıcı depolama iste
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}

  // ---- açılır pencere ----
  const sheet = document.createElement("dialog");
  sheet.className = "sheet kit-sheet";
  document.body.appendChild(sheet);
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
  sheet.addEventListener("close", () => { sheet.innerHTML = ""; sheet.className = "sheet kit-sheet"; });
  function open(html, cls = "") {
    sheet.className = "sheet kit-sheet " + cls;
    sheet.innerHTML = html;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    return sheet;
  }
  const close = () => sheet.open && sheet.close();

  // ---- fotoğraf alanı: seç, sürükleyerek konumlandır, kaldır ----
  // el içine çizer; get() → { blob (yeni seçildiyse), removed, pos }
  function photoField(el, { src = "", pos = { x: 50, y: 50 }, ratio = "4 / 3", label = "" } = {}) {
    let cur = { x: pos.x ?? 50, y: pos.y ?? 50 }, blob = null, removed = false, shown = src;
    el.classList.add("kit-photo");
    const draw = () => {
      el.innerHTML = `
        <label class="kit-photo-box" style="aspect-ratio:${ratio}">
          ${shown ? `<img src="${esc(shown)}" alt="" draggable="false" style="object-position:${cur.x}% ${cur.y}%" />`
            : `<span class="kit-photo-ph"><b>＋</b><small>${esc(label || t("kit.addPhoto"))}</small></span>`}
          <input type="file" accept="image/*" hidden />
        </label>
        ${shown ? `<div class="kit-photo-bar"><small>${t("kit.dragPhoto")}</small><button type="button" class="btn-ghost" data-kit-remove>${t("kit.removePhoto")}</button>
          <button type="button" class="btn-ghost" data-kit-change>${t("kit.changePhoto")}</button></div>` : ""}`;
    };
    draw();
    let drag = null;
    el.addEventListener("click", (e) => {
      if (e.target.closest("[data-kit-remove]")) { blob = null; removed = true; shown = ""; draw(); return; }
      if (e.target.closest("[data-kit-change]")) { el.querySelector("input[type=file]").click(); return; }
      if (shown && e.target.closest(".kit-photo-box") && e.target.tagName !== "INPUT") e.preventDefault();
    });
    el.addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      el.querySelector(".kit-photo-box").innerHTML = `<span class="kit-photo-ph"><small>${t("kit.preparing")}</small></span>`;
      try { blob = await shrinkImage(f); removed = false; cur = { x: 50, y: 50 }; shown = URL.createObjectURL(blob); }
      catch { blob = null; }
      draw();
    });
    el.addEventListener("pointerdown", (e) => {
      const img = el.querySelector(".kit-photo-box img");
      if (!img || !img.naturalWidth || !e.target.closest(".kit-photo-box")) return;
      e.preventDefault();
      const box = img.parentElement, cw = box.clientWidth, ch = box.clientHeight;
      const sc = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      drag = { img, sx: e.clientX, sy: e.clientY, x: cur.x, y: cur.y, ox: img.naturalWidth * sc - cw, oy: img.naturalHeight * sc - ch };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const clamp = (v) => Math.round(Math.min(100, Math.max(0, v)));
      if (drag.ox > 0) cur.x = clamp(drag.x - ((e.clientX - drag.sx) / drag.ox) * 100);
      if (drag.oy > 0) cur.y = clamp(drag.y - ((e.clientY - drag.sy) / drag.oy) * 100);
      drag.img.style.objectPosition = `${cur.x}% ${cur.y}%`;
    });
    ["pointerup", "pointercancel"].forEach((ev) => el.addEventListener(ev, () => { drag = null; }));
    return { get: () => ({ blob, removed, pos: { ...cur } }), set(b) { blob = b; removed = false; cur = { x: 50, y: 50 }; shown = URL.createObjectURL(b); draw(); } };
  }

  // Formdan seçilen fotoğrafı kaydet / kaldır
  async function applyPhoto(key, ph) {
    if (ph.blob) await putBlob("photos", key, ph.blob);
    else if (ph.removed) await delBlob("photos", key);
  }

  // ---- ek fotoğraflar (bir karta birden fazla fotoğraf) ----
  // Kapak fotoğrafı eskisi gibi <key>'de durur; ekler <key>:<pid> anahtarlarında, kayıtta extra: [pid] listesi.
  const xkey = (key, pid) => key + ":" + pid;
  function extraField(el, key, extra = []) {
    let list = (extra || []).map((pid) => ({ pid, src: key ? url(xkey(key, pid)) : "" })).filter((x) => x.src);
    const removed = [];
    el.classList.add("kit-extra");
    const draw = () => {
      el.innerHTML = `<span class="field-label">${t("kit.morePhotos")}</span>
        <div class="kit-extra-row">
          ${list.map((x, i) => `<div class="kit-extra-th"><img src="${esc(x.src)}" alt="" /><button type="button" class="tag-x" data-xrm="${i}" aria-label="${t("delete")}">✕</button>
            <button type="button" class="kit-extra-cover" data-xcover="${i}" title="${t("kit.makeCover")}">★</button></div>`).join("")}
          <label class="kit-extra-add"><b>＋</b><small>${t("kit.addPhotos")}</small><input type="file" accept="image/*" multiple hidden /></label>
        </div>`;
    };
    draw();
    let cover = null; // kapak yapılmak istenen ek fotoğraf
    el.addEventListener("click", (e) => {
      const rm = e.target.closest("[data-xrm]");
      if (rm) { const [x] = list.splice(+rm.dataset.xrm, 1); if (x && !x.blob) removed.push(x.pid); draw(); return; }
      const cv = e.target.closest("[data-xcover]");
      if (cv) { cover = list[+cv.dataset.xcover]; el.dispatchEvent(new CustomEvent("kit-cover", { bubbles: true, detail: cover })); }
    });
    el.addEventListener("change", async (e) => {
      const files = [...(e.target.files || [])];
      e.target.value = "";
      for (const f of files) {
        try { const blob = await shrinkImage(f); list.push({ pid: uid().slice(0, 8), blob, src: URL.createObjectURL(blob) }); } catch {}
      }
      draw();
    });
    return { get: () => ({ list, removed, cover }),
      add(blob) { list.push({ pid: uid().slice(0, 8), blob, src: URL.createObjectURL(blob) }); draw(); },
      take(x) { const i = list.indexOf(x); if (i >= 0) { list.splice(i, 1); if (!x.blob) removed.push(x.pid); draw(); } } };
  }
  // Ek fotoğrafları kaydeder; yeni pid listesini döner. Kapak yoksa ilk ek fotoğraf kapak olur.
  async function saveExtra(key, st) {
    for (const pid of st.removed) await delBlob("photos", xkey(key, pid));
    const pids = [];
    for (const x of st.list) {
      if (x.blob) await putBlob("photos", xkey(key, x.pid), x.blob);
      pids.push(x.pid);
    }
    if (!url(key) && pids.length) {
      const pid = pids.shift();
      const b = await getBlob("photos", xkey(key, pid));
      if (b) await putBlob("photos", key, b);
      await delBlob("photos", xkey(key, pid));
    }
    return pids;
  }
  // Formda ★ ile bir ek fotoğraf kapak yapılır; eski kapak eklere geçer
  function wireCover(form, ph, ex, key) {
    form.addEventListener("kit-cover", async (e) => {
      const x = e.detail, cur = ph.get();
      const oldMain = cur.blob || (!cur.removed && key && url(key) ? await getBlob("photos", key) : null);
      const nb = x.blob || await getBlob("photos", xkey(key, x.pid));
      if (!nb) return;
      ex.take(x); ph.set(nb);
      if (oldMain) ex.add(oldMain);
    });
  }
  async function delExtra(key, extra) { for (const pid of extra || []) await delBlob("photos", xkey(key, pid)); }
  async function copyExtra(from, to, extra) {
    let ok = true;
    for (const pid of extra || []) if (url(xkey(from, pid)) || await getBlob("photos", xkey(from, pid))) ok = (await copyBlob("photos", xkey(from, pid), xkey(to, pid))) && ok;
    return ok;
  }
  const photoBadge = (key, extra) => { const n = photoCount(key, extra); return n > 1 ? `<span class="kit-pbadge">📷 ${n}</span>` : ""; };
  const photoCount = (key, extra) => (url(key) ? 1 : 0) + (extra || []).filter((pid) => url(xkey(key, pid))).length;
  // Ayrıntı penceresinde büyük fotoğraf + altında küçük resimler (dokununca büyükte gösterilir)
  function gallery(key, extra, { pos = { x: 50, y: 50 }, cls = "detail-photo" } = {}) {
    const srcs = [url(key), ...(extra || []).map((pid) => url(xkey(key, pid)))].filter(Boolean);
    if (!srcs.length) return "";
    const p0 = `${pos.x ?? 50}% ${pos.y ?? 50}%`;
    return `<div class="kit-gal"><img class="${cls}" data-galmain src="${srcs[0]}" alt="" style="object-position:${p0}" />
      ${srcs.length > 1 ? `<span class="kit-gal-n">${t("kit.nPhotos", { n: srcs.length })}</span>
      <div class="kit-gal-row">${srcs.map((s, i) => `<button type="button" class="kit-gal-th ${i ? "" : "on"}" data-gal="${i}" data-pos="${i ? "50% 50%" : p0}"><img src="${s}" alt="" /></button>`).join("")}</div>` : ""}</div>`;
  }
  function wireGallery(root) {
    root.querySelectorAll("[data-gal]").forEach((b) => (b.onclick = () => {
      const m = root.querySelector("[data-galmain]");
      m.src = b.querySelector("img").src; m.style.objectPosition = b.dataset.pos;
      root.querySelectorAll("[data-gal]").forEach((x) => x.classList.toggle("on", x === b));
    }));
  }

  // ---- para ----
  const CURRENCIES = ["EUR", "TRY", "USD", "GBP"];
  function money(n, cur = "EUR") {
    const v = Number(n) || 0;
    try { return new Intl.NumberFormat(I18N.locale(), { style: "currency", currency: cur, maximumFractionDigits: v % 1 ? 2 : 0, minimumFractionDigits: v % 1 ? 2 : 0 }).format(v); }
    catch { return `${v} ${cur}`; }
  }
  const num = (v) => { const n = parseFloat(String(v).replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return isFinite(n) ? n : 0; };

  // ---- kartın üstünden link açma ----
  // Kartlar <button> olduğu için içlerine <a> konamaz; link etiketleri span'dır, tıklanınca kart açılmadan link açılır.
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  function linkChips(links, kind) {
    const list = (links || []).filter(Boolean);
    const icon = kind ? "" : "🔗 ", label = kind || host; // kind kendi simgesini koyar (📹 Instagram Reels…)
    if (!list.length) return "";
    return `<span class="k-golinks">${list.slice(0, 3).map((l) => { const u = typeof l === "string" ? l : l.url; return `<span class="k-golink" data-golink="${esc(u)}" title="${esc(u)}">${typeof l !== "string" && l.label ? esc(l.label) : icon + esc(label(u))}</span>`; }).join("")}${list.length > 3 ? `<span class="k-golink more">+${list.length - 3}</span>` : ""}</span>`;
  }
  // Kartın click olayında önce bunu çağır: link etiketine basıldıysa linki açar ve true döner
  function goLink(e) {
    const el = e.target.closest("[data-golink]");
    if (!el) return false;
    e.preventDefault(); e.stopPropagation();
    const a = document.createElement("a");
    a.href = el.dataset.golink; a.target = "_blank"; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    return true;
  }

  // ---- iki dokunuşla silme ----
  // Pinterest tarzı pano: kartları en kısa sütuna yerleştirir (CSS columns Safari'de üstüne gelince titriyordu)
  function masonry(board, min = 220, gap = 12, max = 4) {
    if (!board) return;
    const items = board._items || (board._items = [...board.children]);
    const lay = () => {
      if (!board.isConnected) return;
      const w = board.clientWidth || board.getBoundingClientRect().width;
      const cols = Math.max(1, Math.min(max, Math.floor((w + gap) / (min + gap)) || 1));
      board.style.setProperty("--mcols", cols);
      const cs = Array.from({ length: cols }, () => { const c = document.createElement("div"); c.className = "m-col"; return c; });
      board.replaceChildren(...cs);
      const h = new Array(cols).fill(0);
      items.forEach((it) => {
        let i = 0; for (let j = 1; j < cols; j++) if (h[j] < h[i] - 1) i = j;
        cs[i].appendChild(it);
        h[i] += it.offsetHeight + gap;
      });
    };
    lay();
    if (board._ro) board._ro.disconnect();
    let last = board.clientWidth;
    board._ro = new ResizeObserver(() => { if (Math.abs(board.clientWidth - last) > 4) { last = board.clientWidth; lay(); } });
    board._ro.observe(board);
    items.forEach((it) => it.querySelectorAll("img").forEach((im) => { if (!im.complete) im.addEventListener("load", lay, { once: true }); }));
  }

  // ---- Besin değerleri (1 porsiyon): kalori, karbonhidrat, protein, yağ ----
  const NUTRI = [["kcal", "kcal"], ["carb", "g"], ["protein", "g"], ["fat", "g"]];
  const nfmt = (v) => (Math.round(v * 10) / 10).toLocaleString(I18N.locale());
  function nutriFields(n) {
    n = n || {};
    return `<div class="k-nutri"><span class="field-label">${t("nu.title")} <small>${t("nu.perServing")}</small></span>
      <div class="k-nutrirow">${NUTRI.map(([k, u]) => `<label><span>${t("nu." + k)}</span><div class="k-nutriin"><input name="nu_${k}" inputmode="decimal" autocomplete="off" value="${n[k] != null ? String(n[k]).replace(".", I18N.lang === "tr" ? "," : ".") : ""}" placeholder="–" /><em>${u}</em></div></label>`).join("")}</div></div>`;
  }
  function readNutri(form) {
    const o = {};
    NUTRI.forEach(([k]) => { const el = form.elements["nu_" + k]; const v = el && el.value.trim(); if (v) { const x = num(v); if (x >= 0) o[k] = x; } });
    return Object.keys(o).length ? o : null;
  }
  function nutriView(n) {
    if (!n || !NUTRI.some(([k]) => n[k] != null)) return "";
    return `<div class="k-nutriview"><small>${t("nu.title")} · ${t("nu.perServing")}</small>
      <div>${NUTRI.map(([k, u]) => `<div class="k-nutribox ${k}"><b>${n[k] != null ? nfmt(n[k]) : "–"}<i>${n[k] != null ? " " + u : ""}</i></b><span>${t("nu." + k)}</span></div>`).join("")}</div></div>`;
  }

  function confirmDel(btn, run) {
    if (btn.dataset.sure) { run(); return; }
    btn.dataset.sure = "1"; btn.classList.add("confirm");
    const old = btn.innerHTML; btn.textContent = t("kit.sure");
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.classList.remove("confirm"); btn.innerHTML = old; } }, 4000);
  }

  return { nutriFields, readNutri, nutriView, masonry, uid, esc, host, linkChips, goLink, xkey, extraField, wireCover, saveExtra, delExtra, copyExtra, photoCount, photoBadge, gallery, wireGallery, pad, keyOf, monthKey, store, url, putBlob, getBlob, delBlob, copyBlob, loadPhotos, applyPhoto, open, close, sheet, photoField, money, num, CURRENCIES, confirmDel };
})();
