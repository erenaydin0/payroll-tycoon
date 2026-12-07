# Payroll Tycoon pixel-art görsel kaydı (v0.2)

Tarih: 30 Kasım 2026. Stil kararı: sanat dili yumuşak low-poly yerine **2:1 izometrik pixel art** oldu. Önceki ImageGen setinin (`ART_ASSETS_v0.1.md`) yerini alır; eski PNG'ler depodan kaldırıldı, geçmişte git kaydında durur.

## Yöntem
Bütün sprite'lar `tools/pixel/generate_assets.py` ile kodla çizilir (yalnızca Python standart kütüphanesi, `pixlib.py` kendi küçük çizim ve PNG yazıcısını içerir). Dış varlık, model çıktısı veya üçüncü taraf lisansı yoktur. Yeniden üretmek için:

```bash
python3 tools/pixel/generate_assets.py --no-store
```

## Kurallar
- Tuval 240×182 piksel (duvarlar 64 px; ilk sürümde 240×160). Katmanlar tuvale çizilir, opak sınırlarına kırpılıp saklanır ve `src/art/artRects.ts` dikdörtgeniyle yerine konur; ekranda `image-rendering: pixelated` ile tam sayı katıyla büyütülür.
- **Üç çözünürlük (8 Aralık 2026, P2):** her dosya aynı adla 1× (`public/assets/`), 2× (`public/assets/x2/`) ve 3× (`public/assets/x3/`) olarak üretilir. Oyun `deviceScale`'i tam bölen en büyük seti gösterir (`docs/dev/PIXEL_ART.md` → Ölçekleme). Eski "2. kat 2× saklanır" özel durumu kalktı.
- **Asal ölçek setleri (8 Aralık 2026, P3/K14):** 1. ve 2. kat ayrıca 5× (`public/assets/x5/`), 1. kat 7× (`public/assets/x7/`) olarak üretilir; büstler ve fazla mesai kupası 1. katla gider. Böylece ölçeği 5 ya da 7 olan telefonlar (430@3, DPR 3,5 ve 4) 1× set yerine kendi setini görür. Boyut: 5× 156 KB (89 dosya), 7× 123 KB (39 dosya), klasörün tamamı 1410 KB.
- 2:1 izometri: yarım karo 20×10 px. Işık sol üstten; sol-ön yüzler açık, sağ-ön yüzler koyu.
- Marka paleti (Navy, Teal, Cream, Frost, Coral, Sage, Wood, Slate) her renk için 2-3 tonla genişletildi. Kontur saf siyah değil koyu lacivert (`#1A2838`).

## Katmanlar (alttan üste)
`PT_PIX_Room_S1_v001` (oda, zemin, halı, pencere, kapı, poster) → `PT_PIX_Cabinet_Plant_v001` → `PT_PIX_Founder_Seated_v001` → `PT_PIX_Desk_Basic_v001` (masa, hesap makinesi, kupa, eller) → `PT_PIX_PaperStack_{1..5}_v001` (ilerlemeye göre evrak yığını).

## Sonraki
Çalışan, Tekin Abi, S2 odası ve ikonlar aynı betiğe eklenir. Karakter animasyonu için çok kareli sprite sayfası gerekir.

## Cila ve animasyon (30 Kasım 2026)

- Sahne 4:3'e kırpıldı (tuval x 20..220, y 12..162) ve dikeyde ekran genişliğini doldurur.
- Kurucu katmanlara ayrıldı: sandalye, gövde (`m`/`f`), kafa (`m`/`f` × 3 ten), göz kırpma, eller (3 ten × a/b kare). Pencere sadeleştirildi (tek ara çıta, sarılı perde, bulut).
- Animasyonlar yalnızca CSS: nefes (3,6 sn, 1 piksel), göz kırpma (5,2 sn), yazma (eller a/b, 1,7 sn). Ay raporu ekranında eller durur. `prefers-reduced-motion` ile hepsi kapanır.
- Kurulum ekranı: şirket adı, kurucu adı, kadın/erkek, ten rengi. `GameState.profile` isteğe bağlıdır; eski kayıtlar geçerli kalır ve ilk açılışta kurulumu görür.

