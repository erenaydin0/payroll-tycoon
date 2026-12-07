# Test stratejisi

## Katmanlar
| Katman | Araç | Ne sınar |
|---|---|---|
| Birim | `vitest` (`src/**/*.test.ts`, node ortamı) | Her kural işlevi ve her eylem: mutlu yol, reddedilme, sınır değerler |
| Değişmez | `validateGameState` | Bot her ay sonunda durumu doğrular; yeni alanlar ve kasa yolları doğrulayıcıda olmalı |
| Denge | `src/balance.test.ts` (hızlı korumalar), `npm run balance` (uzun rapor, `src/*.report.ts`) | Varış ayları, marjlar, yeniden yapılandırma, moral; `away.report.ts`: hiç karar vermeyen oyuncu ve 5. katta 12 saatlik tek `TICK` süresi |
| Zaman | Sahte saat (`src/clock.test.ts`): `TICK` eylemine elle `now` verilir | Kapalıyken akan aylar, saat geri alınırsa yok sayma, 12 saat sınırı, talimatların uygulanması |
| Ekran | `npm run screens` (Playwright, 360/390/430 px, DPR 2, dokunmatik) | Taşma, kesilen metin, 44 px altı hedef |
| Yerel | iOS simülatörü (`npx cap run ios`) | Açılış, güvenli alan, arka plana alma ve dönme, kayıt kalıcılığı |

## Kurallar
- Her yeni kural ve eylem için test yazılır. Düzeltilen her hata için, düzeltmeden önce kırılan bir test eklenir.
- Testler deterministiktir: tohum sabit, saat sahte, `Math.random` yok.
- Test verisi oyunun kendi kurucularıyla kurulur (`createPortfolio`, `newClient`, `catalogEntry`), elle nesne uydurulmaz.
- Uzun bot testleri `it(..., timeout)` ile açık süre sınırı alır. Tüm `npx vitest run` 3 dakikayı geçmemeli.
- Arayüz bileşenleri için ayrı birim testi yazılmaz; ekran görüntüsü ve senaryo ile doğrulanır. Arayüzde kural kalmışsa önce seçiciye taşınır, sonra seçici sınanır.

## Sahte saatle test
- Çekirdek saati hiç okumaz; her saat eylemi `now` taşır. Test sabit bir başlangıç (`T0`) seçer ve `now` değerini elle ilerletir; gerçek zaman beklenmez, zamanlayıcı taklidi (`vi.useFakeTimers`) gerekmez.
- Oyun `createPortfolio(seed, …)` ile kurulur, saat `startClock(state, T0)` ile başlar. Uzakta geçen süre için önce `APP_PAUSE`, sonra `TICK` ya da `APP_RESUME` gönderilir; öldürülen uygulama için duraklatmasız `APP_RESUME`.
- Her senaryoda sınananlar: ay ve hafta sayısı (`clockView`, `monthLengthMs`), belirlenimcilik (aynı bitiş zamanına farklı ara `TICK`lerle varılır, sonuç `toEqual` ile aynı), geriye giden `now`un hiçbir şeyi değiştirmemesi, her adımdan sonra `validateGameState`.
- Uzun koşular (240 ay, 20 tohum) yalnızca `TICK`, `APP_PAUSE` ve `APP_RESUME` ile oynar: talimatlar ve varsayılan seçimler saati hiç durdurmamalı, her ay ilerlemeli.
- Hız sınırı `away.report.ts` içinde ölçülür: 5. katta 12 saat sonra tek `TICK` 100 ms altında.

## "Bitti" tanımı (her görev)
1. `npx tsc -b` temiz.
2. `npx vitest run` tamamı geçiyor.
3. `npm run build` hatasız.
4. Ekrana dokunan işte `npm run screens` çalıştırıldı, 360 ve 390 px görüntüleri açılıp bakıldı, taşma listesi boş.
5. Ekonomiye dokunan işte `docs/dev/EKONOMI_KURALLARI.md` ölçüm kapısı sağlandı.
6. Kayıt şekli değiştiyse `SAVE_VERSION` arttı.
7. Değişiklikler commit edildi; ajan raporunda ne yapıldığı, neyin yapılmadığı ve bilinen sorunlar yazıyor.
