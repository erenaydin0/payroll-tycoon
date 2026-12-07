# Uygulama planı: ekonomi ve mobil geçiş

Kaynak tasarımlar: `docs/EKONOMI_PLANI.md` ve `docs/MOBIL_GECIS.md`. Bu dosya işi aşamalara böler, kimin yapacağını, bağımlılıkları ve kabul ölçütlerini söyler, alınan kararları ve plandan sapmaları kaydeder. Orkestratör her birleştirmeden sonra günceller.

## Durum

| Aşama | İçerik | Durum |
|---|---|---|
| 0 | Keşif, kurallar, plan | Bitti (7 Aralık 2026) |
| A | Temeller: E2 ekonomi, arayüz temeli, platform katmanı, çizim hattı, temalar, sağlayıcılar | Bitti (7 Aralık 2026) |
| B | Zaman: saat, talimatlar, dönüş özeti, yeniden yapılandırma | Bitti (B1, B2, B2b; çekirdekteki iki küçük saat düzeltmesi C2 ile gelecek) |
| C | Ekonominin kalanı: E3 teşvikler, E5 harcama yerleri, E4 kredi ve bina | Sürüyor (C1 birleşti; C2 ve C4a sürüyor) |
| D | Uçsuz hedefler, Kaşe cüzdanı, başarım dizileri | Sürüyor (D1) |
| E | Çalışan kartları, karakterler, işe alım yolları | Bekliyor |
| F | Fırsatlar ve pazarlık masası | Bekliyor |
| G | Mağaza katmanı: reklam, satın alma, bildirim, palet temaları | Sürüyor (G1a bildirimler) |
| H | Son denge, mobil doğrulama, temizlik, belgeler | Bekliyor |

Durum değerleri: Bekliyor → Sürüyor → İncelemede → Bitti. Geri gönderilen iş "Sürüyor"a döner.

## Kapsam

**Yapılacak (v1.0):** `MOBIL_GECIS.md` bölüm 13'teki 1.0 listesinin tamamı ve `EKONOMI_PLANI.md` içindeki E2–E5 aşamaları.

**Bu çalışmada yapılmayacak:** `MOBIL_GECIS.md` bölüm 13'ün kendisinin 1.1, 1.2 ve 1.3 sürümlerine bıraktığı maddeler (fuar standı, ihaleler, rakipten müşteri kapma, satış ekibi, katmanlı odalar, alternatif ofisler, mevsimlik süsler, şube ağı, rakip satın alma, Teknopark, Ar-Ge merkezi, bölgesel teşvik, hizmet ihracatı, hesap ve bulut kaydı). Gerekçe: plan bunları yayın sonrasına sıralıyor ve bir kısmı sunucu ister. Durum alanları bunlara yer açacak biçimde tasarlanır.

## Keşif özeti (7 Aralık 2026)

- **Bitmiş:** E1 ölçek ekonomisi ve açıkları, karakter yaratıcı v2, aylık oynanış, iş dağıtım tahtası, şube, yazılım ofisi, geç oyun harcamaları, beş rakip firma, 13 başarım.
- **Yok:** enflasyon, vergi, gerçek tazminat, yıllık izin hakkı, teşvikler, kredi, bina, yan haklar ve belgeler, gerçek zamanlı saat, talimatlar, dönüş özeti, yeniden yapılandırma, sıralama ve yıllık tören, Kaşe, başarım dizileri, çalışan kartları, yeni karakterler, pazarlık masası, temalar, Capacitor, reklam, satın alma, bildirim.
- **Hatalı ya da riskli:** sahne kesirli ölçekleniyor (pixel titremesi); yazı tipi ağdan geliyor; 5. kat ana görünümü 4. katın çizimini kullanıyor; adlı karakterlerin kendi çizimi yok; 44 px altı dokunma hedefleri var; arka plana geçerken kayıt boşaltılmıyor; yedek dışa aktarma yerel pakette çalışmaz; ay kapanış formülü ve tazminat dört yerde kopya; "yalnızca ay başında" kapısı ~25 arayüz noktasında tekrar ediyor; `App.tsx` ve `HomeScreen.tsx` çok büyük.
- **Makine:** Xcode 27 ve iOS 27 simülatörleri var. Java, Android SDK ve CocoaPods yok. Capacitor iOS projesi Swift Package Manager ile kurulur.

## Çalışma düzeni

- Orkestratör kod yazmaz; görev verir, dönüşü inceler (farkı okur, `tsc`, `vitest`, `build`, gerekirse `balance` ve ekran görüntüsü), eksikse geri gönderir, birleştirir, bu dosyayı günceller.
- Her yazan ajan kendi çalışma kopyasında (worktree) `mv1/<görev>` dalında çalışır ve commit atar. Aynı anda çalışan ajanların dosya alanları ayrıdır.
- **Opus:** çekirdek kurallar, durum ve kayıt, zaman, denge, yeniden düzenleme, zor hatalar. **Sonnet:** ekranlar, bileşenler, çizim üretimi, testler, küçük düzeltmeler.
- Çekirdek zinciri sıralıdır (aynı dosyalara dokunur): A1 → B1 → C1 → C2 → C3 → D1 → E1 → F1 → H1. Her çekirdek görevin arayüzü, çekirdek birleştikten sonra bir Sonnet ajanına verilir ve bir sonraki çekirdek görevle paralel yürür.
- Her görev `docs/dev/TEST_STRATEJISI.md` "Bitti tanımı"nı sağlar.

## Görevler

### Aşama A: Temeller (dördü paralel)

| No | Görev | Ajan | Alan | Kabul |
|---|---|---|---|---|
| A1 | **E2 takvim ve vergiler.** Ay gideri ve tazminat tek kaynağa iner. Tohumlu enflasyon yolu; Ocak'ta asgari ücret ve bütün maaşlar artar; Temmuz ara zammı olay kartı; kira yılda bir; `PRICE_STEP` endeksi kalkar; 2. kattan itibaren kârlı aylarda %22 kurumlar vergisi; tazminat çalışılan her yıl için bir brüt; yılda 14 gün izin hakkı; müşteri ücretleri Ocak pazarlığı ve yenilemeyle yetişir; bot ve ölçüm kapısı. | Opus | `src/economy.ts`, `src/portfolio/*`, `src/game/*`, kural dosyaları, `balanceBot.ts`, testler. Ekranlarda yalnızca derlenmesi ve yeni satırların görünmesi için en küçük değişiklik | Ölçüm kapısı; yeni kurallar testli; `SAVE_VERSION` 3 |
| A2 | **Arayüz temeli.** `App.tsx` ve `HomeScreen.tsx` bölünür (açılış, kayıt akışı, bildirim, pencereler ayrı); sahne tam sayı ölçekle çizilir; yazı tipi pakete gömülür; 44 px altı hedefler büyür; yatay ve masaüstü CSS'i silinir; renkler değişkenlere toplanır (tema hazırlığı); arka planda animasyon durur. Kural değişmez. | Opus | `src/App.tsx`, `src/HomeScreen.tsx`, `src/OfficeScene.*`, `src/styles.css`, `index.html`, yeni `src/app/*` | Ekranlar öncekiyle aynı işlevde; 360/390/430 görüntüleri; sahne ızgarası eşit; testler geçiyor |
| A3 | **Platform katmanı ve Capacitor iskeleti.** `src/platform/` (saklama: açılışta oku, eşzamanlı önbellek, arkadan yaz; yaşam döngüsü; titreşim; yedek paylaşma); ses, müzik ve ipucu anahtarları aynı saklamaya; arka plana geçerken boşaltma; Capacitor çekirdeği, iOS (SPM) ve Android projeleri; yerelde servis çalışanı yok; iOS simülatöründe açılış denemesi. | Opus | `src/platform/*`, `src/storage.ts`, `src/main.tsx`, `src/sound.ts`, `src/music.ts`, `src/Tips.tsx`, `capacitor.config.ts`, `ios/`, `android/`, `package.json` | Tarayıcıda davranış aynı; simülatörde oyun açılıyor, kapatıp açınca kayıt duruyor; testler geçiyor |
| A4 | **Çizim hattı ve eksik çizimler.** Üreteçte 5. kat ana ofisi; adlı karakter sprite'ları (Tekir, Köksal, Nermin, Cem, Elif, Derya; ikişer kare); 1024 px uygulama simgesi ve açılış görseli; envanter belgesi. Kod bağlama sonraki görevde. | Sonnet | `tools/pixel/*`, `public/assets/*`, `public/icons/*`, `docs/ART_ASSETS_v0.2_PIXEL.md` | Önizlemeler incelendi; palet ve tuval kurallarına uygun; `manifest.json` güncel; mevcut dosyalar bozulmadı |

### Aşama B: Zaman

