// ---------- Okuma modu: PDF'i tam ekranda okur (iPad / iPhone) ----------
// iOS'ta <iframe> içindeki PDF yalnızca ilk sayfayı (kapağı) gösterdiği için sayfalar PDF.js ile çizilir.
// Yatay ekran: iki sayfa yan yana (sol / sağ), dokun ya da kaydır → sayfa çevir.
// Dikey ekran: sayfalar alt alta, kaydırarak oku; +/− ile yakınlaştır.
// Kaldığın sayfa onPage(n) ile kaydedilir. PDF.js uygulamanın içinde (vendor/pdfjs), internet gerekmez.
(() => {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let libP = null;
  function lib() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (!libP) libP = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "vendor/pdfjs/pdf.min.js";
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "vendor/pdfjs/pdf.worker.min.js"; res(window.pdfjsLib); };
      s.onerror = () => { libP = null; rej(new Error("pdfjs")); };
      document.head.appendChild(s);
    });
    return libP;
  }

  async function open({ title, blob, page = 1, onPage, onClose }) {
    const el = document.createElement("div");
    el.className = "rd chrome";
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", title || "PDF");
    el.innerHTML = `
      <header class="rd-bar">
        <button class="rd-btn" data-rclose aria-label="${t("close")}">‹</button>
        <b class="rd-title">${esc(title)}</b>
        <span class="rd-zoom"><button class="rd-btn" data-rzoom="-1" aria-label="${t("bk.zoomOut")}">−</button><button class="rd-btn" data-rzoom="1" aria-label="${t("bk.zoomIn")}">＋</button></span>
        <label class="rd-pg"><input type="number" min="1" inputmode="numeric" data-rpage aria-label="${t("bk.page")}" /><span>/ <i data-rtotal>…</i></span></label>
        <button class="rd-btn" data-rclose aria-label="${t("close")}">✕</button>
      </header>
      <div class="rd-stage"><p class="rd-msg">${t("bk.loading")}</p></div>`;
    document.body.appendChild(el);
    document.documentElement.classList.add("rd-open");

    // iPad dikeyde sayfa 640 px genişliğe ölçekli; okurken gerçek çözünürlük kullanılsın, yön değişince sayfa yenilenmesin
    const vp = document.querySelector('meta[name="viewport"]'), vp0 = vp ? vp.getAttribute("content") : "";
    if (vp && document.documentElement.dataset.tablet) vp.setAttribute("content", "width=device-width, initial-scale=1, user-scalable=no, viewport-fit=cover");
    window.__aureaHoldReload = true;

    const stage = el.querySelector(".rd-stage"), pgIn = el.querySelector("[data-rpage]"), totEl = el.querySelector("[data-rtotal]");
    let pdf = null, N = 0, cur = Math.max(1, page | 0), mode = "", zoom = 1, closed = false, hideT = 0, sizes = [];
    const tasks = new Map();
    const dpr = () => Math.min(window.devicePixelRatio || 1, 3);

    function close() {
      if (closed) return; closed = true;
      tasks.forEach((tk) => { try { tk.cancel(); } catch {} });
      if (io) io.disconnect();
      window.removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey);
      el.remove(); document.documentElement.classList.remove("rd-open");
      if (pdf) pdf.destroy();
      window.__aureaHoldReload = false;
      if (window.__aureaReloadPending) { location.reload(); return; }
      if (vp && vp0) vp.setAttribute("content", vp0);
      if (onClose) onClose();
    }
    const showChrome = () => { el.classList.add("chrome"); clearTimeout(hideT); hideT = setTimeout(() => el.classList.remove("chrome"), 3000); };
    let saveT = 0;
    function setCur(n) {
      n = Math.min(Math.max(1, n), N || 1);
      cur = n;
      if (document.activeElement !== pgIn) pgIn.value = n;
      clearTimeout(saveT); saveT = setTimeout(() => onPage && onPage(cur), 500);
    }

    // bir sayfayı verilen kanvasa, verilen CSS genişliğinde çiz
    async function draw(n, canvas, cssW) {
      const prev = tasks.get(canvas); if (prev) { try { prev.cancel(); } catch {} }
      const pg = await pdf.getPage(n);
      const v1 = pg.getViewport({ scale: 1 });
      const scale = cssW / v1.width, k = dpr();
      // çok büyük kanvaslar iOS'ta boş kalabiliyor: piksel sayısını sınırla
      const kk = Math.min(k, Math.sqrt(16e6 / Math.max(1, (v1.width * scale) * (v1.height * scale))));
      const vp = pg.getViewport({ scale: scale * kk });
      canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
      canvas.style.width = cssW + "px"; canvas.style.height = Math.round(v1.height * scale) + "px";
      const task = pg.render({ canvasContext: canvas.getContext("2d"), viewport: vp });
      tasks.set(canvas, task);
      try { await task.promise; } catch {} finally { if (tasks.get(canvas) === task) tasks.delete(canvas); }
    }

    // ---- yatay: iki sayfa yan yana ----
    let spreadBusy = 0;
    async function showSpread() {
      const first = cur % 2 === 0 ? cur - 1 : cur; // 1-2, 3-4, …
      const pages = [first, first + 1].filter((n) => n >= 1 && n <= N);
      const my = ++spreadBusy;
      const W = stage.clientWidth, H = stage.clientHeight, gap = 4, padY = 16;
      const cvs = pages.map(() => document.createElement("canvas"));
      // her sayfa ekranın yarısına ve tam yüksekliğe sığsın
      const widths = pages.map((n) => { const s = sizes[n - 1] || sizes[0] || [600, 800]; return Math.floor(Math.min((W - 32 - gap) / 2, (H - padY * 2) * s[0] / s[1])); });
      await Promise.all(pages.map((n, i) => draw(n, cvs[i], widths[i])));
      if (my !== spreadBusy || closed) return;
      stage.innerHTML = `<div class="rd-spread"></div>`;
      const sp = stage.firstElementChild;
      cvs.forEach((c, i) => { c.className = "rd-page " + (i === 0 ? "l" : "r"); sp.appendChild(c); });
      setCur(first);
    }
    const turn = (d) => { const first = cur % 2 === 0 ? cur - 1 : cur, nx = first + d * 2; if (nx < 1 || nx > N) return; cur = nx; showSpread(); };

    // ---- dikey: sayfalar alt alta ----
    let io = null, scrollT = 0;
    function buildScroll() {
      const W = Math.floor((stage.clientWidth - 16) * zoom);
      stage.innerHTML = `<div class="rd-col" style="width:${W}px">${Array.from({ length: N }, (_, i) => {
        const s = sizes[i] || sizes[0] || [600, 800];
        return `<div class="rd-slot" data-n="${i + 1}" style="height:${Math.round(W * s[1] / s[0])}px"><canvas class="rd-page"></canvas></div>`;
      }).join("")}</div>`;
      if (io) io.disconnect();
      io = new IntersectionObserver((ents) => ents.forEach((en) => {
        const slot = en.target, c = slot.firstElementChild;
        if (en.isIntersecting) { if (!slot._drawn) { slot._drawn = true; draw(+slot.dataset.n, c, W); } }
        else if (slot._drawn) { slot._drawn = false; c.width = 0; c.height = 0; } // ekrandan uzaklaşanı boşalt (bellek)
      }), { root: stage, rootMargin: "1500px 0px" });
      stage.querySelectorAll(".rd-slot").forEach((s) => io.observe(s));
      const target = stage.querySelector(`.rd-slot[data-n="${cur}"]`);
      if (target) stage.scrollTop = target.offsetTop - 8;
      setCur(cur);
    }
    stage.addEventListener("scroll", () => {
      if (mode !== "scroll") return;
      clearTimeout(scrollT);
      scrollT = setTimeout(() => {
        const mid = stage.scrollTop + stage.clientHeight * 0.35;
        const slots = stage.querySelectorAll(".rd-slot");
        for (const s of slots) if (s.offsetTop + s.offsetHeight > mid) { setCur(+s.dataset.n); break; }
      }, 120);
    }, { passive: true });

    function layout() {
      const m = window.innerWidth > window.innerHeight ? "spread" : "scroll";
      mode = m; el.dataset.mode = m;
      if (m === "spread") showSpread(); else buildScroll();
    }
    let rT = 0;
    const onResize = () => { clearTimeout(rT); rT = setTimeout(layout, 200); };
    const onKey = (e) => {
      if (e.target === pgIn) return;
      if (e.key === "Escape") close();
      else if (mode === "spread" && (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ")) { e.preventDefault(); turn(1); }
      else if (mode === "spread" && (e.key === "ArrowLeft" || e.key === "PageUp")) { e.preventDefault(); turn(-1); }
    };

    el.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b && b.dataset.rclose != null) { close(); return; }
      if (b && b.dataset.rzoom) { zoom = Math.min(3, Math.max(1, zoom + (+b.dataset.rzoom) * 0.5)); if (mode === "scroll") buildScroll(); showChrome(); return; }
      if (e.target.closest(".rd-bar")) { showChrome(); return; }
      // sayfaya dokunma: kenarlar sayfa çevirir (yatay), orta kısım çubuğu gösterir/gizler
      if (mode === "spread") {
        const x = e.clientX / window.innerWidth;
        if (x > 0.72) { turn(1); return; }
        if (x < 0.28) { turn(-1); return; }
      }
      if (el.classList.contains("chrome")) { el.classList.remove("chrome"); clearTimeout(hideT); } else showChrome();
    });
    // yatayda parmakla sağa/sola kaydırarak sayfa çevir
    let sx = 0, sy = 0;
    stage.addEventListener("touchstart", (e) => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (mode !== "spread") return;
      const tch = e.changedTouches[0], dx = tch.clientX - sx, dy = tch.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
    }, { passive: true });
    pgIn.addEventListener("change", () => {
      const n = Math.min(Math.max(1, Math.round(+pgIn.value || 1)), N);
      cur = n; pgIn.blur();
      if (mode === "spread") showSpread(); else { const s = stage.querySelector(`.rd-slot[data-n="${n}"]`); if (s) stage.scrollTop = s.offsetTop - 8; setCur(n); }
    });
    window.addEventListener("resize", onResize);
    document.addEventListener("keydown", onKey);
    showChrome();

    try {
      const L = await lib();
      const data = new Uint8Array(await blob.arrayBuffer());
      pdf = await L.getDocument({ data, isEvalSupported: false }).promise;
      if (closed) { pdf.destroy(); return; }
      N = pdf.numPages; totEl.textContent = N; pgIn.max = N;
      if (cur > N) cur = 1;
      // sayfa boyutları (alt alta düzende yer ayırmak için); çok sayfalı kitaplarda ilk sayfanınki kullanılır
      const p1 = (await pdf.getPage(1)).getViewport({ scale: 1 });
      sizes = [[p1.width, p1.height]];
      if (N <= 400) {
        const all = await Promise.all(Array.from({ length: N }, (_, i) => pdf.getPage(i + 1).then((p) => { const v = p.getViewport({ scale: 1 }); return [v.width, v.height]; })));
        sizes = all;
      }
      if (closed) return;
      layout();
    } catch (err) {
      stage.innerHTML = `<p class="rd-msg">${t("bk.readFail")}</p>`;
    }
    return { close };
  }
  window.AureaReader = { open };
})();
