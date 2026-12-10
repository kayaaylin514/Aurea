// ---------- Meal Prep ----------
// Her hafta için iki tablo: üstte pişirilecekler, altta haftalık plan. Her gün sadece öğle ve akşam yemeği var.
(() => {
  const KEY = "aurea.mealprep";
  const MEALS = ["ogle", "aksam"];
  const TABLES = ["cook", "plan"];
  const root = document.getElementById("mealprep-root");
  if (!root) return;
  const pad = (n) => String(n).padStart(2, "0");
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -((x.getDay() + 6) % 7)); };

  let db = { weeks: {} };
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.weeks) db = d; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
  let week = mondayOf(new Date());
  const getWeek = (create) => {
    const k = keyOf(week);
    if (!db.weeks[k] && create) db.weeks[k] = { cook: {}, plan: {} };
    return db.weeks[k] || { cook: {}, plan: {} };
  };
  function weekLabel() {
    const loc = I18N.locale(), end = addDays(week, 6), full = { day: "numeric", month: "long", year: "numeric" };
    if (week.getMonth() === end.getMonth()) return `${week.getDate()} – ${end.toLocaleDateString(loc, full)}`;
    return `${week.toLocaleDateString(loc, { day: "numeric", month: "long" })} – ${end.toLocaleDateString(loc, full)}`;
  }
  function autoGrow(el) { el.style.height = "auto"; el.style.height = el.scrollHeight + 2 + "px"; }

  function table(w, tb) {
    const todayKey = keyOf(new Date());
    const days = t("d.days");
    return `
      <section class="d-card">
        <div class="d-head"><h3>${t("mp." + tb)}</h3></div>
        <div class="d-days">
          ${days.map((name, i) => {
            const date = addDays(week, i);
            const isToday = keyOf(date) === todayKey;
            const day = (w[tb] && w[tb][i]) || {};
            return `
              <div class="d-day ${isToday ? "today" : ""}">
                <div class="d-dayhead"><b>${name}</b><span>${date.toLocaleDateString(I18N.locale(), { day: "numeric", month: "short" })}${isToday ? ` · ${t("d.today")}` : ""}</span></div>
                ${MEALS.map((k) => `
                  <div class="d-meal">
                    <span>${t("mp.meal." + k)}</span>
                    <div class="d-mealin"><textarea rows="1" data-tb="${tb}" data-day="${i}" data-meal="${k}" placeholder="–" aria-label="${name} ${t("mp.meal." + k)}">${esc(day[k] || "")}</textarea></div>
                  </div>`).join("")}
              </div>`;
          }).join("")}
        </div>
      </section>`;
  }

  function render() {
    const w = getWeek();
    const isThisWeek = keyOf(week) === keyOf(mondayOf(new Date()));
    root.innerHTML = `
      <div class="d-weekbar">
        <button class="d-arrow" data-week="-1" aria-label="${t("d.prevWeek")}">‹</button>
        <div class="d-weeklabel"><small>${t("d.week")}</small><b>${weekLabel()}</b></div>
        <button class="d-arrow" data-week="1" aria-label="${t("d.nextWeek")}">›</button>
        ${isThisWeek ? "" : `<button class="btn-ghost d-today" data-week="0">${t("d.thisWeek")}</button>`}
      </div>
      ${TABLES.map((tb) => table(w, tb)).join("")}`;
    root.querySelectorAll("textarea").forEach(autoGrow);
  }

  root.addEventListener("input", (e) => {
    const el = e.target;
    if (el.tagName !== "TEXTAREA" || !el.dataset.tb) return;
    autoGrow(el);
    const w = getWeek(true);
    const tb = (w[el.dataset.tb] = w[el.dataset.tb] || {});
    tb[el.dataset.day] = tb[el.dataset.day] || {};
    tb[el.dataset.day][el.dataset.meal] = el.value;
    save();
  });
  root.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-week]");
    if (!btn) return;
    week = btn.dataset.week === "0" ? mondayOf(new Date()) : addDays(week, 7 * +btn.dataset.week);
    render();
  });

  window.renderMealPrep = render;
  render();
})();