| No | Görev | Ajan | Bağımlı | Kabul |
|---|---|---|---|---|
| B1 | **Saat çekirdeği.** `clock`, `TICK`, haftalık adım; garajın ilk üç ayı 3/5/10 dakika; "yalnızca ay başında" kapıları kalkar, kararlar sıradaki haftadan geçerli; `orders` (talimatlar) ve olay kartlarında bir oyun haftası sonra varsayılan seçim; kapalıyken en çok 12 saat akış (VIP 24), sonra "kapalı"; dönüş özeti verisi; saat geri alınırsa yok say; iflas yerine yeniden yapılandırma; kahve molası ve hızlandırma kancaları; tatil modu; 10 yıllık final kalkar. Botlar adım eylemleriyle oynamayı sürdürür. | Opus | A1, A2, A3 | Sahte saatle testler; bot sonuçları zaman değişikliğinden etkilenmez (aynı tohum, aynı sonuç ya da gerekçeli fark); `SAVE_VERSION` artar |
| B2 | **Zaman arayüzü.** "Ayı çalış" düğmesi kalkar; canlı ay ve hafta göstergesi; Talimatlar ekranı; Dönüş özeti; yeniden yapılandırma penceresi; kahve molası; "ofis kapalı" durumu; ay başı kapısının arayüz kopyaları tek seçiciye iner. | Sonnet | B1 | 360/390/430 görüntüleri; ilk 15 dakikada üç ay kapanışı senaryosu |

### Aşama C: Ekonominin kalanı

| No | Görev | Ajan | Bağımlı | Kabul |
|---|---|---|---|---|
| C1 | **E3 teşvikler.** Çalışana yaş, cinsiyet, engellilik alanları; aday havuzu güvenceleri; `incentiveStatus(portfolio, month)`; 2. kat teşvikleri (2 puan prim indirimi ve dört şartı, kadın ve genç istihdamı); 3. kat (engelli kotası ve cezası, İŞKUR stajyeri, asgari ücret desteği, ilave istihdam, KOSGEB girişi). | Opus | B1 | Testler; ölçüm kapısı |
| C2 | **E5 harcama yerleri.** Yan haklar (yemek kartı, sağlık sigortası, servis), sertifikalar, aylık pazarlama bütçesi, itibar yatırımları, KVKK ve ISO 27001 belgeleri, altı ayda bir fırsat kartı. Geri dönüş süreleri kurala uygun. | Opus | C1 | Testler; geri dönüş ölçümü; ölçüm kapısı |
| C3 | **E4 kredi ve bina.** KMH, KOBİ kredisi, yatırım kredisi, KOSGEB; kredi notu 0–1.900; faiz olayları; talimatlar ("KMH kullan", "erken kapat"); 4. ve 5. katta bina satın alma. | Opus | C2 | Testler; binalı ve binasız bot karşılaştırması (ilk iki yıl yavaş, 5. yılda önde, 5. kata en çok 12 ay farkla) |
| C4 | **Ekonomi arayüzü.** Finans ekranında vergi ve enflasyon satırları, Teşvikler paneli (ilerleme çubukları), Krediler paneli, yan haklar ve belgeler, bina satın alma. C1–C3 birleştikçe parça parça. | Sonnet | C1–C3 | Ekran görüntüleri |

### Aşama D: Hedefler ve Kaşe

| No | Görev | Ajan | Bağımlı | Kabul |
|---|---|---|---|---|
| D1 | **Çekirdek.** Şirket değeri seçicisi; beş rakiple sektör sıralaması; her Aralık "Yılın Bordrocusu" töreni; `finale.ts` ve unvanlar kalkar; Kaşe cüzdanı ayrı anahtarda (yeni oyun, yedek ve geri yüklemeden etkilenmez); ~63 başarım kademeli diziler hâlinde, mevcut 13 başarım ilk kademeler. | Opus | C3 | Testler; reklam izleyen oyuncunun bir ayda 150–250 Kaşe kazandığı ölçüm |
| D2 | **Arayüz.** Sıralama ve şirket değeri, tören, başarım ekranı, Kaşe göstergesi. | Sonnet | D1 | Ekran görüntüleri |

### Aşama E: İnsanlar

| No | Görev | Ajan | Bağımlı | Kabul |
|---|---|---|---|---|
| E1 | **Çekirdek.** Çalışan kartı (altı yetenek, uzmanlık, nadirlik, ~40 özellik, gizli özellik); kat kat açılma; aday kaynakları (aylık havuz, yeniden ilan, Kaşe ile yenileme ve acıma sayacı, kelle avcısı, çalışan yaratma); rakip teklifi ve istifa riski; karakterler (Tekir Abi Kaşe ile, Köksal Bey güncellemesi ve vekillik, Nermin Hanım, Cem, Elif, Derya Hanım). `goksel` → `koksal`, `Tekin` → `Tekir`. | Opus | D1 | Testler; nadirlik dağılımı ölçümü; ölçüm kapısı |
| E2 | **Arayüz.** Çalışan kartı, işe alım ekranı, karakter kartları, sahnede adlı karakter sprite'ları ve 5. kat odası (A4 çizimleri bağlanır). | Sonnet | E1, A4 | Ekran görüntüleri |

### Aşama F: Müşteri kazanma

| No | Görev | Ajan | Bağımlı | Kabul |
|---|---|---|---|---|
| F1 | **Çekirdek.** Teklifler bir oyun ayı açık kalan fırsata döner; `negotiate(seed, client, deck, moves)` saf işlevi (kişilik, gizli bütçe, sabır, ikna çubuğu, beş kartlık el, itirazlar); yeni müşteri, Ocak zammı ve yenilemede kullanılır; oyuncu yokken ortalama sonuç (liste −%5); botun pazarlık politikası. | Opus | E1 | Testler; ölçüm kapısı |
| F2 | **Arayüz.** Fırsat hunisi ve pazarlık masası ekranı. | Sonnet | F1 | Ekran görüntüleri; tek elle oynanabilir |

### Aşama G: Mağaza katmanı

| No | Görev | Ajan | Bağımlı | Kabul |
|---|---|---|---|---|
| G1 | **Sağlayıcılar.** `src/platform/` içinde ödüllü reklam, satın alma ve yerel bildirim arayüzleri; sahte sağlayıcılar; reklam noktaları ve günlük sınırlar çekirdekte; paketler ve VIP; makbuz geri yükleme akışı; bildirim zamanlaması (ay kapandı, teklif bekliyor, ofis kapanmak üzere). | Opus | F1 | Testler; sahte sağlayıcıyla uçtan uca akış |
| G2 | **Mağaza ve ayarlar arayüzü, palet temaları.** Kaşe mağazası, VIP, reklam düğmeleri, bildirim izinleri, `recolor.tsx` ile palet temaları. | Sonnet | G1 | Ekran görüntüleri |

### Aşama H: Kapanış

| No | Görev | Ajan | Kabul |
|---|---|---|---|
| H1 | Son denge turu ve `EKONOMI_PLANI.md` sonuç tabloları | Opus | Ölçüm kapısının tamamı |
| H2 | Mobil doğrulama: bütün ekranlar 360/375/390/430; iOS simülatöründe baştan sona oyun; arka plan ve dönüş; açılış süresi ve paket boyutu | Sonnet | `docs/dev/MOBIL.md` kontrol listesi |
| H3 | Temizlik: ölü kod, kopyalar, kullanılmayan çizimler; `MIMARI.md` borç listesi | Opus | `tsc`, `vitest`, `build` |
| H4 | Belgeler: `CLAUDE.md`, alt dokümanlar, mağaza hazırlık listesi (`docs/MAGAZA_HAZIRLIK.md`) | Orkestratör | — |

## Kararlar

