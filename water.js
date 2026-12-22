// ---------- Su takibi ----------
// Günlük hedef, hızlı ekleme (bardak / şişe), günün kayıtları, son 7 gün ve aylık özet.
// localStorage "aurea.water": { goal: ml, glass: ml, days: { "YYYY-MM-DD": [{ t: "HH:MM", ml }] } }
(() => {
  const KEY = "aurea.water";
  const root = document.getElementById("water-root");
  const pad = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (ml) => (ml >= 1000 ? `${(ml / 1000).toLocaleString(I18N.locale(), { maximumFractionDigits: 2 })} L` : `${ml} ml`);

  let db = { goal: 2000, glass: 250, days: {} };
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.days) db = Object.assign(db, d); } catch {}
  // Kaplar (bardak, şişe…): kullanıcı ad ve ml belirler; "quick" olanlar hızlı ekleme düğmesi olur.
  // İlk açılışta eski hazır düğmelerden oluşturulur; hazır olanların adı dile göre çevrilir (key).
  if (!Array.isArray(db.containers)) {
    db.containers = [["glass", db.glass], ["can", 330], ["bottle", 500], ["big", 1000]].map(([key, ml]) => ({ id: key, key, name: "", ml, quick: true }));
  }
  const cName = (c) => (c.key && !c.name ? t("wa." + c.key) : c.name);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
  const totalOf = (k) => (db.days[k] || []).reduce((a, x) => a + x.ml, 0);

  let day = new Date();
  let editIdx = -1; // düzenlenen kaydın sırası
  let month = new Date(day.getFullYear(), day.getMonth(), 1);

  function add(ml, date = new Date(), cname = "") {
    ml = Math.round(ml);
    if (!(ml > 0) || ml > 5000) return null;
    const k = keyOf(date), now = new Date();
    (db.days[k] = db.days[k] || []).push({ t: `${pad(now.getHours())}:${pad(now.getMinutes())}`, ml, ...(cname ? { c: cname } : {}) });
    save(); render();
    return totalOf(k);
  }
  function undo(date = new Date()) {
    const list = db.days[keyOf(date)];
    if (!list || !list.length) return null;
    const x = list.pop();
    if (!list.length) delete db.days[keyOf(date)];
    save(); render();
    return x.ml;
  }
  function setGoal(ml) {
    ml = Math.round(ml);
    if (!(ml >= 250 && ml <= 8000)) return false;
    db.goal = ml; save(); render();
    return true;
  }
  // Hedefe arka arkaya ulaşılan gün sayısı (bugün henüz bitmediyse dünden geriye sayılır)
  function streak() {
    let n = 0, d = new Date();
    if (totalOf(keyOf(d)) < db.goal) d = addDays(d, -1);
    while (totalOf(keyOf(d)) >= db.goal) { n++; d = addDays(d, -1); }
    return n;
  }

  function glassSVG(pct) {
    const h = 150, top = 14, fill = Math.max(0, Math.min(1, pct)) * (h - top - 6);
    return `<svg class="w-glass" viewBox="0 0 120 160" aria-hidden="true">
      <defs><clipPath id="w-clip"><path d="M18 ${top} L102 ${top} L92 ${h} L28 ${h} Z"/></clipPath>
        <linearGradient id="w-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent-hi)"/><stop offset="1" style="stop-color:var(--accent)"/></linearGradient></defs>
      <g clip-path="url(#w-clip)"><rect class="w-water" x="0" y="${h - fill}" width="120" height="${fill + 2}" fill="url(#w-grad)"/>
        ${fill > 4 ? `<path class="w-wave" d="M0 ${h - fill} q15 -5 30 0 t30 0 t30 0 t30 0 v6 h-120 z" style="fill:var(--wave, #c9617f)" opacity=".55"/>` : ""}</g>
      <path d="M18 ${top} L102 ${top} L92 ${h} L28 ${h} Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
    </svg>`;
  }

  function render() {
    if (!root) return;
    const k = keyOf(day), todayK = keyOf(new Date());
    const isToday = k === todayK;
    const total = totalOf(k), pct = total / db.goal, left = Math.max(0, db.goal - total);
    const list = db.days[k] || [];
    const dayShort = day.toLocaleDateString(I18N.locale(), { day: "numeric", month: "short" });
    const dayLabel = isToday ? t("wa.today") : day.toLocaleDateString(I18N.locale(), { weekday: "long", day: "numeric", month: "long" });
    const quickC = db.containers.filter((c) => c.quick && c.ml > 0);

    // son 7 gün
    const week = [...Array(7)].map((_, i) => { const d = addDays(new Date(), i - 6); return { d, ml: totalOf(keyOf(d)) }; });
    const maxW = Math.max(db.goal, ...week.map((x) => x.ml));

    // ay özeti
    const y = month.getFullYear(), m = month.getMonth(), dim = new Date(y, m + 1, 0).getDate();
    const mDays = [...Array(dim)].map((_, i) => new Date(y, m, i + 1)).filter((d) => d <= new Date());
    const logged = mDays.map((d) => totalOf(keyOf(d))).filter((v) => v > 0);
    const avg = logged.length ? Math.round(logged.reduce((a, b) => a + b, 0) / logged.length) : 0;
    const met = mDays.filter((d) => totalOf(keyOf(d)) >= db.goal).length;
    const isThisMonth = y === new Date().getFullYear() && m === new Date().getMonth();

    root.innerHTML = `
      <div class="d-weekbar">
        <button class="d-arrow" data-day="-1" aria-label="${t("wa.prevDay")}">‹</button>
        <div class="d-weeklabel"><small>${t("wa.day")}</small><b>${dayLabel}</b></div>
        <button class="d-arrow" data-day="1" aria-label="${t("wa.nextDay")}" ${isToday ? "disabled" : ""}>›</button>
        ${isToday ? "" : `<button class="btn-ghost d-today" data-day="0">${t("wa.backToday")}</button>`}
      </div>

      <section class="d-card w-today">
        <div class="w-main">
          ${glassSVG(pct)}
          <div class="w-stats">
            <div class="w-total"><b>${fmt(total)}</b><span>/ ${fmt(db.goal)}</span></div>
            <div class="w-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${db.goal}" aria-valuenow="${total}"><i style="width:${Math.min(100, pct * 100)}%"></i></div>
            <p class="w-left">${total >= db.goal ? t("wa.done") : t("wa.left", { ml: fmt(left), n: Math.ceil(left / db.glass) })}</p>
            <div class="w-quick">
              ${quickC.map((c) => `<button class="w-add" data-add="${c.ml}" data-cname="${esc(cName(c))}"><b>+${fmt(c.ml)}</b><small>${esc(cName(c))}</small></button>`).join("")}
            </div>
            <form class="w-custom">
              <input name="ml" type="number" inputmode="numeric" min="1" max="5000" step="1" data-i18n-ph="wa.customPh" placeholder="${t("wa.customPh")}" aria-label="${t("wa.customPh")}" />
              <button class="btn-primary" type="submit">${t("wa.addBtn")}</button>
            </form>
          </div>
        </div>
        ${list.length ? `
          <div class="w-loghead"><h4>${t("wa.history")}</h4><button class="btn-ghost w-undo" data-undo>↶ ${t("wa.undo")}</button></div>
          <ul class="w-log">${list.map((x, i) => editIdx === i ? `
            <li class="w-editrow"><input type="time" data-et value="${esc(x.t)}" aria-label="${t("wa.time")}" /><input type="number" min="1" max="5000" data-eml value="${x.ml}" aria-label="ml" />
              <button class="btn-primary w-esave" data-esave="${i}">${t("save")}</button><button class="tag-x" data-ecancel aria-label="${t("cancel")}">✕</button></li>` : `
            <li><span class="w-logwhen">${esc(dayShort)} · ${x.t}</span><b>${fmt(x.ml)}</b>${x.c ? `<small class="w-logc">${esc(x.c)}</small>` : ""}
              <button class="tag-x w-ebtn" data-edit="${i}" aria-label="${t("edit")}" title="${t("edit")}">✎</button>
              <button class="tag-x" data-del="${i}" aria-label="${t("wa.del")}" title="${t("wa.del")}">✕</button></li>`).reverse().join("")}</ul>`
          : `<p class="w-empty">${t("wa.empty")}</p>`}
      </section>

      <section class="d-card">
        <div class="d-head"><h3>${t("wa.week")}</h3><small class="w-streak">${streak() ? t("wa.streak", { n: streak() }) : ""}</small></div>
        <div class="w-chart">
          ${week.map(({ d, ml }) => `<div class="w-col ${ml >= db.goal ? "met" : ""} ${keyOf(d) === k ? "sel" : ""}" data-pick="${keyOf(d)}" title="${fmt(ml)}">
            <div class="w-colbar"><i style="height:${(ml / maxW) * 100}%"></i><em style="bottom:${(db.goal / maxW) * 100}%"></em></div>
            <small>${d.toLocaleDateString(I18N.locale(), { weekday: "short" })}</small><span>${ml ? (ml / 1000).toLocaleString(I18N.locale(), { maximumFractionDigits: 1 }) : "–"}</span></div>`).join("")}
        </div>
      </section>

      <section class="d-card">
        <div class="d-head"><h3>${t("wa.month")}</h3>
          <div class="w-monthnav">
            <button class="d-arrow" data-month="-1" aria-label="${t("wa.prevMonth")}">‹</button>
            <b>${month.toLocaleDateString(I18N.locale(), { month: "long", year: "numeric" })}</b>
            <button class="d-arrow" data-month="1" aria-label="${t("wa.nextMonth")}" ${isThisMonth ? "disabled" : ""}>›</button>
          </div>
        </div>
        <div class="w-summary">
          <div class="stat"><b>${avg ? fmt(avg) : "–"}</b><small>${t("wa.avg")}</small></div>
          <div class="stat"><b>${met}/${mDays.length}</b><small>${t("wa.met")}</small></div>
          <div class="stat"><b>${logged.length ? fmt(logged.reduce((a, b) => a + b, 0)) : "–"}</b><small>${t("wa.sum")}</small></div>
        </div>
        <div class="w-dots">
          ${[...Array(dim)].map((_, i) => { const d = new Date(y, m, i + 1), ml = totalOf(keyOf(d)), fut = d > new Date();
            return `<button class="w-dot ${fut ? "fut" : ml >= db.goal ? "met" : ml ? "part" : ""}" ${fut ? "disabled" : `data-pick="${keyOf(d)}"`} title="${d.toLocaleDateString(I18N.locale(), { day: "numeric", month: "long" })} · ${fmt(ml)}"
              style="--p:${Math.min(1, ml / db.goal)}">${i + 1}</button>`; }).join("")}
        </div>
      </section>

      <section class="d-card w-settings">
        <div class="d-head"><h3>${t("wa.settings")}</h3></div>
        <div class="w-setrow">
          <label><span>${t("wa.goal")}</span><input data-set="goal" type="number" inputmode="numeric" min="250" max="8000" step="50" value="${db.goal}" /> <small>ml</small></label>
        </div>
        <h4 class="w-ctitle">${t("wa.containers")}</h4>
        <p class="w-chint">${t("wa.containersHint")}</p>
        <div class="w-clist">
          ${db.containers.map((c) => `
            <div class="w-crow">
              <input data-cn="${c.id}" value="${esc(cName(c))}" placeholder="${t("wa.cNamePh")}" aria-label="${t("wa.cName")}" />
              <input data-cml="${c.id}" type="number" min="1" max="5000" value="${c.ml}" aria-label="ml" /><small>ml</small>
              <label class="w-cq"><input type="checkbox" data-cq="${c.id}" ${c.quick ? "checked" : ""} /> ${t("wa.cQuick")}</label>
              <button class="tag-x" data-cdel="${c.id}" aria-label="${t("delete")}" title="${t("delete")}">✕</button>
            </div>`).join("")}
        </div>
        <button class="btn-ghost w-cadd" data-cadd>＋ ${t("wa.cAdd")}</button>
      </section>`;
  }

  if (root) {
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.add) { add(+b.dataset.add, day, b.dataset.cname || ""); return; }
      if ("undo" in b.dataset) { editIdx = -1; undo(day); return; }
      if (b.dataset.edit != null) { editIdx = +b.dataset.edit; render(); const el = root.querySelector("[data-eml]"); if (el) el.focus(); return; }
      if ("ecancel" in b.dataset) { editIdx = -1; render(); return; }
      if (b.dataset.esave != null) {
        const k = keyOf(day), list = db.days[k] || [], x = list[+b.dataset.esave];
        const ml = Math.round(+root.querySelector("[data-eml]").value), tm = root.querySelector("[data-et]").value;
        if (x && ml > 0 && ml <= 5000) { if (x.ml !== ml) delete x.c; x.ml = ml; if (/^\d{2}:\d{2}$/.test(tm)) x.t = tm; list.sort((a, b2) => a.t.localeCompare(b2.t)); }
        editIdx = -1; save(); render(); return;
      }
      if ("cadd" in b.dataset) { db.containers.push({ id: Math.random().toString(36).slice(2, 9), name: "", ml: 250, quick: true }); save(); render(); const ins = root.querySelectorAll("[data-cn]"); ins[ins.length - 1].focus(); return; }
      if (b.dataset.cdel) { db.containers = db.containers.filter((c) => c.id !== b.dataset.cdel); save(); render(); return; }
      if (b.dataset.del != null) {
        editIdx = -1;
        const k = keyOf(day), list = db.days[k] || [];
        list.splice(+b.dataset.del, 1);
        if (!list.length) delete db.days[k];
        save(); render(); return;
      }
      if (b.dataset.day != null) { editIdx = -1; day = b.dataset.day === "0" ? new Date() : addDays(day, +b.dataset.day); if (day > new Date()) day = new Date(); render(); return; }
      if (b.dataset.month != null) { month = new Date(month.getFullYear(), month.getMonth() + +b.dataset.month, 1); render(); return; }
    });
    root.addEventListener("click", (e) => {
      const p = e.target.closest("[data-pick]");
      if (!p) return;
      const [Y, M, D] = p.dataset.pick.split("-").map(Number);
      day = new Date(Y, M - 1, D); render();
      root.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    root.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!e.target.elements.ml) return;
      const v = +e.target.elements.ml.value;
      if (v > 0) add(v, day);
    });
    root.addEventListener("change", (e) => {
      const ce = e.target;
      const cid = ce.dataset.cn || ce.dataset.cml || ce.dataset.cq;
      if (cid) {
        const c = db.containers.find((x) => x.id === cid);
        if (!c) return;
        if (ce.dataset.cn) { const v = ce.value.trim(); if (c.key && v === t("wa." + c.key)) c.name = ""; else { c.name = v; if (!v && !c.key) c.name = ""; } }
        if (ce.dataset.cml) { const v = Math.round(+ce.value); if (v > 0 && v <= 5000) { c.ml = v; if (c.key === "glass") db.glass = v; } }
        if (ce.dataset.cq) c.quick = ce.checked;
        save(); render(); return;
      }
      const el = e.target.closest("[data-set]");
      if (!el) return;
      const v = Math.round(+el.value);
      if (el.dataset.set === "goal" && v >= 250 && v <= 8000) db.goal = v;
      if (el.dataset.set === "glass" && v >= 50 && v <= 1000) db.glass = v;
      save(); render();
    });
  }

  // Asistan için
  window.AureaWater = {
    add: (ml) => add(ml),
    quick: () => db.containers.filter((c) => c.quick && c.ml > 0).map((c) => c.ml),
    containers: () => db.containers.filter((c) => c.quick && c.ml > 0).map((c) => ({ name: cName(c), ml: c.ml })),
    undo: () => undo(),
    setGoal,
    today: () => ({ total: totalOf(keyOf(new Date())), goal: db.goal, glass: db.glass }),
    glass: () => db.glass,
  };
  window.renderWater = render;
  render();
})();
