# Payroll Tycoon: mobil geçiş akışı

**Ne bu:** "Mobil Mağaza, Süreli Akış ve Ekonomi Stratejisi" belgesinin oyuna oturtulmuş hâli. Hangi sistemin nasıl çalışacağı, karakterlerin bu yapıda nasıl kullanılacağı ve hangi sırayla yapılacağı.
**Dal:** `mobil-ekonomi-gecisi`
**Ölçüm aracı:** `src/economy.report.ts` (`npm run balance` ile çalışır). Botları 40 tohumla 120 ay oynatır; kasa, gelir, gider, marj, bordro sayısı ve süreli akışın toplam süresini yazar.
**Tarih:** 6 Aralık 2026

---

## 1. Temel ilke

- **TL işin parası:** maaş, kira, vergi, ofis, masa, ekipman. Oyunda ilerlemek için gereken her şey TL ile alınabilir.
- **Kaşe zamanın ve ayrıcalığın parası:** bekleme süresini kısaltır, karakterleri erken getirir, onlara yeni yetenekler ve görünümler açar. Kaşe olmadan da oyun bitirilebilir; Kaşe yolu kısaltır ve süsler.
- **Hikâye korunur:** 120 aylık on yıl, ofis katları, final unvanı ve Sonsuz Mod aynen kalır.
- **Kurallar belirlenimci kalır:** Aynı şirket adı aynı teklifleri, adayları ve olayları üretir. Süre yalnızca bir şeyin *ne zaman* olacağını belirler, *ne* olacağını değil.

---

## 2. Bir ayın yeni akışı

```
Ay başı (planla) ──► Bordroları hesapla ──► süreli çalışma (4 hafta) ──► ay sonu raporu
   teklifler            sayaç başlar          olay kartında durur         tahsilat, vergi,
   işe alım             Hızlandır / Bitir      Tekir Abi'nin molası         lisans, bonus
   alışveriş            (reklam, Kaşe, VIP)    uygulama kapalıyken akar     Kaşe ödülleri
```

### 2.1 Ay başı
Bugünkü gibi: teklif, işe alım, masa, ekipman, eğitim, mesai, çay planı, taşınma. Kararlar 1. haftada açılır.

### 2.2 Süreli çalışma
"Bordroları hesapla"ya basınca sayaç başlar. Dört hafta sürenin dörtte birer parçasıdır; her hafta bitince bugünkü `WORK_WEEK` sonucu gelir (teslimler, gecikmeler, olay kartı).

**Süre formülü:** Garajda ay anlıktır, oyuncu oyunu öğrenirken beklemez. 2. kattan itibaren her bordro 3 saniye sürer, ama her katın bir tavanı vardır:

| Kat | Tipik bordro | Ay süresi | Tavan |
|---|---|---|---|
| 1 Garaj | ~23 | anlık | — |
| 2 Küçük ofis | ~65 | ~3 dk | 3 dk |
| 3 Modern ofis | ~110 | ~5 dk | 5 dk |
| 4 Yönetim katı | 150+ | ~7 dk | 7 dk |
| 5 Genel merkez | 200+ | ~10 dk | 10 dk |

Botlarda bu formülle 120 ayın tamamı **medyan 8 saat, en fazla ~14 saat** sürüyor. Haftada birkaç oturumla on yıl birkaç haftada biter. Bordro sayısı arttıkça süre uzar ama tavanda durur. Böylece büyümek bekletir ama cezalandırmaz.

**Sayacı kısaltanlar:**
- **Basit Bordro Programı** (3. kat): süre −%20 (bugünkü kapasite ve hata etkisine ek).
- **Kendi bordro programımız** (5. kat): süre −%35. Modüller her biri −%5.
- **Köksal Bey** (4. kat): holding dosyalarını sadeleştirdiği için süre −%10.
- **Reklamsız VIP:** kalıcı 2× hız.
- **Ödüllü reklam:** kalan süreyi anında bitirir (2. kattan itibaren, günde 2).
- **Kaşe:** kalan süreyi bitirir. Fiyat kalan dakikaya göredir: dakika başı 2 Kaşe, en az 2, en fazla 20.

