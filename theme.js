// ---------- Aurea tema: aydınlık (varsayılan) / karanlık ----------
// Sayfa çizilmeden önce yüklenir, böylece açılışta beyaz/siyah yanıp sönme olmaz.
(() => {
  const KEY = "aurea.theme";
  let theme = "light";
  try { if (localStorage.getItem(KEY) === "dark") theme = "dark"; } catch {}

  function apply() {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" ? "#000000" : "#ffffff";
    document.querySelectorAll("[data-theme-toggle]").forEach((b) => {
      b.textContent = theme === "dark" ? "☀️" : "🌙";
      if (window.I18N) b.setAttribute("aria-label", I18N.t(theme === "dark" ? "theme.toLight" : "theme.toDark"));
    });
  }

  apply();
  document.addEventListener("DOMContentLoaded", apply);
  window.addEventListener("aurea:lang", apply);
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-theme-toggle]")) return;
    theme = theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, theme); } catch {}
    apply();
    // Yıllık özetteki ay renkleri temaya göre hesaplandığı için yeniden çizilir.
    // (Alışkanlık / Kilo ve Giderler hangi sayfada olursa olsun; tema menüden de değişebiliyor)
    try { if (window.renderWellness) window.renderWellness(); } catch {}
    try { if (window.renderFinance && document.querySelector("#view-finance.active")) window.renderFinance(); } catch {}
    window.dispatchEvent(new Event("aurea:theme"));
  });
})();
