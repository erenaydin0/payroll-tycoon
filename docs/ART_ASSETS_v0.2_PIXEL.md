# Payroll Tycoon pixel-art görsel kaydı (v0.2)

Tarih: 30 Kasım 2026. Stil kararı: sanat dili yumuşak low-poly yerine **2:1 izometrik pixel art** oldu. Önceki ImageGen setinin (`ART_ASSETS_v0.1.md`) yerini alır; eski PNG'ler depodan kaldırıldı, geçmişte git kaydında durur.

## Yöntem
Bütün sprite'lar `tools/pixel/generate_assets.py` ile kodla çizilir (yalnızca Python standart kütüphanesi, `pixlib.py` kendi küçük çizim ve PNG yazıcısını içerir). Dış varlık, model çıktısı veya üçüncü taraf lisansı yoktur. Yeniden üretmek için:

```bash
python3 tools/pixel/generate_assets.py public/assets
```

## Kurallar
- Tuval 240×160 piksel (3:2), her katman aynı boyutta ve `inset: 0` ile üst üste biner; ekranda `image-rendering: pixelated` ile büyütülür.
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
