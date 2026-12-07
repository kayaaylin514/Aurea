// ---------- Aurea dil sistemi (Türkçe / English) ----------
// Yeni bir metin eklerken iki dile de karşılığını yaz.
window.I18N = (() => {
  const LKEY = "aurea.lang";

  const dict = {
    tr: {
      // genel
      back: "Geri", close: "Kapat", cancel: "Vazgeç", save: "Kaydet", delete: "Sil", edit: "Düzenle", add: "Ekle",
      language: "Dil", "theme.toDark": "Karanlık temaya geç", "theme.toLight": "Aydınlık temaya geç",
      "nav.home": "Ana Sayfa", menu: "Menü", "nav.recipes": "Tarifler", "nav.diet": "Diyet", "nav.wellness": "Wellness", "nav.mealprep": "Meal Prep", "mealprep.title": "Meal Prep", "mealprep.soon": "Bu bölüm yakında hazırlanacak.", "nav.habits": "Alışkanlık", "nav.weight": "Kilo", "habits.title": "Alışkanlık Takibi", "weight.title": "Kilo Takip", "nav.water": "Su", "water.title": "Su", "water.soon": "Bu bölüm yakında hazırlanacak.", "nav.ideas": "Eklenebilecekler", "ai.open": "Asistan", "ai.close": "Kapat", "ai.clear": "Sohbeti temizle", "ai.settings": "Ayarlar", "ai.send": "Gönder", "ai.mic": "Konuş", "ai.ph": "Bir komut yaz ya da mikrofona bas", "ai.listen": "Dinleme modu", "ai.listenHint": "Açıkken, Aurea açık olduğu sürece \"Aurea\" dediğinde uyanır; \"kapan\" deyince uyur. Pili biraz daha hızlı bitirebilir.", "ai.siriHint": "Siri için: Kestirmeler uygulamasında \"Aurea\" adında bir kestirme oluştur ve bu adresi açtır:", "ai.save": "Kaydet", "ai.st.off": "Yazabilir ya da mikrofona basabilirsin", "ai.st.wake": "\"Aurea\" demeni bekliyorum", "ai.st.command": "Dinliyorum…", "ai.st.speaking": "Konuşuyorum…", "ai.empty": "Merhaba! Mikrofona basıp konuşabilir ya da yazabilirsin. Örnekleri duymak için \"neler yapabilirsin\" de. Dinleme modu açıksa sadece \"Aurea\" demen yeterli; \"kapan\" deyince uyurum.", "ai.bye": "Görüşürüz.", "ai.error": "Bir şeyler ters gitti, tekrar dener misin?", "ai.noMic": "Bu tarayıcı sesli komutu desteklemiyor; yazarak komut verebilirsin.", "ai.micDenied": "Mikrofon izni verilmedi. Tarayıcı ayarlarından Aurea'ya mikrofon izni verebilirsin.", "ai.todo": "Yapılacaklar", "ai.shop": "Alınacaklar", "ai.w.today": "bugün", "ai.w.tomorrow": "yarın", "ai.w.yesterday": "dün", "ai.w.thisWeek": "bu hafta", "ai.w.nextWeek": "haftaya", "ai.p.week": "Bu hafta", "ai.p.month": "Bu ay", "ai.p.all": "Başladığından beri", "ai.r.hello": "Merhaba! Ne yapmamı istersin?", "ai.r.thanks": "Rica ederim, görüşürüz!", "ai.r.howAreYou": "İyiyim, teşekkürler! Sana nasıl yardım edebilirim?", "ai.r.help": "Mesela şunları söyleyebilirsin: alınacaklara süt ve yumurta ekle. Yarın saat 3'te psikolog randevusu ekle. Bugün neler var? Cuma programım ne? Kıvırcık naneyi işaretle. D vitamini aldım. Hangi alışkanlıklar kaldı? Bugün kahvaltıda 2 yumurta ve 1 dilim ekmek yedim. Bugün 113,4 kiloyum. Bu hafta ne kadar verdim? Eklenebileceklere tema rengi değiştirme ekle. Tarifleri aç. İngilizce konuş. Kısaca da söyleyebilirsin: 113,3 dersen kilonu, workout dersen alışkanlığı, yarın dersen programını anlarım. Bitirmek için kapan de.", "ai.r.unknown": "Bunu anlayamadım. Örnekleri duymak için \"neler yapabilirsin\" diyebilirsin.", "ai.r.time": "Saat {time}.", "ai.r.date": "Bugün {date}.", "ai.r.opened": "{page} açıldı.", "ai.r.whatToAdd": "Ne ekleyeyim?", "ai.r.cancelled": "Tamam, vazgeçtim.", "ai.r.ok": "Tamam.", "ai.r.rnStart": "Tamam, yeni bir tarif ekleyelim. İstediğin an \"iptal\" diyebilirsin. Tarifin adı ne?", "ai.r.rnName": "Adı {name}.", "ai.r.rnAskTime": "Ne kadar sürüyor?", "ai.r.rnAskTags": "Hangi etiketleri ekleyeyim? Mesela {ex}. Birden fazla söyleyebilirsin; istemiyorsan \"geç\" de.", "ai.r.rnTags": "Etiketler: {tags}.", "ai.r.rnNewTag": "(yeni etiket)", "ai.r.rnNoTags": "Etiket eklemedim.", "ai.r.rnAskRating": "Kaç yıldız veriyorsun? 1 ile 5 arasında söyle; puanlamak istemiyorsan \"geç\" de.", "ai.r.rnRating": "{n} yıldız.", "ai.r.rnNoRating": "Puan vermedim.", "ai.r.rnRatingAgain": "Anlayamadım. 1 ile 5 arasında kaç yıldız? İstemiyorsan \"geç\" de.", "ai.r.rnSetRating": "Puanı {n} yıldız yaptım.", "ai.r.rnTagsAdded": "Etiketlere ekledim: {tags}.", "ai.r.rnTimeAgain": "Süreyi anlayamadım. \"45 dakika\" ya da \"1 saat\" gibi söyler misin? Bilmiyorsan \"geç\" de.", "ai.r.rnAskServ": "Kaç porsiyon?", "ai.r.rnNumAgain": "Sayıyı anlayamadım. {q} Bilmiyorsan \"geç\" de.", "ai.r.rnAskCount": "Kaç malzeme var?", "ai.r.rnIngStart": "Şimdi malzemeleri tek tek söyle; bitince \"bu kadar\" de.", "ai.r.rnAskIng": "{n}. malzeme?", "ai.r.rnIngReached": "Söylediğin {n} malzemenin hepsi geldi. Başka varsa söyle, yoksa \"bu kadar\" de.", "ai.r.rnIngDone": "{n} malzeme yazdım. Şimdi yapılışı: adımları tek tek söyle, bitince \"bu kadar\" de.", "ai.r.rnAskStep": "{n}. adım?", "ai.r.rnStepsDone": "{n} adım yazdım.", "ai.r.rnAskNotes": "Notlara eklemek istediğin bir şey var mı? Söylersen yazarım, yoksa \"bitti\" de.", "ai.r.rnNoteOk": "Not ekledim.", "ai.r.rnAskMoreNotes": "Başka not var mı? Yoksa \"bitti\" de.", "ai.r.rnConfirm": "Her şey bitti mi? \"Evet\" dersen tarifi kaydediyorum; eklemek istediğin bir şey varsa söyle.", "ai.r.rnWhatToAdd": "Ne eklemek istersin? Mesela \"malzemelere tuz ekle\", \"yapılışa 3. adım olarak fırını ısıt ekle\" ya da \"notlara sıcak servis et ekle\" diyebilirsin.", "ai.r.rnEditHelp": "Anlayamadım. Kaydetmek için \"evet\" de; eklemek için \"malzemelere …\", \"yapılışa …\" ya da \"notlara … ekle\" diyebilirsin.", "ai.r.rnSaved": "{name} tarifini kaydettim ve açtım: {ing} malzeme, {steps} adım. Afiyet olsun!", "ai.r.rnCancelled": "Tamam, tarifi kaydetmedim.", "ai.r.rnIngAdded": "Malzemelere ekledim: {item}.", "ai.r.rnStepAdded": "Yapılışa {n}. adım olarak ekledim: {text}.", "ai.r.rnNoteAdded": "Notlara ekledim: {text}.", "ai.r.rnSetTime": "Süreyi {n} dakika yaptım.", "ai.r.rnSetServ": "Porsiyonu {n} yaptım.", "ai.r.rnSetName": "Adını {name} yaptım.", "ai.r.rnUndone": "Sildim: {item}.", "ai.r.rnNothing": "Silinecek bir şey yok.", "ai.r.rnContinue": "Devam edelim.", "ai.r.rOpened": "{name} tarifini açtım. Malzemeleri, yapılışını, porsiyonu ya da süreyi sorabilirsin.", "ai.r.rWhich": "Hangi tarif? Adını söylemen yeterli.", "ai.r.tagList": "{tag} etiketinde {n} tarif var: {items}.", "ai.r.tagMore": "Ve {n} tarif daha var; hepsi ekranda.", "ai.r.tagEmpty": "{tag} etiketinde henüz tarif yok.", "ai.r.rMany": "Birden fazla tarif var: {items}. Hangisini açayım?", "ai.r.rIng": "{name} için malzemeler: {items}.", "ai.r.rNoIng": "{name} tarifinde malzeme yazılmamış.", "ai.r.rSteps": "{name} yapılışı: {steps}", "ai.r.rStep": "{n}. adım: {text}", "ai.r.rNoSteps": "{name} tarifinde yapılış yazılmamış.", "ai.r.rStepsDone": "Bütün adımlar bitti. Afiyet olsun!", "ai.r.rLast": "Bu son adımdı.", "ai.r.rServ": "{name} {n} porsiyon.", "ai.r.rNoServ": "{name} tarifinde porsiyon yazılmamış.", "ai.r.rTime": "{name} yaklaşık {dur} sürüyor.", "ai.r.rNoTime": "{name} tarifinde süre yazılmamış.", "ai.r.rH": "{h} saat", "ai.r.rM": "{m} dakika", "ai.r.rHM": "{h} saat {m} dakika", "ai.r.rNotes": "{name} tarifinin notlarında şu yazıyor: {notes}", "ai.r.rNoNotes": "{name} tarifinin notlarında bir şey yazmıyor.", "ai.r.oClearConfirm": "Bu haftanın {n} seçeneğinin hepsi silinsin mi? Günlere işaretlediğin seçimler de silinir. Evet ya da hayır de.", "ai.r.oCleared": "Haftalık seçenekleri temizledim ({n} seçenek).", "ai.r.oEmpty": "Bu hafta için zaten seçenek yok.", "ai.r.oAskMeal": "Hangi öğün için? Kahvaltı, ara öğün ya da akşam yemeği.", "ai.r.oMealAgain": "Öğünü anlayamadım. Kahvaltı, ara öğün ya da akşam yemeği mi?", "ai.r.oMealSet": "{meal}.", "ai.r.oAskName": "Seçeneğin adı ne?", "ai.r.oAskTimes": "Haftada kaç kez yiyebilirsin? Sınır yoksa \"serbest\" de.", "ai.r.oTimesAgain": "Anlayamadım. Haftada kaç kez? Mesela \"3\" ya da \"serbest\".", "ai.r.oFree": "Serbest.", "ai.r.oTimes": "Haftada {n} kez.", "ai.r.oAskDetail": "Ayrıntıları söyle. Maddeleri üç şekilde ayırabilirsin: \"bir sade omlet, iki sınırsız zeytin\" diye sayarak, aralarında \"virgül\" diyerek ya da \"madde bir …, madde iki …\" diyerek. Bitince \"bu kadar\" de.", "ai.r.oItems": "{n} madde yazdım.", "ai.r.oAskMoreDetail": "Başka madde var mı? Yoksa \"bu kadar\" de.", "ai.r.oSaved": "{meal} için {name} seçeneğini ekledim: {times}, {n} madde.", "ai.r.oSavedTimes": "haftada {n} kez", "ai.r.oSavedFree": "serbest", "ai.r.oAskMore": "Başka seçenek ekleyelim mi?", "ai.r.oDone": "Tamam, haftalık seçenekler hazır.", "ai.r.oCancelled": "Tamam, bu seçeneği eklemedim.", "ai.r.optCounted": "Haftalık seçeneklerden {name} sayıldı ({used}/{times}).", "ai.r.optOver": "Haftalık seçeneklerden {name} sayıldı, ama bu hafta hakkını aştın ({used}/{times}).", "ai.r.optCountedFree": "Haftalık seçeneklerden {name} olarak işaretledim.", "ai.r.optNone": "Bu hafta için seçenek eklenmemiş. Diyet sayfasındaki Haftalık seçeneklere ekleyebilirsin.", "ai.r.optLeft": "{name}: bu hafta {times} hakkın var, {used} kez yedin; {left} kez daha yiyebilirsin.", "ai.r.optNoneLeft": "{name}: bu hafta {times} hakkının hepsini kullandın.", "ai.r.optFreeLeft": "{name} serbest; bu hafta {used} kez yedin.", "ai.r.optItemLeft": "{name} {left} kez daha", "ai.r.optItemDone": "{name} (hakkın bitti)", "ai.r.optMeal": "{meal} için: {items}.", "ai.r.optDetail": "{name} menüsünde şunlar var: {detail}.", "ai.r.optNoMatch": "Bu haftanın seçeneklerinde bunu bulamadım.", "ai.r.menuAdded": "{when} {meal} {name} menüsünü ekledim ({n} madde).", "ai.r.menuNotFound": "Bu haftanın {meal} seçeneklerinde böyle bir menü bulamadım.", "ai.r.optNoDetail": "{name} için ayrıntı yazılmamış. Diyet sayfasında Düzenle'ye basıp ekleyebilirsin.", "ai.r.petLoved": "{name} çok mutlu oldu!|{name} kuyruğunu sallıyor!|{name} {da} seni çok seviyor!|{name} sevildiğine bayıldı!", "ai.r.petsLoved": "{name} çok mutlu oldu!|{name} kuyruklarını sallıyor!|{name} {da} seni çok seviyor!", "ai.r.wsSummary": "{month} ayı kilo özetin: Başlangıç kilon {start} kg, güncel kilon {current} kg. {goal} {change}", "ai.r.wsNone": "{month} ayında henüz kilo kaydın yok.", "ai.r.wsLost": "Bu ay {diff} kilo verdin.", "ai.r.wsGained": "Bu ay {diff} kilo aldın.", "ai.r.wsNoChange": "Bu ay henüz bir değişim yok.", "ai.r.wsAbove": "Hedefinin {left} kilo altındasın.", "ai.r.mStart": "Tamam, aylık vücut ölçülerini birlikte girelim. Bir ölçüyü atlamak için \"geç\", öncekine dönmek için \"geri\", bitirmek için \"bitir\" de. Önce ölçüm tarihi: bugün mü, yoksa başka bir gün mü?", "ai.r.mAskDate": "Ölçüm tarihi ne?", "ai.r.mDateAgain": "Tarihi anlayamadım. \"Bugün\" ya da \"7 Aralık\" gibi söyler misin?", "ai.r.mDateSet": "Ölçüm tarihi {when}.", "ai.r.mSaved": "{label} {value}.", "ai.r.mSkipped": "Geçtim.", "ai.r.mAgain": "Sayıyı anlayamadım. {q} Geçmek için \"geç\" de.", "ai.r.mDone": "Bitti! {when} ölçümünden {n} değeri Kilo sayfasına kaydettim.", "ai.r.mNone": "Tamam, ölçü girişini bitirdim. Bir şey kaydetmedim.", "ai.q.weight": "Kilon kaç kg?", "ai.q.fat": "Yağ oranı yüzde kaç?", "ai.q.fatkg": "Yağ oranı kaç kg?", "ai.q.musclepct": "Kas kütlesi yüzde kaç?", "ai.q.muscle": "Kas kütlesi kaç kg?", "ai.q.chest": "Göğüs kaç santim?", "ai.q.underbust": "Göğüs altı kaç santim?", "ai.q.waist": "Bel kaç santim?", "ai.q.belly": "Alt göbek kaç santim?", "ai.q.hips": "Kalça kaç santim?", "ai.q.rarm": "Sağ kol kaç santim?", "ai.q.larm": "Sol kol kaç santim?", "ai.q.rthigh": "Sağ uyluk kaç santim?", "ai.q.lthigh": "Sol uyluk kaç santim?", "ai.q.rcalf": "Sağ baldır kaç santim?", "ai.q.lcalf": "Sol baldır kaç santim?", "ai.ml2.weight": "Kilo", "ai.ml2.fat": "Yağ oranı", "ai.ml2.fatkg": "Yağ", "ai.ml2.musclepct": "Kas kütlesi", "ai.ml2.muscle": "Kas kütlesi", "ai.ml2.chest": "Göğüs", "ai.ml2.underbust": "Göğüs altı", "ai.ml2.waist": "Bel", "ai.ml2.belly": "Alt göbek", "ai.ml2.hips": "Kalça", "ai.ml2.rarm": "Sağ kol", "ai.ml2.larm": "Sol kol", "ai.ml2.rthigh": "Sağ uyluk", "ai.ml2.lthigh": "Sol uyluk", "ai.ml2.rcalf": "Sağ baldır", "ai.ml2.lcalf": "Sol baldır", "ai.r.listAdded": "{list} listesine ekledim: {items}.", "ai.r.listEmpty": "{list} listen boş.", "ai.r.listAllDone": "{list} listendeki her şey tamamlanmış.", "ai.r.listRead": "{list} listende {n} şey var: {items}.", "ai.r.listReadDone": "{done} tanesi tamamlandı.", "ai.r.itemDone": "{item} işaretlendi.", "ai.r.itemRemoved": "{item}, {list} listesinden çıkarıldı.", "ai.r.itemNotFound": "{list} listesinde böyle bir şey bulamadım.", "ai.r.cleared": "Alınanları temizledim ({n} madde).", "ai.r.clearedTodo": "Yapılanları temizledim ({n} madde).", "ai.r.clearConfirm": "{list} listendeki {n} maddenin hepsi silinsin mi? Evet ya da hayır de.", "ai.r.clearedAll": "{list} listesini boşalttım ({n} madde).", "ai.r.habitDone": "{habit} işaretlendi.", "ai.r.habitUndone": "{habit} işareti kaldırıldı.", "ai.r.habitAlready": "{habit} zaten işaretliydi.", "ai.r.habitAlreadyOff": "{habit} zaten işaretli değildi.", "ai.r.habitLeft": "Henüz yapılmayan {n} alışkanlık var: {items}.", "ai.r.habitAllDone": "Bugünkü bütün alışkanlıkları tamamladın, harika!", "ai.r.weightSaved": "{when} kilonu {kg} olarak kaydettim. {left}", "ai.r.weightNow": "Son kaydın {kg} kilo. {left}", "ai.r.left": "Hedefe {left} kilo kaldı.", "ai.r.goalReached": "Hedefine ulaştın, tebrikler!", "ai.r.weightNone": "Henüz kilo kaydın yok.", "ai.r.weightLost": "{period} {diff} kilo verdin.", "ai.r.weightGained": "{period} {diff} kilo aldın.", "ai.r.weightNoChange": "{period} kilonda değişiklik yok.", "ai.r.ideaAdded": "Eklenebilecekler'e not ettim: {text}.", "ai.r.evAdded": "{when} için \"{title}\" takvime eklendi.", "ai.r.evTag": "Etiket: {tag}.", "ai.r.askDate": "Hangi güne ekleyeyim?", "ai.r.evNone": "{when} takvimde bir şey yok.", "ai.r.evList": "{when}: {items}.", "ai.r.todoToo": "Yapılacaklarında {n} madde var: {items}.", "ai.r.evNotFound": "Takvimde böyle bir kayıt bulamadım.", "ai.r.evConfirmDel": "{when} \"{title}\" silinsin mi? Evet ya da hayır de.", "ai.r.deleted": "Sildim.", "ai.r.langSet": "Tamam, artık Türkçe konuşuyorum.", "ai.r.mealAdded": "{when} {meal} ekledim: {food}.", "clock.toggle": "Saat: 24 saat / ÖÖ-ÖS arasında geçiş", "ai.r.mealNone": "{when} diyet tablosunda bir şey yok.", "ai.r.mealNoneOne": "{when} {meal} bir şey kaydedilmemiş.", "ai.r.mealRead": "{when} {parts} yedin.", "ai.r.mealPart": "{meal} {items}", "ai.r.mealClearConfirm": "{when} {meal} {n} şey silinsin mi? Evet ya da hayır de.", "ai.r.mealCleared": "{when} {meal} boşalttım.", "ai.mc.kahvalti": "kahvaltıdaki", "ai.mc.ara1": "ara öğündeki", "ai.mc.aksam": "akşam yemeğindeki", "ai.mc.all": "diyet tablosundaki", "ai.mo.kahvalti": "kahvaltıyı", "ai.mo.ara1": "ara öğünü", "ai.mo.aksam": "akşam yemeğini", "ai.mo.all": "bütün öğünleri", "ai.ml.kahvalti": "kahvaltıda", "ai.ml.ara1": "ara öğünde", "ai.ml.aksam": "akşam yemeğinde", "ai.m.kahvalti": "kahvaltıya", "ai.m.ara1": "ara öğüne", "ai.m.aksam": "akşam öğününe", "ai.rate": "Konuşma hızı", "ai.rate1": "Normal", "ai.rate15": "Biraz hızlı", "ai.rate2": "Hızlı", "ai.rate3": "Daha hızlı", "ai.rate4": "Çok hızlı", "ai.voiceTr": "Türkçe ses", "ai.voiceEn": "İngilizce ses", "ai.voiceAuto": "Otomatik", "ai.try": "Dinle", "ai.sample.tr": "Merhaba, ben Aurea. Bugün sana nasıl yardım edebilirim?", "ai.sample.en": "Hi, I'm Aurea. How can I help you today?", "ai.voiceHint": "Daha doğal sesler için cihazına ses indirebilirsin. Mac: Sistem Ayarları › Erişilebilirlik › Seslendirilen İçerik › Sistem sesi › Sesleri Yönet. iPhone: Ayarlar › Erişilebilirlik › Seslendirilen İçerik › Sesler. İndirdikten sonra Aurea'yı yeniden aç. (Siri sesleri bu listede çıkmaz.)", "ai.lang": "Asistanın dili", "ai.langAuto": "Uygulamanın diliyle aynı", "ai.langHint": "Konuşurken de değiştirebilirsin: \"İngilizce konuş\" ya da \"speak Turkish\" de. İngilizce adlar (mesela alışkanlıklar) Türkçe konuşurken de İngilizce okunur.", "ideas.title": "Eklenebilecekler", "ideas.hint": "Yazıların üstüne tıklayıp düzenleyebilirsin. Bir notu silmek için ✕'e bas ya da yazısını tamamen sil.", "ideas.itemPh": "Yeni not ekle", "ideas.sectionPh": "Bölüm adı", "ideas.newSection": "Yeni bölüm", "ideas.delSection": "Bölümü sil", "ideas.confirmDel": "\"{name}\" bölümü ve içindeki tüm notlar silinsin mi?",

      // spor
      "nav.workout": "Spor", "home.workout": "Spor", "home.workoutSub": "Program & antrenman videoları",
      "wo.title": "Spor", "wo.program": "Haftalık program",
      "wo.days": ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Sabah"],
      "wo.addRow": "+ Satır ekle", "wo.deleteRow": "Satırı sil", "wo.confirm": "Sil?",
      "wo.videos": "Antrenman videoları", "wo.newVideo": "+ Yeni video", "wo.all": "Tümü",
      "wo.duration": "Süre", "wo.minutesWord": "dakika", "wo.none": "Bu filtreye uyan video yok.",
      "wo.category": "Kategori", "wo.focus": "Bölge", "wo.minutesLabel": "Dakika", "wo.url": "YouTube linki",
      "wo.openYT": "YouTube'da aç", "wo.noUrl": "Link eklenmemiş", "wo.play": "Videoyu aç",
      "wo.formNew": "Yeni video", "wo.formEdit": "Videoyu düzenle", "wo.name": "Video adı",
      "wo.addCat": "Yeni kategori, örn. Yoga", "wo.addFocus": "Yeni bölge, örn. Abs",
      "wo.cover": "Kapak fotoğrafı (isteğe bağlı)", "wo.coverHint": "Boş bırakırsan YouTube kapağı otomatik kullanılır.",
      // takvim
      "cal.prevMonth": "Önceki ay", "cal.nextMonth": "Sonraki ay", "cal.today": "Bugün",
      "cal.weekdays": ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"],
      "todo.title": "Yapılacaklar", "todo.ph": "Yeni madde ekle…", "todo.add": "Ekle", "todo.empty": "Liste boş. Yukarıdan ekleyebilirsin.", "todo.fromCal": "Takvimden (Görevler)", "shop.title": "Alınacaklar", "shop.ph": "Alınacak bir şey ekle…", "shop.empty": "Alınacak bir şey yok.", "shop.clear": "Alınanları temizle",
      "cal.add": "+ Ekle", "cal.empty": "Bu gün için bir kayıt yok.",
      "cal.newEvent": "Yeni kayıt", "cal.editEvent": "Kaydı düzenle",
      "cal.eventTitle": "Başlık", "cal.eventTitlePh": "Ne var?", "cal.date": "Tarih", "cal.time": "Başlangıç saati", "cal.endTime": "Bitiş saati", "cal.endBeforeStart": "Bitiş saati başlangıçtan sonra olmalı.",
      "cal.tag": "Etiket", "cal.noTag": "Etiketsiz", "cal.note": "Not",
      "cal.yearly": "Her yıl tekrarla", "cal.yearlyShort": "her yıl",
      "cal.confirmDelete": "Emin misin? Tekrar bas",
      "cal.editTags": "✎ Etiketleri düzenle", "cal.tags": "Takvim etiketleri",
      "cal.tagsHint": "Rengini ya da adını değiştirmek için etiketin yanındaki Düzenle'ye bas.",
      "tag.special": "Özel Etkinlikler", "tag.appt": "Randevular", "tag.bday": "Doğum Günleri", "tag.sport": "Spor", "tag.lesson": "Ders", "tag.work": "İş", "tag.tasks": "Görevler", "cal.tagName": "Etiket adı", "cal.newTag": "+ Yeni etiket", "cal.color": "Renk", "cal.colorCode": "Renk kodu", "cal.done": "Tamam",
      // ana sayfa
      "home.recipes": "Tarifler", "home.recipeCount": "{n} tarif",
      "home.diet": "Diyet", "home.dietSub": "Haftalık diyet listem",
      "home.wellness": "Wellness Takibi", "home.wellnessSub": "Aylık alışkanlık & kilo takibi",

      // tarifler
      "r.title": "Tarifler", "r.new": "+ Yeni tarif", "r.tags": "Etiketler", "r.search": "Tarif ya da etiket ara…",
      "r.all": "Tümü", "r.newTagPh": "Yeni etiket…", "r.addTag": "Etiket ekle", "r.removeTag": "Etiketi sil", "r.tagHint": "Tarif eklerken etiket verirsen burada görünür.",
      "r.minShort": "{n} dk", "r.serves": "{n} kişilik",
      "r.rating": "Puan", "r.starAria": "{n} yıldız",
      "r.addFav": "Favorilere ekle", "r.removeFav": "Favorilerden çıkar",
      "r.editTags": "Etiketleri düzenle", "r.doneEditing": "Bitti",
      "r.editHint": "▲▼ ile sırala, adını değiştirmek için yaz, silmek için ✕'e dokun.", "r.favKeep": "Fav silinemez; tariflerdeki ♥ düğmesi bu etikete bağlı. Adını değiştirebilirsin.",
      "r.moveUp": "Yukarı taşı", "r.moveDown": "Aşağı taşı",
      // Hazır gelen etiketlerin görünen adları (kayıtlı ad değişmez)
      "tag.Sweet": "Tatlı",
      "tag.Dessert": "Tatlı",
      "tag.Drink": "İçecek",
      "tag.Breakfast": "Kahvaltı",
      "tag.Sandwich/Wrap": "Sandviç/Dürüm",
      "tag.Snack": "Atıştırmalık",
      "tag.Soup": "Çorba",
      "tag.Dinner": "Akşam Yemeği",
      "tag.Lunch": "Öğle Yemeği",
      "tag.Main": "Ana Yemek",
      "tag.Hamur": "Hamur İşi",
      "tag.Salad": "Salata",
      "tag.One Pan": "Tek Tava",
      "tag.Vegan": "Vegan",
      "tag.Try": "Denenecek", "r.confirmTagDelete": "Sil?",
      "r.noneTag": "\"{tag}\" etiketli tarif yok.", "r.none": "Tarif bulunamadı.",
      "r.minutes": "dakika", "r.servings": "porsiyon", "r.ingredientCount": "malzeme",
      "r.ingredients": "Malzemeler", "r.steps": "Yapılışı", "r.notes": "Notlar",
      "r.confirmDelete": "Emin misin? Tekrar bas",
      "r.formNew": "Yeni tarif", "r.formEdit": "Tarifi düzenle",
      "r.addPhoto": "Fotoğraf ekle", "r.choosePhoto": "Fotoğraf seç", "r.removePhoto": "Kaldır", "r.dragPhoto": "Fotoğrafı sürükleyerek konumlandır",
      "r.preparing": "Hazırlanıyor…", "r.photoFail": "Bu fotoğraf açılamadı, başka birini dene.",
      "r.photoSaveFail": "Fotoğraf kaydedilemedi. Cihazda yer kalmamış olabilir.",
      "r.name": "Yemeğin adı", "r.emoji": "Emoji",
      "r.tagsLabel": "Etiketler <small>(dokunarak seç ya da yenisini ekle)</small>",
      "r.tagPlaceholder": "Yeni etiket, örn. Main, Soup", "r.noTagsYet": "Henüz etiket yok, aşağıdan ilkini ekle.",
      "r.time": "Süre (dk)", "r.servingsLabel": "Porsiyon",
      "r.ingredientsLabel": "Malzemeler <small>(her satıra bir tane)</small>",
      "r.stepsLabel": "Yapılışı <small>(her satıra bir adım)</small>",
      "r.notesLabel": "Notlar",

      // diyet
      "d.title": "Diyet", "d.week": "Hafta", "d.prevWeek": "Önceki hafta", "d.nextWeek": "Sonraki hafta",
      "d.thisWeek": "Bu hafta", "d.list": "Diyetisyenimin listesi", "d.upload": "+ Fotoğraf / PDF ekle",
      "d.emptyFiles": "Diyetisyeninin bu hafta gönderdiği listenin fotoğrafını, ekran görüntüsünü ya da PDF'ini buraya ekleyebilirsin.",
      "d.open": "{name} aç", "d.plan": "Haftalık plan", "d.copyPrev": "Geçen haftanın planını kopyala",
      "d.today": "Bugün", "d.notes": "Notlar",
      "d.notesPlaceholder": "Diyetisyeninin mesajını buraya yapıştırabilir ya da kendi notlarını yazabilirsin.",
      "d.addFail": "\"{name}\" eklenemedi.", "d.confirmRemove": "Sil?", "d.notFound": "Dosya bulunamadı.",
      "d.options": "Haftalık seçenekler", "d.optsEmpty": "Diyetisyenin gün gün değil de seçenek seçenek liste verdiyse, öğünlerin seçeneklerini ve haftada kaç kez yenebileceklerini buraya ekleyebilirsin.", "d.optStart": "Seçenekleri ekle", "d.optEdit": "Düzenle", "d.optDone": "Bitti", "d.copyOpts": "Geçen haftanın seçeneklerini kopyala", "d.optsHint": "Gün tablosunda her öğünün altından o gün hangi seçeneği yediğini seç; sayılar kendiliğinden ilerler. Asistana da söyleyebilirsin: \"akşam balık yedim\".", "d.optsEditHint": "Sayı kutusu haftada kaç kez yenebileceği; boş bırakırsan serbest. Diyetisyenin yazısını \"Metinden ekle\"ye yapıştırırsan seçeneklere ben ayırırım.", "d.optName": "Seçenek adı", "d.optDetail": "Ayrıntı: her satıra bir madde (miktarlar, yanındakiler…)", "d.optTimes": "Haftada kaç kez", "d.optFree": "Serbest", "d.optUsed": "{n} kez", "d.optAdd": "+ Seçenek", "d.optPaste": "Metinden ekle", "d.optPastePh": "Diyetisyenin listesinden bu öğünün yazısını buraya yapıştır…", "d.optPasteGo": "Ayır ve ekle", "d.optPick": "Seçenek seç…", "d.fullscreen": "Tam ekran aç",
      "d.days": ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"],
      "meal.kahvalti": "Kahvaltı", "meal.ara1": "Ara Öğün", "meal.ogle": "Öğle", "meal.ara2": "Ara Öğün",
      "meal.aksam": "Akşam", "meal.gece": "Gece",

      // wellness
      "w.title": "Wellness Takibi",
      months: ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"],
      monthsShort: ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"],
      "w.prevYear": "Önceki yıl", "w.nextYear": "Sonraki yıl", "w.yearChip": "★ {y} Yıllık",
      "w.dashboard": "Alışkanlık Paneli", "w.weightDashboard": "Kilo & Vücut Takibi", "w.weightYear": "Aylık Kilo Özeti", "w.goal": "Hedef", "w.habitTracker": "Alışkanlık Takibi",
      "w.habit": "Alışkanlık", "w.total": "Toplam", "w.progress": "İlerleme", "w.dailyProgress": "Günlük İlerleme",
      "w.monthlyProgress": "Aylık İlerleme", "w.overall": "Genel Aylık İlerleme", "w.completed": "Tamamlanan Alışkanlıklar",
      "w.weightTracker": "Günlük Kilo Takibi", "w.date": "Tarih", "w.weightKg": "Kilo (kg)", "w.dailyChange": "Günlük Değişim",
      "w.weightSummary": "Aylık Kilo Özeti", "w.startWeight": "Başlangıç Kilosu", "w.currentWeight": "Güncel Kilo",
      "w.avgWeight": "Ortalama Kilo", "w.toGoal": "Hedefe Kalan", "w.toLose": "vermelisin", "w.toGain": "almalısın", "w.atGoal": "Hedeftesin 🎉", "h.spearmint": "Kıvırcık Nane", "w.monthlyChange": "Aylık Değişim",
      "w.measurements": "Aylık Vücut Ölçüleri", "w.measureDate": "Ölçüm Tarihi",
      "w.measurement": "Ölçü", "w.previous": "Önceki", "w.current": "Güncel", "w.change": "Değişim",
      "w.habits": "Alışkanlıklar",
      "w.habitsHint": "Her satıra bir alışkanlık yaz. Değişiklik bu ayı ve bundan sonra açacağın yeni ayları etkiler.",
      "w.yearTitle": "{y} Yıllık Özet", "w.yearSub": "Yıllık Wellness Paneli · Aylık takiplerden otomatik hesaplanır",
      "w.monthlyOverview": "Aylık Genel Bakış", "w.month": "Ay", "w.habitProgress": "Alışkanlık İlerlemesi",
      "w.possible": "Olası Alışkanlıklar", "w.weightChange": "Kilo Değişimi", "w.yearTotal": "Yıl Toplamı",
      "w.byMonth": "Aylara Göre Alışkanlık İlerlemesi", "w.year": "Yıl",
      "w.bodyYear": "Vücut Ölçüleri · Ay Sonu Değerleri", "w.yearChange": "Yıllık Değişim",
      "m.weight": "Kilo (kg)", "m.fat": "Yağ Oranı (%)", "m.fatkg": "Yağ Oranı (kg)", "m.musclepct": "Kas Kütlesi (%)", "m.muscle": "Kas Kütlesi (kg)", "m.chest": "Göğüs",
      "m.underbust": "Göğüs Altı", "m.waist": "Bel", "m.belly": "Alt Göbek", "m.hips": "Kalça",
      "m.rarm": "Sağ Kol", "m.larm": "Sol Kol", "m.rthigh": "Sağ Uyluk", "m.lthigh": "Sol Uyluk",
      "m.rcalf": "Sağ Baldır", "m.lcalf": "Sol Baldır",
    },

    en: {
      back: "Back", close: "Close", cancel: "Cancel", save: "Save", delete: "Delete", edit: "Edit", add: "Add",
      language: "Language", "theme.toDark": "Switch to dark theme", "theme.toLight": "Switch to light theme",
      "nav.home": "Home", menu: "Menu", "nav.recipes": "Recipes", "nav.diet": "Diet", "nav.wellness": "Wellness", "nav.mealprep": "Meal Prep", "mealprep.title": "Meal Prep", "mealprep.soon": "This section is coming soon.", "nav.habits": "Habit Tracker", "nav.weight": "Weight", "habits.title": "Habit Tracker", "weight.title": "Weight Tracking", "nav.water": "Water", "water.title": "Water", "water.soon": "This section is coming soon.", "nav.ideas": "Ideas", "ai.open": "Assistant", "ai.close": "Close", "ai.clear": "Clear chat", "ai.settings": "Settings", "ai.send": "Send", "ai.mic": "Speak", "ai.ph": "Type a command or tap the mic", "ai.listen": "Listening mode", "ai.listenHint": "When on, Aurea wakes up when you say \"Aurea\" while the app is open, and goes to sleep when you say \"close\". It may use a bit more battery.", "ai.siriHint": "For Siri: in the Shortcuts app, create a shortcut named \"Aurea\" that opens this address:", "ai.save": "Save", "ai.st.off": "Type or tap the mic", "ai.st.wake": "Waiting for you to say \"Aurea\"", "ai.st.command": "Listening…", "ai.st.speaking": "Speaking…", "ai.empty": "Hi! Tap the mic and talk, or type. Say \"what can you do\" to hear examples. With listening mode on, just say \"Aurea\"; say \"close\" and I'll go to sleep.", "ai.bye": "See you.", "ai.error": "Something went wrong. Could you try again?", "ai.noMic": "This browser doesn't support voice commands; you can type instead.", "ai.micDenied": "Microphone permission wasn't granted. You can allow it for Aurea in the browser settings.", "ai.todo": "To Do", "ai.shop": "Shopping", "ai.w.today": "today", "ai.w.tomorrow": "tomorrow", "ai.w.yesterday": "yesterday", "ai.w.thisWeek": "this week", "ai.w.nextWeek": "next week", "ai.p.week": "This week", "ai.p.month": "This month", "ai.p.all": "Since you started", "ai.r.hello": "Hi! What can I do for you?", "ai.r.thanks": "You're welcome, see you!", "ai.r.howAreYou": "I'm good, thanks! How can I help?", "ai.r.help": "For example you can say: add milk and eggs to the shopping list. Add dentist tomorrow at 3 pm. What's on today? Mark spearmint tea. Which habits are left? I had oatmeal for breakfast. I weigh 113.4 kg. How much did I lose this week? Open recipes. Speak Turkish. You can keep it short too: say 113.3 for your weight, workout to mark it, or tomorrow for your schedule. Say close to finish.", "ai.r.unknown": "I didn't get that. Say \"what can you do\" to hear examples.", "ai.r.time": "It's {time}.", "ai.r.date": "Today is {date}.", "ai.r.opened": "Opened {page}.", "ai.r.whatToAdd": "What should I add?", "ai.r.cancelled": "Okay, cancelled.", "ai.r.ok": "Okay.", "ai.r.rnStart": "Okay, let's add a new recipe. You can say \"cancel\" anytime. What's it called?", "ai.r.rnName": "It's {name}.", "ai.r.rnAskTime": "How long does it take?", "ai.r.rnAskTags": "Which tags should I add? For example {ex}. You can say more than one, or \"skip\".", "ai.r.rnTags": "Tags: {tags}.", "ai.r.rnNewTag": "(new tag)", "ai.r.rnNoTags": "No tags.", "ai.r.rnAskRating": "How many stars? Say 1 to 5, or \"skip\".", "ai.r.rnRating": "{n} stars.", "ai.r.rnNoRating": "No rating.", "ai.r.rnRatingAgain": "I didn't get that. How many stars, 1 to 5? Or say \"skip\".", "ai.r.rnSetRating": "Set the rating to {n} stars.", "ai.r.rnTagsAdded": "Added tags: {tags}.", "ai.r.rnTimeAgain": "I didn't get the time. Could you say something like \"45 minutes\" or \"1 hour\"? Say \"skip\" if you don't know.", "ai.r.rnAskServ": "How many servings?", "ai.r.rnNumAgain": "I didn't get the number. {q} Say \"skip\" if you don't know.", "ai.r.rnAskCount": "How many ingredients are there?", "ai.r.rnIngStart": "Now tell me the ingredients one by one; say \"that's it\" when you're done.", "ai.r.rnAskIng": "Ingredient {n}?", "ai.r.rnIngReached": "That's all {n} ingredients you mentioned. Say another one if there's more, or \"that's it\".", "ai.r.rnIngDone": "I wrote {n} ingredients. Now the steps: tell me one at a time, and say \"that's it\" when you're done.", "ai.r.rnAskStep": "Step {n}?", "ai.r.rnStepsDone": "I wrote {n} steps.", "ai.r.rnAskNotes": "Anything for the notes? Tell me and I'll write it, or say \"done\".", "ai.r.rnNoteOk": "Note added.", "ai.r.rnAskMoreNotes": "Any more notes? Otherwise say \"done\".", "ai.r.rnConfirm": "Is everything done? Say \"yes\" and I'll save the recipe, or tell me what to add.", "ai.r.rnWhatToAdd": "What would you like to add? For example \"add salt to the ingredients\", \"add preheat the oven to the steps as step 3\" or \"add serve warm to the notes\".", "ai.r.rnEditHelp": "I didn't get that. Say \"yes\" to save, or tell me what to add to the ingredients, steps or notes.", "ai.r.rnSaved": "Saved and opened {name}: {ing} ingredients, {steps} steps. Enjoy!", "ai.r.rnCancelled": "Okay, I didn't save the recipe.", "ai.r.rnIngAdded": "Added to the ingredients: {item}.", "ai.r.rnStepAdded": "Added as step {n}: {text}.", "ai.r.rnNoteAdded": "Added to the notes: {text}.", "ai.r.rnSetTime": "Set the time to {n} minutes.", "ai.r.rnSetServ": "Set servings to {n}.", "ai.r.rnSetName": "Renamed it to {name}.", "ai.r.rnUndone": "Removed: {item}.", "ai.r.rnNothing": "There's nothing to remove.", "ai.r.rnContinue": "Let's continue.", "ai.r.rOpened": "Opened the {name} recipe. You can ask for the ingredients, the steps, servings or time.", "ai.r.rWhich": "Which recipe? Just say its name.", "ai.r.tagList": "There are {n} recipes tagged {tag}: {items}.", "ai.r.tagMore": "And {n} more; they're all on screen.", "ai.r.tagEmpty": "There are no recipes tagged {tag} yet.", "ai.r.rMany": "There are several: {items}. Which one should I open?", "ai.r.rIng": "Ingredients for {name}: {items}.", "ai.r.rNoIng": "No ingredients are listed for {name}.", "ai.r.rSteps": "How to make {name}: {steps}", "ai.r.rStep": "Step {n}: {text}", "ai.r.rNoSteps": "No steps are written for {name}.", "ai.r.rStepsDone": "That was all the steps. Enjoy!", "ai.r.rLast": "That was the last step.", "ai.r.rServ": "{name} serves {n}.", "ai.r.rNoServ": "No servings are listed for {name}.", "ai.r.rTime": "{name} takes about {dur}.", "ai.r.rNoTime": "No time is listed for {name}.", "ai.r.rH": "{h} hours", "ai.r.rM": "{m} minutes", "ai.r.rHM": "{h} hours {m} minutes", "ai.r.rNotes": "The notes for {name} say: {notes}", "ai.r.rNoNotes": "There's nothing written in the notes for {name}.", "ai.r.oClearConfirm": "Delete all {n} options for this week? The picks in the day table will be removed too. Say yes or no.", "ai.r.oCleared": "Cleared the weekly options ({n}).", "ai.r.oEmpty": "There are no options for this week.", "ai.r.oAskMeal": "Which meal? Breakfast, snack or dinner.", "ai.r.oMealAgain": "I didn't get the meal. Breakfast, snack or dinner?", "ai.r.oMealSet": "{meal}.", "ai.r.oAskName": "What's the option called?", "ai.r.oAskTimes": "How many times a week can you have it? Say \"no limit\" if there's none.", "ai.r.oTimesAgain": "I didn't get that. How many times a week? For example \"3\" or \"no limit\".", "ai.r.oFree": "No limit.", "ai.r.oTimes": "{n} times a week.", "ai.r.oAskDetail": "Tell me the details. You can separate items three ways: count them (\"one plain omelette, two olives\"), say \"comma\" between them, or say \"item one …, item two …\". Say \"that's it\" when done.", "ai.r.oItems": "Wrote {n} items.", "ai.r.oAskMoreDetail": "Anything else? Otherwise say \"that's it\".", "ai.r.oSaved": "Added {name} to {meal}: {times}, {n} items.", "ai.r.oSavedTimes": "{n} times a week", "ai.r.oSavedFree": "no limit", "ai.r.oAskMore": "Shall we add another option?", "ai.r.oDone": "Okay, your weekly options are ready.", "ai.r.oCancelled": "Okay, I didn't add that option.", "ai.r.optCounted": "Counted as {name} from your weekly options ({used}/{times}).", "ai.r.optOver": "Counted as {name}, but you've gone over this week's limit ({used}/{times}).", "ai.r.optCountedFree": "Marked as {name} from your weekly options.", "ai.r.optNone": "No options added for this week. You can add them under Weekly options on the Diet page.", "ai.r.optLeft": "{name}: {times} times this week, you've had it {used} times; {left} more to go.", "ai.r.optNoneLeft": "{name}: you've used all {times} this week.", "ai.r.optFreeLeft": "{name} has no limit; you've had it {used} times this week.", "ai.r.optItemLeft": "{name} {left} more", "ai.r.optItemDone": "{name} (used up)", "ai.r.optMeal": "{meal}: {items}.", "ai.r.optDetail": "The {name} menu has: {detail}.", "ai.r.optNoMatch": "I couldn't find that in this week's options.", "ai.r.menuAdded": "Added the {name} menu to {meal} {when} ({n} items).", "ai.r.menuNotFound": "I couldn't find a menu like that in this week's {meal} options.", "ai.r.optNoDetail": "There are no details for {name} yet. You can add them with Edit on the Diet page.", "ai.r.petLoved": "{name} is so happy!|{name} is wagging their tail!|{name} loves you too!", "ai.r.petsLoved": "{name} are so happy!|{name} are wagging their tails!|{name} love you too!", "ai.r.wsSummary": "Your weight summary for {month}: you started at {start} kg and you're now at {current} kg. {goal} {change}", "ai.r.wsNone": "No weight entries for {month} yet.", "ai.r.wsLost": "This month you lost {diff} kg.", "ai.r.wsGained": "This month you gained {diff} kg.", "ai.r.wsNoChange": "No change yet this month.", "ai.r.wsAbove": "You're {left} kg below your goal.", "ai.r.mStart": "Okay, let's enter your monthly body measurements. Say \"skip\" to skip one, \"back\" to go back, \"finish\" to stop. First, the date: today, or another day?", "ai.r.mAskDate": "What's the measurement date?", "ai.r.mDateAgain": "I didn't get the date. Could you say \"today\" or \"7 December\"?", "ai.r.mDateSet": "Measurement date: {when}.", "ai.r.mSaved": "{label} {value}.", "ai.r.mSkipped": "Skipped.", "ai.r.mAgain": "I didn't get the number. {q} Say \"skip\" to skip it.", "ai.r.mDone": "Done! I saved {n} values from the measurement {when} on the Weight page.", "ai.r.mNone": "Okay, I stopped. Nothing was saved.", "ai.q.weight": "What's your weight in kg?", "ai.q.fat": "Body fat, what percent?", "ai.q.fatkg": "Body fat in kg?", "ai.q.musclepct": "Muscle mass, what percent?", "ai.q.muscle": "Muscle mass in kg?", "ai.q.chest": "Chest in cm?", "ai.q.underbust": "Underbust in cm?", "ai.q.waist": "Waist in cm?", "ai.q.belly": "Lower belly in cm?", "ai.q.hips": "Hips in cm?", "ai.q.rarm": "Right arm in cm?", "ai.q.larm": "Left arm in cm?", "ai.q.rthigh": "Right thigh in cm?", "ai.q.lthigh": "Left thigh in cm?", "ai.q.rcalf": "Right calf in cm?", "ai.q.lcalf": "Left calf in cm?", "ai.ml2.weight": "Weight", "ai.ml2.fat": "Body fat", "ai.ml2.fatkg": "Body fat", "ai.ml2.musclepct": "Muscle mass", "ai.ml2.muscle": "Muscle mass", "ai.ml2.chest": "Chest", "ai.ml2.underbust": "Underbust", "ai.ml2.waist": "Waist", "ai.ml2.belly": "Lower belly", "ai.ml2.hips": "Hips", "ai.ml2.rarm": "Right arm", "ai.ml2.larm": "Left arm", "ai.ml2.rthigh": "Right thigh", "ai.ml2.lthigh": "Left thigh", "ai.ml2.rcalf": "Right calf", "ai.ml2.lcalf": "Left calf", "ai.r.listAdded": "Added to {list}: {items}.", "ai.r.listEmpty": "Your {list} list is empty.", "ai.r.listAllDone": "Everything on your {list} list is done.", "ai.r.listRead": "You have {n} on your {list} list: {items}.", "ai.r.listReadDone": "{done} done.", "ai.r.itemDone": "Checked off {item}.", "ai.r.itemRemoved": "Removed {item} from {list}.", "ai.r.itemNotFound": "I couldn't find that on your {list} list.", "ai.r.cleared": "Cleared bought items ({n}).", "ai.r.clearedTodo": "Cleared done items ({n}).", "ai.r.clearConfirm": "Delete all {n} items on your {list} list? Say yes or no.", "ai.r.clearedAll": "Emptied your {list} list ({n} items).", "ai.r.habitDone": "Marked {habit}.", "ai.r.habitUndone": "Unmarked {habit}.", "ai.r.habitAlready": "{habit} was already marked.", "ai.r.habitAlreadyOff": "{habit} wasn't marked.", "ai.r.habitLeft": "{n} habits left: {items}.", "ai.r.habitAllDone": "You've done all of today's habits, great job!", "ai.r.weightSaved": "Saved {kg} kg for {when}. {left}", "ai.r.weightNow": "Your last entry is {kg} kg. {left}", "ai.r.left": "{left} kg to go to your goal.", "ai.r.goalReached": "You've reached your goal, congratulations!", "ai.r.weightNone": "No weight entries yet.", "ai.r.weightLost": "{period} you lost {diff} kg.", "ai.r.weightGained": "{period} you gained {diff} kg.", "ai.r.weightNoChange": "{period} your weight hasn't changed.", "ai.r.ideaAdded": "Noted in Ideas: {text}.", "ai.r.evAdded": "Added \"{title}\" to the calendar {when}.", "ai.r.evTag": "Tag: {tag}.", "ai.r.askDate": "Which day should I add it to?", "ai.r.evNone": "Nothing on the calendar {when}.", "ai.r.evList": "{when}: {items}.", "ai.r.todoToo": "{n} on your to-do list: {items}.", "ai.r.evNotFound": "I couldn't find that on the calendar.", "ai.r.evConfirmDel": "Delete \"{title}\" {when}? Say yes or no.", "ai.r.deleted": "Deleted.", "ai.r.langSet": "Okay, I'll speak English now.", "ai.r.mealAdded": "Added to {meal} {when}: {food}.", "clock.toggle": "Clock: switch between 24-hour and AM/PM", "ai.r.mealNone": "Nothing in the diet table {when}.", "ai.r.mealNoneOne": "Nothing logged for {meal} {when}.", "ai.r.mealRead": "{when} you had {parts}.", "ai.r.mealPart": "{items} for {meal}", "ai.r.mealClearConfirm": "Delete the {n} items for {meal} {when}? Say yes or no.", "ai.r.mealCleared": "Cleared {meal} {when}.", "ai.mc.kahvalti": "breakfast", "ai.mc.ara1": "the snack", "ai.mc.aksam": "dinner", "ai.mc.all": "all meals", "ai.mo.kahvalti": "breakfast", "ai.mo.ara1": "the snack", "ai.mo.aksam": "dinner", "ai.mo.all": "all meals", "ai.ml.kahvalti": "breakfast", "ai.ml.ara1": "a snack", "ai.ml.aksam": "dinner", "ai.m.kahvalti": "breakfast", "ai.m.ara1": "the snack", "ai.m.aksam": "dinner", "ai.rate": "Speaking speed", "ai.rate1": "Normal", "ai.rate15": "A bit faster", "ai.rate2": "Fast", "ai.rate3": "Faster", "ai.rate4": "Very fast", "ai.voiceTr": "Turkish voice", "ai.voiceEn": "English voice", "ai.voiceAuto": "Automatic", "ai.try": "Listen", "ai.sample.tr": "Merhaba, ben Aurea. Bugün sana nasıl yardım edebilirim?", "ai.sample.en": "Hi, I'm Aurea. How can I help you today?", "ai.voiceHint": "For more natural voices, download them on your device. Mac: System Settings › Accessibility › Spoken Content › System voice › Manage Voices. iPhone: Settings › Accessibility › Spoken Content › Voices. Reopen Aurea afterwards. (Siri voices don't appear in this list.)", "ai.lang": "Assistant language", "ai.langAuto": "Same as the app", "ai.langHint": "You can also switch while talking: say \"speak Turkish\" or \"İngilizce konuş\". Turkish names are read in Turkish even when I speak English.", "ideas.title": "Ideas", "ideas.hint": "Click any text to edit it. To delete a note, press ✕ or clear its text.", "ideas.itemPh": "Add a note", "ideas.sectionPh": "Section name", "ideas.newSection": "New section", "ideas.delSection": "Delete section", "ideas.confirmDel": "Delete the \"{name}\" section and all its notes?",

      "nav.workout": "Workout", "home.workout": "Workout", "home.workoutSub": "Program & workout videos",
      "wo.title": "Workout", "wo.program": "Weekly program",
      "wo.days": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Morning"],
      "wo.addRow": "+ Add row", "wo.deleteRow": "Delete row", "wo.confirm": "Delete?",
      "wo.videos": "Workout Videos", "wo.newVideo": "+ New video", "wo.all": "All",
      "wo.duration": "Duration", "wo.minutesWord": "Minutes", "wo.none": "No videos match this filter.",
      "wo.category": "Category", "wo.focus": "Focus", "wo.minutesLabel": "Minutes", "wo.url": "YouTube link",
      "wo.openYT": "Open on YouTube", "wo.noUrl": "No link added", "wo.play": "Open video",
      "wo.formNew": "New video", "wo.formEdit": "Edit video", "wo.name": "Video name",
      "wo.addCat": "New category, e.g. Yoga", "wo.addFocus": "New focus, e.g. Abs",
      "wo.cover": "Cover photo (optional)", "wo.coverHint": "Leave empty to use the YouTube thumbnail automatically.",
      "cal.prevMonth": "Previous month", "cal.nextMonth": "Next month", "cal.today": "Today",
      "cal.weekdays": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      "todo.title": "To Do List", "todo.ph": "Add an item…", "todo.add": "Add", "todo.empty": "Nothing yet. Add one above.", "todo.fromCal": "From calendar (Tasks)", "shop.title": "Shopping List", "shop.ph": "Add something to buy…", "shop.empty": "Nothing to buy.", "shop.clear": "Clear bought items",
      "cal.add": "+ Add", "cal.empty": "Nothing on this day.",
      "cal.newEvent": "New entry", "cal.editEvent": "Edit entry",
      "cal.eventTitle": "Title", "cal.eventTitlePh": "What's happening?", "cal.date": "Date", "cal.time": "Start time", "cal.endTime": "End time", "cal.endBeforeStart": "End time must be after the start time.",
      "cal.tag": "Tag", "cal.noTag": "No tag", "cal.note": "Note",
      "cal.yearly": "Repeat every year", "cal.yearlyShort": "yearly",
      "cal.confirmDelete": "Sure? Tap again",
      "cal.editTags": "✎ Edit tags", "cal.tags": "Calendar tags",
      "cal.tagsHint": "Tap Edit next to a tag to change its name or color.",
      "tag.special": "Special Events", "tag.appt": "Appointments", "tag.bday": "Birthdays", "tag.sport": "Sport", "tag.lesson": "Lessons", "tag.work": "Work", "tag.tasks": "Tasks", "cal.tagName": "Tag name", "cal.newTag": "+ New tag", "cal.color": "Color", "cal.colorCode": "Color code", "cal.done": "Done",
      "home.recipes": "Recipes", "home.recipeCount": "{n} recipes",
      "home.diet": "Diet", "home.dietSub": "My weekly diet plan",
      "home.wellness": "Wellness Tracker", "home.wellnessSub": "Monthly habits & weight tracking",

      "r.title": "Recipes", "r.new": "+ New recipe", "r.tags": "Tags", "r.search": "Search recipes or tags…",
      "r.all": "All", "r.newTagPh": "New tag…", "r.addTag": "Add tag", "r.removeTag": "Delete tag", "r.tagHint": "Tags you add to recipes will show up here.",
      "r.minShort": "{n} min", "r.serves": "Serves {n}",
      "r.rating": "Rating", "r.starAria": "{n} stars",
      "r.addFav": "Add to favorites", "r.removeFav": "Remove from favorites",
      "r.editTags": "Edit tags", "r.doneEditing": "Done",
      "r.editHint": "Reorder with ▲▼, type to rename, tap ✕ to delete.", "r.favKeep": "Fav can't be deleted; the ♥ button on recipes uses it. You can rename it.",
      "r.moveUp": "Move up", "r.moveDown": "Move down",
      "tag.Sweet": "Sweet",
      "tag.Dessert": "Dessert",
      "tag.Drink": "Drink",
      "tag.Breakfast": "Breakfast",
      "tag.Sandwich/Wrap": "Sandwich/Wrap",
      "tag.Snack": "Snack",
      "tag.Soup": "Soup",
      "tag.Dinner": "Dinner",
      "tag.Lunch": "Lunch",
      "tag.Main": "Main",
      "tag.Hamur": "Pastry",
      "tag.Salad": "Salad",
      "tag.One Pan": "One Pan",
      "tag.Vegan": "Vegan",
      "tag.Try": "Try", "r.confirmTagDelete": "Delete?",
      "r.noneTag": "No recipes tagged \"{tag}\".", "r.none": "No recipes found.",
      "r.minutes": "minutes", "r.servings": "servings", "r.ingredientCount": "ingredients",
      "r.ingredients": "Ingredients", "r.steps": "Directions", "r.notes": "Notes",
      "r.confirmDelete": "Sure? Tap again",
      "r.formNew": "New recipe", "r.formEdit": "Edit recipe",
      "r.addPhoto": "Add photo", "r.choosePhoto": "Choose photo", "r.removePhoto": "Remove", "r.dragPhoto": "Drag the photo to reposition it",
      "r.preparing": "Preparing…", "r.photoFail": "Couldn't open this photo, try another one.",
      "r.photoSaveFail": "Couldn't save the photo. The device may be out of space.",
      "r.name": "Dish name", "r.emoji": "Emoji",
      "r.tagsLabel": "Tags <small>(tap to select or add a new one)</small>",
      "r.tagPlaceholder": "New tag, e.g. Main, Soup", "r.noTagsYet": "No tags yet, add your first one below.",
      "r.time": "Time (min)", "r.servingsLabel": "Servings",
      "r.ingredientsLabel": "Ingredients <small>(one per line)</small>",
      "r.stepsLabel": "Directions <small>(one step per line)</small>",
      "r.notesLabel": "Notes",

      "d.title": "Diet", "d.week": "Week", "d.prevWeek": "Previous week", "d.nextWeek": "Next week",
      "d.thisWeek": "This week", "d.list": "My dietitian's plan", "d.upload": "+ Add photo / PDF",
      "d.emptyFiles": "Add a photo, screenshot or PDF of the plan your dietitian sent this week.",
      "d.open": "Open {name}", "d.plan": "Weekly plan", "d.copyPrev": "Copy last week's plan",
      "d.today": "Today", "d.notes": "Notes",
      "d.notesPlaceholder": "Paste your dietitian's message here or write your own notes.",
      "d.addFail": "Couldn't add \"{name}\".", "d.confirmRemove": "Delete?", "d.notFound": "File not found.",
      "d.options": "Weekly options", "d.optsEmpty": "If your dietitian gives you options instead of a day-by-day plan, add each meal's options here, with how many times a week you can have them.", "d.optStart": "Add options", "d.optEdit": "Edit", "d.optDone": "Done", "d.copyOpts": "Copy last week's options", "d.optsHint": "In the day table, pick which option you had under each meal; the counts update by themselves. You can also tell the assistant: \"I had fish for dinner\".", "d.optsEditHint": "The number is how many times a week; leave it empty for no limit. Paste your dietitian's text into \"Add from text\" and I'll split it into options.", "d.optName": "Option name", "d.optDetail": "Details: one item per line (amounts, sides…)", "d.optTimes": "Times per week", "d.optFree": "No limit", "d.optUsed": "{n}×", "d.optAdd": "+ Option", "d.optPaste": "Add from text", "d.optPastePh": "Paste this meal's part of your dietitian's list here…", "d.optPasteGo": "Split and add", "d.optPick": "Pick an option…", "d.fullscreen": "Open full screen",
      "d.days": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      "meal.kahvalti": "Breakfast", "meal.ara1": "Snack", "meal.ogle": "Lunch", "meal.ara2": "Snack",
      "meal.aksam": "Dinner", "meal.gece": "Late snack",

      "w.title": "Wellness Tracker",
      months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      monthsShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      "w.prevYear": "Previous year", "w.nextYear": "Next year", "w.yearChip": "★ {y} Yearly",
      "w.dashboard": "Habit Dashboard", "w.weightDashboard": "Weight & Body Tracking", "w.weightYear": "Monthly Weight Summary", "w.goal": "Goal", "w.habitTracker": "Habit Tracker",
      "w.habit": "Habit", "w.total": "Total", "w.progress": "Progress", "w.dailyProgress": "Daily Progress",
      "w.monthlyProgress": "Monthly Progress", "w.overall": "Overall Monthly Progress", "w.completed": "Completed Habits",
      "w.weightTracker": "Daily Weight Tracker", "w.date": "Date", "w.weightKg": "Weight (kg)", "w.dailyChange": "Daily Change",
      "w.weightSummary": "Monthly Weight Summary", "w.startWeight": "Starting Weight", "w.currentWeight": "Current Weight",
      "w.avgWeight": "Average Weight", "w.toGoal": "Left to Goal", "w.toLose": "to lose", "w.toGain": "to gain", "w.atGoal": "At goal 🎉", "h.spearmint": "Spearmint Tea", "w.monthlyChange": "Monthly Change",
      "w.measurements": "Monthly Body Measurements", "w.measureDate": "Measurement Date",
      "w.measurement": "Measurement", "w.previous": "Previous", "w.current": "Current", "w.change": "Change",
      "w.habits": "Habits",
      "w.habitsHint": "One habit per line. Changes apply to this month and to new months you open after it.",
      "w.yearTitle": "{y} Yearly Overview", "w.yearSub": "Annual Wellness Dashboard · Automatically linked to monthly trackers",
      "w.monthlyOverview": "Monthly Overview", "w.month": "Month", "w.habitProgress": "Habit Progress",
      "w.possible": "Possible Habits", "w.weightChange": "Weight Change", "w.yearTotal": "Year Total",
      "w.byMonth": "Habit Progress by Month", "w.year": "Year",
      "w.bodyYear": "Body Measurements · Monthly End Values", "w.yearChange": "Year Change",
      "m.weight": "Weight (kg)", "m.fat": "Body Fat (%)", "m.fatkg": "Body Fat (kg)", "m.musclepct": "Muscle Mass (%)", "m.muscle": "Muscle Mass (kg)", "m.chest": "Chest",
      "m.underbust": "Underbust", "m.waist": "Waist", "m.belly": "Lower Belly", "m.hips": "Hips",
      "m.rarm": "Right Arm", "m.larm": "Left Arm", "m.rthigh": "Right Thigh", "m.lthigh": "Left Thigh",
      "m.rcalf": "Right Calf", "m.lcalf": "Left Calf",
    },
  };

  let lang = "tr";
  try { if (localStorage.getItem(LKEY) === "en") lang = "en"; } catch {}

  function t(key, vars) { return tl(lang, key, vars); }
  // Belirli bir dilde çeviri (asistan uygulamadan farklı dilde konuşabilir)
  function tl(lng, key, vars) {
    let s = (dict[lng] || dict[lang])[key] ?? dict.tr[key] ?? key;
    if (vars && typeof s === "string") s = s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
    return s;
  }
  const locale = () => (lang === "en" ? "en-GB" : "tr-TR");

  // HTML'deki sabit metinler: data-i18n (yazı), data-i18n-html, data-i18n-ph (placeholder), data-i18n-aria
  function applyStatic(scope = document) {
    document.documentElement.lang = lang;
    scope.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    scope.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    scope.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    scope.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
  }

  function set(next) {
    if (next === lang || !dict[next]) return;
    lang = next;
    try { localStorage.setItem(LKEY, lang); } catch {}
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    applyStatic();
    window.dispatchEvent(new Event("aurea:lang"));
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lang]");
    if (b) set(b.dataset.lang);
  });

  return { t, tl, locale, set, applyStatic, get lang() { return lang; } };
})();
const t = (key, vars) => I18N.t(key, vars);
