# Mağaza hazırlığı

Oyun sahibinin mağazaya çıkmadan önce kendisinin yapması gerekenler. Sonraki görevler bu listeyi genişletir.

## Sahibin yapılacaklar özeti
Ayrıntıları aşağıdaki bölümlerdedir; kod tarafı hazırdır, bunlar hesap, para ve cihaz gerektirir.
1. Mağaza hesapları: Apple Developer Program, App Store Connect, Google Play Console.
2. Gerçek mağaza ürünleri ve fiyatlar: altı ürün kimliği iki mağazada aynen açılır, fiyat kademeleri sahibin kararıdır ("Mağaza ürünleri").
3. Reklam ağı: AdMob (ya da başka) hesabı, uygulama ve birim kimlikleri, adaptör yazımı; UMP onay mesajı ve iOS ATT metni ("Onay ve gizlilik gereklilikleri").
4. Sunucu tarafı makbuz doğrulaması: bugün makbuz cihazdan geldiği gibi güvenilir; gelir artınca Apple ve Google doğrulaması gerekir ("Makbuz, geri yükleme ve çökme güvenliği").
5. Android derlemesi: JDK ve Android SDK bu makinede yok; `android/` hiç derlenmedi ("Android").
6. Gerçek cihaz denemeleri (iPhone ve Android): çentik ve güvenli alan, bildirim izni ve görünümü, mağaza satın alma ve geri yükleme (Ask to Buy, bekleyen işlem), reklam, ilk açılış süresi.
7. İmzalama anahtarları ve sürüm numaraları ("İmzalama").
8. Mağaza vitrin görselleri, açıklama, gizlilik politikası adresi, veri güvenliği ve App Privacy formları ("Simge, açılış ve bildirim görselleri").

## Bu makinede olan ve olmayan
- Var: Node 22, Xcode 27 ve iOS simülatörleri. iOS uygulaması simülatörde derlenip açılıyor (`docs/dev/MOBIL.md`, "Paketleme").
- Yok: Java (JDK), Android Studio ve Android SDK. Android projesi (`android/`) üretildi ve `npx cap sync android` çalışıyor ama uygulama **hiç derlenmedi**.
- Capacitor 8.6 kullanılıyor. Capacitor 9'a geçmek için önce Node 24 kurulmalı (9'un komut satırı aracı Node 24 istiyor).

## Android
1. Android Studio 2025.2.1 (Otter) ya da daha yenisini kur; uygun JDK onunla birlikte gelir, ayrıca JDK kurmak gerekmez.
2. SDK Manager'dan güncel Android SDK Platform ve Build Tools'u indir, lisansları kabul et.
3. Bir öykünücü (emulator) oluştur ya da USB hata ayıklaması açık bir telefon bağla.
4. Depoda: `npm install`, sonra `npm run android` (derler, eşler, cihaz listesinden seçtirir). Android Studio'da açmak için `npx cap open android`.
5. Kontrol: oyun açılıyor, dikey kalıyor, üst çubuk ve alt gezinme sistem çubuklarının altında kalmıyor, uygulamayı kapatıp açınca kayıt duruyor.

## İmzalama
- **iOS:** Apple Developer Program üyeliği (yıllık ücretli). Xcode'da `ios/App/App.xcodeproj` → App hedefi → Signing & Capabilities: takım seçilir, paket kimliği `com.payrolltycoon.app`. Sürüm numarası `MARKETING_VERSION`, derleme numarası `CURRENT_PROJECT_VERSION`.
- **Android:** bir yükleme anahtarı (keystore) oluşturulur ve depo dışında, yedekli saklanır; Play App Signing açılır. Anahtar dosyaları (`*.jks`, `*.keystore`) depoya girmez (`android/.gitignore`). Sürüm `android/app/build.gradle` içindeki `versionCode` ve `versionName`.

## Mağaza hesapları
- **App Store Connect:** uygulama kaydı (paket kimliği `com.payrolltycoon.app`), gizlilik bilgileri, yaş derecelendirmesi, ekran görüntüleri, açıklama.
- **Google Play Console:** geliştirici hesabı (tek seferlik ücret, kimlik doğrulaması), uygulama kaydı, veri güvenliği formu, içerik derecelendirmesi, kapalı test.
- Reklam ve satın alma hesapları (AdMob ya da AppLovin, mağaza ürünleri) sonraki görevde eklenecek; kimlikler depoya yazılmaz.