**Sayaç dururken:** Olay kartı geldiğinde, büyük müşteri sözleşme yenilemesi beklerken ve oyuncu karar ekranındayken.

**Bekleme sırasında yapılacaklar:**
- Ofis sahnesi canlıdır: çalışanlara dokununca o haftaki yükleri ve moralleri görünür.
- 2. hafta: Tekir Abi'nin çay turu (bölüm 4.1).
- Olay kartları bugünkü gibi araya girer.
- Bitmek üzere olan ay için "Ay bitince haber ver" seçeneği (yerel bildirim).

### 2.3 Uygulama kapalıyken
- Sayaç gerçek saatle akar. Oyuncu döndüğünde ay bitmişse rapor hazırdır.
- Ay bittikten sonra ofis boş durmaz, **danışmanlık** yapar: saat başı aylık netin %2'si kadar gelir, en fazla 8 saat (%16). Bu tutar "Normal al" ya da "2× al (reklam)" ile alınır. 2× yalnızca bu danışmanlık gelirini katlar, Kaşe vermez.
- Danışmanlık geliri bir sonraki ayın kasasına "Danışmanlık" satırıyla girer.

### 2.4 Ay sonu
Bugünkü tahsilat, kira, kurucu gideri, maaş ve sigorta satırlarına iki satır eklenir (bölüm 3). Rapor ayrıca kazanılan Kaşe'yi gösterir: o ay açılan başarımlar ve yıl sonunda kusursuz karne.

---

## 3. Ekonomi

### 3.1 Bugünkü tablo (bot ölçümü, medyan)

| Ay | Kasa | Aylık gelir | Gider | Net | Marj | Kat |
|---|---|---|---|---|---|---|
| 12 | 40.533 TL | 6.800 | 4.000 | 4.288 | %60 | 2 |
| 24 | 85.415 TL | 18.318 | 6.050 | 11.217 | %63 | 2 |
| 51 | 429.829 TL | 32.425 | 12.300 | 16.100 | %61 | 3 |
| 120 | 1.328.867 TL | 36.688 | 18.550 | 12.665 | %49 | 3 |

Hedef: kâr marjını **%30–40** bandına çekmek ve biriken kasayı büyümeye yönlendirmek.

### 3.2 Vergi: şirketleşmeyle gelir
- **Garaj (1. kat):** Şahıs işletmesi, vergi yok. Oyuncu ilk aylarda rahat nefes alır.
- **2. kattan itibaren:** Şirket kurulmuş sayılır. Kârlı her ayın sonunda **%22 kurumlar vergisi** kesilir; zarar ayında vergi yok.
- Taşınma ekranında küçük bir "Artık bir şirketsin: kâr üzerinden %22 vergi" notu çıkar.
- Rapor ve Finans ekranında "Vergi" satırı görünür.

### 3.3 Lisans: büyüdükçe artan sabit gider
- 3. kattan itibaren çalışan başı aylık **450 TL** yazılım/SGK portal lisansı.
- Kendi bordro programı bitince lisans **yarıya iner**. Programın değeri böylece kasada da görünür.

### 3.4 Kasanın gideceği yerler
Vergi ve lisans marjı yaklaşık %40'a indirir. Kalan kasa için yeni harcama yerleri:
- **Fırsat kartları (6 ayda bir):** Yalnızca o ay geçerli. Örnek: "Rakip ofis kapanıyor: 3 hazır müşterisini 45.000 TL'ye devral." Mevcut olay ve fuar altyapısıyla gelir. O an kasa yetmiyorsa Köksal Bey'in avansı (bölüm 5) devreye girebilir.
- **İtibar yatırımları (3. kattan itibaren):** Basın bülteni, sektör ödülü başvurusu, sosyal sorumluluk projesi. TL ile itibar alınır. 4. kat yolunu açan itibar, kasadan beslenir.
- Geç oyun kalemleri (fuarlar, partiler, kamp) ve şube bugünkü gibi.

