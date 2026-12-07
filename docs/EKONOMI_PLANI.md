# Yeni ölçek ekonomisi (E1): uygulama planı

Kaynak: `docs/MOBIL_GECIS.md` bölüm 4.3–4.6, 4.9 ve 4.14 (ekipman fiyatları için 4.7).

## Neden sıradaki adım bu
- Dokümandaki v1.0 listesinin ilk maddesi ekonomidir.
- Zaman, teşvikler, krediler, Kaşe ve pazarlık masası bu ölçeğin sayılarına göre ayarlanacak. Önce ölçek oturmalı.
- Karakter oluşturucu v2 ve kişiye bağlı ekipman bitti. Ekipman fiyatları şimdilik eski ölçekte; bu adımla dokümandaki değerlerine geçer.

Ekonominin tamamı tek seferde yapılmaz. Bu plan yalnızca **E1**'i anlatır:

| Aşama | İçerik | Doküman |
|---|---|---|
| **E1 · Yeni ölçek** (bu plan) | Standart bordro (sb) birimi ve gerçek müşteri büyüklükleri, asgari ücrete bağlı maaşlar, lisanslar, metrekareyle kişi sınırı ve kira, masaların kalkması, ekipmanın yeni fiyatları, kayıt göçü | 4.3–4.7, 4.9 |
| E2 · Takvim ve vergiler | Enflasyon yolu, Ocak'ta asgari ücret ve maaş artışı, kurumlar vergisi, gerçek kıdem tazminatı, yıllık izin | 4.10–4.11 |
| E3 · Teşvikler | Finans ekranında Teşvikler paneli: 2. ve 3. katın teşvikleri | 4.12 |
| E4 · Kredi ve bina | Esnek hesap, KOBİ kredisi, KOSGEB, kredi notu, faiz dönemi, 4. ve 5. katta bina | 4.15, 4.8 |
| E5 · Harcama yerleri | Yan haklar, sertifikalar, pazarlama bütçesi, belgeler, fırsat kartları | 4.13 |
| Sonra · Zaman | Kendiliğinden akan aylar, talimatlar, çevrimdışı akış, Dönüş özeti | 2 |

## E1'in kapsamı dışında
- **Fiyat artışı:** Asgari ücret E1'de sabit, 33.030 TL brüt. Bugünkü maliyet endeksi (her 3 ayda %5) aynen kalır. Gerçek enflasyon yolu E2'de gelir.
- **Vergi, teşvik, kredi ve bina** sonraki aşamalarda gelir.
- **Takım modeli:** 4. kattan itibaren lider ve üyelerden oluşan takımlar bu adımda yok. Ayrıntısı aşağıda, "Kalabalık ekip".
- **Ay sonu akışı** bugünkü gibi kalır: ay başında karar verilir, butonla ay kapanır.

## Oyun kuralları

### 1. Para ve tek kaynak
- Bütün ölçek sayıları yeni bir `src/economy.ts` dosyasında durur. Para birimi bugünkü gibi **kuruş**tur.
- Asgari ücret 33.030 TL brüttür. SGK işveren payı %21,75'tir.

### 2. İş birimi: standart bordro (sb)
- `PortfolioClient.payrolls` artık müşterinin **gerçek çalışan sayısıdır** (2 ile 30.000 arası).
- İş yükü: `sb = çalışan sayısı × büyüklük çarpanı × sektör karmaşıklığı`.
- Ücret: `sb × 500 TL × (1 + yıl sonu zammı)`. Her sb yaklaşık 500 TL getirir.
- Büyüklük bantları:

| Büyüklük | Çalışan | sb çarpanı | Açıldığı kat |
|---|---|---|---|
| Mikro | 2–9 | 1,3 | 1 |
| Küçük | 10–49 | 1,1 | 1 |
| Orta | 50–249 | 1,0 | 2 |
| Büyük | 250–999 | 0,8 | 3 |
| Kurumsal | 1.000–4.999 | 0,7 | 4 |
| Dev | 5.000–30.000 | 0,6 | 5 |

- **Katalog:** Dokümandaki tablodaki firmalar oradaki yeni büyüklükleri alır. Tabloda olmayanlar aynı katın bandına yerleştirilir. Bir firmanın `minLevel` değeri bandından gelir.
- Çalışan sayısının oynaması, sözleşme yenileme ve yıl sonu zammı bugünkü kurallarla, yüzde olarak sürer.
- Hedef: aynı anda yaklaşık 10–25 müşteri. Büyüyen ofis daha çok değil, daha büyük müşteri alır.

### 3. Kapasite ve maaş: seviyeye bağlı
Bugünkü seviye ve unvanlar aynen kullanılır (`LEVEL_TITLES`: Asistan, Uzman, Kıdemli, Takım lideri, Usta).