## Simge, açılış ve bildirim görselleri
`npm run store-art` hepsini üretir (`docs/dev/PIXEL_ART.md`, "Mağaza ve yerel uygulama görselleri"). Hazır olanlar: iOS uygulama simgesi (1024, alfasız) ve açılış ekranı, Android uyarlanabilir/tek renkli/yuvarlak/eski simgeler, Android 12 açılış simgesi, bildirim küçük simgesi ve vurgu rengi, PWA maskable simgesi. iOS simülatöründe simge ve açılış ekranı görüldü; Android'de **hiçbiri görülmedi** (derlenmedi).
- Simülatör notu: `CODE_SIGNING_ALLOWED=NO` ile derlenen imzasız `App.app` simülatörde kurulur ama SpringBoard açılış ekranını "Security error -67056" ile reddeder ve siyah gösterir. Açılış ekranını görmek için kurmadan önce `xattr -cr App.app && codesign --force --sign - --deep App.app` çalıştır (gerçek cihaz ve arşiv derlemelerinde sorun yok, imzalı).
- **Sahibin vermesi gerekenler:** mağaza ekran görüntüleri (iPhone 6,9" ve 6,5", Android telefon; iPad istenirse), Google Play öne çıkan görsel (feature graphic, 1024×500), mağaza açıklaması ve anahtar sözcükler, App Store önizleme videosu (isteğe bağlı), gizlilik politikası adresi. İsteğe bağlı: iOS koyu/renkli simge varyantları (şimdilik yalnız tek simge).

## Bildirim, reklam ve satın alma: durum
**Gerçek reklam ağı ve gerçek mağaza eklentisi henüz entegre değil.** `src/platform/` içinde üç arayüz, güvenli varsayılanlar ve bir test sağlayıcısı var; reklam SDK'sı, mağaza SDK'sı, analitik ve ağ çağrısı yok.

| Yetenek | Dosya | Üretim derlemesi | Geliştirme ve test derlemesi |
|---|---|---|---|
| Yerel bildirim | `notifications.ts` | Uygulamada gerçek (`@capacitor/local-notifications`), web'de hiçbir şey yapmaz ve `'denied'` döner | Aynı |
| Ödüllü reklam | `ads.ts` | `none`: hiçbir zaman hazır değil, `show` `'unavailable'` döner | `testAds.ts`: 5 saniyelik "Test reklamı" ekranı |
| Satın alma | `purchases.ts` | `none`: ürün yok, `buy` "Mağaza bu sürümde etkin değil." ile başarısız olur | `testPurchases.ts`: "Test satın alma" sayfası, makbuzlar `payroll-tycoon.test-receipts` anahtarında |

### Sağlayıcı seçimi
`src/platform/providers.ts` içindeki `chooseProviders` açılışta tek yerde karar verir:
1. Uygulamada (`isNative()`) ve `VITE_ADS_PROVIDER` / `VITE_STORE_PROVIDER` kayıtlı bir adaptör adı veriyorsa o adaptör.
2. Değilse, derleme geliştirme sunucusundan (`npm run dev`) ya da `VITE_STORE_MODE=test` ile yapılmışsa test sağlayıcısı.
3. Değilse `none`.

Test sağlayıcısı `index.ts` içinde derleme zamanı sabitine bağlı dinamik içe aktarmayla yüklenir. `VITE_STORE_MODE=test` olmayan üretim derlemesinde bu dal silinir; `dist/` içinde "Test reklamı" ya da `test-receipts` geçmez (derlemeyle doğrulandı). Üretimde test sağlayıcısı seçilemez ve hiçbir şey vermez. Test derlemesi almak için: `VITE_STORE_MODE=test npm run cap:sync`.

Geliştirme sunucusunda `window.__platformTest` (`ads`, `purchases`, `notifications`, `setTestCatalogue`) tarayıcı betiklerinin test reklamını ve test satın alma sayfasını sürmesi içindir; üretim derlemesine girmez. Test mağazasının ürün listesini çağıran kod `setTestCatalogue(products)` ile verir.

### Gerçek bir reklam ya da mağaza eklentisi nasıl eklenir
1. Eklentiyi kur ve `npx cap sync` çalıştır (iOS Swift paketi listesi ve Android projesi güncellenir; değişiklikler commit edilir).
2. `src/platform/adapters/<ad>.ts` dosyası yaz: `Ads` (ya da `Purchases`) arayüzünü uygulayan ve eklenti nesnesini alan bir fabrika dışa aktarır. Eklentiyi yalnızca bu dosya içe aktarır.
3. `providers.ts` içindeki `ADS_ADAPTERS` ya da `PURCHASE_ADAPTERS` tablosuna bir satır ekle: `admob: () => import('./adapters/admob').then((m) => m.createAdmobAds())`. Tablo anahtarı `VITE_ADS_PROVIDER` / `VITE_STORE_PROVIDER` değeridir.
4. Kimlikleri üretim derlemesinin ortam ayarına ver (aşağıda); depoya yazma. `providers.test.ts` içindeki "hiçbir adaptör kayıtlı değil" testini güncelle.
5. Adaptör sözleşmesi: `purchases.ts` başındaki yorum (makbuz `finish` edilene kadar `pending()` içinde kalır; verme işlemi `transactionId` başına tekrarlanabilir olmalı) ve `ads.ts` (`isAvailable` eşzamanlı, `show` yalnızca oyuncu ödülü hak ettiğinde `'rewarded'` döner).

