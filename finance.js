// ---------- Giderler ve birikim ----------
// Ay ay gelir / gider / kenara atılan para; kategori dağılımı, birikim toplamı ve hedefi.
// localStorage "aurea.finance": { cur, goal, budget, items: [{ id, date: "YYYY-MM-DD", type: exp|inc|save|use, amount, cat, note }] }
(() => {
  const K = AureaKit, esc = K.esc;
  const root = document.getElementById("finance-root");
  const S = K.store("aurea.finance", { cur: "EUR", goal: 0, budget: 0, items: [] });
  const db = S.data;
  // Para birimi euro (ilk sürümde lira kalmışsa bir kez euroya çevrilir)
  if (!db.curSet) { db.cur = "EUR"; db.curSet = true; S.save(); }
  const CATS = ["market", "yemek", "fatura", "kira", "ulasim", "giyim", "saglik", "bakim", "eglence", "abonelik", "hediye", "egitim", "ev", "diger"];
  const ICON = { market: "🛒", yemek: "🍽️", fatura: "💡", kira: "🏠", ulasim: "🚌", giyim: "👗", saglik: "💊", bakim: "💄", eglence: "🎬", abonelik: "📺", hediye: "🎁", egitim: "📚", ev: "🛋️", diger: "•" };
  const TYPES = ["exp", "inc", "save", "use"];
  let month = new Date(); month = new Date(month.getFullYear(), month.getMonth(), 1);
  const m$ = (n) => K.money(n, db.cur);
  const catLabel = (c) => t("fin.cat." + c);

  const inMonth = (mk) => db.items.filter((x) => x.date.slice(0, 7) === mk);
  function sums(list) {
    const s = { exp: 0, inc: 0, save: 0, use: 0 };
    list.forEach((x) => { s[x.type] += x.amount; });
    return s;
  }
  const savedTotal = () => { const s = sums(db.items); return s.save - s.use; };

  function add(d) {
    const amount = Math.round(K.num(d.amount) * 100) / 100;
    if (!(amount > 0) || !TYPES.includes(d.type)) return null;
    const x = { id: K.uid(), date: d.date || K.keyOf(new Date()), type: d.type, amount, cat: d.type === "exp" ? (CATS.includes(d.cat) ? d.cat : "diger") : "", note: (d.note || "").trim() };
    db.items.push(x); S.save(); render();
    return x;
  }

  function render() {
    if (!root) return;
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
      <div class="d-weekbar">
        <button class="d-arrow" data-month="-1" aria-label="${t("fin.prev")}">‹</button>
        <div class="d-weeklabel"><small>${t("fin.month")}</small><b class="cap">${month.toLocaleDateString(I18N.locale(), { month: "long", year: "numeric" })}</b></div>
        <button class="d-arrow" data-month="1" aria-label="${t("fin.next")}">›</button>
        ${isThis ? "" : `<button class="btn-ghost d-today" data-month="0">${t("fin.thisMonth")}</button>`}
        <button class="btn-primary f-addbtn" data-new>＋ ${t("fin.add")}</button>
      </div>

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
          ${cats.length ? `<ul class="f-cats">${cats.map(([c, v]) => `<li><span class="f-ic">${ICON[c] || "•"}</span><div class="f-catrow"><div><b>${esc(catLabel(c))}</b><span>${m$(v)} · ${Math.round((v / s.exp) * 100)}%</span></div>
            <div class="w-bar"><i style="width:${(v / cats[0][1]) * 100}%"></i></div></div></li>`).join("")}</ul>` : `<p class="w-empty">${t("fin.noExp")}</p>`}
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

      <section class="d-card">
        <div class="d-head"><h3>${t("fin.moves")}</h3></div>
        ${days.length ? days.map((d) => `<div class="f-day"><h5 class="cap">${dateText(d.date)}</h5>
          ${d.items.map((x) => `<button class="f-item ${x.type}" data-edit="${x.id}">
            <span class="f-ic">${x.type === "exp" ? ICON[x.cat] || "•" : x.type === "inc" ? "＋" : x.type === "save" ? "🐷" : "↩"}</span>
            <span class="f-txt"><b>${esc(x.note || (x.type === "exp" ? catLabel(x.cat) : t("fin.t." + x.type)))}</b>${x.note ? `<small>${x.type === "exp" ? esc(catLabel(x.cat)) : t("fin.t." + x.type)}</small>` : ""}</span>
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
    if (del) del.onclick = () => K.confirmDel(del, () => { db.items = db.items.filter((y) => y.id !== x.id); S.save(); K.close(); render(); });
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

  if (root) {
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.month != null) { const n = +b.dataset.month; month = n === 0 ? new Date(new Date().getFullYear(), new Date().getMonth(), 1) : new Date(month.getFullYear(), month.getMonth() + n, 1); render(); }
      else if (b.dataset.new != null) form(null);
      else if (b.dataset.edit) form(db.items.find((x) => x.id === b.dataset.edit));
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
