// ---------- Ana sayfa listeleri ----------
// Yapılacaklar: son tarih, öncelik, alt görevler, tekrar, takvimde gösterme. Bitmeyen görevler ertesi güne geçer;
//   önceki günlerde tamamlananlar silinmez, "Önceki tamamlananlar" altında saklanır. Takvimdeki "Görevler" o gün eklenir.
// Alınacaklar: miktar, birim, kategori, market. Alınanlar gizlenebilir; "Alınanları temizle" ile silinir.
//   Tariflerden / yemek planından / diyet arşivinden gelen malzemeler AureaLists.shop.addItems ile eklenir (uyumlu birimler birleşir).
(() => {
  const pad = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayKey = () => keyOf(new Date());
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const FREQS = ["day", "week", "month", "year"];
  const fmtNum = (n) => (Math.round(n * 100) / 100).toLocaleString(I18N.locale(), { maximumFractionDigits: 2 });

  // Bir sonraki tekrar günü (ay sonu taşarsa ayın son günü)
  function nextDate(k, rep) {
    const d = fromKey(k), n = Math.max(1, +rep.every || 1);
    if (rep.freq === "day") d.setDate(d.getDate() + n);
    else if (rep.freq === "week") d.setDate(d.getDate() + 7 * n);
    else {
      const day = d.getDate(), m = d.getMonth() + (rep.freq === "month" ? n : 12 * n), y = d.getFullYear();
      const last = new Date(y, m + 1, 0).getDate();
      return keyOf(new Date(y, m, Math.min(day, last)));
    }
    return keyOf(d);
  }
  const repText = (r) => !r ? "" : (+r.every || 1) === 1 ? t("cal.rep." + r.freq) : t("cal.everyN", { n: r.every, unit: t("cal.unit." + r.freq) });

  // ---------- birimler (alışveriş listesinde birleştirme) ----------
  const UNIT_ALIASES = {
    g: ["g", "gr", "gram", "grams"], kg: ["kg", "kilo", "kilogram"], ml: ["ml", "mililitre", "milliliter"], l: ["l", "lt", "litre", "liter", "litre"],
    adet: ["adet", "tane", "pcs", "piece", "pieces"], yk: ["yk", "yemek kaşığı", "tbsp", "tablespoon"], tk: ["tk", "tatlı kaşığı", "dessert spoon"],
    çk: ["çk", "çay kaşığı", "tsp", "teaspoon"], sb: ["sb", "su bardağı", "cup", "cups"], paket: ["paket", "pack"], demet: ["demet", "bunch"],
  };
  const unitKey = (u) => {
    const s = String(u || "").trim().toLocaleLowerCase("tr").replace(/\.$/, "");
    if (!s) return "";
    for (const [k, list] of Object.entries(UNIT_ALIASES)) if (list.includes(s)) return k;
    return s;
  };
  // Aynı türden birimler: g↔kg, ml↔l; diğerleri yalnızca aynıysa
  const BASE = { g: ["g", 1], kg: ["g", 1000], ml: ["ml", 1], l: ["ml", 1000] };
  function mergeQty(a, au, b, bu) {
    const ka = unitKey(au), kb = unitKey(bu);
    if (ka === kb) return { qty: a + b, unit: au || bu };
    if (BASE[ka] && BASE[kb] && BASE[ka][0] === BASE[kb][0]) return { qty: a + (b * BASE[kb][1]) / BASE[ka][1], unit: au };
    return null;
  }
  const normName = (s) => String(s || "").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();
  // "130 gr tavuk", "1/2 su bardağı pirinç", "1,5 yk yağ", "2 diş sarımsak" → { qty, unit, text }; miktar yoksa yalnızca metin
  const EXTRA_UNITS = ["diş", "dilim", "kupa", "fincan", "bardak", "çay bardağı", "avuç", "tutam", "kase", "kutu", "şişe", "dal", "yaprak", "porsiyon", "litre"];
  const UNIT_WORDS = [...new Set([...Object.values(UNIT_ALIASES).flat(), ...EXTRA_UNITS])].sort((a, b) => b.length - a.length);
  const FRAC = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };
  function parseLine(line) {
    const raw = String(line || "").trim();
    const m = raw.match(/^(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔])\s+(.*)$/);
    if (!m) return { qty: "", unit: "", text: raw };
    const q = FRAC[m[1]] ?? (m[1].includes("/") ? (([a, b]) => +a / +b)(m[1].split("/")) : +m[1].replace(",", "."));
    let rest = m[2].trim(), unit = "";
    const low = rest.toLocaleLowerCase("tr");
    for (const u of UNIT_WORDS) if (low === u || low.startsWith(u + " ")) { unit = rest.slice(0, u.length); rest = rest.slice(u.length).trim(); break; }
    if (!rest) return { qty: "", unit: "", text: raw };
    return { qty: Math.round(q * 1000) / 1000, unit, text: rest };
  }

  // ---------- ortak düzenleme penceresi ----------
  document.body.insertAdjacentHTML("beforeend", `<dialog id="list-edit" class="sheet"><form class="cal-form" id="list-edit-form"></form></dialog>`);
  const dlg = document.getElementById("list-edit");
  const form = document.getElementById("list-edit-form");
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  function aureaList({ rootId, storeKey, prefix, kind }) {
    const root = document.getElementById(rootId);
    if (!root) return null;
    const isTodo = kind === "todo";

    let db = load();
    function load() {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(storeKey)); } catch {}
      if (!d || !Array.isArray(d.items)) d = { items: [] };
      // Eski günlük listeden gelen tamamlanmış maddelere tamamlanma günü yazılır (silinmez)
      d.items.forEach((i) => { if (i.done && !i.doneAt) i.doneAt = d.date || todayKey(); if (!i.created) i.created = d.date || todayKey(); });
      return d;
    }
    function save() {
      try { localStorage.setItem(storeKey, JSON.stringify(db)); } catch {}
      if (isTodo && window.renderCalendar) window.renderCalendar(); else render();
    }
    let showOld = false; // önceki günlerin tamamlananları açık mı

    // ---------- görünüm ----------
    function dueLabel(i) {
      if (!i.due) return "";
      const tk = todayKey(), tm = keyOf(new Date(Date.now() + 864e5));
      const late = !i.done && i.due < tk;
      const txt = i.due === tk ? t("cal.today") : i.due === tm ? t("cal.tomorrow")
        : fromKey(i.due).toLocaleDateString(I18N.locale(), { day: "numeric", month: "short" });
      return `<span class="todo-due ${late ? "late" : ""} ${i.due === tk ? "now" : ""}">${late ? t("todo.late") + " · " : ""}${esc(txt)}</span>`;
    }
    const PRIO = ["", "low", "med", "high"];
    function meta(i) {
      if (!isTodo) {
        const q = i.qty ? `${fmtNum(+i.qty)}${i.unit ? " " + esc(i.unit) : ""}` : i.unit ? esc(i.unit) : "";
        const bits = [q && `<b class="shop-qty">${q}</b>`, i.store && `<span>🏪 ${esc(i.store)}</span>`, i.src && `<span class="shop-src">${esc(i.src)}</span>`].filter(Boolean);
        return bits.length ? `<span class="todo-meta">${bits.join("")}</span>` : "";
      }
      const subs = i.subs || [];
      const bits = [
        dueLabel(i),
        i.prio ? `<span class="todo-prio p${i.prio}">${"!".repeat(i.prio)} ${t("todo.prio." + PRIO[i.prio])}</span>` : "",
        i.rep ? `<span>↻ ${esc(repText(i.rep))}</span>` : "",
        subs.length ? `<span>☑ ${subs.filter((s) => s.done).length}/${subs.length}</span>` : "",
        i.onCal ? `<span title="${t("todo.onCal")}">📅</span>` : "",
      ].filter(Boolean);
      return bits.length ? `<span class="todo-meta">${bits.join("")}</span>` : "";
    }
    function row(i) {
      const subs = isTodo ? i.subs || [] : [];
      return `
        <li class="todo-item ${i.done ? "done" : ""}">
          <div class="todo-row">
            <button class="todo-check" data-todo-toggle="${i.id}" data-cal="${i.cal ? 1 : ""}" aria-pressed="${!!i.done}"
              ${i.color ? `style="--c:${i.color}"` : ""} aria-label="${esc(i.text)}"></button>
            <span class="todo-body"><span class="todo-text">${esc(i.text)}</span>${i.cal ? "" : meta(i)}</span>
            ${i.cal ? `<span class="todo-badge" title="${t("todo.fromCal")}">📅</span>` : `
              <button class="todo-edit" data-todo-edit="${i.id}" aria-label="${t("edit")}" title="${t("edit")}">✎</button>
              <button class="todo-del" data-todo-del="${i.id}" aria-label="${t("delete")}" title="${t("delete")}">✕</button>`}
          </div>
          ${subs.length && !i.done ? `<ul class="todo-subs">${subs.map((s) => `
            <li class="${s.done ? "done" : ""}"><button class="todo-check sm" data-sub="${i.id}|${s.id}" aria-pressed="${!!s.done}" aria-label="${esc(s.text)}"></button><span>${esc(s.text)}</span></li>`).join("")}</ul>` : ""}
        </li>`;
    }
    function sortTodo(a, b) {
      return (a.due || "9999").localeCompare(b.due || "9999") || (b.prio || 0) - (a.prio || 0) || String(a.created || "").localeCompare(String(b.created || ""));
    }
    function render() {
      const tk = todayKey();
      const cal = isTodo && window.AureaCal ? window.AureaCal.tasksOn(tk) : [];
      const calItems = cal.map((e) => ({ id: e.id, text: e.title, done: !!e.done, color: e.color, cal: true }));
      let open = db.items.filter((i) => !i.done), doneToday = db.items.filter((i) => i.done && (!isTodo || i.doneAt === tk)), old = isTodo ? db.items.filter((i) => i.done && i.doneAt !== tk) : [];
      if (isTodo) open.sort(sortTodo);
      const hide = !!db.hideDone;
      const shown = [...calItems.filter((c) => !hide || !c.done), ...open, ...(hide ? [] : doneToday)];
      const total = calItems.length + open.length + doneToday.length;
      const doneN = calItems.filter((c) => c.done).length + doneToday.length;
      // Alınacaklar: kategori yazılmışsa kategoriye göre gruplanır
      let listHTML;
      if (!isTodo && shown.some((i) => i.cat)) {
        const groups = new Map();
        shown.forEach((i) => { const c = (i.cat || "").trim() || t("shop.noCat"); if (!groups.has(c)) groups.set(c, []); groups.get(c).push(i); });
        listHTML = [...groups].sort((a, b) => (a[0] === t("shop.noCat")) - (b[0] === t("shop.noCat")) || a[0].localeCompare(b[0], "tr"))
          .map(([c, items]) => `<li class="shop-cat">${esc(c)}</li>${items.map(row).join("")}`).join("");
      } else listHTML = shown.map(row).join("");
      const hiddenN = hide ? doneN : 0;
      root.innerHTML = `
        <section class="cal-card todo">
          <div class="todo-head">
            <h3>${t(prefix + ".title")}</h3>
            <small>${doneN}/${total}</small>
          </div>
          <form class="todo-add">
            <input name="text" autocomplete="off" placeholder="${t(prefix + ".ph")}" aria-label="${t(prefix + ".ph")}" />
            <button type="submit" class="btn-primary" aria-label="${t("todo.add")}">+</button>
          </form>
          <ul class="todo-list">
            ${shown.length ? listHTML : `<li class="cal-empty">${t(prefix + ".empty")}</li>`}
          </ul>
          <div class="todo-foot">
            ${doneN || hide ? `<button class="todo-clear" data-todo-hide>${hide ? t(prefix + ".showDone", { n: hiddenN }) : t(prefix + ".hideDone")}</button>` : ""}
            ${!isTodo && db.items.some((i) => i.done) ? `<button class="todo-clear" data-todo-clear>${t(prefix + ".clear")}</button>` : ""}
          </div>
          ${old.length ? `
            <div class="todo-old">
              <button class="todo-clear" data-todo-old aria-expanded="${showOld}">${showOld ? "▾" : "▸"} ${t("todo.oldDone", { n: old.length })}</button>
              ${showOld ? `<ul class="todo-list">${old.sort((a, b) => (b.doneAt || "").localeCompare(a.doneAt || "")).map(row).join("")}</ul>
                <button class="todo-clear" data-todo-clearold>${t("todo.clearOld")}</button>` : ""}
            </div>` : ""}
        </section>`;
    }

    // ---------- işlemler ----------
    function toggle(id) {
      const it = db.items.find((x) => x.id === id);
      if (!it) return false;
      if (isTodo && it.rep && !it.done) {
        // Tekrarlanan görev: bu sefer tamamlandı, bir sonraki güne geçer
        const base = it.due || todayKey();
        it.log = [...(it.log || []), base];
        it.due = nextDate(base, it.rep);
        (it.subs || []).forEach((s) => { s.done = false; });
      } else {
        it.done = !it.done;
        it.doneAt = it.done ? todayKey() : "";
      }
      save(); return true;
    }
    function remove(id) {
      const n = db.items.length;
      db.items = db.items.filter((x) => x.id !== id);
      if (db.items.length === n) return false;
      save(); return true;
    }

    root.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = e.target.elements.text;
      const text = input.value.trim();
      if (!text) return;
      db.items.push({ id: uid(), text, done: false, created: todayKey() });
      save();
      root.querySelector(".todo-add input").focus();
    });
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const ds = b.dataset;
      if ("todoClear" in ds) { db.items = db.items.filter((x) => !x.done); save(); }
      else if ("todoClearold" in ds) { const tk = todayKey(); db.items = db.items.filter((x) => !x.done || x.doneAt === tk); save(); }
      else if ("todoHide" in ds) { db.hideDone = !db.hideDone; save(); }
      else if ("todoOld" in ds) { showOld = !showOld; render(); }
      else if (ds.todoToggle) { if (ds.cal) window.AureaCal.toggle(ds.todoToggle); else toggle(ds.todoToggle); }
      else if (ds.sub) {
        const [iid, sid] = ds.sub.split("|"), it = db.items.find((x) => x.id === iid), s = it && (it.subs || []).find((x) => x.id === sid);
        if (s) { s.done = !s.done; save(); }
      }
      else if (ds.todoEdit) edit(ds.todoEdit);
      else if (ds.todoDel) remove(ds.todoDel);
    });

    // ---------- düzenleme penceresi ----------
    let editing = null, draftSubs = [], pendingNew = null;
    function newItem() { pendingNew = { id: uid(), text: "", done: false, created: todayKey() }; edit(pendingNew.id); }
    function subsHTML() {
      return draftSubs.map((s, n) => `<div class="todo-subrow"><input value="${esc(s.text)}" data-subtext="${n}" placeholder="${t("todo.subPh")}" />
        <button type="button" class="todo-del" data-subdel="${n}" aria-label="${t("delete")}">✕</button></div>`).join("");
    }
    function edit(id) {
      editing = db.items.find((x) => x.id === id) || (pendingNew && pendingNew.id === id ? pendingNew : null);
      if (!editing) return;
      const isNew = editing === pendingNew;
      const i = editing;
      if (isTodo) {
        draftSubs = (i.subs || []).map((s) => ({ ...s }));
        const r = i.rep;
        form.innerHTML = `
          <h3>${t(isNew ? "todo.newTitle" : "todo.editTitle")}</h3>
          <label><span>${t("todo.text")}</span><input name="text" required value="${esc(i.text)}" /></label>
          <div class="cal-row">
            <label><span>${t("todo.due")}</span><input name="due" type="date" value="${esc(i.due || "")}" /></label>
            <label><span>${t("todo.prio")}</span><select name="prio" class="cal-select">
              ${[0, 1, 2, 3].map((p) => `<option value="${p}" ${+(i.prio || 0) === p ? "selected" : ""}>${t("todo.prio." + (PRIO[p] || "none"))}</option>`).join("")}</select></label>
          </div>
          <label><span>${t("cal.repeat")}</span><select name="rep" class="cal-select">
            <option value="">${t("cal.rep.none")}</option>
            ${FREQS.map((f) => `<option value="${f}" ${r && (+r.every || 1) === 1 && r.freq === f ? "selected" : ""}>${t("cal.rep." + f)}</option>`).join("")}
            <option value="custom" ${r && (+r.every || 1) > 1 ? "selected" : ""}>${t("cal.rep.custom")}</option></select></label>
          <div class="cal-row cal-custom" ${r && (+r.every || 1) > 1 ? "" : "hidden"}>
            <label class="cal-every"><span>${t("cal.every")}</span><input name="every" type="number" min="1" max="999" value="${r ? Math.max(1, +r.every || 1) : 2}" /></label>
            <label><span>${t("cal.unit")}</span><select name="unit" class="cal-select">${FREQS.map((f) => `<option value="${f}" ${r && r.freq === f ? "selected" : ""}>${t("cal.unit." + f)}</option>`).join("")}</select></label>
          </div>
          <div class="cal-field"><span>${t("todo.subs")}</span><div class="todo-subedit">${subsHTML()}</div>
            <button type="button" class="btn-ghost cal-addfile" data-subadd>${t("todo.addSub")}</button></div>
          <label class="cal-check"><input name="onCal" type="checkbox" ${i.onCal ? "checked" : ""} /> <span>${t("todo.showOnCal")}</span></label>
          <p class="cal-hint">${t("todo.onCalHint")}</p>
          <div class="cal-actions">
            <button type="button" class="btn-danger" data-ldel ${isNew ? "hidden" : ""}>${t("delete")}</button><span></span>
            <button type="button" class="btn-ghost" data-lcancel>${t("cancel")}</button>
            <button type="submit" class="btn-primary">${t("save")}</button>
          </div>`;
      } else {
        form.innerHTML = `
          <h3>${t(isNew ? "shop.newTitle" : "shop.editTitle")}</h3>
          <label><span>${t("shop.name")}</span><input name="text" required value="${esc(i.text)}" /></label>
          <div class="cal-row">
            <label class="cal-every"><span>${t("shop.qty")}</span><input name="qty" type="number" min="0" step="any" value="${esc(i.qty ?? "")}" /></label>
            <label><span>${t("shop.unit")}</span><input name="unit" value="${esc(i.unit || "")}" placeholder="${t("shop.unitPh")}" /></label>
          </div>
          <label><span>${t("shop.cat")}</span><input name="cat" value="${esc(i.cat || "")}" placeholder="${t("shop.catPh")}" list="shop-cats" /></label>
          <label><span>${t("shop.store")}</span><input name="store" value="${esc(i.store || "")}" placeholder="${t("shop.storePh")}" list="shop-stores" /></label>
          <datalist id="shop-cats">${[...new Set(db.items.map((x) => x.cat).filter(Boolean))].map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
          <datalist id="shop-stores">${[...new Set(db.items.map((x) => x.store).filter(Boolean))].map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
          <div class="cal-actions">
            <button type="button" class="btn-danger" data-ldel ${isNew ? "hidden" : ""}>${t("delete")}</button><span></span>
            <button type="button" class="btn-ghost" data-lcancel>${t("cancel")}</button>
            <button type="submit" class="btn-primary">${t("save")}</button>
          </div>`;
      }
      form.dataset.kind = kind;
      dlg.showModal();
      form.elements.text.focus();
    }
    function onFormClick(e) {
      if (form.dataset.kind !== kind) return;
      const b = e.target.closest("button");
      if (!b) return;
      if ("lcancel" in b.dataset) dlg.close();
      else if ("ldel" in b.dataset) { if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = t("cal.confirmDelete"); return; } dlg.close(); remove(editing.id); }
      else if ("subadd" in b.dataset) { syncSubs(); draftSubs.push({ id: uid(), text: "", done: false }); form.querySelector(".todo-subedit").innerHTML = subsHTML(); form.querySelector(".todo-subedit input:last-of-type") && [...form.querySelectorAll("[data-subtext]")].pop().focus(); }
      else if (b.dataset.subdel) { syncSubs(); draftSubs.splice(+b.dataset.subdel, 1); form.querySelector(".todo-subedit").innerHTML = subsHTML(); }
    }
    function syncSubs() { form.querySelectorAll("[data-subtext]").forEach((el) => { draftSubs[+el.dataset.subtext].text = el.value; }); }
    form.addEventListener("click", onFormClick);
    form.addEventListener("change", (e) => {
      if (form.dataset.kind !== kind || e.target.name !== "rep") return;
      form.querySelector(".cal-custom").hidden = e.target.value !== "custom";
    });
    form.addEventListener("submit", (e) => {
      if (form.dataset.kind !== kind) return;
      e.preventDefault();
      const f = form.elements, i = editing;
      const text = f.text.value.trim();
      if (!text || !i) return;
      i.text = text;
      if (isTodo) {
        syncSubs();
        i.due = f.due.value;
        i.prio = +f.prio.value || 0;
        const rv = f.rep.value;
        i.rep = !rv ? null : { freq: rv === "custom" ? f.unit.value : rv, every: rv === "custom" ? Math.max(1, Math.min(999, +f.every.value || 1)) : 1 };
        if (i.rep && !i.due) i.due = todayKey();
        i.subs = draftSubs.filter((s) => s.text.trim()).map((s) => ({ ...s, text: s.text.trim() }));
        i.onCal = f.onCal.checked;
        if (i.onCal && !i.due) i.due = todayKey();
      } else {
        i.qty = f.qty.value === "" ? "" : +f.qty.value;
        i.unit = f.unit.value.trim();
        i.cat = f.cat.value.trim();
        i.store = f.store.value.trim();
      }
      if (i === pendingNew) { db.items.push(i); pendingNew = null; }
      dlg.close();
      save();
    });

    if (isTodo) window.addEventListener("aurea:tasks", render);
    window.addEventListener("aurea:lang", render);
    // Gün değişince görünüm yenilensin (bugün tamamlananlar / gecikenler)
    let lastDay = todayKey();
    const tick = () => { if (todayKey() !== lastDay) { lastDay = todayKey(); render(); } };
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
    setInterval(tick, 60 * 1000);
    render();

    const api = {
      // Sesli asistan için
      items() {
        const cal = isTodo && window.AureaCal ? window.AureaCal.tasksOn(todayKey()) : [];
        const tk = todayKey();
        return [...cal.map((e) => ({ id: e.id, text: e.title, done: !!e.done, fromCalendar: true })),
          ...db.items.filter((i) => !isTodo || !i.done || i.doneAt === tk).map((i) => ({ id: i.id, text: i.text, done: !!i.done }))];
      },
      add(texts) {
        const added = texts.map((x) => String(x).trim()).filter(Boolean).map((text) => ({ id: uid(), text, done: false, created: todayKey() }));
        db.items.push(...added); save();
        return added.map((i) => i.id);
      },
      setDone(id, done) {
        const it = db.items.find((x) => x.id === id);
        if (it) { if (!!it.done !== !!done || (it.rep && done)) toggle(id); return true; }
        const cal = isTodo && window.AureaCal ? window.AureaCal.tasksOn(todayKey()).find((e) => e.id === id) : null;
        if (cal) { if (!!cal.done !== !!done) window.AureaCal.toggle(id); return true; }
        return false;
      },
      remove,
      edit,
      newItem,
      toggle,
    };
    if (isTodo) {
      // Takvim: "Takvimde göster" işaretli görevler son tarihlerinde görünür (aynı kayıt, kopya yok)
      api.calTasks = (k) => db.items.filter((i) => i.onCal && i.due === k).map((i) => ({ id: "todo:" + i.id, title: i.text, date: k, time: "", end: "", done: !!i.done, prio: i.prio || 0, todo: true }));
    } else {
      // Tariften / plandan / diyet arşivinden gelen malzemeler: aynı isim + uyumlu birim birleşir, farklı birim ayrı satır olur
      api.addItems = (list, src = "") => {
        let added = 0, merged = 0;
        list.forEach((x) => {
          const text = String(x.text || x.name || "").trim();
          if (!text) return;
          const qty = x.qty === "" || x.qty == null || isNaN(+x.qty) ? "" : +x.qty;
          const unit = String(x.unit || "").trim();
          const same = db.items.find((i) => !i.done && normName(i.text) === normName(text) && (qty === "" ? i.qty === "" || i.qty == null : i.qty !== "" && i.qty != null));
          if (same && qty !== "") {
            const m = mergeQty(+same.qty, same.unit || "", qty, unit);
            if (m) { same.qty = Math.round(m.qty * 1000) / 1000; same.unit = m.unit; merged++; return; }
          } else if (same && qty === "" && unitKey(same.unit) === unitKey(unit)) { merged++; return; }
          db.items.push({ id: uid(), text, done: false, qty, unit, cat: x.cat || "", store: x.store || "", src, created: todayKey() });
          added++;
        });
        save();
        return { added, merged };
      };
      // Tarif / yemek planı / diyet arşivinden: maddeleri seçtir, miktar-birim-adı düzenlet, onaylanınca listeye ekle
      // groups: [{ label, lines: ["130 gr tavuk", …] }]
      api.pick = ({ title, sub = "", groups, src = "" }) => {
        const K = window.AureaKit;
        let n = 0;
        const sh = K.open(`
          <form class="kit-form d-libshop">
            <h3>${esc(title || t("d.libShopTitle"))}</h3>
            <p class="cal-hint">${sub ? esc(sub) + " — " : ""}${t("d.libShopHint")}</p>
            <div class="d-shoprows">${groups.filter((g) => g.lines.length).map((g) => `
              ${g.label ? `<h4 class="d-shopgroup">${esc(g.label)}</h4>` : ""}
              ${g.lines.map((line) => { const off = typeof line === "object" && line.off; const p = parseLine(typeof line === "object" ? line.text : line); n++; return `
              <div class="d-shoprow" data-row>
                <input type="checkbox" ${off ? "" : "checked"} aria-label="${t("d.libShopPick")}" />
                <input class="d-shopqty" type="number" step="any" min="0" value="${p.qty}" placeholder="–" aria-label="${t("shop.qty")}" />
                <input class="d-shopunit" value="${esc(p.unit)}" placeholder="${t("shop.unit")}" aria-label="${t("shop.unit")}" />
                <input class="d-shoptext" value="${esc(p.text)}" aria-label="${t("d.libShopItem")}" />
              </div>`; }).join("")}`).join("")}</div>
            ${n ? "" : `<p class="d-empty">${t("shop.pickNone")}</p>`}
            <div class="d-libform-actions">
              <span><button type="button" class="btn-ghost" data-all>${t("d.libShopAll")}</button>
              <button type="button" class="btn-ghost" data-none>${t("d.libShopNone")}</button></span>
              <span><button type="button" class="btn-ghost" data-close>${t("cancel")}</button>
              <button class="btn-primary" type="submit" ${n ? "" : "disabled"}>${t("d.libShopAdd")}</button></span>
            </div>
            <p class="cal-hint d-shopmsg" aria-live="polite"></p>
          </form>`);
        const f = sh.querySelector("form");
        const boxes = () => [...f.querySelectorAll("[data-row] input[type=checkbox]")];
        sh.querySelector("[data-all]").onclick = () => boxes().forEach((b) => (b.checked = true));
        sh.querySelector("[data-none]").onclick = () => boxes().forEach((b) => (b.checked = false));
        sh.querySelector("[data-close]").onclick = K.close;
        f.onsubmit = (ev) => {
          ev.preventDefault();
          const list = [...f.querySelectorAll("[data-row]")].filter((r) => r.querySelector("input[type=checkbox]").checked).map((r) => ({
            text: r.querySelector(".d-shoptext").value.trim(), qty: r.querySelector(".d-shopqty").value, unit: r.querySelector(".d-shopunit").value.trim(),
          })).filter((x) => x.text);
          const msg = sh.querySelector(".d-shopmsg");
          if (!list.length) { msg.textContent = t("d.libShopEmpty"); return; }
          const r = api.addItems(list, src);
          msg.textContent = t("d.libShopDone", { added: r.added, merged: r.merged });
          f.querySelector("button[type=submit]").disabled = true;
          setTimeout(() => { if (sh.open && f.isConnected) K.close(); }, 1400);
        };
        return sh;
      };
      api.parseLine = parseLine;
      api.unitKey = unitKey;
    }
    return api;
  }

  window.AureaLists = {
    todo: aureaList({ rootId: "todo-root", storeKey: "aurea.todo", prefix: "todo", kind: "todo" }),
    shop: aureaList({ rootId: "shop-root", storeKey: "aurea.shopping", prefix: "shop", kind: "shop" }),
  };
  if (window.renderCalendar) window.renderCalendar();
})();
