// ---------- Diet ----------
// Her hafta için: diyetisyenin gönderdiği liste (fotoğraf/PDF), elle girilen haftalık plan ve notlar.
(() => {
  const DKEY = "aurea.diet";
  const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
  const MEALS = [["kahvalti", "Kahvaltı"], ["ara1", "Ara Öğün"], ["ogle", "Öğle"],
    ["ara2", "Ara Öğün"], ["aksam", "Akşam"], ["gece", "Gece"]];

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
    const end = addDays(week, 6);
    const full = { day: "numeric", month: "long", year: "numeric" };
    if (week.getMonth() === end.getMonth()) return `${week.getDate()} – ${end.toLocaleDateString("tr-TR", full)}`;
    return `${week.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} – ${end.toLocaleDateString("tr-TR", full)}`;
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

    root.innerHTML = `
      <div class="d-weekbar">
        <button class="d-arrow" data-week="-1" aria-label="Önceki hafta">‹</button>
        <div class="d-weeklabel"><small>Hafta</small><b>${weekLabel()}</b></div>
        <button class="d-arrow" data-week="1" aria-label="Sonraki hafta">›</button>
        ${isThisWeek ? "" : `<button class="btn-ghost d-today" data-week="0">Bu hafta</button>`}
      </div>

      <section class="d-card">
        <div class="d-head">
          <h3>Diyetisyenimin listesi</h3>
          <label class="btn-primary d-upload" for="diet-file">+ Fotoğraf / PDF ekle</label>
          <input id="diet-file" type="file" accept="image/*,application/pdf" multiple hidden />
        </div>
        <div class="d-files">
          ${w.files.length ? w.files.map((f) => `
            <div class="d-file" data-file="${f.id}">
              <button class="d-thumb" data-open="${f.id}" aria-label="${esc(f.name)} aç">
                ${f.type === "application/pdf" ? `<span class="d-pdf">PDF</span>` : `<img data-img="${f.id}" alt="" />`}
              </button>
              <div class="d-fname">${esc(f.name)}</div>
              <button class="d-x" data-remove="${f.id}" aria-label="Sil">✕</button>
            </div>`).join("")
          : `<p class="d-empty">Diyetisyeninin bu hafta gönderdiği listenin fotoğrafını, ekran görüntüsünü ya da PDF'ini buraya ekleyebilirsin.</p>`}
        </div>
      </section>

      <section class="d-card">
        <div class="d-head">
          <h3>Haftalık plan</h3>
          ${!hasPlan(w) && hasPlan(prevWeek) ? `<button class="btn-ghost" data-copy-prev>Geçen haftanın planını kopyala</button>` : ""}
        </div>
        <div class="d-days">
          ${DAYS.map((name, i) => {
            const date = addDays(week, i);
            const isToday = keyOf(date) === todayKey;
            const day = (w.days && w.days[i]) || {};
            return `
              <div class="d-day ${isToday ? "today" : ""}">
                <div class="d-dayhead"><b>${name}</b><span>${date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}${isToday ? " · Bugün" : ""}</span></div>
                ${MEALS.map(([k, label]) => `
                  <label class="d-meal">
                    <span>${label}</span>
                    <textarea rows="1" data-day="${i}" data-meal="${k}" placeholder="–">${esc(day[k] || "")}</textarea>
                  </label>`).join("")}
              </div>`;
          }).join("")}
        </div>
      </section>

      <section class="d-card">
        <div class="d-head"><h3>Notlar</h3></div>
        <textarea class="d-notes" data-notes rows="4" placeholder="Diyetisyeninin mesajını buraya yapıştırabilir ya da kendi notlarını yazabilirsin.">${esc(w.notes || "")}</textarea>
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

  function autoGrow(t) {
    t.style.height = "auto";
    t.style.height = t.scrollHeight + 2 + "px";
  }

  // ---------- events ----------
  root.addEventListener("input", (e) => {
    const t = e.target;
    if (t.tagName !== "TEXTAREA") return;
    autoGrow(t);
    const w = getWeek(true);
    if ("notes" in t.dataset) w.notes = t.value;
    else {
      w.days[t.dataset.day] = w.days[t.dataset.day] || {};
      w.days[t.dataset.day][t.dataset.meal] = t.value;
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
        alert(`"${file.name}" eklenemedi.`);
      }
    }
    save();
    render();
  });

  root.addEventListener("click", async (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.week !== undefined) {
      week = t.dataset.week === "0" ? mondayOf(new Date()) : addDays(week, 7 * +t.dataset.week);
      render();
    } else if ("copyPrev" in t.dataset) {
      const prev = db.weeks[keyOf(addDays(week, -7))];
      const w = getWeek(true);
      w.days = JSON.parse(JSON.stringify(prev.days));
      save();
      render();
    } else if (t.dataset.remove) {
      if (!t.dataset.confirm) {
        t.dataset.confirm = "1";
        t.textContent = "Sil?";
        t.classList.add("confirm");
        return;
      }
      const w = getWeek(true);
      w.files = w.files.filter((f) => f.id !== t.dataset.remove);
      await AureaDB.del("files", t.dataset.remove);
      save();
      render();
    } else if (t.dataset.open) {
      openViewer(getWeek().files.find((f) => f.id === t.dataset.open));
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
    if (!url) return alert("Dosya bulunamadı.");
    viewer.innerHTML = `
      <div class="d-vbar">
        <b>${esc(f.name)}</b>
        <a class="btn-ghost" href="${url}" target="_blank" rel="noopener">Tam ekran aç</a>
        <button class="close-x d-vclose" data-close aria-label="Kapat">✕</button>
      </div>
      ${f.type === "application/pdf"
        ? `<iframe class="d-vpdf" src="${url}" title="${esc(f.name)}"></iframe>`
        : `<img class="d-vimg" src="${url}" alt="${esc(f.name)}" />`}`;
    viewer.showModal();
  }

  window.renderDiet = render;
  if (location.hash === "#diet") render();
})();