| Seviye | Brüt maaş | Kapasite (sb/ay) |
|---|---|---|
| 1 Asistan | 1,0 × asgari ücret | 100 |
| 2 Uzman | 2,0 × asgari ücret | 180 |
| 3 Kıdemli | 2,8 × asgari ücret | 260 |
| 4 Takım lideri | 3,6 × asgari ücret | 300 |
| 5 Usta | 4,5 × asgari ücret | 380 |

- **Aday türleri** ayrı bir tür olarak kalır ve başlangıç seviyesini belirler (`START_LEVEL`). Türün kişiliği küçük bir çarpandır:
  - Yeni mezun 2. ve 4. ayda büyür.
  - Yorulan çalışan yoğunlukta düşer.
  - Adaylar arasında kapasite ±%10 oynar.
- **Kişilik** maaşı ±%10 oynatır; örneğin Hırslı %10 daha pahalıdır.
- **Terfi** bugünkü kuralla olur. Terfiyle kişi bir üst seviyenin maaşına ve kapasitesine geçer. Bugünkü +%12 zam ve +3 kapasite kuralının yerini bu alır.
- **`Employee.salary` brüt maaştır.** Ay sonu raporu iki satır gösterir: "Maaşlar" ve "SGK işveren payı". E3'teki prim indirimi doğrudan ikinci satıra uygulanacak.
- **Kurucu:**
  - Garajda 120 sb kapasiteyle çalışır.
  - Geçimi kata göre: 30.000 / 60.000 / 100.000 / 180.000 / 300.000 TL. Bunlar başlangıç değerleridir; botlarla ayarlanır.
- **Tekir Abi** asgari ücretle, **Köksal Bey** 250.000 TL brüt maaşla çalışır.

### 4. Lisanslar
- **Excel:** Kurucu dahil kişi başı aylık 500 TL. Kapasite çarpanı 1,0.
- **Basit Bordro Programı:**
  - Bugün 3. katta tek seferlik alınıyor ve +8 kapasite veriyor.
  - Yeni hâli 2. katta açılır, aylık aboneliktir: kişi başı 4.500 TL, Excel lisansı da sürer.
  - Kapasiteyi ×1,5 yapar; hata payını bugünkü gibi −1 düşürür.
  - Oyuncu aboneliği açıp kapatabilir.
- **Kendi programımız (5. kat):** Bugünkü geliştirme sistemi kullanılır. Bitince kapasite ×2,0 olur, her modül %5 daha ekler, lisans yarıya iner.

### 5. Ofisler: kişi sınırı ve kira
- **Masa satın alma kalkar.** `Portfolio.desks`, `SEATS`, `TEAM_CAP` ve `BUY_DESK` kaldırılır. Kişi sınırı ofisin alanından gelir.

| Kat | Alan | Kişi sınırı | Aylık kira | Taşınma bedeli | Taşınma şartı |
|---|---|---|---|---|---|
| 1 Garaj | — | yalnız kurucu | 3.000 TL | — | — |
| 2 Küçük ofis | 60 m² | 5 | 40.000 TL | 150.000 TL | 8 müşteri, 250.000 TL kasa, gecikmesiz ay |
| 3 Modern ofis | 250 m² | 20 | 300.000 TL | 1,5 milyon TL | 1.200 sb iş, 4 milyon TL kasa, 50 itibar |
| 4 Yönetim katı | 700 m² | 60 | 1,68 milyon TL | 8 milyon TL | 5.000 sb, 25 milyon TL, 70 itibar |
| 5 Genel merkez | 2.500 m² | 200 | 6 milyon TL | 30 milyon TL | 15.000 sb, 120 milyon TL, 85 itibar |

- **Paylaşımlı masa ("hot desk"):** 3. kattan itibaren kişi sınırının %20 fazlasına kadar işe alım yapılabilir. Bu durumda herkes −%5 kapasiteyle çalışır. Bugünkü iki kişilik masa paylaşımının yerini alır.
- Taşınma şartlarındaki kasa tutarları oyunun takvimini belirler. Botlarla ayarlanır (aşağıda, "Ölçüm kapısı").

### 6. Kalabalık ekip
3. katta 20, 4. katta 60, 5. katta 200 kişi çalışabilir. Bugünkü sahne ve ekip ekranı ise en fazla 12 kişiye göre yapılmış. E1'de şöyle çözülür:
- **Ofis sahnesi:** Odanın çizimi kadar kişi masasında görünür (bugün 3. katta 8, 4. ve 5. katta 12). Kalanlar için bir "+N kişi" etiketi çıkar. Daha büyük oda çizimleri v1.1'deki katmanlı odayla gelir.
- **Ekip ekranı:**
  - 20 kişiye kadar bugünkü kartlar kullanılır.
  - Daha kalabalık ekip unvana göre gruplanmış, katlanır, kısa bir listede gösterilir. Her kişiye dokununca kartı açılır.
