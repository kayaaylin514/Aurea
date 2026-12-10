// ---------- Wishlist ----------
// Tarif kartları gibi fotoğraflı kartlar: ürün adı, fiyat, satın alma linkleri, not, öncelik; "Aldım" ile işaretlenir.
// localStorage "aurea.wishlist": { items: [{ id, name, price, cur, links: [url], note, prio (1-3), bought, photoPos, at }] }
// Fotoğraflar IndexedDB "photos" deposunda "wish:<id>" anahtarıyla.
(() => {
  const K = AureaKit, esc = K.esc;
  const root = document.getElementById("wishlist-root");
  const S = K.store("aurea.wishlist", { items: [] });
  const db = S.data;
  let filter = "want"; // want | bought | all
  const pkey = (id) => "wish:" + id;
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  const fixURL = (u) => { u = u.trim(); if (!u) return ""; return /^https?:\/\//i.test(u) ? u : "https://" + u; };

  function render() {
    if (!root) return;
    const want = db.items.filter((x) => !x.bought), bought = db.items.filter((x) => x.bought);
    const list = (filter === "want" ? want : filter === "bought" ? bought : db.items).slice().sort((a, b) => (b.prio || 1) - (a.prio || 1) || b.at - a.at);
    // para birimlerine göre toplam
    const totals = {};
    want.forEach((x) => { if (x.price) totals[x.cur || "TRY"] = (totals[x.cur || "TRY"] || 0) + x.price; });
    root.innerHTML = `
      <div class="k-toolbar">
        <div class="k-seg">${["want", "bought", "all"].map((f) => `<button class="${filter === f ? "on" : ""}" data-filter="${f}">${t("wl.f." + f)} <span>${f === "want" ? want.length : f === "bought" ? bought.length : db.items.length}</span></button>`).join("")}</div>
        <span class="k-total">${Object.keys(totals).length ? t("wl.total", { n: Object.entries(totals).map(([c, v]) => K.money(v, c)).join(" + ") }) : ""}</span>
        <button class="btn-primary" data-new>＋ ${t("wl.add")}</button>
      </div>
      <div class="cards k-cards">
        ${list.length ? list.map((x) => `
          <button class="card k-card ${x.bought ? "bought" : ""}" data-open="${x.id}">
            <div class="card-art">${K.url(pkey(x.id)) ? `<img src="${K.url(pkey(x.id))}" alt="" loading="lazy" style="object-position:${(x.photoPos || {}).x ?? 50}% ${(x.photoPos || {}).y ?? 50}%" />` : ""}
              ${x.prio === 3 ? `<span class="k-badge">♥ ${t("wl.p3")}</span>` : ""}${x.bought ? `<span class="k-badge done">✓ ${t("wl.bought")}</span>` : ""}</div>
            <div class="card-body">
              <h3 class="card-name">${esc(x.name)}</h3>
              <div class="card-meta">${x.price ? `<span class="k-price">${K.money(x.price, x.cur)}</span>` : ""}${(x.links || []).length ? `<span>🔗 ${x.links.length > 1 ? t("wl.nLinks", { n: x.links.length }) : esc(host(x.links[0]))}</span>` : ""}</div>
            </div>
          </button>`).join("")
        : `<div class="empty" style="grid-column:1/-1"><p>${t(filter === "bought" ? "wl.emptyBought" : "wl.empty")}</p></div>`}
      </div>`;
  }

  function detail(x) {
    const src = K.url(pkey(x.id)), pos = x.photoPos || { x: 50, y: 50 };
    const sh = K.open(`
      <div class="detail-bar"><div class="detail-tools"><button class="bubble-btn" data-edit title="${t("edit")}" aria-label="${t("edit")}">✎</button>
        <button class="bubble-btn del" data-del title="${t("delete")}" aria-label="${t("delete")}">✕</button></div>
        <button class="close-x" data-close aria-label="${t("close")}">✕</button></div>
      ${src ? `<img class="detail-photo" src="${src}" alt="" style="object-position:${pos.x}% ${pos.y}%" />` : ""}
      <div class="detail-head ${src ? "has-photo" : ""}">
        ${x.prio ? `<div class="detail-tags"><span>${t("wl.p" + x.prio)}</span></div>` : ""}
        <h3>${esc(x.name)}</h3>
        ${x.price ? `<p class="k-bigprice">${K.money(x.price, x.cur)}</p>` : ""}
      </div>
      <div class="detail-body">
        ${(x.links || []).length ? `<h4>${t("wl.links")}</h4><div class="k-links">${x.links.map((u) => `<a class="btn-primary k-link" href="${esc(u)}" target="_blank" rel="noopener">🛍 ${esc(host(u))}</a>`).join("")}</div>` : ""}
        ${x.note ? `<h4>${t("wl.note")}</h4><p class="notes">${esc(x.note)}</p>` : ""}
        <div class="detail-actions"><button class="${x.bought ? "btn-ghost" : "btn-primary"}" data-toggle>${x.bought ? t("wl.unbuy") : "✓ " + t("wl.buy")}</button></div>
      </div>`, "k-detail");
    sh.querySelector("[data-close]").onclick = K.close;
    sh.querySelector("[data-edit]").onclick = () => form(x);
    const del = sh.querySelector("[data-del]");
    del.onclick = () => K.confirmDel(del, async () => { db.items = db.items.filter((y) => y.id !== x.id); S.save(); await K.delBlob("photos", pkey(x.id)); K.close(); render(); });
    sh.querySelector("[data-toggle]").onclick = () => { x.bought = !x.bought; S.save(); render(); detail(x); };
  }

  function form(x) {
    const isNew = !x;
    x = x || { name: "", price: 0, cur: "TRY", links: [""], note: "", prio: 2 };
    const links = (x.links && x.links.length ? x.links : [""]);
    const sh = K.open(`
      <form class="kit-form">
        <h3>${isNew ? t("wl.add") : t("wl.edit")}</h3>
        <div class="k-photo-slot"></div>
        <label><span>${t("wl.name")}</span><input name="name" required value="${esc(x.name)}" autocomplete="off" /></label>
        <div class="row">
          <label class="grow"><span>${t("wl.price")}</span><input name="price" inputmode="decimal" value="${x.price || ""}" autocomplete="off" /></label>
          <label><span>${t("fin.currency")}</span><select name="cur">${K.CURRENCIES.map((c) => `<option ${c === (x.cur || "TRY") ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        </div>
        <div><span class="field-label">${t("wl.prio")}</span>
          <div class="f-chips">${[1, 2, 3].map((p) => `<label><input type="radio" name="prio" value="${p}" ${p === (x.prio || 2) ? "checked" : ""} /><span>${t("wl.p" + p)}</span></label>`).join("")}</div></div>
        <div class="k-linkfield"><span class="field-label">${t("wl.links")}</span>
          <div class="k-linklist">${links.map((u) => `<div class="k-linkrow"><input name="link" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://…" value="${esc(u)}" autocomplete="off" /><button type="button" class="tag-x" data-rmlink aria-label="${t("delete")}">✕</button></div>`).join("")}</div>
          <button type="button" class="btn-ghost k-addlink" data-addlink>＋ ${t("wl.addLink")}</button></div>
        <label><span>${t("wl.note")}</span><textarea name="note" rows="3">${esc(x.note || "")}</textarea></label>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">${t("save")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    const ph = K.photoField(f.querySelector(".k-photo-slot"), { src: isNew ? "" : K.url(pkey(x.id)), pos: x.photoPos, ratio: "4 / 3" });
    f.querySelector("[data-cancel]").onclick = () => (isNew ? K.close() : detail(x));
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
        links: [...f.querySelectorAll("input[name=link]")].map((i) => fixURL(i.value)).filter(Boolean), photoPos: ph.get().pos };
      if (!d.name) return;
      let item = x;
      if (isNew) { item = { id: K.uid(), at: Date.now(), bought: false, ...d }; db.items.push(item); }
      else Object.assign(item, d);
      await K.applyPhoto(pkey(item.id), ph.get());
      S.save(); render(); detail(item);
    });
  }

  if (root) {
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.filter) { filter = b.dataset.filter; render(); }
      else if (b.dataset.new != null) form(null);
      else if (b.dataset.open) detail(db.items.find((x) => x.id === b.dataset.open));
    });
  }
  window.AureaWishlist = {
    list: () => db.items.map((x) => ({ ...x })),
    total: () => { const tt = {}; db.items.filter((x) => !x.bought && x.price).forEach((x) => { tt[x.cur || "TRY"] = (tt[x.cur || "TRY"] || 0) + x.price; }); return tt; },
    add(name, price) { const item = { id: K.uid(), at: Date.now(), bought: false, name, price: price || 0, cur: "TRY", links: [], note: "", prio: 2, photoPos: { x: 50, y: 50 } }; db.items.push(item); S.save(); render(); return item; },
    setBought(id, on) { const x = db.items.find((y) => y.id === id); if (!x) return false; x.bought = on; S.save(); render(); return true; },
  };
  window.renderWishlist = render;
  K.loadPhotos("wish:").then(render);
  render();
})();
