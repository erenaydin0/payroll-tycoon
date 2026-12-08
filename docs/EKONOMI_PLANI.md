# Yeni ölçek ekonomisi (E1): uygulama planı

Kaynak: `docs/MOBIL_GECIS.md` bölüm 4.3–4.6, 4.9 ve 4.14 (ekipman fiyatları için 4.7).

## Neden sıradaki adım bu
- Dokümandaki v1.0 listesinin ilk maddesi ekonomidir.
- Zaman, teşvikler, krediler, Kaşe ve pazarlık masası bu ölçeğin sayılarına göre ayarlanacak. Önce ölçek oturmalı.
- Karakter oluşturucu v2 ve kişiye bağlı ekipman bitti. Ekipman fiyatları şimdilik eski ölçekte; bu adımla dokümandaki değerlerine geçer.

Ekonominin tamamı tek seferde yapılmaz. Bu plan yalnızca **E1**'i anlatır:

| Aşama | İçerik | Doküman |
|---|---|---|
| **E1 · Yeni ölçek** (bu plan) | Standart bordro (sb) birimi ve gerçek müşteri büyüklükleri, asgari ücrete bağlı maaşlar, lisanslar, metrekareyle kişi sınırı ve kira, masaların kalkması, ekipmanın yeni fiyatları, temiz kayıt | 4.3–4.7, 4.9 |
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
- Müşteri sayısı bir hedef değil. Her katta her büyüklükte müşteri teklif gelebilir; hangisini alacağını oyuncu değerlendirir. Büyümeyi ekibin kapasitesi sınırlar. Üst katların bandında, o katın dolu ofisini dolduracak kadar müşteri bulunur. (7 Aralık 2026 kararı, önceki hedef "aynı anda 10–25 müşteri" idi.)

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
| 2 Küçük ofis | 60 m² | 5 | 40.000 TL | 150.000 TL | 8 müşteri, 250.000 TL kasa, 35 itibar, gecikmesiz ay |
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

## Kayıt: temiz başlangıç
Oyunun henüz oyuncusu yok, bu yüzden eski kayıtlar yeni ölçeğe çevrilmez.
- Kayıt sürümü 2 olur.
- Sürümü 1 olan bir kayıt, geri dönüş noktası ya da yedek yüklenmez: oyun temiz bir kayıtla, şirket kurma ekranından başlar.
- Göç kodu yazılmaz. Ekipman adımında eklenen `migrateGear` da kaldırılır.

