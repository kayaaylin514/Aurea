// ---------- Giderler ve birikim ----------
// Ay ay gelir / gider / kenara atılan para; kategori dağılımı, birikim toplamı ve hedefi.
// localStorage "aurea.finance": { cur, goal, budget, items: [{ id, date: "YYYY-MM-DD", type: exp|inc|save|use, amount, cat, note, sub? }],
//   subs: [{ id, name, amount, cat, day (1-31), from: "YYYY-MM", skip: ["YYYY-MM"] }] }  ← sabit abonelikler: her ay kendiliğinden gider olarak yazılır
(() => {
  const K = AureaKit, esc = K.esc;
  const root = document.getElementById("finance-root");
  const S = K.store("aurea.finance", { cur: "EUR", goal: 0, budget: 0, items: [] });
  const db = S.data;
  // Para birimi euro (ilk sürümde lira kalmışsa bir kez euroya çevrilir)
  if (!db.curSet) { db.cur = "EUR"; db.curSet = true; S.save(); }
  if (!Array.isArray(db.subs)) db.subs = [];
  const CATS = ["market", "yemek", "fatura", "kira", "ulasim", "giyim", "saglik", "bakim", "eglence", "abonelik", "hediye", "egitim", "ev", "diger"];
  const ICON = { market: "🛒", yemek: "🍽️", fatura: "💡", kira: "🏠", ulasim: "🚌", giyim: "👗", saglik: "💊", bakim: "💄", eglence: "🎬", abonelik: "📺", hediye: "🎁", egitim: "📚", ev: "🛋️", diger: "•" };
  const TYPES = ["exp", "inc", "save", "use"];
  let month = new Date(); month = new Date(month.getFullYear(), month.getMonth(), 1);
  let mode = "month"; // "month" | "year" (Kilo sayfasındaki gibi: üstte aylar, en sonda yıllık tablo)
  const m$ = (n) => K.money(n, db.cur);
  const catLabel = (c) => t("fin.cat." + c);

  const inMonth = (mk) => db.items.filter((x) => x.date.slice(0, 7) === mk);
  function sums(list) {
    const s = { exp: 0, inc: 0, save: 0, use: 0 };
    list.forEach((x) => { s[x.type] += x.amount; });
    return s;
  }
  const savedTotal = () => { const s = sums(db.items); return s.save - s.use; };

  // Sabit abonelikler: başladığı aydan bu aya kadar, günü gelen her ay için bir gider kaydı (silinen ay "skip"e yazılır, geri gelmez)
  function applySubs() {
    const now = new Date(), nowMk = K.monthKey(now);
    let changed = false;
    db.subs.forEach((sb) => {
      if (!(sb.amount > 0) || !sb.from) return;
      let [y, m] = sb.from.split("-").map(Number);
      for (let guard = 0; guard < 240; guard++) {
        const mk = `${y}-${K.pad(m)}`;
        if (mk > nowMk) break;
        const last = new Date(y, m, 0).getDate(), day = Math.min(Math.max(1, sb.day || 1), last);
        const due = mk < nowMk || now.getDate() >= day;
        if (due && !(sb.skip || []).includes(mk) && !db.items.some((x) => x.sub === sb.id && x.date.slice(0, 7) === mk)) {
          db.items.push({ id: K.uid(), date: `${mk}-${K.pad(day)}`, type: "exp", amount: sb.amount, cat: CATS.includes(sb.cat) ? sb.cat : "abonelik", note: sb.name || "", sub: sb.id });
          changed = true;
        }
        if (++m > 12) { m = 1; y++; }
      }
    });
    if (changed) { db.items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)); S.save(); }
  }
  // Kategori pastası (halka grafik): renkler sıraya göre, ortada toplam
  const PIE = ["#7b1e3a", "#c2577a", "#e8a0b4", "#b5835a", "#6b8f71", "#4a6fa5", "#8e7cc3", "#d9a441", "#5f9ea0", "#a26769", "#9aa5b1", "#cdb4db", "#e07a5f", "#7a7a7a"];
  function donut(cats, total) {
    const r = 54, C = 2 * Math.PI * r;
    let off = 0;
    const segs = cats.map(([c, v], i) => {
      const len = (v / total) * C, gap = cats.length > 1 ? Math.min(2, len / 3) : 0;
      const el = `<circle r="${r}" cx="70" cy="70" fill="none" stroke="${PIE[i % PIE.length]}" stroke-width="22" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-off}"><title>${esc(catLabel(c))}: ${m$(v)}</title></circle>`;
      off += len; return el;
    }).join("");
    return `<div class="f-donut"><svg viewBox="0 0 140 140" role="img" aria-label="${t("fin.byCat")}"><g transform="rotate(-90 70 70)">${segs}</g></svg>
      <div class="f-donutmid"><small>${t("fin.exp")}</small><b>${m$(total)}</b></div></div>`;
  }

  function add(d) {
    const amount = Math.round(K.num(d.amount) * 100) / 100;
    if (!(amount > 0) || !TYPES.includes(d.type)) return null;
    const x = { id: K.uid(), date: d.date || K.keyOf(new Date()), type: d.type, amount, cat: d.type === "exp" ? (CATS.includes(d.cat) ? d.cat : "diger") : "", note: (d.note || "").trim() };
    db.items.push(x); S.save(); render();
    return x;
  }

  // Kilo sayfasındaki ay seçici: yıl okları, 12 ay yan yana, en sonda "★ Yıllık"
  function monthbar() {
    const Y = month.getFullYear(), M = month.getMonth();
    return `
      <div class="w-monthbar f-monthbar">
        <div class="w-year">
          <button data-fyear="-1" aria-label="${t("w.prevYear")}">‹</button>
          <b>${Y}</b>
          <button data-fyear="1" aria-label="${t("w.nextYear")}">›</button>
        </div>
        <div class="w-chips">
          ${t("monthsShort").map((name, i) => `<button class="w-chip ${mode === "month" && i === M ? "on" : ""} ${inMonth(`${Y}-${K.pad(i + 1)}`).length ? "has" : ""}" data-fmonth="${i}">${name}</button>`).join("")}
          <button class="w-chip w-chip-year ${mode === "year" ? "on" : ""}" data-fyearview>${t("w.yearChip", { y: Y })}</button>
        </div>
        <button class="btn-primary f-addbtn" data-new>＋ ${t("fin.add")}</button>
      </div>`;
  }

  // Ay renkleri (Kilo sayfasıyla aynı bordo geçişi)
  function monthColors() {
    const dark = document.documentElement.dataset.theme === "dark";
    const base = dark ? [18, 18, 18] : [255, 255, 255];
    return Array.from({ length: 12 }, (_, i) => {
      const k = i / 11, from = dark ? [142, 46, 74] : [214, 158, 175], to = dark ? [58, 10, 28] : [92, 18, 42];
      const c = from.map((v, j) => Math.round(v + (to[j] - v) * k));
      return c.map((v, j) => Math.round(v + (base[j] - v) * (dark ? 0.8 : 0.86)));
    }).map((c) => `rgb(${c})`);
  }

  function renderYear() {
    const Y = month.getFullYear();
    const months = Array.from({ length: 12 }, (_, m) => { const l = inMonth(`${Y}-${K.pad(m + 1)}`); const ss = sums(l); return { m, l, ...ss, net: ss.save - ss.use, left: ss.inc - ss.exp - (ss.save - ss.use) }; });
    const yl = months.flatMap((x) => x.l), ys = sums(yl);
    const yNet = ys.save - ys.use, yLeft = ys.inc - ys.exp - yNet;
    const active = months.filter((x) => x.l.length);
    const avg = (k) => (active.length ? active.reduce((a, x) => a + x[k], 0) / active.length : 0);
    const tint = monthColors();
    const cell = (v, cls = "") => `<td class="${cls}">${v ? m$(v) : ""}</td>`;
    const mLink = (i) => `<td class="wy-first"><button class="wy-link" data-fmonth="${i}">${t("months")[i]}</button></td>`;
    // kategoriler × aylar
    const catYear = {};
    yl.filter((x) => x.type === "exp").forEach((x) => { catYear[x.cat] = (catYear[x.cat] || 0) + x.amount; });
    const usedCats = CATS.filter((c) => catYear[c]).sort((a, b) => catYear[b] - catYear[a]);
    const catMonth = (c, m) => months[m].l.filter((x) => x.type === "exp" && x.cat === c).reduce((a, x) => a + x.amount, 0);

    root.innerHTML = `
      ${monthbar()}
      <div class="f-sum">
        <div class="f-tile inc"><small>${t("fin.yInc", { y: Y })}</small><b>${m$(ys.inc)}</b></div>
        <div class="f-tile exp"><small>${t("fin.yExp", { y: Y })}</small><b>${m$(ys.exp)}</b></div>
        <div class="f-tile save"><small>${t("fin.ySaved", { y: Y })}</small><b>${m$(yNet)}</b></div>
        <div class="f-tile left ${yLeft < 0 ? "neg" : ""}"><small>${t("fin.yLeft", { y: Y })}</small><b>${m$(yLeft)}</b></div>
      </div>

      <section class="w-card f-ycard">
        <div class="w-head wy-left">${t("fin.yTable", { y: Y })}</div>
        <div class="w-scroll">
          <table class="wy-table f-ytable">
            <thead><tr><th class="wy-first">${t("w.month")}</th><th>${t("fin.inc")}</th><th>${t("fin.exp")}</th><th>${t("fin.saved")}</th><th>${t("fin.left")}</th>${db.budget ? `<th>${t("fin.vsBudget")}</th>` : ""}</tr></thead>
            <tbody>
              ${months.map((x, i) => `<tr style="background:${tint[i]}">${mLink(i)}${cell(x.inc)}${cell(x.exp)}${cell(x.net)}
                <td class="${x.left < 0 ? "neg" : ""}">${x.l.length ? m$(x.left) : ""}</td>
                ${db.budget ? `<td class="${x.exp > db.budget ? "neg" : ""}">${x.l.length ? (x.exp > db.budget ? "−" : "+") + m$(Math.abs(db.budget - x.exp)) : ""}</td>` : ""}</tr>`).join("")}
            </tbody>
            <tfoot>
              <tr><td class="wy-first">${t("w.yearTotal")}</td>${cell(ys.inc)}${cell(ys.exp)}${cell(yNet)}<td class="${yLeft < 0 ? "neg" : ""}">${yl.length ? m$(yLeft) : ""}</td>${db.budget ? "<td></td>" : ""}</tr>
              <tr class="f-avg"><td class="wy-first">${t("fin.monthlyAvg")}</td>${cell(avg("inc"))}${cell(avg("exp"))}${cell(avg("net"))}<td>${active.length ? m$(avg("left")) : ""}</td>${db.budget ? "<td></td>" : ""}</tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section class="w-card f-ycard">
        <div class="w-head wy-left">${t("fin.yCats", { y: Y })}</div>
        ${usedCats.length ? `<div class="w-scroll">
          <table class="wy-table wy-grid f-cgrid">
            <colgroup><col class="wy-c1" />${months.map(() => "<col />").join("")}<col class="wy-cy" /></colgroup>
            <thead><tr><th class="wy-first">${t("fin.cat")}</th>${t("monthsShort").map((n, i) => `<th style="background:${tint[i]}">${n}</th>`).join("")}<th>${t("fin.yearCol")}</th></tr></thead>
            <tbody>
              ${usedCats.map((c) => `<tr><td class="wy-first">${ICON[c]} ${esc(catLabel(c))}</td>${months.map((_, m) => { const v = catMonth(c, m); return `<td>${v ? m$(v) : ""}</td>`; }).join("")}<td class="wy-year">${m$(catYear[c])}</td></tr>`).join("")}
            </tbody>
            <tfoot><tr><td class="wy-first">${t("fin.exp")}</td>${months.map((x) => `<td>${x.exp ? m$(x.exp) : ""}</td>`).join("")}<td class="wy-year">${m$(ys.exp)}</td></tr></tfoot>
          </table>
        </div>` : `<p class="w-empty f-pad">${t("fin.noExpYear")}</p>`}
      </section>`;
  }

  function render() {
    applySubs();
    if (!root) return;
    if (mode === "year") return renderYear();
    const mk = K.monthKey(month), now = new Date();
    const list = inMonth(mk).sort((a, b) => b.date.localeCompare(a.date) || 0);
    const s = sums(list);
    const left = s.inc - s.exp - (s.save - s.use);
    const isThis = mk === K.monthKey(now);
    // kategoriler
    const byCat = {};
    list.filter((x) => x.type === "exp").forEach((x) => { byCat[x.cat] = (byCat[x.cat] || 0) + x.amount; });
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    // son 6 ay
    const six = [...Array(6)].map((_, i) => { const d = new Date(month.getFullYear(), month.getMonth() - 5 + i, 1); const ss = sums(inMonth(K.monthKey(d))); return { d, exp: ss.exp, save: ss.save - ss.use }; });
    const max6 = Math.max(1, ...six.map((x) => Math.max(x.exp, x.save)));
    const total = savedTotal();
    // günlere göre grupla
    const days = [];
    list.forEach((x) => { const last = days[days.length - 1]; if (last && last.date === x.date) last.items.push(x); else days.push({ date: x.date, items: [x] }); });
    const dateText = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString(I18N.locale(), { weekday: "long", day: "numeric", month: "long" }); };

    root.innerHTML = `
      ${monthbar()}
      <h3 class="f-monthtitle"><span class="cap">${month.toLocaleDateString(I18N.locale(), { month: "long", year: "numeric" })}</span>${isThis ? ` <small>· ${t("fin.thisMonth")}</small>` : ""}</h3>

      <div class="f-sum">
        <div class="f-tile inc"><small>${t("fin.inc")}</small><b>${m$(s.inc)}</b></div>
        <div class="f-tile exp"><small>${t("fin.exp")}</small><b>${m$(s.exp)}</b>
          ${db.budget ? `<div class="w-bar"><i style="width:${Math.min(100, (s.exp / db.budget) * 100)}%"></i></div><em>${s.exp > db.budget ? t("fin.overBudget", { n: m$(s.exp - db.budget) }) : t("fin.budgetLeft", { n: m$(db.budget - s.exp) })}</em>` : ""}</div>
        <div class="f-tile save"><small>${t("fin.saved")}</small><b>${m$(s.save - s.use)}</b></div>
        <div class="f-tile left ${left < 0 ? "neg" : ""}"><small>${t("fin.left")}</small><b>${m$(left)}</b></div>
      </div>

      <div class="f-grid">
        <section class="d-card">
          <div class="d-head"><h3>${t("fin.byCat")}</h3></div>
          ${cats.length ? `<div class="f-pie">${donut(cats, s.exp)}<ul class="f-cats">${cats.map(([c, v], ci) => `<li><span class="f-ic" style="box-shadow:inset 0 0 0 2px ${PIE[ci % PIE.length]}">${ICON[c] || "•"}</span><div class="f-catrow"><div><b>${esc(catLabel(c))}</b><span>${m$(v)} · ${Math.round((v / s.exp) * 100)}%</span></div>
            <div class="w-bar"><i style="width:${(v / cats[0][1]) * 100}%;background:${PIE[ci % PIE.length]}"></i></div></div></li>`).join("")}</ul></div>` : `<p class="w-empty">${t("fin.noExp")}</p>`}
        </section>

        <section class="d-card">
          <div class="d-head"><h3>${t("fin.savings")}</h3></div>
          <div class="f-savetotal"><small>${t("fin.totalSaved")}</small><b>${m$(total)}</b></div>
          ${db.goal ? `<div class="w-bar"><i style="width:${Math.min(100, Math.max(0, (total / db.goal) * 100))}%"></i></div>
            <p class="w-left">${total >= db.goal ? t("fin.goalDone") : t("fin.goalLeft", { n: m$(db.goal - total), goal: m$(db.goal) })}</p>` : `<p class="w-left">${t("fin.noGoal")}</p>`}
          <div class="f-six">
            ${six.map((x) => `<div class="f-sixcol"><div class="f-sixbars"><i class="e" style="height:${(x.exp / max6) * 100}%" title="${t("fin.exp")}: ${m$(x.exp)}"></i><i class="s" style="height:${(Math.max(0, x.save) / max6) * 100}%" title="${t("fin.saved")}: ${m$(x.save)}"></i></div>
              <small class="cap">${x.d.toLocaleDateString(I18N.locale(), { month: "short" })}</small></div>`).join("")}
          </div>
          <div class="f-legend"><span><i class="e"></i>${t("fin.exp")}</span><span><i class="s"></i>${t("fin.saved")}</span></div>
        </section>
      </div>

      <section class="d-card f-subs">
        <div class="d-head"><h3>${t("fin.subs")}</h3><button class="btn-ghost" data-subnew>＋ ${t("fin.addSub")}</button></div>
        ${db.subs.length ? `<p class="w-left">${t("fin.subMonthly", { n: m$(db.subs.reduce((a, x) => a + (x.amount || 0), 0)) })}</p>
          ${db.subs.map((x) => `<button class="f-item exp" data-subedit="${x.id}"><span class="f-ic">${ICON[x.cat] || "📺"}</span>
            <span class="f-txt"><b>${esc(x.name || catLabel(x.cat || "abonelik"))}</b><small>${t("fin.subEvery", { d: x.day || 1 })}</small></span>
            <b class="f-amt">${m$(x.amount)}</b></button>`).join("")}` : `<p class="w-empty">${t("fin.noSubs")}</p>`}
      </section>

      <section class="d-card">
        <div class="d-head"><h3>${t("fin.moves")}</h3></div>
        ${days.length ? days.map((d) => `<div class="f-day"><h5 class="cap">${dateText(d.date)}</h5>
          ${d.items.map((x) => `<button class="f-item ${x.type}" data-edit="${x.id}">
            <span class="f-ic">${x.type === "exp" ? ICON[x.cat] || "•" : x.type === "inc" ? "＋" : x.type === "save" ? "🐷" : "↩"}</span>
            <span class="f-txt"><b>${esc(x.note || (x.type === "exp" ? catLabel(x.cat) : t("fin.t." + x.type)))}</b>${x.note || x.sub ? `<small>${x.type === "exp" ? esc(catLabel(x.cat)) : t("fin.t." + x.type)}${x.sub ? " · ↻ " + t("fin.subAuto") : ""}</small>` : ""}</span>
            <b class="f-amt">${x.type === "exp" || x.type === "save" ? "−" : "+"}${m$(x.amount)}</b></button>`).join("")}</div>`).join("")
          : `<p class="w-empty">${t("fin.empty")}</p>`}
      </section>

      <section class="d-card w-settings">
        <div class="d-head"><h3>${t("fin.settings")}</h3></div>
        <div class="w-setrow">
          <label><span>${t("fin.currency")}</span><select data-set="cur">${K.CURRENCIES.map((c) => `<option ${c === db.cur ? "selected" : ""}>${c}</option>`).join("")}</select></label>
          <label><span>${t("fin.budget")}</span><input data-set="budget" inputmode="decimal" value="${db.budget || ""}" placeholder="–" /></label>
          <label><span>${t("fin.goal")}</span><input data-set="goal" inputmode="decimal" value="${db.goal || ""}" placeholder="–" /></label>
        </div>
      </section>`;
  }

  function form(x) {
    const isNew = !x;
    x = x || { type: "exp", cat: "market", date: K.keyOf(new Date()), amount: "", note: "" };
    const sh = K.open(`
      <form class="kit-form f-form">
        <h3>${isNew ? t("fin.add") : t("fin.editMove")}</h3>
        <div class="f-types">${TYPES.map((ty) => `<label><input type="radio" name="type" value="${ty}" ${ty === x.type ? "checked" : ""} /><span>${t("fin.t." + ty)}</span></label>`).join("")}</div>
        <div class="row">
          <label class="grow"><span>${t("fin.amount")} (${db.cur})</span><input name="amount" inputmode="decimal" required value="${x.amount || ""}" autocomplete="off" /></label>
          <label><span>${t("fin.date")}</span><input name="date" type="date" value="${x.date}" required /></label>
        </div>
        <div class="f-catpick" ${x.type === "exp" ? "" : "hidden"}>
          <span class="field-label">${t("fin.cat")}</span>
          <div class="f-chips">${CATS.map((c) => `<label><input type="radio" name="cat" value="${c}" ${c === (x.cat || "market") ? "checked" : ""} /><span>${ICON[c]} ${esc(catLabel(c))}</span></label>`).join("")}</div>
        </div>
        <label><span>${t("fin.note")}</span><input name="note" value="${esc(x.note || "")}" autocomplete="off" /></label>
        <div class="form-actions">
          ${isNew ? "" : `<button type="button" class="btn-ghost danger" data-del>${t("delete")}</button>`}
          <span class="grow"></span>
          <button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button>
          <button type="submit" class="btn-primary">${t("save")}</button>
        </div>
      </form>`);
    const f = sh.querySelector("form");
    f.addEventListener("change", (e) => { if (e.target.name === "type") f.querySelector(".f-catpick").hidden = e.target.value !== "exp"; });
    f.querySelector("[data-cancel]").onclick = K.close;
    const del = f.querySelector("[data-del]");
    if (del) del.onclick = () => K.confirmDel(del, () => {
      // abonelikten gelen kayıt silinirse o ay bir daha eklenmez
      const sb = x.sub && db.subs.find((y) => y.id === x.sub);
      if (sb) { sb.skip = sb.skip || []; const mk = x.date.slice(0, 7); if (!sb.skip.includes(mk)) sb.skip.push(mk); }
      db.items = db.items.filter((y) => y.id !== x.id); S.save(); K.close(); render();
    });
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const el = f.elements, amount = K.num(el.amount.value);
      if (!(amount > 0)) { el.amount.focus(); return; }
      const d = { type: el.type.value, amount, date: el.date.value || K.keyOf(new Date()), cat: el.type.value === "exp" ? el.cat.value : "", note: el.note.value.trim() };
      if (isNew) add(d);
      else { Object.assign(db.items.find((y) => y.id === x.id), d); S.save(); render(); }
      K.close();
    });
    setTimeout(() => f.elements.amount.focus(), 50);
  }

  function subForm(x) {
    const isNew = !x;
    x = x || { name: "", amount: "", cat: "abonelik", day: new Date().getDate() };
    const sh = K.open(`
      <form class="kit-form f-form">
        <h3>${isNew ? t("fin.addSub") : t("fin.editSub")}</h3>
        <p class="w-left">${t("fin.subHint")}</p>
        <label><span>${t("fin.subName")}</span><input name="name" value="${esc(x.name || "")}" placeholder="${t("fin.subNamePh")}" autocomplete="off" /></label>
        <div class="row">
          <label class="grow"><span>${t("fin.amount")} (${db.cur})</span><input name="amount" inputmode="decimal" required value="${x.amount || ""}" autocomplete="off" /></label>
          <label><span>${t("fin.subDay")}</span><input name="day" type="number" min="1" max="31" inputmode="numeric" value="${x.day || 1}" required /></label>
        </div>
        <div class="f-catpick">
          <span class="field-label">${t("fin.cat")}</span>
          <div class="f-chips">${CATS.map((c) => `<label><input type="radio" name="cat" value="${c}" ${c === (x.cat || "abonelik") ? "checked" : ""} /><span>${ICON[c]} ${esc(catLabel(c))}</span></label>`).join("")}</div>
        </div>
        <div class="form-actions">
          ${isNew ? "" : `<button type="button" class="btn-ghost danger" data-del>${t("delete")}</button>`}
          <span class="grow"></span>
          <button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button>
          <button type="submit" class="btn-primary">${t("save")}</button>
        </div>
      </form>`);
    const f = sh.querySelector("form");
    f.querySelector("[data-cancel]").onclick = K.close;
    const del = f.querySelector("[data-del]");
    // abonelik silinir; geçmiş aylarda yazılmış giderler kayıtlarda kalır
    if (del) del.onclick = () => K.confirmDel(del, () => { db.subs = db.subs.filter((y) => y.id !== x.id); S.save(); K.close(); render(); });
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const el = f.elements, amount = Math.round(K.num(el.amount.value) * 100) / 100;
      if (!(amount > 0)) { el.amount.focus(); return; }
      const d = { name: el.name.value.trim(), amount, day: Math.min(31, Math.max(1, Math.round(+el.day.value || 1))), cat: el.cat.value || "abonelik" };
      if (isNew) db.subs.push({ id: K.uid(), from: K.monthKey(new Date()), skip: [], ...d });
      else Object.assign(db.subs.find((y) => y.id === x.id), d);
      S.save(); K.close(); render();
    });
    setTimeout(() => f.elements.name.focus(), 50);
  }

  if (root) {
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.fmonth != null) { mode = "month"; month = new Date(month.getFullYear(), +b.dataset.fmonth, 1); render(); }
      else if (b.dataset.fyear != null) { month = new Date(month.getFullYear() + +b.dataset.fyear, month.getMonth(), 1); render(); }
      else if (b.dataset.fyearview != null) { mode = "year"; render(); }
      else if (b.dataset.new != null) form(null);
      else if (b.dataset.edit) form(db.items.find((x) => x.id === b.dataset.edit));
      else if (b.dataset.subnew != null) subForm(null);
      else if (b.dataset.subedit) subForm(db.subs.find((x) => x.id === b.dataset.subedit));
    });
    root.addEventListener("change", (e) => {
      const el = e.target.closest("[data-set]");
      if (!el) return;
      if (el.dataset.set === "cur") db.cur = el.value;
      else db[el.dataset.set] = Math.max(0, K.num(el.value));
      S.save(); render();
    });
  }

  // Asistan için
  window.AureaFinance = {
    add,
    newEntry: () => form(null),
    cats: () => CATS.map((c) => ({ c, label: catLabel(c) })),
    // Asistanın sesli okuması için: "€250" yerine "250 euro"
    money: (n) => db.cur === "TRY" || db.cur === "EUR" ? `${(Number(n) || 0).toLocaleString(I18N.locale(), { maximumFractionDigits: 2, minimumFractionDigits: (Number(n) || 0) % 1 ? 2 : 0 })} ${db.cur === "EUR" ? (I18N.lang === "en" ? "euros" : "euro") : "lira"}` : m$(n),
    month: (d = new Date()) => { const l = inMonth(K.monthKey(d)); const s = sums(l); const byCat = {}; l.filter((x) => x.type === "exp").forEach((x) => { byCat[x.cat] = (byCat[x.cat] || 0) + x.amount; });
      return { ...s, top: Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ label: catLabel(c), v })) }; },
    saved: savedTotal,
    goal: () => db.goal,
  };
  window.renderFinance = render;
  render();
})();
