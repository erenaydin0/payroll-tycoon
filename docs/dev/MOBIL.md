# Mobil kurallar

Hedef cihaz: dikey tutulan telefon, 360–430 px genişlik, tek elle kullanım. Yatay yön ve masaüstü desteklenmez.

## Yerleşim ve dokunma
- Dokunma hedefi en az 44×44 px; yan yana hedefler arasında en az 8 px.
- Birincil eylemler ekranın alt yarısında, başparmağın eriştiği yerde durur. Üst köşeye yalnızca seyrek kullanılan şeyler konur.
- Güvenli alan: `env(safe-area-inset-*)` üst çubukta, alt gezinmede, alt sayfalarda (sheet) ve tam ekran pencerelerde uygulanır. `viewport-fit=cover` açık.
- Yükseklik için `dvh`; çıplak `vh` yok. Yatay kaydırma yok; 360 px'te hiçbir öğe taşmaz.
- Hareketler: alt sayfa aşağı çekilerek kapanır, listeler dikey kayar. Her hareketin görünür bir düğme karşılığı vardır.
- Metin en az 14 px; sayılar `tabular-nums`. Sistem yazı boyutu büyütüldüğünde düzen bozulmaz.
- Üzerine gelme (hover) ile açılan bilgi yok; bilgi dokununca açılır.

## Performans ve pil
- Açılış: hiçbir JS parçası 700 kB'yi, ana paket (`index-*.js`, uygulamanın açılış kodu) 450 kB'yi, `index.html`in açılışta yüklediği bütün JS (ana paket, React ve çalışma zamanı) 680 kB'yi geçmez (sıkıştırılmamış, 1 kB = 1000 bayt). Bütçeler ölçülen boyutun yaklaşık %5 üstündedir (H3b, E3 ile: ana paket 431,0 kB, açılış 649,6 kB). Bütçe yalnızca plana yazılan bir gerekçeyle artar ve ana paket hiçbir zaman 560 kB'yi geçmez. React kendi parçasındadır (`react-*.js`); `index.html` ana paketi, React'i ve küçük Rolldown çalışma zamanını birlikte, paralel yükler (`vite.config.ts`). Derlemeden sonra `npm run size` her parçayı listeler ve iki bütçeden (ana paket, açılış toplamı) ya da tavandan biri aşılınca hata verir.
- Ofisin ilk boyamasının kullanmadığı her şey ayrı parçadır: ağır ekranlar ve pencereler `src/app/lazy.tsx` üzerinden yüklenir; yedek parça boşta (`requestIdleCallback`) önden yüklenir, böylece sekme değişiminde boş ekran görünmez. Pencereler yüklenirken hiçbir şey, sekmeler piksel yükleyici (`PixelLoader`) gösterir. Açılış kodundaki bir dosya, tembel bir ekranın dosyasından tek bir işlev ya da sabit almaz (o ekranın tamamını ana pakete çeker); paylaşılan seçici küçük bir dosyaya taşınır (`home/monthLoad.ts`, `screens/boardView.ts`). Metinler de aynı kurala uyar: kartın, ipucunun ve ekranın sözleri, ilk boyamanın ve `TICK`in ihtiyaç duymadığı yerde ayrı modüldedir (MIMARI.md, "Ana paket bölünmesi (H3b)").
- Bir parça indirilemezse (web sürümünde, parça önbelleğe girmeden ağ koptuysa) uygulama çökmez: görünümün yerinde dock'un üstünde küçük bir "Bağlantı yok, bu bölüm yüklenemedi." kartı çıkar; "Yeniden dene" (ve kapatılabilen pencerelerde "Kapat") sunar. Hiçbir şey kendi başına yeniden yüklenmez, böylece yüklenemeyen bir pencere sonradan kendiliğinden açılmaz; pencereyi yeniden açmak da yeniden dener. İpucu kartı yüklenemezse sessizce çıkmaz (`Lazy quiet`). Yüklenen ekranın kendi hatası yutulmaz.
- Çevrimdışı web (`public/sw.js`): sayfa ağdan önce, karma adlı betik ve stiller (`/assets/*.js`, `*.css`) önbellekten önce gelir. Derleme `build-files.json` ile kendi dosyalarını listeler; servis çalışanı listedeki eksik dosyaları bir kez arka planda indirir ve yalnızca listede olmayan (eski derlemenin) dosyaları siler. Sunucu `Vary: Origin` gönderse de eşleşme için önbellek `ignoreVary` kullanır. Yerel uygulama servis çalışanı kullanmaz.
- Sonsuz CSS animasyonları uygulama arka plandayken ve sahne görünmüyorken durur (`animation-play-state`, `visibilitychange`, Capacitor `pause`).
- `prefers-reduced-motion` açıkken sahne animasyonları kapalıdır.
- Zamanlayıcı: oyun saati için saniyede en çok bir `TICK`; arka planda zamanlayıcı çalışmaz, dönüşte tek `TICK` aradaki süreyi işler.
- Görseller küçük PNG katmanlarıdır; ağdan yazı tipi ya da başka dosya istenmez (yazı tipi pakete gömülü).

