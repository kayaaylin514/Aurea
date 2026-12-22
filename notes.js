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
        <small><span>${fmtDate(n.at)}</span>${esc((n.text || "").slice(0, 90)) || (n.ink && n.ink.length ? "✍️ " + t("n.inkNote") : "")}</small>
      </button><button class="n-x" data-nxdel="${n.id}" title="${t("delete")}" aria-label="${t("delete")}: ${esc(n.title || t("n.untitled"))}">✕</button></div>`).join("");
  }
  function renderList() {
    const l = root.querySelector(".n-list");
    if (l) l.innerHTML = listHTML();
    const c = root.querySelector(".n-count");
    if (c) c.textContent = db.notes.length;
  }

  const tb = (cmd, label, title, cls = "") => `<button type="button" class="n-tb ${cls}" data-cmd="${cmd}" title="${t(title)}" aria-label="${t(title)}">${label}</button>`;
  // Tablette not adı üst satırda (kenar çubuğu düğmesinin yanında); araç çubuğunun altı tamamen yazı / kalem alanı
  const titleIn = (n) => `<input class="n-titlein" data-ntitle value="${esc(n.title)}" placeholder="${t("n.titlePh")}" autocomplete="off" />`;
  function editorHTML(n) {
    return `
      <div class="n-edhead">
        <button class="back n-back" data-nback><span>‹</span> <b>${t("n.title")}</b></button>
        ${sideBtn()}
        ${isTab() ? titleIn(n) : ""}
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
        ${pencilHTML()}
      </div>
      ${isTab() ? "" : titleIn(n)}
      <div class="n-inkwrap ${inkOn && isTab() ? "inking" : ""}">
        <div class="n-body" contenteditable="${inkOn && isTab() ? "false" : "true"}" spellcheck="true" data-placeholder="${t("n.bodyPh")}">${n.html || ""}</div>
        <canvas class="n-ink" aria-hidden="true"></canvas><canvas class="n-ink live" aria-hidden="true"></canvas>
      </div>
      <div class="n-foot"><span class="n-words"></span><span class="n-saved" aria-live="polite"></span></div>`;
  }

  // Apple Notlar gibi: not yazarken soldaki listeyi kapat/aç (tercih hatırlanır)
  // Apple Notlar gibi kenar çubuğu düğmesi: not listesini kapat/aç (tercih hatırlanır).
  // Geniş ekranda listeyi gizler/gösterir; dar ekranda (telefon, dikey tablet) liste ile not arasında geçiş yapar.
  const narrow = () => matchMedia("(max-width: 820px)").matches;
  const SIDE_SVG = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M9.5 4.5v15"/><path d="M5.6 8.5h1.6M5.6 11.5h1.6M5.6 14.5h1.6" stroke-linecap="round"/></svg>`;
  const sideLabel = (inList) => t(inList ? "n.hideList" : narrow() || sideHidden ? "n.showList" : "n.hideList");
  const sideBtn = (inList = false) => `<button type="button" class="n-sidebtn" data-nside aria-pressed="${inList || !sideHidden}" title="${sideLabel(inList)}" aria-label="${sideLabel(inList)}">${SIDE_SVG}</button>`;
  function applySide() {
    const lay = root.querySelector(".n-layout"); if (!lay) return;
    lay.classList.toggle("n-sidehid", sideHidden);
    root.querySelectorAll(".n-editor [data-nside]").forEach((b) => { const l = sideLabel(false); b.setAttribute("aria-pressed", String(!sideHidden)); b.title = l; b.setAttribute("aria-label", l); });
  }
  function toggleSide(fromList) {
    if (narrow()) {
      // dar ekran: listedeyken → son nota geç; notteyken → listeye dön
      if (fromList) { const n = sorted()[0]; if (n) open(n.id); else create(); }
      else { clearTimeout(timer); saveNow(); dropIfEmpty(); cur = null; render(); }
      return;
    }
    sideHidden = !sideHidden;
    try { localStorage.setItem("aurea.notes.side", sideHidden ? "hidden" : ""); } catch {}
    if (sideHidden && !cur && db.notes.length) { open(sorted()[0].id); return; }
    applySide();
  }
  function render() {
    root.innerHTML = `
      <div class="n-layout ${cur ? "n-open" : ""} ${sideHidden ? "n-sidehid" : ""}">
        <aside class="n-side">
          <div class="n-sidehead">
            <div class="n-searchrow">${sideBtn(true)}<input class="search n-search" type="search" data-nq value="${esc(q)}" placeholder="${t("n.search")}" /></div>
            <button class="btn-primary n-new" data-nnew title="${t("n.new")}">＋ ${t("n.new")}</button>
          </div>
          <div class="n-list">${listHTML()}</div>
        </aside>
        <section class="n-editor">${cur ? editorHTML(cur) : `<div class="n-emptyhead">${sideBtn()}</div><div class="n-empty big"><p>${t(db.notes.length ? "n.pick" : "n.empty")}</p><button class="btn-primary" data-nnew>＋ ${t("n.new")}</button></div>`}</section>
      </div>`;
    if (cur) { wireEditor(); wireInk(); }
    inkLock();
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
    if (cur && !cur.title.trim() && !(cur.text || "").trim() && !(cur.ink && cur.ink.length)) { db.notes = db.notes.filter((n) => n.id !== cur.id); S.save(); }
  }
  function open(id) {
    clearTimeout(timer); if (cur) saveNow();
    if (cur && cur.id !== id) dropIfEmpty();
    cur = db.notes.find((n) => n.id === id) || null;
    inkUndo = []; inkRedo = [];
    render();
  }
  function create() {
    clearTimeout(timer); if (cur) { saveNow(); dropIfEmpty(); }
    const n = { id: K.uid(), title: "", html: "", text: "", pin: false, created: Date.now(), at: Date.now() };
    db.notes.push(n); S.save(); cur = n; inkUndo = []; inkRedo = []; render();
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

  // ---- El yazısı (Apple Pencil / kalem / parmak / fare) — Freenotes / Apple Notlar gibi ----
  // Not başına çizgiler: cur.ink = [{ c: renk|"auto", w: kalınlık, t: "p"(kalem)|"h"(fosforlu), p: [x,y,x,y,…] }]
  // Koordinatlar not gövdesine göre CSS pikseli. "auto" renk temaya göre (açıkta koyu, koyuda açık) çizilir.
  // Kalem modu yalnızca tablette (yatay + dikey). Diğer cihazlarda el yazıları sadece görüntülenir.
  const isTab = () => document.documentElement.dataset.device === "tablet" || !!document.documentElement.dataset.tablet;
  let inkOn = false, inkTool = "p", penSeen = false, popOpen = false;
  let inkUndo = [], inkRedo = [];
  // Araçlar: dolma kalem, keçeli kalem, kurşun kalem, fosforlu kalem, silgi
  // "s": seçim kalemi — dikdörtgen içine alınan el yazısı taşınır / büyütülüp küçültülür
  const TOOLS = ["p", "m", "k", "h", "e", "s"];
  const TOOL_LBL = { p: "n.pen", m: "n.marker", k: "n.pencil", h: "n.highlighter", e: "n.eraser", s: "n.select" };
  const INK_COLORS = ["auto", "#7b1e3a", "#2f5a8a", "#2f6b4f", "#b4631c", "#c00000", "#6b3fa0", "#857479"];
  const HL_COLORS = ["#ffd84d", "#f4a6bf", "#9fe0b0", "#a9cdf5", "#ffb37a"];
  const PEN_SIZES = { p: [1.6, 2.6, 4.2], m: [3, 5, 8], k: [1.4, 2.2, 3.4], h: [1, 2, 3] };
  let toolC = { p: "auto", m: "#2f5a8a", k: "auto", h: "#ffd84d" }, toolS = { p: 1, m: 1, k: 1, h: 1 };
  try { const p = JSON.parse(localStorage.getItem("aurea.notes.pen") || "{}"); if (p.c) toolC = Object.assign(toolC, p.c); if (p.s) toolS = Object.assign(toolS, p.s); if (TOOLS.includes(p.t)) inkTool = p.t; } catch {}
  const inkPref = () => { try { localStorage.setItem("aurea.notes.pen", JSON.stringify({ c: toolC, s: toolS, t: inkTool })); } catch {} };
  const colorsFor = (tl) => (tl === "h" ? HL_COLORS : INK_COLORS);
  const cssCol = (c) => (c === "auto" ? "var(--ink)" : c);
  // Apple Notlar'daki gibi kalem çizimleri (gövde + uç + renk bandı)
  function toolSVG(tl) {
    const c = cssCol(toolC[tl] || "auto"), body = `<rect x="9" y="30" width="18" height="50" rx="3" fill="#2c2c2e"/>`;
    const band = `<rect x="9" y="38" width="18" height="4" fill="${c}"/>`;
    const tips = {
      p: `<path d="M10 31 L18 5 L26 31 Z" fill="#c7c7cc"/><path d="M18 9 V22" stroke="#6e6e73" stroke-width="1.2"/><circle cx="18" cy="23" r="1.6" fill="#6e6e73"/>${body}${band}`,
      m: `<path d="M11 31 L14 15 H22 L25 31 Z" fill="#48484a"/><path d="M15 15 L16 7 Q18 4 20 7 L21 15 Z" fill="${c}"/>${body}${band}`,
      k: `<path d="M10 31 L18 7 L26 31 Z" fill="#e3c39a"/><path d="M15 16 L18 7 L21 16 Z" fill="${c}"/>${body}${band}`,
      h: `<path d="M11 31 L12 17 L24 14 L25 31 Z" fill="#48484a"/><path d="M13 17 L13 9 L23 6 L23 14 Z" fill="${c}"/>${body}${band}`,
      e: `<rect x="10" y="8" width="16" height="24" rx="5" fill="#f2a7a0"/>${body}`,
    };
    return `<svg viewBox="0 0 36 72" width="48" height="96" aria-hidden="true">${tips[tl]}</svg>`;
  }
  const PENCIL_ICON = `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M16.9 3.6a2.2 2.2 0 0 1 3.1 0l.4.4a2.2 2.2 0 0 1 0 3.1L9.6 17.9 4.8 19.6a.6.6 0 0 1-.8-.8l1.7-4.8z"/></svg>`;
  // Kalem: araç çubuğunda geri al / yinele oklarının yanında. Basınca yanında aynı boyda küçük bir menü açılır.
  const SEL_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2.4" aria-hidden="true"><rect x="3.5" y="5" width="13" height="11" rx="1.5"/><path d="M14 13.5l6.5 2.6-2.8 1.1-1.1 2.8z" fill="currentColor" stroke-dasharray="none" stroke-linejoin="round"/></svg>`;
  const KB_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 9.5h.01M9.3 9.5h.01M12.6 9.5h.01M15.9 9.5h.01M18 9.5h.01M6 12.3h.01M9.3 12.3h.01M12.6 12.3h.01M15.9 12.3h.01M18 12.3h.01M8 15h8" stroke-width="2"/></svg>`;
  const toolIcon = (tl) => tl === "s" ? SEL_ICON : toolSVG(tl).replace('viewBox="0 0 36 72" width="48" height="96"', 'viewBox="4 0 28 46" width="16" height="26"');
  function pencilHTML() {
    if (!isTab()) return "";
    const tl = inkTool, col = toolC[tl], sizes = PEN_SIZES[tl];
    return `<span class="n-pen ${inkOn ? "on" : ""}">
      <span class="n-sep"></span>
      <button type="button" class="n-tb n-kbmode ${inkOn ? "" : "on"}" data-kbmode aria-pressed="${!inkOn}" title="${t("n.kbMode")}" aria-label="${t("n.kbMode")}">${KB_ICON}</button>
      <button type="button" class="n-tb n-pmode ${inkOn ? "on" : ""}" data-inkmode aria-pressed="${inkOn}" title="${t(inkOn ? "n.inkDone" : "n.ink")}" aria-label="${t(inkOn ? "n.inkDone" : "n.ink")}">${PENCIL_ICON}</button>
      ${inkOn ? `<span class="n-penmenu" role="toolbar" aria-label="${t("n.ink")}">
        ${TOOLS.map((x) => `<button type="button" class="n-tb n-ptool ${x === tl ? "on" : ""}" data-inktool="${x}" title="${t(TOOL_LBL[x])}" aria-label="${t(TOOL_LBL[x])}" aria-pressed="${x === tl}">${toolIcon(x)}</button>`).join("")}
        ${tl === "s" ? "" : `<span class="n-pop n-pcolwrap"><button type="button" class="n-tb n-pcol" data-inkpop title="${t("n.color")}" aria-label="${t("n.color")}" aria-expanded="${popOpen}"><i style="background:${tl === "e" ? "conic-gradient(#c00000,#ffc000,#00b050,#0070c0,#7030a0,#c00000)" : cssCol(col)}"></i></button>
        ${popOpen ? `<span class="n-ppop" role="dialog" aria-label="${t("n.color")}">
          ${tl === "e" ? "" : `<span class="n-ppgrid">${colorsFor(tl).map((c) => `<button type="button" class="n-inksw ${c === col ? "on" : ""}" data-inkcolor="${c}" style="background:${cssCol(c)}" title="${c === "auto" ? t("n.autoColor") : c}" aria-label="${c === "auto" ? t("n.autoColor") : c}"></button>`).join("")}</span>
          <span class="n-ppgrid">${sizes.map((w, i) => `<button type="button" class="n-inkw ${i === toolS[tl] ? "on" : ""}" data-inksize="${i}" title="${t("n.inkWidth")} ${i + 1}" aria-label="${t("n.inkWidth")} ${i + 1}"><i style="width:${5 + i * 4}px;height:${5 + i * 4}px;background:${cssCol(col)}"></i></button>`).join("")}</span>`}
          <button type="button" class="n-pclear" data-inkclear>🗑 ${t("n.inkClear")}</button>
        </span>` : ""}</span>`}
      </span>` : ""}
    </span>`;
  }

  function wireInk() {
    const wrap = root.querySelector(".n-inkwrap"); if (!wrap || !cur) return;
    const [base, live] = wrap.querySelectorAll("canvas");
    const strokes = () => (cur.ink || (cur.ink = []));
    let W = 0, H = 0, dpr = 1, drawing = null, erasing = null, lastBar = 0;
    const inkCol = () => getComputedStyle(wrap).getPropertyValue("--ink").trim() || getComputedStyle(body()).color;
    const colorOf = (s) => (s.c === "auto" ? inkCol() : s.c);
    const LW = (s) => (s.t === "h" ? s.w * 4 + 6 : s.t === "m" ? s.w : s.w);
    function paint(ctx, s) {
      const p = s.p; if (!p || p.length < 2) return;
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle = colorOf(s);
      ctx.globalAlpha = s.t === "h" ? 0.38 : s.t === "k" ? 0.78 : 1;
      ctx.lineWidth = LW(s);
      ctx.lineCap = s.t === "h" ? "butt" : "round"; ctx.lineJoin = "round";
      if (p.length === 2) { ctx.beginPath(); ctx.arc(p[0], p[1], ctx.lineWidth / 2, 0, 7); ctx.fill(); ctx.restore(); return; }
      const f = s.f;
      if (f && f.length * 2 === p.length && (s.t === "p" || s.t === "k")) {
        // Kalem basıncına göre kalınlaşan / incelen çizgi (Apple Pencil)
        const k = s.t === "p" ? [0.35, 1.3] : [0.5, 0.9];
        let px = p[0], py = p[1];
        for (let i = 2; i < p.length; i += 2) {
          const last = i >= p.length - 2;
          const mx = last ? p[i] : (p[i] + p[i + 2]) / 2, my = last ? p[i + 1] : (p[i + 1] + p[i + 3]) / 2;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(p[i], p[i + 1], mx, my);
          ctx.lineWidth = s.w * (k[0] + k[1] * f[i / 2]); ctx.stroke();
          px = mx; py = my;
        }
        ctx.restore(); return;
      }
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      // pürüzsüz çizgi: noktaların orta noktalarından geçen eğriler
      for (let i = 2; i < p.length - 2; i += 2) ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
      ctx.lineTo(p[p.length - 2], p[p.length - 1]);
      ctx.stroke(); ctx.restore();
    }
    const ctxOf = (c) => { const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); return x; };
    function redraw() { const x = ctxOf(base); x.clearRect(0, 0, W, H); strokes().forEach((s) => paint(x, s)); }
    const maxY = () => strokes().reduce((m, s) => { for (let i = 1; i < s.p.length; i += 2) if (s.p[i] > m) m = s.p[i]; return m; }, 0);
    // Not gövdesi en alttaki çizginin altına kadar uzasın (yazmaya devam etmek için boşluk da kalsın)
    function fit(extra = 0) {
      const b = body(); if (!b) return;
      const need = Math.max(0, maxY() + 140 + extra);
      b.style.minHeight = need ? Math.max(need, b._minH0 || 0) + "px" : "";
      const w = wrap.clientWidth, h = wrap.clientHeight;
      if (w === W && h === H) return;
      W = w; H = h; dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(16e6 / Math.max(1, W * H)), 3);
      [base, live].forEach((c) => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + "px"; c.style.height = H + "px"; });
      redraw();
    }
    fit();
    if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(wrap);
    wrap._redraw = () => { W = 0; fit(); };
    const pos = (e) => { const r = wrap.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10]; };
    // Kalem varken parmak çizmesin (avuç içi); sayfayı kaydırsın
    const accept = (e) => { if (e.pointerType === "pen") { penSeen = true; return true; } if (e.pointerType === "touch") return !penSeen; return e.button === 0; };
    live.addEventListener("touchstart", (e) => { const tt = e.touches[0] && e.touches[0].touchType; if (inkOn && (tt === "stylus" || !penSeen)) e.preventDefault(); }, { passive: false });
    live.addEventListener("touchmove", (e) => { if (drawing || erasing || selAct) e.preventDefault(); }, { passive: false });
    const pr = (e) => Math.round((e.pressure > 0 ? Math.min(1, e.pressure) : 0.5) * 100) / 100;
    const evs = (e) => { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : null; return l && l.length ? l : [e]; };
    function eraseAt(x, y) {
      const r = 10, list = strokes();
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i], rr = r + LW(s) / 2;
        for (let j = 0; j < s.p.length; j += 2) {
          const dx = s.p[j] - x, dy = s.p[j + 1] - y;
          if (dx * dx + dy * dy <= rr * rr) { erasing.push([i, s]); list.splice(i, 1); break; }
        }
      }
    }
    // ---- seçim kalemi ----
    let sel = null, selAct = null; // sel: { list: [stroke], box: {x,y,w,h} }; selAct: { kind: rect|move|size, … }
    const HANDLE = 22;
    const bboxOf = (list) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      list.forEach((s) => { const h = LW(s) / 2 + 2; for (let i = 0; i < s.p.length; i += 2) { x0 = Math.min(x0, s.p[i] - h); x1 = Math.max(x1, s.p[i] + h); y0 = Math.min(y0, s.p[i + 1] - h); y1 = Math.max(y1, s.p[i + 1] + h); } });
      return { x: x0 - 6, y: y0 - 6, w: x1 - x0 + 12, h: y1 - y0 + 12 };
    };
    const accent = () => getComputedStyle(wrap).getPropertyValue("--accent").trim() || "#7b1e3a";
    function drawSel(rect) {
      const x = ctxOf(live); x.clearRect(0, 0, W, H);
      const b = rect || (sel && sel.box); if (!b) return;
      x.save(); x.strokeStyle = accent(); x.lineWidth = 1.5; x.setLineDash([6, 4]);
      x.fillStyle = "rgba(123,30,58,.06)"; x.fillRect(b.x, b.y, b.w, b.h); x.strokeRect(b.x, b.y, b.w, b.h);
      if (!rect) { x.setLineDash([]); x.fillStyle = accent(); x.beginPath(); x.arc(b.x + b.w, b.y + b.h, 9, 0, 7); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 2; x.stroke(); }
      x.restore();
    }
    const clearSel = () => { sel = null; selAct = null; ctxOf(live).clearRect(0, 0, W, H); };
    wrap._clearSel = clearSel;
    function selDown(x, y) {
      if (sel) {
        const b = sel.box, hx = b.x + b.w, hy = b.y + b.h;
        const snap = sel.list.map((s) => [s, s.p.slice(), s.w]);
        if ((x - hx) ** 2 + (y - hy) ** 2 <= HANDLE * HANDLE) { selAct = { kind: "size", x, y, box: { ...b }, snap }; return; }
        if (x >= b.x && x <= hx && y >= b.y && y <= hy) { selAct = { kind: "move", x, y, box: { ...b }, snap }; return; }
      }
      sel = null; selAct = { kind: "rect", x, y, r: { x, y, w: 0, h: 0 } }; drawSel(selAct.r);
    }
    function selMove(x, y) {
      const a = selAct; if (!a) return;
      if (a.kind === "rect") { a.r = { x: Math.min(a.x, x), y: Math.min(a.y, y), w: Math.abs(x - a.x), h: Math.abs(y - a.y) }; drawSel(a.r); return; }
      if (a.kind === "move") {
        const dx = x - a.x, dy = y - a.y;
        a.snap.forEach(([s, p]) => { s.p = p.map((v, i) => Math.round((v + (i % 2 ? dy : dx)) * 10) / 10); });
        sel.box = { ...a.box, x: a.box.x + dx, y: a.box.y + dy };
      } else {
        // sol üst köşe sabit; köşeden sürükleyerek orantılı büyüt / küçült
        const b = a.box, k = Math.max(0.15, Math.min(8, Math.max((x - b.x) / b.w, (y - b.y) / b.h)));
        a.snap.forEach(([s, p, w]) => { s.p = p.map((v, i) => Math.round(((i % 2 ? b.y : b.x) + (v - (i % 2 ? b.y : b.x)) * k) * 10) / 10); s.w = Math.round(w * k * 100) / 100; });
        sel.box = { x: b.x, y: b.y, w: b.w * k, h: b.h * k };
      }
      redraw(); drawSel();
    }
    function selUp() {
      const a = selAct; selAct = null; if (!a) return;
      if (a.kind === "rect") {
        const r = a.r;
        const list = r.w > 4 && r.h > 4 ? strokes().filter((s) => { for (let i = 0; i < s.p.length; i += 2) if (s.p[i] >= r.x && s.p[i] <= r.x + r.w && s.p[i + 1] >= r.y && s.p[i + 1] <= r.y + r.h) return true; return false; }) : [];
        if (list.length) { sel = { list, box: bboxOf(list) }; drawSel(); } else clearSel();
        return;
      }
      const xf = a.snap.map(([s, p, w]) => [s, p, w, s.p.slice(), s.w]);
      if (xf.some(([s, p]) => p[0] !== s.p[0] || p[1] !== s.p[1] || p.length !== s.p.length) || xf.some(([s, , w]) => w !== s.w)) { inkUndo.push({ xf }); inkRedo = []; inkChanged(); }
      sel.box = bboxOf(sel.list); drawSel();
    }

    live.addEventListener("pointerdown", (e) => {
      if (!inkOn || !accept(e)) return;
      e.preventDefault(); try { live.setPointerCapture(e.pointerId); } catch {}
      const [x, y] = pos(e);
      if (inkTool === "s") { selDown(x, y); return; }
      if (sel) clearSel();
      if (inkTool === "e") { erasing = []; eraseAt(x, y); redraw(); return; }
      const tl = inkTool, c = colorsFor(tl).includes(toolC[tl]) ? toolC[tl] : colorsFor(tl)[0];
      drawing = { c, w: PEN_SIZES[tl][toolS[tl]] || PEN_SIZES[tl][1], t: tl, p: [x, y], id: e.pointerId, f: e.pointerType === "pen" && (tl === "p" || tl === "k") ? [pr(e)] : null };
      if (popOpen) { popOpen = false; inkUI(); }
    });
    live.addEventListener("pointermove", (e) => {
      if (selAct) { e.preventDefault(); selMove(...pos(e)); return; }
      if (erasing) { evs(e).forEach((ev) => eraseAt(...pos(ev))); redraw(); return; }
      if (!drawing || e.pointerId !== drawing.id) return;
      e.preventDefault();
      const p = drawing.p;
      evs(e).forEach((ev) => {
        const [x, y] = pos(ev), lx = p[p.length - 2], ly = p[p.length - 1];
        if ((x - lx) * (x - lx) + (y - ly) * (y - ly) >= 1.2) { p.push(x, y); if (drawing.f) drawing.f.push(pr(ev)); }
      });
      const x = ctxOf(live); x.clearRect(0, 0, W, H); paint(x, drawing);
      // sayfanın sonuna yaklaşınca not kendiliğinden uzasın
      const ly = p[p.length - 1];
      if (ly > H - 90 && Date.now() - lastBar > 300) { lastBar = Date.now(); const b = body(); b._minH0 = H + 400; b.style.minHeight = H + 400 + "px"; fit(); }
    });
    const end = () => {
      if (selAct) { selUp(); return; }
      if (erasing) { if (erasing.length) { inkUndo.push({ erase: erasing }); inkRedo = []; inkChanged(); } erasing = null; return; }
      if (!drawing) return;
      const s = { c: drawing.c, w: drawing.w, t: drawing.t, p: drawing.p };
      if (drawing.f) s.f = drawing.f;
      drawing = null; ctxOf(live).clearRect(0, 0, W, H);
      strokes().push(s); paint(ctxOf(base), s);
      inkUndo.push({ add: s }); inkRedo = []; inkChanged();
    };
    live.addEventListener("pointerup", end); live.addEventListener("pointercancel", end);
    function inkChanged() { fit(); saveSoon(); }
    wrap._undo = () => {
      const op = inkUndo.pop(); if (!op) return;
      if (op.add) { const i = strokes().lastIndexOf(op.add); if (i >= 0) strokes().splice(i, 1); }
      else if (op.erase) op.erase.slice().reverse().forEach(([i, s]) => strokes().splice(Math.min(i, strokes().length), 0, s));
      else if (op.clear) cur.ink = op.clear.slice();
      else if (op.xf) op.xf.forEach(([s, p, w]) => { s.p = p.slice(); s.w = w; });
      clearSel(); inkRedo.push(op); redraw(); inkChanged();
    };
    wrap._redo = () => {
      const op = inkRedo.pop(); if (!op) return;
      if (op.add) strokes().push(op.add);
      else if (op.erase) op.erase.forEach(([, s]) => { const i = strokes().indexOf(s); if (i >= 0) strokes().splice(i, 1); });
      else if (op.clear) cur.ink = [];
      else if (op.xf) op.xf.forEach(([s, , , p, w]) => { s.p = p.slice(); s.w = w; });
      clearSel(); inkUndo.push(op); redraw(); inkChanged();
    };
    wrap._clear = () => { clearSel(); if (!strokes().length) return; inkUndo.push({ clear: strokes().slice() }); inkRedo = []; cur.ink = []; body()._minH0 = 0; redraw(); inkChanged(); };
  }
  // Kalem modunda yazı alanları kilitlenir: iOS (Scribble) el yazısını yakındaki bir yazı kutusuna metin olarak çevirmesin;
  // "Başlık" / "Yazmaya başla" gibi yer tutucu yazılar da görünmesin
  function inkLock() {
    const on = inkOn && isTab();
    root.classList.toggle("n-inkmode", on);
    root.querySelectorAll("input:not([type=checkbox]), textarea").forEach((el) => {
      if (on) { if (!el.hasAttribute("data-inkro")) { el.setAttribute("data-inkro", el.readOnly ? "1" : "0"); el.readOnly = true; } }
      else if (el.hasAttribute("data-inkro")) { el.readOnly = el.getAttribute("data-inkro") === "1"; el.removeAttribute("data-inkro"); }
    });
    const b = body(); if (b) b.setAttribute("contenteditable", on ? "false" : "true");
  }
  function inkUI() {
    const wrap = root.querySelector(".n-inkwrap"), bar = root.querySelector(".n-pen");
    if (!wrap || !bar) return;
    wrap.classList.toggle("inking", inkOn);
    if (wrap._clearSel && (!inkOn || inkTool !== "s")) wrap._clearSel();
    const tmp = document.createElement("div"); tmp.innerHTML = pencilHTML(); bar.replaceWith(tmp.firstElementChild);
    if (inkOn && document.activeElement && document.activeElement.blur) document.activeElement.blur();
    inkLock();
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
    else if (x.dataset.nside != null) toggleSide(!!x.closest(".n-side"));
    else if (x.dataset.nback != null) { clearTimeout(timer); saveNow(); dropIfEmpty(); cur = null; render(); }
    else if (x.dataset.nxdel) K.confirmDel(x, () => {
      const id = x.dataset.nxdel, was = db.notes.find((n) => n.id === id);
      db.notes = db.notes.filter((n) => n.id !== id); S.save();
      if (cur && cur.id === id) { cur = null; render(); } else renderList();
      if (was && was.pin) renderHome();
    });
    else if (x.dataset.ndel != null) K.confirmDel(x, () => { db.notes = db.notes.filter((n) => n.id !== cur.id); cur = null; S.save(); render(); renderHome(); });
    else if (x.dataset.inkmode != null) { inkOn = !inkOn; popOpen = false; inkUI(); }
    else if (x.dataset.kbmode != null) {
      // Klavye modu: kalem kapanır, yazı alanına odaklanılır (klavye açılır), imleç sona gider
      inkOn = false; popOpen = false; inkUI();
      const b = body();
      if (b) { b.focus(); try { const r = document.createRange(); r.selectNodeContents(b); r.collapse(false); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); } catch {} }
    }
    else if (x.dataset.inktool) { if (inkTool === x.dataset.inktool) popOpen = !popOpen; else { inkTool = x.dataset.inktool; popOpen = false; } inkPref(); inkUI(); }
    else if (x.dataset.inkpop != null) { popOpen = !popOpen; inkUI(); }
    else if (x.dataset.inkcolor) { toolC[inkTool] = x.dataset.inkcolor; inkPref(); inkUI(); }
    else if (x.dataset.inksize) { toolS[inkTool] = +x.dataset.inksize; inkPref(); inkUI(); }
    else if (x.dataset.inkundo != null) { const w = root.querySelector(".n-inkwrap"); if (w && w._undo) w._undo(); }
    else if (x.dataset.inkredo != null) { const w = root.querySelector(".n-inkwrap"); if (w && w._redo) w._redo(); }
    else if (x.dataset.inkclear != null) K.confirmDel(x, () => { const w = root.querySelector(".n-inkwrap"); if (w && w._clear) w._clear(); popOpen = false; inkUI(); });
    else if (x.dataset.cmd && inkOn && isTab() && (x.dataset.cmd === "undo" || x.dataset.cmd === "redo")) { const w = root.querySelector(".n-inkwrap"); if (w) (x.dataset.cmd === "undo" ? w._undo : w._redo)(); }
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
        <div class="n-body n-homebody">${n.html || ""}</div>${n.ink && n.ink.length ? `<canvas class="n-homeink" data-hink="${n.id}" aria-label="✍️ ${t("n.inkNote")}"></canvas>` : ""}
      </section>`).join("");
    // el yazısını kart genişliğine sığacak şekilde küçük önizleme olarak çiz
    home.querySelectorAll("[data-hink]").forEach((cv) => {
      const n = db.notes.find((x) => x.id === cv.dataset.hink); if (!n) return;
      let mx = 0, my = 0; n.ink.forEach((s) => { for (let i = 0; i < s.p.length; i += 2) { mx = Math.max(mx, s.p[i]); my = Math.max(my, s.p[i + 1]); } });
      const w = cv.parentElement.clientWidth - 8 || 300, k = Math.min(1, w / (mx + 20)), h = Math.min(320, (my + 20) * k), d = window.devicePixelRatio || 1;
      cv.width = w * d; cv.height = h * d; cv.style.width = w + "px"; cv.style.height = h + "px";
      const x = cv.getContext("2d"); x.setTransform(d * k, 0, 0, d * k, 0, 0);
      const ink = getComputedStyle(cv).color;
      n.ink.forEach((s) => { const p = s.p; x.save(); x.strokeStyle = x.fillStyle = s.c === "auto" ? ink : s.c; x.globalAlpha = s.t === "h" ? .38 : 1; x.lineWidth = s.t === "h" ? s.w * 4 + 6 : s.w; x.lineCap = "round"; x.lineJoin = "round";
        x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); if (p.length === 2) x.lineTo(p[0] + .1, p[1]); x.stroke(); x.restore(); });
    });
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
  // ---- Parmak hareketleri (Apple Notlar / Freenotes gibi): iki parmakla dokun → geri al, üç parmakla dokun → yinele ----
  // Kalem modunda çizimi, normal modda yazıyı etkiler. Kaydırma / yakınlaştırma (parmak hareket edince) sayılmaz.
  (() => {
    let g = null;
    const pts = (e) => [...e.touches].map((x) => [x.identifier, x.clientX, x.clientY]);
    root.addEventListener("touchstart", (e) => {
      if (!cur || !e.target.closest(".n-editor") || e.target.closest(".n-toolbar")) { g = null; return; }
      const now = Date.now();
      if (!g || !e.touches.length || now - g.t0 > 350) g = { t0: now, max: 0, start: new Map(), moved: false };
      pts(e).forEach(([id, x, y]) => { if (!g.start.has(id)) g.start.set(id, [x, y]); });
      g.max = Math.max(g.max, e.touches.length);
    }, { passive: true });
    root.addEventListener("touchmove", (e) => {
      if (!g) return;
      for (const [id, x, y] of pts(e)) { const s0 = g.start.get(id); if (s0 && Math.hypot(x - s0[0], y - s0[1]) > 14) { g.moved = true; break; } }
    }, { passive: true });
    root.addEventListener("touchend", (e) => {
      if (!g || e.touches.length) return;
      const ok = !g.moved && Date.now() - g.t0 < 400 && g.max >= 2, n = g.max;
      g = null;
      if (!ok) return;
      const redo = n >= 3;
      const w = root.querySelector(".n-inkwrap");
      if (inkOn && isTab() && w) (redo ? w._redo : w._undo)();
      else {
        // yazıda: yalnızca not yazılırken (klavye açıkken) — aksi halde klavyeyi açmasın
        const b = body(); if (!b || document.activeElement !== b) return;
        document.execCommand(redo ? "redo" : "undo"); saveSoon();
      }
      gestureToast(t(redo ? "n.redone" : "n.undone"));
    });
    root.addEventListener("touchcancel", () => { g = null; });
  })();
  function gestureToast(msg) {
    let el = document.getElementById("n-gtoast");
    if (!el) { el = document.createElement("div"); el.id = "n-gtoast"; el.className = "n-gtoast"; el.setAttribute("aria-live", "polite"); document.body.appendChild(el); }
    el.textContent = msg; el.classList.add("show");
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 900);
  }
  // tema değişince "otomatik" renkli el yazısı yeni temaya göre yeniden çizilsin
  new MutationObserver(() => { const w = root.querySelector(".n-inkwrap"); if (w && w._redraw) w._redraw(); renderHome(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.addEventListener("aurea:lang", () => { if (cur) { clearTimeout(timer); saveNow(); } render(); renderHome(); });
  window.renderNotes = () => { if (!root.querySelector(".n-layout")) render(); else renderList(); };
  // "Eklenebilecekler" notu: eski sayfanın yerine geçer; asistan da buraya ekler
  function ideasNote() {
    let n = db.notes.find((x) => x.id === IDEAS_NOTE);
    if (!n) { const now = Date.now(); n = { id: IDEAS_NOTE, title: t("nav.ideas"), html: "", text: "", pin: false, created: now, at: now }; db.notes.push(n); }
    return n;
  }
  window.AureaNotes = {
    openIdeas() { const n = ideasNote(); S.save(); open(n.id); },
    addIdea(text) {
      const n = ideasNote(), li = `<li>${esc(text)}</li>`;
      const d = document.createElement("div"); d.innerHTML = n.html || "";
      const lists = d.querySelectorAll("ul.n-check"), last = lists[lists.length - 1];
      if (last && last === d.lastElementChild) last.insertAdjacentHTML("beforeend", li); else d.insertAdjacentHTML("beforeend", `<ul class="n-check">${li}</ul>`);
      n.html = d.innerHTML; n.text = stripText(n.html); n.at = Date.now(); S.save(); renderList();
      if (cur && cur.id === n.id) { const b = body(); if (b) b.innerHTML = n.html; }
      return n.title || t("nav.ideas");
    },
    list: () => sorted().map((n) => ({ id: n.id, title: n.title, text: n.text })),
    open(id) { if (location.hash !== "#notes") location.hash = "notes"; open(id); },
    create() { if (location.hash !== "#notes") location.hash = "notes"; setTimeout(create, 60); },
    add(title, text) { const n = { id: K.uid(), title: title || "", html: esc(text || "").replace(/\n/g, "<br>"), text: text || "", pin: false, created: Date.now(), at: Date.now() }; db.notes.push(n); S.save(); renderList(); return n; },
  };
  render();
  renderHome();
})();