## Ölçüm kapısı
E1, şunlar sağlanmadan bitmiş sayılmaz:
- **Marj:** Her katta tam dolu ofisin vergi öncesi marjı, dokümandaki tabloya botlarda ±5 puan tutar: %44 · %25 · %24 · %13 · %37. 5. kattaki değer kendi programımızla ölçülür.
- **Batmama:** Akıllı oynayan bot 40 tohumda batmaz.
- **Kat varış ayları:** Ölçülür ve plana yazılır. Hedef yaklaşık 16 / 60 / 112 / 235. Bu süreleri kasa şartları belirler; zaman aşamasında kesinleşir. 5. kata varmak için botlar 180 yerine 260 ay oynar.
- **Geri dönüş:** Ekipman 3–7 ayda, program aboneliği 12–24 ayda kendini öder.
- **Testler:** `npx tsc --noEmit` temiz, `npx vitest run` geçer. Sürümü 1 olan bir kaydın temiz oyuna döndüğü test edilir.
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
SAVE_VERSION = 2 // sürümü 1 olan kayıt yüklenmez, temiz oyun başlar
```

## İş bölümü
Bu adım önceki ekipman işinden daha bağımlı olduğu için iki dalga hâlinde yürür. Ajanlar Codex'tir: mantık işleri GPT-6.2-Sol, arayüz GPT-6.1-Terra.

| Ajan | Kapsam | Dosyalar | Ne zaman |
|---|---|---|---|
| A · Çekirdek (Sol, yüksek) | `economy.ts`; katalog büyüklükleri; sb iş yükü ve ücret; seviyeye bağlı maaş ve kapasite; kurucu, Tekir Abi ve Köksal Bey; lisanslar ve program aboneliği; kişi sınırı, paylaşımlı masa, taşınma şartları; masaların kaldırılması; `HIRE_BULK`; rapor satırları; doğrulama; testler. Arayüzü derlenir hâlde tutacak kadar sadeleştirir. | `economy.ts`, `portfolio/*`, `game/*`, `shop.ts` (ekipman fiyatları), `crew.ts` | 1. dalga, tek başına |
| B · Arayüz (Terra, orta) | Milyonlu tutar biçimi; kalabalık ekip listesi ve toplu işe alım; taşınma kartı (sb, alan, kişi sınırı); rapor satırları; program aboneliği; ofiste "+N kişi"; ekipman sayfasında yeni fiyatlar. 390 px'de ekran görüntüsü. | `format.ts`, `screens/*`, `HomeScreen.tsx`, `OfficeScene.tsx`, `UpgradeCard.tsx`, CSS | 2. dalga |
| D · Denge (Sol, yüksek) | Botlar (seviye karışımı, lisans, program, toplu alım, 260 ay); diğer TL tutarlarının çevrilmesi; ölçüm kapısı; `economy.report.ts`; vaat testleri. | `balanceBot.ts`, `balance*.ts`, `economy.report.ts`, `events.ts`, `eventRules.ts`, `achievements.ts`, `finale.ts`, `branch.ts`, `rivals.ts`, `lateGame.ts`, `dev.ts`, `management.ts`, `promises.test.ts` | 2. dalga |

Kurallar:
- Her ajan işini `npx tsc --noEmit` temiz ve `npx vitest run` geçer hâlde bitirir.
- Codex'in korumalı modu git kayıtlarına yazamadığı için ajanlar commit etmez; commit'leri ben atarım. Hiçbir şey pushlanmaz.
- Ajanların kopyaları `ekonomi-olcek` dalından açılır; `node_modules` kopyaya klonlanır.
- İkinci dalgada B ve D farklı dosyalara dokunur. Kayıt sürümünü 2'ye çıkarmayı ve birleştirmeyi ben yaparım.

## Sonuç

### Ölçüm kapısı

`npm run balance` varsayılan olarak 40 tohumla (5, 42, …, 1.448) 260 ay oynatır. Varış ayı, taşınma işleminin yapıldığı oyun ayıdır. Yüzdelikler varan tohumlar üzerinden hesaplanır ve en yakın aya yuvarlanır.

**Tam dolu ofiste vergi öncesi marj.** 4.9'daki varsayımla, 2026 başlangıç fiyatlarında nominal kapasitenin tamamı 500 TL/sb'den satılır. Farklı adaylarla 40 ekip kurulur. Giderleri oyunun ay kapanışı hesaplar. Tablo kira, brüt maaş, SGK, lisans, kurucu, destek personeli ve varsa kendi programının bakımını içerir. Tek seferlik işlemler, hata ve gecikmeler ile dış lisans geliri hariçtir.

| Kat | Hedef | p10 / medyan / p90 | Medyan farkı |
|---|---:|---:|---:|
| 1 Garaj | %44 | %44,17 / %44,17 / %44,17 | +0,17 puan |
| 2 Küçük ofis | %25 | %20,66 / %25,24 / %29,52 | +0,24 puan |
| 3 Modern ofis | %24 | %23,62 / %26,08 / %27,65 | +2,08 puan |
| 4 Yönetim katı | %13 | %12,76 / %13,71 / %14,95 | +0,71 puan |
| 5 Genel merkez, kendi programı | %37 | %36,83 / %37,17 / %37,85 | +0,17 puan |

| Varış | Hedef ay | p10 / medyan / p90 | Varan tohum |
|---|---:|---:|---:|
| 2 Küçük ofis | 16 | 15 / 17 / 19 | 40/40 |
| 3 Modern ofis | 60 | 52 / 57 / 68 | 40/40 |
| 4 Yönetim katı | 112 | 95 / 102 / 119 | 40/40 |
| 5 Genel merkez | 235 | 183 / 196 / 233 | 32/40 |

**İflas:** Akıllı bot 40 tohumun hiçbirinde batmadı. 32 tohum kendi programını tamamladı. 5. kat varış medyanı hedefin 39 ay önünde. Sekiz tohum 260 ay içinde eşiği aşamadı. Endeksli kira ve kurucu gideri, 4. katta düşük kârla ilerleyen ofislerin kasa birikimini yavaşlatıyor.

Canlı oynanışta, ekip doluyken ve nominal kapasitenin en az %85'i sözleşmeliyken işletme marjı medyanları sırasıyla %29,64 / %26,83 / %24,87 / %15,60 / %34,53. Bu hesap geç teslimi, hata bedelini ve endeksli giderleri içerir. Tek seferlik giderleri, hedefleri ve olay gelirlerini dışarıda bırakır. Garajda tüm kapasite her ay satılamadığı ve kira ile geçim gideri endekslendiği için gerçekleşen marj, 2026 referans marjından düşük kaldı.

| Yatırım | Ölçülen geri dönüş |
|---|---:|
| Klavye / monitör | 3,89 / 4,17 ay |
| Kulaklık / koltuk | 5,00 / 6,67 ay |
| İkinci el / yeni dizüstü | 0,24 / 0,48 ay |
| Ayakta masa | Moral etkisi, doğrudan parasal geri dönüş yok |
| Basit Bordro Programı | Kişi başına ayda 9 ek sb ile başa baş |
| Kendi programımız | 18,88 ay. 5 ay geliştirme ve 13,88 ay işletme |
| Şube açılışı | Tam dolulukta yaklaşık 57–67 ay, şehir ve sezona göre |

Ekipman hesabında boş kapasitesini satabilen 180 sb'lik bir uzman kullanıldı. Dizüstü, bilgisayarsız çalışmanın %30 kapasitesinden %100'e çıkardığı için öngörülen 3–7 aylık aralığın altında kalıyor. Abonelik aylık gider ve kapasiteyi hemen artırıyor. Bu nedenle başa baş eşiği aylık ölçülüyor ve 12–24 aylık yatırım hedefi kendi programının geliştirme bedeli, SGK dahil yazılımcı maaşları, lisans tasarrufu, dış lisans geliri ve bakımı üzerinden sınanıyor.

120. ayda 40 tohumun ekip moralinin p10 / medyan / p90 değerleri 73,7 / 75,1 / 76,7. Denge testi, yönetimli politikayı 120 aya kadar oynatıp hem dönem boyunca hem son ayda moralin 60–85 bandında kalmasını sınar.

### E1 sonrası düzeltmeler

- Köksal Bey +40 sb, stajyer +185 sb, Sistemci kurucu +20 sb, yeni mezun 2. ve 4. ayda +15 sb, Otomasyon / Excel ve eğitim kampı +10 sb kazandırır. Titiz, Hızlı ve Hırslı özellikleri sırasıyla −10, +15 ve +5 sb. Mentorluk alana +10 sb, verene −10 sb. Ortak atama eşiği 250 sb.
- Happy Hour aylık kapasiteye %3 ekler. Çay planları %1 ve %2, Tekir Abi’nin ikinci hafta molası o haftanın %3’ü kadar kapasite düşürür. Ocak, Temmuz ve Aralık kesintileri aylık kapasitenin %6, %3 ve %2’si. Acil iş ve arıza, korumasız haftalık kapasitenin %10’u ve %8’i. Yoğun ve çok yoğun mesai ekip kapasitesine %12 ve %25 ekler.
- Hikâye işleri haftalık 10–15 sb, rakip teklifine ek kontrol 20 sb gerektirir. Bayram mesaisi haftalık kapasiteye %12 (en az 20 sb), çalışan fikri %5 (en az 15 sb) ekler. Bazı kartların sabit asgari tutarı kat cirosuna göre büyür. Hikâyelerdeki tutarlar en az kat cirosunun %0,05’i kadar olur.
- Neşeli çalışanların aylık moral katkısı kişi başına 1 puanla sınırlı. Moral her ay 65 tabanına yaklaşır, teslimat, mesai, çay ve ekipman bunun üzerine etki eder. %5 kapasite katkısı 65 moralde başlar. Yönetimli bot ekibin ortalama morali en az 60 iken 4. kattan itibaren yoğun mesaiyi kullanır ve kasa elverdiğinde 3. kattan itibaren Happy Hour düzenler.
- Kasa hedefleri üç anlamlı basamağa yukarı yuvarlanır. Hedef kartı ve ay raporu aynı ödülü gösterir. Ekranlarda sb, kişi ve bordro sayıları ile alanlar Türkçe biçimde, tam sayı olarak gösterilir. Toplu işe alımda unvan kartları işveren maliyetini ve taban kapasiteyi gösterir. Kişi sayısı boş yer ve dizüstü bütçesiyle sınırlıdır.

### E1 açıkları (7 Aralık 2026)

**İflas: 2. kata 35 itibar şartı.** Yönetimli bot politikası 200 tohumda 60 ay oynatıldı. Olaylarda hep ilk seçeneği seçen oyuncu 58/200 oyunda batıyordu (medyan 25. ay). Botun kendi seçimleriyle bu sayı 5/200, hep ikinci seçenekle 1/200 idi. Zincir şöyleydi: Tavsiye, hikâye, bayram mesaisi ve acil bordro kartlarında "Kabul et" garajın takvimini taşırıyor, gecikmeler itibarı 0'a indiriyordu. Oyuncu yine de taşınıyordu, çünkü 2. katın itibar şartı 0'dı. Düşük itibarla yalnızca küçük müşteriler geldi, tek çalışanlı ofis başa başta takıldı ve olaylar kasayı eksiye itti. 2. kata taşınmaya 35 itibar şartı eklendi.

| Oyuncu | 2. kata çıkan, şart yok → 35 | Batan, şart yok → 35 |
|---|---|---|
| Bot | 200 → 200 (15 / 17 / 19. ay) | 5 → 0 |
| Hep ilk seçenek | 200 → 190 (medyan 18 → 20. ay) | 58 → 0 |
| Hep ikinci seçenek | 200 → 200 | 1 → 0 |
| Temkinli / yatırımcı | 200 → 200 | 2–4 → 0 |
| Aşırı yükleyen (kapasitenin %140'ı) | 129 → 0, garajda kalır | 129 → 0 |

**Katalog büyüdü.** Bir katın bütün müşterileri, o katın dolu ofisini doldurmaya yetmiyordu: 2. kat 1.698 sb'ye karşı ~1.900, 3. kat 6.946'ya karşı ~9.200, 5. kat 202.428'e karşı ~216.000. Açık alt katların küçük müşterileriyle kapanıyor, müşteri sayısı 25'i geçiyordu. 2. kat müşterileri 90–175, 3. kat müşterileri 520–710 çalışana çıktı. Bu aralıklar, aylık %70–140 oynamada müşteriyi kendi bandında tutar. 5. kat müşterileri 10.500–27.000 çalışana çıktı. 2. kata 7, 3. kata 10 yeni yerel firma eklendi.

| Kat | Müşteri | Bant toplamı | Tipik müşteri | 25'ten fazla müşteriyle geçen ay |
|---|---|---|---|---|
| 2 | 15 → 22 | 1.698 → 3.208 sb | 94 → 150 sb | %31 → %11 |
| 3 | 15 → 25 | 6.946 → 14.575 sb | 456 → 595 sb | %80 → %49 |
| 5 | 30 | 202.428 → 366.618 sb | 6.162 → 12.450 sb | %56 → %12, medyan 26 → 23 müşteri |

Ölçüm kapısı değişmedi: Varış ayları 17 / 57 / 104 / 192 (önce 17 / 57 / 102 / 196), 5. kata varan 31/40 (önce 32/40), akıllı botta iflas yok. 5. kat canlı işletme marjı medyanı %34,53'ten %40,97'ye çıktı, çünkü ofis büyük müşterilerle daha dolu çalışıyor.

**Müşteri sayısı hedef değil.** "26–27 müşteri" ölçümü oyunun değil, dengeleme botunun kendi 25 müşteri sınırının sonucuydu. Bot bu sınıra gelince kapasite ve kasa el verse bile yeni müşteri ve çalışan almıyordu. Sınır kaldırıldı. Bot artık ekibin teslim edebileceği her teklifi alıyor ve kasa elverdiğinde bunun için işe alım yapıyor. Medyan müşteri sayısı 2. katta 32, 3. katta 50.

**İtibar, ücret payına göre.** Sınır kalkınca 4. kata varan oyun 40'tan 33'e, 5. kata varan 32'den 27'ye düştü. Neden: hatalı her müşteri −2, geciken her müşteri −3 itibardı. 23 kişilik, hiç gecikmeyen bir ofis 55 küçük müşteride her ay 5–10 ufak hata yapıyor, itibarı 0'a iniyor ve 4. katın 70 itibar şartını tutamıyordu. Kural değişti (`reputationDelta`, `src/shop.ts`): Geciken ya da hatalı müşterilerin cezası, bu müşterilerin sayısı ile ayın ücretlerindeki paylarının 10 katından küçük olanıyla hesaplanır. Ceza en az 1 puandır. 10 eşit müşterili ofiste sonuç eskisiyle aynıdır. Kalabalık ofiste küçük müşterilerin hataları az, büyük bir müşterinin hatası tam ceza getirir.

| Ölçüm (40 tohum) | E1 sonu | Bot sınırı kalkınca | + ücret payına göre itibar |
|---|---|---|---|
| 4. kata varan | 40/40 | 33/40 | 40/40 (91 / 100 / 108. ay) |
| 5. kata varan | 32/40 | 27/40 | 39/40 (173 / 197 / 231. ay) |
| Kendi programını bitiren | 32/40 | 27/40 | 39/40 |
| Canlı marj, 2 / 3 / 4 / 5. kat (medyan) | %26,8 / 24,9 / 15,6 / 34,5 | %27,6 / 26,2 / 16,5 / 40,8 | %27,8 / 25,9 / 16,0 / 40,3 |

2. ve 3. kata varış 17. ve 56. ay. Akıllı botta iflas yok. 120. ayda ekip morali medyanı 75,3. 35 itibar şartı yeni kuralla da gerekli: Şart olmadan hep ilk seçeneği seçen oyuncu 200 oyunun 41'inde batıyor, şartla hiç batmıyor.

**Testler:** `balance.test.ts` dosyasına 100 tohumluk üç koruma eklendi. Olaylarda hep ilk ya da hep ikinci seçeneği seçen oyuncu 60 ayda batmaz. Hep ilk seçenekte oyunların en az %90'ı 2. kata çıkar, aşırı yükleyen batmaz. Üçü de 35 itibar şartı kaldırılınca kırılıyor. `shop.test.ts` ücret payına göre itibar kuralını sınar. Moral testinin süre sınırı 120 saniye oldu; 120 aylık oyunlar sınırsız botla ~30 saniye sürüyor. Özenli ve yatırımcı botun kasa karşılaştırması 40 yerine 100 tohumla ölçülüyor. 40 tohumda 24. ay oranı 0,95 sınırının iki yanında oynuyordu (100 tohumda 1,04–1,08). `play` ve `playOnce` olay seçim tarzını parametre olarak alıyor (`EventAnswer`).

### Tutar değişiklikleri

Tutarlar TL cinsinden. Birden fazla değer varsa sıra ilk sütunda belirtiliyor. Taşınma ücretleri ve ekipman parça fiyatları çekirdek ekonomiden geliyor.

| Başlangıç, taşınma ve eşikler | Eski | Yeni |
|---|---:|---:|
| Başlangıç kasası | 5.000 | 420.000 |
| 2 / 3 / 4 / 5. kata taşınmada kasa şartı | 250.000 / 4 mn / 25 mn / 120 mn | 580.000 / 9,3 mn / 59 mn / 350 mn |
| 4. kat kurucu gideri | 180.000 | 160.000 |
| İlk sözleşme örnek faturası, Mavi Fırın | 1.500 | 6.600 |
| Sözleşme öncesi kira / kurucu gideri tahmini | 350 / 450 | 3.000 / 30.000, garaj tutarları |
| Örnek bordro brüt / prim / kesinti / net | 3.000 / 250 / 400 / 2.850 | 33.030 / 2.750 / 4.400 / 31.380 |
| Kasa / büyük müşteri başarımı | 100.000 / 8.000 | 4 mn / 250.000 |
| Final kasa eşikleri, 5 / 10 / 15 puan | 50.000 / 250.000 / 1 mn | 2 mn / 10 mn / 40 mn |

| Aylık hedef ödülleri | Eski | Yeni, 1 → 5. kat |
|---|---:|---|
| Zamanında teslim / kasa hedefi | 200 / 200 | 600 / 6.150 / 27.600 / 89.100 / 396.000 |
| Doluluk / hatasızlık | 150 / 150 | 450 / 4.613 / 20.700 / 66.825 / 297.000 |
| Yeni müşteri | 300 | 900 / 9.225 / 41.400 / 133.650 / 594.000 |
| Hedef için gerekli kasa artışı | 3.000 | 3.000 / 30.750 / 138.000 / 445.500 / 1,98 mn |

| Ekip, mağaza ve olaylar | Eski | Yeni |
|---|---:|---:|
| Satış köşesi | 30.000 | 360.000 |
| Kurucu eğitimi, kurs sırasıyla çarpılan taban | 1.000 | 9.000 |
| Happy Hour | 1.000 | 2.750 |
| Sık çay molası / çay saati | 300 / 600 | 1.500 / 3.000 |
| Aylık stajyer brüt ücreti | 600 | 9.909, asgari ücretin %30'u |
| Aylık sigorta primi, müşteri başı | 40 | 250 |
| İdari ceza alt / üst sınırı | 2.500 / 15.000 | 10.000 / 300.000 |
| Saksı / diploma / kupa | 1.500 / 3.000 / 6.000 | 9.000 / 24.000 / 60.000 |
| Olayda teknik servis | 800 | En az 3.000 veya kat cirosunun %0,05'i |
| Olayda hukuk takibi | 300 | En az 1.200 veya tahsilatın %4'ü |
| Bayram mesaisi | 400 | En az 1.500 veya kat cirosunun %0,10’u |
| Müşteri ziyareti | 500 | En az 1.800 veya müşterinin ücretinin %1'i |
| Doğum günü / çalışan fikri | 500 / 800 | En az 2.000 / 3.000 veya kat cirosunun %0,05’i / %0,10’u |
| Mavi Fırın hikâyesi, indirim / esneklik / gönül alma | −400 / −300 / −500 | −2.000 / −1.500 / −2.000 |
| Hikâye, lokum / market indirimi | +150 / −500 | +750 / −6.000 |
| Pansiyon hikâyesi, taksit / gönül alma | −300 / −300 | −1.500 / −1.500 |
| Hikâye, kuaför tabelası / eczane primi / evrak yardımı | −200 / +800 / −400 | −1.000 / +4.000 / −2.000 |

| İleri kat harcaması veya gelir kalemi | Eski | Yeni |
|---|---:|---:|
| Yılbaşı partisi / takım gezisi / eğitim kampı | 30.000 / 80.000 / 120.000 | 90.000 / 300.000 / 850.000 |
| İK Zirvesi / New HR Summit / GPA / CHRO Summit | 150.000 / 200.000 / 400.000 / 300.000 | 600.000 / 1,3 mn / 3,3 mn / 2,4 mn |
| Müşteri bağlılık kampanyası | 50.000 | 450.000 |
| Yazılımcı brüt maaşları, seviye 1 → 5 | 1.800 / 2.600 / 3.600 / 4.800 / 6.400 | 33.030 / 66.060 / 99.090 / 132.120 / 165.150 |
| Kendi programı başlangıç / aylık lisans geliri / aylık bakım | 25.000 / 10.000 / 1.500 | 32 mn / 1,8 mn / 300.000 |
| İzin / Fazla Mesai / Portal / Mobil / Asistan modülleri | 15.000 / 20.000 / 30.000 / 40.000 / 60.000 | 1,6 mn / 2,1 mn / 3 mn / 7,8 mn / 6,3 mn |
| Mobil modülü aylık lisans geliri | 5.000 | 550.000 |
| Portal / Mobil / Asistan aylık bakımı | 1.000 / 1.000 / 2.000 | 50.000 / 50.000 / 100.000 |
| Şube açılışı | 300.000 | 18 mn |
| Şube çalışan gideri, müşteri başı | 3.000 | 80.428,05, uzman maaşı + SGK |
| Şube yöneticisi brüt, seviye 1 → 5 | 3.600 / 4.800 / 6.400 / 8.000 / 10.000 | 66.060 / 92.484 / 118.908 / 145.332 / 181.665 |
| Şube sorunları, personel / şikâyet / denetim | 40.000 / 30.000 / 50.000 | 175.000 / 130.000 / 220.000 |
| İzmir, müşteri ücreti / kira | 9.000 / 40.000 | 145.000 / 300.000 |
| Ankara, müşteri ücreti / kira | 8.500 / 45.000 | 138.000 / 350.000 |
| Bursa, müşteri ücreti / kira | 8.000 / 30.000 | 149.000 / 240.000 |
| Antalya, müşteri ücreti / kira | 10.000 / 50.000 | 155.000 / 400.000 |
| Gaziantep, müşteri ücreti / kira | 7.000 / 25.000 | 129.000 / 200.000 |

| Rakip şirketlerin ekonomisi | Eski | Yeni |
|---|---:|---:|
| Başlangıç kasası ve rakip sırasına göre fark | 5.000 + sıra × 300 | 420.000 + sıra × 15.000 |
| Ofis kirası, 1 → 5. kat | 350 / 1.000 / 3.000 / 6.000 / 10.000 | 3.000 / 40.000 / 300.000 / 1,68 mn / 6 mn |
| Kurucunun aylık gideri, 1 → 5. kat | 1.100 | 30.000 / 60.000 / 100.000 / 160.000 / 300.000 |
| Müşteri geliri, iş birimi başı | 170 | 500 TL/sb, 12 ayda %10 zamla en çok 650 |
| Çalışan gideri, 2. kattan itibaren | 1.200 | 112.599,27 SGK dahil, ayrıca geçerli lisans |
| İşe giriş bedeli / çalışan başı kasa payı | 8.000–18.000 / 4.000 | 30.000 dizüstü / bir aylık işveren maliyeti |
| 2 / 3 / 4 / 5. kata taşınmada kasa | 25.000 / 80.000 / 150.000 / 250.000 | 319.000 / 5,115 mn / 32,45 mn / 192,5 mn |
| 2 / 3 / 4 / 5. kat taşınma bedeli | 6.000 / 25.000 / 60.000 / 100.000 | 150.000 / 1,5 mn / 8 mn / 30 mn |

Peşin ödeme indirimi, sözleşme yenilemesi, maaşa bağlı çalışan eğitimi ve tazminat, tahsilat kaybı, acil iş ve rakip indirimi mevcut yüzdelerle yeni ücretten hesaplanıyor. Şirket değerlemesi de yeni kasayı ve aylık kârı kullanıyor. Stajyer kapasitesi ilk E1 sürümündeki 35 sb’den 185 sb’ye çıktı. İlk aday listesinde asistan, uzman ve kıdemli adayı yer alıyor. Teklif listesinde o katın müşterileri öne çıkıyor ve taşınırken teklif listesi yenileniyor. Bot yaz izinlerini dağıtıyor, yükün karşılayabildiği aboneliği seçiyor ve 3. kattan itibaren toplu işe alım kullanıyor.

Taşınma eşikleri bordro, kira ve ekipman için başlangıç işletme sermayesi bırakacak ve varış aylarını hedefe yaklaştıracak şekilde ayarlandı. Kısa testte eski «iki yıl içinde ikinci ofis» ölçütü, ikinci ofis için 13–19. ay medyan aralığına çevrildi. Batmama testi ilk taşınma ve hemen sonraki maaş ödemelerini kapsıyor. 260 aylık ölçüm ayrı raporda çalışıyor.

### E2 · Takvim ve vergiler (7 Aralık 2026)

"Her 3 ayda %5" endeksi (`PRICE_STEP`, `priceIndexPercent`, `indexed`) kalktı. Her oyunun tohumdan gelen kendi enflasyon yolu var (`src/inflation.ts`): ilk 3 yıl %25–35, sonra 3 yıllık düşüş, 7. yıldan itibaren %8–12 bandı, arada bir +10 puanlık şok yılı. Bütün tutarlar ilk yılın fiyatlarıyla yazılır ve `priced(tutar, endeks)` ile o yılın fiyatına çevrilir.

**Kurallar**
- **İki endeks.** Fiyat endeksi (asgari ücret, maaşlar, kira, eşikler, ödüller, primler, cezalar) yalnızca Ocak'ta artar. Mal endeksi (ekipman, dekor, bilgisayar, taşınma bedeli) yılın enflasyonunun dörtte birini her 3 ayda ekler.
- **Ocak zammı.** Asgari ücret yılın enflasyonu kadar artar. Her maaş aynı oranda artar ve yeni asgari ücretin bandında kalır (taban ile tabanın 2 katı arası). Ay raporunun altında "Ocak zammı: asgari ücret X → Y (%Z)" notu çıkar.
- **Temmuz ara zammı.** Enflasyonun %25 ve üstü olduğu yıllarda Temmuz'un ilk haftasında kart gelir. Yılın enflasyonunun yarısı kadar zam yapılırsa moral +4 olur, beklenirse moral −6. Ocak zammı önce ara zammı geri alır, yani aynı yıl iki kez sayılmaz.
- **Müşteri ücretleri.** Her sözleşme imzalandığı yılın endeksini taşır (`feeIndex`). Ocak pazarlığı ve yenileme, ücreti bu yılın fiyatına getirir. Zam seçenekleri bunun üstüne reel %0 / %5 / %10'dur: "Enflasyon farkı", "Piyasa üstü", "Yüksek zam".
- **Kurumlar vergisi.** 2. kattan itibaren kârlı ayın kârının %22'si ay raporunda "Kurumlar vergisi" satırı olarak düşülür. Zararlı ayda ve garajda vergi yoktur.
- **Kıdem tazminatı.** 12 aydan kısa çalışanda ödenmez. Sonrasında çalışılan her yıl için bir brüt maaş ödenir, ay ay orantılı. İşten çıkarma, transfer ve yazılımcı çıkışlarında aynı kural geçerlidir.
- **Yıllık izin.** 12 ayını dolduran herkes 14 gün izin hak eder. İzin iki haftaya bölünür: planlanan yaz ayında bir hafta, ertesi ayda bir hafta. Bu iki ayda çalışan kapasitesinin %75'iyle çalışır.
- **Endekslenen eşikler.** Taşınma kasa şartı ve kira o yılın fiyatıyla, taşınma bedeli mal endeksiyle hesaplanır. Aylık hedef ödülleri, hedef kasa artışı, sigorta primi, idari ceza, olay maliyetleri ve rakiplerin bütün tutarları da endekse bağlıdır. Müşteri, sb ve itibar şartları reeldir. Başarımlar ve final puanı kasayı ilk yılın fiyatlarıyla ölçer.
- **Mevduat faizi (plandan sapma, E4'ten öne alındı).** `src/bank.ts` her oyun yılı için tek bir politika faizi tanımlar: `policyRate(tohum, yıl)` = yılın enflasyonu − 2 puan, en az 0. Ayın açılış kasası artıdaysa bu faizi aylık bileşik olarak kazanır (12 ay bileşik = yıllık oran). Faiz ay raporunda "Mevduat faizi" satırıdır ve vergiye tabi kâra girer. Reel getiri yaklaşık −%2'dir: Para bankada değerini çoğunlukla korur ama ofise yatırmak her zaman daha iyidir. E4'teki krediler aynı `policyRate`'i okuyacak.
- **Fiyat listesi.** Her satın alınan şeyin tek bir fiyat fonksiyonu var (`src/prices.ts`, `(portföy, ay)` alır). Reducer bu tutarı keser, ekranlar aynı tutarı gösterir. `prices.test.ts` 5. yıldaki bir oyunda reducer'ın para kesen bütün eylemlerini dener ve kesilen tutarı fiyat fonksiyonuyla karşılaştırır. Para kesen eylem listesi reducer kaynaklarından okunur, yeni bir satın alma testten kaçamaz.
- **Kayıt.** `SAVE_VERSION` 3 oldu, göç kodu yok. Doğrulayıcı her maaşı, ücreti, ödülü, faizi ve raporu kaydın ayındaki endeksle sınar.

**Kararlar**
- **Tanı: bot fiyatları yanlış okuyordu.** İlk E2 ölçümünde 4. ve 5. kata varış çöktü (181 / 257. ay, 5. kata 8/40). İki neden ölçüldü. Birincisi, sabit şartlara karşı biriken kasanın enflasyonla erimesiydi. 3. katta yıllık erime vergi kadardı (yılda ~1,3 mn TL reel, net kârın ~%26'sı), 4. katta net kârın ~%58'i. Mevduat faizi bunu kapatıyor. İkincisi ve büyük olanı bir bot hatasıydı: Bot gelen teklifleri ilk yılın fiyatıyla değerlendiriyor, bu yılın maaşıyla karşılaştırıyordu. 3. katta bir müşterinin ücreti maaşın %90'ından az görünüyor, bot işe alım yapmıyordu (80. ayda 4 kişi). Teklifler artık bu yılın liste fiyatıyla okunuyor; bot da bütün harcamalarda `src/prices.ts` kullanıyor.
- **Taşınma kasa şartları E1 değerlerine döndü.** İlk yılın fiyatlarıyla 638.000 / 6,51 mn / 59 mn / 350 mn TL (E1: 580.000 / 9,3 mn / 59 mn / 350 mn; ilk E2 denemesi: 522.000 / 5,58 mn / 23,6 mn / 140 mn). 2. kat %10 yukarıda, çünkü garajda faiz birikimi hızlandırıyor ve bot 11. ayda taşınıyordu. 3. kat %30 aşağıda, çünkü vergi 2. katın kârını azaltıyor; bu katta son karşılanan şart her tohumda kasa şartı.
- **Botun özel taşınma payları kaldırıldı.** 12 aylık kira farkı ve Aralık beklemesi artık yok. Bot şartlar tamamlanınca taşınıyor, iflas yok.
- **Vergi karşılığı gerekmez.** Vergi aynı ayın kârından düşüldüğü için kasayı hiçbir zaman kârdan fazla azaltmaz.
- **İzin ikiye bölündü.** Tek ayda yarım kapasite, yazın botun müşterilerini topluca kaybetmesine yol açıyordu.
- **Bütün bot tarzları Ocak'ta ücretleri bu yılın fiyatına getiriyor.** Yönetimli bot sadakat 75 ve üstündeyse reel %5 istiyor. `balance.test.ts` içindeki "zamlar tutar" testi yeni anlama göre güncellendi: 24 ayda tek Ocak var, ölçüt reel zammın yatırımcıdan en az 1 puan yüksek olması.
- **Ücret gecikmesi riski ölçüldü, endeksleme maddesi eklenmedi.** 4. katın dolu ofis marjı %13 ve maaşlar her Ocak artıyor. Ücretler ise yalnızca Ocak pazarlığında ya da yıllık yenilemede bu yılın fiyatına geliyor. Akıllı bot üç farklı alışkanlıkla 40 tohumda 260 ay oynatıldı. Reel zam hiç istemeyen oyuncu: 4. kata 132, 5. kata 222,5. ayda (40/40), iflas yok. Reel zam istemeyen ve Ocak'ta müşterilerin yarısını unutan oyuncu: 146 / 237,5. ay (5. kata 38/40), iflas yok. Ocak'ta hiçbir ücreti güncellemeyen oyuncu: 167 / 255. ay (5. kata 12/40), iflas yok. Yıllık yenileme her sözleşmeyi en geç 12 ayda bu yılın fiyatına getirdiği için gecikme tek başına oyuncuyu batırmıyor, yalnızca yavaşlatıyor. Bu yüzden sözleşmeye otomatik endeksleme maddesi eklenmedi; Ocak pazarlığı hem enflasyon farkını hem reel zammı kapsamaya devam ediyor. Koruma testi: `economy.report.ts` içinde "fee lag alone does not bankrupt a normal player" (20 tohum, 260 ay, reel zam yok ve Ocak'ta yarısı unutuluyor, iflas olmamalı).
- **Taşınma karşılama ekranı** Tekir Abi'nin maaşını artık rakamla söylemiyor ("maaşı Ekip sekmesinde yazar"). Diyalog oyunun ayını bilmiyor; ayı vermek `App.tsx` değişikliği gerektirirdi.

**Ölçüm (40 tohum, 260 ay)**

| Ölçüm | E2 öncesi | İlk E2 | E2 sonu | Hedef |
|---|---|---|---|---|
| 2 / 3 / 4 / 5. kata varış (medyan ay) | 17 / 56 / 100 / 197 | 19 / 67 / 181 / 257 | 18 / 60 / 120 / 202 | 16 / 60 / 112 / 235 (±%20) |
| 4. / 5. kata varan | 40 / 39 | 32 / 8 | 40 / 40 | 5. kata ≥ 36 |
| Dolu ofis marjı, 1 → 5. kat | %44,2 / 25,2 / 26,1 / 13,7 / 37,2 | aynı | aynı (ilk yılın fiyatları) | 44 / 25 / 24 / 13 / 37 (±5) |
| Canlı marj, 1 → 5. kat (medyan) | %29,5 / 27,8 / 25,9 / 16,0 / 40,3 | %35,4 / 25,8 / 33,4 / 34,7 / – | %36,1 / 25,7 / 31,1 / 33,6 / 60,0 | – |
| Akıllı botta iflas | 0 | 0 | 0 | 0 |
| 120. ayda moral (medyan) | 75,3 | 80,2 | 76,6 | 60–85 |

Bütün hedefler tutuyor. 5. kat canlı marjı yüksek (%60): Bu katta kasa çok büyük ve mevduat faizi işletme sonucuna giriyor. Faizin reel getirisi eksi olduğu için bu bir para makinesi değil, ama 5. kat ekonomisi E4'te kredi ve bina satın alma ile yeniden ölçülmeli.

### E3 sonuçları · SGK ve devlet teşvikleri (8 Aralık 2026)

Kurallar ve sabitler `docs/dev/EKONOMI_KURALLARI.md` ("SGK ve devlet teşvikleri") içinde; tek kaynak `src/portfolio/incentives.ts`. Tasarım `MOBIL_GECIS.md` 4.12.

**Kararlar ve sapmalar**

- **Hepsi otomatik.** Ofis her ay hak ettiği teşviki kendisi alır. Saat kipinde ay oyuncu yokken kapanabildiği için başvuru düğmesi indirimi kaçırtırdı.
- **Cinsiyet saklanmaz, ilk addan gelir.** Görünüşteki beden ile aynı kural (`bodyOfName`). Beden artık değiştirilemez: `SET_EMPLOYEE_LOOK` başka bedeni reddeder (`BODY_FIXED`). Ekip ekranındaki beden düğmesi bu yüzden artık hata gösterir; arayüz işi açık.
- **Yaş doğum ayından gelir** (`born`), oyun yılıyla büyür. Emeklilik yok.
- **Ekip = bordro çalışanları.** Kurucu ortaktır. Destek personeli, yazılımcılar ve stajyer yalnızca kendi bordromuzda ve 2 puanlık indirimin maaş tabanında sayılır.
- **"Zamanında" ölçüsü:** Prim, kapanışta teşvik öncesi kasa eksiye düşmüyorsa zamanında ödenmiş sayılır. Vadesi geçmiş borç, son kapanışın eksi kasasıdır. Yeniden yapılandırılan borç vadesi geçmiş sayılmaz.
- **Dördüncü koşul (kayıt dışı yok)** bir olay kartıyla oynanır: 2. kattan yılda bir "Sigortasız deneme süresi". Tasarımdaki genel "kayıt dışı" yerine somut bir seçim. Yakalanmanın bedeli 12 ay teşvik yasağı, son 12 ayın teşviklerinin geri ödenmesi ve −10 itibar.
- **Kişi başı destekler üst üste binmez.** En büyüğü seçilir; eşitlikte genç ve İŞKUR, ilave istihdamın önüne geçer. Engelli desteği kalan primin tamamını, diğerleri asgari ücret tabanlı primi karşılar.
- **Stajyer kartında varsayılan seçim** İŞKUR ödüyorsa (ön şartlar tutuyorsa) "kabul".
- **Kapsam dışı:** Teknopark, Ar-Ge, bölgesel ve ihracat teşvikleri, Nermin Hanım. KOSGEB yalnızca satır olarak var (`available: false`); kredi aşaması bağlayacak.
- **Dolu ofis marjı tablosu teşvikleri içermez.** Tablo `monthCosts` ile kurulur; teşvikler rapora ayrı satır olarak girer.

**Ölçüm kapısı (40 tohum, 260 ay)**

| Ölçüm | E3 öncesi | E3 sonrası | Hedef |
|---|---|---|---|
| 2 / 3 / 4 / 5. kata varış (medyan ay) | 18 / 60 / 124 / 202 | 18 / 59 / 115 / 192 | 16 / 60 / 112 / 235 (±%20) |
| 5. kata varış p10 / p90 | 188 / 211 | 180 / 203 | – |
| 5. kata varan | 40/40 | 40/40 | ≥ 36 |
| Dolu ofis marjı, 1 → 5. kat | %44,2 / 25,2 / 26,1 / 13,7 / 37,2 | aynı | 44 / 25 / 24 / 13 / 37 (±5) |
| Canlı marj, 1 → 5. kat (medyan) | %36,1 / 26,2 / 30,7 / 33,2 / 60,0 | %36,1 / 25,9 / 30,7 / 32,8 / 60,8 | – |
| Akıllı botta yeniden yapılandırma | 0/40 | 0/40 | 0/40 |
| 120. ayda moral (medyan) | 79,3 | 75,5 | 60–85 |
| 5. katta 12 saatlik tek `TICK` (medyan) | 64,6 ms | 67,6 ms tek başına, 84 ms rapor paralel koşarken | < 100 ms |
| Dikkatsiz oyuncu (100 tohum, hep ilk / hep ikinci seçenek) | batmıyor | batmıyor | batmıyor |

Bütün hedefler tutuyor. 5. kat varışı 10 ay öne geldi ve hedef penceresinin (188–282) içinde, ama alt ucuna yakın. Hızlandıran bir sonraki değişiklik bu pencereyi zorlayabilir.

**Teşvikler açık ve kapalı (yalnızca ölçüm anahtarı `incentiveSwitch`, akıllı bot, 40 tohum, 260 ay).** Oran, o katta geçen ayların teşvik netinin brüt maaş ve işveren SGK toplamına bölümüdür.

| Kat | Net teşvik / ücret maliyeti | Kalemler (puan) |
|---|---:|---|
| 2 | %2,33 | indirim 1,61 · kadın 0,72 |
| 3 | %4,43 | indirim 1,61 · kadın 0,80 · ilave 1,06 · engelli 0,63 · genç 0,19 · İŞKUR 0,10 · asgari ücret 0,03 |
| 4 | %3,43 | indirim 1,63 · kadın 0,79 · ilave 0,53 · engelli 0,41 · genç 0,04 · İŞKUR 0,02 · asgari ücret 0,01 |
| 5 | %3,14 | indirim 1,62 · kadın 0,81 · ilave 0,63 · engelli 0,21 · genç 0,04 · asgari ücret 0,01 · kota cezası −0,19 |

Kapalıyken varış medyanları 18 / 60 / 124 / 201, yani E3 öncesiyle aynı. 2. katta genç istihdamı neredeyse hiç tutmuyor: 3–4 kişilik ekipte 3 genç gerekiyor ve adayların yaş aralığı çoğunlukla 23–48.

### E5 sonuçları · Harcama yerleri (8 Aralık 2026)

Kurallar ve sabitler `docs/dev/EKONOMI_KURALLARI.md` ("Harcama yerleri (E5)") içinde; tek kaynak `src/portfolio/spendingRules.ts`, ekran seçicisi `spendingStatus` (`src/portfolio/spending.ts`). Tasarım `MOBIL_GECIS.md` 4.13.

**Kararlar ve sapmalar**

- **Yan hak ve sertifika kapasitesi düz sb.** Yüzde etkisi büyük ekipte katlanıp 5. kata varışı 165–171. aya çekti (pencere 188–282). Kişi başı düz sb kıdemle büyümez, ölçek büyüdükçe payı küçülür.
- **Yan haklar altı ayda oturur** (`BENEFIT_RAMP_MONTHS`); aç-kapa oyunu kazandırmaz. Ay içinde açık kalan her hafta tam ay faturalanır.
- **Belgeler sert kapı değil:** eksik belge teklifi kapatmaz, ücreti belge başına %5 düşürür. Tasarımdaki "belgesiz imzalanmaz" kuralı müşteri büyüklüğünü hedef yapardı. Belge alındığı ayın ertesinden sayılır.
- **Pazarlama kapanışta yürürlükteki adımla faturalanır**; kasa koruması yalnızca pazarlamayı kapatır. Yeni talimat anahtarı eklenmedi.
- **Fırsat kartının varsayılanı "Geç".** Cevapsız kart para harcatmaz.
- **Akıllı bot ölçülü harcar:** yan hakları masalar dolu, önceki yan hak oturmuş, moral 75'in altında ve yük %70'in üstündeyken açar; sertifikaya bütçe ayırır; pazarlama ve itibarı yalnızca geri dönüş sınırının içindeyse alır. Dikkatsiz botlar harcamaz.
- **Sonuç:** kapasiteye dayalı ofiste ek teklif değer yaratmıyor. Pazarlama ve basın bülteni çatallarında geri dönüş gelmiyor (ofis zaten dolu); yan hak ve sertifika gerçek hızlandırıcı. Bu bilerek bırakıldı: teklif harcaması kapasitesi boş oyuncuya yarar.
- **Performans:** mentorluk eşleşmesi ve kişi başı ortak çarpanlar artık ekip başına bir kez hesaplanıyor, talimatlar tahmini durum başına bir kez çağırıyor.

**Ölçüm kapısı (40 tohum, 260 ay)**

| Ölçüm | E5 öncesi | E5 sonrası | Hedef |
|---|---|---|---|
| 2 / 3 / 4 / 5. kata varış (medyan ay) | 18 / 59 / 115 / 192 | 18 / 64 / 120 / 195 | 16 / 60 / 112 / 235 (±%20) |
| 5. kata varış p10 / p90 | 180 / 203 | 185 / 204 | – |
| 5. kata varan | 40/40 | 40/40 | ≥ 36 |
| Dolu ofis marjı, 1 → 5. kat | %44,2 / 25,2 / 26,1 / 13,7 / 37,2 | aynı | 44 / 25 / 24 / 13 / 37 (±5) |
| Canlı marj, 1 → 5. kat (medyan) | %36,1 / 25,9 / 30,7 / 32,8 / 60,8 | %36,1 / 28,6 / 35,6 / 37,7 / 63,9 | – |
| Akıllı botta yeniden yapılandırma | 0/40 | 0/40 | 0/40 |
| 120. ayda moral (medyan) | 75,5 | 80,2 | 60–85 |
| 5. katta 12 saatlik tek `TICK` (medyan, rapor paralel) | 84 ms | 67,6 ms | < 100 ms |
| Hiç karar vermeyen oyuncu, 60 ay | batmıyor | batmıyor | batmıyor |

**Geri dönüş (ay).** Tahmin `spendingStatus.payback` (medyan), çatal: aynı tohumda kalem alınıp alınmadan 30 ay oynatılır, kasa farkı fiyatı geçince. "–" çatalda dönmedi demek.

| Kalem | Kat | Tahmin | Çatal | Pencere |
|---|---|---:|---:|---|
| Yemek kartı | 3 / 4 | 6 / 6 | 9 / 8 | 3–6 |
| Özel sağlık sigortası | 3 / 4 | 5 / 5,5 | 8 / 6 | 3–6 |
| Servis | 3 / 4 | 6 / 6 | 9 / 7 | 3–6 |
| SGK sertifikası | 3 / 4 | 11 / 11 | 13 / 9 | 6–12 |
| Bordro uzmanlığı | 3 / 4 | 12 / 12 | 16 / 16 | 6–12 |
| KVKK sertifikası | 3 / 4 | 12 / 12 | 14 / 9 | 6–12 |
| Pazarlama 1 / 1 / 2 / 3. adım | 2 / 3 / 3 / 4 | 9 / 9 / 10 / 11,5 | – | 6–12 |
| Basın bülteni | 2 / 3 | 15,5 / 16 | – | 12–24 |
| Sosyal sorumluluk | 2 / 3 | 22,5 / 22,5 | 12 / 14 | 12–24 |
| Sektör ödülü | 3 / 4 | 15 / 17,5 | 23 / – | 12–24 |
| KVKK uyum denetimi | 4 / 5 | 15,6 / 13,4 | 18 / 13 | 12–24 |
| ISO 27001 | 5 | 18,8 | 15 | 12–24 |

Ölçümler mobil-v1 (U1 dahil) ile birleşmiş ağaçta, vergi tahmini eklendikten sonra alındı. Bütün hedefler tutuyor. Harcamalar 3. ve 4. kat varışını 4–5 ay geciktirdi (para önce harcamaya gidiyor), 5. kat 3 ay geç. Moral yan haklarla 5 puan yükseldi, hâlâ bandın içinde.

### E4 sonuçları · Kredi, borç ve bina (8 Aralık 2026)

Kurallar ve sabitler `docs/dev/EKONOMI_KURALLARI.md` ("Kredi ve bina (E4)") içinde; tek kaynak `src/portfolio/creditRules.ts`, ekran seçicisi `creditStatus` (`src/portfolio/credit.ts`). Tasarım `MOBIL_GECIS.md` 4.15 ve 4.8. Ekran yok; ekranlar sonraki işte.

**Kararlar ve sapmalar**

- **Yatırım kredisi yalnızca bina için** (4.–5. kat, 60 ay). Başka yatırım konusu yok.
- **KOSGEB 2.–3. kat**, olay kartı değil başvuru eylemi; onay tohumlu zar, şans itibar (%10–90). Red de bir yıl bekletir.
- **Bant faiz farkları yıllık puan** (+12 / +6 / 0 / −3 / −6); Köksal Bey −6 puan. Temiz ay notu yalnızca 1499'a kadar yükseltir; üst bantlar ödenen taksitle gelir.
- **Faiz kararı olay kartı açmaz**: Ocak'ta `rateNews` metni seçicide ve dönüş özetinde. Zaman modal açmaz kuralı korunur.
- **Taşınma şartında bina defter değeriyle** (alış − %4) ve krediler düşülerek sayılır. Piyasa değeriyle saymak alıcı botu 5. kata 12–19 ay erken götürdü (yalnızca enflasyon artışıyla).
- **Bina 4 → 5 taşınmada kendiliğinden satılır**; 5. katta yeniden alınabilir.
- **Bakım binde 2, yatırım farkı 8 puan** (ilk taslak binde 1 ve 6 puan alıcıyı fazla öne geçirdi).
- **Akıllı bot** KOSGEB'i alabildiği her yıl alır, KOBİ'yi yalnızca kapanış tahmini eksiye düşerse alır (ölçümde hiç gerekmedi), fazla kasayla krediyi kapatır. Bina almaz; bina alan ayrı bot `withBuilding`. Dikkatsiz botlar kredi kullanmaz (KMH talimatı varsayılan açık).

**Ölçüm kapısı (40 tohum, 260 ay; mobil-v1 ile birleşmiş ağaç)**

| Ölçüm | E4 öncesi | E4 sonrası | Hedef |
|---|---|---|---|
| 2 / 3 / 4 / 5. kata varış (medyan ay) | 18 / 64 / 120 / 195 | 18 / 65 / 120 / 197 | 5. kat 188–282 |
| 5. kata varış p10 / p90 | 185 / 204 | 180 / 211 | – |
| 5. kata varan | 40/40 | 40/40 | ≥ 36 |
| Dolu ofis marjı, 1 → 5. kat | %44,2 / 25,2 / 26,1 / 13,7 / 37,2 | aynı | 44 / 25 / 24 / 13 / 37 (±5) |
| Canlı marj, 1 → 5. kat (medyan) | %36,1 / 28,6 / 35,6 / 37,7 / 63,9 | %36,1 / 29,2 / 35,6 / 37,6 / 63,7 | – |
| Akıllı botta yeniden yapılandırma | 0/40 | 0/40 | 0/40 |
| 120. ayda moral (medyan) | 80,2 | 80,4 | 60–85 |
| Hiç karar vermeyen oyuncu, 60 ay | yapılandırma yok | 0/40 | 0/40 |
| 5. katta 12 saatlik tek `TICK` (medyan) | 67,6 ms | 68,4 ms tek başına; tam paralel koşuda 183 ms | < 100 ms |

5. kat iki ay geç: KOSGEB bakiyesi taşınma şartındaki kasadan düşülüyor (borç para kat atlatmaz). 5. kat canlı marjı 0,2 puan düştü (akıllı bot bina almaz; KOSGEB faizsiz).

**Akıllı botun kredisi (20 tohum)**

| Ölçüm | Değer |
|---|---|
| Kredi notu, 24 / 60. ay | 20/20 Az riskli |
| Kredi notu, 120 / 200 / 260. ay | 19 Çok iyi, 1 İyi |
| Esnek hesapla kapanan ay | 0 / 5200 |
| Kaçan taksit | 0 |
| KOSGEB / KOBİ kredisi | oyun başına 4,5 / 0 |
| Faiz / ciro, her katta | %0 (yalnızca faizsiz KOSGEB) |

**Bina mı kira mı (20 tohum, aynı tohumda `withBuilding` ile `withDevs`)**

Bina 108–147. aylarda (4. kat) alındı. Tutarlar reel (ilk yıl fiyatı), medyan, alan − kiralayan.

| Alıştan sonra | 0 | 12 | 24 | 36 | 48 | 60 | 72 | 84 ay |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Kasa farkı (mn TL) | −34,9 | −63,5 | −71,4 | −54,7 | −39,5 | −26,5 | −60,1 | +122,1 |
| Şirket değeri farkı (mn TL) | +0,5 | +31,0 | +46,1 | +64,8 | +81,1 | +95,9 | +579,2 | +876,5 |

5. kata varış farkı p10 / medyan / p90: −10 / −9 / −5 ay (12 ay sınırı içinde). İlk iki yıl kasada geride (tutuyor). **5. yılda kasada önde değil**: kasa farkı 60. ayda hâlâ −26,5 mn TL, 72. ayda 5. kat binası alındığı için yeniden açılıyor, 84. ayda öne geçiyor. Şirket değerinde (bina değeri dahil) ilk yıldan önde. 72. ay sonrası farklar 5. kata taşınma zamanı farkını da taşıyor.

**Faiz tabanı (C3b, 8 Aralık 2026).** Hiçbir kredi politika faizi + 3 puanın altında değil (değişken + 1 puan); KOSGEB faizsiz kalır. Örnek (tohum 10065, 115. ay, politika %6): bina kredisi "Çok iyi" + Köksal Bey sabit %2 / değişken %0 iken %9 / %7 oldu. Akıllı botun kapısı değişmedi (2 / 3 / 4 / 5. kat 18 / 65 / 120 / 197, 40/40, yapılandırma 0/40, canlı marjlar aynı; bot yalnızca KOSGEB kullanıyor). Bina mı kira mı: 60. ayda kasa farkı −26,5 → −29,5 mn TL, şirket değeri farkı +95,9 → +92,4 mn TL, 5. kata varış farkı −9 ay (aynı). Hiç karar vermeyen oyuncu 0/40.

### E1 sonuçları · İnsanlar: kart, işe alım, kayıp, adlı kadro (8 Aralık 2026)

Kurallar ve sabitler `docs/dev/EKONOMI_KURALLARI.md` ("İnsanlar (E1)"), alanlar ve seçiciler `docs/dev/MIMARI.md` ("İnsanlar (E1)"). Tasarım `MOBIL_GECIS.md` 6.2–6.6. Ekran yok; ekranlar E2'de seçicilerin üstüne kurulur.

**Kararlar ve sapmalar**

- **Eğitim ve sertifika beceri puanı vermez** (tasarım "nitelik puanı verir" diyor). Kendi etkileri zaten kapasite ve hata payına işliyor; iki kez sayılınca 5. kat 12 ay erkene kaydı.
- **Gizli özellik %65 kusur.** Yarı yarıya iken kartlar 5. katı ~8 ay erkene çekiyordu; referans kontrolü (5 Kaşe) de böylece anlam kazanır.
- **Moral tavanları**: kartın moral artışı 80'in, sakin ay kazancı 85'in üstüne taşımaz (120. ay morali 60–85 bandında kalsın diye).
- **Köksal Bey vekil olarak yalnızca fırsat kartına** karar verir; diğer kartlar temkinli varsayılanda. Köksal Bey'in kapasite ve hata etkileri değişmedi.
- **Tekir Abi artık 100 Kaşe** (hesaba bir kez); akıllı bot onu Kaşe ile alır. Bu, botun kullandığı tek Kaşe hizmeti; TL ekonomisine etkisi yok (maaşı eskisi gibi TL).
- **Akıllı bot adayı kart değeriyle seçer** (`candidateValue`: kapasite, hata ve maaş birlikte) ve 3. kattan Nadir ve üstü havuz adayını önce alır. Adlı kadroyu (Nermin, Cem, Elif, Derya) almaz.

**Ölçüm kapısı (40 tohum, 260 ay; mobil-v1 ile birleşmiş ağaç)**

| Ölçüm | E1 öncesi (E4 sonrası) | E1 sonrası | Hedef |
|---|---|---|---|
| 2 / 3 / 4 / 5. kata varış (medyan ay) | 18 / 65 / 120 / 197 | 18 / 60 / 116 / 186 | 16 / 60 / 112 / 235 (±%20: 5. kat 188–282) |
| 5. kata varış p10 / p90 | 180 / 211 | 175 / 201 | – |
| 5. kata varan | 40/40 | 40/40 | ≥ 36 |
| Dolu ofis marjı, 1 → 5. kat | %44,2 / 25,2 / 26,1 / 13,7 / 37,2 | %44,2 / 25,5 / 25,5 / 12,8 / 36,6 | 44 / 25 / 24 / 13 / 37 (±5) |
| Canlı marj, 1 → 5. kat (medyan) | %36,1 / 29,2 / 35,6 / 37,6 / 63,7 | %36,1 / 31,0 / 35,8 / 39,1 / 64,5 | – |
| Akıllı botta yeniden yapılandırma | 0/40 | 0/40 | 0/40 |
| 120. ayda moral (medyan) | 80,4 | 80,2 | 60–85 |
| Hiç karar vermeyen oyuncu, 60 ay | 0/40 | 0/40 | 0/40 |
| 5. katta 12 saatlik tek `TICK` (medyan, tek başına) | 68,4 ms | 69,5–75,3 ms (iki tekrar); tam paralel koşuda 134 ms | < 100 ms |

**Kaçan hedef: 5. kat 186. ayda, pencerenin (188) 2 ay altında.** 3. ve 4. kat pencerede. Neden: kart sistemi doğru seçen oyuncuyu hızlandırıyor. Akıllı bot havuzdan kart değeri en yüksek adayı alıyor (yüksek Hız, olumsuz özelliksiz Sıradan); 240. ayda ekibin ~%97'si Sıradan olsa da seçilmiş Sıradanlar ortalamanın üstünde. Denenen: Hız etkisi puan başına %2 yerine %1 → 187. ay (tek başına yetmiyor, geri alındı). Kalan seçenekler: becerisi yüksek Sıradan adayın maaş beklentisini yükseltmek ya da botun seçimini kapasiteye geri çekmek; karar orkestratörde.

**İnsanlar (12 tohum, 600 ay, akıllı bot; her ay doğrulayıcıdan geçti)**

| Ölçüm | Değer |
|---|---|
| 600 ay geçerli kalan | 12/12 akıllı bot, 12/12 yalnızca `TICK` alan oyuncu (6 saatte bir dönüş) |
| 10 yılda emekli (p10 / medyan / p90) | 51,4 / 53,4 / 54,5 |
| 10 yılda istifa | 2,2 / 2,6 / 3,7 |
| 10 yılda rakibe giden | 0 / 0 / 0 (karşı teklif talimatı hepsini tutuyor) |
| 240. ayda tipik 5. kat ekibi | 239 kişi; ~234 Sıradan, 4 Nadir, 0–3 Epik, 0–1 Efsanevi; derece 3,4; beceri toplamı 42,2; yaş 44; moral 80; Tekir Abi 12/12 |

**Nadirlik dağılımı (40 tohum × 5 ay, itibar 60; Sıradan / Nadir / Epik / Efsanevi)**

| Kat | Aylık havuz | Ücretli yenileme | Yetenek avcısı Nadir+ | Yetenek avcısı Epik+ | Kariyer fuarı |
|---|---|---|---|---|---|
| 2 | 80,2 / 19,8 / 0 / 0 | 80,0 / 20,0 / 0 / 0 | 0 / 100 / 0 / 0 | – | 80,3 / 19,7 / 0 / 0 |
| 3 | 76,2 / 19,2 / 4,7 / 0 | 74,2 / 20,8 / 5,0 / 0 | 0 / 88,5 / 11,5 / 0 | 0 / 0 / 100 / 0 | 74,7 / 20,7 / 4,7 / 0 |
| 4 | 74,3 / 19,2 / 5,7 / 0,8 | 72,2 / 22,0 / 5,3 / 0,5 | 0 / 88,5 / 10,5 / 1,0 | 0 / 0 / 87,5 / 12,5 | 71,5 / 22,7 / 5,5 / 0,3 |
| 5 | 71,8 / 20,5 / 6,8 / 0,8 | 69,5 / 23,5 / 6,5 / 0,5 | 0 / 88,5 / 10,5 / 1,0 | 0 / 0 / 87,5 / 12,5 | 69,5 / 24,3 / 5,8 / 0,3 |

**Şans garantisi (40 tohum; ilk karta kadar ücretli yenileme, p10 / medyan / p90 / en çok; garanti 10 / 40 / 150)**

| Kat | Nadir | Epik | Efsanevi |
|---|---|---|---|
| 3 | 1 / 1 / 3 / 6 | 1 / 6 / 14 / 18 | katta yok |
| 4 | 1 / 1 / 2 / 6 | 1 / 4 / 14 / 18 | 9 / 35,5 / 150 / 150 |
| 5 | 1 / 1 / 2 / 3 | 1 / 3,5 / 14 / 18 | 8 / 26 / 146 / 150 |

Efsanevide tohumların ~%10'u garantiye kadar bekliyor: garanti çalışıyor, sayaç hiç aşılmıyor. Ölçüm `src/people.report.ts`.

### F1 sonuçları · Müşteri kazanımı: fırsat hunisi, pazarlık masası, ihale, fuar standı, satış ekibi (8 Aralık 2026)

Kurallar ve sabitler `docs/dev/EKONOMI_KURALLARI.md` ("Satış (F1)"), alanlar, eylemler ve seçiciler `docs/dev/MIMARI.md` ("Satış (F1)"). Ekran yok; ekranlar F2'de `src/sales/view.ts` seçicilerinin üstüne kurulur.

**Ölçüm kapısı (40 tohum, 260 ay; mobil-v1 ile birleşmiş ağaç)**

| Ölçüm | F1 öncesi | F1 sonrası | Hedef |
|---|---|---|---|
| 2 / 3 / 4 / 5. kata varış (medyan ay) | 18 / 60 / 116 / 186 | 18 / 60 / 117 / 187 | 5. kat 188–282 penceresi; varışlar erkene kaymaz |
| 5. kata varış p10 / p90 | 175 / 201 | 173 / 203 | – |
| 5. kata varan | 40/40 | 40/40 | ≥ 36 |
| Canlı marj, 1 → 5. kat (medyan) | %36,1 / 31,0 / 35,8 / 39,1 / 64,5 | %36,1 / 31,3 / 36,0 / 39,0 / 64,5 | – |
| Dolu ofis marjı, 1 → 5. kat | – | %44,2 / 25,5 / 25,5 / 12,8 / 36,6 | 44 / 25 / 24 / 13 / 37 (±5) |
| Akıllı botta yeniden yapılandırma | 0/40 | 0/40 | 0/40 |
| Hiç karar vermeyen (60 ay) | 0/40 | 0/40 | 0/40 |
| 600 ay geçerli (akıllı bot / yalnızca `TICK`) | 12/12, 12/12 | 12/12, 12/12 | 12/12 |

5. kat 187. ayda: pencerenin (188) hâlâ 1 ay altında, E1'den kalan açık (186) kapanmadı ama F1 onu erkene çekmedi.

**Yol payları ve ücret (12 tohum, 150 ay, `src/sales.report.ts`; liste = standart ücret + %5)**

| Oyuncu | Yeni müşteri ücreti / liste | Hızlı | Masa | İhale | Rakipten | Liste ve üstü | İhale kazanılan |
|---|---|---|---|---|---|---|---|
| Hiç oturmayan (`never`) | %95,24 | %99,4 | %0 | %0,6 | %0 | 0 | 9/24 |
| Bot (`bot`) | %95,54 | %35,4 | %59,8 | %0,7 | %4,1 | 409 | 11/23 |
| En iyi oyun (`oracle`) | %99,01 | %40,7 | %54,4 | %1,7 | %3,2 | 620 | 25/41 |

**Beceri tavanı**: en iyi oyun hiç oturmayana göre +%4,0 (hedef en çok %5–8); bot +%0,3, yani ortalama sonuç yerinde. Masadan kalkan müşteri yok (son söz kuralı). Fuar kartviziti 0: `managed` bot fuar almıyor (fuar `withLate` botunda).

**Kararlar ve sapmalar**

- **Son söz kuralı eklendi**: sabır biterken ikna 60+ ise fiyat %5 düşer ve anlaşılır. Yoksa dikkatli oyuncu bile sık sık müşteri kaybediyordu.
- **Sabır 4–6** (tasarım 3–5): 3 turla el ortalaması ikna çubuğunu dolduramıyordu.
- **İhale yalnızca kurumsal ve dev müşteride (1000+ bordro), 4. kattan.** "Büyük müşteri" eşiği 45 olunca 3. katta fırsatların üçte biri ihaleye dönüyordu. Ayrılan ekip modellenmedi; paket = teslim garantisi ve ek hizmetler, ücretten düşülür.
- **Rakip müşteri kartı yok**: Tekir Abi'nin dedikodusu var olan bir fırsatı rakip müşteriye çevirir, ek fırsat eklemez (ek fırsat 3. katı 58–59. aya çekiyordu).
- **Bot masaya 3. kattan oturur** (destede 6+ kart, ya da rakip müşteri). 1–2. katta dikkatli masa oyuncusu 3. katı öne çekiyor ve marjları oynatıyordu. Açgözlü bot denendi (%90–94, hızlıdan kötü), geri alındı.
- **Ocak zammı**: bot ve uzaktaki oyuncu eski `NEGOTIATE` yolunda; masa isteğe bağlı bir seçenek. Rakip teklifli yenileme masaya gelmez.
- **Fırsat aşamaları**: Toplantı = hazırlık dosyası alınmış fırsat. Ay ortası referans fırsatları gelecek aya taşınabilir. Elif ile geri çağırma yalnızca süresi dolan (masadan kalkmayan) fırsatta; ikinci şans yalnızca kartlar bitmeden kalkılmışsa. "Yeni fırsat ara" ayda bir. Fuar standı yalnızca o ay fuar alındıysa.
- **Ana paket**: masa yarısı ve Kaşe hizmet alıcıları (satış ve insanlar) ana pakette değil; içe aktarılınca kendilerini indirgeyiciye bağlar. Ana paket 439,9 → 449,8 kB (bütçe 450).
- **Uzakta `TICK`**: 5. katta 12 saat: tam ölçümde medyan 143 ms (yük altında), tek başına 75 ms.

### H1 sonuçları · Son denge turu ve uzakta `TICK` hızı (8 Aralık 2026)

Kurallar ve değişen sabitler `docs/dev/EKONOMI_KURALLARI.md` içinde. Ölçümler 40 tohum, 260 ay (aksi yazılmadıkça), akıllı bot `withDevs`. Makine paylaşımlıydı (yük ortalaması 4–13); süreler medyandır.

**Ölçüm kapısı**

| Ölçüt | H1 öncesi | H1 sonu | Hedef |
|---|---|---|---|
| 2 / 3 / 4 / 5. kata varış (medyan ay) | 18 / 60 / 117 / 187 | 18 / 58 / 113 / 204 (5. kat p10/p90 191 / 215) | 16 / 60 / 112 / 235 (±%20) |
| 5. kata varan | 40/40 | 40/40 | ≥ 36 |
| Dolu ofis marjı, 1 → 5. kat | %44,2 / 25,5 / 25,5 / 12,8 / 36,6 | aynı | 44 / 25 / 24 / 13 / 37 (±5) |
| Akıllı botta yeniden yapılandırma | 0/40 | 0/40 | 0 |
| 120. ayda moral (medyan) | 79,9 | 80,1 | 60–85 |
| Hiç karar vermeyen, 60 ay | 0/40 yapılandırma | 0/40 | batmaz |
| 600 ay geçerlilik (akıllı bot, yalnızca `TICK`) | 12/12, 12/12 | 12/12, 12/12 | hepsi |

**Uzakta `TICK` (A bölümü).** Sonucu değiştirmeyen önbellekler: kişi başı kapasitenin moral dışı kısmı ve bozuk dizüstü (`kept.ts`, kişi kimliği + girdi listesi), `capacityOf` mesai ayrı anahtar, `weekPlan` portföy başına, teşvik olguları ekip başına ve kişi başına, kişi başı destekler olgu + anahtar başına, `manualAssignments` erken çıkış, `pairPeople` küme. 5. katta 12 saatlik tek `TICK`, aynı nesnede 5 tekrar: tek başına ~70 ms → 44–45,5 ms (yük 4–8), denge değişikliklerinden sonra 47–52 ms (yük 13). Sonuç özeti (`TICK_HASH`) hızlandırma boyunca değişmedi; ekonomi değişince güncellendi. Tam `npm run balance` içinde, yedi rapor paralel koşarken ve makine yükü 13 iken medyan 152 ms (sınır 100): bu yük altında sınır tutmuyor.

**Maddeler**

| # | Konu | Önce | Sonra | Durum |
|---|---|---|---|---|
| 1 | 5. kata varış | 187 | 204 | Düzeldi (kaldıraç: 5. kat kasa şartı 350 → 500 mn TL; tercih edilen maaş kaldıracı ölçüldü, etkisiz: 187 → 186) |
| 2 | 5. kat canlı işletme marjı | %64,5 | %63,6 (mevduat faizi ayrıca %9,3) | Değişmedi, açıklandı |
| 3 | Nadir kartın kâra etkisi (ekip tümüyle o nadirlikte, Sıradan'a göre, 3 / 4 / 5. kat) | Nadir −2,8 / −1,7 / +0,7; Epik −5,9 / −2,1 / +4,1; Efsanevi – / −0,6 / +14,5 | Nadir +2,5 / +3,1 / +2,5; Epik +1,8 / +4,1 / +6,9; Efsanevi – / +0,8 / +15,4 | Düzeldi |
| 4 | Rakibe giden (10 yılda, medyan) | 0,0 | 3,2 (p10/p90 2,4 / 4,2); her teklife "a" diyen 0 | Düzeldi |
| 5 | Kredi notu yalnızca KOSGEB ile | 120. ayda 19/20 "Çok iyi" | 19/20 "İyi", 1 "Az riskli", 0 "Çok iyi" | Düzeldi; KOBİ: rapor |
| 6 | Bina mı kira mı, 5. yılda kasa farkı | −28,6 mn TL | −24,0 mn TL (değer +99,4 mn, 5. kata 10 ay erken) | İyileşti, hedef tutmadı |
| 7 | Geri dönüş: yan hak tahmini / çatal; bordro sertifikası | 5–6 / 7–11 ay; 11,4–12 / 12–19 ay | 3–4 / 6–10 ay; 9 / 9–12 ay | İyileşti |
| 8 | Lig: akıllı botun 4. yıldan sonra birinci olduğu yıllar | %88 (p10 %76) | %47 (p10/p90 %23 / %72); hiç karar vermeyen %98 4–6. sırada | Düzeldi |
| 9 | Genç istihdamı 2. katta | kapanışların %0'ı | %25 | Düzeldi |
| 10 | Satış beceri tavanı | +%4,0 | +%4,0 | Rapor (değiştirilmedi) |

**Değişen sabitler**

| Sabit | Eski | Yeni |
|---|---|---|
| `OFFICES[5].terms.cash` | 35.000.000.000 kuruş (350 mn TL) | 50.000.000.000 (500 mn TL); H1b'de 58.000.000.000 (580 mn TL) |
| `RARITIES.*.wagePercent` (Nadir / Epik / Efsanevi) | 10 / 25 / 50 | 5 / 18 / 47 |
| `TRANSFER_CHANCE` / `TRANSFER_COOLDOWN` | 4 / 18 | 25 / 12 |
| `counter` talimatı | her teklife karşı zam | Nadir ve üstüne karşı zam, Sıradan gider |
| `SCORE.paid` | 6 | 2 |
| `UPKEEP_PERMILLE` / `DOWN_PAYMENT_PERCENT` | 2 / 30 | 1,5 / 20 |
| `BENEFIT_RAMP_MONTHS` | 6 | 4 |
| `CERTIFICATES.payroll.price` | 6.000.000 (60.000 TL) | 4.500.000 (45.000 TL) |
| `RIVAL_MOVE_CASH_SHARE` (önce satır içi 0,55) | 0,55 | 0,32 |
| `YOUTH.min` | 3 | 1 |

`SAVE_VERSION` değişmedi (10): kayıt şekli değişmedi.

**Kararlar ve açıklamalar**
- **5. kat varışı (1).** 4. kattan sonra bağlayan tek şart kasa (20 tohum: iş yükü ve itibar 102–147. ayda, kasa 171–215. ayda tutuyor). Aday ücretini aynı nadirlikte beceri toplamıyla artırmak (puan başı +%2) ölçüldü ve geri alındı: 4–5. kat ekibi ajans işe alımı, kart seçimi değil; varış 187 → 186. Kasa şartı 430 mn TL ile 204'e çıktı; yan hak, sertifika ve teşvik ayarlarından sonra 191'e indi, 500 mn TL ile yine 204.
- **5. kat marjı (2), değişmedi.** Tanı: önceki not "mevduat faizi işletme sonucuna giriyor" diyordu; ölçüm bunu doğrulamıyor, faiz bu marjın dışında (raporda artık ayrı satır: 5. katta gelirin %9,3'ü). Asıl neden kişi başı kapasite: 230. ayda kişi başı 1.036 sb, referans dolu ofiste ~352 sb. Kıdem (derece 3,4), ekipman (+%10), düz sb (yan hak 35 + sertifika 13), modüller (×1,25) ve moral birlikte gelir/maliyet oranını referansın ~1,76 katına çıkarıyor. %35–45 için bu oran ~1,15 olmalı: ya dolu ofis kapısı (%37 ±5) bozulur ya da oyuncunun yükseltmelerinin çoğu değersizleşir. Modül kapasitesi 0'a indirilerek denendi: %56,6, yetmiyor ve modüllerin anlamını siliyor; geri alındı. Kural gereği kapı kazandı; hedeften vazgeçildi.
- **Kartlar (3).** Yeni ölçüm: akıllı botun 3 / 4 / 5. kattaki ekibi, bütün kartlar tek nadirlikte yeniden çekilerek (aynı çekimler, ücret beklentisi dahil). Önce ücretli Nadir ve Epik kart 3–4. katta bedava Sıradan'dan az kazandırıyordu. Şimdi her nadirlik Sıradan'a eşit ya da üstünde; tamamı Efsanevi 5. kat ekibi +%15,4 ile tavanın hemen üstünde. 4. katta tek tük tohumda kâr sıfıra yakın olduğu için p10 oranları anlamsız büyük çıkıyor; medyan geçerli.
- **Rakip transferi (4).** Ölçüm hatası bulundu: ayın ayrılanları kapanışta siliniyor, rapor onları kapanıştan sonra okuyordu; hafta içinde giden kişi hiç sayılmıyordu. `playMonth` artık haftalık bir gözlemci alıyor.
- **KOBİ (5), önerildi, zorlanmadı.** Akıllı bot 5.200 kapanışın hiçbirinde eksiye düşmedi ve hiç taksit kaçırmadı; işe alım ve taşınmayı kasa ile KOSGEB karşılıyor. KOBİ faizi her zaman politika + en az 3 puan, mevduat politika faizini kazanıyor; borç kat şartında kasadan düşülüyor (`netCredit`). Bu yüzden botun hiçbir sık durumunda KOBİ akılcı değil. Öneri: KOBİ'yi "taşınma ayında maaş açığı" ya da "dolu ofiste ek ekip dalgası" gibi kasanın geçici yetmediği bir anda gösteren bir senaryo ya da 2. katta düşük kasayla başlayan bir zorluk; kural değiştirilmedi.
- **Bina (6).** İki izinli kaldıraç da uygulandı; 5. yılda kasa farkı −28,6 → −24,0 mn TL. Alıcı 5. kata 10 ay erken varıyor ve oradaki taşınma ile ikinci bina alımı kirada kazanılanı harcıyor; kasada "5. yılda önde" hedefi tutmadı, şirket değerinde ilk yıldan önde. Yatırım farkı ve `RATE_FLOOR_MARGIN` kuralı gereği değişmedi.
- **Geri dönüş (7).** 3 aylık yan hak birikimi de denendi: sağlık sigortası tahmini 2 aya düşüp pencerenin altına indi; 4 ay seçildi. Çatal ölçümü dağınık (aynı ayarla 3. katta SGK sertifikası 12 ile 26 ay arasında oynadı), yalnızca karşılaştırma içindir.
- **Lig (8).** Hiçbir rakip 5. kata çıkamıyordu (taşınma için oyuncunun kasa şartının %55'i gerekiyordu, 5. kat şartı da yükseldi). Pay %30'da %32, %35'te %50 kazanma verdi; %32 seçildi. İlk üç yıl rakipler küçük başladığı için neredeyse herkes birinci; değiştirilmedi.
- **Teşvikler (9).** Yeni rapor her teşvik satırının hangi katta kapanışların ne kadarında ödendiğini sayıyor. Genç istihdamı dışında açıldığı katta hiç ödenmeyen satır yok: indirim ~%99, kadın %56–100, asgari ücret ve engelli (3. kattan) %89–100, İŞKUR %11–19, ilave istihdam %25–69.
- **Satış beceri tavanı (10).** En iyi oyun %99,05, masaya hiç oturmayan %95,25: +%4,0 (hedef %5–8). Yalnızca rapor; satış kuralları F2'nin alanında.

**Riskler ve doğrulanmayanlar**
- `away.report.ts` 100 ms sınırı tam denge koşusunda, yedi rapor paralel ve makine yükü yüksekken tutmuyor (152 ms); tek başına 52 ms.
- `balance.test.ts` "investing play" testi yük altında bir kez 5 sn zaman aşımına uğradı, tekrar koşuda geçti.
- 5. kat canlı marjı hedefin çok üstünde kalıyor (madde 2).
- Kart ücret beklentisinin düşmesi Kaşe ile oluşturulan Nadir/Epik kartları da ucuzlattı; Kaşe hiçbir zaman TL vermiyor, ama ücretli kart artık ücretsizden biraz kârlı.

### E3 (kadro) sonuçları · Adlı kadronun kalanı (8 Aralık 2026)

Tasarım `MOBIL_GECIS.md` 6.1–6.3. Kurallar `src/portfolio/castRules.ts` ve `staff.ts`; Kaşe hizmetleri `src/game/castActions.ts` (ana pakette değil, `castCore.ts` ile bağlanır), satış `src/account/paidPeople.ts` (`BUY_PEOPLE`), fiyatlar `src/account/prices.ts`. `SAVE_VERSION` 10 → 11.

**Karakterler**
| Karakter | Önce | Şimdi |
|---|---|---|
| Köksal Bey | kapasite +40 sb, hata −1 (holdingte −2), faiz −6 puan | bütün ekipte kapasite +%5, hata −2, holding ve kurumsal (1.000+ bordro) müşteri başı hata riski ayrıca −6, faiz −6 puan (değişmedi: tasarımın aylık −0,5 puanı yıllık ~6 puan). Tasarımda olmayan holding hatası ayrımı kalktı. |
| Nermin Hanım | vergi %20 | aynı; 2 puanlık prim indirimi tutmayacaksa 3. haftada Gelişmeler'de bir kez ve kartında her zaman nedenini söyler (kendi bordromuz, prim, SGK borcu, kayıt dışı yasak) |
| Cem | kesinti kaybı yarıya, tamir yok | ek olarak ikinci el bilgisayar arıza ihtimali %4 → %1 |
| Elif | fırsatlar 6 hafta, ziyaret +1 itibar | aynı (hatırlatma Kaşe hizmeti satış hunisinde, F1) |
| Derya Hanım | risk listesi, havuz +1 | ek olarak 5. katta boş her departmana en iyi liderli Kıdemli ve üstü önerisi ("Uygula" `SET_DEPARTMENT` gönderir); işten çıkarılınca bu ayın fuarı biter |

**Kaşe hizmetleri**
| Kimlik | Fiyat | Durum | Kural |
|---|---|---|---|
| `cem-night` | 15 | satılıyor | ayda bir; o ay kapasite +%3 (`NIGHT_CARE`) |
| `koksal-advisor` | 200 | satılıyor | 3. kattan, Köksal Bey gelene kadar; 3 oyun ayı kapasite +%2, hata −1, holding/kurumsal hata riski ayrıca −3 (`ADVISOR`, Köksal Bey'in yarısı aşağı yuvarlandı); maaş yok; Köksal Bey gelince biter |
| `tekir-brew` | 120 | satılıyor, bir kez | çay planlarının moral etkisi +1 (`BREW`) |
| `tekir-cat` | 150 | satılıyor, bir kez | yalnızca süs; ofiste dolaşır, dokununca miyavlar; 100 kez sevmek "Tekir'in dostu" |
| `elif-reminder` | 10 | satılıyor (F1) | satış hunisinde |
| `koksal-table` | 40 | satılıyor (F1) | pazarlık masasında |
| `nermin-yearend` | 20 | **kapalı** | Kaşe ile vergi indirimi doğrudan para olurdu |
| `koksal-audit` | 25 | **kapalı** | hata telafisini ve gecikme cezasını silmek doğrudan para olurdu |

Bot ve ölçüm kapısı bu hizmetlerin hiçbirini kullanmaz. Köksal Bey kuralı herkes için geçerli olduğundan kapıyı oynatır:

**Ölçüm kapısı (40 tohum)**
| Ölçüt | Önce (H1) | Sonra | Hedef |
|---|---|---|---|
| 2 / 3 / 4 / 5. kata varış (medyan ay) | 18 / 58 / 113 / 204 | 18 / 58 / 113 / 191 (5. kat p10/p90 180 / 200) | 16 / 60 / 112 / 235 (±%20; 5. kat 188–282) |
| 5. kata varan | 40/40 | 40/40 | en az 36/40 |
| Dolu ofis marjı, 1 → 5. kat | %44,2 / 25,5 / 25,5 / 12,8 / 36,6 | %44,2 / 25,5 / 25,5 / 16,7 / 39,5 | 44 / 25 / 24 / 13 / 37 (±5) |
| 5. kat canlı işletme marjı | %63,6 | %67,4 | — |
| Yeniden yapılandırma / hiç karar vermeyen | 0/40, 0/40 | 0/40, 0/40 | 0/40 |
| 120. ayda ekip morali | — | 79,8 | 60–85 |
| 600 ay geçerlilik | 12/12, 12/12 | 12/12, 12/12 | hepsi |
| 5. katta 12 saatlik `TICK` (tek başına) | 47–52 ms | 41,7 ms | — |

`TICK_HASH` `2d132715666d0c1b` → `401c2254f56bb69d`: Köksal Bey'in kapasite kuralı değişti; saatlik, tek ve soğuk önbellekli yakalama yine aynı sonucu veriyor.

**Kararlar ve açıklamalar**
- Köksal Bey'in +%5'i dolu 4. kat ofiste eski +40 sb'den büyük: marj 12,8 → 16,7 (hedef 13 ±5, içinde), 5. kata varış 204 → 191 (pencere içinde, alt sınıra 3 ay). Sabit ayarlanmadı; tasarımın sayısı tutuldu.
- `KOKSAL_DISCOUNT` (600 baz puan) tasarımla uyumlu, değişmedi. Satıştaki "Köksal Bey'i masaya yeniden çağır" (40) tasarımdaki "Köksal Bey'i masaya çağır" ile aynı; değişmedi.
- Danışman Köksal Bey: tasarım tek cümle ("3 ay haftada iki gün danışman"); haftada iki gün olduğu için etkiler yarıya, aşağı yuvarlandı. 4. kattan sonra satılmaz.
- Cem gece bakımı tasarımda "1 ay +%3 kapasite"; oyun ayı başına bir kez ve yalnızca o ay.

**Yapılmayanlar (bölüm 6'dan)**
- Cem: dört yıllık aşınma (yaklaşık 50 çağrı yeri; ekipman yaşı ayrı iş), program geçiş kaybı (oyunda geçiş kaybı yok), fidye yazılımı, sunucu ve vergi denetimi kartları (bu kartlar oyunda yok).
- Derya Hanım: işten çıkarma moral kaybını yarıya indirme (oyunda işten çıkarma moral kaybı yok), "kalma görüşmesi".
- Köksal Bey: Ocak zam tavanı +5 (satış/H3b alanı), bütün kartlarda vekâlet (E1 kararı geçerli).
- Çay turu ve banka avansı reklamları, KVKK belgesi (1.1), demleme köşesinin süs çizimi, Nermin Hanım bildirimi (var olan bildirim türlerine uymuyor; yalnızca Gelişmeler), Patron paketi.
- Dönüş özetinde Tekir dedikodusu ve Elif telefon notları.

**Riskler ve doğrulanmayanlar**
- Ana paket 452,9 → 456,0 kB (+3,1 kB; hedef < 3 kB, sınır 460): Nermin Hanım uyarısı Gelişmeler'de olduğu için ana pakette; hizmet kuralları ve kedi tembel parçada.
- `CAST_LOADING` H3b'de kalktı: hizmetler indirgeyiciye durağan bağlı (`src/salesWiring.test.ts`).
- Kedinin dolaşma animasyonu ekran görüntülerinde (azaltılmış hareket) duruyor; canlı hareket elle denenmedi.

### H1b sonuçları · E3 sonrası 5. kat varışı (8 Aralık 2026)

E3 Köksal Bey'in tasarım etkisini getirdi (bütün ekibe +%5 kapasite, hata −2); 5. kata varış 204'ten 191'e indi (pencerenin alt sınırı 188). Tek kaldıraç: 5. kat taşınma şartındaki kasa 500 → **580 mn TL** (`OFFICES[5].terms.cash`). Yalnızca 4 → 5. kat geçişini etkiler; 1–4. katlar ve dolu ofis marjları değişmedi. 560 mn ile 203, 580 mn ile 207.

| Ölçüt | E3 sonrası | H1b sonu | Hedef |
|---|---|---|---|
| 2 / 3 / 4 / 5. kata varış (medyan ay) | 18 / 58 / 113 / 191 | 18 / 58 / 113 / 207 (5. katta p10/p90 192 / 215) | 5. kat ~200–215; 1–4. kat ±2 ay |
| 5. kata varan · yeniden yapılandırma | 40/40 · 0/40 | 40/40 · 0/40 | ≥ 36 · 0 |
| Dolu ofis marjı, 1 → 5. kat | %44,2 / 25,5 / 25,5 / 16,7 / 39,5 | aynı | 44 / 25 / 24 / 13 / 37 (±5) |
| 5. kat canlı işletme marjı | %67,4 | %66,4 | – (kovalanmadı) |
| 120. ayda moral | – | 79,8 | 60–85 |

- `TICK_HASH` 401c2254f56bb69d → 8debf176f5dba381 (iki günlük yakalama başka bir oyunu oynuyor).
- `away.report.ts` TICK sınırı artık 15 tekrarın medyanını alıyor (5 yerine; plandaki "tekrar sayısı artırılacak" kararı). Tam koşuda medyan 98,4 ms (sınır 100, yük ~6), tek başına 49 ms: tam koşuda sınır hâlâ kıl payı.
- Tutulmayan: lig. E3 sonrası akıllı bot 4. yıldan sonra yılların %65'inde birinci (H1 sonunda %47, hedef %30–50). Tek kaldıraç kuralı gereği dokunulmadı; `RIVAL_MOVE_CASH_SHARE` (0,32) ile ayarlanabilir.
