// ---------- Kitaplık ----------
// PDF kitapları yükle, uygulamanın içinde oku, puanla, kapak koy, kaldığın sayfayı not et.
// localStorage "aurea.books": { items: [{ id, title, author, rating, status: want|reading|done, page, note, size, coverPos, at, opened }] }
// PDF'ler IndexedDB "files" deposunda "book:<id>", kapaklar "photos" deposunda "bookcover:<id>".
(() => {
  const K = AureaKit, esc = K.esc;
  const root = document.getElementById("books-root");
  const S = K.store("aurea.books", { items: [] });
  const db = S.data;
  const STATUS = ["reading", "want", "done"];
  let filter = "", q = "";
  const ckey = (id) => "bookcover:" + id, fkey = (id) => "book:" + id;
  const titleOf = (name) => name.replace(/\.pdf$/i, "").replace(/[_]+/g, " ").replace(/\s+-\s+/g, " – ").replace(/\s+/g, " ").trim();
  const mb = (b) => (b / 1048576).toLocaleString(I18N.locale(), { maximumFractionDigits: 1 }) + " MB";
  const lower = (s) => String(s || "").toLocaleLowerCase("tr");

  function cover(b, cls = "") {
    const u = K.url(ckey(b.id)), pos = b.coverPos || { x: 50, y: 50 };
    return u ? `<img class="${cls}" src="${u}" alt="" loading="lazy" style="object-position:${pos.x}% ${pos.y}%" />`
      : `<div class="b-gen ${cls}"><b>${esc(b.title)}</b>${b.author ? `<small>${esc(b.author)}</small>` : ""}</div>`;
  }

  // Kendi sıran: kartları sürükleyerek dizersin (seri kitaplar gibi). Sırası olmayanlar eklenme sırasıyla sona.
  function ensureOrder() {
    if (db.items.every((b) => typeof b.order === "number")) return;
    let n = Math.max(-1, ...db.items.filter((b) => typeof b.order === "number").map((b) => b.order));
    db.items.filter((b) => typeof b.order !== "number").sort((a, b) => a.at - b.at).forEach((b) => { b.order = ++n; });
    S.save();
  }
  const byOrder = (a, b) => a.order - b.order;

  async function render() {
    if (!root) return;
    ensureOrder();
    const counts = {};
    db.items.forEach((b) => { counts[b.status] = (counts[b.status] || 0) + 1; });
    const list = db.items.filter((b) => (!filter || (filter === "fav" ? b.fav : b.status === filter)) && (!q || lower(b.title).includes(q) || lower(b.author).includes(q)))
      .sort(byOrder);
    const reading = db.items.filter((b) => b.status === "reading").sort((a, b) => (b.opened || 0) - (a.opened || 0))[0];
    root.innerHTML = `
      ${reading ? `<button class="d-card b-continue" data-read="${reading.id}">
        <div class="b-mini">${cover(reading)}</div>
        <div><small>${t("bk.continue")}</small><b>${esc(reading.title)}</b>${reading.page ? `<span>${t("bk.atPage", { n: reading.page })}</span>` : ""}</div>
        <span class="btn-primary">${t("bk.read")} →</span></button>` : ""}
      <div class="k-toolbar">
        <div class="k-seg">
          <button class="${!filter ? "on" : ""}" data-filter="">${t("bk.all")} <span>${db.items.length}</span></button>
          ${STATUS.map((s) => `<button class="${filter === s ? "on" : ""}" data-filter="${s}">${t("bk.s." + s)} <span>${counts[s] || 0}</span></button>`).join("")}
          <button class="${filter === "fav" ? "on" : ""}" data-filter="fav">♥ ${t("bk.fav")} <span>${db.items.filter((b) => b.fav).length}</span></button>
        </div>
        <span class="k-total b-usage"></span>
        <label class="btn-primary b-upload">＋ ${t("bk.addPdf")}<input type="file" accept="application/pdf,.pdf" multiple hidden data-upload /></label>
      </div>
      ${db.items.length > 6 ? `<input class="search" type="search" data-search value="${esc(q)}" placeholder="${t("bk.search")}" />` : ""}
      
      <div class="b-shelf">
        ${list.length ? list.map((b) => `<button class="b-book" data-open="${b.id}">
          <div class="b-cover">${cover(b)}${b.fav ? `<span class="b-favbadge" aria-label="${t("bk.fav")}">♥</span>` : ""}${b.status === "done" ? `<span class="k-badge done">✓</span>` : b.status === "reading" ? `<span class="k-badge">${t("bk.s.reading")}</span>` : ""}</div>
          <b>${esc(b.title)}</b>${b.author ? `<small>${esc(b.author)}</small>` : ""}
          ${b.rating ? `<div class="stars small">${starsHTML(b.rating)}</div>` : ""}
        </button>`).join("") : `<div class="empty" style="grid-column:1/-1"><p>${t(!db.items.length ? "bk.empty" : filter === "fav" ? "bk.noneFav" : "bk.noneFilter")}</p></div>`}
      </div>`;
    if (navigator.storage && navigator.storage.estimate && db.items.length) {
      try { const e = await navigator.storage.estimate(); const el = root.querySelector(".b-usage"); if (el && e.usage) el.textContent = t("bk.usage", { n: mb(e.usage) }); } catch {}
    }
  }

  async function upload(files) {
    const pdfs = [...files].filter((f) => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name));
    if (!pdfs.length) return;
    const el = root.querySelector(".b-usage");
    let n = 0;
    for (const f of pdfs) {
      if (el) el.textContent = t("bk.uploading", { n: ++n, total: pdfs.length });
      ensureOrder();
      const b = { id: K.uid(), title: titleOf(f.name), author: "", rating: 0, status: "want", page: 0, note: "", size: f.size, at: Date.now(), coverPos: { x: 50, y: 50 },
        order: Math.max(-1, ...db.items.map((x) => x.order)) + 1 };
      try { await AureaDB.put("files", fkey(b.id), f); db.items.push(b); S.save(); }
      catch { alert(t("bk.uploadFail", { name: f.name })); }
    }
    filter = ""; render();
  }

  function detail(b) {
    const sh = K.open(`
      <div class="detail-bar"><div class="detail-tools"><button class="bubble-btn" data-edit aria-label="${t("edit")}">✎</button>
        <button class="bubble-btn del" data-del aria-label="${t("delete")}">✕</button></div><button class="close-x" data-close aria-label="${t("close")}">✕</button></div>
      <div class="b-detail">
        <label class="b-cover big b-coverpick" title="${t(K.url(ckey(b.id)) ? "bk.changeCover" : "bk.addCover")}">${cover(b)}
          <span class="b-coverhint">📷 ${t(K.url(ckey(b.id)) ? "bk.changeCover" : "bk.addCover")}</span>
          <input type="file" accept="image/*" hidden data-cover /></label>
        <div class="b-info">
          <h3>${esc(b.title)}</h3>${b.author ? `<p class="b-author">${esc(b.author)}</p>` : ""}
          <div class="stars rate b-rate">${starsHTML(b.rating, true)}</div>
          <button class="m-favbtn b-favbtn ${b.fav ? "on" : ""}" data-bfav>${b.fav ? "♥ " + t("bk.favOn") : "♡ " + t("bk.favOff")}</button>
          <div class="f-chips b-status">${STATUS.map((s) => `<button class="${b.status === s ? "on" : ""}" data-status="${s}">${t("bk.s." + s)}</button>`).join("")}</div>
          <label class="b-page"><span>${t("bk.page")}</span><input type="number" min="0" inputmode="numeric" value="${b.page || ""}" placeholder="–" data-page /></label>
          <p class="w-left">${b.size ? mb(b.size) + " · PDF" : ""}</p>
          <button class="btn-primary b-readbtn" data-read>📖 ${t("bk.read")}</button>
        </div>
      </div>
      <div class="detail-body">
        <h4>${t("bk.notes")}</h4>
        <textarea class="d-notes b-notes" rows="5" data-note placeholder="${t("bk.notesPh")}">${esc(b.note || "")}</textarea>
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    sh.querySelector("[data-edit]").onclick = () => form(b);
    sh.querySelector("[data-read]").onclick = () => read(b);
    // Kapağa dokun → fotoğraf seç → hemen kaydedilir, rafta da görünür
    sh.querySelector("[data-cover]").addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const box = sh.querySelector(".b-coverpick");
      box.classList.add("busy");
      try {
        await K.putBlob("photos", ckey(b.id), await shrinkImage(f, 1000));
        b.coverPos = { x: 50, y: 50 }; S.save(); render(); detail(b);
      } catch { box.classList.remove("busy"); alert(t("bk.coverFail")); }
    });
    sh.querySelector(".b-rate").addEventListener("click", (e) => { const s = e.target.closest("[data-star]"); if (!s) return; b.rating = +s.dataset.star === b.rating ? 0 : +s.dataset.star; S.save(); render(); sh.querySelector(".b-rate").innerHTML = starsHTML(b.rating, true); });
    sh.querySelector("[data-bfav]").onclick = (e) => {
      b.fav = !b.fav; S.save(); render();
      e.currentTarget.classList.toggle("on", b.fav);
      e.currentTarget.textContent = b.fav ? "♥ " + t("bk.favOn") : "♡ " + t("bk.favOff");
    };
    sh.querySelector(".b-status").addEventListener("click", (e) => { const s = e.target.closest("[data-status]"); if (!s) return; b.status = s.dataset.status; S.save(); render(); sh.querySelectorAll("[data-status]").forEach((x) => x.classList.toggle("on", x === s)); });
    sh.querySelector("[data-page]").addEventListener("change", (e) => { b.page = Math.max(0, Math.round(+e.target.value || 0)); S.save(); render(); });
    let tm; sh.querySelector("[data-note]").addEventListener("input", (e) => { clearTimeout(tm); tm = setTimeout(() => { b.note = e.target.value; S.save(); }, 400); });
    const del = sh.querySelector("[data-del]");
    del.onclick = () => K.confirmDel(del, async () => {
      db.items = db.items.filter((y) => y.id !== b.id); S.save();
      await AureaDB.del("files", fkey(b.id)); await K.delBlob("photos", ckey(b.id)); K.close(); render();
    });
  }

  function form(b) {
    const sh = K.open(`
      <form class="kit-form">
        <h3>${t("bk.edit")}</h3>
        <div class="k-photo-slot b-coverslot"></div>
        <label><span>${t("bk.title")}</span><input name="title" required value="${esc(b.title)}" autocomplete="off" /></label>
        <label><span>${t("bk.author")}</span><input name="author" value="${esc(b.author || "")}" autocomplete="off" /></label>
        <label class="b-replace"><span>${t("bk.replacePdf")}</span><input name="pdf" type="file" accept="application/pdf,.pdf" /></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const ph = K.photoField(f.querySelector(".k-photo-slot"), { src: K.url(ckey(b.id)), pos: b.coverPos, ratio: "2 / 3", label: t("bk.addCover") });
    f.querySelector("[data-cancel]").onclick = () => detail(b);
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      b.title = f.elements.title.value.trim() || b.title;
      b.author = f.elements.author.value.trim();
      b.coverPos = ph.get().pos;
      const pdf = f.elements.pdf.files[0];
      if (pdf) { await AureaDB.put("files", fkey(b.id), pdf); b.size = pdf.size; }
      await K.applyPhoto(ckey(b.id), ph.get());
      S.save(); render(); detail(b);
    });
  }

  let readerURL = "";
  async function read(b) {
    const blob = await AureaDB.get("files", fkey(b.id));
    if (!blob) { alert(t("bk.missing")); return; }
    if (readerURL) URL.revokeObjectURL(readerURL);
    readerURL = URL.createObjectURL(blob.type ? blob : new Blob([blob], { type: "application/pdf" }));
    b.opened = Date.now();
    if (b.status === "want") b.status = "reading";
    S.save(); render();
    // iPad / iPhone: tam ekran okuma modu (iOS'ta iframe yalnızca kapağı gösteriyor)
    if (document.documentElement.dataset.device && window.AureaReader) {
      K.close();
      AureaReader.open({ title: b.title, blob, page: b.page || 1,
        onPage: (n) => { b.page = n; S.save(); },
        onClose: () => { render(); detail(b); } });
      return;
    }
    const src = readerURL + (b.page ? `#page=${b.page}` : "");
    const sh = K.open(`
      <div class="b-reader">
        <header>
          <button class="bubble-btn" data-back aria-label="${t("back")}">‹</button>
          <b>${esc(b.title)}</b>
          <label class="b-page"><span>${t("bk.pageShort")}</span><input type="number" min="0" inputmode="numeric" value="${b.page || ""}" placeholder="–" data-page /></label>
          <a class="btn-ghost" href="${readerURL}" target="_blank" rel="noopener">${t("bk.newTab")}</a>
          <button class="close-x" data-close aria-label="${t("close")}">✕</button>
        </header>
        <iframe src="${src}" title="${esc(b.title)}"></iframe>
      </div>`, "b-reader-sheet");
    sh.querySelector("[data-close]").onclick = K.close;
    sh.querySelector("[data-back]").onclick = () => detail(b);
    sh.querySelector("[data-page]").addEventListener("change", (e) => {
      b.page = Math.max(0, Math.round(+e.target.value || 0)); S.save(); render();
      if (b.page) sh.querySelector("iframe").src = readerURL + "#page=" + b.page;
    });
  }

  // ---- sürükleyerek sıralama ----
  // Fare: tutup sürükle. Dokunmatik: kısa basılı tut, sonra sürükle (kaydırma bozulmasın diye).
  let drag = null, justDragged = false;
  function startDrag(card, e) {
    const r = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.className = "b-book b-ghost";
    Object.assign(ghost.style, { width: r.width + "px", left: r.left + "px", top: r.top + "px" });
    document.body.appendChild(ghost);
    card.classList.add("b-placeholder");
    drag.card = card; drag.ghost = ghost; drag.dx = e.clientX - r.left; drag.dy = e.clientY - r.top; drag.on = true;
    if (navigator.vibrate) try { navigator.vibrate(15); } catch {}
  }
  function moveDrag(e) {
    const { ghost, card } = drag;
    ghost.style.left = e.clientX - drag.dx + "px";
    ghost.style.top = e.clientY - drag.dy + "px";
    ghost.style.display = "none";
    const over = document.elementFromPoint(e.clientX, e.clientY);
    ghost.style.display = "";
    const target = over && over.closest(".b-shelf .b-book");
    if (target && target !== card) {
      const tr = target.getBoundingClientRect();
      const after = e.clientX > tr.left + tr.width / 2;
      target.parentNode.insertBefore(card, after ? target.nextSibling : target);
    }
    // kenara gelince sayfayı kaydır
    const edge = 70;
    if (e.clientY < edge) window.scrollBy(0, -12); else if (e.clientY > innerHeight - edge) window.scrollBy(0, 12);
  }
  function endDrag() {
    if (!drag) return;
    clearTimeout(drag.timer);
    if (drag.on) {
      drag.ghost.remove();
      drag.card.classList.remove("b-placeholder");
      // Görünen kartların yeni sırası; filtre/arama varsa gizli kitapların yerleri korunur
      const ids = [...root.querySelectorAll(".b-shelf .b-book")].map((x) => x.dataset.open);
      const shown = ids.map((id) => db.items.find((b) => b.id === id));
      const slots = shown.map((b) => b.order).sort((a, b) => a - b);
      shown.forEach((b, i) => { b.order = slots[i]; });
      S.save();
      justDragged = true; setTimeout(() => { justDragged = false; }, 50);
      render();
    }
    drag = null;
  }
  if (root) {
    root.addEventListener("pointerdown", (e) => {
      const card = e.target.closest(".b-shelf .b-book");
      if (!card || e.button > 0 || root.querySelectorAll(".b-shelf .b-book").length < 2) return;
      drag = { x: e.clientX, y: e.clientY, touch: e.pointerType !== "mouse", on: false };
      if (drag.touch) drag.timer = setTimeout(() => { if (drag && !drag.on) startDrag(card, { clientX: drag.x, clientY: drag.y }); }, 350);
      drag.cardEl = card;
    });
    window.addEventListener("pointermove", (e) => {
      if (!drag) return;
      if (!drag.on) {
        const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
        if (drag.touch) { if (moved > 10) { clearTimeout(drag.timer); drag = null; } return; } // kaydırıyor
        if (moved > 6) startDrag(drag.cardEl, e); else return;
      }
      e.preventDefault();
      moveDrag(e);
    });
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", () => { if (drag && !drag.on) { clearTimeout(drag.timer); drag = null; } else endDrag(); });
    // dokunmatikte sürüklerken sayfa kaymasın
    window.addEventListener("touchmove", (e) => { if (drag && drag.on) e.preventDefault(); }, { passive: false });
    root.addEventListener("contextmenu", (e) => { if (e.target.closest(".b-shelf .b-book")) e.preventDefault(); });

    root.addEventListener("click", (e) => {
      if (justDragged) { e.preventDefault(); e.stopPropagation(); return; }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.filter != null) { filter = b.dataset.filter; render(); }
      else if (b.dataset.open) detail(db.items.find((x) => x.id === b.dataset.open));
      else if (b.dataset.read) read(db.items.find((x) => x.id === b.dataset.read));
    });
    root.addEventListener("change", (e) => { if (e.target.matches("[data-upload]")) { upload(e.target.files); e.target.value = ""; } });
    root.addEventListener("input", (e) => {
      if (!e.target.matches("[data-search]")) return;
      q = lower(e.target.value.trim());
      const pos = e.target.selectionStart;
      render().then(() => { const s = root.querySelector("[data-search]"); if (s) { s.focus(); s.setSelectionRange(pos, pos); } });
    });
    // PDF'leri sayfaya sürükleyip bırakarak da yükleyebilirsin
    const view = document.getElementById("view-books");
    if (view) {
      view.addEventListener("dragover", (e) => { if ([...(e.dataTransfer.types || [])].includes("Files")) { e.preventDefault(); view.classList.add("b-drop"); } });
      view.addEventListener("dragleave", (e) => { if (e.target === view) view.classList.remove("b-drop"); });
      view.addEventListener("drop", (e) => { e.preventDefault(); view.classList.remove("b-drop"); upload(e.dataTransfer.files); });
    }
  }
  window.AureaBooks = {
    list: () => db.items.map((b) => ({ ...b })),
    open: (id) => { const b = db.items.find((x) => x.id === id); if (b) read(b); return !!b; },
    detail: (id) => { const b = db.items.find((x) => x.id === id); if (b) detail(b); return !!b; },
  };
  window.renderBooks = render;
  K.loadPhotos("bookcover:").then(render);
  render();
})();
