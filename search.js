// ---------- Uygulama içi arama (robotun yanındaki 🔍) ----------
// Tarifler, notlar, takvim, listeler, wishlist, moda, kitaplar, tabaklar, diyet arşivi,
// giderler, yemek planı ve eklenebilecekler içinde arar. Sonuca basınca ilgili yere gider.
(() => {
  const btn = document.getElementById("search-btn");
  if (!btn) return;
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Türkçe harfleri sadeleştir: "çorba" = "corba", "İ" = "i"
  const fold = (s) => String(s || "").toLocaleLowerCase("tr").replace(/[çğıöşüâîû]/g, (c) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" }[c])).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch { return null; } };
  const G = window;

  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="search-dlg" class="srch-dlg" aria-label="">
      <div class="srch-box">
        <div class="srch-bar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>
          <input type="search" id="srch-q" autocomplete="off" spellcheck="false" />
          <button type="button" class="srch-x" data-srch-close>✕</button>
        </div>
        <div class="srch-res" id="srch-res" role="listbox"></div>
      </div>
    </dialog>`);
  const dlg = document.getElementById("search-dlg");
  const inp = document.getElementById("srch-q");
  const res = document.getElementById("srch-res");
  let hits = [], cursor = 0;

  // Her kaynak: [grup, [{title, sub, text, go}]]
  function sources() {
    const out = [];
    const add = (g, items) => items.length && out.push([g, items]);

    // Sayfalar
    const pages = [["home", "nav.home"], ["wellness", "nav.wellness"], ["kitchen", "nav.kitchen"], ["recipes", "nav.recipes"], ["mealprep", "nav.mealplan"],
      ["weight", "nav.weight"], ["water", "nav.water"], ["workout", "nav.workout"], ["diet", "nav.diet"], ["sleep", "nav.sleep"], ["period", "nav.period"], ["foodlog", "nav.foodlog"], ["dietlib", "nav.dietlib"], ["habits", "nav.habits"], ["finance", "nav.finance"],
      ["wishlist", "nav.wishlist"], ["fashion", "nav.fashion"], ["books", "nav.books"], ["notes", "nav.notes"], ["ideas", "nav.ideas"], ["settings", "nav.settings"]];
    add("pages", pages.filter(([v]) => !(v === "ideas" && document.documentElement.dataset.device === "phone")).map(([v, k]) => ({ title: t(k), text: t(k) + " " + v, page: true, go: () => { location.hash = v; } })));

    if (G.AureaRecipes) add("recipes", G.AureaRecipes.list().map((r) => ({
      title: r.name, sub: (r.ingredients || []).slice(0, 4).join(", "), id: "r:" + r.id,
      text: [r.name, ...(r.ingredients || []), ...(r.tags || []), r.notes].join(" "), go: () => G.AureaRecipes.open(r.id) })));

    if (G.AureaNotes) add("notes", G.AureaNotes.list().map((n) => ({
      title: n.title || (n.text || "").slice(0, 40) || "—", sub: (n.text || "").slice(0, 90),
      text: (n.title || "") + " " + (n.text || ""), go: () => G.AureaNotes.open(n.id) })));

    if (G.AureaCal && G.AureaCal.all) add("calendar", G.AureaCal.all().sort((a, b) => b.date.localeCompare(a.date)).map((e) => {
      const [y, m, d] = e.date.split("-").map(Number);
      return { title: (e.star ? "★ " : "") + e.title, sub: new Date(y, m - 1, d).toLocaleDateString(I18N.locale(), { day: "numeric", month: "long", year: "numeric" }) + (e.time ? " · " + e.time : ""),
        text: e.title + " " + e.note, go: () => G.AureaCal.open(e.id) };
    }));

    const home = () => { location.hash = "home"; };
    ["todo", "shop"].forEach((g) => {
      const d = read(g === "todo" ? "aurea.todo" : "aurea.shopping");
      if (d && Array.isArray(d.items)) add(g, d.items.map((x) => ({ title: x.text, text: x.text, go: home })));
    });

    const wl = read("aurea.wishlist");
    if (wl && Array.isArray(wl.items)) {
      const W = G.AureaWishlist, F = G.AureaFashion;
      const wish = wl.items.filter((x) => x.inWishlist !== false);
      const fash = wl.items.filter((x) => W && W.inFashion && W.inFashion(x) && x.inWishlist === false);
      add("wishlist", wish.map((x) => ({ title: x.name, sub: (x.tags || []).join(", "), text: [x.name, x.note, ...(x.tags || [])].join(" "), go: () => W && W.open(x.id) })));
      if (F) add("fashion", fash.map((x) => ({ title: x.name, sub: t("m.tab.shop"), text: [x.name, x.note].join(" "), go: () => F.open(x.id) })));
    }
    const fa = read("aurea.fashion");
    if (fa && Array.isArray(fa.items) && G.AureaFashion) {
      const F = G.AureaFashion, grp = out.find(([g]) => g === "fashion");
      const items = fa.items.map((x) => ({ title: x.name || F.catName(x.cat), sub: F.catName(x.cat), text: [x.name, x.note, x.color, F.catName(x.cat)].join(" "), go: () => F.open(x.id) }));
      if (Array.isArray(fa.looks)) items.push(...fa.looks.map((x) => ({ title: F.lookName(x), sub: t("m.tab." + x.kind), text: [x.name, x.products, x.note, t("m.tab." + x.kind)].join(" "), go: () => F.openLook(x.id) })));
      // kombinler ve moda fikirleri
      if (F.outfits) items.push(...F.outfits().map((o) => ({ title: o.name || t("m.outfit"), sub: t("m.tab.outfits") + (o.items.length ? " · " + o.items.slice(0, 3).join(", ") : ""),
        text: [o.name, o.note, o.occasion && t("m.occ." + o.occasion), t("m.tab.outfits"), ...o.items].join(" "), go: () => F.openOutfit(o.id) })));
      if (F.ideas) items.push(...F.ideas().filter((x) => x.title || x.note).map((x) => ({ title: x.title || x.note.slice(0, 40), sub: t("m.tab.ideas"),
        text: [x.title, x.note].join(" "), go: () => F.openIdea(x.id) })));
      if (grp) grp[1].push(...items); else add("fashion", items);
    }

    // Spor: antrenman videoları
    if (G.AureaWorkout) add("workout", G.AureaWorkout.videos().map((v) => ({ title: v.name, sub: [...v.cats, ...v.focus].slice(0, 3).join(", "),
      text: [v.name, ...v.cats, ...v.focus].join(" "), go: () => G.AureaWorkout.open(v.id) })));
    // Alışkanlıklar (ad listesi; alışkanlık sayfasına gider)
    const wl2 = read("aurea.wellness");
    if (wl2 && wl2.months) {
      const names = [...new Set(Object.values(wl2.months).flatMap((m) => (m.habits || []).map((h) => h.name || "")).filter(Boolean))];
      add("habits", names.map((n) => ({ title: n, text: n, go: () => { location.hash = "habits"; } })));
    }

    if (G.AureaBooks) add("books", G.AureaBooks.list().map((b) => ({ title: b.title, sub: b.author || "", text: [b.title, b.author, b.note].join(" "), go: () => G.AureaBooks.detail(b.id) })));

    if (G.AureaPlates && G.AureaPlates.list) add("plates", G.AureaPlates.list().map((x) => ({
      title: x.title || "—", sub: (x.items || "").toString().split("\n").slice(0, 3).join(", "),
      text: [x.title, x.items, x.note].join(" "), go: () => G.AureaPlates.open(x.id) })));

    const dlx = (read("aurea.dietlib") || {}).edits || {};
    if (G.AureaDietLib) add("diet", G.AureaDietLib.items.map((o) => (dlx[o.id] ? { ...o, ...dlx[o.id] } : o)).map((e) => ({
      title: e.name, sub: t("meal." + e.meal) + " · " + e.items.slice(0, 3).join(", "),
      text: [e.name, ...e.items].join(" "),
      go: () => { G.__dietLib = { meal: e.meal, q: e.name }; if (location.hash !== "#dietlib") location.hash = "dietlib"; else G.renderDiet && G.renderDiet(); } })));

    const fin = read("aurea.finance");
    if (fin && Array.isArray(fin.items)) add("finance", fin.items.filter((x) => x.note).map((x) => ({
      title: x.note, sub: x.date + " · " + x.amount + " " + (fin.cur || ""), text: x.note, go: () => { location.hash = "finance"; } })));

    const mp = read("aurea.mealprep");
    if (mp && mp.weeks) {
      const items = [];
      Object.entries(mp.weeks).forEach(([wk, w]) => Object.entries((w && w.plan) || {}).forEach(([day, meals]) => Object.entries(meals || {}).forEach(([meal, txt]) => {
        if (!txt || !String(txt).trim()) return;
        const [y, m, d] = wk.split("-").map(Number), date = new Date(y, m - 1, d + +day);
        items.push({ title: String(txt).split("\n")[0], sub: date.toLocaleDateString(I18N.locale(), { weekday: "long", day: "numeric", month: "long" }) + " · " + t("mp.meal." + meal),
          text: String(txt), go: () => { location.hash = "mealprep"; setTimeout(() => G.AureaMealPrep && G.AureaMealPrep.show(date), 30); } });
      })));
      add("mealprep", items);
    }

    const ideas = read("aurea.ideas");
    // iPhone'da Eklenebilecekler sayfası yok: içeriği "Eklenebilecekler" notunda (Notlar araması bulur)
    if (document.documentElement.dataset.device !== "phone" && ideas && Array.isArray(ideas.sections)) add("ideas", ideas.sections.flatMap((sec) => (sec.items || []).map((x) => ({
      title: x.text, sub: sec.title, text: x.text + " " + sec.title, go: () => { location.hash = "ideas"; } }))));
    return out;
  }

  function search(q) {
    const words = fold(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const groups = [];
    sources().forEach(([g, items]) => {
      const found = items.filter((x) => x.title && words.every((w) => fold(x.text || x.title).includes(w)))
        .map((x) => ({ ...x, score: fold(x.title).startsWith(words[0]) ? 0 : fold(x.title).includes(words[0]) ? 1 : 2 }))
        .sort((a, b) => a.score - b.score).slice(0, 8);
      if (found.length) groups.push([g, found]);
    });
    return groups;
  }

  function mark(s, q) {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const f = fold(s);
    // fold() uzunluğu korur (tek harf → tek harf), o yüzden konumlar aynı
    if (f.length !== String(s).length) return esc(s);
    const on = new Array(f.length).fill(false);
    words.forEach((w) => { let i = f.indexOf(w); while (i >= 0 && w) { for (let j = i; j < i + w.length; j++) on[j] = true; i = f.indexOf(w, i + w.length); } });
    let out = "", open = false;
    [...String(s)].forEach((c, i) => { if (on[i] && !open) { out += "<mark>"; open = true; } if (!on[i] && open) { out += "</mark>"; open = false; } out += esc(c); });
    return out + (open ? "</mark>" : "");
  }

  function render() {
    const q = inp.value.trim();
    if (!q) { hits = []; res.innerHTML = `<p class="srch-hint">${t("srch.hint")}</p>`; return; }
    const groups = search(q);
    hits = groups.flatMap(([, items]) => items);
    cursor = 0;
    let i = 0;
    res.innerHTML = groups.length ? groups.map(([g, items]) => `
      <div class="srch-group"><h4>${t("srch.g." + g)}</h4>
        ${items.map((x) => `<button type="button" class="srch-item ${i === 0 ? "on" : ""}" data-hit="${i++}" role="option">
          <b>${mark(x.title, q)}</b>${x.sub ? `<small>${mark(x.sub, q)}</small>` : ""}</button>`).join("")}
      </div>`).join("") : `<p class="srch-hint">${t("srch.empty")}</p>`;
  }
  function pick(i) {
    const h = hits[i]; if (!h) return;
    dlg.close();
    // Bir sonraki adımda aç: aynı dokunuş açılan kartı "dışarı tıklandı" sayıp kapatmasın
    setTimeout(() => { try { h.go(); } catch (e) { console.error(e); } }, 0);
  }
  // Enter / klavyedeki "Ara": tek kayıt ya da adı tam eşleşen kayıt varsa doğrudan açılır;
  // birden fazla eşleşmede liste kalır (klavye kapanır), seçilen sonuç açılır. Ok tuşlarıyla seçilen her zaman açılır.
  let arrowed = false;
  function enter() {
    if (!hits.length) return;
    if (arrowed) return pick(cursor);
    const q = fold(inp.value.trim()), recs = hits.filter((h) => !h.page);
    const exact = recs.filter((h) => fold(h.title) === q);
    if (exact.length === 1) return pick(hits.indexOf(exact[0]));
    if (recs.length === 1) return pick(hits.indexOf(recs[0]));
    if (!recs.length && hits.length === 1) return pick(0);
    inp.blur();
  }
  function move(d) {
    if (!hits.length) return;
    cursor = (cursor + d + hits.length) % hits.length;
    res.querySelectorAll(".srch-item").forEach((b) => b.classList.toggle("on", +b.dataset.hit === cursor));
    const el = res.querySelector(`[data-hit="${cursor}"]`); if (el) el.scrollIntoView({ block: "nearest" });
  }

  function openSearch() {
    inp.placeholder = t("srch.ph");
    dlg.querySelector("[data-srch-close]").setAttribute("aria-label", t("srch.close"));
    dlg.setAttribute("aria-label", t("srch.open"));
    if (!dlg.open) dlg.showModal();
    inp.select(); render();
  }
  btn.addEventListener("click", openSearch);
  inp.addEventListener("input", () => { arrowed = false; render(); });
  inp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); arrowed = true; move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); arrowed = true; move(-1); }
    else if (e.key === "Enter") { e.preventDefault(); enter(); }
  });
  res.addEventListener("click", (e) => { const b = e.target.closest("[data-hit]"); if (b) pick(+b.dataset.hit); });
  dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-srch-close]")) dlg.close(); });
  // ⌘K / Ctrl+K ya da "/" ile aç
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openSearch(); return; }
    if (e.key === "/" && !dlg.open && !e.target.closest("input, textarea, select, [contenteditable]")) { e.preventDefault(); openSearch(); }
  });
  window.AureaSearch = { open: openSearch, search };
})();
