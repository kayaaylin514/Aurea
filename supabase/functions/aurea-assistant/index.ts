// Aurea sesli asistan · Supabase Edge Function
// Tarayıcıdan gelen sohbeti Claude'a iletir ve cevabı geri yollar.
// Araçlar (listeye ekleme, takvim, alışkanlık, kilo) tarayıcıda çalışır: veriler cihazda olduğu için.
//
// Gerekli gizli değerler (Supabase → Edge Functions → Secrets):
//   ANTHROPIC_API_KEY  → Claude API anahtarı (sadece burada durur, siteye hiç gitmez)
//   AUREA_PASS         → Aurea'nın bu fonksiyonu kullanabilmesi için senin belirlediğin şifre
import Anthropic from "npm:@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
const PASS = Deno.env.get("AUREA_PASS") ?? "";
const ALLOWED_ORIGINS = ["https://kayaaylin514.github.io", "http://localhost:8765"];

const SYSTEM = `Sen Aurea'sın: kullanıcının kişisel yaşam uygulaması Aurea'nın içindeki sesli asistan.
Kullanıcı seninle çoğunlukla sesli konuşur; cevapların sesli okunur.

Nasıl cevap verirsin:
- Kullanıcı hangi dilde konuşuyorsa o dilde cevap ver (genelde Türkçe).
- Kısa ve doğal konuş: çoğu cevap bir iki cümle. Markdown, madde işareti, emoji, başlık kullanma; düz cümle kur.
- Sıcak ve samimi ol ama abartma. Kullanıcıya "sen" diye hitap et.
- Bir işi yaptıysan kısaca ne yaptığını söyle (örn. "Alınacaklara süt ve yumurta ekledim.").
- Bir araç hata döndürürse ya da istenen şey yapılamıyorsa bunu açıkça söyle; yapılmış gibi davranma.

Uygulamadaki bölümler ve araçların:
- Yapılacaklar listesi (her gün sıfırlanır) ve Alınacaklar listesi: get_lists, add_list_items, set_list_item_done, remove_list_item.
- Takvim: get_calendar_events, add_calendar_event, remove_calendar_event. Etiket adlarını kullanıcının etiketlerinden seç; uygun etiket yoksa boş bırak. "Görevler" etiketli kayıtlar o gün yapılacaklar listesine de düşer.
- Alışkanlık takibi: get_habits (önce bunu çağırıp alışkanlık id'lerini al), set_habit_done.
- Kilo: log_weight, get_weights. Hedef kilo 50 kg.
- Eklenebilecekler (fikir notları): get_ideas, add_idea.

Kurallar:
- Tarihleri her zaman YYYY-AA-GG, saatleri SS:DD biçiminde ver. "Yarın", "cuma", "haftaya" gibi ifadeleri kullanıcının mesajındaki [Şu an: ...] bilgisine göre hesapla.
- Bir şeyi silmeden önce kullanıcıdan onay al; onay verdiyse sil.
- Kilo, alışkanlık gibi bilgileri tahmin etme; araçla oku.
- Uygulamanın dışında bir iş isterse (mesaj atmak, alarm kurmak vb.) bunu yapamadığını kısaca söyle; sohbet ve genel sorularda normal şekilde yardımcı ol.`;

const str = { type: "string" } as const;
const date = { type: "string", description: "YYYY-AA-GG" } as const;
const listEnum = { type: "string", enum: ["todo", "shopping"], description: "todo = Yapılacaklar, shopping = Alınacaklar" } as const;