- **Toplu işe alım (3. kattan itibaren):** "Aynı seviyeden N kişi al" tek onayla yapılır; bilgisayar seçimi de içindedir. Adaylar tohumdan belirlenimci üretilir.
- **Ertelenen:** Dokümandaki takım modeli (lider ve üyeleri, ortalama değerler) ayrı bir adımda gelir. İlk oyuncuların 4. kata varması günler süreceği için acelesi yok.

### 7. Ekipman fiyatları
Dokümandaki değerlere geçilir:

| Parça | Fiyat |
|---|---|
| İkinci el dizüstü | 15.000 TL (tamir 3.000 TL) |
| Yeni dizüstü | 30.000 TL |
| Klavye seti | 3.500 TL |
| İkinci monitör | 15.000 TL |
| Kulaklık | 9.000 TL |
| Ergonomik koltuk | 18.000 TL |
| Ayakta masa | 25.000 TL |

Uzmanda kendini ödeme süreleri ölçülür ve plana yazılır.

### 8. Diğer TL tutarları
Eğitim, kampanya, sigorta, çay planı, Happy Hour, olay kartları, hedef bonusları, şube, rakip, stajyer, başarım eşikleri, şirket değeri ve benzeri bütün tutarlar yeni ölçeğe çevrilir. Her biri rolüne göre çevrilir:
- **Maaşa bağlı olanlar** (eğitim, tazminat) maaştan hesaplandığı için kendiliğinden ölçeklenir.
- **Ciroya bağlı olanlar** (hedef bonusu, olay kazancı) o katın tipik cirosuna oranlanır.
- **Sabit harcamalar** geri dönüş süresi kuralına göre konur (bölüm 4.14).

Her tutarın eski ve yeni değeri bu planın "Sonuç" bölümüne bir tablo olarak yazılır.

## Göç (eski kayıtlar)
- **Kayıt sürümü 1 → 2.** Göç yükleme sırasında, yedekten içe aktarmada ve geri dönüş noktalarında bir kez yapılır.
- **Müşteriler:**
  - Çalışan sayısı, katalogdaki eski başlangıç büyüklüğüne oranlanarak yeni büyüklüğe çevrilir.
  - Ücret yeni kuralla yeniden hesaplanır; yıl sonu zammı korunur.
- **Çalışanlar:**
  - Seviyesi, türü, kişiliği, morali ve ekipmanı korunur.
  - Maaşı ve kapasitesi seviyesinden yeniden hesaplanır.
- **Kasa:** Göç anındaki aylık ciroya göre oranlanır: `kasa × yeni aylık ciro / eski aylık ciro`. Geçmiş raporlar ve TL sayaçları da aynı oranla çevrilir.
- **Masalar** silinir. Kişi sınırını aşan bir kayıt olursa kimse çıkarılmaz; yalnızca yeni işe alım kapanır.

## Ölçüm kapısı
E1, şunlar sağlanmadan bitmiş sayılmaz:
- **Marj:** Her katta tam dolu ofisin vergi öncesi marjı, dokümandaki tabloya botlarda ±5 puan tutar: %44 · %25 · %24 · %13 · %37. 5. kattaki değer kendi programımızla ölçülür.
- **Batmama:** Akıllı oynayan bot 40 tohumda batmaz.
- **Kat varış ayları:** Ölçülür ve plana yazılır. Hedef yaklaşık 16 / 60 / 112 / 235. Bu süreleri kasa şartları belirler; zaman aşamasında kesinleşir. 5. kata varmak için botlar 180 yerine 260 ay oynar.
- **Geri dönüş:** Ekipman 3–7 ayda, program aboneliği 12–24 ayda kendini öder.
- **Testler:** `npx tsc --noEmit` temiz, `npx vitest run` geçer. Göç testleri her kattan bir eski kayıtla yapılır; bu kayıtlar değişiklikten önce bugünkü `main`'den üretilir.
- **Ekran:** 390 px telefon ekranında şunların ekran görüntüleri alınır:
  - milyonlu tutarlar ("1,68 mn TL" gibi)
  - 20 kişilik ekip listesi ve toplu işe alım
  - taşınma kartında sb ve alan
  - ay sonu raporundaki maaş, SGK ve lisans satırları
  - ofiste "+N kişi" etiketi

## Ortak arayüz (bütün ajanlar buna uyar)

