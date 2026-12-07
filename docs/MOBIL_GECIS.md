# Payroll Tycoon: mobil geçiş akışı

**Ne bu:** Payroll Tycoon'un mobil mağazaya geçişinde oyunun nasıl çalışacağını anlatan plan. Konular:
- ayların kendiliğinden ve uzun soluklu akışı
- uçsuz büyüme hedefleri
- gerçeğe yakın ekonomi: asgari ücrete bağlı maaşlar, gerçek müşteri büyüklükleri, metrekareyle kira
- ofis tasarımları
- Tekir Abi, Köksal Bey ve nadir özellikli çalışanlar
- müşteri kazanma: pazarlık masası, fuar standı, ihale
- Kaşe, başarımlar, mağaza ve reklam noktaları
- teknik yapı ve sürüm planı (v1.0 → v1.3)

**Dal:** `mobil-ekonomi-gecisi`
**Ölçüm aracı:** `src/economy.report.ts` (`npm run balance` ile çalışır). Botları 40 tohumla 180 ay oynatır. Kasa, gelir, gider, marj ve bordro sayısını ölçer. Ayrıca planlanan ekonominin bir modeliyle her kata kaçıncı oyun ayında ve kaçıncı gerçek günde varıldığını hesaplar.
**Tarih:** 6 Aralık 2026

---

## 1. Temel ilkeler

- **Bir oyun ayı gerçek bir saattir.** Her katta aynı tempo. Oyuncu günde birkaç kez uğrar, karar verir, sonra ofis kendi kendine çalışır. Oyunun uzunluğunu ay süresi değil **ekonomi** belirler: bir üst kata taşınmak, o katta birkaç oyun yılı kâr biriktirmeyi ister.
- **Buton yok, ay kendiliğinden akar.** Uygulama kapalıyken de akar. Oyuncu döndüğünde yokken geçen haftaların özetini görür.
- **Bitiş yok.** On yıl hedefi kalkar. Yerine hiç bitmeyen hedefler gelir: şirket değeri, sektör sıralaması, şube ağı, rakipleri satın almak, ofis koleksiyonu.
- **TL işin parası, Kaşe ayrıcalığın parası.** Büyümek için gereken her şey TL ile alınır. Kaşe zamanı kısaltır, karakterleri getirir, ofise tasarım ve görünüm katar.
- **Kurallar belirlenimci kalır.** Aynı şirket adı aynı fırsatları, adayları ve olayları üretir. Saat yalnızca bir şeyin *ne zaman* olacağını belirler.

---

## 2. Zaman: aylar kendiliğinden akar

### 2.1 Ay süresi
Bir oyun ayı her katta **1 gerçek saat** sürer; ayın dört haftası 15'er dakikadır. Yalnızca garajın ilk üç ayı kısadır (aşağıda ilk oturum).

| Birim | Gerçek süre |
|---|---|
| Bir hafta | 15 dakika |
| Bir ay | 1 saat (ilk üç ay 3 / 5 / 10 dk) |
| Bir yıl | 12 saat: günde iki yıl sonu, iki Ocak zammı, iki yıllık tören |

Ay hiçbir katta uzamaz; oyuncu her dönüşünde yeni bir şey görür. Sabah, öğle ve akşam uğrayan oyuncu her seferinde 4–8 ay geçmiş bulur. Talimatlar (bölüm 2.3) bu yüzden ilk günden önemlidir.

**Takvimi ekonomi belirler.** Bir üst kata taşınmanın kasa şartı, o katın tam dolu hâlde birkaç yıllık kârıdır (bölüm 4.6). Küçük ofis kasayı ~4 yılda, modern ofis ~4 yılda, yönetim katı ~10 yılda doldurur. Planlanan ekonomiyle (`src/economy.report.ts`, "planned economy pace"):

| Kat | Oyun ayı | Şirketin yaşı | Yoğun oyuncu (24 ay/gün) | Düzenli (18 ay/gün) | Ara sıra (12 ay/gün) |
|---|---|---|---|---|---|
| 2 Küçük ofis | ~16 | 1,3 yıl | ilk gün | ilk gün, ~13. saat | 2. gün |
| 3 Modern ofis | ~60 | 5 yıl | 2,4. gün | 3. gün | 5. gün |
| 4 Yönetim katı | ~112 | 9,3 yıl | 4,6. gün | 6. gün | 9. gün |
| 5 Genel merkez | ~235 | 20 yıl | 10. gün | **13. gün** | 20. gün |

"Ay/gün", oyuncunun bir günde akıttığı ay sayısıdır; 12 saatlik çevrimdışı sınırı (bölüm 2.4) gece boyunca akışı korur, uzun aralarda keser.

**Uzun katlarda ara hedefler:** Yönetim katı en uzun duraktır: düzenli oyuncuda ~7 gerçek gün. Bina alan oyuncu kredi bitince hızlanır (bölüm 4.8; model bunu saymaz). Bu sürede oyuncuyu taşıyan ara hedefler:
- Günde iki yıl sonu: tören, sıralama, Ocak zammı pazarlığı.
- Bina kredisi ve kredinin bitişi (bölüm 4.8), Köksal Bey, Teknopark ve hizmet ihracatı teşvikleri.
- Kurumsal müşteri ihaleleri ve çalışan kartlarında Efsanevi kovalamak.
- 5. katın kasa şartı bir ilerleme çubuğu olarak hep görünür.

**Uzun takvimin sonuçları:** 5. kata ~20 oyun yılında varılır. Bütün TL şartları ve fiyatlar asgari ücrete endekslidir, yani enflasyon takvimi değiştirmez (bölüm 4.10). Kurucu yıllar içinde yaşlanır (görünüm: kırlaşan saç, gözlük); 20 yıl kıdemi dolan çalışan emekli olabilir (veda töreni, kıdem tazminatı).

**İlk oturum (ilk 15 dakika):** Mobilde oyuncu ilk oturumda döngünün tamamını görmeli. Garajın ilk üç ayı bu yüzden kısadır:

| Dakika | Ne olur |
|---|---|
| 0–2 | Şirket adı, kurucu, ilk müşteri. Garajda kolay bir ilk pazarlık: masanın nasıl oynandığını öğretir. |
| 2–3 | **1. ay kapanışı (3 dk):** ilk tahsilat, ilk gider, ilk rapor. Kasa büyür, kutlama. |
| 3–8 | **2. ay (5 dk):** ikinci müşteri, ilk olay kartı, ilk hedef bonusu. |
| 8–18 | **3. ay (10 dk):** 2. kat şartları ekranda bir ilerleme çubuğu olarak görünür ("8 müşteriden 3'ü"). Ay kapanınca "Ay bitince haber verelim mi?" sorulur (bildirim izni). |
| sonra | Ay 1 saat sürer. Oyuncu akşam döndüğünde birkaç ay geçmiş ve 2. kat yaklaşmıştır. |

- Garajda reklam görünmez; ilk gün yalnızca oyunu sevdirmek içindir.
- **Kahve molası (ücretsiz, yalnızca garajda):** Sayacı bir hafta (15 dk) ileri sarar. Hak **her 4 saatte bir** dolar ve en fazla 2 hak birikir; akşam dönen oyuncu da biriken hakkını bulur. Garajda kalınan ~13 saatte 4–5 mola, yani yaklaşık bir ay kazandırır. 2. kattan itibaren yerini ödüllü reklam alır (bölüm 2.5).

Ölçek: ilk gün garaj ve küçük ofis, ilk hafta modern ofis ve yönetim katı, ikinci hafta genel merkez; sonrası uçsuz hedefler (bölüm 3).

### 2.2 Kararlar ne zaman verilir
Ay başı bekleme noktası olmaktan çıkar. Kararlar her an verilebilir, etkileri sıradaki haftadan başlar:
- **Fırsatlar:** Ay boyunca gelir; her fırsat bir ay açık kalır. Pazarlıkla kazanılan müşterinin işi sıradaki haftadan başlar (bölüm 7).
- **İşe alım ve çıkarma:** Her an. Yeni çalışan sıradaki hafta masasına oturur.
- **Alışveriş:** Her an ve anında. Ekipman, dekor, ofis tasarımı.
- **Mesai ve çay planı:** Her an değişir, sıradaki haftadan geçerlidir.
- **Taşınma:** Şartlar tutunca her an. Taşınma bir hafta sürer, o hafta kapasite yarıya düşer.

### 2.3 Talimatlar: oyuncu yokken ofis nasıl yönetilir
Oyuncu yokken oyunun ne yapacağını Ayarlar'daki **Talimatlar** belirler:
- **Fırsatlar:** "Satış ekibi pazarlık etsin, kapasite %85'i geçmeyecekse imzala" (açık/kapalı, eşik ayarlı).
- **Mesai:** "Gecikme riski varsa yoğun mesaiye geç, yoksa normal tempo."
- **Çay planı:** "Ortalama moral 50'nin altına düşerse sık çay molası."
- **Olay kartları:** Kart bir oyun haftası boyunca oyuncuyu bekler, sonra varsayılan seçenek uygulanır. 4. katta varsayılanı Köksal Bey seçer ve daha iyi seçer (bölüm 6).
- **Ekipman:** "Kasa X TL'nin üstündeyse eksik ekipmanı en hızlı geri dönenden başlayarak al" (açık/kapalı, eşik ayarlı).
- **Kasa koruması:** Kasa eksiye düşecekse mesai kapanır, yeni müşteri imzalanmaz.

