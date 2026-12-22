// ---------- Hızlı ekle (ana sayfa, üstteki ＋) ----------
// Her bölümün kendi "yeni kayıt" penceresini açar; ayrı bir veri saklamaz.
(() => {
  const actions = document.querySelector(".top-actions");
  if (!actions) return;
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const G = window;
  actions.insertAdjacentHTML("afterbegin", `
    <button class="search-btn qa-btn" id="qa-btn" type="button" aria-haspopup="menu" aria-expanded="false" data-i18n-aria="qa.open" aria-label="${t("qa.open")}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
    </button>`);
  document.body.insertAdjacentHTML("beforeend", `<div class="qa-panel" id="qa-panel" role="menu" hidden></div>`);
  const btn = document.getElementById("qa-btn"), panel = document.getElementById("qa-panel");

  // [anahtar, simge, ne yapar]
  const ITEMS = [
    ["event", "📅", () => G.AureaCal && G.AureaCal.newEvent()],
    ["task", "☑️", () => G.AureaLists && G.AureaLists.todo.newItem()],
    ["shop", "🛒", () => G.AureaLists && G.AureaLists.shop.newItem()],
    ["water", "💧", () => waterSheet()],
    ["expense", "💶", () => G.AureaFinance && G.AureaFinance.newEntry()],
    ["note", "📝", () => G.AureaNotes && G.AureaNotes.create()],
    ["recipe", "🍲", () => G.AureaRecipes && G.AureaRecipes.newRecipe()],
    ["cloth", "👗", () => G.AureaFashion && G.AureaFashion.newItem()],
    ["wish", "🛍️", () => G.AureaWishlist && G.AureaWishlist.newItem()],
  ];
  function draw() {
    panel.innerHTML = `<h4>${t("qa.title")}</h4><div class="qa-grid">${ITEMS.map(([k, ic]) =>
      `<button type="button" role="menuitem" class="qa-item" data-qa="${k}"><span>${ic}</span><b>${t("qa." + k)}</b></button>`).join("")}</div>`;
  }
  function close() { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.classList.remove("open"); }
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!panel.hidden) return close();
    draw();
    const r = btn.getBoundingClientRect();
    panel.style.top = Math.round(r.bottom + 10) + "px";
    // Sağ kenarı üst şeridin sağ ucuna (☰) hizalanır; genişlik ekrana sığar, taşmaz
    const edge = (document.querySelector(".top-actions") || btn).getBoundingClientRect().right;
    panel.style.right = Math.max(12, Math.round(document.documentElement.clientWidth - edge)) + "px";
    panel.style.maxHeight = Math.max(200, Math.round(window.innerHeight - r.bottom - 24)) + "px";
    panel.hidden = false;
    btn.setAttribute("aria-expanded", "true"); btn.classList.add("open");
    panel.querySelector(".qa-item").focus();
  });
  panel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-qa]");
    if (!b) return;
    close();
    const it = ITEMS.find(([k]) => k === b.dataset.qa);
    if (it) it[2]();
  });
  document.addEventListener("click", (e) => { if (!e.target.closest("#qa-panel, #qa-btn")) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  // Yalnızca ana sayfada görünür
  const sync = () => { const home = !location.hash || location.hash === "#home"; btn.hidden = !home; if (!home) close(); };
  window.addEventListener("hashchange", sync);
  sync();

  // Su: küçük pencere, bardak/şişe düğmeleri ya da elle ml
  function waterSheet() {
    const K = G.AureaKit, W = G.AureaWater;
    if (!K || !W) return;
    const fmt = (ml) => (ml >= 1000 ? `${(ml / 1000).toLocaleString(I18N.locale(), { maximumFractionDigits: 2 })} L` : `${ml} ml`);
    const sh = K.open(`
      <div class="kit-form qa-water">
        <h3>${t("qa.waterTitle")}</h3>
        <div class="qa-wbtns">${(W.containers ? W.containers() : W.quick().map((ml) => ({ name: "", ml }))).map((c) => `<button type="button" class="qa-wbtn" data-ml="${c.ml}">+${esc(fmt(c.ml))}${c.name ? ` <small>${esc(c.name)}</small>` : ""}</button>`).join("")}</div>
        <form class="qa-wcustom"><input type="number" min="1" max="5000" name="ml" placeholder="${t("qa.custom")}" /><button class="btn-primary" type="submit">${t("add")}</button></form>
        <p class="cal-hint qa-wmsg" aria-live="polite"></p>
        <div class="qa-wfoot"><button type="button" class="btn-ghost" data-close>${t("close")}</button></div>
      </div>`);
    const done = (ml) => {
      if (!(ml > 0)) return;
      W.add(ml);
      sh.querySelector(".qa-wmsg").textContent = t("qa.waterAdded", { ml: fmt(ml), total: fmt(W.today().total) });
    };
    sh.querySelector(".qa-water").onclick = (e) => {
      const b = e.target.closest("[data-ml]");
      if (b) done(+b.dataset.ml);
      if (e.target.closest("[data-close]")) K.close();
    };
    sh.querySelector(".qa-wcustom").onsubmit = (e) => { e.preventDefault(); const v = +e.target.elements.ml.value; e.target.reset(); done(v); };
  }
})();
