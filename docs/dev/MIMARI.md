# Mimari

Oyun çekirdeği saf TypeScript'tir: aynı durum ve aynı eylem her zaman aynı sonucu verir. React yalnızca durumu gösterir ve eylem gönderir.

## Katmanlar
| Katman | Yer | Kural |
|---|---|---|
| Kurallar (saf işlevler) | `src/economy.ts`, `src/portfolio/*`, `src/eventRules.ts`, `src/stories.ts`, `src/shop.ts`, `src/crew.ts`, `src/dev.ts`, `src/branch.ts`, `src/rivals.ts`, `src/management.ts`, `src/lateGame.ts` | React, DOM, saat, `Math.random` yok |
| Durum ve eylemler | `src/game/*` (`state.ts`, `reducer.ts`, `*Actions.ts`, `validate.ts`) | Tek giriş `gameReducer(state, action)`. Reddedilen eylem `feedback` döndürür, durumu bozmaz |
| Kayıt | `src/save.ts`, `src/storage.ts` | Yazmadan önce doğrular, bozuk kayıtta geri yükleme noktasına düşer, hiçbir şeyi silmez |
| Platform | `src/platform/*` (`index.ts` giriş ve açılış, `storage.ts`, `lifecycle.ts`, `haptics.ts`, `systemBars.ts`, `files.ts`, yerel uygulamalar `native.ts`) | Tarayıcı ve yerel (Capacitor) farkı burada biter: saklama, yaşam döngüsü, titreşim, durum çubuğu simgeleri, yedek dosyası; sonra bildirim, reklam, satın alma. Arayüz ve açılış kodu `./platform` üzerinden kullanır; kurallar bu katmanı bilmez |
| Arayüz | `src/App.tsx`, `src/app/*`, `src/home/*`, `src/screens/*`, bileşenler, CSS | Kural hesaplamaz; seçicileri (selector) ve eylemleri kullanır |
| Araçlar | `tools/pixel` (çizim üreteci), `tools/screens` (ekran görüntüsü), `src/balanceBot.ts` (denge botları) | Botlar yalnızca `gameReducer` eylemleriyle oynar |

## Durum
- `GameState` (`src/game/state.ts`): `profile`, `portfolio`, `month` (oyun 2. ayda başlar), `phase` (`offer` → `week` → `monthReport`), `cash`, `monthStartingCash`.
- `Portfolio` (`src/portfolio/model.ts`): kat, hafta (1–4), müşteriler, teklifler, çalışanlar, adaylar, tohum, ay içi para (`collected`, `oneOff`, `eventNet`), bekleyen olay kartı, itibar, yatırımlar, özel personel, yazılım ofisi, şube, hikâyeler, `history` (son 12 rapor).
- **Doğrulayıcılar çok sıkıdır** (`src/game/validate.ts`, `src/portfolio/validate.ts`, `src/guards.ts`): bilinmeyen alan reddedilir, türetilmiş değerler yeniden hesaplanır (maaş aralığı, rapor aritmetiği, ay içi kasa değişmezi `cash === monthStartingCash − oneOff + avans`). Her yeni alan ve ay içinde kasayı değiştiren her yeni yol doğrulayıcıya eklenir.

## Arayüz düzeni
- `src/App.tsx` yalnızca birleştirir: akış kancalarda (`src/app/use*.ts`: kayıt eşitleme, yedek ve geri yükleme, otomatik oynatma, taşınma, bildirim, müzik, arka planda animasyon durdurma), görünüm bileşenlerde (`src/app/*.tsx`: üst çubuk, iflas, final, taşınma ve kayıt diyalogları). Açılış ve uygulama indirgeyicisi `src/app/boot.ts` dosyasındadır.
- Ofis ekranı `src/home/` altındadır: `HomeScreen.tsx` birleştirir, `HomeStage.tsx` sahneyi ölçer, ay şeridi, kişi kartı, çipler ve ay kapanışı ayrı dosyalardadır. Ofis sahnesi `src/OfficeScene.tsx` (özellikler ve yerleşim) ile `src/scene/` altında bölünmüştür: `art.tsx` (katman ve piksel yardımcıları), `People.tsx` (oturan kişiler, masa eşyaları), `Figures.tsx` (ayakta duran, yürüyen kişiler, stajyer), `types.ts`. Hiçbir arayüz dosyası 300 satırı geçmez.
- Renkler `:root` değişkenlerindedir (`src/styles.css`); CSS dosyalarında onaltılık renk yazılmaz. Tema `:root[data-theme="..."]` altında bu değişkenleri ezer.

## Tur akışı
- `WORK_WEEK` (`src/game/weekActions.ts`): `applyWeek` o haftanın kapasitesini harcar; 1–3. haftada sıradaki haftaya geçer ve `rollEvent` çağırır; 4. haftada `closeMonth` (`src/portfolio/month.ts`) ayı kapatır ve `phase = monthReport` olur.
- `NEXT_MONTH` → `startMonth`: müşteri bordro sayıları oynar, kıdem artar, yeni adaylar, teklifler ve hedefler gelir.
- Gerçek zaman: saat çekirdeğe yalnızca `{ type: 'TICK', now }` eylemiyle girer. `TICK`, geçen süre kadar `WORK_WEEK`/`NEXT_MONTH` adımını aynı işlevlerle işler. Botlar ve testler sahte saat kullanır ya da adımları doğrudan gönderir.

## Rastgelelik
Yalnızca `mulberry32(seed)` ve `seedFromText` (`src/portfolio/random.ts`). RNG durumu saklanmaz; her kullanımda `(seed, ay, hafta, tuz)` ile yeniden kurulur. Kurallarda `Math.random` ve `Date.now` yasak.

## Para
Bütün tutarlar kuruş cinsinden tam sayıdır. Aylık gider formülünün tek kaynağı `src/portfolio/costs.ts` (`monthCosts`, `officeCosts`); ay kapanışı, tahmin (`forecast.ts`), bot ve rakipler bu işlevleri çağırır, kopyalamaz. Kıdem tazminatının tek kaynağı `severancePay` (`economy.ts`).

Fiyat düzeyi `src/inflation.ts` içindedir: her oyunun tohumlu enflasyon yolu, yıllık fiyat endeksi (`priceIndex`, Ocak'ta adım atar) ve üç ayda bir yükselen mal endeksi (`goodsIndex`). Sabitler ilk yılın fiyatlarıyla yazılır; kullanıldıkları yerde `priced(tutar, endeks)` ile o yılın fiyatına çevrilir.

## Bilinen borçlar (keşif, 7 Aralık 2026)
- "Yalnızca ay başında" kapısı `portfolioActions.ts` tablosunda ve ~25 arayüz noktasında tekrar ediyor. Zaman aşamasında tek seçiciye iner.
- Eski öğretici alanları (`client`, `invoice`, `payroll`, `reports`) durumda duruyor.
- Ay iki yerden okunuyor (`GameState.month` ve `history`).
- Köksal Bey ve Tekir Abi durum alanlarında ve kurallarda hâlâ eski adlarıyla (`goksel`, `tekin`, `HIRE_TEKIN`) geçiyor; çizim ve arayüz tarafı `koksal`/`tekir` (`src/cast.ts`) kullanıyor. Çekirdek göçünde adlar düzeltilecek.

Bir borç kapandığında bu listeden silinir.
