// ---------- Apple Watch köprüsü (yalnızca iPhone uygulamasında çalışır) ----------
// Saate gönderilen özet: bugünün takvim kayıtları, bugün içilen su, yapılacaklar ve alınacaklar listeleri.
// Saatten gelenler: su ekle, listede bir maddeyi işaretle / işareti kaldır.
// Ayrı veri saklamaz; her şey mevcut bölümlerin kendi kayıtlarından okunur ve onlara yazılır.
(() => {
  const H = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.aureaWatch;
  if (!H) return;
  const G = window;
  const pad = (n) => String(n).padStart(2, "0");
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

  function snapshot() {
    const k = todayKey();
    const ev = G.AureaCal ? G.AureaCal.eventsBetween(k, k) : [];
    const w = G.AureaWater ? G.AureaWater.today() : { total: 0, goal: 2000, glass: 250 };
    const list = (L) => (L ? L.items().map((i) => ({ id: String(i.id), text: String(i.text || ""), done: !!i.done })) : []);
    return {
      v: 1, at: Date.now(), date: k, lang: (G.I18N && I18N.lang) || "tr",
      events: ev.sort((a, b) => (a.time || "99").localeCompare(b.time || "99"))
        .map((e, i) => ({ id: i + ":" + e.id, title: String(e.title || ""), time: e.time || "", end: e.end || "", done: e.done === true })),
      water: { total: Math.round(w.total || 0), goal: Math.round(w.goal || 2000), glass: Math.round(w.glass || 250),
        quick: (G.AureaWater && G.AureaWater.quick ? G.AureaWater.quick() : []).slice(0, 3) },
      todo: list(G.AureaLists && G.AureaLists.todo),
      shop: list(G.AureaLists && G.AureaLists.shop),
    };
  }
  let last = "", tm = 0;
  function post() {
    clearTimeout(tm);
    tm = setTimeout(() => {
      try {
        const s = snapshot(), j = JSON.stringify({ ...s, at: 0 });
        if (j === last) return; // değişiklik yoksa gönderme
        last = j; H.postMessage(JSON.stringify(s));
      } catch {}
    }, 400);
  }
  // Aurea kayıtları değişince (localStorage) saate yeni özeti gönder
  const set0 = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, val) {
    set0.call(this, key, val);
    if (this === G.localStorage && /^aurea\.(water|todo|shopping|calendar|events|cal)/.test(String(key))) post();
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) post(); });
  window.addEventListener("aurea:lang", post);
  setInterval(post, 60 * 1000); // gün değişimi vb.

  // Saatten gelen işlemler (iPhone uygulaması çağırır)
  window.AureaWatchBridge = {
    apply(actions) {
      (Array.isArray(actions) ? actions : []).forEach((a) => {
        try {
          if (a.type === "water" && G.AureaWater && +a.ml > 0) G.AureaWater.add(Math.round(+a.ml));
          else if (a.type === "toggle" && G.AureaLists && G.AureaLists[a.list]) G.AureaLists[a.list].setDone(a.id, !!a.done);
        } catch {}
      });
      last = ""; post();
      return true;
    },
    snapshot,
    refresh() { last = ""; post(); },
  };
  setTimeout(() => { last = ""; post(); }, 1200);
})();
