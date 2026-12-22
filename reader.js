// ---------- Okuma modu: PDF'i tam ekranda okur (iPad / iPhone) ----------
// iOS'ta <iframe> içindeki PDF yalnızca ilk sayfayı (kapağı) gösterdiği için sayfalar PDF.js ile çizilir.
// Yatay ekran: iki sayfa yan yana (sol / sağ), dokun ya da kaydır → sayfa çevir.
// Dikey ekran: tek sayfa, aynı şekilde dokun ya da kaydır → sayfa çevir.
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
        <label class="rd-pg"><input type="number" min="1" inputmode="numeric" data-rpage aria-label="${t("bk.page")}" /><span>/ <i data-rtotal>…</i></span></label>
        <button class="rd-btn" data-rclose aria-label="${t("close")}">✕</button>
      </header>
      <div class="rd-stage"><p class="rd-msg">${t("bk.loading")}</p></div>
      <button class="rd-fclose" data-rclose aria-label="${t("close")}">✕</button>
      <div class="rd-fpg" aria-hidden="true"></div>`;
    document.body.appendChild(el);
    document.documentElement.classList.add("rd-open");

    // iPad dikeyde sayfa 640 px genişliğe ölçekli; okurken gerçek çözünürlük kullanılsın, yön değişince sayfa yenilenmesin
    const vp = document.querySelector('meta[name="viewport"]'), vp0 = vp ? vp.getAttribute("content") : "";
    if (vp && !window.__AUREA_ZOOM && document.documentElement.dataset.tablet) vp.setAttribute("content", "width=device-width, initial-scale=1, user-scalable=no, viewport-fit=cover");
    window.__aureaHoldReload = true;

    const stage = el.querySelector(".rd-stage"), pgIn = el.querySelector("[data-rpage]"), totEl = el.querySelector("[data-rtotal]");
    let pdf = null, N = 0, cur = Math.max(1, page | 0), mode = "", closed = false, hideT = 0, sizes = [];
    const tasks = new Map();
    const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
    // Kanvasları hemen boşalt: iPad'de eski sayfaların belleği birikince ekranın bir kısmı çizilemiyordu
    const freeCanvas = (c) => { if (c) { c.width = 0; c.height = 0; } };

    function close() {
      if (closed) return; closed = true;
      tasks.forEach((tk) => { try { tk.cancel(); } catch {} });
      if (io) io.disconnect();
      window.removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey);
      stage.querySelectorAll("canvas").forEach(freeCanvas);
      el.remove(); document.documentElement.classList.remove("rd-open");
      if (pdf) pdf.destroy();
      window.__aureaHoldReload = false;
      if (window.__aureaReloadPending) { location.reload(); return; }
      if (vp && vp0 && !window.__AUREA_ZOOM) vp.setAttribute("content", vp0);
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
      try { await task.promise; } catch {} finally { if (tasks.get(canvas) === task) tasks.delete(canvas); try { pg.cleanup(); } catch {} }
    }

    // ---- yatay: iki sayfa yan yana; dikey: tek sayfa ----
    let spreadBusy = 0;
    const per = () => (mode === "spread" ? 2 : 1);
    const firstOf = (n) => (per() === 2 ? (n % 2 === 0 ? n - 1 : n) : n); // yatayda 1-2, 3-4, …
    async function showSpread() {
      const first = firstOf(cur);
      const pages = [first, first + 1].slice(0, per()).filter((n) => n >= 1 && n <= N);
      const my = ++spreadBusy;
      const W = stage.clientWidth, H = stage.clientHeight, gap = 4, padY = 16;
      const cvs = pages.map(() => document.createElement("canvas"));
      // her sayfa ekranın yarısına ve tam yüksekliğe sığsın
      const widths = pages.map((n) => { const s = sizes[n - 1] || sizes[0] || [600, 800]; return Math.floor(Math.min((W - 32 - gap * (pages.length - 1)) / pages.length, (H - padY * 2) * s[0] / s[1])); });
      await Promise.all(pages.map((n, i) => draw(n, cvs[i], widths[i])));
      if (my !== spreadBusy || closed) { cvs.forEach(freeCanvas); return; }
      stage.querySelectorAll("canvas").forEach(freeCanvas);
      stage.innerHTML = `<div class="rd-spread"></div>`;
      const sp = stage.firstElementChild;
      cvs.forEach((c, i) => { c.className = "rd-page " + (pages.length === 1 ? "one" : i === 0 ? "l" : "r"); sp.appendChild(c); });
      setCur(first);
    }
    // ---- telefon: sayfalar ekran genişliğinde alt alta, kaydırarak okunur ----
    let io = null, tops = [], scrollT = 0;
    const fpg = el.querySelector(".rd-fpg");
    const isScroll = () => mode === "scroll";
    function showScroll() {
      if (io) { io.disconnect(); io = null; }
      stage.querySelectorAll("canvas").forEach(freeCanvas);
      const W = stage.clientWidth, gap = 3;
      const col = document.createElement("div"); col.className = "rd-col";
      const slots = [];
      for (let n = 1; n <= N; n++) {
        const sz = sizes[n - 1] || sizes[0] || [600, 800];
        const d = document.createElement("div"); d.className = "rd-slot"; d.dataset.n = n;
        d.style.height = Math.round(W * sz[1] / sz[0]) + "px";
        col.appendChild(d); slots.push(d);
      }
      col.style.gap = gap + "px";
      stage.innerHTML = ""; stage.appendChild(col);
      tops = slots.map((d) => d.offsetTop);
      io = new IntersectionObserver((ents) => {
        ents.forEach((en) => {
          const d = en.target, n = +d.dataset.n;
          if (en.isIntersecting) {
            if (d.firstChild) return;
            const c = document.createElement("canvas"); c.className = "rd-page"; d.appendChild(c);
            draw(n, c, W).then(() => {
              if (closed || c.parentNode !== d) return;
              const h = parseFloat(c.style.height);
              if (h && Math.abs(h - d.offsetHeight) > 1) { // gerçek sayfa boyu farklıysa yerini düzelt (üstteyse kaydırma kaymasın)
                const above = d.offsetTop < stage.scrollTop, diff = h - d.offsetHeight;
                d.style.height = h + "px"; tops = slots.map((x) => x.offsetTop);
                if (above) stage.scrollTop += diff;
              }
            });
          } else if (d.firstChild) {
            const c = d.firstChild, tk = tasks.get(c); if (tk) { try { tk.cancel(); } catch {} }
            freeCanvas(c); c.remove();
          }
        });
      }, { root: stage, rootMargin: "120% 0px" });
      slots.forEach((d) => io.observe(d));
      stage.scrollTop = tops[cur - 1] || 0;
      fpg.textContent = cur + " / " + N; setCur(cur);
    }
    function onScroll() {
      if (!isScroll() || !tops.length) return;
      const y = stage.scrollTop + stage.clientHeight * 0.4;
      let lo = 0, hi = tops.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tops[m] <= y) lo = m; else hi = m - 1; }
      if (lo + 1 !== cur) setCur(lo + 1);
      fpg.textContent = cur + " / " + N;
      el.classList.add("rd-scrolling"); clearTimeout(scrollT); scrollT = setTimeout(() => el.classList.remove("rd-scrolling"), 1500);
    }
    stage.addEventListener("scroll", onScroll, { passive: true });
    const goTo = (n) => { cur = n; if (isScroll()) { stage.scrollTop = tops[n - 1] || 0; fpg.textContent = n + " / " + N; setCur(n); } else showSpread(); };

    const turn = (d) => { if (isScroll()) { const n = cur + d; if (n >= 1 && n <= N) goTo(n); return; } const nx = firstOf(cur) + d * per(); if (nx < 1 || nx > N) return; cur = nx; showSpread(); };

    function layout() {
      const R = document.documentElement, phone = R.dataset.device === "phone" && !R.dataset.tablet;
      const m = phone ? "scroll" : window.innerWidth > window.innerHeight ? "spread" : "single";
      mode = m; el.dataset.mode = m;
      if (m === "scroll") showScroll(); else { if (io) { io.disconnect(); io = null; } tops = []; showSpread(); }
    }
    let rT = 0;
    const onResize = () => { clearTimeout(rT); rT = setTimeout(layout, 200); };
    const onKey = (e) => {
      if (e.target === pgIn) return;
      if (e.key === "Escape") close();
      else if ((e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ")) { e.preventDefault(); turn(1); }
      else if ((e.key === "ArrowLeft" || e.key === "PageUp")) { e.preventDefault(); turn(-1); }
    };

    el.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b && b.dataset.rclose != null) { close(); return; }
      if (e.target.closest(".rd-bar")) { showChrome(); return; }
      // sayfaya dokunma: kenarlar sayfa çevirir, orta kısım çubuğu gösterir/gizler (telefonda kaydırarak okunur, dokunma yalnızca çubuğu açar)
      if (!isScroll()) {
        const x = e.clientX / window.innerWidth;
        if (x > 0.72) { turn(1); return; }
        if (x < 0.28) { turn(-1); return; }
      }
      if (el.classList.contains("chrome")) { el.classList.remove("chrome"); clearTimeout(hideT); } else showChrome();
    });
    // parmakla sağa/sola kaydırarak sayfa çevir
    let sx = 0, sy = 0;
    stage.addEventListener("touchstart", (e) => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      const tch = e.changedTouches[0], dx = tch.clientX - sx, dy = tch.clientY - sy;
      if (isScroll()) return;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
    }, { passive: true });
    pgIn.addEventListener("change", () => {
      const n = Math.min(Math.max(1, Math.round(+pgIn.value || 1)), N);
      pgIn.blur();
      goTo(n);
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
