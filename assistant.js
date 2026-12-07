// ---------- Sesli asistan "Aurea" ----------
// • Dinleme modu açıkken sayfa açık olduğu sürece "Aurea" deyince uyanır, "kapan" deyince uyur.
// • Mikrofon düğmesi: uyandırma kelimesi olmadan direkt dinler. Yazarak da konuşulabilir.
// • Beyin: Supabase Edge Function (aurea-assistant) → Claude. Araçlar burada, cihazdaki verilerle çalışır.
// • Bağlantı kurulmadıysa basit komutlar (listeye ekle, kilo kaydet) yine de çalışır.
(function () {
  const ENDPOINT = "https://inycpqqpolxhuhbnzggm.supabase.co/functions/v1/aurea-assistant";
  const CKEY = "aurea.assistant";
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canSpeak = "speechSynthesis" in window;

  const btn = document.getElementById("ai-btn");
  const panel = document.getElementById("ai-panel");
  if (!btn || !panel) return;
  const log = panel.querySelector(".ai-log");
  const statusEl = panel.querySelector(".ai-status");
  const form = panel.querySelector(".ai-form");
  const input = form.elements.text;
  const micBtn = panel.querySelector(".ai-mic");
  const setForm = panel.querySelector(".ai-settings");

  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem(CKEY)) || {}; } catch {}
  const saveCfg = () => { try { localStorage.setItem(CKEY, JSON.stringify(cfg)); } catch {} };

  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const norm = (s) => String(s).toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i").replace(/[^a-z0-9ğüşöç\s]/g, " ").replace(/\s+/g, " ").trim();

  // ---------- durum ----------
  // off: kapalı · wake: "Aurea" bekleniyor · command: dinliyor · thinking · speaking
  let mode = "off";
  let busy = false;
  function setMode(m) {
    mode = m;
    const st = busy ? (speaking ? "speaking" : "thinking") : m;
    btn.dataset.state = st;
    micBtn.classList.toggle("on", m === "command");
    statusEl.textContent = t("ai.st." + st);
  }

  // ---------- panel ----------
  function openPanel() { panel.hidden = false; btn.setAttribute("aria-expanded", "true"); scrollLog(); }
  function closePanel() { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
  btn.addEventListener("click", () => (panel.hidden ? openPanel() : closePanel()));
  panel.querySelector("[data-ai-close]").addEventListener("click", closePanel);
  panel.querySelector("[data-ai-clear]").addEventListener("click", () => { resetChat(); renderLog(); });
  panel.querySelector("[data-ai-gear]").addEventListener("click", () => { setForm.hidden = !setForm.hidden; if (!setForm.hidden) fillSettings(); });

  const chat = []; // ekranda görünen mesajlar
  function renderLog() {
    log.innerHTML = chat.length
      ? chat.map((m) => `<div class="ai-msg ${m.role}">${esc(m.text)}</div>`).join("") + (busy && !speaking ? `<div class="ai-msg assistant ai-dots"><i></i><i></i><i></i></div>` : "")
      : `<p class="ai-empty">${esc(t("ai.empty"))}</p>`;
    scrollLog();
  }
  const scrollLog = () => { log.scrollTop = log.scrollHeight; };
  const addMsg = (role, text) => { chat.push({ role, text }); if (chat.length > 60) chat.shift(); renderLog(); };

  // ---------- ayarlar ----------
  function fillSettings() {
    setForm.elements.pass.value = cfg.pass || "";
    setForm.elements.listen.checked = !!cfg.listen;
    setForm.elements.listen.disabled = !SR;
    panel.querySelector(".ai-siri-url").textContent = location.origin + location.pathname + "#listen";
  }
  setForm.addEventListener("submit", (e) => {
    e.preventDefault();
    cfg.pass = setForm.elements.pass.value.trim();
    cfg.listen = !!setForm.elements.listen.checked;
    saveCfg();
    setForm.hidden = true;
    if (cfg.listen) startWake(); else if (mode === "wake") stopListening();
  });

  // ---------- konuşma (TTS) ----------
  let speaking = false;
  function pickVoice() {
    if (!canSpeak) return null;
    const lang = I18N.lang === "en" ? "en" : "tr";
    const vs = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang));
    return vs.find((v) => /premium|enhanced|yelda/i.test(v.name)) || vs.find((v) => v.localService) || vs[0] || null;
  }
  if (canSpeak) speechSynthesis.getVoices();
  function speak(text) {
    return new Promise((resolve) => {
      if (!canSpeak || !text) return resolve();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = I18N.lang === "en" ? "en-US" : "tr-TR";
      const v = pickVoice(); if (v) u.voice = v;
      let done = false;
      const finish = () => { if (done) return; done = true; speaking = false; resolve(); };
      u.onend = finish; u.onerror = finish;
      setTimeout(finish, 2500 + text.length * 90); // bazı tarayıcılarda onend gelmeyebilir
      speaking = true; setMode(mode);
      speechSynthesis.speak(u);
    });
  }

  // Kısa ses: uyanınca yükselen, uyuyunca alçalan iki nota
  let actx = null;
  function chime(up = true) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = up ? [660, 990] : [660, 440];
      notes.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.frequency.value = f; o.type = "sine";
        const t0 = actx.currentTime + i * 0.12;
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.12, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
        o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.22);
      });
    } catch {}
  }

  // ---------- dinleme (STT) ----------
  const WAKE = /\b(aurea|aureya|aurya|aurae|avrea|aorea|orea|oreya|aureia)\b/;
  const STOP_TR = ["kapan", "kapat", "kapan aurea", "aurea kapan", "kapanabilirsin", "gorusuruz", "tamam bu kadar", "bu kadar", "sus", "uyu"];
  const STOP_EN = ["close", "stop", "goodbye", "bye", "that s all", "thats all", "go to sleep", "sleep"];
  const isStop = (txt) => { const n = norm(txt).replace(WAKE, "").trim(); return [...STOP_TR, ...STOP_EN].includes(n); };
  const afterWake = (txt) => { const n = norm(txt); const m = n.match(WAKE); return m ? n.slice(m.index + m[0].length).trim() : null; };

  let rec = null, recOn = false, followTimer = null, restartTimer = null;
  function makeRec() {
    const r = new SR();
    r.continuous = true;
    r.interimResults = true;
    r.lang = I18N.lang === "en" ? "en-US" : "tr-TR";
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const txt = res[0].transcript.trim();
        if (!txt) continue;
        if (mode === "wake") {
          const rest = afterWake(txt);
          if (rest === null) continue;
          wakeUp(); // kelimeyi duyar duymaz uyan
          if (res.isFinal && rest.length > 1) handleUtterance(rest);
        } else if (mode === "command") {
          if (!res.isFinal) { statusEl.textContent = txt; continue; }
          const rest = afterWake(txt);
          const text = rest !== null ? rest : txt;
          if (text.length > 1) handleUtterance(text);
        }
      }
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        recOn = false; setMode("off");
        addMsg("assistant", t("ai.micDenied"));
      }
    };
    r.onend = () => {
      recOn = false;
      // Tarayıcı ara ara dinlemeyi kendisi durdurur; bizim istediğimiz sürece yeniden başlat
      if ((mode === "wake" || mode === "command") && !busy) {
        clearTimeout(restartTimer);
        restartTimer = setTimeout(startRec, 300);
      }
    };
    return r;
  }
  function startRec() {
    if (!SR || recOn || busy) return;
    try {
      if (!rec || rec.lang !== (I18N.lang === "en" ? "en-US" : "tr-TR")) rec = makeRec();
      rec.start(); recOn = true;
    } catch { recOn = false; }
  }
  function pauseRec() { if (rec && recOn) { try { rec.abort(); } catch {} } recOn = false; }

  function startWake() {
    if (!SR) return;
    clearTimeout(followTimer);
    setMode("wake");
    startRec();
  }
  function startCommand() {
    if (!SR) { addMsg("assistant", t("ai.noMic")); return; }
    setMode("command");
    startRec();
    armFollowTimer();
  }
  function stopListening() {
    clearTimeout(followTimer);
    setMode("off");
    pauseRec();
  }
  // Uyandıktan / cevaptan sonra bir süre konuşmazsan tekrar "Aurea" beklemeye döner
  function armFollowTimer() {
    clearTimeout(followTimer);
    followTimer = setTimeout(() => { if (mode === "command" && !busy) sleep(false); }, 12000);
  }
  function wakeUp() {
    setMode("command");
    chime(true);
    openPanel();
    armFollowTimer();
  }
  function sleep(sayBye) {
    clearTimeout(followTimer);
    const next = cfg.listen ? "wake" : "off";
    chime(false);
    if (sayBye) { addMsg("assistant", t("ai.bye")); busy = true; pauseRec(); speak(t("ai.bye")).then(() => { busy = false; next === "wake" ? startWake() : stopListening(); }); }
    else next === "wake" ? startWake() : stopListening();
  }

  micBtn.addEventListener("click", () => {
    if (mode === "command") sleep(false);
    else startCommand();
  });

  async function handleUtterance(text) {
    clearTimeout(followTimer);
    if (isStop(text)) { sleep(true); return; }
    await ask(text, true);
  }

  // ---------- beyin ----------
  let convo = [];          // Claude'a giden mesajlar (sadece eklenir, düzenlenmez)
  let lastTurn = 0;
  const resetChat = () => { convo = []; chat.length = 0; };

  async function ask(text, spoken) {
    if (busy) return;
    busy = true; pauseRec(); setMode(mode);
    addMsg("user", text);
    let reply = "";
    try {
      if (Date.now() - lastTurn > 10 * 60 * 1000 || convo.length > 80) convo = []; // uzun aradan sonra yeni sohbet
      lastTurn = Date.now();
      reply = cfg.pass ? await askClaude(text) : localCommand(text) || t("ai.noKey");
    } catch (err) {
      convo = [];
      reply = err && err.message === "pass" ? t("ai.passWrong") : t("ai.error");
    }
    addMsg("assistant", reply);
    if (spoken) await speak(reply);
    busy = false;
    renderLog();
    if (spoken && SR) { setMode("command"); startRec(); armFollowTimer(); } // cevaptan sonra "Aurea" demeden devam edebilirsin
    else if (cfg.listen && SR) startWake();
    else setMode("off");
  }

  async function callFn(messages) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", "x-aurea-pass": cfg.pass },
      body: JSON.stringify({ messages }),
    });
    if (res.status === 401) throw new Error("pass");
    if (!res.ok) throw new Error("http " + res.status);
    return res.json();
  }

  function nowLine() {
    const d = new Date();
    const loc = I18N.lang === "en" ? "en-GB" : "tr-TR";
    const day = d.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const time = d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
    return `[Şu an: ${dateKey(d)} · ${day} · ${time}]`;
  }

  async function askClaude(text) {
    convo.push({ role: "user", content: `${nowLine()}\n${text}` });
    for (let step = 0; step < 8; step++) {
      const r = await callFn(convo);
      const content = Array.isArray(r.content) ? r.content : [];
      convo.push({ role: "assistant", content });
      if (r.stop_reason === "refusal") return t("ai.refusal");
      const uses = content.filter((b) => b.type === "tool_use");
      if (r.stop_reason === "tool_use" && uses.length) {
        convo.push({ role: "user", content: uses.map(runTool) });
        continue;
      }
      const out = content.filter((b) => b.type === "text").map((b) => b.text).join(" ").trim();
      return out || t("ai.done");
    }
    return t("ai.done");
  }

  // ---------- araçlar (cihazdaki verilerle) ----------
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  const listOf = (name) => (name === "shopping" ? window.AureaLists?.shop : name === "todo" ? window.AureaLists?.todo : null);
  function need(cond, msg) { if (!cond) throw new Error(msg); }

  function runTool(b) {
    const a = b.input || {};
    try {
      let result;
      switch (b.name) {
        case "get_lists": { const L = listOf(a.list); need(L, "list must be todo or shopping"); result = L.items(); break; }
        case "add_list_items": {
          const L = listOf(a.list); need(L, "list must be todo or shopping");
          need(Array.isArray(a.items) && a.items.length, "items required");
          result = { added: L.add(a.items).length }; break;
        }
        case "set_list_item_done": { const L = listOf(a.list); need(L, "list must be todo or shopping"); result = { ok: L.setDone(String(a.id), !!a.done) }; need(result.ok, "item not found"); break; }
        case "remove_list_item": { const L = listOf(a.list); need(L, "list must be todo or shopping"); result = { ok: L.remove(String(a.id)) }; need(result.ok, "item not found"); break; }
        case "get_calendar_events": {
          need(DATE.test(a.from) && DATE.test(a.to) && a.from <= a.to, "from/to must be YYYY-MM-DD, from <= to");
          need((new Date(a.to) - new Date(a.from)) / 864e5 <= 366, "range too long (max 366 days)");
          result = { tags: window.AureaCal.tags().map((x) => x.name), events: window.AureaCal.eventsBetween(a.from, a.to) }; break;
        }
        case "add_calendar_event": {
          need(typeof a.title === "string" && a.title.trim(), "title required");
          need(DATE.test(a.date), "date must be YYYY-MM-DD");
          need(!a.time || TIME.test(a.time), "time must be HH:MM");
          need(!a.end || TIME.test(a.end), "end must be HH:MM");
          result = window.AureaCal.addEvent(a); break;
        }
        case "remove_calendar_event": { result = { ok: window.AureaCal.removeEvent(String(a.id)) }; need(result.ok, "event not found"); break; }
        case "get_habits": { need(DATE.test(a.date), "date must be YYYY-MM-DD"); result = window.AureaWellness.habits(a.date); break; }
        case "set_habit_done": {
          need(DATE.test(a.date), "date must be YYYY-MM-DD");
          result = { ok: window.AureaWellness.setHabit(a.date, String(a.habit_id), !!a.done) }; need(result.ok, "habit not found for that month"); break;
        }
        case "log_weight": {
          need(DATE.test(a.date), "date must be YYYY-MM-DD");
          result = { ok: window.AureaWellness.setWeight(a.date, a.kg), target: window.AureaWellness.target }; need(result.ok, "invalid weight"); break;
        }
        case "get_weights": {
          need(!a.from || DATE.test(a.from), "from must be YYYY-MM-DD"); need(!a.to || DATE.test(a.to), "to must be YYYY-MM-DD");
          result = { target: window.AureaWellness.target, weights: window.AureaWellness.weights(a.from, a.to) }; break;
        }
        case "get_ideas": result = window.AureaIdeas.sections(); break;
        case "add_idea": { need(typeof a.text === "string" && a.text.trim(), "text required"); result = { section: window.AureaIdeas.add(a.text, a.section) }; break; }
        default: throw new Error("unknown tool");
      }
      return { type: "tool_result", tool_use_id: b.id, content: JSON.stringify(result ?? null) };
    } catch (err) {
      return { type: "tool_result", tool_use_id: b.id, content: String(err.message || err), is_error: true };
    }
  }

  // ---------- bağlantı yokken basit komutlar ----------
  function splitItems(s) {
    return s.split(/\s*(?:,|\bve\b|\band\b|&)\s*/i).map((x) => x.trim()).filter(Boolean);
  }
  function localCommand(text) {
    const s = text.trim().replace(/[.!?]+$/, "");
    let m = s.match(/(alınacaklar\S*|alışveriş listes\S*|yapılacaklar\S*)\s+(.+?)\s+ekle\b/i)
      || s.match(/(.+?)\s+(alınacaklar\S*|alışveriş listes\S*|yapılacaklar\S*)\s+ekle\b/i);
    if (m) {
      const listWord = /yapılacak/i.test(m[1]) || /yapılacak/i.test(m[2]) ? "todo" : "shop";
      const itemsText = /alınacak|alışveriş|yapılacak/i.test(m[1]) ? m[2] : m[1];
      const items = splitItems(itemsText.replace(/^(şunları|şunu)\s+/i, ""));
      if (items.length) { window.AureaLists[listWord].add(items); return t("ai.local.added", { list: t(listWord === "todo" ? "ai.todo" : "ai.shop"), items: items.join(", ") }); }
    }
    m = s.match(/add (.+?) to (?:the |my )?(shopping(?: list)?|to ?do(?: list)?|to-?dos?)/i);
    if (m) {
      const listWord = /shop/i.test(m[2]) ? "shop" : "todo";
      const items = splitItems(m[1]);
      window.AureaLists[listWord].add(items);
      return t("ai.local.added", { list: t(listWord === "todo" ? "ai.todo" : "ai.shop"), items: items.join(", ") });
    }
    m = s.match(/(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:kilo|kg)/i) || s.match(/(?:i weigh|my weight is|weight)\s*(\d{2,3}(?:\.\d{1,2})?)/i);
    if (m && /kilo|kg|weigh/i.test(s)) {
      const kg = +m[1].replace(",", ".");
      if (window.AureaWellness.setWeight(dateKey(), kg)) return t("ai.local.weight", { kg: kg.toLocaleString(I18N.locale()) });
    }
    return "";
  }

  // ---------- yazarak ----------
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    ask(text, false);
  });

  // ---------- başlangıç ----------
  window.addEventListener("aurea:lang", () => {
    if (rec) { pauseRec(); rec = null; if (mode !== "off" && !busy) startRec(); }
    setMode(mode); renderLog();
  });
  // Siri kestirmesi: ...#listen → aç ve direkt dinle
  if (location.hash === "#listen") {
    window.history.replaceState(null, "", location.pathname + location.search);
    openPanel();
    startCommand();
  }
  if (!SR) { micBtn.hidden = true; }
  setMode(mode === "command" ? "command" : "off");
  renderLog();
  // Dinleme modu: tarayıcı izin isterse ilk dokunuşta başlar
  if (cfg.listen && SR && mode === "off") {
    startWake();
    const kick = () => { if (cfg.listen && mode === "wake" && !recOn) startRec(); };
    document.addEventListener("pointerdown", kick, { once: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && (mode === "wake" || mode === "command") && !recOn && !busy) startRec();
  });
})();
