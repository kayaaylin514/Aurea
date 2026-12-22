// ---------- Ayarlar sayfası: Yedekleme ----------
// Tam yedek indir, yedekten geri yükle (önce doğrulanır), dışa aktar (JSON), otomatik yedek ayarları,
// otomatik yedekler listesi ve yedekleme geçmişi. İşin kendisi backup.js'de (AureaBackup).
(() => {
  const B = window.AureaBackup, K = window.AureaKit, esc = K.esc;
  const root = document.getElementById("settings-root");
  if (!root || !B) return;
  let busy = "", snaps = [];
  const fmtDate = (ts) => ts ? new Date(ts).toLocaleString(I18N.locale(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
  const fmtSize = (n) => n == null ? "" : n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " KB" : (n / 1048576).toFixed(1) + " MB";
  const ago = (ts) => ts ? Math.floor((Date.now() - ts) / 864e5) : null;

  // localStorage anahtarı → okunur bölüm adı (dışa aktarma listesi için)
  const MOD = { "aurea.recipes": "nav.recipes", "aurea.calendar": "bk.m.calendar", "aurea.todo": "bk.m.todo", "aurea.shopping": "bk.m.shopping",
    "aurea.mealprep": "nav.mealprep", "aurea.diet": "nav.foodlog", "aurea.dietlib": "nav.dietlib", "aurea.plates": "nav.diet",
    "aurea.wellness": "bk.m.wellness", "aurea.water": "nav.water", "aurea.sleep": "nav.sleep", "aurea.period": "nav.period",
    "aurea.workout": "nav.workout", "aurea.finance": "nav.finance", "aurea.wishlist": "nav.wishlist", "aurea.fashion": "nav.fashion",
    "aurea.books": "nav.books", "aurea.notes": "nav.notes", "aurea.ideas": "nav.ideas", "aurea.pageNotes": "bk.m.pageNotes" };
  const modName = (k) => (MOD[k] ? t(MOD[k]) : k.replace(/^aurea\./, ""));

  const TYPE = { full: "bk.tFull", auto: "bk.tAuto", snapshot: "bk.tSnap", restore: "bk.tRestore", export: "bk.tExport" };
  const REASON = { auto: "bk.rAuto", "before-restore": "bk.rBefore", manual: "bk.rManual" };

  async function render() {
    snaps = await B.snapshots().catch(() => []);
    const m = B.meta(), d = ago(m.lastFull);
    const warn = m.remind && (d == null || d >= m.remind);
    const chip = (name, val, cur, label) => `<label><input type="radio" name="${name}" value="${val}" ${String(cur) === String(val) ? "checked" : ""} /><span>${label}</span></label>`;
    root.innerHTML = `
      <section class="d-card bk-card">
        <div class="d-head"><h3>${t("bk.fullTitle")}</h3></div>
        <p class="w-left">${t("bk.fullHint")}</p>
        <div class="bk-status ${warn ? "warn" : ""}">
          <span>${t("bk.lastFull")}: <b>${m.lastFull ? fmtDate(m.lastFull) : t("bk.never")}</b>${d != null ? ` · ${t("bk.daysAgo", { n: d })}` : ""}</span>
          <span>${t("bk.lastAuto")}: <b>${m.lastAuto ? fmtDate(m.lastAuto) : t("bk.never")}</b></span>
        </div>
        <div class="bk-actions">
          <button class="btn-primary" data-full ${busy ? "disabled" : ""}>⬇ ${t("bk.full")}</button>
          <label class="btn-ghost bk-file ${busy ? "disabled" : ""}">⬆ ${t("bk.restore")}<input type="file" accept=".zip,application/zip" data-restore hidden ${busy ? "disabled" : ""} /></label>
          <button class="btn-ghost" data-export ${busy ? "disabled" : ""}>⇪ ${t("bk.export")}</button>
          <button class="btn-ghost" data-snapnow ${busy ? "disabled" : ""}>＋ ${t("bk.snapNow")}</button>
        </div>
        <p class="bk-progress" aria-live="polite">${esc(busy)}</p>
      </section>

      <section class="d-card bk-card">
        <div class="d-head"><h3>${t("bk.autoTitle")}</h3></div>
        <p class="w-left">${t("bk.autoHint")}</p>
        <form class="kit-form bk-form" data-settings>
          <label class="m-check"><input type="checkbox" name="auto" ${m.auto ? "checked" : ""} /> <span>${t("bk.autoOn")}</span></label>
          <div><span class="field-label">${t("bk.freq")}</span><div class="f-chips">${chip("freq", "daily", m.freq, t("bk.daily"))}${chip("freq", "weekly", m.freq, t("bk.weekly"))}</div></div>
          <div><span class="field-label">${t("bk.keep")}</span><div class="f-chips">${[7, 14, 30].map((n) => chip("keep", n, m.keep, t("bk.keepN", { n }))).join("")}</div></div>
          <div><span class="field-label">${t("bk.remind")}</span><div class="f-chips">${[0, 7, 14, 30].map((n) => chip("remind", n, m.remind, n ? t("bk.remindN", { n }) : t("bk.off"))).join("")}</div></div>
        </form>
        <h4 class="bk-sub">${t("bk.snapsTitle")} <span>${snaps.length}</span></h4>
        ${snaps.length ? `<ul class="bk-list">${snaps.map((s) => `<li>
            <div><b>${fmtDate(s.at)}</b><small>${t(REASON[s.reason] || "bk.rManual")} · ${t("bk.nKeys", { n: s.keys })} · ${fmtSize(s.size)}</small></div>
            <span class="bk-btns"><button class="btn-ghost small" data-snapdl="${s.at}">⬇</button><button class="btn-ghost small" data-snaprestore="${s.at}">${t("bk.restoreShort")}</button></span>
          </li>`).join("")}</ul>` : `<p class="w-left">${t("bk.noSnaps")}</p>`}
      </section>

      <section class="d-card bk-card">
        <div class="d-head"><h3>${t("bk.histTitle")}</h3></div>
        ${m.log.length ? `<ul class="bk-list">${m.log.slice(0, 40).map((e) => `<li class="${e.ok === false ? "bad" : ""}">
            <div><b>${t(TYPE[e.type] || "bk.tSnap")}${e.ok === false ? " · " + t("bk.failed") : ""}</b><small>${fmtDate(e.at)}${e.name ? " · " + esc(e.name) : ""}${e.size ? " · " + fmtSize(e.size) : ""}${e.counts ? " · " + countsText(e.counts) : ""}${e.error ? " · " + esc(e.error) : ""}</small></div>
          </li>`).join("")}</ul>` : `<p class="w-left">${t("bk.noHist")}</p>`}
      </section>`;
  }
  const countsText = (c) => [c.keys != null ? t("bk.nKeys", { n: c.keys }) : "", c.photos != null ? t("bk.nPhotos", { n: c.photos }) : "", c.files ? t("bk.nFiles", { n: c.files }) : ""].filter(Boolean).join(", ");
  const progress = (msg) => { busy = msg; const p = root.querySelector(".bk-progress"); if (p) p.textContent = msg; };

  async function doFull() {
    progress(t("bk.pCollect")); render();
    const r = await B.fullBackup(progress);
    busy = ""; await render();
    if (!r.ok) alert(t("bk.fullFail", { e: r.error }));
    else progress(t("bk.fullDone", { name: r.name, size: fmtSize(r.size) }));
  }

  async function doRestore(file) {
    progress(t("bk.pVerify", { i: 0, n: "…" })); render();
    let info;
    try { info = await B.inspect(file, progress); info.fileName = file.name; }
    catch (e) { busy = ""; await render(); alert(t("bk.badFile")); return; }
    busy = ""; await render();
    if (!info.ok) { alert(t("bk.corrupt", { n: info.bad.length })); return; }
    const c = info.m.counts;
    const sh = K.open(`
      <div class="kit-form bk-confirm">
        <h3>${t("bk.restoreTitle")}</h3>
        <p class="w-left">${t("bk.restoreFrom", { d: fmtDate(Date.parse(info.m.createdAt)) })}</p>
        <ul class="bk-facts"><li>✓ ${t("bk.verified")}</li><li>${countsText(c)}</li><li>${fmtSize(file.size)}</li></ul>
        <p class="bk-warn">${t("bk.restoreWarn")}</p>
        <button type="button" class="btn-ghost" data-safefull>⬇ ${t("bk.safeFirst")}</button>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="button" class="btn-primary" data-go-restore>${t("bk.restoreNow")}</button></div>
        <p class="bk-progress" aria-live="polite"></p>
      </div>`);
    const pr = (msg) => { sh.querySelector(".bk-progress").textContent = msg; };
    sh.querySelector("[data-cancel]").onclick = K.close;
    sh.querySelector("[data-safefull]").onclick = async (e) => { e.target.disabled = true; const r = await B.fullBackup(pr); pr(r.ok ? t("bk.fullDone", { name: r.name, size: fmtSize(r.size) }) : t("bk.fullFail", { e: r.error })); };
    const go = sh.querySelector("[data-go-restore]");
    go.onclick = () => K.confirmDel(go, async () => {
      sh.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try { await B.restoreFull(info, pr); pr(t("bk.restored")); setTimeout(() => location.reload(), 800); }
      catch (e) { B.log({ type: "restore", ok: false, error: String(e.message || e) }); alert(t("bk.restoreFail", { e: String(e.message || e) })); K.close(); render(); }
    });
  }

  function exportDialog() {
    const keys = Object.keys(B.lsAll()).filter((k) => k.startsWith("aurea.") && k !== B.META).sort((a, b) => modName(a).localeCompare(modName(b), I18N.locale()));
    const sh = K.open(`
      <form class="kit-form">
        <h3>${t("bk.exportTitle")}</h3>
        <p class="w-left">${t("bk.exportHint")}</p>
        <div class="bk-pick"><button type="button" class="btn-ghost small" data-all>${t("bk.all")}</button><button type="button" class="btn-ghost small" data-none>${t("bk.none")}</button></div>
        <div class="bk-keys">${keys.map((k) => `<label class="m-check"><input type="checkbox" name="k" value="${esc(k)}" checked /> <span>${esc(modName(k))}</span><small>${esc(k)}</small></label>`).join("")}</div>
        <div class="form-actions"><button type="button" class="btn-ghost" data-cancel>${t("cancel")}</button><button type="submit" class="btn-primary">⇪ ${t("bk.exportGo")}</button></div>
      </form>`);
    const f = sh.querySelector("form");
    sh.querySelector("[data-cancel]").onclick = K.close;
    sh.querySelector("[data-all]").onclick = () => f.querySelectorAll("input[name=k]").forEach((i) => (i.checked = true));
    sh.querySelector("[data-none]").onclick = () => f.querySelectorAll("input[name=k]").forEach((i) => (i.checked = false));
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const sel = [...f.querySelectorAll("input[name=k]:checked")].map((i) => i.value);
      if (!sel.length) return;
      B.exportJSON(sel); K.close(); render();
    });
  }

  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.full != null) doFull();
    else if (b.dataset.export != null) exportDialog();
    else if (b.dataset.snapnow != null) { await B.snapshot("manual"); render(); }
    else if (b.dataset.snapdl) B.exportSnapshot(+b.dataset.snapdl);
    else if (b.dataset.snaprestore) {
      const at = +b.dataset.snaprestore;
      K.confirmDel(b, async () => { await B.restoreSnapshot(at); location.reload(); });
    }
  });
  root.addEventListener("change", (e) => {
    if (e.target.matches("[data-restore]")) { const f = e.target.files[0]; e.target.value = ""; if (f) doRestore(f); return; }
    const form = e.target.closest("[data-settings]");
    if (!form) return;
    const m = B.meta();
    m.auto = form.elements.auto.checked;
    m.freq = form.querySelector("input[name=freq]:checked").value;
    m.keep = +form.querySelector("input[name=keep]:checked").value;
    m.remind = +form.querySelector("input[name=remind]:checked").value;
    B.saveMeta(m); render();
  });

  // Tam yedek hatırlatıcısı: süresi geçtiyse günde en fazla bir kez küçük bir uyarı
  function remindCheck() {
    const m = B.meta();
    if (!m.remind) return;
    const d = ago(m.lastFull);
    if (d != null && d < m.remind) return;
    const today = new Date().toDateString();
    if (localStorage.getItem("aurea.backup.reminded") === today) return;
    localStorage.setItem("aurea.backup.reminded", today);
    const el = document.createElement("div");
    el.className = "bk-toast";
    el.innerHTML = `<span>${d == null ? t("bk.remindNever") : t("bk.remindAgo", { n: d })}</span><button class="btn-primary small" data-go="settings">${t("bk.goBackup")}</button><button class="close-x" aria-label="${t("close")}">✕</button>`;
    el.querySelector(".close-x").onclick = () => el.remove();
    el.querySelector("[data-go]").addEventListener("click", () => el.remove());
    document.body.appendChild(el);
  }
  setTimeout(remindCheck, 6000);

  window.renderSettings = render;
  // Sayfa doğrudan #settings ile açıldıysa (yenileme) hemen çiz
  if (location.hash === "#settings") render();
})();