### Aday eklenti aileleri (Capacitor 8.6 için, kurulmadı ve denenmedi)
Sürüm uyumu 7 Aralık 2026'da npm kayıtlarından okundu; seçmeden önce yeniden doğrulanmalı.
- **Reklam:** `@capacitor-community/admob` (Google AdMob). En son sürüm (9.x) Capacitor 9 ister; Capacitor 8 için 8.x çizgisi var. Alternatif: AppLovin MAX ya da başka bir aracı ağ için kendi yerel eklenti köprümüz.
- **Satın alma:** `@revenuecat/purchases-capacitor` (Capacitor 8 ve üstü; RevenueCat hesabı ve hizmeti gerekir), `@capgo/native-purchases` (en son sürüm Capacitor 9 ister, 8.x çizgisi var), `cordova-plugin-purchase` (Capacitor üstünde çalışan Cordova eklentisi).

### Sahibin vermesi gerekenler
- **Reklam:** AdMob hesabı; iOS ve Android için ayrı uygulama kimlikleri (`ca-app-pub-…~…`) ve her yerleşim için ödüllü reklam birimi kimliği. Uygulama kimliği iOS'ta `Info.plist` (`GADApplicationIdentifier`), Android'de `AndroidManifest.xml` içine yazılır; birim kimlikleri ortam ayarından (`VITE_ADMOB_REWARDED_ID_IOS`, `…_ANDROID` gibi) gelir. Geliştirme sırasında yalnızca Google'ın yayımladığı test birimi kimlikleri kullanılır.
- **Satın alma:** App Store Connect ve Play Console'da ürünler (Kaşe paketleri tüketilebilir, VIP ve benzeri tek seferlik açılımlar tüketilemez), her biri için ürün kimliği, fiyat katmanı ve Türkçe başlık/açıklama; iOS'ta Paid Apps sözleşmesi, vergi ve banka bilgileri; Xcode'da In-App Purchase yeteneği. RevenueCat seçilirse genel SDK anahtarı (iOS ve Android için ayrı) ortam ayarına gider. Ürün kimlikleri oyun kodundadır, gizli değildir; sunucu anahtarları ve paylaşılan sırlar uygulamaya hiç girmez.
- Ortam ayarları `.env.production.local` gibi depoya girmeyen dosyada ya da derleme makinesinde durur.

### Mağaza ürünleri (G1b)
Katalog `src/account/products.ts` içindedir; kimlikler aşağıdaki gibi iki mağazada da **aynen** oluşturulur ve sonradan değiştirilmez. Oyun fiyatı kendisi yazmaz: ekrandaki fiyat mağazanın yerelleştirilmiş metnidir (`Product.priceText`). Fiyat sütunu yalnızca öneridir (App Store Türkiye, 3 Aralık 2026 kademelerine göre); son karar sahibindir.

| Kimlik | Tür (App Store / Play) | İçerik | Önerilen fiyat |
|---|---|---|---|
| `starter_pack` | Non-Consumable / tek seferlik ürün | Çaycı Başlangıç Paketi: 150 Kaşe, hesap başına bir kez | 29,99 TL |
| `kase_small` | Consumable / tüketilebilir | 150 Kaşe | 59,99 TL |
| `kase_medium` | Consumable / tüketilebilir | 300 + 30 ek Kaşe | 119,99 TL |
| `kase_large` | Consumable / tüketilebilir | 600 + 100 ek Kaşe | 239,99 TL |
| `kase_huge` | Consumable / tüketilebilir | 1.000 + 200 ek Kaşe | 399,99 TL |
| `vip` | Non-Consumable / tek seferlik ürün | Reklamsız Ofis VIP: ödüller reklamsız, ay %25 kısa, ofis 24 saat çalışır; ilk alışta 450 Kaşe | 199,99 TL |

