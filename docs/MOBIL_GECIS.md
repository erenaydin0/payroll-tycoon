# Payroll Tycoon: mobil geçiş akışı

**Ne bu:** Payroll Tycoon'un mobil mağazaya geçişinde oyunun nasıl çalışacağını anlatan plan. Konular:
- ayların kendiliğinden ve uzun soluklu akışı
- uçsuz büyüme hedefleri
- gerçeğe yakın ekonomi: asgari ücrete bağlı maaşlar, gerçek müşteri büyüklükleri, metrekareyle kira
- ofis tasarımları
- Tekir Abi ve Köksal Bey
- Kaşe, başarımlar, mağaza ve reklam noktaları
- teknik yapı ve uygulama sırası

**Dal:** `mobil-ekonomi-gecisi`
**Ölçüm aracı:** `src/economy.report.ts` (`npm run balance` ile çalışır). Botları 40 tohumla 180 ay oynatır. Kasa, gelir, gider, marj ve bordro sayısını ölçer. Ayrıca aylar gerçek saatle akınca her ofise kaçıncı gün varıldığını hesaplar.
**Tarih:** 6 Aralık 2026

---

## 1. Temel ilkeler

- **Oyun aylarca oynanır.** Bir ay gerçek saatle akar ve ofis büyüdükçe uzar. Oyuncu günde birkaç kez uğrar, karar verir, sonra ofis kendi kendine çalışır.
- **Buton yok, ay kendiliğinden akar.** Uygulama kapalıyken de akar. Oyuncu döndüğünde yokken geçen haftaların özetini görür.
- **Bitiş yok.** On yıl hedefi kalkar. Yerine hiç bitmeyen hedefler gelir: şirket değeri, sektör sıralaması, şube ağı, rakipleri satın almak, ofis koleksiyonu.
- **TL işin parası, Kaşe ayrıcalığın parası.** Büyümek için gereken her şey TL ile alınır. Kaşe zamanı kısaltır, karakterleri getirir, ofise tasarım ve görünüm katar.
- **Kurallar belirlenimci kalır.** Aynı şirket adı aynı teklifleri, adayları ve olayları üretir. Saat yalnızca bir şeyin *ne zaman* olacağını belirler.

---

## 2. Zaman: aylar kendiliğinden akar

### 2.1 Ay süresi
Bir oyun ayı, ofis katına göre sabit bir gerçek süre sürer. Ayın dört haftası bu sürenin dörtte birer parçasıdır.

| Kat | Bir ay | Bir hafta | Oyuncunun ritmi |
|---|---|---|---|
| 1 Garaj | 2 saat | 30 dk | İlk gün: oyunu öğrenir, birkaç ay görür |
| 2 Küçük ofis | 12 saat | 3 saat | Günde iki ay |
| 3 Modern ofis | 1 gün | 6 saat | Günde bir ay |
| 4 Yönetim katı | 2 gün | 12 saat | İki günde bir ay |
| 5 Genel merkez | 3 gün | 18 saat | Haftada iki ay |

Botların bu tabloyla ölçülen gidişi (medyan, 40 tohum):

| Hedef | Gün |
|---|---|
| 2. kat | 1. gün |
| 3. kat | ~7. gün |
| 4. kat | ~20. gün |
| 5. kat | ~40. gün |
| 180 oyun ayı | ~160 gün (5 ay) |

Gerçek oyuncu botlardan hızlı ya da yavaş olabilir. Ama ölçek doğru: ilk hafta erken oyun, ilk ay orta oyun, sonraki aylar büyük şirket. 5. kattan sonra oyun uçsuz hedeflerle sürer (bölüm 3).

### 2.2 Kararlar ne zaman verilir
Ay başı bekleme noktası olmaktan çıkar. Kararlar her an verilebilir, etkileri sıradaki haftadan başlar:
- **Teklifler:** Ay boyunca gelir; her teklif bir ay geçerlidir. Kabul edilen müşterinin işi sıradaki haftadan başlar.
- **İşe alım ve çıkarma:** Her an. Yeni çalışan sıradaki hafta masasına oturur.
- **Alışveriş:** Her an ve anında. Ekipman, dekor, ofis tasarımı.
- **Mesai ve çay planı:** Her an değişir, sıradaki haftadan geçerlidir.
- **Taşınma:** Şartlar tutunca her an. Taşınma bir hafta sürer, o hafta kapasite yarıya düşer.

### 2.3 Talimatlar: oyuncu yokken ofis nasıl yönetilir
Oyuncu yokken oyunun ne yapacağını Ayarlar'daki **Talimatlar** belirler:
- **Teklif kabul:** "Kapasite %85'i geçmeyecekse ve itibar şartı tutuyorsa kabul et" (açık/kapalı, eşik ayarlı).
- **Mesai:** "Gecikme riski varsa yoğun mesaiye geç, yoksa normal tempo."
- **Çay planı:** "Ortalama moral 50'nin altına düşerse sık çay molası."
- **Olay kartları:** Kart bir oyun haftası boyunca oyuncuyu bekler, sonra varsayılan seçenek uygulanır. 4. katta varsayılanı Köksal Bey seçer ve daha iyi seçer (bölüm 6).
- **Kasa koruması:** Kasa eksiye düşecekse mesai kapanır, yeni teklif alınmaz.

### 2.4 Uygulama kapalıyken
- Aylar akmaya devam eder. Çevrimdışı akış **24 saat** sürer. Sonra ofis "kapalı" levhası asar ve oyuncu dönene kadar bekler. VIP'te bu süre 72 saattir.
- Döndüğünde **Dönüş özeti** açılır: kapanan aylar, teslimler, gelen ve giden müşteriler, otomatik verilen kararlar. Yokken kapanan ayların hedef bonusları ödüllü reklamla 2× alınabilir.
- **Tatil modu (Kaşe):** 7 gün boyunca ofis talimatlarla tam yönetilir, akış sınırı kalkar.
- "Ay bitti", "olay kartı bekliyor" ve "ofis kapandı" yerel bildirimlerle haber verilir.

