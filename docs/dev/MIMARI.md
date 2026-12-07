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
| Çizim dosyaları | `public/assets/` (1×), `public/assets/x2/`, `public/assets/x3/`, `x5/` (1.–2. kat), `x7/` (1. kat), `src/art/` (`artRects.ts` üretilir, `artFiles.ts` adres ve yer, `ArtLayer.tsx` sahne katmanları), `src/sceneFit.ts` | Hepsi üreteçten gelir; sahne `deviceScale`'i bölen en ince seti yükler (`docs/dev/PIXEL_ART.md`) |

## Durum
- `GameState` (`src/game/state.ts`): `profile`, `portfolio`, `month` (oyun 2. ayda başlar), `phase` (`offer` → `week` → `monthReport`), `cash`, `monthStartingCash`.
- `Portfolio` (`src/portfolio/model.ts`): kat, hafta (1–4), müşteriler, teklifler, çalışanlar, adaylar, tohum, ay içi para (`collected`, `oneOff`, `eventNet`), bekleyen olay kartı, itibar, yatırımlar, özel personel, yazılım ofisi, şube, hikâyeler, `history` (son 12 rapor).
- Çalışan ve aday kişi bilgileri (E3): `born` (doğduğu oyun ayı, zorunlu; yaş `ageAt` ile oyun yıllarıyla büyür, 18–80 arası), isteğe bağlı `disabled` (engelli, 3. kattan), `iskur` (İŞKUR programından gelen), çalışanda `extra` (ilave istihdam sayılan işe alım). Cinsiyet saklanmaz; ilk addan gelir (`genderOf` = `bodyOfName`, `src/portfolio/people.ts`) ve beden tipi bu yüzden değiştirilemez (`SET_EMPLOYEE_LOOK` başka bedeni `BODY_FIXED` ile reddeder). Kurucu ortaktır, kişi bilgisi yoktur.
- Teşvik alanları (E3): `Portfolio.ownPayroll` (ayın kalan kendi bordro işi, sb), `informal` (sigortasız çalışanın kayıtta olmadığı son ay), `incentiveBan` (teşviklerin durduğu son ay). Rapor `staff` (kapanıştaki bordro ekibi) ve `incentives` (kapanışın teşvik satırları) taşır.
- **Doğrulayıcılar çok sıkıdır** (`src/game/validate.ts`, `src/portfolio/validate.ts`, `src/guards.ts`): bilinmeyen alan reddedilir, türetilmiş değerler yeniden hesaplanır (maaş aralığı, rapor aritmetiği, ay içi kasa değişmezi `cash === monthStartingCash − oneOff + avans`). Her yeni alan ve ay içinde kasayı değiştiren her yeni yol doğrulayıcıya eklenir.

