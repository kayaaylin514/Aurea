// ---------- Eklenebilecekler: bölümlere ayrılmış, düzenlenebilir not listesi ----------
// Her yazı doğrudan üstüne tıklanarak düzenlenir (otomatik kaydedilir).
(function () {
  const KEY = "aurea.ideas";
  const root = document.getElementById("ideas-root");
  if (!root) return;
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const it = (text) => ({ id: uid(), text, done: false });

  // İlk açılışta: YAPILACAKLAR.md'de bekleyen maddeler
  const SEED = () => [
    { id: uid(), title: "Sesli asistan Aurea", items: [
      it("Aurea açıkken \"Aurea\" deyince uyansın ve dinlemeye başlasın; \"kapan\" deyince kapansın"),
      it("Sohbet edebilsin (yapay zekâ; anahtar Supabase'de gizli saklanır)"),
      it("Görev verebileyim: takvime etkinlik, yapılacaklara/alınacaklara madde, alışkanlık işaretleme, kilo kaydetme"),
      it("Soru sorabileyim (ör. \"bu hafta ne kadar verdim?\")"),
      it("Cevapları sesli okusun"),
      it("Ayarlarda \"Dinleme modu: açık/kapalı\" düğmesi (pil için)"),
      it("Mac uygulamasında küçültülmüşken de dinleyebilsin"),
      it("iPhone/iPad: \"Hey Siri, Aurea\" kestirmesi → Aurea açılıp direkt dinlesin"),
    ] },
    { id: uid(), title: "Senkron (Supabase)", items: [
      it("Publishable key'i gönder"),
      it("SQL kodunu çalıştır (Bölüm 2)"),
      it("URL ayarları (Bölüm 3)"),
      it("Giriş ekranı, cihazlar arası senkron, fotoğraf yükleme"),
      it("\"Yedeği indir\" butonu"),
    ] },
    { id: uid(), title: "Sayfa içerikleri", items: [
      it("Meal Prep sayfasının içeriği"),
      it("Su sayfasının içeriği"),
    ] },
  ];

  let db = load();
  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.sections)) return d; } catch {}
    const d = { sections: SEED() };
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {}
    return d;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }
  const sec = (id) => db.sections.find((s) => s.id === id);

  function render() {
    root.innerHTML = `
      <div class="ideas-grid">
        ${db.sections.map((s) => `
          <section class="cal-card idea-card" data-sec="${s.id}">
            <div class="idea-head">
              <input class="idea-title" data-edit-title value="${esc(s.title)}" placeholder="${t("ideas.sectionPh")}" aria-label="${t("ideas.sectionPh")}" />
              <small>${s.items.filter((i) => i.done).length}/${s.items.length}</small>
              <button class="todo-del idea-secdel" data-del-sec aria-label="${t("ideas.delSection")}" title="${t("ideas.delSection")}">✕</button>
            </div>
            <ul class="todo-list">
              ${s.items.map((i) => `
                <li class="todo-item ${i.done ? "done" : ""}" data-item="${i.id}">
                  <button class="todo-check" data-toggle aria-pressed="${i.done}" aria-label="${esc(i.text)}"></button>
                  <textarea class="idea-text" data-edit-item rows="1" aria-label="${t("ideas.itemPh")}">${esc(i.text)}</textarea>
                  <button class="todo-del" data-del-item aria-label="${t("delete")}">✕</button>
                </li>`).join("")}
            </ul>
            <form class="todo-add idea-add">
              <input name="text" autocomplete="off" placeholder="${t("ideas.itemPh")}" aria-label="${t("ideas.itemPh")}" />
              <button type="submit" class="btn-primary" aria-label="${t("todo.add")}">+</button>
            </form>
          </section>`).join("")}
        <button class="idea-newsec" data-new-sec>＋ ${t("ideas.newSection")}</button>
      </div>`;
    fitAll();
  }
  const fitNow = () => root.querySelectorAll(".idea-text").forEach(fit);
  const fitAll = () => { fitNow(); requestAnimationFrame(fitNow); setTimeout(fitNow, 300); };
  // Çok satırlı notlar tam görünsün
  function fit(el) { el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; }

  root.addEventListener("input", (e) => { if (e.target.matches(".idea-text")) fit(e.target); });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && e.target.matches("[data-edit-item], [data-edit-title]")) { e.preventDefault(); e.target.blur(); }
  });
  // Yazı değişince kaydet (odak çıkınca)
  root.addEventListener("change", (e) => {
    const card = e.target.closest("[data-sec]"); if (!card) return;
    const s = sec(card.dataset.sec); if (!s) return;
    if (e.target.matches("[data-edit-title]")) { s.title = e.target.value.trim(); save(); }
    if (e.target.matches("[data-edit-item]")) {
      const i = s.items.find((x) => x.id === e.target.closest("[data-item]").dataset.item);
      const v = e.target.value.trim();
      if (!i) return;
      if (v) { i.text = v; save(); } else { s.items = s.items.filter((x) => x !== i); save(); render(); } // boşaltılırsa silinir
    }
  });
  root.addEventListener("submit", (e) => {
    e.preventDefault();
    const card = e.target.closest("[data-sec]"); const s = card && sec(card.dataset.sec);
    const v = e.target.elements.text.value.trim();
    if (!s || !v) return;
    s.items.push(it(v)); save(); render();
    root.querySelector(`[data-sec="${s.id}"] .idea-add input`).focus();
  });
  root.addEventListener("click", (e) => {
    if (e.target.closest("[data-new-sec]")) {
      const s = { id: uid(), title: "", items: [] };
      db.sections.push(s); save(); render();
      root.querySelector(`[data-sec="${s.id}"] .idea-title`).focus();
      return;
    }
    const card = e.target.closest("[data-sec]"); if (!card) return;
    const s = sec(card.dataset.sec); if (!s) return;
    if (e.target.closest("[data-del-sec]")) {
      if (s.items.length && !confirm(t("ideas.confirmDel", { name: s.title || "—" }))) return;
      db.sections = db.sections.filter((x) => x !== s); save(); render(); return;
    }
    const li = e.target.closest("[data-item]"); if (!li) return;
    const i = s.items.find((x) => x.id === li.dataset.item); if (!i) return;
    if (e.target.closest("[data-toggle]")) { i.done = !i.done; save(); render(); }
    else if (e.target.closest("[data-del-item]")) { s.items = s.items.filter((x) => x !== i); save(); render(); }
  });

  window.addEventListener("aurea:lang", render);
  window.addEventListener("resize", fitAll);
  if (document.fonts) document.fonts.ready.then(fitAll);
  window.renderIdeas = () => { render(); };
  // Sesli asistan için
  window.AureaIdeas = {
    sections: () => db.sections.map((s) => ({ id: s.id, title: s.title, items: s.items.map((i) => ({ id: i.id, text: i.text, done: !!i.done })) })),
    add(text, sectionTitle) {
      const q = String(sectionTitle || "").trim().toLocaleLowerCase("tr");
      let s = q ? db.sections.find((x) => x.title.toLocaleLowerCase("tr") === q) : null;
      if (!s && q) { s = { id: uid(), title: String(sectionTitle).trim(), items: [] }; db.sections.push(s); }
      if (!s) s = db.sections[0] || (db.sections[0] = { id: uid(), title: "Notlar", items: [] });
      s.items.push(it(String(text).trim())); save(); render();
      return s.title;
    },
  };
  render();
})();
