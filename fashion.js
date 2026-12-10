// ---------- Moda: gardırop, kombinler, sana yakışanlar ----------
// localStorage "aurea.fashion": { items: [{ id, name, cat, color, seasons: [], note, fav, photoPos, at }],
//   outfits: [{ id, name, items: [id], occasion, note, rating, at }], palette: ["#hex"] }
// Kıyafet fotoğrafları IndexedDB "photos" deposunda "cloth:<id>" anahtarıyla.
(() => {
  const K = AureaKit, esc = K.esc;
  const root = document.getElementById("fashion-root");
  const S = K.store("aurea.fashion", { items: [], outfits: [], palette: [] });
  const db = S.data;
  const CATS = ["ust", "alt", "elbise", "dis", "ayakkabi", "canta", "aksesuar", "diger"];
  const SEASONS = ["ilkbahar", "yaz", "sonbahar", "kis"];
  const OCC = ["gunluk", "is", "davet", "gece", "spor", "tatil"];
  let tab = "wardrobe", cat = "", favOnly = false;
  const pkey = (id) => "cloth:" + id;
  const item = (id) => db.items.find((x) => x.id === id);
  const img = (x, cls = "") => K.url(pkey(x.id)) ? `<img class="${cls}" src="${K.url(pkey(x.id))}" alt="" loading="lazy" style="object-position:${(x.photoPos || {}).x ?? 50}% ${(x.photoPos || {}).y ?? 50}%" />` : `<span class="m-noimg">${esc(x.name.slice(0, 1).toUpperCase())}</span>`;

  function collage(o) {
    const its = o.items.map(item).filter(Boolean).slice(0, 4);
    return `<div class="m-collage n${its.length}">${its.map((x) => `<div>${img(x)}</div>`).join("")}</div>`;
  }

  function render() {
    if (!root) return;
    const counts = {};
    db.items.forEach((x) => { counts[x.cat] = (counts[x.cat] || 0) + 1; });
    let body = "";
    if (tab === "wardrobe") {
      const list = db.items.filter((x) => (!cat || x.cat === cat) && (!favOnly || x.fav)).sort((a, b) => CATS.indexOf(a.cat) - CATS.indexOf(b.cat) || b.at - a.at);
      body = `
        <div class="f-chips m-filter">
          <button class="${!cat && !favOnly ? "on" : ""}" data-cat="">${t("m.all")} <span>${db.items.length}</span></button>
          <button class="${favOnly ? "on" : ""}" data-fav>♥ ${t("m.suits")}</button>
          ${CATS.filter((c) => counts[c]).map((c) => `<button class="${cat === c ? "on" : ""}" data-cat="${c}">${t("m.cat." + c)} <span>${counts[c]}</span></button>`).join("")}
        </div>
        <div class="cards k-cards m-cards">
          ${list.length ? list.map((x) => `<button class="card k-card m-card" data-item="${x.id}">
            <div class="card-art">${img(x)}${x.fav ? `<span class="k-badge">♥</span>` : ""}</div>
            <div class="card-body"><h3 class="card-name">${esc(x.name)}</h3><div class="card-meta"><span>${t("m.cat." + x.cat)}</span>${x.color ? `<span>${esc(x.color)}</span>` : ""}</div></div>
          </button>`).join("") : `<div class="empty" style="grid-column:1/-1"><p>${t(db.items.length ? "m.noneFilter" : "m.empty")}</p></div>`}
        </div>`;
    } else if (tab === "outfits") {
      const list = db.outfits.slice().sort((a, b) => (b.rating || 0) - (a.rating || 0) || b.at - a.at);
      body = `<div class="cards k-cards m-cards">
        ${list.length ? list.map((o) => `<button class="card k-card m-card" data-outfit="${o.id}">
          <div class="card-art">${collage(o)}</div>
          <div class="card-body"><h3 class="card-name">${esc(o.name || t("m.outfit"))}</h3>
            ${o.rating ? `<div class="stars small">${starsHTML(o.rating)}</div>` : ""}
            <div class="card-meta">${o.occasion ? `<span>${t("m.occ." + o.occasion)}</span>` : ""}<span>${t("m.nPieces", { n: o.items.length })}</span></div></div>
        </button>`).join("") : `<div class="empty" style="grid-column:1/-1"><p>${t(db.items.length >= 2 ? "m.noOutfits" : "m.needItems")}</p></div>`}
      </div>`;
    } else {
      body = `
        <section class="d-card">
          <div class="d-head"><h3>${t("m.palette")}</h3></div>
          <p class="w-left">${t("m.paletteHint")}</p>
          <div class="m-palette">
            ${db.palette.map((c, i) => `<span class="m-swatch" style="--c:${esc(c)}"><i></i><small>${esc(c)}</small><button class="tag-x" data-rmcolor="${i}" aria-label="${t("delete")}">✕</button></span>`).join("")}
            <label class="m-swatch add"><input type="color" data-addcolor value="#7b1e3a" /><i>＋</i><small>${t("m.addColor")}</small></label>
          </div>
        </section>
        <section class="d-card">
          <div class="d-head"><h3>${t("m.suitsTitle")}</h3></div>
          ${db.items.some((x) => x.fav) ? `<div class="m-strip">${db.items.filter((x) => x.fav).map((x) => `<button class="m-thumb" data-item="${x.id}" title="${esc(x.name)}">${img(x)}</button>`).join("")}</div>` : `<p class="w-left">${t("m.suitsHint")}</p>`}
        </section>`;
    }
    root.innerHTML = `
      <div class="k-toolbar">
        <div class="k-seg">${["wardrobe", "outfits", "style"].map((x) => `<button class="${tab === x ? "on" : ""}" data-tab="${x}">${t("m.tab." + x)}${x === "wardrobe" ? ` <span>${db.items.length}</span>` : x === "outfits" ? ` <span>${db.outfits.length}</span>` : ""}</button>`).join("")}</div>
        <span class="k-total"></span>
        ${tab === "style" ? "" : `<button class="btn-primary" data-new>＋ ${t(tab === "outfits" ? "m.newOutfit" : "m.newItem")}</button>`}
      </div>
      ${body}`;
    const notes = document.querySelector("#view-fashion .page-notes");
    if (notes) notes.hidden = tab !== "style";
  }

  // ---- kıyafet ----
  function itemDetail(x) {
    const src = K.url(pkey(x.id)), pos = x.photoPos || { x: 50, y: 50 };
    const used = db.outfits.filter((o) => o.items.includes(x.id));
    const sh = K.open(`
      <div class="detail-bar"><div class="detail-tools"><button class="bubble-btn" data-edit aria-label="${t("edit")}">✎</button>
        <button class="bubble-btn del" data-del aria-label="${t("delete")}">✕</button></div><button class="close-x" data-close aria-label="${t("close")}">✕</button></div>
      ${src ? `<img class="detail-photo m-tall" src="${src}" alt="" style="object-position:${pos.x}% ${pos.y}%" />` : ""}
      <div class="detail-head ${src ? "has-photo" : ""}">
        <div class="detail-tags"><span>${t("m.cat." + x.cat)}</span>${(x.seasons || []).map((s) => `<span>${t("m.season." + s)}</span>`).join("")}</div>
        <h3>${esc(x.name)}</h3>${x.color ? `<p class="w-left">${esc(x.color)}</p>` : ""}
        <button class="m-favbtn ${x.fav ? "on" : ""}" data-fav>${x.fav ? "♥ " + t("m.suitsOn") : "♡ " + t("m.suitsOff")}</button>
      </div>
      <div class="detail-body">
        ${x.note ? `<h4>${t("m.note")}</h4><p class="notes">${esc(x.note)}</p>` : ""}
        <h4>${t("m.usedIn")}</h4>
        ${used.length ? `<div class="m-strip">${used.map((o) => `<button class="m-thumb wide" data-outfit="${o.id}" title="${esc(o.name || "")}">${collage(o)}</button>`).join("")}</div>` : `<p class="w-left">${t("m.notUsed")}</p>`}
        <div class="detail-actions"><button class="btn-primary" data-combo>＋ ${t("m.comboWith")}</button></div>
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    sh.querySelector("[data-edit]").onclick = () => itemForm(x);
    sh.querySelector("[data-fav]").onclick = () => { x.fav = !x.fav; S.save(); render(); itemDetail(x); };
    sh.querySelector("[data-combo]").onclick = () => outfitForm(null, [x.id]);
    sh.querySelectorAll("[data-outfit]").forEach((b) => (b.onclick = () => outfitDetail(db.outfits.find((o) => o.id === b.dataset.outfit))));
    const del = sh.querySelector("[data-del]");
    del.onclick = () => K.confirmDel(del, async () => {
      db.items = db.items.filter((y) => y.id !== x.id);
      db.outfits.forEach((o) => { o.items = o.items.filter((i) => i !== x.id); });
      db.outfits = db.outfits.filter((o) => o.items.length);
      S.save(); await K.delBlob("photos", pkey(x.id)); K.close(); render();
    });
  }
  function itemForm(x) {
    const isNew = !x;
    x = x || { name: "", cat: cat || "ust", color: "", seasons: [], note: "", fav: false };
    const sh = K.open(`
      <form class="kit-form">
        <h3>${isNew ? t("m.newItem") : t("m.editItem")}</h3>
        <div class="k-photo-slot"></div>
        <label><span>${t("m.name")}</span><input name="name" required value="${esc(x.name)}" placeholder="${t("m.namePh")}" autocomplete="off" /></label>
        <div><span class="field-label">${t("m.catLabel")}</span>
          <div class="f-chips">${CATS.map((c) => `<label><input type="radio" name="cat" value="${c}" ${c === x.cat ? "checked" : ""} /><span>${t("m.cat." + c)}</span></label>`).join("")}</div></div>
        <label><span>${t("m.color")}</span><input name="color" value="${esc(x.color || "")}" placeholder="${t("m.colorPh")}" autocomplete="off" /></label>
        <div><span class="field-label">${t("m.seasons")}</span>
          <div class="f-chips">${SEASONS.map((s) => `<label><input type="checkbox" name="season" value="${s}" ${(x.seasons || []).includes(s) ? "checked" : ""} /><span>${t("m.season." + s)}</span></label>`).join("")}</div></div>
        <label class="m-check"><input type="checkbox" name="fav" ${x.fav ? "checked" : ""} /> <span>♥ ${t("m.suitsOn")}</span></label>
        <label><span>${t("m.note")}</span><textarea name="note" rows="3" placeholder="${t("m.notePh")}">${esc(x.note || "")}</textarea></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const ph = K.photoField(f.querySelector(".k-photo-slot"), { src: isNew ? "" : K.url(pkey(x.id)), pos: x.photoPos, ratio: "3 / 4" });
    f.querySelector("[data-cancel]").onclick = () => (isNew ? K.close() : itemDetail(x));
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const el = f.elements;
      const d = { name: el.name.value.trim(), cat: el.cat.value || "diger", color: el.color.value.trim(), seasons: [...f.querySelectorAll("input[name=season]:checked")].map((i) => i.value),
        fav: el.fav.checked, note: el.note.value.trim(), photoPos: ph.get().pos };
      if (!d.name) return;
      let it = x;
      if (isNew) { it = { id: K.uid(), at: Date.now(), ...d }; db.items.push(it); } else Object.assign(it, d);
      await K.applyPhoto(pkey(it.id), ph.get());
      S.save(); render(); itemDetail(it);
    });
  }

  // ---- kombin ----
  function outfitDetail(o) {
    const its = o.items.map(item).filter(Boolean);
    const sh = K.open(`
      <div class="detail-bar"><div class="detail-tools"><button class="bubble-btn" data-edit aria-label="${t("edit")}">✎</button>
        <button class="bubble-btn del" data-del aria-label="${t("delete")}">✕</button></div><button class="close-x" data-close aria-label="${t("close")}">✕</button></div>
      <div class="detail-head">
        ${o.occasion ? `<div class="detail-tags"><span>${t("m.occ." + o.occasion)}</span></div>` : ""}
        <h3>${esc(o.name || t("m.outfit"))}</h3>
        ${o.rating ? `<div class="stars">${starsHTML(o.rating)}</div>` : ""}
      </div>
      <div class="detail-body">
        <div class="m-pieces">${its.map((x) => `<button class="m-piece" data-item="${x.id}"><div>${img(x)}</div><small>${esc(x.name)}</small></button>`).join("")}</div>
        ${o.note ? `<h4>${t("m.note")}</h4><p class="notes">${esc(o.note)}</p>` : ""}
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    sh.querySelector("[data-edit]").onclick = () => outfitForm(o);
    sh.querySelectorAll("[data-item]").forEach((b) => (b.onclick = () => itemDetail(item(b.dataset.item))));
    const del = sh.querySelector("[data-del]");
    del.onclick = () => K.confirmDel(del, () => { db.outfits = db.outfits.filter((y) => y.id !== o.id); S.save(); K.close(); render(); });
  }
  function outfitForm(o, pre = []) {
    const isNew = !o;
    o = o || { name: "", items: pre, occasion: "", note: "", rating: 0 };
    let rating = o.rating || 0;
    const sel = new Set(o.items);
    const groups = CATS.map((c) => [c, db.items.filter((x) => x.cat === c)]).filter(([, l]) => l.length);
    const sh = K.open(`
      <form class="kit-form">
        <h3>${isNew ? t("m.newOutfit") : t("m.editOutfit")}</h3>
        <div class="m-preview"></div>
        <label><span>${t("m.outfitName")}</span><input name="name" value="${esc(o.name || "")}" placeholder="${t("m.outfitPh")}" autocomplete="off" /></label>
        <div><span class="field-label">${t("m.pick")}</span>
          ${groups.length ? groups.map(([c, l]) => `<div class="m-pickgroup"><small>${t("m.cat." + c)}</small><div class="m-pickrow">${l.map((x) => `<label class="m-pick"><input type="checkbox" name="it" value="${x.id}" ${sel.has(x.id) ? "checked" : ""} /><div>${img(x)}</div><small>${esc(x.name)}</small></label>`).join("")}</div></div>`).join("") : `<p class="w-left">${t("m.needItems")}</p>`}</div>
        <div><span class="field-label">${t("m.occasion")}</span>
          <div class="f-chips">${OCC.map((c) => `<label><input type="radio" name="occ" value="${c}" ${c === o.occasion ? "checked" : ""} /><span>${t("m.occ." + c)}</span></label>`).join("")}</div></div>
        <div class="rating-field"><span class="field-label">${t("r.rating")}</span><div class="stars rate m-rate">${starsHTML(rating, true)}</div></div>
        <label><span>${t("m.note")}</span><textarea name="note" rows="2" placeholder="${t("m.outfitNotePh")}">${esc(o.note || "")}</textarea></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const prev = () => { const ids = [...f.querySelectorAll("input[name=it]:checked")].map((i) => i.value); f.querySelector(".m-preview").innerHTML = ids.length ? collage({ items: ids }) : `<span class="w-left">${t("m.pickHint")}</span>`; };
    prev();
    f.addEventListener("change", (e) => { if (e.target.name === "it") prev(); });
    f.querySelector(".m-rate").addEventListener("click", (e) => { const b = e.target.closest("[data-star]"); if (!b) return; rating = +b.dataset.star === rating ? 0 : +b.dataset.star; f.querySelector(".m-rate").innerHTML = starsHTML(rating, true); });
    f.querySelector("[data-cancel]").onclick = () => (isNew ? K.close() : outfitDetail(o));
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const ids = [...f.querySelectorAll("input[name=it]:checked")].map((i) => i.value);
      if (ids.length < 1) { f.querySelector(".m-preview").classList.add("shake"); return; }
      const occ = f.querySelector("input[name=occ]:checked");
      const d = { name: f.elements.name.value.trim(), items: ids, occasion: occ ? occ.value : "", note: f.elements.note.value.trim(), rating };
      let it = o;
      if (isNew) { it = { id: K.uid(), at: Date.now(), ...d }; db.outfits.push(it); } else Object.assign(it, d);
      S.save(); tab = "outfits"; render(); outfitDetail(it);
    });
  }

  if (root) {
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.tab) { tab = b.dataset.tab; render(); }
      else if (b.dataset.cat != null) { cat = b.dataset.cat; favOnly = false; render(); }
      else if (b.dataset.fav != null) { favOnly = !favOnly; cat = ""; render(); }
      else if (b.dataset.new != null) (tab === "outfits" ? outfitForm(null) : itemForm(null));
      else if (b.dataset.item) itemDetail(item(b.dataset.item));
      else if (b.dataset.outfit) outfitDetail(db.outfits.find((o) => o.id === b.dataset.outfit));
      else if (b.dataset.rmcolor != null) { db.palette.splice(+b.dataset.rmcolor, 1); S.save(); render(); }
    });
    root.addEventListener("change", (e) => {
      if (e.target.matches("[data-addcolor]")) { if (!db.palette.includes(e.target.value)) db.palette.push(e.target.value); S.save(); render(); }
    });
  }
  window.AureaFashion = { counts: () => ({ items: db.items.length, outfits: db.outfits.length }) };
  window.renderFashion = render;
  K.loadPhotos("cloth:").then(render);
  render();
})();
