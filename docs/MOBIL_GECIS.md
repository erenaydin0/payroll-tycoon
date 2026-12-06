# Payroll Tycoon: mobil geçiş akışı

**Ne bu:** Payroll Tycoon'un mobil mağazaya geçişinde oyunun nasıl çalışacağını anlatan plan. Konular:
- ayların kendiliğinden ve uzun soluklu akışı
- uçsuz büyüme hedefleri
- ekonomi ve fiyat dengesi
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
- **Alışveriş:** Her an ve anında. Masa, ekipman, dekor, ofis tasarımı.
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
- Üst üste 3 eksi ay kapanınca **yeniden yapılanma** başlar: borç 12 aya taksitlenir, itibar −15, en düşük kârlı müşteri ve son işe alınan çalışan ayrılır.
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

## 4. Ekonomi ve fiyat dengesi

### 4.1 Bugünkü durum (bot ölçümü, medyan)

| Ay | Kasa | Aylık gelir | Gider | Net | Marj | Kat |
|---|---|---|---|---|---|---|
| 12 | 40.533 TL | 6.800 | 4.000 | 4.288 | %60 | 2 |
| 24 | 85.415 TL | 18.318 | 6.050 | 11.217 | %63 | 2 |
| 51 | 429.829 TL | 32.425 | 12.300 | 16.100 | %61 | 3 |
| 120 | 1.328.867 TL | 36.688 | 18.550 | 12.665 | %49 | 3 |
| 180 | 2.031.282 TL | 38.300 | 23.800 | 10.663 | %37 | 3 |

**Hedef:**
- Marj ilk yıl %35–40, sonra %20–30 bandında.
- Kasa birikmez, büyümeye harcanır.
- Her harcamanın oyuncunun hissedeceği bir geri dönüşü olur.

### 4.2 Ölçek: tutarlar büyür
Bütün TL tutarları **10 kat** büyür. Oranlar korunduğu için denge bozulmaz, sayılar tycoon türüne yakışır hâle gelir.

| Kalem | Bugün | Yeni |
|---|---|---|
| Başlangıç kasası | 5.000 TL | 50.000 TL |
| Bordro başı ücret (karmaşıklık 1,0) | 250 TL | 2.500 TL |
| Kira L1–L5 | 350 / 1.000 / 3.000 / 6.000 / 10.000 | 3.500 / 10.000 / 30.000 / 60.000 / 100.000 |
| Kurucu geçimi | 1.100 TL | 11.000 TL |
| Maaşlar | 800–1.750 TL | 8.000–17.500 TL |
| Masa | 8.000 TL'den | 80.000 TL'den |
| Taşınma L2 / L3 / L4 / L5 | 6.000 / 25.000 / 60.000 / 100.000 | 60.000 / 250.000 / 600.000 / 1.000.000 |
| Basit Bordro Programı | 45.000 TL | 450.000 TL |
| Şube | 300.000 TL | 3.000.000 TL'den (her şehir daha pahalı) |

### 4.3 Enflasyon: kasa durdukça erir
- Her çeyrek bütün fiyatlar %5 artar (yılda ~%21,5): kira, maaş, ekipman, dekor, taşınma, şube. Bugün yalnızca kira ve kurucu gideri artıyor; bu kural her şeye yayılır.
- Müşteri ücretleri Ocak zam pazarlığı ve yıllık sözleşme yenilemesiyle yetişir. İyi pazarlık yapan oyuncu enflasyonun önünde kalır.
- Sonuç: kasada bekleyen para yıldan yıla daha az şey alır. Oyuncu parayı yatırıma çevirmek ister.

### 4.4 Yeni giderler
- **Kurumlar vergisi:** 2. katta şirket kurulmuş sayılır. Kârlı her ayın %22'si vergiye gider. Garajda vergi yok.
- **SGK işveren payı:** Maaşların %20'si kadar ek gider (2. kattan itibaren). Ekranda maaşın yanında görünür.
- **Lisans:** 3. kattan itibaren çalışan başı aylık 4.500 TL yazılım ve SGK portal lisansı. Kendi programımız bitince yarıya iner.

