// ---------- Storage ----------
const STORE_KEY = "aurea.recipes";

const sampleRecipes = [
  {
    id: crypto.randomUUID(),
    name: "Mercimek Çorbası",
    emoji: "🥣",
    category: "Çorba",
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
    category: "Ana yemek",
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
    category: "Tatlı",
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
    if (Array.isArray(saved)) return saved;
  } catch {}
  return sampleRecipes;
}
function saveRecipes() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(recipes)); } catch {}
}
let recipes = loadRecipes();
saveRecipes();

// ---------- Helpers ----------
const $ = (s) => document.querySelector(s);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Navigation ----------
const VIEWS = ["home", "recipes", "wellness", "habits"];
const viewFromHash = () => (VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home");

function show(view) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.go === view));
  if (view === "wellness") window.renderWellness();
  window.scrollTo({ top: 0 });
}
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
  $("#today").textContent = now.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
  const h = now.getHours();
  $("#greet").textContent = h < 12 ? "Günaydın ☀️" : h < 18 ? "İyi günler 🌿" : "İyi akşamlar 🌙";
  $("#recipe-count").textContent = `${recipes.length} tarif`;
}

// ---------- Recipes list ----------
function renderRecipes() {
  const q = $("#recipe-search").value.trim().toLocaleLowerCase("tr");
  const list = recipes.filter((r) =>
    !q || r.name.toLocaleLowerCase("tr").includes(q) || (r.category || "").toLocaleLowerCase("tr").includes(q)
  );
  $("#recipe-list").innerHTML = list.length
    ? list.map((r) => `
      <button class="card" data-id="${r.id}">
        <div class="card-art">${esc(r.emoji || "🍽️")}</div>
        <div class="card-body">
          <h3 class="card-name">${esc(r.name)}</h3>
          <div class="card-meta">
            ${r.time ? `<span>⏱ ${r.time} dk</span>` : ""}
            ${r.servings ? `<span>🍽 ${r.servings} kişilik</span>` : ""}
          </div>
        </div>
      </button>`).join("")
    : `<div class="empty" style="grid-column:1/-1"><span class="empty-icon">🍽️</span><p>Tarif bulunamadı.</p></div>`;
  renderHome();
}
$("#recipe-search").addEventListener("input", renderRecipes);
$("#recipe-list").addEventListener("click", (e) => {
  const card = e.target.closest(".card");
  if (card) openDetail(card.dataset.id);
});

// ---------- Recipe detail ----------
const detail = $("#recipe-detail");
function openDetail(id) {
  const r = recipes.find((x) => x.id === id);
  if (!r) return;
  detail.innerHTML = `
    <div class="detail-head">
      <button class="close-x" data-close aria-label="Kapat">✕</button>
      <div class="detail-emoji">${esc(r.emoji || "🍽️")}</div>
      ${r.category ? `<div class="detail-cat">${esc(r.category)}</div>` : ""}
      <h3>${esc(r.name)}</h3>
    </div>
    <div class="stats">
      <div class="stat"><b>${r.time || "–"}</b><small>dakika</small></div>
      <div class="stat"><b>${r.servings || "–"}</b><small>porsiyon</small></div>
      <div class="stat"><b>${r.ingredients.length}</b><small>malzeme</small></div>
    </div>
    <div class="detail-body">
      <h4>Malzemeler</h4>
      <ul class="ingredients">
        ${r.ingredients.map((i) => `<li><input type="checkbox" /><span>${esc(i)}</span></li>`).join("")}
      </ul>
      <h4>Yapılışı</h4>
      <ol class="steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
      ${r.notes ? `<h4>Notlar</h4><div class="notes">${esc(r.notes)}</div>` : ""}
      <div class="detail-actions">
        <button class="btn-danger" data-delete>Sil</button>
        <button class="btn-gold" data-edit>Düzenle</button>
      </div>
    </div>`;
  detail.querySelectorAll(".ingredients input").forEach((cb) =>
    cb.addEventListener("change", () => cb.parentElement.classList.toggle("done", cb.checked))
  );
  detail.querySelector("[data-close]").onclick = () => detail.close();
  detail.querySelector("[data-edit]").onclick = () => { detail.close(); openForm(r); };
  const del = detail.querySelector("[data-delete]");
  del.onclick = () => {
    if (del.dataset.confirm) {
      recipes = recipes.filter((x) => x.id !== r.id);
      saveRecipes(); renderRecipes(); detail.close();
    } else {
      del.dataset.confirm = "1";
      del.textContent = "Emin misin? Tekrar bas";
    }
  };
  detail.showModal();
  detail.scrollTop = 0;
}
detail.addEventListener("click", (e) => { if (e.target === detail) detail.close(); });

// ---------- Recipe form ----------
const formDialog = $("#recipe-form-dialog");
const form = $("#recipe-form");
let editingId = null;

function openForm(r = null) {
  editingId = r ? r.id : null;
  $("#form-title").textContent = r ? "Tarifi düzenle" : "Yeni tarif";
  form.reset();
  if (r) {
    form.elements.name.value = r.name;
    form.elements.emoji.value = r.emoji || "";
    form.elements.category.value = r.category || "";
    form.elements.time.value = r.time || "";
    form.elements.servings.value = r.servings || "";
    form.elements.ingredients.value = r.ingredients.join("\n");
    form.elements.steps.value = r.steps.join("\n");
    form.elements.notes.value = r.notes || "";
  }
  formDialog.showModal();
}
$("#add-recipe").onclick = () => openForm();
$("#form-cancel").onclick = () => formDialog.close();

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const lines = (v) => v.split("\n").map((s) => s.trim()).filter(Boolean);
  const data = {
    id: editingId || crypto.randomUUID(),
    name: form.elements.name.value.trim(),
    emoji: form.elements.emoji.value.trim(),
    category: form.elements.category.value.trim(),
    time: Number(form.elements.time.value) || null,
    servings: Number(form.elements.servings.value) || null,
    ingredients: lines(form.elements.ingredients.value),
    steps: lines(form.elements.steps.value),
    notes: form.elements.notes.value.trim(),
  };
  if (editingId) recipes = recipes.map((r) => (r.id === editingId ? data : r));
  else recipes.unshift(data);
  saveRecipes();
  renderRecipes();
  formDialog.close();
  openDetail(data.id);
});

// ---------- Init ----------
renderRecipes();
show(viewFromHash());
