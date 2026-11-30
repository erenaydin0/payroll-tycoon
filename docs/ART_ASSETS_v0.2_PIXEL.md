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