## Arayüz düzeni
- `src/App.tsx` yalnızca birleştirir: akış kancalarda (`src/app/use*.ts`: kayıt eşitleme, yedek ve geri yükleme, saat (`useClock.ts`), taşınma, bildirim, müzik, arka planda animasyon durdurma), görünüm bileşenlerde (`src/app/*.tsx`: üst çubuk, dönüş özeti, yeniden yapılandırma, taşınma ve kayıt diyalogları). Açılış ve uygulama indirgeyicisi `src/app/boot.ts` dosyasındadır.
- Ofis ekranı `src/home/` altındadır: `HomeScreen.tsx` birleştirir, `HomeStage.tsx` sahneyi ölçer, ay şeridi, kişi kartı, çipler ve ay kapanışı ayrı dosyalardadır. Ofis sahnesi `src/OfficeScene.tsx` (özellikler ve yerleşim) ile `src/scene/` altında bölünmüştür: `art.tsx` (katman ve piksel yardımcıları), `People.tsx` (oturan kişiler, masa eşyaları), `Figures.tsx` (ayakta duran, yürüyen kişiler, stajyer), `types.ts`. Hiçbir arayüz dosyası 300 satırı geçmez.
- **Zaman arayüzü** ("zaman hiçbir şeyi kendi başına açmaz"): `src/App.tsx` indirgeyicisi `shellReducer` (`src/app/shell.ts`) oyun durumunun yanında bir `feed` taşır; `Gelişmeler` akışı oyun geçişlerinden türetilir (`diffFeed`, `src/app/feed.ts`), çekirdeğe alan eklenmez. Ay kapanışı, ay başı notları, otomatik kararlar, kaybedilen ve kazanılan müşteriler, kapanan ofis akış maddesi olur; son 30 madde `payroll-tycoon.feed` anahtarında (kayıttan ayrı) saklanır. Akış okunmamış rozet (`HomeScreen` zil çipi), kısa toast (`useToast`) ve ay kapanışında 9 sn'lik kart (`home/CloseBanner.tsx`, `useTimeUi.ts`) olarak görünür. Bekleyen olay kartı ve yenilemeler sahnede "Varsayılan N dk sonra uygulanır" rozetidir (`WaitingChips`), dokununca açılır. Kendiliğinden açılabilenler yalnızca dönüş özeti, yeniden yapılandırma bildirimi ve taşınma diyaloğudur.
- Saf seçiciler `src/game/timeView.ts` içindedir (kalan süre, bekleyen kararlar, kahve ve hafta atlama durumu, 2× teklifi, `NEXT_WEEK_NOTE`, `decisionLock`); "yalnızca ay başında" kapısı kalktı, arayüzde tek ifade "Sıradaki haftadan geçerli". Ay şeridi (`home/MonthStrip.tsx`) gerçek dakikayı gösterir (oyun süresi / hız), en çok saniyede bir güncellenir (`useNow.ts`) ve uygulama gizliyken durur. Talimatlar ekranı `screens/OrdersSheet.tsx`, ofis kapalı örtüsü `home/OfficeClosed.tsx`, hızlandırmalar `home/ClockActions.tsx`.
- **Bildirim planlayıcısı** (`src/game/notificationPlan.ts`, saf): `planNotifications(state, now, prefs, utcOffset)` oyunun gerçek `gameReducer` indirgeyicisini bir kopya üzerinde ileri sarar (`APP_PAUSE`, sonra kapanış saatine kadar her hafta sınırında `TICK`) ve yokluğun içinde ne olacağını bulur; girdi durumu değişmez, `Date.now`, depo ya da eklenti yoktur. Tek geçiş; kat 5'te 12 saatlik yokluk için yaklaşık 90 ms. Kancalar: `src/app/useNotifications.ts` (App.tsx'e bağlanan tek kanca; sahne çipi için `ask` döndürür), `notificationScheduler.ts` (duraklatınca planla ve zamanla, dönünce iptal et; saf değil ama `Lifecycle` ve `Notifications` dışarıdan gelir, bu yüzden sahte sağlayıcıyla sınanır), `notificationStore.ts` (anahtarlar ve izin sorusu, kendi depolama anahtarı, `useSyncExternalStore`). Arayüz: `NotificationAskSheet` ve `screens/NotificationsSheet` (ikisi de tembel yüklenir).
- Ağır ekranlar `React.lazy` ile ayrı parçalardır (`src/app/lazy.tsx`); boşta `preloadWhenIdle` hepsini önden yükler.
- Renkler `:root` değişkenlerindedir (`src/styles.css`); CSS dosyalarında onaltılık renk yazılmaz. Tema `:root[data-theme="..."]` altında bu değişkenleri ezer.

