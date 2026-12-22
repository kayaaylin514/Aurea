// ---------- Storage ----------
const STORE_KEY = "aurea.recipes";

const sampleRecipes = [
  {
    id: crypto.randomUUID(),
    name: "Mercimek Çorbası",
    emoji: "🥣",
    tags: ["Soup"],
    time: 35,
    servings: 4,
    ingredients: ["1 su bardağı kırmızı mercimek", "1 adet soğan", "1 adet havuç", "1 adet patates", "1 yemek kaşığı tereyağı", "1 tatlı kaşığı pul biber", "6 su bardağı su", "Tuz, karabiber, kimyon"],
    steps: ["Soğanı tereyağında kavurun.", "Doğranmış havuç ve patatesi ekleyip birkaç dakika çevirin.", "Yıkanmış mercimeği ve suyu ekleyin, sebzeler yumuşayana kadar pişirin.", "Blenderdan geçirin, baharatları ekleyin.", "Üzerine pul biberli tereyağı gezdirip servis edin."],
    notes: "Limonla servis etmeyi unutma 🍋",
  },
  {
    id: crypto.randomUUID(),
    name: "Fırında Sebzeli Tavuk",
    emoji: "🍗",
    tags: ["Main"],
    time: 60,
    servings: 3,
    ingredients: ["4 adet tavuk but", "2 adet patates", "1 adet kırmızı biber", "1 adet kabak", "3 yemek kaşığı zeytinyağı", "1 tatlı kaşığı kekik", "Tuz, karabiber"],
    steps: ["Fırını 200°C'ye ısıtın.", "Sebzeleri iri doğrayın.", "Tavuk ve sebzeleri zeytinyağı ve baharatlarla harmanlayın.", "Tepsiye dizip 45–50 dakika pişirin."],
    notes: "",
  },
  {
    id: crypto.randomUUID(),
    name: "Fırın Sütlaç",
    emoji: "🍮",
    tags: ["Dessert"],
    time: 70,
    servings: 6,
    ingredients: ["1 litre süt", "1/2 su bardağı pirinç", "1 su bardağı şeker", "2 yemek kaşığı pirinç unu", "1 paket vanilya", "Tarçın (isteğe bağlı)"],
    steps: ["Pirinci az suyla yumuşayana kadar haşlayın.", "Sütü ekleyip kaynatın.", "Şekeri ve suyla açılmış pirinç ununu ekleyin, koyulaşana kadar karıştırın.", "Vanilyayı ekleyip güveçlere paylaştırın.", "Fırının üst ızgarasında üzeri kızarana kadar pişirin."],
    notes: "Soğuk servis edilir.",
  },
];

function loadRecipes() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (Array.isArray(saved)) {
      // Eski "kategori" alanı etikete dönüştürülür.
      saved.forEach((r) => {
        if (!Array.isArray(r.tags)) r.tags = r.category ? [r.category] : [];
        delete r.category;
        // Notion'dan gelen "Notion puanı: ★★★★★" notu yıldız puanına dönüştürülür.
        const m = /^Notion puanı: (★{1,5})\s*$/m.exec(r.notes || "");
        if (m) {
          if (!r.rating) r.rating = m[1].length;
          r.notes = r.notes.replace(m[0], "").trim();
        }
      });
      return saved;
    }
  } catch {}
  return sampleRecipes;
}
function saveRecipes() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(recipes)); } catch {}
}
let recipes = loadRecipes();
saveRecipes();

// ---------- Photos (IndexedDB: fotoğraflar için geniş depolama alanı) ----------
const photoURLs = new Map(); // recipeId -> görüntülenebilir adres
function setPhotoURL(id, blob) {
  if (photoURLs.has(id)) URL.revokeObjectURL(photoURLs.get(id));
  if (blob) photoURLs.set(id, URL.createObjectURL(blob));
  else photoURLs.delete(id);
}
async function savePhoto(id, blob) {
  await AureaDB.put("photos", id, blob);
  setPhotoURL(id, blob);
}
async function deletePhoto(id) {
  await AureaDB.del("photos", id);
  setPhotoURL(id, null);
}
// Kartta gösterilecek fotoğraf: önce kendi yüklediğin, yoksa Notion'dan gelen dosya.
const photoSrc = (r) => photoURLs.get(r.id) || r.photo || "";
// Kapak fotoğrafının konumu (Notion'daki "yeniden konumlandır" gibi), yüzde olarak
const posStyle = (r) => (r.photoPos ? ` style="object-position:${r.photoPos.x}% ${r.photoPos.y}%"` : "");
async function loadPhotos() {
  (await AureaDB.all("photos")).forEach(([id, blob]) => setPhotoURL(id, blob));
}
// Telefon fotoğraflarını en fazla 1200px'e küçültüp JPEG olarak sıkıştırır.
function shrinkImage(file, max = 1200) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const src = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(src);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("resim"))), "image/jpeg", 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(src); reject(new Error("resim")); };
    img.src = src;
  });
}