| No | Karar | Gerekçe |
|---|---|---|
| K1 | Arayüz sıfırdan yazılmaz; bölünür ve genişletilir. | Keşif: düzen zaten mobil öncelikli, güvenli alan ve `dvh` doğru kullanılıyor. Sorunlar yerel (ölçekleme, büyük dosyalar, küçük hedefler). |
| K2 | Çizimler depodaki Python üreteciyle sürer; dış araç ve hazır paket yok. | Bağımlılık yok, lisans sorunu yok, biçem tutarlı, her şey yeniden üretilebilir. |
| K3 | Sahne tam sayı ölçekle çizilir; kalan alan kenar payı olur. | Kesirli ölçek piksel ızgarasını bozuyor. |
| K4 | Saklama: açılışta oku, bellekten eşzamanlı oku, arkadan yaz. | Capacitor Preferences eşzamansız; çağıranların tamamı eşzamanlı. Bu yol çekirdeği değiştirmez. |
| K5 | Zaman aşaması, kalan ekonomi aşamalarından önce yapılır. | Sonraki bütün mekanikler (teşvik, kredi, fırsat) bir kez ve son tur modeli üzerine kurulur; "ay başında" kapısına göre yazılıp yeniden yazılmaz. |
| K6 | Reklam ve satın alma, arayüzlerin arkasında sahte sağlayıcıyla teslim edilir. | Gerçek sağlayıcı hesap, kimlik ve mağaza ürünü ister; bunlar kullanıcının işidir. |
| K7 | Android projesi üretilir ama bu makinede derlenmez. | JDK ve Android SDK yok; kurulum lisans onayı ister. Doğrulama iOS simülatörü ve Playwright mobil öykünmesiyle yapılır. |
| K8 | Sunucu saati eşlemesi yapılmaz; saat güvenliği yerelde kalır (geri alınan saat yok sayılır, ileri sıçrama 12 saatle sınırlı). | Depoda sunucu yok; plan hesap ve bulutu 1.3'e bırakıyor. |
| K9 | Ajanlar worktree'de çalışır; ana kopya yalnızca birleştirme ve doğrulama içindir. | Paralel ajanların yarım işleri birbirinin derlemesini bozmasın. |
| K11 | Sahne ölçeği CSS pikseline değil **cihaz pikseline** göre tam sayıdır (A6). | CSS pikselinde tam sayı ölçek 390 px'lik telefonda 2. ve 3. katı 1×'e sıkıştırıyor, oda küçük kalıyordu. Telefonlarda DPR 2–3,5; çizim pikseli başına tam sayı cihaz pikseli hem keskin hem ekranı dolduruyor. |
| K10 | Capacitor 8.6 ve resmî eklentileri: `app`, `preferences`, `haptics`, `filesystem`, `share` (A3). Capacitor 9'a geçiş Node 24 ister. | Mağaza paketi için gereken en küçük resmî takım; hepsi `src/platform/` arkasında. Capacitor 9 CLI'ı Node 24 istiyor, bu makinede Node 22 var; 8.6.3 Node 22 ile çalışıyor ve bilinen güvenlik açığını kapatıyor. |
| K12 | Ofis duvarları yükseltilir: duvar, ayakta duran bir karakterin yaklaşık 1,4–1,5 katı olur; tuval yukarı doğru büyür, zemin ve mobilya yerinde kalır (P1). | **Kullanıcı isteği (7 Aralık 2026).** Duvar 42 px, ayakta karakter ~44 px; oda alçak görünüyordu. Hiçbir katta hiçbir telefonda sahne ölçeği küçülmeyecek. |
| K13 | Bütün çizimler çok çözünürlüklü olur (1×, 2×, 3×); çalışma zamanı cihaz ölçeğini bölen en ince takımı seçer (6→3, 4→2, 3→3, 2→2). "Yalnızca çift ölçek" kuralı kalkar (P2). | **Kullanıcı isteği (7 Aralık 2026):** ince piksel yalnızca 2. katta açıktı (`HIRES = {2: 2}`, prototip), diğer katlar ilk hâlindeydi. Tam sayı ölçek şartı korunuyor: yalnızca 2× saklansaydı en yaygın telefonda (DPR 3, 390 px) 3., 4. ve 5. kat tek ölçek (3) aldığı için ya bulanıklaşacak ya üçte bir küçülecekti. 3× takımıyla bu katlarda saklanan piksel = 1 cihaz pikseli olur. |
| K14 | Cihaz ölçeği 5 ya da 7 çıktığında (360 ve 375 px genişlikte DPR 3 telefonlarda garaj; 430 px telefonlarda garaj ve 2. kat; yoğunluğu 2,75, 3,5 ve 4 olan Android'ler) hiçbir takım ölçeği bölmüyor ve kaba 1× takım görünüyordu. Karar: 1. ve 2. kat için 5×, 1. kat için 7× takım da üretilir; böylece sahne küçülmeden ince görünür. Başka bir asal ölçekte (11 ve üstü) sahne, takımı olan en yakın küçük ölçeğe iner. | Sahneyi 5→4 küçültmek 360 px telefonda garajı 327 pikselden 261 piksele düşürüyordu; garaj oyunun ilk saatleri ve en yaygın Android genişliği 360. Kullanıcı ince pikseli açıkça istedi (7 Aralık 2026). |

## Plandan sapmalar

| No | Plan | Yapılan | Gerekçe |
|---|---|---|---|
| S1 | `EKONOMI_PLANI.md`: ekonomi bitince Zaman | Zaman, E2'den hemen sonra | K5 |
| S2 | `MOBIL_GECIS.md` 12: saat sunucuyla eşlenir | Yerel saat güvenliği | K8 |
| S3 | `MOBIL_GECIS.md` 13: Google Play önce | Doğrulama iOS simülatöründe; Android derlemesi kullanıcıya | K7 |
| S4 | Palet temaları mağaza katmanıyla (G) birlikte | Temalar A aşamasında yapıldı; Kaşe ile açılma sonra `src/theme/ownership.ts` üzerinden bağlanacak | Renk değişkenleri hazırdı ve iş ekonomi dosyalarından bağımsızdı |
| S5 | Planda mevduat faizi yok; banka ilişkisi E4'te başlıyor | Kasadaki para politika faizine bağlı mevduat faizi kazanır (E2'ye çekildi) | Ölçüm: taşınma şartları her Ocak endeksleniyor, kasa ise hiçbir şey kazanmıyordu. Vergiyle birlikte 3→4. kat birikimi enflasyon tavanına takıldı (4. kata 181. ay, 5. kata 8/40). Faiz reel olarak hafif eksi kalır; para biriktirmek yatırımdan iyi olmaz |
| S6 | Tasarım 4.13 "kurumsal ve dev müşteriler KVKK ve ISO 27001 belgelerini şart koşar" diyor. Belge şartı kesin kapı olarak uygulanmaz: belge isteyen teklif belgesiz de imzalanabilir, ama daha kötü koşulla (ücret indirimi ya da kayıp riski); belgeyle tam ücret geçerli olur. | "Müşteri sayısı hedef değildir, teklif süzgeci yok" kuralı (kullanıcı kararı): her katta her büyüklükte müşteri gelir, değerlendirmek oyuncuya kalır. |
| S7 | D1, plandaki sıranın (C3 sonrası) önüne alındı ve C2 ile paralel yürüyor. | Kaşe TL satın almadığı için ölçüm kapısını etkilemez; cüzdan, başarım, lig ve tören yeni dosyalarda durur. Çekirdek zincirini sırayla beklemek toplam süreyi uzatıyordu. Çakışma riski `reducer.ts` ve `clockActions.ts` ile sınırlı; birleştirmeyi orkestratör yapar. |
| S8 | "Ay kapandı" ve "teklif bekliyor" bildirimleri yok; yerine ofis kapanmak üzere, kapanış özeti, sorun (yeniden yapılandırma, müşteri kaybı) ve kilometre taşı (tören, taşınma şartı). Yoklukta en çok üç bildirim, sessiz saatler. | Bir ay bir saat sürüyor; ay başına bildirim saat başı bildirim demek. Teklifleri kalıcı talimatlar zaten imzalıyor. Para kazanma kararı: kaybetme korkusuna oynayan bildirim yok. |

Yeni sapmalar buraya eklenir.

## Para kazanma

Plandaki model korunur: tek seferlik paketler, isteğe bağlı ödüllü reklam, VIP. Uygulanırken gözetilen sınırlar:
- Zorunlu reklam (geçiş reklamı, afiş) yok. Reklam her zaman oyuncunun bastığı bir düğmedir ve günlük sınırı vardır. Garajda reklam teklif edilmez.
- Kaşe ile TL satın alınmaz; oyunun ekonomisi parayla aşılmaz. Kaşe zaman, kolaylık, kozmetik ve karakter açar.
- Sandık ve şans kutusu yok. Aday yenilemede olasılıklar ve acıma sayacı ekranda açıkça yazılır.
- Sahte sayaç, sahte indirim, kaybetme korkusuna oynayan bildirim yok. Bildirimler yalnızca oyuncunun açtığı olaylar içindir.
- Satın alınan her şey makbuzla geri yüklenir.

### Araştırma bulguları (7 Aralık 2026)

Bir araştırma ajanı mağaza kurallarını, sektör yazılarını ve geliştirici notlarını taradı. Güven düzeyi her satırda yazıyor; "zayıf" olanlar satıcı yazıları ya da eski tekil örneklerdir.