### 4.5 Nakit harcama yerleri
**Ekip:**
- **Yan haklar (aylık):** Yemek kartı, özel sağlık sigortası, servis, uzaktan çalışma desteği. Her biri moral verir ve istifa riskini düşürür.
- **Eğitim bütçesi:** Bugünkü kurslara ek olarak sertifika programları (SGK mevzuatı, bordro uzmanlığı). Bir çalışan aynı anda bir programda olabilir.
- **Ekipman katmanları:** Koltuk ve monitörün üstüne bilgisayar yenileme, kulaklık, ayakta çalışma masası. Her katman pahalanır, her biri az da olsa kapasite verir.
- **Bakım:** Ekipman 24 ayda yıpranır ve yenilenmezse bonusu yarıya iner.

**Büyüme:**
- **Pazarlama bütçesi (aylık, ayarlı):** Dijital reklam, LinkedIn, sektör dergisi. Teklif sayısını ve büyük müşteri şansını artırır.
- **İtibar yatırımları (tek seferlik):** Basın bülteni, sektör ödülü başvurusu, sosyal sorumluluk projesi.
- **Belgeler:** KVKK uyum denetimi, ISO 27001. Holding ve büyük müşteriler belge şartı arar.
- **Fırsat kartları (6 ayda bir, yalnızca o ay):** "Rakip ofis kapanıyor: 3 hazır müşterisini devral." Fiyatı ofis büyüklüğüne göre.

**Büyük yatırımlar:**
- **Ofis binasını satın almak:** Kira biter, bina şirket değerine eklenir. 3. kattan itibaren.
- **Şube ağı** ve **rakip satın alma** (bölüm 3).
- **Ofis tasarımı ve dekor** (bölüm 5).

### 4.6 Fiyat dengesi kuralı: geri dönüş süresi
Her TL harcamasının bir hedef geri dönüş süresi vardır. Fiyatlar bu kurala göre konur ve `economy.report.ts` ile ölçülür:

| Harcama türü | Kendini ödeme süresi (oyun ayı) |
|---|---|
| Küçük ekipman, yan hak | 3–6 ay |
| Masa, eğitim, pazarlama | 6–12 ay |
| Program, belge, itibar yatırımı | 12–24 ay |
| Taşınma | 18–30 ay |
| Bina, şube, rakip satın alma | 36–60 ay |
| Dekor | Doğrudan dönüş yok: moral ve itibar |

Kural basit: Pahalı olan daha uzun vadede, daha büyük kazandırır. Hiçbir harcama hiçbir zaman ölü para değildir.

---

## 5. Ofis tasarımı

### 5.1 Katmanlı oda
Bugün her kat tek parça bir oda çizimi (`PT_PIX_S{n}_Room`) ve üstünde masalar, karakterler, birkaç dekordan oluşuyor. Yeni yapıda her oda katmanlardan oluşur:
1. **Zemin:** Parke, halı, beton, mermer.
2. **Duvarlar:** Boya rengi, tuğla, ahşap panel, cam bölme.
3. **Pencere ve manzara:** Sokak, park, şehir, Boğaz, gece.
4. **Işık:** Floresan, sarkıt lamba, gün ışığı, akşam.
5. **Mobilya seti:** Masa ve sandalye görünümü (bonusları ekipmandan gelir, görünüşü setten).
6. **Dekor yuvaları:** Her katta adlandırılmış yerler, ör. köşe bitkisi, duvar çerçevesi, raf, halı, tavan lambası, kahve köşesi, toplantı masası, Tekir Abi'nin köşesi, kedi yatağı. Yuvalar `layout.ts`'te karo konumu olarak tanımlanır. Böylece yeni dekor eklemek bir çizim ve bir satır olur.
7. **Karakterler:** Bugünkü gibi.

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

Alternatifler yalnızca görünüştür; kapasite, kira ve masa sayısı aynıdır.

### 5.3 Dekor ve temalar
- **TL dekorları:** Bitki, çerçeve, kupa, raf, halı, toplantı masası, kahve makinesi… Küçük moral ya da itibar verir. Enflasyonla pahalanan nakit harcama yerleridir.
- **Kaşe temaları:** Tek dokunuşla bütün odanın paleti ve dekoru değişir: Boğaz manzarası, gece ofisi, bayram süsü, yılbaşı, retro 80'ler, İskandinav. Etkisi yok, görünüştür.
- **Mevsimlik dekor:** Ramazan ve Kurban bayramı, yılbaşı, 23 Nisan. Yalnızca kendi döneminde satılır.
- Bütün tasarımlar `?gallery` sayfasında katman katman önizlenir.