### 3.5 Ölçüm
Her ayar `economy.report.ts` ile 120 ay boyunca ölçülür. DESIGN.md'deki "İlk sayılar" tablosu ve `balance.test.ts` sınırları yeni değerlere göre güncellenir.

---

## 4. Tekir Abi

Bugün: 2. katta TL ile işe alınır, aylık 800 TL. Çay planlarını açar, 2. haftada moral molası verir.

### 4.1 Önerilen kullanım
- **Kaşe ile erken gelir:** Garajda **60 Kaşe** ile "kapı komşusu" Tekir Abi gelir, maaşı aynıdır. Oyuncu garajda da çay planı kullanabilir.
- **Tekir Abi'nin çay turu (ödüllü reklam, günde 1):** 2. hafta molasında çıkan küçük bir kart: "Tekir Abi bugün herkese çay ısmarlıyor." Reklamla izlenirse o ay çay planının kapasite bedeli kalkar ve herkese +4 moral gelir. Ayrıca 5 Kaşe verir.
- **Özel demleme (Kaşe ile kalıcı, 120 Kaşe):** Semaver ve Türk kahvesi köşesi. Çay planlarının moral etkisi +1 artar. Ofiste görünür bir köşe olarak çizilir.
- **Tekir Abi'nin kedisi (kozmetik, Destekçi paketi ya da 150 Kaşe):** Tekir Abi'nin tekir kedisi ofiste dolaşır, masalarda uyur, dokununca miyavlar. Oyuna etkisi yok, sevimli bir arkadaş.
- **Sohbet ipuçları:** Tekir Abi bekleme sırasında ofisteki dedikoduyu anlatır: moral düşen çalışan, sıkılan müşteri. Oyuncuya ücretsiz ipucu verir.

## 5. Köksal Bey

Bugün: 4. katta kendiliğinden gelir, aylık 4.000 TL. Kapasite +8, tüm ekipte hata payı −2, holding müşterilerinde ek hata koruması.

### 5.1 Önerilen kullanım
- **Kaşe ile dışarıdan danışman (3. kat):** **200 Kaşe** ile Köksal Bey 3 ay boyunca haftada iki gün gelir: etkisinin yarısı, maaşı yok. 4. kata gelmeden önce oyuncu onu tanır.
- **Köksal Bey'in bankası (ödüllü reklam, günde 1):** Kasa sıkıştığında Köksal Bey bankayla görüşür: aylık netin %35'i kadar **faizsiz avans** gelir, sonraki iki ayda taksitle geri ödenir. Reklam 5 Kaşe de verir. İflas eşiğindeki oyuncuya nefes aldırır ama para bedava değildir.
- **Denetim (25 Kaşe, ayda bir):** Köksal Bey ay sonundan önce dosyaları kontrol eder. O ay hata telafisi çıkmaz, gecikme cezası yarıya iner. Belgedeki "gecikme affı" böylece oyunun içinden gelir.
- **Pazarlık masası (Ocak, Kaşe ile):** Ocak zam görüşmesinde Köksal Bey masaya oturur: bir müşteri için zam tavanı +5 puan. 40 Kaşe.
- **Takım elbise ve makam odası (kozmetik):** Patron paketinde gelir. Köksal Bey'in masası ayrı bir odaya dönüşür.

## 6. Diğer karakterler ve ekip

- **Kurucu:** Yeni saç, kıyafet ve aksesuarlar Kaşe ile (20–60 Kaşe). Karakter yaratma ekranı ve `?gallery` altyapısı hazır.
- **Aday havuzu:** "Yeni aday listesi iste" 10 Kaşe. Tohuma ay içi yenileme sayacı karışır, aynı ay farklı adaylar gelir.
- **Yıldız aday (yılda bir, 80 Kaşe):** Usta seviyesinde, nadir bir özelliği olan bir aday. Maaşı yine TL'dir.
- **Stajyer:** Bugün yılda bir gelir. 30 Kaşe ile o yıl ikinci bir stajyer.
- **Yazılım ekibi (5. kat):** Proje süresini Kaşe ile kısaltma: kalan haftanın her biri 5 Kaşe.

