// ---------- Uyku ----------
// localStorage "aurea.sleep": { items: [{ id, start: "YYYY-MM-DDTHH:MM", end: "YYYY-MM-DDTHH:MM", q: 0–5, note? }] } — note: eski kayıtlarda kalır, artık gösterilmez
// Süre yatış ve kalkış tarih-saatinden hesaplanır (gece yarısını aşması sorun değil). Kayıt, kalkılan güne aittir.
(() => {
  const KEY = "aurea.sleep";
  const root = document.getElementById("sleep-root");
  if (!root) return;
  const pad = (n) => String(n).padStart(2, "0");
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const dt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(s || ""); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : null; };
  const mins = (x) => Math.round((parse(x.end) - parse(x.start)) / 60000);
  const QE = ["", "😫", "😕", "😐", "🙂", "😴"];

  let db = (() => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.items)) return d; } catch {} return { items: [] }; })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
  let month = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })();
  let editing = null; // düzenlenen kaydın id'si
  let msg = "";

  const fmtDur = (m) => { const h = Math.floor(m / 60), r = m % 60; return h ? (r ? t("sl.hm", { h, m: r }) : t("sl.h", { h })) : t("sl.m", { m: r }); };
  const time = (s) => s.slice(11, 16);
  const dayText = (s) => parse(s).toLocaleDateString(I18N.locale(), { day: "numeric", month: "short", weekday: "short" });
  // Saatlerin ortalaması gece yarısı etrafında doğru çıksın diye öğlen 12'den itibaren sayılır
  const avgClock = (list, f) => {
    if (!list.length) return "";
    const v = list.map((x) => { const d = parse(x[f]); return ((d.getHours() * 60 + d.getMinutes()) + 12 * 60) % 1440; });
    const a = Math.round(v.reduce((s, n) => s + n, 0) / v.length);
    const c = (a + 12 * 60) % 1440;
    return `${pad(Math.floor(c / 60))}:${pad(c % 60)}`;
  };

  // iPhone: formda yalnızca saatler; tarih arka planda tutulur. Kalkış, kaydın günü (yeni kayıtta bugün);
  // yatış saati kalkıştan sonra ya da aynıysa bir önceki gecedir (gece yarısını aşan uyku doğru hesaplanır).
  const phone = () => document.documentElement.dataset.device === "phone";
  function syncTimes(fm) {
    if (!fm || !fm.elements.startT) return;
    const wd = fm.elements.end.dataset.wday, st = fm.elements.startT.value, et = fm.elements.endT.value;
    if (!wd || !st || !et) { fm.elements.start.value = ""; fm.elements.end.value = ""; return; }
    const w = parse(`${wd}T${et}`), b = parse(`${wd}T${st}`);
    if (b >= w) b.setDate(b.getDate() - 1);
    fm.elements.start.value = dt(b); fm.elements.end.value = dt(w);
  }

  function defaults() {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 7, 0);
    const start = new Date(end); start.setDate(start.getDate() - 1); start.setHours(23, 0);
    return { start: dt(start), end: dt(end), q: 0 };
  }

  function render() {
    const cur = editing ? db.items.find((x) => x.id === editing) : null;
    const f = cur || defaults();
    const mk = `${month.getFullYear()}-${pad(month.getMonth() + 1)}`;
    const list = db.items.filter((x) => x.end.slice(0, 7) === mk).sort((a, b) => b.end.localeCompare(a.end));
    const now = new Date(), isNow = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
    const durs = list.map(mins);
    const rated = list.filter((x) => x.q);
    const avgQ = rated.length ? rated.reduce((s, x) => s + x.q, 0) / rated.length : 0;
    const maxD = Math.max(600, ...durs);
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const byDay = {}; list.forEach((x) => { const d = +x.end.slice(8, 10); byDay[d] = (byDay[d] || 0) + mins(x); });

    root.innerHTML = `
      <section class="d-card sl-form">
        <div class="d-head"><h3>${t(cur ? "sl.editTitle" : "sl.addTitle")}</h3></div>
        <form class="sl-grid">
          ${phone() ? `
          <input type="hidden" name="start" value="${f.start}" /><input type="hidden" name="end" value="${f.end}" data-wday="${f.end.slice(0, 10)}" />
          <label><span>${t("sl.start")}</span><input type="time" name="startT" required value="${time(f.start)}" /></label>
          <label><span>${t("sl.end")}</span><input type="time" name="endT" required value="${time(f.end)}" /></label>` : `
          <label><span>${t("sl.start")}</span><input type="datetime-local" name="start" required value="${f.start}" /></label>
          <label><span>${t("sl.end")}</span><input type="datetime-local" name="end" required value="${f.end}" /></label>`}
          <div class="sl-qwrap"><span class="field-label">${t("sl.quality")}</span>
            <div class="sl-q" role="radiogroup" aria-label="${t("sl.quality")}">${[1, 2, 3, 4, 5].map((n) => `<label title="${t("sl.q" + n)}"><input type="radio" name="q" value="${n}" ${f.q === n ? "checked" : ""} /><span>${QE[n]}<small>${t("sl.q" + n)}</small></span></label>`).join("")}</div>
          </div>
          <p class="sl-dur" aria-live="polite"></p>
          <div class="sl-actions">
            ${cur ? `<button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button>` : ""}
            <button class="btn-primary" type="submit">${t(cur ? "save" : "sl.addBtn")}</button>
          </div>
          ${msg ? `<p class="sl-msg" role="alert">${esc(msg)}</p>` : ""}
        </form>
      </section>

      <div class="d-weekbar sl-monthbar">
        <button class="d-arrow" data-month="-1" aria-label="${t("sl.prevMonth")}">‹</button>
        <div class="d-weeklabel"><small>${t("sl.month")}</small><b>${month.toLocaleDateString(I18N.locale(), { month: "long", year: "numeric" })}</b></div>
        <button class="d-arrow" data-month="1" aria-label="${t("sl.nextMonth")}" ${isNow ? "disabled" : ""}>›</button>
        ${isNow ? "" : `<button class="btn-ghost d-today" data-month="0">${t("sl.thisMonth")}</button>`}
      </div>

      <section class="d-card sl-summary">
        <div class="d-head"><h3>${t("sl.summary")}</h3></div>
        ${list.length ? `
          <div class="sl-stats">
            <div><small>${t("sl.nights")}</small><b>${list.length}</b></div>
            <div><small>${t("sl.avg")}</small><b>${fmtDur(Math.round(durs.reduce((s, n) => s + n, 0) / durs.length))}</b></div>
            <div><small>${t("sl.shortest")}</small><b>${fmtDur(Math.min(...durs))}</b></div>
            <div><small>${t("sl.longest")}</small><b>${fmtDur(Math.max(...durs))}</b></div>
            <div><small>${t("sl.avgBed")}</small><b>${avgClock(list, "start")}</b></div>
            <div><small>${t("sl.avgWake")}</small><b>${avgClock(list, "end")}</b></div>
            <div><small>${t("sl.avgQ")}</small><b>${avgQ ? `${QE[Math.round(avgQ)]} ${avgQ.toLocaleString(I18N.locale(), { maximumFractionDigits: 1 })}/5` : "–"}</b></div>
          </div>
          <div class="sl-chart" role="img" aria-label="${t("sl.chart")}">
            ${Array.from({ length: days }, (_, i) => { const m = byDay[i + 1] || 0; return `<div class="sl-bar" title="${i + 1}: ${m ? fmtDur(m) : "–"}"><i style="height:${m ? Math.max(4, (m / maxD) * 100) : 0}%"></i><small>${(i + 1) % 5 === 0 || i === 0 ? i + 1 : ""}</small></div>`; }).join("")}
          </div>` : `<p class="d-empty">${t("sl.none")}</p>`}
      </section>

      ${list.length ? `<section class="d-card sl-history">
        <div class="d-head"><h3>${t("sl.history")}</h3></div>
        <ul class="sl-list">${list.map((x) => `
          <li class="${x.id === editing ? "editing" : ""}">
            <div class="sl-when"><b>${dayText(x.end)}</b><span>${time(x.start)} → ${time(x.end)}</span></div>
            <div class="sl-len">${fmtDur(mins(x))}</div>
            <div class="sl-qv" title="${x.q ? t("sl.q" + x.q) : ""}">${x.q ? QE[x.q] : ""}</div>
            <div class="sl-tools"><button class="bubble-btn" data-edit="${x.id}" aria-label="${t("edit")}" title="${t("edit")}">✎</button>
              <button class="bubble-btn del" data-del="${x.id}" aria-label="${t("delete")}" title="${t("delete")}">✕</button></div>
          </li>`).join("")}</ul>
      </section>` : ""}`;
    showDur();
  }

  // Form değiştikçe süreyi canlı göster
  function showDur() {
    const fm = root.querySelector(".sl-grid"); if (!fm) return;
    const s = fm.elements.start.value, e = fm.elements.end.value, out = root.querySelector(".sl-dur");
    const m = s && e ? Math.round((parse(e) - parse(s)) / 60000) : NaN;
    out.textContent = isNaN(m) ? "" : m <= 0 ? t("sl.errOrder") : m > 24 * 60 ? t("sl.errLong") : t("sl.durIs", { d: fmtDur(m) });
    out.classList.toggle("bad", !(m > 0 && m <= 24 * 60));
  }

  root.addEventListener("input", (e) => {
    if (e.target.name === "startT" || e.target.name === "endT") syncTimes(e.target.form);
    if (/^(start|end)T?$/.test(e.target.name)) showDur();
  });
  root.addEventListener("submit", (e) => {
    e.preventDefault();
    syncTimes(e.target);
    const fm = e.target, s = fm.elements.start.value, en = fm.elements.end.value;
    const m = Math.round((parse(en) - parse(s)) / 60000);
    if (!parse(s) || !parse(en) || !(m > 0)) { msg = t("sl.errOrder"); render(); return; }
    if (m > 24 * 60) { msg = t("sl.errLong"); render(); return; }
    const q = +((fm.querySelector("input[name=q]:checked") || {}).value || 0);
    // Not alanı kaldırıldı; eski kayıtlardaki notlar silinmez (düzenlerken de korunur)
    const d = { start: s.slice(0, 16), end: en.slice(0, 16), q };
    const cur = editing && db.items.find((x) => x.id === editing);
    if (cur) Object.assign(cur, d); else db.items.push({ id: uid(), ...d });
    save(); msg = ""; editing = null;
    month = new Date(+d.end.slice(0, 4), +d.end.slice(5, 7) - 1, 1);
    render();
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.month !== undefined) {
      const n = +b.dataset.month, now = new Date();
      month = n === 0 ? new Date(now.getFullYear(), now.getMonth(), 1) : new Date(month.getFullYear(), month.getMonth() + n, 1);
      render();
    } else if (b.dataset.edit) { editing = b.dataset.edit; msg = ""; render(); root.querySelector(".sl-form").scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if ("cancel" in b.dataset) { editing = null; msg = ""; render(); }
    else if (b.dataset.del) {
      AureaKit.confirmDel(b, () => { db.items = db.items.filter((x) => x.id !== b.dataset.del); if (editing === b.dataset.del) editing = null; save(); render(); });
    }
  });

  window.renderSleep = render;
  window.AureaSleep = { items: () => db.items.map((x) => ({ ...x, minutes: mins(x) })) };
  window.addEventListener("aurea:lang", render);
  render();
})();