## Sahne kutusu sabittir
- Ofis sahnesinin kutusunun boyutu yalnızca kata ve ekran boyutuna bağlıdır, oyun durumuna asla. Sahne ölçeği tam sayı cihaz pikselidir; kutu 40 px kaybederse sahnenin üçte biri ya da yarısı gider. Geçici ya da isteğe bağlı her şey ya sahnenin üstüne biner (yerleşim yüksekliği yok) ya da yüksekliği her zaman ayrılmış bir yuvada durur.
- Ay kapanış kartı sahnenin altında, dock'un hemen üstünde üst katmandır. Bekleyen karar, ipucu ve gelecek ay notu sahnenin üstünde en çok iki çip olarak durur; fazlası "+N" çipinde toplanır ve Gelişmeler'i açar. Çip kutuları dokunmayı tutmaz (`pointer-events`), sahneye dokunma çiplerin dışında geçer.
- Dock her durumda aynı yüksekliktedir: tek istatistik satırı ve üç yuvalı tek eylem satırı (tempo, "Son ay raporu" (ilk rapora kadar pasif), "Hızlandır"). Hızlandırmalar sayfada değil `Hızlandır` sayfasındadır. Ay şeridi de sabit yüksekliktedir (boş hafta sütunu da durum satırını korur).
- Dock'ta tempo düğmesi kısa adı gösterir (`OVERTIME_PLANS[].short`: Normal, Yoğun, Çok yoğun); tam ad düğmenin erişilebilir adı ve seçici listesidir. Üç dock yuvası her tempoda, 360 px'te de tek satırdır (`capture.mjs` `goals` senaryosu denetler).
- `tools/screens/first-session.mjs` her adımda `data-device-scale` ile sahne ve sahne kutusu ölçüsünü kaydeder; aynı katta değişirse düşer. 390x763@3, 360x740@3 ve 390x740@2 cihazlarında koşulur.

## Zaman hiçbir şeyi kendi başına açmaz
- Zamanın kendiliğinden yaptığı hiçbir şey pencere (modal) açmaz: ay başı notu, ay kapanışı, otomatik kararlar kısa toast, `Gelişmeler` zilindeki okunmamış rozet ve (izlenen ay kapanışında) 9 sn'lik kart olur. Oyuncunun kendi dokunuşu dışında yalnızca dönüş özeti, yeniden yapılandırma bildirimi ve taşınma diyaloğu kendiliğinden açılır. Bekleyen olay kartı sahnede rozettir ve dokununca açılır.
- Zamanlı arayüz saniyede en çok bir kez güncellenir ve uygulama gizliyken zamanlayıcı çalışmaz (`src/app/useNow.ts`). Ay kapanışında titreşim `platform.haptics`, hareketli kutlama `prefers-reduced-motion` açıkken kapalıdır.
- Yılın Bordrocusu töreni de pencere açmaz: sahnenin bekleyen-çip alanında tek sakin çip (aynı iki çip sınırı, karar ve ipuçlarından sonra) ve `Gelişmeler`de bir madde olur; dokununca tören penceresi açılır, kapatınca `ACK_CEREMONY` gider. Birkaç Aralık yokken geçtiyse yalnızca sonuncusu bekler. Kutlama (düşen kâğıtlar) yalnızca `prefers-reduced-motion` kapalıyken çalışır.
- Üst çubukta Kaşe bakiyesi 44 px'lik bir çiptir (`app/KaseChip.tsx`) ve Kaşe sayfasını açar; kasa hapı ve profil düğmesiyle 360 px'te sarmadan sığar, çubuğun yüksekliği değişmez. Sahnenin üst çip sırası kutudan taşamaz: gruplar küçülebilir, 400 px altında çip yazıları gizlenir (`home/sceneChips.css`). Satın alma yalnızca hesap eylemleriyle olur (`BUY_ITEM`, `BUY_FINISH_MONTH`, `BUY_VACATION`); ekranlar nedenini `account/kaseView.ts` seçicilerinden okur (yetmeyen bakiye: "X Kaşe gerekiyor, Y var"). Gerçek parayla Kaşe paketi satışı mağaza katmanındadır (`ShopSection`, aşağıda "Satın alma ve reklam ekranları"); üretimde sağlayıcı yoksa görünmez.

