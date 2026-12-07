# Kişiye bağlı, parça parça ekipman: uygulama planı

Kaynak: `docs/MOBIL_GECIS.md` bölüm 4.7 (`mobil-ekonomi-gecisi` dalında). Bu plan o bölümün **bugünkü ekonomi üzerinde** uygulanmasıdır. Yeni ekonomi (standart bordro, asgari ücrete bağlı maaş, metrekareyle kişi sınırı) henüz kodda yok, bu yüzden:

- **Masalar kalır.** Masa satın alma ve iki kişilik paylaşımlı masa bugünkü gibi çalışır; metrekare sistemi gelince kalkar.
- **Fiyatlar bugünkü ölçeğe çevrilir.** Dokümandaki TL tutarları yeni ölçekte. Bugünkü ölçekte fiyatı geri dönüş süresi kuralı belirler (4.14): "Dengeli uzman"da (34 kapasite, 1.200 TL maaş) dokümandaki kendini ödeme ayları tutmalı.
- **Alışveriş bugünkü kuralla ay başında yapılır** (her an alışveriş zaman sistemiyle gelecek).
- Talimatlar (oyuncu yokken otomatik alım) henüz yok; yalnızca saf öneri fonksiyonu yazılır, talimat sistemi sonra onu kullanır.

## Oyun kuralları

| Parça | Etki | Kendini ödeme (Dengeli uzman) |
|---|---|---|
| Bilgisayar: yok | Kapasitenin %30'u | — |
| Bilgisayar: ikinci el | Tam kapasite; her ay %4 arıza: o çalışanın o ayki çıktısı 1/8 düşer, tamir bedeli gidere yazılır | ~3 ay |
| Bilgisayar: yeni | Tam kapasite, arıza yok | ikinci elin iki katı fiyat |
| Klavye ve mouse seti | Kapasite +%1 | ~4 ay |
| İkinci monitör | Kapasite +%4 | ~4 ay |
| Gürültü önleyici kulaklık | Kapasite +%2, hata payı −1 | ~5 ay |
| Ergonomik koltuk | Kapasite +%3 | ~7 ay |
| Ayakta çalışma masası | Moral +1 (her ay sonunda) | doğrudan dönüş yok |

- Yüzdeler çalışanın kendi kapasitesine uygulanır (`employeeCapacity` içinde, moral çarpanından önce).
- **Tam set:** yeni bilgisayar + beş parçanın hepsi yıpranmamışken: ek +%3 kapasite ve ayda +1 moral. Kart çerçevesi altın olur.
- **Moral neden küçük:** moral her ay üstüne eklenir (çay planları gibi). Dokümandaki +2/+3 tam setli herkesi kısa sürede %100'e dayıyordu; bot ölçümünde moral testi bozuldu.
- **Yıpranma:** her parça (bilgisayar dahil) alındığı aydan **36 ay** sonra yıpranır; etkisi durur, tam set bonusu da durur. Aynı parça yeniden alınarak yenilenir.
- **Eksikleri tamamla:** bir kişinin ya da bütün ekibin eksik ve yıpranmış parçalarını tek seferde %10 indirimle alır. İsteğe bağlıdır.
- **Önerilen:** kasaya yeten parçalar içinden kendini en hızlı ödeyen parça.
- **Kurucu** de bir kişidir: kurucunun da parçaları vardır (bilgisayarı her zaman yeni sayılır, yıpranmaz).
- **Ekipman 2. katta açılır** (`GEAR_LEVEL`). 1. katta (garaj) yalnızca kurucu vardır; onun parçaları da 2. kattan itibaren alınır.
- **İşe alımda bilgisayar seçilir:** Yok / İkinci el / Yeni. Fiyat işe alımda kasadan düşer.

## Göç (eski kayıtlar)
- Bugünkü çalışanlar **yeni bilgisayarla** gelir (bugüne kadar tam kapasiteyle çalıştılar); alım ayı göç ayı sayılır.
- Masa başına eski ekipman (`Portfolio.gear`, `ergo`/`monitor`) o masada oturan kişilere dağıtılır: koltuk → ergonomik koltuk, monitör → ikinci monitör. Paylaşımlı masada ikisi de alır. Kurucu masası → kurucu.
- `Portfolio.gear` kalkar, yerine `Portfolio.founderGear` gelir; her `Employee` bir `gear` alanı taşır.
- Göç yükleme sırasında bir kez yapılır; kayıt sürümü değişmez, doğrulama eski şekli kabul edip yeniye çevirir.

## Ortak arayüz (bütün ajanlar buna uyar)

