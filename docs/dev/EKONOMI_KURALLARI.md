# Ekonomi kuralları

Tasarımın kaynağı `docs/EKONOMI_PLANI.md` ve `docs/MOBIL_GECIS.md` bölüm 4'tür. Bu dosya, uygularken bozulmaması gereken kuralları ve ölçüm kapısını özetler.

## Değişmezler
- Para kuruş, tam sayı. Birim iş "standart bordro" (sb); liste ücreti `SB_FEE` 500 TL/sb.
- Ölçek sabitleri `src/economy.ts` dosyasındadır: `MINIMUM_WAGE`, `LEVEL_PAY`, `LEVEL_CAPACITY`, `SIZE_BANDS`, `OFFICES`, `LICENCE`.
- **Müşteri sayısı hedef değildir.** Her katta her büyüklükte müşteri gelebilir; büyümeyi ekip kapasitesi sınırlar. Müşteri sayısına sınır, devir mekaniği ya da teklif süzgeci önerilmez. Botlar ekibin teslim edebileceği her teklifi alır ve kasa elverdiğinde bunun için işe alım yapar.
- İtibar cezası ücret payına göredir (`reputationDelta`, `src/shop.ts`). 2. kata taşınma 35 itibar ister; bu şart kalkarsa "hep ilk seçenek" oyuncusu batar.
- Kat hedef marjları (dolu ofis, vergi öncesi): %44 / %25 / %24 / %13 / %37.
- Geri dönüş süreleri: ekipman ve yan hak 3–6 ay; eğitim ve pazarlama 6–12; program, belge ve itibar yatırımı 12–24; taşınma 18–30; bina, şube ve rakip alımı 48–72 ay.
- Reklam ve Kaşe, TL ekonomisinin yerine geçmez: Kaşe ile TL satın alınmaz, yalnızca zaman, kolaylık ve kozmetik alınır (ayrıntı `UYGULAMA_PLANI.md`, "Para kazanma").

## Ölçüm kapısı (`npm run balance`)
40 tohum, 260 ay, `policies.managed`. Bir ekonomi görevi ancak şunlar sağlanınca biter:
| Ölçüt | Hedef |
|---|---|
| Kat varış ayı medyanı | 16 / 60 / 112 / 235, her biri ±%20 içinde |
| Dolu ofis marjı medyanı | Hedefin ±5 puanı içinde |
| Akıllı botta iflas ya da yeniden yapılandırma | 0/40 |
| 5. kata varan | En az 36/40 |
| 120. ayda ekip morali | 60–85 |
| Dikkatsiz oyuncu (`balance.test.ts`, 100 tohum) | Hep ilk ve hep ikinci seçenekte 60 ayda batmaz |

Enflasyon geldikten sonra karşılaştırmalar **reel** (enflasyondan arındırılmış) değerlerle ya da oran olarak yapılır; nominal kasa eşikleri yıllık endeksle birlikte taşınır.

## Çalışma yöntemi
- Bir kural değişmeden önce ve sonra `npm run balance` çıktısını karşılaştır; tabloyu `docs/EKONOMI_PLANI.md` "Sonuç" bölümüne aşama başlığıyla ekle.
- Hızlı ölçüm için geçici `src/zz*.report.ts` yaz, `process.stderr.write` ile bas, `npx vitest run -c vitest.balance.config.ts src/zzX.report.ts` ile çalıştır, bitince sil.
- Yeni bir mekanik botu etkiliyorsa `policies.managed` onu makul biçimde kullanır (oyuncu gibi). Bot yalnızca eylem gönderir.
- Sayı ayarlarken önce nedeni bul (hangi kalem, hangi ay), sonra tek bir sabiti değiştir ve yeniden ölç.