---

## 6. Karakterler

### 6.1 Tekir Abi
- **100 Kaşe ile işe alınır,** 2. kattan itibaren. TL ile işe alım kalkar; aylık maaşı (8.000 TL) TL olarak sürer.
- Çay planlarını ve 2. hafta molasını açar (bugünkü gibi).
- **Çay turu (ödüllü reklam, günde 1):** "Tekir Abi bugün herkese çay ısmarlıyor." O hafta çayın kapasite bedeli kalkar, herkese +4 moral gelir, 1 Kaşe verir.
- **Özel demleme (120 Kaşe):** Semaver ve Türk kahvesi köşesi; çay planlarının moral etkisi +1 artar. Ofiste kendi dekor yuvasına konur.
- **Tekir'in kedisi (150 Kaşe ya da Destekçi paketi):** Ofiste dolaşır, masalarda uyur, dokununca miyavlar.
- **Dedikodu:** Oyuncu döndüğünde Dönüş özetinin bir satırı Tekir Abi'den gelir: moral düşen çalışan, sıkılan müşteri, rakipten duyulan haber.

### 6.2 Köksal Bey
- 4. katta gelir (bugünkü gibi), aylık 40.000 TL. Kapasite +8, hata payı −2, holding koruması.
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
| Ekip büyüklüğü | 2 · 6 · 12 · 24 | 3 · 3 · 5 · 5 |
| Ofis katı | 2 · 3 · 4 · 5 | 3 · 3 · 5 · 5 |
| İtibar | 40 · 70 · 100 | 3 · 3 · 5 |
| Şirket değeri | 1 mn · 10 mn · 100 mn · 1 mr TL | 3 · 3 · 5 · 5 |
| Bir müşteriyle kesintisiz | 1 · 3 · 5 yıl | 3 · 3 · 5 |
| Büyük balık (aylık ücreti) | 50 bin · 250 bin · 1 mn TL | 3 · 3 · 5 |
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

"Aylık net", son üç ayın ortalamasıdır, en az 50.000 TL. Fiyatlar App Store Türkiye'nin 3 Aralık 2026 kademelerine göre konmuştur. Son tablo App Store Connect ve Play Console'dan alınır.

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
  - ×10 ölçek tek bir sabit tablosundan uygulanır.
  - Eski kayıtlar açılırken tutarlar 10 ile çarpılır.
  - Enflasyon bütün fiyatlara bir çarpan olarak eklenir.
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

1. **Ekonomi:** ×10 ölçek, enflasyon, vergi, SGK payı, lisans, yeni harcama yerleri, geri dönüş süresi tablosu. Kayıt göçü ve denge testleri.
2. **Zaman:** Kendiliğinden akan aylar, kat başı süreler, kararların her an açılması, talimatlar, çevrimdışı akış ve Dönüş özeti, yeniden yapılanma.
3. **Uçsuz hedefler:** Şirket değeri, sektör sıralaması ve yıllık tören, şube ağı, rakip satın alma. Final kalkar.
4. **Kaşe ve başarımlar:** Ayrı cüzdan, yeni başarım serileri, Kaşe harcamaları.
5. **Karakterler:** Tekir Abi (Kaşe ile), Köksal Bey ayrıcalıkları, yıldız aday, kurucu görünümleri.
6. **Ofis tasarımı:** Katmanlı odalar, dekor yuvaları, alternatif ofisler, temalar, mevsimlik dekor.
7. **Mağaza paketi:** Capacitor, ödüllü reklam, satın alma, bildirimler, bulut kayıt.

---

## Kaynaklar
- [Apple Developer: Upcoming price changes on the App Store in Türkiye](https://developer.apple.com/news/?id=4li349ao)
- [Webtekno: Türkiye App Store fiyatları zamlanıyor](https://webtekno.com/turkiye-app-store-fiyatlari-zamlaniyor-h229585.html)
- [Google Türkiye Blog: Google Play ödeme seçenekleri ve ücretler](https://blog.google/intl/tr-tr/sirket-haberleri/google-play-is-modeli-ile-ilgili-guncellemeler/)