// ---------- Helpers ----------
// 5 yıldızlı puan. interactive=true ise her yıldız tıklanabilir bir butondur.
function starsHTML(rating = 0, interactive = false) {
  return [1, 2, 3, 4, 5].map((n) => {
    const cls = `star ${n <= rating ? "on" : ""}`;
    return interactive
      ? `<button type="button" class="${cls}" data-star="${n}" aria-label="${t("r.starAria", { n })}">★</button>`
      : `<span class="${cls}">★</span>`;
  }).join("");
}
const $ = (s) => document.querySelector(s);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Navigation ----------
const VIEWS = ["home", "recipes", "diet", "workout", "habits", "weight", "water", "sleep", "period", "foodlog", "finance", "wishlist", "fashion", "books", "notes", "ideas", "settings"];
// Çatı sayfalar: Wellness (Kilo, Su, Spor, Sağlıklı Beslenme) ve Mutfak (Tarifler, Yemek Planlama).
// Her alt sayfanın üstünde aynı sekme çubuğu durur; menüde sadece çatı sayfa görünür.
const HUBS = {
  // Wellness iki grup: üstte takip (Kilo · Su · Spor · Uyku · Regl), altta beslenme (Tabak Fikirleri · Diyet Arşivi · Yemek Takibi)
  wellness: { title: "nav.wellness", views: [["weight", "nav.weight"], ["water", "nav.water"], ["workout", "nav.workout"], ["sleep", "nav.sleep"], ["period", "nav.period"], ["diet", "nav.diet"], ["foodlog", "nav.foodlog"]], groups: [5, 2] },
  kitchen: { title: "nav.kitchen", views: [["recipes", "nav.recipes"]] },
};
// Wellness sekme simgeleri (menüdeki çizgi simgelerle aynı stil)
const HUB_ICONS = Object.fromEntries(Object.entries({
  weight: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M8.6 10.2a4.6 4.6 0 0 1 6.8 0"/><path d="m12 9.6 1.4-1.8"/>',
  water: '<path d="M12 3.8s-5.8 6.4-5.8 10.3a5.8 5.8 0 0 0 11.6 0c0-3.9-5.8-10.3-5.8-10.3z"/><path d="M9.4 14.6a2.7 2.7 0 0 0 2.4 2.5"/>',
  workout: '<path d="M7 7.5v9M17 7.5v9M4.5 9.8v4.4M19.5 9.8v4.4M7 12h10"/>',
  sleep: '<path d="M19.2 14.8A7.6 7.6 0 0 1 9.2 4.8a7.6 7.6 0 1 0 10 10z"/>',
  period: '<circle cx="12" cy="12" r="8"/><path d="M12 8.2s-2.6 2.9-2.6 4.6a2.6 2.6 0 0 0 5.2 0c0-1.7-2.6-4.6-2.6-4.6z"/>',
  diet: '<circle cx="13.5" cy="12" r="6.5"/><circle cx="13.5" cy="12" r="3.4"/><path d="M4.5 4.5v15M3 4.5v3.6a1.5 1.5 0 0 0 3 0V4.5"/>',
  foodlog: '<rect x="5" y="4.5" width="14" height="16" rx="3"/><path d="M9 4.5V3.3M15 4.5V3.3M8.6 12.6l2.2 2.2 4.4-4.4"/>',
}).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`]));
// iPhone'da Yemek Takibi simgesi avokado
const PHONE_ICONS = { foodlog: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2c-2.7 0-4.1 2.7-4.7 5.6-.5 2.4-2.6 3.8-2.6 6.6a7.3 7.3 0 0 0 14.6 0c0-2.8-2.1-4.2-2.6-6.6-.6-2.9-2-5.6-4.7-5.6z"/><circle cx="12" cy="15.2" r="3"/></svg>' };
const hubOf = (v) => Object.keys(HUBS).find((k) => HUBS[k].views.some(([x]) => x === v));
const hubLast = (h) => { let v = ""; try { v = localStorage.getItem("aurea.hub." + h) || ""; } catch {} return HUBS[h].views.some(([x]) => x === v) ? v : HUBS[h].views[0][0]; };
window.AureaHubs = { HUBS, hubOf };
const isPhone = () => document.documentElement.dataset.device === "phone";
// iPhone ve iPad (dikey ve yatay): ortak dokunmatik düzen parçaları (menüde tema/dil, tek satır Wellness sekmeleri…)
const isTouchApp = () => ["phone", "tablet"].includes(document.documentElement.dataset.device);
const viewFromHash = () => {
  const h = location.hash.slice(1);
  if (HUBS[h]) return hubLast(h);
  // kaldırılan sayfalar (veriler duruyor): eski bağlantılar en yakın sayfaya gider
  if (h === "mealprep") return "recipes";
  if (h === "dietlib") return "foodlog";
  // Eklenebilecekler sayfası kaldırıldı (tüm cihazlar): içeriği "Eklenebilecekler" notunda
  if (h === "ideas") {
    try { history.replaceState(null, "", "#notes"); } catch {}
    clearTimeout(viewFromHash._ideasT);
    viewFromHash._ideasT = setTimeout(() => window.AureaNotes && AureaNotes.openIdeas && AureaNotes.openIdeas(), 250);
    return "notes";
  }
  return VIEWS.includes(h) ? h : "home"; };
Object.entries(HUBS).forEach(([hub, cfg]) => cfg.views.forEach(([v]) => {
  const sec = document.getElementById("view-" + v);
  const head = sec && sec.querySelector(".page-head");
  if (!head) return;
  const h2 = head.querySelector("h2");
  if (h2) { h2.dataset.i18n = cfg.title; h2.textContent = t(cfg.title); }
  if (cfg.groups) {
    // gruplu sekmeler: her grup ayrı satır, her sekmede simge + ad
    let i = 0;
    // iPhone: tek satır, yalnızca simgeler (adlar ekranda görünmez ama erişilebilir ad olarak kalır)
    const rows = isTouchApp() ? [cfg.views] : cfg.groups.map((n) => cfg.views.slice(i, (i += n)));
    head.insertAdjacentHTML("afterend", `<div class="hub-groups">${rows.map((row) => `<nav class="hub-tabs hub-tabs-${row.length}" role="tablist">${row.map(([x, k]) =>
      `<button type="button" role="tab" class="hub-tab ${x === v ? "on" : ""}" aria-selected="${x === v}" data-go="${x}">${(isTouchApp() && PHONE_ICONS[x]) || HUB_ICONS[x] || ""}<b data-i18n="${k}">${t(k)}</b></button>`).join("")}</nav>`).join("")}</div>`);
    return;
  }
  if (cfg.views.length < 2) return; // tek sekmeli çatıda sekme çubuğu yok
  head.insertAdjacentHTML("afterend", `<nav class="hub-tabs" role="tablist">${cfg.views.map(([x, k]) =>
    `<button type="button" role="tab" class="hub-tab ${x === v ? "on" : ""}" aria-selected="${x === v}" data-go="${x}" data-i18n="${k}">${t(k)}</button>`).join("")}</nav>`);
}));

function show(view) {
  document.body.classList.toggle("is-home", view === "home"); // tema / dil düğmeleri yalnızca ana sayfada
  document.body.classList.remove("nav-up"); // sayfa değişince üst şerit görünür
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));
  const hub = hubOf(view);
  document.querySelectorAll(".menu-item").forEach((t) => t.classList.toggle("active", t.dataset.go === view || t.dataset.go === hub));
  if (hub) try { localStorage.setItem("aurea.hub." + hub, view); } catch {}
  closeMenu();
  if (view === "habits" || view === "weight") window.renderWellness();
  if (view === "foodlog" && window.renderDiet) window.renderDiet();
  if (view === "diet" && window.AureaPlates) window.AureaPlates.render();
  if (view === "water" && window.renderWater) window.renderWater();
  if (view === "sleep" && window.renderSleep) window.renderSleep();
  if (view === "period" && window.renderPeriod) window.renderPeriod();
  const R = { finance: "renderFinance", wishlist: "renderWishlist", fashion: "renderFashion", books: "renderBooks", notes: "renderNotes" }[view];
  if (R && window[R]) window[R]();
  if (view === "ideas" && window.renderIdeas) window.renderIdeas();
  if (view === "settings" && window.renderSettings) window.renderSettings();
  window.scrollTo({ top: 0 });
}
// ---------- iPhone / iPad klavyesi: her alana uygun klavye, odaklanan alan görünür kalsın ----------
if (isTouchApp()) {
  const tuneInput = (el) => {
    if (el.dataset.kbd) return;
    el.dataset.kbd = "1";
    const ty = el.type, nm = (el.name || el.dataset.f || el.dataset.set || "").toLowerCase();
    if (!el.inputMode) {
      if (ty === "number") el.inputMode = el.step && el.step !== "any" && Number(el.step) >= 1 ? "numeric" : "decimal";
      else if (ty === "text" && /price|amount|budget|goal|fiyat|tutar/.test(nm)) el.inputMode = "decimal";
      else if (ty === "url") el.inputMode = "url";
      else if (ty === "email") el.inputMode = "email";
      else if (ty === "search") el.inputMode = "search";
    }
    if (/url|link/.test(nm) || el.inputMode === "url") { el.autocapitalize = "off"; el.spellcheck = false; }
  };
  const scanInputs = (n) => { if (n.nodeType !== 1) return; if (n.tagName === "INPUT") tuneInput(n); else n.querySelectorAll("input").forEach(tuneInput); };
  scanInputs(document.body);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scanInputs))).observe(document.body, { childList: true, subtree: true });
  // Klavye açıldıktan sonra alan klavyenin ya da üst şeridin altında kaldıysa ortaya kaydır
  const TYPING = "input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=color]), textarea, select, [contenteditable=true]";
  document.addEventListener("focusin", (e) => {
    const el = e.target;
    if (!el.matches || !el.matches(TYPING)) return;
    setTimeout(() => {
      if (document.activeElement !== el) return;
      const r = el.getBoundingClientRect(), vv = window.visualViewport, h = vv ? vv.height : innerHeight, top = vv ? vv.offsetTop : 0;
      // açılır kartın içindeki alan: sayfayı değil yalnızca kartın kendisini kaydır (kart ekrandan kaymasın)
      const sh = el.closest("dialog.sheet");
      if (sh) {
        const sr = sh.getBoundingClientRect();
        if (r.bottom > sr.bottom - 12 || r.top < sr.top + 12) sh.scrollTop += (r.top - sr.top) - sh.clientHeight / 3;
        return;
      }
      if (r.bottom > top + h - 16 || r.top < top + 70) el.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 380);
  });
  // Klavye açılınca iOS görünür alanı kaydırıyor; açık kart o alana yerleşsin (yoksa ekran boş/beyaz ya da kararmış kalıyor)
  const vv = window.visualViewport;
  if (vv) {
    const root = document.documentElement;
    const syncVV = () => {
      root.classList.toggle("kb-open", window.innerHeight - vv.height > 120);
      root.style.setProperty("--vvh", Math.round(vv.height) + "px");
      root.style.setProperty("--vvt", Math.round(vv.offsetTop) + "px");
    };
    vv.addEventListener("resize", syncVV); vv.addEventListener("scroll", syncVV); syncVV();
  }
}

// ---------- Ana sayfa menüsü (☰): bölümler baloncuk olarak açılır ----------
const menuBtn = $("#menu-btn");
const menuPanel = $("#menu-panel");
// iPhone: tema ve dil düğmeleri sayfada değil, ☰ menüsünün en altında (seçim her yerde geçerli, kalıcı)
if (isTouchApp() && menuPanel) { const p = $(".prefs"); if (p) { p.classList.add("menu-prefs"); menuPanel.appendChild(p); } }
function closeMenu() {
  if (!menuPanel || menuPanel.hidden) return;
  menuPanel.hidden = true;
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.classList.remove("open");
}
menuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  if (!menuPanel.hidden) return closeMenu();
  menuPanel.style.top = Math.round(menuBtn.getBoundingClientRect().bottom + 12) + "px";
  menuPanel.hidden = false;
  menuBtn.setAttribute("aria-expanded", "true");
  menuBtn.classList.add("open");
});
document.addEventListener("click", (e) => { if (!e.target.closest("#menu-panel, #menu-btn")) closeMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

// ---------- Köpekler: basınca kalp içinde adı çıkar ----------
document.querySelectorAll(".pet").forEach((b) => {
  b.addEventListener("click", () => {
    b.classList.remove("show");
    void b.offsetWidth; // animasyonu baştan başlat
    b.classList.add("show");
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove("show"), 2000);
  });
});
// Sesli asistan: "Blacky'yi sev" → o köpeğin kalbi çıkar
window.AureaPets = {
  names: () => [...document.querySelectorAll(".pet")].map((b) => b.getAttribute("aria-label")),
  love(name) { const b = [...document.querySelectorAll(".pet")].find((x) => x.getAttribute("aria-label") === name); if (b) b.click(); return !!b; },
};

function go(view) {
  if (viewFromHash() === view && location.hash) show(view);
  else location.hash = view; // hashchange -> show()
}
window.addEventListener("hashchange", () => show(viewFromHash()));
document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-go]");
  if (target) go(target.dataset.go);
});

// ---------- Home ----------
function renderHome() {
  const now = new Date();
  $("#today").textContent = now.toLocaleDateString(I18N.locale(), { weekday: "long", day: "numeric", month: "long" });
  const rc = $("#recipe-count"); if (rc) rc.textContent = t("home.recipeCount", { n: recipes.length });
}

// ---------- Tags ----------
let activeTag = null;
const lower = (s) => s.toLocaleLowerCase("tr");
// Hazır etiketler (Sweet, Soup…) seçili dilde gösterilir; kayıtlı adı değişmez.
// Fav'ın görünen adı değiştirilebilir ("Favoriler"); içeride hep "Fav" kalır, ♥ düğmesi ona bağlı
const FAV_LABEL_KEY = "aurea.favLabel";
let favLabel = "";
try { favLabel = localStorage.getItem(FAV_LABEL_KEY) || ""; } catch {}
const tagLabel = (tag) => { if (tag === "Fav" && favLabel) return favLabel; const k = "tag." + tag; const v = t(k); return v === k ? tag : v; };
// Yazılan ad, etiketin kayıtlı adıyla ya da görünen adıyla eşleşiyor mu?
const sameTag = (tag, name) => lower(tag) === lower(name) || lower(tagLabel(tag)) === lower(name);
// "Sos için:" gibi kısa, iki noktayla biten satırlar alt başlık olarak gösterilir.
const isSubhead = (s) => s.length <= 45 && /:$/.test(s);
// Henüz hiçbir tarifte kullanılmayan, elle eklenmiş etiketler de listede kalsın diye ayrıca saklanır.
const TAGS_KEY = "aurea.recipeTags";
let customTags = [];
try { customTags = JSON.parse(localStorage.getItem(TAGS_KEY)) || []; } catch {}
const saveCustomTags = () => { try { localStorage.setItem(TAGS_KEY, JSON.stringify(customTags)); } catch {} };
// "Fav" sabit bir etikettir: listede hep "Tümü"nün hemen altında durur.
const FAV = "Fav";
const isFav = (r) => (r.tags || []).includes(FAV);
// Kullanıcının kalemle belirlediği sıra; sırası olmayan etiketler alfabetik olarak sona eklenir.
const TAG_ORDER_KEY = "aurea.tagOrder";
let tagOrder = [];
try { tagOrder = JSON.parse(localStorage.getItem(TAG_ORDER_KEY)) || []; } catch {}
const saveTagOrder = () => { try { localStorage.setItem(TAG_ORDER_KEY, JSON.stringify(tagOrder)); } catch {} };
function allTags() {
  const counts = new Map(customTags.filter((tag) => tag !== FAV).map((tag) => [tag, 0]));
  recipes.forEach((r) => (r.tags || []).forEach((t) => t !== FAV && counts.set(t, (counts.get(t) || 0) + 1)));
  const pos = (tag) => { const i = tagOrder.indexOf(tag); return i < 0 ? Infinity : i; };
  return [...counts].sort((a, b) => pos(a[0]) - pos(b[0]) || tagLabel(a[0]).localeCompare(tagLabel(b[0]), "tr"));
}
// Fav da sıralanabilir; sırası belirlenmediyse en üstte durur
function orderedTags() {
  const list = [[FAV, recipes.filter(isFav).length], ...allTags()];
  const pos = (tag) => { const i = tagOrder.indexOf(tag); return i < 0 ? (tag === FAV ? -1 : Infinity) : i; };
  if (!tagOrder.includes(FAV)) return list;
  return list.sort((a, b) => pos(a[0]) - pos(b[0]));
}
function moveTag(tag, dir) {
  const list = orderedTags().map(([x]) => x);
  const i = list.indexOf(tag), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  tagOrder = list;
  saveTagOrder();
  renderTagList();
  $(`#tag-list [data-move="${dir}"][data-tag-move="${CSS.escape(tag)}"]`)?.focus();
}
let editingTags = false; // kalem butonuyla açılan etiket düzenleme modu
let addingTag = false;   // ＋ ile açılan yeni etiket alanı
function renderTagList() {
  const tags = allTags();
  const removeLabel = esc(t("r.removeTag"));
  // Listenin sonunda yalnızca simgeli iki düğme: ＋ yeni etiket, ✎ düzenle (düzenlerken ✓ bitir)
  const tools = `<div class="tag-tools">
      ${editingTags ? "" : addingTag
        ? `<input class="tag-item tag-newin" data-tag-newin autocomplete="off" enterkeyhint="done" aria-label="${esc(t("r.addTag"))}" />`
        : `<button type="button" class="tag-item tag-tool" data-tag-add aria-label="${esc(t("r.addTag"))}" title="${esc(t("r.addTag"))}">+</button>`}
      <button type="button" class="tag-item tag-tool ${editingTags ? "on" : ""}" data-tag-editmode aria-label="${esc(t(editingTags ? "r.doneEditing" : "r.editTags"))}" title="${esc(t(editingTags ? "r.doneEditing" : "r.editTags"))}">${editingTags ? "✓" : "✎"}</button>
    </div>`;
  $("#tag-list").classList.toggle("editing", editingTags);
  if (editingTags) {
    const all = orderedTags();
    $("#tag-list").innerHTML = all.map(([tag, n], i) => `<div class="tag-row editing">
          <button class="tag-move" data-move="-1" data-tag-move="${esc(tag)}" aria-label="${esc(t("r.moveUp"))}" ${i === 0 ? "disabled" : ""}>▲</button>
          <button class="tag-move" data-move="1" data-tag-move="${esc(tag)}" aria-label="${esc(t("r.moveDown"))}" ${i === all.length - 1 ? "disabled" : ""}>▼</button>
          <input class="tag-edit" value="${esc(tagLabel(tag))}" data-old="${esc(tag)}" aria-label="${esc(tagLabel(tag))}" />
          ${tag === FAV ? `<span class="tag-x tag-x-keep" title="${esc(t("r.favKeep"))}" aria-label="${esc(t("r.favKeep"))}">♥</span>` : `<button class="tag-x" data-del-tag="${esc(tag)}" data-count="${n}" aria-label="${removeLabel}">✕</button>`}
        </div>`).join("") + tools;
    return;
  }
  if (activeTag && activeTag !== FAV && !tags.some(([t]) => t === activeTag)) activeTag = null;
  $("#tag-list").innerHTML = `
    <button class="tag-item ${activeTag ? "" : "on"}" data-tag="">${t("r.all")} <span>${recipes.length}</span></button>
    ${orderedTags().map(([tag, n]) => tag === FAV
      ? `<button class="tag-item ${activeTag === FAV ? "on" : ""}" data-tag="${FAV}">${esc(tagLabel(FAV))} <span>${n}</span></button>`
      : `<div class="tag-row">
      <button class="tag-item ${tag === activeTag ? "on" : ""}" data-tag="${esc(tag)}">${esc(tagLabel(tag))} <span>${n}</span></button>
      ${n === 0 ? `<button class="tag-x" data-del-tag="${esc(tag)}" aria-label="${removeLabel}">✕</button>` : ""}
    </div>`).join("")}
    ${tools}`;
  const inp = $("#tag-list [data-tag-newin]");
  if (inp) { inp.focus(); inp.closest(".tag-list").scrollLeft = 1e6; }
}
// Etiketi tüm tariflerden ve listeden kaldırır.
function deleteTag(tag) {
  recipes.forEach((r) => { if ((r.tags || []).includes(tag)) r.tags = r.tags.filter((x) => x !== tag); });
  customTags = customTags.filter((x) => x !== tag);
  tagOrder = tagOrder.filter((x) => x !== tag);
  if (activeTag === tag) activeTag = null;
  saveRecipes(); saveCustomTags(); saveTagOrder();
  renderRecipes();
}
// Etiketin adını her yerde değiştirir. Yeni ad başka bir etiketle aynıysa ikisi birleşir.
function renameTag(oldName, raw) {
  const name = raw.trim();
  if (oldName === FAV) {
    favLabel = name && name !== "Fav" ? name : "";
    try { favLabel ? localStorage.setItem(FAV_LABEL_KEY, favLabel) : localStorage.removeItem(FAV_LABEL_KEY); } catch {}
    return renderRecipes();
  }
  if (name && name !== oldName && name !== tagLabel(oldName)) {
    const target = [FAV, ...allTags().map(([x]) => x)].find((x) => x !== oldName && sameTag(x, name)) || name;
    recipes.forEach((r) => {
      if ((r.tags || []).includes(oldName)) r.tags = [...new Set(r.tags.map((x) => (x === oldName ? target : x)))];
    });
    customTags = [...new Set(customTags.map((x) => (x === oldName ? target : x)))];
    tagOrder = [...new Set(tagOrder.map((x) => (x === oldName ? target : x)))];
    if (activeTag === oldName) activeTag = target;
    saveRecipes(); saveCustomTags(); saveTagOrder();
  }
  renderRecipes();
}
// Yeni etiket: ＋'ya basınca listenin sonunda küçük bir alan açılır; Enter ekler, boş bırakıp çıkınca kapanır
function addTag(raw) {
  const name = raw.trim();
  addingTag = false;
  if (!name) return renderTagList();
  // Aynı etiket farklı büyük/küçük harfle zaten varsa yenisi açılmaz, o seçilir.
  const existing = [FAV, ...allTags().map(([tag]) => tag)].find((tag) => sameTag(tag, name));
  if (!existing) { customTags.push(name); saveCustomTags(); }
  activeTag = existing || name;
  renderRecipes();
}
$("#tag-list").addEventListener("focusout", (e) => {
  if (e.target.matches("[data-tag-newin]") && addingTag) addTag(e.target.value);
});
$("#tag-list").addEventListener("change", (e) => {
  if (e.target.matches(".tag-edit")) renameTag(e.target.dataset.old, e.target.value);
});
$("#tag-list").addEventListener("keydown", (e) => {
  if (e.target.matches("[data-tag-newin]") && e.key === "Enter") { e.preventDefault(); addTag(e.target.value); return; }
  if (e.target.matches("[data-tag-newin]") && e.key === "Escape") { addingTag = false; renderTagList(); return; }
  if (e.target.matches(".tag-edit") && e.key === "Enter") { e.preventDefault(); e.target.blur(); }
  if (e.target.matches(".tag-edit") && e.key === "Escape") { e.target.value = e.target.dataset.old; e.target.blur(); }
});
$("#tag-list").addEventListener("click", (e) => {
  if (e.target.closest("[data-tag-add]")) { addingTag = true; return renderTagList(); }
  if (e.target.closest("[data-tag-editmode]")) { editingTags = !editingTags; addingTag = false; return renderTagList(); }
  const mv = e.target.closest("[data-move]");
  if (mv) return moveTag(mv.dataset.tagMove, Number(mv.dataset.move));
  const del = e.target.closest("[data-del-tag]");
  if (del) {
    // Tariflerde kullanılan bir etiket ikinci dokunuşta silinir.
    if (editingTags && Number(del.dataset.count) > 0 && !del.dataset.confirm) {
      del.dataset.confirm = "1";
      del.classList.add("confirm");
      del.textContent = t("r.confirmTagDelete");
      return;
    }
    return deleteTag(del.dataset.delTag);
  }
  const b = e.target.closest("[data-tag]");
  if (!b) return;
  activeTag = b.dataset.tag || null;
  onlyIds = null;
  renderRecipes();
});

