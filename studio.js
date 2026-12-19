// ---------- Moda › Kombin Stüdyosu ----------
// Serbest yerleşimli kombin tahtası. Kayıt: outfit.layout = { bg, knock, items: [{ k: "w"|"s", id, x, y, w, h, r, z }] }
//   k: "w" gardırop parçası, "s" Alınabilir (Wishlist) ürünü. Koordinatlar ekrandan bağımsız 1000×1250'lik tahtada (x,y sol üst köşe).
//   knock: açık zeminde ürün fotoğraflarının beyaz arka planını gizler (mix-blend-mode: multiply).
// Eski kombinlerde layout yoksa parçalar türlerine göre otomatik yerleştirilerek gösterilir (kayıt değişmez).
window.AureaStudio = (() => {
  const BW = 1000, BH = 1250;
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BGS = ["#ffffff", "#f7f1ea", "#f3e6e8", "#ece9e4", "#e4e9ee", "#1b1b1b", "#5e1a2e"];
  const light = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return true; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150; };

  // Türe göre başlangıç yerleşimi (örnek görseldeki gibi: ceket sol üst, üst-alt sağ, ayakkabı sağ alt, çanta sol alt, aksesuar ortada küçük)
  const SLOTS = {
    dis: [270, 290, 470, 520], ust: [735, 250, 400, 440], body: [735, 250, 400, 440], elbise: [735, 480, 420, 820], set: [735, 480, 420, 820],
    alt: [735, 610, 360, 380], ayakkabi: [740, 1010, 330, 400], canta: [250, 1040, 380, 300], diger: [500, 640, 300, 300],
  };
  const ACC = [[140, 640], [290, 640], [430, 640], [140, 780], [290, 780], [430, 780], [140, 900], [290, 900], [430, 900]];
  function autoLayout(pieces) {
    const used = {}; let acc = 0, z = 1;
    return pieces.map((p) => {
      let cx, cy, w, h;
      if (p.cat === "aksesuar" || !SLOTS[p.cat] && p.cat !== "diger" && /aks|tak|jew|acc/i.test(p.catName || "")) {
        const [ax, ay] = ACC[acc++ % ACC.length]; cx = ax; cy = ay; w = 130; h = 130;
      } else {
        const s = SLOTS[p.cat] || SLOTS.diger, n = used[p.cat] = (used[p.cat] || 0) + 1;
        cx = s[0] + (n - 1) * 50; cy = s[1] + (n - 1) * 50; w = s[2] * (n > 1 ? 0.85 : 1); h = s[3] * (n > 1 ? 0.85 : 1);
      }
      return { k: p.k, id: p.id, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w: Math.round(w), h: Math.round(h), r: 0, z: z++ };
    });
  }

  function pieceHTML(it, src, { sel = false, edit = false } = {}) {
    const st = `left:${(it.x / BW) * 100}%;top:${(it.y / BH) * 100}%;width:${(it.w / BW) * 100}%;height:${(it.h / BH) * 100}%;transform:rotate(${it.r || 0}deg);z-index:${it.z || 1}`;
    return `<div class="st-piece ${sel ? "sel" : ""}" data-pk="${it.k}:${esc(it.id)}" style="${st}">
      ${src ? `<img src="${src}" alt="" draggable="false" />` : `<span class="st-noimg">?</span>`}
      ${edit && sel ? `<span class="st-h st-rot" data-h="rot" title="↻"></span><span class="st-h st-size" data-h="size" title="↘"></span>` : ""}
    </div>`;
  }
  // Kart / detay için salt görüntü
  function boardHTML(layout, srcOf, cls = "") {
    const bg = layout.bg || "#ffffff";
    return `<div class="st-board ${cls} ${layout.knock !== false && light(bg) ? "knock" : ""}" style="background:${esc(bg)}">
      ${layout.items.map((it) => pieceHTML(it, srcOf(it))).join("")}</div>`;
  }

  // ctx: { pieces(): [{ k, id, name, cat, catName, color, seasons, src, price, cur, shop }], catIds, catName, OCC, SEASONS, t-keys…, save(d) }
  function open(ctx, o, pre = []) {
    const K = window.AureaKit;
    const isNew = !o;
    const all = ctx.pieces();
    const byKey = new Map(all.map((p) => [p.k + ":" + p.id, p]));
    const srcOf = (it) => (byKey.get(it.k + ":" + it.id) || {}).src || "";
    let L;
    if (o && o.layout) L = JSON.parse(JSON.stringify(o.layout));
    else {
      const start = (o ? [...(o.items || []).map((id) => "w:" + id), ...(o.wish || []).map((id) => "s:" + id)] : pre.map((id) => "w:" + id)).map((k) => byKey.get(k)).filter(Boolean);
      L = { bg: "#ffffff", knock: true, items: autoLayout(start) };
    }
    const meta = { name: (o && o.name) || "", occasion: (o && o.occasion) || "", seasons: [...((o && o.seasons) || [])], rating: (o && o.rating) || 0, note: (o && o.note) || "" };
    let sel = null, q = "", fcat = "", fseason = "", showShop = true;
    const hist = [JSON.stringify(L)]; let hi = 0;
    const commit = () => { const s = JSON.stringify(L); if (s === hist[hi]) return; hist.splice(hi + 1); hist.push(s); if (hist.length > 80) hist.shift(); hi = hist.length - 1; };
    const restore = (i) => { hi = i; L = JSON.parse(hist[hi]); if (sel && !L.items.some((x) => key(x) === sel)) sel = null; drawBoard(); drawCtl(); drawPanel(); };
    const key = (it) => it.k + ":" + it.id;
    const cur = () => L.items.find((x) => key(x) === sel);
    const maxZ = () => Math.max(0, ...L.items.map((x) => x.z || 0));

    const sh = K.open(`
      <div class="st-wrap">
        <header class="st-top">
          <input class="st-name" data-meta="name" value="${esc(meta.name)}" placeholder="${t("m.outfitPh")}" aria-label="${t("m.outfitName")}" />
          <div class="st-topbtns"><button type="button" class="btn-ghost" data-x="cancel">${t("cancel")}</button><button type="button" class="btn-primary" data-x="save">${t("save")}</button></div>
        </header>
        <div class="st-main">
          <aside class="st-panel">
            <input type="search" class="search st-search" placeholder="${t("st.search")}" aria-label="${t("st.search")}" />
            <div class="f-chips st-cats"></div>
            <div class="f-chips st-seasons">${[["", t("m.all")], ...ctx.SEASONS.map((s) => [s, t("m.season." + s)])].map(([s, l]) => `<button type="button" data-fseason="${s}" class="${s === fseason ? "on" : ""}">${l}</button>`).join("")}</div>
            <label class="st-check"><input type="checkbox" data-showshop checked /> <span>🛍 ${t("st.showShop")}</span></label>
            <div class="st-list"></div>
          </aside>
          <section class="st-center">
            <div class="st-tools">
              <button type="button" class="btn-ghost" data-x="undo" title="${t("st.undo")}">↶ ${t("st.undo")}</button>
              <button type="button" class="btn-ghost" data-x="redo" title="${t("st.redo")}">↷ ${t("st.redo")}</button>
              <button type="button" class="btn-ghost" data-x="auto">✨ ${t("st.auto")}</button>
              <button type="button" class="btn-ghost" data-x="clear">🗑 ${t("st.clear")}</button>
              <span class="st-bgs">${BGS.map((c) => `<button type="button" class="st-bg" data-bg="${c}" style="background:${c}" title="${c}" aria-label="${t("st.bg")} ${c}"></button>`).join("")}
                <label class="st-bgpick" title="${t("st.bgCustom")}"><input type="color" data-bgpick value="${esc(L.bg || "#ffffff")}" aria-label="${t("st.bgCustom")}" /></label></span>
              <label class="st-check"><input type="checkbox" data-knock ${L.knock !== false ? "checked" : ""} /> <span>${t("st.knock")}</span></label>
            </div>
            <div class="st-stage"><div class="st-board edit" tabindex="0" aria-label="${t("st.board")}"></div></div>
            <p class="cal-hint st-hint">${t("st.hint")}</p>
          </section>
          <aside class="st-side">
            <div class="st-ctl"></div>
            <div class="st-meta">
              <span class="field-label">${t("m.occasion")}</span>
              <div class="f-chips">${ctx.OCC.map((c) => `<button type="button" data-occ="${c}" class="${meta.occasion === c ? "on" : ""}">${t("m.occ." + c)}</button>`).join("")}</div>
              <span class="field-label">${t("m.seasons")}</span>
              <div class="f-chips">${ctx.SEASONS.map((s) => `<button type="button" data-season="${s}" class="${meta.seasons.includes(s) ? "on" : ""}">${t("m.season." + s)}</button>`).join("")}</div>
              <span class="field-label">${t("r.rating")}</span>
              <div class="stars rate st-rate">${starsHTML(meta.rating, true)}</div>
              <label><span class="field-label">${t("m.note")}</span><textarea data-meta="note" rows="3" placeholder="${t("m.outfitNotePh")}">${esc(meta.note)}</textarea></label>
              <p class="sl-msg st-msg" role="alert"></p>
            </div>
          </aside>
        </div>
      </div>`, "m-studio");
    const board = sh.querySelector(".st-board");

    function drawBoard() {
      board.style.background = L.bg || "#ffffff";
      board.classList.toggle("knock", L.knock !== false && light(L.bg));
      board.innerHTML = L.items.length ? L.items.map((it) => pieceHTML(it, srcOf(it), { sel: key(it) === sel, edit: true })).join("")
        : `<p class="st-empty">${t("st.empty")}</p>`;
      // Fotoğraf yüklenince kutuyu görselin oranına daralt (merkez sabit) – yalnızca bir kez
      board.querySelectorAll(".st-piece img").forEach((img) => {
        const it = L.items.find((x) => key(x) === img.parentElement.dataset.pk);
        const fit = () => {
          if (!it || it.fit || !img.naturalWidth) return;
          const ratio = img.naturalWidth / img.naturalHeight, cx = it.x + it.w / 2, cy = it.y + it.h / 2;
          let w = it.w, h = w / ratio; if (h > it.h) { h = it.h; w = h * ratio; }
          Object.assign(it, { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w: Math.round(w), h: Math.round(h), fit: true });
          const el = img.parentElement; el.style.left = (it.x / BW) * 100 + "%"; el.style.top = (it.y / BH) * 100 + "%"; el.style.width = (it.w / BW) * 100 + "%"; el.style.height = (it.h / BH) * 100 + "%";
          hist[hi] = JSON.stringify(L);
        };
        if (img.complete) fit(); else img.onload = fit;
      });
    }
    function drawCtl() {
      const it = cur(), p = it && byKey.get(key(it));
      sh.querySelector(".st-ctl").innerHTML = it ? `
        <div class="st-selname"><b>${esc(p ? p.name : "?")}</b>${p && p.shop ? ` <small>🛍 ${t("st.notOwned")}</small>` : ""}</div>
        <div class="st-pad">
          <span></span><button type="button" data-mv="0,-1" aria-label="${t("st.up")}">↑</button><span></span>
          <button type="button" data-mv="-1,0" aria-label="${t("st.left")}">←</button><span class="st-padc">${t("st.move")}</span><button type="button" data-mv="1,0" aria-label="${t("st.right")}">→</button>
          <span></span><button type="button" data-mv="0,1" aria-label="${t("st.down")}">↓</button><span></span>
        </div>
        <div class="st-row"><span>${t("st.size")}</span><button type="button" data-sz="0.9">−</button><button type="button" data-sz="1.1">＋</button></div>
        <div class="st-row"><span>${t("st.rotate")}</span><button type="button" data-rt="-15" aria-label="−15°">↺</button><button type="button" data-rt="15" aria-label="+15°">↻</button><button type="button" data-rt="0">0°</button></div>
        <div class="st-row"><span>${t("st.layer")}</span><button type="button" data-ly="front">${t("st.front")}</button><button type="button" data-ly="back">${t("st.back")}</button></div>
        <button type="button" class="btn-ghost danger st-remove" data-x="remove">${t("st.remove")}</button>`
        : `<p class="cal-hint">${t("st.pickHint")}</p>`;
    }
    function drawPanel() {
      const n = {}; all.forEach((p) => { if (showShop || !p.shop) n[p.cat] = (n[p.cat] || 0) + 1; });
      sh.querySelector(".st-cats").innerHTML = `<button type="button" data-fcat="" class="${fcat ? "" : "on"}">${t("m.all")}</button>` +
        ctx.catIds().filter((c) => n[c]).map((c) => `<button type="button" data-fcat="${c}" class="${fcat === c ? "on" : ""}">${esc(ctx.catName(c))} <span>${n[c]}</span></button>`).join("");
      const fq = q.toLocaleLowerCase("tr");
      const list = all.filter((p) => (showShop || !p.shop) && (!fcat || p.cat === fcat) && (!fseason || (p.seasons || []).includes(fseason))
        && (!fq || (p.name + " " + (p.color || "") + " " + ctx.catName(p.cat)).toLocaleLowerCase("tr").includes(fq)));
      const on = new Set(L.items.map(key));
      sh.querySelector(".st-list").innerHTML = list.length ? list.map((p) => `<button type="button" class="st-item ${on.has(p.k + ":" + p.id) ? "on" : ""}" data-add="${p.k}:${esc(p.id)}" title="${esc(p.name)}">
          <div>${p.src ? `<img src="${p.src}" alt="" loading="lazy" />` : `<span class="m-noimg">${esc(p.name.slice(0, 1).toUpperCase())}</span>`}</div>
          <small>${esc(p.name)}</small>${p.shop ? `<i class="st-shopbadge" title="${t("st.notOwned")}">🛍</i>` : ""}${on.has(p.k + ":" + p.id) ? `<i class="st-onbadge">✓</i>` : ""}</button>`).join("")
        : `<p class="cal-hint">${t(all.length ? "m.noneFilter" : "m.needItems")}</p>`;
    }
    const refresh = () => { drawBoard(); drawCtl(); drawPanel(); };
    refresh();

    function addPiece(k) {
      if (L.items.some((x) => key(x) === k)) { sel = k; drawBoard(); drawCtl(); return; }
      const p = byKey.get(k); if (!p) return;
      // Türüne göre başlangıç yeri; o yer doluysa biraz kaydırılır
      const others = L.items.map((x) => byKey.get(key(x))).filter(Boolean);
      const lay = autoLayout([...others.filter((x) => x.cat === p.cat), p]).pop();
      lay.z = maxZ() + 1;
      L.items.push(lay); sel = k; commit(); refresh();
    }
    const clampIt = (it) => { it.x = Math.max(-it.w * 0.7, Math.min(BW - it.w * 0.3, it.x)); it.y = Math.max(-it.h * 0.7, Math.min(BH - it.h * 0.3, it.y)); };
    function scale(it, f) {
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
      it.w = Math.max(40, Math.min(1600, it.w * f)); it.h = Math.max(40, Math.min(2000, it.h * f));
      it.x = Math.round(cx - it.w / 2); it.y = Math.round(cy - it.h / 2); it.w = Math.round(it.w); it.h = Math.round(it.h);
    }

    // ---- sürükle / boyutlandır / döndür (fare ve dokunmatik) ----
    let drag = null;
    board.addEventListener("pointerdown", (e) => {
      const el = e.target.closest(".st-piece");
      if (!el) { if (sel) { sel = null; drawBoard(); drawCtl(); } return; }
      e.preventDefault();
      const k = el.dataset.pk, it = L.items.find((x) => key(x) === k);
      if (sel !== k) { sel = k; drawBoard(); drawCtl(); }
      const r = board.getBoundingClientRect(), u = BW / r.width;
      const h = e.target.closest("[data-h]");
      const pel = board.querySelector(`[data-pk="${CSS.escape(k)}"]`);
      drag = { it, mode: h ? h.dataset.h : "move", sx: e.clientX, sy: e.clientY, o: { ...it }, u, r, el: pel };
      try { board.setPointerCapture(e.pointerId); } catch {}
    });
    board.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const { it, o, u, el } = drag, dx = (e.clientX - drag.sx) * u, dy = (e.clientY - drag.sy) * u;
      if (drag.mode === "move") { it.x = Math.round(o.x + dx); it.y = Math.round(o.y + dy); clampIt(it); }
      else if (drag.mode === "size") {
        const f = Math.max(0.15, (o.w + dx) / o.w);
        it.w = Math.round(Math.max(40, o.w * f)); it.h = Math.round(Math.max(40, o.h * f));
      } else if (drag.mode === "rot") {
        const cx = drag.r.left + ((o.x + o.w / 2) / BW) * drag.r.width, cy = drag.r.top + ((o.y + o.h / 2) / BH) * drag.r.height;
        let a = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI + 90;
        a = Math.round(a / 5) * 5; if (a > 180) a -= 360; it.r = a;
      }
      if (el) { el.style.left = (it.x / BW) * 100 + "%"; el.style.top = (it.y / BH) * 100 + "%"; el.style.width = (it.w / BW) * 100 + "%"; el.style.height = (it.h / BH) * 100 + "%"; el.style.transform = `rotate(${it.r || 0}deg)`; }
    });
    const end = () => { if (!drag) return; drag = null; commit(); };
    board.addEventListener("pointerup", end);
    board.addEventListener("pointercancel", end);
    // Klavye: oklar taşır (Shift ile daha çok), Delete kaldırır
    board.addEventListener("keydown", (e) => {
      const it = cur(); if (!it) return;
      const st = e.shiftKey ? 50 : 10, mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (mv) { e.preventDefault(); it.x += mv[0]; it.y += mv[1]; clampIt(it); commit(); drawBoard(); }
      else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); L.items = L.items.filter((x) => x !== it); sel = null; commit(); refresh(); }
    });

    sh.addEventListener("input", (e) => {
      if (e.target.classList.contains("st-search")) { q = e.target.value; drawPanel(); }
      else if (e.target.dataset.meta) meta[e.target.dataset.meta] = e.target.value;
      else if ("bgpick" in e.target.dataset) { L.bg = e.target.value; drawBoard(); }
    });
    sh.addEventListener("change", (e) => {
      if ("bgpick" in e.target.dataset) commit();
      else if ("knock" in e.target.dataset) { L.knock = e.target.checked; commit(); drawBoard(); }
      else if ("showshop" in e.target.dataset) { showShop = e.target.checked; drawPanel(); }
    });
    sh.querySelector(".st-rate").addEventListener("click", (e) => { const b = e.target.closest("[data-star]"); if (!b) return; meta.rating = +b.dataset.star === meta.rating ? 0 : +b.dataset.star; e.currentTarget.innerHTML = starsHTML(meta.rating, true); });
    sh.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || !sh.contains(b)) return;
      const it = cur(), d = b.dataset;
      if (d.add) addPiece(d.add);
      else if (d.fcat !== undefined) { fcat = d.fcat; drawPanel(); }
      else if (d.fseason !== undefined) { fseason = d.fseason; sh.querySelectorAll("[data-fseason]").forEach((x) => x.classList.toggle("on", x === b)); drawPanel(); }
      else if (d.bg) { L.bg = d.bg; sh.querySelector("[data-bgpick]").value = d.bg; commit(); drawBoard(); }
      else if (d.occ) { meta.occasion = meta.occasion === d.occ ? "" : d.occ; sh.querySelectorAll("[data-occ]").forEach((x) => x.classList.toggle("on", x.dataset.occ === meta.occasion)); }
      else if (d.season) { const s = d.season; meta.seasons = meta.seasons.includes(s) ? meta.seasons.filter((x) => x !== s) : [...meta.seasons, s]; b.classList.toggle("on", meta.seasons.includes(s)); }
      else if (d.mv && it) { const [mx, my] = d.mv.split(",").map(Number); it.x += mx * 20; it.y += my * 20; clampIt(it); commit(); drawBoard(); }
      else if (d.sz && it) { scale(it, +d.sz); commit(); drawBoard(); }
      else if (d.rt !== undefined && it) { it.r = +d.rt === 0 ? 0 : ((it.r || 0) + +d.rt + 540) % 360 - 180; commit(); drawBoard(); }
      else if (d.ly && it) {
        const order = [...L.items].sort((a, b2) => (a.z || 0) - (b2.z || 0)).filter((x) => x !== it);
        if (d.ly === "front") order.push(it); else order.unshift(it);
        order.forEach((x, i) => (x.z = i + 1)); commit(); drawBoard();
      }
      else if (d.x === "remove" && it) { L.items = L.items.filter((x) => x !== it); sel = null; commit(); refresh(); }
      else if (d.x === "undo") { if (hi > 0) restore(hi - 1); }
      else if (d.x === "redo") { if (hi < hist.length - 1) restore(hi + 1); }
      else if (d.x === "auto") { L.items = autoLayout(L.items.map((x) => byKey.get(key(x))).filter(Boolean)); commit(); refresh(); }
      else if (d.x === "clear") { if (!L.items.length) return; L.items = []; sel = null; commit(); refresh(); }
      else if (d.x === "cancel") ctx.cancel(o);
      else if (d.x === "save") {
        if (!L.items.length) { sh.querySelector(".st-msg").textContent = t("st.needPiece"); return; }
        L.items.forEach((x) => { delete x.fit; });
        ctx.save(o, { name: meta.name.trim(), occasion: meta.occasion, seasons: meta.seasons, rating: meta.rating, note: meta.note.trim(),
          items: L.items.filter((x) => x.k === "w").map((x) => x.id), wish: L.items.filter((x) => x.k === "s").map((x) => x.id), layout: L });
      }
    });
    return sh;
  }

  return { open, boardHTML, autoLayout, BW, BH };
})();
