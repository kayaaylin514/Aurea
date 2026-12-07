// ---------- Diet ----------
// Her hafta için: diyetisyenin gönderdiği liste (fotoğraf/PDF), elle girilen haftalık plan ve notlar.
(() => {
  const DKEY = "aurea.diet";
  const MEALS = ["kahvalti", "ara1", "aksam"]; // öğle, 2. ara öğün ve gece kaldırıldı

  const root = document.getElementById("diet-root");
  const pad = (n) => String(n).padStart(2, "0");
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -((x.getDay() + 6) % 7)); };

  let db = load();
  let week = mondayOf(new Date());
  const fileURLs = new Map(); // dosya id -> görüntülenebilir adres

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(DKEY));
      if (d && d.weeks) return d;
    } catch {}
    return { weeks: {} };
  }
  function save() {
    try { localStorage.setItem(DKEY, JSON.stringify(db)); } catch {}
  }
  function getWeek(create = false) {
    const k = keyOf(week);
    if (!db.weeks[k] && create) db.weeks[k] = { days: {}, notes: "", files: [] };
    return db.weeks[k] || { days: {}, notes: "", files: [] };
  }
  const hasPlan = (w) => w && Object.values(w.days || {}).some((d) => Object.values(d).some((v) => v && v.trim()));

  function weekLabel() {
    const loc = I18N.locale();
    const end = addDays(week, 6);
    const full = { day: "numeric", month: "long", year: "numeric" };
    if (week.getMonth() === end.getMonth()) return `${week.getDate()} – ${end.toLocaleDateString(loc, full)}`;
    return `${week.toLocaleDateString(loc, { day: "numeric", month: "long" })} – ${end.toLocaleDateString(loc, full)}`;
  }

  async function urlFor(id) {
    if (fileURLs.has(id)) return fileURLs.get(id);
    const blob = await AureaDB.get("files", id);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    fileURLs.set(id, url);
    return url;
  }

  // ---------- render ----------
  function render() {
    const w = getWeek();
    const todayKey = keyOf(new Date());
    const isThisWeek = keyOf(week) === keyOf(mondayOf(new Date()));
    const prevWeek = db.weeks[keyOf(addDays(week, -7))];
    const days = t("d.days");

    root.innerHTML = `
      <div class="d-weekbar">
        <button class="d-arrow" data-week="-1" aria-label="${t("d.prevWeek")}">‹</button>
        <div class="d-weeklabel"><small>${t("d.week")}</small><b>${weekLabel()}</b></div>
        <button class="d-arrow" data-week="1" aria-label="${t("d.nextWeek")}">›</button>
        ${isThisWeek ? "" : `<button class="btn-ghost d-today" data-week="0">${t("d.thisWeek")}</button>`}
      </div>

      <section class="d-card">
        <div class="d-head">
          <h3>${t("d.list")}</h3>
          <label class="btn-primary d-upload" for="diet-file">${t("d.upload")}</label>
          <input id="diet-file" type="file" accept="image/*,application/pdf" multiple hidden />
        </div>
        <div class="d-files">
          ${w.files.length ? w.files.map((f) => `
            <div class="d-file" data-file="${f.id}">
              <button class="d-thumb" data-open="${f.id}" aria-label="${esc(t("d.open", { name: f.name }))}">
                ${f.type === "application/pdf" ? `<span class="d-pdf">PDF</span>` : `<img data-img="${f.id}" alt="" />`}
              </button>
              <div class="d-fname">${esc(f.name)}</div>
              <button class="d-x" data-remove="${f.id}" aria-label="${t("delete")}">✕</button>
            </div>`).join("")
          : `<p class="d-empty">${t("d.emptyFiles")}</p>`}
        </div>
      </section>

      <section class="d-card">
        <div class="d-head">
          <h3>${t("d.plan")}</h3>
          ${!hasPlan(w) && hasPlan(prevWeek) ? `<button class="btn-ghost" data-copy-prev>${t("d.copyPrev")}</button>` : ""}
        </div>
        <div class="d-days">
          ${days.map((name, i) => {
            const date = addDays(week, i);
            const isToday = keyOf(date) === todayKey;
            const day = (w.days && w.days[i]) || {};
            return `
              <div class="d-day ${isToday ? "today" : ""}">
                <div class="d-dayhead"><b>${name}</b><span>${date.toLocaleDateString(I18N.locale(), { day: "numeric", month: "short" })}${isToday ? ` · ${t("d.today")}` : ""}</span></div>
                ${MEALS.map((k) => `
                  <label class="d-meal">
                    <span>${t("meal." + k)}</span>
                    <textarea rows="1" data-day="${i}" data-meal="${k}" placeholder="–">${esc(day[k] || "")}</textarea>
                  </label>`).join("")}
              </div>`;
          }).join("")}
        </div>
      </section>

      <section class="d-card">
        <div class="d-head"><h3>${t("d.notes")}</h3></div>
        <textarea class="d-notes" data-notes rows="4" placeholder="${t("d.notesPlaceholder")}">${esc(w.notes || "")}</textarea>
      </section>`;

    root.querySelectorAll("textarea").forEach(autoGrow);
    w.files.forEach(async (f) => {
      if (f.type === "application/pdf") return;
      const img = root.querySelector(`[data-img="${f.id}"]`);
      const url = await urlFor(f.id);
      if (img && url) img.src = url;
    });

    if (isThisWeek) {
      const today = root.querySelector(".d-day.today");
      const strip = root.querySelector(".d-days");
      if (today && strip && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = today.offsetLeft - 16;
    }
  }

  function autoGrow(el) {
    el.style.height = "auto";
    el.style.height = el.scrollHeight + 2 + "px";
  }

  // ---------- events ----------
  root.addEventListener("input", (e) => {
    const el = e.target;
    if (el.tagName !== "TEXTAREA") return;
    autoGrow(el);
    const w = getWeek(true);
    if ("notes" in el.dataset) w.notes = el.value;
    else {
      w.days[el.dataset.day] = w.days[el.dataset.day] || {};
      w.days[el.dataset.day][el.dataset.meal] = el.value;
    }
    save();
  });

  root.addEventListener("change", async (e) => {
    if (e.target.id !== "diet-file") return;
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    const w = getWeek(true);
    for (const file of files) {
      const isPdf = file.type === "application/pdf";
      try {
        // Fotoğraflar okunabilir kalacak kadar büyük ama yer kaplamayacak şekilde küçültülür.
        const blob = isPdf ? file : await shrinkImage(file, 2200);
        const id = crypto.randomUUID();
        await AureaDB.put("files", id, blob);
        w.files.push({ id, name: file.name || (isPdf ? "Liste.pdf" : "Liste.jpg"), type: isPdf ? "application/pdf" : "image/jpeg" });
      } catch {
        alert(t("d.addFail", { name: file.name }));
      }
    }
    save();
    render();
  });

  root.addEventListener("click", async (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.week !== undefined) {
      week = btn.dataset.week === "0" ? mondayOf(new Date()) : addDays(week, 7 * +btn.dataset.week);
      render();
    } else if ("copyPrev" in btn.dataset) {
      const prev = db.weeks[keyOf(addDays(week, -7))];
      const w = getWeek(true);
      w.days = JSON.parse(JSON.stringify(prev.days));
      save();
      render();
    } else if (btn.dataset.remove) {
      if (!btn.dataset.confirm) {
        btn.dataset.confirm = "1";
        btn.textContent = t("d.confirmRemove");
        btn.classList.add("confirm");
        return;
      }
      const w = getWeek(true);
      w.files = w.files.filter((f) => f.id !== btn.dataset.remove);
      await AureaDB.del("files", btn.dataset.remove);
      save();
      render();
    } else if (btn.dataset.open) {
      openViewer(getWeek().files.find((f) => f.id === btn.dataset.open));
    }
  });

  // ---------- viewer ----------
  document.body.insertAdjacentHTML("beforeend", `<dialog id="diet-viewer" class="sheet d-viewer"></dialog>`);
  const viewer = document.getElementById("diet-viewer");
  viewer.addEventListener("click", (e) => {
    if (e.target === viewer || e.target.closest("[data-close]")) viewer.close();
  });
  async function openViewer(f) {
    if (!f) return;
    const url = await urlFor(f.id);
    if (!url) return alert(t("d.notFound"));
    viewer.innerHTML = `
      <div class="d-vbar">
        <b>${esc(f.name)}</b>
        <a class="btn-ghost" href="${url}" target="_blank" rel="noopener">${t("d.fullscreen")}</a>
        <button class="close-x d-vclose" data-close aria-label="${t("close")}">✕</button>
      </div>
      ${f.type === "application/pdf"
        ? `<iframe class="d-vpdf" src="${url}" title="${esc(f.name)}"></iframe>`
        : `<img class="d-vimg" src="${url}" alt="${esc(f.name)}" />`}`;
    viewer.showModal();
  }

  window.renderDiet = render;
  // Sesli asistan için: bir günün öğününe yazı ekler / okur (tarih "YYYY-AA-GG")
  const dayRef = (dateKey, create) => {
    const [y, m, d] = dateKey.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const wk = keyOf(mondayOf(date)), i = (date.getDay() + 6) % 7;
    if (create && !db.weeks[wk]) db.weeks[wk] = { days: {}, notes: "", files: [] };
    const w = db.weeks[wk];
    if (!w) return null;
    if (create) w.days[i] = w.days[i] || {};
    return (w.days || {})[i] || null;
  };
  window.AureaDiet = {
    meals: MEALS,
    get: (dateKey) => ({ ...(dayRef(dateKey, false) || {}) }),
    // Hücrede yazı varsa silmez, alt satıra ekler
    add(dateKey, meal, text) {
      if (!MEALS.includes(meal)) return false;
      const day = dayRef(dateKey, true);
      const cur = (day[meal] || "").trim();
      day[meal] = cur ? cur + "\n" + text : text;
      save(); render();
      return true;
    },
  };
  if (location.hash === "#diet") render();
})();