## 2. seviye ofis (30 Kasım 2026)

- `use_scene(2)`: tuval 280×190, oda 6×5 karo; oyun 4:3 kırpar (x 20..260, y 0..180). 1. seviye dosyaları aynen kaldı.
- Yeni dosyalar `PT_PIX_S2_*`: oda (kitaplık, saat, geniş halı), dolap, sandalye, masa, kurucu katmanları, evrak yığınları ve `Tekin_a/b`.
- İkinci masa ve çalışan ayrı dosya değildir: kurucu setinin (50, 25) piksel kaydırılmış kopyasıdır. Çalışan görünümü `employeeLook()` ile kurucudan farklı seçilir.
- Tekin Abi yürüyüşü yalnızca CSS (26 sn döngü, kapıdan masaların önüne gidip döner). Hareketi azalt açıkken kapıda durur.

## A4 envanteri: 5. kat, adlı karakterler, mağaza görselleri (7 Aralık 2026)

### Yeniden üretim
```bash
python3 tools/pixel/generate_assets.py --no-store   # public/assets, x2/, x3/, x5/, x7/ (+ şeritler), manifest, src/art/artRects.ts
python3 tools/pixel/check_assets.py           # kural denetimi, hata varsa çıkış kodu 1
PREVIEW=/tmp/p.png PREVIEW_RES=3 python3 tools/pixel/generate_assets.py --no-store /tmp/out   # seçilen setten birleşik önizlemeler (p_s2, p_s3, p_s4, p_s7)
```
Bayraklar: `--no-strips` şeritleri yazmaz, `--no-store` simgeleri yazmaz, `--store=KLASÖR` simgeleri başka klasöre yazar. Çıktı klasörü verilirse simgeler yazılmaz. Üreteç deterministiktir; mevcut dosyalar bayt bayt aynı kalır.

### 5. kat: "Genel merkez" (`S7_`)
`S5_` yazılım ekibi, `S6_` şube odası olduğu için ön ek **`S7_`**. Tuval 390×260, yerleşim 4. katla aynı (`POS[5] = POS[4]`). Oyuna bağlı: 5. kat ana ofisi `S7_` setini çizer (`FLOOR_PREFIX` in `OfficeScene.tsx`, yerleşim `LAYOUT[5] = LAYOUT[4]`, görünür pencere `sceneFit.ts` `VIEW[5]`); yazılım (`S5_`) ve şube (`S6_`) görünümleri 4. kat tuvalinde kalır. Parçalar 4. katla aynı adlarla: `Room, Cabinet_Plant, Chair, Chair_Ergo, Desk_Basic, Desk_Wide, Desk_Exec, Desk_Analyst, Gear_*, Laptop_Used/New, PaperStack_1..5, Decor_{plant,frame,trophy,sales,HappyHour}, Blink_1..3, Hands_*, Head_*, Torso_*, Intern_a/b, Tekir_a/b`.
Görünüm: açık traverten zemin ve pirinç şerit, koyu lacivert ve pirinç halılar, ceviz paneller, kabarık gündüz silueti (sol duvarın tamamı ve sağ duvarda ikinci panoramik pencere), pirinç şirket levhası, konyak deri koltuklar ve kanepe, cam sehpa, ayaklı lamba. `Decor_HappyHour` bu katta yarı saydam gölge çizmez.

### Adlı karakterler
Sabit paletleri vardır (`tools/pixel/characters.py`), çalışma zamanında boyanmazlar. Hepsi `_a`/`_b` iki karelidir; tuval katın tuvalidir ve ayak konumu aşağıdaki gibidir (sanat pikseli; `manifest.json` → `characters` aynı bilgiyi verir).

