// ---------- Sayfa notları (Meal Prep, Su) ----------
// Her sayfanın tek bir not alanı var; yazdıkça kendiliğinden kaydedilir.
(() => {
  const KEY = "aurea.pageNotes";
  let notes = {};
  try { notes = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(notes)); return true; } catch { return false; } };

  document.querySelectorAll("[data-page-notes]").forEach((ta) => {
    const page = ta.dataset.pageNotes;
    const badge = ta.closest(".page-notes")?.querySelector(".pn-saved");
    ta.value = notes[page] || "";
    let timer = null, hide = null;
    ta.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        notes[page] = ta.value;
        if (save() && badge) {
          badge.textContent = I18N.t("pn.saved");
          clearTimeout(hide);
          hide = setTimeout(() => (badge.textContent = ""), 1500);
        }
      }, 400);
    });
  });
})();
