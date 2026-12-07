// ---------- Ana sayfa listeleri ----------
// Bugün yapılacaklar: her gün sıfırlanır; takvimdeki "Görevler" o gün otomatik eklenir.
// Alınacaklar: sıfırlanmaz; alınanlar üstü çizili kalır, "Alınanları temizle" ile silinir.
function aureaList({ rootId, storeKey, prefix, daily, withCal }) {
  const TKEY = storeKey;
  const root = document.getElementById(rootId);
  if (!root) return;
  const pad = (n) => String(n).padStart(2, "0");
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let db = load();
  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(TKEY)); } catch {}
    // Yeni gün → liste sıfırlanır (sadece günlük listede)
    if (!d || !Array.isArray(d.items) || (daily && d.date !== todayKey())) d = { date: todayKey(), items: [] };
    return d;
  }
  function save() { try { localStorage.setItem(TKEY, JSON.stringify(db)); } catch {} }
  function freshDay() { if (daily && db.date !== todayKey()) { db = load(); save(); render(); } }

  function render() {
    const cal = withCal && window.AureaCal ? window.AureaCal.tasksOn(todayKey()) : [];
    const items = [
      ...cal.map((e) => ({ id: e.id, text: e.title, done: !!e.done, color: e.color, cal: true })),
      ...db.items,
    ];
    root.innerHTML = `
      <section class="cal-card todo">
        <div class="todo-head">
          <h3>${t(prefix + ".title")}</h3>
          <small>${items.filter((i) => i.done).length}/${items.length}</small>
        </div>
        <form class="todo-add">
          <input name="text" autocomplete="off" placeholder="${t(prefix + ".ph")}" aria-label="${t(prefix + ".ph")}" />
          <button type="submit" class="btn-primary" aria-label="${t("todo.add")}">+</button>
        </form>
        <ul class="todo-list">
          ${items.length ? items.map((i) => `
            <li class="todo-item ${i.done ? "done" : ""}">
              <button class="todo-check" data-todo-toggle="${i.id}" data-cal="${i.cal ? 1 : ""}" aria-pressed="${i.done}"
                ${i.color ? `style="--c:${i.color}"` : ""} aria-label="${esc(i.text)}"></button>
              <span class="todo-text">${esc(i.text)}</span>
              ${i.cal ? `<span class="todo-badge" title="${t("todo.fromCal")}">📅</span>` : `<button class="todo-del" data-todo-del="${i.id}" aria-label="${t("delete")}">✕</button>`}
            </li>`).join("") : `<li class="cal-empty">${t(prefix + ".empty")}</li>`}
        </ul>
        ${!daily && db.items.some((i) => i.done) ? `<button class="todo-clear" data-todo-clear>${t(prefix + ".clear")}</button>` : ""}
      </section>`;
  }

  root.addEventListener("submit", (e) => {
    e.preventDefault();
    freshDay();
    const input = e.target.elements.text;
    const text = input.value.trim();
    if (!text) return;
    db.items.push({ id: uid(), text, done: false });
    save(); render();
    root.querySelector(".todo-add input").focus();
  });
  root.addEventListener("click", (e) => {
    const tg = e.target.closest("[data-todo-toggle]");
    const del = e.target.closest("[data-todo-del]");
    if (e.target.closest("[data-todo-clear]")) { db.items = db.items.filter((x) => !x.done); save(); render(); return; }
    if (tg) {
      if (tg.dataset.cal) { window.AureaCal.toggle(tg.dataset.todoToggle); return; } // takvim yeniden çizer + haber verir
      const it = db.items.find((x) => x.id === tg.dataset.todoToggle);
      if (it) { it.done = !it.done; save(); render(); }
    } else if (del) {
      db.items = db.items.filter((x) => x.id !== del.dataset.todoDel);
      save(); render();
    }
  });

  if (withCal) window.addEventListener("aurea:tasks", render);
  window.addEventListener("aurea:lang", render);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) freshDay(); });
  setInterval(freshDay, 60 * 1000); // gece yarısı açık kalırsa da sıfırlansın
  render();
}
aureaList({ rootId: "todo-root", storeKey: "aurea.todo", prefix: "todo", daily: true, withCal: true });
aureaList({ rootId: "shop-root", storeKey: "aurea.shopping", prefix: "shop", daily: false, withCal: false });