| Karakter | Dosya adı | İmza | Katlar |
|---|---|---|---|
| Tekir Abi | `S{2,3,4,7}_Tekir_{a,b}` (eski `Tekin_*` dosyaları silindi) | çay tepsisi, bıyık | 2-5, kapı noktası (0.6, V-0.55) |
| Köksal Bey | `S{4,7}_Koksal_{a,b}` (masa altı) + `Koksal_Hands_{a,b}` (masa üstü) | gümüş saç, yuvarlak altın çerçeveli gözlük, lacivert takım | 4, 5; (0, 3.0) koltuğu, `Desk_Analyst` ile |
| Nermin Hanım | `S{2,3,4,7}_Nermin_{a,b}` | erguvan ceket, hesap makinesi, kulak arkası kalem | 2+ |
| Cem | `S{3,4,7}_Cem_{a,b}` | koyu turkuaz tişört, açık dizüstü, mercan kablo sargısı | 3+ |
| Elif | `S{3,4,7}_Elif_{a,b}` | hardal hırka, kızıl at kuyruğu, kulaklık ve mikrofon | 3+ |
| Derya Hanım | `S{4,7}_Derya_{a,b}` | yeşil blazer, sarı topuz, kroki panosu | 4+ |

Ayak noktaları (tuval pikseli, her sette aynı): 
- 2. kat: Nermin (7.1, 3.3) karosu. 3. kat: Nermin (8.2, 6.2), Cem (8.4, 3.6), Elif (1.0, 4.4). 4. ve 5. kat: Nermin (4.2, 6.7), Cem (9.7, 2.7), Elif (2.0, 6.4), Derya (6.8, 6.8). Kesin piksel değerleri `manifest.json` içinde `characters.<ön ek>.<ad>.feet`.
- Köksal çapası (4. ve 5. kat): `characters.S4_.Koksal.anchor`. Çizim sırası: sandalye, `Koksal_*`, `Desk_Analyst`, `Koksal_Hands_*`, evrak.
- Ayakta karakterler kendi opak sınırlarına kırpılmış katmanlardır (dikdörtgen `artRects.ts`); sahnedeki derinlik sırası için karo `u+v` toplamı kullanılır (büyük olan öne).

Portre büstleri: `PT_PIX_Bust_{Tekir,Koksal,Nermin,Cem,Elif,Derya}_v001.png`, 40×48, saydam arka plan, doğrudan kart üzerine çizilir (kırpma gerekmez).

### Oyuna bağlı olanlar (7 Aralık 2026, E2a)
- Tekir Abi (2-5. kat) ve Köksal Bey (4-5. kat, kendi masasında) kendi sprite'larıyla çizilir; kartlarda ve diyaloglarda `Bust_Tekir` / `Bust_Koksal` görünür (`Avatar person=`). Veri: `src/cast.ts` (`CAST`).
- Animasyon `_a`/`_b` kare dosyalarıyla, `steps()` ile (`.office-scene__frame-a/-b`); şeritler oyunda kullanılmıyor, yalnızca manifestte duruyor.
- Henüz oyuna bağlı olmayanlar: Nermin, Cem, Elif, Derya (oyun durumunda karşılıkları yok). Eklemek `CAST` içine bir kayıt (`kind: 'stander'`, `feet` ve `tile` değerleri `manifest.json` → `characters` içinden) ve `HomeStage.tsx` içinde `cast` listesine bir satırdır.
- Ad etiketleri ve baloncuklar görünür pencerenin içinde kalır (`src/sceneTags.ts`).

### Sprite şeritleri
Her animasyonlu karakter ve kat için `PT_PIX_<ön ek>_<Ad>_strip_v001.png`: kareler yatay yan yana, karelerin opak piksellerinin birleşimine kırpılmış. `manifest.json` → `strips.<dosya>`: `frameCount`, `frameWidth`, `frameHeight`, `offset` (şeridin katın tuvalindeki sol üst konumu); hepsi sanat pikseli, her setteki dosya bunların `res` katıdır. Kullanım: kutu `offset` konumuna konur, arka plan şeridi `steps(frameCount)` ile kaydırılır. Tekil kare dosyaları duruyor.

### Mağaza görselleri (`public/icons/`, `tools/pixel/store_art.py`)
`app-icon-1024.png` (opak, 64×64 ana çizim ×16), `adaptive-foreground-1024.png` (saydam, işaret güvenli bölgenin içinde), `adaptive-background-1024.png`, `splash-2732.png` (düz lacivert `#24364b`, ortada ×24 büyütülmüş logo). `icon-180/192/512.png` yeni ana çizimden yeniden üretildi (512 ve 192 tam katlar, 180 en yakın komşu).
