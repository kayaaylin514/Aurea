// ---------- Diet ----------
// Her hafta için: diyetisyenin gönderdiği liste (fotoğraf/PDF), elle girilen haftalık plan ve notlar.
(() => {
  const DKEY = "aurea.diet";
  const MEALS = ["kahvalti", "ara1", "aksam"]; // öğle, 2. ara öğün ve gece kaldırıldı

  const root = document.getElementById("diet-root");
  const libRoot = document.getElementById("dietlib-root"); // Wellness › Diyet Arşivi sekmesi
  const pad = (n) => String(n).padStart(2, "0");
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -((x.getDay() + 6) % 7)); };

  let db = load();
  let migrated = false;
  // Eski ayrıntılar tek satırdı ("a, b, c"): her satıra bir madde olacak şekilde çevir
  Object.values(db.weeks || {}).forEach((w) => Object.values((w && w.options) || {}).forEach((list) => (list || []).forEach((o) => {
    if (o.detail && !o.detail.includes("\n") && detailItems(o.detail).length > 1) { o.detail = detailItems(o.detail).join("\n"); migrated = true; }
  })));
  // Kısa süre hafta cumartesi başladı (db.start = "sat"); o kayıtları tarihlerine göre pazartesi haftalarına geri taşı
  if (db.start === "sat") {
    const old = db.weeks || {}, nw = {};
    const blank = () => ({ days: {}, notes: "", files: [] });
    const parse = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
    Object.entries(old).forEach(([k, w]) => {
      if (!w) return;
      const nk = keyOf(mondayOf(addDays(parse(k), 2))); // haftanın çoğu (Pzt–Cuma) bu pazartesi haftasında
      const x = (nw[nk] = nw[nk] || blank());
      if (w.options) x.options = w.options;
      if (w.notes) x.notes = x.notes ? x.notes + "\n" + w.notes : w.notes;
      x.files = (x.files || []).concat(w.files || []);
    });
    Object.entries(old).forEach(([k, w]) => {
      Object.entries((w && w.days) || {}).forEach(([i, day]) => {
        if (!day) return;
        const date = addDays(parse(k), +i);
        const x = (nw[keyOf(mondayOf(date))] = nw[keyOf(mondayOf(date))] || blank());
        x.days[(date.getDay() + 6) % 7] = day;
      });
    });
    db.weeks = nw; delete db.start; migrated = true;
  }
  if (migrated) save();
  let week = mondayOf(new Date());
  // Diyet arşivi (diyetisyen listelerindeki bütün seçenekler): habit tracker'daki "Yıllık" gibi ayrı görünüm
  let libMeal = "kahvalti", libWeek = 0, libQ = "", libFav = false;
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
  const hasPlan = (w) => w && Object.values(w.days || {}).some((d) => Object.values(d).some((v) => typeof v === "string" && v.trim()));

  // ---------- haftalık seçenekler ----------
  // Diyetisyen gün gün değil, seçenek seçenek liste veriyor: her öğün için seçenekler ve
  // (varsa) haftada kaç kez yenebileceği. Hangi gün hangi seçeneğin yendiği days[i].picks'te tutulur.
  let editingOpts = false;
  const optsOf = (w) => (w && w.options) || {};
  const hasOpts = (w) => MEALS.some((k) => (optsOf(w)[k] || []).length);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const usedCount = (w, meal, id) => Object.values((w && w.days) || {}).filter((d) => d && d.picks && d.picks[meal] === id).length;
  // Diyetisyenin yazısını seçeneklere ayırır: "YA DA" ayırır, "2 GÜN" / "haftada 2" / "x2" sayıyı verir,
  // büyük harfli başlık seçeneğin adı olur, "*" ve "NOT" satırları atlanır.
  function parseOptions(text) {
    // Sadece tek başına satırdaki "YA DA" seçenekleri ayırır; cümle içindeki ("ekmek YA DA simit") seçeneğin parçası
    const lines = String(text).split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    let cur = null, pre = [], skip = false;
    const isUpper = (l) => /[A-ZÇĞİÖŞÜ]{3,}/.test(l) && l === l.toLocaleUpperCase("tr");
    const flush = () => {
      if (!cur || !cur.lines.length) { cur = null; return; }
      // Başta kısa satırlar varsa (çay, maden suyu…) onlar ayrı, serbest bir seçenek
      const short = [];
      while (cur.lines.length > 1 && cur.lines[0].split(" ").length <= 3 && !/\d/.test(cur.lines[0]) && !cur.name) short.push(cur.lines.shift());
      if (short.length >= 2) out.push({ name: capTr(short.join(", ")), detail: short.join("\n"), times: null });
      else cur.lines.unshift(...short);
      const detail = [...cur.pre, ...cur.lines].join(" ").replace(/\s+/g, " ").trim();
      // PDF'ten kopyalanınca satırlar cümle ortasından bölünür: boşlukla birleştir
      out.push({ name: cur.name || autoName(cur.lines.join(" ")), detail: toLines(detail), times: cur.times });
      cur = null;
    };
    for (let l of lines) {
      l = l.replace(/^[•●·▪◦-]\s*/, "");
      if (/^ya da$/i.test(l)) { flush(); skip = false; continue; }
      const tm = l.match(/^(\d+)\s*(gün|gun|kez|kere|defa|x)$/i) || l.match(/^haftada\s*(\d+)/i) || l.match(/^x\s*(\d+)$/i);
      if (tm) { flush(); cur = { times: +tm[1], pre, lines: [], name: "" }; pre = []; skip = false; continue; }
      if (/^\*/.test(l) || /^not\s*\d*$/i.test(l)) { skip = true; continue; } // not ve devam satırları atlanır
      if (skip) continue;
      if (/(başlıyoruz|başlayalım|başlayın)/i.test(l)) { pre.push(l); continue; }
      if (isUpper(l)) {
        if (cur && !cur.lines.length && !cur.name) cur.name = cleanName(l);
        continue; // diğer büyük harfli satırlar başlık/not
      }
      if (!cur) { cur = { times: null, pre, lines: [], name: "" }; pre = []; }
      cur.lines.push(l);
    }
    flush();
    return out;
  }
  const capTr = (x) => (x ? x.charAt(0).toLocaleUpperCase("tr") + x.slice(1) : x);
  const cleanName = (l) => capTr(l.toLocaleLowerCase("tr").replace(/\s+tarifi$/, "").trim());
  // Ayrıntıdan kısa ad: miktarları atar, ekmek/çay gibi yan şeyleri geçer, ilk iki yiyecek
  // Ayrıntıyı maddelere böler: satırlar, virgüller (1,5 gibi sayılar hariç) ve 💧 gibi emojiler ayırır
  function detailItems(detail) {
    return String(detail || "")
      .replace(/\s*(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?)+\s*/gu, "\n")
      .split(/\n|(?<!\d),|,(?!\d)/)
      .map((x) => x.replace(/^\s*[•\-*]\s*/, "").replace(/[.;:]+\s*$/, "").replace(/\s+/g, " ").trim())
      .filter((x) => /[\p{L}\p{N}]/u.test(x));
  }
  function toLines(detail) { return detailItems(detail).join("\n"); }
  function autoName(detail) {
    const QTY = /^((\d+([.,]\d+)?(-\d+)?|½|¼|¾|yarım|bir|iki|üç|bol|sınırsız)\s*(porsiyon|dilim|adet|tane|yk|tk|çk|tatlı kaşığı|çay kaşığı|kaşık|kupa|su bardağı|bardak|çb|avuç|gr|g|ml|parmak kadar|kepçe|baş)?\s*)+/i;
    const items = detail.replace(/\s+/g, " ").split(/,/).map((x) => x.trim().replace(QTY, "").replace(/\s*\+.*$/, "").trim()).filter(Boolean);
    const main = items.filter((x) => !/(ekme[kğ]i?|çayı?|(^|\s)suyu?|sebze|salata|zeytin|simit)$/i.test(x));
    const list = main.length ? main : items;
    // kısa ise ilk iki yiyecek ("Kabak çekirdeği, elma"), uzunsa sadece ilki
    let pick = list[0] || "";
    if (list[1] && (pick + ", " + list[1]).length <= 36) pick += ", " + list[1];
    if (pick.length > 40) pick = pick.slice(0, 38).replace(/[\s,]+\S*$/, "") + "…";
    return capTr(pick);
  }

  function optionsCard(w, prevWeek) {
    const opts = optsOf(w);
    const meals = MEALS.map((k) => [k, opts[k] || []]);
    let body;
    if (editingOpts) {
      body = `<div class="d-optgrid">${meals.map(([k, list]) => `
        <div class="d-optcol" data-meal="${k}">
          <h4>${t("meal." + k)}</h4>
          ${list.map((o) => `
            <div class="d-opt-edit" data-opt="${o.id}">
              <input data-f="name" value="${esc(o.name)}" placeholder="${t("d.optName")}" aria-label="${t("d.optName")}" />
              <input data-f="times" type="number" min="1" max="21" inputmode="numeric" value="${o.times || ""}" placeholder="${t("d.optFree")}" title="${t("d.optTimes")}" aria-label="${t("d.optTimes")}" />
              <button type="button" class="d-x d-optdel" data-opt-del aria-label="${t("delete")}">✕</button>
              <textarea data-f="detail" rows="${Math.min(10, Math.max(2, (o.detail || "").split("\n").length))}" placeholder="${t("d.optDetail")}" aria-label="${t("d.optDetail")}">${esc(o.detail || "")}</textarea>
            </div>`).join("")}
          <button type="button" class="btn-ghost d-optadd" data-opt-add="${k}">${t("d.optAdd")}</button>
          <details class="d-paste">
            <summary>${t("d.optPaste")}</summary>
            <textarea data-paste="${k}" rows="5" placeholder="${t("d.optPastePh")}"></textarea>
            <button type="button" class="btn-primary" data-paste-go="${k}">${t("d.optPasteGo")}</button>
          </details>
        </div>`).join("")}</div>`;
    } else if (!hasOpts(w)) {
      body = `<p class="d-empty">${t("d.optsEmpty")}</p>`;
    } else {
      body = `<div class="d-optgrid">${meals.filter(([, list]) => list.length).map(([k, list]) => `
        <div class="d-optcol">
          <h4>${t("meal." + k)}</h4>
          ${list.map((o) => {
            const used = usedCount(w, k, o.id);
            const state = o.times ? (used > o.times ? "over" : used === o.times ? "full" : "") : "";
            const count = o.times ? `${used}/${o.times}` : used ? t("d.optUsed", { n: used }) : t("d.optFree");
            return `
            <div class="d-opt ${state}">
              <div class="d-opt-top"><b>${esc(o.name)}</b><span class="d-opt-count" title="${o.times ? t("d.optTimes") : ""}">${state === "full" ? "✓ " : ""}${count}</span></div>
              ${detailItems(o.detail).length ? `<ul class="d-opt-items">${detailItems(o.detail).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
            </div>`;
          }).join("")}
        </div>`).join("")}</div>`;
    }
    return `
      <section class="d-card d-opts">
        <div class="d-head">
          <h3>${t("d.options")}</h3>
          <div class="d-headbtns">
            ${!editingOpts && !hasOpts(w) && hasOpts(prevWeek) ? `<button class="btn-ghost" data-copy-opts>${t("d.copyOpts")}</button>` : ""}
            <button class="${editingOpts ? "btn-primary" : "btn-ghost"}" data-opts-edit>${editingOpts ? t("d.optDone") : hasOpts(w) ? t("d.optEdit") : t("d.optStart")}</button>
          </div>
        </div>
        ${!editingOpts && hasOpts(w) ? `<p class="d-hint">${t("d.optsHint")}</p>` : ""}
        ${editingOpts ? `<p class="d-hint">${t("d.optsEditHint")}</p>` : ""}
        ${body}
      </section>`;
  }
  // Gün tablosunda öğün için seçenek seçme kutusu
  function pickSelect(w, i, k) {
    const list = optsOf(w)[k] || [];
    if (!list.length) return "";
    const cur = (w.days && w.days[i] && w.days[i].picks && w.days[i].picks[k]) || "";
    return `<select class="d-pick ${cur ? "on" : ""}" data-pick-day="${i}" data-pick-meal="${k}" aria-label="${t("d.optPick")}">
      <option value="">${t("d.optPick")}</option>
      ${list.map((o) => { const u = usedCount(w, k, o.id); return `<option value="${o.id}" ${o.id === cur ? "selected" : ""}>${esc(o.name)}${o.times ? ` (${u}/${o.times})` : ""}</option>`; }).join("")}
    </select>`;
  }

  // ---------- diyet arşivi ----------
  const libNorm = (s) => String(s || "").toLocaleLowerCase("tr").replace(/[^a-zçğıöşü0-9½¼]+/g, " ").trim();
  // Kullanıcının arşiv üzerindeki tercihleri: favoriler ve düzenlemeler (orijinal liste değişmez, üzerine yazılır)
  const LKEY = "aurea.dietlib";
  let libDb = (() => { try { const d = JSON.parse(localStorage.getItem(LKEY)); if (d) return { fav: d.fav || [], edits: d.edits || {}, custom: d.custom || [] }; } catch {} return { fav: [], edits: {}, custom: [] }; })();
  const libSave = () => { try { localStorage.setItem(LKEY, JSON.stringify(libDb)); } catch {} };
  const isFav = (id) => libDb.fav.includes(id);
  // Düzenlenmişse kullanıcının hâli
  const libEff = (e) => { const x = libDb.edits[e.id]; return x ? { ...e, name: x.name || e.name, items: x.items || e.items, edited: true } : e; };
  // Kullanıcının kendi eklediği seçenekler (custom) arşivin başında, "Benim" etiketiyle
  const libItems = () => [...libDb.custom.map((c) => ({ ...c, items: c.items || [], weeks: [], custom: true })), ...((window.AureaDietLib && window.AureaDietLib.items) || []).map(libEff)];
  function libList(meal) {
    if (!window.AureaDietLib) return [];
    const q = libNorm(libQ);
    return libItems().filter((e) => e.meal === meal
      && (!libFav || isFav(e.id))
      && (!libWeek || e.weeks.some((x) => x.w === libWeek))
      && (!q || libNorm(e.name + " " + e.items.join(" ")).includes(q)));
  }
  function libEditForm(e) {
    const sh = AureaKit.open(`
      <form class="kit-form d-libform">
        <h3>${t("d.libEditTitle")}</h3>
        <label>${t("d.libName")}<input name="name" required value="${esc(e.name)}" /></label>
        <label>${t("d.libItems")}<textarea name="items" rows="8">${esc(e.items.join("\n"))}</textarea></label>
        ${e.custom ? `<label class="d-libdays">${t("d.libTimes")}<span><input name="times" type="number" min="1" max="7" step="1" inputmode="numeric" value="${e.times || ""}" placeholder="–" /> ${t("d.libTimesUnit")}</span></label>` : ""}
        ${e.custom ? "" : `<p class="cal-hint">${t("d.libEditHint")}</p>`}
        <div class="d-libform-actions">
          ${e.custom ? `<button type="button" class="btn-ghost danger" data-delc>${t("delete")}</button>` : e.edited ? `<button type="button" class="btn-ghost" data-reset>${t("d.libReset")}</button>` : "<span></span>"}
          <span><button type="button" class="btn-ghost" data-close>${t("cancel")}</button>
          <button class="btn-primary" type="submit">${t("save")}</button></span>
        </div>
      </form>`);
    const f = sh.querySelector("form");
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const name = f.elements.name.value.trim();
      const items = f.elements.items.value.split("\n").map((x) => x.trim()).filter(Boolean);
      if (!name) return;
      const c = e.custom && libDb.custom.find((x) => x.id === e.id);
      if (c) { const tm = Math.round(+f.elements.times.value) || 0; Object.assign(c, { name, items, times: tm >= 1 && tm <= 7 ? tm : null }); }
      else libDb.edits[e.id] = { name, items };
      libSave(); AureaKit.close(); render();
    };
    sh.querySelector("[data-close]").onclick = AureaKit.close;
    const r = sh.querySelector("[data-reset]");
    if (r) r.onclick = () => { delete libDb.edits[e.id]; libSave(); AureaKit.close(); render(); };
    const dc = sh.querySelector("[data-delc]");
    if (dc) dc.onclick = () => AureaKit.confirmDel(dc, () => { libDb.custom = libDb.custom.filter((x) => x.id !== e.id); libDb.fav = libDb.fav.filter((x) => x !== e.id); libSave(); AureaKit.close(); render(); });
  }
  // Arşive kendi seçeneklerini ekle: tek seçenek ya da yapıştırılan bir liste (diyetisyen yazısı gibi) → birden çok seçenek
  function libAddForm() {
    let mode = "one";
    const sh = AureaKit.open(`
      <form class="kit-form d-libform">
        <h3>${t("d.libNewTitle")}</h3>
        <div><span class="field-label">${t("d.libMeal")}</span>
          <div class="f-chips">${MEALS.map((k) => `<label><input type="radio" name="meal" value="${k}" ${k === libMeal ? "checked" : ""} /><span>${t("meal." + k)}</span></label>`).join("")}</div></div>
        <div class="k-seg d-libmode"><button type="button" class="on" data-mode="one">${t("d.libOne")}</button><button type="button" data-mode="list">${t("d.libList")}</button></div>
        <div data-pane="one">
          <label>${t("d.libName")}<input name="name" placeholder="${t("d.libNamePh")}" autocomplete="off" /></label>
          <label>${t("d.libItems")}<textarea name="items" rows="6" placeholder="${t("d.libItemsPh")}"></textarea></label>
          <label class="d-libdays">${t("d.libTimes")}<span><input name="times" type="number" min="1" max="7" step="1" inputmode="numeric" value="" placeholder="–" /> ${t("d.libTimesUnit")}</span></label>
        </div>
        <div data-pane="list" hidden>
          <label>${t("d.libPaste")}<textarea name="paste" rows="10" placeholder="${t("d.libPastePh")}"></textarea></label>
          <p class="cal-hint d-libparsed" aria-live="polite"></p>
        </div>
        <p class="sl-msg d-libmsg" role="alert"></p>
        <div class="d-libform-actions"><span></span>
          <span><button type="button" class="btn-ghost" data-close>${t("cancel")}</button>
          <button class="btn-primary" type="submit">${t("add")}</button></span>
        </div>
      </form>`);
    const f = sh.querySelector("form");
    // Yapıştırılan liste: boş satır ya da "YA DA" yeni seçenek; "2 GÜN"/"haftada 2" gün sayısı; büyük harfli satır başlık; diğer her satır bir madde
    const parsed = () => {
      const out = []; let cur = null;
      const flush = () => { if (cur && cur.items.length) out.push({ name: cur.name || cur.items[0].replace(/^\d+([.,/]\d+)?\s*\S*\s+/, "") || cur.items[0], items: cur.items, times: cur.times }); cur = null; };
      const start = () => (cur = cur || { name: "", items: [], times: null });
      String(f.elements.paste.value).split("\n").forEach((raw) => {
        const l = raw.trim().replace(/^[•●·▪◦*-]\s*/, "");
        if (!l || /^(ya da|veya|or)$/i.test(l)) { flush(); return; }
        const tm = l.match(/^(\d+)\s*(gün|gun|kez|kere|defa|x|days?)$/i) || l.match(/^haftada\s*(\d+)/i);
        if (tm) { if (cur && cur.items.length) flush(); start().times = +tm[1]; return; }
        if (/[A-ZÇĞİÖŞÜ]{3,}/.test(l) && l === l.toLocaleUpperCase("tr") && !/\d/.test(l)) { if (cur && cur.items.length) flush(); start().name = l.charAt(0) + l.slice(1).toLocaleLowerCase("tr"); return; }
        start().items.push(l);
      });
      flush();
      return out;
    };
    sh.querySelector(".d-libmode").onclick = (ev) => {
      const b = ev.target.closest("[data-mode]"); if (!b) return;
      mode = b.dataset.mode;
      sh.querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("on", x === b));
      sh.querySelectorAll("[data-pane]").forEach((x) => (x.hidden = x.dataset.pane !== mode));
    };
    f.elements.paste.addEventListener("input", () => {
      const l = parsed();
      sh.querySelector(".d-libparsed").textContent = l.length ? t("d.libParsed", { n: l.length, names: l.slice(0, 4).map((x) => x.name).join(", ") + (l.length > 4 ? "…" : "") }) : "";
    });
    sh.querySelector("[data-close]").onclick = AureaKit.close;
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const meal = (f.querySelector("input[name=meal]:checked") || {}).value || libMeal;
      let list = [];
      if (mode === "one") {
        const name = f.elements.name.value.trim();
        const items = f.elements.items.value.split("\n").map((x) => x.trim()).filter(Boolean);
        const tm = Math.round(+f.elements.times.value) || 0;
        if (name || items.length) list = [{ name: name || items[0], items, times: tm >= 1 && tm <= 7 ? tm : null }];
      } else list = parsed();
      if (!list.length) { sh.querySelector(".d-libmsg").textContent = t("d.libNothing"); return; }
      list.forEach((x) => libDb.custom.unshift({ id: "dc" + uid(), meal, name: x.name, items: x.items, times: x.times || null, at: Date.now() }));
      libSave(); libMeal = meal; libQ = ""; libWeek = 0; libFav = false; AureaKit.close(); render();
    };
  }
  function libShopForm(e) {
    const shop = window.AureaLists && AureaLists.shop;
    if (!shop || !shop.pick) return;
    shop.pick({ title: t("d.libShopTitle"), sub: e.name, groups: [{ label: "", lines: e.items.length ? e.items : [e.name] }], src: t("d.libShopSrc", { name: e.name }) });
  }

  function libraryCard(w) {
    const lib = window.AureaDietLib;
    if (!lib) return "";
    const have = new Set(MEALS.flatMap((k) => (optsOf(w)[k] || []).map((o) => k + "|" + libNorm(o.name))));
    const list = libList(libMeal);
    return `
      <section class="d-card d-lib">
        <div class="d-head"><h3>${t("d.libTitle")}</h3><button class="btn-primary" data-lib-new>＋ ${t("d.libNew")}</button></div>
        <p class="d-hint">${t("d.libHint", { week: weekLabel() })}</p>
        <div class="d-libtabs" role="tablist">
          ${MEALS.map((k) => `<button class="d-libchip ${k === libMeal ? "on" : ""}" data-lib-meal="${k}" role="tab" aria-selected="${k === libMeal}">${t("meal." + k)} <small>${libList(k).length}</small></button>`).join("")}
        </div>
        <div class="d-libweeks">
          <button class="d-libchip sm d-libfavchip ${libFav ? "on" : ""}" data-lib-favf aria-pressed="${libFav}">♥ ${t("d.libFavs")} <small>${libDb.fav.length}</small></button>
          <button class="d-libchip sm ${libWeek ? "" : "on"}" data-lib-week="0">${t("d.libAllWeeks")}</button>
          ${lib.weeks.map((n) => `<button class="d-libchip sm ${libWeek === n ? "on" : ""}" data-lib-week="${n}">${t("d.libWeek", { n })}</button>`).join("")}
        </div>
        <input class="d-libsearch" type="search" data-lib-q value="${esc(libQ)}" placeholder="${t("d.libSearch")}" aria-label="${t("d.libSearch")}" />
        ${list.length ? `<div class="d-libgrid">${list.map((e) => {
          const added = have.has(e.meal + "|" + libNorm(e.name));
          return `
          <div class="d-opt d-libopt">
            <div class="d-opt-top"><b>${esc(e.name)}${e.edited ? ` <small class="d-libedited">${t("d.libEdited")}</small>` : ""}</b>
              <span class="d-libtools">
                <button class="bubble-btn d-libfav ${isFav(e.id) ? "on" : ""}" data-lib-fav="${e.id}" aria-pressed="${isFav(e.id)}" title="${t(isFav(e.id) ? "d.libUnfav" : "d.libFav")}" aria-label="${t(isFav(e.id) ? "d.libUnfav" : "d.libFav")}">${isFav(e.id) ? "♥" : "♡"}</button>
                <button class="bubble-btn" data-lib-edit="${e.id}" title="${t("edit")}" aria-label="${t("edit")}">✎</button>
              </span></div>
            ${e.items.length ? `<ul class="d-opt-items">${e.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
            <div class="d-libfoot">
              <div class="d-libtags">${e.custom ? `<span class="d-libmine">${t("d.libMine")}${e.times ? ` · ${t("d.libDays", { n: e.times })}` : ""}</span>` : ""}${e.weeks.map((x) => `<span>${t("d.libWeek", { n: x.w })}${x.times ? ` · ${t("d.libDays", { n: x.times })}` : ""}</span>`).join("")}</div>
              <span class="d-libbtns"><button class="btn-ghost d-libadd" data-lib-shop="${e.id}">🛒 ${t("d.libShop")}</button>
              ${added ? `<span class="d-libadded">${t("d.libAdded")}</span>` : `<button class="btn-ghost d-libadd" data-lib-add="${e.id}">${t("d.libAdd")}</button>`}</span>
            </div>
          </div>`;
        }).join("")}</div>` : `<p class="d-empty">${t("d.libNone")}</p>`}
      </section>`;
  }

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
  function render() { renderMain(); renderLib(); }
  // Diyet arşivi artık ayrı sekmede: seçili hafta çubuğu + arşiv kartı
  function renderLib() {
    if (!libRoot) return;
    if (window.__dietLib) { libMeal = window.__dietLib.meal || libMeal; libQ = window.__dietLib.q || ""; libWeek = 0; libFav = false; delete window.__dietLib; }
    libRoot.innerHTML = libraryCard(getWeek());
  }
  function renderMain() {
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
      ${`

      ${optionsCard(w, prevWeek)}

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
                <div class="d-dayhead"><b>${name}${[1, 3, 6].includes(i) ? ` <span class="mp-star" aria-label="${t("mp.star")}" title="${t("mp.star")}">★</span>` : ""}</b><span>${date.toLocaleDateString(I18N.locale(), { day: "numeric", month: "short" })}${isToday ? ` · ${t("d.today")}` : ""}</span></div>
                ${MEALS.map((k) => `
                  <div class="d-meal">
                    <span>${t("meal." + k)}</span>
                    <div class="d-mealin">
                      <textarea rows="1" data-day="${i}" data-meal="${k}" placeholder="–" aria-label="${name} ${t("meal." + k)}">${esc(typeof day[k] === "string" ? day[k] : "")}</textarea>
                      ${pickSelect(w, i, k)}
                    </div>
                  </div>`).join("")}
              </div>`;
          }).join("")}
        </div>
      </section>

      <section class="d-card">
        <div class="d-head"><h3>${t("d.notes")}</h3></div>
        <textarea class="d-notes" data-notes rows="4" placeholder="${t("d.notesPlaceholder")}">${esc(w.notes || "")}</textarea>
      </section>

      <section class="d-card d-dietlist">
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
      </section>`}`;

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
  const on = (type, fn) => [root, libRoot].forEach((r) => r && r.addEventListener(type, fn));
  on("input", (e) => {
    const el = e.target;
    if ("libQ" in el.dataset) {
      libQ = el.value;
      const pos = el.selectionStart;
      render();
      const inp = (libRoot || root).querySelector("[data-lib-q]");
      if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch {} }
      return;
    }
    const optEl = el.closest("[data-opt]");
    if (optEl && el.dataset.f) {
      const w = getWeek(true);
      const k = el.closest("[data-meal]").dataset.meal;
      const o = ((w.options || {})[k] || []).find((x) => x.id === optEl.dataset.opt);
      if (!o) return;
      if (el.dataset.f === "times") { const n = parseInt(el.value, 10); o.times = n > 0 ? n : null; }
      else o[el.dataset.f] = el.value;
      if (el.tagName === "TEXTAREA") autoGrow(el);
      save();
      return;
    }
    if (el.tagName !== "TEXTAREA" || el.dataset.paste !== undefined) return;
    autoGrow(el);
    const w = getWeek(true);
    if ("notes" in el.dataset) w.notes = el.value;
    else {
      w.days[el.dataset.day] = w.days[el.dataset.day] || {};
      w.days[el.dataset.day][el.dataset.meal] = el.value;
    }
    save();
  });

  on("change", async (e) => {
    const sel = e.target.closest("[data-pick-day]");
    if (sel) {
      const w = getWeek(true);
      const i = sel.dataset.pickDay;
      w.days[i] = w.days[i] || {};
      w.days[i].picks = w.days[i].picks || {};
      if (sel.value) w.days[i].picks[sel.dataset.pickMeal] = sel.value; else delete w.days[i].picks[sel.dataset.pickMeal];
      save(); render();
      return;
    }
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

  on("click", async (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.week !== undefined) {
      week = btn.dataset.week === "0" ? mondayOf(new Date()) : addDays(week, 7 * +btn.dataset.week);
      render();
    } else if (btn.dataset.libMeal) {
      libMeal = btn.dataset.libMeal; render();
    } else if (btn.dataset.libWeek !== undefined) {
      libWeek = +btn.dataset.libWeek; render();
    } else if ("libNew" in btn.dataset) {
      libAddForm();
    } else if ("libFavf" in btn.dataset) {
      libFav = !libFav; render();
    } else if (btn.dataset.libFav) {
      const id = btn.dataset.libFav;
      libDb.fav = isFav(id) ? libDb.fav.filter((x) => x !== id) : [...libDb.fav, id];
      libSave(); render();
    } else if (btn.dataset.libEdit) {
      const e = libItems().find((x) => x.id === btn.dataset.libEdit);
      if (e) libEditForm(e);
    } else if (btn.dataset.libShop) {
      const e = libItems().find((x) => x.id === btn.dataset.libShop);
      if (e) libShopForm(e);
    } else if (btn.dataset.libAdd) {
      const e = libItems().find((x) => x.id === btn.dataset.libAdd);
      if (!e) return;
      const w = getWeek(true);
      w.options = w.options || {};
      const times = e.custom ? e.times || null : e.weeks[e.weeks.length - 1].times; // en son haftadaki gün sayısı
      (w.options[e.meal] = w.options[e.meal] || []).push({ id: uid(), name: e.name, detail: e.items.join("\n"), times });
      save(); render();
    } else if ("copyPrev" in btn.dataset) {
      const prev = db.weeks[keyOf(addDays(week, -7))];
      const w = getWeek(true);
      w.days = JSON.parse(JSON.stringify(prev.days));
      Object.values(w.days).forEach((d) => delete d.picks); // geçen haftanın seçimleri bu haftaya sayılmasın
      save();
      render();
    } else if ("optsEdit" in btn.dataset) {
      editingOpts = !editingOpts;
      if (!editingOpts) { // boş adlı seçenekleri temizle
        const w = getWeek(true);
        MEALS.forEach((k) => { if (w.options && w.options[k]) w.options[k] = w.options[k].filter((o) => o.name.trim() || (o.detail || "").trim()); });
        save();
      }
      render();
    } else if ("copyOpts" in btn.dataset) {
      const prev = db.weeks[keyOf(addDays(week, -7))];
      const w = getWeek(true);
      w.options = {};
      MEALS.forEach((k) => { w.options[k] = ((prev.options || {})[k] || []).map((o) => ({ ...o, id: uid() })); });
      save(); render();
    } else if (btn.dataset.optAdd) {
      const w = getWeek(true);
      w.options = w.options || {};
      (w.options[btn.dataset.optAdd] = w.options[btn.dataset.optAdd] || []).push({ id: uid(), name: "", detail: "", times: null });
      save(); render();
      const inputs = root.querySelectorAll(`[data-meal="${btn.dataset.optAdd}"] [data-f="name"]`);
      if (inputs.length) inputs[inputs.length - 1].focus();
    } else if ("optDel" in btn.dataset) {
      const w = getWeek(true);
      const k = btn.closest("[data-meal]").dataset.meal, id = btn.closest("[data-opt]").dataset.opt;
      w.options[k] = (w.options[k] || []).filter((o) => o.id !== id);
      Object.values(w.days || {}).forEach((d) => { if (d.picks && d.picks[k] === id) delete d.picks[k]; });
      save(); render();
    } else if (btn.dataset.pasteGo) {
      const k = btn.dataset.pasteGo;
      const ta = root.querySelector(`[data-paste="${k}"]`);
      const found = parseOptions(ta ? ta.value : "");
      if (!found.length) return;
      const w = getWeek(true);
      w.options = w.options || {};
      (w.options[k] = w.options[k] || []).push(...found.map((o) => ({ id: uid(), ...o })));
      save(); render();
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
  // Tabak fikirlerinden seçili haftanın öğün seçeneklerine ekleme
  window.AureaDietAdd = {
    weekLabel,
    add(meal, name, detail) {
      const w = getWeek(true);
      w.options = w.options || {};
      const list = (w.options[meal] = w.options[meal] || []);
      if (list.some((o) => libNorm(o.name) === libNorm(name))) return false;
      list.push({ id: uid(), name, detail });
      save(); return true;
    },
  };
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
  const weekOf = (dateKey) => { const [y, m, d] = dateKey.split("-").map(Number); return db.weeks[keyOf(mondayOf(new Date(y, m - 1, d)))]; };
  // Asistan için: ekranda gösterilen haftanın seçenekleri (Diyet sayfasında başka hafta açıksa o hafta)
  const optFind = (meal, id) => ((getWeek(true).options || {})[meal] || []).find((o) => o.id === id);
  function showOpts() {
    const el = root.querySelector(".d-opts");
    if (el) el.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  window.AureaDiet = {
    meals: MEALS,
    optCount: () => MEALS.reduce((a, k) => a + ((getWeek().options || {})[k] || []).filter((o) => o.name || o.detail).length, 0),
    // Bütün haftalık seçenekleri ve günlere işaretlenen seçimleri siler
    clearOptions() {
      const w = getWeek(true), n = this.optCount();
      w.options = {};
      Object.values(w.days || {}).forEach((d) => { if (d) delete d.picks; });
      save(); render();
      return n;
    },
    optStart() {
      if (location.hash !== "#foodlog") location.hash = "foodlog";
      editingOpts = true; render();
      setTimeout(showOpts, 60);
    },
    optNew(meal) {
      const w = getWeek(true);
      w.options = w.options || {};
      const o = { id: uid(), name: "", detail: "", times: null };
      (w.options[meal] = w.options[meal] || []).push(o);
      save(); render();
      return o.id;
    },
    optSet(meal, id, patch) {
      const o = optFind(meal, id); if (!o) return false;
      Object.assign(o, patch); save(); render();
      const el = root.querySelector(`[data-opt="${id}"]`);
      if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return true;
    },
    optRemove(meal, id) {
      const w = getWeek(true);
      if (w.options && w.options[meal]) w.options[meal] = w.options[meal].filter((o) => o.id !== id);
      save(); render();
    },
    optEnd() {
      editingOpts = false;
      const w = getWeek(true);
      MEALS.forEach((k) => { if (w.options && w.options[k]) w.options[k] = w.options[k].filter((o) => o.name.trim() || (o.detail || "").trim()); });
      save(); render();
    },
    // O haftanın seçenekleri, kaçar kez yendikleriyle
    options(dateKey) {
      const w = weekOf(dateKey);
      const out = {};
      MEALS.forEach((k) => { out[k] = (optsOf(w)[k] || []).filter((o) => o.name).map((o) => ({ id: o.id, name: o.name, detail: o.detail || "", items: detailItems(o.detail), times: o.times || null, used: usedCount(w, k, o.id) })); });
      return out;
    },
    pick(dateKey, meal, id) {
      const day = dayRef(dateKey, true);
      day.picks = day.picks || {};
      day.picks[meal] = id;
      save(); render();
      return true;
    },
    get: (dateKey) => ({ ...(dayRef(dateKey, false) || {}) }),
    // Bir öğünü (ya da meal yoksa bütün öğünleri) boşaltır; seçenek işaretini de kaldırır
    clear(dateKey, meal) {
      const day = dayRef(dateKey, false);
      if (!day) return 0;
      let n = 0;
      (meal ? [meal] : MEALS).forEach((k) => {
        n += (day[k] || "").split("\n").filter((x) => x.trim()).length;
        delete day[k];
        if (day.picks) delete day.picks[k];
      });
      save(); render();
      return n;
    },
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
  if (location.hash === "#foodlog" || location.hash === "#dietlib") render();
})();
