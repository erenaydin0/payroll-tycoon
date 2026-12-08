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

## SGK ve devlet teşvikleri (E3)
Tasarım `MOBIL_GECIS.md` 4.12. Kurallar ve sabitler tek yerde: `src/portfolio/incentives.ts` (`incentiveStatus`). Ay kapanışı, tahmin, bot ve arayüz bu işlevi çağırır; kural kopyalanmaz. Bütün teşvikler otomatiktir, başvuru eylemi yoktur. Saat kipinde (`TICK`) ay kapanışı bunları kendisi işler.

- **Ekip**: kişi sayısına bağlı kurallar bordro ekibini (`employees`) sayar. Kurucu ortaktır, sayılmaz. Tekir Abi, Köksal Bey, yazılımcılar ve stajyer yalnızca kendi bordromuzda ve 2 puanlık indirimde (maaşları) sayılır.
- **Ön şartlar** (her teşvik): kat ≥ 2; vadesi geçmiş SGK borcu asgari ücretin onda birini (`SGK_DEBT_TOLERANCE_SHARE`) geçmez (borç = son kapanışın eksi kasası; yeniden yapılandırılan borç vadesi geçmiş sayılmaz); teşvik yasağı yok.
- **2 puanlık prim indirimi** (2. kat): ön şartlar + kendi bordromuz ay içinde bitti (`OWN_PAYROLL_SB` = sigortalı kişi başına 1 sb, müşteri işinden artan kapasiteyle) + prim zamanında (kapanışta teşvik öncesi kasa ≥ 0). Kazanç tüm brüt maaşların %2'si (`SGK_DISCOUNT_POINTS`). Prim geç kalırsa o ay indirim yok ve ayın işveren priminin %2'si (`LATE_PREMIUM_PERCENT`) gecikme bedeli.
- **Kadın istihdamı** (2. kat): en az 2 kadın (`WOMEN.min`) ve ekibin en az %40'ı (`WOMEN.sharePercent`); kadınların maaşında 2 puan daha.
- **Genç istihdamı** (2. kat): 18–29 yaş arası en az 3 kişi (`YOUTH`); ilk 12 ayındaki her genç için asgari ücret tabanlı işveren primi devletten.
- **Asgari ücret desteği** (3. kat): her Asistan (seviye 1) için ayda 1.000 TL (`MIN_WAGE_SUPPORT`, yılın fiyatıyla, Ocak'ta adım atar).
- **Engelli istihdamı** (3. kat): her engelli çalışanın kalan işveren primi devletten. 50 kişiden itibaren kota %3 (`DISABLED_QUOTA`, yarım yukarı: 50 kişi 2, 84 kişi 3); eksik kişi başına ayda 37.750 TL (`QUOTA_FINE`, yılın fiyatıyla). Ceza yükümlülüktür, teşvik yasağında da kesilir.
- **İŞKUR** (3. kat): stajyerin programı süresince ücreti ve primi devletten; programı biten stajyer 4. aday olarak (`iskur`) gelir, işe alınırsa 12 ay (`ISKUR_HIRE_MONTHS`) asgari ücret tabanlı prim desteği.
- **İlave istihdam** (3. kat): son 12 kapanışın ortalama ekibinin üstündeki işe alım `extra` işaretlenir; 12 ay, kadın ya da işe girerken genç ise 18 ay (`EXTRA`) asgari ücret tabanlı prim desteği.
- **Kişi başı destekler üst üste binmez**: engelli, ilave, genç ve İŞKUR'dan en büyüğü seçilir ve indirimlerden sonra kalan primle sınırlanır.
- **KOSGEB** (3. kat): yalnızca satır (`kind: 'loan'`, `available: false`); kredi aşaması bağlar.
- **Sigortasız deneme kartı** (`informal`, 2. kattan yılda bir, 3. hafta): kabul edilirse son işe alınanın 3 aylık primi (brüt × %21,75 × 3) o ay kasaya girer ve çalışan 3 ay kayıt dışı kalır. Bu sürede her kapanışta %15 denetim (`INFORMAL`, tohumlu); yakalanırsa 12 ay bütün teşvikler durur, son 12 ayın teşvik kazancı geri ödenir (`clawback`) ve itibar −10.
- **Rapor**: teşvikler `monthCosts` içine karışmaz. Rapordaki `incentives` satırlarının neti (`incentiveNet`) vergi öncesi sonuca eklenir; doğrulayıcı aritmetiği buna göre kurar.

## Harcama yerleri (E5)
Tasarım `MOBIL_GECIS.md` 4.13. Kurallar ve sabitler `src/portfolio/spendingRules.ts`; ekranların okuduğu tek seçici `spendingStatus(portföy, ay, kasa?)` (`src/portfolio/spending.ts`): her kalem için şimdiki fiyat, aylık gider, açık mı, alınabilir mi ve neden, etkisi düz sayılarla, bekleme ve geçerlilik ayı, tahmini geri dönüş. Eylemler `src/game/spendingActions.ts`; itibar yatırımları `BUY_LATE`, fırsat kartı `RESOLVE_EVENT` üzerinden.

- **Yan haklar** (`SET_BENEFIT`, 2. kat, bütün ekip için aç/kapa, kişi başı aylık): yemek kartı 6.000 TL (+16 sb, +1 moral), özel sağlık sigortası 4.000 TL (+11 sb, +1 moral, zammı reddedilenin ayrılma ihtimali −15 puan), servis 3.000 TL (+8 sb). Kapasite kişi başı düz sb'dir (bordro programıyla katlanır, kıdemle büyümez) ve altı ayda tam oturur (`BENEFIT_RAMP_MONTHS`). Fatura kapanışta, ayın çalışılan haftalarında açık olan her yan hak için tam ay (`monthUse.benefits`); ay ortasında kapatmak o ayı kurtarmaz.
- **Sertifikalar** (`BUY_CERTIFICATE`, kişi başı bir kez, kalıcı): SGK mevzuatı 22.000 TL (+3 sb, hata −2), bordro uzmanlığı 60.000 TL (+7 sb), KVKK 24.000 TL (+3 sb, hata −1; 3. kat). Kapasite yan haklardaki gibi düz sb'dir. Alınmış sertifika ikinci kez alınmaz.
- **Pazarlama bütçesi** (`SET_MARKETING`, 2. kat, 0–3. adım, aylık): katın tipik aylık cirosunun %4 / %9 / %13'ü (`revenueShare`); her ay 1 / 2 / 3 teklif daha, katın teklif sınırının üstünde de. Adım kapanışta yürürlükteki adımla faturalanır, teklifler ertesi ay başında gelir.
- **İtibar yatırımları** (`lateGame.ts`, `kind: 'pr'`, tek seferlik, bekleme süreli): basın bülteni (2. kat, ciro payının %29'u, 3 ay bekleme, itibar +3, 2 ay boyunca her ay bir teklif daha), sosyal sorumluluk projesi (2. kat, %22, 6 ay, itibar +4, moral +3, memnuniyet +3, 1 ay teklif), sektör ödülü başvurusu (3. kat, %50, 12 ay, itibar +6, memnuniyet +5, 4 ay teklif). Fuar da artık aynı kuralla (`offerMonthsOf`) bir ay teklif getirir.
- **Belgeler** (`BUY_DOCUMENT`): KVKK uyum denetimi (4. kat, kurumsal ve dev müşteriler ister) ve ISO 27001 (5. kat, dev müşteriler ister); her biri katın aylık cirosu kadar, 36 ay geçerli, alındığı ayın ertesinden sayılır, son 3 ayında yenilenir (yeni dönem eskisinin ardına eklenir). **Sert kapı yok:** belgesi eksik müşteri yine imzalar, eksik her belge için ücreti %5 düşer (`DOC_DISCOUNT_PERCENT`, rapor satırında `discount`); belge gelince ertesi aydan tam ücret. Teklif notu `offerDocTerms`.
- **Fırsat kartı** (`opportunity`, 2. kattan altı ayda bir, tohumlu ay, 1. hafta): kapanan bir ofisin 1–3 müşterisi, ekip yükü %85'i geçmeyecek şekilde; fiyat paketin 5 aylık ücreti, kabul edilirse hemen kasadan (`oneOff`). Varsayılan seçim "Geç": cevapsız kart düşer.
- **Ret geri bildirimleri**: kat (`LEVEL_REQUIRED`), kasa (`INSUFFICIENT_CASH`), sahip (`CERT_OWNED`, `BENEFIT_ON`), geçerli belge (`DOC_VALID`), bekleme (`COOLDOWN`), ekip yok (`NO_TEAM`), aynı adım (`MARKETING_SAME`).
- **Gider**: yan haklar ve pazarlama `monthCosts` içindedir (`benefits`, `marketing`), raporda ve tahminde adıyla ayrı satır. Sertifika, belge, itibar yatırımı ve fırsat kartı `oneOff`.
- **Talimat**: kasa koruması ay eksiye düşecekse pazarlama bütçesini kapatır. Yan hakları kapatmaz (o ayı kurtarmaz, birikimi bozar).
- **Geri dönüş tahmini** (`spendingStatus.payback`): ek kapasite liste ücretiyle (`SB_FEE`, yılın fiyatıyla) satılmış sayılır; ek teklif %50 ihtimalle müşteri olur ve katın başvuru marjını kazandırır; belge, isteyen müşterilerin kaybettiği indirimi geri getirir. Moral, ayrılma, hata ve memnuniyet sayılmaz. Pencereler `src/spending.report.ts` ile ölçülür.

## Kaşe (D1)
Kaşe hesaba bağlı ikinci para birimidir; oyun kaydında değil cüzdanda durur (`docs/dev/MIMARI.md`, "Hesap katmanı").

- **Kaşe ile TL alınmaz.** Kaşe ile kasaya para giren, gelir ya da itibar veren hiçbir ürün eklenmez; yalnızca zaman (ayı bitirme, tatil), kolaylık hizmetleri ve kozmetik açılımlar. Kaşe ödemesi oyun ekonomisine dokunmaz, ölçüm kapısı Kaşe'den bağımsızdır.
- **Fiyatlar tek yerde**: `src/account/prices.ts` (`KASE_ITEMS`, temalar `THEME_KASE`); ayı bitirme ve tatil tutarı `src/game/clock.ts` (`FINISH_KASE_PER_WEEK` = 1, `VACATION_KASE` = 60). Henüz yapılmamış ürünler tabloda `available: false` ve `needs` notuyla durur, satılmaz.
- **Kazanma**:
  - başarım kademesi başına 3 ya da 5 (her kademe bir kez);
  - Yılın Bordrocusu sırasına göre 15 / 12 / 10 / 8 / 6 / 5 (`CEREMONY_KASE`), **yerel hafta başına en çok bir kez** (karar S9; hafta pazartesi başlar, daha iyi sıra yalnızca farkı alır). Gerçek günde yaklaşık iki tören olduğu için tören başına ödeme ayda 450–900 Kaşe ederdi;
  - Kaşe veren ödüllü reklam başına 1 (`src/account/placements.ts`: hafta atlama, çay molası, banka avansı), yerel gün başına en çok 6 (`KASE_ADS_PER_DAY`). Dönüş özetindeki 2× yalnızca TL verir.
- **Ölçülen gelir** (bot, 8 tohum; 12 / 18 / 24 oyun ayı bir gerçek gün): ilk ay hafif oyuncu 219, reklam izleyen ücretsiz oyuncu 335 (bugünkü 4 reklam) ile 393 (6 reklam), VIP 393. İkinci ay (tek seferlik başarımlar bitince) 60 / 180 / 240 / 240. Hedef: reklam izleyen ücretsiz oyuncunun yerleşik ayı 150–250.
- **Garajda reklam yok** (yer başına `minLevel` 2).
- Ödeme ile oyun değişikliği aynı adımdadır (`accountReducer`): bakiye yetmezse ya da oyun reddederse hiçbir şey değişmez.

## İnsanlar (E1)
Tasarım `MOBIL_GECIS.md` 6.2–6.6. Kart kuralları `src/portfolio/card.ts` ve `traits.ts`, işe alım yolları `recruiting.ts`, kayıp riski `peopleRisk.ts`, emeklilik `people.ts` ve `leavers.ts`, adlı kadro `staff.ts`. Ekranların okuduğu seçiciler `employeeCard`, `recruitView`, `castView`, `peopleFacts` (`docs/dev/MIMARI.md`, "İnsanlar").

- **Kart mevcut kuralları besler, yerine geçmez.** Pivot 7 bir Sıradan kartın ortalamasıdır (altı beceri toplam 42); Sıradan bir ekip kart öncesiyle aynı çalışır. Hız: kendi kapasitesi 7'nin üstünde puan başı +%2. Doğruluk ve Mevzuat: her 3 / 4 puanda hata payı −1. Dayanıklılık: mesai, yoğunluk ve gecikme moral kaybının %100 − 5 × (puan − 7)'si (40–150%). İletişim: ekip ortalaması 10+ memnuniyet ayda +1, 13+ +2, 4− −1. Liderlik (4. kattan, Takım lideri ya da Usta): 12+ herkese ayda +1 moral, 16+ +2. Beceri tavanı 8 + 3 × derece (en çok 20). Eğitim ve sertifika kendi etkisini verir, **beceri puanı eklemez** (iki kez sayılınca 5. kat 12 ay erkene kaydı).
- **Nadirlik** (toplam beceri, maaş beklentisi, ilk kat): Sıradan 42 / +%0 / 1, Nadir 50 / +%10 / 2, Epik 60 / +%25 / 3, Efsanevi 72 / +%50 / 4. Aylık havuz oranları (onbinde, `POOL_ODDS`): 2. kat 8.000 / 2.000 / 0 / 0, 3. kat 7.500 / 2.000 / 500 / 0, 4. kat 7.300 / 2.100 / 550 / 50, 5. kat 7.000 / 2.300 / 640 / 60; itibar 50'nin üstünde her puan Sıradan'dan Nadir'e 10 kaydırır (en çok 500).
- **Özellikler**: 40 kart özelliği (`CARD_TRAITS`, sıradan / olumsuz / nadir / epik / efsanevi). Sıradan kart %15 ihtimalle bir olumsuz özellik taşır; Nadir bir sıradan, Epik bir sıradan + bir nadir ya da epik, Efsanevi bir sıradan + bir nadir + bir efsanevi özellik ve ikinci uzmanlık. 3. kattan her adayın gizli bir özelliği vardır: %35 iyi, %65 kusur; 3 ay sonra ya da referans kontrolüyle görünür. Ofis çapındaki etkilerin tavanı vardır (`TEAM_*_MAX`).
- **Emeklilik**: 65 yaşında ya da 55 yaşını geçmiş ve 240 ay kıdemli olan ay başında kıdem tazminatıyla emekli olur. Kurucu emekli olmaz. Boşalan masa `leavers` listesinde açık durur; yerine havuzdan, 3. kattan ajanstan aday önerilir.
- **İstifa**: ay başında puan / 10 yüzde ihtimal (en çok %6). Puan: moral bandı (50 altı 4, 40 altı 12, 30 altı 25, 20 altı 40), 36 ay derecenin %5 yakınında kalan maaş +4, Epik ve üstü derecesinin %15 üstünde ödenmiyorsa +6, açık her yan hak −1 (sağlık sigortası daha fazla), kart özellikleri (`resign`). Kimse sessiz ayrılmaz: ayrılan gerekçe satırını taşır.
- **Rakip teklifi**: mevcut "Çalışanına transfer teklifi" kartı en çok istenen kişiyi seçer (`poachScore` = 10 + 5 × (derece − 2) + 10 × nadirlik sırası + özellik), oluşturulmuş (sadık) çalışana hiç gelmez; varsayılan cevap `counter` talimatı.
- **İşe alım yolları** (2. kattan): aylık havuz; TL ile ilanı yeniden yayınlama (ayda en çok 2, katın aylık cirosunun onbinde 50'si); Kaşe ile listeyi yenileme 10, referans kontrolü 5, yetenek avcısı Nadir+ 60 / Epik+ 450 (3. kat; oranlar Nadir+ 8.900 / 1.000 / 100, Epik+ 9.000 / 1.000), çalışan oluşturma Nadir 150 / Epik 400 / Efsanevi 1.000 (aynı anda en çok 2 oluşturulmuş Efsanevi; oluşturulan sadıktır), ikinci stajyer 30 (3. kat), Derya Hanım ile kariyer fuarı 30 (ayda bir, 3 aday, şans sayacı +3).
- **Şans garantisi** (`PITY`): ücretli her yenilemede sayaç artar; 10. yenilemede en az Nadir, 40.'ta en az Epik, 150.'de en az Efsanevi (katın izin verdiği en üst nadirliğe kadar) gelir ve o kademenin sayacı sıfırlanır. Oranlar ve sayaç `recruitView` ile gösterilir: ganimet kutusu yoktur.
- **Adlı kadro**: Tekir Abi (2. kat, bir kez 100 Kaşe, sonraki oyunlarda da gelir, maaşı TL asgari ücret), Köksal Bey (4. kat, kendiliğinden; sen yokken fırsat kartını, ekip yetişiyorsa ve kasada bir aylık gider kalıyorsa kabul eder), Nermin Hanım (2. kat, masası yok, kata göre aylık ücret; kurumlar vergisi %22 yerine %20), Cem (3. kat, 2 × asgari ücret; elektrik ve internet kesintisi kaybı yarıya, tamir gideri yok), Elif (3. kat, 1,2 ×; ziyaret kartı +1 itibar), Derya Hanım (4. kat, 3,6 ×; havuza +1 aday ve ilk gizli özelliği açar, istifa ihtimali %2 ve üstü olanları ay başında söyler, kariyer fuarı). Kadro `HIRE_STAFF` / `DISMISS_STAFF` ile alınır ve bırakılır; maaşları bordroda, masalı olanlar kapasite koltuğunda sayılır.
- **Kaşe kuralı burada da geçerli**: Kaşe hizmetleri yalnızca aday, bilgi ve zaman verir; para, gelir ya da itibar vermez. Bot ve ölçüm kapısı Tekir Abi dışında Kaşe hizmeti kullanmaz.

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