// ---------- Recipes list ----------
let onlyIds = null, onlyLabel = ""; // asistanın malzeme filtresi ("soğansız tarifler")
function renderRecipes() {
  renderTagList();
  const q = lower($("#recipe-search").value.trim());
  const list = recipes.filter((r) =>
    (!onlyIds || onlyIds.includes(r.id)) &&
    (!activeTag || (r.tags || []).includes(activeTag)) &&
    (!q || lower(r.name).includes(q) || (r.tags || []).some((t) => lower(t).includes(q) || lower(tagLabel(t)).includes(q)))
  );
  const chip = onlyIds ? `<div class="only-chip" style="grid-column:1/-1"><span>${esc(onlyLabel)}</span><button class="tag-x" data-only-clear aria-label="${esc(t("r.clearFilter"))}" title="${esc(t("r.clearFilter"))}">✕</button></div>` : "";
  $("#recipe-list").innerHTML = chip + (list.length
    ? list.map((r) => `
      <button class="card" data-id="${r.id}">
        <div class="card-art">${photoSrc(r)
          ? `<img src="${esc(photoSrc(r))}" alt="" loading="lazy"${posStyle(r)} />`
          : ""}</div>
        <div class="card-body">
          <h3 class="card-name">${esc(r.name)}</h3>
          ${r.rating ? `<div class="stars small" aria-label="${t("r.starAria", { n: r.rating })}">${starsHTML(r.rating)}</div>` : ""}
          <div class="card-meta">
            ${r.time ? `<span>⏱ ${t("r.minShort", { n: r.time })}</span>` : ""}
            ${r.servings ? `<span>🍽 ${t("r.serves", { n: r.servings })}</span>` : ""}
          </div>
        </div>
      </button>`).join("")
    : `<div class="empty" style="grid-column:1/-1"><span class="empty-icon">🍽️</span><p>${activeTag ? esc(t("r.noneTag", { tag: tagLabel(activeTag) })) : t("r.none")}</p></div>`);
  renderHome();
}
$("#recipe-search").addEventListener("input", () => { onlyIds = null; renderRecipes(); });
$("#recipe-list").addEventListener("click", (e) => {
  if (e.target.closest("[data-only-clear]")) { onlyIds = null; renderRecipes(); return; }
  const card = e.target.closest(".card");
  if (card) openDetail(card.dataset.id);
});

