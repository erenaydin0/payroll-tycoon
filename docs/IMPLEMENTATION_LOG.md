# Payroll Tycoon uygulama ve kontrol kaydı

Tarih: 30 Kasım 2026. Yönetici uygulama kodu yazmaz; aşağıdaki kaynak değişiklikleri uygulayıcı modellere atanmıştır.

## PT P0 01 MiMo proje iskeleti

MiMo, React/TypeScript/Vite iskeletini, başlangıç ekranını ve CSS yön davranışını oluşturdu. Yönetici kaynakları inceledi, `npm run typecheck` ve `npm run build` komutlarını ayrıca çalıştırdı; ikisi de başarılı. Yerel Vite adresi HTTP 200 döndürdü. Git başlangıç doküman kaydı `e0d89d9`, iskelet ve sprite kaydı `7b024a4`.

Tarayıcı boyutu kontrolü: 390×844'te yataya çevirme ekranı, 844×390'da oyun çerçevesi görüldü. Bunlar gerçek iPhone/Android cihaz testi değildir. Bu kontrol anında ekran statikti, oyun döngüsü henüz bağlanmamıştı.

## Görsel üretim

Yönetici yerleşik ImageGen ile beş PNG üretti ve RGBA/alfa kontrollerini yaptı. İstemler, dosyalar ve P0 bileşik sprite sadeleştirmeleri `ART_ASSETS_v0.1.md` içinde kayıtlıdır. Uygulama entegrasyonunu, MiMo oturumu durdurulduktan sonra Luna tamamladı.

## PT P0 02 DeepSeek oyun ve kayıt modülleri

DeepSeek saf TypeScript oyun kuralları, yerel kayıt/kurtarma, JSON içe/dışa aktarma ve 26 test oluşturdu. Yönetici kapalı ay doğrulamasındaki ay başı/ay sonu kasa karşılaştırmasını incelemede yakaladı ve DeepSeek'e regresyon testiyle düzelttirdi. Yönetici `npm test`, `npm run typecheck` ve `npm run build` çalıştırdı; 26 test ve iki kontrol geçti. Kaynak kaydı `252ccd8`.

Luna ikinci görüş olarak bozuk sürüm alanlarının yüklemede reddedildiği halde kaydetmede üzerine yazılabildiğini bildirdi. Bu dar düzeltme ve üç ek test PT-P0-04-REVIEW göreviyle DeepSeek'e verildi ve tamamlandı. Yönetici 29 testi, TypeScript kontrolünü ve derlemeyi ayrıca doğruladı. Kaynak kaydı `1acf0bf`.

## PT P0 03A Luna ofis bileşeni

MiMo bu görevde kapsam dışı geçici raster işleme aracı hazırlamaya yöneldiği için yönetici oturumu durdurdu. Kullanıcının yetkilendirdiği Luna görevi devralıp yalnızca OfficeScene.tsx, OfficeScene.css ve asset manifest dosyalarını oluşturdu. Orijinal PNG'ler değiştirilmedi. Root bu kaynakların yazarı değildir.

## PT P0 03B Luna oynanabilir arayüz

MiMo'nun yeni entegrasyon oturumu dosya değişikliği üretmeden uzayan planlama aşamasında kaldı. Yönetici oturumun durduğunu doğruladı ve aynı dosyaları Luna'ya devretti. Luna, oyun reducer'ını kullanan App arayüzünü, mobil CSS düzenini, kayıt menüsünü ve README'yi yazdı. Yönetici uygulama kodu yazmadı.

Yönetici incelemesinde kurtarma ekranındaki dosya seçicinin bağlı olmaması, geçerli yedeğin bozuk kayıt üzerine yüklenememesi ve kurtarma uyarısının ölümcül hata gibi sunulması bulundu; Luna'ya düzelttirildi. Son incelemede yedek değişiminin önce bellekte hazırlanıp tek localStorage yazımıyla yapılması, içe aktarma hatasının kurtarma ekranında görünmesi ve iki farklı tahsilat noktasının etiketlerinin ayrılması istendi ve Luna tamamladı. Dosya seçici gizli ve klavye sırasının dışında tutuldu.

## Tarayıcı kabul kontrolü

Yönetici yerel tarayıcıda şu akışı gerçekten tamamladı: müşteri kabulü → yanlış evrak seçimi ve düzeltme → yanlış hesap seçimi ve düzeltme → bordro onayı → fatura tahsilatı → ay kapanışı → sonraki ay. Başlangıç kasa 5.000, hizmet geliri 1.500, kira 350, kurucu gideri 450, dönem sonucu 700 ve kapanış kasa 5.700 oyun birimi olarak görüldü.

Onay aşamasında sayfa yenilendi ve aynı aşamadan devam etti. Son üç kurtarma noktasından tahsil edilmiş fatura durumuna dönüldü; kasa 6.500, sonraki kapanışta 5.700 ve ikinci aya geçildiğinde yine 5.700 olarak görüldü. Yenileme veya kurtarma çift gelir üretmedi. Konsolda hata/uyarı görülmedi.

844×390 ve 667×375 yatay boyutlarında görev paneli içinde kaydırma, 390×844 dikey boyutunda çevirme uyarısı kontrol edildi. 844×390'da ölçülen düğmeler 44–48 CSS px yüksekliğindeydi. Küçük yatay düzende bulunan sayfa yüksekliği taşmasını Luna düzeltti. Son ölçümde 844×390 ve 667×375 için belgenin genişlik/yüksekliği tam görünüm boyutuna eşitti; sayfa taşması yoktu ve görev paneli içeride kaydırılabiliyordu. Fiziksel telefon, çentik, dokunma ve 30 FPS hedefi doğrulanmadı.

İlk JSON indirme olayı bekleyişinde tarayıcı otomasyonu yanıt vermedi. Bağlantı yenilenip olay ve tıklama birlikte başlatılınca dosya aktarımı çalıştı. Yönetici 2. ay kaydını gerçek dosya olarak indirdi, uygulamanın dosya seçicisiyle tekrar yükledi ve yenileme sonrasında 2. ay, 5.700 kasa ve aynı üç kurtarma noktasını gördü. Oyun yedeği olmayan bir JSON seçildiğinde “Kayıt sürümü eksik. Kayıt yüklenmedi.” mesajı gösterildi ve mevcut oyun değişmedi. Bozuk/uyumsuz yerel kayıt ve yazma hataları modül testleriyle doğrulandı; bu durumları tarayıcı deposuna elle enjekte ederek test etmedik.

## Sınırlar

İlk oynanabilir P0; tek kurucu, tek müşteri ve rehberli ay döngüsü. Sonraki ay aynı örnek dosyayı yeni kimliklerle başlatır. Gerçek zamanlı iş yükü, büyüme, yürüme, PWA kurulumu ve mağaza paketi bu teslimde yoktur. 4–7 dakika ilk ay süresi henüz kullanıcı oyun testiyle ölçülmedi.

Luna, kullanıcı tarafından yetkilendirilen yedek uygulayıcı olarak sahne ve ekran entegrasyonunu tamamlamış ve bağımsız kayıt incelemesi yapmıştır. DeepSeek oyun/kayıt modüllerini ve testlerini, MiMo ilk proje iskeletini yazmıştır. Yönetici kapsam, görevler, görseller, inceleme, test ve yerel sürüm kayıtlarını yönetmiştir.

## Son bağımsız kontroller

Son kaynak değişikliklerinden sonra yönetici `npm test` (2 dosya, 29 test), `npm run typecheck`, `npm run build` ve `git diff --check` çalıştırdı; hepsi başarılı. Üç kaynak belgenin Downloads kopyalarıyla SHA-256 eşitliği tekrar kontrol edildi; değişmediler. Uygulama yalnızca yerelde çalıştırıldı, uzaktaki depoya veya yayına gönderilmedi.

## Dikey öncelikli mobil düzen (30 Kasım 2026)

Karar: dikey öncelikli, yatay ve masaüstü de destekli. Dönüş uyarısı kaldırıldı; CSS dikey tek sütunu varsayılan alır, `min-aspect-ratio: 1/1` ile iki sütunlu yatay düzene geçer. Kayıt menüsü dikeyde alt sayfa, ana eylem düğmeleri panelin altında sabit. Kurtarma, yedek yükleme ve yeni oyun `window.location.reload()` yerine `LOAD_STATE` ile yerinde çalışır. Asset yolları `BASE_URL` kullanır.

Tarayıcıda 390×844, 360×640 ve 844×390 boyutlarında yatay taşma yoktu; 360×640'ta görev paneli yalnızca ~230px yüksekliğinde ve içeride kaydırılıyor. Fiziksel cihaz, çentik, klavye ve dokunma doğrulanmadı.

## Para birimi TL (30 Kasım 2026)

Görünen para birimi kurgusal "oyun birimi" yerine TL oldu (`5.700,00 TL`). Tutarlar yine en küçük birimle (kuruş) tam sayı saklanır; kayıtlar etkilenmez. Önceki kayıtlardaki 30 Kasım tarihli "oyun birimi" ifadeleri o günkü tarayıcı kontrolünü anlatır. Hâlâ kurgusal bordro örneğidir, gerçek vergi/SGK hesabı değildir.

## P1a: portföy, kapasite ve haftalık akış (30 Kasım 2026)

İlk ay rehberli öğretici olarak aynen kalır. Ay raporundan sonra oyun portföy döngüsüne geçer (`GameState.portfolio`, `src/portfolio.ts`).

- **Ay = 4 hafta.** Her hafta efektif kapasitenin dörtte biri harcanır. Öncelik verilen müşteri ilk sırada, kalanlar liste sırasıyla beslenir.
- **Müşteriler:** 8 müşterilik sabit katalog (ücret ve iş yükü puanı). Kayıtta yalnızca kimlik ve ilerleme tutulur. Her ay 3 teklif, kayıtlı tohumla deterministik seçilir. En fazla 6 aktif müşteri.
- **Kapasite:** kurucu 40 puan; operasyon uzmanı +32 (maaş 1.100 TL/ay, ayın 1. haftasında işe alınır).
- **Doluluk ve verim:** %85'e kadar verim %100, %100'de %95, sonra yavaş yavaş %80 tabanına iner. Fazla yük dengeli oynamayı geçemez (testle korunur).
- **Gecikme:** zamanında biten iş tam ücret; geciken işte yalnızca tamamlanan kısım, %25 indirimle ödenir. Üst üste iki ay geciken müşteri ayrılır.
- **Ay sonu:** `WORK_WEEK` 4. haftada ayı tek adımda kapatır (fatura, kira, kurucu gideri, maaş); kapanış tekrarlanamaz.
- **Kayıt:** `portfolio` isteğe bağlı alandır; sürüm 1 kalır, eski kayıtlar geçerlidir. Portföy dönemi doğrulaması ayrı (`validatePortfolio`).
- **Testler:** 45 test; 24 aylık üç politika simülasyonu her ay durumu doğrular. Henüz 1000 tohumlu denge testi yok.

## P1b: bordro sayısı, ödeme günü, haftalık nakit ve 2. seviye ofis (30 Kasım 2026)

P1a'nın üstüne yazıldı; yukarıdaki P1a maddelerinden değişenler burada.