### 2.4 Uygulama kapalıyken
- Aylar akmaya devam eder. Çevrimdışı akış **12 saat** (12 oyun ayı) sürer: bir gece ve bir iş günü. Sonra ofis "kapalı" levhası asar ve oyuncu dönene kadar bekler. VIP'te bu süre 24 saattir.
- Döndüğünde **Dönüş özeti** açılır: kapanan aylar, teslimler, gelen ve giden müşteriler, otomatik verilen kararlar. Özetin başında büyük bir sayı durur: **Yokluğunda kazandığın net kâr**. "2× al (reklam)" bu tutarın bir katını daha kasaya ekler (yalnızca TL, Kaşe yok). Sınır: günde bir kez ve en fazla bir aylık net kâr kadar. Yokken zarar edildiyse düğme görünmez.
- **Tatil modu (Kaşe):** 7 güne kadar saat durur. Oyuncu döndüğünde şirket kaldığı aydadır.
- "Ay bitti", "olay kartı bekliyor" ve "ofis kapandı" yerel bildirimlerle haber verilir.

### 2.5 Hızlandırma
- **Ödüllü reklam:** Sayacı bir hafta (15 dk) ileri sarar. Günde 4 kez.
- **Kaşe:** Kalan süreyi bitirir. Kalan her hafta (15 dk) 1 Kaşe.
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
- **Başarımlar:** Uzun soluklu ve katmanlı seriler (bölüm 9).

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
| SGK işveren payı | %21,75 → asgari ücretin işverene maliyeti 40.874,63 TL. Prim indirimi NACE koduna göre: imalatta 5 puan, hizmette (bordro firması dahil) 2 puan | PwC, Alomaliye |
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

Müşteri sayısı bir hedef değil: her katta her büyüklükte müşteri gelebilir ve oyuncu değerlendirir; büyümeyi ekip kapasitesi sınırlar. Çalışan sayısı her ay işe giriş ve çıkışlarla bugünkü gibi oynar.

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
- **SGK teşvikleri:** Doğru oynayan şirketin işveren maliyeti düşer (bölüm 4.12).
- **Kurucu:** Kurucu geçimi asgari ücretle başlar, şirket büyüdükçe artar: garajda 30.000 TL, genel merkezde 300.000 TL.
- **Tekir Abi:** Asgari ücret (33.030 TL brüt).
- **Köksal Bey:** Genel müdür yardımcısı, 250.000 TL brüt.

### 4.5 Yazılım: kapasiteyi katlayan yatırım
Excel ile bir çalışan, maaşı ve lisansı dahil maliyetinin ancak 1,03–1,23 katı iş çıkarır. Program alındıkça birim ekonomisi açılır:

| Araç | Kat | Kapasite çarpanı | Bedel |
|---|---|---|---|
| Excel (Microsoft 365) | 1 | 1,0× | Kullanıcı başı aylık 500 TL lisans |
| Basit Bordro Programı | 2 | 1,5× | Kullanıcı başı aylık 4.500 TL lisans (Excel lisansı da sürer) |
| Kendi bordro programımız | 5 | 2,0× (+ her modül %5) | Geliştirme projesi; lisans yarıya iner |

| Seviye | Excel ile gelir / maliyet | Basit programla | Kendi programımızla |
|---|---|---|---|
| Asistan | 1,23× | 1,87× | 2,49× |
| Uzman | 1,11× | 1,68× | 2,24× |
| Kıdemli | 1,15× | 1,73× | 2,31× |
| Takım lideri | 1,03× | 1,55× | 2,07× |
| Usta | 1,05× | 1,57× | 2,10× |