```ts
// src/shop.ts
export const PIECE_IDS = ['keyboard', 'monitor', 'headset', 'chair', 'standing'] as const
export type PieceId = (typeof PIECE_IDS)[number]
export type ComputerId = 'none' | 'used' | 'new'

/** One person's equipment. Months are the portfolio's month index when bought (wear counts from there). */
export interface PersonGear {
  computer: ComputerId
  computerMonth?: number
  pieces: Partial<Record<PieceId, number>> // piece -> month bought
}

export const COMPUTERS: Record<ComputerId, { label: string; cost: number; capacityPercent: number; breakdownPercent: number; repairCost: number }>
export const PIECES: Record<PieceId, { label: string; short: string; icon: string; cost: number; capacityPercent: number; error: number; morale: number; blurb: string }>
export const FULL_SET = { capacityPercent: 3, morale: 3 }
export const GEAR_WEAR_MONTHS = 36
export const COMPLETE_DISCOUNT_PERCENT = 10
export const NO_PERSON_GEAR: PersonGear // { computer: 'none', pieces: {} }

export function pieceState(gear: PersonGear, piece: PieceId, month: number): 'missing' | 'active' | 'worn'
export function computerState(gear: PersonGear, month: number): 'missing' | 'used' | 'new' | 'worn'
export function hasFullSet(gear: PersonGear, month: number): boolean
export function gearEffect(gear: PersonGear, month: number): { capacityPercent: number; error: number; morale: number }
export function missingGear(gear: PersonGear, month: number): { item: PieceId | 'computer'; cost: number }[] // computer = new laptop
export function completeCost(items: { cost: number }[]): number // with the 10% discount
export function paybackMonths(item: PieceId | 'computer', capacity: number): number | null // null: no direct return
export function recommendedItem(gear: PersonGear, capacity: number, cash: number, month: number): PieceId | 'computer' | null

// src/portfolio/model.ts
Employee.gear: PersonGear
Portfolio.founderGear: PersonGear   // replaces Portfolio.gear

// src/game/state.ts (GameAction)
| { type: 'HIRE_EMPLOYEE'; candidateId: string; computer?: ComputerId } // omitted: 'none'
| { type: 'BUY_PIECE'; person: string; piece: PieceId }            // person: 'founder' or an employee id
| { type: 'BUY_COMPUTER'; person: string; computer: 'used' | 'new' }
| { type: 'COMPLETE_GEAR'; person?: string }                        // omitted: the whole team and the founder
// BUY_GEAR and BUY_ALL_GEAR (per desk) are removed.
```

Ofis sahnesi için: `OfficeScene` her kişi için `PersonGear` alır (`founderGear` ve `employeeGear: (PersonGear | undefined)[]`, çalışan sırasıyla) ve ayın indeksini (`month`).

## İş bölümü

| Ajan | Kapsam | Dosyalar | Ne zaman |
|---|---|---|---|
| A · Çekirdek | Katalog ve fonksiyonlar, model, göç, doğrulama, eylemler, kapasite/hata/moral etkisi, arıza ve yıpranma, bot alımları, testler. Eski masa ekipmanı arayüzünü derlenir hâlde tutacak kadar sadeleştirir. | `shop.ts`, `portfolio/*`, `game/*`, `balanceBot.ts`, `eventRules.ts`, testler | Önce (Ç ile aynı anda) |
| Ç · Çizim | Kişi başı ekipman sprite'ları ve sahnede gösterimi: iki tür dizüstü, klavye seti, ikinci monitör, masada kulaklık, ergonomik koltuk, ayakta masa işareti. 1× ve 2× (S2). | `tools/pixel/*`, `public/assets/*`, `OfficeScene.tsx`, `Gallery.tsx` | A ile aynı anda |
| B · Arayüz | Çalışan kartında ekipman yuvaları, yuva sayfası (fiyat, etki, kendini ödeme, Önerilen), altın çerçeve, yıpranma uyarısı, Eksikleri tamamla (kişi ve ekip, onaylı), işe alımda bilgisayar seçimi, Yatırım ekranından masa ekipmanının kalkması. 390 px'de ekran görüntüsü. | `screens/TeamScreen.tsx`, `screens/InvestScreen.tsx`, `HomeScreen.tsx`, `styles.css` | A bitince |
| D · Denge ve başarım | Bot ölçümü (geri dönüş 3–7 ay bandı), fiyat ayarı, "Tam donanım" başarım serisi (1 kişi, 5 kişi, bütün ekip tam set), ekonomi testleri. | `balance*.ts`, `achievements.ts`, `shop.ts` (yalnız fiyatlar) | A bitince (B ile aynı anda) |

Her ajan: `npx tsc --noEmit` temiz ve `npx vitest run` geçer hâlde bitirir; kendi dalına commit eder, push etmez.

## Sonuç (Aralık 2026)

Fiyatlar bot ölçümüyle (40 tohum) ayarlandı; bir kapasite puanı simülasyonda ayda ~120 TL getiriyor.

| Parça | Fiyat | Kendini ödeme (simülasyon) |
|---|---|---|
| İkinci el dizüstü | 900 TL (tamir 150 TL) | ilk ay |
| Yeni dizüstü | 1.800 TL | ilk ay |
| Klavye ve mouse seti | 150 TL | ~3 ay |
| İkinci monitör | 650 TL | ~4 ay |
| Gürültü önleyici kulaklık | 400 TL | ~4,5 ay |
| Ergonomik koltuk | 850 TL | ~6 ay |
| Ayakta çalışma masası | 1.500 TL | yalnız moral |

Kat varışları (yönetilen bot, medyan ay): 3. kat 27 → 24, 4. kat 42 → 37, 5. kat 48 → 47. İflas artmadı.
Başarımlar: Tam donanım (1 kişi), Donanımlı ekip (5 kişi), Eksiksiz ofis (herkes, en az 3 kişi).