### 2.5 Hızlandırma
- **Ödüllü reklam:** Sayacı ileri sarar. 2. katta 1 saat, 3. kattan itibaren 2 saat. Günde 4 kez.
- **Kaşe:** Kalan süreyi bitirir. Saat başı 1 Kaşe, en az 2 Kaşe.
- **Basit Bordro Programı:** Ay %10 kısalır.
- **Kendi bordro programımız:** Ay %20 kısalır; her modül %5 daha kısaltır.
- **Reklamsız VIP:** Ay %25 kısalır.

### 2.6 Kriz: iflas yerine yeniden yapılanma
Aylar oyuncu yokken de aktığı için oyun "game over" ile bitmez:
- Üst üste 3 eksi ay kapanınca ya da 3 kredi taksiti ödenemeyince **yeniden yapılanma** (konkordato) başlar: bütün borç 24 aya yeniden taksitlenir, itibar −15, kredi notu düşer, en düşük kârlı müşteri ve son işe alınan çalışan ayrılır.
- Oyun sürer. Yeniden yapılanma bir başarım serisinin de konusudur ("Küllerinden doğdu").

---

## 3. Uçsuz hedefler (on yıl yerine)

- **Şirket değeri:** Bugünkü final puanının sürekli hâli, ana ekranda her zaman görünür ("Şirket değeri: 48,2 milyon TL"). Kasa, müşteri gelirleri, ofis, mülkler, şubeler, program ve itibardan hesaplanır.
- **Sektör sıralaması:** Oyuncu ve beş rakip firma bir lig tablosundadır. Her Aralık'ta **Yılın Bordrocusu Ödülleri** töreni yapılır: sıralama, unvan, küçük Kaşe ödülü.
- **Rakipleri satın almak:** 5. kattan itibaren her rakip firma bir satın alma hedefidir. Fiyatı büyüklüğüyle orantılıdır. Satın alınan rakibin müşterileri ve bir çalışanı gelir.
- **Şube ağı:** Bugünkü tek şube yerine şehir şehir şube: İzmir, Ankara, Bursa, Antalya, Kocaeli, Adana, Konya, Gaziantep… Her yeni şehir daha pahalı, daha büyük pazar.
- **Ofis koleksiyonu:** Her katın alternatif tasarımları ve dekor setleri (bölüm 5).
- **Başarımlar:** Uzun soluklu ve katmanlı seriler (bölüm 8).

Bugünkü 120. ay finali ve unvanları kalkar. Unvan merdiveni yıllık törene taşınır.

---

## 4. Ekonomi: gerçeğe yakın sayılar

Ücretler, maaşlar, kiralar ve müşterilerin çalışan sayıları gerçek Türkiye 2026 değerlerine yaklaşır. Oyunun TL tutarları bugünkünün 10–100 katına çıkar. Ölçek her katta büyür: garaj binlerle, genel merkez milyonlarla çalışır.

### 4.1 Bugünkü durum (bot ölçümü, medyan)

| Ay | Kasa | Aylık gelir | Gider | Net | Marj | Kat |
|---|---|---|---|---|---|---|
| 12 | 40.533 TL | 6.800 | 4.000 | 4.288 | %60 | 2 |
| 24 | 85.415 TL | 18.318 | 6.050 | 11.217 | %63 | 2 |
| 51 | 429.829 TL | 32.425 | 12.300 | 16.100 | %61 | 3 |
| 120 | 1.328.867 TL | 36.688 | 18.550 | 12.665 | %49 | 3 |

### 4.2 Gerçek dayanaklar (Aralık 2026)

| Veri | Değer | Kaynak |
|---|---|---|
| Brüt asgari ücret 2026 | 33.030 TL (net 28.075,50 TL) | ÇSGB, PwC |
| SGK işveren payı | %21,75 (teşvikle %16,75) → asgari ücretin işverene maliyeti 40.874,63 TL | PwC |
| Bordro uzmanı | aylık ortalama ~56.000–69.000 TL | Kariyer.net, Eleman.net |
| Kıdemli bordro uzmanı | ~80.000 TL | Kariyer.net, Yenibiris |
| Bordro / özlük müdürü | ~86.000–117.000 TL | Eleman.net, Kariyer.net |
| Birinci sınıf ofis kirası | Levent-Etiler 52 $/m², Maslak 40 $/m²; Türkiye ortalaması ~2.359 TL/m² (aylık) | Cushman & Wakefield 2026 ilk yarı |
| 2027 asgari ücreti | Henüz açıklanmadı; tahminler %20–30 zam | Haber kaynakları |

**Tahmini olanlar:** Türkiye'de dış kaynak bordro hizmetinin kişi başı fiyatı için kaynak bulamadım. Aşağıdaki ücretler, bir uzmanın maliyetini ve iş yükünü karşılayacak biçimde hesaplanmıştır. Ofis satış fiyatı da tahmindir.

### 4.3 İşin birimi: standart bordro
- İş yükü **standart bordro (sb)** ile ölçülür: orta ölçekli, düzenli bir firmanın bir çalışanının aylık bordrosu = 1 sb.
- Müşterinin büyüklüğü işin zorluğunu değiştirir. Küçük işletmede belgeler dağınık ve her şey elle girilir; büyük firmada veri otomatik gelir.
- Ücret de büyüklükle düşer: büyük müşteri hacim indirimi ister.
- Sonuç: Her sb yaklaşık **500 TL** gelir getirir. Müşteri türü değişse de kazanç dengelidir; fark işin riskinde ve zamanlamasındadır.