Sahibin her ürün için yapacakları: App Store Connect'te In-App Purchase (tür, kimlik, fiyat kademesi, Türkçe görünen ad ve açıklama, inceleme ekran görüntüsü ve notu), Play Console'da "Uygulama içi ürünler" altında aynı kimlikle ürün (tüketilebilir paketler tüketildiğinde yeniden satın alınabilir; uyarlayıcı Play tarafında `consume`, kalıcılarda `acknowledge` çağırır). Tasarımdaki "Destekçi Paketi" ve "Patron Sermaye Paketi" bu sürümde yok: içeriklerindeki kedi, rozet, Köksal Bey odası ve alternatif ofis henüz yapılmadı, "aylık net TL" içeriği ise kural gereği (Kaşe ile ya da parayla TL alınmaz) çıkarıldı.

Not (inceleme riski): başlangıç paketi kalıcı ürün olarak tanımlandı, çünkü "hesap başına bir kez" ve "geri yüklenebilir" ancak böyle sağlanır; Kaşe yalnızca ilk alışta verilir, geri yüklemede yalnızca sahiplik (paket bir daha önerilmez) döner. Apple incelemesi bunu sorun ederse paket tüketilebilir yapılır ve bir kez sınırı yalnızca cüzdanla korunur (geri yüklemede dönmez).

### Makbuz, geri yükleme ve çökme güvenliği
- **Akış** (`src/app/storeFlow.ts`): satın alma → makbuz → Kaşe ve sahiplik cüzdana yazılır ve diske boşaltılır → ancak sonra mağazaya `finish` (iOS `finishTransaction`, Play `consume`/`acknowledge`). Uygulama bu arada kapanırsa mağaza işlemi bitmemiş tutar; sonraki açılışta ilk çizimden önce `bootStore` bekleyenleri bir kez verir. Cüzdan her verilmiş işlem kimliğini saklar; aynı makbuz ikinci kez Kaşe vermez (çift geri çağrı, yeniden başlatma, geri yükleme, ikinci sekme).
- **Geri yükleme** ("Satın alımları geri yükle", mağaza ekranında her zaman görünür olmalı): önce bekleyenler verilir, sonra mağazanın döndürdüğü kalıcı ürünler (VIP, başlangıç paketi) sahiplik olarak geri gelir. Harcanan Kaşe paketleri hiçbir zaman yeniden verilmez; geri yükleme Kaşe vermez. Ekrana neyin geri geldiği yazılır.
- **Makbuz doğrulama**: bugün makbuz cihazdaki mağaza eklentisinden geldiği gibi güvenilir sayılır (sunucu yok). Sunucu doğrulaması sahibin sonraki kararıdır; gelirse: uyarlayıcı makbuzu (iOS JWS işlemi, Play satın alma jetonu) bir sunucuya gönderir, sunucu Apple App Store Server API ve Google Play Developer API ile doğrular, `grant` yalnızca sunucu "geçerli" deyince çağrılır, iade ve geri ödeme bildirimleri (App Store Server Notifications, Play RTDN) sunucuda işlenir. Oyun tarafında değişen tek yer `grant` öncesi bir doğrulama adımıdır; cüzdan ve akış aynı kalır. Bu, sunucu anahtarlarının uygulamaya hiç girmemesini de gerektirir.
- **Cihazda doğrulanamayanlar**: gerçek StoreKit/Play davranışı (Ask to Buy ve geciken ödemede `pending`, geri yüklemede işlem kimliklerinin aynı mı yeni mi geldiği, kalıcı ürünün yeniden satın alınması). Akış her iki durumda da doğru çalışacak şekilde yazıldı: yeni kimlikli geri yükleme yalnızca sahipliği yazar.

### Oyunun mağaza ve reklam arayüzü (G2)
Arayüz yalnızca bir sağlayıcı bağlıyken çizilir (`storeEnabled()`, `adsEnabled()` in `src/platform/index.ts`): üretimde (`none`) mağaza bölümü, geri yükleme düğmesi, reklam satırları ve "Reklam tercihi" anahtarı yoktur. Gerçek adaptör bağlanınca ekranlar kendiliğinden görünür; değişecek bir ekran kodu yoktur. Geri yükleme düğmesi Kaşe sayfasında ve Profil > Satın alımlar'da durur (App Store gereği her mağaza yüzeyinde görünür olmalı; mağaza ayrı bir ekran olursa düğme oraya da konmalıdır). "Reklam tercihi" anahtarı `setAdConsent`i çağırır ve seçimi cihazda saklar; gerçek adaptörün UMP/ATT sonucu açılışta bildirilir, oyuncunun kendi seçimi ondan sonra uygulanır. Adaptör bunu da gözetmelidir: oyuncu anahtarı kapattıysa kişiselleştirilmiş reklam istenmez (`watchAd` bunu `adConsent() === 'granted'` ile zaten sağlar).