## Tur akışı
- Adımlar (`src/game/steps.ts`, `stepReducer.ts`): `WORK_WEEK` o haftanın kapasitesini harcar; 1–3. haftada sıradaki haftaya geçer ve `rollEvent` çağırır; 4. haftada `closeMonth` (`src/portfolio/month.ts`) ayı kapatır ve `phase = monthReport` olur. `NEXT_MONTH` → `startMonth`: bordro sayıları oynar, kıdem artar, adaylar, teklifler ve hedefler gelir; gerekirse yeniden yapılandırma burada olur.
- İki kip var. **Adım kipi** (`state.clock` yok): botlar, testler ve `?scenario=` (`&speed` olmadan) `WORK_WEEK`/`NEXT_MONTH` gönderir. **Saat kipi** (`state.clock` var): bu iki eylem `CLOCK_RUNNING` ile reddedilir; zaman yalnızca `{ type: 'TICK', now }` ile girer. Saat ilk müşteri imzasında (`ACCEPT_CLIENT` + `now`) ya da açılışta `APP_RESUME` ile başlar.
- `gameReducer` (`src/game/reducer.ts`) saat eylemlerini `clockReducer`a (`src/game/clockActions.ts`), diğerlerini `stepReducer`a yollar. Saat kipinde her oyuncu kararı önce `arrive` ile oyuncuyu "burada" işaretler.
- Süre (`src/game/clock.ts`): bir oyun ayı bir gerçek saat; garajın ilk üç ayı 3, 5 ve 10 dakika. Basit Program %10, kendi program %20 ve modül başına %5, VIP %25 kısaltır. Hafta = ay / 4; hafta uzunluğu her sınırda yeniden hesaplanır.
- `TICK(now)`: `now <= lastTickAt` ise hiçbir şey değişmez (saat geri alınamaz). Aksi halde `runUntil` her hafta sınırında `weekBoundary` çalıştırır: bekleyen olay kartına ve yenilemelere varsayılan seçim (`defaultChoices.ts`), Ocak'ta teslim haftasından hemen önce zam sorulmamış müşterilere 0 zam, `WORK_WEEK`, ay kapandıysa `NEXT_MONTH`, oyuncu uzaktaysa kalıcı talimatlar (`orderRules.ts`) ve dönüş özeti (`summary.ts`). Sonuç yalnızca zaman damgalarına bağlıdır: `TICK(t3)` = `TICK(t1), TICK(t2), TICK(t3)`.
- Uzakta olma: `APP_PAUSE` `away = true` yapar; `APP_RESUME` aradaki süreyi uzakta sayıp işler, sonra `away = false`. Uygulama öldürülmüşse duraklatma gelmez; açılıştaki `APP_RESUME` aradaki süreyi yine uzakta sayar. Ofis son ziyaretten 12 saat (VIP 24) sonra kapanır (`closesAt`); dönüşte saat yeniden demirlenir, kapalı geçen süre işlenmez.
- Hızlandırmalar: kahve (garaj, 4 saatte bir hak, en çok 2), reklamla hafta atlama (2. kattan, günde 4), ayı bitirme (`FINISH_MONTH`, maliyet işlevi ve `paid` bayrağı), tatil (`START_VACATION`, en çok 7 gün saati dondurur). Dönüş özetindeki 2 kat ödül (`CLAIM_AWAY_BONUS`) bir aylık net ile sınırlı, gerçek günde bir kez, zarar varsa yok; `pf.windfall` olarak ay raporuna girer.
- Ay içi kararlar: her karar ayın her anında verilebilir, etkisi sonraki haftadan başlar. Ay ortası işe alım `joinedWeek` ile kalan haftaların maaşını alır; çıkarma çalışılan haftaların maaşını işveren payıyla `oneOff` olarak öder; taşınma haftası (`moveWeek`) %50 kapasiteyle çalışır; mesai ve program kullanımı ay sonunda ayın en yoğun planına göre faturalanır (`monthUse`). Teslim edilmiş müşteri bırakılamaz ve zam pazarlığına girmez; ödeme günü geçmiş teklif imzalanamaz.
- Arayüz `TICK`i yalnızca bir hafta sınırı geldiğinde, görünürken saniyede bir bakarak gönderir (`src/app/useClock.ts`); arka planda hiçbir şey çalışmaz. Kayıt yalnızca anlamlı değişiklikte yazılır (`meaningfulKey`, `src/app/boot.ts`).
- Oyunun sonu yok: üç kırmızı kapanış iflas değil, yeniden yapılandırmadır (`src/portfolio/restructuring.ts`: borç 24 taksit, itibar −15, en az kazandıran müşteri ve son işe alınan ayrılır). Şirket değeri saf seçicidir (`companyValue`).