| Müşteri büyüklüğü | Çalışan (bordro) sayısı | sb çarpanı | Bordro başı aylık ücret | Açıldığı kat |
|---|---|---|---|---|
| Mikro | 2–9 | 1,3 | 650 TL | 1 |
| Küçük | 10–49 | 1,1 | 550 TL | 1–2 |
| Orta | 50–249 | 1,0 | 500 TL | 2–3 |
| Büyük | 250–999 | 0,8 | 400 TL | 3–4 |
| Kurumsal | 1.000–4.999 | 0,7 | 350 TL | 4–5 |
| Dev | 5.000–30.000 | 0,6 | 300 TL | 5 |

Sektör çarpanları bugünkü karmaşıklık değerinden gelir: hastane ve otel vardiya, fabrika fazla mesai, banka ve enerji prim ve yan hak yoğun.

**Katalogdaki firmaların yeni büyüklükleri (örnekler):**

| Firma | Bugün | Yeni |
|---|---|---|
| Yıldız Kuaför, Çaycı Cemal | 3 | 4 |
| Mavi Fırın | 6 | 12 |
| Deniz Kafe | 10 | 18 |
| Lale Eczanesi | 12 | 8 |
| Kuzey Market | 18 | 45 |
| Mor Dershane | 14 | 60 |
| Anka Nakliyat | 11 | 85 |
| Boğaz Otel | 26 | 180 |
| Atlas Tekstil | 22 | 240 |
| Demir Çelik Sanayi | 30 | 650 |
| Marmara Hastanesi | 42 | 900 |
| Mikros, BOM Market | 28 / 20 | 3.500 / 2.800 (bölge mağazaları) |
| LC Vaykiki, Defakto | 26 / 24 | 4.000 / 3.200 (bölge mağazaları) |
| Ülkar, Pınır Süt | 44 / 38 | 6.000 / 4.500 |
| Arçalık, Vestal | 52 / 46 | 12.000 / 9.000 |
| Ada Finans | 66 | 14.000 |
| Koş Holding, Sabancal Holding | 58 / 56 | 25.000 / 22.000 (grup şirketlerinin bordrosu) |

Müşteri sayısı yönetilebilir kalır (aynı anda ~10–25 müşteri). Büyüyen ofis daha çok değil, daha büyük müşteri alır. Çalışan sayısı her ay işe giriş ve çıkışlarla bugünkü gibi oynar.

### 4.4 Maaşlar: asgari ücretten başlar, seviyeyle artar
Maaşlar brüt asgari ücretin katlarıdır. Asgari ücret her Ocak artınca bütün maaşlar onunla birlikte artar. İşverene maliyet brüt + %21,75 SGK işveren payıdır.

| Seviye | Brüt maaş | İşverene maliyet | Kapasite (sb/ay, Excel ile) |
|---|---|---|---|
| Asistan | 1,0× asgari = 33.030 TL | 40.214 TL | 100 |
| Uzman | 2,0× = 66.060 TL | 80.428 TL | 180 |
| Kıdemli | 2,8× = 92.484 TL | 112.599 TL | 260 |
| Takım lideri | 3,6× = 118.908 TL | 144.770 TL | 300 + ekibine destek |
| Usta | 4,5× = 148.635 TL | 180.963 TL | 380 + mentorluk |

- **Terfi:** Bugünkü terfi kuralı aynen kalır. Terfide maaş bir üst basamağa çıkar.
- **Kişilik:** Özellikler maaşı ±%10 oynatır (örneğin Hırslı daha pahalı, Neşeli aynı).
- **SGK teşviki:** Üç ay üst üste gecikmesiz bildirge veren şirket 5 puanlık teşvik alır; işveren payı %16,75'e düşer. Bordro firması için gerçek ve anlamlı bir ödül.
- **Kurucu:** Kurucu geçimi asgari ücretle başlar, şirket büyüdükçe artar: garajda 30.000 TL, genel merkezde 300.000 TL.
- **Tekir Abi:** Asgari ücret (33.030 TL brüt).
- **Köksal Bey:** Genel müdür yardımcısı, 250.000 TL brüt.

### 4.5 Yazılım: kapasiteyi katlayan yatırım
Excel ile bir çalışan maaşının ancak 1,05–1,25 katı iş çıkarır. Program alındıkça birim ekonomisi açılır:

| Araç | Kat | Kapasite çarpanı | Bedel |
|---|---|---|---|
| Excel | 1 | 1,0× | — |
| Basit Bordro Programı | 2 | 1,5× | Kullanıcı başı aylık 4.500 TL lisans |
| Kendi bordro programımız | 5 | 2,0× (+ her modül %5) | Geliştirme projesi; lisans yarıya iner |

| Seviye | Excel ile gelir / maliyet | Basit programla | Kendi programımızla |
|---|---|---|---|
| Asistan | 1,24× | 1,87× | 2,49× |
| Uzman | 1,12× | 1,68× | 2,24× |
| Kıdemli | 1,15× | 1,73× | 2,31× |
| Takım lideri | 1,04× | 1,55× | 2,07× |
| Usta | 1,05× | 1,57× | 2,10× |

