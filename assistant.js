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
  // Kısa süre dinleme modu otomatik açılmıştı; onu bir kereliğine geri kapat
  if (cfg.listenV === 2) { cfg.listen = false; delete cfg.listenV; try { localStorage.setItem(CKEY, JSON.stringify(cfg)); } catch {} }
  const RATES = ["1", "1.1", "1.2", "1.4", "1.6"];
  const rate = () => Number(RATES.includes(String(cfg.rate)) ? cfg.rate : "1.1"); // varsayılan: biraz hızlı
  // Varsayılan 1.2 biraz fazla hızlı geldi: bir kereliğine 1.1'e çek
  if (!cfg.rateV) { if (!cfg.rate || String(cfg.rate) === "1.2") cfg.rate = "1.1"; cfg.rateV = 1; try { localStorage.setItem(CKEY, JSON.stringify(cfg)); } catch {} }
  const saveCfg = () => { try { localStorage.setItem(CKEY, JSON.stringify(cfg)); } catch {} };
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s).toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  // Asistanın dili: ayarlardan ya da "İngilizce konuş" deyince değişir; boşsa uygulamanın dili
  const aLang = () => cfg.lang || I18N.lang;
  const recLang = () => (aLang() === "en" ? "en-US" : "tr-TR");
  AureaNLU.setLang(cfg.lang);
  const plain = (s) => String(s).replace(/[\uE000-\uE002]/g, "");

  // ---------- durum ----------
  // off: kapalı · wake: "Aurea" bekleniyor · command: dinliyor · speaking: konuşuyor
  let mode = "off";
  let speaking = false;
  function setMode(m) {
    mode = m;
    const st = speaking ? "speaking" : m;
    btn.dataset.state = st;
    micBtn.classList.toggle("on", m === "command" && !speaking);
    micBtn.classList.toggle("talking", speaking); // konuşurken mikrofon "durdur" düğmesi olur
    micBtn.setAttribute("aria-label", t(speaking ? "ai.stopTalk" : "ai.mic"));
    statusEl.textContent = t("ai.st." + st);
    if (needTap && st === "wake") statusEl.textContent = t("ai.st.tap");
    btn.classList.toggle("need-tap", needTap && st === "wake");
  }

  // ---------- panel ----------
  function openPanel() { panel.hidden = false; btn.setAttribute("aria-expanded", "true"); scrollLog(); }
  function closePanel() { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
  // Pencereyi elle kapatınca mikrofon da kapanır (arka planda dinlemesin)
  const userClose = () => { hidForRecipe = false; closePanel(); if (mode === "command") sleep(false); };
  // Asistan bir tarif kartı açınca sohbet kapanır ama dinleme/konuşma sürer; kart kapanınca sohbet geri gelir
  let hidForRecipe = false;
  window.addEventListener("aurea:recipe-open", () => {
    if (!panel.hidden && (mode !== "off" || busy)) { closePanel(); hidForRecipe = true; }
  });
  window.addEventListener("aurea:recipe-close", () => {
    if (!hidForRecipe) return;
    setTimeout(() => {
      if (window.AureaRecipes && AureaRecipes.current()) return; // başka bir tarif açıldı
      hidForRecipe = false;
      if (mode !== "off" || busy) openPanel();
    }, 60);
  });
  btn.addEventListener("click", () => (panel.hidden ? openPanel() : userClose()));
  panel.querySelector("[data-ai-close]").addEventListener("click", userClose);
  panel.querySelector("[data-ai-clear]").addEventListener("click", () => { chat.length = 0; AureaNLU.reset(); renderLog(); });
  panel.querySelector("[data-ai-gear]").addEventListener("click", () => {
    setForm.hidden = !setForm.hidden;
    if (!setForm.hidden) {
      setForm.elements.listen.checked = !!cfg.listen;
      setForm.elements.listen.disabled = !SR;
      setForm.elements.barge.checked = cfg.barge !== false;
      setForm.elements.barge.disabled = !SR;
      setForm.elements.lang.value = cfg.lang || "";
      setForm.elements.rate.value = String(rate());
      fillVoices(true);
      panel.querySelector(".ai-siri-url").textContent = location.origin + location.pathname + "#listen";
    }
  });
  // Ses seçimi: cihazdaki sesler listelenir, "Dinle" ile denenir
  function fillVoices(fromCfg) {
    if (!canSpeak) { setForm.querySelectorAll(".ai-voice").forEach((el) => (el.hidden = true)); return; }
    [["tr", "voiceTr"], ["en", "voiceEn"]].forEach(([lang, key]) => {
      const sel = setForm.elements[key];
      const cur = fromCfg || !sel.dataset.filled ? cfg[key] || "" : sel.value;
      const label = (v) => v.name + (/(premium)/i.test(v.voiceURI) ? " ★★" : /(enhanced)/i.test(v.voiceURI) ? " ★" : "") +
        (lang === "en" ? " (" + v.lang.replace("_", "-").split("-")[1] + ")" : "");
      sel.innerHTML = `<option value="">${esc(t("ai.voiceAuto"))}</option>` +
        voicesFor(lang).map((v) => `<option value="${esc(v.voiceURI)}">${esc(label(v))}</option>`).join("");
      sel.value = cur; if (sel.value !== cur) sel.value = "";
      sel.dataset.filled = "1";
    });
  }
  if (canSpeak) speechSynthesis.addEventListener?.("voiceschanged", () => { if (!setForm.hidden) fillVoices(); });
  setForm.addEventListener("click", (e) => {
    const b = e.target.closest("[data-try]"); if (!b) return;
    const lang = b.dataset.try, key = lang === "en" ? "voiceEn" : "voiceTr";
    const keep = cfg[key], keepRate = cfg.rate; cfg[key] = setForm.elements[key].value; cfg.rate = setForm.elements.rate.value; // kaydetmeden dene
    speechSynthesis.cancel();
    speakOne(I18N.tl(lang, "ai.sample." + lang), lang).then(() => { cfg[key] = keep; cfg.rate = keepRate; });
  });
  setForm.addEventListener("submit", (e) => {
    e.preventDefault();
    cfg.listen = !!setForm.elements.listen.checked;
    cfg.barge = !!setForm.elements.barge.checked;
    setLang(setForm.elements.lang.value);
    cfg.voiceTr = setForm.elements.voiceTr.value; cfg.voiceEn = setForm.elements.voiceEn.value; cfg.rate = setForm.elements.rate.value; saveCfg();
    if (mode !== "off" && !busy) startRec();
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
  const addMsg = (role, text) => { chat.push({ role, text: plain(text) }); if (chat.length > 60) chat.shift(); renderLog(); };

  // ---------- konuşma (TTS) ----------
  // Cevaptaki adlar (alışkanlık, liste maddesi, etkinlik) kendi dilinde okunur:
  // Türkçe konuşurken "Spearmint Tea" İngilizce sesle, İngilizce konuşurken "Domates" Türkçe sesle.
  const EN_WORDS = new Set(("milk egg eggs bread cheese butter water juice tea coffee chicken rice apple apples banana bananas meeting call mom dad " +
    "gym yoga party lunch dinner breakfast brunch class dentist doctor work shopping birthday cake rent pay buy book read study walk run " +
    "diet sugar step steps brush skincare vitamin omega workout spearmint am pm no with and the for my of to at day night date movie " +
    "cinema concert trip flight train dog dogs cat vet haircut nails meal prep plan clean laundry email mail team").split(" "));
  function looksEnglish(x) {
    if (/[çğıöşüÇĞİÖŞÜ]/.test(x)) return false;
    const ws = x.toLowerCase().match(/[a-z]+/g) || [];
    if (!ws.length) return false;
    const hits = ws.filter((w) => EN_WORDS.has(w) || /[wqx]|th|ee|oo|ck|ph|sh|ou|ea|ing$|tion$|y$/.test(w)).length;
    return hits * 2 >= ws.length;
  }
  function segments(text, base) {
    const out = [];
    const re = /([\uE000\uE002])([^\uE001]*)\uE001/g;
    let last = 0, m;
    const push = (t, l) => {
      const p = out[out.length - 1];
      // Sadece noktalama/boşluk ise ayrı okunmasın ("virgül" demesin): önceki parçaya yapıştır
      if (!/[\p{L}\p{N}]/u.test(t)) { if (p) p.text += t; return; }
      if (p && p.lang === l) p.text += t; else out.push({ text: t, lang: l });
    };
    while ((m = re.exec(text))) {
      push(text.slice(last, m.index), base);
      push(m[2], m[1] === "\uE002" || looksEnglish(m[2]) ? "en" : "tr");
      last = re.lastIndex;
    }
    push(text.slice(last), base);
    return out;
  }
  // Şaka/efekt sesleri listede çıkmasın
  const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Grandma|Grandpa|Rocko|Eddy|Flo|Reed|Sandy|Shelley)$/;
  function voicesFor(lang) {
    const seen = new Set();
    return speechSynthesis.getVoices()
      .filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang) && !(lang === "en" && NOVELTY.test(v.name)))
      .filter((v) => (seen.has(v.voiceURI) ? false : seen.add(v.voiceURI)));
  }
  function pickVoice(lang) {
    const vs = voicesFor(lang);
    const chosen = cfg[lang === "en" ? "voiceEn" : "voiceTr"];
    const c = chosen && vs.find((v) => v.voiceURI === chosen);
    if (c) return c;
    return vs.find((v) => /premium|enhanced|yelda|samantha/i.test(v.name)) || vs.find((v) => v.localService) || vs[0] || null;
  }
  if (canSpeak) speechSynthesis.getVoices();
  function speakOne(text, lang) {
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === "en" ? "en-US" : "tr-TR";
      const v = pickVoice(lang) || pickVoice(aLang()); if (v) u.voice = v;
      u.rate = rate();
      let done = false;
      const finish = () => { if (done) return; done = true; if (cutNow === finish) cutNow = null; resolve(); };
      cutNow = finish;
      u.onend = finish; u.onerror = finish;
      setTimeout(finish, (2500 + text.length * 90) / rate()); // bazı tarayıcılarda onend gelmeyebilir
      speechSynthesis.speak(u);
    });
  }
  // Konuşmayı kesmek: mikrofona basınca ya da konuşurken "dur" deyince
  let cutNow = null, cut = false;
  function stopSpeaking() {
    if (!speaking) return;
    cut = true;
    try { speechSynthesis.cancel(); } catch {}
    if (cutNow) cutNow();
  }
  let speakSeq = 0;
  async function speak(text, hearStop) {
    if (!canSpeak || !text) return;
    const my = ++speakSeq; // yeni konuşma eskisini keser
    speechSynthesis.cancel();
    if (cutNow) cutNow();
    cut = false;
    speaking = true; setMode(mode);
    if (hearStop) bargeStart();
    for (const seg of segments(text, aLang())) { if (cut || my !== speakSeq) break; await speakOne(seg.text, seg.lang); }
    if (hearStop) bargeEnd();
    if (my !== speakSeq) return;
    speaking = false; cut = false; setMode(mode);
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
  const WAKE = /\b(aurea|aureya|aurya|aurae|avrea|aorea|orea|oreya|aureia|auria|oria|aria|aurea's|aurela|aureal|auréa|orya|oriya|ariya|aureea|auraya|avreya|awrea|aurora)\b/;
  // Ses tanıma "Aurea"yı farklı yazabilir: bir harf farkla benzeyenleri de uyandırma kelimesi say
  function lev(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t0 = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t0; } }
    return d[b.length];
  }
  const isWake = (w) => { const n = norm(w).replace(/[^a-z]/g, ""); return WAKE.test(norm(w)) || (n.length >= 4 && n.length <= 7 && /^[aeo]/.test(n) && n !== "area" && lev(n, "aurea") <= 1); }; // "oraya" gibi günlük sözler uyandırmasın
  const STOP = ["kapan", "kapat", "kapan aurea", "aurea kapan", "kapanabilirsin", "gorusuruz", "tamam bu kadar", "bu kadar", "sus", "uyu", "yeter",
    "close", "stop", "goodbye", "bye", "that s all", "thats all", "go to sleep", "sleep"];
  const isStop = (txt) => STOP.includes(norm(txt).replace(WAKE, "").trim());
  // Uyandırma kelimesinden sonrasını döndürür (yoksa null)
  function afterWake(txt) {
    const parts = txt.split(/\s+/);
    const i = parts.findIndex(isWake);
    return i < 0 ? null : parts.slice(i + 1).join(" ").replace(/^[,.!?\s]+/, "").trim();
  }

  let needTap = false, lastTap = 0;
  let rec = null, recOn = false, busy = false, followTimer = null, restartTimer = null, barge = false, sleepAfter = false;
  // Asistan konuşurken sadece "dur" gibi kesme sözlerini dinler (kendi sesini komut sanmasın diye başka hiçbir şeye bakmaz)
  const CUT = /(?:^|\s)(dur|durdur|dursun|sus|yeter|tamam dur|stop|enough|be quiet|shut up)(?=$|\s)/;
  function bargeStart() {
    if (!SR || cfg.barge === false) return;
    barge = true;
    try { if (!rec || rec.lang !== recLang()) rec = makeRec(); if (!recOn) { rec.start(); recOn = true; } } catch { recOn = false; }
  }
  function bargeEnd() {
    if (!barge) return;
    barge = false;
    pauseRecOnly(); // duyulanlar (kendi sesi) sonraki komuta karışmasın
  }
  let utterBuf = "", utterTimer = null;
  function flushUtter() {
    clearTimeout(utterTimer);
    const txt = utterBuf; utterBuf = "";
    if (mode !== "command" || busy) return;
    const rest = afterWake(txt);
    const text = rest !== null ? rest : txt;
    if (text.length > 1) handleUtterance(text);
  }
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
        if (barge) {
          if (CUT.test(norm(txt))) stopSpeaking();
          else if (res.isFinal && isStop(txt) && !AureaNLU.inSession()) { stopSpeaking(); sleepAfter = true; } // konuşurken "kapan"
          continue;
        }
        if (mode === "wake") {
          const rest = afterWake(txt);
          if (rest === null) continue;
          wakeUp(); // kelimeyi duyar duymaz uyan
          if (res.isFinal && rest.length > 1) handleUtterance(rest);
        } else if (mode === "command") {
          // Uzun cümleler araya duraklama girince parça parça gelebilir:
          // parçaları biriktir, konuşma ~1,2 sn susunca hepsini tek komut olarak işle
          clearTimeout(utterTimer); armFollowTimer(); // konuşurken uykuya geçmesin
          if (!res.isFinal) { statusEl.textContent = (utterBuf + " " + txt).trim(); utterTimer = setTimeout(flushUtter, 1500); continue; }
          utterBuf = (utterBuf + " " + txt).trim();
          statusEl.textContent = utterBuf;
          // Kısa cevaplar (evet, hayır, ölçü sayıları…) hemen işlenir; uzun cümlelerde biraz beklenir
          const pace = AureaNLU.pace ? AureaNLU.pace() : null;
          const quick = pace === "short" || /^(evet|hayır|tamam|olur|vazgeç|iptal|geç|atla|geri|bitir|kapan|teşekkürler|sağ ol|yes|no|ok|okay|skip|back|finish|cancel|thanks|thank you)$/i.test(utterBuf);
          utterTimer = setTimeout(flushUtter, quick ? 250 : pace === "long" ? 1500 : 700);
        }
      }
    };
    r.onstart = () => { if (needTap) { needTap = false; setMode(mode); } };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        recOn = false;
        // Dokunmadan başlatılamadı (sayfa yeni açıldı, tarayıcı izin istemiyor): dinleme modu kapanmasın, ilk dokunuşta başlasın
        if (Date.now() - lastTap > 2000 && (mode === "wake" || mode === "command")) { needTap = true; setMode(mode); return; }
        setMode("off");
        addMsg("assistant", t("ai.micDenied"));
      }
    };
    r.onend = () => {
      recOn = false;
      if (needTap) return; // dokunuş bekleniyor: boşuna tekrar deneme
      // Tarayıcı ara ara dinlemeyi kendisi durdurur; istediğimiz sürece yeniden başlat
      if ((mode === "wake" || mode === "command") && !busy) {
        clearTimeout(restartTimer);
        restartTimer = setTimeout(startRec, 120);
      } else if (barge && speaking) {
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => { if (barge && speaking && !recOn) { try { rec.start(); recOn = true; } catch {} } }, 120);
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
  function pauseRec() { clearTimeout(utterTimer); utterBuf = ""; pauseRecOnly(); }
  function pauseRecOnly() { clearTimeout(restartTimer); if (rec) { try { rec.abort(); } catch {} } recOn = false; }

  function startWake() { if (!SR) return; clearTimeout(followTimer); setMode("wake"); startRec(); }
  function startCommand() {
    if (!SR) { openPanel(); addMsg("assistant", t("ai.noMic")); return; }
    setMode("command"); startRec(); armFollowTimer();
  }
  function stopListening() { clearTimeout(followTimer); setMode("off"); pauseRec(); }
  // Uyandıktan / cevaptan sonra bir süre konuşmazsan tekrar "Aurea" beklemeye döner
  // Paneldeki mikrofonla açılınca (sticky) sessiz kalsan da kapanmaz:
  // ancak "kapan"/"teşekkürler" deyince ya da mikrofona tekrar basınca kapanır
  let sticky = false;
  function armFollowTimer() {
    clearTimeout(followTimer);
    if (sticky || AureaNLU.inSession()) return; // ölçü girerken ölçmeye vakit tanı
    followTimer = setTimeout(() => { if (mode === "command" && !busy) sleep(false); }, 12000);
  }
  function wakeUp() { setMode("command"); chime(true); openPanel(); armFollowTimer(); }
  function sleep(sayBye) {
    clearTimeout(followTimer);
    hidForRecipe = false;
    sticky = false;
    AureaNLU.reset();
    const next = () => (cfg.listen ? startWake() : stopListening());
    chime(false);
    if (!sayBye) return next();
    const bye = I18N.tl(aLang(), "ai.bye");
    addMsg("assistant", bye);
    busy = true; pauseRec();
    speak(bye).then(() => { busy = false; next(); setTimeout(closePanel, 600); }); // "kapan" deyince panel de kapanır
  }

  micBtn.addEventListener("click", () => {
    if (speaking) { stopSpeaking(); return; } // konuşuyorsa sadece sustur, dinlemeye devam eder
    if (mode === "command") return sleep(false);
    sticky = true;
    startCommand();
  });

  function handleUtterance(text) {
    clearTimeout(followTimer);
    if (isStop(text) && !AureaNLU.inSession()) return sleep(true);
    run(text, true);
  }

  // ---------- komutu çalıştır ----------
  async function run(text, spoken) {
    if (busy) return;
    busy = true; pauseRec();
    addMsg("user", text);
    let reply, end = false;
    try {
      const r = AureaNLU.handle(text);
      reply = r.reply || I18N.tl(aLang(), "ai.r.unknown");
      if (r.lang) setLang(r.lang); // "İngilizce konuş"
      end = !!r.end; // "teşekkürler" → cevap ver ve kapan
    }
    catch (err) { console.error(err); reply = t("ai.error"); }
    addMsg("assistant", reply);
    if (spoken) await speak(reply, true);
    busy = false;
    if (sleepAfter) { sleepAfter = false; return sleep(true); }
    if (end) { sleep(false); setTimeout(closePanel, 600); return; }
    if ((spoken || sticky) && SR) { setMode("command"); startRec(); armFollowTimer(); } // cevaptan sonra "Aurea" demeden devam edebilirsin
    else if (cfg.listen && SR) startWake();
    else setMode("off");
  }

  function setLang(l) {
    cfg.lang = l || ""; saveCfg();
    AureaNLU.setLang(cfg.lang);
    if (rec) { pauseRec(); rec = null; } // ses tanıma yeni dille baştan kurulur
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    if (isStop(text) && !AureaNLU.inSession()) { addMsg("user", text); return sleep(true); }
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
  document.addEventListener("pointerdown", () => { lastTap = Date.now(); if ((mode === "wake" || mode === "command") && !recOn && !busy) startRec(); }, true);
  document.addEventListener("keydown", () => { lastTap = Date.now(); }, true);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && (mode === "wake" || mode === "command") && !recOn && !busy) startRec();
  });
})();