## Yaşam döngüsü ve kayıt güvenliği
- Kayıt her anlamlı değişiklikte yazılır; ayrıca uygulama arka plana geçerken (`visibilitychange: hidden`, `pagehide`, Capacitor `App.pause`) bekleyen yazma boşaltılır.
- Saklama `src/platform/storage` üzerinden geçer: açılışta bir kez okunur (hydrate), okuma bellekteki kopyadan eşzamanlı, yazma arkadan kalıcı depoya. Yerelde Capacitor Preferences, tarayıcıda `localStorage`.
- Dönüşte: önce `TICK` ile geçen süre işlenir, sonra "Dönüş özeti" gösterilir. Cihaz saati geri alınmışsa süre sıfır sayılır.
- Kesinti (arama, bildirim, uygulama değiştirme) hiçbir kararı kaybettirmez; yarım kalan pencere dönüşte aynı yerde açılır.
- Ses: kullanıcı dokunmadan çalmaz; arka planda durur; dönüşte `AudioContext.resume`.

## Paketleme
- Capacitor 8.6 (`capacitor.config.ts`): paket kimliği `com.payrolltycoon.app`, `webDir: 'dist'`, krem arka plan, iOS'ta `contentInset: 'never'` (web görünümü çentik ve ana çubuk altına uzanır, `env(safe-area-inset-*)` doğru değer verir) ve `scrollEnabled: false` (sayfa esnemesi yok; iç listeler kayar). Android'de `SystemBars.insetsHandling: 'native'`. Yön yalnızca dikey (`Info.plist`, `AndroidManifest.xml`).
- `ios/` (Swift Package Manager, CocoaPods yok) ve `android/` depoda durur; derleme çıktısı ve kopyalanan web dosyaları (`ios/App/App/public`, `android/app/src/main/assets/public`) depoya girmez.
- Komutlar:
  - `npm run cap:sync`: web paketini derler ve iki projeye kopyalar (`npm run build && npx cap sync`).
  - `npm run ios`: eşler, sonra `npx cap run ios` ile simülatör seçtirip kurar ve açar. Xcode'da açmak için `npx cap open ios`.
  - Komut satırından simülatör derlemesi (temiz kopyadan, `npm install` sonrası):
    ```
    npm run cap:sync
    cd ios/App && xcodebuild -project App.xcodeproj -scheme App -configuration Debug \
      -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
      -derivedDataPath /tmp/pt-dd CODE_SIGNING_ALLOWED=NO build
    xcrun simctl boot <udid>; xcrun simctl install <udid> /tmp/pt-dd/Build/Products/Debug-iphonesimulator/App.app
    xcrun simctl launch <udid> com.payrolltycoon.app
    xcrun simctl io <udid> screenshot ekran.png
    ```
  - **iCloud uyarısı:** proje iCloud ile eşlenen bir klasördeyse (Masaüstü, Belgeler) `-derivedDataPath` proje içinde olamaz: CodeSign adımı "resource fork, Finder information, or similar detritus not allowed" ile düşer. Türetilmiş veri yolunu eşlenmeyen bir yere (örn. `/tmp/pt-dd`) ver ve `.app`i oradan kur.
  - `npm run android`: aynısı Android için; JDK ve Android SDK ister (`docs/MAGAZA_HAZIRLIK.md`). `npx cap sync android` Java olmadan çalışır.