## Teşvikler (E3)
- Tek kaynak `incentiveStatus(portfolio, ay, seçenekler)` (`src/portfolio/incentives.ts`). Her teşvik için açık mı, koşullar (şu anki değer ve hedef), bu ay aktif mi, tutar (kuruş), ceza, kapsadığı kişi ve bitiş ayı döner. Ay kapanışı (`closeMonth`, `inspect: true`) satırları rapora yazar; tahmin (`forecast.ts`) aynı işlevi denetim zarı olmadan çağırır. Arayüz ilerleme çubuklarını aynı satırlardan çizer.
- Teşvikler maliyet formülüne (`monthCosts`) karışmaz: rapor brüt maaş ve SGK'yı tam gösterir, teşvik kazancı ve cezalar ayrı satırdır; `profit = işletme sonucu + incentiveNet(satırlar)`.
- Aday havuzu `src/portfolio/candidates.ts` içindedir (`candidatesFor`): eski çekiliş aynen korunur, sonra tuzlu ayrı çekilişlerle kadın aday, 3. kattan bir engelli aday ve stajyerin programı biterken bir İŞKUR mezunu eklenir.
- Testte bütün teşvik parasını kapatan anahtar `incentiveSwitch.on` yalnızca ölçüm içindir.

## Rastgelelik
Yalnızca `mulberry32(seed)` ve `seedFromText` (`src/portfolio/random.ts`). RNG durumu saklanmaz; her kullanımda `(seed, ay, hafta, tuz)` ile yeniden kurulur. Kurallarda `Math.random` ve `Date.now` yasak.

## Para
Bütün tutarlar kuruş cinsinden tam sayıdır. Aylık gider formülünün tek kaynağı `src/portfolio/costs.ts` (`monthCosts`, `officeCosts`); ay kapanışı, tahmin (`forecast.ts`), bot ve rakipler bu işlevleri çağırır, kopyalamaz. Kıdem tazminatının tek kaynağı `severancePay` (`economy.ts`).

Fiyat düzeyi `src/inflation.ts` içindedir: her oyunun tohumlu enflasyon yolu, yıllık fiyat endeksi (`priceIndex`, Ocak'ta adım atar) ve üç ayda bir yükselen mal endeksi (`goodsIndex`). Sabitler ilk yılın fiyatlarıyla yazılır; kullanıldıkları yerde `priced(tutar, endeks)` ile o yılın fiyatına çevrilir.

## Bilinen borçlar (keşif, 7 Aralık 2026)
- Çekirdek saat kipinde `TICK` dışındaki her eylemi oyuncunun varlığı sayar (`reducer.ts`: `arrive`). Arayüzün kendi eylemleri (ör. `ACK_PAYROLL_NOTICE`) kapalı ofiste gönderilmez, yoksa ofis kendiliğinden açılır. Çekirdekte kapanışın ne zaman olduğu dönüş özetine yazılmaz; arayüz `closesAt` değerini önceki durumdan çıkarır (`feed.closedAway`). Sen yokken alınan kararlar yalnızca `away` sırasında toplanır; izlerken alınan varsayılanlar akışa arayüzde yazılır.
- Saat önde açık dururken `TICK` oyuncuyu "burada" saymaz: uygulama 12 saat dokunulmadan açık kalırsa ofis kapanır. Bir dokunuş ya da `APP_RESUME` açar.
- `FINISH_MONTH` ve `START_VACATION` ödemeyi `paid` bayrağıyla kabul eder; kaşe cüzdanı (E4) bağlanınca bayrak cüzdandan düşülen ödemeyle değişecek. VIP (`SET_VIP`, `vip`) satın alma bağlanana kadar yalnızca bir bayrak.
- Yazılımcı çıkarma (`FIRE_DEV`) ay ortasında kıstelyevm ödemez; bordro çalışanı gibi değil.
- `capacityOf` sık çağrıldığı için son yanıtları ekip dizisi başına saklar (`src/portfolio/capacity.ts`). Yeni bir kapasite girdisi `CAPACITY_INPUTS` listesine eklenmezse derleme kırılır.
- Eski öğretici alanları (`client`, `invoice`, `payroll`, `reports`) durumda duruyor.
- Ay iki yerden okunuyor (`GameState.month` ve `history`).
- Köksal Bey ve Tekir Abi durum alanlarında ve kurallarda hâlâ eski adlarıyla (`goksel`, `tekin`, `HIRE_TEKIN`) geçiyor; çizim ve arayüz tarafı `koksal`/`tekir` (`src/cast.ts`) kullanıyor. Çekirdek göçünde adlar düzeltilecek.

Bir borç kapandığında bu listeden silinir.
