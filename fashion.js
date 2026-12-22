// ---------- Moda: gardırop, kombinler, sana yakışanlar ----------
// localStorage "aurea.fashion": { items: [{ id, name, cat, color, seasons: [], note, fav, photoPos, at }],
//   outfits: [{ id, name, items: [id], occasion, note, rating, at }], palette: ["#hex"],
//   ideas: [{ id, title, links: [{ url, label }], note, at }]  (Pinterest / Instagram'dan bulunan görünümler),
// "Alınabilir" sekmesi kendi listesini tutmaz: Wishlist ürünlerinden Moda'da görünenleri kullanır (AureaWishlist.db),
//   böylece bir ürün iki tarafta da aynı kayıttır. Fotoğrafları "wish:<id>".
//   looks: [{ id, kind: "hair"|"makeup", name, products, links: [{url,label}], note, extra, photoPos, at }]  (Saç / Makyaj),
//   kombinde outfit.looks: [lookId] (isteğe bağlı).
// Fotoğraflar IndexedDB "photos" deposunda: kıyafet "cloth:<id>", fikir "idea:<id>", saç/makyaj "look:<id>".
(() => {
  const K = AureaKit, esc = K.esc;
  const root = document.getElementById("fashion-root");
  const S = K.store("aurea.fashion", { items: [], outfits: [], palette: [], ideas: [], shop: [] });
  const db = S.data;
  db.ideas = db.ideas || [];
  db.looks = db.looks || [];
  const W = window.AureaWishlist;
  const shopList = () => W.db.items.filter(W.inFashion);
  // Eski ayrı "alınacaklar" listesini Wishlist verisine taşı (sadece Moda'da görünür şekilde)
  if (db.shop && db.shop.length) {
    const old = db.shop;
    (async () => {
      for (const x of old) {
        const b = await K.getBlob("photos", "shop:" + x.id);
        if (b) { await K.putBlob("photos", W.pkey(x.id), b); await K.delBlob("photos", "shop:" + x.id); }
      }
      render();
    })();
    old.forEach((x) => W.db.items.push({ prio: 2, tags: [], ...x, inFashion: true, inWishlist: false }));
    W.save();
  }
  delete db.shop; S.save();
  // Saç / Makyaj sekmeleri kaldırıldı (kayıtları db.looks'ta durur; kombinlere bağlı olanlar kombin içinde görünür)
  // "Bana yakışanlar" sekmesi kaldırıldı (renk paleti ve stil notları veride durur)
  const TABS = ["wardrobe", "outfits", "ideas", "shop"];
  const LOOK_ICON = { hair: "💇‍♀️", makeup: "💄" };
  // Türler (Üst, Alt…): kullanıcı ekleyebilir, adını değiştirebilir, silebilir. Hazır türlerin adı i18n'den gelir.
  const BASE_CATS = ["ust", "alt", "elbise", "body", "set", "dis", "ayakkabi", "canta", "aksesuar", "diger"];
  if (!Array.isArray(db.cats)) { db.cats = BASE_CATS.map((id) => ({ id })); S.save(); }
  const catIds = () => db.cats.map((c) => c.id);
  const catName = (id) => { const c = db.cats.find((x) => x.id === id); return (c && c.name) || (BASE_CATS.includes(id) ? t("m.cat." + id) : (c ? id : t("m.cat.diger"))); };
  let editCats = false, shopCat = "";
  // Tür filtresi + düzenleme paneli (Gardırop ve Alınabilir aynı türleri kullanır)
  function catBar(list, cur, attr, extra = "", allOn = !cur) {
    const n = {}; list.forEach((x) => { if (x.cat) n[x.cat] = (n[x.cat] || 0) + 1; });
    const ids = catIds();
    // Düzenleme modunda baloncuklar yerinde yazılabilir olur (✕ ile silinir), sonda yeni tür kutusu + ✓
    if (editCats) return `<div class="f-chips m-filter m-catedit">
        ${ids.map((c) => `<span class="m-catpill"><input data-catname="${c}" value="${esc(catName(c))}" size="${Math.max(3, catName(c).length)}" aria-label="${t("m.catLabel")}" />${c === "diger" ? "" : `<button class="tag-x" data-catdel="${c}" aria-label="${t("delete")}">✕</button>`}</span>`).join("")}
        <form class="m-catadd" data-catadd><input name="cat" placeholder="${t("m.newCatPh")}" autocomplete="off" /><button type="submit" aria-label="${t("wl.addTag")}">＋</button></form>
        <button class="m-catbtn on" data-editcats aria-label="${t("m.doneCats")}">✓</button>
      </div>`;
    return `<div class="f-chips m-filter">
        <button class="${allOn ? "on" : ""}" ${attr}="">${t("m.all")} <span>${list.length}</span></button>${extra}
        ${ids.filter((c) => n[c]).map((c) => `<button class="${cur === c ? "on" : ""}" ${attr}="${c}">${esc(catName(c))} <span>${n[c]}</span></button>`).join("")}
        <button class="m-catbtn" data-editcats aria-label="${t("m.editCats")}" title="${t("m.editCats")}">＋</button>
      </div>`;
  }
  const catChips = (sel) => `<div class="f-chips">${catIds().map((c) => `<label><input type="radio" name="cat" value="${c}" ${c === sel ? "checked" : ""} /><span>${esc(catName(c))}</span></label>`).join("")}</div>`;
  const SEASONS = ["ilkbahar", "yaz", "sonbahar", "kis"];
  const OCC = ["gunluk", "is", "davet", "gece", "spor", "tatil"];
  let tab = "wardrobe", cat = "", favOnly = false;
  const pkey = (id) => "cloth:" + id;
  const ikey = (id) => "idea:" + id, skey = (id) => W.pkey(id);
  const fixURL = (u) => { u = String(u || "").trim(); if (!u) return ""; return /^https?:\/\//i.test(u) ? u : "https://" + u; };
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  // Linkin nereden olduğunu tanı: Instagram reels, Pinterest, TikTok…
  function linkKind(u) {
    const h = host(u);
    if (/instagram\.com/.test(h)) return /\/reels?\//.test(u) ? "📹 Instagram Reels" : "📷 Instagram";
    if (/pinterest\.|pin\.it/.test(h)) return "📌 Pinterest";
    if (/tiktok\.com/.test(h)) return "🎵 TikTok";
    if (/youtube\.com|youtu\.be/.test(h)) return "▶ YouTube";
    return "🛍 " + h;
  }
  const photoImg = (key, pos, cls = "") => K.url(key) ? `<img class="${cls}" src="${K.url(key)}" alt="" decoding="async" style="object-position:${(pos || {}).x ?? 50}% ${(pos || {}).y ?? 50}%" />` : "";
  // Formlarda link satırları (fikirlerde her linkin yanında "ne?" etiketi var)
  const linkRow = (l, withLabel) => `<div class="k-linkrow">${withLabel ? `<input name="llabel" class="m-llabel" placeholder="${t("m.linkLabel")}" value="${esc(l.label || "")}" autocomplete="off" />` : ""}<input name="link" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://…" value="${esc(l.url || "")}" autocomplete="off" /><button type="button" class="tag-x" data-rmlink aria-label="${t("delete")}">✕</button></div>`;
  function linkField(links, withLabel) {
    const list = links.length ? links : [{ url: "", label: "" }];
    return `<div class="k-linkfield"><span class="field-label">${t("m.links")}</span>
      <div class="k-linklist">${list.map((l) => linkRow(l, withLabel)).join("")}</div>
      <button type="button" class="btn-ghost k-addlink" data-addlink>＋ ${t("m.addLink")}</button></div>`;
  }
  function wireLinks(f, withLabel) {
    f.addEventListener("click", (e) => {
      if (e.target.closest("[data-addlink]")) {
        f.querySelector(".k-linklist").insertAdjacentHTML("beforeend", linkRow({}, withLabel));
        const rows = f.querySelectorAll(".k-linkrow"); rows[rows.length - 1].querySelector("input").focus();
      }
      const rm = e.target.closest("[data-rmlink]");
      if (rm) { if (f.querySelectorAll(".k-linkrow").length > 1) rm.parentElement.remove(); else rm.parentElement.querySelectorAll("input").forEach((i) => (i.value = "")); }
    });
  }
  const readLinks = (f) => [...f.querySelectorAll(".k-linkrow")].map((r) => ({ url: fixURL(r.querySelector("input[name=link]").value), label: (r.querySelector("input[name=llabel]") || { value: "" }).value.trim() })).filter((l) => l.url);
  const item = (id) => db.items.find((x) => x.id === id);
  const img = (x, cls = "") => K.url(pkey(x.id)) ? `<img class="${cls}" src="${K.url(pkey(x.id))}" alt="" loading="lazy" style="object-position:${(x.photoPos || {}).x ?? 50}% ${(x.photoPos || {}).y ?? 50}%" />` : `<span class="m-noimg">${esc(x.name.slice(0, 1).toUpperCase())}</span>`;

  // ---- saç / makyaj yardımcıları ----
  const lkey = (id) => "look:" + id;
  const look = (id) => db.looks.find((x) => x.id === id);
  const lookImg = (x) => K.url(lkey(x.id)) ? `<img src="${K.url(lkey(x.id))}" alt="" loading="lazy" style="object-position:${(x.photoPos || {}).x ?? 50}% ${(x.photoPos || {}).y ?? 50}%" />` : `<span class="m-noimg">${LOOK_ICON[x.kind] || "✨"}</span>`;
  const lookName = (x) => x.name || t("m.look." + x.kind);
  const oLooks = (o) => (o.looks || []).map(look).filter(Boolean);
  const pieceCount = (o) => o.items.length + oLooks(o).length;

  function collage(o) {
    const its = [...o.items.map(item).filter(Boolean).map(img), ...oLooks(o).map(lookImg)].slice(0, 4);
    return `<div class="m-collage n${its.length}">${its.map((h) => `<div>${h}</div>`).join("")}</div>`;
  }

  function render() {
    if (!root) return;
    const counts = {};
    db.items.forEach((x) => { counts[x.cat] = (counts[x.cat] || 0) + 1; });
    let body = "";
    if (tab === "wardrobe") {
      const list = db.items.filter((x) => (!cat || x.cat === cat) && (!favOnly || x.fav)).sort((a, b) => catIds().indexOf(a.cat) - catIds().indexOf(b.cat) || b.at - a.at);
      body = `
        ${catBar(db.items, favOnly ? "" : cat, "data-cat", `<button class="${favOnly ? "on" : ""}" data-fav>${t("m.fav")}</button>`, !cat && !favOnly)}
        <div class="cards k-cards m-cards">
          ${list.length ? list.map((x) => `<button class="card k-card m-card" data-item="${x.id}">
            <div class="card-art">${img(x)}${K.photoBadge(pkey(x.id), x.extra)}${x.fav ? `<span class="k-badge">♥</span>` : ""}</div>
            <div class="card-body"><h3 class="card-name">${esc(x.name)}</h3><div class="card-meta"><span>${catName(x.cat)}</span>${x.color ? `<span>${esc(x.color)}</span>` : ""}</div></div>
          </button>`).join("") : `<div class="empty" style="grid-column:1/-1"><p>${t(db.items.length ? "m.noneFilter" : "m.empty")}</p></div>`}
        </div>`;
    } else if (tab === "outfits") {
      const list = db.outfits.slice().sort((a, b) => (b.rating || 0) - (a.rating || 0) || b.at - a.at);
      body = `<div class="cards k-cards m-cards">
        ${list.length ? list.map((o) => `<button class="card k-card m-card" data-outfit="${o.id}">
          <div class="card-art">${collage(o)}</div>
          <div class="card-body"><h3 class="card-name">${esc(o.name || t("m.outfit"))}</h3>
            ${o.rating ? `<div class="stars small">${starsHTML(o.rating)}</div>` : ""}
            <div class="card-meta">${o.occasion ? `<span>${t("m.occ." + o.occasion)}</span>` : ""}<span>${t("m.nPieces", { n: pieceCount(o) })}</span></div></div>
        </button>`).join("") : `<div class="empty" style="grid-column:1/-1"><p>${t(db.items.length >= 2 ? "m.noOutfits" : "m.needItems")}</p></div>`}
      </div>`;
    } else if (tab === "hair" || tab === "makeup") {
      const list = db.looks.filter((x) => x.kind === tab).sort((a, b) => b.at - a.at);
      body = `<p class="w-left m-tabhint">${t("m.lookHint." + tab)}</p>
        <div class="cards k-cards m-cards">
          ${list.length ? list.map((x) => { const n = db.outfits.filter((o) => (o.looks || []).includes(x.id)).length; return `<button class="card k-card m-card" data-look="${x.id}">
            <div class="card-art">${lookImg(x)}${K.photoBadge(lkey(x.id), x.extra)}</div>
            <div class="card-body"><h3 class="card-name">${esc(lookName(x))}</h3><div class="card-meta">${n ? `<span>${t("m.lookInN", { n })}</span>` : ""}${K.linkChips(x.links, linkKind)}</div></div>
          </button>`; }).join("") : `<div class="empty" style="grid-column:1/-1"><p>${t("m.lookEmpty." + tab)}</p></div>`}
        </div>`;
    } else if (tab === "ideas") {
      const list = db.ideas.slice().sort((a, b) => b.at - a.at);
      body = list.length ? `<p class="w-left m-tabhint">${t("m.ideasHint")}</p><div class="m-board">${list.map((x) => {
        const im = photoImg(ikey(x.id));
        return `<button class="m-idea" data-idea="${x.id}">
          ${im ? `<div class="m-idea-img">${im}${K.photoBadge(ikey(x.id), x.extra)}</div>` : `<div class="m-idea-img empty"><span>🔗</span></div>`}
          ${x.title || x.links.length ? `<div class="m-idea-body">${x.title ? `<b>${esc(x.title)}</b>` : ""}${K.linkChips(x.links, linkKind)}</div>` : ""}
        </button>`;
      }).join("")}</div>` : `<div class="empty"><p>${t("m.ideasEmpty")}</p></div>`;
    } else if (tab === "shop") {
      const base = shopList();
      if (shopCat && !base.some((x) => x.cat === shopCat)) shopCat = "";
      const list = base.filter((x) => !shopCat || x.cat === shopCat).slice().sort((a, b) => b.at - a.at);
      body = `
        ${catBar(base, shopCat, "data-shopcat")}
        <div class="cards k-cards m-cards">
          ${list.length ? list.map((x) => {
            const im = photoImg(skey(x.id), x.photoPos);
            return `<button class="card k-card m-card" data-shop="${x.id}">
            <div class="card-art">${im || `<span class="m-noimg">${esc(x.name.slice(0, 1).toUpperCase())}</span>`}${K.photoBadge(skey(x.id), x.extra)}</div>
            <div class="card-body"><h3 class="card-name">${esc(x.name)}</h3><div class="card-meta">${x.price ? `<span class="k-price">${K.money(x.price, x.cur)}</span>` : ""}${x.cat ? `<span>${catName(x.cat)}</span>` : ""}${K.linkChips(x.links)}</div></div>
          </button>`;
          }).join("") : `<div class="empty" style="grid-column:1/-1"><p>${t("m.shopEmpty")}</p></div>`}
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
        <div class="k-seg m-seg">${TABS.map((x) => { const n = { wardrobe: db.items.length, outfits: db.outfits.length, hair: db.looks.filter((l) => l.kind === "hair").length, makeup: db.looks.filter((l) => l.kind === "makeup").length, ideas: db.ideas.length, shop: shopList().length }[x]; return `<button class="${tab === x ? "on" : ""}" data-tab="${x}">${t("m.tab." + x)}${n != null ? ` <span>${n}</span>` : ""}</button>`; }).join("")}</div>
        <span class="k-total">${tab === "shop" ? shopTotal() : ""}</span>
        ${tab === "style" ? "" : `<button class="btn-primary" data-new>＋ ${t({ outfits: "m.newOutfit", hair: "m.newHair", makeup: "m.newMakeup", ideas: "m.newIdea", shop: "m.newShop" }[tab] || "m.newItem")}</button>`}
      </div>
      ${body}`;
    K.masonry(root.querySelector(".m-board"));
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
      ${K.gallery(pkey(x.id), x.extra, { pos, cls: "detail-photo m-tall" })}
      <div class="detail-head ${src ? "has-photo" : ""}">
        <div class="detail-tags"><span>${catName(x.cat)}</span>${(x.seasons || []).map((s) => `<span>${t("m.season." + s)}</span>`).join("")}</div>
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
    K.wireGallery(sh);
    sh.querySelector("[data-edit]").onclick = () => itemForm(x);
    sh.querySelector("[data-fav]").onclick = () => { x.fav = !x.fav; S.save(); render(); itemDetail(x); };
    sh.querySelector("[data-combo]").onclick = () => outfitForm(null, [x.id]);
    sh.querySelectorAll("[data-outfit]").forEach((b) => (b.onclick = () => outfitDetail(db.outfits.find((o) => o.id === b.dataset.outfit))));
    const del = sh.querySelector("[data-del]");
    del.onclick = () => K.confirmDel(del, async () => {
      db.items = db.items.filter((y) => y.id !== x.id);
      db.outfits.forEach((o) => { o.items = o.items.filter((i) => i !== x.id); });
      db.outfits = db.outfits.filter((o) => pieceCount(o));
      S.save(); await K.delBlob("photos", pkey(x.id)); await K.delExtra(pkey(x.id), x.extra); K.close(); render();
    });
  }
  function itemForm(x) {
    const isNew = !x;
    x = x || { name: "", cat: cat || "ust", color: "", seasons: [], note: "", fav: false };
    const sh = K.open(`
      <form class="kit-form">
        <div class="m-formhead"><h3>${isNew ? t("m.newItem") : t("m.editItem")}</h3>
          <label class="m-heart" title="${t("m.favAdd")}"><input type="checkbox" name="fav" ${x.fav ? "checked" : ""} aria-label="${t("m.favAdd")}" /><svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20.3C5.6 15.2 1.5 11.6 1.5 6.9 1.5 3.9 3.9 1.5 6.8 1.5c2.1 0 3.9 1.1 5.2 2.9 1.3-1.8 3.1-2.9 5.2-2.9 2.9 0 5.3 2.4 5.3 5.4 0 4.7-4.1 8.3-10.5 13.4z"/></svg></label></div>
        <div class="k-photo-slot"></div><div class="k-extra-slot"></div>
        <label><span>${t("m.name")}</span><input name="name" required value="${esc(x.name)}" placeholder="${t("m.namePh")}" autocomplete="off" /></label>
        <div><span class="field-label">${t("m.catLabel")}</span>
          ${catChips(x.cat)}</div>
        <label><span>${t("m.color")}</span><input name="color" value="${esc(x.color || "")}" placeholder="${t("m.colorPh")}" autocomplete="off" /></label>
        <div><span class="field-label">${t("m.seasons")}</span>
          <div class="f-chips">${SEASONS.map((s) => `<label><input type="checkbox" name="season" value="${s}" ${(x.seasons || []).includes(s) ? "checked" : ""} /><span>${t("m.season." + s)}</span></label>`).join("")}</div></div>
        <label><span>${t("m.note")}</span><textarea name="note" rows="3" placeholder="${t("m.notePh")}">${esc(x.note || "")}</textarea></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const ph = K.photoField(f.querySelector(".k-photo-slot"), { src: isNew ? "" : K.url(pkey(x.id)), pos: x.photoPos, ratio: "3 / 4" });
    const ex = K.extraField(f.querySelector(".k-extra-slot"), isNew ? "" : pkey(x.id), x.extra);
    K.wireCover(f, ph, ex, isNew ? "" : pkey(x.id));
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
      it.extra = await K.saveExtra(pkey(it.id), ex.get());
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
        <div class="m-pieces">${its.map((x) => `<button class="m-piece" data-item="${x.id}"><div>${img(x)}</div><small>${esc(x.name)}</small></button>`).join("")}${oLooks(o).map((x) => `<button class="m-piece" data-look="${x.id}"><div>${lookImg(x)}</div><small>${LOOK_ICON[x.kind]} ${esc(lookName(x))}</small></button>`).join("")}</div>
        ${o.note ? `<h4>${t("m.note")}</h4><p class="notes">${esc(o.note)}</p>` : ""}
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    K.wireGallery(sh);
    sh.querySelector("[data-edit]").onclick = () => outfitForm(o);
    sh.querySelectorAll("[data-item]").forEach((b) => (b.onclick = () => itemDetail(item(b.dataset.item))));
    sh.querySelectorAll("[data-look]").forEach((b) => (b.onclick = () => lookDetail(look(b.dataset.look))));
    const del = sh.querySelector("[data-del]");
    del.onclick = () => K.confirmDel(del, () => { db.outfits = db.outfits.filter((y) => y.id !== o.id); S.save(); K.close(); render(); });
  }
  function outfitForm(o, pre = [], preLooks = []) {
    const isNew = !o;
    o = o || { name: "", items: pre, looks: preLooks, occasion: "", note: "", rating: 0 };
    let rating = o.rating || 0;
    const sel = new Set(o.items), selL = new Set(o.looks || []);
    const lookGroups = ["hair", "makeup"].map((k) => [k, db.looks.filter((x) => x.kind === k)]).filter(([, l]) => l.length);
    const groups = catIds().map((c) => [c, db.items.filter((x) => x.cat === c)]).filter(([, l]) => l.length);
    const sh = K.open(`
      <form class="kit-form">
        <h3>${isNew ? t("m.newOutfit") : t("m.editOutfit")}</h3>
        <div class="m-preview"></div>
        <label><span>${t("m.outfitName")}</span><input name="name" value="${esc(o.name || "")}" placeholder="${t("m.outfitPh")}" autocomplete="off" /></label>
        <div><span class="field-label">${t("m.pick")}</span>
          ${groups.length ? groups.map(([c, l]) => `<div class="m-pickgroup"><small>${catName(c)}</small><div class="m-pickrow">${l.map((x) => `<label class="m-pick"><input type="checkbox" name="it" value="${x.id}" ${sel.has(x.id) ? "checked" : ""} /><div>${img(x)}</div><small>${esc(x.name)}</small></label>`).join("")}</div></div>`).join("") : `<p class="w-left">${t("m.needItems")}</p>`}</div>
${lookGroups.length ? `        <div><span class="field-label">${t("m.pickLooks")}</span>
          ${lookGroups.length ? lookGroups.map(([k, l]) => `<div class="m-pickgroup"><small>${LOOK_ICON[k]} ${t("m.tab." + k)}</small><div class="m-pickrow">${l.map((x) => `<label class="m-pick"><input type="checkbox" name="lk" value="${x.id}" ${selL.has(x.id) ? "checked" : ""} /><div>${lookImg(x)}</div><small>${esc(lookName(x))}</small></label>`).join("")}</div></div>`).join("") : ""}</div>` : ""}
        <div><span class="field-label">${t("m.occasion")}</span>
          <div class="f-chips">${OCC.map((c) => `<label><input type="radio" name="occ" value="${c}" ${c === o.occasion ? "checked" : ""} /><span>${t("m.occ." + c)}</span></label>`).join("")}</div></div>
        <div class="rating-field"><span class="field-label">${t("r.rating")}</span><div class="stars rate m-rate">${starsHTML(rating, true)}</div></div>
        <label><span>${t("m.note")}</span><textarea name="note" rows="2" placeholder="${t("m.outfitNotePh")}">${esc(o.note || "")}</textarea></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const picked = (n) => [...f.querySelectorAll(`input[name=${n}]:checked`)].map((i) => i.value);
    const prev = () => { const ids = picked("it"), lks = picked("lk"); f.querySelector(".m-preview").innerHTML = ids.length || lks.length ? collage({ items: ids, looks: lks }) : `<span class="w-left">${t("m.pickHint")}</span>`; };
    prev();
    f.addEventListener("change", (e) => { if (e.target.name === "it" || e.target.name === "lk") prev(); });
    f.querySelector(".m-rate").addEventListener("click", (e) => { const b = e.target.closest("[data-star]"); if (!b) return; rating = +b.dataset.star === rating ? 0 : +b.dataset.star; f.querySelector(".m-rate").innerHTML = starsHTML(rating, true); });
    f.querySelector("[data-cancel]").onclick = () => (isNew ? K.close() : outfitDetail(o));
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const ids = picked("it"), lks = picked("lk");
      if (ids.length + lks.length < 1) { f.querySelector(".m-preview").classList.add("shake"); return; }
      const occ = f.querySelector("input[name=occ]:checked");
      const d = { name: f.elements.name.value.trim(), items: ids, looks: lks, occasion: occ ? occ.value : "", note: f.elements.note.value.trim(), rating };
      let it = o;
      if (isNew) { it = { id: K.uid(), at: Date.now(), ...d }; db.outfits.push(it); } else Object.assign(it, d);
      S.save(); tab = "outfits"; render(); outfitDetail(it);
    });
  }

  // ---- saç / makyaj ----
  function lookDetail(x) {
    if (!x) return;
    const src = K.url(lkey(x.id)), pos = x.photoPos || { x: 50, y: 50 };
    const used = db.outfits.filter((o) => (o.looks || []).includes(x.id));
    const prods = String(x.products || "").split("\n").map((l) => l.trim()).filter(Boolean);
    const sh = K.open(`
      <div class="detail-bar"><div class="detail-tools"><button class="bubble-btn" data-edit aria-label="${t("edit")}">✎</button>
        <button class="bubble-btn del" data-del aria-label="${t("delete")}">✕</button></div><button class="close-x" data-close aria-label="${t("close")}">✕</button></div>
      ${K.gallery(lkey(x.id), x.extra, { pos, cls: "detail-photo m-tall" })}
      <div class="detail-head ${src ? "has-photo" : ""}">
        <div class="detail-tags"><span>${LOOK_ICON[x.kind]} ${t("m.tab." + x.kind)}</span></div>
        <h3>${esc(lookName(x))}</h3>
      </div>
      <div class="detail-body">
        ${prods.length ? `<h4>${t("m.lookProducts")}</h4><ul class="m-prodlist">${prods.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}
        ${x.links.length ? `<h4>${t("m.links")}</h4><div class="m-idealinks">${x.links.map((l) => `<a class="m-idealink" href="${esc(l.url)}" target="_blank" rel="noopener"><b>${esc(l.label || linkKind(l.url))}</b>${l.label ? `<small>${esc(linkKind(l.url))}</small>` : ""}</a>`).join("")}</div>` : ""}
        ${x.note ? `<h4>${t("m.note")}</h4><p class="notes">${esc(x.note)}</p>` : ""}
        <h4>${t("m.lookUsedIn")}</h4>
        ${used.length ? `<div class="m-strip">${used.map((o) => `<button class="m-thumb wide" data-outfit="${o.id}" title="${esc(o.name || "")}">${collage(o)}</button>`).join("")}</div>` : `<p class="w-left">${t("m.notUsed")}</p>`}
        <div class="detail-actions"><button class="btn-primary" data-combo>＋ ${t("m.comboWith")}</button></div>
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    K.wireGallery(sh);
    sh.querySelector("[data-edit]").onclick = () => lookForm(x);
    sh.querySelector("[data-combo]").onclick = () => outfitForm(null, [], [x.id]);
    sh.querySelectorAll("[data-outfit]").forEach((b) => (b.onclick = () => outfitDetail(db.outfits.find((o) => o.id === b.dataset.outfit))));
    const del = sh.querySelector("[data-del]");
    // Silinince kombinlerden çıkar; başka parçası kalmayan kombin de silinir
    del.onclick = () => K.confirmDel(del, async () => {
      db.looks = db.looks.filter((y) => y.id !== x.id);
      db.outfits.forEach((o) => { if (o.looks) o.looks = o.looks.filter((i) => i !== x.id); });
      db.outfits = db.outfits.filter((o) => pieceCount(o));
      S.save(); await K.delBlob("photos", lkey(x.id)); await K.delExtra(lkey(x.id), x.extra); K.close(); render();
    });
  }
  function lookForm(x, kind) {
    const isNew = !x;
    x = x || { kind: kind || "hair", name: "", products: "", links: [], note: "" };
    const k = x.kind;
    const sh = K.open(`
      <form class="kit-form">
        <h3>${t(isNew ? (k === "hair" ? "m.newHair" : "m.newMakeup") : "m.editLook")}</h3>
        <div class="k-photo-slot"></div><div class="k-extra-slot"></div>
        <label><span>${t("m.name")}</span><input name="name" value="${esc(x.name || "")}" placeholder="${t("m.lookNamePh." + k)}" autocomplete="off" /></label>
        <label><span>${t("m.lookProducts")}</span><textarea name="products" rows="3" placeholder="${t("m.lookProductsPh." + k)}">${esc(x.products || "")}</textarea></label>
        ${linkField(x.links, true)}
        <p class="w-left m-formhint">${t("m.lookLinksHint")}</p>
        <label><span>${t("m.note")}</span><textarea name="note" rows="3" placeholder="${t("m.lookNotePh")}">${esc(x.note || "")}</textarea></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const ph = K.photoField(f.querySelector(".k-photo-slot"), { src: isNew ? "" : K.url(lkey(x.id)), pos: x.photoPos, ratio: "3 / 4" });
    const ex = K.extraField(f.querySelector(".k-extra-slot"), isNew ? "" : lkey(x.id), x.extra);
    K.wireCover(f, ph, ex, isNew ? "" : lkey(x.id));
    wireLinks(f, true);
    f.querySelector("[data-cancel]").onclick = () => (isNew ? K.close() : lookDetail(x));
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const p = ph.get(), el = f.elements;
      const d = { name: el.name.value.trim(), products: el.products.value.trim(), links: readLinks(f), note: el.note.value.trim(), photoPos: p.pos };
      const hasPhoto = p.blob || (!isNew && K.url(lkey(x.id)) && !p.removed) || ex.get().list.length;
      if (!d.name && !hasPhoto) { el.name.focus(); f.querySelector(".k-photo-slot").classList.add("shake"); return; }
      let it = x;
      if (isNew) { it = { id: K.uid(), at: Date.now(), kind: k, ...d }; db.looks.push(it); } else Object.assign(it, d);
      await K.applyPhoto(lkey(it.id), p);
      it.extra = await K.saveExtra(lkey(it.id), ex.get());
      S.save(); render(); lookDetail(it);
    });
  }

  // ---- fikirler ----
  function ideaDetail(x) {
    const src = K.url(ikey(x.id));
    const sh = K.open(`
      <div class="detail-bar"><div class="detail-tools"><button class="bubble-btn" data-edit aria-label="${t("edit")}">✎</button>
        <button class="bubble-btn del" data-del aria-label="${t("delete")}">✕</button></div><button class="close-x" data-close aria-label="${t("close")}">✕</button></div>
      ${K.gallery(ikey(x.id), x.extra, { cls: "m-idea-full" })}
      ${x.title ? `<div class="detail-head"><h3>${esc(x.title)}</h3></div>` : ""}
      <div class="detail-body">
        ${x.links.length ? `<h4>${t("m.links")}</h4><div class="m-idealinks">${x.links.map((l) => `<a class="m-idealink" href="${esc(l.url)}" target="_blank" rel="noopener"><b>${esc(l.label || linkKind(l.url))}</b>${l.label ? `<small>${esc(linkKind(l.url))}</small>` : ""}</a>`).join("")}</div>` : ""}
        ${x.note ? `<h4>${t("m.note")}</h4><p class="notes">${esc(x.note)}</p>` : ""}
        <div class="detail-actions"><button class="btn-primary" data-toshop>＋ ${t("m.toShop")}</button></div>
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    K.wireGallery(sh);
    sh.querySelector("[data-edit]").onclick = () => ideaForm(x);
    sh.querySelector("[data-toshop]").onclick = () => shopForm(null, x);
    const del = sh.querySelector("[data-del]");
    del.onclick = () => K.confirmDel(del, async () => { db.ideas = db.ideas.filter((y) => y.id !== x.id); S.save(); await K.delBlob("photos", ikey(x.id)); await K.delExtra(ikey(x.id), x.extra); K.close(); render(); });
  }
  function ideaForm(x) {
    const isNew = !x;
    x = x || { title: "", links: [], note: "" };
    const sh = K.open(`
      <form class="kit-form">
        <h3>${isNew ? t("m.newIdea") : t("m.editIdea")}</h3>
        <div class="k-photo-slot"></div><div class="k-extra-slot"></div>
        <label><span>${t("m.ideaTitle")}</span><input name="title" value="${esc(x.title || "")}" placeholder="${t("m.ideaTitlePh")}" autocomplete="off" /></label>
        ${linkField(x.links, true)}
        <p class="w-left m-formhint">${t("m.ideaLinksHint")}</p>
        <label><span>${t("m.note")}</span><textarea name="note" rows="3" placeholder="${t("m.ideaNotePh")}">${esc(x.note || "")}</textarea></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const ph = K.photoField(f.querySelector(".k-photo-slot"), { src: isNew ? "" : K.url(ikey(x.id)), ratio: "3 / 4", label: t("m.ideaPhoto") });
    const ex = K.extraField(f.querySelector(".k-extra-slot"), isNew ? "" : ikey(x.id), x.extra);
    K.wireCover(f, ph, ex, isNew ? "" : ikey(x.id));
    wireLinks(f, true);
    f.querySelector("[data-cancel]").onclick = () => (isNew ? K.close() : ideaDetail(x));
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const p = ph.get();
      const d = { title: f.elements.title.value.trim(), links: readLinks(f), note: f.elements.note.value.trim() };
      const hasPhoto = p.blob || (!isNew && K.url(ikey(x.id)) && !p.removed) || ex.get().list.length;
      if (!d.title && !d.links.length && !hasPhoto) { f.querySelector(".k-photo-slot").classList.add("shake"); return; }
      let it = x;
      if (isNew) { it = { id: K.uid(), at: Date.now(), ...d }; db.ideas.push(it); } else Object.assign(it, d);
      await K.applyPhoto(ikey(it.id), p);
      it.extra = await K.saveExtra(ikey(it.id), ex.get());
      S.save(); tab = "ideas"; render(); ideaDetail(it);
    });
  }

  // ---- alınacaklar ----
  function shopTotal() {
    const tt = {};
    shopList().filter((x) => x.price).forEach((x) => { tt[x.cur || "EUR"] = (tt[x.cur || "EUR"] || 0) + x.price; });
    return Object.keys(tt).length ? t("m.shopTotal", { n: Object.entries(tt).map(([c, v]) => K.money(v, c)).join(" + ") }) : "";
  }
  function shopDetail(x) {
    const src = K.url(skey(x.id)), pos = x.photoPos || { x: 50, y: 50 };
    const sh = K.open(`
      <div class="detail-bar"><div class="detail-tools"><button class="bubble-btn" data-edit aria-label="${t("edit")}">✎</button>
        <button class="bubble-btn del" data-del aria-label="${t("delete")}">✕</button></div><button class="close-x" data-close aria-label="${t("close")}">✕</button></div>
      ${K.gallery(skey(x.id), x.extra, { pos, cls: "detail-photo m-tall" })}
      <div class="detail-head ${src ? "has-photo" : ""}">
        ${x.cat ? `<div class="detail-tags"><span>${catName(x.cat)}</span></div>` : ""}
        <h3>${esc(x.name)}</h3>
        ${x.price ? `<p class="k-bigprice">${K.money(x.price, x.cur)}</p>` : ""}
      </div>
      <div class="detail-body">
        ${x.links.length ? `<h4>${t("m.links")}</h4><div class="k-links">${x.links.map((u) => `<a class="btn-primary k-link" href="${esc(u)}" target="_blank" rel="noopener">🛍 ${esc(host(u))}</a>`).join("")}</div>` : ""}
        ${x.note ? `<h4>${t("m.note")}</h4><p class="notes">${esc(x.note)}</p>` : ""}
        <div class="detail-actions">
          <button class="btn-primary" data-towardrobe>✓ ${t("m.boughtToWardrobe")}</button>
        </div>
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    K.wireGallery(sh);
    sh.querySelector("[data-edit]").onclick = () => shopForm(x);
    // Aldım: fotoğraflarıyla gardıroba taşı, Alınabilir'den (ve Wishlist'ten) sil
    sh.querySelector("[data-towardrobe]").onclick = async () => {
      const it = { id: K.uid(), at: Date.now(), name: x.name, cat: x.cat || "diger", color: "", seasons: [], note: x.note || "", fav: false, photoPos: x.photoPos };
      const btn = sh.querySelector("[data-towardrobe]"); btn.disabled = true;
      // Fotoğraflar gerçekten kopyalanmadan orijinalleri silinmez
      const hadMain = !!(K.url(skey(x.id)) || await K.getBlob("photos", skey(x.id)));
      const okMain = hadMain ? await K.copyBlob("photos", skey(x.id), pkey(it.id)) : true;
      const okExtra = await K.copyExtra(skey(x.id), pkey(it.id), x.extra); it.extra = [...(x.extra || [])];
      db.items.push(it); S.save();
      if (okMain && okExtra) {
        W.db.items = W.db.items.filter((y) => y.id !== x.id); W.save();
        await K.delBlob("photos", skey(x.id)); await K.delExtra(skey(x.id), x.extra);
      } else alert(t("m.copyPhotoFail"));
      tab = "wardrobe"; cat = ""; favOnly = false; render(); itemDetail(it);
    };
    const del = sh.querySelector("[data-del]");
    // Wishlist'te de görünüyorsa sadece Moda'dan kaldır; değilse tamamen sil
    del.onclick = () => K.confirmDel(del, async () => {
      if (W.inWish(x)) x.inFashion = false;
      else { W.db.items = W.db.items.filter((y) => y.id !== x.id); await K.delBlob("photos", skey(x.id)); await K.delExtra(skey(x.id), x.extra); }
      W.save(); K.close(); render();
    });
  }
  function shopForm(x, fromIdea) {
    const isNew = !x;
    x = x || { name: "", cat: "", price: 0, cur: "EUR", links: fromIdea ? fromIdea.links.filter((l) => !/instagram|pinterest|pin\.it|tiktok|youtu/.test(host(l.url))).map((l) => l.url) : [], note: "" };
    const sh = K.open(`
      <form class="kit-form">
        <h3>${isNew ? t("m.newShop") : t("m.editShop")}</h3>
        <div class="k-photo-slot"></div><div class="k-extra-slot"></div>
        <label><span>${t("m.shopName")}</span><input name="name" required value="${esc(x.name)}" placeholder="${t("m.shopNamePh")}" autocomplete="off" /></label>
        <div><span class="field-label">${t("m.catLabel")}</span>
          ${catChips(x.cat)}</div>
        <div class="row">
          <label class="grow"><span>${t("m.price")}</span><input name="price" inputmode="decimal" value="${x.price || ""}" autocomplete="off" /></label>
          <label><span>${t("fin.currency")}</span><select name="cur">${K.CURRENCIES.map((c) => `<option ${c === (x.cur || "EUR") ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        </div>
        ${linkField(x.links.map((u) => ({ url: u })), false)}
        <label><span>${t("m.note")}</span><textarea name="note" rows="2" placeholder="${t("m.shopNotePh")}">${esc(x.note || "")}</textarea></label>
        <label class="m-check wl-both"><input type="checkbox" name="toWish" ${isNew || W.inWish(x) ? "checked" : ""} /> <span>♡ ${t("m.toWish")}</span></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const ph = K.photoField(f.querySelector(".k-photo-slot"), { src: isNew ? "" : K.url(skey(x.id)), pos: x.photoPos, ratio: "3 / 4" });
    const ex = K.extraField(f.querySelector(".k-extra-slot"), isNew ? "" : skey(x.id), x.extra);
    K.wireCover(f, ph, ex, isNew ? "" : skey(x.id));
    wireLinks(f, false);
    f.querySelector("[data-cancel]").onclick = () => (isNew ? (fromIdea ? ideaDetail(fromIdea) : K.close()) : shopDetail(x));
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const el = f.elements, c = f.querySelector("input[name=cat]:checked");
      const d = { name: el.name.value.trim(), cat: c ? c.value : "", price: K.num(el.price.value), cur: el.cur.value, links: readLinks(f).map((l) => l.url), note: el.note.value.trim(), photoPos: ph.get().pos,
        inFashion: true, inWishlist: el.toWish.checked };
      if (!d.name) return;
      let it = x;
      if (isNew) { it = { id: K.uid(), at: Date.now(), bought: false, prio: 2, tags: [], ...d }; W.db.items.push(it); } else Object.assign(it, d);
      // Wishlist'te de görünecekse ve etiketi yoksa kategorisine uyan moda etiketini ver (Ayakkabı, Çanta…)
      if (it.inWishlist && !(it.tags || []).length) { const g = W.fashionTagFor(it.cat); if (g) it.tags = [g]; }
      if (W.hasFashionTag(it.tags)) delete it.inFashion;
      await K.applyPhoto(skey(it.id), ph.get());
      it.extra = await K.saveExtra(skey(it.id), ex.get());
      W.save(); tab = "shop"; render(); shopDetail(it);
    });
  }

  if (root) {
    root.addEventListener("click", (e) => {
      if (K.goLink(e)) return;
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.tab) { tab = b.dataset.tab; render(); }
      else if (b.dataset.cat != null) { cat = b.dataset.cat; favOnly = false; render(); }
      else if (b.dataset.fav != null) { favOnly = !favOnly; cat = ""; render(); }
      else if (b.dataset.new != null) ({ outfits: () => outfitForm(null), hair: () => lookForm(null, "hair"), makeup: () => lookForm(null, "makeup"), ideas: () => ideaForm(null), shop: () => shopForm(null) }[tab] || (() => itemForm(null)))();
      else if (b.dataset.look) lookDetail(look(b.dataset.look));
      else if (b.dataset.idea) ideaDetail(db.ideas.find((x) => x.id === b.dataset.idea));
      else if (b.dataset.shop) shopDetail(W.db.items.find((x) => x.id === b.dataset.shop));
      else if (b.dataset.shopcat != null) { shopCat = b.dataset.shopcat; render(); }
      else if (b.dataset.editcats != null) { editCats = !editCats; render(); if (editCats) { const i = root.querySelector("[data-catadd] input"); if (i) i.focus(); } }
      else if (b.dataset.catdel) {
        const id = b.dataset.catdel;
        K.confirmDel(b, () => {
          db.cats = db.cats.filter((c) => c.id !== id);
          db.items.forEach((x) => { if (x.cat === id) x.cat = "diger"; });
          shopList().forEach((x) => { if (x.cat === id) x.cat = "diger"; });
          if (cat === id) cat = ""; if (shopCat === id) shopCat = "";
          S.save(); W.save(); render();
        });
      }
      else if (b.dataset.item) itemDetail(item(b.dataset.item));
      else if (b.dataset.outfit) outfitDetail(db.outfits.find((o) => o.id === b.dataset.outfit));
      else if (b.dataset.rmcolor != null) { db.palette.splice(+b.dataset.rmcolor, 1); S.save(); render(); }
    });
    // Tür adını değiştirme (yazdıkça kaydedilir, çıkınca düğmeler güncellenir)
    root.addEventListener("input", (e) => {
      const id = e.target.dataset.catname;
      if (!id) return;
      const c = db.cats.find((x) => x.id === id), v = e.target.value.trim();
      if (!c || !v) return;
      if (BASE_CATS.includes(id) && v === t("m.cat." + id)) delete c.name; else c.name = v;
      e.target.size = Math.max(3, v.length);
      S.save();
    });
    root.addEventListener("submit", (e) => {
      if (!e.target.matches("[data-catadd]")) return;
      e.preventDefault();
      const name = e.target.elements.cat.value.trim();
      if (!name) return;
      if (!catIds().some((c) => catName(c).toLocaleLowerCase() === name.toLocaleLowerCase())) {
        const i = catIds().indexOf("diger");
        db.cats.splice(i < 0 ? db.cats.length : i, 0, { id: "c" + K.uid(), name });
        S.save();
      }
      render();
      const inp = root.querySelector("[data-catadd] input"); if (inp) inp.focus();
    });
    root.addEventListener("change", (e) => {
      if (e.target.dataset.catname) return;
      if (e.target.matches("[data-addcolor]")) { if (!db.palette.includes(e.target.value)) db.palette.push(e.target.value); S.save(); render(); }
    });
  }
  const goFashion = (fn) => { if (location.hash !== "#fashion") location.hash = "fashion"; setTimeout(fn, 60); return true; };
  window.AureaFashion = { catName, lookName,
    // Genel arama için: kombinler ve moda fikirleri, doğrudan detay kartı açılır
    outfits: () => db.outfits.map((o) => ({ id: o.id, name: o.name || "", occasion: o.occasion || "", note: o.note || "", items: (o.items || []).map(item).filter(Boolean).map((x) => x.name || "") })),
    ideas: () => db.ideas.map((x) => ({ id: x.id, title: x.title || "", note: x.note || "" })),
    openOutfit(id) { const o = db.outfits.find((x) => x.id === id); return o ? goFashion(() => outfitDetail(o)) : false; },
    openIdea(id) { const x = db.ideas.find((y) => y.id === id); return x ? goFashion(() => ideaDetail(x)) : false; },
    openLook(id) { const x = look(id); if (!x) return false; if (location.hash !== "#fashion") location.hash = "fashion"; setTimeout(() => lookDetail(x), 60); return true; },
    newItem: () => itemForm(null),
    open(id) {
      const it = db.items.find((i) => i.id === id), sh = W.db.items.find((i) => i.id === id && W.inFashion(i));
      if (!it && !sh) return false;
      if (location.hash !== "#fashion") location.hash = "fashion";
      setTimeout(() => (it ? itemDetail(it) : shopDetail(sh)), 60); return true;
    }, counts: () => ({ items: db.items.length, outfits: db.outfits.length, looks: db.looks.length, ideas: db.ideas.length, shop: shopList().length }) };
  window.renderFashion = render;
  Promise.all(["cloth:", "idea:", "wish:", "look:"].map((p) => K.loadPhotos(p))).then(render);
  render();
})();
