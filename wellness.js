// ---------- Wellness Tracker ----------
// Her ay ayrı kaydedilir: alışkanlık kutucukları, günlük kilo, aylık vücut ölçüleri.
(() => {
  const WKEY = "aurea.wellness";
  const DEFAULT_HABITS = ["Diet", "No Sugar", "Workout", "10k Step", "Berberine x2", "Gynopol", "Omega 3",
    "Vitamin D", "Vitamin C", "AM Skincare", "PM Skincare", "AM Brush", "PM Brush"];
  const MEASURES = [["weight", "Weight (kg)"], ["fat", "Body Fat (%)"], ["muscle", "Muscle Mass (kg)"],
    ["chest", "Chest"], ["underbust", "Underbust"], ["waist", "Waist"], ["belly", "Belly"], ["hips", "Hips"],
    ["rarm", "Right Arm"], ["larm", "Left Arm"], ["rthigh", "Right Thigh"], ["lthigh", "Left Thigh"],
    ["rcalf", "Right Calf"], ["lcalf", "Left Calf"]];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
    "September", "October", "November", "December"];

  const root = document.getElementById("wellness-root");
  const today = new Date();
  let Y = today.getFullYear();
  let M = today.getMonth();
  let db = load();

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(WKEY));
      if (d && d.months) return d;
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
  const fmt = (v) => (v == null ? "" : v.toLocaleString("tr-TR", { maximumFractionDigits: 1 }));
  const signed = (v) => (v == null ? "" : (v > 0 ? "+" : "") + fmt(Math.round(v * 10) / 10));
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const $r = (sel) => root.querySelector(sel);
  const setText = (sel, v) => { const el = $r(sel); if (el) el.textContent = v; };

  // Ay ilk açıldığında alışkanlık listesi bir önceki aydan kopyalanır.
  function month() {
    const k = key(Y, M);
    if (!db.months[k]) {
      const earlier = Object.keys(db.months).filter((x) => x < k).sort().pop();
      const habits = earlier
        ? db.months[earlier].habits.map((h) => ({ ...h }))
        : DEFAULT_HABITS.map((name) => ({ id: uid(), name }));
      db.months[k] = { habits, checks: {}, weights: {}, measures: {}, measureDate: "" };
    }
    return db.months[k];
  }
  const isChecked = (mo, h, d) => (mo.checks[h] || []).includes(d);

  function previousMeasure(field) {
    const k = key(Y, M);
    const earlier = Object.keys(db.months).filter((x) => x < k).sort().reverse();
    for (const x of earlier) {
      const v = num(db.months[x].measures?.[field]);
      if (v != null) return v;
    }
    return null;
  }

  // ---------- render ----------
  let mode = "month"; // "month" | "year"

  function monthbar() {
    return `
      <div class="w-monthbar">
        <div class="w-year">
          <button data-year="-1" aria-label="Önceki yıl">‹</button>
          <b>${Y}</b>
          <button data-year="1" aria-label="Sonraki yıl">›</button>
        </div>
        <div class="w-chips">
          ${MONTHS.map((name, i) => `<button class="w-chip ${mode === "month" && i === M ? "on" : ""}" data-month="${i}">${name.slice(0, 3)}</button>`).join("")}
          <button class="w-chip w-chip-year ${mode === "year" ? "on" : ""}" data-yearview>★ ${Y} Yearly</button>
        </div>
      </div>`;
  }

  function render() {
    if (mode === "year") return renderYear();
    const mo = month();
    const n = daysIn(Y, M);
    const isNow = Y === today.getFullYear() && M === today.getMonth();
    const td = isNow ? today.getDate() : 0;
    const days = Array.from({ length: n }, (_, i) => i + 1);
    const mDate = mo.measureDate || `${Y}-${pad(M + 1)}-${pad(n)}`;

    root.innerHTML = `
      ${monthbar()}

      <div class="w-dash">
        <div class="w-title">
          <h3>${MONTHS[M]} ${Y}</h3>
          <p>Monthly Wellness Dashboard</p>
        </div>

        <section class="w-card">
          <div class="w-head">Habit Tracker <button class="w-link" data-edit-habits>Düzenle</button></div>
          <div class="w-scroll">
            <table class="w-grid">
              <thead>
                <tr>
                  <th class="w-hname">Habit</th>
                  ${days.map((d) => `<th class="${d === td ? "today" : ""}">${d}</th>`).join("")}
                  <th class="w-num">Total</th><th class="w-num">Progress</th>
                </tr>
              </thead>
              <tbody>
                ${mo.habits.map((h) => `
                  <tr>
                    <th class="w-hname" scope="row">${esc(h.name)}</th>
                    ${days.map((d) => `<td class="${d === td ? "today" : ""}"><input type="checkbox" class="w-box" data-h="${h.id}" data-d="${d}" aria-label="${esc(h.name)} ${d}" ${isChecked(mo, h.id, d) ? "checked" : ""}></td>`).join("")}
                    <td class="w-num" data-total="${h.id}"></td>
                    <td class="w-num" data-pct="${h.id}"></td>
                  </tr>`).join("")}
              </tbody>
              <tfoot>
                <tr>
                  <th class="w-hname">Daily Progress</th>
                  ${days.map((d) => `<td class="${d === td ? "today" : ""}" data-dp="${d}"></td>`).join("")}
                  <td></td><td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <div class="w-two">
          <section class="w-card">
            <div class="w-head">Monthly Progress</div>
            <div class="w-bars">
              ${mo.habits.map((h) => `
                <div class="w-barrow">
                  <span>${esc(h.name)}</span>
                  <div class="w-track"><div class="w-fill" data-bar="${h.id}"></div></div>
                  <span class="w-num" data-bpct="${h.id}"></span>
                </div>`).join("")}
            </div>
          </section>

          <section class="w-card w-overall">
            <div class="w-head">Overall Monthly Progress</div>
            <div class="w-big" data-overall>0%</div>
            <div class="w-track w-track-lg"><div class="w-fill" data-obar></div></div>
            <p class="w-label">Completed Habits</p>
            <div class="w-big w-big-sm" data-completed></div>
          </section>
        </div>

        <div class="w-two">
          <section class="w-card">
            <div class="w-head">Daily Weight Tracker</div>
            <table class="w-table">
              <thead><tr><th>Date</th><th>Weight (kg)</th><th>Daily Change</th></tr></thead>
              <tbody>
                ${days.map((d) => `
                  <tr class="${d === td ? "today" : ""}">
                    <td>${pad(d)}.${pad(M + 1)}.${Y}</td>
                    <td><input class="w-in" inputmode="decimal" data-w="${d}" value="${fmt(mo.weights[d])}" placeholder="–"></td>
                    <td class="w-change" data-wc="${d}"></td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </section>

          <div class="w-stack">
            <section class="w-card">
              <div class="w-head">Monthly Weight Summary</div>
              <div class="w-summary">
                <div><small>Starting Weight</small><b data-ws="start"></b></div>
                <div><small>Current Weight</small><b data-ws="current"></b></div>
                <div><small>Average Weight</small><b data-ws="avg"></b></div>
                <div><small>Monthly Change</small><b data-ws="change"></b></div>
              </div>
            </section>

            <section class="w-card">
              <div class="w-head">Monthly Body Measurements</div>
              <label class="w-mdate">Measurement Date <input type="date" data-mdate value="${mDate}"></label>
              <table class="w-table">
                <thead><tr><th>Measurement</th><th>Previous</th><th>Current</th><th>Change</th></tr></thead>
                <tbody>
                  ${MEASURES.map(([k, label]) => `
                    <tr>
                      <td>${label}</td>
                      <td data-mp="${k}">${fmt(previousMeasure(k))}</td>
                      <td><input class="w-in" inputmode="decimal" data-m="${k}" value="${fmt(num(mo.measures[k]))}" placeholder="–"></td>
                      <td class="w-change" data-mc="${k}"></td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </section>
          </div>
        </div>
      </div>`;

    updateStats();
    updateWeights();
    MEASURES.forEach(([k]) => updateMeasure(k));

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
    const avg = entries.length ? entries.reduce((a, b) => a + b, 0) / entries.length : null;
    setText('[data-ws="start"]', start != null ? fmt(start) + " kg" : "–");
    setText('[data-ws="current"]', current != null ? fmt(current) + " kg" : "–");
    setText('[data-ws="avg"]', avg != null ? fmt(Math.round(avg * 10) / 10) + " kg" : "–");
    setText('[data-ws="change"]', entries.length > 1 ? signed(current - start) + " kg" : "–");
  }

  function updateMeasure(k) {
    const cur = num(month().measures[k]);
    const prev = previousMeasure(k);
    setText(`[data-mc="${k}"]`, cur != null && prev != null ? signed(cur - prev) : "");
  }

  // ---------- events ----------
  root.addEventListener("change", (e) => {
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
    }
  });

  root.addEventListener("input", (e) => {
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
  });

  root.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.year) { Y += +t.dataset.year; render(); }
    else if (t.dataset.month) { M = +t.dataset.month; mode = "month"; render(); window.scrollTo({ top: 0 }); }
    else if ("yearview" in t.dataset) { mode = "year"; render(); }
    else if ("editHabits" in t.dataset) openHabitEditor();
  });

  // ---------- habit editor ----------
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="habit-dialog" class="sheet">
      <form id="habit-form" class="w-form">
        <h3>Alışkanlıklar</h3>
        <p class="w-hint">Her satıra bir alışkanlık yaz. Değişiklik bu ayı ve bundan sonra açacağın yeni ayları etkiler.</p>
        <textarea name="list" rows="14"></textarea>
        <div class="form-actions">
          <button type="button" class="btn-ghost" data-cancel>Vazgeç</button>
          <button type="submit" class="btn-primary">Kaydet</button>
        </div>
      </form>
    </dialog>`);
  const dlg = document.getElementById("habit-dialog");
  const hform = document.getElementById("habit-form");

  function openHabitEditor() {
    hform.elements.list.value = month().habits.map((h) => h.name).join("\n");
    dlg.showModal();
  }
  dlg.querySelector("[data-cancel]").onclick = () => dlg.close();
  hform.addEventListener("submit", (e) => {
    e.preventDefault();
    const mo = month();
    const names = hform.elements.list.value.split("\n").map((s) => s.trim()).filter(Boolean);
    // Aynı isimli alışkanlıkların işaretleri korunur.
    mo.habits = names.map((name) => mo.habits.find((h) => h.name === name) || { id: uid(), name });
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
    return earlier ? db.months[earlier].habits : DEFAULT_HABITS.map((name) => ({ id: null, name }));
  }

  function monthStats(y, m) {
    const mo = db.months[key(y, m)];
    const n = daysIn(y, m);
    const habits = habitsFor(y, m);
    const perHabit = {};
    let done = 0;
    habits.forEach((h) => {
      const c = mo ? (mo.checks[h.id] || []).filter((d) => d <= n).length : 0;
      perHabit[h.name] = { c, n };
      done += c;
    });
    const weights = mo
      ? Object.keys(mo.weights).map(Number).sort((a, b) => a - b).map((d) => num(mo.weights[d])).filter((v) => v != null)
      : [];
    return { habits, perHabit, done, possible: habits.length * n, weights, measures: (mo && mo.measures) || {} };
  }

  // 12 ay için açıktan koyuya bordo tonları
  const MONTH_COLORS = Array.from({ length: 12 }, (_, i) => {
    const t = i / 11;
    const from = [214, 158, 175], to = [92, 18, 42];
    const c = from.map((v, j) => Math.round(v + (to[j] - v) * t));
    const tint = c.map((v) => Math.round(v + (255 - v) * 0.86));
    return { head: `rgb(${c})`, text: i < 4 ? "#3a1d26" : "#fff", tint: `rgb(${tint})` };
  });

  function renderYear() {
    const stats = MONTHS.map((_, m) => monthStats(Y, m));
    const pf = (a, b) => (b ? ((a / b) * 100).toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%" : "–");
    const kg = (v) => (v == null ? "" : fmt(Math.round(v * 10) / 10));
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const wSummary = (w) => ({
      start: w[0] ?? null,
      current: w.length ? w[w.length - 1] : null,
      avg: avg(w),
      change: w.length > 1 ? w[w.length - 1] - w[0] : null,
    });

    const totDone = stats.reduce((a, s) => a + s.done, 0);
    const totPossible = stats.reduce((a, s) => a + s.possible, 0);
    const yearW = wSummary(stats.flatMap((s) => s.weights));

    const names = [];
    stats.forEach((s) => s.habits.forEach((h) => { if (!names.includes(h.name)) names.push(h.name); }));

    const monthHeads = MONTHS.map((name, i) =>
      `<th class="wy-mh" style="background:${MONTH_COLORS[i].head};color:${MONTH_COLORS[i].text}">${name.slice(0, 3)}</th>`).join("");
    const tintCell = (i, html) => `<td style="background:${MONTH_COLORS[i].tint}">${html}</td>`;

    root.innerHTML = `
      ${monthbar()}
      <div class="w-dash">
        <div class="wy-title">
          <h3>${Y} Yearly Overview</h3>
          <p>Annual Wellness Dashboard · Automatically linked to monthly trackers</p>
        </div>

        <section class="w-card">
          <div class="w-head wy-left">Monthly Overview</div>
          <div class="w-scroll">
            <table class="wy-table">
              <thead><tr>
                <th class="wy-first">Month</th><th>Habit Progress</th><th>Completed Habits</th><th>Possible Habits</th>
                <th>Starting Weight</th><th>Current Weight</th><th>Average Weight</th><th>Weight Change</th>
              </tr></thead>
              <tbody>
                ${stats.map((s, i) => {
                  const w = wSummary(s.weights);
                  return `<tr style="background:${MONTH_COLORS[i].tint}">
                    <td class="wy-first"><button class="wy-link" data-month="${i}">${MONTHS[i]}</button></td>
                    <td>${pf(s.done, s.possible)}</td><td>${s.done}</td><td>${s.possible}</td>
                    <td>${kg(w.start)}</td><td>${kg(w.current)}</td><td>${kg(w.avg)}</td><td>${w.change == null ? "" : signed(w.change)}</td>
                  </tr>`;
                }).join("")}
              </tbody>
              <tfoot><tr>
                <td class="wy-first">Year Total</td>
                <td>${pf(totDone, totPossible)}</td><td>${totDone}</td><td>${totPossible}</td>
                <td>${kg(yearW.start)}</td><td>${kg(yearW.current)}</td><td>${kg(yearW.avg)}</td><td>${yearW.change == null ? "" : signed(yearW.change)}</td>
              </tr></tfoot>
            </table>
          </div>
        </section>

        <section class="w-card">
          <div class="w-head wy-left">Habit Progress by Month</div>
          <div class="w-scroll">
            <table class="wy-table wy-grid">
              <thead><tr><th class="wy-first">Habit</th>${monthHeads}<th>Year</th></tr></thead>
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

        <section class="w-card">
          <div class="w-head wy-left">Body Measurements · Monthly End Values</div>
          <div class="w-scroll">
            <table class="wy-table wy-grid">
              <thead><tr><th class="wy-first">Measurement</th>${monthHeads}<th>Year Change</th></tr></thead>
              <tbody>
                ${MEASURES.map(([k, label]) => {
                  const vals = stats.map((s) => num(s.measures[k]));
                  const filled = vals.filter((v) => v != null);
                  const change = filled.length > 1 ? filled[filled.length - 1] - filled[0] : null;
                  return `<tr><td class="wy-first">${label}</td>${vals.map((v, i) => tintCell(i, v == null ? "" : fmt(v))).join("")}<td class="wy-year">${change == null ? "" : signed(change)}</td></tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
        </section>
      </div>`;
  }

  window.renderWellness = render;
})();
