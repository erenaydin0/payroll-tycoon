# Pixel art kuralları

Karakterler ve mekânlar pixel art'tır. Çizimler elle değil, depodaki üreteçle üretilir; dış görsel dosyası ve dış araç kullanılmaz.

## Üretim hattı
- Üreteç: `tools/pixel/generate_assets.py` ve `tools/pixel/pixlib.py`. Yalnızca Python standart kitaplığı (kendi PNG yazıcısı var; PIL gerekmez).
- Çalıştırma: `python3 tools/pixel/generate_assets.py [çıktı klasörü] [ölçek]`. `PREVIEW=...` birleşik önizleme yazar.
- Çıktı: `public/assets/PT_PIX_*_v001.png`, sprite şeritleri ve `manifest.json` (dosya klasöründen üretilir); simgeler `public/icons/` altına (`store_art.py`). Adlı karakterler `characters.py` içinde.
- Denetim: `python3 tools/pixel/check_assets.py` (tuval boyu, alfa 0/255, renk sayısı, manifest eşleşmesi, 2 MB sınırı). Her çizim işinden sonra çalıştırılır.
- Akış: önce kaba yer tutucu (doğru boyut ve konumda düz renkli biçim) → oyunda yerine oturduğu doğrulanır → ayrıntı ve gölge eklenir. Dosya adı ve boyut aşamalar arasında değişmez; böylece kod yeniden yazılmaz.
- Yeni çizim eklendiğinde `docs/ART_ASSETS_v0.2_PIXEL.md` envanteri güncellenir.

## Biçem
- 2:1 izometrik görünüm, ışık sol üstten. Dış çizgi koyu lacivert `#1A2838`.
- Sınırlı palet: oda katmanı en çok 80, diğer katman en çok 40, bir katın tamamı en çok 180 renk (`check_assets.py` uygular); ten, saç ve giysi renkleri `recolor.tsx` içindeki kaynak renklerle birebir aynı olmalı (çalışma zamanında boyanıyor).
- Kenar yumuşatma (anti-aliasing), yarı saydam piksel ve renk geçişi yok. Saydamlık ya 0 ya 255.
- Kat tuvalleri: 1. kat 240×160, 2. kat 290×188, 3. kat 346×220, 4. kat ve üstü 390×238. Bir katın bütün katmanları aynı tuval boyutundadır ve üst üste biner.
- Karakter animasyonu kare tabanlıdır (`_a`, `_b` kareleri ya da yatay sprite şeridi); kareler arası geçiş `steps()` ile yapılır.