// ---------- Recipe detail ----------
const detail = $("#recipe-detail");
let openId = null;
function openDetail(id, viaAssistant) {
  const r = recipes.find((x) => x.id === id);
  if (!r) return;
  if (detail.open) detail.close();
  openId = id;
  detail.innerHTML = `
    <div class="detail-bar">
      <div class="detail-tools">
        <button type="button" class="bubble-btn" data-edit aria-label="${t("edit")}" title="${t("edit")}">✎</button>
        <button type="button" class="bubble-btn del" data-delete aria-label="${t("delete")}" title="${t("delete")}">✕</button>
      </div>
      <button type="button" class="close-x" data-close aria-label="${t("close")}">✕</button>
    </div>
    ${photoSrc(r) ? `<img class="detail-photo" src="${esc(photoSrc(r))}" alt="${esc(r.name)}"${posStyle(r)} />` : ""}
    <div class="detail-head ${photoSrc(r) ? "has-photo" : ""}">
      ${(r.tags || []).length ? `<div class="detail-tags">${r.tags.map((t) => `<span>${esc(tagLabel(t))}</span>`).join("")}</div>` : ""}
      <h3>${esc(r.name)}</h3>
      <div class="rate-row">
        <div class="stars rate" role="group" aria-label="${t("r.rating")}">${starsHTML(r.rating, true)}</div>
        <button type="button" class="fav-toggle ${isFav(r) ? "on" : ""}" data-fav aria-pressed="${isFav(r)}" aria-label="${t(isFav(r) ? "r.removeFav" : "r.addFav")}">${isFav(r) ? "♥" : "♡"}</button>
      </div>
    </div>
    <div class="stats">
      <div class="stat"><b>${r.time || "–"}</b><small>${t("r.minutes")}</small></div>
      <div class="stat"><b>${r.servings || "–"}</b><small>${t("r.servings")}</small></div>
      <div class="stat"><b>${r.ingredients.filter((i) => !isSubhead(i)).length}</b><small>${t("r.ingredientCount")}</small></div>
    </div>
    <div class="detail-body">
      ${AureaKit.nutriView(r.nutrition)}
      <div class="r-inghead"><h4>${t("r.ingredients")}</h4>${r.ingredients.some((i) => !isSubhead(i)) ? `<button type="button" class="btn-ghost r-shopbtn" data-toshop>🛒 ${t("d.libShop")}</button>` : ""}</div>
      <ul class="ingredients">
        ${r.ingredients.map((i) => isSubhead(i)
          ? `<li class="sub">${esc(i.slice(0, -1))}</li>`
          : `<li><input type="checkbox" /><span>${esc(i)}</span></li>`).join("")}
      </ul>
      <h4>${t("r.steps")}</h4>
      <ol class="steps">${r.steps.map((s) => isSubhead(s) ? `<li class="sub">${esc(s.slice(0, -1))}</li>` : `<li>${esc(s)}</li>`).join("")}</ol>
      ${r.notes ? `<h4>${t("r.notes")}</h4><div class="notes">${esc(r.notes)}</div>` : ""}
    </div>`;
  const shopBtn = detail.querySelector("[data-toshop]");
  if (shopBtn) shopBtn.onclick = () => window.AureaLists && AureaLists.shop.pick({
    title: t("d.libShopTitle"), sub: r.name, src: t("r.shopSrc", { name: r.name }),
    groups: [{ label: "", lines: r.ingredients.filter((i) => !isSubhead(i)) }],
  });
  detail.querySelectorAll(".ingredients input").forEach((cb) =>
    cb.addEventListener("change", () => cb.parentElement.classList.toggle("done", cb.checked))
  );
  detail.querySelector(".stars.rate").addEventListener("click", (e) => {
    const b = e.target.closest("[data-star]");
    if (!b) return;
    const n = Number(b.dataset.star);
    r.rating = r.rating === n ? 0 : n; // aynı yıldıza tekrar basınca puan silinir
    saveRecipes();
    e.currentTarget.innerHTML = starsHTML(r.rating, true);
    renderRecipes();
  });
  detail.querySelector("[data-fav]").onclick = (e) => {
    const on = !isFav(r);
    r.tags = on ? [...(r.tags || []), FAV] : r.tags.filter((x) => x !== FAV);
    saveRecipes();
    const b = e.currentTarget;
    b.classList.toggle("on", on);
    b.textContent = on ? "♥" : "♡";
    b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", t(on ? "r.removeFav" : "r.addFav"));
    renderRecipes();
  };
  detail.querySelector("[data-close]").onclick = () => detail.close();
  detail.querySelector("[data-edit]").onclick = () => { detail.close(); openForm(r); };
  const del = detail.querySelector("[data-delete]");
  del.onclick = () => {
    if (del.dataset.confirm) {
      recipes = recipes.filter((x) => x.id !== r.id);
      deletePhoto(r.id);
      saveRecipes(); renderRecipes(); detail.close();
    } else {
      del.dataset.confirm = "1";
      del.classList.add("confirm");
      del.textContent = t("r.confirmDelete");
      clearTimeout(del._t);
      del._t = setTimeout(() => { delete del.dataset.confirm; del.classList.remove("confirm"); del.textContent = "✕"; }, 4000); // basmazsan geri döner
    }
  };
  // Asistan açtıysa kart asistanı engellemesin (modal değil); elle açılınca eskisi gibi
  if (viaAssistant) { detail.classList.add("float"); detail.show(); }
  else detail.showModal();
  detail.scrollTop = 0;
}
detail.addEventListener("click", (e) => { if (e.target === detail) detail.close(); });
// "close" olayı gecikmeli gelir: bu arada yeni bir kart açıldıysa ona dokunma (yoksa kart sayfanın altına düşüyordu)
detail.addEventListener("close", () => { if (detail.open) return; detail.classList.remove("float"); openId = null; window.dispatchEvent(new Event("aurea:recipe-close")); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && detail.open && detail.classList.contains("float")) detail.close(); });
document.addEventListener("click", (e) => {
  if (detail.open && detail.classList.contains("float") && !e.target.closest("#recipe-detail, .ai-panel, #ai-btn")) detail.close();
});
// Asistan için: tarifleri bul, aç, açık olanı söyle
window.AureaRecipes = {
  newRecipe: () => openForm(),
  list: () => recipes.map((r) => ({ id: r.id, name: r.name, ingredients: r.ingredients || [], steps: r.steps || [], time: r.time || null, servings: r.servings || null, notes: r.notes || "", tags: r.tags || [] })),
  open(id) {
    if (location.hash !== "#recipes") location.hash = "recipes";
    openDetail(id, true);
    if (openId) window.dispatchEvent(new Event("aurea:recipe-open")); // asistan paneli kart için yer açar
    return !!openId;
  },
  current: () => (detail.open ? openId : null),
  // Bir etiketi açar (tarifler sayfasında o etiket seçilir) ve tariflerin adlarını döndürür
  showTag(tag) {
    if (detail.open) detail.close();
    if (location.hash !== "#recipes") location.hash = "recipes";
    activeTag = tag;
    onlyIds = null;
    $("#recipe-search").value = "";
    renderRecipes();
    $("#recipe-list").scrollIntoView({ block: "start", behavior: "smooth" });
    return recipes.filter((r) => (r.tags || []).includes(tag)).map((r) => r.name);
  },
  close() { if (detail.open) detail.close(); },
  // Asistanın bulduğu tarifleri listede gösterir ("soğansız tarifler"); ✕ ile ya da bir etikete dokununca kalkar
  showOnly(ids, label) {
    if (detail.open) detail.close();
    if (location.hash !== "#recipes") location.hash = "recipes";
    activeTag = null; onlyIds = [...ids]; onlyLabel = label || "";
    $("#recipe-search").value = "";
    renderRecipes();
    $("#recipe-list").scrollIntoView({ block: "start", behavior: "smooth" });
  },
  // Tarifin tüm bilgileri (asistanla düzenleme için)
  get(id) { const r = recipes.find((x) => x.id === id); return r ? { id: r.id, name: r.name, tags: [...(r.tags || [])], rating: r.rating || 0, time: r.time || null, servings: r.servings || null,
    ingredients: [...(r.ingredients || [])], steps: [...(r.steps || [])], notes: r.notes || "" } : null; },
  // Açık kartta malzemeyi işaretle / işareti kaldır (i: alt başlıklar hariç sıra)
  checkIng(i, on = true) {
    if (!detail.open) return false;
    const cb = detail.querySelectorAll(".ingredients li:not(.sub) input")[i];
    if (!cb) return false;
    cb.checked = on; cb.parentElement.classList.toggle("done", on);
    cb.parentElement.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return true;
  },
  ingChecked: () => (detail.open ? [...detail.querySelectorAll(".ingredients li:not(.sub) input")].map((x) => x.checked) : []),
  // Var olan tarifi düzenleme formunda açar (asistan değişiklikleri gözünün önünde yazar)
  editOpen(id) {
    const r = recipes.find((x) => x.id === id); if (!r) return false;
    if (location.hash !== "#recipes") location.hash = "recipes";
    if (detail.open) detail.close();
    openForm(r, true);
    return formDialog.open;
  },
  formOpen: () => formDialog.open,
  // Favori: "pizza poğaça tarifini beğendim" → Fav etiketi eklenir/çıkarılır
  setFav(id, on) {
    const r = recipes.find((x) => x.id === id); if (!r) return null;
    const had = (r.tags || []).includes(FAV);
    if (on && !had) r.tags = [...(r.tags || []), FAV];
    if (!on && had) r.tags = r.tags.filter((x) => x !== FAV);
    saveRecipes(); renderRecipes();
    if (detail.open && openId === id) openDetail(id, detail.classList.contains("float"));
    return { changed: on !== had, label: tagLabel(FAV) };
  },
  // Asistan: tarifi sil (onayı asistan sorar)
  remove(id) {
    const r = recipes.find((x) => x.id === id); if (!r) return false;
    if (detail.open && openId === id) detail.close();
    recipes = recipes.filter((x) => x.id !== id);
    deletePhoto(id);
    saveRecipes(); renderRecipes();
    return true;
  },
  // Asistanla yeni tarif: form gözünün önünde açılır ve söylediklerin canlı yazılır
  draftOpen() {
    if (location.hash !== "#recipes") location.hash = "recipes";
    if (detail.open) detail.close();
    openForm(null, true);
    return formDialog.open;
  },
  draftIsOpen: () => formDialog.open && !editingId,
  tags: () => [FAV, ...allTags().map(([x]) => x)].map((tag) => ({ tag, label: tagLabel(tag) })),
  draftSet(d, stage) {
    if (!formDialog.open) return;
    const el = form.elements;
    el.name.value = d.name || "";
    el.time.value = d.time || "";
    el.servings.value = d.servings || "";
    el.ingredients.value = (d.ingredients || []).join("\n");
    el.steps.value = (d.steps || []).join("\n");
    el.notes.value = (d.notes || []).join("\n");
    if (Array.isArray(d.tags)) { formTags = [...d.tags]; renderTagPicker(); }
    if (d.rating != null) { formRating = d.rating; renderRatingPicker(); }
    if (stage === "rating") form.querySelector("#rating-picker, .rating-picker, .stars")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (stage === "tags") $("#tag-picker").scrollIntoView({ block: "nearest", behavior: "smooth" });
    const f = { name: "name", time: "time", serv: "servings", count: "ingredients", ing: "ingredients", steps: "steps", notes: "notes" }[stage];
    if (f && el[f]) {
      if (el[f].tagName === "TEXTAREA") el[f].scrollTop = el[f].scrollHeight;
      el[f].scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  },
  draftSave() {
    return new Promise((resolve) => { draftResolve = resolve; form.requestSubmit(); });
  },
  draftClose() { if (formDialog.open) formDialog.close(); },
  // Asistanla adım adım yazılan tarifi kaydeder (form kapalıysa)
  add(d) {
    const r = { id: crypto.randomUUID(), name: d.name, emoji: "", tags: d.tags || [], rating: d.rating || 0, time: d.time || null, servings: d.servings || null,
      ingredients: d.ingredients || [], steps: d.steps || [], notes: (d.notes || "").trim(), photoPos: { x: 50, y: 50 } };
    recipes.unshift(r); saveRecipes(); renderRecipes();
    return r.id;
  },
};

// ---------- Recipe form ----------
const formDialog = $("#recipe-form-dialog");
const form = $("#recipe-form");
let editingId = null;
let pendingPhoto; // undefined: değişmedi, Blob: yeni fotoğraf, null: kaldırıldı

const photoPreview = $("#photo-preview");
const photoInput = $("#photo-input");
const photoRemove = $("#photo-remove");
let photoPos = { x: 50, y: 50 };
function showPreview(url) {
  photoPreview.innerHTML = url
    ? `<img src="${url}" alt="" draggable="false" style="object-position:${photoPos.x}% ${photoPos.y}%" />`
    : `<span>📷</span><small>${t("r.addPhoto")}</small>`;
  photoPreview.classList.toggle("has-img", !!url);
  $("#photo-hint").hidden = !url;
  photoRemove.hidden = !url;
}
// Fotoğrafı sürükleyerek konumlandır
let drag = null;
photoPreview.addEventListener("click", (e) => { if (photoPreview.classList.contains("has-img")) e.preventDefault(); });
photoPreview.addEventListener("pointerdown", (e) => {
  const img = photoPreview.querySelector("img");
  if (!img || !img.naturalWidth) return;
  e.preventDefault();
  const cw = photoPreview.clientWidth, ch = photoPreview.clientHeight;
  const sc = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
  drag = { img, sx: e.clientX, sy: e.clientY, x: photoPos.x, y: photoPos.y,
    ox: img.naturalWidth * sc - cw, oy: img.naturalHeight * sc - ch };
  photoPreview.setPointerCapture(e.pointerId);
});
photoPreview.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const clamp = (v) => Math.round(Math.min(100, Math.max(0, v)));
  if (drag.ox > 0) photoPos.x = clamp(drag.x - ((e.clientX - drag.sx) / drag.ox) * 100);
  if (drag.oy > 0) photoPos.y = clamp(drag.y - ((e.clientY - drag.sy) / drag.oy) * 100);
  drag.img.style.objectPosition = `${photoPos.x}% ${photoPos.y}%`;
});
["pointerup", "pointercancel"].forEach((ev) => photoPreview.addEventListener(ev, () => { drag = null; }));
photoInput.addEventListener("change", async () => {
  const file = photoInput.files[0];
  if (!file) return;
  photoPreview.innerHTML = `<small>${t("r.preparing")}</small>`;
  try {
    pendingPhoto = await shrinkImage(file);
    photoPos = { x: 50, y: 50 };
    showPreview(URL.createObjectURL(pendingPhoto));
  } catch {
    photoPreview.innerHTML = `<small>${t("r.photoFail")}</small>`;
  }
  photoInput.value = "";
});
photoRemove.onclick = () => { pendingPhoto = null; showPreview(null); };

