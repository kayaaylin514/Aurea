# Aurea · Yapılacaklar (5 Aralık 2026 listesi)

Durum: [ ] bekliyor · [x] yapıldı

## Hızlı düzeltmeler
- [x] Takvim etiketleri İngilizce modda da Türkçe kalıyor → çevrilsin
- [x] "Özel Günler" etiketi → "Özel Etkinlikler" (EN: Special Events)
- [x] Etkinlik formunda "Her yıl tekrarla (doğum günü gibi)" → sadece "Her yıl tekrarla"
- [x] Sağ paneldeki etkinlik kartında etiket adı (ör. "Randevular") yazmasın; sadece saat / saat aralığı, not varsa saatin altında not
- [x] Ondalık sayılar: 113,85 gibi 2 basamak her sayı alanında çalışsın
- [x] Vücut ölçüleri: "Göbek" → "Alt Göbek" (EN: Lower Belly)
- [x] Vücut ölçüleri: Yağ oranı (%) altına Yağ oranı (kg); Kas kütlesi (kg) üstüne Kas kütlesi (%)
- [x] Yeni alışkanlık: Kıvırcık Nane (EN: Spearmint Tea)
- [x] Diyet: Öğle, 2. ara öğün ve Gece öğünlerini tamamen kaldır

## Ana sayfa
- [x] Bölüm kartlarını (Recipes, Diet, Workout, Wellness) kaldır; sadece alttaki menüde kalsın
- [x] Takvimin soluna her gün sıfırlanan To Do listesi (ekle/çıkar)
- [x] Simgeler siyah-beyaz çizgi: Recipes = tava, Diet = avokado, Workout = dambıl, Habit Tracker = tik/kutucuk

## Takvim
- [x] Etiket düzenleme: yeni etiket eklerken ve eskileri düzenlerken renk kodu (hex) girilebilsin
- [x] "Görevler" etiketli kayıt: o gün gelince To Do listesine otomatik eklensin; takvimde dolu renk yerine etiket renginde daire + işaretlenebilir; işaretlenince üstü çizili, açık renk, yerinde kalsın

## Wellness → ikiye ayır
- [x] Habit Tracker ayrı bölüm (aynısı)
- [x] Weight Loss ayrı bölüm: kilo + vücut ölçüleri
  - [x] Ay ay / yıl yıl gezinme (habit tracker gibi), vücut ölçüleri de
  - [x] Hedef kilo sabit 50
  - [x] "Hedefe kalan" hesaplaması (−5 → 5 kg vermeli, +5 → 5 kg almalı)
  - [x] Aylık kilo özetinde "Ortalama kilo" yerine "Hedefe kalan"

## Yeni
- [ ] Meal Prep bölümünün içeriği (sekme ve boş sayfa eklendi; içerik henüz yok)
- [ ] Su bölümünün içeriği (menüde ve boş sayfa eklendi; içerik henüz yok)
- [x] Tarif kartı fotoğrafını konumlama (Notion'daki "reposition" gibi)

## Senkron (Supabase)
- Project URL: https://inycpqqpolxhuhbnzggm.supabase.co
- [ ] Publishable key bekleniyor
- [ ] SQL kodu çalıştırıldı mı? (Bölüm 2)

## Sesli asistan "Aurea"
- [x] Aurea açıkken "Aurea" deyince uyansın, dinlemeye başlasın; "kapan" deyince kapansın (assistant.js)
- [x] Sohbet + görev verme: takvim, yapılacaklar/alınacaklar, alışkanlık, kilo, Eklenebilecekler (araçlar tarayıcıda çalışır)
- [x] Cevapları sesli okusun
- [x] Ayarlarda "Dinleme modu" düğmesi ve asistan şifresi
- [x] Mac uygulaması: mikrofon izni, App Nap kapalı, aurea://listen bağlantısı
- [x] Siri: Kestirmeler'de ...#listen adresini (Mac'te aurea://listen) açan "Aurea" kestirmesi
- [x] Sunucu fonksiyonu: supabase/functions/aurea-assistant/index.ts (Claude Opus 5.5, düşük effort, reddedilirse yedek model)
- [ ] Kurulum (kullanıcı): Claude API anahtarı al → Supabase'de fonksiyonu oluştur → ANTHROPIC_API_KEY ve AUREA_PASS secret'larını gir → JWT doğrulamasını kapat → Aurea'da asistan ayarlarına şifreyi yaz
- [ ] Gerçek mikrofonla test (Chrome, Safari, Mac uygulaması, iPhone)
- Not: Telefon kilitliyken / Aurea kapalıyken sadece "Aurea" diye uyandırmak Apple kuralı yüzünden mümkün değil