- **Müşteri modeli:** 12 müşterilik katalog. Ücret ve iş yükü, müşterinin güncel **bordro sayısından** (`payrolls`) ve karmaşıklığından hesaplanır. Her müşterinin **ödeme günü** haftası vardır (2–4); bordro o haftanın sonuna kadar teslim edilmelidir.
- **Bordro sayısı oynar:** her ay başında her müşteri %25 olasılıkla ±1 değişir (katalog bandı içinde, kayıtlı tohumla deterministik). Değişiklik ay başı mesajında yazılır.
- **Haftalık nakit akışı:** iş biter bitmez fatura o hafta tahsil edilir (kasa hafta içinde değişir). Kira, kurucu gideri ve maaş ay sonunda düşer. Zamanında teslim tam ücret; ödeme gününü kaçıran müşteri `late` olur, biterse %25 indirimle, ay sonunda bitmemişse tamamlanan oranda ödenir.
- **Sıra:** öncelik verilen müşteri, sonra en yakın ödeme günü, sonra liste sırası.
- **Arayüz:** Plan / Müşteriler / Teklifler sekmeleri. Plan'da doluluk kartı ve haftalık yük grafiği (hafta başına teslim edilecek puan, kapasite çizgisi, sıkışık hafta kırmızı). Teklif kartı kabul edilince hangi haftanın sıkışacağını önceden söyler.
- **Kapasite:** kurucu 48 puan (haftada 12), uzman +36. İş yükü formülü `1 + ceil(bordro × karmaşıklık × 1,4)`.
- **2. seviye ofis:** şart 5 müşteri, 25.000 TL kasa ve gecikmesiz geçen ay (ayın 1. haftasında). Taşınma bedeli 6.000 TL (aynı ayın raporunda ayrı satır), kira 350 → 1.000 TL, en fazla 9 müşteri. Çalışan yalnızca 2. seviyede alınabilir ve masası hazırdır. Tekin Abi bu seviyede çay tepsisiyle ofiste yürür (ekonomiye etkisi yok). Taşındığında Tekin Abi karşılama kutusu gösterilir.
- **Çizim:** `tools/pixel/generate_assets.py` iki sahne üretir. 1. seviye dosyaları değişmedi; 2. seviye 280×190 tuvalde (`PT_PIX_S2_*`): geniş oda, kitaplık ve saat, ikinci masa, Tekin Abi (iki yürüyüş karesi). Çalışan, kurucu katmanlarının 2,5 karo kaydırılmış kopyasıdır; görünümü kurucudan farklıdır (diğer cinsiyet, sonraki ten).
- **Kayıt:** `portfolio` şekli değişti. İlk P1a sürümünden kalan kayıtlar doğrulamada otomatik olarak yeni 1. seviye portföye çevrilir (o ayın ilerlemesi ve eski raporlar korunmaz).
- **Testler:** 55 test (portföy, haftalık tahsilat, geç teslim, ayrılma, bordro sayısı değişimi, taşınma, kayıt göçü, 24 aylık politika simülasyonu, denge koruması).

Henüz yok: sözleşme/fiyat seçimi, olay kartları ve şikâyetler, ikinci çalışan veya masa paylaşımı, taşınma sahnesi animasyonu, 1000 tohumlu denge testi, GDD'nin güncellenmesi.

## P1c: alt sekme gezintisi, ekip ve mobil ölçek (30 Kasım 2026)

