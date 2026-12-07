# Test stratejisi

## Katmanlar
| Katman | Araç | Ne sınar |
|---|---|---|
| Birim | `vitest` (`src/**/*.test.ts`, node ortamı) | Her kural işlevi ve her eylem: mutlu yol, reddedilme, sınır değerler |
| Değişmez | `validateGameState` | Bot her ay sonunda durumu doğrular; yeni alanlar ve kasa yolları doğrulayıcıda olmalı |
| Denge | `src/balance.test.ts` (hızlı korumalar), `npm run balance` (uzun rapor) | Varış ayları, marjlar, iflas, moral |
| Zaman | Sahte saat: `TICK` eylemine elle `now` verilir | Kapalıyken akan aylar, saat geri alınırsa yok sayma, 12 saat sınırı, talimatların uygulanması |
| Ekran | `npm run screens` (Playwright, 360/390/430 px, DPR 2, dokunmatik) | Taşma, kesilen metin, 44 px altı hedef |
| Yerel | iOS simülatörü (`npx cap run ios`) | Açılış, güvenli alan, arka plana alma ve dönme, kayıt kalıcılığı |

## Kurallar
- Her yeni kural ve eylem için test yazılır. Düzeltilen her hata için, düzeltmeden önce kırılan bir test eklenir.
- Testler deterministiktir: tohum sabit, saat sahte, `Math.random` yok.
- Test verisi oyunun kendi kurucularıyla kurulur (`createPortfolio`, `newClient`, `catalogEntry`), elle nesne uydurulmaz.
- Uzun bot testleri `it(..., timeout)` ile açık süre sınırı alır. Tüm `npx vitest run` 3 dakikayı geçmemeli.
- Arayüz bileşenleri için ayrı birim testi yazılmaz; ekran görüntüsü ve senaryo ile doğrulanır. Arayüzde kural kalmışsa önce seçiciye taşınır, sonra seçici sınanır.

## "Bitti" tanımı (her görev)
1. `npx tsc -b` temiz.
2. `npx vitest run` tamamı geçiyor.
3. `npm run build` hatasız.
4. Ekrana dokunan işte `npm run screens` çalıştırıldı, 360 ve 390 px görüntüleri açılıp bakıldı, taşma listesi boş.
5. Ekonomiye dokunan işte `docs/dev/EKONOMI_KURALLARI.md` ölçüm kapısı sağlandı.
6. Kayıt şekli değiştiyse `SAVE_VERSION` arttı.
7. Değişiklikler commit edildi; ajan raporunda ne yapıldığı, neyin yapılmadığı ve bilinen sorunlar yazıyor.
