// ---------- Regl takibi ----------
// localStorage "aurea.period": { items: [{ id, start: "YYYY-MM-DD", end: "YYYY-MM-DD" | "", flow: "" | light | medium | heavy, sym: [], note }], mask: bool }
// Hassas veri: genel aramaya, ana sayfaya ya da takvime gönderilmez. Teşhis yapılmaz.
// Gelecek döngüler yalnızca girilen kayıtların ortalamasından kabaca tahmin edilir (takvimde kesik çizgili).
(() => {
  const KEY = "aurea.period";
  const root = document.getElementById("period-root");
  if (!root) return;
  const pad = (n) => String(n).padStart(2, "0");
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const dayDiff = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 86400000);
  const SYM = ["cramps", "headache", "bloating", "fatigue", "acne", "mood", "backache", "breast", "nausea", "cravings"];
  const FLOW = ["light", "medium", "heavy"];

  let db = (() => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.items)) return d; } catch {} return { items: [] }; })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
  let month = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })();
  let form = null; // null: kapalı, { ...kayıt } düzenleniyor / yeni
  let msg = "";

  const today = () => keyOf(new Date());
  const endOf = (x) => x.end || x.start; // bitiş girilmemişse yalnızca başlangıç günü işaretlenir (eksik kayıttan tahmin yok)
  const recOn = (k) => db.items.find((x) => x.start <= k && k <= endOf(x));
  const fmtD = (k, opt = { day: "numeric", month: "short", year: "numeric" }) => fromKey(k).toLocaleDateString(I18N.locale(), opt);

  const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const avg = (a) => a.reduce((s, n) => s + n, 0) / a.length;
  // Tahmin: kayıtlı başlangıçlar arasındaki aralıkların (15–60 gün) son 6 tanesinin ortalaması; süre, bitişi girilmiş kayıtların ortalaması
  function predict() {
    const starts = [...new Set(db.items.map((x) => x.start))].sort();
    if (starts.length < 2) return null;
    const gaps = starts.slice(1).map((k, i) => dayDiff(starts[i], k)).filter((g) => g >= 15 && g <= 60).slice(-6);
    if (!gaps.length) return null;
    const cyc = Math.round(avg(gaps));
    const lens = db.items.filter((x) => x.end).map((x) => dayDiff(x.start, x.end) + 1).filter((n) => n > 0 && n <= 15).slice(-6);
    const len = lens.length ? Math.round(avg(lens)) : 5;
    const t0 = today();
    let next = addDays(starts[starts.length - 1], cyc);
    while (addDays(next, len - 1) < t0) next = addDays(next, cyc);
    const list = [0, 1, 2].map((i) => { const st = addDays(next, i * cyc); return { start: st, end: addDays(st, len - 1) }; });
    return { cyc, len, list };
  }
  let pred = null;
  const predOn = (k) => !recOn(k) && pred && pred.list.some((p) => p.start <= k && k <= p.end);

  function calendar() {
    const y = month.getFullYear(), m = month.getMonth();
    const first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
    const wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(I18N.locale(), { weekday: "short" }));
    const cells = [];
    for (let i = 0; i < first; i++) cells.push(`<span class="pr-cell empty"></span>`);
    for (let d = 1; d <= days; d++) {
      const k = `${y}-${pad(m + 1)}-${pad(d)}`, r = recOn(k), isT = k === today();
      const edge = r ? (k === r.start ? " first" : "") + (k === endOf(r) ? " last" : "") : "";
      cells.push(`<button type="button" class="pr-cell${r ? " on" + edge : ""}${predOn(k) ? " pred" : ""}${isT ? " today" : ""}${form && form.id && r && r.id === form.id ? " sel" : ""}" data-day="${k}"
        aria-label="${fmtD(k, { day: "numeric", month: "long" })}${r ? " · " + t("pr.marked") : predOn(k) ? " · " + t("pr.predicted") : ""}">${d}</button>`);
    }
    return `<div class="pr-cal"><div class="pr-wd">${wd.map((w) => `<span>${w}</span>`).join("")}</div><div class="pr-grid">${cells.join("")}</div></div>`;
  }

  function formCard() {
    const f = form, isNew = !f.id;
    return `
      <div class="pr-form">
        <h3 class="pr-ftitle">${t(isNew ? "pr.newTitle" : "pr.editTitle")}</h3>
        <form class="pr-fgrid">
          <label><span>${t("pr.start")}</span><input type="date" name="start" required value="${f.start || ""}" max="${today()}" /></label>
          <label><span>${t("pr.end")} <small>(${t("pr.optional")})</small></span><input type="date" name="end" value="${f.end || ""}" /></label>
          <div class="pr-full"><span class="field-label">${t("pr.flow")} <small>(${t("pr.optional")})</small></span>
            <div class="f-chips">${FLOW.map((k) => `<label><input type="radio" name="flow" value="${k}" ${f.flow === k ? "checked" : ""} /><span>${t("pr.flow." + k)}</span></label>`).join("")}
              ${f.flow ? `<button type="button" class="pr-clearflow" data-clearflow>✕ ${t("pr.clear")}</button>` : ""}</div></div>
          <div class="pr-full"><span class="field-label">${t("pr.sym")} <small>(${t("pr.optional")})</small></span>
            <div class="f-chips">${SYM.map((k) => `<label><input type="checkbox" name="sym" value="${k}" ${(f.sym || []).includes(k) ? "checked" : ""} /><span>${t("pr.sym." + k)}</span></label>`).join("")}</div></div>
          <label class="pr-full"><span>${t("pr.note")}</span><textarea name="note" rows="2" placeholder="${t("pr.notePh")}">${esc(f.note || "")}</textarea></label>
          ${msg ? `<p class="sl-msg pr-full" role="alert">${esc(msg)}</p>` : ""}
          <div class="pr-actions pr-full">
            ${isNew ? "<span></span>" : `<button type="button" class="btn-ghost danger" data-delrec="${f.id}">${t("delete")}</button>`}
            <span><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button>
            <button class="btn-primary" type="submit">${t("save")}</button></span>
          </div>
        </form>
      </div>`;
  }

  function render() {
    const now = new Date(), isNow = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
    const list = [...db.items].sort((a, b) => b.start.localeCompare(a.start));
    root.classList.remove("pr-masked"); // gizleme kaldırıldı; kayıtlar hep görünür
    pred = predict();
    root.innerHTML = `
      <div class="pr-body">
        <section class="d-card pr-calcard">
          <div class="d-head"><h3>${t("pr.calendar")}</h3><button class="btn-primary" data-new>＋ ${t("pr.add")}</button></div>
          <div class="d-weekbar pr-monthbar">
            <button class="d-arrow" data-month="-1" aria-label="${t("sl.prevMonth")}">‹</button>
            <div class="d-weeklabel"><small>${t("sl.month")}</small><b>${month.toLocaleDateString(I18N.locale(), { month: "long", year: "numeric" })}</b></div>
            <button class="d-arrow" data-month="1" aria-label="${t("sl.nextMonth")}">›</button>
            ${isNow ? "" : `<button class="btn-ghost d-today" data-month="0">${t("sl.thisMonth")}</button>`}
          </div>
          ${calendar()}
          ${pred ? `<div class="pr-legend"><span><i class="pr-lg on"></i>${t("pr.marked")}</span><span><i class="pr-lg pred"></i>${t("pr.predicted")}</span></div>` : ""}
        </section>
        <div class="pr-side">
        <section class="d-card pr-future">
          <div class="d-head"><h3>${t("pr.future")}</h3></div>
          ${pred ? `<ul class="pr-list pr-flist">${pred.list.map((p) => {
            const n = dayDiff(today(), p.start);
            return `<li><div class="pr-when"><b>${t("pr.expected", { d: fmtD(p.start, { day: "numeric", month: "long", year: "numeric" }) })}</b>
              <span>${n > 0 ? t("pr.inDays", { n }) : n === 0 ? t("pr.todayExp") : t("pr.started")} · ${t("pr.mayLast", { n: pred.len })}</span></div></li>`;
          }).join("")}</ul>
          <p class="pr-avg">${t("pr.avgCycle", { n: pred.cyc })} · ${t("pr.avgLen", { n: pred.len })}</p>` : `<p class="d-empty">${t("pr.predNeed")}</p>`}
        </section>
        <section class="d-card pr-history">
          <div class="d-head"><h3>${t("pr.history")}</h3></div>
          ${list.length ? `<ul class="pr-list">${list.map((x, i) => {
            const prev = list[i + 1];
            const len = x.end ? dayDiff(x.start, x.end) + 1 : 0;
            const gap = prev ? dayDiff(prev.start, x.start) : 0;
            return `<li>
              <div class="pr-when"><b>${fmtD(x.start)}${x.end ? ` – ${fmtD(x.end)}` : ""}</b>
                <span>${x.end ? t("pr.days", { n: len }) : `<em>${t("pr.noEnd")}</em>`}${x.flow ? " · " + t("pr.flow." + x.flow) : ""}${prev ? ` · ${t("pr.sincePrev", { n: gap })}` : ""}</span></div>
              ${(x.sym || []).length ? `<div class="pr-syms">${x.sym.map((k) => `<span>${t("pr.sym." + k)}</span>`).join("")}</div>` : ""}
              ${x.note ? `<p class="pr-note">${esc(x.note)}</p>` : ""}
              <div class="sl-tools"><button class="bubble-btn" data-edit="${x.id}" aria-label="${t("edit")}" title="${t("edit")}">✎</button>
                <button class="bubble-btn del" data-del="${x.id}" aria-label="${t("delete")}" title="${t("delete")}">✕</button></div>
            </li>`;
          }).join("")}</ul>` : `<p class="d-empty">${t("pr.none")}</p>`}
        </section>
        </div>
      </div>
      ${form ? `<dialog class="sheet pr-dlg">${formCard()}</dialog>` : ""}`;
    const dlg = root.querySelector(".pr-dlg");
    if (dlg) {
      dlg.showModal();
      dlg.addEventListener("cancel", () => { form = null; msg = ""; setTimeout(render, 0); });
      dlg.addEventListener("click", (e) => { if (e.target === dlg) { form = null; msg = ""; render(); } }); // pencere dışına dokununca kapanır
    }
  }

  // "+ Kayıt ekle" ya da takvimdeki bir gün → kayıt kartı açılır
  function openForm(x) { form = x ? { ...x, sym: [...(x.sym || [])] } : { start: today(), end: "", flow: "", sym: [], note: "" }; msg = ""; render(); }

  root.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target, start = f.elements.start.value, end = f.elements.end.value;
    const d = { start, end, flow: (f.querySelector("input[name=flow]:checked") || {}).value || "", sym: [...f.querySelectorAll("input[name=sym]:checked")].map((i) => i.value), note: f.elements.note.value.trim() };
    const keep = () => { form = { ...form, ...d }; };
    if (!start) { keep(); msg = t("pr.errStart"); render(); return; }
    if (end && end < start) { keep(); msg = t("pr.errOrder"); render(); return; }
    const clash = db.items.find((x) => x.id !== form.id && start <= (x.end || x.start) && (x.start <= (end || start)));
    if (clash) { keep(); msg = t("pr.errOverlap", { d: fmtD(clash.start) }); render(); return; }
    const cur = form.id && db.items.find((x) => x.id === form.id);
    if (cur) Object.assign(cur, d); else db.items.push({ id: uid(), ...d });
    save(); form = null; msg = "";
    month = new Date(+start.slice(0, 4), +start.slice(5, 7) - 1, 1);
    render();
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.month !== undefined) {
      const n = +b.dataset.month, now = new Date();
      month = n === 0 ? new Date(now.getFullYear(), now.getMonth(), 1) : new Date(month.getFullYear(), month.getMonth() + n, 1);
      render();
    } else if ("mask" in b.dataset) { db.mask = !db.mask; save(); render(); }
    else if ("new" in b.dataset) openForm(null);
    else if (b.dataset.day) {
      // İşaretli güne dokun → o kaydı düzenle; boş güne dokun → o günden başlayan yeni kayıt
      const r = recOn(b.dataset.day);
      if (r) openForm(r);
      else if (b.dataset.day <= today()) { openForm(null); form.start = b.dataset.day; render(); }
    }
    else if (b.dataset.edit) openForm(db.items.find((x) => x.id === b.dataset.edit));
    else if ("cancel" in b.dataset) { form = null; msg = ""; render(); }
    else if ("clearflow" in b.dataset) { root.querySelectorAll("input[name=flow]").forEach((i) => (i.checked = false)); b.remove(); }
    else if (b.dataset.del || b.dataset.delrec) {
      const id = b.dataset.del || b.dataset.delrec;
      AureaKit.confirmDel(b, () => { db.items = db.items.filter((x) => x.id !== id); if (form && form.id === id) form = null; save(); render(); });
    }
  });

  window.renderPeriod = render;
  window.addEventListener("aurea:lang", render);
  render();
})();
