# Test stratejisi

## Katmanlar
| Katman | Araç | Ne sınar |
|---|---|---|
| Birim | `vitest` (`src/**/*.test.ts`, node ortamı) | Her kural işlevi ve her eylem: mutlu yol, reddedilme, sınır değerler |
| Değişmez | `validateGameState` | Bot her ay sonunda durumu doğrular; yeni alanlar ve kasa yolları doğrulayıcıda olmalı |
| Denge | `src/balance.test.ts` (hızlı korumalar), `npm run balance` (uzun rapor, `src/*.report.ts`) | Varış ayları, marjlar, yeniden yapılandırma, moral; `away.report.ts`: hiç karar vermeyen oyuncu, 5. katta 12 saatlik tek `TICK` süresi ve sonucun `TICK_HASH` ile sabitlenmesi (sonuç değişirse bilinçli güncellenir) |
| Zaman | Sahte saat (`src/clock.test.ts`): `TICK` eylemine elle `now` verilir | Kapalıyken akan aylar, saat geri alınırsa yok sayma, 12 saat sınırı, talimatların uygulanması |
| Ekran | `npm run screens` (Playwright, 360/390/430 px, DPR 2, dokunmatik) | Taşma, kesilen metin, 44 px altı hedef. Bekleme kuralı: her görüntü ve denetimden önce `tools/screens/ready.mjs` içindeki `waitForScreen` çalışır (PixelLoader yok, tembel parça ve CSS, yazı tipleri ve görseller yüklü, yerleşim iki okumada aynı); süre dolarsa betik senaryo, genişlik ve adım adıyla hata verir, sabit `waitForTimeout` bu iş için kullanılmaz. Her betik sonunda `Loader check: 0 loader captures` yazar. Kayıt tohumlama kuralı: senaryo kaydı uygulama hiç çalışmadan yazılır (`tools/screens/seed.mjs`: senaryo uygulamasız bir kalıp sayfada hesaplanır, `addInitScript` ilk yüklemeden önce yazar); "sayfayı aç, localStorage'a yaz, yeniden yükle" kalıbı yasaktır, çünkü ilk uygulama boş oyunu sonradan yazıp senaryoyu ezer (kurulum sihirbazı açılır). Vite'ı kendisi başlatan her betik önce `assertPortFree` (`tools/screens/server.mjs`) çağırır; port doluysa açık mesajla düşer |
| Yerel | iOS simülatörü (`npx cap run ios`) | Açılış, güvenli alan, arka plana alma ve dönme, kayıt kalıcılığı |

## Kurallar
- Her yeni kural ve eylem için test yazılır. Düzeltilen her hata için, düzeltmeden önce kırılan bir test eklenir.
- Testler deterministiktir: tohum sabit, saat sahte, `Math.random` yok.
- Test verisi oyunun kendi kurucularıyla kurulur (`createPortfolio`, `newClient`, `catalogEntry`), elle nesne uydurulmaz.
- Uzun bot testleri `it(..., timeout)` ile açık süre sınırı alır (hızlı denge korumaları 20 sn, uzunlar 120 sn; `src/balance.test.ts`). Süre ölçen testler tek ölçüme güvenmez: 5. kat `TICK` testi 15 tekrarın medyanını alır. Tüm `npx vitest run` 3 dakikayı geçmemeli.
- Arayüz bileşenleri için ayrı birim testi yazılmaz; ekran görüntüsü ve senaryo ile doğrulanır. Arayüzde kural kalmışsa önce seçiciye taşınır, sonra seçici sınanır.

## Sahte saatle test
- Çekirdek saati hiç okumaz; her saat eylemi `now` taşır. Test sabit bir başlangıç (`T0`) seçer ve `now` değerini elle ilerletir; gerçek zaman beklenmez, zamanlayıcı taklidi (`vi.useFakeTimers`) gerekmez.
- Oyun `createPortfolio(seed, …)` ile kurulur, saat `startClock(state, T0)` ile başlar. Uzakta geçen süre için önce `APP_PAUSE`, sonra `TICK` ya da `APP_RESUME` gönderilir; öldürülen uygulama için duraklatmasız `APP_RESUME`.
- Her senaryoda sınananlar: ay ve hafta sayısı (`clockView`, `monthLengthMs`), belirlenimcilik (aynı bitiş zamanına farklı ara `TICK`lerle varılır, sonuç `toEqual` ile aynı), geriye giden `now`un hiçbir şeyi değiştirmemesi, her adımdan sonra `validateGameState`.
- Uzun koşular (240 ay, 20 tohum) yalnızca `TICK`, `APP_PAUSE` ve `APP_RESUME` ile oynar: talimatlar ve varsayılan seçimler saati hiç durdurmamalı, her ay ilerlemeli.
- Hız sınırı `away.report.ts` içinde ölçülür: 5. katta 12 saat sonra tek `TICK` 100 ms altında (15 tekrarın medyanı).
- Reducer bağlantısı `src/salesWiring.test.ts` ile korunur: indirgeyiciler her eylemi durağan bilir, hiçbir eylem "yükleniyor" diye reddedilmez ve sonuç yalnızca durum ve eyleme bağlıdır.

## Zaman arayüzü betikleri (Playwright sahte saati)
- `node tools/screens/first-session.mjs`: taze oyun, şirket adı, ilk müşteri; 1. ay 3 dakikada kendiliğinden kapanır (kart, pencere yok), kahve molası, 2. ve 3. ay, sonra saatlik aylar; `Gelişmeler`; arka plana geçip 5 saat uzakta kalma ve dönüş özeti (garajda 2× yok), Talimatlar anahtarları, 13 saat açık kalan ofisin "Ofis kapalı" hâli ve 20 saat uzakta kalınca özetin kapanışı söylemesi. Her adımda ekran görüntüsü alır, sayfa hatasında ve kendiliğinden açılan pencerede düşer. `-- --real` gerçek hızda ilk ayın 3 dakikada kapandığını bir kez doğrular. `SCREENS_OUT`, `SCREENS_WIDTH`, `SCREENS_THEME`, `SCREENS_URL` ortam değişkenleri vardır.
- `npm run screens -- time`: garaj ve 2. kat için zaman ekranlarını (ay şeridi, Gelişmeler, Talimatlar, kapanış kartı, dönüş özeti, ofis kapalı, yeniden yapılandırma) 360/390/430 genişlikte çeker; taşma ve 44 px denetimleri aynıdır. `THEME=gece` ile koyu tema geçişi.
- Sahte saatte arka plan, `document.visibilityState` ve `hidden` üzerine yazılıp `visibilitychange` gönderilerek benzetilir; `fastForward` bir hafta sınırı için tek `TICK` üretir, bu yüzden uzun açık kalmayı benzetirken sayfanın kendi zamanlayıcısı bir kez ateşlenir.

## "Bitti" tanımı (her görev)
1. `npx tsc -b` temiz.
2. `npx vitest run` tamamı geçiyor.
3. `npm run build` hatasız ve ardından `npm run size` geçiyor (ana paket ≤ 450 kB, açılış toplamı ≤ 680 kB, tek parça ≤ 700 kB).
4. Ekrana dokunan işte `npm run screens` çalıştırıldı, 360 ve 390 px görüntüleri açılıp bakıldı, taşma listesi boş.
5. Ekonomiye dokunan işte `docs/dev/EKONOMI_KURALLARI.md` ölçüm kapısı sağlandı.
6. Kayıt şekli değiştiyse `SAVE_VERSION` arttı.
7. Değişiklikler commit edildi; ajan raporunda ne yapıldığı, neyin yapılmadığı ve bilinen sorunlar yazıyor.