---

## 7. Kaşe

### 7.1 Kazanma
| Kaynak | Miktar | Sınır |
|---|---|---|
| Ödüllü reklam (çay turu, avans, süre bitirme) | 5 Kaşe | Günde en fazla 20 |
| Başarım | 10–25 Kaşe (13 başarım, toplam ~200) | Hesap başına bir kez |
| Yıllık kusursuz karne | 15 Kaşe | Yılda bir |
| Final unvanı (120. ay) | Unvana göre 50–200 Kaşe | Oyun başına bir kez |
| Mağaza paketleri | 150–1.200 Kaşe | — |

### 7.2 Harcama
| Ne | Kaşe |
|---|---|
| Ayı bitir | dakika başı 2 (2–20) |
| Teklif listesini yenile | 10 |
| Aday listesini yenile | 10 |
| Köksal Bey denetimi | 25 |
| Pazarlık masası | 40 |
| Tekir Abi garajda | 60 |
| Yıldız aday | 80 |
| Tekir Abi özel demleme | 120 |
| Tekir Abi'nin kedisi | 150 |
| Köksal Bey danışman (3 ay) | 200 |
| Ofis teması (Boğaz manzarası, gece ofisi, bayram süsü) | 120–250 |

### 7.3 Saklama
- Kaşe oyun kaydından **ayrı bir cüzdanda** durur (ayrı anahtar, ör. `payroll-tycoon.wallet`).
- Kurtarma noktaları, yedek dosyası ve "yeni oyun" cüzdana dokunmaz. Oyuncu geri dönse de yeni garaj açsa da Kaşe'si ve açtığı kozmetikler yanında kalır.
- Başarım ödülleri cüzdanda "alındı" diye işaretlenir; her başarımın Kaşe'si bir kez verilir.
- Gerçek parayla alınan Kaşe ve paketler mağaza makbuzuyla eşlenir. Bulut kayıt gelince cüzdan hesaba bağlanır ve cihaz değişse de kaybolmaz.

---

## 8. Mağaza

| Paket | Fiyat | İçerik | Ne zaman öne çıkar |
|---|---|---|---|
| Çaycı Başlangıç Paketi | 59,99 TL | 150 Kaşe + 2 aylık net TL + Tekir Abi garajda | 2. kata taşınırken |
| Reklamsız Ofis VIP | 199,99 TL | 450 Kaşe + reklamsız ödüller + kalıcı 2× ay hızı | Süreli akışın ilk haftası |
| Destekçi Paketi | 199,99 TL | 300 Kaşe + 3 ofis teması + Tekir Abi'nin kedisi + profil rozeti | Her zaman, profil ekranında |
| Patron Sermaye Paketi | 399,99 TL | 1.200 Kaşe + 6 aylık net TL + Köksal Bey makam odası ve takım elbise | 4. kata yaklaşırken |

"Aylık net" o anki ofisin son üç ayının ortalamasıyla hesaplanır, en az 5.000 TL.

Fiyatlar App Store Türkiye'nin 3 Aralık 2026 kademelerine göre (59,99 ve 399,99 TL doğrulandı). Son tablo App Store Connect ve Play Console'dan alınır.

---

## 9. Reklam noktaları (yalnızca isteğe bağlı, ödüllü)

| Nokta | Karakter | Günlük | Ödül |
|---|---|---|---|
| Ayı bitir | — | 2 | Kalan süre biter + 5 Kaşe |
| Danışmanlık 2× | — | 2 | Yokken biriken danışmanlık geliri ikiye katlanır |
| Çay turu | Tekir Abi | 1 | O ay çay planı bedelsiz, +4 moral + 5 Kaşe |
| Banka avansı | Köksal Bey | 1 | Aylık netin %35'i avans (2 ayda geri ödenir) + 5 Kaşe |

VIP sahibi bu ödülleri reklam izlemeden alır. Garajda reklam görünmez.

---

