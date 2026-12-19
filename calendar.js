// ---------- Ana sayfa takvimi ----------
// Gün gün kayıtlar, renkli etiketler, tekrarlar (gün/hafta/ay/yıl/özel), Ay · Hafta · Gün görünümleri,
// sürükleyerek ya da "Taşı" ile taşıma, konum/adres/bağlantı/dosya ekleri.
(() => {
  const CKEY = "aurea.calendar";
  const VKEY = "aurea.calView";
  // key: hazır etiketlerin dile göre çevrilen adı (kullanıcı adını değiştirirse key kalkar)
  const DEFAULT_TAGS = [
    ["special", "#b3a49c"], ["appt", "#99a3b1"], ["bday", "#72251f"], ["sport", "#8090a8"],
    ["lesson", "#192b51"], ["work", "#2e1819"], ["tasks", "#bdb4b6"],
  ];
  const OLD_NAMES = { "Özel Günler": "special", "Özel Etkinlikler": "special", "Randevular": "appt", "Doğum Günleri": "bday",
    "Spor": "sport", "Ders": "lesson", "İş": "work", "Görevler": "tasks" };
  const NO_TAG_COLOR = "#8a7a7e";
  const FREQS = ["day", "week", "month", "year"];

  const root = document.getElementById("calendar-root");
  const pad = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const dayDiff = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
  const mondayOf = (k) => { const d = fromKey(k); return addDays(k, -((d.getDay() + 6) % 7)); };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toMin = (s) => { const [h, m] = String(s).split(":").map(Number); return h * 60 + (m || 0); };
  const fromMin = (n) => { n = Math.max(0, Math.min(23 * 60 + 59, n)); return `${pad(Math.floor(n / 60))}:${pad(n % 60)}`; };
  const safeURL = (u) => { const s = String(u || "").trim(); if (!s) return ""; return /^https?:\/\//i.test(s) ? s : "https://" + s; };

  let db = load();
  const today = new Date();
  let viewY = today.getFullYear();
  let viewM = today.getMonth();
  let selected = keyOf(today);
  let view = "month";
  try { const v = localStorage.getItem(VKEY); if (["month", "week", "day"].includes(v)) view = v; } catch {}
  const hiddenTags = new Set(); // legend'da kapatılan etiketler

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(CKEY));
      if (d && Array.isArray(d.tags) && Array.isArray(d.events)) {
        d.tags.forEach((tg) => { if (!tg.key && !tg.custom && OLD_NAMES[tg.name]) tg.key = OLD_NAMES[tg.name]; });
        return d;
      }
    } catch {}
    return { tags: DEFAULT_TAGS.map(([key, color]) => ({ id: uid(), key, name: "", color })), events: [] };
  }
  function save() {
    try { localStorage.setItem(CKEY, JSON.stringify(db)); } catch {}
  }

  // Renk koyuysa beyaz, açıksa koyu yazı (okunabilirlik için)
  function textOn(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return 1.05 / (L + 0.05) >= (L + 0.05) / 0.066 ? "#fff" : "#2a1f22";
  }
  const timeRange = (e) => (e.time ? (e.end ? `${e.time}–${e.end}` : e.time) : "");
  const tagOf = (id) => db.tags.find((tg) => tg.id === id);
  const tagName = (tg) => (tg.key ? t("tag." + tg.key) : tg.name);
  const HEX = /^#[0-9a-f]{6}$/i;
  const colorOf = (e) => (tagOf(e.tagId) || { color: NO_TAG_COLOR }).color;
  // "Görevler" etiketli kayıtlar: takvimde içi boş daire + işaretlenebilir, o gün To Do listesine düşer
  const isTask = (e) => { if (e.todo) return true; const tg = tagOf(e.tagId); return !!tg && tg.key === "tasks"; };
  // Yapılacaklar'da "Takvimde göster" işaretli görevler (kayıt Yapılacaklar'da durur, burada yalnızca gösterilir)
  const taskTag = () => (db.tags.find((tg) => tg.key === "tasks") || {}).id || null;
  const todoOn = (k) => (window.AureaLists && AureaLists.todo && AureaLists.todo.calTasks ? AureaLists.todo.calTasks(k).map((e) => ({ ...e, tagId: taskTag() })) : []);

  // ---------- tekrar ----------
  // Eski kayıtlardaki "yearly: true" her yıl tekrar olarak okunur; kayıt değiştirilmez.
  const repOf = (e) => (e.rep && FREQS.includes(e.rep.freq) ? e.rep : e.yearly ? { freq: "year", every: 1 } : null);
  function occurs(e, k) {
    if ((e.ex || []).includes(k)) return false;
    if (e.date === k) return true;
    const r = repOf(e);
    if (!r || k < e.date || (r.until && k > r.until)) return false;
    const n = Math.max(1, +r.every || 1), a = fromKey(e.date), b = fromKey(k);
    if (r.freq === "day") return dayDiff(e.date, k) % n === 0;
    if (r.freq === "week") return dayDiff(e.date, k) % (7 * n) === 0;
    if (r.freq === "month") return a.getDate() === b.getDate() && ((b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()) % n === 0;
    return a.getMonth() === b.getMonth() && a.getDate() === b.getDate() && (b.getFullYear() - a.getFullYear()) % n === 0;
  }
  function repText(r) {
    if (!r) return "";
    const n = Math.max(1, +r.every || 1);
    return n === 1 ? t("cal.rep." + r.freq) : t("cal.everyN", { n, unit: t("cal.unit." + r.freq) });
  }
  // Tekrarlanan görevlerde her günün işareti ayrı tutulur
  const isDone = (e, k) => (e.todo ? !!e.done : repOf(e) ? (e.doneOn || []).includes(k) : !!e.done);
  function toggleTask(id, k = keyOf(new Date())) {
    if (String(id).startsWith("todo:")) { AureaLists.todo.toggle(id.slice(5)); return; }
    const ev = db.events.find((x) => x.id === id);
    if (!ev) return;
    if (repOf(ev)) {
      const s = new Set(ev.doneOn || []);
      s.has(k) ? s.delete(k) : s.add(k);
      ev.doneOn = [...s];
    } else ev.done = !ev.done;
    save(); render();
  }

  function eventsOn(k, includeHidden = false) {
    return [...db.events.filter((e) => occurs(e, k)), ...todoOn(k)]
      .filter((e) => includeHidden || !hiddenTags.has(tagOf(e.tagId) ? e.tagId : "none"))
      .sort((a, b) => (a.time || "99").localeCompare(b.time || "99") || a.title.localeCompare(b.title, "tr"));
  }

  // ---------- Yaklaşanlar: önümüzdeki 7 günün ★ işaretli kayıtları ----------
  function upcoming(todayKey) {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const k = addDays(todayKey, i);
      eventsOn(k, true).filter((e) => e.star && !(isTask(e) && isDone(e, k))).forEach((e) => out.push({ e, k, i }));
    }
    return out;
  }
  function upcomingCard(todayKey) {
    const list = upcoming(todayKey), loc = I18N.locale();
    const when = (i, k) => i === 0 ? t("cal.today") : i === 1 ? t("cal.tomorrow") : (([c, ...r]) => c.toLocaleUpperCase(loc) + r.join(""))(fromKey(k).toLocaleDateString(loc, { weekday: "long" }));
    return `
        <section class="cal-card cal-upcoming">
          <div class="cal-uphead"><h3>${t("cal.upcoming")}</h3><small>${t("cal.upcomingSub")}</small></div>
          ${list.length ? `<div class="cal-uplist">${list.map(({ e, k, i }) => `
            <button class="cal-upitem ${i === 0 ? "now" : ""}" data-cal-day="${k}" style="--c:${colorOf(e)}">
              <span class="cal-update"><b>${fromKey(k).getDate()}</b><small>${t("months")[fromKey(k).getMonth()].slice(0, 3)}</small></span>
              <span class="cal-uptext"><b>${esc(e.title)}</b><small>${esc(when(i, k))}${e.time ? ` · ${esc(timeRange(e))}` : ""}${i > 1 ? ` · ${t("cal.inDays", { n: i })}` : ""}</small></span>
            </button>`).join("")}</div>` : `<p class="cal-empty">${t("cal.upcomingEmpty")}</p>`}
        </section>`;
  }

  // ---------- görünümler ----------
  // Takvimdeki küçük kayıt: sürüklenebilir (data-drag="id|gün")
  function chip(e, k, withTime = true) {
    const c = colorOf(e), drag = e.todo ? "" : `draggable="true" data-drag="${e.id}|${k}"`;
    if (isTask(e)) return `<span class="cal-ev cal-task ${isDone(e, k) ? "done" : ""}" ${drag}><i class="cal-dot" style="--c:${c}" data-cal-toggle="${e.id}" data-k="${k}" role="checkbox" aria-checked="${isDone(e, k)}"></i><span>${esc(e.title)}</span></span>`;
    return `<span class="cal-ev" ${drag} style="background:${c};color:${textOn(c)}">${withTime && e.time ? `<b>${e.time}</b> ` : ""}${esc(e.title)}${repOf(e) ? ` <small class="cal-rep" aria-hidden="true">↻</small>` : ""}</span>`;
  }

  function monthBody(todayKey) {
    const first = new Date(viewY, viewM, 1);
    const offset = (first.getDay() + 6) % 7;
    const n = new Date(viewY, viewM + 1, 0).getDate();
    const total = Math.ceil((offset + n) / 7) * 7;
    let cells = "";
    for (let i = 0; i < total; i++) {
      const d = i - offset + 1;
      if (d < 1 || d > n) { cells += `<div class="cal-cell cal-blank"></div>`; continue; }
      const k = `${viewY}-${pad(viewM + 1)}-${pad(d)}`;
      const evs = eventsOn(k);
      cells += `
        <div class="cal-cell ${k === todayKey ? "today" : ""} ${k === selected ? "sel" : ""}" data-cal-day="${k}" data-drop="${k}" role="button" tabindex="0">
          <span class="cal-num">${d}</span>
          <span class="cal-evs">
            ${evs.slice(0, 3).map((e) => chip(e, k)).join("")}
            ${evs.length > 3 ? `<span class="cal-more">+${evs.length - 3}</span>` : ""}
          </span>
        </div>`;
    }
    return `<div class="cal-grid">${t("cal.weekdays").map((w) => `<div class="cal-wd">${w}</div>`).join("")}${cells}</div>`;
  }

  function weekBody(todayKey) {
    const mon = mondayOf(selected), wd = t("cal.weekdays");
    return `<div class="cal-week">${wd.map((w, i) => {
      const k = addDays(mon, i), evs = eventsOn(k);
      return `
        <div class="cal-wcol ${k === todayKey ? "today" : ""} ${k === selected ? "sel" : ""}" data-drop="${k}">
          <button class="cal-whead" data-cal-day="${k}"><small>${w}</small><b>${fromKey(k).getDate()}</b></button>
          <div class="cal-wlist">
            ${evs.map((e) => `<button class="cal-wev ${isTask(e) && isDone(e, k) ? "done" : ""}" ${e.todo ? "" : `draggable="true" data-drag="${e.id}|${k}"`} data-cal-open="${e.id}" data-occ="${k}" style="--c:${colorOf(e)}">
              ${e.time ? `<small>${esc(timeRange(e))}</small>` : ""}<b>${e.star ? "★ " : ""}${esc(e.title)}</b></button>`).join("")}
            <button class="cal-wadd" data-cal-add="${k}" aria-label="${t("cal.add")}">＋</button>
          </div>
        </div>`;
    }).join("")}</div>`;
  }

  function dayBody() {
    const evs = eventsOn(selected), allDay = evs.filter((e) => !e.time);
    const hours = Array.from({ length: 24 }, (_, h) => h);
    const ev = (e) => `<button class="cal-dev" ${e.todo ? "" : `draggable="true" data-drag="${e.id}|${selected}"`} data-cal-open="${e.id}" data-occ="${selected}" style="--c:${colorOf(e)}">
      <b>${e.star ? "★ " : ""}${esc(e.title)}</b>${e.time ? `<small>${esc(timeRange(e))}${e.loc ? " · " + esc(e.loc) : ""}</small>` : ""}</button>`;
    return `
      <div class="cal-dayview">
        <div class="cal-hour cal-allday" data-drop="${selected}" data-hour="">
          <span>${t("cal.allDay")}</span><div>${allDay.map(ev).join("")}</div>
        </div>
        <div class="cal-hours">
          ${hours.map((h) => `<div class="cal-hour" data-drop="${selected}" data-hour="${h}">
            <span>${pad(h)}:00</span><div>${evs.filter((e) => e.time && +e.time.slice(0, 2) === h).map(ev).join("")}</div></div>`).join("")}
        </div>
      </div>`;
  }

  function headTitle() {
    const loc = I18N.locale();
    if (view === "month") return `${t("months")[viewM]} ${viewY}`;
    if (view === "day") return fromKey(selected).toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" });
    const a = fromKey(mondayOf(selected)), b = fromKey(addDays(mondayOf(selected), 6));
    return a.getMonth() === b.getMonth()
      ? `${a.getDate()} – ${b.getDate()} ${t("months")[b.getMonth()]} ${b.getFullYear()}`
      : `${a.getDate()} ${t("months")[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${t("months")[b.getMonth()].slice(0, 3)} ${b.getFullYear()}`;
  }

  // Gün panelindeki kayıt: konum, adres (harita), bağlantı, dosyalar, Taşı
  function itemHTML(e, k) {
    const task = isTask(e), meta = [timeRange(e), repText(repOf(e)) && "↻ " + repText(repOf(e))].filter(Boolean).join(" · ");
    const url = safeURL(e.url);
    return `
      <div class="cal-item ${task ? "is-task" : ""} ${task && isDone(e, k) ? "done" : ""}" data-cal-open="${e.id}" data-occ="${k}" role="button" tabindex="0">
        ${task ? `<i class="cal-dot" style="--c:${colorOf(e)}" data-cal-toggle="${e.id}" data-k="${k}" role="checkbox" aria-checked="${isDone(e, k)}"></i>` : `<i style="background:${colorOf(e)}"></i>`}
        <span>
          <b>${e.star ? `<span class="cal-star" aria-label="${t("cal.starAria")}">★</span> ` : ""}${esc(e.title)}</b>
          ${meta ? `<small>${esc(meta)}</small>` : ""}
          ${e.loc ? `<small class="cal-loc">📍 ${esc(e.loc)}</small>` : ""}
          ${e.addr ? `<a class="cal-link" href="https://maps.apple.com/?q=${encodeURIComponent(e.addr)}" target="_blank" rel="noopener">🗺 ${esc(e.addr)}</a>` : ""}
          ${url ? `<a class="cal-link" href="${esc(url)}" target="_blank" rel="noopener">🔗 ${esc(e.url.replace(/^https?:\/\//, ""))}</a>` : ""}
          ${(e.files || []).map((f) => `<button type="button" class="cal-filebtn" data-cal-file="${e.id}|${f.id}">📎 ${esc(f.name)}</button>`).join("")}
          ${e.note ? `<em>${esc(e.note)}</em>` : ""}
        </span>
        ${e.todo ? `<span class="todo-badge" title="${t("todo.onCal")}">☑</span>` : `<button type="button" class="cal-movebtn" data-cal-move="${e.id}|${k}">${t("cal.move")}</button>`}
      </div>`;
  }

  // ---------- render ----------
  function render() {
    const loc = I18N.locale();
    const todayKey = keyOf(new Date());
    const selDate = fromKey(selected);
    const dayEvents = eventsOn(selected, true);
    const body = view === "week" ? weekBody(todayKey) : view === "day" ? dayBody() : monthBody(todayKey);

    root.innerHTML = `
      <div class="cal-wrap">
        <section class="cal-card cal-main">
          <div class="cal-head">
            <button class="cal-arrow" data-cal-nav="-1" aria-label="${t("cal.prev")}">‹</button>
            <h3>${headTitle()}</h3>
            <button class="cal-arrow" data-cal-nav="1" aria-label="${t("cal.next")}">›</button>
          </div>
          <div class="cal-tools">
            <div class="cal-seg" role="tablist">${["month", "week", "day"].map((v) =>
              `<button role="tab" aria-selected="${v === view}" class="${v === view ? "on" : ""}" data-cal-view="${v}">${t("cal.view." + v)}</button>`).join("")}</div>
            <button class="btn-ghost cal-todaybtn" data-cal-today>${t("cal.backToday")}</button>
          </div>
          ${body}
          <div class="cal-legend">
            ${db.tags.map((tg) => `
              <button class="cal-tag ${hiddenTags.has(tg.id) ? "off" : ""}" data-cal-filter="${tg.id}" aria-pressed="${!hiddenTags.has(tg.id)}">
                <i style="background:${tg.color}"></i>${esc(tagName(tg))}
              </button>`).join("")}
            <button class="cal-tag cal-tag-edit" data-cal-edit-tags>${t("cal.editTags")}</button>
          </div>
        </section>

        <div class="cal-side">
        <section class="cal-card cal-day">
          <div class="cal-dayhead">
            <div>
              <small>${selDate.toLocaleDateString(loc, { weekday: "long" })}${selected === todayKey ? ` · ${t("cal.today")}` : ""}</small>
              <h3>${selDate.toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" })}</h3>
            </div>
            <button class="btn-primary" data-cal-add>${t("cal.add")}</button>
          </div>
          <div class="cal-list">
            ${dayEvents.length ? dayEvents.map((e) => itemHTML(e, selected)).join("") : `<p class="cal-empty">${t("cal.empty")}</p>`}
          </div>
        </section>
        ${upcomingCard(todayKey)}
        </div>
      </div>`;
    if (view === "day") {
      const box = root.querySelector(".cal-hours"), first = dayEvents.find((e) => e.time);
      const h = first ? Math.max(0, +first.time.slice(0, 2) - 1) : 7;
      const row = box && box.children[h];
      if (row) box.scrollTop = row.offsetTop - box.offsetTop;
    }
  }

  function select(k) {
    selected = k;
    const d = fromKey(k); viewY = d.getFullYear(); viewM = d.getMonth();
  }
  function nav(dir) {
    if (view === "month") {
      viewM += dir;
      if (viewM < 0) { viewM = 11; viewY--; }
      if (viewM > 11) { viewM = 0; viewY++; }
    } else select(addDays(selected, view === "week" ? 7 * dir : dir));
  }
  const findEv = (id) => db.events.find((x) => x.id === id);

  root.addEventListener("click", (e) => {
    const tog = e.target.closest("[data-cal-toggle]");
    if (tog) { e.stopPropagation(); toggleTask(tog.dataset.calToggle, tog.dataset.k); return; }
    if (e.target.closest("a")) return; // bağlantılar kendi işini yapar
    const fileBtn = e.target.closest("[data-cal-file]");
    if (fileBtn) { const [eid, fid] = fileBtn.dataset.calFile.split("|"); openFile(findEv(eid), fid); return; }
    const mv = e.target.closest("[data-cal-move]");
    if (mv) { const [id, k] = mv.dataset.calMove.split("|"); openMove(findEv(id), k); return; }
    const el = e.target.closest("[data-cal-nav],[data-cal-today],[data-cal-view],[data-cal-filter],[data-cal-edit-tags],[data-cal-add],[data-cal-open],[data-cal-day]");
    if (!el) return;
    const ds = el.dataset;
    if (ds.calNav) { nav(+ds.calNav); render(); }
    else if ("calToday" in ds) { select(keyOf(new Date())); render(); }
    else if (ds.calView) { view = ds.calView; try { localStorage.setItem(VKEY, view); } catch {} if (view === "month") select(selected); render(); }
    else if (ds.calFilter) { hiddenTags.has(ds.calFilter) ? hiddenTags.delete(ds.calFilter) : hiddenTags.add(ds.calFilter); render(); }
    else if ("calEditTags" in ds) openTagEditor();
    else if ("calAdd" in ds) { if (ds.calAdd) select(ds.calAdd); openEvent(null); }
    else if (ds.calOpen && ds.calOpen.startsWith("todo:")) AureaLists.todo.edit(ds.calOpen.slice(5));
    else if (ds.calOpen) openEvent(findEv(ds.calOpen), ds.occ);
    else if (ds.calDay) {
      select(ds.calDay); render();
      if (window.innerWidth < 900) root.querySelector(".cal-day").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest(".cal-cell[data-cal-day], .cal-item[data-cal-open]");
    if (el && e.target === el) { e.preventDefault(); el.click(); }
  });

  // ---------- sürükle-bırak ----------
  root.addEventListener("dragstart", (e) => {
    const el = e.target.closest && e.target.closest("[data-drag]");
    if (!el) return;
    e.dataTransfer.setData("text/plain", el.dataset.drag);
    e.dataTransfer.effectAllowed = "move";
    el.classList.add("dragging");
  });
  root.addEventListener("dragend", () => root.querySelectorAll(".dragging, .drop-over").forEach((x) => x.classList.remove("dragging", "drop-over")));
  root.addEventListener("dragover", (e) => {
    const tgt = e.target.closest && e.target.closest("[data-drop]");
    if (!tgt) return;
    e.preventDefault();
    root.querySelectorAll(".drop-over").forEach((x) => x !== tgt && x.classList.remove("drop-over"));
    tgt.classList.add("drop-over");
  });
  root.addEventListener("drop", (e) => {
    const tgt = e.target.closest && e.target.closest("[data-drop]");
    if (!tgt) return;
    e.preventDefault();
    const [id, from] = (e.dataTransfer.getData("text/plain") || "").split("|");
    const ev = findEv(id);
    if (!ev) return;
    const hour = tgt.dataset.hour;
    if (hour === undefined) moveEvent(ev, from, tgt.dataset.drop);
    else if (hour === "") moveEvent(ev, from, tgt.dataset.drop, "", "");
    else {
      const nt = `${pad(+hour)}:${ev.time ? ev.time.slice(3) : "00"}`;
      moveEvent(ev, from, tgt.dataset.drop, nt);
    }
  });

  // ---------- tekrarlanan kayıt: "yalnızca bu" mu "tüm seri" mi ----------
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="cal-scope" class="sheet cal-scope">
      <div class="cal-form">
        <h3 data-i18n="cal.scopeTitle">${t("cal.scopeTitle")}</h3>
        <p class="cal-hint" id="cal-scope-q"></p>
        <button type="button" class="btn-primary" data-scope="one" data-i18n="cal.scopeOne">${t("cal.scopeOne")}</button>
        <button type="button" class="btn-ghost" data-scope="all" data-i18n="cal.scopeAll">${t("cal.scopeAll")}</button>
        <button type="button" class="btn-ghost cal-scope-cancel" data-scope="" data-i18n="cancel">${t("cancel")}</button>
      </div>
    </dialog>`);
  const scopeDlg = document.getElementById("cal-scope");
  let scopeResolve = null;
  function askScope(kind) {
    document.getElementById("cal-scope-q").textContent = t(kind === "del" ? "cal.scopeDel" : kind === "move" ? "cal.scopeMove" : "cal.scopeEdit");
    scopeDlg.showModal();
    return new Promise((res) => { scopeResolve = res; });
  }
  scopeDlg.addEventListener("click", (e) => {
    const b = e.target.closest("[data-scope]");
    if (!b && e.target !== scopeDlg) return;
    const v = b ? b.dataset.scope || null : null;
    scopeDlg.close();
    if (scopeResolve) { scopeResolve(v); scopeResolve = null; }
  });
  scopeDlg.addEventListener("cancel", () => { if (scopeResolve) { scopeResolve(null); scopeResolve = null; } });

  // Tek bir tekrarı seriden ayırır: seride o gün atlanır, yerine bağımsız bir kayıt gelir
  function detach(ev, k, patch) {
    ev.ex = [...new Set([...(ev.ex || []), k])];
    const one = { ...ev, ...patch, id: uid(), rep: null, yearly: false, ex: [], doneOn: [], done: isDone(ev, k), of: ev.id };
    if (!("date" in patch)) one.date = k;
    db.events.push(one);
    return one;
  }

  // Taşıma: tarih (ve isteğe bağlı saat) değişir, diğer bilgiler aynen kalır
  async function moveEvent(ev, from, toDate, toTime, toEnd) {
    if (!ev || !toDate) return;
    from = from || ev.date;
    const patch = { date: toDate };
    if (toTime !== undefined) {
      patch.time = toTime;
      if (toEnd !== undefined) patch.end = toTime ? toEnd : "";
      else patch.end = toTime && ev.time && ev.end ? fromMin(toMin(toTime) + toMin(ev.end) - toMin(ev.time)) : "";
      if (patch.end && patch.end <= patch.time) patch.end = "";
    }
    if (toDate === from && (toTime === undefined || (toTime === ev.time && (patch.end ?? ev.end) === ev.end))) return;
    if (repOf(ev)) {
      const scope = await askScope("move");
      if (!scope) return;
      if (scope === "one") detach(ev, from, patch);
      else { Object.assign(ev, patch, { date: addDays(ev.date, dayDiff(from, toDate)) }); }
    } else Object.assign(ev, patch);
    save(); select(toDate); render();
  }

  // ---------- Taşı penceresi (sürüklemeden taşımak için) ----------
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="cal-move" class="sheet">
      <form class="cal-form" id="cal-move-form">
        <h3 data-i18n="cal.moveTitle">${t("cal.moveTitle")}</h3>
        <p class="cal-hint" id="cal-move-name"></p>
        <label><span data-i18n="cal.date">${t("cal.date")}</span><input name="date" type="date" required /></label>
        <div class="cal-row">
          <label><span data-i18n="cal.time">${t("cal.time")}</span><input name="time" type="time" /></label>
          <label><span data-i18n="cal.endTime">${t("cal.endTime")}</span><input name="end" type="time" /></label>
        </div>
        <div class="cal-actions">
          <span></span><span></span>
          <button type="button" class="btn-ghost" data-cal-cancel data-i18n="cancel">${t("cancel")}</button>
          <button type="submit" class="btn-primary" data-i18n="cal.move">${t("cal.move")}</button>
        </div>
      </form>
    </dialog>`);
  const moveDlg = document.getElementById("cal-move");
  const moveForm = document.getElementById("cal-move-form");
  let moving = null;
  function openMove(ev, k) {
    if (!ev) return;
    moving = { ev, k };
    document.getElementById("cal-move-name").textContent = ev.title;
    moveForm.elements.date.value = k;
    moveForm.elements.time.value = ev.time || "";
    moveForm.elements.end.value = ev.end || "";
    moveDlg.showModal();
  }
  moveDlg.querySelector("[data-cal-cancel]").onclick = () => moveDlg.close();
  moveForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = moveForm.elements;
    if (f.time.value && f.end.value && f.end.value <= f.time.value) { f.end.setCustomValidity(t("cal.endBeforeStart")); f.end.reportValidity(); return; }
    f.end.setCustomValidity("");
    moveDlg.close();
    moveEvent(moving.ev, moving.k, f.date.value, f.time.value, f.time.value ? f.end.value : "");
  });
  moveForm.elements.end.addEventListener("input", () => moveForm.elements.end.setCustomValidity(""));
  // Başlangıç saati değişince süre korunur (bitiş de aynı kadar kayar)
  moveForm.elements.time.addEventListener("change", () => {
    const f = moveForm.elements, ev = moving && moving.ev;
    if (ev && ev.time && ev.end && f.time.value) f.end.value = fromMin(toMin(f.time.value) + toMin(ev.end) - toMin(ev.time));
  });

  // ---------- dosya ekleri (IndexedDB "files", anahtar "calfile:<id>") ----------
  async function openFile(ev, fid) {
    const f = ev && (ev.files || []).find((x) => x.id === fid);
    if (!f || !window.AureaDB) return;
    const blob = await AureaDB.get("files", "calfile:" + fid);
    if (!blob) { alert(t("cal.fileMissing")); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.target = "_blank"; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
  }
  // Başka kayıt (ör. seriden ayrılan tek gün) aynı dosyayı kullanmıyorsa siler
  function dropFiles(ids) {
    ids.forEach((fid) => {
      if (!db.events.some((e) => (e.files || []).some((x) => x.id === fid)) && window.AureaDB) AureaDB.del("files", "calfile:" + fid);
    });
  }

  // ---------- event dialog ----------
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="cal-event" class="sheet">
      <form class="cal-form" id="cal-event-form">
        <h3 id="cal-event-title"></h3>
        <label><span data-i18n="cal.eventTitle">${t("cal.eventTitle")}</span><input name="title" required data-i18n-ph="cal.eventTitlePh" placeholder="${t("cal.eventTitlePh")}" /></label>
        <label><span data-i18n="cal.date">${t("cal.date")}</span><input name="date" type="date" required /></label>
        <div class="cal-row">
          <label><span data-i18n="cal.time">${t("cal.time")}</span><input name="time" type="time" /></label>
          <label><span data-i18n="cal.endTime">${t("cal.endTime")}</span><input name="end" type="time" /></label>
        </div>
        <div class="cal-field">
          <span data-i18n="cal.tag">${t("cal.tag")}</span>
          <div class="cal-tagpick" id="cal-tagpick"></div>
        </div>
        <label><span data-i18n="cal.repeat">${t("cal.repeat")}</span>
          <select name="rep" class="cal-select">
            <option value="" data-i18n="cal.rep.none">${t("cal.rep.none")}</option>
            ${FREQS.map((f) => `<option value="${f}" data-i18n="cal.rep.${f}">${t("cal.rep." + f)}</option>`).join("")}
            <option value="custom" data-i18n="cal.rep.custom">${t("cal.rep.custom")}</option>
          </select>
        </label>
        <div class="cal-row cal-custom" hidden>
          <label class="cal-every"><span data-i18n="cal.every">${t("cal.every")}</span><input name="every" type="number" min="1" max="999" value="2" /></label>
          <label><span data-i18n="cal.unit">${t("cal.unit")}</span>
            <select name="unit" class="cal-select">${FREQS.map((f) => `<option value="${f}" data-i18n="cal.unit.${f}">${t("cal.unit." + f)}</option>`).join("")}</select></label>
        </div>
        <label class="cal-until" hidden><span data-i18n="cal.until">${t("cal.until")}</span><input name="until" type="date" /></label>
        <label><span data-i18n="cal.note">${t("cal.note")}</span><textarea name="note" rows="2"></textarea></label>
        <details class="cal-more-box">
          <summary data-i18n="cal.more">${t("cal.more")}</summary>
          <div class="cal-more-in">
            <label><span data-i18n="cal.loc">${t("cal.loc")}</span><input name="loc" data-i18n-ph="cal.locPh" placeholder="${t("cal.locPh")}" /></label>
            <label><span data-i18n="cal.addr">${t("cal.addr")}</span><input name="addr" data-i18n-ph="cal.addrPh" placeholder="${t("cal.addrPh")}" /></label>
            <label><span data-i18n="cal.url">${t("cal.url")}</span><input name="url" type="text" inputmode="url" placeholder="https://…" /></label>
            <div class="cal-field"><span data-i18n="cal.files">${t("cal.files")}</span>
              <div class="cal-files" id="cal-files"></div>
              <label class="btn-ghost cal-addfile"><span data-i18n="cal.addFile">${t("cal.addFile")}</span><input type="file" id="cal-file-in" multiple hidden /></label>
            </div>
          </div>
        </details>
        <label class="cal-check cal-starchk"><input name="star" type="checkbox" /> <span class="cal-starbox" aria-hidden="true">★</span> <span data-i18n="cal.star">${t("cal.star")}</span></label>
        <div class="cal-actions">
          <button type="button" class="btn-danger" id="cal-event-delete">${t("delete")}</button>
          <span></span>
          <button type="button" class="btn-ghost" data-cal-cancel data-i18n="cancel">${t("cancel")}</button>
          <button type="submit" class="btn-primary" data-i18n="save">${t("save")}</button>
        </div>
      </form>
    </dialog>`);
  const evDlg = document.getElementById("cal-event");
  const evForm = document.getElementById("cal-event-form");
  const delBtn = document.getElementById("cal-event-delete");
  const filesBox = document.getElementById("cal-files");
  let editing = null, editOcc = null;
  let pickedTag = null;
  let draftFiles = []; // { id, name, type, size, blob? }

  function renderTagPick() {
    const opts = [{ id: null, name: t("cal.noTag"), color: NO_TAG_COLOR }, ...db.tags];
    document.getElementById("cal-tagpick").innerHTML = opts.map((tg) => `
      <button type="button" class="cal-pick ${pickedTag === tg.id ? "on" : ""}" data-pick="${tg.id ?? ""}"
        style="--c:${tg.color};--tc:${textOn(tg.color)}"><i></i>${esc(tg.id ? tagName(tg) : tg.name)}</button>`).join("");
  }
  document.getElementById("cal-tagpick").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pick]");
    if (!b) return;
    pickedTag = b.dataset.pick || null;
    renderTagPick();
  });
  function renderFiles() {
    filesBox.innerHTML = draftFiles.length ? draftFiles.map((f) => `
      <span class="cal-filechip">📎 ${esc(f.name)}<button type="button" data-rmfile="${f.id}" aria-label="${t("delete")}">✕</button></span>`).join("")
      : `<small class="cal-hint">${t("cal.noFiles")}</small>`;
  }
  filesBox.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rmfile]");
    if (b) { draftFiles = draftFiles.filter((f) => f.id !== b.dataset.rmfile); renderFiles(); }
  });
  document.getElementById("cal-file-in").addEventListener("change", (e) => {
    [...e.target.files].forEach((f) => draftFiles.push({ id: uid(), name: f.name, type: f.type, size: f.size, blob: f }));
    e.target.value = "";
    renderFiles();
  });
  function syncRepUI() {
    const v = evForm.elements.rep.value;
    evForm.querySelector(".cal-custom").hidden = v !== "custom";
    evForm.querySelector(".cal-until").hidden = !v;
  }
  evForm.elements.rep.addEventListener("change", syncRepUI);

  function openEvent(ev, occ) {
    editing = ev;
    editOcc = ev ? occ || ev.date : null;
    evForm.reset();
    document.getElementById("cal-event-title").textContent = t(ev ? "cal.editEvent" : "cal.newEvent");
    const f = evForm.elements;
    f.title.value = ev ? ev.title : "";
    f.date.value = ev ? editOcc : selected;
    f.time.value = ev ? ev.time || "" : "";
    f.end.value = ev ? ev.end || "" : "";
    f.end.setCustomValidity("");
    f.note.value = ev ? ev.note || "" : "";
    f.star.checked = ev ? !!ev.star : false;
    f.loc.value = ev ? ev.loc || "" : "";
    f.addr.value = ev ? ev.addr || "" : "";
    f.url.value = ev ? ev.url || "" : "";
    const r = ev && repOf(ev);
    f.rep.value = !r ? "" : (+r.every || 1) === 1 ? r.freq : "custom";
    f.every.value = r ? Math.max(1, +r.every || 1) : 2;
    f.unit.value = r ? r.freq : "week";
    f.until.value = r && r.until ? r.until : "";
    syncRepUI();
    draftFiles = ev ? (ev.files || []).map((x) => ({ ...x })) : [];
    renderFiles();
    evForm.querySelector(".cal-more-box").open = !!(ev && (ev.loc || ev.addr || ev.url || (ev.files || []).length));
    pickedTag = ev ? (tagOf(ev.tagId) ? ev.tagId : null) : null;
    delBtn.hidden = !ev;
    delBtn.textContent = t("delete");
    delete delBtn.dataset.confirm;
    renderTagPick();
    evDlg.showModal();
  }
  evDlg.querySelector("[data-cal-cancel]").onclick = () => evDlg.close();
  delBtn.onclick = async () => {
    if (repOf(editing)) {
      const scope = await askScope("del");
      if (!scope) return;
      if (scope === "one") editing.ex = [...new Set([...(editing.ex || []), editOcc])];
      else { db.events = db.events.filter((x) => x.id !== editing.id); dropFiles((editing.files || []).map((x) => x.id)); }
      save(); evDlg.close(); render(); return;
    }
    if (!delBtn.dataset.confirm) { delBtn.dataset.confirm = "1"; delBtn.textContent = t("cal.confirmDelete"); return; }
    db.events = db.events.filter((x) => x.id !== editing.id);
    dropFiles((editing.files || []).map((x) => x.id));
    save(); evDlg.close(); render();
  };
  // Bitiş saati başlangıçtan önce olamaz.
  const checkEnd = () => {
    const f = evForm.elements;
    f.end.setCustomValidity(f.time.value && f.end.value && f.end.value <= f.time.value ? t("cal.endBeforeStart") : "");
  };
  evForm.elements.time.addEventListener("input", checkEnd);
  evForm.elements.end.addEventListener("input", checkEnd);

  evForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = evForm.elements;
    const repV = f.rep.value;
    const rep = !repV ? null : { freq: repV === "custom" ? f.unit.value : repV, every: repV === "custom" ? Math.max(1, Math.min(999, +f.every.value || 1)) : 1, ...(f.until.value ? { until: f.until.value } : {}) };
    const data = {
      title: f.title.value.trim(),
      date: f.date.value,
      time: f.time.value,
      end: f.time.value ? f.end.value : "",
      note: f.note.value.trim(),
      tagId: pickedTag,
      rep,
      yearly: !!rep && rep.freq === "year" && rep.every === 1 && !rep.until,
      star: f.star.checked,
      loc: f.loc.value.trim(),
      addr: f.addr.value.trim(),
      url: f.url.value.trim(),
    };
    if (!data.title || !data.date) return;
    const wasRep = editing && repOf(editing);
    let scope = null;
    if (wasRep) { scope = await askScope("edit"); if (!scope) return; }
    // Yeni dosyalar kaydedilir
    for (const x of draftFiles) if (x.blob && window.AureaDB) { await AureaDB.put("files", "calfile:" + x.id, x.blob); delete x.blob; }
    data.files = draftFiles.map(({ id, name, type, size }) => ({ id, name, type, size }));
    const oldFiles = editing ? (editing.files || []).map((x) => x.id) : [];
    if (!editing) db.events.push({ id: uid(), ...data, ex: [], doneOn: [], done: false });
    else if (scope === "one") detach(editing, editOcc, data);
    else if (scope === "all") {
      // Tüm seri: tarih değiştiyse seri aynı gün kadar kayar; atlanan günler ve işaretler korunur
      Object.assign(editing, data, { date: addDays(editing.date, dayDiff(editOcc, data.date)) });
    } else Object.assign(editing, data);
    dropFiles(oldFiles.filter((id) => !data.files.some((x) => x.id === id)));
    save();
    select(data.date);
    evDlg.close();
    render();
  });

  // ---------- tag editor ----------
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="cal-tags" class="sheet">
      <form class="cal-form" id="cal-tags-form">
        <h3 data-i18n="cal.tags">${t("cal.tags")}</h3>
        <p class="cal-hint" data-i18n="cal.tagsHint">${t("cal.tagsHint")}</p>
        <div class="cal-tagrows" id="cal-tagrows"></div>
        <button type="button" class="btn-ghost cal-newtag" id="cal-newtag" data-i18n="cal.newTag">${t("cal.newTag")}</button>
        <div class="cal-actions">
          <span></span><span></span>
          <button type="button" class="btn-ghost" data-cal-cancel data-i18n="cancel">${t("cancel")}</button>
          <button type="submit" class="btn-primary" data-i18n="save">${t("save")}</button>
        </div>
      </form>
    </dialog>`);
  const tagDlg = document.getElementById("cal-tags");
  const tagRows = document.getElementById("cal-tagrows");
  let draft = [];

  let openIdx = -1; // düzenleme paneli açık olan etiket
  function renderTagRows() {
    tagRows.innerHTML = draft.map((tg, i) => `
      <div class="cal-tagrow ${i === openIdx ? "open" : ""}">
        <div class="cal-tagline">
          <i class="cal-tagdot" style="background:${tg.color}"></i>
          <span class="cal-tagname">${esc(tg.name) || `<em>${t("cal.tagName")}</em>`}</span>
          <button type="button" class="cal-tagedit" data-open="${i}">${i === openIdx ? t("cal.done") : t("edit")}</button>
          <button type="button" class="cal-tagdel" data-del="${i}" aria-label="${t("delete")}">✕</button>
        </div>
        ${i === openIdx ? `
        <div class="cal-tagpanel">
          <label><span>${t("cal.tagName")}</span><input type="text" value="${esc(tg.name)}" data-i="${i}" data-k="name" /></label>
          <label><span>${t("cal.color")}</span>
            <span class="cal-colorrow">
              <input type="color" value="${tg.color}" data-i="${i}" data-k="color" aria-label="${t("cal.color")}" />
              <input type="text" class="cal-hex" value="${tg.color}" data-i="${i}" data-k="hex" maxlength="7" spellcheck="false" autocomplete="off" placeholder="#7b1e3a" aria-label="${t("cal.colorCode")}" />
            </span>
          </label>
        </div>` : ""}
      </div>`).join("");
  }
  function openTagEditor() {
    draft = db.tags.map((tg) => ({ ...tg, name: tagName(tg), orig: tagName(tg) }));
    openIdx = -1;
    renderTagRows();
    tagDlg.showModal();
  }
  tagRows.addEventListener("input", (e) => {
    const el = e.target, i = +el.dataset.i, row = el.closest(".cal-tagrow");
    if (!el.dataset.k) return;
    const dot = row.querySelector(".cal-tagdot");
    if (el.dataset.k === "hex") {
      let v = el.value.trim(); if (v && v[0] !== "#") v = "#" + v;
      const ok = HEX.test(v);
      el.classList.toggle("bad", !!v && !ok);
      if (ok) { draft[i].color = v.toLowerCase(); row.querySelector("input[type=color]").value = v.toLowerCase(); dot.style.background = v; }
    } else if (el.dataset.k === "color") {
      draft[i].color = el.value; dot.style.background = el.value;
      const hx = row.querySelector(".cal-hex"); hx.value = el.value; hx.classList.remove("bad");
    } else {
      draft[i].name = el.value;
      row.querySelector(".cal-tagname").textContent = el.value;
    }
  });
  tagRows.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]");
    if (o) { openIdx = +o.dataset.open === openIdx ? -1 : +o.dataset.open; renderTagRows(); return; }
    const b = e.target.closest("[data-del]");
    if (!b) return;
    draft.splice(+b.dataset.del, 1);
    openIdx = -1;
    renderTagRows();
  });
  document.getElementById("cal-newtag").onclick = () => {
    draft.push({ id: uid(), name: "", color: "#7b1e3a" });
    openIdx = draft.length - 1;
    renderTagRows();
    tagRows.querySelector(".cal-tagrow.open input[data-k=name]").focus();
  };
  tagDlg.querySelector("[data-cal-cancel]").onclick = () => tagDlg.close();
  document.getElementById("cal-tags-form").addEventListener("submit", (e) => {
    e.preventDefault();
    db.tags = draft.filter((tg) => tg.name.trim()).map(({ orig, ...tg }) => {
      const name = tg.name.trim();
      // Hazır etiketin adı değiştirildiyse artık kullanıcının yazdığı ad kullanılır.
      if (tg.key && name !== orig) { delete tg.key; tg.custom = true; }
      return { ...tg, name };
    });
    save();
    tagDlg.close();
    render();
  });

  // To Do listesi için: o günün görevleri + işaretleme
  window.AureaCal = {
    newEvent(k) { select(k || keyOf(new Date())); render(); openEvent(null); },
    tasksOn: (k) => eventsOn(k, true).filter((e) => isTask(e) && !e.todo).map((e) => ({ ...e, done: isDone(e, k), color: colorOf(e) })),
    toggle: (id, k) => toggleTask(id, k),
    // Sesli asistan için
    tags: () => db.tags.map((tg) => ({ id: tg.id, key: tg.key || "", name: tagName(tg) })),
    eventsBetween(from, to) {
      const out = [];
      for (let k = from, i = 0; k <= to && i < 400; k = addDays(k, 1), i++) {
        eventsOn(k, true).filter((e) => !e.todo).forEach((e) => out.push({ id: e.id, title: e.title, date: k, time: e.time || "", end: e.end || "",
          note: e.note || "", tag: tagOf(e.tagId) ? tagName(tagOf(e.tagId)) : "", yearly: !!repOf(e), ...(isTask(e) ? { done: isDone(e, k) } : {}) }));
      }
      return out;
    },
    addEvent({ title, date, time = "", end = "", note = "", tag = "", yearly = false }) {
      const q = String(tag || "").trim().toLocaleLowerCase("tr");
      const tg = q ? db.tags.find((x) => x.id === tag || x.key === q || tagName(x).toLocaleLowerCase("tr") === q) : null;
      const ev = { id: uid(), title: String(title).trim(), date, time, end: time ? end : "", note: String(note || "").trim(),
        tagId: tg ? tg.id : null, yearly: !!yearly, rep: yearly ? { freq: "year", every: 1 } : null, ex: [], doneOn: [], done: false };
      db.events.push(ev);
      save(); render();
      return { id: ev.id, tag: tg ? tagName(tg) : "", tagKey: tg ? tg.key || "" : "" };
    },
    // Asistan adım adım eklerken: o günü göster, kaydı canlı güncelle
    show(k) {
      if (location.hash && location.hash !== "#home") location.hash = "home";
      select(k); render();
      setTimeout(() => { const el = root.querySelector(".cal-day") || root; el.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, 80);
    },
    updateEvent(id, patch) {
      const ev = findEv(id); if (!ev) return null;
      if ("tag" in patch) {
        const q = String(patch.tag || "").trim().toLocaleLowerCase("tr");
        const tg = q ? db.tags.find((x) => x.id === patch.tag || x.key === q || tagName(x).toLocaleLowerCase("tr") === q) : null;
        ev.tagId = tg ? tg.id : null;
      }
      ["title", "date", "time", "end"].forEach((f) => { if (f in patch) ev[f] = patch[f] || ""; });
      if (!ev.time) ev.end = "";
      if (ev.date !== selected) select(ev.date);
      save(); render();
      return { tag: tagOf(ev.tagId) ? tagName(tagOf(ev.tagId)) : "", tagKey: tagOf(ev.tagId) ? tagOf(ev.tagId).key || "" : "" };
    },
    removeEvent(id) {
      const ev = findEv(id); if (!ev) return false;
      db.events = db.events.filter((e) => e.id !== id);
      dropFiles((ev.files || []).map((x) => x.id));
      save(); render(); return true;
    },
    // Arama için
    all: () => db.events.map((e) => ({ id: e.id, title: e.title, date: e.date, time: e.time || "", note: [e.note, e.loc, e.addr].filter(Boolean).join(" "), yearly: !!repOf(e), star: !!e.star })),
    open(id) { const ev = findEv(id); if (!ev) return; this.show(ev.date); openEvent(ev, ev.date); },
  };
  const _render = render;
  render = function () { _render(); window.dispatchEvent(new Event("aurea:tasks")); };

  window.addEventListener("aurea:lang", () => render());
  window.renderCalendar = () => render();
  render();
})();