- **Gezinti:** Üst menü (☰) kalktı. Her zaman ekranın altında dört sekme: Ofis, Müşteriler, Finans, Profil. Sekmeler sayfada tam ekran açılır (sahne yalnızca Ofis'te). Kurulum ekranında sekme çubuğu gizlidir.
- **Ofis:** Sahne + kısa plan paneli (doluluk, teslim takvimi, taşınma kartı), altta sabit ana eylem düğmesi. Geri bildirim, üst çubuğun altında 7 sn sonra kaybolan, dokununca kapanan tek satırlık bildirime taşındı.
- **Müşteriler:** Mevcut müşteriler ve ekip aynı sayfada. "＋ Yeni müşteri" (teklifler) ve "＋ İşe al" (adaylar) alt sayfalara gider, geri okuyla dönülür. Teklifler sekmesi kalktı.
- **Ekip:** Çalışanlar artık adaylardan alınır. 4 tip: Yeni mezun (ucuz, 2. ve 4. ayda +3 kapasite), Dengeli uzman, Deneyimli (yüksek kapasite ve maaş), Hızlı ama yorulur (doluluk %85'i aşınca kapasitesi %15 düşer). Her ay 3 aday, kapasite ±2 ve maaş ±%5 değişimle üretilir (deterministik). En fazla 2 çalışan; ikinci kişi masayı paylaşır (her ikisi ×0,95) ve sahnede sırayla görünür. İşten çıkarma bir aylık maaş tutarında tek seferlik gider; ayın raporunda "Tek seferlik gider" satırıdır.
- **Finans:** Kasa, ay beklentisi (gelir, kira, kurucu gideri, maaşlar, beklenen net), %35'i aşan müşteri yoğunlaşma uyarısı, son aylar listesi.
- **Profil:** Kurucu kartı, kayıt işlemleri (yedek indir/yükle, kurtarma noktası), iki adımlı onaylı "Yeni oyun".
- **Kayıt:** `staff` (0/1) yerine `employees` ve `candidates`. Önceki sürümden kalan `staff` kayıtları doğrulamada otomatik göç eder (staff=1 ise "Operasyon uzmanı" adlı dengeli bir çalışan).
- **Mobil ölçek:** Taban yazı 15 px, başlıklar 18 px, daha sıkı kart boşlukları, sahne genişliği `36dvh` ile sınırlı. Açıklama paragrafları kısaltıldı.
- **Testler:** 60.

## P1d: olay kartları, aylık hedefler ve hata payı (30 Kasım 2026)

- **Olay motoru** (`src/events.ts`, `src/eventRules.ts`): ilk portföy ayından sonra, 2.–4. haftaların başında her hafta %30 ihtimalle bir kart çekilir; ayda en fazla 1 kart (ayda yaklaşık %65). Kart yanıtlanmadan `WORK_WEEK` çalışmaz; kart kayıtta durur. Çekim ve olasılıklı sonuçlar kayıtlı tohumdan deterministiktir. Dokuz olay: Acil bordro, Çalışan hastalandı, Bilgisayar arızası, Rakip teklifi, Tavsiye ile yeni müşteri, Zam talebi, Tahsilat sorunu (hukuki takip %55 ya da kesin anlaşma), Bayram öncesi yoğunluk (fazla mesai: bu hafta kapasite +4, −400 TL, risk +5) ve Tekin Abi çayı (yalnızca anlatı, ekonomiye etkisi yok; 2. seviyede ve yarı sıklıkla). Her seçim maliyet, kapasite etkisi ve hata riski değişimini kartın üzerinde gösterir; rakip ve zam reddinde ayrılma ihtimali yüzde olarak yazılır.
- **Hata payı** (`portfolio.ts`): her teslim edilen müşteri için ay sonunda deterministik bir hata kontrolü yapılır; hata çıkarsa aylık ücretin %25'i "hata telafisi" olarak ödenir. Risk, ekibin kapasite ağırlıklı hata oranıdır: kurucu %12'den %4'e (ay geçtikçe), çalışanlar tipe ve kıdeme göre (yeni mezun %14→%6, dengeli %8→%4, deneyimli %4→%2, yorulan %8 +%4 dolulukta), doluluk %85'ten sonra +2, %100'ün üstünde +4. Olay seçimleri ayrıca "bu ay +N" risk ekler. Risk Ofis ekranında band (düşük/orta/yüksek) ve "?" açıklamasıyla görünür, ekip kartlarında kişinin payı yazar.
- **Aylık hedefler:** her ay üç hedef (zamanında teslim, doluluk %85–100, kasa hedefi, müşteri sayısı, hatasız ay) kayıtlı tohumla seçilir; tutan her hedef için ay sonunda bonus (700–1.200 TL). Ofis ekranında canlı durumları görünür, ay raporunda ✓/✗ listelenir.
- **Rapor ve kayıt:** rapor satırlarına `penalty`, rapora `eventNet`, `goalBonus`, `goals`, `penalty` eklendi; net = gelir + olay + hedef bonusu − hata telafisi − giderler. Hafta içi kasa = ay başı + tahsilat + olay − tek seferlik gider. Olay öncesi sürümlerin kayıtları doğrulamada otomatik göç eder.
- **Arayüz:** olay kartı kapatılamayan bir alt sayfa. Bildirime dokununca ilgili sekmeye gidilir (yeni teklifler → Müşteriler, ay kapanışı → Finans). "?" yardım simgeleri hata riski ve hedeflerde.
- **Testler:** 72.

## P2: itibar, yatırım ve zorlaşan ekonomi (1 Aralık 2026)

- **İtibar** (`src/shop.ts`): 0–100, yeni oyunda 12. Ay sonunda gecikmesiz +5 (gecikme başına −3), hatasız +3 (hata başına −2), ayrılan müşteri −5. Müşteri teklifleri büyüklüğe göre kilitlidir: 7+ bordro 12, 10+ bordro 25, 14+ bordro 40 itibar ister. Ay raporunda "İtibar ±N → değer" satırı görünür.
- **Yatırım sekmesi** (beşinci alt sekme): Kalıcı yatırımlar (Ergonomik koltuk 10.000 TL +3, Çift monitör 20.000 TL +4, Bordro yazılımı 45.000 TL +6 [2. seviye], Satış köşesi 30.000 TL ek teklif [2. seviye]); eğitim (kurucu ve çalışanlar, 3 kurs: hata payı −2, kapasite +2, kurs haftasında o kişi çalışamaz, fiyat her kursta artar); Happy Hour (1.000 TL, bu ay kapasite +3). Hepsi ayın 1. haftasında; harcama kasadan düşer ve ay raporunda "Tek seferlik gider" olur. Yetersiz kasa reddedilir.
- **Zorlaşan ekonomi:** kurucu yaşam gideri 450 → 700 TL (portföy aylarında), kira ve yaşam gideri her üç ayda %5 artar (`priceIndexPercent`), aylık hedef ödülleri ≈ %40 kısıldı (400/300/400/600/300 TL), kurucu hata tabanı %4 → %2. Taşınma, yatırım ve işten çıkarma aynı "tek seferlik gider" sayacını paylaşır (`oneOff` artık 1. seviyede de kullanılır).
- **İpuçları** (`src/Tips.tsx`): Ofis ekranında üç ilk açılış kartı (doluluk, teslim takvimi, yatırım); "Anladım" ile kapanır, tarayıcıda hatırlanır.
- **Kayıt:** `portfolio`ya `reputation`, `perks`, `capBonus`, `founderTrainings`; çalışana `trainings`. Eski kayıtlar doğrulamada tarafsız değerlerle (itibar 30, yatırım yok) göç eder.
- **Denge simülasyonu** (`src/balance.test.ts`): 200 tohum × 3 politika (boş, dikkatli, yatırımcı) 6/12/24 ay; kasa yüzdelikleri, 2. seviyeye geçiş oranı, itibar ve iflas sayısı yazdırılır. Koruyucu testler: yatırımcı 6 ayda nadiren, 24 ayda çoğunlukla 2. seviyeye geçer; boş oynamak dikkatli oynamaktan kötü; mantıklı oyuncu iflas etmez.
- **Bilinen ölçüm** (200 tohum, medyan): yatırımcı politika 12. ayda ≈ 42.000 TL, 24. ayda ≈ 113.000 TL kasa; 2. seviyeye geçen oran 12 ayda %51, 24 ayda %79. Yatırım yapmayan "dikkatli" politika 24 ayda yalnızca %27 geçer: kapasite yatırımı 5 müşteriyi taşımanın ana yolu. "Boş" politika (hiçbir şey yapmaz, olaylarda hep ilk seçenek) 24 ayda hâlâ ≈ 86.000 TL biriktirir, çünkü olay geliri, hedef bonusu ve tavsiye müşterisi gelir; bu bir sonraki ayar turunda ele alınabilir.
- **Yapılmadı:** 3. seviye ofis (yeni çizim gerekir), Playwright taşma testleri, gerçek telefonda deneme.
- **Testler:** 87.

### P2 ayar turu (1 Aralık 2026)

- Kurucu yaşam gideri 700 → 1.100 TL (portföy aylarında; kira ve yaşam gideri her üç ayda %5 artar). Nedeni: ölçümde pasif oyun ayda ortalama ≈ 4.100 TL gelir (tavsiye müşterileri) ve ≈ 1.200 TL gider yazıyordu.
- Yeni ölçüm (200 tohum, medyan, 24. ay): boş politika ≈ 73.000 TL (6 tohumda eksi kasa), yatırım yapmayan dikkatli ≈ 124.000 TL, yatırımcı ≈ 98.000 TL (yatırımlar harcandıktan sonra). 2. seviyeye geçiş: yatırımcı 12 ayda %47, 24 ayda %80. Boş oyun artık aktif oyunun belirgin biçimde gerisinde ama hâlâ iflas etmiyor; tavsiye müşterisi olayı pasif geliri besleyen ana kaynak.

### P2 düzenleme (1 Aralık 2026)

- "Bordro yazılımı" → **Basit Bordro Programı**: 3. seviye ofiste açılır, desteği +3 kapasiteye indi (ileride kendi bordro programımız için yer bırakıldı). Ergonomik koltuk, çift monitör ve satış köşesi artık 2. seviyede açılır; eğitim ve Happy Hour 1. seviyede de açık (kurucu kursları 1. seviyeden 5 müşteriye giden yol). Satın alınmış yatırımlar ofis seviyesi nedeniyle kayıtta reddedilmez.
- Ofislerin koltuk sayısı (`SEATS`): 1. seviye 0, 2. seviye 2. Ekip bölümünde "Koltuk n/N" yazar.
- Müşteriler sekmesi: "☆ Öncelik ata" düğmesi, öncelik özeti ve "?" açıklaması eklendi; kurucu kapasitesi kurslarla birlikte gösterilir.
- Denge: yatırımcı politika kurucu kursları da alır; 12 ayda %58, 24 ayda %78 oranında 2. seviyeye geçer.

## P3: 3. seviye ofis ve farklı ofis tasarımları (1 Aralık 2026)

- **Üç ofis, üç karakter** (`tools/pixel/generate_assets.py`, Game Dev Tycoon'daki "garajdan ofise" çizgisi): **Garaj ofis** (1. seviye): çıplak beton zemin, çatlaklar, sararmış duvarlar, açılır kepenk giriş, parmaklıklı küçük pencere, sigorta kutusu, tek ampul, çizik tahta masa, eski tüplü monitör, karton kolilerle dolu köşe, kurumuş bitki. **Küçük bordro ofisi** (2. seviye): parke, halı, kitaplık ve saat, iki masa, Tekin Abi (değişmedi). **Modern ofis** (3. seviye, 320×200 tuval): halı kaplı zemin, şehir silüetli cam duvar, marka panosu, grafikli beyaz tahta, açık plan masa sırası, toplantı köşesi ve su sebili, büyük bitki, Tekin Abi daha uzun bir turla.
- **3. seviye kuralları** (`UPGRADES` tablosu): 8 müşteri, 80.000 TL kasa, 50 itibar ve gecikmesiz ay; taşınma 25.000 TL; kira 3.000 TL; en fazla 12 müşteri; 4 çalışan koltuğu. Koltuk sayıları `SEATS` (0 / 2 / 4), çalışan masaları `DESKS` (0 / 1 / 2); çalışan sayısı masa sayısını aşarsa herkes masa paylaşır (×0,95). Ofis adları `OFFICE_NAMES`.
- **Büyük müşteriler:** Atlas Tekstil, Yıldırım Lojistik, Boğaz Otel, Demir Çelik Sanayi (22–30 bordro) yalnızca 3. seviye ofise teklif edilir (`minLevel`); tavsiye olayı da bu kurala ve itibar şartına uyar.
- **Ek yatırımlar 2. seviyede**, Basit Bordro Programı 3. seviyede (bkz. P2 düzenleme).
- **Arayüz:** tek bir `UpgradeCard` bileşeni (Ofis ve işe alım ekranlarında) bir sonraki ofisin şartlarını ve kirayı gösterir. Taşınma sonrası Tekin Abi karşılama kutusu seviyeye göre değişir. Kaydın `level` alanı 1–3 olabilir; eski kayıtlar değişmeden geçerlidir.
- **Denge** (yatırımcı politika, 200 tohum): 24 ayda %60 oranında 3. seviyeye ulaşır, 12 ayda neredeyse hiç. Koruyucu test: 12 ayda %5'ten azı.
- **Testler:** 95 (yeni `offices.test.ts`).

## P4: takvim, dekor, yıl sonu raporu ve başarımlar (1 Aralık 2026)

- **Happy Hour** yalnızca 2. seviye ofiste ve en az bir çalışan varken açılır (`HAPPY_LOCKED`).
- **Takvim** (`src/calendar.ts`): oyun ayı 1 = Ocak. Ocak (−6 kapasite, asgari ücret güncellemesi), Temmuz (−3) ve Aralık (−2, yıl sonu kapanışı) kapasiteden düşer; ay başında bildirimde ve Ofis ekranında kartta görünür. Üst çubuk ve Ofis etiketi ay adını gösterir. Etki `portfolio.monthMod` alanında tutulur ve her ay başında yeniden hesaplanır.
- **Dekor** (2. seviyeden itibaren): Saksı çiçeği 1.500 TL (20 itibar), Çerçeveli diploma 3.000 TL (35), Yılın bordrocusu kupası 6.000 TL (50). Her biri +3 itibar verir, sahnede görünür (`PT_PIX_S2_/S3_Decor_*`). Harcama "Tek seferlik gider" olur.
- **Yıl sonu raporu:** her 12. ay raporunda yıllık gelir/gider/net, en iyi ve en zayıf ay, gecikmesiz ay sayısı ve A–D notu (türetilir, kayıt alanı yok).
- **Başarımlar** (`src/achievements.ts`): 11 başarım, ay kapanışında bir kez kazanılır, her biri +2 itibar; Profil'de liste. Kayıtta `portfolio.achievements`.
- **Kayıt:** `monthMod`, `decor`, `achievements` eklendi; eski kayıtlar göçle uyumlu. Not: ileride yeni sabit gider türleri eklenirse yıl sonu raporu hazır.
- **Yol haritası notları:** `docs/ROADMAP_NOTES.md` (Göksel Bey, kendi bordro programı).
- **Testler:** 103.

## P5: sadakat, zam pazarlığı, ekip sekmesi ve ilk müşteri seçimi (1 Aralık 2026)

- **Müşteri memnuniyeti** (`PortfolioClient.loyalty`, 0–100, başlangıç 50): ay sonunda zamanında +6, geç −10, hata telafisi −8, her ay −1 (rakipler). 15 ve altına düşen müşteri ayrılır. Müşteri kartında çubuk olarak görünür.
- **Zam pazarlığı:** her Ocak ayının 1. haftasında müşteri başına +%5/+%10/+%15 istenir; kabul şansı `memnuniyet + 40 − 4×zam` (en az %5, en çok %95), tohumdan deterministik. Kabul: ücret kalıcı artar (tavan %30), memnuniyet −3. Ret: memnuniyet −12. Müşteri başına ayda bir pazarlık (`asked`). Rapor satırındaki ücret katalog ücreti + kabul edilmiş zam olmalıdır (doğrulama 0–%30 arasını arar).
- **Çalışan hikâyeleri:** üç yeni olay kartı: Düğün izni, Doğum günü (pasta 500 TL → kapasite +2), Çalışandan fikir (800 TL → kapasite +3). Toplam 12 olay; ayda yine en fazla 1.
- **Tekin Abi** artık 2. seviyeden itibaren **tek seferlik 2.000 TL** ile işe alınır (`portfolio.tekin`); alınmadan sahnede görünmez ve çay olayı gelmez. Eski kayıtlarda 2./3. seviye ofiste otomatik "alınmış" sayılır.
- **Arayüz:** Profil sağ üstte yuvarlak düğme; alt sekmeler Ofis, Müşteriler, Ekip, Yatırım, Finans (Finans en sağda). Ekip ayrı sayfa (kurucu, çalışanlar, Tekin Abi, işe alım, ofis yükseltme kartı). Navbar altında görünen "0" yazısı kaldırıldı (kaynağı `movedIn && …` ifadesiydi).
- **İlk müşteri seçimi:** ilk ayda 5 müşteriden biri seçilir (Mavi Fırın, Çiçek Atölyesi, Yıldız Kuaför, Yeşil Oto Yıkama, Ege Kırtasiye). Deneme ayı ücreti hepsinde aynıdır; seçilen müşteri sonraki aylarda gerçek şartlarıyla portföye girer. Eğitici adımlardaki metinler ve çalışan adı seçilen müşteriden gelir.
- **Kayıt:** müşteriye `raise`, `loyalty`, `asked`; portföye `tekin`; eski kayıtlar göçle uyumlu.
- **Testler:** 113.

## P6: tam ekran müşteri seçimi, değişken teklif sayısı, masa başına ekipman (1 Aralık 2026)

- **İlk müşteri seçimi:** kurulum formundan sonra Ofis ekranı "Ofisin hazır" der; "İlk müşteriyi seç" tam ekran bir sayfa açar (Kurulum 3/3). 5 başlangıç müşterisi tek ekrana sığar; seçim sonrası "… ile başla" sözleşmeyi kabul eder.
- **Satış köşesi** 3. seviyede açılır (Basit Bordro Programı ile birlikte).
- **Teklif sayısı artık sabit 3 değil** (`offerCountFor`): taban 2; itibar ≥40 için +1, ≥70 için +1; satış köşesi +1; modern ofis +1; ayrıca tohumlu salınım (%25 −1, %25 +1). En az 1, en çok 6. Teklif havuzu itibar ve ofis seviyesine göre zaten süzülüyor.
- **Masa başına ekipman** (`portfolio.gear`, `BUY_GEAR`): Ergonomik koltuk (10.000 TL, +3) ve Çift monitör (20.000 TL, +4) her masa için ayrı alınır (kurucu, 1. ve 2. çalışan masası; 2. seviyeden itibaren). Çalışan masasının ekipmanı yalnızca orada biri oturunca kapasiteye eklenir; yani yeni çalışan almak, masasını donatmak için ek harcama demektir. Eski kayıtlardaki koltuk/monitör satın alımları kurucu masasına taşınır.
- **Denge** (200 tohum, yatırımcı politika): 24 ayda 2. seviyeye %82, 3. seviyeye %72 ulaşır; 12 ayda 3. seviye yok. Boş politika hâlâ eksiye düşmüyor.
- **Testler:** 115.

## P7: karakter oluşturucu, küçük karakterler, ekipman fiyatları ve memnuniyetli teklif sayısı (1 Aralık 2026)

- **Ekipman fiyatları** düştü: koltuk 7.000 TL, monitör 14.000 TL. Yatırım ekranında her masa kartı iki satırlı (ad, durum, fiyat, "Satın al"); taşma giderildi.
- **Teklif sayısı** artık müşteri memnuniyetinden de etkilenir (`offerCountFor`, ortalama memnuniyet ≥65 → +1, <35 → −1); itibar, satış köşesi, ofis seviyesi ve tohumlu salınımla birlikte çalışır.
- **Karakter oluşturucu** (`CharacterCreator`): kurucu (kadın/erkek), 4 ten rengi, 5 saç rengi, 6 kıyafet rengi, gözlük, rastgele karakter, canlı önizleme; üstteki ofis sahnesi de anında değişir. Renkler hazır PNG katmanlarının çalışma zamanında yeniden boyanmasıyla elde edilir (`recolor.tsx`, canvas); yeni varlık dosyası gerekmedi. Profil kaydına `hair`, `outfit`, `glasses` eklendi (isteğe bağlı: eski kayıtlar çalışır, `lookOf` varsayılanları verir).
- **Çalışan görünümleri** artık addan türetilen ten, saç, kıyafet ve gözlükle çeşitlenir (hem sahnede hem listede).
- **Küçük karakterler** (`Avatar`): Ekip sayfasında kurucu, her çalışan, işe alım adayları ve Tekin Abi için, Profil'de kurucu için baş-omuz portresi.
- **Testler:** 122.

## P8: kurulum sihirbazı, öğretici ayın kaldırılması, moral, özellikler ve çay molası (1 Aralık 2026)

- **Kurulum sihirbazı** (`SetupWizard`): tam ekran, üç adım: hoş geldin (ofis çizimi ve oyun özeti), şirket ve kurucu adı, karakter tasarımı. Sonra Ofis ekranı ve tam ekran ilk müşteri seçimi.
- **Öğretici ay kaldırıldı:** evrak, hesap fişi, onay ve tahsilat adımları (ve ilgili eylemler) tamamen silindi. Sözleşme kabul edilince gerçek portföy döngüsü Şubat'ta başlar; ilk ayda Ofis ekranında "İlk işin", "Haftayı çalış", "Yeni müşteri", "İlk teslim" ve "İlk ay raporu" koç kartları çıkar. Eski kayıtlar öğretici aşamasında kalmışsa doğrulamada otomatik olarak Şubat'ta, aynı müşteri ve kasayla gerçek portföye çevrilir. Eski durum alanları (`invoice`, `payroll`, `reports`) kayıtta ölü veri olarak durur.
- **Çalışan morali** (`src/crew.ts`, `Employee.morale`, 0–100, başlangıç 60): ay sonunda zamanında teslim +3, gecikme −4; doluluk >%100 −4, >%85 −1, ≤%70 +1; ortak masa −1; çay molası ve Happy Hour +; neşeli iş arkadaşı +1. Moral çıktıyı (<20 → %70, <40 → %90, ≥75 → %105) ve hata payını etkiler. Olaylar (düğün izni, doğum günü, fikir, zam) morali oynatır; kurs +5.
- **Kişilik özellikleri:** Titiz, Hızlı ama dalgın, Sakin, Hırslı, Neşeli (kapasite, hata payı ve moral kuralları değiştirir). Adaylarda ve çalışanlarda görünür.
- **Çay molası** (Tekin Abi ile): Sık çay molası 300 TL (+2 moral, −2 kapasite) veya Çay saati 600 TL (+4 moral, −4 kapasite); bir ay geçerli, Ekip sayfasından ayın 1. haftasında seçilir.
- **Kayıt:** çalışana `trait` ve `morale`, adaya `trait`, portföye `tea`; eski kayıtlar göçle uyumlu.
- **Testler:** 130.

## P9: simülasyonla ölçüm ve mobil ana ekran (1 Aralık 2026)

- **Simülasyon genişledi** (`src/balance.test.ts`): yeni politikalar "grinder" (ekibi sürekli sınırın üstünde tutar) ve "managed" (özellik bilen işe alım, Tekin Abi, çay molası, Ocak zam pazarlığı); yeni ölçümler: ortalama moral, üzgün çalışan payı, çay ayı sayısı, aylık teklif, memnuniyet, zam ortalaması, ayda olay, başarım sayısı. Yeni koruyucu testler: moral çökmez/doymaz, aşırı yük itibarı düşürür, ilgilenen oyuncu zam alır ve geride kalmaz, teklif sayısı oynanabilir aralıkta.
- **Ayarlar (ölçümden):** moral ay sonu kuralı sertleşti (zamanında +2, gecikme −5, doluluk >%100 −5, >%85 −2); müşteri memnuniyeti artık yavaş birikir (zamanında +4, geç −12, aylık −2; önceden hep %90 civarındaydı); başarımlar zorlaştı (kasa 100.000 TL, itibar 85, aylık 8.000 TL'lik müşteri; 24 ayda 11'in 9'u). Sonuçlar (200 tohum, 24. ay medyan): yatırımcı kasa ≈ 76.000 TL, ortalama moral 71, memnuniyet 66, ayda 0,64 olay; "managed" ≈ 80.000 TL ve %8 ortalama zam; "grinder" itibarı ≈ 32 (yatırımcı ≈ 97) ve 3. seviyeye %37 (yatırımcı %74).
- **Ana ekran yeniden tasarlandı** (`HomeScreen`): ofis ekranın ortasında, altında üç küçük durum düğmesi (Doluluk, Hata riski, Ay/Hafta), yüzen "🎯 hedef" düğmesi (tutan/toplam), tek büyük eylem düğmesi. Ayrıntılar (doluluk, teslim takvimi, takvim uyarısı, ofis yükseltme) alt sayfada; hedefler ayrı alt sayfada; ay raporu ay kapanınca kendiliğinden açılan alt sayfa ("Sonraki aya geç" içinde).
- **İpuçları modal** oldu (`CoachModal`, `coach.ts`): ortada kart; başka sayfadan söz ediyorsa "… git" düğmesi o sekmeye geçirir. Etkinlik kartı, müşteri seçimi veya taşınma kutusu açıkken gösterilmez.
- **Çalışan üstünde etkiler:** sahnede moralli (😊) ve moralsiz (😟) çalışanın başında balon; Ekip kartında moralin kapasite ve hata etkisi ile çay planı etiketi.
- **Testler:** 134.

## P10: geçici moral balonları, yarı yarıya hedef ödülleri, olaylarda müşteri memnuniyeti (1 Aralık 2026)

- **Moral balonları artık kalıcı değil:** bir çalışanın morali en az 3 puan oynayınca (olay, kurs, çay, ay sonu) başında 😊/😟 balonu çıkar, yaklaşık 3,5 sn sonra yukarı süzülüp kaybolur (`HomeScreen`, `mood-pop` animasyonu; azaltılmış hareket tercihinde animasyonsuz).
- **Aylık hedef ödülleri yarıya indi:** zamanında teslim 200 TL, doluluk 150 TL, kasa 200 TL, müşteri sayısı 300 TL, hatasız ay 150 TL.
- **Olaylarda müşteri memnuniyeti:** Acil bordro kabul +3 / geri çevir −8; Rakip teklifi indirim +5 / reddet (müşteri kalırsa) −8; Tahsilat sorunu hukuki takip −10. Kartta "Müşteri memnuniyeti …" satırı olarak yazar.
- **Testler:** 136.

## P11: satın alınan masalar, yan yana oturma, ay sonu ödemeleri, kısa toast'lar (1 Aralık 2026)

- **Masalar paralı** (`portfolio.desks`, `BUY_DESK`): yeni ofiste çalışan masası yoktur; masa fiyatı 8.000 / 10.000 / 12.000 / 14.000 TL. 2. seviyede en çok 2, 3. seviyede en çok 4 masa. Bir masada **en fazla iki kişi** oturur; işe almak için yer (2 × masa) gerekir. Masa paylaşanların kapasitesi %5 düşer ve morali biraz bozulur (artık yalnızca paylaşanlar etkilenir, hepsi değil). Ekipman masa numarasına bağlıdır (kurucu + 4 çalışan masası); ekipman ancak alınmış ve dolu masada kapasiteye eklenir.
- **Sahne yeniden kuruldu:** çalışanlar sırayla görünmek yerine masada **yan yana** oturur. Ofis bir "iş yeri sırası"na sahiptir (her yer 34 px, 17 px ileride): kurucu + 2 yer (2. seviye, 290×188) veya + 4 yer (3. seviye, 350×222); paylaşılan masa geniş masa çizimidir (`Desk_Wide`), boş alınmış masa boş görünür. Ofisler bu yüzden büyüdü; sahne kırpmadan sığacak şekilde yerleştirildi. Duvarlara yeni çerçeveler eklendi.
- **Tekin Abi büyüdü:** 31 px'ten 46 px'e; yürüyüş yolu ve portre penceresi yenilendi (ayrıca 3. seviyede kendi sprite'ını kullanır).
- **Ödemeler ve anlık seçim paraları ay sonunda hesaba geçer:** teslim edilen işin ücreti ve olay kartı gelir/giderleri hafta içinde kasaya yansımaz; üst çubukta "KASA · +X ay sonu" bekleyen tutar görünür. Satın almalar (masa, ekipman, kurs, maaş tazminatı) anında düşer. Eski kayıtlar (parası anında işlenmiş) olduğu gibi yüklenir.
- **Toast'lar kısa ve görünür:** "2. hafta bitti · 1 teslim (1.500 TL ay sonunda) · olay kartı var" gibi; yüzen, renkli, daha büyük, 3,8 sn.
- **Öneri:** teslim takvimi sıkışıkken Müşteriler sekmesi gecikebilecek müşteriye "Öncelik ver" önerir.
- **Kayıt:** portföye `desks`, ekipmana `d3`/`d4`; eski kayıtlar göçle uyumlu (eski serbest masalar satın alınmış sayılır).
- **Testler:** 137.

## P12: yeni yerleşimler, isim etiketleri, ince kadın karakter (1 Aralık 2026)

- **Kadın karakterler ince çizildi** (omuz ±10 px, bel; erkekler ±14).
- **Yerleşim sistemi** (`src/layout.ts`): oturma yerleri artık tek sıra değil, (du, dv) karo kaymalarıyla tanımlı; sahne arkadan öne sıralanarak çizilir (her grup: sandalye, kişi, masa, eller). Çalışan koltukları ikişerli çiftlerdir (paylaşılan geniş masa için yan yana).
- **3. seviye ofis kareye yakın** (9×7 karo, 346×220 tuval): arka sırada iki çalışan, ön sırada iki çalışan; toplantı köşesi ön solda, su sebili arka solda.
- **Kurucu 3. seviyeden itibaren ayrı masada:** sağ arka köşede, koyu ahşap, deri tablalı, büyük ekranlı yönetici masası (`Desk_Exec`) ve lacivert halı.
- **İsim etiketleri:** her karakterin ve Tekin Abi'nin başında yalnızca ilk ad, küçük, gri ve yarı saydam (`.name-tag`, konteyner birimiyle ölçeklenir). Tekin'in yürüyüş animasyonu etiketi ters çevirmeyecek şekilde ikiye bölündü.
- **Testler:** 141.

## P13: 4. seviye ofis ve Göksel Bey (1 Aralık 2026)

- **Yönetim katı** (4. seviye): 8 müşteri → 11 müşteri, 150.000 TL kasa, 70 itibar, gecikmesiz ay; taşınma 60.000 TL; kira 6.000 TL; en fazla 15 müşteri, 6 çalışan koltuğu (6 masa, fiyatlar 8.000–18.000 TL); holding ve hastane müşterileri (36 ve 42 bordro) yalnızca bu katta teklif edilir. Ofis 390×238 tuvalde: mermer zemin, gün batımı manzaralı boydan boya cam, lacivert panelli duvar, altın marka panosu, raf ve ödüller, köşede lounge. Yerleşim: arka sırada 4, ön sırada 2 çalışan, kurucu ön sağda yönetici masasında.
- **Göksel Bey:** gözlüklü analist, 4. seviyeye geçince otomatik katılır ve ayrı bir konumda (ön sol) üç ekranlı kendi masasında oturur (`Desk_Analyst`). Bordro karmaşıklığını azaltır: kapasite +8 puan eşdeğeri, hata payı −2; her ay sabit 4.000 TL maaş (giderlerde "çalışan maaşları" içinde). Ekip sayfasında kartı var, sahnede isim etiketiyle görünür.
- **Kayıt:** portföye `goksel`, ekipman tablosuna `d5`/`d6`; eski kayıtlar göçle uyumlu. Yeni başarım "Yönetim katı".
- **Testler:** 144.

## P14: müşteri ziyareti, çalışan seviyeleri ve yıllık stajyer (1 Aralık 2026)

- **Müşteri ziyareti** (2. seviyeden itibaren; yaklaşık beş ayda bir, ayın 3. haftası, tohumdan deterministik): büyük bir müşteri ofisi görmeye gelir. İzlenim puanı = ofis seviyesi × 10 + dekor × 6 + ekipman × 2 + itibar ÷ 4 + ekip morali ÷ 5 (isim etiketleri sayılmaz). "Çok iyi" (≥55): müşteri memnuniyeti +15 ve itibar +3; "iyi" (≥32): +6; "zayıf": −6. "Çay ve sunumla ağırla" 500 TL (ay sonunda) izlenime +15 puan ekler; "kısa görüşme" ücretsizdir.
- **Çalışan seviyeleri (1–5):** işe alım başlangıç seviyesi: yeni mezun 1, dengeli ve yorulan 2, deneyimli 3. Her 6 ay kıdemde (ve moral ≥50) terfiye uygun olur; "Terfi zamanı" kartı: seviye +1, maaş +%12, kapasite +3, hata payı −1, moral +10; reddedersek moral −10. Ekip kartında yıldızlı seviye ve "terfiye N ay var" yazar.
- **Yıllık stajyer** (3. seviyeden itibaren): her yıl, takvimin Ocak–Ekim aralığında tohumdan seçilen bir ayın 2. haftasında "Stajyer başvurusu" gelir (en geç Ekim, böylece 3 ay Aralık'ta biter). Kabul: 3 ay boyunca kapasite +4, aylık 600 TL (giderlerde). Yılda bir kez, aynı anda bir stajyer.
- **Kayıt:** çalışana `level`, portföye `intern`; eski kayıtlar göçle uyumlu.
- **Testler:** 149.

## P15: gezen stajyer ve mentorluk (1 Aralık 2026)

- **Stajyerin masası/koltuğu yok:** sahnede (3. ve 4. seviye) koridorda durur, yaklaşık 48 sn'de bir kısa bir tur atıp masalara yardıma gider (`office-scene__intern`, azaltılmış hareket tercihinde yürümez). Sprite 36 px: Tekin Abi'den (46 px) ve personelden küçük, genç; kapüşonlu, sırt çantalı, defterli (`Intern_a/b`). Başında "Stajyer" etiketi var. Yol, `layout.ts` içindeki `INTERN_PATH` (iki sıra masa arasındaki koridor).
- **Mentorluk (Usta):** her 5. seviye çalışan, ekipteki en düşük seviyeli (mentor olmayan) kişiye mentorluk yapar. Mentee: kapasite +2, hata payı −1, aylık +1 moral, terfiye 6 yerine 4 ayda uygun. Mentor: kapasite −2. Masa yerine bağlı değildir. Ekip kartında "Mentoru: …" / "Mentorluk veriyor: …" etiketleri.
- **Testler:** 152.

## P16: kıdem unvanları (1 Aralık 2026)

- Çalışan seviyeleri artık numara yerine unvanla gösterilir: 1 Asistan, 2 Uzman, 3 Kıdemli, 4 Takım lideri, 5 **Usta** (`LEVEL_TITLES`, `titleOf`). Ekip kartında "Kıdemli ★★★☆☆", terfi kartında "Unvan: Uzman → Kıdemli", terfi mesajında yeni unvan yazar; işe alım adayında başlangıç unvanı görünür. Mentorluğu yalnızca "Usta" yapar. Kayıt biçimi değişmedi (`level` 1–5).
- **Testler:** 153.

## P17 — Ekipman sahnede görünür
- Ergonomik koltuk: arkalığı uzun, belde renkli şeritli ve kolçaklı koltuk (`Chair_Ergo`). Çift monitör: masaya ikinci ekran (`Gear_Monitor`, kurucu masasında `Gear_MonitorExec`).
- Temel masa artık tek ekranla gelir (3. ve 4. seviyede önceden iki ekran vardı); ikinci ekran satın alınca eklenir. Ekranlar mevcut ekranlar kadar alçak, kimseyi örtmez.
- Ekipman masa başına: iki kişilik masada ikisinin önünde de görünür. Göksel Bey'in masası etkilenmez.

## P18 — 5. seviye: Genel merkez, yazılım ofisi, kendi bordro programı
- `OfficeLevel` 5 oldu ("Genel merkez"): 13 müşteri, 250.000 TL kasa, 100.000 TL taşınma, 85 itibar. Bordro ofisi 4. seviye sanatını kullanır.
- Yazılım ofisi (`src/dev.ts`): `portfolio.dev = { team, points, started }`. Yazılımcılar 5 kademe (Stajyer yazılımcı … Mimar), maaş ve aylık proje puanı seviyeye bağlı, 8 ayda bir otomatik terfi. Aylık 3 aday tohumdan türetilir (saklanmaz). En çok 6 kişi.
- Proje: başlatma 25.000 TL, 90 puan; bitince kapasite +15 (satın alınan Basit Bordro Programı'nın +3'ünün yerine geçer), hata payı −3, aylık bakım 1.500 TL. Maaşlar bitene kadar ödenir.
- Eylemler: `HIRE_DEV`, `FIRE_DEV` (bir aylık tazminat), `START_PROGRAM`; hepsi ayın ilk haftasında.
- Ekran: sahnenin iki yanında ‹ › okları, bordro ofisi ⇄ yazılım ofisi (`S5_` koyu oda; mobilya 4. seviyeyle aynı). Ekip ekranında "Yazılım ofisi" paneli (`DevPanel`).
- Kayıt: eksik `dev` alanı için göç (`lacksDevField`).
- Ölçülmedi: 4. ve 5. seviyeye ulaşma süresi simülasyonda yok; yazılımcı morali yok.

## P19 — Seviye 4-5 dengesi (simülasyon, 100 tohum, "managed" politikası)
- Orta ay: 3. seviye 22, 4. seviye 33, 5. seviye 43 (60. ayda 5. seviyeye ulaşan %85, 96. ayda %95).
- İlk sürümde program bedavaya yakın değildi: kapasite artışı işe yaramıyordu (müşteri sayısı ve katalog sınırlı), bakım gideri yüzünden program kasayı düşürüyordu (96. ayda −180.000 TL).
- Düzeltme: program bitince başka ofislere lisans geliri ayda 10.000 TL (ay sonu raporunda "Olay ve lisans" satırında), kapasite +25, hata −3, bakım 1.500 TL. Yazılımcılar bitince çıkarılırsa 60. ayda kasa %8 geride, 96. ayda %12 önde: geri ödeme yaklaşık 70.-80. ay.
- Açık nokta: geç oyunda kasa birikiyor (96. ayda medyan ~1,1 milyon TL) ve harcanacak yer az.

## P20 — Yazılım modül projeleri
- Program bitince beş modül, sırayla (aynı anda tek proje): İzin Modülü, Fazla Mesai Modülü, Müşteri Portalı, Mobil Uygulama, Yapay Zeka Asistanı. Her biri başlatma bedeli, puan, etki (kapasite / hata / lisans geliri / memnuniyet) ve bazıları aylık bakım taşır (`MODULES`, `src/dev.ts`).
- `START_MODULE` eylemi; `dev` alanı `modules` ve `module` ile genişledi (göç: `lacksDevModules`).
- Simülasyon (96. ay): modüllerle kasa ortancası ~%8 önde, 60. ayda geride: yatırım uzun vadede geri dönüyor.

## P21 — Geç oyun harcamaları: organizasyonlar, fuarlar, rakip
- `src/lateGame.ts`, `portfolio.late = { last, rival }` (göç: `lacksLateField`), eylem `BUY_LATE`, Yatırım ekranında `LateSection`.
- Ofis organizasyonları (12 ay bekleme): Yılbaşı partisi (moral +8), Takım gezisi (+15), Eğitim kampı (herkese bir kurs).
- Fuarlar (gerçek etkinlik adları; etki: itibar, tüm müşterilerde memnuniyet, ertesi ay +1 teklif): Türkiye Bordro Derneği toplantısı, Türk İş Güvenliği ve Sağlığı Fuarı, SAP HR Connect, İK Zirvesi (Kariyer.net), New HR Summit, CHRO Summit, ACE (CIPP).
- Rakip "Atlas Bordro": 4. seviyeden itibaren her ay baskı +3; baskı 30'u geçince her müşteri ayda 1 memnuniyet puanı kaybeder (en çok 3). "Müşteri bağlılık kampanyası" baskıyı 30 düşürür.
- Teklif sayısı üst sınırı (6) fuar bonusunda da korunuyor (simülasyonun yakaladığı hata).
- Simülasyon (96. ay): hiç savunma yapılmazsa müşteri memnuniyeti ~42'ye iniyor; her şeyi satın alan oyuncu kasayı ~1 milyondan ~150.000 TL'ye düşürüyor ama 5. seviyeye zamanında (43. ay) ulaşıyor ve memnuniyet ~99.

## P22 — Fuarlar dörde indi, takvime bağlandı
- Kalanlar: CHRO Summit (Mart), İK Zirvesi (Haziran), New HR Summit (Eylül), GPA (Aralık, yıl sonu). Üç ayda bir, her biri yılda bir kez ve yalnızca kendi ayında (`LateItem.month`, `inSeason`; ret kodu `NOT_SEASON`).
- Kaldırılan fuar kimlikleri eski kayıtlarda geçerli sayılır (`LEGACY_IDS`), kayıt bozulmaz.

## P23 — Müşteri kataloğu: parodi isimler (18 → 82 müşteri)
- 1–2. seviye: 14 yeni yerel esnaf/zincir (Simit Sarnıcı, Kahve Dünyam, Kuştaş …); 3. seviye: 12 şehir çapında firma (BOM Market, LC Vaykiki, MNK Kargo, Beyman …); 4. seviye: 17 büyük Türk şirketi (Arçalık, Koş Holding, Pekasus, Türkcel, Karabank …); 5. seviye: 21 yabancı dev (Googol, Epple, Amazun, Coca-Cala, Samsong …). Mevcut müşteriler ve kimlikleri aynı kaldı.
- 3. seviyeden itibaren teklifler büyük ve küçük müşteriler arasında dönüşümlü seçilir (üst katlar köşe dükkanlarıyla dolmasın).
- Rakip "Atlas Bordro" → "Kartal Bordro" (Atlas Tekstil ile karışmasın).
- Etkisi (simülasyon, "managed"): 3. seviye ay 25, 4. seviye ay 42, 5. seviye ay 58 (önceden 22/33/43). Büyük müşteriler kapasiteyi gerçekten zorluyor; 96. ayda kasa ~580.000 TL (önceden ~1 milyon): para birikimi sorunu hafifledi.
- Test uyarlamaları: müşteri havuzu büyüyünce 24. ayda itibar herkeste 100'e doyuyor; aşırı yük testleri 12. aya ve daha gevşek eşiğe çekildi (müşteri üst sınırı kapasiteden önce doluyor).

## P24 — Şube ofisi
- `src/branch.ts`, `portfolio.branch: Branch | null` (göç: `lacksBranchField`), eylemler `OPEN_BRANCH`, `SET_MANAGER`, `FIX_BRANCH`; Ekip ekranında `BranchPanel`.
- Açılış: 5. seviye, 80 itibar, 300.000 TL, ayın ilk haftası. Beş şehir (İzmir, Ankara, Bursa, Antalya, Gaziantep): müşteri üst sınırı, müşteri başı gelir ve kira farklı; Antalya mevsimsel (yazın +%30, kışın −%30).
- Oyuncu şubeyi oynamaz: şehir ve müdür seçer. Müdür seviyesi (1–5) büyüme hızını ve kaliteyi belirler (seviye 3'te +1, 5'te +2 müşteri/ay). Kalite %35'in altına inerse şube müşteri kaybeder; gelir kaliteyle %70–100 arasında ölçeklenir.
- Aylık net sonuç (gelir − kira − personel − müdür maaşı) ay raporunda "Olay, lisans ve şube" satırına ve ayrı bir nota yazılır (`closeMonth` içinde `extra`).
- Şubede ~%18 ihtimalle ayda bir sorun (Personel krizi, Müşteri şikâyeti, Denetim notu); çözülmezse kalite her ay 8 puan düşer. "Müdahale et" 30.000–50.000 TL.
- Sahne: oklarla üçüncü ofis (sıcak kum zeminli `S6_` oda; müdür ve müşteri sayısına göre en çok 5 çalışan).
- Hata düzeltmesi: `S5_` odayı boyarken 4. seviyenin kendi odası da koyulaşıyordu (aynı nesne); artık kopya boyanıyor, 4. seviye ve 5. seviye bordro ofisi tekrar açık renkli.
- Simülasyon (144. ay, 100 tohum): şube açan oyuncuda ortanca kasa +%16 (752.000 vs 649.000 TL), geri ödeme yaklaşık 36–40 ay.
- Açık nokta: savunmasız (kampanyasız) simülasyonda 144. ayda %15 oyun bir ara negatif kasaya düşüyor (rakip baskısı 100, müşteri kaybı).

## P25 — İflas (kaybetme durumu)
- Kasa eksiye düşebilir. Ay sonunu üst üste 3 kez eksi bakiyeyle kapatırsan şirket iflas eder (`BANKRUPTCY_MONTHS`); ilk 6 ay öğrenme dönemi sayılır (`BANKRUPTCY_FROM_MONTH = 7`). Sayaç yeni alan gerektirmez: son raporların `endingCash` değerinden türetilir (`debtMonths`, `isBankrupt`), kayıt biçimi değişmedi.
- İflasta `gameReducer` her eylemi `BANKRUPT` koduyla reddeder; App "Şirket iflas etti" ekranını açar (yeni oyun / yedeği yükle).
- Ana ekranda uyarı: kasa eksiye düşünce ve borç sayacı sürerken "iflas edersin" çubuğu (Finans'a götürür).
- Simülasyon (200 tohum): hiçbir şey yapmayan oyuncu 24. ayda %6,5 iflas ediyor; makul oyun (careful, investor, grinder, managed) 24. ayda 0, 96. ayda ~0. Geç oyunda (144. ay) her şeyi satın alan ve rakibe karşı savunmasız oyuncu: yazılımcılı %15, fuar harcamalı %37 iflas ediyor — 5. seviyenin "daha zor yönetim" tarafı.

## P26 — Aylık oynanış (haftalık dokunuşlar kalktı), mesai ayarı, sade ana ekran
- **"Ayı çalış":** tek düğme dört haftayı sırayla oynatır (hafta başına ~1,1 sn; hareket azaltma açıksa 0,25 sn). Olay kartı çıkarsa ay o haftada durur, kart yanıtlanınca "Devam et" ayı bitirir. Çekirdek kural aynı kaldı: `WORK_WEEK` hâlâ tek haftayı işler, döngü `App.tsx` içindeki `playing` durumundan yürür. Kayıt biçimi ve olay çekimi değişmedi; ay ortasında çıkıp dönmek güvenli.
- **Öncelik artık ayın tamamı için** geçerli (haftalık sıfırlanma kalktı); ay kapanınca sıfırlanır. `weekPlan` da aynı kuralı kullanır.
- **Mesai ayarı** (`overtime`, 0–2, `OVERTIME_PLANS` in `crew.ts`): Normal / Yoğun (+%12 kapasite, risk +4, ay sonu moral −3) / Çok yoğun (+%25, risk +10, moral −8). Ay başında seçilir (`SET_OVERTIME`, değiştirilebilir), her ay sıfırlanır. Göç: `lacksOvertimeField`.
- **Ana ekran sadeleşti:** Doluluk ve Hata riski düğmeleri yerine "Ekip: Rahat / Dolu / Taşıyor" ve "Mesai" düğmeleri; haftalık teslim kartı ve altındaki notlar kaldırıldı. Oynarken dört çubuklu bir şerit ilerler. Üst çubukta "Hafta x/4" yok.
- "Ayın ilk haftasında" metinleri "ay başında" oldu. Haftalık toast'lar kapatıldı.
- Testler: 192 geçiyor, build temiz. Tarayıcıda görsel doğrulama bu oturumda yapılamadı (tarayıcı bağlantısı reddedildi); telefonda denenmeli.
- Telefon geri bildirimi: olay kartlarına "Şu an ekip: … · hata riski" satırı, Tavsiye kartına "Kabul edersen: doluluk → · N. hafta sıkışır" önizlemesi eklendi. Olay yanıtlanınca ay kendiliğinden devam eder (ayar yok; ay ortasında yapılabilecek tek şey öncelik değişimi).
- Ana ekran düzeni (kullanıcı: C eskizi): en üstte dört haftalık ay takvimi (ödeme günü sayıları; biten hafta yeşil, sıkışan hafta sarı, oynayan hafta nabız atar; dokununca ofis durumu açılır). Hedef hapı korundu; Ekip düğmesi artık doluluk yüzdesini de gösterir (Rahat · %62), Mesai yanında. Müşteriler başlığında müşteri sayısı.
- Ay başı gündemi: ayın 1. haftasında %20 ihtimalle bir olay kartı (mevcut olay havuzu, ayda en fazla 1 kart sınırı aynı); kartın başlığı "AY BAŞI GÜNDEMİ". 1. hafta kutusu açık kararları gösterir (işe alım, zam pazarlığı); teklifler sahnenin sol altında "+müşteri ikonu ve sayı" hapıyla görünür. "Sıradaki" hapı, teklif/işe alım ipucu çubukları ve teslim ayrıntı sayfası kaldırıldı. Düğme "Bordroları hesapla"; hafta kartları "1. Hafta"…; sahne arka planı uygulama rengiyle aynı.
- Ana ekran hapları: teklif hapı müşteriler sekmesinin ikonuyla ve "+" ile (dokununca doğrudan Yeni müşteri sayfası); itibar Yatırım sayfasından ana ekrana taşındı: sahnenin sol üstünde madalya ikonu ve sayı, dokununca itibar notu (`ReputationCard`) açılır.

## P27 — Kod incelemesi düzeltmeleri
- **Ay başı gündem kartı artık gerçekten çıkıyor:** `NEXT_MONTH` her ay `rollEvent(…, 1)` çağırıyor (önceden yalnızca 4. ayda). Reducer üzerinden çok ay oynayan test eklendi.
- **Ay başı kararları tek yerde:** `MONTH_START_ONLY` tablosu (`game.ts`) 22 dağınık `pf.week !== 1` kontrolünün yerini aldı; olay kartı beklerken bu kararlar `EVENT_PENDING` ("Önce olay kartını yanıtla.") ile reddedilir. `FIX_BRANCH` da artık yalnızca ay başında. Tavsiye kartı zaten müşteri olan ya da liste doluysa geçersiz sonuçlanır; kovulmuş çalışanı anan kartlar güvenle kapanır. `charge()` yardımcısı 13 kopya harcama bloğunun yerini aldı.
- **Eğitim:** kapasite kaybı alt sınırı (`WEEK_MOD_MIN`) aşacaksa eğitim reddedilir; kayıt artık geçersiz duruma düşmez.
- **Mesai riski** ilan edildiği kadar (+4 / +10) ekleniyor: ekip hata ortalaması ve doluluk mesai öncesi kapasiteyle ölçülür.
- **Müşterisiz ay** itibar (+8), zamanında/hatasız hedefleri ve yükseltme şartını artık vermiyor.
- **Arayüz:** otomatik oynatma sekme değişince, yedek/geri yükleme ve yeni oyunda durur; koç ipuçları oynarken açılmaz; "Bitir / İşten çıkar / Yolları ayır" onay ister (`ConfirmChip`); "İşe al" masa yokken kapalı; tüm sekme geçişleri `goTab` üzerinden (teklif sayfası bayrağı eskimez); öncelik metinleri "bu ay"; 5. seviyede itibar hapı sahne etiketinin altına iner.
- **Erişilebilirlik:** pencereler açılınca odak içeri girer, Escape kapatır (olay ve iflas hariç), kapanınca odak geri döner (`useDialogFocus`); ay takvimi artık düğme içinde liste değil; bildirim ayrı canlı bölgede; dokunma alanları 44px.
- **Temizlik:** ~100 satır ölü CSS, üç kez tanımlı `.toast`, iki ekranda kopya `SubHead`, `useTinted`'in varsayılan renk parlaması, kullanılmayan `CALCULATION_OPTIONS`.
- Testler: 199 geçiyor, build temiz. Telefonda görsel doğrulama yapılmadı.

## P28 — Eski kayıt taşıma kodu silindi, büyük dosyalar bölündü
- Kimse eski kayıt kullanmadığı için tüm göç kodu kaldırıldı: 15 `lacksX/upgradeX` çifti, `upgradeLegacyPortfolio`, `migrateLegacy`, `migrateGuidedMonth`, eski öğretici adımları (`documents`…`report`) ve doğrulamaları, `traitForName`. `Phase` artık `'offer' | 'week' | 'monthReport'`. Bugünkü biçimdeki kayıtlar aynen yüklenir; daha eski biçimdeki bir kayıt (veya yedek) artık reddedilir.
- `game.ts` ve `portfolio.ts` artık yalnızca dışa aktaran ince dosyalar; kod `src/game/` (state, reducer, alan bazında eylem dosyaları: client/team/shop/dev/week, validate, money) ve `src/portfolio/` (model, catalog, capacity, week, month, validate, random) altında. Ortak tip korumaları `src/guards.ts`. En büyük kaynak dosya artık ~490 satır; döngüsel içe aktarma yok.
- Testler: 189 (göç testleri silindi), build temiz.

## P29 — Profil: başarımlar kartı, kayıt düğmeleri, aylık kayıt noktaları, isim değiştirme
- Başarımlar profilde ayrı bir kart (madalya, sayaç, ilerleme çubuğu); dokununca liste açılır (açılanlar üstte).
- "Kayıt indir" / "Kayıt yükle" ikonlu satır düğmeleri.
- **Kayıt noktaları artık ay bazında:** her ayın ilk kaydı (ay başı) o ayın noktasıdır, son 12 ay tutulur (`MAX_RESTORE_POINTS = 12`). Önceden son 3 otomatik kayıttı (çoğu aynı aydan). Bir aya dönülünce sonraki ayların noktaları silinir. Liste "Önceki bir aya dön" penceresinde: ay, kasa, ofis; dönmeden önce onay.
- Kurucu ve şirket adı profilden değiştirilebilir (mevcut `SET_PROFILE` eylemi, "İsimler güncellendi" bildirimi).
- `Sheet` ortak bileşen oldu (`src/Sheet.tsx`). Testler: 194, build temiz.

## P30 — Ekran önerileri: finans grafiği, rapor karşılaştırması, müşteri grupları, ekip özeti, yatırım sekmeleri
- Pencereler (`Sheet`, yardım) artık `document.body` içine açılıyor: iOS kayan ekranın içindeki sabit öğeleri kesiyordu, liste kaymıyordu. Uzun listeler (başarımlar, önceki aylar) tam ekran.
- Finans: son 12 ayın net sonucu (çubuk) ve kasa (çizgi) grafiği. Ay raporu: gelir, gider, net için geçen aya göre ▲/▼ farkı.
- Müşteriler: kartlar ödeme haftasına göre gruplu ("2. hafta · 3 teslim"); sıkışık hafta ana ekran takvimiyle aynı kuralla işaretli.
- Ekip: üstte ortalama moral, aylık maaş ve moral düşük kişi sayısı (dokununca o kişiye kayar).
- Yatırım: Ekip / Ofis / Etkinlik sekmeleri; kapasite veya hatayı değiştiren her alımda "Doluluk %a → %b · Hata riski %a → %b" önizlemesi.
- Yeni stil dosyaları: `screens/finance.css`, `lists.css`, `invest.css`. Testler 194, build temiz.

## P31 — Ekran görüntüsü aracı ve tasarım iyileştirmeleri
- **`npm run screens`** (`tools/screens/capture.mjs`): Vite'ı açar, gerçek kurallarla 5 oyun durumu üretir (`tools/screens/scenario.ts`: 3. ay, 20. ay ay başı / ay ortası / ay raporu, 90. ay) ve her sekmeyi, teklif sayfasını, ay planını, ay kapanışını, profil ve başarımları 360/390/430px genişlikte `screenshots/` klasörüne kaydeder (git dışı). Kırpılmamış yatay taşmaları ve sayfa hatalarını listeler. Playwright'ın kendi Chromium'u inmezse yüklü Chrome'u kullanır (ayrı boş profil).
- Ortak renk/köşe değişkenleri (`--surface`, `--line`, `--ok`, `--warn`, `--bad`…); Pixelify Sans yalnızca sayfa ve pencere başlıklarında. Rakamlar normal yazı tipinde, hizalı.
- Üst çubuk: ilerleme çizgisi yerine ay adı ve "bu ay ±X TL" tahmini net (Finans'taki tahminle aynı, `src/forecast.ts`); kasa eksiye düşünce çubuk kırmızılaşır. Kasa yeni değere sayarak gider, kuruşsuz gösterilir. Düğmelerde basılma efekti.
- Ay kapanışı: tam ekran "{Ay} kapandı": büyük net, 1–3 yıldız, hedefler (tutan hedefte piksel kutlama), müşteri tahsilatları sırayla, "Ayrıntılar" içinde eski rapor. Sahnede teslimde ✓, gecikmede ! balonu.
- Müşterilere sektör ikonu (15 piksel ikon, `SectorIcon`); teklif kartı kartvizit görünümünde. Boş ekranlarda Tekin Abi ve kısa espri (`EmptyState`).
- Testler 194, build temiz; tüm ekranlar 3 genişlikte görüntülenip kontrol edildi.

## P32 — Kartlar toparlandı, tahmin düzeltmesi, sahne ve isim etiketleri
- Üst çubuk ve Finans tahmini artık program lisans gelirini ve şube netini de sayar (`src/forecast.ts`, `closeMonth` ile aynı toplam). Para her yerde tam lira gösterilir (`tl()` yuvarlar; hesap kuruşla sürer).
- Müşteri kartı iki satır: ikon + ad + durum, kısa bilgi ve memnuniyet; ince ilerleme çubuğu ve küçük Öncelik/Bitir çipleri (~%20 daha kısa). Öncelikli müşteri ★ ve renkli kenarla. Teklif kartında etki satırı ile Kabul et aynı satırda.
- Yatırım: tüm alımlar ortak `ShopRow` (ad, tek satır etki, önizleme; sağda fiyatlı düğme). Masa açıklaması bölüm başında bir kez; alınanlar "✓ Alındı", kilitliler soluk ve gerekçeli.
- Ana ekran: sahne kutusu neredeyse kenardan kenara, haplar sahnenin üst/alt boşluğunda (insanların üstüne binmez); 5. seviyede itibar hapı altta ortada. Kalabalık ofiste isim etiketleri çakışınca yukarı kaydırılır; Tekin Abi ve stajyer etiketleri ayaklarının altında.
- `npm run screens`: `SCREENS_PORT` ve `SCREENS_OUT` ile paralel çalıştırılabilir. Testler 194, build temiz, taşma yok.

## P33 — Home scene fills the phone, company name moved

- `.home-stage` is a size container; the scene width is `min(100cqw + 16px, (100cqh − 100px) × 4/3, 640px)`, so it grows to the real space between the calendar and the bottom cards instead of a fixed `100dvh − 491px` guess (which left the scene small on iPhone Safari).
- The rep / offers / goals pills now sit at the stage edges, not around the scene box.
- The company name plate was removed from the scene (it collided with the rep pill); the name is now a title above the month calendar.
- `npm run screens` captures at 740px height by default (Safari with toolbars); `SCREENS_HEIGHT` overrides it.

## P34 — First-client flow tidy-up

- The home "Ofisin hazır" card no longer previews a pre-selected client (Mavi Fırın); the player picks from the starter list anyway.
- Before the first contract, the Clients screen shows an empty state with a "Müşteri seç" button that opens the starter list (useful after closing the list without choosing), instead of a placeholder client card.
- Screenshot tool: new `new-offer` scenario (company set up, no client yet).

## P35 — İş dağıtım tahtası

- Sektör uzmanlığı: beş grup (`src/portfolio/specialty.ts`): Yeme-içme, Perakende, Hizmet ve sağlık, Sanayi ve lojistik, Kurumsal. Katalogdaki her sektör bir gruba bağlı (test ediliyor). Adaylar uzmanlığı kendi tohumlu akışından alır (`specialtyFor`), diğer aday çekilişleri değişmez. Kurucu ilk müşterinin sektörünü bilir (`founderSpecialty`). Uzmanlığı olmayan eski kayıtlarda kişi kimliğinden sabit bir seçim yapılır.
- Tahta (`src/portfolio/board.ts`): `portfolio.assign` = müşteri → `'founder'` veya çalışan kimliği. Atanmış kişi haftanın bütçesinden kendi payını (`personShare`: nominal kapasitesinin ofis toplamına oranı) alır, önce kendi müşterilerine harcar; artan kısım aynı hafta ortak havuza döner. Havuz sonra tüm açık müşterilere eski sırayla (öncelik, ödeme haftası, liste) dağılır; kişinin bitiremediği atanmış müşteriye de yardım eder.
- Denge: uzmanlık eşleşirse o işte kapasite puanı %15 fazla iş çıkarır (`MATCH_SPEED_PERCENT = 115`) ve ay sonu hata riski 3 puan düşer (`MATCH_ERROR`); alan dışı atamada hız aynı, risk 1 puan artar (`MISMATCH_ERROR`). Atanmamış müşteride hiçbir şey değişmez.
- Tahta yalnızca ekipte en az bir çalışan varken açılır (kurucu tek başınayken 1. seviyede bedava %15 olmasın diye). Atamalar ayın 1. haftasında yapılır (`MONTH_START_ONLY`: `ASSIGN_CLIENT`, `AUTO_ASSIGN`, `CLEAR_ASSIGN`), aylar arasında kalır; ayrılan müşteri/çalışanın ataması `pruneBoard` ile silinir.
- "Otomatik dağıt" (`src/portfolio/autoAssign.ts`): erken ödeme haftası ve büyük dosya önce; her müşteri yeri en çok olan eşleşen uzmana gider (boş kişi bir büyük dosyayı aşarak alabilir, gerisini havuz yapar). Ay tahmininde (`weekPlan`) gecikmeyi artıran atama atlanır; eşleşmeyen müşteri havuzda kalır.
- Tahtayı hiç açmayan oyuncu için oyun aynı: boş tahtada `allocateWeek` eski algoritmanın birebir aynısı (test: boş/eksik/geçersiz tahta = aynı hafta sonucu ve `weekPlan`), `clientRisk` takım riskini aynen döndürür; denge testi ve 194 eski test değişmeden geçiyor.
- Simülasyon (ekran aracının politikası, 5 şirket adı, 36 ay; her ay "Otomatik dağıt"): 1. seviyede kalan oyunlar birebir aynı; ekipli oyunlarda gecikme eşit ya da daha az (ör. 33 → 6), hata telafisi daha az (ör. 24 → 16), bazı oyunlar bir seviye daha yukarı çıkıyor. Ezici değil: tek tek dosyalarda yanlış atama gecikme yaratabiliyor.
- Arayüz: Ekip ekranında "İş dağıtımı" kartı ve tam ekran `BoardSheet` (kişi başına uzmanlık ikonu, atanmış müşteriler, yük çubuğu kullanılan/kapasite; müşteri satırına dokununca sorumlu Havuz → kurucu → çalışanlar → Havuz döner). Ana ekranda ay başında küçük bir "İş dağıtımı · x/y müşteri atandı" satırı. Ekip kartlarında ve adaylarda uzmanlık yazılı.
- Kayıt: SAVE_VERSION 1 kaldı; `assign`, `founderSpecialty` ve kişi `specialty` alanları isteğe bağlı, doğrulayıcı (`hasKeys`) eksikleri kabul eder, olanları denetler.
- Ekran aracı: Ekip sayfasından tahtayı açıp, otomatik dağıtıp ve alta kaydırıp üç görüntü daha alır. Testler 212, build temiz, 360–430 px taşma yok.
## P36 — Müşteri hikâyeleri

Yedi çok aylı müşteri hikâyesi (`src/stories.ts`, 2–3 bölüm). Bir bölüm sıradan bir olay kartıdır (`id: 'story'`, `PendingEvent.story = { id, chapter }`); `EventModal` başlıkta "Hikâye · 1/3 · Müşteri adı" etiketi gösterir, Müşteriler ekranında devam eden hikâyesi olan karta küçük "hikâye" işareti konur.

**Durum:** `portfolio.stories: Record<storyId, { chapter, choice, nextMonth }>`; `choice` bölüm başına bir harftir ('a'/'b', örn. "ab"). Eski kayıtlarda alan yoksa `validatePortfolio` `{}` ile doldurur (SAVE_VERSION 1 kalır, göç yok).

**Sıklık kuralı:** `rollEvent` zaten "bu hafta kart var" zarını attıktan sonra, ofiste en az 3 müşteri varsa ve sırası gelmiş bir bölüm varsa, kartların %40'ı hikâye bölümü olur (ayrı tohumla, normal kartın yerine geçer). Ay başına en fazla 1 kart kuralı aynen sürer; hikâye kartı yığılmaz. Beklenen sıklık yaklaşık 3–4 ayda bir bölüm; olay/ay oranı değişmedi. Bölüm, müşterisi portföyde ve faturası o ay henüz tahsil edilmemişse çıkar (tahsil edilmiş müşterinin bordro/ücreti ay ortasında değişirse rapor tutarsız olurdu). Sonraki bölüm `nextMonth` (önceki bölümden 2–4 ay sonra) gelince açılır ve önceki seçimlere göre değişir.

**Zincirler**
- Mavi Fırın · İkinci şube (3): şubeyi üstlen (bordro +3, ücret +%8) ya da reddet → toplu indirim isteği / rakip ofis → memnunsa arkadaşını (teklif) getirir, kırgınsa gönlünü alırsın ya da gider.
- Mert Nalbur · Sürekli değişen liste (3): sabırlı ol (kapasite −2, memnuniyet+) ya da tarih koy → not defteri / fatura itirazı → iki kez sabrettiysen tavsiye (teklif: Kuştaş, itibar +3), aksi halde sabit takvim önerisi ya da ayrılır.
- Deniz Kafe · İK müdürü (2): Selin Hanım'a acil yardım et → büyük bir şirkete geçince seni teklif listesine getirir (itibar +2); yardım etmediysen yeni yöneticiyi ikna etmen gerekir.
- Kuzey Market · Holding (2): holding satın aldı; yeni fiyat (+%10) ya da sabit fiyat → şubeleri de üstlen (bordro +4) ya da standart fiyat indirimi.
- Sahil Pansiyon · Sezon (3): mevsimlik bordro (bordro +3) → sezon sonu taksit isteği → otelci arkadaş (teklif) ya da dargınlık.
- Yıldız Kuaför · Tabela (2): vitrine ofis adı (−200 TL, itibar +3) → mahalle esnafından teklif, ya da yığın evrak.
- Lale Eczanesi · Denetim (2): gece yarısı evrak hazırla → temiz denetim, prim (+800 TL) ya da tavsiye mektubu (itibar +3); hazırlamadıysan ceza, yine de yardım (−400 TL) ya da küstür.

**Etkiler** yalnızca mevcut kaldıraçlar: ücret zammı (`raise`, en çok +%30), bordro sayısı, memnuniyet, itibar, tek seferlik para (`eventNet`, ay sonunda), haftalık kapasite, teklif listesine müşteri (seviye ve itibarı uygun, listede/portföyde olmayan ilk aday; olmazsa itibar +1) ve müşterinin ayrılması.

Testler: `src/stories.test.ts` (12). `events.test.ts` kart çeşidi sayımı hikâyeyi dışarıda bırakır (üç müşteri gerekir).

## P37 — Ana ekrana eklenebilir uygulama, ses, kişi kartı, 10 yıl finali; birleştirme

- **PWA:** `public/manifest.webmanifest`, piksel ikonlar (`public/icons`, `tools/make-icons.mjs` ile üretilir), iOS meta etiketleri, `public/sw.js` (sayfa önce ağdan, diğerleri önbellekten; çevrimdışı açılır). Service worker yalnızca production build'de kaydolur.
- **Ses:** `src/sound.ts` Web Audio ile sentezlenen kısa efektler (ay kapanışında satır tıkı, kasa/iç çekme, hedef melodisi, olay kartı, bildirimler). Profil > Oyun'da "Ses ve titreşim" anahtarı (cihazda saklanır). iOS titreşim API'sini desteklemez; titreşim yalnızca Android'de.
- **Sahnede kişi kartı:** portre, her açılışta yeni bir söz, maaş, uzmanlık ve iş dağıtımındaki müşterileri, "Ekip ekranında gör" düğmesi.
- **10 yıl hedefi:** `src/finale.ts`. 120. ayın raporunda unvan (Garajın inatçısı → Bordro devi), puan ve şirket özeti; "Serbest oyuna devam et" veya onaylı yeni oyun. Profilde "On yıllık yolculuk: N. yıl".
- **Birleştirme:** P35 (iş dağıtım tahtası) ve P36 (müşteri hikâyeleri) ana dala alındı. Olay kartı bir müşteriyi veya çalışanı götürdüğünde iş dağıtımındaki ataması da silinir (`resolveEvent` → `pruneBoard`); aksi halde kayıt doğrulaması bozuluyordu.
- **Ekran görüntüsü aracı:** `new-offer`, `finale-report` (60. ay raporu 120. ay olarak etiketlenir; senaryo botu geç oyunda iflas ediyor) senaryoları, kişi kartı ve iş dağıtımı adımları.
- **Mesai hatası düzeltildi:** `effectiveCapacity` mesaiyi 0 kabul ederek hesaplıyordu; mesai moral ve hata riski maliyetini ödetip işe hiç katkı vermiyordu. Artık planın kapasite yüzdesi verimli kapasitenin üstüne ekleniyor (test: `overtime.test.ts`). Mesai kullanmayan oyunun dengesi değişmedi.

## P38 — Bildirim kartı, ekip kartında iş/kapasite, Tepsigo, isim değişiklikleri

- **Bildirim (toast):** koyu kutu yerine açık renkli kart: türüne göre renkli simge (i, ✓, !, ×), daha sakin yazı, hedefi olan bildirimde "Git ›" çipi, alt kenarda kapanma süresini gösteren ince çubuk; yumuşak yaylı giriş.
- **Ekip kartı:** her kişinin altında soluk bir satır: iş dağıtımında üstüne verilen iş / aylık kapasitesi ve ince bir çubuk ("ortak havuz" ya da müşteri sayısı). Alttaki satır artık yalnızca hata payı ve ortak masa bilgisini gösterir (kapasite tekrarı kalktı).
- **Tepsigo:** yeni müşteri (İçecek, 66 bordro, 4. seviyeden itibaren teklif edilir). Müşterilere isteğe bağlı `since` alanı eklendi (sözleşmenin imzalandığı ay). Yeni başarım "Tepsigo ile iki yıl": Tepsigo ile 24 ay kesintisiz çalış (ayrılıp geri gelirse sayaç sıfırlanır).
- **İsimler:** Göksel Bey → Köksal Bey, Tekin Abi → Tekir Abi (yalnızca görünen metinler; kod kimlikleri ve görsel dosya adları aynı).

## P39 — Öncelik kaldırıldı, müşteri kartları tek satır

- **Öncelik özelliği kaldırıldı:** `priorityId`, `SET_PRIORITY` eylemi, müşteri kartındaki "☆ Öncelik" düğmesi ve "Öncelik ver" önerisi silindi. Haftalık kapasite artık her zaman ödeme günü en yakın müşteriden başlar; belirli bir müşteriye kişi ayırmak iş dağıtım tahtasıyla yapılır. Ay başı teklif önizlemesi "bu teklifi alırsan" diye hesaplanır.
- **Müşteri kartı:** sektör ikonu yüksekliğinde tek satır: ikon, ad (+hikâye işareti), "bordro · ücret · ♥ memnuniyet" ve sağda durum: ilerleme yüzdesi, "✓ Teslim" ya da "Gecikti". İlerleme ve memnuniyet çubukları kalktı. "Bitir" artık küçük bir çıkış ikonu (onay ister); `ConfirmChip` ikonlu kullanımı destekler.

## P40 — Yolları ayırma penceresi, oranlı iş gösterimi

- Müşteri satırındaki çıkış düğmesi kırmızı, köşeli bir düğme. Basınca "Yollar ayrılsın mı?" penceresi açılır: müşterinin bordro, ücret ve memnuniyeti, kaybedilecek aylık gelir ve ekipten kalkacak iş; "Evet, yolları ayır" / "Vazgeç". (Satır içi "Emin misin?" kalktı.)
- İş ilerlemesi yüzde yerine oranla gösterilir: `3/7`, teslim edilince `✓ 7/7`; etiketin arkası orana göre dolar. Gecikmiş müşteride `! 3/7` turuncu.
- İş dağıtım tahtasındaki müşteri satırları da aynı oranı gösterir (`0/11 puan`, `✓ 11/11`).

## P41 — Müşteriler sayfasında ayrılan iş gücü

- Müşteri satırındaki oran artık "ödeme gününe kadar bu müşteriye ayrılan iş gücü / gereken iş" (gerçek haftalarla aynı simülasyon, `weekPlan`). Ay başında, daha hiç çalışılmadan da dolu görünür: `8/8` tamamı karşılanıyor, turuncu `5/8` kapasite yetmiyor. Arka planda açık ton ayrılan kısmı, koyu ton yapılan kısmı gösterir.
- Sayfanın üstünde "Ekip kapasitesi" kartı: kalan kapasitenin ne kadarı işe ayrıldı (`134/168 puan`), kaç puan boşta ya da kaç puan sığmıyor.

## P42 — Ofis sayfası: ay şeridi, durum kartı, sahne çipleri, bildirim satırları

- Hafta kartları yerine tek bir **ay şeridi**: 4 hafta bölümü, her haftada teslim edilecek müşterilerin sektör ikonları (en çok 3, sonra "+n"), biten haftalar dolu, geciken teslimler kırmızı.
- Ekip ve mesai kartları tek **durum kartında**: "Bu ay x/y puan işe ayrıldı" çubuğu (`capacityOutlook`), altında yük/moral ve mesai seçimi.
- Sahnenin üst köşelerindeki rozetler açık renkli küçük **çiplere** döndü; ofis adı çipi sahnenin altına indi, oklar dikey ortada.
- İflas, iş dağıtımı ve takvim uyarıları bildirim kartı (toast) tarzında **not satırları** (`Hint`): ikon, metin, aksiyon.
- Şirket adının yanında ofis seviyesi ve ay ("Genel merkez · 91. ay").
- Sahne arkasındaki krem kutu kaldırıldı (geniş seviyelerde sahnenin altında açık bir dikdörtgen görünüyordu).

## P43 — Bildirim çipi, moral uyarısı, kompakt ekip listesi, ay sonu animasyonu, tek parça ay raporu

- Ofis sayfasındaki bildirim satırları (iş dağıtımı, takvim notu, iflas uyarısı) sahnenin sağ üstünde tek bir **bildirim çipine** taşındı; çip en ciddi bildirimin rengini ve ikonunu alır (iflas uyarısında nabız atar), dokununca "Bildirimler" sayfası açılır. Sahne yeniden büyüdü.
- **Moral uyarısı**: morali 40'ın altına düşen çalışanlar bildirime düşer (25 altı kırmızı), Ekip ekranına götürür; çaycı varsa çay molası, yoksa mesaiyi hafifletmeyi önerir.
- **Ekip sayfası** müşteriler sayfası tarzında: üstte ekip özeti kartı (kapasite, ortalama moral, maaş, morali düşükler), iş dağıtımı tek satır, her kişi avatar + ad + unvan yıldızları + rol · uzmanlık · ♥ moral ve sağda atanan iş/kapasite oranı. Ayrıntılar (mentorluk, terfi, hata payı, işten çıkarma, çay planı) satıra dokununca açılan sayfada.
- **Ay sonu animasyonu**: son hafta bitince rapor hemen açılmaz; ay şeridindeki haftalar sırayla dolar, sahneden ₺ paraları yükselir ve dört "coin" sesi çalar (~1,8 sn), sonra rapor açılır. Kayıt yüklenince ya da azaltılmış hareket açıkken doğrudan açılır.
- **Ay raporu** tek parça: "Ayrıntılar" bölümü kaldırıldı (müşteriler ve hedefler tekrar ediyordu). Tahsilat satırlarında sektör ikonu; altında "Gider ve diğerleri" (hata telafisi, olay, hedef bonusu, kira, kurucu, maaşlar, tek seferlik), geçen aya göre farkla ay sonucu, itibar değişimi, şube notu, yıl sonu kartı. `MonthReport` bileşeni silindi.

## P44 — Lacivert üst bant kalktı, kasa çipi, "Bu ay" kartından iş dağıtımı

- Lacivert üst bant kaldırıldı (ay adı ay şeridinde zaten vardı). Yerine krem renkli ince bir satır: solda şirket adı ve "ofis · N. ay", sağda **kasa çipi** (altın ₺ jetonu, tutar, "bu ay ±x") ve profil düğmesi. Kasa çipine dokununca Finans açılır; eksi bakiyede çip kırmızılaşır. Ofis sayfasındaki ayrı başlık satırı kaldırıldı; tarayıcı tema rengi kreme çekildi.
- **Kasa dolma animasyonu**: tutar sayarak değişir, her değişimde çipin altından "+x" (yeşil) ya da "−x" (kırmızı) etiketi süzülür, artışta jeton zıplar.
- Ay şeridinin altındaki "1. hafta bitti" yazısı kaldırıldı.
- "Bu ay" kartı ekipte çalışan varsa dokunulabilir: kartın içinde "⇄ İş dağıtımı · a/t müşteri atandı · Dağıt ›" satırı var, dokununca iş dağıtımı açılır. Tek başınayken kart düz bilgi kartıdır. İş dağıtımı bildirimi kaldırıldı.
- Ekip sayfasında ayrı iş dağıtımı satırı yok: dağıtım satırı ekip özet kartının içinde, kart dokununca dağıtımı açar.
- Ay raporu Safari'de yana taşıyordu (ızgara sütunu en uzun tek satırlık metne göre genişliyordu): sütun `minmax(0, 1fr)` ile ekrana sabitlendi.

## P45 — Takvim kapasite kesintisi "Bu ay" kartında ve uyarı bildiriminde

- Takvim ayları (Ocak asgari ücret −6, Temmuz ara zammı −3, Aralık yıl sonu −2) artık bildirim panelinde değil: "Bu ay" kartında başlığın yanında turuncu **"−3 ⓘ"** çipi var, dokununca kesintinin nedenini ve ne yapılabileceğini anlatan sayfa açılır.
- O aylarda ay başı bildirimi (toast) **uyarı** türünde ve kesintiyle başlar: "Temmuz ara zammı: bu ay kapasite −3. …".
- "Bu ay" kartının başlık satırı düğmenin dışına alındı (çip kendi sayfasını açabilsin diye); satıra dokunmak yine iş dağıtımını açar.
- Ekran görüntüsü aracı takvim sayfasını da çeker (`01c-calendar`).

## P46 — Yatırım sayfası ve masa alımı ikonlu satırlar

- `ShopRow` artık müşteri satırı tarzında: solda renkli kare içinde ikon (emoji ya da kişi portresi), ad, tek satır etki (kilitliyse nedeni), sağda fiyat hapı (alınamıyorsa soluk) ya da ✓. Satıra dokununca ayrıntı sayfası açılır: büyük ikon, tam açıklama, doluluk/hata riski önizlemesi, kilit nedeni ve "Satın al · fiyat" (Kurs / Katıl / Ayarla / Masa al) düğmesi.
- İkonlar: masalar 🪑/🖥️, kurslar kişi portresi, Basit Bordro Programı 💾, Satış köşesi 🤝, dekor 🪴 🖼️ 🏆, Happy Hour 🥐, organizasyonlar 🎄 🚌 🏕️, fuarlar 🎪 🎤 🌍 💼, rakip kampanyası 🎁.
- Masa ekipmanı her masa için tek satır ("Koltuk ✓ · Monitör – · +n kapasite"); koltuk ve monitör alımı masanın sayfasında (`ShopLine`).
- Ekip sayfasındaki "Çalışan masaları" kartı da aynı ikonlu satır (🗄️); masa alımı açılan sayfadan.