Kıdemliler oranca daha az kazandırır ama daha az hata yapar (hata telafisi ücretin %25'i), takımı ve yeni gelenleri taşır.

### 4.6 Ofisler: metrekare, kişi sınırı, kira
Kira gerçek metrekare fiyatıyla hesaplanır ve üst katlarda hızla büyür. Kişi sınırı metrekareden gelir (kişi başı ~10–12 m²).

| Kat | Ofis | Alan | Kişi sınırı | Aylık kira | Taşınma (3 ay depozito + tadilat) | Taşınma şartı |
|---|---|---|---|---|---|---|
| 1 | Garaj | — | yalnız kurucu | 3.000 TL (elektrik, internet) | — | — |
| 2 | Küçük ofis | 60 m² | 5 | 40.000 TL | 200.000 TL | 8 müşteri, 350.000 TL kasa, gecikmesiz ay |
| 3 | Modern ofis (plaza katı) | 250 m² | 20 | 300.000 TL | 1.500.000 TL | 1.200 sb, 3 milyon TL, 50 itibar |
| 4 | Yönetim katı (Levent) | 700 m² | 60 | 1.680.000 TL | 8 milyon TL | 5.000 sb, 15 milyon TL, 70 itibar |
| 5 | Genel merkez | 2.500 m² | 200 | 6.000.000 TL | 30 milyon TL | 15.000 sb, 60 milyon TL, 85 itibar |

Kira her yıl enflasyonla artar (bölüm 4.10).

### 4.7 Masa yerine çalışma seti
- **Masa satın alma kalkar.** Ofisin kişi sınırı metrekareden gelir; masa ofisle birlikte gelir.
- **İşe alımda çalışma seti:** Her yeni çalışan için tek seferlik **60.000 TL** (dizüstü bilgisayar, masa, sandalye). Gerçek bir şirketin işe alım maliyeti budur.
- **Ekipman katmanları kişiye bağlanır:** Ergonomik koltuk 18.000 TL (+%3 kapasite), ikinci monitör 15.000 TL (+%4), gürültü önleyici kulaklık 9.000 TL (+%2 ve hata −1), ayakta çalışma masası 25.000 TL (moral +2). Ekipman 3 yılda yıpranır ve yenilenir.
- **Paylaşımlı masa** gerçek hayattaki "hot desk"e dönüşür: 3. kattan itibaren ofis kapasitesinin %20 üstüne kadar kişi alınabilir ama herkes −%5 kapasiteyle çalışır.

### 4.8 Bina satın alma (4. ve 5. kat)
- 4. ya da 5. kattaki ofis binası (katı) satın alınabilir. Tahmini fiyat ~150.000 TL/m²: Yönetim katı ~105 milyon TL, Genel merkez ~375 milyon TL.
- **Ödeme:** %30 peşinat ve 60 ay yatırım kredisi (bölüm 4.14). Taksit kira kadardır ama sabittir; enflasyonla artmaz. Kredi bitince kira tamamen kalkar.
- Bina şirket değerine eklenir ve değeri her yıl enflasyonla artar.
- 4. kattaki ince marjı (aşağıda) toparlayan büyük hamle budur.

### 4.9 Katlara göre hedef tablo
Tam dolu bir ofisin aylık tablosu. Ekip karışımı örnektir; kapasitenin tamamen kullanıldığı varsayılır.

| Kat | Ekip | Kapasite | Aylık gelir | Maaş + SGK | Kira | Diğer (lisans, kurucu, Köksal Bey) | Vergi öncesi marj | Vergi sonrası |
|---|---|---|---|---|---|---|---|---|
| 1 | Kurucu | 120 sb | 60.000 TL | — | 3.000 | 30.000 | %45 | %45 (vergi yok) |
| 2 | 5 kişi | 1.230 sb | 615.000 TL | 353.883 | 40.000 | 67.500 | %25 | %19 |
| 3 | 20 kişi | 5.520 sb | 2,76 milyon TL | 1,62 mn | 300.000 | 170.000 | %24 | %19 |
| 4 | 60 kişi | 17.820 sb | 8,91 milyon TL | 5,30 mn | 1,68 mn | 724.375 | %14 | %11 |
| 4 + bina | 60 kişi | 17.820 sb | 8,91 milyon TL | 5,30 mn | — | 724.375 | %33 | %26 |
| 5 | 200 kişi | 79.200 sb | 39,6 milyon TL | 17,65 mn | 6 mn | 1,05 mn | %38 | %29 |

**Oyunun hikâyesi bu tabloda:** Garaj kârlı ama küçük. Ekip kurmak marjı düşürür ama toplam kâr büyür. 4. kat pahalı ve sıkışıktır; bina, Köksal Bey ve iyi müşteri karışımı rahatlatır. Genel merkezde kendi programımız büyük farkı yaratır. Bu değerler başlangıçtır, uygulamada botlarla ayarlanır.

### 4.10 Enflasyon ve yıllık zamlar
- **Ocak:** Asgari ücret artar, bütün maaşlar onunla birlikte artar. Oyun içi zam oranı her yıl tohuma göre %20–35 arası çıkar.
- **Temmuz:** Yüksek enflasyonlu yıllarda ara zam gelebilir (olay kartı).
- **Kira:** Her yıl artar; sözleşme yenilemesinde pazarlık edilebilir.
- **Ekipman, dekor, set fiyatları:** Her çeyrek %5 artar.
- **Müşteri ücretleri:** Ocak zam pazarlığı ve yıllık sözleşme yenilemesiyle yetişir. Pazarlığı iyi yapan enflasyonun önünde kalır, yapmayan geride düşer.
- Kasada bekleyen para her yıl daha az şey alır. Oyuncu parayı yatırıma çevirmek ister.

### 4.11 Vergiler ve yasal giderler
- **Kurumlar vergisi:** 2. katta şirket kurulmuş sayılır. Kârlı ayların %22'si vergiye gider. Garajda vergi yok.
- **SGK işveren payı:** Maaş tablosunda zaten var (%21,75; teşvikle %16,75).
- **Kıdem tazminatı:** İşten çıkarmada çalışma yılı başına bir brüt maaş (bugünkü tazminat kuralının gerçek hâli).
- **Yıllık izin:** Her çalışanın yılda 14 gün izni var; izin planı bugünkü gibi kapasiteyi düşürür.

### 4.12 Nakit harcama yerleri
**Ekip:**
- **Yan haklar (aylık, kişi başı):** Yemek kartı ~6.000 TL, özel sağlık sigortası ~4.000 TL, servis. Moral verir, istifa riskini düşürür.
- **Sertifika programları:** SGK mevzuatı, bordro uzmanlığı, KVKK. Kişi başı 20.000–60.000 TL.
- **Ekipman katmanları ve yenileme** (bölüm 4.7).

**Büyüme:**
- **Pazarlama bütçesi (aylık, ayarlı):** Dijital reklam, LinkedIn, sektör dergisi. Daha çok ve daha büyük teklif getirir.
- **İtibar yatırımları:** Basın bülteni, sektör ödülü başvurusu, sosyal sorumluluk.
- **Belgeler:** KVKK uyum denetimi, ISO 27001. Kurumsal ve dev müşteriler bu belgeleri şart koşar.
- **Fırsat kartları (6 ayda bir, yalnızca o ay):** "Rakip ofis kapanıyor: hazır müşterilerini devral."

**Büyük yatırımlar:**
- Kredi faizleri (bölüm 4.14)
- Bina satın alma (4.–5. kat)
- Şube ağı ve rakip satın alma (bölüm 3)
- Ofis tasarımı ve dekor (bölüm 5)

### 4.13 Fiyat dengesi kuralı: geri dönüş süresi

| Harcama türü | Kendini ödeme süresi (oyun ayı) |
|---|---|
| Ekipman, yan hak | 3–6 ay |
| Çalışma seti, eğitim, pazarlama | 6–12 ay |
| Program, belge, itibar yatırımı | 12–24 ay |
| Taşınma | 18–30 ay |
| Bina, şube, rakip satın alma | 48–72 ay |
| Dekor | Doğrudan dönüş yok: moral ve itibar |

Pahalı olan daha uzun vadede, daha büyük kazandırır. Her fiyat bu tabloya göre konur ve `economy.report.ts` ile ölçülür.


### 4.14 Kredi ve borç
Bordro şirketi büyümek için borçlanır. Kredi büyük adımları öne çeker, faiziyle de en büyük nakit harcama yerlerinden biri olur.

**Kredi türleri:**

| Kredi | Açıldığı kat | Limit | Vade | Aylık faiz (başlangıç) | Ne için |
|---|---|---|---|---|---|
| Esnek hesap (KMH) | 1 | 1 aylık gelir | Vadesiz | %4,5 | Kasa eksiye düşünce kendiliğinden devreye girer |
| KOBİ kredisi | 2 | Son 6 ayın ortalama gelirinin 3 katı | 12 / 24 / 36 ay | %3,5 | İşe alım dalgası, ekipman, taşınma |
| Yatırım kredisi | 3 | Yatırımın %70'i | 60 ay | %2,8 | Bina, şube, rakip satın alma |
| KOSGEB desteği | 1–3 | 500.000 TL'ye kadar | 24 ay, 6 ay ödemesiz | Faizsiz | Yılda bir olay kartı: başvuru, onay şansı itibara bağlı |

Faiz oranları başlangıç değerleridir (karşılaştırma sitelerinde 2026 KOBİ kredileri aylık ~%3,4–4,5 görünüyor).

**Kredi notu (0–1.900, Findeks gibi):**
- Taksit zamanında ödenince yükselir. Esnek hesabın uzun süre eksi kalması, geciken taksit ve yeniden yapılanma notu düşürür.
- Not faizi ve limiti belirler: yüksek not −1 puan faiz ve 1,5× limit, düşük not +2 puan faiz ve yarım limit.
- Köksal Bey (4. kat) bankalarla iyi ilişki kurar: bütün kredilerde faiz −0,5 puan.

**Faiz dönemi:**
- Her yıl Merkez Bankası kararları olay kartı olarak gelir: faizler iner, sabit kalır ya da çıkar.
- Enflasyon faizin üstündeyse borç zamanla erir. Cesur oyuncu büyük yatırımı krediyle öne çeker. Faizler yükselince esnek hesapta kalan oyuncu zorlanır.
- Krediler sabit faizlidir; dönem yalnızca yeni çekilen krediyi etkiler.

**Ay sonu:**
- Taksitler rapora "Kredi taksiti" satırıyla girer. Faiz gideri vergiden düşülür.
- Taksit ödenemezse gecikme faizi işler ve not düşer. Üç ay üst üste ödenemezse yeniden yapılanma başlar (bölüm 2.6).

**Talimatlar (oyuncu yokken):**
- "Esnek hesabı kullan": açık ya da kapalı. Kapalıysa ofis eksiye düşmemek için mesaiyi ve yeni teklifleri keser.
- "Taksitleri erken öde": kasa belirli bir eşiği geçince fazlası borca gider.

**Başarımlar:** "Borçsuz yıl" (12 ay hiç borç yok), "Kredi notu 1.500", "Bina bizim" (bina kredisi bitti).

---

## 5. Ofis tasarımı

### 5.1 Katmanlı oda
Bugün her kat tek parça bir oda çizimi (`PT_PIX_S{n}_Room`) ve üstünde masalar, karakterler, birkaç dekordan oluşuyor. Yeni yapıda her oda katmanlardan oluşur:
1. **Zemin:** Parke, halı, beton, mermer.
2. **Duvarlar:** Boya rengi, tuğla, ahşap panel, cam bölme.
3. **Pencere ve manzara:** Sokak, park, şehir, Boğaz, gece.
4. **Işık:** Floresan, sarkıt lamba, gün ışığı, akşam.
5. **Mobilya seti:** Masa ve sandalye görünümü (bonusları kişinin ekipmanından gelir, görünüşü setten).
6. **Dekor yuvaları:** Her katta adlandırılmış yerler, ör. köşe bitkisi, duvar çerçevesi, raf, halı, tavan lambası, kahve köşesi, toplantı masası, Tekir Abi'nin köşesi, kedi yatağı. Yuvalar `layout.ts`'te karo konumu olarak tanımlanır. Böylece yeni dekor eklemek bir çizim ve bir satır olur.
7. **Karakterler:** Bugünkü gibi.

**Kalabalık katlar:** 3. katta 20, 5. katta 200 kişi çalışır. Sahne herkesi tek tek çizmez:
- 1.–3. katta her çalışan kendi masasında görünür.
- 4.–5. katta her takım bir masa adasıdır: takım lideri ve birkaç temsilci çizilir, adanın üstünde takımın adı ve doluluğu durur.
- Dokununca takımın listesi açılır.

Renk değişimleri `recolor.tsx` boyamasıyla yapılır; aynı çizim farklı paletle farklı tasarım olur. Çizimler `tools/pixel/generate_assets.py` ile katman katman üretilir.

### 5.2 Alternatif ofisler
Her katın bir varsayılan (TL) ofisi ve Kaşe ile açılan alternatifleri vardır. Taşınırken oyuncu seçer; sonradan da değiştirebilir.

| Kat | Varsayılan | Alternatifler (Kaşe) |
|---|---|---|
| 1 | Garaj | Bodrum katı, Çatı katı |
| 2 | Pasaj ofisi | Apartman dairesi, Eski dükkân |
| 3 | Plaza katı | Tarihi han, Loft |
| 4 | Levent kulesi | Boğaz yalısı, Teknopark |
| 5 | Genel merkez kampüsü | Cam kule, Restore fabrika |

Alternatifler yalnızca görünüştür; alan, kişi sınırı ve kira aynıdır.

### 5.3 Dekor ve temalar
- **TL dekorları:** Bitki, çerçeve, kupa, raf, halı, toplantı masası, kahve makinesi… Küçük moral ya da itibar verir. Enflasyonla pahalanan nakit harcama yerleridir.
- **Kaşe temaları:** Tek dokunuşla bütün odanın paleti ve dekoru değişir: Boğaz manzarası, gece ofisi, bayram süsü, yılbaşı, retro 80'ler, İskandinav. Etkisi yok, görünüştür.
- **Mevsimlik dekor:** Ramazan ve Kurban bayramı, yılbaşı, 23 Nisan. Yalnızca kendi döneminde satılır.
- Bütün tasarımlar `?gallery` sayfasında katman katman önizlenir.

---

## 6. Karakterler

### 6.1 Tekir Abi
- **100 Kaşe ile işe alınır,** 2. kattan itibaren. TL ile işe alım kalkar; maaşı asgari ücrettir ve TL olarak ödenir.
- Çay planlarını ve 2. hafta molasını açar (bugünkü gibi).
- **Çay turu (ödüllü reklam, günde 1):** "Tekir Abi bugün herkese çay ısmarlıyor." O hafta çayın kapasite bedeli kalkar, herkese +4 moral gelir, 1 Kaşe verir.
- **Özel demleme (120 Kaşe):** Semaver ve Türk kahvesi köşesi; çay planlarının moral etkisi +1 artar. Ofiste kendi dekor yuvasına konur.
- **Tekir'in kedisi (150 Kaşe ya da Destekçi paketi):** Ofiste dolaşır, masalarda uyur, dokununca miyavlar.
- **Dedikodu:** Oyuncu döndüğünde Dönüş özetinin bir satırı Tekir Abi'den gelir: moral düşen çalışan, sıkılan müşteri, rakipten duyulan haber.

### 6.2 Köksal Bey
- 4. katta gelir (bugünkü gibi). Genel müdür yardımcısı: 250.000 TL brüt. Bütün ekipte kapasite +%5, hata payı −2, holding ve kurumsal müşterilerde ek hata koruması.
- **Vekil:** Oyuncu yokken olay kartlarında varsayılanı o seçer ve en iyi seçeneği seçer.
- **Dışarıdan danışman (200 Kaşe, 3. kat):** 3 oyun ayı boyunca haftada iki gün gelir: etkisinin yarısı, maaşı yok.
- **Banka avansı (ödüllü reklam, günde 1):** Aylık netin %35'i kadar faizsiz avans; sonraki iki ayda geri ödenir. 1 Kaşe verir.
- **Denetim (25 Kaşe, ayda bir):** O ay hata telafisi çıkmaz, gecikme cezası yarıya iner.
- **Pazarlık masası (40 Kaşe, Ocak):** Bir müşterinin zam tavanı +5 puan.
- **Makam odası ve takım elbise:** Patron paketinde.

### 6.3 Diğerleri
- **Kurucu:** Yeni saç, kıyafet ve aksesuarlar (20–60 Kaşe).
- **Aday listesini yenile:** 10 Kaşe.
- **Yıldız aday (yılda bir, 80 Kaşe):** Usta seviyesinde, nadir özellikli aday. Maaşı TL.
- **İkinci stajyer:** O yıl için 30 Kaşe.
- **Yazılım projesi:** Kalan her hafta için 5 Kaşe ile kısaltılır.

---

## 7. Kaşe

### 7.1 Kazanma

| Kaynak | Miktar |
|---|---|
| Başarım | 3–5 Kaşe (bölüm 8) |
| Ödüllü reklam | 1 Kaşe (günde en fazla 6) |
| Yılın Bordrocusu töreni | Sıralamaya göre 5–15 Kaşe |
| Mağaza paketleri | 150–1.200 Kaşe |

Ücretsiz Kaşe damla damla gelir. Aylık oyunda ~150–250 Kaşe birikir: bir alternatif ofis ya da Tekir Abi ve birkaç küçük şey. Büyük koleksiyon için paket gerekir.

### 7.2 Harcama

| Ne | Kaşe |
|---|---|
| Sayacı bitir | Saat başı 1 (en az 2) |
| Teklif / aday listesini yenile | 10 |
| Köksal Bey denetimi | 25 |
| İkinci stajyer | 30 |
| Pazarlık masası | 40 |
| Yıldız aday | 80 |
| **Tekir Abi** | **100** |
| Tekir Abi özel demleme | 120 |
| Tekir'in kedisi | 150 |
| Köksal Bey danışman (3 ay) | 200 |
| Tatil modu (7 gün) | 60 |
| Kurucu görünümü | 20–60 |
| Tema | 120–250 |
| Alternatif ofis | 250–600 (kata göre) |

### 7.3 Saklama
- Kaşe oyun kaydından **ayrı bir cüzdanda** durur (ör. `payroll-tycoon.wallet`).
- Kurtarma noktaları, yedek dosyası ve yeni oyun cüzdana dokunmaz. Açılan tasarımlar, temalar ve karakter ayrıcalıkları hesaba bağlıdır, yeni şirkette de kalır.
- Satın alımlar mağaza makbuzuyla eşlenir. Bulut kayıt gelince cüzdan hesaba bağlanır.

---

## 8. Başarımlar

Başarımlar hesaba bağlıdır ve her biri bir kez kazanılır. Ödüller küçüktür: **3 Kaşe** (sıradan) ya da **5 Kaşe** (zor). Seriler basamaklıdır, böylece aylarca yeni başarım açılır.

| Seri | Basamaklar | Kaşe |
|---|---|---|
| Müşteri sayısı | 5 · 10 · 20 · 40 · 80 | 3 · 3 · 3 · 5 · 5 |
| Gecikmesiz aylar (üst üste) | 3 · 6 · 12 · 24 | 3 · 3 · 5 · 5 |
| Hatasız aylar (üst üste) | 3 · 6 · 12 | 3 · 3 · 5 |
| Ekip büyüklüğü | 5 · 20 · 60 · 200 | 3 · 3 · 5 · 5 |
| Ofis katı | 2 · 3 · 4 · 5 | 3 · 3 · 5 · 5 |
| İtibar | 40 · 70 · 100 | 3 · 3 · 5 |
| Şirket değeri | 10 mn · 100 mn · 1 mr · 10 mr TL | 3 · 3 · 5 · 5 |
| Bir müşteriyle kesintisiz | 1 · 3 · 5 yıl | 3 · 3 · 5 |
| Büyük balık (tek müşterinin çalışan sayısı) | 250 · 1.000 · 10.000 | 3 · 3 · 5 |
| Şube sayısı | 1 · 3 · 8 | 3 · 5 · 5 |
| Rakip satın alma | 1 · 3 · 5 | 3 · 5 · 5 |
| Yılın Bordrocusu | ilk 3 · birincilik · 3 kez birincilik | 3 · 5 · 5 |
| Usta yetiştir | 1 · 5 çalışanı Usta seviyesine | 3 · 5 |
| Program ve modüller | program · tüm modüller | 3 · 5 |
| Ofis koleksiyonu | 5 · 15 · 30 dekor | 3 · 3 · 5 |
| Gizli | "Küllerinden doğdu" (yeniden yapılanmadan çık), "Tekir'in dostu" (kediyi 100 kez sev), "Gece kuşu" (gece 3'te ay kapanışı gör) | 3 · 3 · 3 |

Toplam ~50 başarım, ~180 Kaşe. Bugünkü 13 başarım bu serilerin ilk basamaklarına dönüşür.

---

## 9. Mağaza

| Paket | Fiyat | İçerik |
|---|---|---|
| Çaycı Başlangıç Paketi | 59,99 TL | 150 Kaşe (Tekir Abi'ye yeter) + 2 aylık net TL |
| Reklamsız Ofis VIP | 199,99 TL | 450 Kaşe + reklamsız ödüller + ay %25 kısa + çevrimdışı akış 72 saat |
| Destekçi Paketi | 199,99 TL | 300 Kaşe + 3 tema + Tekir'in kedisi + profil rozeti |
| Patron Sermaye Paketi | 399,99 TL | 1.200 Kaşe + 6 aylık net TL + Köksal Bey makam odası ve takım elbise + bir alternatif ofis |

"Aylık net", son üç ayın ortalamasıdır, en az 30.000 TL. Fiyatlar App Store Türkiye'nin 3 Aralık 2026 kademelerine göre konmuştur. Son tablo App Store Connect ve Play Console'dan alınır.

## 10. Reklam noktaları (yalnızca isteğe bağlı, ödüllü)

| Nokta | Günlük | Ödül |
|---|---|---|
| Sayacı ileri sar | 4 | 1–2 saat ileri + 1 Kaşe |
| Dönüş özeti 2× | 1 | Yokken kapanan ayların hedef bonusu 2× |
| Tekir Abi'nin çay turu | 1 | O hafta çay bedelsiz, +4 moral + 1 Kaşe |
| Köksal Bey'in banka avansı | 1 | Aylık netin %35'i avans + 1 Kaşe |

VIP sahibi ödülleri reklam izlemeden alır. Garajda reklam görünmez.

---

## 11. Teknik yapı

- **Zaman:**
  - Oyun durumuna `clock: { monthStartedAt, weekLengthMs, lastTickAt }` eklenir.
  - Saat reducer'a eylemle gelir (`{ type: 'TICK', now }`). `TICK` geçen süreye göre sıradaki haftaları `WORK_WEEK` ile, ay sonunu `closeMonth` ile işler.
  - Uygulama açılınca tek bir `TICK` yokken geçen her şeyi talimatlarla oynatır. Testler sahte saatle yazılır.
- **Talimatlar:** `GameState.orders`. Bot politikalarına (`balanceBot.ts`) benzer saf bir fonksiyon, oyuncu yokken hangi eylemlerin uygulanacağını üretir.
- **Kararların her an açılması:** Kararlar bugün 1. haftayla sınırlı (`week === 1` kontrolleri). Bu kontroller kalkar, etkiler sıradaki haftaya yazılır.
- **Saat güvenliği:** Geri giden saat yok sayılır. Çevrimiçiyken sunucu saatiyle eşlenir.
- **Cüzdan:** `storage.ts` üzerinden ayrı anahtar, kayıt doğrulamasından bağımsız.
- **Ofis:** Oda çizimi katmanlara bölünür. `layout.ts`'e dekor yuvaları eklenir. `OfficeScene.tsx` katmanları sırayla çizer.
- **Ekonomi:**
  - İş yükü birimi standart bordro (sb) olur; kapasite, ücret ve büyüklük çarpanları tek bir tablodan gelir.
  - Maaşlar `minimumWage(year)` × seviye çarpanı olarak hesaplanır; asgari ücret her Ocak tohuma göre artar.
  - Ofislere alan ve kişi sınırı eklenir; masa ve `desks` alanı kalkar, işe alımda çalışma seti ödenir.
  - Krediler `GameState.loans` listesinde tutulur (anapara, faiz, kalan taksit); kredi notu ve faiz dönemi tohuma bağlı.
  - Eski kayıtlar yeni ölçeğe bir kerelik göçle çevrilir: müşteri büyüklükleri, maaşlar ve kasa yeni ölçeğe oranlanır.
  - 4. kattan itibaren ekipler bireyler yerine takımlar hâlinde yönetilir (bir takım lideri + üyeleri); takımın kapasitesi, morali ve hata payı ortalamayla hesaplanır.
- **Paketleme:**
  - Capacitor ile Android ve iOS.
  - Kayıt Capacitor Preferences'a taşınır.
  - Ödüllü reklam AdMob ya da AppLovin ile verilir.
  - Satın alma mağaza eklentisiyle yapılır.
  - Bildirimler Local Notifications ile gönderilir.

### Etkilenecek dosyalar
`game/state.ts`, `game/validate.ts`, `game/reducer.ts`, `game/weekActions.ts`, `game/teamActions.ts`, `game/shopActions.ts`, `game/clientActions.ts`, `portfolio/model.ts`, `portfolio/month.ts`, `portfolio/catalog.ts`, `save.ts`, `storage.ts`, `App.tsx`, `HomeScreen.tsx`, `OfficeScene.tsx`, `OfficeScene.css`, `layout.ts`, `recolor.tsx`, `Gallery.tsx`, `screens/*`, `shop.ts`, `crew.ts`, `rivals.ts`, `branch.ts`, `dev.ts`, `achievements.ts`, `finale.ts`, `events.ts`, `Tips.tsx`, `TutorialPanel.tsx`, `balanceBot.ts`, `balance.test.ts`, `economy.report.ts`, `tools/pixel/*`, `DESIGN.md`, `README.md`.

---

## 12. Uygulama sırası (bu dalda)

Her aşama ayrı commit. Testler yeşil kalır, `npm run balance` ölçümü bu belgeye işlenir.

1. **Ekonomi:** Standart bordro birimi, gerçek müşteri büyüklükleri, asgari ücrete bağlı maaşlar, metrekareyle kira ve kişi sınırı, çalışma seti, bina satın alma, kredi ve kredi notu, enflasyon ve yıllık zamlar, vergi ve SGK, yeni harcama yerleri, geri dönüş tablosu. Kayıt göçü ve denge testleri.
2. **Zaman:** Kendiliğinden akan aylar, kat başı süreler, kararların her an açılması, talimatlar, çevrimdışı akış ve Dönüş özeti, yeniden yapılanma.
3. **Uçsuz hedefler:** Şirket değeri, sektör sıralaması ve yıllık tören, şube ağı, rakip satın alma. Final kalkar.
4. **Kaşe ve başarımlar:** Ayrı cüzdan, yeni başarım serileri, Kaşe harcamaları.
5. **Karakterler:** Tekir Abi (Kaşe ile), Köksal Bey ayrıcalıkları, yıldız aday, kurucu görünümleri.
6. **Ofis tasarımı:** Katmanlı odalar, dekor yuvaları, alternatif ofisler, temalar, mevsimlik dekor.
7. **Mağaza paketi:** Capacitor, ödüllü reklam, satın alma, bildirimler, bulut kayıt.

---

## Kaynaklar
- [ÇSGB: Asgari ücret](https://csgb.gov.tr/poco-pages/asgari-ucret/)
- [PwC: 2026 yılı asgari ücreti ve sektörlere göre işveren maliyeti](https://www.pwc.com.tr/tr/medya/kose-yazilari/celal-ozcan/2026-yili-asgari-ucreti-ve-sektorlere-gore-isveren-maliyeti.html)
- [Kariyer.net: Bordro uzmanı maaşları](https://www.kariyer.net/pozisyonlar/bordro+uzmani/maas)
- [Eleman.net: Bordro uzmanı maaşları](https://www.eleman.net/meslek/bordro-uzmani/maas)
- [Yenibiris: Kıdemli bordro uzmanı maaşları](https://www.yenibiris.com/maaslar/kidemli-bordro-uzmani-maaslari)
- [Eleman.net: Bordro ve özlük işleri müdürü maaşları](https://www.eleman.net/meslek/bordro-ve-ozluk-isleri-muduru/maas)
- [Hesap.com: KOBİ kredisi faiz karşılaştırması](https://hesap.com/kredi/kobi-kredisi/hesaplama/12-ay-150000-tl-kredi)
- [Para Dergi: Ofis kiralarında yeni rekor (Cushman & Wakefield 2026)](https://www.paradergi.com.tr/sektorler/2026/08/17/ofis-kiralarinda-yeni-rekor-birincil-kiralar-52-dolara-cikti/amp)
- [Apple Developer: Upcoming price changes on the App Store in Türkiye](https://developer.apple.com/news/?id=4li349ao)
- [Webtekno: Türkiye App Store fiyatları zamlanıyor](https://webtekno.com/turkiye-app-store-fiyatlari-zamlaniyor-h229585.html)
- [Google Türkiye Blog: Google Play ödeme seçenekleri ve ücretler](https://blog.google/intl/tr-tr/sirket-haberleri/google-play-is-modeli-ile-ilgili-guncellemeler/)