### Onay ve gizlilik gereklilikleri
- **Oyundaki yer:** `src/platform/consent.ts` (`adConsent`, `setAdConsent`: `unknown | granted | denied`). Reklam uyarlayıcısı ilk reklam isteğinden önce (uyarlayıcının açılışında ya da ilk `preload` içinde) Google UMP'yi, iOS'ta ardından ATT'yi çağırır ve sonucu `setAdConsent` ile bildirir. `watchAd` kişiselleştirilmiş reklamı yalnızca `granted` iken ister; `unknown` ve `denied` kişiselleştirilmemiş reklam ister (`ads.show(placement, { personalised })`).
- **Reklam onayı:** Avrupa Ekonomik Alanı, Birleşik Krallık ve İsviçre'deki kullanıcılar için onay (consent) akışı gerekir (Türkiye bu listede değil; yayımlamadan önce Google'ın güncel listesine bakılır). Google AdMob için Google UMP (User Messaging Platform) kullanılır: AdMob'da gizlilik ve mesajlaşma ekranı oluşturulur, uygulama ilk reklam isteğinden önce onay durumunu sorgular. Onay verilmemişse reklam gösterilmez ya da kişiselleştirilmemiş reklam istenir. Bu akış adaptörün işidir ve oyun kodundan önce çalışmalıdır.
- **iOS App Tracking Transparency:** Reklam ağı cihaz tanıtıcısı (IDFA) kullanacaksa `Info.plist` içine `NSUserTrackingUsageDescription` (Türkçe açıklama) eklenir ve ilk reklamdan önce sistem izin penceresi gösterilir. İzin istenmezse reklam yine gösterilebilir ama kişiselleştirilmez.
- **Gizlilik beyanları:** App Store "App Privacy" ve Play "Veri güvenliği" formları, kullanılan reklam ve satın alma hizmetlerinin topladığı verileri içermelidir. Gizlilik politikası adresi iki mağazada da istenir. Çocuklara yönelik kategori seçilmeyecek; yaş derecelendirmesi reklam içeriğiyle uyumlu olmalı.
- **Satın alma kuralları:** Mağaza arayüzünde "Satın alımları geri yükle" düğmesi (`restore`) olmalı (App Store gereği). Zorunlu reklam, sahte sayaç ve sandık yok (`docs/UYGULAMA_PLANI.md`, "Para kazanma").

### Yerel bildirim notları
- iOS'ta bildirim izni, oyun `notifications.request()` çağırınca sorulur; çağrılmadan önce hiçbir şey planlanmaz. İzin bir kez reddedilince sistem bir daha sormaz; oyuncuya Ayarlar'dan açması söylenir. iOS aynı anda en fazla 64 bekleyen bildirim tutar.
- Android 13 ve üstü `POST_NOTIFICATIONS` izni ister (eklenti bildirimi ister istemez sorar). Bildirimler tam saatli değil, yaklaşık saatlidir (`isExactNotification: false`); eklentinin `SCHEDULE_EXACT_ALARM` izni `AndroidManifest.xml` içinde kaldırıldı, çünkü Google Play bu izni yalnızca alarm ve takvim uygulamalarına verir.
- Bildirim simgesi (`ic_stat_payroll`) ve vurgu rengi (teal) `capacitor.config.ts` içinde tanımlı; Android'de görünmesi doğrulanmadı.
- **İzin gerekçesi (mağaza ve gizlilik formları için Türkçe metin):** "Payroll Tycoon bildirimleri yalnızca senin açtığın hatırlatmalar için kullanır: ofis kapanmadan bir saat önce, ofis kapandığında, sen yokken bir müşteri ayrıldığında ya da şirket yeniden yapılandırıldığında ve yeni ofise taşınma şartları sen yokken tamamlandığında kısa bir not. Reklam ya da kampanya bildirimi göndermez; gece 22:00 ile sabah 09:00 arası göndermez. Her türü Profil, Bildirimler bölümünden kapatabilirsin." iOS'ta bildirim için `Info.plist` açıklama anahtarı yoktur; izin penceresi yalnızca oyundaki "Bildirimleri aç" dokunuşuyla çıkar (hiçbir zaman ilk açılışta). Android 13+ aynı dokunuşla `POST_NOTIFICATIONS` sorar.
- Doğrulanmadı: izin penceresinin ve gerçek bir bildirimin cihazda görünmesi (simülatörde dokunma sürülemedi); Android hiç derlenmedi.