## 10. Teknik yapı

- **Saf zamanlayıcı:** Oyun durumuna `monthTimer: { startedAt, durationMs, pausedMs }` eklenir. Saat reducer'a eylemle gelir (`{ type: 'TICK', now }`). `WORK_WEEK` ve `closeMonth` olduğu gibi kalır; sayaç dörtte birlik dilimleri geçtikçe sıradaki hafta işlenir. Testler sahte saatle yazılır.
- **Saat güvenliği:** Geri giden saat yok sayılır. Çevrimiçiyken sunucu saatiyle eşlenir.
- **Cüzdan:** `storage.ts` arayüzü üzerinden ayrı anahtar. Kayıt doğrulaması (`validate.ts`) cüzdanı görmez.
- **Yeni rapor satırları:** `PortfolioReport`'a isteğe bağlı `tax`, `license`, `consulting` alanları. Sigortada yapıldığı gibi eski kayıtlar sorunsuz açılır.
- **Teklif ve aday yenileme:** `offersFor` ve `candidatesFor` tohumuna ay içi yenileme sayacı eklenir.
- **Paketleme:** Capacitor ile Android ve iOS. Kayıt Capacitor Preferences'a taşınır. Ödüllü reklam AdMob ya da AppLovin ile, satın alma mağaza eklentisiyle, "Ay bitti" bildirimi Local Notifications ile.
- **Web sürümü:** Aynı kod. Reklam ve mağaza kapalı, süreli akış açık.

### Etkilenecek dosyalar
`game/state.ts`, `game/validate.ts`, `game/reducer.ts`, `game/weekActions.ts`, `game/teamActions.ts`, `portfolio/model.ts`, `portfolio/month.ts`, `portfolio/catalog.ts`, `save.ts`, `storage.ts`, `App.tsx`, `HomeScreen.tsx`, `OfficeScene.tsx`, `screens/FinanceScreen.tsx`, `screens/ProfileScreen.tsx`, `screens/InvestScreen.tsx`, `shop.ts`, `crew.ts`, `dev.ts`, `achievements.ts`, `finale.ts`, `events.ts`, `Tips.tsx`, `TutorialPanel.tsx`, `balanceBot.ts`, `balance.test.ts`, `economy.report.ts`, `DESIGN.md`, `README.md`.

---

## 11. Uygulama sırası (bu dalda)

Her aşama ayrı commit. Testler yeşil kalır, `npm run balance` ölçümü bu belgeye işlenir.

1. **Ekonomi:** Şirketleşme vergisi, lisans, itibar yatırımları, fırsat kartları. Rapor ve Finans ekranı satırları, denge testleri, DESIGN.md tablosu.
2. **Süreli ay:** Zamanlayıcı, süre formülü ve tavanlar, program, Köksal Bey ve VIP kısaltmaları, olay kartında duraklama, yokken biten ay ve danışmanlık geliri.
3. **Kaşe cüzdanı:** Ayrı depolama, başarım, karne ve final ödülleri, ayı bitirme, teklif ve aday yenileme.
4. **Karakter ayrıcalıkları:** Tekir Abi (garajda, özel demleme, çay turu, kedi), Köksal Bey (danışman, denetim, pazarlık masası, avans), yıldız aday, kurucu görünümleri.
5. **Kozmetik:** Ofis temaları ve makam odası; `?gallery` sayfasına eklenir.
6. **Mağaza paketi:** Capacitor, ödüllü reklam, satın alma ve makbuz, bulut kayıt.

---

## Kaynaklar
- [Apple Developer: Upcoming price changes on the App Store in Türkiye](https://developer.apple.com/news/?id=4li349ao)
- [Webtekno: Türkiye App Store fiyatları zamlanıyor](https://webtekno.com/turkiye-app-store-fiyatlari-zamlaniyor-h229585.html)
- [Google Türkiye Blog: Google Play ödeme seçenekleri ve ücretler](https://blog.google/intl/tr-tr/sirket-haberleri/google-play-is-modeli-ile-ilgili-guncellemeler/)
