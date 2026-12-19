// ---------- Ana sayfa takvimi ----------
// Gün gün kayıtlar, renkli etiketler, yıllık tekrar (doğum günleri gibi).
(() => {
  const CKEY = "aurea.calendar";
  // key: hazır etiketlerin dile göre çevrilen adı (kullanıcı adını değiştirirse key kalkar)
  const DEFAULT_TAGS = [
    ["special", "#b3a49c"], ["appt", "#99a3b1"], ["bday", "#72251f"], ["sport", "#8090a8"],
    ["lesson", "#192b51"], ["work", "#2e1819"], ["tasks", "#bdb4b6"],
  ];
  const OLD_NAMES = { "Özel Günler": "special", "Özel Etkinlikler": "special", "Randevular": "appt", "Doğum Günleri": "bday",
    "Spor": "sport", "Ders": "lesson", "İş": "work", "Görevler": "tasks" };
  const NO_TAG_COLOR = "#8a7a7e";

  const root = document.getElementById("calendar-root");
  const pad = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let db = load();
  const today = new Date();
  let viewY = today.getFullYear();
  let viewM = today.getMonth();
  let selected = keyOf(today);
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
  const isTask = (e) => { const tg = tagOf(e.tagId); return !!tg && tg.key === "tasks"; };
  function toggleTask(id) {
    const ev = db.events.find((x) => x.id === id);
    if (!ev) return;
    ev.done = !ev.done;
    save(); render();
  }

  function eventsOn(k, includeHidden = false) {
    return db.events
      .filter((e) => e.date === k || (e.yearly && e.date.slice(5) === k.slice(5) && e.date <= k))
      .filter((e) => includeHidden || !hiddenTags.has(tagOf(e.tagId) ? e.tagId : "none"))
      .sort((a, b) => (a.time || "99").localeCompare(b.time || "99") || a.title.localeCompare(b.title, "tr"));
  }

  // ---------- Yaklaşanlar: önümüzdeki 7 günün ★ işaretli kayıtları ----------
  function upcoming(todayKey) {
    const out = [], d = fromKey(todayKey);
    for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) {
      const k = keyOf(d);
      eventsOn(k, true).filter((e) => e.star && !(isTask(e) && e.done)).forEach((e) => out.push({ e, k, i }));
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

  // ---------- render ----------
  function render() {
    const loc = I18N.locale();
    const first = new Date(viewY, viewM, 1);
    const offset = (first.getDay() + 6) % 7;
    const n = new Date(viewY, viewM + 1, 0).getDate();
    const total = Math.ceil((offset + n) / 7) * 7;
    const todayKey = keyOf(new Date());
    const isThisMonth = viewY === today.getFullYear() && viewM === today.getMonth();

    let cells = "";
    for (let i = 0; i < total; i++) {
      const d = i - offset + 1;
      if (d < 1 || d > n) { cells += `<div class="cal-cell cal-blank"></div>`; continue; }
      const k = `${viewY}-${pad(viewM + 1)}-${pad(d)}`;
      const evs = eventsOn(k);
      cells += `
        <button class="cal-cell ${k === todayKey ? "today" : ""} ${k === selected ? "sel" : ""}" data-cal-day="${k}">
          <span class="cal-num">${d}</span>
          <span class="cal-evs">
            ${evs.slice(0, 3).map((e) => {
              const c = colorOf(e);
              if (isTask(e)) return `<span class="cal-ev cal-task ${e.done ? "done" : ""}"><i class="cal-dot" style="--c:${c}" data-cal-toggle="${e.id}" role="checkbox" aria-checked="${!!e.done}"></i><span>${esc(e.title)}</span></span>`;
              return `<span class="cal-ev" style="background:${c};color:${textOn(c)}">${e.time ? `<b>${e.time}</b> ` : ""}${esc(e.title)}</span>`;
            }).join("")}
            ${evs.length > 3 ? `<span class="cal-more">+${evs.length - 3}</span>` : ""}
          </span>
        </button>`;
    }

    const selDate = fromKey(selected);
    const dayEvents = eventsOn(selected, true);

    root.innerHTML = `
      <div class="cal-wrap">
        <section class="cal-card">
          <div class="cal-head">
            <button class="cal-arrow" data-cal-nav="-1" aria-label="${t("cal.prevMonth")}">‹</button>
            <h3>${t("months")[viewM]} ${viewY}</h3>
            <button class="cal-arrow" data-cal-nav="1" aria-label="${t("cal.nextMonth")}">›</button>
            ${isThisMonth ? "" : `<button class="btn-ghost cal-todaybtn" data-cal-today>${t("cal.today")}</button>`}
          </div>
          <div class="cal-grid">
            ${t("cal.weekdays").map((w) => `<div class="cal-wd">${w}</div>`).join("")}
            ${cells}
          </div>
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
            ${dayEvents.length ? dayEvents.map((e) => {
              const meta = esc(timeRange(e));
              return `
                <button class="cal-item ${isTask(e) ? "is-task" : ""} ${isTask(e) && e.done ? "done" : ""}" data-cal-open="${e.id}">
                  ${isTask(e) ? `<i class="cal-dot" style="--c:${colorOf(e)}" data-cal-toggle="${e.id}" role="checkbox" aria-checked="${!!e.done}"></i>` : `<i style="background:${colorOf(e)}"></i>`}
                  <span><b>${e.star ? `<span class="cal-star" aria-label="${t("cal.starAria")}">★</span> ` : ""}${esc(e.title)}</b>${meta ? `<small>${meta}</small>` : ""}${e.note ? `<em>${esc(e.note)}</em>` : ""}</span>
                </button>`;
            }).join("") : `<p class="cal-empty">${t("cal.empty")}</p>`}
          </div>
        </section>
        ${upcomingCard(todayKey)}
        </div>
      </div>`;
  }

  root.addEventListener("click", (e) => {
    const tog = e.target.closest("[data-cal-toggle]");
    if (tog) { e.stopPropagation(); toggleTask(tog.dataset.calToggle); return; }
    const b = e.target.closest("button");
    if (!b) return;
    const ds = b.dataset;
    if (ds.calNav) {
      viewM += +ds.calNav;
      if (viewM < 0) { viewM = 11; viewY--; }
      if (viewM > 11) { viewM = 0; viewY++; }
      render();
    } else if ("calToday" in ds) {
      viewY = today.getFullYear(); viewM = today.getMonth(); selected = keyOf(today); render();
    } else if (ds.calDay) {
      selected = ds.calDay;
      const sd = fromKey(selected); viewY = sd.getFullYear(); viewM = sd.getMonth();
      render();
      if (window.innerWidth < 900) root.querySelector(".cal-day").scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else if (ds.calFilter) {
      hiddenTags.has(ds.calFilter) ? hiddenTags.delete(ds.calFilter) : hiddenTags.add(ds.calFilter);
      render();
    } else if ("calEditTags" in ds) {
      openTagEditor();
    } else if ("calAdd" in ds) {
      openEvent(null);
    } else if (ds.calOpen) {
      openEvent(db.events.find((x) => x.id === ds.calOpen));
    }
  });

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
        <label><span data-i18n="cal.note">${t("cal.note")}</span><textarea name="note" rows="2"></textarea></label>
        <label class="cal-check"><input name="yearly" type="checkbox" /> <span data-i18n="cal.yearly">${t("cal.yearly")}</span></label>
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
  let editing = null;
  let pickedTag = null;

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

  function openEvent(ev) {
    editing = ev;
    evForm.reset();
    document.getElementById("cal-event-title").textContent = t(ev ? "cal.editEvent" : "cal.newEvent");
    evForm.elements.title.value = ev ? ev.title : "";
    evForm.elements.date.value = ev ? ev.date : selected;
    evForm.elements.time.value = ev ? ev.time || "" : "";
    evForm.elements.end.value = ev ? ev.end || "" : "";
    evForm.elements.end.setCustomValidity("");
    evForm.elements.note.value = ev ? ev.note || "" : "";
    evForm.elements.yearly.checked = ev ? !!ev.yearly : false;
    evForm.elements.star.checked = ev ? !!ev.star : false;
    pickedTag = ev ? (tagOf(ev.tagId) ? ev.tagId : null) : null;
    delBtn.hidden = !ev;
    delBtn.textContent = t("delete");
    delete delBtn.dataset.confirm;
    renderTagPick();
    evDlg.showModal();
  }
  evDlg.querySelector("[data-cal-cancel]").onclick = () => evDlg.close();
  delBtn.onclick = () => {
    if (!delBtn.dataset.confirm) { delBtn.dataset.confirm = "1"; delBtn.textContent = t("cal.confirmDelete"); return; }
    db.events = db.events.filter((x) => x.id !== editing.id);
    save(); evDlg.close(); render();
  };
  // Bitiş saati başlangıçtan önce olamaz.
  const checkEnd = () => {
    const f = evForm.elements;
    f.end.setCustomValidity(f.time.value && f.end.value && f.end.value <= f.time.value ? t("cal.endBeforeStart") : "");
  };
  evForm.elements.time.addEventListener("input", checkEnd);
  evForm.elements.end.addEventListener("input", checkEnd);

  evForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = evForm.elements;
    const data = {
      id: editing ? editing.id : uid(),
      title: f.title.value.trim(),
      date: f.date.value,
      time: f.time.value,
      end: f.time.value ? f.end.value : "",
      note: f.note.value.trim(),
      tagId: pickedTag,
      yearly: f.yearly.checked,
      star: f.star.checked,
      done: editing ? !!editing.done : false,
    };
    if (!data.title || !data.date) return;
    db.events = editing ? db.events.map((x) => (x.id === editing.id ? data : x)) : [...db.events, data];
    save();
    selected = data.date;
    const d = fromKey(data.date);
    viewY = d.getFullYear(); viewM = d.getMonth();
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
    tasksOn: (k) => eventsOn(k, true).filter(isTask).map((e) => ({ ...e, color: colorOf(e) })),
    toggle: toggleTask,
    // Sesli asistan için
    tags: () => db.tags.map((tg) => ({ id: tg.id, key: tg.key || "", name: tagName(tg) })),
    eventsBetween(from, to) {
      const out = [];
      const d = fromKey(from), end = fromKey(to);
      for (let i = 0; d <= end && i < 400; i++, d.setDate(d.getDate() + 1)) {
        const k = keyOf(d);
        eventsOn(k, true).forEach((e) => out.push({ id: e.id, title: e.title, date: k, time: e.time || "", end: e.end || "",
          note: e.note || "", tag: tagOf(e.tagId) ? tagName(tagOf(e.tagId)) : "", yearly: !!e.yearly, ...(isTask(e) ? { done: !!e.done } : {}) }));
      }
      return out;
    },
    addEvent({ title, date, time = "", end = "", note = "", tag = "", yearly = false }) {
      const q = String(tag || "").trim().toLocaleLowerCase("tr");
      const tg = q ? db.tags.find((x) => x.id === tag || x.key === q || tagName(x).toLocaleLowerCase("tr") === q) : null;
      const ev = { id: uid(), title: String(title).trim(), date, time, end: time ? end : "", note: String(note || "").trim(),
        tagId: tg ? tg.id : null, yearly: !!yearly, done: false };
      db.events.push(ev);
      save(); render();
      return { id: ev.id, tag: tg ? tagName(tg) : "", tagKey: tg ? tg.key || "" : "" };
    },
    // Asistan adım adım eklerken: o günü göster, kaydı canlı güncelle
    show(k) {
      if (location.hash && location.hash !== "#home") location.hash = "home";
      const d = fromKey(k); viewY = d.getFullYear(); viewM = d.getMonth(); selected = k; render();
      setTimeout(() => { const el = root.querySelector(".cal-day") || root; el.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, 80);
    },
    updateEvent(id, patch) {
      const ev = db.events.find((e) => e.id === id); if (!ev) return null;
      if ("tag" in patch) {
        const q = String(patch.tag || "").trim().toLocaleLowerCase("tr");
        const tg = q ? db.tags.find((x) => x.id === patch.tag || x.key === q || tagName(x).toLocaleLowerCase("tr") === q) : null;
        ev.tagId = tg ? tg.id : null;
      }
      ["title", "date", "time", "end"].forEach((f) => { if (f in patch) ev[f] = patch[f] || ""; });
      if (!ev.time) ev.end = "";
      if (ev.date !== selected) { selected = ev.date; const d = fromKey(ev.date); viewY = d.getFullYear(); viewM = d.getMonth(); }
      save(); render();
      return { tag: tagOf(ev.tagId) ? tagName(tagOf(ev.tagId)) : "", tagKey: tagOf(ev.tagId) ? tagOf(ev.tagId).key || "" : "" };
    },
    all: () => db.events.map((e) => ({ id: e.id, title: e.title, date: e.date, time: e.time || "", note: e.note || "", yearly: !!e.yearly, star: !!e.star })),
    open(id) { const ev = db.events.find((x) => x.id === id); if (!ev) return; this.show(ev.date); openEvent(ev); },
    removeEvent(id) {
      const n = db.events.length;
      db.events = db.events.filter((e) => e.id !== id);
      if (db.events.length === n) return false;
      save(); render(); return true;
    },
  };
  const _render = render;
  render = function () { _render(); window.dispatchEvent(new Event("aurea:tasks")); };

  window.addEventListener("aurea:lang", () => render());
  window.renderCalendar = () => render();
  render();
})();
