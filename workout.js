// ---------- Spor / Workout ----------
// Haftalık program tablosu + antrenman videoları (kategori, bölge, süre, YouTube linki).
(() => {
  const WOKEY = "aurea.workout";
  const COLS = 7; // Pazartesi–Cumartesi + Sabah

  const SEED_PROGRAM = [
    ["10k step", "10k step", "10k step", "10k step", "10k step", "10k step", "Back"],
    ["Full Body Pilates(MWN)", "Full Body Pilates(LM)", "Full Body Pilates(MA)", "Full Body Pilates(MWN)", "Full Body Pilates(LM)", "Full Body Pilates(MA)", "Abs + Lower Abs"],
    ["Leg", "Arm", "Butt", "Lower Body", "Shoulder", "Upper Body", "Boobs"],
  ];
  const SEED_VIDEOS = [
    ["Belly Workout", ["Stretching", "Strength"], ["Abs"], 3, "https://www.youtube.com/watch?v=QOH1y0t6jIQ"],
    ["Lower Belly", ["Stretching", "Strength"], ["Lower Belly"], 4],
    ["Boobs Workout", ["Stretching"], ["Boobs"], 5],
    ["Back Workout", ["Pilates"], ["Back"], 5],
    ["Lower Body", ["Pilates"], ["Lower Body"], 8],
    ["Core Calisthenics", ["Calisthenics"], ["Abs", "Core"], 10],
    ["Full Body Pilates(LM)", ["Pilates"], ["Full Body"], 10],
    ["Leg Workout", ["Pilates", "Strength"], ["Leg"], 10],
    ["Arm Workout", ["Strength", "Pilates", "Stretching"], ["Arms"], 10],
    ["Butt Workout", ["Pilates"], ["Butt"], 10],
    ["Shoulder Workout", ["Stretching"], ["Shoulder"], 10],
    ["Upper Body", ["Pilates"], ["Upper Body"], 10],
    ["Lower Body Calisthenics", ["Calisthenics"], ["Lower Body"], 15],
    ["Full Body Pilates(MA)", ["Pilates"], ["Full Body"], 15],
    ["Full Body Pilates(MWN)", ["Pilates"], ["Full Body"], 15],
  ];
  const CAT_ICONS = { stretching: "🙆‍♀️", strength: "🏋️‍♀️", pilates: "🧘‍♀️", calisthenics: "🤸‍♀️", yoga: "🧘", cardio: "🏃‍♀️" };

  const root = document.getElementById("workout-root");
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const low = (s) => String(s).toLocaleLowerCase("tr");

  let db = load();
  let filterCat = null;
  let filterFocus = null;
  const coverURLs = new Map(); // video id -> kendi yüklediğin kapak fotoğrafı

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(WOKEY));
      if (d && Array.isArray(d.program) && Array.isArray(d.videos)) return d;
    } catch {}
    return {
      program: SEED_PROGRAM.map((r) => [...r]),
      videos: SEED_VIDEOS.map(([name, cats, focus, minutes, url]) => ({ id: uid(), name, cats, focus, minutes, url: url || "", hasCover: false })),
    };
  }
  function save() {
    try { localStorage.setItem(WOKEY, JSON.stringify(db)); } catch {}
  }

  function youtubeId(url) {
    const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
    return m ? m[1] : null;
  }
  const thumbOf = (v) => coverURLs.get(v.id) || (youtubeId(v.url) ? `https://i.ytimg.com/vi/${youtubeId(v.url)}/hqdefault.jpg` : null);
  const catIcon = (c) => CAT_ICONS[low(c)] || "✦";
  // Bölge etiketleri için bordo tonlarından biri, isme göre hep aynı renk
  const focusClass = (f) => "fc" + ([...low(f)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 6);
  const allOf = (key) => [...new Set(db.videos.flatMap((v) => v[key] || []))].sort((a, b) => a.localeCompare(b, "tr"));
  const videoForCell = (text) => {
    const s = low(text.trim());
    if (!s) return null;
    return db.videos.find((v) => low(v.name) === s || low(v.name) === s + " workout");
  };

  // ---------- render ----------
  function render() {
    const todayCol = (new Date().getDay() + 6) % 7; // Pazartesi = 0 … Pazar = 6 (Pazar sütunu yok)
    const heads = t("wo.days");
    const videos = db.videos.filter((v) =>
      (!filterCat || (v.cats || []).includes(filterCat)) && (!filterFocus || (v.focus || []).includes(filterFocus)));

    root.innerHTML = `
      <section class="wo-section">
        <h3 class="wo-h">${t("wo.program")}</h3>
        <div class="wo-tablewrap">
          <table class="wo-table">
            <thead><tr>${heads.map((h, i) => `<th class="${i === todayCol ? "today" : ""}">${h}</th>`).join("")}<th class="wo-rowx"></th></tr></thead>
            <tbody>
              ${db.program.map((row, r) => `
                <tr>
                  ${Array.from({ length: COLS }, (_, c) => {
                    const val = row[c] || "";
                    const v = videoForCell(val);
                    return `<td class="${c === todayCol ? "today" : ""}">
                      <div class="wo-cell">
                        <input value="${esc(val)}" data-r="${r}" data-c="${c}" placeholder="–" />
                        ${v ? `<button class="wo-play" data-video="${v.id}" aria-label="${esc(t("wo.play"))}">▶</button>` : ""}
                      </div>
                    </td>`;
                  }).join("")}
                  <td class="wo-rowx"><button class="wo-x" data-del-row="${r}" aria-label="${esc(t("wo.deleteRow"))}">✕</button></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
        <button class="btn-ghost wo-addrow" data-add-row>${t("wo.addRow")}</button>
      </section>

      <section class="wo-section">
        <div class="wo-videohead">
          <h3 class="wo-h">${t("wo.videos")}</h3>
          <button class="btn-primary" data-new-video>${t("wo.newVideo")}</button>
        </div>
        <div class="wo-filters">
          <button class="wo-filter ${!filterCat && !filterFocus ? "on" : ""}" data-filter-clear>${t("wo.all")}</button>
          ${allOf("cats").map((c) => `<button class="wo-filter ${c === filterCat ? "on" : ""}" data-filter-cat="${esc(c)}">${catIcon(c)} ${esc(c)}</button>`).join("")}
          <span class="wo-sep"></span>
          ${allOf("focus").map((f) => `<button class="wo-filter wo-ffocus ${f === filterFocus ? "on" : ""}" data-filter-focus="${esc(f)}">${esc(f)}</button>`).join("")}
        </div>
        <div class="wo-grid">
          ${videos.length ? videos.map(card).join("") : `<p class="wo-empty">${t("wo.none")}</p>`}
        </div>
      </section>`;
  }

  function card(v) {
    const thumb = thumbOf(v);
    return `
      <button class="wo-card" data-video="${v.id}">
        <div class="wo-thumb">${thumb ? `<img src="${thumb}" alt="" loading="lazy" />` : `<span>🏋️‍♀️</span>`}</div>
        <div class="wo-body">
          <h4><i class="wo-playicon">▶</i>${esc(v.name)}</h4>
          ${(v.cats || []).length ? `<div class="wo-cats">${v.cats.map((c) => `<span>${catIcon(c)} ${esc(c)}</span>`).join("")}</div>` : ""}
          ${(v.focus || []).length ? `<div class="wo-focus">${v.focus.map((f) => `<span class="${focusClass(f)}">${esc(f)}</span>`).join("")}</div>` : ""}
          ${v.minutes ? `<div class="wo-dur"><u>${t("wo.duration")}:</u> <b>${v.minutes}</b> ${t("wo.minutesWord")}</div>` : ""}
        </div>
      </button>`;
  }

  // ---------- events ----------
  root.addEventListener("input", (e) => {
    const el = e.target;
    if (el.dataset.r === undefined) return;
    const row = db.program[+el.dataset.r];
    row[+el.dataset.c] = el.value;
    save();
    // ▶ düğmesi, yazı bir videonun adıyla eşleşince belirir
    const cell = el.parentElement;
    const v = videoForCell(el.value);
    const btn = cell.querySelector(".wo-play");
    if (v && !btn) cell.insertAdjacentHTML("beforeend", `<button class="wo-play" data-video="${v.id}" aria-label="${esc(t("wo.play"))}">▶</button>`);
    else if (!v && btn) btn.remove();
    else if (v && btn) btn.dataset.video = v.id;
  });

  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const ds = b.dataset;
    if (ds.video) openDetail(ds.video);
    else if ("addRow" in ds) { db.program.push(Array(COLS).fill("")); save(); render(); }
    else if (ds.delRow !== undefined) {
      if (!ds.confirm) { ds.confirm = "1"; b.textContent = t("wo.confirm"); b.classList.add("confirm"); return; }
      db.program.splice(+ds.delRow, 1); save(); render();
    }
    else if ("newVideo" in ds) openForm(null);
    else if ("filterClear" in ds) { filterCat = filterFocus = null; render(); }
    else if (ds.filterCat) { filterCat = filterCat === ds.filterCat ? null : ds.filterCat; render(); }
    else if (ds.filterFocus) { filterFocus = filterFocus === ds.filterFocus ? null : ds.filterFocus; render(); }
  });

  // ---------- detail ----------
  document.body.insertAdjacentHTML("beforeend", `<dialog id="wo-detail" class="sheet wo-detail"></dialog>`);
  const detail = document.getElementById("wo-detail");
  detail.addEventListener("click", (e) => { if (e.target === detail) detail.close(); });
  detail.addEventListener("close", () => { detail.innerHTML = ""; }); // videoyu durdurur

  // Genel arama için: antrenman videoları, doğrudan video kartı açılır
  window.AureaWorkout = {
    videos: () => db.videos.map((v) => ({ id: v.id, name: v.name, cats: v.cats || [], focus: v.focus || [] })),
    open(id) { if (location.hash !== "#workout") location.hash = "workout"; setTimeout(() => openDetail(id), 60); return true; },
  };
  function openDetail(id) {
    const v = db.videos.find((x) => x.id === id);
    if (!v) return;
    const yt = youtubeId(v.url);
    const thumb = thumbOf(v);
    detail.innerHTML = `
      <button class="close-x" data-close aria-label="${t("close")}">✕</button>
      <div class="wo-player">
        ${yt ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="${esc(v.name)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>`
          : thumb ? `<img src="${thumb}" alt="" />` : `<span>🏋️‍♀️</span>`}
      </div>
      <div class="wo-dbody">
        <h3><i class="wo-playicon">▶</i>${esc(v.name)}</h3>
        <dl class="wo-props">
          <dt>↗ ${t("wo.category")}</dt><dd>${(v.cats || []).map((c) => `<span class="wo-catline">${catIcon(c)} ${esc(c)}</span>`).join("") || "–"}</dd>
          <dt>⠿ ${t("wo.focus")}</dt><dd class="wo-focus">${(v.focus || []).map((f) => `<span class="${focusClass(f)}">${esc(f)}</span>`).join("") || "–"}</dd>
          <dt>◷ ${t("wo.minutesLabel")}</dt><dd>${v.minutes || "–"}</dd>
          <dt>🔗 URL</dt><dd>${v.url ? `<a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.url)}</a>` : t("wo.noUrl")}</dd>
        </dl>
        <div class="wo-dactions">
          <button class="btn-danger" data-del>${t("delete")}</button>
          <span></span>
          ${v.url ? `<a class="btn-ghost" href="${esc(v.url)}" target="_blank" rel="noopener">${t("wo.openYT")}</a>` : ""}
          <button class="btn-primary" data-edit>${t("edit")}</button>
        </div>
      </div>`;
    detail.querySelector("[data-close]").onclick = () => detail.close();
    detail.querySelector("[data-edit]").onclick = () => { detail.close(); openForm(v); };
    const del = detail.querySelector("[data-del]");
    del.onclick = async () => {
      if (!del.dataset.confirm) { del.dataset.confirm = "1"; del.textContent = t("r.confirmDelete"); return; }
      db.videos = db.videos.filter((x) => x.id !== v.id);
      if (v.hasCover) { await AureaDB.del("photos", "wo:" + v.id); coverURLs.delete(v.id); }
      save(); detail.close(); render();
    };
    detail.showModal();
    detail.scrollTop = 0;
  }

  // ---------- form ----------
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="wo-form-dialog" class="sheet">
      <form class="wo-form" id="wo-form">
        <h3 id="wo-form-title"></h3>
        <label><span data-i18n="wo.name">${t("wo.name")}</span><input name="name" required /></label>
        <label><span data-i18n="wo.url">${t("wo.url")}</span><input name="url" inputmode="url" placeholder="https://www.youtube.com/watch?v=…" /></label>
        <label class="wo-small"><span data-i18n="wo.minutesLabel">${t("wo.minutesLabel")}</span><input name="minutes" type="number" min="0" /></label>
        <div class="wo-field">
          <span data-i18n="wo.category">${t("wo.category")}</span>
          <div class="wo-pick" id="wo-pick-cats"></div>
          <div class="wo-addchip"><input id="wo-new-cat" data-i18n-ph="wo.addCat" placeholder="${t("wo.addCat")}" autocomplete="off" /><button type="button" class="btn-ghost" data-add-chip="cats" data-i18n="add">${t("add")}</button></div>
        </div>
        <div class="wo-field">
          <span data-i18n="wo.focus">${t("wo.focus")}</span>
          <div class="wo-pick" id="wo-pick-focus"></div>
          <div class="wo-addchip"><input id="wo-new-focus" data-i18n-ph="wo.addFocus" placeholder="${t("wo.addFocus")}" autocomplete="off" /><button type="button" class="btn-ghost" data-add-chip="focus" data-i18n="add">${t("add")}</button></div>
        </div>
        <div class="wo-field">
          <span data-i18n="wo.cover">${t("wo.cover")}</span>
          <div class="wo-coverrow">
            <label class="wo-coverprev" id="wo-coverprev" for="wo-cover-input"></label>
            <input id="wo-cover-input" type="file" accept="image/*" hidden />
            <div class="wo-coveractions">
              <label class="btn-ghost" for="wo-cover-input" data-i18n="r.choosePhoto">${t("r.choosePhoto")}</label>
              <button type="button" class="btn-ghost" id="wo-cover-remove" data-i18n="r.removePhoto">${t("r.removePhoto")}</button>
              <small data-i18n="wo.coverHint">${t("wo.coverHint")}</small>
            </div>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn-ghost" data-cancel data-i18n="cancel">${t("cancel")}</button>
          <button type="submit" class="btn-primary" data-i18n="save">${t("save")}</button>
        </div>
      </form>
    </dialog>`);
  const formDlg = document.getElementById("wo-form-dialog");
  const form = document.getElementById("wo-form");
  const coverPrev = document.getElementById("wo-coverprev");
  const coverRemove = document.getElementById("wo-cover-remove");
  let editing = null;
  let picked = { cats: [], focus: [] };
  let pendingCover; // undefined: değişmedi, Blob: yeni, null: kaldırıldı

  function renderPickers() {
    ["cats", "focus"].forEach((key) => {
      const opts = [...new Set([...allOf(key), ...picked[key]])].sort((a, b) => a.localeCompare(b, "tr"));
      document.getElementById(key === "cats" ? "wo-pick-cats" : "wo-pick-focus").innerHTML = opts.map((o) =>
        `<button type="button" class="wo-chip ${picked[key].includes(o) ? "on" : ""}" data-pick="${key}" data-val="${esc(o)}">${key === "cats" ? catIcon(o) + " " : ""}${esc(o)}</button>`).join("");
    });
  }
  function showCover(url) {
    coverPrev.innerHTML = url ? `<img src="${url}" alt="" />` : `<span>📷</span>`;
    coverRemove.hidden = !(pendingCover || (pendingCover === undefined && editing && editing.hasCover));
  }
  function addChip(key) {
    const input = document.getElementById(key === "cats" ? "wo-new-cat" : "wo-new-focus");
    input.value.split(",").map((s) => s.trim()).filter(Boolean).forEach((raw) => {
      const existing = [...allOf(key), ...picked[key]].find((x) => low(x) === low(raw));
      const val = existing || raw;
      if (!picked[key].includes(val)) picked[key].push(val);
    });
    input.value = "";
    renderPickers();
  }

  form.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.pick) {
      const key = b.dataset.pick, val = b.dataset.val;
      picked[key] = picked[key].includes(val) ? picked[key].filter((x) => x !== val) : [...picked[key], val];
      renderPickers();
    } else if (b.dataset.addChip) addChip(b.dataset.addChip);
    else if ("cancel" in b.dataset) formDlg.close();
  });
  ["wo-new-cat", "wo-new-focus"].forEach((id) => document.getElementById(id).addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addChip(id === "wo-new-cat" ? "cats" : "focus"); }
  }));
  document.getElementById("wo-cover-input").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    coverPrev.innerHTML = `<small>${t("r.preparing")}</small>`;
    try { pendingCover = await shrinkImage(file); showCover(URL.createObjectURL(pendingCover)); }
    catch { coverPrev.innerHTML = `<small>${t("r.photoFail")}</small>`; }
  });
  coverRemove.onclick = () => { pendingCover = null; showCover(null); };

  function openForm(v) {
    editing = v;
    pendingCover = undefined;
    form.reset();
    document.getElementById("wo-form-title").textContent = t(v ? "wo.formEdit" : "wo.formNew");
    form.elements.name.value = v ? v.name : "";
    form.elements.url.value = v ? v.url || "" : "";
    form.elements.minutes.value = v && v.minutes ? v.minutes : "";
    picked = { cats: v ? [...(v.cats || [])] : (filterCat ? [filterCat] : []), focus: v ? [...(v.focus || [])] : (filterFocus ? [filterFocus] : []) };
    renderPickers();
    showCover(v ? coverURLs.get(v.id) : null);
    formDlg.showModal();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    ["cats", "focus"].forEach((key) => { if (document.getElementById(key === "cats" ? "wo-new-cat" : "wo-new-focus").value.trim()) addChip(key); });
    const f = form.elements;
    const data = {
      id: editing ? editing.id : uid(),
      name: f.name.value.trim(),
      url: f.url.value.trim(),
      minutes: Number(f.minutes.value) || null,
      cats: [...picked.cats],
      focus: [...picked.focus],
      hasCover: editing ? !!editing.hasCover : false,
    };
    if (!data.name) return;
    try {
      if (pendingCover) {
        await AureaDB.put("photos", "wo:" + data.id, pendingCover);
        coverURLs.set(data.id, URL.createObjectURL(pendingCover));
        data.hasCover = true;
      } else if (pendingCover === null && data.hasCover) {
        await AureaDB.del("photos", "wo:" + data.id);
        coverURLs.delete(data.id);
        data.hasCover = false;
      }
    } catch { alert(t("r.photoSaveFail")); }
    db.videos = editing ? db.videos.map((x) => (x.id === editing.id ? data : x)) : [...db.videos, data];
    save();
    formDlg.close();
    render();
    openDetail(data.id);
  });

  // ---------- init ----------
  async function loadCovers() {
    for (const v of db.videos.filter((x) => x.hasCover)) {
      const blob = await AureaDB.get("photos", "wo:" + v.id);
      if (blob) coverURLs.set(v.id, URL.createObjectURL(blob));
    }
  }
  save();
  window.addEventListener("aurea:lang", render);
  window.renderWorkout = render;
  render();
  loadCovers().then(render);
})();