Kıdemliler oranca daha az kazandırır ama daha az hata yapar (hata telafisi ücretin %25'i), takımı ve yeni gelenleri taşır.

### 4.6 Ofisler: metrekare, kişi sınırı, kira
Kira gerçek metrekare fiyatıyla hesaplanır ve üst katlarda hızla büyür. Kişi sınırı metrekareden gelir (kişi başı ~10–12 m²).

| Kat | Ofis | Alan | Kişi sınırı | Aylık kira | Taşınma (3 ay depozito + tadilat) | Taşınma şartı |
|---|---|---|---|---|---|---|
| 1 | Garaj | — | yalnız kurucu | 3.000 TL (elektrik, internet) | — | — |
| 2 | Küçük ofis | 60 m² | 5 | 40.000 TL | 150.000 TL | 8 müşteri, 250.000 TL kasa, gecikmesiz ay |
| 3 | Modern ofis (plaza katı) | 250 m² | 20 | 300.000 TL | 1.500.000 TL | 1.200 sb, 4 milyon TL, 50 itibar |
| 4 | Yönetim katı (Levent) | 700 m² | 60 | 1.680.000 TL | 8 milyon TL | 5.000 sb, 25 milyon TL, 70 itibar |
| 5 | Genel merkez | 2.500 m² | 200 | 6.000.000 TL | 30 milyon TL | 15.000 sb, 120 milyon TL, 85 itibar |

Kira her yıl enflasyonla artar (bölüm 4.10).

**Kasa şartı oyunun saatidir.** İş şartı (sb) bir katı doldurunca birkaç oyun yılında tutar; asıl bekleten kasadır. Şartlar, bir katın tam dolu kârının şu kadar ayına denk gelir:

| Taşınma | Kasa şartı | Bulunulan katın tam dolu net kârı | Kaç aylık kâr |
|---|---|---|---|
| 1 → 2 | 250.000 TL | ~26.500 TL | ~9 ay |
| 2 → 3 | 4 milyon TL | ~117.000 TL | ~34 ay |
| 3 → 4 | 25 milyon TL | ~524.000 TL | ~48 ay |
| 4 → 5 | 120 milyon TL | ~891.000 TL | ~135 ay |

Kat dolana kadar kâr daha düşük olduğu için gerçek süre biraz daha uzundur (bölüm 2.1'deki oyun ayları). Takvimi ayarlamanın yolu bu tablodur: ay süresi değil, kasa şartları ve müşteri kazanma hızı oynatılır. Bütün tutarlar asgari ücrete endekslidir; her Ocak asgari ücretle aynı oranda artar.

### 4.7 Masa yerine kişiye bağlı ekipman, parça parça
- **Masa satın alma kalkar.** Ofisin kişi sınırı metrekareden gelir; temel masa ve sandalye ofisle gelir (taşınma bedelinin içinde).
- **İşe alımda tek zorunlu parça bilgisayardır.** Oyuncu kasasına göre seçer:

| Bilgisayar | Fiyat | Etki |
|---|---|---|
| Yok (henüz alınmadı) | — | Çalışan evrak ve telefon işine bakar: kapasitenin %30'u |
| İkinci el dizüstü | 15.000 TL | Tam kapasite; her ay %4 arıza ihtimali (o hafta kapasite yarıya iner, tamir 3.000 TL) |
| Yeni dizüstü | 30.000 TL | Tam kapasite, arıza yok |

  Böylece kasa darken de işe alım yapılır; bilgisayar sonradan alınır ya da ikinci el sonradan yeniyle değiştirilir. Bazı adaylar kendi bilgisayarıyla gelir (Sıradan özellik: "Kendi bilgisayarı var").
- **Diğer ekipman parça parça alınır.** Her parça kişiye bağlıdır, herhangi bir sırayla ve herhangi bir anda alınır:

| Parça | Fiyat | Etki | Uzmanda kendini ödeme |
|---|---|---|---|
| Klavye ve mouse seti | 3.500 TL | Kapasite +%1 | ~4 ay |
| İkinci monitör | 15.000 TL | Kapasite +%4 | ~4 ay |
| Gürültü önleyici kulaklık | 9.000 TL | Kapasite +%2, hata payı −1 | ~5 ay |
| Ergonomik koltuk | 18.000 TL | Kapasite +%3 | ~7 ay |
| Ayakta çalışma masası | 25.000 TL | Moral +2 | Doğrudan dönüş yok |

- **Tam set bonusu:** Yeni dizüstü ve beş parçanın hepsi olan çalışana ek **+%3 kapasite ve +3 moral**. Kartın ekipman çerçevesi altın olur. Tam setli bir çalışan toplamda ~+%13 kapasite, −1 hata payı ve +5 moralle çalışır. Bir parça yıpranınca bonus, o parça yenilenene kadar durur.
- **Başarım:** "Tam donanım" serisi (bölüm 9).
- **Kartta ekipman yuvaları:** Çalışan kartında bilgisayar ve beş parça için yuva vardır. Boş yuvaya dokununca o parçanın fiyatı ve kendini ödeme süresi görünür. Kasaya göre en hızlı geri dönen parça "Önerilen" rozetiyle işaretlenir.
- **Eksikleri tamamla (isteğe bağlı):** Bir kişinin ya da bütün ekibin eksik parçalarını tek dokunuşla alır, %10 indirimle. Zorunlu değildir; oyuncu isterse hep tek tek alır.
- **Talimat:** "Kasa X TL'nin üstündeyse eksik ekipmanı en hızlı geri dönenden başlayarak al" (bölüm 2.3).
- **Yıpranma:** Her parça 3 oyun yılında yıpranır ve tek tek yenilenir; parçalar aynı anda eskimez, yenileme gideri yıla yayılır.
- **Paylaşımlı masa** gerçek hayattaki "hot desk"e dönüşür: 3. kattan itibaren ofis kapasitesinin %20 üstüne kadar kişi alınabilir ama herkes −%5 kapasiteyle çalışır.

### 4.8 Bina satın alma (4. ve 5. kat)
- 4. ya da 5. kattaki ofis binası (katı) satın alınabilir. Tahmini fiyat ~150.000 TL/m²: Yönetim katı ~105 milyon TL, Genel merkez ~375 milyon TL.
- **Ödeme:** %30 peşinat ve 60 ay yatırım kredisi (bölüm 4.15). Taksit sabittir, enflasyonla artmaz. Kredi bitince kira tamamen kalkar.
- **Hesap (Yönetim katı, 105 milyon TL, %2,8 faiz):** Aylık taksit ~2,54 milyon TL; aynı katın kirası 1,68 milyon TL. İlk yıl taksit cironun %29'u, kira %19'u: bina önce **daha pahalıdır**. Ciro enflasyonla büyüdükçe taksitin payı erir:

| Oyun yılı | Taksit / ciro (enflasyon %20) | (%27) | (%35) | Kira / ciro |
|---|---|---|---|---|
| 1 | %29 | %29 | %29 | %19 |
| 2 | %24 | %22 | %21 | %19 |
| 3 | %20 | %18 | %16 | %19 |
| 4 | %17 | %14 | %12 | %19 |
| 5 | %14 | %11 | %9 | %19 |
| 6+ | — (bina bizim) | — | — | %19 |

  4. kata genelde oyunun ~10. yılında varılır; o yıllarda enflasyon %10–15 bandındadır (bölüm 4.10). Faiz kuralıyla faiz aylık ~%1,3, taksit ~1,77 milyon TL olur: ilk yıl cironun %20'si (kira %19), 5. yılda %13. Sonuç aynıdır.

  Toplamda bina, kiranın ancak 5.–6. oyun yılında önüne geçer. Bir oyun yılı 12 gerçek saattir; yani bina yaklaşık 3 gerçek gün boyunca yük, sonra kalıcı kazançtır. "Erken bedava" olmaz, çünkü faiz enflasyonun üstündedir.
- **Faiz kuralı:** Yatırım kredisinin faizi imza anındaki faiz döneminden gelir: yıllık enflasyon + reel faiz. Böylece faiz hiçbir dönemde enflasyonun çok altında kalmaz.
- **Sabit ya da değişken:** Oyuncu seçer. Değişken faiz ilk yıl 0,4 puan ucuzdur ama her Merkez Bankası kararıyla değişir.
- Bina şirket değerine eklenir ve değeri her yıl enflasyonla artar.
- 4. kattaki ince marjı (aşağıda) uzun vadede toparlayan büyük hamle budur; kısa vadede marjı daha da sıkıştırır.

### 4.9 Katlara göre hedef tablo
Tam dolu bir ofisin aylık tablosu, teşviksiz. Ekip karışımı örnektir; kapasitenin tamamen kullanıldığı varsayılır. "Diğer" Excel ve program lisanslarını, kurucuyu ve Köksal Bey'i içerir.

| Kat | Ekip | Kapasite | Aylık gelir | Maaş + SGK | Kira | Diğer (lisans, kurucu, Köksal Bey) | Vergi öncesi marj | Vergi sonrası |
|---|---|---|---|---|---|---|---|---|
| 1 | Kurucu | 120 sb | 60.000 TL | — | 3.000 | 30.500 | %44 | %44 (vergi yok) |
| 2 | 5 kişi | 1.230 sb | 615.000 TL | 353.883 | 40.000 | 70.000 | %25 | %19 |
| 3 | 20 kişi | 5.520 sb | 2,76 milyon TL | 1,62 mn | 300.000 | 180.000 | %24 | %19 |
| 4 | 60 kişi | 17.820 sb | 8,91 milyon TL | 5,30 mn | 1,68 mn | 754.375 | %13 | %10 |
| 4 + bina, kredinin 1. yılı | 60 kişi | 17.820 sb | 8,91 milyon TL | 5,30 mn | 2,54 mn taksit | 754.375 | %4 | %3 |
| 4 + bina, kredi bitince | 60 kişi | 17.820 sb | 8,91 milyon TL | 5,30 mn | — | 754.375 | %32 | %25 |
| 5 | 200 kişi | 79.200 sb | 39,6 milyon TL | 17,65 mn | 6 mn | 1,15 mn | %37 | %29 |

**Oyunun hikâyesi bu tabloda:** Garaj kârlı ama küçük. Ekip kurmak marjı düşürür ama toplam kâr büyür. 4. kat pahalı ve sıkışıktır; bina, Köksal Bey ve iyi müşteri karışımı rahatlatır. Genel merkezde kendi programımız büyük farkı yaratır. Bu değerler başlangıçtır, uygulamada botlarla ayarlanır.

### 4.10 Enflasyon ve yıllık zamlar
- **Ocak:** Asgari ücret artar, bütün maaşlar onunla birlikte artar.
- **Enflasyon yolu:** Oyun 20 yılı aşkın sürdüğü için enflasyon sabit kalmaz, gerçek bir dezenflasyon programı gibi iner: ilk 3 yıl %25–35, sonra her yıl birkaç puan düşer ve ~7. yıldan itibaren %8–15 bandında dalgalanır. Tohuma göre ara sıra şok yılı gelir (+10 puan). 20 yılda fiyatlar ~13 katına çıkar; tutarlar büyür ama okunur kalır.
- **Temmuz:** Yüksek enflasyonlu yıllarda ara zam gelebilir (olay kartı).
- **Kira:** Her yıl artar; sözleşme yenilemesinde pazarlık edilebilir.
- **Ekipman, dekor, set fiyatları:** Her çeyrek %5 artar.
- **Müşteri ücretleri:** Ocak zam pazarlığı ve yıllık sözleşme yenilemesiyle yetişir. Pazarlığı iyi yapan enflasyonun önünde kalır, yapmayan geride düşer.
- Kasada bekleyen para her yıl daha az şey alır. Oyuncu parayı yatırıma çevirmek ister.

### 4.11 Vergiler ve yasal giderler
- **Kurumlar vergisi:** 2. katta şirket kurulmuş sayılır. Kârlı ayların %22'si vergiye gider. Garajda vergi yok.
- **SGK işveren payı:** Maaş tablosunda zaten var (%21,75; 2 puanlık indirimle %19,75).
- **Kıdem tazminatı:** İşten çıkarmada çalışma yılı başına bir brüt maaş (bugünkü tazminat kuralının gerçek hâli).
- **Yıllık izin:** Her çalışanın yılda 14 gün izni var; izin planı bugünkü gibi kapasiteyi düşürür.

### 4.12 SGK ve devlet teşvikleri
Bordro firması teşvikleri en iyi bilen şirkettir; kendi şirketinde de kullanır. Gerçek teşvikler oyuna sade ve **ulaşılabilir hedefler** olarak girer.

**Katlara göre açılış:** Teşvikler ilk günden yığılmaz. Her taşınmada bir iki yeni teşvik açılır ve taşınma töreninde tek bir kartla tanıtılır:

| Kat | Açılan teşvikler |
|---|---|
| 1 Garaj | Yok (şahıs işletmesi) |
| 2 Küçük ofis | 2 puanlık prim indirimi, kadın istihdamı, genç istihdamı |
| 3 Modern ofis | Engelli kotası, İŞKUR stajyeri, asgari ücret desteği, ilave istihdam, KOSGEB |
| 4 Yönetim katı | Teknopark, hizmet ihracatı |
| 5 Genel merkez | Ar-Ge merkezi, bölgesel şube teşviki |

Finans ekranında bir **Teşvikler** paneli durur. Her teşvikte bir ilerleme çubuğu ("Kadın istihdamı: 2/3") ve eksik şartı tek satırla söyleyen bir not bulunur. Hedeflerin çoğu normal oynayarak birkaç ayda tutar. Aday havuzu bu hedeflere uygun adayları her ay mutlaka getirir: en az bir kadın, bir genç aday; 3. kattan itibaren İŞKUR listesinden bir engelli aday.

#### Ana teşvik: 2 puanlık prim indirimi
Gerçekte hizmet sektöründeki işveren 2 puan prim indirimi alır (imalatta 5 puan). Şartlar:
- aylık prim ve hizmet belgesinin süresinde verilmesi
- primlerin süresinde ödenmesi
- kayıt dışı ya da sahte sigortalı olmaması
- SGK'ya vadesi geçmiş borç bulunmaması

Oyunda 2. kattan itibaren her ay ayrı ayrı kontrol edilir:

| Şart | Oyunda nasıl tutar | Kaçırınca |
|---|---|---|
| **Kendi bordromuz zamanında** | Şirketin kendi çalışanlarının bordrosu da küçük bir iştir (çalışan başı 1 sb), ayın 4. haftası bitmeden işlenir. "Ayakkabıcının çocuğu yalınayak" olmasın. | O ay indirim yok |
| **Prim zamanında ödendi** | Ay sonunda kasa SGK primini karşılar; esnek hesaptan ödemek sayılır. | O ay indirim yok, %2 gecikme zammı |
| **Vadesi geçmiş SGK borcu yok** | Küçük borç (asgari ücretin onda biri kadar) tolere edilir. | Borç kapanana kadar indirim yok |
| **Kayıt dışı çalışan yok** | Olay kartı ayartır: "Deneme süresinde sigortasız başlasın, ucuza gelir." Kabul edilirse her ay SGK denetimi riski. | Yakalanırsa 12 ay bütün teşvikler durur, geçmiş indirimler geri ödenir, itibar −10 |

- Başvuru tek dokunuş, seri yok. Mali müşavir Nermin Hanım varsa başvuruyu kendisi yapar (bölüm 6.3). Bir ay kaçırmak yalnızca o ayı yakar (kayıt dışı hariç).
- Değeri: 3. katta ayda ~27.000 TL, 4. katta ~87.000 TL, 5. katta ~290.000 TL.
- Bütün diğer teşviklerin ön şartı da budur: kayıt dışı ve borçlu şirket teşvik alamaz.

#### Hedefli teşvikler

| Teşvik | Oyundaki hedef | Ödül | Gerçekte |
|---|---|---|---|
| **Kadın istihdamı** | Ekibin en az %40'ı kadın (en az 2 kişi) | Kadın çalışanların işveren primi 2 puan daha düşük | İlave istihdam teşviklerinde kadınlar için destek daha uzun |
| **Genç istihdamı** | 18–29 yaş arası en az 3 çalışan | Her genç çalışan için 12 ay asgari ücret üzerinden işveren primi devletten | Gençler için ilave istihdam desteği |
| **İlave istihdam** | Son 12 ayın ortalama çalışan sayısının üstüne işe alım | Her ilave kişi için 12 ay işveren primi devletten (kadın ve gençte 18 ay) | İlave istihdam teşvikleri |
| **Asgari ücret desteği** | Asgari ücretle çalışan her kişi (Asistanlar) | Kişi başı aylık ~1.000 TL (tutar her yıl açıklanır) | Asgari ücret desteği |
| **Engelli istihdamı** | 50 ve üstü çalışanda %3 kota (50 kişide 2 kişi). 50'nin altında gönüllü. | Engelli çalışanın işveren primi tamamen devletten. Kota tutmazsa her eksik kişi için aylık ~37.750 TL idari para cezası | 4857 sayılı Kanun 30. madde |
| **İŞKUR İşbaşı Eğitim Programı** | Yılda bir stajyer al (bugünkü stajyer) | Stajyerin parasını İŞKUR öder. Program sonunda işe alınırsa 12 ay işveren primi desteği | İŞKUR İşbaşı Eğitim Programı |
| **Teknopark** | Yazılım ekibi (en az 3 kişi) bir teknoparktaki ofise taşınır. Şehir seçilir: İstanbul (İTÜ Arı Teknokent), Ankara (ODTÜ Teknokent, Bilkent Cyberpark), İzmir Teknopark, Kocaeli GOSB Teknopark, Konya, Trabzon… | Yazılımcıların gelir vergisi stopajı alınmaz, işveren priminin yarısı devletten. Kendi bordro programını müşterilere satarsan o gelir kurumlar vergisinden muaf. | 4691 sayılı Kanun; istisnalar 2028 sonuna kadar |
| **Ar-Ge merkezi** | Yazılım ekibi 15 kişiye ulaşır | Program ve modül projeleri %30 daha ucuz, teknopark avantajları teknopark dışında da geçerli | 5746 sayılı Kanun (Ar-Ge merkezi) |
| **Bölgesel teşvik** | 6. bölge şehirlerinde şube: Şanlıurfa, Diyarbakır, Van, Mardin, Batman, Ağrı… | Şube çalışanlarının işveren primi 5 yıl devletten, şube kirası daha düşük | Yatırım teşvik sisteminde 6. bölge destekleri |
| **Hizmet ihracatı** | Yurt dışından müşteri (Çok dilli özellikli çalışan açar) | Yurt dışı müşteri kazancının yarısı kurumlar vergisinden düşülür | Yurt dışına verilen bazı hizmetlerde %50 kazanç indirimi |
| **KOSGEB desteği** | Bölüm 4.15 | Faizsiz kredi | KOSGEB destekleri |

**Teşvik avcısı:** Bu nadir özellikteki çalışan teşvik panelindeki hedeflere giden yolu gösterir ve müşterilerine de teşvik bulur. Müşterilerin de bir teşvik listesi olur; bordro firması onların teşviklerini tutturdukça müşteri memnuniyeti ve ücret artar.

**Başarımlar:** "Teşvik ustası" (aynı anda 3 · 6 teşvik), "Eşit ekip" (kadın oranı %50), "Kota tamam" (engelli kotası ilk kez tuttu).

### 4.13 Nakit harcama yerleri
**Ekip:**
- **Yan haklar (aylık, kişi başı):** Yemek kartı ~6.000 TL, özel sağlık sigortası ~4.000 TL, servis. Moral verir, istifa riskini düşürür.
- **Sertifika programları:** SGK mevzuatı, bordro uzmanlığı, KVKK. Kişi başı 20.000–60.000 TL.
- **Parça parça ekipman ve yenileme** (bölüm 4.7).

**Büyüme:**
- **Pazarlama bütçesi (aylık, ayarlı):** Dijital reklam, LinkedIn, sektör dergisi. Daha çok ve daha büyük fırsat getirir.
- **İtibar yatırımları:** Basın bülteni, sektör ödülü başvurusu, sosyal sorumluluk.
- **Belgeler:** KVKK uyum denetimi, ISO 27001. Kurumsal ve dev müşteriler bu belgeleri şart koşar.
- **Fırsat kartları (6 ayda bir, yalnızca o ay):** "Rakip ofis kapanıyor: hazır müşterilerini devral."

**Büyük yatırımlar:**
- Kredi faizleri (bölüm 4.15)
- Bina satın alma (4.–5. kat)
- Şube ağı ve rakip satın alma (bölüm 3)
- Ofis tasarımı ve dekor (bölüm 5)

### 4.14 Fiyat dengesi kuralı: geri dönüş süresi

| Harcama türü | Kendini ödeme süresi (oyun ayı) |
|---|---|
| Ekipman, yan hak | 3–6 ay |
| Eğitim, pazarlama | 6–12 ay |
| Program, belge, itibar yatırımı | 12–24 ay |
| Taşınma | 18–30 ay |
| Bina, şube, rakip satın alma | 48–72 ay |
| Dekor | Doğrudan dönüş yok: moral ve itibar |

Pahalı olan daha uzun vadede, daha büyük kazandırır. Her fiyat bu tabloya göre konur ve `economy.report.ts` ile ölçülür.


### 4.15 Kredi ve borç
Bordro şirketi büyümek için borçlanır. Kredi büyük adımları öne çeker, faiziyle de en büyük nakit harcama yerlerinden biri olur.

**Kredi türleri:**

| Kredi | Açıldığı kat | Limit | Vade | Aylık faiz (başlangıç) | Ne için |
|---|---|---|---|---|---|
| Esnek hesap (KMH) | 1 | 1 aylık gelir | Vadesiz | %4,5 | Kasa eksiye düşünce kendiliğinden devreye girer |
| KOBİ kredisi | 2 | Son 6 ayın ortalama gelirinin 3 katı | 12 / 24 / 36 ay | %3,5 | İşe alım dalgası, ekipman, taşınma |
| Yatırım kredisi | 3 | Yatırımın %70'i | 60 ay | %2,8 (dönem enflasyonu + reel faiz; sabit ya da değişken) | Bina, şube, rakip satın alma |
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
- "Esnek hesabı kullan": açık ya da kapalı. Kapalıysa ofis eksiye düşmemek için mesaiyi ve yeni imzaları keser.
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
- **Masada Köksal Bey:** 4. katta pazarlık destesine "Köksal Bey masada" kartı girer. 40 Kaşe ile kart bir pazarlıkta ikinci kez oynanır; Ocak zam görüşmesinde zam tavanı +5 puan.
- **Makam odası ve takım elbise:** Patron paketinde.

### 6.3 Kadronun yüzleri: Nermin Hanım, Cem, Elif, Derya Hanım
Tekir Abi ve Köksal Bey'in yanına, her biri bir sisteme bağlanan dört karakter gelir. Katla birlikte açılırlar; taşınma töreninde tanıtılırlar. Nermin Hanım dışarıdan hizmet verir, diğerleri kadroda bir kişilik yer tutar. Maaşlar asgari ücretin katıdır ve her Ocak onunla artar.

| Karakter | Kat | Bedel | Bağlandığı sistem |
|---|---|---|---|
| Mali müşavir Nermin Hanım | 2 | Aylık ücret: 15.000 TL (2. kat) · 30.000 (3.) · 60.000 (4.) · 120.000 (5.) | Teşvikler, vergi |
| Bilgi işlemci Cem | 3 | 2,0× asgari brüt (Uzman maaşı) | Ekipman, program, olay kartları |
| Ön büro Elif | 3 | 1,2× asgari brüt | Fırsatlar, pazarlık, itibar |
| İK müdürü Derya Hanım | 4 | 3,6× asgari brüt (Takım lideri maaşı) | Çalışan kartları, takımlar |

**Mali müşavir Nermin Hanım (2. kat)**
- **Teşvik takibi:** Şartı tutan teşvike başvuruyu kendisi yapar. Bir şart tutmayacaksa bir hafta önceden uyarır: "Bu ay SGK primi kasaya yetmeyecek", "Kendi bordromuz daha işlenmedi".
- **Vergi:** Gider belgelerini eksiksiz toplar; kurumlar vergisi fiilen %22 yerine %20 olur.
- **Olay kartları:** "Vergi incelemesi" ve "geç beyanname" kartlarında ceza yarıya iner.
- **Yıl sonu kapanışı (20 Kaşe, yılda bir):** O yılın kurumlar vergisinden %10 daha düşer.
- Kendini teşviklerle öder: 2. katta ücreti ancak karşılar, 3. kattan itibaren kâra geçer. Onsuz oyuncu teşvikleri kendisi takip eder.

**Bilgi işlemci Cem (3. kat)**
- **Ekipman:** İkinci el bilgisayarların arıza ihtimali %4'ten %1'e iner, tamir bedavadır. Bütün ekipman 3 yerine 4 oyun yılında yıpranır.
- **Program:** Basit Bordro Programı'na ve kendi programın modüllerine geçiş bir haftada ve kapasite kaybı olmadan biter.
- **Olay kartları:** "Sunucu çöktü", "internet kesildi", "fidye yazılımı" kartlarında kayıp yarıya iner; "fidye yazılımı" yedek sayesinde tamamen önlenebilir.
- **4. kattan itibaren:** KVKK uyum belgesini hazırlar; bazı kurumsal ihaleler bu belgeyi şart koşar (v1.1).
- **Gece bakımı (15 Kaşe, ayda bir):** O ay bütün ekipte kapasite +%3.

**Ön büro Elif (3. kat)**
- **Fırsatlar:** Gelen fırsatlar bir ay yerine 6 hafta açık kalır.
- **İlk izlenim:** Pazarlık masasında müşterinin sabrı +1 tur. Müşteri ziyareti olan aylarda itibar +1.
- **Telefon notları:** Dönüş özetine "Siz yokken arayanlar" satırı ekler: yokken düşen fırsatlar ve sıkılan müşteriler.
- **Fuar standı (v1.1):** Fuarda +%20 kartvizit.
- **Hatırlatma araması (10 Kaşe):** Süresi geçmiş bir fırsatı geri getirir.

**İK müdürü Derya Hanım (4. kat)**
- **Aday havuzu:** Aylık havuza +1 aday. Her ay havuzdaki bir adayın gizli özelliğini ücretsiz gösterir (referans kontrolü).
- **Erken uyarı:** İstifa etmek üzere olan ya da rakipten teklif almak üzere olan çalışanı bir ay önceden haber verir. Oyuncu "elde tutma görüşmesi" yapar: moral +10 ya da küçük bir zamla risk kalkar.
- **Takımlar:** 4. katta takım kurmayı önerir (uzmanlık ve özellik uyumuna göre); bir dokunuşla uygulanır.
- **İşten çıkarma:** Çıkarmada kalan ekibin moral kaybı yarıya iner.
- **Kariyer fuarı (30 Kaşe, ayda bir):** Havuza 3 ek aday gelir, şans garantisi sayacı 3 ilerler. Kaşe ile 3 yenilemeyle aynı değerdedir, ama havuzu silmez, üstüne ekler.

### 6.4 Çalışanlar: nitelik, özellik ve nadirlik
Her çalışan biriktirilecek, peşine düşülecek bir kart gibidir. İyi bir çalışan ofisin kaderini değiştirir. Efsanevi bir aday için oyuncu ilanı defalarca yeniden yayınlar ya da Kaşe ile kendi yıldızını yaratır.

**Katlara göre açılış:** Çalışan kartı da ofisle birlikte derinleşir. Küçük ekranda ilk günden 6 nitelik ve 40 özellik gösterilmez:

| Kat | Kartta görünen | Havuzdaki nadirlikler |
|---|---|---|
| 2 Küçük ofis | 3 nitelik (Hız, Doğruluk, Dayanıklılık), 1 özellik | Sıradan, Nadir |
| 3 Modern ofis | 6 nitelik, uzmanlık, gizli özellik | + Epik |
| 4 Yönetim katı | Takımlar, liderlik etkisi | + Efsanevi |

- Kartın ön yüzünde yalnızca nadirlik çerçevesi, seviye, uzmanlık simgesi ve en fazla 3 özellik simgesi durur. Ayrıntılar karta dokununca açılır.
- Yeni bir özellik ilk kez göründüğünde kısa bir ipucu çıkar; özellik ansiklopedisi Profil ekranında birikir.

**Nitelikler (1–20):**

| Nitelik | Ne yapar |
|---|---|
| Hız | Kapasite (sb/ay) |
| Doğruluk | Hata payı |
| Dayanıklılık | Mesai ve yoğun aylarda moral ve kapasite kaybı |
| İletişim | Atandığı müşterinin memnuniyeti, pazarlıkta ek kart |
| Mevzuat | Karmaşık sektörlerde ve mevzuat olaylarında hata payı |
| Liderlik | Takım lideri olunca takımına kapasite ve moral |

- Seviye (Asistan → Usta) nitelik tavanını yükseltir. Eğitim ve sertifikalar nitelik puanı verir.
- Her çalışanın bir ana uzmanlığı vardır (Yeme-içme, Perakende, Hizmet ve sağlık, Sanayi ve lojistik, Kurumsal). Efsanevilerin iki uzmanlığı olur.

**Nadirlik:**

| Nadirlik | Renk | Nitelik toplamı | Özellik | Maaş beklentisi | Aylık havuzda şans |
|---|---|---|---|---|---|
| Sıradan | Gri | ~40 | 1 (bazen 1 olumsuz) | Seviye maaşı | %75 |
| Nadir | Mavi | ~50 | 2 | +%10 | %20 |
| Epik | Mor | ~60 | 2 + 1 nadir özellik | +%25 | %4,5 |
| Efsanevi | Altın | ~72 | 3 + 1 efsanevi özellik | +%50 | %0,5 |

İtibar ve ofis katı nadir adayların şansını artırır. Büyük şirkete iyi insan gelir. Yüksek maaş beklentisi, güçlü kadronun TL'yi de yemesini sağlar.

**Özellik havuzu (~40 özellik, örnekler):**

| Nadirlik | Özellikler |
|---|---|
| Sıradan, olumlu | Titiz, Sakin, Neşeli, Hırslı, Hızlı ama dalgın (bugünküler) · Erkenci (1. hafta +%10 kapasite) · Gece kuşu (mesaide moral kaybı yok) · Excel sihirbazı (programsız +%10) · Sabırlı (zor müşteride memnuniyet kaybı yarıya iner) · Takım oyuncusu (takımına +1 moral) · Çay tiryakisi (Tekir Abi'nin çayından 2× moral) · Kendi bilgisayarı var (işe alımda bilgisayar gerekmez) |
| Sıradan, olumsuz | Dağınık (hata +1) · Pazartesi sendromu (1. hafta −%10) · Dedikoducu (düşük morali yayar) · Gözü dışarıda (rakip teklifine açık) · Sık izin |
| Nadir | Mevzuat kurdu (SGK değişikliği olaylarında hata yok) · Teşvik avcısı (müşterilerine teşvik bulur: memnuniyet +3, ücret +%5) · Vardiya ustası (hastane, otel, fabrikada +%15) · Müfettiş gözü (takımın hata payı −1) · Mentor ruhlu (Usta olmadan mentorluk) · Çok dilli (yabancı firmalar açılır) |
| Epik | Kriz yöneticisi (olay kartlarında kapasite kaybı yok) · Müşteri fısıldayan (atandığı müşteri 5'e düşmeden ayrılmaz) · Otomasyon dehası (yazılım çarpanı +0,3) · Pazarlıkçı (pazarlık destesine 2 güçlü kart) · Bordro makinesi (kapasite +%20, moral kaybı 2×) |
| Efsanevi | Eski SGK Müfettişi (bütün ekipte hata payı −2, denetimde ödül) · Sıfır Hata (hiç hata yapmaz) · Yıldız Satışçı (her ay ek fırsat, pazarlıkta 3 kart) · Bordro Efsanesi (kapasite 2×, maaş 2×) · Yaşayan Mevzuat (yeni mevzuat olayları fırsata döner) |

**Gizli özellik:** Her çalışanın bir özelliği ilk 3 ay "?" olarak görünür ve çalıştıkça ortaya çıkar. Sürpriz bazen sevindirir, bazen üzer. **Referans kontrolü** (5 Kaşe) gizli özelliği işe almadan önce gösterir.

**Aday bulma yolları:** Her yolun ayrı bir rolü var. Kural: **kontrol pahalıdır, şans ucuzdur.** Ne istediğini seçen her zaman daha çok öder, ama hiçbir şans yolu oluşturmaktan daha ucuza aynı sonucu garanti etmez.

1. **Aylık havuz:** Ücretsiz, bugünkü gibi her ay 3–4 aday.
2. **İlanı yeniden yayınla (ödüllü reklam, günde 5):** Havuz baştan çekilir. Bedava ama yavaş; efsanevi aday kovalamanın sabırlı yolu.
3. **Kaşe ile yenile (10 Kaşe):** Reklam hakkı bitince havuzu yenilemek için.
4. **Şans garantisi:** Reklamla ve Kaşe ile yapılan bütün yenilemeler aynı sayacı ilerletir. Her 10 yenilemede en az bir Nadir, her 40'ta en az bir Epik, her 150'de bir Efsanevi aday gelir. Sayaç ekranda görünür ("Efsanevi adaya 37 yenileme kaldı"). Yalnızca reklamla efsanevi bir aday yaklaşık bir ayda gelir.
5. **Yetenek avcısı (60 Kaşe):** Uzmanlığı oyuncunun seçtiği tek bir aday getirir. En az Nadir garanti, %10 Epik, %1 Efsanevi şansı. Özellikleri ve nitelikleri rastgeledir. "Bu ay kurumsal uzmanı lazım" diyen oyuncu içindir.
6. **Çalışan oluştur:** Kurucu yaratma ekranı gibi:
   - Görünüş, isim ve uzmanlık seçilir.
   - Nitelik puanları istenen yere dağıtılır.
   - Özellikler havuzdan seçilir.
   - Oluşturulan çalışan **sadıktır**: rakip teklifleri ona işlemez, gizli özelliği yoktur.
   - Fiyat: Nadir 150, Epik 400, Efsanevi 1.000 Kaşe.
   - Aynı anda en fazla 2 oluşturulmuş Efsanevi çalışabilir. Maaşı TL olarak ödenir.
7. **Rakipten transfer:** Rakip firmaların yıldız çalışanları görünür. TL bonus ve maaş teklifiyle, pazarlık masasında (bölüm 7.2) ikna edilir. Kaşe gerekmez, TL harcatır.

**Bir nadirliğe ulaşmanın bedeli (beklenen):**

| Yol | Nadir | Epik | Efsanevi | Ne seçilir |
|---|---|---|---|---|
| Reklamla yenileme | ~10 reklam | ~40 reklam (8 gün) | ~150 reklam (30 gün) | Hiçbir şey |
| Kaşe ile yenileme | ~100 Kaşe | ≤400 Kaşe | ≤1.500 Kaşe | Hiçbir şey |
| Yetenek avcısı | 60 Kaşe | ~600 Kaşe | ~6.000 Kaşe | Uzmanlık |
| Çalışan oluştur | 150 Kaşe | 400 Kaşe | 1.000 Kaşe | Her şey + sadakat |

Yetenek avcısı Nadir için en ucuz yoldur ama Epik ve Efsanevi için kötü bir kumardır. Belirli bir Epik ya da Efsanevi isteyen oluşturur. Para vermeden isteyen reklamla sabırla yeniler.

**Kaybetme riski:**
- Nadir ve üstü çalışanlara rakipler teklif yapar (olay kartı). Oyuncu TL zam ya da terfiyle karşı teklif verir, ya da kaybeder.
- Morali uzun süre düşük kalan çalışan istifa eder.
- Yıldızı tutmak da bir harcama yeridir.

### 6.5 Diğerleri
- **Kurucu:** Yeni saç, kıyafet ve aksesuarlar (10–60 Kaşe; bkz. 6.6).
- **İkinci stajyer:** O yıl için 30 Kaşe.
- **Yazılım projesi:** Kalan her hafta için 5 Kaşe ile kısaltılır.

### 6.6 Karakter oluşturucu
Kurulumda, Profil'de ve Ekip'te aynı oluşturucu kullanılır. Görünüm yalnızca süstür; paraya ve kurallara dokunmaz.

**Ekran (telefon):**
- Üstte yapışkan önizleme. 2. ofisin 2× çiziminden gelir; karakter nefes alır ve göz kırpar.
- Önizlemenin yanında Rastgele, Geri al (son 20 değişiklik) ve Kadın/Erkek seçimi durur. Rastgele seçili cinsiyeti korur.
- Dört sekme var: Yüz · Saç · Kıyafet · Aksesuar.
- Seçenekler yazı yerine resimli karolardır. Her karo karakteri o seçenekle gösterir.
- Kurulum dört adımdır: hoş geldin, şirket adı, karakter, kurucu geçmişi.
- Kurucu geçmişi açılır liste yerine kartlarla seçilir. Her kartta bir simge, kısa bir hikâye ve etkisi yazar.
- İlk ekranda **Hızlı başla** var: rastgele karakter ve isimle doğrudan oyuna girer.

**Parçalar (Look v2):**

| Parça | Seçenekler |
|---|---|
| Cinsiyet ve gövde | Kadın: dar ve eğik omuz, bel, hafif kalça. Erkek: geniş, köşeli omuz. Kollar her gövdenin kendi omzundan çıkar. |
| Ten | 6 ton |
| Saç rengi | 8 renk (kır ve beyaz dahil) |
| Saç şekli | Kadın: Omuz hizası, Yana taralı, Kıvırcık, Uzun, Topuz, At kuyruğu. Erkek: Klasik, Yana taralı, Kısa, Kıvırcık, Kel. |
| Kaş | Doğal, kalın, ince |
| Sakal (yalnızca erkek) | Yok, bıyık, keçi sakalı, kirli sakal, tam sakal |
| Başörtüsü (yalnızca kadın) | Yok ya da 6 renk. Saçı örter. |
| Kıyafet | Kadın: bluz, gömlek, kazak, ceket, tayyör. Erkek: gömlek ve kravat, gömlek, kazak, ceket, takım elbise. |
| Kıyafet rengi ve deseni | 9 renk ve 7 desen (düz dahil), ayrı ayrı seçilir |
| Gözlük | Yok, ince, kalın, altın çerçeve, güneş gözlüğü |
| Aksesuar | Kulaklık, kulakta kalem, yaka kartı, altın rozet; inci kolye yalnızca kadında |

**Kilitli parçalar:**
- Takım elbise ve tayyör 4. katta (Yönetim katı) açılır.
- Altın çerçeve 10 Kaşe, altın rozet 15 Kaşe tutar.
- Kaşe cüzdanı gelene kadar bu parçalar yalnızca denenebilir. Önizlemede görünürler ama kaydedilemezler:
  - kaydet düğmesi kapanır
  - "Kilitli parçaları çıkar" düğmesi çıkar
- Kaşe vitrini gelince liste genişler (bkz. 8.2).

**Çalışanlar:**
- Yeni çalışanın görünümü yine adından türetilir. Eski çalışanlar yüzlerini korur; yeni parçalar üstüne eklenir.
- Ekip'te çalışan kartında **Görünümü değiştir** düğmesi aynı oluşturucuyu açar.
- Kaydedilen görünüm kayıtta çalışanla birlikte saklanır. Ofiste ve Ekip'te bu görünüm kullanılır.
- "İlk hâline döndür" adından gelen görünüme geri döner.

**Teknik:**
- `Look` yedi yeni alan alır: desen, kıyafet tipi, kaş, sakal, başörtüsü, gözlük tipi, aksesuar.
- Eski kayıtlar `lookOf` ile aynı görünümde açılır; eski renk ve desen eşleşmesi korunur.
- Her cinsiyetin kendi parça listesi vardır (`fitLook`). Diğer cinsiyete ait bir parça (eski kayıt, cinsiyet değiştirme) en yakın kendi parçasıyla değişir: kadında sakal kalkar, erkekte topuz kısa saça döner.
- Yeni PNG yalnızca kadın gövdesinin kolları için eklenir (`Hands_f…`). Parçalar `recolor.tsx` katmanında çizilir:
  - saç, sakal, başörtüsü ve aksesuarlar baş noktasına bağlı simge ızgaralarıdır
  - 2× sahnede EPX ile yumuşatılırlar; sakal ve kaş için elle çizilmiş 2× ızgaralar vardır
  - kıyafet tipleri gövde katmanında kaynak renklerle çizilir; renk ve desen bu yüzden aynen uygulanır
- Kayıt doğrulaması yeni alanları tek tek kabul eder. Kilitli parçalar kayda girmez.

---

## 7. Müşteri kazanma

Teklif listesinden "Kabul et"e basmak kalkar. Müşteriler **fırsat** olarak gelir ve kazanılmaları gerekir. Her yolun kendi küçük oyunu var.

### 7.1 Satış hunisi
**Fırsat → Toplantı → Pazarlık → İmza**

Fırsatların kaynakları:
- itibar
- pazarlama bütçesi
- satış ekibi
- mutlu müşterilerin referansları
- fuarlar
- Tekir Abi'nin dedikodusu

Bir fırsat bir oyun ayı açık kalır. Ofis büyüdükçe fırsatlar büyür.

### 7.2 Pazarlık masası (ana mini oyun)
30–60 saniyelik, kartlı bir pazarlık. Yeni müşteri, Ocak zam görüşmesi, yıllık sözleşme yenilemesi ve rakipten transfer aynı masada oynanır.

**Müşterinin kartı:**
- **Kişilik:** Fiyatçı, Kaliteci, Aceleci, İlişkici, Şüpheci. Her biri farklı kartlardan etkilenir.
- **Gizli bütçe:** Liste fiyatının %80–120'si arası.
- **Sabır:** 3–5 tur.
- **İkna çubuğu:** Dolunca anlaşma olur.

**Oyuncunun destesi:** Elde 5 kart. Deste oyuncunun şirketinden kurulur; büyüyen şirket daha güçlü kartlarla masaya oturur:

| Kart | Nereden gelir | Kime iyi gelir |
|---|---|---|
| Fiyat indirimi %5 / %10 | Her zaman | Fiyatçı (ama anlaşma ucuzlar) |
| Ücretsiz ilk ay | Her zaman | Şüpheci |
| Uzun sözleşme | Her zaman | Fiyatçı, İlişkici |
| Referans: mutlu müşterin | Memnuniyeti 85+ müşteri | Şüpheci, Kaliteci |
| Hız garantisi | Gecikmesiz son 3 ay | Aceleci |
| Uzman ekibimiz | Müşterinin sektöründe uzman çalışan | Kaliteci |
| Yazılım demosu | Bordro programı | Kaliteci, Aceleci |
| Belgelerimiz | KVKK, ISO 27001 | Kurumsal müşteriler |
| Tekir Abi'nin çayı | Tekir Abi | İlişkici (çok sever) |
| Köksal Bey masada | 4. kat | Herkes, bir kez |
| Hatip kurucu | Kurucu tipi İyi Hatip / Satışçı | Herkes |
| Pazarlıkçı / Yıldız Satışçı | Çalışan özelliği | Ek güçlü kartlar |

**Akış:**
- Her tur oyuncu bir kart oynar. Müşteri kişiliğine göre tepki verir, bazen itiraz kartı çıkarır: "Rakip daha ucuz", "Geçen sene sorun yaşadık", "Patronla konuşmam lazım". İtiraz doğru kartla karşılanır.
- **Sonuç:** Anlaşılan ücret (liste fiyatının %80–120'si), sözleşme süresi ve başlangıç memnuniyeti. İndirim kartlarıyla kazanmak kolaydır ama ucuzdur; doğru kartlarla tam fiyata ya da üstüne kazanmak ustalıktır.
- Aynı fırsat aynı müşteri kartını üretir (tohum); şans değil, okuma ve deste kazandırır.

**Reklam ve Kaşe:**
- **İkinci şans (ödüllü reklam, günde 2):** Kaçan müşteriyle bir tur daha.
- **Hazırlık dosyası (10 Kaşe):** Müşterinin kişiliğini ve bütçe aralığını masaya oturmadan gösterir.

**Oyuncu yokken:** Talimatlarda "Satış ekibi pazarlık etsin" açıksa fırsat ortalama sonuçla kapanır (liste fiyatı −%5). Oyuncunun kendi pazarlığı her zaman daha iyidir.

### 7.3 Fuar standı (fuar aylarında)
- CHRO Summit, İK Zirvesi, New HR Summit ve GPA fuarlarında 60 saniyelik stand oyunu oynanır.
- Standın önünden ziyaretçiler geçer: İK müdürü, patron, öğrenci, rakip firmanın casusu, bedava kalem avcısı.
- Doğru kişilere dokunup kartvizit toplanır. Topladığın kartvizitler fırsata dönüşür; büyük firmaların kartviziti daha değerlidir.
- Standın büyüklüğü ve görünüşü TL ile alınır: daha çok ziyaretçi, daha uzun süre.

### 7.4 İhale (kurumsal ve dev müşteriler)
- Büyük müşteriler kapalı zarfla ihaleye çıkar.
- Oyuncu fiyatı ve hizmet paketini seçer: teslim günü, ayrılan ekip, ek hizmetler (izin takibi, raporlama).
- Rakip firmalardan 2–4'ü de teklif verir. Puan: fiyat, itibar, belgeler ve teslim garantisi.
- Zarflar küçük bir törenle açılır. Kaybedilen ihalenin raporu gelir: kim kazandı, ne kadar farkla, neden.

### 7.5 Rakipten müşteri çalmak
- Tekir Abi'nin dedikodusu ya da bir olay kartı rakibin mutsuz müşterisini haber verir: "Kahve daveti".
- Pazarlık zor modda oynanır: müşteri sadıktır, sabrı azdır. "Geçiş kolaylığı" kartı (verilerin taşınması bizden) burada açılır.
- Kazanılan müşteri rakibin sıralamasını düşürür.

### 7.6 Satış ekibi
- Satış köşesi 3. katta **satış departmanına** dönüşür.
- Satışçılar da çalışan kartıdır. İletişim niteliği ve özellikleri fırsat sayısını ve oyuncu yokken pazarlık sonucunu belirler.
- İyi satışçının özellikleri oyuncunun destesine kart ekler.

---

## 8. Kaşe

### 8.1 Kazanma

| Kaynak | Miktar |
|---|---|
| Başarım | 3–5 Kaşe (bölüm 9) |
| Ödüllü reklam | 1 Kaşe (günde en fazla 6; aday yenileme ve ikinci şans Kaşe vermez) |
| Yılın Bordrocusu töreni | Sıralamaya göre 5–15 Kaşe |
| Mağaza paketleri | 150–1.200 Kaşe |

Ücretsiz Kaşe damla damla gelir. Aylık oyunda ~150–250 Kaşe birikir: bir alternatif ofis ya da Tekir Abi ve birkaç küçük şey. Büyük koleksiyon için paket gerekir.

### 8.2 Harcama

| Ne | Kaşe |
|---|---|
| Sayacı bitir | Kalan her hafta (15 dk) 1 |
| Referans kontrolü (gizli özelliği gör) | 5 |
| Aday listesini yenile | 10 |
| Hazırlık dosyası (pazarlıktan önce müşterinin kartı) | 10 |
| Elif: hatırlatma araması | 10 |
| Cem: gece bakımı | 15 |
| Nermin Hanım: yıl sonu kapanışı | 20 |
| Yeni fırsat ara | 10 |
| Köksal Bey denetimi | 25 |
| Derya Hanım: kariyer fuarı | 30 |
| İkinci stajyer | 30 |
| Masada Köksal Bey (ikinci kez) | 40 |
| Yetenek avcısı (seçilen uzmanlıkta en az Nadir aday) | 60 |
| **Tekir Abi** | **100** |
| Tekir Abi özel demleme | 120 |
| Tekir'in kedisi | 150 |
| Köksal Bey danışman (3 ay) | 200 |
| Tatil modu (7 gün) | 60 |
| Kurucu görünümü (altın çerçeve 10, altın rozet 15; sonra yenileri) | 10–60 |
| Tema | 120–250 |
| Alternatif ofis | 250–600 (kata göre) |
| Çalışan oluştur: Nadir / Epik / Efsanevi | 150 / 400 / 1.000 |

### 8.3 Saklama
- Kaşe oyun kaydından **ayrı bir cüzdanda** durur (ör. `payroll-tycoon.wallet`).
- Kurtarma noktaları, yedek dosyası ve yeni oyun cüzdana dokunmaz. Açılan tasarımlar, temalar ve karakter ayrıcalıkları hesaba bağlıdır, yeni şirkette de kalır.
- Satın alımlar mağaza makbuzuyla eşlenir. Bulut kayıt gelince cüzdan hesaba bağlanır.

---

## 9. Başarımlar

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
| Yıldız kadro | 1 Epik · 1 Efsanevi · aynı anda 5 Efsanevi | 3 · 5 · 5 |
| Pazarlık ustası | Liste fiyatı ya da üstüne 10 · 50 anlaşma | 3 · 5 |
| İhale | 1 · 10 ihale kazan | 3 · 5 |
| Fuar avcısı | Bir fuarda 20 kartvizit | 3 |
| Program ve modüller | program · tüm modüller | 3 · 5 |
| Tam donanım | 1 tam setli çalışan · bütün ekip tam setli (en az 5 kişi) | 3 · 5 |
| Tam kadro | Tekir Abi, Köksal Bey, Nermin Hanım, Cem, Elif ve Derya Hanım aynı anda kadroda | 5 |
| Ofis koleksiyonu | 5 · 15 · 30 dekor | 3 · 3 · 5 |
| Gizli | "Küllerinden doğdu" (yeniden yapılanmadan çık), "Tekir'in dostu" (kediyi 100 kez sev), "Gece kuşu" (gece 3'te ay kapanışı gör) | 3 · 3 · 3 |

Toplam ~63 başarım, ~223 Kaşe. Bugünkü 13 başarım bu serilerin ilk basamaklarına dönüşür.

---

## 10. Mağaza

| Paket | Fiyat | İçerik |
|---|---|---|
| Çaycı Başlangıç Paketi | 59,99 TL | 150 Kaşe (Tekir Abi'ye yeter) + 2 aylık net TL |
| Reklamsız Ofis VIP | 199,99 TL | 450 Kaşe + reklamsız ödüller + ay %25 kısa + çevrimdışı akış 24 saat |
| Destekçi Paketi | 199,99 TL | 300 Kaşe + 3 tema + Tekir'in kedisi + profil rozeti |
| Patron Sermaye Paketi | 399,99 TL | 1.200 Kaşe + 6 aylık net TL + Köksal Bey makam odası ve takım elbise + bir alternatif ofis |

"Aylık net", son üç ayın ortalamasıdır, en az 30.000 TL. Fiyatlar App Store Türkiye'nin 3 Aralık 2026 kademelerine göre konmuştur. Son tablo App Store Connect ve Play Console'dan alınır.

## 11. Reklam noktaları (yalnızca isteğe bağlı, ödüllü)

| Nokta | Günlük | Ödül |
|---|---|---|
| Sayacı ileri sar | 4 | Bir hafta (15 dk) ileri + 1 Kaşe |
| Dönüş özeti 2× | 1 | Yokken kazanılan net kâr 2× (en fazla bir aylık net, yalnızca TL) |
| Tekir Abi'nin çay turu | 1 | O hafta çay bedelsiz, +4 moral + 1 Kaşe |
| Köksal Bey'in banka avansı | 1 | Aylık netin %35'i avans + 1 Kaşe |
| İlanı yeniden yayınla | 5 | Aday havuzu yenilenir, şans garantisi sayacı ilerler |
| Pazarlıkta ikinci şans | 2 | Kaçan müşteriyle bir tur daha |

VIP sahibi ödülleri reklam izlemeden alır. Garajda reklam görünmez.

---

## 12. Teknik yapı

- **Zaman:**
  - Oyun durumuna `clock: { monthStartedAt, weekLengthMs, lastTickAt }` eklenir.
  - Saat reducer'a eylemle gelir (`{ type: 'TICK', now }`). `TICK` geçen süreye göre sıradaki haftaları `WORK_WEEK` ile, ay sonunu `closeMonth` ile işler.
  - Uygulama açılınca tek bir `TICK` yokken geçen her şeyi talimatlarla oynatır. Testler sahte saatle yazılır.
- **Talimatlar:** `GameState.orders`. Bot politikalarına (`balanceBot.ts`) benzer saf bir fonksiyon, oyuncu yokken hangi eylemlerin uygulanacağını üretir.
- **Kararların her an açılması:** Kararlar bugün 1. haftayla sınırlı (`week === 1` kontrolleri). Bu kontroller kalkar, etkiler sıradaki haftaya yazılır.
- **Saat güvenliği:** Geri giden saat yok sayılır. Çevrimiçiyken sunucu saatiyle eşlenir.
- **Teşvikler:** Her teşvik saf bir kontrol fonksiyonudur: `incentiveStatus(portfolio, month)` her şartın durumunu ve ilerlemesini verir; ay sonu raporuna "Teşvik" satırı olarak girer.
- **Cüzdan:** `storage.ts` üzerinden ayrı anahtar, kayıt doğrulamasından bağımsız.
- **Çalışanlar:** `Employee`'ye `stats` (altı nitelik), `traits` (liste), `rarity`, `hiddenTrait`, yaş, cinsiyet ve engel durumu eklenir (teşvik hedefleri için). Aday üretimi nadirlik zarı atar; yenileme sayacı ve şans garantisi `GameState.recruit` içinde tutulur. Aynı tohum + sayaç aynı adayları verir.
- **Müşteri kazanma:** Teklif listesi fırsat listesine dönüşür. Pazarlık saf bir fonksiyondur: `negotiate(seed, client, deck, moves)` her hamlenin sonucunu ve son ücreti verir; aynı fırsat aynı müşteri kartını üretir. İhale de saf bir puanlamadır. Fuar standı yalnızca arayüzde oynanır, sonucunda kartvizit sayısı eyleme yazılır.
- **Ofis:** Oda çizimi katmanlara bölünür. `layout.ts`'e dekor yuvaları eklenir. `OfficeScene.tsx` katmanları sırayla çizer.
- **Ekonomi:**
  - İş yükü birimi standart bordro (sb) olur; kapasite, ücret ve büyüklük çarpanları tek bir tablodan gelir.
  - Maaşlar `minimumWage(year)` × seviye çarpanı olarak hesaplanır; asgari ücret her Ocak tohuma göre artar.
  - Ofislere alan ve kişi sınırı eklenir; masa ve `desks` alanı kalkar. Ekipman kişiye bağlanır (`Employee.gear`: bilgisayar türü ve sahip olunan parçalar). Masa başına eski `Gear` yapısı kalkar.
  - Krediler `GameState.loans` listesinde tutulur (anapara, faiz, kalan taksit); kredi notu ve faiz dönemi tohuma bağlı.
  - Eski kayıtlar çevrilmez: oyunun henüz oyuncusu yok. Kayıt sürümü 2 olur ve eski sürümlü kayıt yerine temiz bir oyun başlar.
  - 4. kattan itibaren ekipler bireyler yerine takımlar hâlinde yönetilir (bir takım lideri + üyeleri); takımın kapasitesi, morali ve hata payı ortalamayla hesaplanır.
- **Paketleme:**
  - Capacitor ile Android ve iOS.
  - Kayıt Capacitor Preferences'a taşınır.
  - Ödüllü reklam AdMob ya da AppLovin ile verilir.
  - Satın alma mağaza eklentisiyle yapılır.
  - Bildirimler Local Notifications ile gönderilir.

### Etkilenecek dosyalar
`game/state.ts`, `game/validate.ts`, `game/reducer.ts`, `game/weekActions.ts`, `game/teamActions.ts`, `game/shopActions.ts`, `game/clientActions.ts`, `portfolio/model.ts` (çalışan kartı), `portfolio/model.ts`, `portfolio/month.ts`, `portfolio/catalog.ts`, `save.ts`, `storage.ts`, `App.tsx`, `HomeScreen.tsx`, `OfficeScene.tsx`, `OfficeScene.css`, `layout.ts`, `recolor.tsx`, `Gallery.tsx`, `screens/*`, `shop.ts`, `crew.ts` (özellik havuzu), `rivals.ts`, `branch.ts`, `dev.ts`, `achievements.ts`, `finale.ts`, `events.ts`, `Tips.tsx`, `TutorialPanel.tsx`, `balanceBot.ts`, `balance.test.ts`, `economy.report.ts`, `tools/pixel/*`, `DESIGN.md`, `README.md`.

---

## 13. Sürüm planı

Hepsi tek seferde yapılmaz. Önce oynanabilir ve para kazandıran bir **v1.0** mağazaya çıkar, gerisi canlı güncellemelerle gelir. Düzenli oyuncu 4. kata ~6. günde, 5. kata ~13. günde varır (bölüm 2.1). Bu yüzden v1.1 ve v1.2, 5. kattaki oyunculara yeni hedef ve mekanik olarak gelir; v1.0'ın uçsuz hedefleri bu aradaki haftaları doldurmalıdır.

| Sürüm | Ne zaman | İçerik |
|---|---|---|
| **v1.0** | İlk çıkış | Ekonomi, zaman, uçsuz hedeflerin çekirdeği, Kaşe ve başarımlar, karakterler ve çalışan kartları, pazarlık masası, palet temaları, mağaza, reklam, bildirimler |
| **v1.1** | Çıkıştan 2–3 hafta sonra (ilk oyuncular 5. kattayken) | Fuar standı, ihale, rakipten müşteri çalma, satış ekibi, katmanlı odalar, alternatif ofisler, mevsimlik dekor |
| **v1.2** | Çıkıştan 4–5 hafta sonra | Şube ağı, rakip satın alma, rakipten çalışan transferi, Teknopark, Ar-Ge merkezi, bölgesel teşvik, hizmet ihracatı |
| **v1.3** | Sonra | Hesap ve bulut kayıt (cihazlar arası), web sürümü, yeni mevsimlik içerik |

### v1.0 kapsamı
1. **Ekonomi:**
   - standart bordro birimi, gerçek müşteri büyüklükleri
   - asgari ücrete bağlı maaşlar
   - metrekareyle kira ve kişi sınırı, kişiye bağlı parça parça ekipman
   - enflasyon ve yıllık zamlar
   - vergi, SGK, Excel ve program lisansları
   - 2. ve 3. katın teşvikleri (prim indirimi, kadın, genç, ilave istihdam, asgari ücret desteği, engelli kotası, İŞKUR)
   - esnek hesap, KOBİ kredisi, KOSGEB; bina ve yatırım kredisi
   - yeni harcama yerleri
   - temiz kayıt (kayıt sürümü 2, eski kayıtlar çevrilmez)
2. **Zaman:** Kendiliğinden akan aylar, ilk oturum temposu, kararların her an açılması, talimatlar, çevrimdışı akış, Dönüş özeti, yeniden yapılanma.
3. **Uçsuz hedeflerin çekirdeği:** Şirket değeri, sektör sıralaması, yıllık tören. Final kalkar.
4. **Kaşe ve başarımlar:** Ayrı cüzdan, başarım serileri, Kaşe harcamaları.
5. **Karakterler ve çalışanlar:**
   - Tekir Abi, Köksal Bey, Nermin Hanım, Cem, Elif ve Derya Hanım
   - nitelikler, özellikler, nadirlik, gizli özellik (katlara göre açılır)
   - aday yenileme ve şans garantisi, yetenek avcısı, çalışan oluşturma
   - karakter oluşturucu v2: kurucu ve çalışanlar için (bkz. 6.6)
6. **Müşteri kazanma (çekirdek):** Satış hunisi ve pazarlık masası (yeni müşteri, Ocak zammı, sözleşme yenileme).
7. **Görünüm:** Mevcut odalar üstünde palet temaları (`recolor.tsx` ile; katmanlı oda v1.1'de).
8. **Mağaza paketi:**
   - Capacitor: önce Google Play (iç test → açık test), aynı anda iOS TestFlight
   - ödüllü reklam, satın alma ve makbuzla geri yükleme
   - yerel bildirimler
   - kayıt Capacitor Preferences'ta (Android otomatik yedekleme ve iCloud cihaz yedeği kaydı korur)

### Her aşamanın ölçüm kapısı
Bir aşama, bot ölçümü ve testler geçmeden bitmiş sayılmaz:
- **Ekonomi:**
  - Katlara göre marj tablosu (bölüm 4.9) botlarda ±5 puan tutmalı.
  - "Akıllı oynayan batmaz" sınırı yeni ölçekte de geçmeli.
- **Bina:**
  - 4. katta bina alan bot ile almayan bot karşılaştırılır.
  - Bina ilk iki oyun yılında yavaşlatmalı, 5. oyun yılında öne geçirmeli.
  - 5. kata varışta ikisi arasında 12 oyun ayından fazla açılmamalı. Açılırsa vade ya da faiz ayarlanır.
- **Zaman:**
  - İlk 15 dakikada 3 ay kapanışı görülmeli.
  - Botların kat varış ayları bölüm 2.1'deki planlanan aylara ±%20 içinde kalmalı (5. kat ~235. ay). Tutmazsa kasa şartları (bölüm 4.6) ayarlanır, ay süresi değil.
- **Kaşe:** Bir ay oynayan reklam izleyici oyuncu 150–250 Kaşe toplamalı.
- **Arayüz:** Her yeni mekanik telefon ekranında (375 px) ekran görüntüsüyle kontrol edilir.

---

## Kaynaklar
- [ÇSGB: Asgari ücret](https://csgb.gov.tr/poco-pages/asgari-ucret/)
- [PwC: 2026 yılı asgari ücreti ve sektörlere göre işveren maliyeti](https://www.pwc.com.tr/tr/medya/kose-yazilari/celal-ozcan/2026-yili-asgari-ucreti-ve-sektorlere-gore-isveren-maliyeti.html)
- [Kariyer.net: Bordro uzmanı maaşları](https://www.kariyer.net/pozisyonlar/bordro+uzmani/maas)
- [Eleman.net: Bordro uzmanı maaşları](https://www.eleman.net/meslek/bordro-uzmani/maas)
- [Yenibiris: Kıdemli bordro uzmanı maaşları](https://www.yenibiris.com/maaslar/kidemli-bordro-uzmani-maaslari)
- [Eleman.net: Bordro ve özlük işleri müdürü maaşları](https://www.eleman.net/meslek/bordro-ve-ozluk-isleri-muduru/maas)
- [Hesap.com: KOBİ kredisi faiz karşılaştırması](https://hesap.com/kredi/kobi-kredisi/hesaplama/12-ay-150000-tl-kredi)
- [Alomaliye: 5510 sayılı Kanun 2 puan / 5 puan indirim teşviki 2026](https://www.alomaliye.com/2026/07/18/5510-sayili-kanun-2-puan-5-puan-indirim-tesviki-2026/)
- [Yatırım Destek: SGK istihdam teşvikleri özeti](https://www.yatirimadestek.gov.tr/assets/upload/dosyalar/ozet-sgk_istihdam_tesvikleri.pdf)
- [KolayİK: Engelli çalıştırma zorunluluğu](https://kolayik.com/blog/engelli-calistirma-zorunlulugu)
- [Vergi Merkezi: Engelli çalıştırma zorunluluğu](https://vergimerkezi.com.tr/engelli-calistirma-zorunlulugu)
- [Faturaport: Teknopark teşvikleri 2026](https://faturaport.com/blog/e-donusum/teknoloji-gelistirme-bolgesi-teknopark-tesvikleri-2026)
- [Yeni Birlik: Teknopark 2026 vergi istisnası rehberi](https://www.gazetebirlik.com/ekonomi/teknopark-2026-vergi-istisnasi-rehberi-uzaktan-calisma-oranlari-ve-pdks-kurallari/1125859)
- [Heise: Microsoft 365 fiyatları Temmuz 2026](https://heise.de/-11103991)
- [Para Dergi: Ofis kiralarında yeni rekor (Cushman & Wakefield 2026)](https://www.paradergi.com.tr/sektorler/2026/08/17/ofis-kiralarinda-yeni-rekor-birincil-kiralar-52-dolara-cikti/amp)
- [Apple Developer: Upcoming price changes on the App Store in Türkiye](https://developer.apple.com/news/?id=4li349ao)
- [Webtekno: Türkiye App Store fiyatları zamlanıyor](https://webtekno.com/turkiye-app-store-fiyatlari-zamlaniyor-h229585.html)
- [Google Türkiye Blog: Google Play ödeme seçenekleri ve ücretler](https://blog.google/intl/tr-tr/sirket-haberleri/google-play-is-modeli-ile-ilgili-guncellemeler/)