let formRating = 0;
const ratingPicker = $("#rating-picker");
const renderRatingPicker = () => { ratingPicker.innerHTML = starsHTML(formRating, true); };
ratingPicker.addEventListener("click", (e) => {
  const b = e.target.closest("[data-star]");
  if (!b) return;
  const n = Number(b.dataset.star);
  formRating = formRating === n ? 0 : n;
  renderRatingPicker();
});

let formTags = [];
const tagInput = $("#tag-input");
function renderTagPicker() {
  const options = [...new Set([FAV, ...allTags().map(([t]) => t), ...formTags])];
  $("#tag-picker").innerHTML = options.length
    ? options.map((t) => `<button type="button" class="tag-chip ${formTags.includes(t) ? "on" : ""}" data-pick="${esc(t)}">${formTags.includes(t) ? "✓ " : ""}${esc(tagLabel(t))}</button>`).join("")
    : `<small>${t("r.noTagsYet")}</small>`;
}
function addTagsFromInput() {
  tagInput.value.split(",").map((s) => s.trim()).filter(Boolean).forEach((raw) => {
    // Aynı etiket farklı büyük/küçük harfle yazılırsa mevcut olan kullanılır.
    const existing = [FAV, ...allTags().map(([t]) => t), ...formTags].find((t) => sameTag(t, raw));
    const tag = existing || raw;
    if (!formTags.includes(tag)) formTags.push(tag);
  });
  tagInput.value = "";
  renderTagPicker();
}
$("#tag-picker").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pick]");
  if (!b) return;
  const t = b.dataset.pick;
  formTags = formTags.includes(t) ? formTags.filter((x) => x !== t) : [...formTags, t];
  renderTagPicker();
});
$("#tag-add-btn").onclick = addTagsFromInput;
tagInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTagsFromInput(); }
});

