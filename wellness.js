// ---------- Wellness Tracker ----------
// Her ay ayrı kaydedilir: alışkanlık kutucukları, günlük kilo, aylık vücut ölçüleri.
(() => {
  const WKEY = "aurea.wellness";
  const DEFAULT_HABITS = ["Diet", "No Sugar", "Workout", "10k Step", "Berberine x2", "Gynopol", "Omega 3",
    "Vitamin D", "Vitamin C", "AM Skincare", "PM Skincare", "AM Brush", "PM Brush"];
  // Dile göre çevrilen alışkanlıklar (key → i18n "h.<key>")
  const KEYED_HABITS = ["spearmint"];
  // Hedef kilo: Kilo sayfasındaki üst satırdan değiştirilebilir (varsayılan 50)
  const TARGET = () => (db.wTarget > 0 ? db.wTarget : 50);
  const MEASURES = [["weight", "Weight (kg)"], ["fat", "Body Fat (%)"], ["fatkg", "Body Fat (kg)"],
    ["musclepct", "Muscle Mass (%)"], ["muscle", "Muscle Mass (kg)"],
    ["chest", "Chest"], ["underbust", "Underbust"], ["waist", "Waist"], ["belly", "Belly"], ["hips", "Hips"],
    ["rarm", "Right Arm"], ["larm", "Left Arm"], ["rthigh", "Right Thigh"], ["lthigh", "Left Thigh"],
    ["rcalf", "Right Calf"], ["lcalf", "Left Calf"]];

  // İki ayrı sayfa: Habit Tracker ve Kilo Takip (aynı veri, aynı ay seçimi)
  const hRoot = document.getElementById("habits-root");
  const wRoot = document.getElementById("weight-root");
  const roots = [hRoot, wRoot];
  const today = new Date();
  let Y = today.getFullYear();
  let M = today.getMonth();
  let db = load();

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(WKEY));
      if (d && d.months) {
        // Kıvırcık nane: bu aydan itibaren var olan aylara bir kez eklenir.
        if (!d.addedSpearmint) {
          const now = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
          Object.keys(d.months).filter((k) => k >= now).forEach((k) => {
            const hs = d.months[k].habits;
            if (!hs.some((h) => h.key === "spearmint")) hs.push({ id: Math.random().toString(36).slice(2, 10), key: "spearmint", name: "Spearmint Tea" });
          });
          d.addedSpearmint = true;
        }
        return d;
      }
    } catch {}
    return { months: {} };
  }
  function save() {
    try { localStorage.setItem(WKEY, JSON.stringify(db)); } catch {}
  }

  // ---------- helpers ----------
  const pad = (n) => String(n).padStart(2, "0");
  const key = (y, m) => `${y}-${pad(m + 1)}`;
  const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v) => {
    const s = String(v ?? "").replace(",", ".").trim();
    return s === "" || isNaN(+s) ? null : +s;
  };
  const r2 = (v) => Math.round(v * 100) / 100;
  // Birimler kullanıcının yazdığı gibi saklanır; boş = eski kayıtlar (kilo için kg). Farklı birimler karşılaştırılmaz.
  const unitN = (u) => String(u || "").trim().toLocaleLowerCase("tr").replace(/\.$/, "");
  const isKg = (u) => u === "" || u === "kg";
  // Ölçü birimi: ayın ortak birimi (tarihin yanındaki kutu); eski kayıtlarda ölçüye özel birim varsa o geçerli
  const mUnit = (mo, k) => unitN(mo && ((mo.mUnits && mo.mUnits[k]) || mo.mUnit));
  const prefs = () => (db.wPrefs = db.wPrefs || { mask: false, hideGoal: false, hideDaily: false, hideMeasures: false });
  const fmt = (v) => (v == null ? "" : v.toLocaleString(I18N.locale(), { maximumFractionDigits: 2 }));
  const signed = (v) => (v == null ? "" : (v > 0 ? "+" : "") + fmt(r2(v)));
  const hname = (h) => (h.key ? t("h." + h.key) : h.name);
  // Hedefe kalan: eksi → o kadar kilo verilmeli, artı → alınmalı
  const toGoal = (cur) => (cur == null ? null : r2(TARGET() - cur));
  // Sadece işaret + sayı + birim: −5 kg, +1,2 kg; 1 kg'ın altı gram: −450 g
  const goalFmt = (g) => {
    if (g == null) return "";
    if (g === 0) return "0 kg";
    const sign = g > 0 ? "+" : "−";
    return Math.abs(g) < 1 ? `${sign}${Math.round(Math.abs(g) * 1000)} g` : `${sign}${fmt(r2(Math.abs(g)))} kg`;
  };
  const goalText = (cur) => (cur == null ? "–" : goalFmt(toGoal(cur)));

  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const $r = (sel) => hRoot.querySelector(sel) || wRoot.querySelector(sel);
  const setText = (sel, v) => { const el = $r(sel); if (el) el.textContent = v; };

  // Ay ilk açıldığında alışkanlık listesi bir önceki aydan kopyalanır.
  function month() { return monthAt(Y, M); }
  function monthAt(Y, M) {
    const k = key(Y, M);
    if (!db.months[k]) {
      const earlier = Object.keys(db.months).filter((x) => x < k).sort().pop();
      const habits = earlier
        ? db.months[earlier].habits.map((h) => ({ ...h }))
        : [...DEFAULT_HABITS.map((name) => ({ id: uid(), name })), ...KEYED_HABITS.map((k) => ({ id: uid(), key: k, name: k }))];
      db.months[k] = { habits, checks: {}, weights: {}, measures: {}, measureDate: "" };
    }
    return db.months[k];
  }
  const isChecked = (mo, h, d) => (mo.checks[h] || []).includes(d);

  // Bir önceki ölçüm ve birimi
  function previousMeasure(field) {
    const k = key(Y, M);
    const earlier = Object.keys(db.months).filter((x) => x < k).sort().reverse();
    for (const x of earlier) {
      const v = num(db.months[x].measures?.[field]);
      if (v != null) return { v, unit: mUnit(db.months[x], field) };
    }
    return { v: null, unit: "" };
  }

  // ---------- render ----------
  let mode = "month"; // "month" | "year"

  function monthbar() {
    return `
      <div class="w-monthbar">
        <div class="w-year">
          <button data-year="-1" aria-label="${t("w.prevYear")}">‹</button>
          <b>${Y}</b>
          <button data-year="1" aria-label="${t("w.nextYear")}">›</button>
        </div>
        <div class="w-chips">
          ${t("monthsShort").map((name, i) => `<button class="w-chip ${mode === "month" && i === M ? "on" : ""}" data-month="${i}">${name}</button>`).join("")}
          <button class="w-chip w-chip-year ${mode === "year" ? "on" : ""}" data-yearview>${t("w.yearChip", { y: Y })}</button>
        </div>
      </div>`;
  }

  const dmy = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return m ? `${m[3]}.${m[2]}.${m[1]}` : "–"; };
  function render() {
    if (mode === "year") return renderYear();
    const mo = month();
    const n = daysIn(Y, M);
    const isNow = Y === today.getFullYear() && M === today.getMonth();
    const td = isNow ? today.getDate() : 0;
    const days = Array.from({ length: n }, (_, i) => i + 1);
    const mDate = mo.measureDate || `${Y}-${pad(M + 1)}-${pad(n)}`;

    const title = (sub) => `<div class="w-title"><h3>${t("months")[M]} ${Y}</h3><p>${sub}</p></div>`;
    hRoot.innerHTML = `
      ${monthbar()}
      <div class="w-dash">
        ${title(t("w.dashboard"))}
        <section class="w-card">
          <div class="w-head">${t("w.habitTracker")} <button class="w-link" data-edit-habits>${t("edit")}</button></div>
          <div class="w-scroll">
            <table class="w-grid">
              <thead>
                <tr>
                  <th class="w-hname">${t("w.habit")}</th>
                  ${days.map((d) => `<th class="${d === td ? "today" : ""}">${d}</th>`).join("")}
                  <th class="w-num">${t("w.total")}</th><th class="w-num">${t("w.progress")}</th>
                </tr>
              </thead>
              <tbody>
                ${mo.habits.map((h) => `
                  <tr>
                    <th class="w-hname" scope="row">${esc(hname(h))}</th>
                    ${days.map((d) => `<td class="${d === td ? "today" : ""}"><input type="checkbox" class="w-box" data-h="${h.id}" data-d="${d}" aria-label="${esc(hname(h))} ${d}" ${isChecked(mo, h.id, d) ? "checked" : ""}></td>`).join("")}
                    <td class="w-num" data-total="${h.id}"></td>
                    <td class="w-num" data-pct="${h.id}"></td>
                  </tr>`).join("")}
              </tbody>
              <tfoot>
                <tr>
                  <th class="w-hname">${t("w.dailyProgress")}</th>
                  ${days.map((d) => `<td class="${d === td ? "today" : ""}" data-dp="${d}"></td>`).join("")}
                  <td></td><td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <div class="w-two">
          <section class="w-card">
            <div class="w-head">${t("w.monthlyProgress")}</div>
            <div class="w-bars">
              ${mo.habits.map((h) => `
                <div class="w-barrow">
                  <span>${esc(hname(h))}</span>
                  <div class="w-track"><div class="w-fill" data-bar="${h.id}"></div></div>
                  <span class="w-num" data-bpct="${h.id}"></span>
                </div>`).join("")}
            </div>
          </section>

          <section class="w-card w-overall">
            <div class="w-head">${t("w.overall")}</div>
            <div class="w-big" data-overall>0%</div>
            <div class="w-track w-track-lg"><div class="w-fill" data-obar></div></div>
            <p class="w-label">${t("w.completed")}</p>
            <div class="w-big w-big-sm" data-completed></div>
          </section>
        </div>

      </div>`;
    const P = prefs(), wu = unitN(mo.wUnit);
    wRoot.classList.toggle("w-masked", !!P.mask);
    wRoot.innerHTML = `
      ${monthbar()}
      ${prefsBar()}
      <div class="w-dash">
        ${title(t("w.weightDashboard"))}
        <div class="w-two ${P.hideDaily ? "w-nodaily" : ""}">
          ${P.hideDaily ? "" : `<section class="w-card">
            <div class="w-head">${t("w.weightTracker")}</div>
            <label class="w-mdate">${t("w.unit")} <input class="w-unit" data-wunit value="${esc(mo.wUnit || "")}" placeholder="kg" maxlength="10" aria-label="${t("w.unit")}"></label>
            <table class="w-table">
              <thead><tr><th>${t("w.date")}</th><th>${t("w.weight")}${wu ? ` (${esc(mo.wUnit.trim())})` : " (kg)"}</th><th>${t("w.dailyChange")}</th></tr></thead>
              <tbody>
                ${days.map((d) => `
                  <tr class="${d === td ? "today" : ""}">
                    <td>${pad(d)}.${pad(M + 1)}.${Y}</td>
                    <td><input class="w-in" inputmode="decimal" data-w="${d}" value="${fmt(mo.weights[d])}" placeholder="–"></td>
                    <td class="w-change" data-wc="${d}"></td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </section>`}

          <div class="w-stack">
            <section class="w-card">
              <div class="w-head">${t("w.weightSummary")}</div>
              <div class="w-summary">
                <div><small>${t("w.currentWeight")}</small><b data-ws="current"></b></div>
                ${P.hideGoal ? "" : `<div><small>${t("w.toGoal")}</small><b data-ws="goal"></b></div>`}
                <div><small>${t("w.monthlyChange")}</small><b data-ws="change"></b></div>
              </div>
            </section>

            ${P.hideMeasures ? "" : `<section class="w-card">
              <div class="w-head">${t("w.measurements")}</div>
              <div class="w-mdate"><span>${t("w.measureDate")}</span><span class="w-mdright"><label class="w-mdpick"><span data-mdtext>${dmy(mDate)}</span><input type="date" data-mdate value="${mDate}" aria-label="${t("w.measureDate")}"></label><input class="w-unit sm" data-mallu value="${esc(mo.mUnit || "")}" placeholder="cm" maxlength="10" aria-label="${t("w.unit")}" title="${t("w.unit")}"></span></div>
              <table class="w-table w-mtable">
                <thead><tr><th>${t("w.measurement")}</th><th>${t("w.previous")}</th><th>${t("w.current")}</th><th>${t("w.change")}</th></tr></thead>
                <tbody>
                  ${MEASURES.map(([k, label]) => { const pm = previousMeasure(k); return `
                    <tr>
                      <td>${t("m." + k)}</td>
                      <td data-mp="${k}">${fmt(pm.v)}${pm.v != null && pm.unit ? ` <small>${esc(pm.unit)}</small>` : ""}</td>
                      <td><input class="w-in" inputmode="decimal" data-m="${k}" value="${fmt(num(mo.measures[k]))}" placeholder="–"></td>
                      <td class="w-change" data-mc="${k}"></td>
                    </tr>`; }).join("")}
                </tbody>
              </table>
            </section>`}
          </div>
        </div>
      </div>`;

    updateStats();
    updateWeights();
    if (!P.hideMeasures) MEASURES.forEach(([k]) => updateMeasure(k));

    // Bu ay açıksa tabloyu bugünün sütununa kaydır (telefonda işe yarar).
    if (td) {
      const scroller = $r(".w-scroll");
      const cell = $r("thead th.today");
      if (scroller && cell) scroller.scrollLeft = Math.max(0, cell.offsetLeft - scroller.clientWidth / 2);
    }
  }

  function updateStats() {
    const mo = month();
    const n = daysIn(Y, M);
    let done = 0;
    mo.habits.forEach((h) => {
      const c = (mo.checks[h.id] || []).filter((d) => d <= n).length;
      const p = pct(c, n);
      done += c;
      setText(`[data-total="${h.id}"]`, c);
      setText(`[data-pct="${h.id}"]`, p + "%");
      setText(`[data-bpct="${h.id}"]`, p + "%");
      const bar = $r(`[data-bar="${h.id}"]`);
      if (bar) bar.style.width = p + "%";
    });
    for (let d = 1; d <= n; d++) {
      const c = mo.habits.filter((h) => isChecked(mo, h.id, d)).length;
      setText(`[data-dp="${d}"]`, pct(c, mo.habits.length) + "%");
    }
    const total = mo.habits.length * n;
    const op = pct(done, total);
    setText("[data-overall]", op + "%");
    setText("[data-completed]", `${done} / ${total}`);
    $r("[data-obar]").style.width = op + "%";
  }

  function updateWeights() {
    const mo = month();
    const n = daysIn(Y, M);
    const entries = [];
    let prev = null;
    for (let d = 1; d <= n; d++) {
      const v = num(mo.weights[d]);
      setText(`[data-wc="${d}"]`, v != null && prev != null ? signed(v - prev) : "");
      if (v != null) { entries.push(v); prev = v; }
    }
    const start = entries[0] ?? null;
    const current = entries.length ? entries[entries.length - 1] : null;
    const u = unitN(mo.wUnit), ul = u ? " " + String(mo.wUnit).trim() : " kg";
    setText('[data-ws="current"]', current != null ? fmt(current) + ul : "–");
    // Hedef kg cinsinden: başka birimde yazılan kilolar hedefle karşılaştırılmaz
    setText('[data-ws="goal"]', isKg(u) ? goalText(current) : t("w.unitDiff"));
    setText('[data-ws="change"]', entries.length > 1 ? signed(current - start) + ul : "–");
  }

  function updateMeasure(k) {
    const cur = num(month().measures[k]);
    const prev = previousMeasure(k);
    // birim boşsa (eski kayıt / girilmemiş) karşılaştırmaya engel olmaz
    const u = mUnit(month(), k), same = !u || !prev.unit || u === prev.unit;
    setText(`[data-mc="${k}"]`, cur != null && prev.v != null ? (same ? signed(cur - prev.v) : t("w.unitDiffShort")) : "");
  }
  function prefsBar() {
    const P = prefs();
    return `
      <div class="w-prefs">
        <button type="button" class="w-chip ${P.mask ? "on" : ""}" data-wmask aria-pressed="${!!P.mask}">${P.mask ? "👁 " + t("w.showValues") : "🙈 " + t("w.hideValues")}</button>
        <details class="w-prefmenu"><summary class="w-chip">⚙ ${t("w.sections")}</summary>
          <div class="w-prefbox">
            <label><input type="checkbox" data-wpref="hideDaily" ${P.hideDaily ? "" : "checked"}> ${t("w.showDaily")}</label>
            <label><input type="checkbox" data-wpref="hideGoal" ${P.hideGoal ? "" : "checked"}> ${t("w.showGoal")}</label>
            <label><input type="checkbox" data-wpref="hideMeasures" ${P.hideMeasures ? "" : "checked"}> ${t("w.showMeasures")}</label>
            <small>${t("w.maskHint")}</small>
          </div>
        </details>
        ${P.hideGoal ? "" : `<input class="w-target" data-wtarget inputmode="decimal" value="${fmt(TARGET())}" title="${t("w.goal")}" aria-label="${t("w.goal")}" autocomplete="off">`}
      </div>`;
  }

  // ---------- events ----------
  roots.forEach((root) => root.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches(".w-box")) {
      const mo = month();
      const set = new Set(mo.checks[t.dataset.h] || []);
      t.checked ? set.add(+t.dataset.d) : set.delete(+t.dataset.d);
      mo.checks[t.dataset.h] = [...set].sort((a, b) => a - b);
      save();
      updateStats();
    } else if (t.matches("[data-mdate]")) {
      month().measureDate = t.value;
      save();
      const sp = t.parentNode.querySelector("[data-mdtext]"); if (sp) sp.textContent = dmy(t.value);
    } else if (t.dataset.wpref) {
      prefs()[t.dataset.wpref] = !t.checked;
      save(); render();
      const d = wRoot.querySelector(".w-prefmenu"); if (d) d.open = true;
    } else if (t.matches("[data-wunit]")) {
      const mo = month(); const v = t.value.trim();
      if (v) mo.wUnit = v; else delete mo.wUnit;
      save(); render();
    } else if (t.matches("[data-wtarget]")) {
      const v = num(t.value);
      if (v != null && v > 0) db.wTarget = r2(v);
      save(); render();
    } else if (t.matches("[data-mallu]")) {
      const mo = month(); const v = t.value.trim();
      if (v) mo.mUnit = v; else delete mo.mUnit;
      save(); MEASURES.forEach(([k]) => updateMeasure(k));
    } else if (t.dataset.mu) {
      const mo = month(); const v = t.value.trim();
      mo.mUnits = mo.mUnits || {};
      if (v) mo.mUnits[t.dataset.mu] = v; else delete mo.mUnits[t.dataset.mu];
      save(); updateMeasure(t.dataset.mu);
    }
  }));

  roots.forEach((root) => root.addEventListener("input", (e) => {
    const t = e.target;
    const mo = month();
    if (t.dataset.w) {
      const v = num(t.value);
      if (v == null) delete mo.weights[t.dataset.w]; else mo.weights[t.dataset.w] = v;
      save();
      updateWeights();
    } else if (t.dataset.m) {
      const v = num(t.value);
      if (v == null) delete mo.measures[t.dataset.m]; else mo.measures[t.dataset.m] = v;
      save();
      updateMeasure(t.dataset.m);
    }
  }));

  roots.forEach((root) => root.addEventListener("click", (e) => {
    // dokunmatik ekranda kutuya tam isabet etmek zor: hücrenin herhangi bir yerine dokununca kutu açılsın (klavye gelir)
    const cell = e.target.closest(".w-table td");
    if (cell && !e.target.closest("input, button")) { const inp = cell.querySelector("input:not([type=checkbox])"); if (inp) { inp.focus(); return; } }
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.year) { Y += +t.dataset.year; render(); }
    else if (t.dataset.month) { M = +t.dataset.month; mode = "month"; render(); window.scrollTo({ top: 0 }); }
    else if ("yearview" in t.dataset) { mode = "year"; render(); }
    else if ("editHabits" in t.dataset) openHabitEditor();
    else if ("wmask" in t.dataset) { prefs().mask = !prefs().mask; save(); render(); }
  }));

  // ---------- habit editor ----------
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="habit-dialog" class="sheet">
      <form id="habit-form" class="w-form">
        <h3 data-i18n="w.habits">${t("w.habits")}</h3>
        
        <textarea name="list" rows="14"></textarea>
        <div class="form-actions">
          <button type="button" class="btn-ghost" data-cancel data-i18n="cancel">${t("cancel")}</button>
          <button type="submit" class="btn-primary" data-i18n="save">${t("save")}</button>
        </div>
      </form>
    </dialog>`);
  const dlg = document.getElementById("habit-dialog");
  const hform = document.getElementById("habit-form");

  function openHabitEditor() {
    hform.elements.list.value = month().habits.map(hname).join("\n");
    dlg.showModal();
  }
  dlg.querySelector("[data-cancel]").onclick = () => dlg.close();
  hform.addEventListener("submit", (e) => {
    e.preventDefault();
    const mo = month();
    const names = hform.elements.list.value.split("\n").map((s) => s.trim()).filter(Boolean);
    // Aynı isimli alışkanlıkların işaretleri korunur.
    mo.habits = names.map((name) => mo.habits.find((h) => hname(h) === name || h.name === name) || { id: uid(), name });
    save();
    dlg.close();
    render();
  });

  // ---------- Yearly Overview (aylık takiplerden otomatik hesaplanır) ----------
  // Henüz açılmamış aylar için, o ay açılınca kullanılacak alışkanlık listesi varsayılır.
  function habitsFor(y, m) {
    const k = key(y, m);
    if (db.months[k]) return db.months[k].habits;
    const earlier = Object.keys(db.months).filter((x) => x < k).sort().pop();
    return earlier ? db.months[earlier].habits : [...DEFAULT_HABITS.map((name) => ({ id: null, name })), ...KEYED_HABITS.map((k) => ({ id: null, key: k, name: k }))];
  }

  function monthStats(y, m) {
    const mo = db.months[key(y, m)];
    const n = daysIn(y, m);
    const habits = habitsFor(y, m);
    const perHabit = {};
    let done = 0;
    habits.forEach((h) => {
      const c = mo ? (mo.checks[h.id] || []).filter((d) => d <= n).length : 0;
      perHabit[hname(h)] = { c, n };
      done += c;
    });
    const weights = mo
      ? Object.keys(mo.weights).map(Number).sort((a, b) => a - b).map((d) => num(mo.weights[d])).filter((v) => v != null)
      : [];
    return { habits, perHabit, done, possible: habits.length * n, weights, measures: (mo && mo.measures) || {}, wUnit: unitN(mo && mo.wUnit), mo };
  }

  // 12 ay için açıktan koyuya bordo tonları
  // Hücre arka planları aydınlık temada beyaza, karanlık temada koyu zemine doğru açılır.
  const monthColors = () => {
    const dark = document.documentElement.dataset.theme === "dark";
    const base = dark ? [18, 18, 18] : [255, 255, 255];
    return Array.from({ length: 12 }, (_, i) => {
      const k = i / 11;
      // Karanlık temada bordo yerine soluk beyazdan koyu griye
      const from = dark ? [226, 222, 217] : [214, 158, 175], to = dark ? [62, 59, 56] : [92, 18, 42];
      const c = from.map((v, j) => Math.round(v + (to[j] - v) * k));
      const tint = c.map((v, j) => Math.round(v + (base[j] - v) * (dark ? 0.8 : 0.86)));
      return { head: `rgb(${c})`, text: dark ? (i < 6 ? "#141414" : "#f2f2f2") : (i < 4 ? "#3a1d26" : "#fff"), tint: `rgb(${tint})` };
    });
  };

  function renderYear() {
    const MONTH_COLORS = monthColors();
    const stats = Array.from({ length: 12 }, (_, m) => monthStats(Y, m));
    const pf = (a, b) => (b ? ((a / b) * 100).toLocaleString(I18N.locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%" : "–");
    const kg = (v) => (v == null ? "" : fmt(r2(v)));
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const wSummary = (w) => ({
      start: w[0] ?? null,
      current: w.length ? w[w.length - 1] : null,
      avg: avg(w),
      change: w.length > 1 ? w[w.length - 1] - w[0] : null,
    });

    const totDone = stats.reduce((a, s) => a + s.done, 0);
    const totPossible = stats.reduce((a, s) => a + s.possible, 0);
    // Farklı birimde kilo yazılan aylar varsa yıllık özet hesaplanmaz
    const wUnits = new Set(stats.filter((s) => s.weights.length).map((s) => s.wUnit));
    const yearW = wUnits.size <= 1 ? wSummary(stats.flatMap((s) => s.weights)) : { start: null, current: null, change: null };
    const yearKg = wUnits.size <= 1 && isKg([...wUnits][0] || "");
    wRoot.classList.toggle("w-masked", !!prefs().mask);

    const names = [];
    stats.forEach((s) => s.habits.forEach((h) => { if (!names.includes(hname(h))) names.push(hname(h)); }));

    // İki yıllık tabloda sütun genişlikleri aynı olsun diye ortak sütun düzeni.
    const gridCols = `<colgroup><col class="wy-c1">${"<col>".repeat(12)}<col class="wy-cy"></colgroup>`;
    const monthHeads = t("monthsShort").map((name, i) =>
      `<th class="wy-mh" style="background:${MONTH_COLORS[i].head};color:${MONTH_COLORS[i].text}">${name}</th>`).join("");
    const tintCell = (i, html) => `<td style="background:${MONTH_COLORS[i].tint}">${html}</td>`;

    const yTitle = (sub) => `<div class="wy-title"><h3>${t("w.yearTitle", { y: Y })}</h3><p>${sub}</p></div>`;
    const monthCell = (i) => `<td class="wy-first"><button class="wy-link" data-month="${i}">${t("months")[i]}</button></td>`;

    hRoot.innerHTML = `
      ${monthbar()}
      <div class="w-dash">
        ${yTitle(t("w.dashboard"))}
        <section class="w-card">
          <div class="w-head wy-left">${t("w.monthlyOverview")}</div>
          <div class="w-scroll">
            <table class="wy-table">
              <thead><tr><th class="wy-first">${t("w.month")}</th><th>${t("w.habitProgress")}</th><th>${t("w.completed")}</th><th>${t("w.possible")}</th></tr></thead>
              <tbody>
                ${stats.map((s, i) => `<tr style="background:${MONTH_COLORS[i].tint}">${monthCell(i)}<td>${pf(s.done, s.possible)}</td><td>${s.done}</td><td>${s.possible}</td></tr>`).join("")}
              </tbody>
              <tfoot><tr><td class="wy-first">${t("w.yearTotal")}</td><td>${pf(totDone, totPossible)}</td><td>${totDone}</td><td>${totPossible}</td></tr></tfoot>
            </table>
          </div>
        </section>

        <section class="w-card">
          <div class="w-head wy-left">${t("w.byMonth")}</div>
          <div class="w-scroll">
            <table class="wy-table wy-grid">${gridCols}
              <thead><tr><th class="wy-first">${t("w.habit")}</th>${monthHeads}<th>${t("w.year")}</th></tr></thead>
              <tbody>
                ${names.map((name) => {
                  let c = 0, n = 0;
                  const cells = stats.map((s, i) => {
                    const p = s.perHabit[name];
                    if (!p) return tintCell(i, "–");
                    c += p.c; n += p.n;
                    return tintCell(i, pf(p.c, p.n));
                  }).join("");
                  return `<tr><td class="wy-first">${esc(name)}</td>${cells}<td class="wy-year">${pf(c, n)}</td></tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
        </section>
      </div>`;

    wRoot.innerHTML = `
      ${monthbar()}
      ${prefsBar()}
      <div class="w-dash">
        ${yTitle(t("w.weightDashboard"))}
        <section class="w-card">
          <div class="w-head wy-left">${t("w.weightYear")} · ${t("w.goal")} ${fmt(TARGET())} kg</div>
          <div class="w-scroll">
            <table class="wy-table">
              <thead><tr><th class="wy-first">${t("w.month")}</th><th>${t("w.startWeight")}</th><th>${t("w.currentWeight")}</th><th>${t("w.toGoal")}</th><th>${t("w.weightChange")}</th></tr></thead>
              <tbody>
                ${stats.map((s, i) => {
                  const w = wSummary(s.weights);
                  return `<tr style="background:${MONTH_COLORS[i].tint}">${monthCell(i)}
                    <td>${kg(w.start)}</td><td>${kg(w.current)}</td><td>${w.current == null || !isKg(s.wUnit) ? "" : goalFmt(toGoal(w.current))}</td><td>${w.change == null ? "" : signed(w.change)}</td></tr>`;
                }).join("")}
              </tbody>
              <tfoot><tr><td class="wy-first">${t("w.yearTotal")}</td>
                <td>${kg(yearW.start)}</td><td>${kg(yearW.current)}</td><td>${yearW.current == null || !yearKg ? "" : goalFmt(toGoal(yearW.current))}</td><td>${yearW.change == null ? "" : signed(yearW.change)}</td></tr></tfoot>
            </table>
          </div>
        </section>

        <section class="w-card">
          <div class="w-head wy-left">${t("w.bodyYear")}</div>
          <div class="w-scroll">
            <table class="wy-table wy-grid">${gridCols}
              <thead><tr><th class="wy-first">${t("w.measurement")}</th>${monthHeads}<th>${t("w.yearChange")}</th></tr></thead>
              <tbody>
                ${MEASURES.map(([k]) => {
                  const vals = stats.map((s) => num(s.measures[k]));
                  const filled = vals.filter((v) => v != null);
                  const units = new Set(stats.filter((s) => num(s.measures[k]) != null).map((s) => mUnit(s.mo, k)));
                  const change = filled.length > 1 && units.size === 1 ? filled[filled.length - 1] - filled[0] : null;
                  return `<tr><td class="wy-first">${t("m." + k)}</td>${vals.map((v, i) => tintCell(i, v == null ? "" : fmt(v))).join("")}<td class="wy-year">${change == null ? "" : signed(change)}</td></tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
        </section>
      </div>`;
  }

  window.renderWellness = render;

  // Sesli asistan için (tarih: YYYY-AA-GG)
  const parts = (date) => { const [y, m, d] = String(date).split("-").map(Number); return [y, m - 1, d]; };
  const valid = (date) => /^\d{4}-\d{2}-\d{2}$/.test(String(date));
  window.AureaWellness = {
    get target() { return TARGET(); },
    habits(date) {
      if (!valid(date)) return null;
      const [y, m, d] = parts(date);
      const mo = monthAt(y, m);
      return mo.habits.map((h) => ({ id: h.id, name: hname(h), done: isChecked(mo, h.id, d) }));
    },
    setHabit(date, id, done) {
      if (!valid(date)) return false;
      const [y, m, d] = parts(date);
      const mo = monthAt(y, m);
      if (!mo.habits.some((h) => h.id === id)) return false;
      const set = new Set(mo.checks[id] || []);
      done ? set.add(d) : set.delete(d);
      mo.checks[id] = [...set].sort((a, b) => a - b);
      save(); render(); return true;
    },
    setWeight(date, kg) {
      const v = num(kg);
      if (!valid(date) || v == null || v <= 0 || v > 400) return false;
      const [y, m, d] = parts(date);
      monthAt(y, m).weights[d] = r2(v);
      save(); render(); return true;
    },
    // Aylık vücut ölçüleri (ölçünün ayı tarihten bulunur)
    measureKeys: MEASURES.map(([k]) => k),
    setMeasureDate(date) {
      if (!valid(date)) return false;
      const [y, m] = parts(date);
      monthAt(y, m).measureDate = date;
      save(); render(); return true;
    },
    setMeasure(date, k, value) {
      const v = num(value);
      if (!valid(date) || v == null || !MEASURES.some(([x]) => x === k)) return false;
      const [y, m] = parts(date);
      monthAt(y, m).measures[k] = r2(v);
      save(); render(); return true;
    },
    // Kilo sayfasında o ayı göster
    show(date) {
      if (!valid(date)) return;
      const [y, m] = parts(date);
      Y = y; M = m; mode = "month"; render();
    },
    // Bir ayın kilo özeti (Kilo Takip sayfasındaki kutularla aynı hesap)
    monthSummary(y, m) {
      const mo = db.months[key(y, m)];
      const ws = (mo && mo.weights) || {};
      const entries = Object.keys(ws).map(Number).sort((a, b) => a - b).map((d) => num(ws[d])).filter((v) => v != null);
      if (!entries.length) return null;
      const start = entries[0], current = entries[entries.length - 1];
      return { start, current, change: entries.length > 1 ? r2(current - start) : null, toGoal: toGoal(current), count: entries.length };
    },
    weights(from, to) {
      const out = [];
      Object.keys(db.months).sort().forEach((k) => {
        const ws = db.months[k].weights || {};
        Object.keys(ws).map(Number).sort((a, b) => a - b).forEach((d) => {
          const date = `${k}-${pad(d)}`, v = num(ws[d]);
          if (v != null && (!from || date >= from) && (!to || date <= to)) out.push({ date, kg: v });
        });
      });
      return out;
    },
  };
})();