```ts
// src/economy.ts (yeni)
export const MINIMUM_WAGE = 3_303_000            // kuruş, 2026 brüt
export const SGK_EMPLOYER_PERCENT = 21.75
export const SB_FEE = 50_000                      // kuruş / sb
export type SizeId = 'micro' | 'small' | 'medium' | 'large' | 'corporate' | 'giant'
export const SIZE_BANDS: Record<SizeId, { label: string; min: number; max: number; sb: number; level: OfficeLevel }>
export function sizeOf(payrolls: number): SizeId
export function workloadSb(entry: CatalogClient, payrolls: number): number
export function clientFee(entry: CatalogClient, payrolls: number, raise?: number): number
export const LEVEL_PAY = [1.0, 2.0, 2.8, 3.6, 4.5]   // × asgari ücret
export const LEVEL_CAPACITY = [100, 180, 260, 300, 380]
export function grossSalary(level: number, traitPercent?: number): number
export function employerCost(gross: number): number  // brüt + %21,75
export const FOUNDER_CAPACITY = 120
export const FOUNDER_DRAW: Record<OfficeLevel, number>
export const OFFICES: Record<OfficeLevel, { area: number; people: number; rent: number; moveCost: number; terms: { clients?: number; sb?: number; cash: number; reputation: number } }>
export const HOT_DESK = { fromLevel: 3, extraPercent: 20, capacityPercent: -5 }
export const LICENCE = { excel: 50_000, program: 450_000 }  // kuruş / kişi / ay
export function headcountLimit(level: OfficeLevel): number  // hot desk dahil

// src/portfolio/model.ts
Portfolio.desks                        // kalkar
Portfolio.program: boolean             // Basit Bordro Programı aboneliği açık mı
PortfolioReport.salary                 // brüt maaşlar
PortfolioReport.sgk                    // SGK işveren payı
PortfolioReport.licences               // Excel + program

// src/game/state.ts (GameAction)
| { type: 'BUY_DESK' }                                                    // kalkar
| { type: 'SET_PROGRAM'; on: boolean }                                    // abonelik
| { type: 'HIRE_BULK'; level: number; count: number; computer?: ComputerId } // 3. kattan itibaren

// src/save.ts
SAVE_VERSION = 2; migrateV1toV2(save: SaveV1): SaveV2
```

## İş bölümü
Bu adım önceki ekipman işinden daha bağımlı olduğu için iki dalga hâlinde yürür.

| Ajan | Kapsam | Dosyalar | Ne zaman |
|---|---|---|---|
| G0 · Eski kayıtlar | Bugünkü `main`'de botlara her kattan bir kayıt oynatıp göç testleri için JSON olarak saklar. Kod değiştirmez. | `src/__fixtures__/v1-*.json` | İlk, 10 dakikalık bir iş |
| A · Çekirdek | `economy.ts`; katalog büyüklükleri; sb iş yükü ve ücret; seviyeye bağlı maaş ve kapasite; kurucu, Tekir Abi ve Köksal Bey; lisanslar ve program aboneliği; kişi sınırı, paylaşımlı masa, taşınma şartları; masaların kaldırılması; `HIRE_BULK`; rapor satırları; doğrulama; testler. Arayüzü derlenir hâlde tutacak kadar sadeleştirir. | `economy.ts`, `portfolio/*`, `game/*`, `shop.ts` (ekipman fiyatları), `crew.ts` | 1. dalga, tek başına |
| M · Göç | Kayıt sürümü 2, `migrateV1toV2` ve G0 kayıtlarıyla testler. | `save.ts`, `portfolio/migrate*.ts`, `save.test.ts` | 2. dalga |
| B · Arayüz | Milyonlu tutar biçimi; kalabalık ekip listesi ve toplu işe alım; taşınma kartı (sb, alan, kişi sınırı); rapor satırları; program aboneliği; ofiste "+N kişi"; ekipman sayfasında yeni fiyatlar. 390 px'de ekran görüntüsü. | `format.ts`, `screens/*`, `HomeScreen.tsx`, `OfficeScene.tsx`, `UpgradeCard.tsx`, CSS | 2. dalga |
| D · Denge | Botlar (seviye karışımı, lisans, program, toplu alım, 260 ay); diğer TL tutarlarının çevrilmesi; ölçüm kapısı; `economy.report.ts`; vaat testleri. | `balanceBot.ts`, `balance*.ts`, `economy.report.ts`, `events.ts`, `eventRules.ts`, `achievements.ts`, `finale.ts`, `branch.ts`, `rivals.ts`, `lateGame.ts`, `dev.ts`, `management.ts`, `promises.test.ts` | 2. dalga |

Kurallar:
- Her ajan işini `npx tsc --noEmit` temiz ve `npx vitest run` geçer hâlde bitirir.
- Her ajan kendi dalına commit eder, push etmez.
- Ajanların dalları `ekonomi-olcek` dalından açılır (`git reset --hard ekonomi-olcek`). `node_modules` bağlantıyla paylaşılır.
- İkinci dalgada M, B ve D farklı dosyalara dokunur. Birleştirmeyi ben yaparım.

## Sonuç
(Uygulamadan sonra doldurulacak: ölçülen marjlar, kat varış ayları, eski ve yeni tutar tablosu, sapmalar.)