function openForm(r = null, viaAssistant = false) {
  editingId = r ? r.id : null;
  pendingPhoto = undefined;
  photoPos = r && r.photoPos ? { ...r.photoPos } : { x: 50, y: 50 };
  $("#form-title").textContent = t(r ? "r.formEdit" : "r.formNew");
  form.reset();
  showPreview(r && photoSrc(r));
  formTags = r ? [...(r.tags || [])] : (activeTag ? [activeTag] : []);
  tagInput.value = "";
  renderTagPicker();
  formRating = r ? r.rating || 0 : 0;
  renderRatingPicker();
  form.querySelector(".nutri-slot").innerHTML = AureaKit.nutriFields(r && r.nutrition);
  if (r) {
    form.elements.name.value = r.name;
    form.elements.emoji.value = r.emoji || "";
    form.elements.time.value = r.time || "";
    form.elements.servings.value = r.servings || "";
    form.elements.ingredients.value = r.ingredients.join("\n");
    form.elements.steps.value = r.steps.join("\n");
    form.elements.notes.value = r.notes || "";
  }
  // Asistan açtıysa form asistanı engellemesin: modal değil, panelin altında
  if (viaAssistant) { formDialog.classList.add("float"); formDialog.show(); }
  else formDialog.showModal();
  formDialog.scrollTop = 0;
}
formDialog.addEventListener("close", () => { if (!formDialog.open) formDialog.classList.remove("float"); });
let draftResolve = null; // asistan kaydettirdiyse yeni tarifin id'si buraya
$("#add-recipe").onclick = () => openForm();
$("#form-cancel").onclick = () => formDialog.close();

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const saveBtn = form.querySelector('[type="submit"]');
  saveBtn.disabled = true;
  if (tagInput.value.trim()) addTagsFromInput();
  const lines = (v) => v.split("\n").map((s) => s.trim()).filter(Boolean);
  const data = {
    id: editingId || crypto.randomUUID(),
    name: form.elements.name.value.trim(),
    emoji: form.elements.emoji.value.trim(),
    tags: [...formTags],
    rating: formRating,
    time: Number(form.elements.time.value) || null,
    servings: Number(form.elements.servings.value) || null,
    ingredients: lines(form.elements.ingredients.value),
    steps: lines(form.elements.steps.value),
    notes: form.elements.notes.value.trim(),
    photoPos: { ...photoPos },
  };
  const nu = AureaKit.readNutri(form);
  if (nu) data.nutrition = nu;
  const old = editingId && recipes.find((r) => r.id === editingId);
  if (pendingPhoto === null) data.photo = ""; // kaldırıldı: Notion fotoğrafı da geri gelmesin
  else if (old && old.photo !== undefined) data.photo = old.photo;
  if (editingId) recipes = recipes.map((r) => (r.id === editingId ? data : r));
  else recipes.unshift(data);
  saveRecipes();
  try {
    if (pendingPhoto) await savePhoto(data.id, pendingPhoto);
    else if (pendingPhoto === null) await deletePhoto(data.id);
  } catch {
    alert(t("r.photoSaveFail"));
  }
  saveBtn.disabled = false;
  renderRecipes();
  const viaAssistant = formDialog.classList.contains("float");
  formDialog.close();
  openDetail(data.id, viaAssistant);
  if (draftResolve) { draftResolve(data.id); draftResolve = null; }
});