- **Durum çubuğu:** web görünümü durum çubuğunun altına uzandığı için simgeler üst çubuğun rengine göre seçilir: açık temalarda (krem) koyu, koyu temada (Gece) açık simge. `src/platform/systemBars.ts` (Capacitor `SystemBars`, tarayıcıda boş işlem) tema uygulanırken (`src/theme/theme.ts`, açılışta ve değişimde) çağrılır. Koyu mu açık mı olduğu `themeColor` renginden çıkar (`isDarkTheme`), ayrı bir bayrak yok. Dikkat: Capacitor stili ARKA PLANA göre adlandırır: `LIGHT` açık zemin üstünde koyu simge, `DARK` koyu zemin üstünde açık simge; `DEFAULT` telefonun görünümünü izler ve hiç kullanılmaz. `capacitor.config.ts` içindeki `style: 'LIGHT'` yalnızca sayfa yüklenmeden önceki ilk durumdur.
- Yerel pakette servis çalışanı (service worker) kaydedilmez (`main.tsx`, `isNative()`).
- Kayıt yerelde Capacitor Preferences'ta durur (iOS: uygulamanın `Library/Preferences/com.payrolltycoon.app.plist` dosyasında `CapacitorStorage.` önekli anahtarlar). Simülatörde bakmak: `plutil -p "$(xcrun simctl get_app_container <udid> com.payrolltycoon.app data)/Library/Preferences/com.payrolltycoon.app.plist"`.
- Kalıcılık denemesi: `VITE_NATIVE_PROBE=1 npm run build && npx cap copy ios` ile derlenen pakette `src/devtools/nativeProbe.ts` açılışta kayıt yoksa ekran botunun 3 ay oynadığı bir oyunu gerçek saklama yolundan yazar ve her açılışı `payroll-tycoon.probe-boots` anahtarında sayar. Normal derlemeye girmez. `VITE_NATIVE_PROBE_THEME=<tema kimliği>` (ör. `gece`) ek olarak o temayı gerçek saklama yolundan seçer ve durum çubuğu simgelerini de değiştirir; simülatörde dokunamadığımız için koyu tema ekran görüntüsü böyle alınır.
- Öğrenilenler:
  - Capacitor 9'un komut satırı aracı Node 24 istiyor; Node 22 ile 8.6 kullanılıyor (`docs/UYGULAMA_PLANI.md`, K10).
  - İlk `xcodebuild`, Capacitor'ın ikili çerçevelerini (xcframework) GitHub'dan indirir. Araç kum havuzunda (sandbox) bu indirme sessizce takılabiliyor; `swift package resolve` (`ios/App/CapApp-SPM` içinde) önce çalıştırılırsa önbellek dolar.
  - Soğuk açılan simülatörde ilk boyama yarım dakikayı bulabiliyor; boş krem ekran hata değil, bekle.
- Bildirim, reklam ve uygulama içi satın alma `src/platform/` içindeki arayüzlerin arkasındadır (`notifications`, `ads`, `purchases`). Bildirim gerçek (`@capacitor/local-notifications`); reklam ve satın alma üretimde `none` sağlayıcısıdır, test sağlayıcıları yalnızca `npm run dev` ve `VITE_STORE_MODE=test` derlemesinde vardır. Gerçek sağlayıcı kimlikleri ortam ayarından gelir ve depoya yazılmaz. Ayrıntı: `docs/MAGAZA_HAZIRLIK.md`.

