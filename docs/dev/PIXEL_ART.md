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
- **Yalnızca tam sayı katları** (1×, 2×, 3×...). Ölçeği `src/sceneFit.ts` hesaplar: her katın görünür penceresi (`VIEW`: odanın opak sınırı) ve vazgeçilmez en dar genişliği (`minW`) vardır. Ölçek `min(floor(genişlik / minW), floor(yükseklik / h))`, en az 1'dir. Kalan boşluk kenar payıdır.
- **Dar ekran:** pencere ekrana sığmazsa ölçek küçülmez, pencere iki yandan eşit kırpılır (en fazla `minW`'ye kadar; örneğin 4. kat 360 px'te 1× ve 380'den 360'a kırpılır). Kesirli ölçeğe asla düşülmez.
- Yüzde genişlik, kesirli `transform: scale` ve yarım piksele düşen konum yok. Sahne içi konumlar tuval pikseli cinsinden verilir ve `--s` (ölçek) ile çarpılır: `OfficeScene.tsx` içindeki `px(n)` yardımcısı `calc(var(--s) * n px)` üretir. Yürüme animasyonları `steps()` ile tuval pikseli başına bir adım atar.
- Hareket (nefes, yürüme) tam piksel adımlarıyla yapılır.
- DPR 2 ve 3 ekranlarda ölçek CSS pikseli üzerinden tam sayı kaldığı sürece cihaz pikselinde de tam sayıdır.

## Adlandırma
`PT_PIX_<Kat ya da küme>_<Parça>_<değişke>_v001.png`. Adlı karakterler oyundaki adlarıyla: `Tekir`, `Koksal`, `Nermin`, `Cem`, `Elif`, `Derya`.

## Doğrulama
- Üretilen her yeni parçanın 4× önizlemesine bakılır (görüntü dosyası açılıp incelenir).
- Oyunda 360 ve 390 px ekran görüntüsünde sahne piksel ızgarası eşit mi (titreme, bulanıklık yok mu) kontrol edilir.

## A4'ten öğrenilenler
- Ön ekler: 1. kat boş, `S2_`..`S4_` katlar, `S5_` yazılım ekibi, `S6_` şube, `S7_` 5. kat Genel merkez. Yeni küme için çakışmayan ön ek seçilir.
- Gerçek renk sayıları belgedeki ~32'den büyüktür: oda katmanı en çok 80, diğer katman en çok 40, bir katın tüm renkleri en çok 180 (üç ten tonu, boyama kaynakları ve adlı kadro dahil). `check_assets.py` bu sınırları uygular.
- Eski üç dosyada (`OvertimeCup`, `S2_`/`S4_Decor_HappyHour`) yarı saydam gölge piksel vardır; denetimde izinli listede. Yeni dosyalarda alfa yalnız 0 ya da 255.
- 2. kat çift çözünürlükte (EPX) saklanır; ayakta karakter yüz ayrıntısı `characters.hires_face` ile 2. katta yeniden çizilir. Yeni karakter eklerken ikisini de dene.
- Adlı karakter eklemek: `characters.py` içine çizim, `generate_assets.py` içinde `STATIONS` konumu; şerit ve manifest otomatik oluşur. Sprite köşede kalmasın diye derinlik için karo `u+v` değerine bak.
- Simge: ana çizim küçük ızgarada yapılır, yalnızca tam sayı katıyla büyütülür; uyarlanabilir simgede işaretin köşeleri güvenli yarıçap (128 ızgarada 39 px) içinde kalmalı.
- Büstler 40×48 ve katın tuvalinden bağımsızdır; 4× önizlemede yüz, imza nesne ve renk 1× boyutta ayırt edilmelidir.

## Temalar
Palet temaları aynı odayı ve arayüzü başka renklerle gösterir; yerleşim, çizim ve oyun kuralları değişmez. Katalog `src/theme/themes.ts` dosyasındadır; varsayılan tema hiçbir şeyi değiştirmez (CSS ve PNG dosyaları olduğu gibi kalır, tuval kullanılmaz).
- **Yeni tema eklemek:** `THEMES` listesine bir kayıt ekle (kimlik, Türkçe ad, `ui` tonu, `scene` tonu). `npm run themes` çalıştır: `src/styles.css` içindeki `:root` renk değişkenlerinden `src/theme/themes.css` üretilir (elle düzenlenmez). Sonra `themeCss.test.ts` testinin söylediği `themeColor` ve `swatch` değerlerini kayda yaz. Test her temada anahtar metin/arka plan çiftlerini WCAG AA ile (gövde 4,5:1, büyük metin ve simge 3:1) sınar.
- **Arayüz:** renk yalnızca `:root[data-theme="…"]` altında değişken olarak değişir; bileşende sabit renk yazılmaz. `luminance: 'keep'` (açık tema) ve sayı (koyu tema, ters çevirme) kontrast oranlarını varsayılan temayla aynı tutar.
- **Sahne:** oda, mobilya ve dekor katmanları `recolor.tsx` içindeki tuval boyamasından geçer. **Birebir eşleme kuralı:** her kaynak renk, yalnızca kendisine bakılarak tek bir sonuç renge gider (`sceneMap.ts`); karıştırma, kenar yumuşatma ve alfa değişikliği yok, saydam piksel atlanır. Böylece çizim keskin kalır. Ana hatlar (`#1a2838`) hiçbir temada değişmez; karakterlerin ten, saç ve giysi renkleri kendi Look renkleridir ve temadan etkilenmez (Tekir Abi ve stajyer dahil). Belirli bir rengi elle düzeltmek için `scene.colours` kullanılır.
- **Önbellek:** (görüntü, tema) başına bir tuval; tema değişince diğer temaların kopyaları silinir. Yeni tema ilk açılışta katman başına bir kez boyanır.
- **Doğrulama:** her yeni tema için 390 px'te 1. ve 4. kat ofis ile profil ekranı görüntüsü alınır (`THEME=gece WIDTHS=390 node tools/screens/office.mjs <klasör>`).