// ---------- Init ----------
window.addEventListener("aurea:lang", () => {
  renderRecipes();
  const v = viewFromHash();
  if (v === "habits" || v === "weight") window.renderWellness();
  if (v === "foodlog" && window.renderDiet) window.renderDiet();
  if (v === "diet" && window.AureaPlates) window.AureaPlates.render();
  if (window.renderMealPrep) window.renderMealPrep();
  if (window.renderWater) window.renderWater();
  ["renderFinance", "renderWishlist", "renderFashion", "renderBooks"].forEach((f) => window[f] && window[f]());
});
// ---------- Notion içe aktarma (bir kez) ----------
// notion-recipes.js içindeki tarifler ve etiketler her cihazda bir kez eklenir.
// Aynı isimde tarif zaten varsa atlanır; silinen tarifler geri gelmez.
const NOTION_FLAG = "aurea.import.notionRecipes.v1";
function importNotionRecipes() {
  if (!Array.isArray(window.NOTION_RECIPES) || localStorage.getItem(NOTION_FLAG)) return;
  const names = new Set(recipes.map((r) => lower(r.name)));
  window.NOTION_RECIPES.forEach((r) => {
    if (names.has(lower(r.name)) || recipes.some((x) => x.id === r.id)) return;
    recipes.push({ ...r });
  });
  (window.NOTION_RECIPE_TAGS || []).forEach((tag) => {
    if (!customTags.some((x) => lower(x) === lower(tag))) customTags.push(tag);
  });
  saveRecipes();
  saveCustomTags();
  try { localStorage.setItem(NOTION_FLAG, "1"); } catch {}
}
// Daha önce fotoğrafsız aktarılan Notion tariflerine fotoğraflarını bağlar.
function attachNotionPhotos() {
  if (!Array.isArray(window.NOTION_RECIPES)) return;
  const paths = new Map(window.NOTION_RECIPES.filter((n) => n.photo).map((n) => [n.id, n.photo]));
  let changed = false;
  recipes.forEach((r) => {
    if (r.photo === undefined && paths.has(r.id)) { r.photo = paths.get(r.id); changed = true; }
  });
  if (changed) saveRecipes();
  try { localStorage.removeItem("aurea.import.notionPhotos"); } catch {}
}

importNotionRecipes();
attachNotionPhotos();
renderRecipes();
show(viewFromHash());
loadPhotos().then(renderRecipes);


// ---------- iPhone: ana sayfa dışında aşağı kaydırınca üst şerit gizlenir, yukarı kaydırınca geri gelir ----------
(() => {
  if (!isTouchApp()) return; // iPad'de yön değişince telefon düzenine geçilebildiği için her seferinde bakılır
  let lastY = window.scrollY, ticking = false;
  const update = () => {
    ticking = false;
    if (!isPhone()) { document.body.classList.remove("nav-up"); return; }
    const y = Math.max(0, window.scrollY), dy = y - lastY;
    const home = document.body.classList.contains("is-home");
    const menuOpen = !document.getElementById("menu-panel").hidden;
    if (home || menuOpen || y < 12) document.body.classList.remove("nav-up");
    else if (dy > 6) document.body.classList.add("nav-up");
    else if (dy < -6) document.body.classList.remove("nav-up");
    if (Math.abs(dy) > 6 || y < 12) lastY = y;
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
})();
