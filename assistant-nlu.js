// ---------- Aurea komut çözücü (yapay zekâsız, ücretsiz) ----------
// Söylenen cümleyi anlar ve Aurea'daki bölümlerde işi yapar:
// listeler, takvim, alışkanlık, kilo, Eklenebilecekler, sayfa açma, saat/tarih.
// handle(text) → { reply, end? }  (end: konuşmayı bitir)
(function () {
  const G = typeof window !== "undefined" ? window : globalThis;

  // ---------- yardımcılar ----------
  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today0 = () => { const d = G.__aureaNow ? new Date(G.__aureaNow) : new Date(); d.setHours(0, 0, 0, 0); return d; };
  const now = () => (G.__aureaNow ? new Date(G.__aureaNow) : new Date());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  // Asistanın dili uygulamanın dilinden ayrı seçilebilir (setLang)
  let LANG = null;
  const lang = () => LANG || (G.I18N ? G.I18N.lang : "tr");
  const en = () => lang() === "en";
  // Kullanıcının yazdığı adlar işaretlenir; sesli okurken her biri kendi dilinde okunur.
  // \uE000…\uE001: dili tahmin edilir · \uE002…\uE001: hep İngilizce (alışkanlık adları)
  const N = (x) => (x ? "\uE000" + x + "\uE001" : x);
  const NE = N; // alışkanlık adları da: dili okurken tahmin edilir
  const lower = (s) => String(s).toLocaleLowerCase(en() ? "en" : "tr").replace(/[’`´‘]/g, "'").replace(/\s+/g, " ").trim();
  const fold = (s) => lower(s).replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o")
    .replace(/ş/g, "s").replace(/ü/g, "u").replace(/[âà]/g, "a").replace(/î/g, "i").replace(/û/g, "u")
    .replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const cap = (s) => { if (!s) return s; const i = /^[\uE000\uE002]/.test(s) ? 1 : 0; return s.slice(0, i) + s.charAt(i).toLocaleUpperCase(en() ? "en" : "tr") + s.slice(i + 1); };
  const T = (k, v) => G.I18N.tl(lang(), k, v);
  const num = (v) => Number(v).toLocaleString(en() ? "en-GB" : "tr-TR", { maximumFractionDigits: 2 });
  const joinList = (arr) => {
    if (arr.length <= 1) return arr.join("");
    return arr.slice(0, -1).join(", ") + (en() ? " and " : " ve ") + arr[arr.length - 1];
  };
  // Kelime sınırı (Türkçe harflerle çalışır)
  const B = "(?:^|\\s)";
  const E = "(?=$|\\s|[,.!?;:])";
  const WCH = "[a-zçğıöşüâîû0-9']*"; // ekler: 'te, -ya, -ki ...

  // ---------- kelime eşleme (eklere dayanıklı) ----------
  function wordMatch(a, b) {
    const m = Math.min(a.length, b.length);
    if (m < 2) return false;
    if (m <= 3) return a.slice(0, m) === b.slice(0, m) && Math.abs(a.length - b.length) <= 3;
    const k = Math.min(m - 1, 5);
    return a.slice(0, k) === b.slice(0, k);
  }
  const FILLER = new Set(["ve", "ile", "bir", "the", "a", "an", "to", "of", "my", "i", "bu", "su", "o", "da", "de", "mi", "mu"]);
  const words = (s) => fold(s).split(" ").filter((w) => w && !FILLER.has(w));
  // Hedefin kelimelerinin ne kadarı sorguda geçiyor (0–1)
  function score(query, target) {
    const q = words(query), tw = words(target);
    if (!tw.length || !q.length) return 0;
    const hit = tw.filter((w) => q.some((x) => wordMatch(x, w))).length;
    return hit / tw.length;
  }
  // Sesli yazıya dökülen yabancı adlar için gevşek eşleme: "wallington" ≈ "wellington", "çikın" ≈ "chicken"
  const phon = (w) => fold(lower(w).replace(/c(?=[eiy])/g, "s")).replace(/^wr/, "r").replace(/z/g, "s").replace(/ea/g, "e").replace(/ph/g, "f").replace(/sh/g, "s").replace(/ch/g, "c").replace(/th/g, "t").replace(/ck/g, "k")
    .replace(/oo/g, "u").replace(/[wq]/g, (c) => (c === "w" ? "v" : "k")).replace(/x/g, "ks").replace(/y/g, "i").replace(/(.)\1+/g, "$1");
  function lev(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0]; d[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return d[b.length];
  }
  function fuzzyWord(a, b) {
    if (wordMatch(a, b)) return true;
    const x = phon(a), y = phon(b);
    if (x === y) return true;
    if (Math.min(x.length, y.length) < 3) return false;
    if (Math.min(x.length, y.length) === 3) return lev(x, y) <= 1 && x[0] === y[0];
    const L = Math.max(x.length, y.length);
    return lev(x, y) <= Math.floor(L / (L >= 7 ? 3 : 4));
  }
  function fuzzyScore(query, target) {
    const q = words(query), tw = words(target);
    if (!tw.length || !q.length) return 0;
    return tw.filter((w) => q.some((x) => fuzzyWord(x, w))).length / tw.length;
  }
  function best(query, items, key = (x) => x.text) {
    let top = null, s = 0;
    items.forEach((it) => { const v = score(query, key(it)); if (v > s) { s = v; top = it; } });
    return s >= 0.5 ? top : null;
  }

  // ---------- sayılar ----------
  const NUM_TR = { "on iki": 12, "on bir": 11, bir: 1, iki: 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
  const NUM_EN = { twelve: 12, eleven: 11, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  function prep(text) {
    let s = lower(text).replace(/^(hey |ok |hi )?(aurea|aureya|orea|oreya)[,.!]?\s*/, "");
    s = s.replace(/(\d+)\s*(?:virgül|nokta|point)\s*(\d+)/g, "$1,$2");
    s = s.replace(/(\d+) (\d{2}) (?=kilo|kg)/g, "$1,$2 "); // "113 40 kilo"
    s = s.replace(/(^|\s)(?:ten|10|on) ?(?:k|key|kay|kei|ke|kı)(?=$|\s|'|s(?:\s|$))/g, "$110k"); // "ten key" → 10k
    if (!en()) s = spokenDate(s.replace(/aralığ/g, "aralık"));
    return s;
  }

  // Yazıyla söylenen gün ve yıl: "on altı aralık iki bin yirmi altı yılında" → "16 aralık 2026"
  function spokenDate(s) {
    const D = { bir: 1, iki: 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9 };
    const DT = { on: 10, yirmi: 20, otuz: 30 };
    const dw = Object.keys(D).join("|"), tw = Object.keys(DT).join("|");
    s = s.replace(new RegExp(`(^|\\s)iki bin(?: (${tw}|kırk|elli))?(?: (${dw}))?(?=$|\\s)`, "g"),
      (_, b, t, d) => `${b}${2000 + (DT[t] || { "kırk": 40, elli: 50 }[t] || 0) + (D[d] || 0)}`);
    s = s.replace(new RegExp(`(^|\\s)(?:(${tw}) )?(?:(${dw}) )?(?=(${MONTHS_TR.join("|")}))`, "g"),
      (all, b, t, d) => (t || d ? `${b}${(DT[t] || 0) + (D[d] || 0)} ` : all));
    s = s.replace(/(\d{4}) (?:yılında|yılı|senesinde|senesi)(?=$|\s)/g, "$1");
    return s;
  }

  // ---------- tarih ----------
  const DAYS_TR = ["pazar", "pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"];
  const DAYS_EN = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const MONTHS_TR = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
  const MONTHS_EN = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const MONTHS_EN3 = MONTHS_EN.map((m) => m.slice(0, 3));

  function nextWeekday(target, { thisWeek = false, nextWeek = false } = {}) {
    const d = today0();
    if (nextWeek) {
      const monday = addDays(d, -((d.getDay() + 6) % 7) + 7);
      return addDays(monday, (target + 6) % 7);
    }
    let diff = (target - d.getDay() + 7) % 7;
    if (diff === 0 && !thisWeek) diff = 7;
    return addDays(d, diff);
  }
  function fixYear(d, explicitYear) {
    if (!explicitYear && d < addDays(today0(), -1)) d.setFullYear(d.getFullYear() + 1);
    return d;
  }

  // Cümledeki tarihi bulur; bulduğu kısmı cümleden çıkarır.
  function takeDate(s) {
    const rules = en() ? [
      [/(?:^|\s)(the )?day after tomorrow(?=$|\s|[,.!?])/, () => addDays(today0(), 2)],
      [/(?:^|\s)(today|tonight)(?=$|\s|[,.!?])/, () => today0()],
      [/(?:^|\s)tomorrow(?=$|\s|[,.!?])/, () => addDays(today0(), 1)],
      [/(?:^|\s)yesterday(?=$|\s|[,.!?])/, () => addDays(today0(), -1)],
      [/(?:^|\s)in (\d+) days?(?=$|\s|[,.!?])/, (m) => addDays(today0(), +m[1])],
      [new RegExp(`(?:^|\\s)(?:on )?(next |this )?(${DAYS_EN.join("|")})(?=$|\\s|[,.!?])`), (m) =>
        nextWeekday(DAYS_EN.indexOf(m[2]), { thisWeek: m[1] === "this ", nextWeek: m[1] === "next " })],
      [new RegExp(`(?:^|\\s)(?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTHS_EN.join("|")}|${MONTHS_EN3.join("|")})(?: (\\d{4}))?(?=$|\\s|[,.!?])`), (m) => {
        const mi = MONTHS_EN.indexOf(m[2]) >= 0 ? MONTHS_EN.indexOf(m[2]) : MONTHS_EN3.indexOf(m[2]);
        return fixYear(new Date(m[3] ? +m[3] : today0().getFullYear(), mi, +m[1]), !!m[3]);
      }],
      [new RegExp(`(?:^|\\s)(?:on )?(${MONTHS_EN.join("|")}|${MONTHS_EN3.join("|")}) (\\d{1,2})(?:st|nd|rd|th)?(?: (\\d{4}))?(?=$|\\s|[,.!?])`), (m) => {
        const mi = MONTHS_EN.indexOf(m[1]) >= 0 ? MONTHS_EN.indexOf(m[1]) : MONTHS_EN3.indexOf(m[1]);
        return fixYear(new Date(m[3] ? +m[3] : today0().getFullYear(), mi, +m[2]), !!m[3]);
      }],
      [/(?:^|\s)next week(?=$|\s|[,.!?])/, () => addDays(today0(), 7)],
    ] : [
      [new RegExp(`${B}(yarından sonra|öbür gün${WCH}|öbürsü gün${WCH})${E}`), () => addDays(today0(), 2)],
      [new RegExp(`${B}(bugün${WCH}|bu gün${WCH}|bu akşam${WCH}|bu sabah${WCH}|bu gece${WCH})${E}`), () => today0()],
      [new RegExp(`${B}(yarın${WCH})${E}`), () => addDays(today0(), 1)],
      [new RegExp(`${B}(dün${WCH})${E}`), () => addDays(today0(), -1)],
      [new RegExp(`${B}(\\d+) gün sonra${WCH}${E}`), (m) => addDays(today0(), +m[1])],
      [new RegExp(`${B}(haftaya|gelecek hafta(?:ki)?|önümüzdeki hafta(?:ki)?|bu)? ?(${DAYS_TR.slice(1, 6).concat(["cumartesi", "pazar"]).sort((a, b) => b.length - a.length).join("|")})${WCH}(?: gün${WCH})?${E}`), (m) =>
        nextWeekday(DAYS_TR.indexOf(m[2]), { thisWeek: m[1] === "bu", nextWeek: !!m[1] && m[1] !== "bu" })],
      [new RegExp(`${B}(\\d{1,2}) (${MONTHS_TR.join("|")})${WCH}(?: (\\d{4})${WCH})?${E}`), (m) =>
        fixYear(new Date(m[3] ? +m[3] : today0().getFullYear(), MONTHS_TR.indexOf(m[2]), +m[1]), !!m[3])],
      [new RegExp(`${B}ayın (\\d{1,2})${WCH}${E}`), (m) => {
        const d = today0(); const x = new Date(d.getFullYear(), d.getMonth(), +m[1]);
        if (x < d) x.setMonth(x.getMonth() + 1);
        return x;
      }],
      [new RegExp(`${B}(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?${E}`), (m) =>
        fixYear(new Date(m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : today0().getFullYear(), +m[2] - 1, +m[1]), !!m[3])],
      [new RegExp(`${B}(haftaya|gelecek hafta${WCH}|önümüzdeki hafta${WCH})${E}`), () => addDays(today0(), 7)],
    ];
    for (const [re, fn] of rules) {
      const m = s.match(re);
      if (m) {
        const d = fn(m);
        if (d && !isNaN(d)) return { date: d, rest: (s.slice(0, m.index) + " " + s.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim() };
      }
    }
    return { date: null, rest: s };
  }

  // ---------- saat ----------
  function hourFix(h, part, hasMinutes) {
    if (part === "am") return h === 12 ? 0 : h;
    if (part === "pm") return h < 12 ? h + 12 : h;
    if (part === "noon") return h < 12 && h <= 6 ? h + 12 : h;
    // Gündelik konuşmada "saat 3" çoğunlukla öğleden sonra demek
    if (h >= 1 && h <= 7 && !hasMinutes) return h + 12;
    if (h >= 1 && h <= 6) return h + 12;
    return h;
  }
  // Yazıyla söylenen saatleri rakama çevirir: "üçten beşe" → "3'ten 5'e", "saat dörtte" → "saat 4'te"
  const NUMW = "on bir|on iki|dörd|dört|bir|iki|üç|beş|altı|yedi|sekiz|dokuz|on";
  const numW = (w) => (w === "dörd" ? 4 : NUM_TR[w]);
  const DIG = { "sıfır": 0, bir: 1, iki: 2, "üç": 3, "dört": 4, "dörd": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9 };
  const TENS = { on: 10, yirmi: 20, otuz: 30, "kırk": 40, elli: 50 };
  const SFX = "dan|den|tan|ten|da|de|ta|te|ya|ye|a|e";
  // Bir kelimeyi sayı parçası olarak okur: "dokuz", "sıfırda", "00", "1200'e", "09"
  function numTok(w) {
    let m = w.match(new RegExp(`^(\\d{1,4})(?:'?(${SFX}))?$`));
    if (m) return { kind: "d", str: m[1], v: +m[1], sfx: m[2] || "" };
    if (DIG[w] !== undefined) return { kind: "w", str: String(DIG[w]), v: DIG[w], sfx: "" };
    if (TENS[w] !== undefined) return { kind: "t", str: String(TENS[w]), v: TENS[w], sfx: "" };
    for (const k of [...Object.keys(DIG), ...Object.keys(TENS)]) {
      if (!w.startsWith(k)) continue;
      const rest = w.slice(k.length);
      if (new RegExp(`^n?(${SFX})$`).test(rest)) {
        const v = DIG[k] ?? TENS[k];
        return { kind: DIG[k] !== undefined ? "w" : "t", str: String(v), v, sfx: rest.replace(/^n/, "") };
      }
    }
    return null;
  }
  // Sayı parçalarından saat çıkarır: [0,9,0,0] → 09:00 · [12,"00"] → 12:00 · "0900" → 09:00 · [9,30] → 09:30
  function clockOf(toks) {
    // "on iki" → 12, "otuz beş" → 35
    const parts = [];
    for (let k = 0; k < toks.length; k++) {
      const a = toks[k], b = toks[k + 1];
      if (a.kind === "t" && b && b.kind === "w" && b.v > 0) { parts.push({ str: String(a.v + b.v), v: a.v + b.v }); k++; }
      else parts.push({ str: a.str, v: a.v });
    }
    // Hepsi tek haneli (ya da "00" gibi) ise yan yana yaz: "0 9 0 0" → "0900"
    const joined = parts.map((p) => p.str).join("");
    if (/^\d{3,4}$/.test(joined) && parts.every((p) => p.str.length === 1 || /^0\d$/.test(p.str) || p.str === "00")) {
      const h = +joined.slice(0, joined.length - 2), mi = +joined.slice(-2);
      return h <= 23 && mi <= 59 ? `${pad(h)}:${pad(mi)}` : null;
    }
    if (parts.length === 1) {
      const p = parts[0].str;
      if (/^\d{3,4}$/.test(p)) { const h = +p.slice(0, -2), mi = +p.slice(-2); return h <= 23 && mi <= 59 ? `${pad(h)}:${pad(mi)}` : null; }
      return null;
    }
    let i = 0, h = parts[0].v;
    if (parts[0].v === 0 && parts[1] && parts[1].v < 10) { h = parts[1].v; i = 2; } else i = 1; // "sıfır dokuz"
    const rest = parts.slice(i);
    let mi;
    if (rest.length === 1 && (rest[0].str.length === 2 || rest[0].v >= 10 || rest[0].v === 0)) mi = rest[0].v; // "00", "30", "otuz"
    else if (rest.length === 2 && rest[0].v < 10 && rest[1].v < 10) mi = rest[0].v * 10 + rest[1].v; // "sıfır sıfır"
    else return null;
    return h <= 23 && mi <= 59 ? `${pad(h)}:${pad(mi)}` : null;
  }
  // Ses tanımanın saatleri yazdığı farklı şekilleri "09:00" biçimine getirir
  function spokenClock(s) {
    s = s.replace(/(?:^|\s)ila(?=\s)/g, " ile")
      .replace(/(\d)'?(?:y?la|y?le)(?=\s)/g, "$1 ile"); // "09:00'la 12:00"
    const ws = s.split(" ");
    const out = [];
    const ctx = (w) => /^(saat|ile|ve|-|–|kadar|arası\S*|arrası\S*)$/.test(w || "");
    for (let i = 0; i < ws.length; i++) {
      const run = []; let j = i;
      while (j < ws.length) { const t = numTok(ws[j]); if (!t) break; run.push(t); j++; if (t.sfx) break; }
      if (run.length) {
        const sfx = run[run.length - 1].sfx;
        const hasWord = run.some((t) => t.kind !== "d");
        // tek sayı ("1200") ancak saat bağlamında; yıl gibi sayılara dokunma
        const ok = run.length >= 2 ? (hasWord || ctx(ws[i - 1]) || ctx(ws[j]) || !!sfx) : (ctx(ws[i - 1]) || ctx(ws[j]) || !!sfx) && /^\d{3,4}$/.test(run[0].str);
        const v = ok && clockOf(run);
        if (v) { out.push(v + (sfx ? "'" + sfx : "")); i = j - 1; continue; }
      }
      out.push(ws[i]);
    }
    return out.join(" ");
  }
  function digitsForTimes(s) {
    s = spokenClock(s);
    const sfx = "ten|tan|den|dan|te|ta|de|da|e|a|ye|ya";
    return s
      .replace(new RegExp(`(^|\\s)(${NUMW})(ten|tan|den|dan)\\s+(?:saat\\s+)?(${NUMW})(e|a|ye|ya)(?=$|\\s)`, "g"), (_, b, w1, s1, w2, s2) => `${b}${numW(w1)}'${s1} ${numW(w2)}'${s2}`)
      .replace(new RegExp(`(^|\\s)saat\\s+(${NUMW})(${sfx})?(?=$|\\s)`, "g"), (_, b, w, x) => `${b}saat ${numW(w)}${x ? "'" + x : ""}`)
      .replace(new RegExp(`(^|\\s)(${NUMW})\\s+(?=buçu)`, "g"), (_, b, w) => `${b}${numW(w)} `)
      .replace(new RegExp(`(^|\\s)(${NUMW})\\s+ile\\s+(?:saat\\s+)?(${NUMW})(?=\\s+arası)`, "g"), (_, b, w1, w2) => `${b}${numW(w1)} ile ${numW(w2)}`)
      // ses tanıma eki ayrı yazarsa: "3 ten 5 e kadar" → "3'ten 5'e kadar"
      .replace(/(\d)\s+(ten|tan|den|dan|te|ta|de|da|ye|ya)(?=$|\s)/g, "$1'$2")
      .replace(/(\d)\s+(e|a)(?=\s+kadar)/g, "$1'$2");
  }
  // Süre: "2 saat", "1,5 saatlik", "yarım saat", "45 dakika", "iki saat sürecek", "for 2 hours"
  function takeDuration(s) {
    const m = en()
      ? s.match(/(?:^|\s)(?:for\s+)?(\d+(?:[.,]\d+)?|an?|one|two|three|half an?)\s*(hours?|hrs?|minutes?|mins?)(?=$|\s)/)
      : s.match(new RegExp(`${B}(\\d+(?:[.,]\\d+)?|yarım|bir|iki|üç|dört|beş)( buçuk)?\\s*(saat|dakika|dk)${WCH}(?:\\s+(?:sürecek|sürer|sürüyor|boyunca))?${E}`));
    if (!m) return null;
    const W = { a: 1, an: 1, one: 1, two: 2, three: 3, "half a": 0.5, "half an": 0.5, yarım: 0.5, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5 };
    let n = W[m[1]] ?? +String(m[1]).replace(",", ".");
    const unit = en() ? m[2] : m[3];
    if (!en() && m[2]) n += 0.5;
    const min = /^(saat|hour|hr)/.test(unit) ? Math.round(n * 60) : Math.round(n);
    if (!min || min > 24 * 60) return null;
    return { min, rest: (s.slice(0, m.index) + " " + s.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim() };
  }
  const addMin = (hhmm, min) => { const [h, mi] = hhmm.split(":").map(Number); const t = Math.min(h * 60 + mi + min, 23 * 60 + 59); return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };

  function takeTime(s) {
    const r = takeTimeCore(s);
    if (!r.time) return r;
    let rest = r.rest.replace(/(?:^|\s)(itibaren|from then|starting)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    if (!r.end) {
      const d = takeDuration(rest);
      if (d) return { time: r.time, end: addMin(r.time, d.min), rest: d.rest };
    }
    return { ...r, rest };
  }

  function takeTimeCore(s) {
    let part = null, rest = en() ? s : digitsForTimes(s);
    const partRules = en()
      ? [[/(?:^|\s)(?:in the )?morning(?=$|\s)/, "am"], [/(?:^|\s)(?:in the )?(?:afternoon|evening)(?=$|\s)|(?:^|\s)tonight(?=$|\s)/, "pm"], [/(?:^|\s)at noon(?=$|\s)/, "noon12"]]
      : [[new RegExp(`${B}(sabah${WCH})${E}`), "am"], [new RegExp(`${B}(öğleden sonra|akşam${WCH}|gece${WCH})${E}`), "pm"], [new RegExp(`${B}(öğle(?!\\s*yeme)${WCH}|öğlen${WCH})${E}`), "noon"]];
    for (const [re, p] of partRules) {
      const m = rest.match(re);
      if (m) { part = p; rest = (rest.slice(0, m.index) + " " + rest.slice(m.index + m[0].length)).trim(); break; }
    }
    const fmt = (h, mi) => `${pad(h)}:${pad(mi)}`;
    const cut = (m) => (rest.slice(0, m.index) + " " + rest.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim();
    const range = (h1r, m1, half1, h2r, m2, half2, p1, p2, m) => {
      const mi1 = m1 ? +m1 : half1 ? 30 : 0, mi2 = m2 ? +m2 : half2 ? 30 : 0;
      const h1 = hourFix(+h1r, p1, !!m1 || !!half1);
      let h2 = hourFix(+h2r, p2, !!m2 || !!half2);
      if (h2 * 60 + mi2 <= h1 * 60 + mi1 && h2 + 12 <= 23) h2 += 12;
      if (h1 > 23 || h2 > 23 || mi1 > 59 || mi2 > 59) return null;
      return { time: fmt(h1, mi1), end: fmt(h2, mi2), rest: cut(m) };
    };
    let m;
    if (en()) {
      m = rest.match(/(?:^|\s)(?:from |between )?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|until|till|and|-)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?=$|\s)/);
      if (m) {
        const p2 = m[6] || m[3] || part;
        const r = range(m[1], m[2], false, m[4], m[5], false, m[3] || p2, p2, m);
        if (r) return r;
      }
      m = rest.match(/(?:^|\s)at (\d{1,2})(?::(\d{2}))?\s*(am|pm|o'?clock)?(?=$|\s)/) || rest.match(/(?:^|\s)(\d{1,2}):(\d{2})\s*(am|pm)?(?=$|\s)/) || rest.match(/(?:^|\s)(\d{1,2})\s*(am|pm)(?=$|\s)/);
      if (m) {
        const hasMin = m[2] !== undefined && /^\d+$/.test(m[2]);
        const p = /am|pm/.test(m[3] || "") ? m[3] : /am|pm/.test(m[2] || "") ? m[2] : part;
        const h = hourFix(+m[1], p, hasMin);
        if (h <= 23) return { time: fmt(h, hasMin ? +m[2] : 0), end: "", rest: cut(m) };
      }
      if (part === "noon12") return { time: "12:00", end: "", rest };
      return { time: "", end: "", rest: s };
    }
    // Aralık: "3'ten 5'e kadar", "3 buçuktan 5'e", "15:00-16:00", "saat 3 ile saat 5 arası", "14.00 ile 15.30 arasında"
    const AT = "(?:saat\\s*)?(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*(buçu[kğ]))?";
    m = rest.match(new RegExp(`(?:^|\\s)${AT}'?(?:den|dan|ten|tan)\\s+${AT}(?:'?(?:e|a|ye|ya))?(?:\\s+kadar)?(?=$|\\s)`))
      || rest.match(new RegExp(`(?:^|\\s)${AT}\\s*(?:-|–|ile|ve)\\s*${AT}(?:'?(?:e|a|ye|ya))?(?:\\s+(?:arr?as[ıi]\\S*|kadar))?(?=$|\\s)`));
    if (m) {
      const r = range(m[1], m[2], m[3], m[4], m[5], m[6], part, part, m);
      if (r) return r;
    }
    // "saat 3", "saat 15:30", "3 buçukta", "15.30'da", "3'te"
    m = rest.match(/(?:^|\s)saat\s*(\d{1,2})(?:[:.](\d{2}))?('?\S*)?(\s+buçu\S*)?(?=$|\s)/)
      || rest.match(/(?:^|\s)(\d{1,2})[:.](\d{2})('?\S*)?()(?=$|\s)/)
      || rest.match(/(?:^|\s)(\d{1,2})()(\s+buçu\S*)()(?=$|\s)/)
      || rest.match(/(?:^|\s)(\d{1,2})()('(?:te|ta|de|da|e|a|ye|ya)|'?(?:te|ta|de|da))()(?=$|\s)/);
    if (m) {
      const half = /buçu/.test((m[3] || "") + (m[4] || ""));
      const mi = m[2] ? +m[2] : half ? 30 : 0;
      const h = hourFix(+m[1], part, !!m[2] || half);
      if (h <= 23 && mi <= 59) return { time: fmt(h, mi), end: "", rest: cut(m) };
    }
    if (part === "noon") return { time: "12:00", end: "", rest };
    return { time: "", end: "", rest: s };
  }

  // ---------- söylemek için ----------
  function whenText(d) {
    const diff = Math.round((d - today0()) / 864e5);
    if (diff === 0) return T("ai.w.today");
    if (diff === 1) return T("ai.w.tomorrow");
    if (diff === -1) return T("ai.w.yesterday");
    const loc = en() ? "en-GB" : "tr-TR";
    const opts = { weekday: "long", day: "numeric", month: "long" };
    if (d.getFullYear() !== today0().getFullYear()) opts.year = "numeric";
    return (en() ? "on " : "") + d.toLocaleDateString(loc, opts);
  }
  const listName = (k) => T(k === "todo" ? "ai.todo" : "ai.shop");
  const evText = (e) => (e.time ? `${e.time}${e.end ? "–" + e.end : ""} ${N(e.title)}` : N(e.title));

  // ---------- etiket tahmini ----------
  const TAG_HINTS = [
    ["bday", /dogum gun|birthday|bday/],
    ["appt", /randevu|doktor|psikolog|terapi|dis hekim|disci|kuafor|berber|muayene|tahlil|appointment|dentist|doctor|therapy|hairdresser/],
    ["sport", /spor|antrenman|pilates|yoga|gym|fitness|kosu|yuruyus|yuzme|workout|run|swim/],
    ["lesson", /ders|kurs|egitim|seminer|class|lesson|course/],
    ["work", /toplanti|is gorusme|mesai|sunum|meeting|work|interview|mulakat/],
    ["tasks", /gorev|odeme|fatura|task|pay/],
    ["special", /dugun|nisan|kutlama|parti|konser|tiyatro|sinema|davet|wedding|party|concert|celebration/],
  ];
  function guessTag(text) {
    const f = fold(text);
    const hit = TAG_HINTS.find(([, re]) => re.test(f));
    if (!hit || !G.AureaCal) return null;
    return G.AureaCal.tags().find((tg) => tg.key === hit[0]) || null;
  }

  // ---------- başlık temizliği ----------
  const CMD_TR = ["takvimime", "takvimine", "takvime", "takvimde", "takvim", "ekler misin", "ekleyebilir misin", "ekleyiver", "ekle", "kaydeder misin", "kaydet", "yazar mısın", "yaz", "not et",
    "oluştur", "ayarla", "hatırlat", "lütfen", "bana", "benim", "için", "olarak", "olacak", "var", "etkinlik", "etkinliği", "kayıt", "saat",
    "tarihinde", "tarihine", "her yıl", "her sene", "tekrarla", "tekrarlansın", "aurea", "bir"];
  const CMD_EN = ["to my calendar", "to the calendar", "on my calendar", "in my calendar", "calendar", "please", "could you", "can you", "add", "create", "schedule", "put", "set up",
    "remind me to", "remind me", "i have", "there is", "event", "an", "a", "on", "at", "for", "every year", "yearly", "aurea"];
  function cleanTitle(s) {
    let x = " " + s + " ";
    const list = (en() ? CMD_EN : CMD_TR).slice().sort((a, b) => b.length - a.length);
    for (const w of list) x = x.replace(new RegExp(`(\\s)${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\s)`, "g"), "$1");
    x = x.replace(/\s'\S*/g, " ").replace(/[,.!?;:]+/g, " ").replace(/\s+/g, " ").trim();
    return cap(x);
  }

  // ---------- alışkanlıklar ----------
  function habitAliases(f) {
    const hour = now().getHours();
    const amPm = /sabah|morning/.test(f) ? "am" : /aksam|gece|evening|night/.test(f) ? "pm" : hour < 15 ? "am" : "pm";
    const out = [];
    if (/diyet|diet/.test(f)) out.push("diet");
    if (/sekersiz|seker yemedim|seker yok|seker yemed|tatli yemedim|no sugar/.test(f)) out.push("no sugar");
    if (/spor|antrenman|egzersiz|workout|exercise/.test(f)) out.push("workout");
    if (/10 ?bin adim|on bin adim|10 ?000 adim|10k|10 ?bin|ten thousand steps|10000 steps/.test(f)) out.push("10k step");
    if (/berberin/.test(f)) out.push("berberine");
    if (/jinopol|ginopol|gynopol/.test(f)) out.push("gynopol");
    if (/omega/.test(f)) out.push("omega 3");
    if (/d vitamin|vitamin d/.test(f)) out.push("vitamin d");
    if (/c vitamin|vitamin c/.test(f)) out.push("vitamin c");
    if (/cilt|skincare|skin care/.test(f)) out.push(amPm + " skincare");
    if (/dis(lerimi|leri|imi|i)? (fircala|fircaladim)|fircaladim|brush|dislerimi/.test(f)) out.push(amPm + " brush");
    if (/nane|spearmint/.test(f)) out.push("@spearmint");
    return out;
  }
  function findHabit(text, habits) {
    const f = fold(text);
    for (const a of habitAliases(f)) {
      const h = a === "@spearmint"
        ? habits.find((x) => /nane|spearmint/.test(fold(x.name)))
        : habits.find((x) => fold(x.name).startsWith(a));
      if (h) return h;
    }
    return best(text, habits, (x) => x.name);
  }

  // ---------- kilo ----------
  function weightsSummary() {
    const W = G.AureaWellness;
    const all = W.weights();
    return { all, last: all[all.length - 1], target: W.target };
  }
  function leftText(kg, target) {
    const g = Math.round((kg - target) * 100) / 100;
    if (g <= 0) return T("ai.r.goalReached");
    return T("ai.r.left", { left: num(g) });
  }

  // ---------- sayfalar ----------
  const PAGES = [
    ["home", /ana sayfa|anasayfa|home/], ["wellness", /wellness|saglik sayfa/], ["kitchen", /mutfak|kitchen/], ["recipes", /tarif|recipe/], ["foodlog", /yemek takib|food log|diyet listem|diyetisyen|haftalik secenek/], ["foodlog", /diyet arsiv|diet archive/], ["diet", /saglikli beslenme|beslenme|healthy eating|nutrition|tabak fikir|plate idea/], ["foodlog", /diyet|diet/], ["workout", /spor sayfa|spor bolum|antrenman sayfa|workout/],
    ["recipes", /meal ?prep|yemek planla|meal plan/], ["habits", /aliskanlik|habit/], ["weight", /kilo sayfa|kilo bolum|kilo takib|weight/], ["water", /su sayfa|su bolum|water/],
    ["finance", /giderler|harcamalar|gider sayfa|birikim sayfa|butce|expenses|finance|budget/], ["wishlist", /wish ?list|istek listesi|dilek listesi|alisveris listesi/],
    ["fashion", /moda|gardirop|kombinler|dolabim|wardrobe|fashion|outfits/], ["books", /kitaplik|kitaplar|library|my books/],
    ["notes", /notlar|notlarim|not defter|notes|notebook/], ["settings", /ayarlar|yedekle|yedek|geri yukle|settings|backup/],
    ["ideas", /eklenebilecek|ideas/],
  ];

  // ---------- bekleyen soru (onay / eksik bilgi) ----------
  let pending = null;
  // Sohbetin konusu olan liste: bir listeye ekleyince/okuyunca, başka bir komuta geçene kadar
  // söylenenler o listeye gider ("yumurta", "bir de peynir", "sütü sil", "ekmeği aldım", "ne var")
  let listCtx = null;
  const CTX_MS = 10 * 60 * 1000;
  const useList = (list) => { listCtx = { list, at: Date.now() }; };
  const YES = /^(evet|evet sil|sil|tamam|olur|onaylıyorum|kesinlikle|yes|yeah|yep|sure|ok|okay|delete it|do it)\b/;
  const NO = /^(hayır|hayir|vazgeç|vazgec|iptal|boşver|bosver|silme|no|nope|cancel|never ?mind)\b/;

  // ---------- ana çözücü ----------
  function handle(text) {
    const s = prep(text).replace(/[.!?]+$/, "").trim();
    const f = fold(s);
    if (!s) return { reply: "" };
    const lastList = listCtx && Date.now() - listCtx.at < CTX_MS ? listCtx.list : null;
    listCtx = null; // bu komut listeyle ilgili değilse konu kapanır

    // Önce bekleyen soru
    if (pending) {
      const p = pending; pending = null;
      if (p.kind === "measure") return measureStep(p, s);
      if (p.kind === "recipeNew") return recipeStep(p, s);
      if (p.kind === "optNew") return optStep(p, s);
      if (p.kind === "calNew") return calStep(p, s);
      if (p.kind === "confirmOptClear") {
        if (YES.test(lower(s))) { const n = G.AureaDiet.clearOptions(); return { reply: T("ai.r.oCleared", { n }) }; }
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
      }
      if (p.kind === "confirmClear") {
        if (YES.test(lower(s))) {
          const L = G.AureaLists[p.list];
          const items = L.items().filter((i) => !i.fromCalendar);
          items.forEach((i) => L.remove(i.id));
          return { reply: T("ai.r.clearedAll", { list: listName(p.list), n: items.length }) };
        }
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
      }
      if (p.kind === "confirmRecipeDel") {
        if (YES.test(lower(s))) { G.AureaRecipes.remove(p.id); return { reply: T("ai.r.rDeleted", { name: N(p.name) }) }; }
        if (NO.test(lower(s)) || /^(bırak|kalsın|silme|vazgeç|vazgeçtim|iptal)/.test(lower(s))) return { reply: T("ai.r.rKept", { name: N(p.name) }) };
        pending = p; return { reply: T("ai.r.rDelAgain") };
      }
      if (p.kind === "pickRecipeDel" && !/(tarif|recipe|(?:^|\s)\S*sil\S*)/.test(s)) {
        if (NO.test(lower(s)) || /^(vazgeç|vazgeçtim|iptal|hiçbiri)/.test(lower(s))) return { reply: T("ai.r.cancelled") };
        const cands = G.AureaRecipes.list().filter((x) => p.ids.includes(x.id));
        const pick = findRecipe(s, false, cands);
        if (pick && !pick.many) { pending = { kind: "confirmRecipeDel", id: pick.id, name: pick.name }; return { reply: T("ai.r.rDelAsk", { name: N(pick.name) }) }; }
        pending = p; return { reply: T("ai.r.rDelWhich", { items: joinList(cands.map((x) => N(x.name))) }) };
      }
      if (p.kind === "pickRecipe") {
        const cands = G.AureaRecipes.list().filter((x) => p.ids.includes(x.id));
        const ordM = /(ilk|birinci|first)/.test(s) ? 0 : /(ikinci|second)/.test(s) ? 1 : /(üçüncü|third)/.test(s) ? 2 : /(dördüncü|fourth)/.test(s) ? 3 : /(son|last)/.test(s) ? cands.length - 1 : -1;
        let pick = ordM >= 0 ? cands[ordM] : findRecipe(s, false, cands);
        if (pick && pick.many) pick = null;
        if (pick) {
          G.AureaRecipes.open(pick.id);
          recipeCtx = { id: pick.id, step: -1, at: Date.now() };
          return { reply: T("ai.r.rOpened", { name: N(pick.name) }) };
        }
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
      }
      if (p.kind === "confirmMealClear") {
        if (YES.test(lower(s))) {
          G.AureaDiet.clear(dateKey(p.date), p.meal);
          return { reply: cap(T("ai.r.mealCleared", { when: whenText(p.date), meal: T(p.meal ? "ai.mo." + p.meal : "ai.mo.all") })) };
        }
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
      }
      if (p.kind === "confirmDayClear") {
        if (YES.test(lower(s)) || /^(hepsini|hepsi|tümünü|evet hepsini)/.test(lower(s))) {
          p.ids.forEach((id) => G.AureaCal.removeEvent(id));
          return { reply: cap(T("ai.r.dayCleared", { when: whenText(p.date) })) };
        }
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
      }
      if (p.kind === "pickEvDel") {
        const t = lower(s);
        if (NO.test(t) || /^(iptal|vazgeç|vazgeçtim|hiçbiri|cancel|none)/.test(t)) return { reply: T("ai.r.cancelled") };
        const evs = G.AureaCal.eventsBetween(p.key, p.key).filter((e) => p.ids.includes(e.id));
        if (/^(hepsini|hepsi|tümünü|hepsini sil|all|all of them)$/.test(t)) {
          evs.forEach((e) => G.AureaCal.removeEvent(e.id));
          return { reply: cap(T("ai.r.dayCleared", { when: whenText(p.date) })) };
        }
        const q = t.replace(/(?:^|\s)(sil|silebilirsin|onu|olanı|olan|etkinliği|etkinlik|randevusu|randevu|delete|the|one)(?=$|\s)/g, " ").replace(/'\S*/g, " ").trim();
        const ev = best(q, evs, (e) => e.title);
        if (ev) { G.AureaCal.removeEvent(ev.id); return { reply: T("ai.r.evDeleted", { title: N(ev.title) }) }; }
        pending = p;
        return { reply: T("ai.r.evWhichAgain", { items: joinList(evs.map(evText)) }) };
      }
      if (p.kind === "confirmDel") {
        if (YES.test(lower(s))) { G.AureaCal.removeEvent(p.id); return { reply: T("ai.r.deleted") }; }
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
      }
      if (p.kind === "askDate") {
        const d = takeDate(s); const tm = takeTime(d.rest);
        if (d.date || tm.time) return addEvent({ ...p.ev, date: d.date || today0(), time: p.ev.time || tm.time, end: p.ev.end || tm.end });
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
      }
      if (p.kind === "askTitle") {
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
        return addEvent({ ...p.ev, title: cap(s) });
      }
      if (p.kind === "waterAsk") {
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
        const ml = waterAmount(lower(s));
        if (ml == null) return { reply: T("ai.r.wHow") };
        return waterIntent("su içtim " + ml + " ml");
      }
      if (p.kind === "askMeal") {
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
        return saveMeal(p.date, p.meal, cap(s));
      }
      if (p.kind === "askItems") {
        if (NO.test(lower(s))) return { reply: T("ai.r.cancelled") };
        return addItems(p.list, s);
      }
      // anlaşılmadıysa normal komut gibi devam et
    }

    // Açık tarif hakkında soru: "patates var mı", "kaç tane havuç", "fırın kaç derece / hangi ayarda"
    if (G.AureaRecipes && G.AureaRecipes.get) { const r = recipeQA(s); if (r) return r; }
    // Açık tarifte malzeme işaretleme: "soğanları ekledim", "salçayı ve kıymayı koydum" → işaretlenir, üstü çizilir
    if (G.AureaRecipes && G.AureaRecipes.checkIng && G.AureaRecipes.current()) { const r = ingCheckIntent(s); if (r) return r; }
    // Giderler: "markete 25 euro harcadım", "kenara 100 euro attım", "bu ay ne kadar harcadım", "ne kadar biriktirdim"
    if (G.AureaFinance) { const r = financeIntent(s); if (r) return r; }
    // Wishlist ve kitaplık: "wishlist'imde ne var", "Simyacı kitabını aç"
    if (G.AureaWishlist && /(wish ?list|istek listesi)/.test(s) && /(ne var|neler var|toplam|kaç|ne kadar|what|how much|total)/.test(s)) {
      const l = G.AureaWishlist.list().filter((x) => !x.bought);
      if (!l.length) return { reply: T("ai.r.wlEmpty") };
      const tt = G.AureaWishlist.total();
      const sum = Object.entries(tt).map(([c, v]) => (c === "TRY" || c === "EUR" ? `${v.toLocaleString(en() ? "en-GB" : "tr-TR", { maximumFractionDigits: 2 })} ${c === "EUR" ? "euro" : "lira"}` : AureaKit.money(v, c))).join(" + ") || "–";
      return { reply: T("ai.r.wlTotal", { n: l.length, sum }) + " " + joinList(l.slice(0, 10).map((x) => N(x.name))) + "." };
    }
    if (G.AureaBooks && /(kitab\S*|book)/.test(s) && /(aç|oku|open|read|devam)/.test(s) && !/(kitaplığ|kitaplık|library)/.test(s)) {
      const q = s.replace(/(?:^|\s)(kitab\S*|book|aç\S*|oku\S*|open|read|the|devam et|devam|edelim|lütfen|please|bana|şu)(?=$|\s)/g, " ").trim();
      const books = G.AureaBooks.list();
      const hit = q ? best(q, books, (b) => b.title + " " + (b.author || "")) || books.find((b) => fold(b.title).includes(fold(q))) : null;
      if (!hit) return { reply: T("ai.r.bkNone") };
      G.location.hash = "books";
      setTimeout(() => G.AureaBooks.open(hit.id), 300);
      return { reply: T("ai.r.bkOpen", { title: N(hit.title) }) };
    }
    // Su takibi: "bir bardak su içtim", "500 ml su içtim", "bugün ne kadar su içtim", "su hedefimi 2,5 litre yap"
    if (G.AureaWater) { const r = waterIntent(s); if (r) return r; }
    // Tarifi düzenleme: (tarif açıkken) "değişiklik yap", "düzenle" · "mantı tarifini düzenle"
    if (G.AureaRecipes && G.AureaRecipes.editOpen && /(değişiklik yap|değişiklik yapalım|değişiklik yapmak|değiştirmek istiyorum|düzenle|düzenleme yap|düzenleyelim|güncelle|edit|make changes|change (the|this) recipe)/.test(s)
      && (G.AureaRecipes.current() || /(tarif|recipe)/.test(s))) { const r = recipeEditStart(s); if (r) return r; }
    // Favori: "pizza poğaça tarifini beğen / favorilere ekle / sevdim / bayıldım" · "favorilerden çıkar"
    if (G.AureaRecipes && G.AureaRecipes.setFav) { const r = favIntent(s); if (r) return r; }
    // Aylık vücut ölçüleri: "aylık vücut ölçülerini gireceğiz" → tarih, sonra her ölçü tek tek sorulur
    if (G.AureaWellness && G.AureaWellness.setMeasure &&
      (/(vücut ölçü|ölçülerimi|ölçüleri|ölçülerini|ölçü|ölçüm|body measurement|measurements)/.test(s) &&
        /(gir|kaydet|ekle|başla|yapalım|alalım|alacağ|yapacağ|yaz|enter|log|record|start|let's|take|add)/.test(s)
      || /^(aylık )?(vücut )?ölçüler(im)?$|^(monthly )?(body )?measurements$/.test(s))) {
      G.location.hash = "weight";
      pending = { kind: "measure", step: -1 };
      return { reply: T("ai.r.mStart") };
    }

    // Köpekler: "Blacky'yi sev", "Efe'yi okşa", "hepsini sev"
    if (G.AureaPets && /(sev|okşa|okşar|öp|kucakla|sarıl|mama ver|love|pet|cuddle|hug|kiss)/.test(s)) {
      const PET_RE = [["Blacky", /(blacky|blacki|blaki|bleki|blekki|blakı|blak|black)/], ["Efe", /(?:^|\s)efe\S*/], ["Cesur", /(?:^|\s)cesur\S*/], ["Luna", /(?:^|\s)luna\S*/]];
      let who = PET_RE.filter(([, re]) => re.test(s)).map(([n]) => n);
      // "birinci köpeği sev", "birinci ve üçüncü köpeği sev", "2. köpeği sev", "sonuncuyu sev"
      if (!who.length) {
        const names = G.AureaPets.names();
        const ORD = [[/(?:^|\s)(ilk|birinci\S*|1\.|first)(?=$|\s|,)/, 0], [/(?:^|\s)(ikinci\S*|2\.|second)(?=$|\s|,)/, 1], [/(?:^|\s)(üçüncü\S*|3\.|third)(?=$|\s|,)/, 2],
          [/(?:^|\s)(dördüncü\S*|4\.|fourth)(?=$|\s|,)/, 3], [/(?:^|\s)(beşinci\S*|5\.|fifth)(?=$|\s|,)/, 4], [/(?:^|\s)(son|sonuncu\S*|last)(?=$|\s|,)/, names.length - 1]];
        who = ORD.filter(([re]) => re.test(s)).map(([, i]) => names[i]).filter(Boolean);
        // "bir ve üç numaralı köpeği sev", "1 ve 3. köpek"
        if (!who.length && /(köpe|kuçu|dog|numara)/.test(s)) {
          const NUMS = { bir: 0, iki: 1, "üç": 2, "dört": 3, "beş": 4, "1": 0, "2": 1, "3": 2, "4": 3, "5": 4 };
          who = [...s.matchAll(/(?:^|\s)(bir|iki|üç|dört|beş|[1-5])\.?(?=$|\s|,)/g)].map((m) => names[NUMS[m[1]]]).filter(Boolean);
        }
        who = [...new Set(who)];
      }
      if (!who.length && /(hepsini|hepsi|köpekleri|köpeklerimi|kuçu|all of them|the dogs|my dogs|everyone)/.test(s)) who = G.AureaPets.names();
      if (who.length) {
        who.forEach((n, i) => setTimeout(() => G.AureaPets.love(n), i * 350));
        // ünlü uyumu: "Luna da", "Efe de"
        const lastV = (who[who.length - 1].toLocaleLowerCase("tr").replace(/y$/, "i").match(/[aeıioöuü](?=[^aeıioöuü]*$)/) || ["e"])[0];
        const opts = T(who.length > 1 ? "ai.r.petsLoved" : "ai.r.petLoved", { name: joinList(who), da: /[aıou]/.test(lastV) ? "da" : "de" }).split("|");
        return { reply: opts[Math.floor(Math.random() * opts.length)] };
      }
    }

    // Aylık kilo özeti: "aylık kilo özetini söyler misin", "geçen ayın kilo özeti"
    if (/(özet|summary|recap|overview)/.test(s) && /(kilo|weight|tartı)/.test(s)) return weightSummary(s);

    // Dil değiştirme: "İngilizce konuş", "speak Turkish"
    const toEn = /(ingilizce|i̇ngilizce|inglizce|english|ingilis)/.test(s) && /(konuş|konus|geç|gec|devam|dinle|anla|speak|talk|switch|change|use|let's)/.test(s);
    const toTr = /(türkçe|turkce|turkish|türkiş)/.test(s) && /(konuş|konus|geç|gec|devam|dinle|anla|speak|talk|switch|change|use|let's)/.test(s);
    if (toEn || toTr) {
      const l = toEn && !toTr ? "en" : "tr";
      return { reply: G.I18N.tl(l, "ai.r.langSet"), lang: l };
    }

    // Selamlaşma, yardım, saat
    if (/^(merhaba|selam|selamlar|günaydın|iyi akşamlar|iyi geceler|hey|hello|hi|good morning|good evening)\b/.test(s) && f.split(" ").length <= 3) return { reply: T("ai.r.hello") };
    const THANKS = /(?:^|\s)(çok |cok )?(teşekkürler|teşekkür ederim|teşekkür ediyorum|teşekkür|tesekkurler|tesekkur ederim|sağ ol(?:un)?|sag ol(?:un)?|sağol(?:un)?|eyvallah|mersi|thank you(?: so much| very much)?|thanks(?: a lot)?|cheers)(?=$|\s|[,.!])/g;
    if (THANKS.test(s)) {
      const restCmd = s.replace(THANKS, " ").replace(/^[\s,.!]+|[\s,.!]+$/g, "").replace(/(?:^|\s)(aurea|çok|cok|ve|and|so much)(?=$|\s)/g, " ").trim();
      if (restCmd.split(" ").filter(Boolean).length < 2) return { reply: T("ai.r.thanks"), end: true };
      return handle(restCmd);
    }
    if (/(nasılsın|naber|ne haber|how are you)/.test(s)) return { reply: T("ai.r.howAreYou") };
    if (/(neler yapabilirsin|ne yapabilirsin|ne işe yarıyorsun|yardım|komutlar|what can you do|help)/.test(s)) return { reply: T("ai.r.help") };
    if (/(saat kaç|saati söyle|what time is it|what's the time)/.test(s)) {
      return { reply: T("ai.r.time", { time: now().toLocaleTimeString(en() ? "en-GB" : "tr-TR", { hour: "2-digit", minute: "2-digit" }) }) };
    }
    if (/(bugün (ayın )?kaçı|bugün günlerden ne|bugün hangi gün|tarih ne|what day is it|what's the date|what is the date|today's date)/.test(s)) {
      return { reply: T("ai.r.date", { date: now().toLocaleDateString(en() ? "en-GB" : "tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) }) };
    }

    // Tarif silme: "kuskus çorbası tarifini sil" → emin misin? diye sorar
    if (G.AureaRecipes && G.AureaRecipes.remove && /(tarif|recipe)/.test(s) && /(?:^|\s)\S*(sil|kaldır|delete|remove)\S*(?=$|\s)/.test(s) && !/(yapılış|malzeme|notlar|notu|adım|etiket|ingredient|step|note|tag)/.test(s)) return recipeDel(s);
    // Yeni tarif: "yeni bir tarif ekle" → ad, süre, porsiyon, malzemeler, yapılış, notlar sırayla sorulur
    if (G.AureaRecipes && G.AureaRecipes.add && /(yeni (bir )?tarif|tarif ekle|tarif ekleyelim|tarif oluştur|tarif yaz|tarif gir|add (a )?(new )?recipe|new recipe|create (a )?recipe)/.test(s)) return recipeStart(s);

    // Tarifler: "mercimek çorbası tarifini aç", "malzemeleri oku", "yapılışını oku", "kaç porsiyon", "ne kadar sürer"
    if (G.AureaRecipes && G.AureaRecipes.showTag) { const r = tagIntent(s); if (r) return r; }
    if (G.AureaRecipes) { const r = ingFilterIntent(s); if (r) return r; }
    if (G.AureaRecipes) { const r = recipeIntent(s); if (r) return r; }

    // Sayfa açma
    if (/(\saç|açar mısın|aç$|göster|git|götür|open|show|go to)/.test(s) && !/(ekle|add|ne var|neler var|what's on)/.test(s)) {
      const p = PAGES.find(([, re]) => re.test(f));
      if (p) { G.location.hash = p[0]; return { reply: T("ai.r.opened", { page: T(p[0] === "home" ? "nav.home" : "nav." + p[0]) }) }; }
    }

    // Haftalık seçenekler: "haftalık seçenekleri temizle" / "haftalık seçeneklere ekle"
    if (G.AureaDiet && G.AureaDiet.optNew && /(haftalık seçenek|seçenekler kısm|seçenekleri|seçeneklere|seçenek ekle|yeni seçenek|weekly options?|options)/.test(s)) {
      if (/(temizle|boşalt|boşlat|hepsini sil|(?:^|\s)sil(?:$|\s)|clear|empty|delete|remove all)/.test(s)) {
        const n = G.AureaDiet.optCount();
        if (!n) return { reply: T("ai.r.oEmpty") };
        pending = { kind: "confirmOptClear" };
        return { reply: T("ai.r.oClearConfirm", { n }) };
      }
      // "seçen-ekle-rim" içindeki "ekle" sayılmasın; "neler/söyle" diye soruluyorsa ekleme değil
      if (/(?:^|\s)(ekle\S*|ekleme\S*|yeni|gir|girelim|add|new)(?=$|\s)/.test(s) && !/(menü|menu|neler|nedir|hangi|söyle|oku|listele|what|which|tell|read)/.test(s)) return optStart(s);
      if (/(neler|nedir|ne var|hangi|hangileri|söyle|oku|say|listele|what|which|tell|read|list)/.test(s)) { const m = whichMeal(s); return optionsQuery(s, m.strong ? m.key : null); }
    }

    // Diyet: "bugün kahvaltıda 2 yumurta ve 1 dilim ekmek yedim" → Diyet sayfasında o günün kahvaltısına
    if (G.AureaDiet) {
      const meal = whichMeal(s);
      const eat = /(yedim|yemiştim|yedik|içtim|içmiştim|tükettim|atıştırdım|(?:^|\s)(ate|had|eaten|drank)(?=$|\s))/.test(s);
      const toDiet = /(diyet|diet|beslenme)/.test(s) && /(ekle|yaz|kaydet|not et|add|log|write|save)/.test(s);
      const ask = /(ne yedim|neler yedim|ne yemişim|neler yemişim|ne yemiştim|neler yemiştim|ne var|neler var|ne vardı|neler vardı|neydi|nelerdi|ne yiyeceğim|ne yiyorum|what did i eat|what did i have|what's for|what is for|what was|what am i eating)/.test(s);
      // "bugün akşam yemeğini boşalt", "dünkü kahvaltıyı sil", "bugünkü diyet tablosunu temizle"
      if (/(boşalt|temizle|(?:^|\s)sil(?:\s|$)|silin|silebilir|clear|empty|delete|erase|wipe)/.test(s) && (meal.strong || /(diyet|diet|öğün|meal|yediklerim|tablo)/.test(s))) return askMealClear(s, meal.strong ? meal.key : null);
      if (G.AureaDiet.options && DETAIL_RE.test(s)) { const r = optionDetail(s, meal.key); if (r) return r; }
      // Haftalık seçenekler: "akşam neler yiyebilirim", "balık hakkım kaldı mı"
      if (G.AureaDiet.options && /(yiyebilir|yiyebilece|seçenek|hakkım|hakkı kaldı|kaç (kez|kere|defa) daha|can i (eat|have)|options|how many more)/.test(s)) return optionsQuery(s, meal.key);
      // "akşam yemeğine ekle patates ve balık", "16 aralık kahvaltıya yumurta ekle" → o güne (tarih yoksa bugüne)
      const toMeal = /(kahvaltıya|kahvaltiya|ara öğüne|ara ogune|öğle yemeğine|öğlen yemeğine|öğle öğününe|akşam yemeğine|aksam yemegine|akşam öğününe|(?:to|for|in) (?:my |the )?(?:breakfast|lunch|dinner|supper|snack))/.test(s)
        && /(ekle|yaz|kaydet|not et|koy|add|log|put|write)/.test(s) && !/(alınacak|yapılacak|liste|takvim|randevu|shopping|to.?do|calendar|appointment)/.test(s);
      if (meal.key && /(?:^|\s)(menü\S*|menu\S*)(?=$|\s)/.test(s) && (toMeal || eat || /(ekle|yaz|kaydet|add|log)/.test(s)) && !ask && G.AureaDiet.options) return addMenu(s, meal, !eat);
      if (meal.key && toMeal && !ask) return addMeal(s, meal, true);
      if (meal.key && (eat || (toDiet && meal.strong)) && !ask) return addMeal(s, meal);
      if (ask && (meal.strong || /(diyet|diet|öğün|meal|yedim|yemişim|yemiştim|eat|ate|had)/.test(s))) {
        // "bu sabah ne yedim" → kahvaltı; "bugün ne yedim" → bütün öğünler
        const ateQ = /(yedim|yemişim|yemiştim|eat|ate|had)/.test(s);
        return readMeals(s, meal.strong || (ateQ && meal.key) ? meal.key : null);
      }
    }

    // Kilo
    const kgM = s.match(/(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:kilo|kg|kilogram)/) || s.match(/kilo(?:m|yu|mu)?\s*(?:şu an\s*)?(\d{2,3}(?:[.,]\d{1,2})?)/) || (en() && s.match(/(?:i weigh|my weight is|weight)\s*(\d{2,3}(?:\.\d{1,2})?)/));
    const kgQuestion = /(ne kadar|kaç kilo|kaçım|kaç oldum|how much|how many|what do i weigh|what's my weight)/.test(s);
    if (kgM && !kgQuestion) {
      const kg = +kgM[1].replace(",", ".");
      if (kg >= 30 && kg <= 300) {
        const d = pastDate(takeDate(s).date, s) || today0();
        if (G.AureaWellness.setWeight(dateKey(d), kg)) {
          return { reply: cap(T("ai.r.weightSaved", { when: whenText(d), kg: num(kg), left: leftText(kg, G.AureaWellness.target) })) };
        }
      }
    }
    if (/(ne kadar (kilo )?(verdim|aldım|kaldı)|kaç kilo (verdim|aldım|kaldı)|hedef(e|im)|kaç kiloyum|son kilom|kilom ne|how much (weight )?(have i |did i )?(lost|gained|lose|gain)|how much is left|what do i weigh|my weight|my goal)/.test(s)) {
      return weightQuery(s);
    }

    // Tek başına "eklenebilecekler" → sayfayı aç
    if (/^(eklenebilecek\S*|ideas|my ideas)( sayfası\S*)?$/.test(s)) { G.location.hash = "ideas"; return { reply: T("ai.r.opened", { page: T("nav.ideas") }) }; }
    // Eklenebilecekler
    if (/(eklenebilecek|fikirlere|fikir olarak|ideas)/.test(s) && /(ekle|yaz|not|add|note)/.test(s) || /^(not al|not et|note|take a note)\b/.test(s)) {
      const txt = cleanIdea(s);
      if (!txt) return { reply: T("ai.r.whatToAdd") };
      const sec = G.AureaNotes && G.AureaNotes.addIdea ? G.AureaNotes.addIdea(cap(txt)) : G.AureaIdeas.add(cap(txt));
      return { reply: T("ai.r.ideaAdded", { text: N(cap(txt)), section: N(sec) }) };
    }

    // Listeler
    const listKey = /(alınacak|alinacak|alınan|alinan|alışveriş|alisveris|market listes|shopping|grocer)/.test(s) ? "shop"
      : /(yapılacak|yapilacak|yapılan|yapilan|görev listes|to ?do|to-do)/.test(s) ? "todo" : null;
    if (listKey) {
      if (/(ne var|neler var|oku|söyle|göster|neler|listede|nedir|what's on|what is on|read|show)/.test(s) && !/(ekle|add)/.test(s)) return readList(listKey);
      // Tek başına liste adı ("alınacaklar", "yapılacaklar listesi") → oku
      if (/^(benim |my |the )?(alınacak|alinacak|yapılacak|yapilacak|alışveriş|alisveris|shopping|grocery|to ?do|to-do)\S*( listes\S*| list)?$/.test(s)) return readList(listKey);
      // "alınacakları temizle/sil/boşalt" → listeyi boşalt (onay sorar) · "alınanları temizle" → sadece işaretliler
      if (/(temizle|sil|boşalt|bosalt|sıfırla|çıkar|kaldır|clear|empty|delete|remove|wipe)/.test(s)) {
        const doneOnly = /(alınanlar|alinanlar|alınanı|yapılanlar|yapilanlar|yapılanı|tamamlanan|biten|işaretli|done|completed|bought|checked|finished)/.test(s);
        const leftover = s.replace(/(alınacak|alinacak|alınan|alinan|yapılacak|yapilacak|yapılan|yapilan|alışveriş|alisveris|market|görev|liste|tamamlanan|biten|işaretli)\S*/g, " ")
          .replace(/(?:^|\s)(temizle\S*|sil\S*|boşalt\S*|bosalt\S*|sıfırla\S*|çıkar\S*|kaldır\S*|hepsini|tümünü|tamamen|bütün|tüm|her şeyi|lütfen|benim|clear|empty|delete|remove|wipe|everything|all|the|my|list|shopping|grocery|to ?do|to-do|done|completed|bought|checked|finished|items?|please)(?=$|\s)/g, " ")
          .replace(/\s+/g, " ").trim();
        if (doneOnly && !leftover) return clearDone(listKey);
        if (!leftover) return askClear(listKey);
        return removeItem(listKey, s);
      }
      if (/(aldım|alındı|yaptım|bitti|tamamladım|işaretle|done|bought|got|check off|finished)/.test(s) && !/(ekle|add)/.test(s)) return checkItem(listKey, s);
      return addItems(listKey, s);
    }

    // Konu bir listeyse: liste adı söylenmeden de o listede çalış
    if (lastList) {
      const noDate = !takeDate(s).date && !/(takvim|randevu|etkinlik|calendar|appointment|event)/.test(s);
      if (/^(tamam|tamamdır|ok|okay|başka yok|başka bir şey yok|o kadar|bitti|hepsi bu|bu kadarı yeter|that's all|that's it|nothing else|done)$/.test(s)) return { reply: T("ai.r.ok") };
      const W = (re) => new RegExp(`(?:^|\\s)(?:${re})(?=$|\\s)`).test(s); // tam kelime ("bread" içinde "read" sayılmasın)
      if (noDate && W("ne var|neler var|listede ne var|oku|okur musun|say|neler kaldı|ne kaldı|kalanlar|what's on|what's on it|what is on|read|read it|what's left") && !W("ekle|add")) return readList(lastList);
      if (noDate && W("temizle|boşalt|bosalt|hepsini sil|tümünü sil|clear|clear it|empty") ) return askClear(lastList);
      if (noDate && W("sil\\S*|çıkar\\S*|kaldır\\S*|remove|delete")) {
        const items = G.AureaLists[lastList].items().filter((i) => !i.fromCalendar);
        if (best(itemQuery(s), items)) return removeItem(lastList, s);
      }
      // geçmiş zamanlı fiil: "annemi aradım", "faturayı ödedim", "ekmeği aldım"
      if (/\S(dım|dim|dum|düm|tım|tim|tum|tüm|dık|dik|tık|tik)(?=$|\s)|(?:^|\s)(alındı|yapıldı|bitti|işaretle|done|bought|got|finished|check|called|paid)(?=$|\s)/.test(s)) {
        const r = checkItem(lastList, s, true);
        if (r) return r;
      }
    }

    // Alışkanlık listesi
    if (/(hangi alışkanlık|alışkanlıklar(ım)?da ne|alışkanlıklarım|neleri yapmadım|ne kaldı|alışkanlık(lar)? (durum|ne)|which habits|habits left|my habits)/.test(s)) return habitsLeft(s);

    // Alışkanlık işaretleme
    const habitVerb = /(işaretle|işaretler misin|içtim|yaptım|aldım|kullandım|sürdüm|fırçaladım|yedim|uydum|uyguladım|geçirdim|attım|tamamladım|bitti|tamam|mark|did|done|took|drank|brushed|finished|check|stuck to|followed)/.test(s);
    const UNDO_W = /(?:^|\s)\S*(kaldır|sil|çıkar|iptal et|remove|clear)\S*(?=$|\s)/g;
    const habitNamed = () => habitAliases(f).length > 0 || (G.AureaWellness.habits(dateKey(today0())) || []).some((h) => score(s.replace(UNDO_W, " "), h.name) >= 0.99);
    const habitUndo = /(işareti(ni)? kaldır|işaretini sil|işaretleme|tik\S* kaldır|tiki\S* sil|işaretli olmasın|işaretli değil|işaretsiz yap|geri al|unmark|uncheck|undo|not done)/.test(s)
      // "dieti kaldır", "10k step'i sil": kısa cümlede bir alışkanlık adı geçiyorsa
      || (new RegExp(UNDO_W.source).test(s) && s.split(" ").length <= 5 && !/(takvim|randevu|etkinlik|toplantı|salon|liste|alınacak|yapılacak|tarif|calendar|event|list|recipe)/.test(s) && habitNamed());
    if (habitVerb || habitUndo) {
      const d = takeDate(s);
      const date = pastDate(d.date, s) || today0();
      const habits = G.AureaWellness.habits(dateKey(date)) || [];
      const h = (habitAliases(f).length || /alışkanlık|habit|işaretle|mark/.test(s)) ? findHabit(d.rest, habits) : null;
      if (h) {
        const done = !habitUndo;
        if (h.done === done) return { reply: T(done ? "ai.r.habitAlready" : "ai.r.habitAlreadyOff", { habit: NE(h.name) }) };
        G.AureaWellness.setHabit(dateKey(date), h.id, done);
        const when = Math.round((date - today0()) / 864e5) === 0 ? "" : " (" + whenText(date) + ")";
        return { reply: T(done ? "ai.r.habitDone" : "ai.r.habitUndone", { habit: NE(h.name) }) + (when ? when.replace(/^ /, " ") : "") };
      }
      // "sütü aldım" → alınacaklarda işaretle
      if (/(aldım|bought|got)/.test(s)) {
        const r = checkItem("shop", s, true);
        if (r) return r;
      }
      if (/(yaptım|bitti|tamamladım|did|finished|done)/.test(s)) {
        const r = checkItem("todo", s, true);
        if (r) return r;
      }
    }

    // "faturayı ödedim ve annemi aradım", "domatesleri aldım" → listelerde varsa işaretle
    if (/\S(dım|dim|dum|düm|tım|tim|tum|tüm|dık|dik|tık|tik)(?=$|\s)|(?:^|\s)(bought|got|did|done|finished|called|paid)(?=$|\s)/.test(s) && !/(yedim|içtim|kiloydum|ekle|add)/.test(s)) {
      const order = /(aldım|aldık|bought|got)/.test(s) ? ["shop", "todo"] : ["todo", "shop"];
      for (const L of order) { const r = checkItem(L, s, true); if (r) return r; }
    }

    // Takvim: "10 aralığı boşalt", "yarınki her şeyi sil" → o günü temizle (onay sorar)
    if (G.AureaCal && /(boşalt|bosalt|boşlat|temizle|hepsini sil|tümünü sil|her şeyi sil|herşeyi sil|bütün etkinlikleri sil|tüm etkinlikleri sil|etkinlikleri sil|günü sil|clear|empty)/.test(s) && takeDate(s).date && !/(liste|alınacak|yapılacak|diyet|öğün|kahvaltı|yemeğ|list)/.test(s)) {
      return clearDay(s);
    }
    // Takvim: silme
    if (/(sil|iptal et|kaldır|delete|cancel|remove)/.test(s) && (/(takvim|randevu|etkinlik|toplantı|calendar|appointment|event|meeting|bugün|yarın|today|tomorrow|ki |kini|kını|ı sil|i sil|u sil|ü sil)/.test(s) || takeDate(s).date)) {
      return removeEvent(s);
    }

    // Takvim: okuma
    if (/(ne var|neler var|programım|programımda|planım|ajandam|ne yapacağım|neler yapacağım|takvimde ne|takvimimde ne|what's on|what is on|what do i have|my schedule|my plans|anything on)/.test(s) && !/(ekle|add)/.test(s)) {
      return readCalendar(s);
    }

    // Takvim adım adım: "8 aralık için ekleme yap", "takvime ekleme yapalım" → ad, etiket, başlangıç, bitiş sorulur
    if (G.AureaCal && G.AureaCal.updateEvent && /(ekleme yap|ekleme yapalım|ekleme yapacağım|ekleme yapmak|bir şey ekle|bir şey ekleyeceğim|bir şey ekleyelim|yeni etkinlik|yeni kayıt|etkinlik ekle|kayıt ekle|add (an )?event|new event)/.test(s)
      && (/(takvim|calendar)/.test(s) || takeDate(s).date)) return calStart(s);
    // "takvime ekle: isim psikolog, etiket randevular, 6 aralık 9-10"
    if (G.AureaCal && G.AureaCal.updateEvent && /(takvim|etkinlik|calendar|event)/.test(s) && /(ekle|add)/.test(s)
      && /(?:^|\s)(isim|ismi|adı|etiket|etiketi|başlangıç|bitiş|name|title|tag|start|end)(?:\s*:)?\s/.test(s)) return calStart(s);

    // Takvim: ekleme
    const d = takeDate(s);
    const tm = takeTime(d.rest);
    const calWord = /(takvim|randevu|toplantı|doğum günü|etkinlik|calendar|appointment|meeting|birthday|schedule|event)/.test(s);
    const addWord = /(ekle|kaydet|yaz|oluştur|ayarla|koy|var|olacak|add|create|put|schedule|set up|i have)/.test(s);
    if ((d.date || tm.time || calWord) && (addWord || calWord || (d.date && tm.time))) {
      const title = cleanTitle(tm.rest);
      const ev = { title, time: tm.time, end: tm.end, yearly: /(her yıl|her sene|yıllık|doğum günü|every year|yearly|birthday)/.test(s), tagText: s };
      if (!title) { pending = { kind: "askTitle", ev: { ...ev, date: d.date } }; if (!d.date) pending.ev.date = null; return { reply: T("ai.r.whatToAdd") }; }
      if (!d.date && !tm.time) { pending = { kind: "askDate", ev }; return { reply: T("ai.r.askDate") }; }
      return addEvent({ ...ev, date: d.date || today0() });
    }

    // "... almam lazım" / "... yapmam lazım"
    let m = s.match(/^(.+?)\s+(almam|almalıyım|alınacak|alınması|alalım|almamız) ?(lazım|gerek|gerekiyor|lazim)?$/);
    if (m) return addItems("shop", m[1], true);
    m = s.match(/^(.+?)\s+(yapmam|yapmalıyım|yapmamız|etmem|etmeliyim|aramam|aramalıyım|göndermem|ödemem|ödemeliyim) ?(lazım|gerek|gerekiyor)?$/);
    if (m) return addItems("todo", s.replace(/\s+(lazım|gerek|gerekiyor)$/, ""), true);
    if (en()) {
      m = s.match(/^i need to buy (.+)$/) || s.match(/^buy (.+)$/);
      if (m) return addItems("shop", m[1], true);
      m = s.match(/^(?:i need to|i have to|remind me to) (.+)$/);
      if (m) return addItems("todo", m[1], true);
    }

    // Kısa söyleyişler: "113,3" → kilo · "workout" → alışkanlık · "yarın" → takvim · "kahvaltı 2 yumurta" → diyet
    if (lastList && s.split(" ").length <= 8) {
      const d0 = takeDate(s);
      const onlyNumOrDay = /^[\d.,\s]+$/.test(d0.rest) || (d0.date && !d0.rest);
      if (!onlyNumOrDay) return addItems(lastList, s);
    }
    const short = shortForm(s);
    if (short) return short;

    return { reply: T("ai.r.unknown"), unknown: true };
  }

  // ---------- işlemler ----------
  function splitItems(txt) {
    return txt.split(/\s*(?:,|\sve\s|\sile\s|\sand\s|&|\bthen\b)\s*/).map((x) => x.trim()).filter(Boolean).map(cap);
  }
  function addItems(list, s, raw) {
    let txt = s;
    if (!raw) {
      txt = txt
        .replace(/(alınacaklar|alinacaklar|yapılacaklar|yapilacaklar)\S*( listes\S*)?/g, " ")
        .replace(/(alışveriş|alisveris|market|görev) listes\S*/g, " ")
        .replace(/(?:^|\s)(the |my )?(shopping|grocery|to ?do|to-do)( list)?(?=$|\s)/g, " ")
        .replace(/(?:^|\s)(ekler misin|ekleyebilir misin|ekle|yaz|koy|kaydet|lütfen|şunları|şunu|bunları|bir de|ayrıca|bunu da|şunu da|onu da|da|de|add|please|put|to|on|onto|also|and also|plus)(?=$|\s)/g, " ")
        .replace(/\s+/g, " ").trim();
    }
    // "sütü" → "süt" gibi ekleri kaba olarak temizle (tek kelimeli maddelerde)
    const items = (multi(txt) ? multi(txt).map(cap) : splitItems(txt)).map((x) => (x.split(" ").length === 1 && !en() ? x.replace(/'\S*$/, "") : x));
    if (!items.length) { pending = { kind: "askItems", list }; useList(list); return { reply: T("ai.r.whatToAdd") }; }
    G.AureaLists[list].add(items);
    useList(list);
    return { reply: T("ai.r.listAdded", { list: listName(list), items: joinList(items.map(N)) }) };
  }
  // Kilo, öğün, alışkanlık, ölçü geçmişe aittir: yılı söylenmemiş ve bir haftadan ileri bir tarih
  // ("1 aralık" → takvim için gelecek yıl) geçen yıla çekilir
  function pastDate(d, s) {
    if (!d || /(?:^|\s)\d{4}(?=$|\s|')/.test(s)) return d;
    if ((d - today0()) / 864e5 > 7) { const x = new Date(d); x.setFullYear(x.getFullYear() - 1); return x; }
    return d;
  }

  // ---------- aylık kilo özeti ----------
  function weightSummary(s) {
    let y = today0().getFullYear(), m = today0().getMonth();
    if (/(geçen ay|önceki ay|last month|previous month)/.test(s)) { m--; if (m < 0) { m = 11; y--; } }
    else {
      const mi = (en() ? MONTHS_EN : MONTHS_TR).findIndex((x) => new RegExp(`(?:^|\\s)${x}`).test(s));
      if (mi >= 0) { m = mi; if (m > today0().getMonth()) y--; }
    }
    const monthName = new Date(y, m, 1).toLocaleDateString(en() ? "en-GB" : "tr-TR", { month: "long" });
    const sum = G.AureaWellness.monthSummary(y, m);
    if (!sum) return { reply: T("ai.r.wsNone", { month: monthName }) };
    const kg = (v) => num(v);
    let changeLine;
    if (sum.change == null || sum.change === 0) changeLine = T("ai.r.wsNoChange");
    else changeLine = T(sum.change < 0 ? "ai.r.wsLost" : "ai.r.wsGained", { diff: kg(Math.abs(sum.change)) });
    const goalLine = sum.toGoal === 0 ? T("ai.r.goalReached") : sum.toGoal < 0 ? T("ai.r.left", { left: kg(Math.abs(sum.toGoal)) }) : T("ai.r.wsAbove", { left: kg(sum.toGoal) });
    return { reply: T("ai.r.wsSummary", { month: monthName, start: kg(sum.start), current: kg(sum.current), goal: goalLine, change: changeLine }) };
  }

  // ---------- aylık vücut ölçüleri (adım adım) ----------
  const M_UNIT = { weight: "kg", fat: "%", fatkg: "kg", musclepct: "%", muscle: "kg" }; // diğerleri cm
  const mUnit = (k) => M_UNIT[k] || "cm";
  // Sayıyı yazıyla da anlar: "doksan sekiz buçuk", "yüz on üç virgül üç", "32,5 santim"
  function spokenNumber(s) {
    const t = s.replace(/(?:^|\s)(kg|kilo\S*|kilogram|cm|santim\S*|santimetre\S*|yüzde|percent|%|oranı|oran|olarak|tane|civarı|civarında|yaklaşık|about|around)(?=$|\s)/g, " ").replace(/%/g, " ").replace(/\s+/g, " ").trim();
    let m = t.match(/(\d+(?:[.,]\d+)?)(\s+buçuk)?/);
    if (m) return +m[1].replace(",", ".") + (m[2] ? 0.5 : 0);
    const U = { "sıfır": 0, bir: 1, iki: 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9 };
    const TN = { on: 10, yirmi: 20, otuz: 30, "kırk": 40, elli: 50, "altmış": 60, "yetmiş": 70, seksen: 80, doksan: 90 };
    const intOf = (ws) => {
      let n = 0, any = false;
      for (const w of ws) {
        if (w === "yüz") { n = (n || 1) * 100; any = true; }
        else if (TN[w] !== undefined) { n += TN[w]; any = true; }
        else if (U[w] !== undefined) { n += U[w]; any = true; }
        else return null;
      }
      return any ? n : null;
    };
    const [a, b] = t.split(/\s+(?:virgül|nokta)\s+/);
    const half = /\s*buçuk$/.test(a);
    const whole = intOf(a.replace(/\s*buçuk$/, "").split(" ").filter(Boolean));
    if (whole == null) return null;
    if (b) { const dec = b.split(" ").map((w) => U[w]).filter((x) => x !== undefined).join(""); if (dec) return +(whole + "." + dec); }
    return whole + (half ? 0.5 : 0);
  }
  function measureAsk(step, prefix) {
    const k = G.AureaWellness.measureKeys[step];
    return (prefix ? prefix + " " : "") + T("ai.q." + k);
  }
  function measureFinish(p, end) {
    const when = p.date ? (en() ? whenText(p.date) : cap(whenText(p.date))) : "";
    return { reply: cap(p.saved ? T("ai.r.mDone", { when, n: p.saved }) : T("ai.r.mNone")), end: !!end };
  }
  function measureStep(p, s) {
    const keys = G.AureaWellness.measureKeys;
    const keep = (q) => { pending = p; return { reply: q, hold: true }; };
    // bitir / kapan
    if (/^(kapan|kapat|görüşürüz|teşekkürler|teşekkür ederim|sağ ol|close|bye|goodbye|thanks|thank you)$/.test(s)) return measureFinish(p, true);
    if (/^(bitir|bitti|bitirelim|tamam bu kadar|bu kadar|yeter|dur|iptal|vazgeç|vazgeçtim|stop|finish|done|that's all|cancel|enough)$/.test(s)) return measureFinish(p);
    // bir önceki soruya dön
    if (/^(geri|geri dön|önceki|bir önceki|back|go back|previous)$/.test(s)) {
      p.step = Math.max(-1, p.step - 1);
      return keep(p.step < 0 ? T("ai.r.mAskDate") : measureAsk(p.step));
    }
    if (p.step === -1) {
      let d = pastDate(takeDate(s).date, s);
      if (!d && /^(\d{1,2})$/.test(s)) d = new Date(today0().getFullYear(), today0().getMonth(), +s); // sadece gün: "7"
      if (!d && /^(evet|tamam|olur|bugün|şimdi|yes|ok|okay|today|now)$/.test(s)) d = today0();
      if (!d) return keep(T("ai.r.mDateAgain"));
      p.date = d; p.step = 0; p.saved = 0;
      G.AureaWellness.setMeasureDate(dateKey(d));
      G.AureaWellness.show(dateKey(d));
      return keep(measureAsk(0, cap(T("ai.r.mDateSet", { when: whenText(d) }))));
    }
    const k = keys[p.step];
    let prefix;
    if (/^(geç|geçelim|atla|pas|pas geç|bilmiyorum|yok|boş|ölçmedim|sonraki|skip|next|pass|don't know|none|no)$/.test(s)) prefix = T("ai.r.mSkipped");
    else {
      const v = spokenNumber(s);
      const max = mUnit(k) === "%" ? 100 : mUnit(k) === "kg" ? 400 : 300;
      if (v == null || v <= 0 || v > max) return keep(T("ai.r.mAgain", { q: T("ai.q." + k) }));
      G.AureaWellness.setMeasure(dateKey(p.date), k, v);
      p.saved++;
      // Türkçede yüzde işareti başta: "%45,2"; İngilizcede sonda: "45.2%"
      const val = mUnit(k) === "%" ? (en() ? num(v) + "%" : "%" + num(v)) : num(v) + " " + mUnit(k);
      prefix = T("ai.r.mSaved", { label: T("ai.ml2." + k), value: val });
    }
    p.step++;
    if (p.step >= keys.length) return { reply: prefix + " " + measureFinish(p).reply };
    return keep(measureAsk(p.step, prefix));
  }

  // ---------- kısa söyleyişler ----------
  // Fiil olmadan söylenenlerden ne istendiğini tahmin eder (diğer kurallar anlamazsa devreye girer)
  function shortForm(s) {
    const d = takeDate(s);
    const date = pastDate(d.date, s) || today0();
    const rest = d.rest.replace(/[?!.,]+$/g, "").replace(/(?:^|\s)(mü|mu|mı|mi|oldu|oldum|olmuş|kiloyum|kiloydum|kilo|kg|kilogram|işte|şu an|şimdi|tartıldım|tartı|i'm|i am|now|today)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    const fr = fold(rest);
    if (!rest) {
      if (d.date) return readCalendar(s); // "yarın" → yarın neler var
      return null;
    }
    // Kilo: tek başına bir sayı ("113,3", "dün 114.2")
    const n = rest.match(/^(\d{2,3})(?:[.,](\d{1,2}))?$/);
    if (n) {
      const kg = +(n[1] + "." + (n[2] || "0"));
      if (kg >= 30 && kg <= 300 && G.AureaWellness.setWeight(dateKey(date), kg)) {
        return { reply: cap(T("ai.r.weightSaved", { when: whenText(date), kg: num(kg), left: leftText(kg, G.AureaWellness.target) })) };
      }
    }
    const words = rest.split(" ").length;
    // Alışkanlık: "workout", "omega 3", "d vitamini", "dün nane" → işaretle · "workout yapmadım" → işareti kaldır
    if (words <= 5 && !/(kilo|kg|kiloyum)/.test(s)) {
      const undo = /(yapmadım|yapamadım|içmedim|almadım|değil|yok|didn't|did not|not done|skip)/.test(rest);
      const q = rest.replace(/(?:^|\s)(yapmadım|yapamadım|içmedim|almadım|değil|yok|didn't|did not|not done|skip|tamam|ok|okay)(?=$|\s)/g, " ").trim();
      const habits = G.AureaWellness.habits(dateKey(date)) || [];
      const h = q ? findHabit(q, habits) : null; // takma ad ("spor", "nane") ya da adın kendisi ("workout")
      if (h && (habitAliases(fold(q)).length || words <= 3)) {
        const done = !undo;
        if (h.done === done) return { reply: T(done ? "ai.r.habitAlready" : "ai.r.habitAlreadyOff", { habit: NE(h.name) }) };
        G.AureaWellness.setHabit(dateKey(date), h.id, done);
        const when = Math.round((date - today0()) / 864e5) === 0 ? "" : " (" + whenText(date) + ")";
        return { reply: T(done ? "ai.r.habitDone" : "ai.r.habitUndone", { habit: NE(h.name) }) + when };
      }
    }
    // Öğün adıyla başlayan liste: "kahvaltı: 2 yumurta, peynir"
    const meal = whichMeal(s);
    if (meal.strong && !/(ne|neler|neydi|nelerdi|vardı|mi|mı|mu|mü)(?=$|\s)/.test(rest) && /^(kahvaltı\S*|ara öğün\S*|öğle\S*|öğlen\S*|akşam yemeğ\S*|breakfast|lunch|dinner|snack)\s*:?\s+\S/.test(rest)) return addMeal(s, meal);
    // Tek kelimelik sorular
    if (/^(saat|time)$/.test(fr)) return { reply: T("ai.r.time", { time: now().toLocaleTimeString(en() ? "en-GB" : "tr-TR", { hour: "2-digit", minute: "2-digit" }) }) };
    if (/^(kilom|weight|my weight|hedef|hedefim|goal)$/.test(fr)) return weightQuery(s);
    if (/^(aliskanlik\S*|habits?)$/.test(fr)) return habitsLeft(s);
    if (/^(takvim\S*|program\S*|calendar|schedule|agenda)$/.test(fr)) return readCalendar(s);
    if (/^(yapilacak\S*|to ?do|todos)$/.test(fr)) return readList("todo");
    if (/^(alinacak\S*|alisveris\S*|shopping|groceries)$/.test(fr)) return readList("shop");
    // Sayfa adı: "tarifler", "eklenebilecekler"
    if (words <= 2) {
      const p = PAGES.find(([, re]) => re.test(fr));
      if (p) { G.location.hash = p[0]; return { reply: T("ai.r.opened", { page: T(p[0] === "home" ? "nav.home" : "nav." + p[0]) }) }; }
    }
    return null;
  }

  // ---------- diyet ----------
  // Öğün: güçlü ("kahvaltı", "akşam yemeği") ya da zayıf ("sabah", "akşam") ipucu
  function whichMeal(s) {
    const R = [
      [/(kahvaltı|kahvalti|breakfast)/, "kahvalti", true],
      [/(ara öğün|ara ogun|atıştırma|öğle yemeğ|öğlen yemeğ|öğle\S*|öğlen\S*|ikindi|snack|lunch)/, "ara1", true],
      [/(akşam yemeğ|aksam yemeğ|dinner|supper)/, "aksam", true],
      [/(?:^|\s)(sabah\S*|this morning)(?=$|\s)/, "kahvalti", false],
      [/(?:^|\s)(akşam\S*|gece\S*|tonight|this evening)(?=$|\s)/, "aksam", false],
    ];
    for (const [re, key, strong] of R) if (re.test(s)) return { key, strong };
    return { key: null, strong: false };
  }
  const MEAL_WORDS = /(?:^|\s)(kahvaltı\S*|kahvalti\S*|ara öğün\S*|ara ogun\S*|atıştırmalık\S*|öğle yemeğ\S*|öğlen yemeğ\S*|öğle\S*|öğlen\S*|ikindi\S*|akşam yemeğ\S*|akşam\S*|gece\S*|sabah\S*|öğün\S*|(?:for |at |with )?(?:my )?(?:breakfast|lunch|dinner|supper|snack)|this morning|tonight|this evening)(?=$|\s)/g;
  function addMeal(s, meal, plan) {
    const d = takeDate(s);
    const date = (plan ? d.date : pastDate(d.date, s)) || today0();
    const food = foodText(d.rest);
    if (!food) { pending = { kind: "askMeal", meal: meal.key, date }; return { reply: T("ai.r.whatToAdd") }; }
    return saveMeal(date, meal.key, cap(food));
  }
  // "kahvaltıya haşlanmış yumurta menüsünü ekle", "akşam brokoli salata menüsünü yedim" → seçeneğin maddeleri öğüne
  function addMenu(s, meal, plan) {
    const d = takeDate(s);
    const date = (plan ? d.date : pastDate(d.date, s)) || today0();
    const q = foodText(d.rest.replace(/(?:^|\s)(menü\S*|menu\S*|seçene\S*|option\S*)(?=$|\s)/g, " "));
    const opts = G.AureaDiet.options(dateKey(date))[meal.key] || [];
    if (!opts.length) return { reply: T("ai.r.optNone") };
    const o = q && matchOption(q, opts);
    if (!o) return { reply: T("ai.r.menuNotFound", { meal: T("meal." + meal.key).toLocaleLowerCase(en() ? "en" : "tr") }) };
    const items = o.items && o.items.length ? o.items : [o.name];
    G.AureaDiet.add(dateKey(date), meal.key, items.map((x) => "• " + cap(x)).join("\n"));
    return { reply: cap(T("ai.r.menuAdded", { when: whenText(date), meal: T("ai.m." + meal.key), name: N(o.name), n: items.length })) + countOption(date, meal.key, o) };
  }
  function foodText(rest) {
    return rest.replace(MEAL_WORDS, " ")
      .replace(/(?:^|\s)(yedim|yemiştim|yedik|içtim|içmiştim|tükettim|atıştırdım|diyet\S*|beslenme\S*|kısmına|tablosuna|sayfasına|haftalık|plan\S*|koy|put|write|kaydet|ekle|yaz|not et|olarak|için|i|ate|had|have|eaten|drank|add|log|to|my|diet|in|on|the|please|lütfen)(?=$|\s)/g, " ")
      .replace(/\s+/g, " ").replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "").trim();
  }
  // "2 yumurta, 1 dilim ekmek ve 1 avokado" → ["2 yumurta", "1 dilim ekmek", "1 avokado"] ("1,5 dilim" bölünmez)
  const splitFoods = (food) => food.split(/\s*[;,](?!\d)\s*|\s+(?:ve|ile|bir de|and|with|plus)\s+/)
    .map((x) => x.replace(/^[\s,.;:•-]+|[\s,.;:-]+$/g, "").trim()).filter(Boolean);
  function saveMeal(date, key, food) {
    const items = multi(food) || splitFoods(food);
    if (!items.length) return { reply: T("ai.r.whatToAdd") };
    G.AureaDiet.add(dateKey(date), key, items.map((x) => "• " + cap(x)).join("\n")); // tabloda madde madde
    const when = whenText(date);
    let extra = "";
    // Haftalık seçeneklerden biriyse onu say ("akşam balık yedim" → Izgara balık 1/1)
    const opts = G.AureaDiet.options ? G.AureaDiet.options(dateKey(date))[key] || [] : [];
    const hit = matchOption(food, opts);
    if (hit) extra = countOption(date, key, hit);
    return { reply: cap(T("ai.r.mealAdded", { when, meal: T("ai.m." + key), food: joinList(items.map(N)) })) + extra };
  }
  function countOption(date, key, hit) {
    G.AureaDiet.pick(dateKey(date), key, hit.id);
    const o = G.AureaDiet.options(dateKey(date))[key].find((x) => x.id === hit.id);
    return " " + (o.times ? T(o.used > o.times ? "ai.r.optOver" : "ai.r.optCounted", { name: N(o.name), used: o.used, times: o.times, left: Math.max(0, o.times - o.used) }) : T("ai.r.optCountedFree", { name: N(o.name) }));
  }
  // Söylenen yemeğin hangi seçenek olduğunu bulur (ad ya da ayrıntıdaki yiyeceklerle)
  const OPT_STOP = new Set(["adet", "dilim", "tam", "tahilli", "bugdayli", "ekmek", "ekmegi", "yk", "tk", "bardak", "su", "cay", "yarim", "bol", "sinirsiz", "porsiyon", "tane", "kase", "kupa", "biraz", "az", "salata", "salatasi", "salatalar", "sebze", "sebzeler", "sebzeli"]);
  function matchOption(text, opts) {
    const q = words(text).filter((w) => !/^\d/.test(w) && w.length > 1 && !OPT_STOP.has(w));
    if (!q.length || !opts.length) return null;
    let top = null, topScore = 0;
    for (const o of opts) {
      const byName = score(text, o.name);
      const nw = words(o.name), tw = words(o.name + " " + (o.detail || ""));
      const revName = q.filter((x) => nw.some((t) => wordMatch(x, t))).length / q.length;
      const rev = q.filter((x) => tw.some((t) => wordMatch(x, t))).length / q.length;
      const sc = Math.max(byName, revName, q.length >= 2 ? rev * 0.9 : 0);
      if (sc > topScore) { topScore = sc; top = o; }
    }
    return topScore >= 0.5 ? top : null;
  }
  // "haşlanmış yumurtanın ayrıntısı ne" → o seçeneğin Ayrıntı kısmını okur
  const DETAIL_RE = /(ayrıntı|detay|içeriğ|içerik|içer|içinde ne|içinde neler|tarifi|nasıl yapılı|nasıl hazırlan|neler var içinde|nelerden oluş|neyden oluş|anlat|details?|recipe|what's in|what is in|what goes in|tell me about|describe|(?:^|\s)(menü|menu)\S*\s.*(söyle|oku|nedir|ne$|neler|ne var|what|read))/;
  function optionDetail(s, mealKey) {
    const date = pastDate(takeDate(s).date, s) || today0();
    const all = G.AureaDiet.options(dateKey(date));
    const q = s.replace(/(?:^|\s)(bu hafta|haftaya|seçene\S*|ayrıntı\S*|detay\S*|içeriğ\S*|içerik\S*|içer\S*|içinde|menü\S*|menu\S*|anlat\S*|nelerden|neyden|oluşuyor|oluşur|bana|mısın|misin|musun|müsün|lütfen|about|describe|me|tarif\S*|nasıl|yapılır|yapılıyor|hazırlanır|hazırlanıyor|ne|neler|nedir|neydi|var|ki|söyle\S*|oku\S*|kahvaltı\S*|ara öğün\S*|akşam\S*|öğle\S*|the|of|for|what's|what|is|in|goes|details?|recipe|tell me|read|breakfast|dinner|snack|lunch|options?)(?=$|\s)/g, " ").replace(/[?.!,]/g, " ").trim();
    if (!q) return null;
    const keys = mealKey ? [mealKey, ...G.AureaDiet.meals.filter((k) => k !== mealKey)] : G.AureaDiet.meals;
    for (const k of keys) {
      const o = matchOption(q, all[k] || []);
      if (!o) continue;
      const lines = o.items || [];
      if (!lines.length) return { reply: T("ai.r.optNoDetail", { name: N(o.name) }) };
      // Sesli okunurken anlaşılsın: ½ → yarım, yk → yemek kaşığı…
      const say = (x) => en() ? x : x.replace(/½/g, " yarım ").replace(/¼/g, " çeyrek ").replace(/(\d|yarım|çeyrek)\s*(yk)(?=$|\s|[,.])/gi, "$1 yemek kaşığı").replace(/(\d|yarım|çeyrek)\s*(tk)(?=$|\s|[,.])/gi, "$1 tatlı kaşığı").replace(/(\d|yarım|çeyrek)\s*(çk)(?=$|\s|[,.])/gi, "$1 çay kaşığı").replace(/(\d|yarım|çeyrek)\s*(çb)(?=$|\s|[,.])/gi, "$1 çay bardağı").replace(/\bYA DA\b/g, "ya da").replace(/\s+/g, " ").trim();
      return { reply: T("ai.r.optDetail", { name: N(say(o.name)), detail: joinList(lines.map(say)) }) };
    }
    if (/(ayrıntı|detay|details?|menü|menu)/.test(s) && G.AureaDiet.meals.some((k) => (all[k] || []).length)) return { reply: T("ai.r.optNoMatch") };
    return null;
  }
  // "bu hafta akşam neler yiyebilirim", "balık hakkım kaldı mı"
  function optionsQuery(s, mealKey) {
    const date = pastDate(takeDate(s).date, s) || today0();
    const all = G.AureaDiet.options(dateKey(date));
    const keys = mealKey ? [mealKey] : G.AureaDiet.meals;
    if (!keys.some((k) => all[k].length)) return { reply: mealKey ? T("ai.r.optNoneMeal", { meal: T("meal." + mealKey) }) : T("ai.r.optNone") };
    // Belli bir seçenek soruluyorsa
    const q = s.replace(/(?:^|\s)(neler\S*|nedir|ne|var|hangi\S*|söyle\S*|oku\S*|say|listele\S*|benim|yemeği\S*|yemek\S*|haftalık|haftanın|what|which|are|my|tell|me|read|list|bu hafta|haftaya|hakkım|hakkı|hakkın|kaldı|mı|mi|kaç|kez|kere|defa|daha|yiyebilirim|yiyebilir miyim|yiyebileceğim|seçenek\S*|kahvaltı\S*|ara öğün\S*|akşam\S*|öğle\S*|için|can i|have|eat|left|how many|more|times|this week|for|breakfast|dinner|snack|lunch|options?)(?=$|\s)/g, " ").trim();
    if (q) {
      for (const k of keys) {
        const o = matchOption(q, all[k]);
        if (o) {
          if (!o.times) return { reply: T("ai.r.optFreeLeft", { name: N(o.name), used: o.used }) };
          const left = o.times - o.used;
          return { reply: T(left > 0 ? "ai.r.optLeft" : "ai.r.optNoneLeft", { name: N(o.name), times: o.times, used: o.used, left }) };
        }
      }
    }
    const parts = keys.filter((k) => all[k].length).map((k) => {
      const list = all[k].map((o) => {
        if (!o.times) return T("ai.r.optItemFree", { name: N(o.name) });
        const left = o.times - o.used;
        return left > 0 ? T("ai.r.optItemLeft", { name: N(o.name), left, times: o.times }) : T("ai.r.optItemDone", { name: N(o.name), times: o.times });
      });
      return T("ai.r.optMeal", { meal: T("meal." + k), items: joinList(list) });
    });
    return { reply: parts.join(" ") };
  }

  function askMealClear(s, only) {
    const date = pastDate(takeDate(s).date, s) || today0();
    const day = G.AureaDiet.get(dateKey(date));
    const keys = only ? [only] : G.AureaDiet.meals;
    const n = keys.reduce((a, k) => a + (day[k] || "").split("\n").filter((x) => x.trim()).length, 0);
    const when = whenText(date);
    if (!n) return { reply: cap(only ? T("ai.r.mealNoneOne", { when, meal: T("ai.ml." + only) }) : T("ai.r.mealNone", { when })) };
    pending = { kind: "confirmMealClear", date, meal: only };
    return { reply: cap(T("ai.r.mealClearConfirm", { when, meal: T(only ? "ai.mc." + only : "ai.mc.all"), n })) };
  }
  // ---------- takvime adım adım ekleme ----------
  const calKeep = (p, reply) => { pending = p; return { reply, hold: true }; };
  function calStart(s) {
    const p = { kind: "calNew", stage: "date", date: null, id: null, title: "", tag: "", tagId: "", time: "", end: "" };
    const f = calFields(s);
    delete f.free; // tetik cümlesindeki fazlalık ad sayılmaz
    return calApply(p, f, true);
  }
  // ---- alanlar herhangi bir sırada: "etiket randevular. isim psikolog. başlangıç 09.00 bitiş 10.00", "9 ile 10 arası, ismi psikolog" ----
  const CAL_L = "başlangıç saatini|başlangıç saati|bitiş saatini|bitiş saati|saat aralığını|saat aralığı|başlangıcını|başlangıcı|başlangıç|bitişini|bitişi|bitiş|etiketini|etiketi|etiket|ismini|ismi|isim|adını|adı|başlığını|başlığı|başlık|tarihini|tarihi|tarih|saatini|saati|saat|start time|end time|name|title|tag|label|start|end|time|date";
  const CAL_RE = new RegExp(`(?:^|\\s)(${CAL_L})(?:\\s*:)?(?=\\s|$)`, "g");
  const CAL_NONE = /^(yok|olmasın|hayır|geç|etiketsiz|bilmiyorum|belli değil|tüm gün|bütün gün|gün boyu|none|no|skip|all day)$/;
  const CAL_TRIG = /(?:^|\s)(takvime|takvimde|takvim|için|ekleme|yap|yapalım|yapacağım|yapmak|istiyorum|bir|şey|ekle\S*|yeni|etkinlik|kayıt|lütfen|add|an|a|event|new|to|the|calendar|for|on|please|kaydet|bitti|bu kadar|save|done|that's it)(?=$|\s)/g;
  const calClean = (v) => { for (let i = 0; i < 3; i++) v = v.replace(/\s+(olsun|yap|koy|ayarla|değiştir|olarak|de|da|ve|and|be)$/, "").replace(/^(de|da|olarak|ise|is|to)\s+/, ""); return v.trim(); };
  function calFields(s) {
    const f = { n: 0 };
    if (/(?:^|\s)(kaydet|kaydedelim|bitti|bu kadar|hepsi bu|save|done|that's it)[.!]?$/.test(s)) f.save = true;
    const free = (u) => {
      const d = takeDate(u);
      if (d.date) { f.date = d.date; u = d.rest; }
      u = u.replace(CAL_TRIG, " ").replace(/\s+/g, " ").trim();
      if (!u) return;
      const r = /\d|saat|buçuk|arası|ile|o'clock|am|pm/.test(u) || wordsToClock(u) ? calTime(u) : null;
      const left = r ? (r.rest || "").replace(/(?:^|\s)(saat|ile|arası|arasında|den|dan|e|a|kadar|from|to|until)(?=$|\s)/g, " ").replace(CAL_TRIG, " ").trim() : u;
      if (r && !left) { f.time = r.time; if (r.end) f.end = r.end; return; }
      f.free = ((f.free || "") + " " + u).trim();
    };
    for (const seg of s.split(/[!?;\n]+|\.(?=\s|$)|,\s+/)) {
      const ms = [...seg.matchAll(CAL_RE)];
      free(ms.length ? seg.slice(0, ms[0].index) : seg);
      ms.forEach((m, i) => {
        const lbl = m[1], v = calClean(seg.slice(m.index + m[0].length, i + 1 < ms.length ? ms[i + 1].index : seg.length).trim());
        if (!v && !/^(bitiş|end)/.test(lbl)) return;
        f.n++;
        if (/^(isim|ismi|ismini|adı|adını|başlı|name|title)/.test(lbl)) f.title = v;
        else if (/^(etiket|tag|label)/.test(lbl)) { if (CAL_NONE.test(v)) f.tagNone = true; else f.tagQ = v; }
        else if (/^(tarih|date)/.test(lbl)) { const d = takeDate(v).date || (/^(bugün|today)/.test(v) ? today0() : null); if (d) f.date = d; }
        else if (/^(bitiş|end)/.test(lbl)) { if (!v || CAL_NONE.test(v)) f.noEnd = true; else { const r = calTime(v); if (r) f.end = r.time; else f.bad = true; } }
        else { // başlangıç / saat / saat aralığı
          if (CAL_NONE.test(v)) f.allDay = true;
          else { const r = calTime(v); if (r) { f.time = r.time; if (r.end) f.end = r.end; } else f.bad = true; }
        }
      });
    }
    return f;
  }
  function calTagAsk(p) {
    const g = guessTag(p.title || "");
    const ex = G.AureaCal.tags().slice(0, 4).map((tg) => N(tg.key ? T("tag." + tg.key) : tg.name));
    return T("ai.r.cAskTag", { ex: ex.slice(0, -1).join(", ") + (en() ? " or " : " ya da ") + ex[ex.length - 1] }) + (g ? " " + T("ai.r.cTagGuess", { tag: N(g.key ? T("tag." + g.key) : g.name) }) : "");
  }
  // Alanları uygular, kaydı oluşturur/günceller, eksik olanı sorar
  function calApply(p, f, first) {
    const said = [];
    if (f.date) { p.date = f.date; }
    if (f.title) p.title = cap(f.title);
    if (f.tagNone) { p.tagId = ""; p.tagDone = true; p.tag = ""; }
    if (f.tagQ) { const tg = calTag(f.tagQ); if (tg) { p.tagId = tg.id; p.tagDone = true; } else p.badTag = true; }
    if (f.allDay) { p.time = ""; p.end = ""; p.timeDone = p.endDone = true; }
    if (f.time) { p.time = f.time; p.timeDone = true; if (f.end) { p.end = f.end; p.endDone = true; } }
    else if (f.end) { p.end = f.end; p.endDone = true; }
    if (f.noEnd) { p.end = ""; p.endDone = true; }
    if (p.time && p.end) { // "2'den 3'e" → 15:00 (başlangıç 14:00 ise)
      let [h, m] = p.end.split(":").map(Number); const [sh, sm] = p.time.split(":").map(Number);
      if (h * 60 + m <= sh * 60 + sm && h + 12 <= 23) { h += 12; p.end = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; }
    }
    const setTag = (r) => { if (r) p.tag = r.tagKey ? T("tag." + r.tagKey) : r.tag; };
    if (p.date && p.title) {
      if (!p.id) { const r = G.AureaCal.addEvent({ title: p.title, date: dateKey(p.date), time: p.time, end: p.end, tag: p.tagId }); p.id = r.id; setTag(r); }
      else setTag(G.AureaCal.updateEvent(p.id, { title: p.title, date: dateKey(p.date), time: p.time, end: p.end, tag: p.tagId }));
    }
    if (p.date && (f.date || first)) G.AureaCal.show(dateKey(p.date));
    if (f.date && first && !p.title) said.push(cap(T("ai.r.cDate", { when: whenText(p.date) })));
    const out = (stage, q) => {
      p.stage = stage;
      if (f.time && !["confirm", "end"].includes(stage)) said.push(T("ai.r.cTimeSet", { time: p.time + (p.end ? "–" + p.end : "") }));
      return calKeep(p, [...said, q].join(" "));
    };
    if (f.bad) said.push(T("ai.r.cTimeAgain"));
    if (p.badTag) { p.badTag = false; return out("tag", T("ai.r.cTagAgain")); }
    if (!p.date) return out("date", T("ai.r.cAskDate"));
    if (!p.title) return out("title", T("ai.r.cAskTitle"));
    if (f.save) return { reply: calSum(p) + " " + T("ai.r.cSaved", { title: N(p.title) }) };
    if (!p.tagDone) return out("tag", calTagAsk(p));
    if (!p.timeDone) return out("start", (p.tag ? T("ai.r.cTagSet", { tag: N(p.tag) }) + " " : "") + T("ai.r.cAskStart"));
    if (p.time && !p.endDone) return out("end", T("ai.r.cStartSet", { time: p.time }) + " " + T("ai.r.cAskEnd"));
    return out("confirm", calSum(p) + " " + T("ai.r.cAskSave"));
  }
  function calTag(s) {
    const tags = G.AureaCal.tags().map((tg) => ({ ...tg, label: tg.key ? T("tag." + tg.key) : tg.name }));
    const ws = words(s);
    const hit = tags.find((tg) => { const lw = words(tg.label); return lw.length && lw.every((t) => ws.some((w) => wordMatch(w, t))); })
      || tags.find((tg) => words(tg.label).some((t) => ws.some((w) => wordMatch(w, t))));
    if (hit) return hit;
    const g = guessTag(s);
    return g ? tags.find((tg) => tg.id === g.id) : null;
  }
  // Yazıyla söylenen saat: "on dört" → 14:00, "on dört otuz" → 14:30, "yirmi bir buçuk" → 21:30 (en uzun geçerli saat alınır)
  function wordsToClock(s) {
    const m = s.match(/^((?:sabah|öğleden sonra|öğlen|öğle|akşam|gece)\s+)?(?:saat\s+)?([a-zçğıöşü\s]+?)(\s+buçuk)?$/);
    if (!m) return null;
    const toks = m[2].trim().split(/\s+/);
    for (let k = toks.length; k >= 1; k--) {
      const h = spokenNumber(toks.slice(0, k).join(" "));
      if (h == null || h > 23 || !Number.isInteger(h)) continue;
      const restW = toks.slice(k).join(" ");
      const mi = restW ? spokenNumber(restW) : 0;
      if (mi == null || mi > 59) continue;
      return (m[1] || "") + "saat " + h + (m[3] ? " buçuk" : mi ? ":" + String(mi).padStart(2, "0") : "");
    }
    return null;
  }
  function calTime(s) {
    const w = /\d/.test(s) ? null : wordsToClock(s);
    if (w) s = w;
    let r = takeTime(s);
    if (!r.time) r = takeTime("saat " + s);
    return r.time ? r : null;
  }
  const calSum = (p) => {
    const when = whenText(p.date) + (p.time ? " " + p.time + (p.end ? "–" + p.end : "") : "");
    return cap(T("ai.r.cSummary", { title: N(p.title), when, tag: p.tag ? T("ai.r.cSumTag", { tag: N(p.tag) }) : "" }).replace(/\s+\./g, "."));
  };
  function calStep(p, s) {
    const NONE = /^(yok|hayır|geç|bilmiyorum|belli değil|tüm gün|bütün gün|gün boyu|none|no|skip|all day)$/;
    if (/^(iptal|iptal et|vazgeç|vazgeçtim|cancel)$/.test(s)) { if (p.id) G.AureaCal.removeEvent(p.id); return { reply: T("ai.r.cCancelled") }; }
    const upd = (patch) => { const r = G.AureaCal.updateEvent(p.id, patch); if (r && "tag" in patch) p.tag = r.tagKey ? T("tag." + r.tagKey) : r.tag; };
    // Etiketli ya da sırasız söylenenler: "isim psikolog etiket randevular", ad sorulurken "9 ile 10 arası"
    const f = calFields(s);
    const stray = (f.time || f.end || f.date) && !f.free && !["start", "end", "date"].includes(p.stage);
    if (f.n || stray || (f.free && (f.time || f.date) && p.stage === "title")) {
      if (f.free) {
        if (p.stage === "title" && !f.title) f.title = f.free;
        else if (p.stage === "tag" && !f.tagQ && !f.tagNone) { if (CAL_NONE.test(f.free)) f.tagNone = true; else f.tagQ = f.free; }
        else if (p.stage === "start" && !f.time) { const r = calTime(f.free); if (r) { f.time = r.time; if (r.end) f.end = r.end; } else if (CAL_NONE.test(f.free)) f.allDay = true; }
        else if (p.stage === "end" && !f.end) { const r = calTime(f.free); if (r) f.end = r.time; else if (CAL_NONE.test(f.free)) f.noEnd = true; }
      }
      if (p.stage === "tag" && /^(evet|olur|tamam|yes|ok)$/.test(f.free || "")) { const g = guessTag(p.title); if (g) f.tagQ = g.key ? T("tag." + g.key) : g.name; }
      return calApply(p, f, false);
    }
    if (p.stage !== "confirm" && f.save && p.title && p.date) return calApply(p, f, false);
    switch (p.stage) {
      case "date": {
        const d = takeDate(s).date || (/^(bugün|today)$/.test(s) ? today0() : null);
        if (!d && !p.title && s.length > 1 && !/^(evet|hayır|yok|tamam|bilmiyorum|yes|no|ok)$/.test(s)) return calApply(p, { title: s.replace(/(?:^|\s)(adı|ismi|olsun)(?=$|\s)/g, " ").trim() }, false); // önce adı söyledi
        if (!d) return calKeep(p, T("ai.r.cDateAgain"));
        return calApply(p, { date: d }, true);
      }
      case "title": {
        const x = cap(s.replace(/(?:^|\s)(adı|ismi|olsun|başlığı)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim());
        if (!x) return calKeep(p, T("ai.r.cAskTitle"));
        return calApply(p, { title: x }, false);
      }
      case "tag": {
        if (!NONE.test(s) && !/^(etiket yok|etiketsiz)$/.test(s)) {
          const tg = /^(evet|olur|tamam|yes|ok)$/.test(s) ? guessTag(p.title) : calTag(s);
          if (!tg) return calKeep(p, T("ai.r.cTagAgain"));
          upd({ tag: tg.id }); p.tagId = tg.id;
        }
        p.tagDone = true;
        return calApply(p, {}, false);
      }
      case "start": {
        if (NONE.test(s)) { p.timeDone = p.endDone = true; p.stage = "confirm"; return calKeep(p, T("ai.r.cAllDay") + " " + calSum(p) + " " + T("ai.r.cAskSave")); }
        const r = calTime(s);
        if (!r) return calKeep(p, T("ai.r.cTimeAgain"));
        p.time = r.time; p.end = r.end || ""; p.timeDone = true; if (p.end) p.endDone = true;
        return calApply(p, {}, false);
      }
      case "end": {
        if (!NONE.test(s) && !/^(bitiş yok|bitiş saati yok|bitiş saatim yok)$/.test(s)) {
          const r = calTime(s);
          if (!r) return calKeep(p, T("ai.r.cTimeAgain"));
          let [h, m] = r.time.split(":").map(Number);
          const [sh, sm] = p.time.split(":").map(Number);
          if (h * 60 + m <= sh * 60 + sm && h + 12 <= 23) h += 12; // "3" → 15:00 (başlangıç 14:00 ise)
          p.end = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
          upd({ end: p.end });
        }
        p.endDone = true; p.stage = "confirm";
        return calKeep(p, calSum(p) + " " + T("ai.r.cAskSave"));
      }
      case "confirm": {
        if (/^(kaydet|kaydedelim|bitti|bu kadar|tamam|tamam bu kadar|evet|olur|hepsi bu|save|done|that's it|yes|ok|okay)$/.test(s)) return { reply: T("ai.r.cSaved", { title: N(p.title) }) };
        // Düzeltmeler: "saati 10 yap", "bitişi 12 yap", "adını … yap", "etiketi spor yap", "tarihi 9 aralık yap"
        if (/^(başlangıç|başlangıcı|saati|saat)/.test(s)) { const r = calTime(s.replace(/^(başlangıç saatini|başlangıç saati|başlangıcı|başlangıç|saati|saat)\s*/, "").replace(/\s*(yap|olsun|değiştir)$/, "")); if (r) { p.time = r.time; if (r.end) p.end = r.end; upd({ time: p.time, end: p.end }); return calKeep(p, calSum(p) + " " + T("ai.r.cAskSave")); } }
        if (/^(bitiş|bitişi)/.test(s)) { if (/(yok|olmasın|kaldır)/.test(s)) { p.end = ""; upd({ end: "" }); } else { const r = calTime(s.replace(/^(bitiş saatini|bitiş saati|bitişi|bitiş)\s*/, "").replace(/\s*(yap|olsun|değiştir)$/, "")); if (r) { p.end = r.time; upd({ end: p.end }); } } return calKeep(p, calSum(p) + " " + T("ai.r.cAskSave")); }
        if (/^(adını|adı|ismini|başlığı)/.test(s)) { const x = cap(s.replace(/^(adını|adı|ismini|başlığı)\s*/, "").replace(/\s*(yap|olsun|değiştir)$/, "").trim()); if (x) { p.title = x; upd({ title: x }); } return calKeep(p, calSum(p) + " " + T("ai.r.cAskSave")); }
        if (/^(etiketi|etiket)/.test(s)) { if (/(yok|olmasın|kaldır)/.test(s)) { upd({ tag: "" }); p.tag = ""; } else { const tg = calTag(s.replace(/^(etiketi|etiket)\s*/, "")); if (tg) upd({ tag: tg.id }); } return calKeep(p, calSum(p) + " " + T("ai.r.cAskSave")); }
        if (/^(tarihi|tarih|günü)/.test(s)) { const d = takeDate(s).date; if (d) { p.date = d; upd({ date: dateKey(d) }); } return calKeep(p, calSum(p) + " " + T("ai.r.cAskSave")); }
        return calKeep(p, T("ai.r.cEditHelp"));
      }
    }
    return calKeep(p, T("ai.r.cAskTitle"));
  }

  // ---------- haftalık seçenek ekleme (adım adım) ----------
  // Ayrıntı: "bir sade ya da sebzeli omlet iki sınırsız zeytin üç bol sebze" → sırayla sayılanlar ayrı madde
  const ENUM_W = [null, ["bir", "birinci", "1"], ["iki", "ikinci", "2"], ["üç", "üçüncü", "3"], ["dört", "dördüncü", "4"], ["beş", "beşinci", "5"], ["altı", "altıncı", "6"], ["yedi", "yedinci", "7"], ["sekiz", "sekizinci", "8"], ["dokuz", "dokuzuncu", "9"], ["on", "onuncu", "10"]];
  // bare=false: sadece "madde bir …" / "birinci madde …" ve "virgül" ayırır (düz "bir … iki …" miktar olabilir)
  function enumItems(s, startAt, bare = true, keepCommas = false) {
    // "virgül" dersen madde ayırır
    s = s.replace(/(?:^|\s)(virgül|comma)(?=$|\s)/g, " , ");
    // "madde bir …, madde iki …" / "birinci madde …, ikinci madde …": bu işaretler varsa maddeler sadece onlardan ayrılır
    s = s.replace(/(?:^|\s)madde\s+(\d+)[.,]0*(\d+)(?=$|\s)/g, " madde $1 $2"); // ses tanıma "madde 1.04" yazabilir
    const MK = /(?:^|\s)(?:(?:madde|adım)\s+(?:bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|\d+)|(?:birinci|ikinci|üçüncü|dördüncü|beşinci|altıncı|yedinci|sekizinci|dokuzuncu|onuncu|ilk|son|\d+\.)\s+(?:madde|adım)(?:si|ı)?|(?:item|step) (?:one|two|three|four|five|\d+))(?=$|\s|[,.:])/g;
    if ((s.match(MK) || []).length) {
      return s.split(MK).flatMap((x) => (keepCommas ? [x] : x.split(/(?<!\d),|,(?!\d)/))).map((x) => x.replace(/^[\s:,.-]+|[\s,.;:-]+$/g, "").trim()).filter(Boolean);
    }
    // "1.5" ve "1,5" bölünmesin: sadece sayı arasında olmayan noktalama ayırır
    let ws = s.replace(/(?<!\d)[.,;]|[.,;](?!\d)/g, " ¦ ").split(/\s+/).filter(Boolean);
    // Ses tanıma madde numarasını miktarla birleştiriyor: "bir dört yemek kaşığı" → "1.04", "üç bir tutam" → "3.01"
    ws = ws.flatMap((w) => { const m = w.match(/^(\d+)[.,](0\d*)$/); return m ? [m[1], String(+m[2])] : [w]; });
    const isN = (w, n) => n < ENUM_W.length && ENUM_W[n].includes(w.replace(/[.)]$/, ""));
    const hasLater = (i, n) => ws.slice(i + 1).some((w) => isN(w, n) || (w.match(/^(\d+)[.,]\d+$/) || [])[1] === String(n));
    // Tam kısmı sıradaki numara olan ondalık ("2.5" 2. maddedeyken) ve sonra da numara geliyorsa: numara + miktar
    // inList: numaralandırma başladıysa ("1 …" söylendi) sıradaki numarayla başlayan ondalık her zaman ayrılır
    const splitDec = (w, n, i, inList) => { const m = w.match(/^(\d+)[.,](\d+)$/); return m && m[1] === String(n) && (inList || hasLater(i, n + 1)) ? [m[1], m[2]] : null; };
    { const sd = splitDec(ws[0] || "", 1, 0) || (startAt > 1 ? splitDec(ws[0] || "", startAt, 0) : null); if (sd) ws.splice(0, 1, ...sd); }
    // Numarasız ama virgülle ayrılmışsa: virgüller madde ayırır
    if ((!bare || !ws.some((w, i) => i === 0 && (isN(w, 1) || isN(w, startAt)))) && ws.includes("¦")) {
      return ws.join(" ").split("¦").map((x) => x.trim()).filter(Boolean);
    }
    ws = ws.filter((w) => w !== "¦");
    if (!bare) return [ws.join(" ").trim()].filter(Boolean);
    // "bir/1" ile başlıyorsa ancak arkadan "iki/2" de geliyorsa numaralı sayılır ("1 dilim ekmek" tek madde)
    let n = 0;
    if (isN(ws[0] || "", 1) && hasLater(0, 2)) n = 1;
    else if (startAt > 1 && isN(ws[0] || "", startAt)) n = startAt;
    if (!n) return [s.trim()].filter(Boolean); // numarasız: tek madde
    const out = []; let cur = [];
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i];
      if (isN(w, n)) { if (cur.length) out.push(cur.join(" ")); cur = []; n++; continue; }
      const sd = cur.length ? splitDec(w, n, i, true) : null;
      if (sd) { out.push(cur.join(" ")); cur = [sd[1]]; n++; continue; }
      if (/^(madde|maddesi)$/.test(w) && !cur.length) continue;
      cur.push(w);
    }
    if (cur.length) out.push(cur.join(" "));
    return out.map((x) => x.trim()).filter(Boolean);
  }
  // "madde bir … madde iki …", "… virgül …" ile söylenen maddeler (yoksa null)
  function multi(s) {
    s = String(s).toLocaleLowerCase(en() ? "en" : "tr"); // "Madde bir" de tanınsın (maddeler sonra büyük harfle başlatılır)
    if (!/(madde|adım|virgül|comma|item|step|,)/.test(s)) return null;
    const got = enumItems(s, 1, false);
    return got.length > 1 ? got : null;
  }
  // Yapılış adımları sadece "madde bir / birinci adım" işaretleriyle bölünür; adım içindeki virgüller adımı bölmez
  function multiSteps(s) {
    const l = String(s).toLocaleLowerCase(en() ? "en" : "tr");
    if (!/(madde|adım|item|step)/.test(l)) return null;
    const got = enumItems(l, 1, false, true);
    return got.length > 1 ? got : null;
  }
  // Adımda arka arkaya sayılan malzemelerin arasına virgül: "salça kıyma nane ve pul biber ekle" → "salça, kıyma, nane ve pul biber ekle"
  const FOOD_TR = ("domates salçası|biber salçası|pul biber|kırmızı biber|toz biber|yeşil biber|sivri biber|dolmalık biber|toz şeker|pudra şekeri|esmer şeker|sıvı yağ|zeytin yağı|zeytinyağı|ayçiçek yağı|tereyağı|kabartma tozu|galeta unu|mısır unu|pirinç unu|mısır nişastası|limon suyu|limon kabuğu|tavuk suyu|et suyu|sebze suyu|portakal suyu|domates suyu|tavuk göğsü|dana kıyma|kuzu kıyma|beyaz peynir|kaşar peyniri|krem peynir|yeşil soğan|kuru soğan|taze soğan|karbonat|vanilya|vanilin|tarçın|kakao|salça|kıyma|nane|kekik|kimyon|karabiber|tuz|şeker|un|süt|yumurta|soğan|sarımsak|domates|biber|havuç|patates|kabak|patlıcan|ıspanak|maydanoz|dereotu|limon|yoğurt|peynir|kaşar|krema|pirinç|bulgur|mercimek|nohut|fasulye|tavuk|su|sirke|bal|ceviz|fındık|badem|susam|zerdeçal|köri|paprika|sumak|isot|mantar|mısır|bezelye|zeytin|ketçap|mayonez|hardal|nişasta|irmik|yulaf|maya|sucuk|pastırma|kuskus|şehriye|makarna|ekmek|portakal|elma|muz|çikolata|yağ|zencefil|reyhan|biberiye|defne|kişniş|kajun|garam masala|soya sosu|hindistan cevizi|kaju|fıstık|üzüm|kuru üzüm|kayısı|hurma|labne|lor|mozarella|parmesan|cheddar|krema peynir|brokoli|karnabahar|lahana|marul|roka|salatalık|turp|kereviz|pırasa|bamya|enginar").split("|");
  const UNIT_RE = /^(\d+([.,/]\d+)?|[½¼¾]|yarım|çeyrek|bir|iki|üç|dört|beş|su|çay|kahve|yemek|tatlı|bardağı|bardak|kaşığı|kaşık|fincanı|gram|gr|g|kg|kilo|ml|litre|lt|adet|tane|diş|demet|tutam|paket|dilim|avuç|kase|orta|boy|büyük|küçük|iri|ince|kutu|kavanoz|silme|tepeleme|dolusu|bağ|yaprak|dal|kalıp|bardak|kupa|cup|tbsp|tsp)$/;
  function foodPhrases(ings) {
    const set = new Set(FOOD_TR.map(fold));
    (ings || []).forEach((line) => String(line).replace(/\(.*?\)/g, " ").split(/,| ve | ile /).forEach((part) => {
      const ws = fold(part).replace(/[^a-z0-9/.,½¼¾ ]/g, " ").split(/\s+/).filter(Boolean);
      while (ws.length && UNIT_RE.test(ws[0])) ws.shift();
      if (ws.length && ws.length <= 3) set.add(ws.join(" "));
    }));
    return [...set].map((x) => x.split(" ")).sort((a, b) => b.length - a.length || b.join(" ").length - a.join(" ").length);
  }
  const soft = (w) => w.replace(/k$/, "g").replace(/p$/, "b").replace(/t$/, "d").replace(/c$/, "c");
  function stemHit(tok, pw) {
    if (tok === pw) return true;
    for (const st of new Set([pw, soft(pw)])) {
      if (!tok.startsWith(st)) continue;
      const suf = tok.slice(st.length);
      if (pw.length <= 2 ? /^(y?[uiea]|yu|nu|ya|ye|la|le|yla|yle|da|de|dan|den|nun|yun)$/.test(suf) : suf.length <= 6 && /^[aeiouyndlstkcgmr]*$/.test(suf)) return true;
    }
    return false;
  }
  const COMPOUND = /^(unu|suyu|yagi|tozu|sosu|kabugu|salcasi|nisastasi|peyniri|sekeri|cicegi)$/;
  function autoComma(text, ings) {
    if (en()) return text;
    const raw = text.split(/\s+/).filter(Boolean);
    const tw = raw.map((w) => fold(w.replace(/[^\p{L}\p{N}]/gu, "")));
    const phrases = foodPhrases(ings);
    const items = [];
    for (let i = 0; i < tw.length;) {
      let hit = 0;
      for (const pw of phrases) {
        if (i + pw.length > tw.length) continue;
        let ok = true;
        for (let j = 0; j < pw.length && ok; j++) ok = j < pw.length - 1 ? tw[i + j] === pw[j] || stemHit(tw[i + j], pw[j]) && pw[j].length > 3 : stemHit(tw[i + j], pw[j]);
        if (ok) { hit = pw.length; break; }
      }
      if (hit) {
        const prev = items[items.length - 1];
        // "pirinç unu", "domates salçası" → tek malzeme
        if (prev && prev.end === i && (COMPOUND.test(tw[i]) || (hit === 1 && /[aeiou]s[iu]$/.test(tw[i]) && !/[aeiou]y[iu]$/.test(tw[i]) && phrases.some((pw) => pw.length === 1 && tw[i] === pw[0] + "s" + tw[i].slice(-1))))) prev.end = i + hit;
        else items.push({ start: i, end: i + hit });
        i += hit;
      } else i++;
    }
    for (let k = 1; k < items.length; k++) {
      if (items[k].start !== items[k - 1].end) continue; // arada "ve", "ile" ya da başka söz var
      const at = items[k - 1].end - 1;
      if (!/[,.;:]$/.test(raw[at])) raw[at] += ",";
    }
    return raw.join(" ");
  }
  const optKeep = (p, reply) => { pending = p; return { reply, hold: true }; };
  function optStart(s) {
    G.AureaDiet.optStart();
    const p = { kind: "optNew", stage: "meal", meal: null, id: null, items: [] };
    const m = whichMeal(s);
    if (m.key) { p.meal = m.key; p.stage = "name"; p.id = G.AureaDiet.optNew(m.key); return optKeep(p, T("ai.r.oMealSet", { meal: T("meal." + m.key) }) + " " + T("ai.r.oAskName")); }
    return optKeep(p, T("ai.r.oAskMeal"));
  }
  function optTimes(s) {
    if (/^(serbest|sınırsız|limitsiz|yok|geç|istediğim kadar|her gün|no limit|unlimited|free|skip)$/.test(s)) return "free";
    const x = s.replace(/(?:^|\s)(haftada|kez|kere|defa|sefer|gün|günlük|tane|times?|a week|per week|olsun)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    const v = x && x.split(" ").length <= 3 ? spokenNumber(x) : null;
    return v && v >= 1 && v <= 21 && Number.isInteger(v) ? v : null;
  }
  function optStep(p, s) {
    if (/^(iptal|iptal et|vazgeç|vazgeçtim|cancel)$/.test(s)) {
      if (p.id) G.AureaDiet.optRemove(p.meal, p.id);
      G.AureaDiet.optEnd();
      return { reply: T("ai.r.oCancelled") };
    }
    switch (p.stage) {
      case "meal": {
        const m = whichMeal(s);
        const key = m.key || (/^ara$/.test(s) ? "ara1" : null);
        if (!key) return optKeep(p, T("ai.r.oMealAgain"));
        p.meal = key; p.stage = "name"; p.id = G.AureaDiet.optNew(key);
        return optKeep(p, T("ai.r.oMealSet", { meal: T("meal." + key) }) + " " + T("ai.r.oAskName"));
      }
      case "name": {
        const x = cap(s.replace(/(?:^|\s)(seçeneğin adı|seçenek adı|adı|ismi|olsun)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim());
        if (!x) return optKeep(p, T("ai.r.oAskName"));
        p.name = x; G.AureaDiet.optSet(p.meal, p.id, { name: x }); p.stage = "times";
        return optKeep(p, T("ai.r.oAskTimes"));
      }
      case "times": {
        const v = optTimes(s);
        if (!v) return optKeep(p, T("ai.r.oTimesAgain"));
        G.AureaDiet.optSet(p.meal, p.id, { times: v === "free" ? null : v });
        p.times = v === "free" ? null : v; p.stage = "detail";
        return optKeep(p, (v === "free" ? T("ai.r.oFree") : T("ai.r.oTimes", { n: v })) + " " + T("ai.r.oAskDetail"));
      }
      case "detail": {
        if (/^(tamam )?(bu kadar|bitti|başka yok|yok|hepsi bu|that's it|done|no|none)$/.test(s)) {
          G.AureaDiet.optSet(p.meal, p.id, { detail: p.items.map((x) => "- " + x).join("\n") });
          p.stage = "more";
          return optKeep(p, cap(T("ai.r.oSaved", { meal: T("meal." + p.meal).toLocaleLowerCase(en() ? "en" : "tr"), name: N(p.name), times: p.times ? T("ai.r.oSavedTimes", { n: p.times }) : T("ai.r.oSavedFree"), n: p.items.length })) + " " + T("ai.r.oAskMore"));
        }
        // Sonuna "bu kadar" eklendiyse: maddeleri yaz ve bitir
        const endM = s.match(/\s+(?:tamam\s+)?(bu kadar|bitti|hepsi bu|that's it|done)$/);
        if (endM) s = s.slice(0, endM.index).trim();
        const got = enumItems(s, p.items.length + 1).map((x) => x.charAt(0).toLocaleLowerCase("tr") + x.slice(1));
        // "bir avokado" + sonra "iki domates": demek ki ilk cümledeki "bir" de numaraydı
        if (p.items.length === 1 && /^(iki|ikinci|2)\s/.test(s) && /^(bir|birinci|1)\s+\S/.test(p.items[0])) p.items[0] = p.items[0].replace(/^(bir|birinci|1)\s+/, "");
        p.items.push(...got);
        G.AureaDiet.optSet(p.meal, p.id, { detail: p.items.map((x) => "- " + x).join("\n") });
        if (endM) return optStep(p, "bu kadar");
        return optKeep(p, T("ai.r.oItems", { n: got.length }) + " " + T("ai.r.oAskMoreDetail"));
      }
      case "more": {
        const m = whichMeal(s);
        if (m.key) { p.meal = m.key; p.id = G.AureaDiet.optNew(m.key); p.items = []; p.stage = "name"; return optKeep(p, T("ai.r.oMealSet", { meal: T("meal." + m.key) }) + " " + T("ai.r.oAskName")); }
        if (YES.test(s)) { p.stage = "meal"; p.id = null; p.items = []; return optKeep(p, T("ai.r.oAskMeal")); }
        G.AureaDiet.optEnd();
        return { reply: T("ai.r.oDone") };
      }
    }
    return optKeep(p, T("ai.r.oAskMeal"));
  }

  // ---------- yeni tarif (adım adım) ----------
  const RN_DONE = /^(tamam )?(bu kadar|bitti|başka yok|yok|hepsi bu|bitirdim|bu kadar yeterli|that's it|that's all|done|no more|nothing else|none|no)$/;
  const RN_CANCEL = /^(tarifi )?(iptal|iptal et|vazgeç|vazgeçtim|kaydetme|cancel)$/;
  const RN_SKIP = /^(geç|atla|bilmiyorum|bilmiyorum geç|yok|boş|skip|pass|don't know)$/;
  const RN_UNDO = /^(geri al|sonuncuyu sil|sonuncusunu sil|son(uncu)? (malzemeyi|adımı|notu) sil|undo|delete the last one)$/;
  const ORD_N = { ilk: 1, birinci: 1, ikinci: 2, "üçüncü": 3, "dördüncü": 4, "beşinci": 5, "altıncı": 6, yedinci: 7, sekizinci: 8, dokuzuncu: 9, onuncu: 10, first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
  const rnKeep = (p, reply) => { pending = p; return { reply, hold: true }; };
  const rnTitle = (x) => x.split(" ").map((w) => w.replace(/^([("'“]*)(\S)/, (_, a, c) => a + c.toLocaleUpperCase(en() ? "en" : "tr"))).join(" ");
  // Malzemelerde yazıyla söylenen sayılar rakam olur: "iki su bardağı un" → "2 su bardağı un", "bir buçuk" → "1,5", "yarım" → "1/2", "iki üç diş" → "2-3 diş"
  const ING_U = { "sıfır": 0, bir: 1, iki: 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9 };
  const ING_T = { on: 10, yirmi: 20, otuz: 30, "kırk": 40, elli: 50, "altmış": 60, "yetmiş": 70, seksen: 80, doksan: 90 };
  function ingDigits(x) {
    if (en()) return x;
    const toks = x.split(/(\s+)/);
    const out = []; let nums = [], cur = null;
    const flushNum = () => { if (cur) nums.push(cur); cur = null; };
    const flush = () => {
      flushNum();
      if (nums.length) out.push(nums.map((c) => String(c.n) + (c.half ? ",5" : "")).join("-"));
      nums = [];
    };
    for (let i = 0; i < toks.length; i++) {
      const raw = toks[i];
      if (/^\s+$/.test(raw)) { if (!nums.length && !cur) out.push(raw); continue; }
      const w = lower(raw);
      const next = lower(toks[i + 2] || "");
      const isNum = (ING_U[w] !== undefined || ING_T[w] !== undefined || w === "yüz") && !(w === "bir" && /^(miktar|kaç|az|parça|şey|de|da)$/.test(next));
      if (isNum) {
        if (!cur) cur = { n: 0, h: false, t: false, u: false };
        if (w === "yüz") { if (cur.h || cur.t || (cur.u && cur.n > 9)) { flushNum(); cur = { n: 0, h: false, t: false, u: false }; } cur.n = (cur.n || 1) * 100; cur.h = true; cur.u = false; }
        else if (ING_T[w] !== undefined) { if (cur.t || cur.u) { flushNum(); cur = { n: 0, h: false, t: false, u: false }; } cur.n += ING_T[w]; cur.t = true; }
        else { if (cur.u) { flushNum(); cur = { n: 0, h: false, t: false, u: false }; } cur.n += ING_U[w]; cur.u = true; }
        continue;
      }
      if (w === "buçuk" && cur) { cur.half = true; continue; }
      if (nums.length || cur) { flush(); out.push(" "); }
      if (w === "yarım") out.push("1/2"); else if (w === "çeyrek") out.push("1/4"); else out.push(raw);
    }
    flush();
    return out.join("").replace(/\s+/g, " ").trim();
  }
  const rnClean = (x) => cap(x.replace(/^[\s,.:;-]+|[\s,;:-]+$/g, "").replace(/\s+/g, " ").trim());
  function recipeStart(s) {
    const name = s.replace(/(?:^|\s)(yeni|bir|tarif\S*|ekle\S*|oluştur\S*|yaz|gir|add|a|new|recipe|create|lütfen|please|adı|adında|isimli)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    const p = { kind: "recipeNew", stage: "name", d: { name: "", tags: null, rating: null, time: null, servings: null, count: null, ingredients: [], steps: [], notes: [] } };
    if (G.AureaRecipes.draftOpen) p.form = G.AureaRecipes.draftOpen(); // tarif formu açılır, bilgiler gözünün önünde yazılır
    if (name) { p.d.name = rnTitle(rnClean(name)); p.stage = "tags"; rnSync(p); return rnKeep(p, T("ai.r.rnName", { name: N(p.d.name) }) + " " + rnAskTags()); }
    return rnKeep(p, T("ai.r.rnStart"));
  }
  // "dört yıldız", "5", "beş üzerinden dört" → 1–5
  function rnStars(s) {
    const x = s.replace(/(?:^|\s)(beş üzerinden|5 üzerinden|out of (5|five))(?=$|\s)/g, " ").replace(/(?:^|\s)(yıldız\S*|puan\S*|stars?|olsun|ver|veriyorum|verelim|tam)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    const v = x ? (x.split(" ").length <= 3 ? spokenNumber(x) : null) : null;
    return v && v >= 1 && v <= 5 && Number.isInteger(v) ? v : null;
  }
  // Mevcut etiketlerden örnekler: "Mesela Çorba, Tatlı ya da Fit."
  function rnAskTags() {
    const ex = [...new Set(G.AureaRecipes.tags().filter((x) => x.tag !== "Fav").map((x) => x.label))].slice(0, 4).map(N);
    const l = ex.length > 1 ? ex.slice(0, -1).join(", ") + (en() ? " or " : " ya da ") + ex[ex.length - 1] : ex.join("");
    return T("ai.r.rnAskTags", { ex: l });
  }
  // "çorba ve fit", "tatlılar, favori" → mevcut etiketlerle eşleştir; yoksa yeni etiket
  function rnTags(s) {
    const all = G.AureaRecipes.tags();
    const parts = s.replace(/(?:^|\s)(etiket\S*|olsun|olarak|ekle|koy|tags?|please|lütfen)(?=$|\s)/g, " ")
      .split(/\s*(?:,|\sve\s|\sile\s|\sand\s|\sbir de\s)\s*/).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
    const out = [];
    for (const part of parts) {
      const fav = /^(fav|favori\S*|favourite|favorite\S*)$/.test(part) ? all.find((x) => x.tag === "Fav") : null;
      let hit = fav;
      if (!hit) {
        let best = 0;
        for (const x of all) { const sc = Math.min(score(part, x.label), score(x.label, part)); if (sc > best) { best = sc; hit = sc >= 0.99 ? x : hit; } }
        if (best < 0.99) hit = null;
      }
      const item = hit ? { tag: hit.tag, label: hit.label } : { tag: rnTitle(part), label: rnTitle(part), isNew: true };
      if (!out.some((o) => o.tag === item.tag)) out.push(item);
    }
    return out;
  }
  function rnDuration(s) {
    s = s.replace(/(?:^|\s)(sürüyor|sürer|kadar|yaklaşık|civarı|aşağı yukarı|about|around|takes)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    // "kırk beş dakika" (rakamsız, saatsiz)
    const mw = s.match(/^(.+?)\s*(dakika|dk|minutes?)$/);
    if (mw && !/\d|saat|hour/.test(mw[1])) { const v = spokenNumber(mw[1]); if (v) return Math.round(v); }
    if (/^(yarım saat|half an hour)$/.test(s)) return 30;
    // "bir saat on beş dakika", "bir buçuk saat", "kırk beş dakika"
    const wm = s.match(/^(.*?)\s*(saat|hours?)\s*(buçuk)?\s*(?:(.*?)\s*(dakika|dk|minutes?))?\s*(sürüyor|sürer|kadar)?$/);
    if (wm && !/\d/.test(wm[1] || "x")) {
      const hv = wm[1] ? spokenNumber(wm[1].replace(/buçuk/, "").trim()) : null;
      if (hv != null) {
        let t = hv * 60 + (/buçuk/.test(wm[1]) || wm[3] ? 30 : 0);
        if (wm[4]) { const mv = spokenNumber(wm[4]); if (mv != null) t += mv; }
        if (t > 0) return Math.round(t);
      }
    }
    const h = s.match(/(\d+(?:[.,]\d+)?)(\s+buçuk)?\s*(saat|hours?|hrs?)/);
    const m = s.match(/(\d+)\s*(dakika|dk|min\S*)/);
    let t = 0;
    if (h) t += (+h[1].replace(",", ".") + (h[2] ? 0.5 : 0)) * 60;
    if (/saat buçuk/.test(s)) t += 30;
    if (m) t += +m[1];
    if (!h && !m) { const v = spokenNumber(s); if (v != null) t = /saat|hour/.test(s) ? v * 60 : v; }
    return t > 0 && t < 2000 ? Math.round(t) : null;
  }
  // "malzemelere tuz ekle", "yapılışa 3. adım olarak fırını ısıt ekle", "notlara … ekle", "süreyi 40 dakika yap"
  function rnEdit(p, s) {
    const d = p.d;
    // Komut sayılması için "ekle/yaz" ile bitmeli ("malzemelere yağ ekleyin" bir adım cümlesidir)
    const isCmd = /(?:^|\s)(ekle|ekler misin|ekleyebilir misin|ekleyelim|yaz|yazar mısın|yazalım)$/.test(s) || /^(add|please add) /.test(s);
    const strip = (re) => rnClean(s.replace(re, " ").replace(/\s+/g, " ").trim()
      .replace(/(?:\s+(?:de|da|olarak))?\s*(?:ekle|ekler misin|ekleyebilir misin|ekleyelim|yaz|yazar mısın|yazalım)$/, "")
      .replace(/^(?:bir de|ayrıca|please add|add|olarak)\s+/, "").replace(/^olarak\s+/, "")
      .replace(/\s+(?:to the|to|as)$/, ""));
    if (isCmd && /(etiketlere|etiket olarak|etiketine|to (the )?tags)/.test(s)) {
      const got = rnTags(strip(/(etiketlere|etiket olarak|etiketine|(?:to )?(?:the )?tags)/g).toLocaleLowerCase("tr"));
      if (!got.length) return null;
      d.tags = [...new Set([...(d.tags || []), ...got.map((x) => x.tag)])];
      return T("ai.r.rnTagsAdded", { tags: joinList(got.map((x) => N(x.label))) });
    }
    if (isCmd && /(malzemelere|malzeme listesine|malzemeler kısmına|malzemeye|to (the )?ingredients)/.test(s)) {
      const x = strip(/(malzemelere|malzeme listesine|malzemeler kısmına|malzemeye|(?:to )?(?:the )?ingredients)/g);
      if (!x) return null;
      const xs = (multi(x) || [x]).map((y) => rnClean(ingDigits(y)));
      d.ingredients.push(...xs);
      return T("ai.r.rnIngAdded", { item: joinList(xs) });
    }
    if (isCmd && /(yapılışa|yapılış kısmına|yapılışına|yapılışlara|adımlara|tarifin yapılışına|to (the )?steps)/.test(s)) {
      let pos = null;
      const pm = s.match(/(\d+)\s*\.?\s*(adım|step)/) || null;
      const om = Object.keys(ORD_N).find((k) => new RegExp("(?:^|\\s)" + k + " (adım|step)").test(s));
      if (pm) pos = +pm[1]; else if (om) pos = ORD_N[om];
      const x = strip(/(yapılışa|yapılış kısmına|yapılışına|yapılışlara|adımlara|tarifin yapılışına|(?:to )?(?:the )?steps|\d+\s*\.?\s*(?:adım|step)\S*|(?:ilk|birinci|ikinci|üçüncü|dördüncü|beşinci|altıncı|yedinci|sekizinci|dokuzuncu|onuncu|first|second|third|fourth|fifth) (?:adım|step)\S*)/g);
      if (!x) return null;
      const i = pos ? Math.min(Math.max(pos - 1, 0), d.steps.length) : d.steps.length;
      const xc = autoComma(x, d.ingredients);
      d.steps.splice(i, 0, xc);
      return T("ai.r.rnStepAdded", { n: i + 1, text: xc });
    }
    if (isCmd && /(notlara|not kısmına|notlar kısmına|(?:^|\s)nota(?=$|\s)|to (the )?notes)/.test(s)) {
      const x = strip(/(notlara|not kısmına|notlar kısmına|nota|(?:to )?(?:the )?notes)/g);
      if (!x) return null;
      const xs = (multi(x) || [x]).map(rnClean);
      d.notes.push(...xs);
      return T("ai.r.rnNoteAdded", { text: joinList(xs) });
    }
    if (/^(süreyi|süre|tarifin süresini|change the time|set the time|the time)/.test(s) && /(yap|olsun|değiştir|make|change|set)/.test(s)) { const t = rnDuration(s); if (t) { d.time = t; return T("ai.r.rnSetTime", { n: t }); } }
    if (/^(puanı|puanını|puan|yıldızı|yıldız sayısını|tarifin puanını|change the rating|set the rating|rating)/.test(s) && /(yap|olsun|değiştir|ver|make|change|set)/.test(s)) {
      const v = rnStars(s.replace(/(?:^|\s)(puanı|puanını|yıldızı|sayısını|tarifin|yap|değiştir|make|change|set|the|rating|to)(?=$|\s)/g, " "));
      if (v) { d.rating = v; return T("ai.r.rnSetRating", { n: v }); }
    }
    if (/^(porsiyonu|porsiyon sayısını|porsiyon|change the servings|set the servings|servings)/.test(s) && /(yap|olsun|değiştir|make|change|set)/.test(s)) { const v = spokenNumber(s); if (v) { d.servings = Math.round(v); return T("ai.r.rnSetServ", { n: d.servings }); } }
    if (/^(adını|adı|ismini|ismi|tarifin adını|tarifin adı|change the name|rename)/.test(s) && /(yap|olsun|değiştir|make|change|set)/.test(s)) {
      const x = rnClean(s.replace(/(?:^|\s)(tarifin|adını|adı|ismini|ismi|yap|olsun|değiştir|olarak|change|the|name|to|make|set)(?=$|\s)/g, " "));
      if (x) { d.name = rnTitle(x); return T("ai.r.rnSetName", { name: N(d.name) }); }
    }
    return null;
  }
  function rnAsk(p) {
    const d = p.d;
    if (p.stage === "ing") return d.count && d.ingredients.length === d.count ? T("ai.r.rnIngReached", { n: d.count }) : T("ai.r.rnAskIng", { n: d.ingredients.length + 1 });
    if (p.stage === "steps") return T("ai.r.rnAskStep", { n: d.steps.length + 1 });
    if (p.stage === "notes") return T("ai.r.rnAskMoreNotes");
    if (p.stage === "confirm") return T("ai.r.rnConfirm");
    return "";
  }
  // Sadece sayı mı söylendi ("4", "dört", "4 kişilik", "5 malzeme var")
  function rnNum(s) {
    const rest = s.replace(/(?:^|\s)(tane|malzeme\S*|adet|kadar|var|yaklaşık|civarı|kişilik|kişi|porsiyon\S*|about|around|servings?|ingredients?|people)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    if (!rest) return null;
    const v = spokenNumber(rest);
    if (v == null) return null;
    return /^\d+([.,]\d+)?$/.test(rest) || !/\d/.test(rest) ? v : null;
  }
  const rnSync = (p) => { if (p.form && G.AureaRecipes.draftSet) G.AureaRecipes.draftSet(p.d, p.scroll || p.stage); };
  function recipeStep(p, s) {
    const r = recipeStep0(p, s);
    if (pending === p) rnSync(p);
    return r;
  }
  function recipeStep0(p, s) {
    const d = p.d;
    if (RN_CANCEL.test(s)) { if (p.form) G.AureaRecipes.draftClose(); if (p.editId) G.AureaRecipes.open(p.editId); return { reply: T(p.editId ? "ai.r.reCancelled" : "ai.r.rnCancelled") }; }
    if (p.stage === "edit") { const e = rnEdit(p, s); return e ? rnKeep(p, e + " " + T("ai.r.reMore")) : recipeEditStep(p, s); }
    // Ekleme/düzeltme komutları (malzemeler sorulmaya başladıktan sonra her yerde)
    if (p.stage !== "name") {
      const e = rnEdit(p, s);
      if (e) return rnKeep(p, e + " " + (rnAsk(p) || T("ai.r.rnContinue")));
    }
    if (RN_UNDO.test(s) && ["ing", "steps", "notes"].includes(p.stage)) {
      const arr = p.stage === "ing" ? d.ingredients : p.stage === "steps" ? d.steps : d.notes;
      const x = arr.pop();
      return rnKeep(p, (x ? T("ai.r.rnUndone", { item: x }) : T("ai.r.rnNothing")) + " " + rnAsk(p));
    }
    switch (p.stage) {
      case "name": {
        const x = rnClean(s.replace(/(?:^|\s)(tarifin adı|adı|ismi|adını|olsun|the name is|it's called|called)(?=$|\s)/g, " "));
        if (!x) return rnKeep(p, T("ai.r.rnStart"));
        d.name = rnTitle(x); p.stage = "tags";
        return rnKeep(p, T("ai.r.rnName", { name: N(d.name) }) + " " + rnAskTags());
      }
      case "tags": {
        if (RN_SKIP.test(s) || /^(etiket yok|etiketsiz|no tags?|none)$/.test(s)) { d.tags = []; p.stage = "rating"; return rnKeep(p, T("ai.r.rnNoTags") + " " + T("ai.r.rnAskRating")); }
        const got = rnTags(s);
        if (!got.length) return rnKeep(p, rnAskTags());
        d.tags = got.map((x) => x.tag);
        p.stage = "rating";
        return rnKeep(p, T("ai.r.rnTags", { tags: joinList(got.map((x) => N(x.label) + (x.isNew ? " " + T("ai.r.rnNewTag") : ""))) }) + " " + T("ai.r.rnAskRating"));
      }
      case "rating": {
        if (RN_SKIP.test(s) || /^(puan yok|puansız|puanlamayalım|sonra puanlarım|no rating|later)$/.test(s)) { p.stage = "time"; return rnKeep(p, T("ai.r.rnNoRating") + " " + T("ai.r.rnAskTime")); }
        const v = rnStars(s);
        if (!v) return rnKeep(p, T("ai.r.rnRatingAgain"));
        d.rating = v; p.stage = "time";
        return rnKeep(p, T("ai.r.rnRating", { n: v }) + " " + T("ai.r.rnAskTime"));
      }
      case "time": {
        if (!RN_SKIP.test(s)) { const t = s.split(" ").length <= 7 ? rnDuration(s) : null; if (!t) return rnKeep(p, T("ai.r.rnTimeAgain")); d.time = t; }
        p.stage = "serv";
        return rnKeep(p, T("ai.r.rnAskServ"));
      }
      case "serv": {
        if (!RN_SKIP.test(s)) { const v = rnNum(s); if (!v || v > 100) return rnKeep(p, T("ai.r.rnNumAgain", { q: T("ai.r.rnAskServ") })); d.servings = Math.round(v); }
        p.stage = "count";
        return rnKeep(p, T("ai.r.rnAskCount"));
      }
      case "count": {
        if (!RN_SKIP.test(s)) { const v = rnNum(s); if (!v || v > 100) return rnKeep(p, T("ai.r.rnNumAgain", { q: T("ai.r.rnAskCount") })); d.count = Math.round(v); }
        p.stage = "ing";
        return rnKeep(p, T("ai.r.rnIngStart") + " " + rnAsk(p));
      }
      case "ing": {
        if (RN_DONE.test(s)) { p.stage = "steps"; return rnKeep(p, T("ai.r.rnIngDone", { n: d.ingredients.length }) + " " + rnAsk(p)); }
        (multi(s) || [s]).forEach((x) => d.ingredients.push(rnClean(ingDigits(x))));
        return rnKeep(p, T("ai.r.ok") + " " + rnAsk(p));
      }
      case "steps": {
        if (RN_DONE.test(s)) { p.stage = "notes"; return rnKeep(p, T("ai.r.rnStepsDone", { n: d.steps.length }) + " " + T("ai.r.rnAskNotes")); }
        const many = multiSteps(s);
        if (many) { many.forEach((x) => d.steps.push(rnClean(autoComma(x, d.ingredients)))); return rnKeep(p, T("ai.r.ok") + " " + rnAsk(p)); }
        // "1. adım soğanı kavur", "ikinci adım: …" → baştaki numara atılır, söylenen sıraya yazılır
        let pos = null, x = s;
        const pm = x.match(/^(\d+)\s*\.?\s*(adım\S*|step)\s*[:,]?\s*/);
        const om = x.match(new RegExp("^(" + Object.keys(ORD_N).join("|") + ")\\s+(adım\\S*|step)\\s*[:,]?\\s*"));
        if (pm) { pos = +pm[1]; x = x.slice(pm[0].length); } else if (om) { pos = ORD_N[om[1]]; x = x.slice(om[0].length); }
        x = rnClean(autoComma(x, d.ingredients));
        if (!x) return rnKeep(p, rnAsk(p));
        const i = pos ? Math.min(Math.max(pos - 1, 0), d.steps.length) : d.steps.length;
        d.steps.splice(i, 0, x);
        return rnKeep(p, T("ai.r.ok") + " " + rnAsk(p));
      }
      case "notes": {
        if (RN_DONE.test(s)) { p.stage = "confirm"; return rnKeep(p, rnAsk(p)); }
        (multi(s) || [s]).forEach((x) => d.notes.push(rnClean(x)));
        return rnKeep(p, T("ai.r.rnNoteOk") + " " + rnAsk(p));
      }
      case "confirm": {
        if (YES.test(s) || /^(bitti|tamam|kaydet|hepsi bu|evet bitti|done|save)$/.test(s)) {
          if (p.form && G.AureaRecipes.draftIsOpen()) {
            // Formdan kaydet (formda elle değiştirdiklerin de kaydedilir); kayıttan sonra kart açılır
            rnSync(p);
            G.AureaRecipes.draftSave().then((id) => { recipeCtx = { id, step: -1, at: Date.now() }; });
          } else {
            const id = G.AureaRecipes.add({ name: d.name, tags: d.tags || [], rating: d.rating || 0, time: d.time, servings: d.servings, ingredients: d.ingredients, steps: d.steps, notes: d.notes.join("\n") });
            G.AureaRecipes.open(id);
            recipeCtx = { id, step: -1, at: Date.now() };
          }
          return { reply: T("ai.r.rnSaved", { name: N(d.name), ing: d.ingredients.length, steps: d.steps.length }) };
        }
        if (NO.test(s)) return rnKeep(p, T("ai.r.rnWhatToAdd"));
        return rnKeep(p, T("ai.r.rnEditHelp"));
      }
    }
    return rnKeep(p, rnAsk(p));
  }

  // ---------- tarif etiketleri: "salatada neler var", "çorba etiketinde hangi tarifler var" ----------
  const TAG_Q = /(etiketini aç|etiketini göster|etiketi aç|etiketine git|tariflerini aç|tariflerini göster|tariflerini say|tariflerini oku|tarifleri aç|tarifleri göster|tarifleri say|neler var|ne var|hangi tarif|hangileri|tarifler neler|tarifleri neler|tarifleri say|tarifleri oku|tarifleri göster|neler bulunuyor|which recipes|what recipes|what's in|what is in|show me|list)/;
  const TAG_FILL = /^(tarif\S*|etiket\S*|kategori\S*|neler|ne|var|hangi|hangileri|listesi\S*|göster\S*|goster\S*|aç\S*|ac|acar|acsana|say\S*|oku\S*|söyle\S*|soyle\S*|bana|kısm\S*|kism\S*|bölüm\S*|bolum\S*|sayfa\S*|lütfen|lutfen|misin|mısın|musun|bakalım|bi|bir|şu|şunu|şey|deki|daki|teki|taki|please|can|you|open|section|page|under|from|recipes?|on|of|for|to|go|tab|category|içinde\S*|icinde\S*|mi|mı|olan|bulunuyor|git|gidelim|recipes?|in|which|what|what's|are|is|there|show|me|tag|my|the|list|do|i|have)$/;
  // "işi" ~ "işlerinde", "yemeği" ~ "yemeklerinde": iyelik eki düşünce kök eşleşsin
  const tagWordMatch = (w, t) => wordMatch(w, t) || (t.length >= 3 && /[iu]$/.test(t) && w.startsWith(t.slice(0, -1).replace(/g$/, "")) && t.length - 1 >= 2);
  function tagIntent(s) {
    if (!TAG_Q.test(s)) return null;
    const explicit = /(tarif|etiket|recipe|tag)/.test(s);
    if (!explicit && /(kahvaltı|akşam|öğle|ara öğün|atıştır|bugün|yarın|dün|breakfast|dinner|lunch|snack|today|tomorrow)/.test(s)) return null; // diyet/takvim sorusu
    const ws = words(s);
    let best = null, bestLen = 0;
    for (const x of G.AureaRecipes.tags()) {
      const lw = words(x.label).concat(x.tag === "Fav" ? ["favori", "favorilerim", "favorite"] : []);
      const labelWords = words(x.label);
      if (!labelWords.length) continue;
      const all = labelWords.every((t) => ws.some((w) => tagWordMatch(w, t))) || (x.tag === "Fav" && ws.some((w) => /^(fav|favori|favorite|favourite)/.test(w)));
      if (all && labelWords.length > bestLen) { best = x; bestLen = labelWords.length; }
    }
    if (!best) return null;
    // Etiketten başka bir şey söylendiyse ("mercimek çorbasında neler var") bu bir tarif sorusu
    const lab = words(best.label);
    const rest = ws.filter((w) => !lab.some((t) => tagWordMatch(w, t)) && !TAG_FILL.test(w) && !(best.tag === "Fav" && /^(fav|favori|favorite|favourite)/.test(w)));
    if (rest.length) return null;
    const names = G.AureaRecipes.showTag(best.tag);
    const tag = N(best.label);
    if (!names.length) return { reply: T("ai.r.tagEmpty", { tag }) };
    const MAX = 15;
    const list = names.slice(0, MAX).map(N);
    const more = names.length - list.length;
    return { reply: T("ai.r.tagList", { tag, n: names.length, items: joinList(list) }) + (more > 0 ? " " + T("ai.r.tagMore", { n: more }) : "") };
  }

  // ---------- su takibi ----------
  const W_NUM = { yarım: 0.5, bir: 1, iki: 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, half: 0.5 };
  // Söylenen miktarı ml'ye çevirir: "2 bardak", "yarım litre", "bir buçuk litre", "330 ml", "bir şişe"
  function waterAmount(s) {
    const glass = G.AureaWater.glass();
    const num = (chunk) => {
      const ws = chunk.trim().split(/\s+/).filter(Boolean).slice(-4);
      for (let i = 0; i < ws.length; i++) {
        const part = ws.slice(i).join(" ");
        const half = /\s*buçuk$/.test(part) ? 0.5 : 0;
        const core = part.replace(/\s*buçuk$/, "");
        if (/^\d+(?:[.,]\d+)?$/.test(core)) return +core.replace(",", ".") + half;
        if (W_NUM[core] !== undefined) return W_NUM[core] + half;
        const n = spokenNumber(core);
        if (n != null && /^[a-zçğıöşü\s]+$/.test(core)) return n + half;
      }
      return null;
    };
    let m = s.match(/^(.*?)\s*(ml|mililitre|cc)(?=$|\s)/);
    if (m) { const n = num(m[1]); if (n) return Math.round(n); }
    m = s.match(/^(.*?)\s*(litre|lt|l|liter|liters|litres)(?=$|\s)/);
    if (m) { const n = num(m[1]); if (n) return Math.round(n * 1000); if (/yarım|half/.test(m[1])) return 500; }
    m = s.match(/^(.*?)\s*(büyük şişe|big bottle)/);
    if (m) return Math.round((num(m[1]) || 1) * 1000);
    m = s.match(/^(.*?)\s*(şişe|bottle)/);
    if (m) return Math.round((num(m[1]) || 1) * 500);
    m = s.match(/^(.*?)\s*(bardak\S*|glass(?:es)?|cups?)(?=$|\s)/);
    if (m) return Math.round((num(m[1]) || 1) * glass);
    m = s.match(/(\d{2,4})(?=\s|$)/);
    if (m && +m[1] >= 50 && +m[1] <= 3000) return +m[1];
    return null;
  }
  function waterIntent(s) {
    if (!/(?:^|\s)(su|suyu|suyumu|sudan|water)(?=$|\s)/.test(s)) return null;
    if (/(lira|tl|₺|euro|dolar|fatura|bill|faturası)/.test(s)) return null; // "su faturası" bir gider
    const W = G.AureaWater, L = (ml) => (ml >= 1000 ? `${N(String(+(ml / 1000).toFixed(2)).replace(".", en() ? "." : ","))} ${en() ? "liters" : "litre"}` : `${ml} ml`);
    const today = () => W.today();
    // hedef
    if (/(hedef|goal|target)/.test(s)) {
      const ml = waterAmount(s.replace(/hedef\S*/g, " "));
      if (ml == null) { const d = today(); return { reply: T("ai.r.wToday", { total: L(d.total), goal: L(d.goal), rest: d.total >= d.goal ? T("ai.r.wRestDone") : T("ai.r.wRestLeft", { left: L(d.goal - d.total) }) }) }; }
      return W.setGoal(ml) ? { reply: T("ai.r.wGoal", { goal: L(ml) }) } : { reply: T("ai.r.wGoalBad") };
    }
    // geri al
    if (/(?:^|\s)\S*(sil|kaldır|geri al|iptal|yanlış|undo|remove|delete)\S*(?=$|\s)/.test(s)) {
      const ml = W.undo();
      if (ml == null) return { reply: T("ai.r.wNone") };
      return { reply: T("ai.r.wUndo", { ml: L(ml), total: L(today().total) }) };
    }
    // sorgu
    if (/(ne kadar|kaç|how much|how many|toplam|durum)/.test(s) && /(içtim|içmişim|içtin|içtik|bugün|today|drank|drunk|drink)/.test(s) && !/(ekle|add)/.test(s)) {
      const d = today();
      return { reply: T("ai.r.wToday", { total: L(d.total), goal: L(d.goal), rest: d.total >= d.goal ? T("ai.r.wRestDone") : T("ai.r.wRestLeft", { left: L(d.goal - d.total) }) }) };
    }
    // ekleme
    if (!/(içtim|içtik|içiyorum|içmiş|ekle|kaydet|yaz|drank|drink|had|add|log)/.test(s)) return null;
    const ml = waterAmount(s);
    if (ml == null) { pending = { kind: "waterAsk" }; return { reply: T("ai.r.wHow") }; }
    const total = W.add(ml);
    if (total == null) return { reply: T("ai.r.wHow") };
    const goal = today().goal;
    return { reply: total >= goal ? T("ai.r.wAddedDone", { ml: L(ml), total: L(total) }) : T("ai.r.wAdded", { ml: L(ml), total: L(total), left: L(goal - total) }) };
  }

  // ---------- giderler ----------
  const CUR_RE = /(?:^|\s|\d)(lira\S*|tl|₺|türk lirası|euro\S*|avro\S*|€|dolar\S*|dollars?|\$|usd|sterlin\S*|pounds?|£|bucks)(?=$|\s|[.,!?])/;
  const FIN_CAT = [["market", /(market|migros|bim|a101|şok|carrefour|manav|kasap|fırın|ekmek|alışveriş|grocer)/], ["yemek", /(kahve|yemek|restoran|cafe|kafe|starbucks|döner|pizza|burger|tatlıcı|sipariş|yemeksepeti|getir|coffee|lunch|dinner|food)/],
    ["fatura", /(fatura|elektrik|doğalgaz|internet|telefon|aidat|bill)/], ["kira", /(kira|rent)/], ["ulasim", /(taksi|uber|otobüs|metro|benzin|akaryakıt|yol|bilet|ulaşım|istanbulkart|taxi|bus|fuel)/],
    ["giyim", /(kıyafet|elbise|ayakkabı|zara|mango|giyim|pantolon|kazak|çanta|clothes|shoes)/], ["saglik", /(eczane|ilaç|doktor|hastane|diş|vitamin|pharmacy|doctor)/],
    ["bakim", /(kuaför|makyaj|kozmetik|cilt|bakım|sephora|gratis|watsons|manikür|epilasyon|parfüm|skincare|makeup)/], ["eglence", /(sinema|konser|eğlence|bar|oyun|tiyatro|cinema|concert)/],
    ["abonelik", /(netflix|spotify|abonelik|youtube|icloud|disney|prime|subscription)/], ["hediye", /(hediye|gift)/], ["egitim", /(kurs|eğitim|okul|kitap|course|book)/], ["ev", /(ev için|mobilya|ikea|dekorasyon|temizlik|home)/]];
  const BIG = { bir: 1, iki: 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, "kırk": 40, elli: 50, "altmış": 60, "yetmiş": 70, seksen: 80, doksan: 90 };
  function moneyAmount(s) {
    let m = s.match(/(\d[\d.,]*)\s*(bin|k)?(?=\s|$|[₺$€£a-zçğıöşü])/);
    if (m) {
      let v = m[1].replace(/[.,]$/, "");
      v = /[.,]\d{1,2}$/.test(v) ? v.replace(/[.,](?=\d{3})/g, "").replace(",", ".") : v.replace(/[.,]/g, "");
      let n = parseFloat(v);
      if (m[2]) n *= 1000;
      return n > 0 ? n : null;
    }
    // yazıyla: "iki bin beş yüz", "yüz elli"
    let total = 0, cur = 0, any = false;
    for (const w of s.split(/\s+/)) {
      if (BIG[w] !== undefined) { cur += BIG[w]; any = true; }
      else if (w === "yüz") { cur = (cur || 1) * 100; any = true; }
      else if (w === "bin") { total += (cur || 1) * 1000; cur = 0; any = true; }
      else if (any) break;
    }
    total += cur;
    return any && total > 0 ? total : null;
  }
  function financeIntent(s) {
    const F = G.AureaFinance;
    const hasCur = CUR_RE.test(s);
    // sorgular
    if (/(ne kadar|kaç|how much|toplam)/.test(s) && !hasCur) {
      if (/(biriktir|birikim|kenara|saved|savings)/.test(s)) {
        const tot = F.saved(), goal = F.goal();
        return { reply: T("ai.r.finSaved", { total: F.money(tot) }) + (goal > tot ? " " + T("ai.r.finGoal", { goal: F.money(goal), left: F.money(goal - tot) }) : "") };
      }
      if (/(harca|gider|spent|spend)/.test(s)) {
        const m = F.month();
        if (!m.exp && !m.save) return { reply: T("ai.r.finNone") };
        return { reply: T("ai.r.finMonth", { exp: F.money(m.exp), save: F.money(m.save - m.use) }) + (m.top[0] ? " " + T("ai.r.finTop", { cat: m.top[0].label.toLocaleLowerCase(en() ? "en" : "tr"), v: F.money(m.top[0].v) }) : "") };
      }
      return null;
    }
    let type = null;
    if (/(birikimden|birikimimden|from (my )?savings)/.test(s) && /(çektim|kullandım|aldım|harcadım|took|used)/.test(s)) type = "use";
    else if (/(kenara|biriktirdim|birikime|birikimime|kumbara|set aside|put aside|saved|savings)/.test(s)) type = "save";
    else if (/(maaş|gelir|kazandım|yattı|ödeme aldım|harçlık|income|salary|earned|got paid)/.test(s)) type = "inc";
    else if (/(harcadım|harcadık|ödedim|ödedik|verdim|aldım|tuttu|gitti|masraf|gider|spent|paid|bought|cost)/.test(s)) type = "exp";
    if (!type || (!hasCur && !/(harcadım|ödedim|kenara|biriktirdim|maaş|spent|paid)/.test(s))) return null;
    const amount = moneyAmount(s);
    if (!amount) return { reply: T("ai.r.finHow") };
    const cat = type === "exp" ? ((FIN_CAT.find(([, re]) => re.test(s)) || ["diger"])[0]) : "";
    // not: para ve fiil dışındaki kelimeler ("markete", "kahveye")
    const note = cap(s.replace(/\d[\d.,]*\s*(bin|k)?/g, " ").replace(CUR_RE, " ").replace(/(?:^|\s)(harcadım|harcadık|ödedim|ödedik|verdim|aldım|tuttu|gitti|kenara|attım|koydum|biriktirdim|birikime|birikimden|çektim|kullandım|maaşım|maaş|yattı|gelir|ekle|kaydet|bugün|lira|tl|için|bir|i|spent|paid|on|at|for|set|aside|saved|got|my|the|aurea)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim());
    // "markete" → "Market", "taksiye" → "Taksi", "su faturasına" → "Su faturası"; sayı kelimeleri atılır
    const allCat = (w) => FIN_CAT.some(([, re]) => re.test(w));
    const clean = note.split(" ").filter((w) => BIG[lower(w)] === undefined && !/^(yüz|bin)$/i.test(w)).map((w) => {
      const lw = lower(w);
      for (const re of [/(?:y|n)[ae]$/, /[ae]$/]) { const st = lw.replace(re, ""); if (st !== lw && st.length >= 3 && (allCat(st) || (re.source.startsWith("(?:y|n)") && /s[ıiuü]$/.test(st)))) return w.slice(0, st.length); }
      return w;
    }).join(" ").trim();
    const x = F.add({ type, amount, cat, note: clean.length > 1 && clean.length < 40 ? cap(clean) : "" });
    if (!x) return { reply: T("ai.r.finHow") };
    const m = F.month();
    const amt = F.money(amount);
    if (type === "exp") return { reply: T("ai.r.finExp", { amount: amt, cat: F.cats().find((c) => c.c === cat).label.toLocaleLowerCase(en() ? "en" : "tr"), total: F.money(m.exp) }) };
    if (type === "inc") return { reply: T("ai.r.finInc", { amount: amt, total: F.money(m.inc) }) };
    return { reply: T(type === "save" ? "ai.r.finSave" : "ai.r.finUse", { amount: amt, total: F.money(F.saved()) }) };
  }

  // ---------- malzemeye göre tarif filtresi ----------
  // "soğansız ve sarımsaksız tarifler" · "içinde soğan olmayan tarifler" · "tavuklu tarifler" · "recipes without garlic"
  const NOT_SUF = /^(\S{2,}?)(sız|siz|suz|süz)$/;
  const NOT_WORD = /^(siz|hangisiz|sensiz|bensiz|onsuz|sebepsiz|nedensiz)$/;
  // Tarifler iki dilde yazılabildiği için sık malzemelerin karşılıkları
  const ING_SYN = [["soğan", "onion", "onions", "shallot"], ["sarımsak", "garlic"], ["süt", "milk"], ["şeker", "sugar"], ["tavuk", "chicken"], ["patates", "potato", "potatoes"],
    ["un", "flour"], ["yumurta", "egg", "eggs"], ["tereyağı", "butter"], ["peynir", "cheese", "feta", "mozzarella", "parmesan", "cheddar"], ["domates", "tomato", "tomatoes"],
    ["biber", "pepper", "peppers"], ["mantar", "mushroom", "mushrooms"], ["et", "beef", "meat"], ["kıyma", "mince", "minced", "ground beef"], ["pirinç", "rice"],
    ["makarna", "pasta", "noodle", "noodles"], ["yoğurt", "yogurt", "yoghurt"], ["krema", "cream"], ["tuz", "salt"], ["limon", "lemon"], ["havuç", "carrot", "carrots"],
    ["fıstık", "peanut", "peanuts"], ["fındık", "hazelnut", "hazelnuts"], ["ceviz", "walnut", "walnuts"], ["badem", "almond", "almonds"], ["bal", "honey"], ["balık", "fish", "salmon", "tuna", "levrek", "somon", "çipura", "hamsi", "ton balığı", "palamut", "uskumru", "alabalık"],
    ["karides", "shrimp", "prawn", "prawns"], ["kabak", "zucchini", "courgette"], ["patlıcan", "eggplant", "aubergine"], ["ıspanak", "spinach"], ["mısır", "corn"],
    ["nohut", "chickpea", "chickpeas"], ["mercimek", "lentil", "lentils"], ["fasulye", "bean", "beans"], ["zeytinyağı", "olive oil"], ["çikolata", "chocolate", "cocoa", "kakao"],
    ["muz", "banana"], ["elma", "apple"], ["avokado", "avocado"], ["salatalık", "cucumber"], ["brokoli", "broccoli"], ["susam", "sesame", "tahin", "tahini"]];
  function ingAlts(q) {
    const f = fold(q).trim();
    const row = ING_SYN.find((r) => r.some((x) => fold(x) === f));
    return row ? row : [q];
  }
  const SYN_KEYS = new Set(ING_SYN.flat().map(fold));
  // Malzeme satırında bu malzeme geçiyor mu? (tam kelime ya da Türkçe ek: "soğanları", "sarımsaklı", "onions")
  function lineHas(line, q) {
    const core = ingCore(line);
    const flat = " " + core.join(" ") + " ";
    return ingAlts(q).some((a) => {
      const fa = fold(a).trim();
      if (fa.includes(" ")) return flat.includes(" " + fa + " ") || flat.includes(" " + fa + "s ");
      return core.some((c) => c === fa || (stemHit(c, fa) && !SYN_KEYS.has(c)));
    });
  }
  function ingFilterIntent(s) {
    if (!/(tarif|recipe|yemek|yemeği|yemekler)/.test(s)) return null;
    const clean = s.replace(/[?.!,']/g, " ").replace(/\s+/g, " ").trim();
    let without = [], withs = [];
    // "-sız/-siz/-suz/-süz" ekli kelimeler
    for (const w of clean.split(" ")) {
      const m = w.match(NOT_SUF);
      if (m && !NOT_WORD.test(w)) without.push(m[1]);
    }
    const parts = (txt) => txt.split(/\s+(?:ve|veya|ya da|ile|and|or)\s+|\s*,\s*/).map((x) => x.replace(/(?:^|\s)(içinde|içerisinde|tarifler\S*|tarif\S*|yemek\S*|hangi|bana|olan|recipes?|which|the|any|me|show|list)(?=$|\s)/g, " ").trim()).filter(Boolean);
    // "soğan ve sarımsak olmayan / içermeyen / bulunmayan / geçmeyen"
    let m = clean.match(/(?:^|\s)((?:(?!olmayan|içermeyen|bulunmayan|geçmeyen|kullanılmayan)\S+\s?)+?)\s*(?:olmayan|içermeyen|bulunmayan|geçmeyen|kullanılmayan)(?=$|\s)/);
    if (m) without.push(...parts(m[1].replace(/^.*?(?:tarif\S*|içinde|içerisinde)\s+/, "").split(/(?:^|\s)(?:olan|içeren|bulunan|geçen|kullanılan)(?:\s+(?:ve|ama|and))?\s+/).pop()));
    m = clean.match(/(?:without|no)\s+(.+?)(?=\s+(?:recipes?|please)|$)/);
    if (m && /recipe/.test(clean)) without.push(...parts(m[1]));
    // "tavuk olan / içeren / bulunan" · "with chicken"
    m = clean.match(/(?:^|\s)((?:(?!olan|içeren|bulunan|geçen|kullanılan)\S+\s?)+?)\s*(?:içeren|bulunan|geçen|kullanılan|olan)(?=$|\s)/);
    if (m) withs.push(...parts(m[1].replace(/^.*?(?:tarif\S*|içinde|içerisinde)\s+/, "")));
    m = clean.match(/(?:^|\s)with\s+(.+?)(?=\s+(?:recipes?|please|in it)|$)/);
    if (m && /recipe/.test(clean)) withs.push(...parts(m[1]));
    const list = G.AureaRecipes.list();
    const has = (r, q) => (r.ingredients || []).filter((x) => !isSub(x)).some((line) => lineHas(line, q));
    // "-lı/-li/-lu/-lü" ekli kelimeler ("tavuklu tarifler"): sadece gerçekten bir tarifte geçen malzemeyse
    if (!without.length && !withs.length) {
      for (const w of clean.split(" ")) {
        const k = w.match(/^(\S{2,}?)(lı|li|lu|lü)$/);
        if (k && list.some((r) => has(r, k[1]))) withs.push(k[1]);
      }
    }
    const norm = (a) => [...new Set(a.map((x) => x.trim()).filter((x) => x && words(x).length && words(x).length <= 3))];
    without = norm(without); withs = norm(withs);
    if (!without.length && !withs.length) return null;
    const hits = list.filter((r) => without.every((q) => !has(r, q)) && withs.every((q) => has(r, q)));
    const parts2 = [];
    if (withs.length) parts2.push(T("ai.r.ingWith", { items: joinList(withs) }));
    if (without.length) parts2.push(T("ai.r.ingWithout", { items: joinList(without) }));
    const cond = parts2.join(T("ai.r.ingAnd"));
    if (!hits.length) return { reply: T("ai.r.ingNone", { cond }) };
    if (G.AureaRecipes.showOnly) G.AureaRecipes.showOnly(hits.map((r) => r.id), cond.charAt(0).toLocaleUpperCase(en() ? "en" : "tr") + cond.slice(1));
    const MAX = 15;
    const names = hits.slice(0, MAX).map((r) => N(r.name));
    const more = hits.length - names.length;
    return { reply: T("ai.r.ingFound", { cond, n: hits.length, items: joinList(names) }) + (more > 0 ? " " + T(G.AureaRecipes.showOnly ? "ai.r.tagMore" : "ai.r.ingMore", { n: more }) : "") };
  }

  // ---------- tarifler ----------
  let recipeCtx = null; // { id, step, at }: en son açılan tarif ve okunan adım
  const R_ING = /(malzeme|ne lazım|neler lazım|neler gerek|ne gerekiyor|ingredient|what do i need)/;
  const R_STEPS = /(yapılış|yapılışı|nasıl yapılır|nasıl yapılıyor|nasıl yapıyoruz|nasıl yapacağım|tarifi oku|tarifini oku|adımlar|steps|instructions|directions|how (do i|to) make)/;
  const R_STEP1 = /(sonraki adım|bir sonraki|sıradaki|devam et|sonra ne|önceki adım|bir önceki|tekrar et|tekrarla|tekrar oku|ilk adım|son adım|\d+\s*\.?\s*adım|(birinci|ikinci|üçüncü|dördüncü|beşinci|altıncı|yedinci|sekizinci|dokuzuncu|onuncu) adım|next step|previous step|repeat|first step|last step|step \d+)/;
  const R_SERV = /(porsiyon|kaç kişilik|kaç kişi|servings?|serves|how many people)/;
  const R_TIME = /(süre|ne kadar sür|kaç dakika|kaç saat sür|ne kadar zaman|how long|cooking time|how many minutes)/;
  const R_NOTES = /(?:^|\s)(notları|notlarını|notlar|notlarda|notlarında|notlarına|notu|notta|notunda|not kısmında|notlar kısmında|not var mı|notes?)(?=$|\s)/;
  const ORD = { birinci: 1, ikinci: 2, "üçüncü": 3, "dördüncü": 4, "beşinci": 5, "altıncı": 6, yedinci: 7, sekizinci: 8, dokuzuncu: 9, onuncu: 10 };
  const isSub = (x) => x.length <= 45 && /:$/.test(x);
  function findRecipe(q, strict, only) {
    const list = only || G.AureaRecipes.list();
    const qw = words(q);
    if (!qw.length) return null;
    let top = null, topSc = 0, all = [];
    for (const r of list) {
      const fwd = Math.max(score(q, r.name), fuzzyScore(q, r.name) * 0.95);
      const nw = words(r.name);
      const rev = qw.filter((x) => nw.some((t) => fuzzyWord(x, t))).length / qw.length;
      const sc = strict ? Math.min(fwd, rev) : Math.max(fwd * 0.9 + rev * 0.1, rev >= 0.99 ? 0.6 : 0);
      all.push([r, sc]);
      if (sc > topSc) { topSc = sc; top = r; }
    }
    if (topSc < 0.5) return null;
    // Eşit derecede uyan birden çok tarif varsa ("pizza") hangisi olduğu sorulur
    const same = all.filter(([, sc]) => sc >= topSc - 0.02).map(([r]) => r);
    if (same.length > 1) top = { many: same };
    return top;
  }
  // ---------- açık tarifte malzeme işaretleme ----------
  const UNIT_F = /^(bardagi|kasigi|kasik|cay|fincani|avuc|dis|bag|kup|cup)$/; // UNIT_RE'nin ascii (fold) hâlleri
  function ingCore(line) {
    const ws = fold(String(line).replace(/\(.*?\)/g, " ")).replace(/[^a-z0-9/.,½¼¾ ]/g, " ").split(/\s+/).filter(Boolean);
    while (ws.length > 1 && (UNIT_RE.test(ws[0]) || UNIT_F.test(ws[0]))) ws.shift();
    return ws.filter((w) => !/^(ve|ile|veya|ya|da|de|icin|olarak|istege|bagli)$/.test(w) && !/^[\d/.,½¼¾]+$/.test(w));
  }
  const ingWordHit = (q, c) => q === c || (c.length >= 2 && stemHit(q, c)) || (q.length >= 4 && c.length >= 4 && wordMatch(q, c));
  // Malzeme listesinde en iyi uyan satır (sıra numarası) ya da -1
  function ingFind(q, ings, prefer) {
    const qw = fold(q).split(/\s+/).filter((w) => w.length >= 2 && (w === "su" || !FILLER.has(w)));
    if (!qw.length) return -1;
    let best = -1, bs = 0;
    ings.forEach((line, i) => {
      const core = ingCore(line);
      if (!core.length) return;
      const hit = core.filter((c) => qw.some((w) => ingWordHit(w, c))).length;
      if (!hit) return;
      const sc = hit / core.length + (prefer && prefer(i) ? 0.01 : 0);
      if (sc > bs) { bs = sc; best = i; }
    });
    return best;
  }
  const ING_DONE = /(ekledim|ekledik|koydum|koyduk|kattım|kattık|attım|ilave ettim|doğradım|hazırladım|kullandım|eklendi|kondu|işaretle\S*|tamamdır|added|put in|used|check off|mark)/;
  const ING_UNDO = /(eklemedim|koymadım|katmadım|işaretini kaldır|işareti kaldır|işaretleri kaldır|geri al|unmark|uncheck|didn't add|not yet)/;
  function ingCheckIntent(s) {
    const undo = ING_UNDO.test(s);
    if (!undo && !ING_DONE.test(s)) return null;
    const r = G.AureaRecipes.list().find((x) => x.id === G.AureaRecipes.current());
    if (!r) return null;
    const ings = r.ingredients.filter((x) => !(x.length <= 45 && /:$/.test(x))); // alt başlıklar hariç
    if (!ings.length) return null;
    const state = G.AureaRecipes.ingChecked();
    if (/(hepsini|hepsi|tümünü|bütün malzemeleri|tüm malzemeleri|all of them|everything)/.test(s)) {
      ings.forEach((_, i) => G.AureaRecipes.checkIng(i, !undo));
      return { reply: T(undo ? "ai.r.ingAllOff" : "ai.r.ingAllOn") };
    }
    const q = s.replace(/[?.!']/g, " ").replace(new RegExp(ING_DONE.source + "|" + ING_UNDO.source, "g"), " ")
      .replace(/(?:^|\s)(de|da|tavaya|tencereye|kaba|kâseye|kaseye|içine|üstüne|şimdi|artık|ben|bunu|onu|of|the|i|and|have|just)(?=$|\s)/g, " ");
    const got = [];
    for (const part of q.split(/,|\s+ve\s+|\s+ile\s+|\s+and\s+/)) {
      const i = ingFind(part, ings, (k) => (undo ? state[k] : !state[k]));
      if (i >= 0 && !got.includes(i)) got.push(i);
    }
    if (!got.length) return null;
    got.forEach((i) => G.AureaRecipes.checkIng(i, !undo));
    const names = got.map((i) => N(ingCore(ings[i]).length ? ings[i] : ings[i]));
    return { reply: T(undo ? "ai.r.ingOff" : "ai.r.ingOn", { items: joinList(names) }) };
  }

  // ---------- açık tarif hakkında sorular ----------
  function qaRecipe() {
    // Kart açıksa o tarif; kapalıysa tarifler sayfasındayken son açılan tarif
    const id = G.AureaRecipes.current() || (recipeCtx && (G.location.hash || "") === "#recipes" && Date.now() - recipeCtx.at < 3 * 3600e3 ? recipeCtx.id : null);
    return id ? G.AureaRecipes.get(id) : null;
  }
  const OVEN_MODES = ["alt üst ısıtma", "alt-üst ısıtma", "alt üst", "alt-üst", "üst ısıtma", "alt ısıtma", "turbo", "fanlı", "fan ayarı", "fan", "yelpaze", "ızgara", "grill", "konveksiyon", "statik", "üst ızgara", "top and bottom", "fan forced", "convection"];
  function recipeQA(s) {
    const oven = /(fırın|oven|airfryer|air fryer|ayrfrayır|hava fritöz)/.test(s) && /(derece|ayar|kaç|hangi|mod|ısı|sıcaklık|temperature|setting|degrees?|how hot|mode)/.test(s);
    const has = /(var mı|varmı|var mi|giriyor mu|kullanılıyor mu|kullanıyor mu|kullanılacak mı|içinde .* var|koyuluyor mu|is there|are there|does it (have|use|contain))/.test(s);
    const amount = /(kaç|ne kadar|how much|how many)/.test(s) && !/(porsiyon|kişilik|süre|sürer|sürüyor|dakika|saat|derece|malzeme|adım|yıldız|puan|kalori|servings?|minutes?|steps?|ingredients|stars?)/.test(s);
    if (!oven && !has && !amount) return null;
    const r = qaRecipe();
    if (!r) return null;
    const lines = [...r.steps, ...(r.notes ? r.notes.split("\n") : [])];
    if (oven) {
      const hits = lines.filter((x) => /(fırın|oven|airfryer|air fryer|°|derece|degrees)/i.test(x));
      const txt = hits.join(" ");
      const dm = txt.match(/(\d{2,3})\s*(?:-|–|ile)?\s*(?:\d{2,3})?\s*(?:°\s*[cC]?|derece|degrees?)/);
      const deg = dm ? dm[0].replace(/\s*(°\s*[cC]?|derece|degrees?)$/, "").replace(/\s+/g, " ").trim() : null;
      const low = lower(txt);
      const mode = OVEN_MODES.find((m) => low.includes(m)) || null;
      const wantDeg = /(derece|kaç|ısı|sıcaklık|temperature|degrees?|how hot)/.test(s), wantMode = /(ayar|(?:^|\s)mod|setting|mode)/.test(s) || (/hangi/.test(s) && !/hangi derece/.test(s));
      if (!deg && !mode) return { reply: T("ai.r.ovenNone", { name: N(r.name) }) };
      if (wantDeg && wantMode || (!wantDeg && !wantMode)) {
        if (deg && mode) return { reply: T("ai.r.ovenBoth", { deg, mode }) };
        return { reply: deg ? T("ai.r.ovenNoMode", { deg }) : T("ai.r.ovenNoDeg", { mode }) };
      }
      if (wantMode) return { reply: mode ? T("ai.r.ovenMode", { mode }) + (deg ? " " + T("ai.r.ovenDegToo", { deg }) : "") : T("ai.r.ovenModeNone") + (deg ? " " + T("ai.r.ovenDegToo", { deg }) : "") };
      return { reply: deg ? T("ai.r.ovenDeg", { deg }) + (mode ? " " + T("ai.r.ovenModeToo", { mode }) : "") : T("ai.r.ovenDegNone") + (mode ? " " + T("ai.r.ovenModeToo", { mode }) : "") };
    }
    const ings = r.ingredients.filter((x) => !(x.length <= 45 && /:$/.test(x)));
    const q = s.replace(/[?.!,']/g, " ").replace(/(?:^|\s)(bu|şu|tarif\S*|içinde\S*|içine|var|mı|mi|mu|mü|varmı|kaç|tane|adet|ne|kadar|olacak|olucak|olcak|gerekiyor|gerek|lazım|koyacağım|koyucam|koyuyoruz|koyulacak|kullanacağım|kullanıcam|kullanılacak|kullanılıyor|kullanıyor|giriyor|koyuluyor|miktar\S*|how|much|many|is|are|there|any|does|it|have|use|contain|in|this|recipe|the|of|do|i|need)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    if (!q) return null;
    const i = ingFind(q, ings);
    const what = N(q);
    if (has) {
      if (i >= 0) return { reply: T("ai.r.qaHasYes", { item: N(ings[i]) }) };
      const st = r.steps.find((x) => fold(x).split(/\s+/).some((w) => q.split(" ").some((y) => fold(y).length >= 3 && stemHit(w.replace(/[^a-z0-9]/g, ""), fold(y)))));
      return { reply: st ? T("ai.r.qaInSteps", { item: what, step: st }) : T("ai.r.qaHasNo", { item: what }) };
    }
    if (i < 0) return { reply: T("ai.r.qaHasNo", { item: what }) };
    return { reply: /\d|yarım|çeyrek|bir|iki|üç/.test(lower(ings[i])) ? T("ai.r.qaAmount", { item: N(ings[i]) }) : T("ai.r.qaNoAmount", { item: N(ings[i]) }) };
  }

  // ---------- var olan tarifi düzenleme ----------
  function recipeEditStart(s) {
    let id = G.AureaRecipes.current();
    const q = s.replace(/[?.!,']/g, " ").replace(/(?:^|\s)(tarif\S*|değişiklik|yap\S*|değiştir\S*|düzenle\S*|düzenleme|güncelle\S*|istiyorum|bu|şu|bir|lütfen|edit|make|changes|change|the|this|recipe|please)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    if (q) { const r = findRecipe(q, true) || findRecipe(q); if (r && !r.many) id = r.id; else if (!id) return null; }
    const r = id && G.AureaRecipes.get(id);
    if (!r) return null;
    const d = { name: r.name, tags: r.tags, rating: r.rating, time: r.time, servings: r.servings, count: null,
      ingredients: r.ingredients, steps: r.steps, notes: r.notes ? r.notes.split("\n").filter((x) => x.trim()) : [] };
    const p = { kind: "recipeNew", stage: "edit", d, editId: id, form: G.AureaRecipes.editOpen(id) };
    return rnKeep(p, T("ai.r.reStart", { name: N(r.name) }));
  }
  const RE_SEC = [["steps", /(yapılış\S*|(?:^|\s)adım\S*|steps?)/], ["ing", /(malzeme\S*|ingredients?)/], ["notes", /((?:^|\s)not(?:lar|u|a|lara|larda|ları|larını|lardan|tan)?(?=$|\s)|notes?)/],
    ["tags", /(etiket\S*|tags?)/], ["rating", /(puan\S*|yıldız\S*|rating|stars?)/], ["time", /(süre\S*|time)/], ["serv", /(porsiyon\S*|servings?)/], ["name", /((?:^|\s)(adı|adını|ismi|ismini|isim|başlığı|başlık)(?=$|\s)|name|title)/]];
  const RE_VERB = /(?:^|\s)(değiştir\S*|düzenle\S*|güncelle\S*|yap|yapalım|olsun|olarak|kısmı\S*|bölümü\S*|tarifin|change|edit|update|set|make|the|to)(?=$|\s)/g;
  const RE_SAVE = /^(kaydet|kaydedelim|kaydedebilirsin|bitti|bu kadar|tamam|tamam kaydet|hepsi bu|evet|evet kaydet|tamamdır|save|done|that's it|that's all|yes)$/;
  function listEdit(p, sec, s) {
    const d = p.d, arr = sec === "ing" ? d.ingredients : sec === "steps" ? d.steps : d.notes;
    const fix = (x) => (sec === "ing" ? rnClean(ingDigits(x)) : sec === "steps" ? rnClean(autoComma(x, d.ingredients)) : rnClean(x));
    const find = (x) => (sec === "ing" ? ingFind(x, arr) : arr.indexOf((best(x, arr.map((t) => ({ text: t }))) || {}).text));
    const label = T("ai.r.reSec." + sec);
    // sıra: "3. adım", "ikinci malzeme", "son not"
    let idx = -1;
    const pm = s.match(/(\d+)\s*\.?\s*(madde|adım|malzeme|not|satır)\S*/);
    const om = s.match(new RegExp("(?:^|\\s)(" + Object.keys(ORD_N).join("|") + "|son|sonuncu)\\s+(madde|adım|malzeme|not|satır)\\S*"));
    if (pm) idx = +pm[1] - 1; else if (om) idx = /^son/.test(om[1]) ? arr.length - 1 : ORD_N[om[1]] - 1;
    const clean = (x) => x.replace(/(\d+)\s*\.?\s*(madde|adım|malzeme|not|satır)\S*/g, " ").replace(new RegExp("(?:^|\\s)(" + Object.keys(ORD_N).join("|") + "|son|sonuncu)\\s+(madde|adım|malzeme|not|satır)\\S*", "g"), " ")
      .replace(RE_SEC.find(([k]) => k === sec)[1], " ").replace(RE_VERB, " ").replace(/\s+/g, " ").trim();
    // silme
    if (/(?:^|\s)\S*(sil|çıkar|kaldır|remove|delete)\S*(?=$|\s)/.test(s)) {
      const x = clean(s.replace(/(?:^|\s)\S*(sil|çıkar|kaldır|remove|delete)\S*(?=$|\s)/g, " "));
      const i = idx >= 0 ? idx : x ? find(x) : -1;
      if (i < 0 || i >= arr.length) return T("ai.r.reNotFound", { sec: label });
      const [gone] = arr.splice(i, 1);
      return T("ai.r.reRemoved", { item: N(gone.replace(/[.!]+$/, "")), sec: label });
    }
    // değiştirme: "tuz yerine deniz tuzu yaz", "3. adımı fırını 200 dereceye ısıt yap"
    const ym = s.match(/^(.*?)\s+yerine\s+(.+?)(?:\s+(yaz|koy|olsun|yap|kullan))?$/);
    if (ym) {
      const q = clean(ym[1]);
      const i = idx >= 0 ? idx : find(q);
      if (i < 0 || i >= arr.length) return T("ai.r.reNotFound", { sec: label });
      // "Tuz, karabiber, kimyon" satırında sadece tuz değişsin
      const parts = sec === "ing" && idx < 0 ? arr[i].split(/,\s*|\s+ve\s+/) : null;
      if (parts && parts.length > 1) {
        const k = ingFind(q, parts);
        if (k >= 0) {
          const old = parts[k]; const nw = fix(ym[2]);
          parts[k] = k ? nw.charAt(0).toLocaleLowerCase("tr") + nw.slice(1) : nw;
          arr[i] = parts.join(", ");
          return T("ai.r.reReplaced", { old: N(old.replace(/[.!]+$/, "")), item: N(parts[k]) });
        }
      }
      const old = arr[i]; arr[i] = fix(ym[2]);
      return T("ai.r.reReplaced", { old: N(old.replace(/[.!]+$/, "")), item: N(arr[i]) });
    }
    if (idx >= 0 && /(yap|olsun|değiştir|yaz|make|set|change)$/.test(s)) {
      const x = clean(s.replace(/\s+(yap|olsun|değiştir|yaz|make|set|change)$/, ""));
      if (!x || idx >= arr.length) return T("ai.r.reNotFound", { sec: label });
      const old = arr[idx]; arr[idx] = fix(x);
      return T("ai.r.reReplaced", { old: N(old.replace(/[.!]+$/, "")), item: N(arr[idx]) });
    }
    // ekleme (varsayılan)
    const x = clean(s.replace(/\s+(ekle|ekleyelim|ekler misin|yaz|add)$/, "").replace(/^(add)\s+/, ""));
    if (!x) return null;
    const xs = (sec === "steps" ? multiSteps(x) : multi(x)) || [x];
    const at = idx >= 0 ? Math.min(idx, arr.length) : arr.length;
    arr.splice(at, 0, ...xs.map(fix));
    return T("ai.r.reAdded", { items: joinList(xs.map((y) => N(fix(y)))), sec: label });
  }
  function recipeEditStep(p, s) {
    const d = p.d;
    if (RE_SAVE.test(s)) {
      if (p.form && G.AureaRecipes.formOpen()) G.AureaRecipes.draftSave().then((id) => { recipeCtx = { id, step: -1, at: Date.now() }; });
      return { reply: T("ai.r.reSaved", { name: N(d.name) }) };
    }
    const hit = RE_SEC.find(([, re]) => re.test(s));
    const sec = hit ? hit[0] : p.sub;
    const rest = hit ? s.replace(hit[1], " ").replace(RE_VERB, " ").replace(/\s+/g, " ").trim() : s;
    // Sadece bölüm adı: "malzemeler", "süreyi değiştir" → o bölüm için sorulur
    if (hit && !rest) { p.sub = sec; p.scroll = sec; return rnKeep(p, T("ai.r.reAsk." + sec)); }
    if (!sec) return rnKeep(p, T("ai.r.reHelp"));
    p.sub = sec; p.scroll = sec;
    let msg = null;
    if (sec === "name") { const x = rnClean(rest); if (x) { d.name = rnTitle(x); msg = T("ai.r.rnSetName", { name: N(d.name) }); } }
    else if (sec === "time") { const t = rnDuration(rest); if (t) { d.time = t; msg = T("ai.r.rnSetTime", { n: t }); } }
    else if (sec === "serv") { const v = rnNum(rest); if (v && v <= 100) { d.servings = Math.round(v); msg = T("ai.r.rnSetServ", { n: d.servings }); } }
    else if (sec === "rating") { const v = rnStars(rest); if (v) { d.rating = v; msg = T("ai.r.rnSetRating", { n: v }); } }
    else if (sec === "tags") {
      const del = /(?:^|\s)\S*(sil|çıkar|kaldır|remove|delete)\S*(?=$|\s)/.test(rest);
      const add = /(ekle|add)$/.test(rest);
      const got = rnTags(rest.replace(/(?:^|\s)\S*(sil|çıkar|kaldır|remove|delete|ekle|add)\S*(?=$|\s)/g, " ").trim().toLocaleLowerCase("tr"));
      if (got.length) {
        const keys = got.map((x) => x.tag);
        if (del) d.tags = (d.tags || []).filter((x) => !keys.includes(x));
        else if (add) d.tags = [...new Set([...(d.tags || []), ...keys])];
        else d.tags = [...new Set([...(d.tags || []).filter((x) => x === "Fav"), ...keys])];
        msg = T(del ? "ai.r.reTagsDel" : "ai.r.reTagsSet", { tags: joinList(got.map((x) => N(x.label))) });
      }
    }
    else msg = listEdit(p, sec, s);
    if (!msg) return rnKeep(p, T("ai.r.reAsk." + sec));
    return rnKeep(p, msg + " " + T("ai.r.reMore"));
  }
  const FAV_OFF = /(favori\S* (çıkar|kaldır|sil)\S*|fav\S* (çıkar|kaldır|sil)\S*|favorilerden|favoriden|beğenmedim|sevmedim|beğeniyi kaldır|kalbi kaldır|unfavorite|unlike|remove from favou?rites)/;
  const FAV_ON = /(beğen\S*|sevdim|çok sevdim|bayıldım|favori\S*|favla|(?:^|\s)fav\S*|kalp\S* (at|koy|ekle)|like|love|loved|favou?rite)/;
  function favIntent(s) {
    const off = FAV_OFF.test(s) || (/(?:^|\s)\S*(çıkar|kaldır|sil)\S*(?=$|\s)/.test(s) && /(fav|beğen)/.test(s));
    if (!off && !FAV_ON.test(s)) return null;
    const q = s.replace(/[?.!,']/g, " ").replace(/(?:^|\s)(tarif\S*|beğen\S*|sev\S*|bayıldım|favori\S*|fav\S*|etiket\S*|ekle\S*|çıkar\S*|kaldır\S*|sil\S*|kalp\S*|at|koy|bunu|bu|şu|onu|çok|gerçekten|lütfen|ben|i|the|this|recipe|like|love|loved|favou?rites?|add|to|remove|from|unlike|unfavorite|please|really|it)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    let r = null;
    if (q) { const x = findRecipe(q, true); if (x && !x.many) r = x; }
    if (!r && !q && G.AureaRecipes.current()) r = G.AureaRecipes.list().find((x) => x.id === G.AureaRecipes.current());
    if (!r) return null;
    const res = G.AureaRecipes.setFav(r.id, !off);
    if (!res) return null;
    return { reply: T(off ? (res.changed ? "ai.r.favOff" : "ai.r.favAlreadyOff") : (res.changed ? "ai.r.favOn" : "ai.r.favAlready"), { name: N(r.name), fav: N(res.label) }) };
  }
  function recipeDel(s) {
    const q = s.replace(/[?.!,']/g, " ").replace(/(?:^|\s)(tarif\S*|sil\S*|kaldır\S*|recipe|delete|remove|the|lütfen|please|bu|şu|benim|my|from|recipes)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    let r = null;
    if (!q) { const id = G.AureaRecipes.current(); r = id ? G.AureaRecipes.list().find((x) => x.id === id) : null; } // "bu tarifi sil"
    else {
      r = findRecipe(q, true);
      if (!r) { const l = findRecipe(q); if (l && (!l.many || words(q).length === 1)) r = l; } // "pizza" → hangisi? · "kuskus çorbası" yoksa bulunamadı
    }
    // Söylenen her kelime tarifin adında geçmeli ("kuskus çorbası" yoksa başka çorbalar önerilmez)
    const all = (x) => words(q).every((w) => words(x.name).some((t) => fuzzyWord(w, t)));
    if (r && q && r.many) { const m = r.many.filter(all); r = m.length > 1 ? { many: m } : m[0] || null; }
    else if (r && q && !all(r)) r = null;
    if (!r) return { reply: T("ai.r.rDelNone") };
    if (r.many) {
      pending = { kind: "pickRecipeDel", ids: r.many.map((x) => x.id) };
      return { reply: T("ai.r.rDelWhich", { items: joinList(r.many.slice(0, 6).map((x) => N(x.name))) }) };
    }
    pending = { kind: "confirmRecipeDel", id: r.id, name: r.name };
    return { reply: T("ai.r.rDelAsk", { name: N(r.name) }) };
  }
  function recipeIntent(s) {
    const list = G.AureaRecipes.list();
    if (!list.length) return null;
    // Diyet/liste/takvim cümleleri tarif sorusu sayılmasın ("1,5 porsiyon balık yedim", "malzemeleri alınacaklara ekle")
    if (/(yedim|yemiştim|içtim|yedik|kahvaltı|ara öğün|akşam yemeğ|öğle yemeğ|diyet|kilo|alınacak|yapılacak|takvim|(?:^|\s)(ekle|add|ate|had)(?=$|\s))/.test(s)) return null;
    // "sütü sil", "mark 10k steps" → tarif değil
    if (!/(tarif|recipe)/.test(s) && (/(?:^|\s)\S*(sil|kaldır|çıkar|remove|delete)\S*(?=$|\s)/.test(s) || (/(işaretle|mark|check)/.test(s) && habitAliases(fold(s)).length))) return null;
    let ing = R_ING.test(s); const steps = R_STEPS.test(s), step1 = R_STEP1.test(s), serv = R_SERV.test(s), time = R_TIME.test(s) && !/saat kaç/.test(s), notes = R_NOTES.test(s);
    const closeR = /(tarifi kapat|tarifi kapa|kartı kapat|close the recipe)/.test(s);
    let ask = ing || steps || step1 || serv || time || notes;
    const onRecipes = (G.location.hash || "") === "#recipes" || !!G.AureaRecipes.current();
    // Söylenenden tarif adını ayıkla
    const q = s.replace(/[?.!,']/g, " ").replace(/(?:^|\s)(tarif\S*|aç\S*|göster\S*|getir|oku\S*|söyle\S*|yapacağım|yapıcam|yapalım|yapıyorum|yapmak istiyorum|bana|bu|şu|nın|nin|nun|nün|ın|in|un|ün|bir|kaç|ne|neler|kadar|sürer|sürüyor|süresi\S*|süre\S*|dakika\S*|porsiyon\S*|kişilik|malzeme\S*|yapılış\S*|nasıl|yapılır|adım\S*|notlar\S*|not|notu|notta|notunda|kısmında|yazıyor|yazılı|var|mı|lazım|gerek\S*|mısın|misin|musun|müsün|lütfen|open|show|read|recipe|the|for|of|how|long|many|servings?|ingredients?|steps?|please|me)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    let r = null;
    if (q) {
      // "…tarifini aç" ya da adım/malzeme sorusu → gevşek eşleşme; tarifler sayfasında tek başına ad → sıkı
      if (/(tarif|recipe)/.test(s) || ask) r = findRecipe(q, false);
      else if (onRecipes || /(aç|göster|open|show)/.test(s)) r = findRecipe(q, true);
    }
    if (closeR) { G.AureaRecipes.close(); return { reply: T("ai.r.ok") }; }
    if (!ask && !r && q && /(neler var|ne var|içinde ne|neler giriyor|ne giriyor|nelerden oluş)/.test(s)) {
      const r2 = findRecipe(q, true);
      if (r2 && !r2.many) { r = r2; ing = true; ask = true; }
    }
    if (r && r.many) {
      pending = { kind: "pickRecipe", ids: r.many.map((x) => x.id), then: s };
      return { reply: T("ai.r.rMany", { items: ((l) => l.slice(0, -1).join(", ") + (en() ? " or " : " ya da ") + l[l.length - 1])(r.many.slice(0, 6).map((x) => N(x.name))) }) };
    }
    if (r && !ask) {
      G.AureaRecipes.open(r.id);
      recipeCtx = { id: r.id, step: -1, at: Date.now() };
      return { reply: T("ai.r.rOpened", { name: N(r.name) }) };
    }
    if (!ask) return null;
    // Konu: söylenen tarif, açık kart ya da son açılan tarif (30 dk)
    const curId = (r && r.id) || G.AureaRecipes.current() || (recipeCtx && Date.now() - recipeCtx.at < 30 * 60e3 ? recipeCtx.id : null);
    const cur = curId && list.find((x) => x.id === curId);
    if (!cur) {
      // Malzeme/süre soruları tarif bağlamı yoksa başka komutlara kalsın (ör. "porsiyon" diyet için)
      if (onRecipes && (ing || steps || step1)) return { reply: T("ai.r.rWhich") };
      return null;
    }
    if (r && (!G.AureaRecipes.current() || G.AureaRecipes.current() !== r.id)) G.AureaRecipes.open(r.id);
    if (!recipeCtx || recipeCtx.id !== cur.id) recipeCtx = { id: cur.id, step: -1, at: Date.now() };
    recipeCtx.at = Date.now();
    const name = N(cur.name);
    if (ing) {
      if (!cur.ingredients.length) return { reply: T("ai.r.rNoIng", { name }) };
      return { reply: T("ai.r.rIng", { name, items: groups(cur.ingredients) }) };
    }
    if (step1 && !steps) return readStep(cur, s);
    if (steps) {
      const st = cur.steps.filter((x) => !isSub(x));
      if (!st.length) return { reply: T("ai.r.rNoSteps", { name }) };
      recipeCtx.step = st.length - 1;
      let n = 0;
      const parts = cur.steps.map((x) => (isSub(x) ? x : T("ai.r.rStep", { n: ++n, text: x.replace(/[.\s]+$/, "") }) + "."));
      return { reply: T("ai.r.rSteps", { name, steps: parts.join(" ") }) };
    }
    if (serv) return { reply: cur.servings ? T("ai.r.rServ", { name, n: cur.servings }) : T("ai.r.rNoServ", { name }) };
    if (time) {
      if (!cur.time) return { reply: T("ai.r.rNoTime", { name }) };
      const h = Math.floor(cur.time / 60), m = cur.time % 60;
      const dur = h ? (m ? T("ai.r.rHM", { h, m }) : T("ai.r.rH", { h })) : T("ai.r.rM", { m });
      return { reply: T("ai.r.rTime", { name, dur }) };
    }
    if (notes) return { reply: cur.notes.trim() ? T("ai.r.rNotes", { name, notes: cur.notes.trim().replace(/\s*(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?)+/gu, "").replace(/\n+/g, ". ") }) : T("ai.r.rNoNotes", { name }) };
    return null;
  }
  // "Sos için:" gibi alt başlıklarla gruplar: "Hamur için: un, su; Sos için: …"
  function groups(lines) {
    const out = []; let head = null, cur = [];
    const push = () => { if (cur.length) out.push((head ? head + " " : "") + joinList(cur)); cur = []; };
    lines.forEach((x) => { if (isSub(x)) { push(); head = x; } else if (x.trim()) cur.push(x.trim().replace(/[.]+$/, "")); });
    push();
    return out.join("; ");
  }
  function readStep(cur, s) {
    const st = cur.steps.filter((x) => !isSub(x));
    if (!st.length) return { reply: T("ai.r.rNoSteps", { name: N(cur.name) }) };
    let i = recipeCtx.step;
    const num = s.match(/(\d+)\s*\.?\s*adım|step (\d+)/);
    const ord = Object.keys(ORD).find((k) => s.includes(k + " adım"));
    if (num) i = Number(num[1] || num[2]) - 1;
    else if (ord) i = ORD[ord] - 1;
    else if (/(ilk adım|first step)/.test(s)) i = 0;
    else if (/(son adım|last step)/.test(s)) i = st.length - 1;
    else if (/(önceki|previous)/.test(s)) i = Math.max(0, i - 1);
    else if (/(tekrar|repeat)/.test(s)) i = Math.max(0, i);
    else i = i + 1;
    if (i >= st.length) return { reply: T("ai.r.rStepsDone") };
    if (i < 0) i = 0;
    recipeCtx.step = i;
    return { reply: T("ai.r.rStep", { n: i + 1, text: st[i].replace(/[.\s]+$/, "") }) + "." + (i === st.length - 1 ? " " + T("ai.r.rLast") : "") };
  }

  function readMeals(s, only) {
    const date = pastDate(takeDate(s).date, s) || today0();
    const day = G.AureaDiet.get(dateKey(date));
    const keys = only ? [only] : G.AureaDiet.meals;
    const low = (x) => x.charAt(0).toLocaleLowerCase(en() ? "en" : "tr") + x.slice(1);
    const parts = keys.filter((k) => (day[k] || "").trim()).map((k) => T("ai.r.mealPart", {
      meal: T("ai.ml." + k),
      items: joinList(day[k].split("\n").map((x) => x.replace(/^\s*[•\-*]\s*/, "").trim()).filter(Boolean).map((x) => N(low(x)))),
    }));
    const when = whenText(date);
    if (!parts.length) return { reply: cap(only ? T("ai.r.mealNoneOne", { when, meal: T("ai.ml." + only) }) : T("ai.r.mealNone", { when })) };
    // "Bugün kahvaltıda 2 yumurta ve peynir; akşam yemeğinde tavuk yedin."
    return { reply: cap(T("ai.r.mealRead", { when, parts: parts.join("; ") })) };
  }

  function readList(list) {
    useList(list);
    const items = G.AureaLists[list].items();
    if (!items.length) return { reply: T("ai.r.listEmpty", { list: listName(list) }) };
    const open = items.filter((i) => !i.done).map((i) => N(i.text));
    const done = items.length - open.length;
    if (!open.length) return { reply: T("ai.r.listAllDone", { list: listName(list) }) };
    return { reply: T("ai.r.listRead", { list: listName(list), n: open.length, items: joinList(open) }) + (done ? " " + T("ai.r.listReadDone", { done }) : "") };
  }
  function itemQuery(s) {
    return s.replace(/(alınacaklar|alinacaklar|yapılacaklar|yapilacaklar)\S*|listes\S*|listeden|(?:^|\s)(sil|çıkar|kaldır|aldım|alındı|yaptım|bitti|tamamladım|işaretle|remove|delete|from|the|my|shopping|to ?do|list|done|bought|got|check off|finished)(?=$|\s)/g, " ");
  }
  function removeItem(list, s) {
    const items = G.AureaLists[list].items().filter((i) => !i.fromCalendar);
    const it = best(itemQuery(s), items);
    if (!it) return { reply: T("ai.r.itemNotFound", { list: listName(list) }) };
    G.AureaLists[list].remove(it.id);
    useList(list);
    return { reply: T("ai.r.itemRemoved", { item: N(it.text), list: listName(list) }) };
  }
  // "domatesleri, yumurtaları vb. aldım" → listede bulunan her birini işaretler
  function checkItem(list, s, quiet) {
    const items = G.AureaLists[list].items();
    const q = itemQuery(s).replace(/(?:^|\s)(vb|vs|falan|filan|gibi|şeyleri|şeyler|hepsini|etc)\.?(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    const found = [];
    const take = (part) => { const it = best(part, items.filter((x) => !found.includes(x))); if (it) found.push(it); return it; };
    // önce virgül/"ve" ile ayrılmış parçalar, sonra tek tek kelimeler ("domates yumurta")
    splitItems(q).forEach((part) => take(part));
    q.split(" ").forEach((w) => w.length > 2 && take(w)); // virgülsüz sayılanlar da ("domates yumurta")
    if (!found.length) { const it = best(q, items); if (it) found.push(it); }
    if (!found.length) return quiet ? null : { reply: T("ai.r.itemNotFound", { list: listName(list) }) };
    found.forEach((it) => G.AureaLists[list].setDone(it.id, true));
    useList(list);
    return { reply: T("ai.r.itemDone", { item: joinList(found.map((it) => N(it.text))) }) };
  }
  // Sadece işaretlileri sil (takvimden gelen görevler takvimde kalır)
  function clearDone(list) {
    const L = G.AureaLists[list];
    const done = L.items().filter((i) => i.done && !i.fromCalendar);
    done.forEach((i) => L.remove(i.id));
    return { reply: T(list === "shop" ? "ai.r.cleared" : "ai.r.clearedTodo", { n: done.length }) };
  }
  function askClear(list) {
    const items = G.AureaLists[list].items().filter((i) => !i.fromCalendar);
    if (!items.length) return { reply: T("ai.r.listEmpty", { list: listName(list) }) };
    pending = { kind: "confirmClear", list };
    return { reply: T("ai.r.clearConfirm", { list: listName(list), n: items.length }) };
  }
  function habitsLeft(s) {
    const date = pastDate(takeDate(s).date, s) || today0();
    const hs = G.AureaWellness.habits(dateKey(date)) || [];
    const left = hs.filter((h) => !h.done).map((h) => NE(h.name));
    if (!left.length) return { reply: T("ai.r.habitAllDone") };
    return { reply: T("ai.r.habitLeft", { n: left.length, items: joinList(left) }) };
  }
  function weightQuery(s) {
    const { all, last, target } = weightsSummary();
    if (!last) return { reply: T("ai.r.weightNone") };
    const f = fold(s);
    let from = null, period = null;
    if (/bu hafta|haftalik|this week|week/.test(f)) { const d = today0(); from = addDays(d, -((d.getDay() + 6) % 7)); period = "week"; }
    else if (/bu ay|aylik|this month|month/.test(f)) { const d = today0(); from = new Date(d.getFullYear(), d.getMonth(), 1); period = "month"; }
    else if (/(verdim|aldim|lost|gained|lose|gain)/.test(f)) period = "all";
    const lastLine = T("ai.r.weightNow", { kg: num(last.kg), left: leftText(last.kg, target) });
    if (!period) return { reply: lastLine };
    const inRange = from ? all.filter((w) => w.date >= dateKey(from)) : all;
    // Dönemin başı: dönemden önceki son kayıt varsa o, yoksa dönemin ilk kaydı
    const before = from ? all.filter((w) => w.date < dateKey(from)).pop() : null;
    const start = before || inRange[0];
    if (!start || start === last) return { reply: T("ai.r.weightNoChange", { period: T("ai.p." + period) }) + " " + lastLine };
    const diff = Math.round((start.kg - last.kg) * 100) / 100;
    const key = diff > 0 ? "ai.r.weightLost" : diff < 0 ? "ai.r.weightGained" : "ai.r.weightNoChange";
    return { reply: T(key, { period: T("ai.p." + period), diff: num(Math.abs(diff)) }) + " " + lastLine };
  }
  function readCalendar(s) {
    const d = takeDate(s);
    const f = fold(s);
    let from = d.date || today0(), to = from, label;
    if (/bu hafta|this week/.test(f)) { to = addDays(today0(), 6 - ((today0().getDay() + 6) % 7)); from = today0(); label = T("ai.w.thisWeek"); }
    else if (/haftaya|gelecek hafta|next week/.test(f) && !d.date) { const mon = addDays(today0(), 7 - ((today0().getDay() + 6) % 7)); from = mon; to = addDays(mon, 6); label = T("ai.w.nextWeek"); }
    const evs = G.AureaCal.eventsBetween(dateKey(from), dateKey(to));
    const isToday = dateKey(from) === dateKey(today0()) && from === to;
    let reply;
    if (from === to || dateKey(from) === dateKey(to)) {
      const when = whenText(from);
      reply = evs.length ? T("ai.r.evList", { when: cap(when), items: joinList(evs.map(evText)) }) : T("ai.r.evNone", { when: en() ? when : cap(when) });
    } else {
      if (!evs.length) reply = T("ai.r.evNone", { when: en() ? label : cap(label) });
      else {
        const byDay = {};
        evs.forEach((e) => { (byDay[e.date] = byDay[e.date] || []).push(evText(e)); });
        reply = Object.keys(byDay).sort().map((k) => { const [y, m, dd] = k.split("-").map(Number); return cap(whenText(new Date(y, m - 1, dd))) + ": " + joinList(byDay[k]); }).join(". ") + ".";
      }
    }
    if (isToday && G.AureaLists) {
      const todo = G.AureaLists.todo.items().filter((i) => !i.done && !i.fromCalendar).map((i) => N(i.text));
      if (todo.length) reply += " " + T("ai.r.todoToo", { n: todo.length, items: joinList(todo) });
    }
    return { reply };
  }
  function addEvent(ev) {
    const tag = guessTag(ev.tagText || ev.title);
    const date = ev.date || today0();
    const res = G.AureaCal.addEvent({ title: ev.title, date: dateKey(date), time: ev.time || "", end: ev.end || "", tag: tag ? tag.id : "", yearly: !!ev.yearly });
    const when = whenText(date) + (ev.time ? (en() ? " at " : " ") + ev.time + (ev.end ? "–" + ev.end : "") : "");
    return { reply: T("ai.r.evAdded", { when: en() ? when : cap(when), title: N(ev.title) }) + (res.tag ? " " + T("ai.r.evTag", { tag: res.tagKey ? T("tag." + res.tagKey) : N(res.tag) }) : "") };
  }
  function removeEvent(s) {
    const d = takeDate(s);
    const q = d.rest.replace(/(?:^|\s)(sil|silebilir misin|siler misin|iptal et|iptal|kaldır|takvimden|takvimdeki|takvim|randevusunu|randevumu|randevu|etkinliği|delete|cancel|remove|from|my|the|calendar|appointment|event)(?=$|\s)/g, " ").replace(/'\S*/g, " ");
    const from = d.date || today0(), to = d.date || addDays(today0(), 60);
    const evs = G.AureaCal.eventsBetween(dateKey(from), dateKey(to));
    const qq = q.replace(/(?:^|\s)(bir|bi|o|şu|bu|gündeki|günkü|ki|kini|olan|olanı|tane|a|an|one)(?=$|\s)/g, " ").replace(/\s+/g, " ").trim();
    let ev = qq ? best(qq, evs, (e) => e.title) : null;
    if (!ev && d.date && evs.length === 1) ev = evs[0];
    // "10 aralıktaki bir etkinliği sil" → hangisi? diye sorar
    if (!ev && d.date && evs.length > 1) {
      pending = { kind: "pickEvDel", key: dateKey(d.date), date: d.date, ids: evs.map((e) => e.id) };
      return { reply: cap(T("ai.r.evWhich", { when: whenText(d.date), items: joinList(evs.map(evText)) })) };
    }
    if (!ev && d.date) return { reply: cap(T("ai.r.evNone", { when: whenText(d.date) })) };
    if (!ev) return { reply: T("ai.r.evNotFound") };
    pending = { kind: "confirmDel", id: ev.id };
    const [y, m, dd] = ev.date.split("-").map(Number);
    return { reply: cap(T("ai.r.evConfirmDel", { when: whenText(new Date(y, m - 1, dd)), title: evText(ev) })) };
  }
  // Bir günün tüm kayıtlarını siler (her yıl tekrarlayanlar hariç); önce onay ister
  function clearDay(s) {
    const d = takeDate(s); const k = dateKey(d.date);
    const all = G.AureaCal.eventsBetween(k, k);
    const evs = all.filter((e) => !e.yearly);
    if (!evs.length) return { reply: cap(T(all.length ? "ai.r.dayOnlyYearly" : "ai.r.evNone", { when: whenText(d.date) })) };
    pending = { kind: "confirmDayClear", date: d.date, ids: evs.map((e) => e.id) };
    return { reply: cap(T("ai.r.dayClearAsk", { when: whenText(d.date), n: evs.length, items: joinList(evs.map(evText)) }))
      + (all.length > evs.length ? " " + T("ai.r.dayKeepsYearly") : "") };
  }
  function cleanIdea(s) {
    return s.replace(/(eklenebilecekler|eklenebileceklere|eklenebilecekler sayfasına|fikirlere|fikir olarak|ideas|to my ideas|to ideas)\S*/g, " ")
      .replace(/(?:^|\s)(not al|not et|ekle|ekler misin|yaz|şunu|note|take a note|add|please|to)(?=$|\s)/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  // Anlaşılmazsa öbür dilde de dener: Türkçe konuşurken İngilizce bir cümle yazınca da çalışır
  // Cümle hangi dilde? Belirgin değilse null
  const EN_HINT = /(?:^|\s)(the|to|my|on|what|what's|whats|is|are|add|please|list|tomorrow|today|yesterday|i|i'm|me|do|did|have|how|much|which|left|open|mark|at|from|until|between|and|for|remind|need|buy|weigh|thank|thanks|you)(?=$|\s)/g;
  const TR_HINT = /(?:^|\s)(ve|bir|bu|ne|neler|var|yarın|bugün|dün|ekle|sil|aç|saat|kaç|için|listesine|takvime|kadar|arası|işaretle|lazım|konuş)(?=$|\s)/g;
  function guessLang(text) {
    const s = String(text).toLowerCase();
    if (/[çğıöşü]/.test(s)) return "tr";
    const e = (s.match(EN_HINT) || []).length, t = (s.match(TR_HINT) || []).length;
    if (/^(thanks|thank you|cheers)\b/.test(s)) return "en";
    return e >= 2 && e > t ? "en" : t > e ? "tr" : null;
  }
  function handleAny(text) {
    // Türkçe konuşurken açıkça İngilizce bir cümle gelirse (ya da tersi) önce o dilde dene
    const g = guessLang(text);
    if (g && g !== lang()) {
      const keep = LANG; LANG = g;
      let r0;
      try { r0 = handle(text); } finally { LANG = keep; }
      if (!r0.unknown) return r0;
    }
    const r = handle(text);
    if (!r.unknown) return r;
    const keep = LANG;
    LANG = en() ? "tr" : "en";
    let r2;
    try { r2 = handle(text); } finally { LANG = keep; }
    return r2.unknown ? r : r2;
  }

  G.AureaNLU = { handle: handleAny, reset: () => { pending = null; listCtx = null; },
    // Adım adım ölçü girerken asistan kendiliğinden uykuya geçmesin
    inSession: () => !!(pending && (pending.kind === "measure" || pending.kind === "recipeNew" || pending.kind === "optNew" || pending.kind === "calNew")),
    // Dinleme temposu: ölçüler kısa cevap; tarif malzeme/adım/notları uzun cümle (araya duraklama girebilir)
    pace: () => (!pending ? null : pending.kind === "measure" ? "short" : pending.kind === "recipeNew" && ["ing", "steps", "notes"].includes(pending.stage) ? "long" : pending.kind === "optNew" && ["name", "detail"].includes(pending.stage) ? "long" : null), setLang: (l) => { LANG = l === "en" || l === "tr" ? l : null; }, lang, _test: { takeDate, takeTime, cleanTitle, score, dateKey } };
})();
