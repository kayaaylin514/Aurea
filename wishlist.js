// ---------- Wishlist ----------
// Tarif kartları gibi fotoğraflı kartlar: ürün adı, fiyat, satın alma linkleri, not, öncelik; "Aldım" ile işaretlenir.
// localStorage "aurea.wishlist": { items: [{ id, name, price, cur, links: [url], note, prio (1-3), bought, tags: [tagId], photoPos, at }],
//   tags: [{ id, name }], fashionTags: [tagId] }  Etiketler sadece üstteki filtrede görünür, kartlarda görünmez.
// Moda sayfasındaki "Alınabilir" listesi de bu ürünleri kullanır (tek kayıt, iki yerde görünür):
//   inFashion: Moda > Alınabilir'de görünsün mü (yoksa moda etiketlerinden biri varsa evet),
//   inWishlist: Wishlist'te görünsün mü (yoksa evet). cat ve clothId alanları Moda'dan gelir.
// Fotoğraflar IndexedDB "photos" deposunda "wish:<id>" anahtarıyla.
(() => {
  const K = AureaKit, esc = K.esc;
  const root = document.getElementById("wishlist-root");
  const S = K.store("aurea.wishlist", { items: [] });
  const db = S.data;
  if (!db.tags) { db.tags = t("wl.defTags").map((name) => ({ id: K.uid(), name })); S.save(); }
  // Moda etiketleri: bu etiketlerden biri olan ürünler kendiliğinden Moda > Alınabilir'e de düşer
  if (!db.fashionTags) {
    const names = [...I18N.tl("tr", "wl.defFashion"), ...I18N.tl("en", "wl.defFashion")].map((n) => n.toLocaleLowerCase("tr"));
    db.fashionTags = db.tags.filter((g) => names.includes(g.name.toLocaleLowerCase("tr"))).map((g) => g.id);
    S.save();
  }
  const isFashionTag = (id) => db.fashionTags.includes(id);
  const hasFashionTag = (tags) => (tags || []).some(isFashionTag);
  const inFashion = (x) => (x.inFashion != null ? x.inFashion : hasFashionTag(x.tags));
  const inWish = (x) => x.inWishlist !== false;
  let filter = "want"; // want | bought | all
  let tagF = "", editTags = false;
  const tagName = (id) => (db.tags.find((g) => g.id === id) || {}).name;
  const pkey = (id) => "wish:" + id;
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  const fixURL = (u) => { u = u.trim(); if (!u) return ""; return /^https?:\/\//i.test(u) ? u : "https://" + u; };

  function render() {
    if (!root) return;
    const all = db.items.filter(inWish);
    const want = all.filter((x) => !x.bought), bought = all.filter((x) => x.bought);
    const base = filter === "want" ? want : filter === "bought" ? bought : all;
    if (tagF && !db.tags.some((g) => g.id === tagF)) tagF = "";
    const list = base.filter((x) => !tagF || (x.tags || []).includes(tagF)).slice().sort((a, b) => (b.prio || 1) - (a.prio || 1) || b.at - a.at);
    // para birimlerine göre toplam
    const totals = {};
    want.forEach((x) => { if (x.price) totals[x.cur || "EUR"] = (totals[x.cur || "EUR"] || 0) + x.price; });
    root.innerHTML = `
      <div class="k-toolbar">
        <div class="k-seg">${["want", "bought", "all"].map((f) => `<button class="${filter === f ? "on" : ""}" data-filter="${f}">${t("wl.f." + f)} <span>${f === "want" ? want.length : f === "bought" ? bought.length : db.items.length}</span></button>`).join("")}</div>
        <span class="k-total">${Object.keys(totals).length ? t("wl.total", { n: Object.entries(totals).map(([c, v]) => K.money(v, c)).join(" + ") }) : ""}</span>
        <button class="btn-primary" data-new>＋ ${t("wl.add")}</button>
      </div>
      <div class="f-chips m-filter wl-tags">
        <button class="${tagF ? "" : "on"}" data-tagf="">${t("wl.allTags")} <span>${base.length}</span></button>
        ${db.tags.map((g) => { const n = base.filter((x) => (x.tags || []).includes(g.id)).length; return `<button class="${tagF === g.id ? "on" : ""}" data-tagf="${g.id}">${esc(g.name)} <span>${n}</span></button>`; }).join("")}
        <button class="wl-tagedit ${editTags ? "on" : ""}" data-edittags>✎ ${t("wl.editTags")}</button>
      </div>
      ${editTags ? `<section class="d-card wl-tagpanel">
        <div class="wl-taglist">${db.tags.map((g) => `<div class="wl-tagrow"><input data-tagname="${g.id}" value="${esc(g.name)}" aria-label="${t("wl.tagName")}" /><button class="wl-fashtag ${isFashionTag(g.id) ? "on" : ""}" data-tagfashion="${g.id}" title="${t("wl.fashionTag")}" aria-pressed="${isFashionTag(g.id)}">👗</button><span class="wl-tagn">${all.filter((x) => (x.tags || []).includes(g.id)).length}</span><button class="tag-x" data-tagdel="${g.id}" aria-label="${t("delete")}">✕</button></div>`).join("")}</div>
        <form class="wl-tagadd" data-tagadd><input name="tag" placeholder="${t("wl.newTagPh")}" autocomplete="off" /><button class="btn-primary" type="submit">＋ ${t("wl.addTag")}</button></form>
        <p class="w-left">${t("wl.tagsHint")}</p>
      </section>` : ""}
      <div class="cards k-cards">
        ${list.length ? list.map((x) => `
          <button class="card k-card ${x.bought ? "bought" : ""}" data-open="${x.id}">
            <div class="card-art">${K.url(pkey(x.id)) ? `<img src="${K.url(pkey(x.id))}" alt="" loading="lazy" style="object-position:${(x.photoPos || {}).x ?? 50}% ${(x.photoPos || {}).y ?? 50}%" />` : ""}
              ${K.photoBadge(pkey(x.id), x.extra)}${x.prio === 3 ? `<span class="k-badge">♥ ${t("wl.p3")}</span>` : ""}${x.bought ? `<span class="k-badge done">✓ ${t("wl.bought")}</span>` : ""}</div>
            <div class="card-body">
              <h3 class="card-name">${esc(x.name)}</h3>
              <div class="card-meta">${x.price ? `<span class="k-price">${K.money(x.price, x.cur)}</span>` : ""}${K.linkChips(x.links)}</div>
            </div>
          </button>`).join("")
        : `<div class="empty" style="grid-column:1/-1"><p>${t(tagF && base.length ? "wl.emptyTag" : filter === "bought" ? "wl.emptyBought" : "wl.empty")}</p></div>`}
      </div>`;
  }

  function detail(x) {
    const src = K.url(pkey(x.id)), pos = x.photoPos || { x: 50, y: 50 };
    const sh = K.open(`
      <div class="detail-bar"><div class="detail-tools"><button class="bubble-btn" data-edit title="${t("edit")}" aria-label="${t("edit")}">✎</button>
        <button class="bubble-btn del" data-del title="${t("delete")}" aria-label="${t("delete")}">✕</button></div>
        <button class="close-x" data-close aria-label="${t("close")}">✕</button></div>
      ${K.gallery(pkey(x.id), x.extra, { pos })}
      <div class="detail-head ${src ? "has-photo" : ""}">
        ${x.prio || (x.tags || []).length || inFashion(x) ? `<div class="detail-tags">${x.prio ? `<span>${t("wl.p" + x.prio)}</span>` : ""}${(x.tags || []).map(tagName).filter(Boolean).map((n) => `<span>${esc(n)}</span>`).join("")}${inFashion(x) ? `<span>👗 ${t("wl.alsoFashion")}</span>` : ""}</div>` : ""}
        <h3>${esc(x.name)}</h3>
        ${x.price ? `<p class="k-bigprice">${K.money(x.price, x.cur)}</p>` : ""}
      </div>
      <div class="detail-body">
        ${(x.links || []).length ? `<h4>${t("wl.links")}</h4><div class="k-links">${x.links.map((u) => `<a class="btn-primary k-link" href="${esc(u)}" target="_blank" rel="noopener">🛍 ${esc(host(u))}</a>`).join("")}</div>` : ""}
        ${x.note ? `<h4>${t("wl.note")}</h4><p class="notes">${esc(x.note)}</p>` : ""}
        <div class="detail-actions"><button class="${x.bought ? "btn-ghost" : "btn-primary"}" data-toggle>${x.bought ? t("wl.unbuy") : "✓ " + t("wl.buy")}</button></div>
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    K.wireGallery(sh);
    sh.querySelector("[data-edit]").onclick = () => form(x);
    const del = sh.querySelector("[data-del]");
    // Moda'da da görünüyorsa sadece Wishlist'ten kaldır; değilse tamamen sil
    del.onclick = () => K.confirmDel(del, async () => {
      if (inFashion(x)) x.inWishlist = false;
      else { db.items = db.items.filter((y) => y.id !== x.id); await K.delBlob("photos", pkey(x.id)); await K.delExtra(pkey(x.id), x.extra); }
      S.save(); K.close(); render();
    });
    sh.querySelector("[data-toggle]").onclick = () => { x.bought = !x.bought; S.save(); render(); detail(x); };
  }

  function form(x) {
    const isNew = !x;
    x = x || { name: "", price: 0, cur: "EUR", links: [""], note: "", prio: 2, tags: tagF ? [tagF] : [] };
    const links = (x.links && x.links.length ? x.links : [""]);
    const sh = K.open(`
      <form class="kit-form">
        <h3>${isNew ? t("wl.add") : t("wl.edit")}</h3>
        <div class="k-photo-slot"></div><div class="k-extra-slot"></div>
        <label><span>${t("wl.name")}</span><input name="name" required value="${esc(x.name)}" autocomplete="off" /></label>
        <div class="row">
          <label class="grow"><span>${t("wl.price")}</span><input name="price" inputmode="decimal" value="${x.price || ""}" autocomplete="off" /></label>
          <label><span>${t("fin.currency")}</span><select name="cur">${K.CURRENCIES.map((c) => `<option ${c === (x.cur || "EUR") ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        </div>
        <div><span class="field-label">${t("wl.prio")}</span>
          <div class="f-chips">${[1, 2, 3].map((p) => `<label><input type="radio" name="prio" value="${p}" ${p === (x.prio || 2) ? "checked" : ""} /><span>${t("wl.p" + p)}</span></label>`).join("")}</div></div>
        ${db.tags.length ? `<div><span class="field-label">${t("wl.tags")}</span>
          <div class="f-chips">${db.tags.map((g) => `<label><input type="checkbox" name="tag" value="${g.id}" ${(x.tags || []).includes(g.id) ? "checked" : ""} /><span>${esc(g.name)}</span></label>`).join("")}</div></div>` : ""}
        <label class="m-check wl-both"><input type="checkbox" name="toFashion" ${inFashion(x) ? "checked" : ""} /> <span>👗 ${t("wl.toFashion")}</span></label>
        <div class="k-linkfield"><span class="field-label">${t("wl.links")}</span>
          <div class="k-linklist">${links.map((u) => `<div class="k-linkrow"><input name="link" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://…" value="${esc(u)}" autocomplete="off" /><button type="button" class="tag-x" data-rmlink aria-label="${t("delete")}">✕</button></div>`).join("")}</div>
          <button type="button" class="btn-ghost k-addlink" data-addlink>＋ ${t("wl.addLink")}</button></div>
        <label><span>${t("wl.note")}</span><textarea name="note" rows="3">${esc(x.note || "")}</textarea></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const ph = K.photoField(f.querySelector(".k-photo-slot"), { src: isNew ? "" : K.url(pkey(x.id)), pos: x.photoPos, ratio: "4 / 3" });
    const ex = K.extraField(f.querySelector(".k-extra-slot"), isNew ? "" : pkey(x.id), x.extra);
    K.wireCover(f, ph, ex, isNew ? "" : pkey(x.id));
    f.querySelector("[data-cancel]").onclick = () => (isNew ? K.close() : detail(x));
    // Moda etiketi seçilince "Moda'da da göster" kendiliğinden işaretlenir (elle değiştirmediysen)
    let touched = false;
    f.addEventListener("change", (e) => {
      if (e.target.name === "toFashion") touched = true;
      else if (e.target.name === "tag" && !touched) f.elements.toFashion.checked = hasFashionTag([...f.querySelectorAll("input[name=tag]:checked")].map((i) => i.value));
    });
    f.addEventListener("click", (e) => {
      if (e.target.closest("[data-addlink]")) {
        const row = document.createElement("div"); row.className = "k-linkrow";
        row.innerHTML = `<input name="link" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://…" autocomplete="off" /><button type="button" class="tag-x" data-rmlink aria-label="${t("delete")}">✕</button>`;
        f.querySelector(".k-linklist").appendChild(row); row.querySelector("input").focus();
      }
      const rm = e.target.closest("[data-rmlink]");
      if (rm) { const rows = f.querySelectorAll(".k-linkrow"); if (rows.length > 1) rm.parentElement.remove(); else rm.parentElement.querySelector("input").value = ""; }
    });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const el = f.elements;
      const d = { name: el.name.value.trim(), price: K.num(el.price.value), cur: el.cur.value, prio: +el.prio.value || 2, note: el.note.value.trim(),
        links: [...f.querySelectorAll("input[name=link]")].map((i) => fixURL(i.value)).filter(Boolean), photoPos: ph.get().pos,
        tags: [...f.querySelectorAll("input[name=tag]:checked")].map((i) => i.value), inWishlist: true };
      // Moda'da görünme etiketlerden geliyorsa ayrıca saklanmaz; böylece etiketin 👗 ayarı değişince ürün de izler
      const tf = f.elements.toFashion.checked;
      d.inFashion = tf === hasFashionTag(d.tags) ? undefined : tf;
      if (!d.name) return;
      let item = x;
      if (isNew) { item = { id: K.uid(), at: Date.now(), bought: false, ...d }; db.items.push(item); }
      else Object.assign(item, d);
      await K.applyPhoto(pkey(item.id), ph.get());
      item.extra = await K.saveExtra(pkey(item.id), ex.get());
      S.save(); render(); detail(item);
    });
  }

  if (root) {
    root.addEventListener("click", (e) => {
      if (K.goLink(e)) return;
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.filter) { filter = b.dataset.filter; render(); }
      else if (b.dataset.tagf != null) { tagF = b.dataset.tagf; render(); }
      else if (b.dataset.edittags != null) { editTags = !editTags; render(); }
      else if (b.dataset.tagfashion) {
        const id = b.dataset.tagfashion;
        db.fashionTags = isFashionTag(id) ? db.fashionTags.filter((i) => i !== id) : [...db.fashionTags, id];
        S.save(); render();
      }
      else if (b.dataset.tagdel) {
        const id = b.dataset.tagdel;
        K.confirmDel(b, () => {
          db.tags = db.tags.filter((g) => g.id !== id);
          db.fashionTags = db.fashionTags.filter((i) => i !== id);
          db.items.forEach((x) => { if (x.tags) x.tags = x.tags.filter((i) => i !== id); });
          S.save(); render();
        });
      }
      else if (b.dataset.new != null) form(null);
      else if (b.dataset.open) detail(db.items.find((x) => x.id === b.dataset.open));
    });
    // Etiket adını değiştirme (yazdıkça kaydedilir, filtre düğmeleri çıkınca güncellenir)
    root.addEventListener("input", (e) => {
      const id = e.target.dataset.tagname;
      if (!id) return;
      const g = db.tags.find((x) => x.id === id);
      if (g && e.target.value.trim()) { g.name = e.target.value.trim(); S.save(); }
    });
    root.addEventListener("change", (e) => { if (e.target.dataset.tagname) render(); });
    root.addEventListener("submit", (e) => {
      if (!e.target.matches("[data-tagadd]")) return;
      e.preventDefault();
      const name = e.target.elements.tag.value.trim();
      if (!name) return;
      if (!db.tags.some((g) => g.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { db.tags.push({ id: K.uid(), name }); S.save(); }
      render();
      const inp = root.querySelector("[data-tagadd] input"); if (inp) inp.focus();
    });
  }
  window.AureaWishlist = {
    list: () => db.items.filter(inWish).map((x) => ({ ...x })),
    total: () => { const tt = {}; db.items.filter((x) => inWish(x) && !x.bought && x.price).forEach((x) => { tt[x.cur || "EUR"] = (tt[x.cur || "EUR"] || 0) + x.price; }); return tt; },
    add(name, price) { const item = { id: K.uid(), at: Date.now(), bought: false, name, price: price || 0, cur: "EUR", links: [], note: "", prio: 2, photoPos: { x: 50, y: 50 } }; db.items.push(item); S.save(); render(); return item; },
    // Moda > Alınabilir için ortak veri
    db, save: () => S.save(), render: () => render(), pkey, inFashion, inWish, hasFashionTag,
    // Moda kategorisine uyan wishlist etiketi (ayakkabı → Ayakkabı …), yoksa ilk moda etiketi
    fashionTagFor(cat) {
      const label = cat ? (window.AureaFashion ? AureaFashion.catName(cat) : t("m.cat." + cat)).toLocaleLowerCase("tr") : "";
      const g = db.tags.find((x) => isFashionTag(x.id) && x.name.toLocaleLowerCase("tr") === label)
        || db.tags.find((x) => isFashionTag(x.id) && t("wl.defFashion")[0].toLocaleLowerCase("tr") === x.name.toLocaleLowerCase("tr"))
        || db.tags.find((x) => isFashionTag(x.id));
      return g ? g.id : null;
    },
    setBought(id, on) { const x = db.items.find((y) => y.id === id); if (!x) return false; x.bought = on; S.save(); render(); return true; },
  };
  window.renderWishlist = render;
  K.loadPhotos("wish:").then(render);
  render();
})();