| Konu | Bulgu | Güven | Kaynak |
|---|---|---|---|
| Ödüllü reklam | Reklam oyuncunun açıkça seçtiği bir şey olmalı, zorlanamaz ve cezasız kapatılabilmeli | Güçlü | Google Play reklam politikası: support.google.com/googleplay/android-developer/answer/9857753 |
| Ödüllü reklam | İyi örneklerde oyuncuların %25–50'si reklam izliyor, izleyen kişi günde 3–8 reklam izliyor; hedef en az %30 ve günde ~4 | Zayıf (2016–17, tekil oyunlar) | blog.kongregate.com/best-practices-in-game-ads |
| Günlük sınır | Önerilen sınırlar: premium para için günde 5, genel olarak 5–10 | Zayıf | docs.crazygames.com/resources/rewarded-ads-deep-dive, developers.facebook.com/docs/games/monetize/best-practices |
| Gelir tahmini | ABD'de ödüllü video eCPM'i ~16–20 dolar (2024 4. çeyrek); **Türkiye için güvenilir rakam bulunamadı**, kaynaklar ABD için bile iki kat ayrışıyor | Zayıf | appodeal.com/the-mobile-ecpm-report-updated-q4-2024-view |
| Satın alma | Geri yüklenebilir satın almalar için "Geri yükle" düğmesi şart; satın alınan oyun parası süresiz olmalı; rastgele ücretli ödülde olasılık önceden gösterilmeli | Güçlü | Apple 3.1.1: developer.apple.com/app-store/review/guidelines |
| Satın alma | Mağazanın ödeme sistemi zorunlu; oyun parası yalnızca alındığı oyunda kullanılır; rastgele ücretli ödülde olasılık gösterilir | Güçlü | Google Play ödeme politikası: support.google.com/googleplay/android-developer/answer/9858738 |
| Fiyat basamakları | Büyük oyunlar 6–8 fiyat basamağı ve ilk alıcıya indirimli başlangıç paketi kullanıyor | Zayıf (satıcı rehberi) | unity.com/resources/in-app-purchases-guide |
| Rıza ve gizlilik | AEA, Birleşik Krallık ve İsviçre'de kişiselleştirilmiş reklam için onaylı rıza platformu şart (Google UMP bunu karşılar); iOS'ta izleme varsa ATT izni; uygulama içinden erişilen gizlilik politikası; mağaza veri formları reklam SDK'sını da kapsar | Güçlü | support.google.com/admob/answer/10113207, developers.google.com/admob/ios/privacy/gdpr, Apple 5.1.1–5.1.2, support.google.com/googleplay/android-developer/answer/10144311 |
| Türkiye | KVKK: kişisel veri işleniyorsa aydınlatma metni; reklam SDK'sı için ayrı açık rıza; Kurul, zorunlu kampanya bildirimine karşı ve tür bazında izin öneriyor | Orta (Kurul duyurusu ve hukuk bürosu yazısı) | kvkk.gov.tr/Icerik/8578, oner.av.tr/mobil-uygulama-web-sitesi-yasal-metinler |
| Türkiye | Haberlere göre 5651 sayılı Kanun değişikliğiyle 1 Kasım 2026'dan itibaren oyun içi satın almada ebeveyn onayı ve yaş derecelendirmesi yükümlülüğü geliyor | **Doğrulanmadı** (ikincil haber; Resmî Gazete metni okunmalı) | capital.com.tr, "Türkiye'de oyun sektörüne yeni regülasyon dalgası" |
| Çevrimdışı sınır | Sınırın (12 ya da 24 saat) elde tutmaya etkisi için güvenilir veri yok; iyi örnekler sınırı oyuncuya açıkça söylüyor | Veri yok | gdcvault.com/play/1022066, pocketgamer.biz (Egg, Inc. yazısı) |
| Bildirim | Bildirim gönderen oyunlar daha iyi elde tutuyor; sıklık ve izin zamanı için güvenilir veri yok | Zayıf (ikinci el) | business.mistplay.com/resources/mobile-game-retention-benchmarks |
| Mağaza görselleri | iOS simgesi 1024×1024, saydamlık yok; ekran görüntüleri oyunu oynanırken göstermeli | Güçlü | Apple 2.3.3, developer.android.com/distribute/google-play/resources/icon-design-specifications |

**Bulunamayanlar:** Türkiye eCPM'i, TL fiyat basamakları ve vergi, reklamsız paket fiyatlaması, kumbara ve sezon bileti dönüşümü, dikey tek el arayüz kalıpları için kaynak.

**Bu bulgulardan çıkan uygulama kararları:**
1. Plandaki günlük reklam sınırları korunur (Kaşe için 6, hafta atlama için 4, dönüş özeti 2× günde 1); bulunan aralıkla (günde 5–10) uyumlu.
2. Kaşe süresizdir ve yalnızca bu oyunda harcanır; hiçbir yerde sona erme tarihi yok.
3. VIP tüketilmeyen (kalıcı) üründür; mağaza ekranında "Satın alımları geri yükle" düğmesi her zaman görünür.
4. Aday yenilemede nadirlik olasılıkları ve acıma sayacı ekranda yazar (Kaşe ile yapılan rastgele sonuç, olasılık gösterme kuralına girer).
5. Çevrimdışı sınır oyuncuya açıkça söylenir ("Ofis 12 saat sonra kapanır").
6. Bildirim izni ilk açılışta değil, 3. ay kapanınca istenir (tasarımdaki gibi); bildirimler tür bazında açılıp kapanır ve "ofis kapandı" bildirimi günde en çok bir kez gider.
7. Reklam sağlayıcısı bağlanırken rıza akışı (UMP, gerekirse ATT) ve Türkçe–İngilizce gizlilik politikası zorunlu iş olarak `docs/MAGAZA_HAZIRLIK.md` dosyasına yazılır; hukuki inceleme kullanıcıya bırakılır.
8. Oyun çocuklara yönelik olarak işaretlenmez; yaş derecelendirme formları ve Türkiye'deki yeni düzenleme kullanıcının kontrol listesindedir.

## Günlük