## Ölçekleme: keskinlik şart
- Her sprite `image-rendering: pixelated` ile çizilir.
- **Bir sanat pikseli = tam sayıda CİHAZ pikseli.** CSS pikseli değil, cihaz pikseli esas alınır: `deviceScale = max(1, min(floor(W·dpr / minW), floor(H·dpr / h)))`, CSS ölçeği `deviceScale / dpr`. DPR 3'lü telefonda 4 cihaz pikseli 1,333 CSS pikselidir ve yine pırıl pırıl keskindir. Hesap `src/sceneFit.ts` içindeki saf `sceneFit(level, W, H, dpr)` işlevindedir; her katın görünür penceresi (`VIEW`) ve vazgeçilmez en dar genişliği (`minW`) vardır. Ölçek hiçbir zaman 1 CSS pikselinin altına inmez (`ceil(dpr)` cihaz pikseli alt sınırdır).
- **Dar ekran:** pencere ekrana sığmazsa ölçek küçülmez, pencere iki yandan eşit kırpılır (en fazla `minW`'ye kadar; örneğin 4. kat 360 px'te kırpılır). Kesirli cihaz pikseli ölçeğine asla düşülmez.
- **DPR değişimi:** `useDevicePixelRatio` (`matchMedia('(resolution: Ndppx)')` + `resize`) yakınlaştırma ve ekran değişimini izler; ölçek yeniden hesaplanır. `useElementSize` kutu genişliğini kesirli ölçer.
- **Sahne cihaz pikselinde dizilir.** `OfficeScene` içindeki `.office-scene__art` sarmalayıcısı tam sayı cihaz pikseli uzunluklarıyla (`--s` = `deviceScale`, `px(n)` = `n·deviceScale` px) dizilir ve `transform: scale(1/dpr)` ile CSS düzenine küçültülür. Sebep: kesirli CSS uzunlukları (1,333 px) düzen motorunda 1/64 px'e kırpılır ve görüntünün ortasında bir sütun/satırın iki kez örneklenmesine (dikiş) yol açar; tam sayı uzunluklar ve saf ölçek dönüşümünde bu olmaz (ölçüldü: tek bir ızgara kayması, dikiş yok). Dokunma hedefleri (`.scene-hotspot`) ve duygu balonu `--k` (= dpr) ile çarpılır; sarmalayıcının dışındaki parçalar (hafta balonları, teslim rozeti) normal CSS pikselidir.
- **İsim etiketi (`NameTag.tsx`):** yazı ve kutu cihaz pikseline oturur. Yazı boyutu, satır yüksekliği, iç boşluk ve köşe yarıçapı `tagVars` ile tam sayı cihaz pikseli olarak `.office-scene__art` üzerine `--tf/--tlh/--tp/--tr` diye yazılır (eski `clamp(7px, 2.5cqw, 10px)` değeri aynı, yalnızca yuvarlanmış). Ortalama için `translate(-50%)` yok: bileşen kendi yazısını ölçer, genişliği çift sayıda cihaz pikseline yuvarlar ve `margin-left: -genişlik/2` verir. Renk `--tag-bg` / `--tag-text` belirteçleridir (her temada 4,5:1, `themeCss.test.ts` sınar); eski yarı saydam gri etiket kalktı. `office.mjs` etiket kutularının dört kenarını da cihaz ızgarasında denetler (`ALIGN tag "…"`).
- **Konum yalnızca cihaz ızgarasında:** sahnenin kenar payı `sceneFit().offset` ile `1/dpr`'nin katına yuvarlanır; üst öğelerin bıraktığı 0,15 cihaz pikselini aşan kayma, ölçülerek (`getBoundingClientRect`) göreli bir `left/top` ile geri çekilir. Yürüme ve nefes animasyonları `steps()` ile sanat pikseli başına bir adım (= tam sayı cihaz pikseli) atar. Sahne CSS geçişi (`transition`) almaz: hareket azaltma açıkken `*` kuralı her değişimi 0,01 ms'lik geçişe çevirir ve ölçümü yanıltır.
- **2. kat çift çözünürlük (EPX) saklanır:** saklanan bir piksel 1/2 sanat pikselidir; bu yüzden 2. kat yalnızca **çift** `deviceScale` alır (örneğin 390 px DPR 2'de 3 sığar ama 2 seçilir). Çift ölçek 1 CSS pikselin altına düşecekse yukarı yuvarlanıp biraz daha kırpılır. Tek kalan durum DPR 1 ekrandır (ölçek 1: saklanan piksel yarım cihaz pikseli; küçültme sırasında örnekleme düzensiz olabilir). Yeni bir kat çift çözünürlükte saklanırsa `sceneFit.ts` içindeki `STORED` tablosuna eklenir.
- **Sahne dışı sprite'lar (`Avatar`):** istenen ölçek `spriteScale(ölçek, dpr, saklanan)` ile en yakın tam sayı cihaz pikseline yuvarlanır (çift çözünürlük: çift sayı); örneğin DPR 2,625'te `scale=2` → 5 cihaz pikseli. Boyut en çok yarım cihaz pikseli kadar değişir. `Gallery.tsx` içindeki `GearDesk` (`.gallery__gear-desk`) da bunu kullanır; yüzdeyle boyanan başka sprite varsa aynı kural uygulanmalıdır.
- Yüzde genişlik ve yarım piksele düşen konum yok. Sahne içi konumlar tuval pikseli cinsinden verilir.
- Doğrulama: `node tools/screens/office.mjs <klasör>` her kat için 390@3, 360@3, 412@2,625 ve 390@2 görüntüsü alır; sahne ve oda katmanının cihaz pikseline oturduğunu (düzen 1/64 px tuttuğu için sınır: 4/64·dpr cihaz pikseli), etiketlerin pencerede kaldığını ve ay şeridi/alt gezinme ile çakışmadığını denetler.

## Adlandırma
`PT_PIX_<Kat ya da küme>_<Parça>_<değişke>_v001.png`. Adlı karakterler oyundaki adlarıyla: `Tekir`, `Koksal`, `Nermin`, `Cem`, `Elif`, `Derya`.

## Doğrulama
- Üretilen her yeni parçanın 4× önizlemesine bakılır (görüntü dosyası açılıp incelenir).
- Oyunda 360 ve 390 px ekran görüntüsünde sahne piksel ızgarası eşit mi (titreme, bulanıklık yok mu) kontrol edilir.

## A4'ten öğrenilenler
- Ön ekler: 1. kat boş, `S2_`..`S4_` katlar, `S5_` yazılım ekibi, `S6_` şube, `S7_` 5. kat Genel merkez. Yazılım ve şube görünümü `OfficeScene` içinde zaten `S5_`/`S6_` çizimlerini kullanır (4. kat tuvali üzerinde). Yeni küme için çakışmayan ön ek seçilir.
- Gerçek renk sayıları belgedeki ~32'den büyüktür: oda katmanı en çok 80, diğer katman en çok 40, bir katın tüm renkleri en çok 180 (üç ten tonu, boyama kaynakları ve adlı kadro dahil). `check_assets.py` bu sınırları uygular.
- Eski üç dosyada (`OvertimeCup`, `S2_`/`S4_Decor_HappyHour`) yarı saydam gölge piksel vardır; denetimde izinli listede. Yeni dosyalarda alfa yalnız 0 ya da 255.
- 2. kat çift çözünürlükte (EPX) saklanır; ayakta karakter yüz ayrıntısı `characters.hires_face` ile 2. katta yeniden çizilir. Yeni karakter eklerken ikisini de dene.
- Adlı karakter eklemek: `characters.py` içine çizim, `generate_assets.py` içinde `STATIONS` konumu; şerit ve manifest otomatik oluşur. Sprite köşede kalmasın diye derinlik için karo `u+v` değerine bak.
- Simge: ana çizim küçük ızgarada yapılır, yalnızca tam sayı katıyla büyütülür; uyarlanabilir simgede işaretin köşeleri güvenli yarıçap (128 ızgarada 39 px) içinde kalmalı.
- Büstler 40×48 ve katın tuvalinden bağımsızdır; 4× önizlemede yüz, imza nesne ve renk 1× boyutta ayırt edilmelidir.

## Mağaza ve yerel uygulama görselleri (`npm run store-art`)
Tek komut (`python3 tools/pixel/store_art.py`) hepsini üretir; elle adım yok, yeni npm bağımlılığı yok (`@capacitor/assets` sharp ile yumuşatarak yeniden örnekler, piksel sanatına uymaz). Çıktı her çalıştırmada birebir aynıdır. Argümansız: `public/icons` + `ios/` + `android/`; klasör verilirse yalnızca web/mağaza seti oraya yazılır (`generate_assets.py` bunu çağırır).
- **Ana çizim:** 26×26 işaret (`motif()`), 64×64 simge ana dosyası (×16 = 1024), 54×54 uyarlanabilir katman ana dosyası, 60×60 açılış simgesi, 12×12 bildirim simgesi. Hepsi yalnızca tam sayı katıyla büyür.
- **iOS:** `AppIcon-512@2x.png` 1024×1024 **RGB** (alfa kanalı yok, App Store şartı); `Splash.imageset/splash-logo{,@2x,@3x}.png` (sanat pikseli 4/8/12 px = 4 pt), saydam; `LaunchScreen.storyboard` navy (#24364b) zemin üstüne ortalar. İlk boyamadaki gövde rengi de navy olduğundan açılışla ilk ekran arasında renk sıçraması yok; `capacitor.config.ts` içindeki web görünümü arka planı da navy.
- **Android** (her yoğunlukta mdpi..xxxhdpi): `mipmap-*/ic_launcher_{foreground,background,monochrome}.png` (108 dp katman: 108/162/216/324/432 px = ana dosya ×2/3/4/6/8), `ic_launcher.png` ve `ic_launcher_round.png` (48/72/96/144/192 px; **tek istisna**: 72, 96 ve 144 px, 64 ana dosyadan en yakın komşu örnekleme, yumuşatma yok, birkaç sanat pikseli 1 px geniş), `drawable-*/splash_icon.png` (240 dp, sanat pikseli 4 dp), `drawable-*/ic_stat_payroll.png` (24 dp, beyaz silüet), `values/colors.xml` (`splash_background`, `notification_accent`). `mipmap-anydpi-v26/*.xml` üç katmanı (arka plan, ön plan, tek renkli) bağlar. Açılış `styles.xml` içinde Android 12 splash API'si (`windowSplashScreenBackground`, `windowSplashScreenAnimatedIcon`); bildirim simgesi ve vurgu rengi `capacitor.config.ts` → `LocalNotifications.smallIcon/iconColor`.
- **Web:** `public/icons/icon-maskable-512.png` (uyarlanabilir ön plan + arka plan, işaret %80 güvenli dairenin içinde) manifestte `maskable` olarak durur.
- Tek renkli (Android 13 tematik) katman: işaretin silüeti; lira, metin çizgileri ve para ile kâğıt arasındaki boşluk oyulur.

## Temalar
Palet temaları aynı odayı ve arayüzü başka renklerle gösterir; yerleşim, çizim ve oyun kuralları değişmez. Katalog `src/theme/themes.ts` dosyasındadır; varsayılan tema hiçbir şeyi değiştirmez (CSS ve PNG dosyaları olduğu gibi kalır, tuval kullanılmaz).
- **Yeni tema eklemek:** `THEMES` listesine bir kayıt ekle (kimlik, Türkçe ad, `ui` tonu, `scene` tonu). `npm run themes` çalıştır: `src/styles.css` içindeki `:root` renk değişkenlerinden `src/theme/themes.css` üretilir (elle düzenlenmez). Sonra `themeCss.test.ts` testinin söylediği `themeColor` ve `swatch` değerlerini kayda yaz. Test her temada anahtar metin/arka plan çiftlerini WCAG AA ile (gövde 4,5:1, büyük metin ve simge 3:1) sınar.
- **Arayüz:** renk yalnızca `:root[data-theme="…"]` altında değişken olarak değişir; bileşende sabit renk yazılmaz. `luminance: 'keep'` (açık tema) ve sayı (koyu tema, ters çevirme) kontrast oranlarını varsayılan temayla aynı tutar.
- **Sahne:** oda, mobilya ve dekor katmanları `recolor.tsx` içindeki tuval boyamasından geçer. **Birebir eşleme kuralı:** her kaynak renk, yalnızca kendisine bakılarak tek bir sonuç renge gider (`sceneMap.ts`); karıştırma, kenar yumuşatma ve alfa değişikliği yok, saydam piksel atlanır. Böylece çizim keskin kalır. Ana hatlar (`#1a2838`) hiçbir temada değişmez; karakterlerin ten, saç ve giysi renkleri kendi Look renkleridir ve temadan etkilenmez (Tekir Abi ve stajyer dahil). Belirli bir rengi elle düzeltmek için `scene.colours` kullanılır.
- **Soğuk açılış:** kayıtlı tema varsayılan değilse tuval boyaması bitene kadar katman boş kalmaz; `SceneImg` (önceki temanın kopyası yoksa) önce sanat dosyasının kendisini gösterir, boyalı kopya hazır olunca aynı karede yerine geçer. Boyut aynı olduğu için yerleşim kaymaz. Boyama yine tek tek, birebir eşlemeyle yapılır.
- **Gece teması sahnesi:** sıcak renkler (krem, bej, turuncu) maviye doğru çekilirken en kısa yoldan geçen eşik pembe/mora düşer. Bu yüzden `gece` sahne tonu `keep: 0` (hepsi tek mavi tonda, ayrım açıklıktan gelir). Yeni koyu tema eklerken kat 2 ve 3 görüntülerine bak: krem masa ve duvar pembe/mor çıkmamalı.
- **Önbellek:** (görüntü, tema) başına bir tuval; tema değişince diğer temaların kopyaları silinir. Yeni tema ilk açılışta katman başına bir kez boyanır.
- **Doğrulama:** her yeni tema için 390 px'te 1., 2., 3. ve 4. kat ofis ile profil ekranı görüntüsü alınır (`THEME=gece WIDTHS=390 FLOORS=floor2,floor3 node tools/screens/office.mjs <klasör>`; `FLOORS` kat adlarını alır).
