// ---------- Sağlıklı Beslenme › Tabak fikirleri ----------
// Pinterest vb. yerlerden bulunan dengeli tabak fotoğrafları: öğüne göre, denge etiketleriyle.
// localStorage "aurea.plates": { items: [{ id, title, meals: [], items, tags: [], links: [{ url }], note, fav, extra, at }] }
// Fotoğraflar IndexedDB "photos" deposunda: "plate:<id>" (+ ek fotoğraflar).
(() => {
  const K = AureaKit, esc = K.esc;
  const S = K.store("aurea.plates", { items: [] });
  const db = S.data;
  if (!Array.isArray(db.items)) db.items = [];
  // Eski kayıtlarda tek öğün vardı (meal); artık bir tabak birden çok öğüne ait olabilir (meals)
  let mig = false;
  db.items.forEach((x) => { if (!Array.isArray(x.meals)) { x.meals = x.meal ? [x.meal] : []; delete x.meal; mig = true; } });
  if (mig) S.save();
  const MEALS = ["kahvalti", "ara", "ogle", "aksam"];
  const TAGS = [["protein", "🥩"], ["sebze", "🥦"], ["karb", "🍞"], ["yag", "🥑"], ["meyve", "🍓"]];
  const DIET_MEAL = { kahvalti: "kahvalti", ara: "ara1", ogle: "aksam", aksam: "aksam" };
  const pkey = (id) => "plate:" + id;
  const fixURL = (u) => { u = String(u || "").trim(); if (!u) return ""; return /^https?:\/\//i.test(u) ? u : "https://" + u; };
  const kind = (u) => { const h = K.host(u); return /pinterest\.|pin\.it/.test(h) ? "📌 Pinterest" : /instagram\.com/.test(h) ? "📷 Instagram" : /tiktok\.com/.test(h) ? "🎵 TikTok" : /youtube\.com|youtu\.be/.test(h) ? "▶ YouTube" : "🔗 " + h; };
  const tagLabel = (k) => { const g = TAGS.find(([x]) => x === k); return g ? g[1] + " " + t("pl.tag." + k) : k; };

  const mealsOf = (x) => MEALS.filter((m) => (x.meals || []).includes(m));
  const mealText = (x) => mealsOf(x).map((m) => t("pl.meal." + m)).join(" · ");
  let el = null, meal = "", tagF = new Set(), favOnly = false, loaded = false, own = ""; // own: "" | "mine" | "insp"

  function render() {
    if (!el) return;
    const base = db.items.filter((x) => (!meal || (x.meals || []).includes(meal)) && (!favOnly || x.fav));
    const list = base.filter((x) => [...tagF].every((k) => (x.tags || []).includes(k)) && (!own || (own === "mine") === !!x.mine)).sort((a, b) => b.at - a.at);
    const nMine = db.items.filter((x) => x.mine).length;
    const n = (m) => db.items.filter((x) => (x.meals || []).includes(m)).length;
    el.innerHTML = `
      <section class="d-card pl-card">
        <div class="d-head"><h3>${t("pl.title")}</h3><button class="btn-primary" data-pl-new>＋ ${t("pl.add")}</button></div>
        <p class="d-hint">${t("pl.hint")}</p>
        <div class="f-chips m-filter pl-filter">
          <button class="${!meal && !favOnly ? "on" : ""}" data-pl-meal="">${t("m.all")} <span>${db.items.length}</span></button>
          ${MEALS.map((m) => `<button class="${meal === m ? "on" : ""}" data-pl-meal="${m}">${t("pl.meal." + m)} <span>${n(m)}</span></button>`).join("")}
          ${db.items.some((x) => x.fav) ? `<button class="${favOnly ? "on" : ""}" data-pl-fav>♥ ${t("pl.favs")}</button>` : ""}
        </div>
        ${db.items.length ? `<div class="f-chips pl-ownfilter" role="group" aria-label="${t("pl.ownLabel")}">
          <button class="${!own ? "on" : ""}" data-pl-own="" aria-pressed="${!own}">${t("pl.ownAll")}</button>
          <button class="${own === "mine" ? "on" : ""}" data-pl-own="mine" aria-pressed="${own === "mine"}">👩 ${t("pl.mine")} <span>${nMine}</span></button>
          <button class="${own === "insp" ? "on" : ""}" data-pl-own="insp" aria-pressed="${own === "insp"}">✨ ${t("pl.insp")} <span>${db.items.length - nMine}</span></button></div>` : ""}
        ${db.items.length ? `<div class="f-chips pl-tagfilter">${TAGS.map(([k, ic]) => `<button class="${tagF.has(k) ? "on" : ""}" data-pl-tag="${k}" aria-pressed="${tagF.has(k)}">${ic} ${t("pl.tag." + k)}</button>`).join("")}${tagF.size ? `<button class="pl-tagclear" data-pl-tagclear>✕ ${t("pl.clearTags")}</button>` : ""}</div>` : ""}
        ${list.length ? `<div class="pl-board">${list.map((x) => {
          const src = K.url(pkey(x.id));
          return `<button class="m-idea" data-pl-open="${x.id}">
            ${src ? `<div class="m-idea-img"><img src="${src}" alt="" decoding="async" />${K.photoBadge(pkey(x.id), x.extra)}${x.fav ? `<span class="k-badge">♥</span>` : ""}${x.mine ? `<span class="k-badge pl-minebadge" title="${t("pl.mine")}">👩</span>` : ""}</div>` : `<div class="m-idea-img empty"><span>🍽</span>${x.mine ? `<span class="k-badge pl-minebadge" title="${t("pl.mine")}">👩</span>` : ""}</div>`}
            <div class="m-idea-body">
              ${mealsOf(x).length ? `<small class="pl-mealtag">${mealText(x)}</small>` : ""}
              ${x.title ? `<b>${esc(x.title)}</b>` : ""}
              ${(x.tags || []).length ? `<span class="pl-icons" title="${(x.tags || []).map((k) => t("pl.tag." + k)).join(", ")}">${(x.tags || []).map((k) => (TAGS.find(([g]) => g === k) || ["", ""])[1]).join(" ")}</span>` : ""}
              ${K.linkChips(x.links, kind)}
            </div>
          </button>`;
        }).join("")}</div>` : `<div class="empty"><p>${t(db.items.length ? "pl.noneFilter" : "pl.empty")}</p></div>`}
      </section>`;
    
  }

  function detail(x) {
    const sh = K.open(`
      <div class="detail-bar"><div class="detail-tools"><button class="bubble-btn" data-edit aria-label="${t("edit")}">✎</button>
        <button class="bubble-btn del" data-del aria-label="${t("delete")}">✕</button></div><button class="close-x" data-close aria-label="${t("close")}">✕</button></div>
      ${K.gallery(pkey(x.id), x.extra, { cls: "m-idea-full" })}
      <div class="detail-head">
        <div class="detail-tags">${mealsOf(x).map((m) => `<span>${t("pl.meal." + m)}</span>`).join("")}${(x.tags || []).map((k) => `<span>${tagLabel(k)}</span>`).join("")}</div>
        ${x.title ? `<h3>${esc(x.title)}</h3>` : ""}
        <span class="pl-detailbtns"><button class="m-favbtn ${x.fav ? "on" : ""}" data-fav>${x.fav ? "♥ " + t("pl.favOn") : "♡ " + t("pl.favOff")}</button>
        <button class="m-favbtn ${x.mine ? "on" : ""}" data-mine aria-pressed="${!!x.mine}">👩 ${t(x.mine ? "pl.mineOn" : "pl.mineOff")}</button></span>
      </div>
      <div class="detail-body">
        ${K.nutriView(x.nutrition)}
        ${x.items ? `<h4>${t("pl.items")}</h4><ul class="pl-items">${x.items.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}
        ${x.links.length ? `<h4>${t("m.links")}</h4><div class="m-idealinks">${x.links.map((l) => `<a class="m-idealink" href="${esc(l.url)}" target="_blank" rel="noopener"><b>${esc(kind(l.url))}</b></a>`).join("")}</div>` : ""}
        ${x.note ? `<h4>${t("m.note")}</h4><p class="notes">${esc(x.note)}</p>` : ""}
        ${window.AureaDietAdd ? `<h4>${t("pl.toWeek")}</h4><p class="d-hint pl-weekhint">${t("pl.toWeekHint", { week: window.AureaDietAdd.weekLabel() })}</p>
          <div class="pl-weekbtns">${["kahvalti", "ara1", "aksam"].map((m) => `<button class="${mealsOf(x).some((k) => DIET_MEAL[k] === m) ? "btn-primary" : "btn-ghost"}" data-toweek="${m}">＋ ${t("meal." + m)}</button>`).join("")}</div>` : ""}
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    K.wireGallery(sh);
    sh.querySelector("[data-edit]").onclick = () => form(x);
    sh.querySelector("[data-fav]").onclick = () => { x.fav = !x.fav; S.save(); render(); detail(x); };
    sh.querySelector("[data-mine]").onclick = () => { x.mine = !x.mine; S.save(); render(); detail(x); };
    sh.querySelectorAll("[data-toweek]").forEach((b) => {
      b.onclick = () => {
        const name = x.title || mealText(x) || t("pl.title");
        const ok = window.AureaDietAdd.add(b.dataset.toweek, name, x.items || "");
        b.textContent = ok ? "✓ " + t("pl.added") : "✓ " + t("pl.already");
        b.disabled = true;
      };
    });
    const del = sh.querySelector("[data-del]");
    del.onclick = () => K.confirmDel(del, async () => { db.items = db.items.filter((y) => y.id !== x.id); S.save(); await K.delBlob("photos", pkey(x.id)); await K.delExtra(pkey(x.id), x.extra); K.close(); render(); });
  }

  function linkRow(u) { return `<div class="k-linkrow"><input name="link" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://pin.it/…" value="${esc(u || "")}" autocomplete="off" /><button type="button" class="tag-x" data-rmlink aria-label="${t("delete")}">✕</button></div>`; }

  function form(x) {
    const isNew = !x;
    x = x || { title: "", meals: [meal || "kahvalti"], items: "", tags: [], links: [], note: "" };
    const sh = K.open(`
      <form class="kit-form">
        <h3>${isNew ? t("pl.new") : t("pl.edit")}</h3>
        <div class="k-photo-slot"></div><div class="k-extra-slot"></div>
        <div><span class="field-label">${t("pl.mealLabel")}</span>
          <div class="f-chips">${MEALS.map((m) => `<label><input type="checkbox" name="meal" value="${m}" ${(x.meals || []).includes(m) ? "checked" : ""} /><span>${t("pl.meal." + m)}</span></label>`).join("")}</div></div>
        <label class="pl-minecheck"><input type="checkbox" name="mine" ${x.mine ? "checked" : ""} /><span>👩 ${t("pl.mineCheck")}</span></label>
        <label><span>${t("pl.name")}</span><input name="title" value="${esc(x.title || "")}" placeholder="${t("pl.namePh")}" autocomplete="off" /></label>
        <label><span>${t("pl.items")}</span><textarea name="items" rows="4" placeholder="${t("pl.itemsPh")}">${esc(x.items || "")}</textarea></label>
        ${K.nutriFields(x.nutrition)}
        <div><span class="field-label">${t("pl.balance")}</span>
          <div class="f-chips">${TAGS.map(([k, ic]) => `<label><input type="checkbox" name="tag" value="${k}" ${(x.tags || []).includes(k) ? "checked" : ""} /><span>${ic} ${t("pl.tag." + k)}</span></label>`).join("")}</div></div>
        <div class="k-linkfield"><span class="field-label">${t("m.links")}</span>
          <div class="k-linklist">${(x.links.length ? x.links : [{ url: "" }]).map((l) => linkRow(l.url)).join("")}</div>
          <button type="button" class="btn-ghost k-addlink" data-addlink>＋ ${t("m.addLink")}</button></div>
        <label><span>${t("m.note")}</span><textarea name="note" rows="2" placeholder="${t("pl.notePh")}">${esc(x.note || "")}</textarea></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const ph = K.photoField(f.querySelector(".k-photo-slot"), { src: isNew ? "" : K.url(pkey(x.id)), ratio: "3 / 4", label: t("pl.photo") });
    const ex = K.extraField(f.querySelector(".k-extra-slot"), isNew ? "" : pkey(x.id), x.extra);
    K.wireCover(f, ph, ex, isNew ? "" : pkey(x.id));
    f.addEventListener("click", (e) => {
      if (e.target.closest("[data-addlink]")) { f.querySelector(".k-linklist").insertAdjacentHTML("beforeend", linkRow("")); f.querySelector(".k-linklist .k-linkrow:last-child input").focus(); }
      const rm = e.target.closest("[data-rmlink]");
      if (rm) { const rows = f.querySelectorAll(".k-linkrow"); if (rows.length > 1) rm.closest(".k-linkrow").remove(); else rm.closest(".k-linkrow").querySelector("input").value = ""; }
    });
    f.querySelector("[data-cancel]").onclick = () => (isNew ? K.close() : detail(x));
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const p = ph.get(), el2 = f.elements;
      const d = {
        title: el2.title.value.trim(), meals: [...f.querySelectorAll("input[name=meal]:checked")].map((i) => i.value),
        items: el2.items.value.trim(), tags: [...f.querySelectorAll("input[name=tag]:checked")].map((i) => i.value),
        nutrition: K.readNutri(f), links: [...f.querySelectorAll("input[name=link]")].map((i) => fixURL(i.value)).filter(Boolean).map((url) => ({ url })), note: el2.note.value.trim(),
        mine: el2.mine.checked,
      };
      const hasPhoto = p.blob || (!isNew && K.url(pkey(x.id)) && !p.removed) || ex.get().list.length;
      if (!d.title && !d.items && !d.links.length && !hasPhoto) { f.querySelector(".k-photo-slot").classList.add("shake"); return; }
      let it = x;
      if (isNew) { it = { id: K.uid(), at: Date.now(), fav: false, ...d }; db.items.push(it); } else Object.assign(it, d);
      await K.applyPhoto(pkey(it.id), p);
      it.extra = await K.saveExtra(pkey(it.id), ex.get());
      S.save(); render(); detail(it);
    });
  }

  function onClick(e) {
    if (K.goLink(e)) return;
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.plNew != null) form(null);
    else if (b.dataset.plMeal != null) { meal = b.dataset.plMeal; favOnly = false; render(); }
    else if (b.dataset.plFav != null) { favOnly = !favOnly; meal = ""; render(); }
    else if (b.dataset.plOwn != null) { own = b.dataset.plOwn; render(); }
    else if (b.dataset.plTag) { const k = b.dataset.plTag; if (tagF.has(k)) tagF.delete(k); else tagF.add(k); render(); }
    else if (b.dataset.plTagclear != null) { tagF.clear(); render(); }
    else if (b.dataset.plOpen) { const x = db.items.find((y) => y.id === b.dataset.plOpen); if (x) detail(x); }
  }

  window.AureaPlates = {
    // Diyet sayfası "Tabak fikirleri" moduna geçince bu kutuyu verir
    mount(container) {
      el = container;
      el.addEventListener("click", onClick);
      render();
      if (!loaded) { loaded = true; K.loadPhotos("plate:").then(render); }
    },
    render: () => render(),
    count: () => db.items.length,
    list: () => db.items.map((x) => ({ ...x })),
    open(id) {
      const x = db.items.find((i) => i.id === id); if (!x) return false;
      if (location.hash !== "#diet") location.hash = "diet";
      setTimeout(() => detail(x), 80); return true;
    },
  };
  // Wellness › Sağlıklı Beslenme sekmesi artık yalnızca tabak fikirleri
  const host = document.getElementById("plates-root");
  if (host) window.AureaPlates.mount(host);
})();