- 7 Aralık 2026: Keşif bitti, kurallar ve plan yazıldı, `mobil-v1` dalı açıldı.
- 7 Aralık 2026: A4 birleşti. 5. kat çizimi `S7_` ön ekiyle, altı adlı karakter (ikişer kare, büst, şerit), 1024 px simge, uyarlanabilir simge katmanları, 2732 px açılış görseli, `check_assets.py`. Karakter konumları `manifest.json` içinde `characters` altında. Açık: Android 13 tek renk simge katmanı yok; 4. ve 5. katta ayakta duranlar sol önde sıkışık (E2 arayüz görevinde konumlar gözden geçirilecek).
- 7 Aralık 2026: A3 birleşti. `src/platform/` (saklama, yaşam döngüsü, titreşim, yedek dosyası), Capacitor 8.6 (K10), `ios/` (SPM) ve `android/` projeleri. iOS simülatöründe açılış ve kayıt kalıcılığı kanıtlandı (dokunma sürülemedi; `VITE_NATIVE_PROBE=1` derlemesiyle gerçek saklama yolu sınandı). Android derlenmedi (K7). Açık: `App.tsx` içinde yedek dışa/içe aktarma `files.saveBackup`/`files.pickBackup` ile bağlanacak ve `storage.onWriteError` dinlenecek (A2 birleşince küçük görev).
- 7 Aralık 2026: A2 birleşti. `App.tsx` 188 satır; akış `src/app/`, ofis sekmesi `src/home/`; sahne tam sayı ölçekle (dar ekranda iki yandan eşit kırpma, kesirli ölçek yok; `src/sceneFit.ts`); Pixelify Sans pakette; bütün hedefler en az 44 px (`tools/screens/targets.mjs` denetler); yatay ve masaüstü düzeni silindi; bütün renkler `:root` değişkenlerinde; gizliyken animasyon duruyor. 371 test. Açık: 4. katta 360 px'te soldaki ad etiketi (Tekir Abi) kenarda kırpılıyor; E2 arayüz görevinde konumlar düzeltilecek.
- 7 Aralık 2026: A5 (yedek akışını platforma bağlama) ve G2a (palet temaları) A1 ile paralel başladı. G2a öne çekildi: renk değişkenleri hazır ve ekonomi dosyalarına dokunmuyor.
- 7 Aralık 2026: A5 ve G2a birleşti (401 test). Temalar: Varsayılan, Gece, Sepya, Nane, Gün batımı; seçim `payroll-tycoon.theme` anahtarında; tema CSS'i `npm run themes` ile üretilir. Açık (H2'de bakılacak): Gece temasında sahne ad etiketlerinin okunurluğu zayıf; varsayılan dışı temada soğuk açılışta sahne katmanları bir an boş kalıyor; 2. ve 3. kat temalı görüntülere bakılmadı.
- 7 Aralık 2026: A1 ilk teslim geri gönderildi. Kod iyi, ama ölçüm kapısı 4. ve 5. katta tutmuyor (19/67/181/257, 5. kata 8/40) ve bazı ekranlar ilk yıl fiyatını gösteriyor. İstenenler: `mobil-v1` ile birleşme, fiyat etiketleri için tek fiyat işlevi, mevduat faizi (S5) ve taşınma şartlarının yeniden ayarı, 4. katta ücret gecikmesi riskinin ölçümü.
- 7 Aralık 2026: G1a birleşti (432 test). `notifications` (gerçek: `@capacitor/local-notifications` 8.3), `ads` ve `purchases` arayüzleri; üretimde varsayılan sağlayıcı `none`; test sağlayıcıları yalnızca geliştirme ya da `VITE_STORE_MODE=test` derlemesinde ve ayrı parçada. Gerçek reklam ve mağaza bağdaştırıcısı `ADS_ADAPTERS` / `PURCHASE_ADAPTERS` kayıtlarına eklenir (`docs/MAGAZA_HAZIRLIK.md`). Doğrulanamayan: iOS bildirim izni penceresi ve gerçek bildirim (simülatörde dokunulamıyor), Android derlemesi. Açık: bildirim küçük simgesi yok. G1'in kalanı (reklam noktaları, günlük sınırlar, paketler, VIP, bildirim zamanlaması) Kaşe cüzdanından (D1) sonra.
- 7 Aralık 2026: E2a (5. kat odası, Tekir Abi ve Köksal Bey sprite'larının sahneye bağlanması) A1 ile paralel başladı.
- 7 Aralık 2026: E2a birleşti (437 test). 5. kat ana ofisi `S7_` çizimiyle; Tekir Abi `Tekir` sprite'larıyla (eski `Tekin` dosyaları silindi); Köksal Bey kendi sprite'ı ve büstüyle; ad etiketleri görünür pencereye sıkıştırılıyor (`src/sceneTags.ts`); ayakta duran yeni karakter eklemek `src/cast.ts` içinde bir satır. Açık: yazılım ve şube görünümleri hâlâ 4. kat çizimini kullanıyor; `?gallery` tarayıcıda açılıp bakılmadı.
- 7 Aralık 2026: A6 (cihaz pikseline göre tam sayı ölçek, K11) başladı.
- 7 Aralık 2026: A6 birleşti (443 test). Sahne ölçeği cihaz pikseline göre tam sayı (`max(ceil(dpr), min(floor(W·dpr/minW), floor(H·dpr/h)))`); çizim cihaz pikseli cinsinden yerleşir ve `scale(1/dpr)` ile gösterilir. 390 px, DPR 3'te 2. kat ekranın %70'inden %93'üne çıktı; 412 px, DPR 2,625'te bütün katlar %93–100. 2. kat (çift çözünürlük) yalnızca çift ölçek alır. Açık: ad etiketi metni kendi genişliğinin yarısı kadar kaydırıldığı için cihaz pikselleri arasına düşebiliyor (yalnızca metin); geliştirme galerisindeki `GearDesk` hizalanmadı.
- 7 Aralık 2026: A1 ikinci teslimde kabul edildi ve birleşti (469 test). E2: tohumlu enflasyon yolu (`src/inflation.ts`), Ocak'ta asgari ücret ve maaşlar, Temmuz ara zammı kartı, %22 kurumlar vergisi (2. kattan), kıdeme göre tazminat, iki haftalık yıllık izin, mevduat faizi ve `policyRate` (`src/bank.ts`, S5), tek fiyat listesi (`src/prices.ts`; eylem ve etiket aynı işlevi çağırır), tek gider formülü (`src/portfolio/costs.ts`). `SAVE_VERSION` 3. Ölçüm (40 tohum): varış 18/60/120/202 (hedef 16/60/112/235), 5. kata 40/40, iflas 0, moral 76,6. Asıl yavaşlama nedeni bot hatasıydı: teklifleri ilk yıl ücretiyle değerleyip bu yılın maaşıyla karşılaştırıyordu. Reel taşınma şartları: 638 bin / 6,51 mn / 59 mn / 350 mn TL. Ücret gecikmesi ölçümü: Ocak'ta hiç reel zam istemeyen 40/40, müşterilerin yarısını unutan 38/40, hiç güncellemeyen 12/40 oyunda 5. kata varıyor; iflas yok, endeks maddesi eklenmedi. Açık: 5. katta canlı marj ~%60 (büyük kasanın faizi işletme gelirine sayılıyor; E4 kredilerle yeniden ölçülecek); 2. kata varış iki tepeli (12. ya da 18. ay, Ocak artışından önce yetişip yetişmemeye göre); yeni etiketlerin ekran görüntüsüne bakılmadı (C4'te).
- 7 Aralık 2026: B1 (saat çekirdeği) ve A7 (yerel simge ve açılış görseli) başladı.
- 7 Aralık 2026: Para kazanma ve benzer oyunlar araştırması bitti; bulgular ve sekiz uygulama kararı "Para kazanma" bölümünde.
- 7 Aralık 2026: A8 (Sonnet, `mv1/a8-theme-polish`) başladı: A aşamasından kalan tema ve sahne açık maddeleri (Gece temasında ad etiketi kontrastı, soğuk açılışta boş sahne katmanı, temalı 2. ve 3. kat denetimi, ad etiketinin cihaz pikseline oturması, geliştirici galerisi, yazılım ofisi ve şube görünümlerinin çizimi). B1 ve A7 ile dosya çakışması olmayacak şekilde sınırlandı.
- 7 Aralık 2026: **A7 birleşti.** `npm run store-art` tek komutla iOS simgesi (alfasız 1024), lacivert açılış ekranı ve piksel logosu, Android uyarlanabilir/tek renk/eski simgeler, Android 12 açılış simgesi, bildirim küçük simgesi (`ic_stat_payroll`) ve PWA maskelenebilir simgesini üretir; iki çalıştırma bayt bayt aynı. Kabuk arka planı kremden laciverde döndü (açılışla ilk boyama arasında başka renk görünmesin diye). Doğrulama: `tsc`, 469 test, derleme, çizim denetimi; iOS simülatöründe açılış ekranı ve ana ekran simgesi görüntüyle doğrulandı. Açık kalanlar: Android hiç derlenmedi (simge, açılış, bildirim simgesi cihazda sınanmadı); `SystemBars.style: LIGHT` lacivert üst çubukta koyu durum simgeleri veriyor, H2 mobil kalite turunda düzeltilecek; imzasız simülatör derlemesi kara açılış ekranı gösteriyor (kurmadan önce `codesign --force --sign -` gerekli, `docs/dev/PIXEL_ART.md` içinde yazılı). Mağaza ekran görüntüleri, Play öne çıkan görseli, açıklama metinleri ve gizlilik politikası adresi kullanıcının işi (`docs/MAGAZA_HAZIRLIK.md`).
- 7 Aralık 2026: **A8 birleşti.** Ad etiketleri artık tema değişkeniyle (`--tag-bg`, `--tag-text`) her temada AA kontrastında ve tam cihaz pikselinde (`src/NameTag.tsx`); varsayılan temada etiket yarı saydam griden opak koyu hapa döndü. Soğuk açılışta temalı katman hazır olana dek özgün çizim gösterilir (boş oda yok, yerleşim kayması yok). Gece temasının sahne tonu düzeltildi (2. ve 3. katta sıcak renkler pembeye kayıyordu). Geliştirici galerisi temada okunur, `GearDesk` cihaz pikseline oturur. Yazılım ofisi ve şube görünümleri zaten kendi çizimlerini (`S5_`, `S6_`) kullanıyormuş; açık madde yanlıştı, kapandı. Ekran araçları yenileme penceresinin yeni metnini izliyor. Doğrulama: `tsc`, 469 test, derleme; orkestratör Gece 1., 2., 4. kat ve varsayılan 1., 2. kat görüntülerine baktı. Açık kalanlar (H2 ve H3 için): Gece temasında birincil düğme mercan rengine dönüyor ve "Müşteri bordroları değişti" penceresindeki satır metinleri soluk; `src/OfficeScene.tsx` 383 satır (300 sınırının üstünde, bölünecek); `tools/screens/office.mjs` art arda çok temada bazen zaman aşımına düşüyor; `finale-report` ekran senaryosu bozuk (B1 finali kaldırınca senaryo da değişecek); 2. kat 390 px DPR 2 ekranda genişliğin %70 kadarını dolduruyor (çift ölçek kuralı).
- 7 Aralık 2026: A9 (Sonnet, `mv1/a9-dark-polish`) başladı: koyu temada arayüz kontrast denetimi (birincil düğme rengi, bildirim satırları ve bulunacak diğerleri), durum çubuğu simgelerinin temaya göre açık/koyu olması (`src/platform/systemBars.ts`), `OfficeScene.tsx` dosyasının 300 satır altına bölünmesi, `office.mjs` zaman aşımı. H2 ve H3 listesinden öne çekildi çünkü B1 ile dosya çakışması yok ve çekirdek zinciri B1 bitene kadar bekliyor.
- 7 Aralık 2026: Kullanıcı iki istek ekledi: ofis duvarları yükselsin; karakter, ofis ve eşyalar eskiden denenen ince pikselle çizilsin. İki ayrı ajan başladı: **P1** (Sonnet, `mv1/p1-tall-walls`, K12) ve **P2** (Opus, `mv1/p2-fine-pixels`, K13). İkisi de üreteci ve aynı PNG'leri değiştirdiği için sahiplik ayrıldı: P1 duvar geometrisi, tuval boyu ve `VIEW`; P2 çözünürlük hattı, dosya düzeni ve seçim kuralı. Önce P1 birleşir; P2 `mobil-v1` dalını alıp bütün çizimleri yeniden üretir.
- 7 Aralık 2026: **B1 birleşti** (Opus, 9 commit). Zaman çekirdeğe yalnızca `TICK{now}` ile girer; saat kipinde `WORK_WEEK`/`NEXT_MONTH` reddedilir (`CLOCK_RUNNING`), botlar, testler ve `&speed` verilmeyen `?scenario=` adım kipinde kalır. Yeni eylemler: `TICK`, `APP_PAUSE`, `APP_RESUME`, `COFFEE_BREAK`, `AD_SKIP`, `FINISH_MONTH`, `START_VACATION`/`END_VACATION`, `CLAIM_AWAY_BONUS`, `ACK_AWAY_SUMMARY`, `ACK_RESTRUCTURE`, `SET_ORDERS`, `SET_VIP`. Bir ay bir saat; garajın ilk üç ayı 3/5/10 dakika; program %10, kendi program %20 (+modül başına %5), VIP %25 kısaltır. Ofis 12 saat (VIP 24) sonra kapanır. Bekleyen olay kartı, yenileme ve Ocak ücreti varsayılan seçimini ortak kuraldan alır (`src/defaultChoices.ts`). İflas ve 10 yıllık final kalktı; yerine yeniden yapılandırma (`src/portfolio/restructuring.ts`) ve saf `companyValue` seçicisi. `SAVE_VERSION` 4.
  - Doğrulama (orkestratör): `tsc` temiz, 482 test, derleme (ana paket 676,7 kB; 700 kB sınırına yaklaştı, B2 ekranları gerektiğinde yüklenen parçalara bölecek), `npm run screens` taşma ve 44 px denetimi temiz, tarayıcıda `&speed=60` ile ayın kendiliğinden kapandığı izlendi.
  - Ölçüm kapısı: varış medyanları 18/60/124/202 (hedef 16/60/112/235, hepsi ±%20 içinde), 40/40 beşinci kata ulaşıyor, akıllı bot 0 yeniden yapılandırma, 120. ayda moral 79,3. 4. kat medyanı 120'den 124'e kaydı (taşınma haftasında yarım kapasite ve mesainin en yoğun plana göre faturalanması; ayrı ölçülmedi, H1'de bakılacak).
  - Hiç karar vermeyen oyuncu (60 ay, 40 tohum, 10 saatte bir bakıyor): takılma yok, 0/40 yeniden yapılandırma, medyan kasa 4,49 mn TL, garajda kalıyor; yönetilen bot aynı sürede 18 mn TL ve 40/40 ikinci katta.
  - Bırakılan bağlantı noktaları: `FINISH_MONTH` ve `START_VACATION` ödemeyi `paid` bayrağıyla alıyor (Kaşe cüzdanı D1'de bağlanacak); `SET_VIP` yalnızca bayrak (G1); yeniden yapılandırma borcu E4 kredilerine bağlanacak (C3); reklam yerleşimleri `away-bonus` ve `week-skip` (G1).
  - B2'ye kalan arayüz: Talimatlar ekranı, tatil ve ayı bitirme düğmeleri, VIP göstergesi, "ofis kapalı" durumu. Orkestratörün gördükleri: her ay başında açılan "Müşteri bordroları değişti" penceresi saat akarken ekranı kapatıyor (engellemeyen bir bildirime dönmeli); 5. ayda oturan karakterin başı görünmüyordu (denetlenecek); debug hızında kalan süre oyun saatiyle yazılıyor.
  - Not: B1 commit imzaları "Claude Opus 5.5" (ajanın kendi modeli); birleştirme commit'leri orkestratörün imzasını taşır.
- 7 Aralık 2026: B2 (Sonnet, zaman arayüzü) ve C1 (Opus, E3 teşvikler) başladı.
- 7 Aralık 2026: **P1 birleşti** (kullanıcı isteği, K12). Duvar 42 px yerine 64 px (ayakta karakterin 1,45 katı; 56 ve 60 da denendi, alçak kaldı). Bütün tuvaller üstten 22 satır büyüdü: 240×182, 290×210, 346×242, 390×260; zemin, mobilya ve karakter katmanları eski görüntünün 22 satır aşağı kaymış hâliyle birebir aynı (351 katman karşılaştırıldı). Kapılar insan boyunda kaldı, pencereler uzadı, duvar süsleri göz hizasında; üst duvara koyu bant ve korniş eklendi. Hiçbir katta hiçbir cihazda (360@3, 390@3, 430@3, 412@2,625, 390@2) cihaz ölçeği küçülmedi. Doğrulama (orkestratör): çizim denetimi, `tsc`, 482 test, derleme; 1., 2., 4. ve 5. kat görüntülerine bakıldı. Açık kalanlar: 2. katta sağ duvarın üstü hâlâ sade; S7 paleti 177/180 renkte, sınıra yakın; `public/sw.js` önbellek sürümü P2 ile birlikte artacak. P2 ajanına `mobil-v1` dalını alıp bütün çizimleri yeniden üretmesi söylendi.
- 8 Aralık 2026: **A9 birleşti** (Sonnet, 5 commit ve `mobil-v1` birleştirmesi).
  - Gece teması: ton dönüşümü amber ile mavi arasında karıştırırken ara renkler mor ve macentadan geçiyordu (ay düğmesinin "sıkışık" hâli mercan görünüyordu). `src/theme/tone.ts` içine `snapHue`, `resistFrom`, `maxSat` eklendi: sıcak renkler sıcak kalır, soluk kremler canlı laciverte dönmez. Ay düğmesi artık her temada aynı anlamı taşır (yeşil rahat, turuncu sıkışık, kırmızı aşım; testle sabit). Perdeler (scrim) koyu temada koyu kalır.
  - Kontrast tabanları (`FLOORS`, `src/theme/themeCss.ts`): varsayılan paletin AA'yı kıl payı kaçıran sekiz çifti varsayılan dışındaki dört temada otomatik yükseltilir. Varsayılan tema görünümü değişmesin diye olduğu gibi bırakıldı (rozet metni beyaz üstü mercan 2,26; diğerleri 4,04–4,44); liste `docs/dev/PIXEL_ART.md` içinde. Yeni araç: `tools/screens/contrast.mjs` (`CONTRAST=1 THEME=<id> npm run screens`).
  - Durum çubuğu: `src/platform/systemBars.ts`; tema uygulanırken simge rengi `isDarkTheme(theme)` ile seçilir (yeni bayrak yok, `themeColor`dan türetilir). Capacitor stili arka plana göre adlandırıyor (`LIGHT` = açık zemin, koyu simge); eşleme testle sabit.
  - `src/OfficeScene.tsx` 205 satır; parçalar `src/scene/` altında (`art.tsx`, `People.tsx`, `Figures.tsx`, `types.ts`). P1'in baş hizası (`HEAD_ORIGIN` +22) `src/scene/art.tsx` içine taşındı.
  - `office.mjs` artık beklemeyle değil sayfayı yoklayarak durulur; temalı koşularda sapma yok.
  - Doğrulama (orkestratör): `tsc` temiz, 496 test (43 sn), derleme (ana paket 677,3 kB), beş katın varsayılan ve Gece görüntüleri 390@3'te hizalı, başlar yerinde.
  - Açık: durum çubuğunun iOS simülatöründe görüntüyle doğrulanması yapılamadı (makine aşırı yüklüydü: üç simülatör açık kalmıştı, yük ortalaması 350; orkestratör kapattı). H2'de `VITE_NATIVE_PROBE=1 VITE_NATIVE_PROBE_THEME=gece` ile bakılacak. "Teklif" çipi etiketi bütün temalarda 3,85–4,1 (opaklık .85); varsayılan temadaki yakın ıskalar H2'de karara bağlanacak.
  - Ders: ajanlar simülatörü ancak tek tek ve sırayla kullanmalı; açtığını kapatmalı. Yük altında `balance.test.ts` zaman aşımı gerçek bozulma değil (sakin makinede 43 sn).
- 8 Aralık 2026: **P2 birleşti** (Opus, kullanıcı isteği, K13). Her çizim 1×, 2× ve 3× takımlarda var (`public/assets/`, `x2/`, `x3/`; takım başına 391 dosya). Çalışma zamanı boyutu eskisi gibi seçer, sonra ölçeği bölen en ince takımı alır (`pickResolution`, `src/sceneFit.ts`); "yalnızca çift ölçek" kuralı kalktı, hiçbir kat küçülmedi (2. kat 390@2 ve 430@3'te büyüdü).
  - Geometri (duvar, zemin, mobilya, pencere, ekran, klavye) her çözünürlükte yeniden çizilir; yüzler çözünürlüğe göre çizilir (kaş, parlak nokta, gülümseme); gövde, saç ve küçük eşyalar büyütücüyle (2× EPX, 3× Scale3x) gelir, yeni renk eklemez, tema boyaması aynen çalışır. Katmanlar opak sınırlarına kırpıldı (`src/art/artRects.ts`, üretilir); kırpma olmasa 5. kat 3×'te ~370 MB tutardı, şimdi en kötü durumda 17 MB.
  - Boyut: 161 + 330 + 528 = 1130 KB (bütçe 2 MB). Ana paket 689,5 kB (sınır 700; B2'nin parçalara bölmesi artık şart). `public/sw.js` önbelleği v3.
  - Doğrulama (orkestratör): `tsc` temiz, `check_assets.py` geçti, 503 test (38 sn), derleme; `office.mjs` 390@3, 360@3 ve 430@3'te 15 görüntü, hizalama ve takım denetimi temiz; 4. kat, garaj ve Ekip sekmesi görüntülerine bakıldı.
  - Tema boyaması 5. kat 3×'te ~360 ms (hedef ~300 ms; 4× yavaşlatılmış işlemcide). Kabul edildi: tema değişiminde bir kez çalışır, eski kopya o sırada ekranda kalır. H2'de gerçek cihazda bakılacak.
  - Açık: cihaz ölçeği 5 ve 7 olan telefonlarda 1. ve 2. kat kaba 1× takımla kalıyor (K14); **P3** bunu kapatacak. Şube (S6) görünümü senaryoda olmadığı için görüntüyle karşılaştırılmadı (üretiliyor ve denetleniyor). iOS simülatör turu H2'de.
- 8 Aralık 2026: P3 (Opus, P2 ajanının devamı, `mv1/p3-prime-scales`) başladı: K14.
- 8 Aralık 2026: **B2 birleşti** (Sonnet, 6 commit). Zaman arayüzü: ay şeridi canlı ("N. hafta · Ay sonuna X dk", saniyede en çok bir güncelleme, arka planda durur), "Gelişmeler" akışı (çan çipi, okunmamış rozeti, `src/app/feed.ts`, kendi anahtarı `payroll-tycoon.feed`), kendiliğinden açılan pencere yok kuralı (olay kartı ve yenileme "Varsayılan N dk sonra uygulanır" çipi olur; yalnızca dönüş özeti, yeniden yapılandırma ve taşınma kendiliğinden açılır), ay kapanış kartı (9 sn, titreşim), dönüş özeti (büyük net, kapanan ay, kararlar, 2× reklam yalnızca 2. kattan), "Ofis kapalı" durumu, Talimatlar ekranı (Profil ve özetten), kahve molası ve reklamla hafta atlama, yeniden yapılandırma penceresi. "Ay başı" kapı metinleri tek yardımcıya (`src/game/timeView.ts`) taşındı. Ekranlar gerektiğinde yüklenen parçalara bölündü (`src/app/lazy.tsx`).
  - Doğrulama (orkestratör): `tsc` temiz, 515 test (38 sn), derleme; ana paket 569,0 kB (P2'nin kırpma tablosuyla; B2 kendi ağacında 556,9 ölçtü; sınır 700). `first-session.mjs` sahte saatle baştan sona geçti (18 görüntü); ajan gerçek saatle 181. saniyede ilk ayın kendiliğinden kapandığını ölçtü.
  - Geri gönderilenler (**B2b**, `mv1/b2b-stage-stable`): (1) sahne boyutu arayüz durumuna göre sıçrıyor: kahve düğmesi, ipucu çipi ve kapanış kartı sahnenin yüksekliğini yiyor, 390×740@2'de garaj 294 pikselden 195 piksele iniyor ve kart kaybolunca geri büyüyor. Kural: sahne kutusunun boyutu yalnızca kat ve ekran boyutuna bağlıdır; geçici ve isteğe bağlı her şey sahnenin üstüne biner ya da sabit yükseklikli yuvada durur. (2) Kahve ve reklam tek "Hızlandır" düğmesi ve alt sayfası olur (ileride ayı bitirme ve tatil de buraya gelir). (3) Kapanış kartının süre çubuğu zararda kırmızı. (4) Ofis kapalıyken bekleyen çipler gizlenir. (5) Dönüş özetinde uzun müşteri listesi kısalır. (6) `ClientsScreen.tsx` 300 satır altına iner. (7) Betikler sabit bekleme yerine sayfayı yoklar.
  - Çekirdeğe kalanlar (C1 birleşince küçük bir çekirdek işiyle): saat dışı her eylem oyuncuyu "burada" sayıyor (otomatik onaylar kapalı ofisi açabiliyordu; arayüz şimdilik göndermiyor); ofisin ne zaman kapandığı dönüş özetine yazılmıyor (arayüz `closesAt`ten çıkarıyor); oyuncu bakarken uygulanan varsayılan seçimler özete girmiyor (akış arayüzde tamamlıyor).
  - Başsız kurucu yeniden üretilemedi (5. ay boyunca 2 saniyede bir örneklendi). Olası yol: `useTinted` ilk boyama bitene dek, boyama başarısız olursa da kalıcı olarak hiçbir şey çizmiyor; P3'e boyasız katmana düşme olarak verildi.
  - Açık: `TeamScreen.tsx` 491 satır (E2'de yeniden yazılacak, o zaman bölünür). B2 commit imzaları "Claude Sonnet 5.5".
- 8 Aralık 2026: **C1 birleşti** (Opus, 8 commit): E3 SGK ve devlet teşvikleri çekirdeği. Tek saf işlev `incentiveStatus(pf, month, opts)` (`src/portfolio/incentives.ts`); ay kapanışı, tahmin, bot ve arayüz onu çağırır. Bütün teşvikler otomatiktir (başvuru eylemi yok; `TICK` altında kendiliğinden işler). 2. kat: 2 puanlık prim indirimi (kendi bordromuz + zamanında prim + borç yok + yasak yok), kadın ve genç istihdamı. 3. kat: asgari ücret desteği, engelli istihdamı ve 50 kişiden itibaren kota cezası, İŞKUR stajyeri ve mezunu, ilave istihdam; KOSGEB yalnızca satır (C3 bağlar). "Sigortasız deneme süresi" kartı: 3 aylık prim kasaya girer, her ay %15 denetim; yakalanırsa 12 ay yasak, son 12 ayın teşvikleri geri ödenir, itibar −10. Yeni alanlar: çalışan ve adayda `born`, `disabled`, `iskur`, `extra`; portföyde `ownPayroll`, `informal`, `incentiveBan`; raporda `staff`, `incentives`. `SAVE_VERSION` 5.
  - Kararlar: cinsiyet saklanmaz, addan gelir (`bodyOfName`); çalışanın beden tipi değiştirilemez (`BODY_FIXED`). Kurucu sayılmaz. Emeklilik yok. Teknopark, Ar-Ge, bölgesel ve ihracat teşvikleri kapsam dışı.
  - Ölçüm kapısı (ajan, 40 tohum, 260 ay): varış 18/59/115/192 (hedef 16/60/112/235 ±%20; önce 18/60/124/202), 40/40 beşinci kat, 0 yeniden yapılandırma, 120. ayda moral 75,5, 5. katta 12 saatlik tek `TICK` 67,6 ms. Teşvik neti brüt maaş + işveren priminin %2,3 (2. kat), %4,4 (3.), %3,4 (4.), %3,1 (5.) kadarı. Teşvik kapalıyken varışlar E3 öncesiyle aynı.
  - Doğrulama (orkestratör): `tsc` temiz, 540 test (41 sn), derleme (ana paket 580,3 kB). `npm run balance` birleşik ağaçta yeniden koşturuldu (sonuç aşağıdaki girdide).
  - Riskler: 5. kat varışı 192, alt sınır 188'e yakın (C2 ve C3 izleyecek, H1'de ayarlanır). Genç istihdamı 2. katta neredeyse hiç tutmuyor (3–4 kişilik ekipte 3 genç gerekiyor; H1). C1 commit imzaları "Claude Opus 5.5".
- 8 Aralık 2026: **C2** (Opus, `mv1/c2-spending`: E5 harcama yerleri çekirdeği; ayrıca B2'nin bulduğu iki saat düzeltmesi: edilgen onaylar "burada" sayılmaz, ofisin kapanış anı özete yazılır) ve **C4a** (Sonnet, `mv1/c4a-incentives-ui`: Teşvikler paneli, rapor ve tahmin satırları, aday ve çalışan etiketleri, taşınma kartı, E2 vergi ve enflasyon satırlarının kontrolü) başladı. Belge şartı için S6.
- 8 Aralık 2026: `npm run balance` birleşik ağaçta (A9, P2, B2 ve C1 sonrası) orkestratörce koşturuldu: varış 18/59/115/192, 40/40 beşinci kat, akıllı bot 0/40 yeniden yapılandırma, 120. ayda moral 75,5, canlı marjlar 36,1/25,9/30,7/32,8/60,8, hiç karar vermeyen oyuncu 0/40 yeniden yapılandırma, 5. katta 12 saatlik `TICK` medyan 75 ms. Ajanın ölçümüyle aynı.
- 8 Aralık 2026: **P3 birleşti** (Opus, K14). 1. kat için 5× ve 7×, 2. kat için 5× takım eklendi (89 ve 39 dosya; toplam çizim 1410 KB, bütçe 2 MB). Gövde ve saç genelleştirilmiş EPX ile büyür (`pixlib.corner_cell`; `recolor.tsx` aynı kuralı izler, hücre hücre eşlik testi var). `pickResolution(d, level)` kata göre seçer; hiçbir ince takım ölçeği bölmüyorsa ölçek bir alttakine iner (`withFineSet`: 2. kat 7→6, 3–5. kat 5→4, 11→10; denenen sekiz telefonda hiç olmuyor, yalnızca tablet genişliğinde). `office.mjs` artık ölçek 1'in üstünde 1× takımı hata sayar.
  - Sekiz telefonluk tablo (360×780@3, 375×812@3, 390×844@3, 393×852@2,75, 412×915@2,625, 412×915@3,5, 430×932@3, 360×800@4; beş kat): hiçbir hücre 1× değil. Bellek en kötü 22 MB (2. kat 5× + temalı kopya); Gece boyaması 270–355 ms.
  - Boyalı katmanlar (baş, saç, gövde) boyama hazır değilken ya da başarısız olduğunda boyasız çizimi gösterir (`tintedSource`); iOS'ta tuval belleği dolunca dönen boş `data:,` sonucu artık hata sayılır. "Başsız kurucu"nun en olası nedeni buydu; eski kodda kırılan iki test eklendi. Yan etki: boyama bitmeden ilk karede baş varsayılan renklerle görünebilir.
  - Garajın sağ duvar ucu (P1'den kalan hata: zemin çizgisini aşan koyu sütun) her takımda düzeldi. `public/sw.js` v4.
  - Doğrulama (orkestratör): `tsc` temiz, `check_assets.py` geçti, 546 test (43 sn), derleme (ana paket 581,1 kB); 360×740@3, 430×932@3 ve 360×800@4'te garaj ve 2. kat görüntüleri hizalı, garaj 360'ta 5× takımla ince.
  - Açık: `src/recolor.tsx` 705 satır (H3'te bölünecek). 2. kat 430@3'te odanın sol ve sağ uçları ekran kenarında birkaç piksel kesiliyor (P2 öncesinden; H2). Görünüm notu: DPR 3 telefonlarda 3–5. katlar ve asal ölçekli durumlar saklanan piksel başına 1 cihaz pikseliyle çiziliyor; bu, kullanıcının beğendiği 2× görünümden daha ince, neredeyse çizgisel. Tek kuralla (`pickResolution`) ayarlanabilir; kapanış raporunda kullanıcıya sorulacak.
- 8 Aralık 2026: **C4a birleşti** (Sonnet, 4 commit): Teşvikler paneli (İşletme sekmesi; kapalı satırda ad, tutar, kişi; açınca şartlar ilerleme çubuğuyla; ön şartlar ve sigortasız çalışan uyarısı; kilitli katlar ve KOSGEB soluk), rapor, tahmin ve ay kapanışında "Teşvikler" grubu, aday ve çalışan kartlarında yaş ve "Genç/Engelli/İŞKUR" etiketleri, aday kartında "Bu işe alım … şartını tamamlar" ipucu (`src/game/incentiveView.ts`, 9 test), çalışanın beden düğmesi gizlendi (kurucuda duruyor), taşınma kartında o katta açılan teşvikler, olay kartında kayıp satırına uyarı simgesi ve 14 px metin. `TeamScreen.tsx` 491 satırdan 350'ye indi (`HireView.tsx`, `BulkHire.tsx`). Yeni araç `tools/screens/incentives.mjs`.
  - Doğrulama (orkestratör): `tsc` temiz, 555 test (41 sn), derleme (ana paket 582,9 kB); 360 px'te 4. kat paneli, aday kartı ve ay kapanışı görüntülerine bakıldı.
  - Çekirdekten istenenler (C2'ye ek olarak verildi): kişi başına hangi desteğin ödendiği (kart şimdilik sabitlerden türetiyor), ön şartların satırlardan ayrı alanı, tahminde vergi (tahmin neti şimdilik "vergi öncesi" etiketli).
  - E2 kontrolü: çekirdek yalnızca aylık kurumlar vergisini raporluyor; stopaj, KDV, geçici vergi ve damga ayrı kalem değil (E2 kararı; arayüz hesaplamaz). Enflasyon Finans'ta tek cümlelik notla görünüyor.
  - Açık (sonraki arayüz turu): ay kapanışında "Teşvikler" grubu vergi satırının altında duruyor, üstünde olmalı; `help-button` 26 px; `TeamScreen.tsx` hâlâ 350 satır (E2).
- 8 Aralık 2026: **D1** (Opus, `mv1/d1-goals-wallet`) başladı: şirket değeri dökümü, beş rakipli lig, her Aralık "Yılın Bordrocusu" töreni, Kaşe cüzdanı (`payroll-tycoon.wallet`, hesap düzeyi), ~63 başarım, Kaşe fiyat ve reklam yerleşimi tabloları, `FINISH_MONTH` ve tatilin gerçek Kaşe ödemesine bağlanması. C2 ile paralel (S7).
- 8 Aralık 2026: **B2b birleşti** (Sonnet, 2 commit). Kural (`docs/dev/MOBIL.md`, "Sahne kutusu sabittir"): sahne kutusunun boyutu yalnızca kata ve ekran boyutuna bağlıdır. Alt bölme sabit yükseklikte (bir istatistik satırı, üç yuvalı eylem satırı: tempo, "Son ay raporu", "Hızlandır"); bekleyen çipler sahnenin üstüne biner (en çok iki, fazlası "+N bekleyen daha"); kapanış kartı sahnenin altına biner. "Hızlandır" düğmesi ve sayfası kahve molasını ve reklamla hafta atlamayı toplar (ayı bitirme ve tatil için yer ayrıldı, D2). Kapanış kartı zararda kırmızı, yalnızca son 300 ms'de solar. Ofis kapalıyken çipler çizilmez. Dönüş özetinde en çok üç müşteri adı ve beş karar, düğmeler yapışkan altlıkta. `ClientsScreen.tsx` 228 satır. Betikler kare yoklamasıyla bekler; `first-session.mjs` her vuruşta sahne ölçeğini ve kutusunu kaydeder, aynı katta değişirse düşer.
  - Garaj genişliği (önce → sonra): 390×740@2'de 196 → 294, 390×763@3 ve 360×740@3'te 261 → 327; 2. kat 272 → 363/360 (DPR 3).
  - Doğrulama (orkestratör): `tsc` temiz, 555 test, derleme (ana paket 584,6 kB), 360 px'te `first-session.mjs` geçti, kapanış kartı ve Hızlandır sayfası görüntülerine bakıldı.
  - Açık: 360 px'te "Normal tempo" iki satıra kırılıyor; `src/styles.css` içindeki `.clock-*` kuralları ölü (H3).
- 8 Aralık 2026: **G1a** (Sonnet, `mv1/g1a-notifications`) başladı: yerel bildirim planlayıcısı (saf işlev; oyun belirlenimci olduğu için yokluğu ileri oynatıp gerçek sonucu yazar), dört tür (ofis kapanmak üzere, kapanış özeti, sorun, kilometre taşı), yoklukta en çok üç bildirim, 22:00–09:00 sessiz saat, izin sorusu 3. ay kapandıktan sonra kendiliğinden açılmayan bir çiple, Profil'de anahtarlar. Plandaki "ay kapandı" bildirimi uygulanmıyor: ay bir saat sürdüğü için saat başı bildirim olurdu (S8).