const TOOLS: Anthropic.Tool[] = [
  { name: "get_lists", description: "Yapılacaklar ya da Alınacaklar listesindeki maddeleri (id, yazı, yapıldı mı) getirir.",
    input_schema: { type: "object", properties: { list: listEnum }, required: ["list"], additionalProperties: false } },
  { name: "add_list_items", description: "Yapılacaklar ya da Alınacaklar listesine bir veya daha fazla madde ekler.",
    input_schema: { type: "object", properties: { list: listEnum, items: { type: "array", items: str, minItems: 1 } }, required: ["list", "items"], additionalProperties: false } },
  { name: "set_list_item_done", description: "Listedeki bir maddeyi yapıldı / yapılmadı olarak işaretler. id'yi get_lists ile al.",
    input_schema: { type: "object", properties: { list: listEnum, id: str, done: { type: "boolean" } }, required: ["list", "id", "done"], additionalProperties: false } },
  { name: "remove_list_item", description: "Listeden bir maddeyi siler (önce kullanıcıdan onay al).",
    input_schema: { type: "object", properties: { list: listEnum, id: str }, required: ["list", "id"], additionalProperties: false } },
  { name: "get_calendar_events", description: "İki tarih arasındaki (dahil) takvim kayıtlarını ve kullanıcının etiketlerini getirir. En fazla 366 gün.",
    input_schema: { type: "object", properties: { from: date, to: date }, required: ["from", "to"], additionalProperties: false } },
  { name: "add_calendar_event", description: "Takvime kayıt ekler.",
    input_schema: { type: "object", properties: {
      title: str, date,
      time: { type: "string", description: "Başlangıç saati SS:DD; tüm gün ise boş" },
      end: { type: "string", description: "Bitiş saati SS:DD; yoksa boş" },
      note: str,
      tag: { type: "string", description: "Etiket adı (get_calendar_events'in döndürdüğü etiketlerden); yoksa boş" },
      yearly: { type: "boolean", description: "Her yıl tekrarlansın mı (doğum günü gibi)" },
    }, required: ["title", "date"], additionalProperties: false } },
  { name: "remove_calendar_event", description: "Takvimden bir kaydı siler (önce kullanıcıdan onay al). id'yi get_calendar_events ile al.",
    input_schema: { type: "object", properties: { id: str }, required: ["id"], additionalProperties: false } },
  { name: "get_habits", description: "Bir gün için alışkanlıkları (id, ad, işaretli mi) getirir.",
    input_schema: { type: "object", properties: { date }, required: ["date"], additionalProperties: false } },
  { name: "set_habit_done", description: "Bir alışkanlığı o gün için işaretler ya da işareti kaldırır.",
    input_schema: { type: "object", properties: { date, habit_id: str, done: { type: "boolean" } }, required: ["date", "habit_id", "done"], additionalProperties: false } },
  { name: "log_weight", description: "O günün kilosunu kaydeder (kg, en fazla 2 ondalık).",
    input_schema: { type: "object", properties: { date, kg: { type: "number" } }, required: ["date", "kg"], additionalProperties: false } },
  { name: "get_weights", description: "Kayıtlı kiloları tarih sırasıyla getirir. from/to verilmezse hepsi.",
    input_schema: { type: "object", properties: { from: date, to: date }, additionalProperties: false } },
  { name: "get_ideas", description: "Eklenebilecekler sayfasındaki bölümleri ve notları getirir.",
    input_schema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "add_idea", description: "Eklenebilecekler sayfasına not ekler. Bölüm adı verilmezse ilk bölüme, olmayan bir bölüm adı verilirse yeni bölüm açar.",
    input_schema: { type: "object", properties: { text: str, section: str }, required: ["text"], additionalProperties: false } },
];

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "content-type, x-aurea-pass",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

// Şifre karşılaştırması (sabit süreli)
function samePass(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method" }, 405, origin);
  if (!PASS || !samePass(req.headers.get("x-aurea-pass") ?? "", PASS)) return json({ error: "pass" }, 401, origin);

  let messages: Anthropic.Beta.BetaMessageParam[];
  try {
    const raw = await req.text();
    if (raw.length > 400_000) return json({ error: "too_long" }, 413, origin);
    messages = JSON.parse(raw).messages;
    if (!Array.isArray(messages) || !messages.length || messages.length > 120) throw new Error("messages");
  } catch {
    return json({ error: "bad_request" }, 400, origin);
  }

  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      output_config: { effort: "low" }, // sesli sohbet: hızlı cevap
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      tools: TOOLS,
      messages,
    });
    return json({ content: response.content, stop_reason: response.stop_reason }, 200, origin);
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return json({ error: "api_key" }, 502, origin);
    if (error instanceof Anthropic.RateLimitError) return json({ error: "rate_limit" }, 429, origin);
    if (error instanceof Anthropic.BadRequestError) return json({ error: "bad_request", detail: error.message }, 400, origin);
    if (error instanceof Anthropic.APIError) return json({ error: "api", status: error.status, detail: error.message }, 502, origin);
    return json({ error: "server", detail: String(error) }, 500, origin);
  }
});