### Bildirimler
- **Türler** (her birinin kendi anahtarı ve bir ana anahtar var; `src/game/notificationPrefs.ts`): `closing` (ofis kapanmadan bir saat önce, o ana kadar ne kadar çalıştığıyla), `summary` (ofis kapandığında "12 ayda +X TL", yokluğun gerçek sonucu), `trouble` (yalnızca yokluk içinde yeniden yapılandırma ya da müşteri kaybı olacaksa, olduğu anda), `milestone` (yalnızca sonraki katın taşınma şartlarını tamamlayan ilk ay kapanışı yokluğun içinde olacaksa; yıl sonu bildirimi yoktur, çünkü bir oyun yılı 12 gerçek saattir ve her yokluğa denk gelirdi). Varsayılan: ana anahtar kapalı, dört tür açık; ayarlar oyun kaydında değil `payroll-tycoon.notifications` anahtarında durur (yeni oyun onları silmez).
- **Kurallar** (`src/game/notificationPlan.ts`): bir yokluk için en çok üç bildirim; öncelik trouble, milestone, closing, summary (üçten fazlası çıkarsa en sonuncular elenir). Sessiz saatler yerel 22:00-09:00: içine düşen bildirim 09:00'a kayar; aynı ana düşen ikisinden önceliklisi kalır; kayacak bir `closing` düşer (artık "bir saat sonra" doğru olmaz). Tatildeyken ve garajın ilk üç kısa ayında (2-4. ay) hiçbir şey planlanmaz. "Ofis kapandı" için 12 saatlik yokluk gerekir (VIP'te 24), bu yüzden günde en çok iki tane olabilir; ayrı bir günlük sayaç yoktur. Her tür için sabit bir kimlik vardır, yeniden planlama değiştirir, üst üste bindirmez. Metinler kısa ve olgusaldır; geri sayım, aciliyet ya da "kaçırırsın" dili yok (`docs/UYGULAMA_PLANI.md`, "Para kazanma").
- **Ne zaman planlanır:** yalnızca uygulama arka plana geçince (`lifecycle.onPause`), ana anahtar açık, en az bir tür açık ve sistem izni verilmişse; geri dönünce hepsi iptal edilir ve açılışta önceki çalışmadan kalan da iptal edilir. Her tikte planlanmaz. Eklenti hatası oyuna ulaşmaz (günlüğe yazılır).
- **Ne zaman sorulur:** ilk açılışta asla, kendiliğinden açılan pencereyle asla. Üçüncü ay kapanınca (5. ay başlayınca; aylar bir saat olur) sahnenin bekleyen-çip alanında tek sakin çip çıkar: "Ofis kapanmadan haber vereyim mi?". Dokununca dört türü sade bir dille anlatan küçük bir sayfa açılır: "Bildirimleri aç" sistem iznini sorar ve verilirse ana anahtarı açar; "Şimdi değil" en çok bir kez, 7 gerçek gün sonra yeniden sorulur, sonra hiç. Sistem izni reddedilmişse çip dönmez; Profil, Bildirimler sayfası telefonun Ayarlar bölümünden nasıl açılacağını söyler. Web'de izin her zaman `denied` olduğundan çip ve Profil satırı görünmez.
- **Deneme:** geliştirme sunucusunda adrese `&notifications=test` eklenirse bellekte çalışan bir sağlayıcı kullanılır (izin `prompt` ile başlar, planlananlar `window.__platformTest.pendingNotifications()` ile okunur); üretim derlemesine girmez. Ekran betiği: `node tools/screens/notifications.mjs`.

## Satın alma ve reklam ekranları
- Sağlayıcı yoksa (üretim varsayılanı) hiçbir şey çizilmez: Kaşe sayfasında "MAĞAZA" bölümü ve "Satın alımları geri yükle", Profil'de "Satın alımlar" grubu, Kaşe sayfasındaki "Reklam" satırı, Hızlandır sayfasındaki reklam satırı ve dönüş özetindeki 2× düğmesi yok ("yakında" yazısı da yok). Tek istisna VIP sahibi: ödülü reklamsız aldığı için ödül satırlarını reklam ağı olmadan da görür ("Reklamsız").
- "Satın alımları geri yükle" mağazanın sunulduğu iki yerde de durur: Kaşe sayfasındaki mağazanın altında ve Profil > Satın alımlar. Fiyat her yerde mağazanın yerelleştirilmiş metnidir; fiyat gelene kadar "Fiyatlar yükleniyor." yazar ve düğmeler kapalıdır.
- Satın alma ve reklam sonuçları sayfanın içinde bir mesaj satırıyla (`SheetNote`, 6 sn) söylenir; reklam hiçbir zaman kendiliğinden açılmaz, her zaman oyuncunun bastığı düğmedir ve günlük hakkı satırın altında yazar.
- `node tools/screens/shop.mjs` (360/390/430, `THEME=gece`): test mağazasıyla mağaza, VIP, reklam satırları, dönüş özeti 2×, Profil grubu ve `?providers=none` ile hiçbir şeyin çizilmediği hâl.

## Kontrol listesi (her ekran işi)
- [ ] 360, 390 ve 430 px ekran görüntüsüne bakıldı; taşma ve kesilen metin yok.
- [ ] Bütün düğmeler en az 44 px.
- [ ] Çentikli cihazda (iOS simülatörü) üst ve alt güvenli alan doğru.
- [ ] Arka plana alıp dönünce durum yerinde.
- [ ] Klavye açıldığında (ad girişi) düğmeler erişilebilir.
