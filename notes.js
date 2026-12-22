// ---------- Notlar: sınırsız not, zengin metin (yazı tipi, boyut, kalın, eğik, altı çizili, maddeler…) ----------
// localStorage "aurea.notes": { notes: [{ id, title, html, text, pin, created, at }] }
// Yazdıkça kendiliğinden kaydedilir. Yapıştırılan içerik temizlenir (script, olay öznitelikleri vb. atılır).
(() => {
  const K = AureaKit, esc = K.esc;
  const root = document.getElementById("notes-root");
  if (!root) return;
  const S = K.store("aurea.notes", { notes: [] });
  const db = S.data;
  if (!Array.isArray(db.notes)) db.notes = [];

  let cur = null, q = "", timer = null, savedRange = null;
  let sideHidden = false; try { sideHidden = localStorage.getItem("aurea.notes.side") === "hidden"; } catch {}

  const FONTS = [
    ["sans", "Inter, -apple-system, sans-serif"],
    ["serif", "'Cormorant Garamond', Georgia, serif"],
    ["classic", "Georgia, 'Times New Roman', serif"],
    ["hand", "Caveat, 'Bradley Hand', cursive"],
    ["mono", "'Courier New', ui-monospace, monospace"],
  ];
  const SIZES = [["2", "s"], ["3", "m"], ["4", "l"], ["5", "xl"], ["6", "xxl"]];
  const BLOCKS = [["p", "p"], ["h2", "h1"], ["h3", "h2"], ["blockquote", "quote"]];
  // ---- Renk paneli (Word gibi): tema renkleri + açık/koyu tonları, standart renkler, son kullanılanlar,
  //      kendi paletlerin (db.palettes) ve renk kodu ile özel renk ----
  const AUTO = "#2a1f22";
  const THEME = ["#ffffff", "#000000", "#7b1e3a", "#b0476a", "#e8a0b4", "#857479", "#2f5a8a", "#2f6b4f", "#b4631c", "#6b3fa0"];
  const STANDARD = ["#c00000", "#ff0000", "#ffc000", "#ffff00", "#92d050", "#00b050", "#00b0f0", "#0070c0", "#002060", "#7030a0"];
  const MARKS = ["#fff3a8", "#ffe08a", "#f7d6e0", "#f4b6c8", "#d8f0dc", "#b9e4c2", "#d7e8fb", "#b8d4f5", "#e6dcf5", "#ffd9b3"];
  if (!Array.isArray(db.palettes)) db.palettes = [{ id: "mine", name: "", colors: [] }];
  if (!Array.isArray(db.recent)) db.recent = [];
  let editPal = null;
  const hex2 = (h) => { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map((c) => c + c).join(""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const toHex = (rgb) => "#" + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  const mix = (h, p) => toHex(hex2(h).map((v) => (p > 0 ? v + (255 - v) * p : v * (1 + p)))); // p>0 açık, p<0 koyu
  const normHex = (v) => { v = String(v || "").trim().replace(/^#?/, "#").toLowerCase(); return /^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(v) ? (v.length === 4 ? toHex(hex2(v)) : v) : ""; };
  const sw = (c, extra = "") => `<button type="button" class="n-sw" data-pick="${c}" style="background:${c}" title="${c}" aria-label="${c}">${extra}</button>`;
  function colorPanel(mode) {
    const base = mode === "mark" ? MARKS : THEME;
    const tints = mode === "mark" ? [0] : [0, 0.8, 0.6, 0.4, -0.25, -0.5];
    const palName = (p, i) => p.name || (i === 0 ? t("n.myColors") : t("n.palette") + " " + (i + 1));
    return `
      <div class="n-cp">
        <button type="button" class="n-cpauto" data-pick="auto"><span class="n-sw ${mode === "mark" ? "none" : ""}" style="background:${mode === "mark" ? "transparent" : "var(--ink)"}"></span>${t(mode === "mark" ? "n.noFill" : "n.autoColor")}</button>
        <small>${t("n.themeColors")}</small>
        <div class="n-cpgrid">${tints.map((p, r) => base.map((c) => sw(!p ? c : c === "#ffffff" ? mix(c, -[0, .05, .15, .25, .35, .5][r]) : c === "#000000" ? mix(c, [0, .5, .35, .25, .15, .05][r]) : mix(c, p))).join("")).join("")}</div>
        ${mode === "mark" ? "" : `<small>${t("n.stdColors")}</small><div class="n-cpgrid">${STANDARD.map((c) => sw(c)).join("")}</div>`}
        ${db.recent.length ? `<small>${t("n.recent")}</small><div class="n-cpgrid">${db.recent.slice(0, 10).map((c) => sw(c)).join("")}</div>` : ""}
        ${db.palettes.map((p, i) => `<div class="n-pal ${editPal === p.id ? "editing" : ""}">
          <div class="n-palhead">${editPal === p.id ? `<input class="n-palname" data-palname="${p.id}" value="${esc(palName(p, i))}" aria-label="${t("n.paletteName")}" />` : `<small>${esc(palName(p, i))}</small>`}
            <span><button type="button" class="n-palbtn" data-paledit="${p.id}" title="${t("n.editPalette")}" aria-label="${t("n.editPalette")}">${editPal === p.id ? "✓" : "✎"}</button>${editPal === p.id && db.palettes.length > 1 ? `<button type="button" class="n-palbtn" data-paldel="${p.id}" title="${t("n.delPalette")}" aria-label="${t("n.delPalette")}">🗑</button>` : ""}</span></div>
          <div class="n-cpgrid">${p.colors.map((c) => editPal === p.id ? `<button type="button" class="n-sw del" data-palrm="${p.id}|${c}" style="background:${c}" title="${t("delete")}" aria-label="${t("delete")} ${c}">✕</button>` : sw(c)).join("")}
            <button type="button" class="n-sw add" data-paladd="${p.id}" title="${t("n.addToPalette")}" aria-label="${t("n.addToPalette")}">＋</button></div>
        </div>`).join("")}
        <button type="button" class="n-palnew" data-palnew>＋ ${t("n.newPalette")}</button>
        <div class="n-cphex">
          <input type="color" data-hexpick value="${db.recent[0] || "#7b1e3a"}" aria-label="${t("n.pickColor")}" />
          <input class="n-hexin" data-hexin value="${db.recent[0] || "#7b1e3a"}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="${t("n.hexCode")}" placeholder="#7b1e3a" />
          <button type="button" class="btn-primary n-hexok" data-hexapply>${t("n.apply")}</button>
        </div>
        <p class="n-cphint">${t("n.paletteHint")}</p>
      </div>`;
  }
  function fillPop(mode) { const box = root.querySelector(`[data-box="${mode}"]`); if (box) { const h = box.querySelector("[data-hexin]"); const keep = h ? h.value : ""; box.innerHTML = colorPanel(mode); if (keep) { box.querySelector("[data-hexin]").value = keep; const n = normHex(keep); if (n) box.querySelector("[data-hexpick]").value = n; } } }
  function applyColor(mode, c) {
    if (mode === "mark") exec("hiliteColor", c === "auto" ? "transparent" : c);
    else {
      exec("foreColor", c === "auto" ? AUTO : c);
      // "Otomatik": açık/koyu temaya uysun diye sabit rengi kaldır
      if (c === "auto") { body().querySelectorAll("[style]").forEach((el) => { if (el.style.color === "rgb(42, 31, 34)") el.style.removeProperty("color"); if (!el.getAttribute("style")) el.removeAttribute("style"); }); saveSoon(); }
    }
    if (c !== "auto") { db.recent = [c, ...db.recent.filter((x) => x !== c)].slice(0, 10); S.save(); }
    root.querySelectorAll(".n-popbox").forEach((p) => { p.hidden = true; });
  }

  const stripText = (html) => { const d = document.createElement("div"); d.innerHTML = html; d.querySelectorAll("li,p,div,h2,h3,blockquote,ul,ol,br").forEach((n) => { n.before(" "); n.append(" "); }); return d.textContent.replace(/\s+/g, " ").trim(); };
  // ---- "Eklenebilecekler" sayfasını bir nota aktar (bir kez; sabit kimlik sayesinde tekrar oluşmaz) ----
  // Bölüm başlıkları başlık, maddeler işaretli/işaretsiz kontrol listesi olarak aktarılır. Eski veri ("aurea.ideas") silinmez.
  const IDEAS_NOTE = "aurea-ideas";
  (function migrateIdeas() {
    let done = false; try { done = localStorage.getItem("aurea.ideasNote") === "1"; } catch {}
    if (done || db.notes.some((n) => n.id === IDEAS_NOTE)) return;
    let d = null; try { d = JSON.parse(localStorage.getItem("aurea.ideas")); } catch {}
    if (!d || !Array.isArray(d.sections)) return;
    const html = d.sections.map((sec) => `<h3>${esc(sec.title || "")}</h3>` + ((sec.items || []).length
      ? `<ul class="n-check">${sec.items.map((i) => `<li${i.done ? ' class="done"' : ""}>${esc(i.text || "").replace(/\n/g, "<br>")}</li>`).join("")}</ul>` : "<p><br></p>")).join("");
    // Doğrulama: her başlık ve her madde notta birebir var mı, işaretler korunmuş mu
    const box = document.createElement("div"); box.innerHTML = html;
    const txt = box.textContent, sq = (x) => String(x || "").replace(/\s+/g, "");
    const ok = d.sections.every((sec) => txt.includes(sec.title || "") && (sec.items || []).every((i) => sq(txt).includes(sq(i.text))))
      && box.querySelectorAll(".n-check > li").length === d.sections.reduce((a, sec) => a + (sec.items || []).length, 0)
      && box.querySelectorAll(".n-check > li.done").length === d.sections.reduce((a, sec) => a + (sec.items || []).filter((i) => i.done).length, 0);
    if (!ok) return;
    const now = Date.now();
    db.notes.push({ id: IDEAS_NOTE, title: "Eklenebilecekler", html, text: stripText(html), pin: false, created: now, at: now });
    S.save();
    let saved = null; try { saved = JSON.parse(localStorage.getItem("aurea.notes")); } catch {}
    if (saved && Array.isArray(saved.notes) && saved.notes.some((n) => n.id === IDEAS_NOTE && n.html === html)) {
      try { localStorage.setItem("aurea.ideasNote", "1"); } catch {}
    }
  })();
  // Aktarım doğrulandıysa iPhone'da eski sayfa gizlenir
  { let f = false; try { f = localStorage.getItem("aurea.ideasNote") === "1"; } catch {}
    if (f || db.notes.some((n) => n.id === IDEAS_NOTE)) document.documentElement.classList.add("ideas-moved"); }

  const fmtDate = (ms) => {
    const d = new Date(ms), now = new Date();
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(I18N.locale(), { hour: "2-digit", minute: "2-digit" });
    return d.toLocaleDateString(I18N.locale(), { day: "numeric", month: "short", ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
  };

  // ---- yapıştırılan HTML'i temizle: sadece metin biçimleri kalsın ----
  const OK_TAGS = new Set(["B", "STRONG", "I", "EM", "U", "S", "STRIKE", "DEL", "P", "DIV", "BR", "SPAN", "FONT", "UL", "OL", "LI", "H1", "H2", "H3", "H4", "BLOCKQUOTE", "HR", "A", "SUB", "SUP", "MARK"]);
  const OK_CSS = ["font-weight", "font-style", "text-decoration", "text-decoration-line", "color", "background-color", "font-family", "font-size", "text-align"];
  function clean(html) {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
    const box = doc.body.firstElementChild;
    const walk = (el) => {
      [...el.children].forEach((c) => {
        if (!OK_TAGS.has(c.tagName)) {
          if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|LINK|META|TITLE|svg|IMG|VIDEO|AUDIO|CANVAS|FORM|INPUT|BUTTON|TEXTAREA|SELECT)$/i.test(c.tagName)) { c.remove(); return; }
          walk(c); c.replaceWith(...c.childNodes); return;
        }
        [...c.attributes].forEach((a) => {
          const n = a.name.toLowerCase();
          if (n === "style") {
            const keep = OK_CSS.map((p) => (c.style.getPropertyValue(p) ? `${p}:${c.style.getPropertyValue(p)}` : "")).filter(Boolean).join(";");
            if (keep) c.setAttribute("style", keep); else c.removeAttribute("style");
          } else if (n === "href" && c.tagName === "A" && /^https?:/i.test(a.value)) {
            // güvenli link kalsın
          } else if (n === "class" && /^n-check$|^done$/.test(a.value)) {
            // kendi kontrol listemiz
          } else if (!(c.tagName === "FONT" && (n === "face" || n === "size" || n === "color"))) c.removeAttribute(a.name);
        });
        walk(c);
      });
    };
    walk(box);
    return box.innerHTML;
  }

  const sorted = () => db.notes.slice().sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at);

  function listHTML() {
    const f = q.trim().toLocaleLowerCase("tr");
    const list = sorted().filter((n) => !f || (n.title + " " + n.text).toLocaleLowerCase("tr").includes(f));
    if (!db.notes.length) return "";
    if (!list.length) return `<div class="n-empty"><p>${t("n.noMatch")}</p></div>`;
    return list.map((n) => `<div class="n-itemwrap"><button class="n-item ${cur && cur.id === n.id ? "on" : ""}" data-nopen="${n.id}">
        <b>${n.pin ? `<span class="n-pin">📌</span>` : ""}${esc(n.title || t("n.untitled"))}</b>
        <small><span>${fmtDate(n.at)}</span>${esc((n.text || "").slice(0, 90))}</small>
      </button><button class="n-x" data-nxdel="${n.id}" title="${t("delete")}" aria-label="${t("delete")}: ${esc(n.title || t("n.untitled"))}">✕</button></div>`).join("");
  }
  function renderList() {
    const l = root.querySelector(".n-list");
    if (l) l.innerHTML = listHTML();
    const c = root.querySelector(".n-count");
    if (c) c.textContent = db.notes.length;
  }

  const tb = (cmd, label, title, cls = "") => `<button type="button" class="n-tb ${cls}" data-cmd="${cmd}" title="${t(title)}" aria-label="${t(title)}">${label}</button>`;
  function editorHTML(n) {
    return `
      <div class="n-edhead">
        <button class="back n-back" data-nback><span>‹</span> <b>${t("n.title")}</b></button>
        <button type="button" class="n-sidetoggle" data-nside aria-pressed="${!sideHidden}" title="${t(sideHidden ? "n.showList" : "n.hideList")}" aria-label="${t(sideHidden ? "n.showList" : "n.hideList")}">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>${sideHidden ? "" : `<path d="M5.5 8h1.5M5.5 11h1.5M5.5 14h1.5" stroke-linecap="round"/>`}</svg>
          <span>${t(sideHidden ? "n.showList" : "n.hideList")}</span></button>
        <div class="n-edtools">
          <label class="n-homepin"><input type="checkbox" data-npin ${n.pin ? "checked" : ""} /> <span>📌 ${t("n.pinHome")}</span></label>
          <button class="bubble-btn del" data-ndel title="${t("delete")}" aria-label="${t("delete")}">✕</button>
        </div>
      </div>
      <div class="n-toolbar" role="toolbar">
        <select class="n-sel" data-font aria-label="${t("n.font")}" title="${t("n.font")}">
          <option value="">${t("n.font")}</option>
          ${FONTS.map(([k, f]) => `<option value="${esc(f)}" style="font-family:${esc(f)}">${t("n.f." + k)}</option>`).join("")}
        </select>
        <select class="n-sel" data-size aria-label="${t("n.size")}" title="${t("n.size")}">
          <option value="">${t("n.size")}</option>
          ${SIZES.map(([v, k]) => `<option value="${v}">${t("n.s." + k)}</option>`).join("")}
        </select>
        <select class="n-sel" data-block aria-label="${t("n.style")}" title="${t("n.style")}">
          ${BLOCKS.map(([v, k]) => `<option value="${v}">${t("n.b." + k)}</option>`).join("")}
        </select>
        <span class="n-sep"></span>
        ${tb("bold", "<b>B</b>", "n.bold")}${tb("italic", "<i>I</i>", "n.italic")}${tb("underline", "<u>U</u>", "n.underline")}${tb("strikeThrough", "<s>S</s>", "n.strike")}
        <span class="n-sep"></span>
        <span class="n-pop"><button type="button" class="n-tb" data-pop="color" title="${t("n.color")}" aria-label="${t("n.color")}"><span class="n-a">A</span></button>
          <span class="n-popbox" data-box="color" hidden></span></span>
        <span class="n-pop"><button type="button" class="n-tb" data-pop="mark" title="${t("n.mark")}" aria-label="${t("n.mark")}"><span class="n-hl">ab</span></button>
          <span class="n-popbox" data-box="mark" hidden></span></span>
        <span class="n-sep"></span>
        ${tb("insertUnorderedList", "•≡", "n.bullets")}${tb("insertOrderedList", "1≡", "n.numbers")}${tb("check", "☑", "n.check")}
        ${tb("outdent", "⇤", "n.outdent")}${tb("indent", "⇥", "n.indent")}
        <span class="n-sep"></span>
        ${tb("justifyLeft", `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg>`, "n.left")}${tb("justifyCenter", `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg>`, "n.center")}${tb("justifyRight", `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M10 10h10M4 14h16M10 18h10"/></svg>`, "n.right")}${tb("justifyFull", `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 10h16M4 14h16M4 18h16"/></svg>`, "n.justify")}
        <span class="n-sep"></span>
        ${tb("insertHorizontalRule", "―", "n.hr")}${tb("removeFormat", "⌫", "n.clear")}${tb("undo", "↶", "n.undo")}${tb("redo", "↷", "n.redo")}
      </div>
      <input class="n-titlein" data-ntitle value="${esc(n.title)}" placeholder="${t("n.titlePh")}" autocomplete="off" />
      <div class="n-body" contenteditable="true" spellcheck="true" data-placeholder="${t("n.bodyPh")}">${n.html || ""}</div>
      <div class="n-foot"><span class="n-words"></span><span class="n-saved" aria-live="polite"></span></div>`;
  }

  // Apple Notlar gibi: not yazarken soldaki listeyi kapat/aç (tercih hatırlanır)
  function applySide() {
    const lay = root.querySelector(".n-layout"); if (!lay) return;
    lay.classList.toggle("n-sidehid", !!(cur && sideHidden));
    const b = root.querySelector("[data-nside]"); if (!b) return;
    const lbl = t(sideHidden ? "n.showList" : "n.hideList");
    b.setAttribute("aria-pressed", String(!sideHidden)); b.title = lbl; b.setAttribute("aria-label", lbl);
    b.querySelector("span").textContent = lbl;
    b.querySelector("svg").innerHTML = `<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>${sideHidden ? "" : `<path d="M5.5 8h1.5M5.5 11h1.5M5.5 14h1.5" stroke-linecap="round"/>`}`;
  }
  function render() {
    root.innerHTML = `
      <div class="n-layout ${cur ? "n-open" : ""} ${cur && sideHidden ? "n-sidehid" : ""}">
        <aside class="n-side">
          <div class="n-sidehead">
            <input class="search n-search" type="search" data-nq value="${esc(q)}" placeholder="${t("n.search")}" />
            <button class="btn-primary n-new" data-nnew title="${t("n.new")}">＋ ${t("n.new")}</button>
          </div>
          <div class="n-list">${listHTML()}</div>
        </aside>
        <section class="n-editor">${cur ? editorHTML(cur) : `<div class="n-empty big"><p>${t(db.notes.length ? "n.pick" : "n.empty")}</p><button class="btn-primary" data-nnew>＋ ${t("n.new")}</button></div>`}</section>
      </div>`;
    if (cur) wireEditor();
  }

  function body() { return root.querySelector(".n-body"); }
  function updateWords() {
    const w = root.querySelector(".n-words");
    if (!w || !cur) return;
    const n = (cur.text.match(/\S+/g) || []).length;
    w.textContent = t("n.words", { n }) + " · " + fmtDate(cur.at);
  }
  function saveNow() {
    if (!cur) return;
    const b = body();
    if (b) { if (b.querySelector("[style*='color']")) cleanInk(); cur.html = b.innerHTML; cur.text = stripText(cur.html); }
    cur.at = Date.now();
    S.save(); renderList(); updateWords(); if (cur.pin) renderHome();
    const s = root.querySelector(".n-saved");
    if (s) { s.textContent = "✓ " + t("n.saved"); clearTimeout(s._h); s._h = setTimeout(() => { s.textContent = ""; }, 1500); }
  }
  const saveSoon = () => { clearTimeout(timer); timer = setTimeout(saveNow, 400); };

  // Boş not açık bırakılıp başka yere geçilirse silinsin
  function dropIfEmpty() {
    if (cur && !cur.title.trim() && !(cur.text || "").trim()) { db.notes = db.notes.filter((n) => n.id !== cur.id); S.save(); }
  }
  function open(id) {
    clearTimeout(timer); if (cur) saveNow();
    if (cur && cur.id !== id) dropIfEmpty();
    cur = db.notes.find((n) => n.id === id) || null;
    render();
  }
  function create() {
    clearTimeout(timer); if (cur) { saveNow(); dropIfEmpty(); }
    const n = { id: K.uid(), title: "", html: "", text: "", pin: false, created: Date.now(), at: Date.now() };
    db.notes.push(n); S.save(); cur = n; render();
    root.querySelector("[data-ntitle]").focus();
  }

  // ---- düzenleyici ----
  function restore() {
    const b = body();
    if (!b) return;
    const s = getSelection();
    if (s.rangeCount && b.contains(s.anchorNode)) return; // imleç zaten notta
    b.focus();
    if (savedRange) { s.removeAllRanges(); s.addRange(savedRange); }
  }
  function exec(cmd, val = null) {
    restore();
    document.execCommand("styleWithCSS", false, /^(fontName|fontSize|foreColor|hiliteColor)$/.test(cmd));
    const b = body(), sel = getSelection();
    const here = () => { const n = sel.anchorNode; return n ? (n.nodeType === 1 ? n : n.parentElement) : null; };
    const list = () => { const n = here(); const l = n && n.closest("ul,ol"); return l && b.contains(l) ? l : null; };
    if (cmd === "check") {
      const l = list();
      if (l && l.classList.contains("n-check")) { l.classList.remove("n-check"); l.querySelectorAll(":scope > li.done").forEach((li) => li.classList.remove("done")); }
      else if (l) {
        // madde / numaralı listeyi kontrol listesine çevir
        const ul = document.createElement("ul"); ul.className = "n-check";
        while (l.firstChild) ul.appendChild(l.firstChild);
        l.replaceWith(ul);
      } else {
        // bulunduğun satırı yeni bir kontrol listesine çevir (üstteki listeyle birleşmesin)
        let blk = here();
        while (blk && blk !== b && blk.parentElement !== b) blk = blk.parentElement;
        if (!blk || blk === b || !/^(P|DIV|H2|H3|BLOCKQUOTE)$/.test(blk.tagName) || blk.querySelector("ul,ol")) {
          document.execCommand("insertHTML", false, '<ul class="n-check"><li id="n-new-li"><br></li></ul>');
          const li = b.querySelector("#n-new-li");
          if (li) { li.removeAttribute("id"); const r = document.createRange(); r.selectNodeContents(li); r.collapse(true); sel.removeAllRanges(); sel.addRange(r); }
          blk = null;
        }
        if (blk) {
          const ul = document.createElement("ul"), li = document.createElement("li");
          ul.className = "n-check";
          while (blk.firstChild) li.appendChild(blk.firstChild);
          if (!li.textContent) li.innerHTML = "<br>";
          ul.appendChild(li); blk.replaceWith(ul);
          const r = document.createRange(); r.selectNodeContents(li); r.collapse(false);
          sel.removeAllRanges(); sel.addRange(r);
        }
      }
    } else if (cmd === "insertUnorderedList" && list() && list().classList.contains("n-check")) {
      list().classList.remove("n-check");
    } else if (cmd === "formatBlock") document.execCommand("formatBlock", false, "<" + val + ">");
    else document.execCommand(cmd, false, val);
    if (!/^(foreColor|hiliteColor)$/.test(cmd)) cleanInk();
    saveSoon(); syncState();
  }
  // Tarayıcı satırı taşırken (hizalama vb.) temanın yazı rengini sabitleyebiliyor; onu temizle ki tema değişince yazı kaybolmasın
  function cleanInk() {
    const b = body();
    if (!b) return;
    const ink = getComputedStyle(b).color;
    b.querySelectorAll("[style]").forEach((el) => {
      if (el.style.color && (el.style.color === ink || el.style.color === "rgb(42, 31, 34)" || el.style.color === "rgb(242, 242, 242)")) el.style.removeProperty("color");
      if (!el.getAttribute("style")) el.removeAttribute("style");
      if (el.tagName === "SPAN" && !el.attributes.length) el.replaceWith(...el.childNodes);
    });
  }
  function syncState() {
    const b = body();
    if (!b) return;
    root.querySelectorAll(".n-tb[data-cmd]").forEach((x) => {
      const c = x.dataset.cmd;
      let on = false;
      try { if (/^(bold|italic|underline|strikeThrough|insertUnorderedList|insertOrderedList|justifyCenter|justifyRight|justifyFull)$/.test(c)) on = document.queryCommandState(c); } catch {}
      if (c === "check" || c === "insertUnorderedList") {
        const s = getSelection(), n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
        const inCheck = !!(n && b.contains(n) && n.closest(".n-check"));
        on = c === "check" ? inCheck : on && !inCheck;
      }
      x.classList.toggle("on", on);
    });
    const blk = root.querySelector("[data-block]");
    if (blk) {
      let v = "p";
      try { v = (document.queryCommandValue("formatBlock") || "p").toLowerCase(); } catch {}
      blk.value = BLOCKS.some(([k]) => k === v) ? v : "p";
    }
  }
  function wireEditor() {
    const b = body(), ti = root.querySelector("[data-ntitle]");
    updateWords();
    ti.addEventListener("input", () => { cur.title = ti.value; saveSoon(); });
    ti.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); b.focus(); } });
    b.addEventListener("input", saveSoon);
    b.addEventListener("paste", (e) => {
      const html = e.clipboardData.getData("text/html"), txt = e.clipboardData.getData("text/plain");
      e.preventDefault();
      if (html) document.execCommand("insertHTML", false, clean(html));
      else document.execCommand("insertText", false, txt);
    });
    // Kontrol listesinde maddenin solundaki kutuya basınca işaretle
    b.addEventListener("click", (e) => {
      const li = e.target.closest(".n-check > li");
      if (!li || e.target !== li) return;
      const r = li.getBoundingClientRect();
      if (e.clientX - r.left < 26) { li.classList.toggle("done"); saveSoon(); }
    });
    b.addEventListener("keydown", (e) => {
      if (e.key === "Tab") { e.preventDefault(); exec(e.shiftKey ? "outdent" : "indent"); }
    });
    // Araç çubuğu odak çalmasın (seçim kaybolmasın)
    root.querySelector(".n-toolbar").addEventListener("mousedown", (e) => { if (e.target.closest("button")) e.preventDefault(); });
    root.querySelector("[data-font]").addEventListener("change", (e) => { if (e.target.value) exec("fontName", e.target.value); e.target.value = ""; });
    root.querySelector("[data-size]").addEventListener("change", (e) => { if (e.target.value) exec("fontSize", e.target.value); e.target.value = ""; });
    root.querySelector("[data-block]").addEventListener("change", (e) => exec("formatBlock", e.target.value));
  }
  document.addEventListener("selectionchange", () => {
    const b = body(), s = getSelection();
    if (!b || !s.rangeCount || !b.contains(s.anchorNode)) return;
    savedRange = s.getRangeAt(0).cloneRange();
    syncState();
  });

  root.addEventListener("click", (e) => {
    const x = e.target.closest("button");
    if (!x || !root.contains(x)) return;
    if (!x.closest(".n-pop") && x.isConnected) root.querySelectorAll(".n-popbox").forEach((p) => { p.hidden = true; });
    if (x.dataset.nnew != null) create();
    else if (x.dataset.nopen) open(x.dataset.nopen);
    else if (x.dataset.nside != null) { sideHidden = !sideHidden; try { localStorage.setItem("aurea.notes.side", sideHidden ? "hidden" : ""); } catch {} applySide(); }
    else if (x.dataset.nback != null) { clearTimeout(timer); saveNow(); dropIfEmpty(); cur = null; render(); }
    else if (x.dataset.nxdel) K.confirmDel(x, () => {
      const id = x.dataset.nxdel, was = db.notes.find((n) => n.id === id);
      db.notes = db.notes.filter((n) => n.id !== id); S.save();
      if (cur && cur.id === id) { cur = null; render(); } else renderList();
      if (was && was.pin) renderHome();
    });
    else if (x.dataset.ndel != null) K.confirmDel(x, () => { db.notes = db.notes.filter((n) => n.id !== cur.id); cur = null; S.save(); render(); renderHome(); });
    else if (x.dataset.cmd) exec(x.dataset.cmd);
    else if (x.dataset.pop) {
      const box = root.querySelector(`[data-box="${x.dataset.pop}"]`), was = box.hidden;
      root.querySelectorAll(".n-popbox").forEach((p) => { p.hidden = true; });
      if (was) { editPal = null; box.innerHTML = colorPanel(x.dataset.pop); box.hidden = false; }
    } else if (x.closest(".n-popbox")) {
      const mode = x.closest(".n-popbox").dataset.box, box = x.closest(".n-popbox");
      const hexNow = () => normHex(box.querySelector("[data-hexin]").value);
      if (x.dataset.pick) applyColor(mode, x.dataset.pick);
      else if (x.dataset.hexapply != null) { const c = hexNow(); if (c) applyColor(mode, c); else box.querySelector("[data-hexin]").classList.add("bad"); }
      else if (x.dataset.paladd) {
        const c = hexNow(), p = db.palettes.find((y) => y.id === x.dataset.paladd);
        if (!c) { box.querySelector("[data-hexin]").classList.add("bad"); box.querySelector("[data-hexin]").focus(); return; }
        if (p && !p.colors.includes(c)) { p.colors.push(c); S.save(); }
        fillPop(mode);
      } else if (x.dataset.palrm) {
        const [id, c] = x.dataset.palrm.split("|"), p = db.palettes.find((y) => y.id === id);
        if (p) { p.colors = p.colors.filter((y) => y !== c); S.save(); }
        fillPop(mode);
      } else if (x.dataset.paledit) { editPal = editPal === x.dataset.paledit ? null : x.dataset.paledit; fillPop(mode); }
      else if (x.dataset.paldel) { db.palettes = db.palettes.filter((y) => y.id !== x.dataset.paldel); editPal = null; S.save(); fillPop(mode); }
      else if (x.dataset.palnew != null) {
        const id = K.uid(); db.palettes.push({ id, name: t("n.palette") + " " + (db.palettes.length + 1), colors: [] }); editPal = id; S.save(); fillPop(mode);
        const inp = box.querySelector(`[data-palname="${id}"]`); if (inp) { inp.focus(); inp.select(); }
      }
    }
  });
  // Renk kodu yazınca / renk seçiciden seçince ikisi birbirini izlesin; palet adı yazdıkça kaydedilsin
  root.addEventListener("input", (e) => {
    const box = e.target.closest(".n-popbox");
    if (!box) return;
    if (e.target.matches("[data-hexin]")) { const n = normHex(e.target.value); e.target.classList.toggle("bad", !n && e.target.value.length > 3); if (n) box.querySelector("[data-hexpick]").value = n; }
    else if (e.target.matches("[data-hexpick]")) { const h = box.querySelector("[data-hexin]"); h.value = e.target.value; h.classList.remove("bad"); }
    else if (e.target.matches("[data-palname]")) { const p = db.palettes.find((y) => y.id === e.target.dataset.palname); if (p) { p.name = e.target.value.trim(); S.save(); } }
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("[data-hexin]")) { e.preventDefault(); e.target.closest(".n-popbox").querySelector("[data-hexapply]").click(); }
    if (e.key === "Enter" && e.target.matches("[data-palname]")) { e.preventDefault(); editPal = null; fillPop(e.target.closest(".n-popbox").dataset.box); }
  });
  root.addEventListener("change", (e) => {
    if (e.target.matches("[data-npin]") && cur) { cur.pin = e.target.checked; S.save(); renderList(); renderHome(); }
  });
  root.addEventListener("input", (e) => {
    if (e.target.matches("[data-nq]")) { q = e.target.value; renderList(); }
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".n-pop") && e.target.isConnected) root.querySelectorAll(".n-popbox").forEach((p) => { p.hidden = true; }); });
  window.addEventListener("beforeunload", () => { if (cur) { clearTimeout(timer); saveNow(); } });

  // ---- ana sayfaya sabitlenen notlar ----
  const home = document.getElementById("home-notes-root");
  function renderHome() {
    if (!home) return;
    const pins = db.notes.filter((n) => n.pin).sort((a, b) => b.at - a.at);
    home.innerHTML = pins.map((n) => `<section class="cal-card n-homecard" data-hnote="${n.id}">
        <div class="todo-head"><h3>${esc(n.title || t("n.untitled"))}</h3>
          <span class="n-hometools"><button class="n-homeopen" data-hopen="${n.id}" title="${t("n.openNote")}" aria-label="${t("n.openNote")}">✎</button><button class="n-homeopen" data-hunpin="${n.id}" title="${t("n.unpinHome")}" aria-label="${t("n.unpinHome")}">✕</button></span></div>
        <div class="n-body n-homebody">${n.html || ""}</div>
      </section>`).join("");
  }
  if (home) {
    home.addEventListener("click", (e) => {
      const op = e.target.closest("[data-hopen]"), un = e.target.closest("[data-hunpin]");
      if (op) { openFromHome(op.dataset.hopen); return; }
      if (un) { const n = db.notes.find((x) => x.id === un.dataset.hunpin); if (n) { n.pin = false; S.save(); renderHome(); renderList(); const c = root.querySelector("[data-npin]"); if (c && cur && cur.id === n.id) c.checked = false; } return; }
      // ana sayfada kontrol listesi maddesini işaretle
      const li = e.target.closest(".n-check > li");
      if (li && e.target === li && e.clientX - li.getBoundingClientRect().left < 26) {
        const card = li.closest("[data-hnote]"), n = db.notes.find((x) => x.id === card.dataset.hnote);
        li.classList.toggle("done");
        if (n) { n.html = card.querySelector(".n-homebody").innerHTML; n.at = Date.now(); S.save(); if (cur && cur.id === n.id) { const b = body(); if (b) b.innerHTML = n.html; } renderList(); }
        return;
      }
      const card = e.target.closest("[data-hnote]");
      if (card && !e.target.closest("a")) openFromHome(card.dataset.hnote);
    });
  }
  function openFromHome(id) {
    location.hash = "notes";
    setTimeout(() => open(id), 0);
  }
  window.addEventListener("aurea:lang", () => { if (cur) { clearTimeout(timer); saveNow(); } render(); renderHome(); });
  window.renderNotes = () => { if (!root.querySelector(".n-layout")) render(); else renderList(); };
  window.AureaNotes = {
    list: () => sorted().map((n) => ({ id: n.id, title: n.title, text: n.text })),
    open(id) { if (location.hash !== "#notes") location.hash = "notes"; open(id); },
    create() { if (location.hash !== "#notes") location.hash = "notes"; setTimeout(create, 60); },
    add(title, text) { const n = { id: K.uid(), title: title || "", html: esc(text || "").replace(/\n/g, "<br>"), text: text || "", pin: false, created: Date.now(), at: Date.now() }; db.notes.push(n); S.save(); renderList(); return n; },
  };
  render();
  renderHome();
})();
