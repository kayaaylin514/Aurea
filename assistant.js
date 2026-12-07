// ---------- Sesli asistan "Aurea" (ücretsiz, yapay zekâsız) ----------
// • Dinleme modu açıkken sayfa açık olduğu sürece "Aurea" deyince uyanır, "kapan" deyince uyur.
// • Mikrofon düğmesi: uyandırma kelimesi olmadan direkt dinler. Yazarak da komut verilebilir.
// • Ses tanıma ve sesli okuma tarayıcının kendi özellikleri; komutları assistant-nlu.js anlar.
(function () {
  const CKEY = "aurea.assistant";
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canSpeak = "speechSynthesis" in window;

  const btn = document.getElementById("ai-btn");
  const panel = document.getElementById("ai-panel");
  if (!btn || !panel || !window.AureaNLU) return;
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
  const norm = (s) => String(s).toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const recLang = () => (I18N.lang === "en" ? "en-US" : "tr-TR");

  // ---------- durum ----------
  // off: kapalı · wake: "Aurea" bekleniyor · command: dinliyor · speaking: konuşuyor
  let mode = "off";
  let speaking = false;
  function setMode(m) {
    mode = m;
    const st = speaking ? "speaking" : m;
    btn.dataset.state = st;
    micBtn.classList.toggle("on", m === "command" && !speaking);
    statusEl.textContent = t("ai.st." + st);
  }

  // ---------- panel ----------
  function openPanel() { panel.hidden = false; btn.setAttribute("aria-expanded", "true"); scrollLog(); }
  function closePanel() { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
  btn.addEventListener("click", () => (panel.hidden ? openPanel() : closePanel()));
  panel.querySelector("[data-ai-close]").addEventListener("click", closePanel);
  panel.querySelector("[data-ai-clear]").addEventListener("click", () => { chat.length = 0; AureaNLU.reset(); renderLog(); });
  panel.querySelector("[data-ai-gear]").addEventListener("click", () => {
    setForm.hidden = !setForm.hidden;
    if (!setForm.hidden) {
      setForm.elements.listen.checked = !!cfg.listen;
      setForm.elements.listen.disabled = !SR;
      panel.querySelector(".ai-siri-url").textContent = location.origin + location.pathname + "#listen";
    }
  });
  setForm.addEventListener("submit", (e) => {
    e.preventDefault();
    cfg.listen = !!setForm.elements.listen.checked;
    saveCfg();
    setForm.hidden = true;
    if (cfg.listen) startWake(); else if (mode === "wake") stopListening();
  });

  const chat = [];
  function renderLog() {
    log.innerHTML = chat.length
      ? chat.map((m) => `<div class="ai-msg ${m.role}">${esc(m.text)}</div>`).join("")
      : `<p class="ai-empty">${esc(t("ai.empty"))}</p>`;
    scrollLog();
  }
  const scrollLog = () => { log.scrollTop = log.scrollHeight; };
  const addMsg = (role, text) => { chat.push({ role, text }); if (chat.length > 60) chat.shift(); renderLog(); };

  // ---------- konuşma (TTS) ----------
  function pickVoice() {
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
      u.lang = recLang();
      const v = pickVoice(); if (v) u.voice = v;
      let done = false;
      const finish = () => { if (done) return; done = true; speaking = false; setMode(mode); resolve(); };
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
      (up ? [660, 990] : [660, 440]).forEach((f, i) => {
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
  const STOP = ["kapan", "kapat", "kapan aurea", "aurea kapan", "kapanabilirsin", "gorusuruz", "tamam bu kadar", "bu kadar", "sus", "uyu", "yeter",
    "close", "stop", "goodbye", "bye", "that s all", "thats all", "go to sleep", "sleep"];
  const isStop = (txt) => STOP.includes(norm(txt).replace(WAKE, "").trim());
  // Uyandırma kelimesinden sonrasını döndürür (yoksa null)
  function afterWake(txt) {
    const parts = txt.split(/\s+/);
    const i = parts.findIndex((w) => WAKE.test(norm(w)));
    return i < 0 ? null : parts.slice(i + 1).join(" ").replace(/^[,.!?\s]+/, "").trim();
  }

  let rec = null, recOn = false, busy = false, followTimer = null, restartTimer = null;
  function makeRec() {
    const r = new SR();
    r.continuous = true;
    r.interimResults = true;
    r.lang = recLang();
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
      // Tarayıcı ara ara dinlemeyi kendisi durdurur; istediğimiz sürece yeniden başlat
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
      if (!rec || rec.lang !== recLang()) rec = makeRec();
      rec.start(); recOn = true;
    } catch { recOn = false; }
  }
  function pauseRec() { if (rec && recOn) { try { rec.abort(); } catch {} } recOn = false; }

  function startWake() { if (!SR) return; clearTimeout(followTimer); setMode("wake"); startRec(); }
  function startCommand() {
    if (!SR) { openPanel(); addMsg("assistant", t("ai.noMic")); return; }
    setMode("command"); startRec(); armFollowTimer();
  }
  function stopListening() { clearTimeout(followTimer); setMode("off"); pauseRec(); }
  // Uyandıktan / cevaptan sonra bir süre konuşmazsan tekrar "Aurea" beklemeye döner
  function armFollowTimer() {
    clearTimeout(followTimer);
    followTimer = setTimeout(() => { if (mode === "command" && !busy) sleep(false); }, 12000);
  }
  function wakeUp() { setMode("command"); chime(true); openPanel(); armFollowTimer(); }
  function sleep(sayBye) {
    clearTimeout(followTimer);
    AureaNLU.reset();
    const next = () => (cfg.listen ? startWake() : stopListening());
    chime(false);
    if (!sayBye) return next();
    addMsg("assistant", t("ai.bye"));
    busy = true; pauseRec();
    speak(t("ai.bye")).then(() => { busy = false; next(); setTimeout(closePanel, 600); }); // "kapan" deyince panel de kapanır
  }

  micBtn.addEventListener("click", () => (mode === "command" ? sleep(false) : startCommand()));

  function handleUtterance(text) {
    clearTimeout(followTimer);
    if (isStop(text)) return sleep(true);
    run(text, true);
  }

  // ---------- komutu çalıştır ----------
  async function run(text, spoken) {
    if (busy) return;
    busy = true; pauseRec();
    addMsg("user", text);
    let reply;
    try { reply = AureaNLU.handle(text).reply || t("ai.r.unknown"); }
    catch (err) { console.error(err); reply = t("ai.error"); }
    addMsg("assistant", reply);
    if (spoken) await speak(reply);
    busy = false;
    if (spoken && SR) { setMode("command"); startRec(); armFollowTimer(); } // cevaptan sonra "Aurea" demeden devam edebilirsin
    else if (cfg.listen && SR) startWake();
    else setMode("off");
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    if (isStop(text)) { addMsg("user", text); return sleep(true); }
    run(text, false);
  });

  // ---------- başlangıç ----------
  window.addEventListener("aurea:lang", () => {
    if (rec) { pauseRec(); rec = null; if (mode !== "off" && !busy) startRec(); }
    setMode(mode); renderLog();
  });
  if (!SR) micBtn.hidden = true;
  setMode("off");
  renderLog();
  // Siri kestirmesi: ...#listen → aç ve direkt dinle
  if (location.hash === "#listen") {
    window.history.replaceState(null, "", location.pathname + location.search);
    openPanel();
    startCommand();
  } else if (cfg.listen && SR) {
    startWake();
  }
  // Tarayıcı izin isterse dinleme ilk dokunuşta başlar
  document.addEventListener("pointerdown", () => { if ((mode === "wake" || mode === "command") && !recOn && !busy) startRec(); }, { once: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && (mode === "wake" || mode === "command") && !recOn && !busy) startRec();
  });
})();
