/** The client catalog, client terms (fees, workload, loyalty) and monthly offers. */
import { SIZE_BANDS, clientFee as economyFee, sizeOf, workloadSb } from '../economy'
import { INDEX_BASE } from '../inflation'
import { LOYALTY_LEAVE, LOYALTY_START, RAISE_ASKS, type OfficeLevel, type PortfolioClient } from './model'
import { mulberry32 } from './random'
import { REPUTATION_MAX, minReputationFor, offerCountFor, offerLimitFor, type PerkId } from '../shop'

export interface CatalogClient {
  id: string
  name: string
  sector: string
  payrolls: number // starting headcount
  complexity: number // tenths: 10 = 1.0
  deadline: number // pay-day week (2..4): payrolls must be delivered by the end of it
  growthMax?: number // ceiling for long-running story expansions
  minLevel?: OfficeLevel // only offered to offices of this level or bigger (default 1)
}

const CLIENTS: readonly CatalogClient[] = [
  { id: 'mavi-firin', name: 'Mavi Fırın', sector: 'Fırın', payrolls: 12, complexity: 10, deadline: 3 },
  { id: 'cicek-atolyesi', name: 'Çiçek Atölyesi', sector: 'Çiçekçi', payrolls: 4, complexity: 12, deadline: 2 },
  { id: 'yildiz-kuafor', name: 'Yıldız Kuaför', sector: 'Kuaför', payrolls: 4, complexity: 13, deadline: 4 },
  { id: 'ege-kirtasiye', name: 'Ege Kırtasiye', sector: 'Kırtasiye', payrolls: 7, complexity: 10, deadline: 2 },
  { id: 'yesil-oto', name: 'Yeşil Oto Yıkama', sector: 'Oto yıkama', payrolls: 5, complexity: 10, deadline: 2 },
  { id: 'mert-nalbur', name: 'Mert Nalbur', sector: 'Nalbur', payrolls: 9, complexity: 10, deadline: 4 },
  { id: 'deniz-kafe', name: 'Deniz Kafe', sector: 'Kafe', payrolls: 18, complexity: 10, deadline: 3 },
  { id: 'sahil-pansiyon', name: 'Sahil Pansiyon', sector: 'Pansiyon', payrolls: 8, complexity: 11, deadline: 3 },
  { id: 'anka-nakliyat', name: 'Anka Nakliyat', sector: 'Nakliyat', payrolls: 130, complexity: 12, deadline: 4 },
  { id: 'lale-eczanesi', name: 'Lale Eczanesi', sector: 'Eczane', payrolls: 8, complexity: 12, deadline: 4 },
  { id: 'mor-dershane', name: 'Mor Dershane', sector: 'Dershane', payrolls: 100, complexity: 11, deadline: 3 },
  { id: 'kuzey-market', name: 'Kuzey Market', sector: 'Market', payrolls: 45, complexity: 10, deadline: 4 },
  { id: 'atlas-tekstil', name: 'Atlas Tekstil', sector: 'Tekstil atölyesi', payrolls: 175, complexity: 12, deadline: 3 },
  { id: 'yildirim-lojistik', name: 'Yıldırım Lojistik', sector: 'Lojistik', payrolls: 620, complexity: 12, deadline: 4 },
  { id: 'bogaz-otel', name: 'Boğaz Otel', sector: 'Otel', payrolls: 170, complexity: 11, deadline: 3 },
  { id: 'demir-celik', name: 'Demir Çelik Sanayi', sector: 'Fabrika', payrolls: 700, complexity: 10, deadline: 4 },
  { id: 'anadolu-holding', name: 'Anadolu Birlik Holding', sector: 'Holding', payrolls: 2_440, complexity: 11, deadline: 3 },
  { id: 'marmara-hastane', name: 'Marmara Hastanesi', sector: 'Hastane', payrolls: 710, complexity: 10, deadline: 4 },
  // Floor 2 and floor 3 firms added so the band of each floor can fill a full office there.
  { id: 'yesil-vadi-sut', name: 'Yeşil Vadi Süt', sector: 'Süt ürünleri', payrolls: 150, complexity: 11, deadline: 3 },
  { id: 'kule-oto', name: 'Kule Oto Servis', sector: 'Otomotiv', payrolls: 140, complexity: 12, deadline: 4 },
  { id: 'liman-kebap', name: 'Liman Kebap Salonu', sector: 'Kebap', payrolls: 125, complexity: 11, deadline: 2 },
  { id: 'altin-baklava', name: 'Altın Baklava', sector: 'Baklava', payrolls: 130, complexity: 11, deadline: 3 },
  { id: 'pusula-yayinevi', name: 'Pusula Yayınevi', sector: 'Yayıncılık', payrolls: 110, complexity: 12, deadline: 4 },
  { id: 'sema-tavuk', name: 'Sema Tavuk', sector: 'Tavuk', payrolls: 160, complexity: 10, deadline: 2 },
  { id: 'cinar-mobilya', name: 'Çınar Mobilya', sector: 'Mobilya', payrolls: 145, complexity: 11, deadline: 3 },
  { id: 'ege-tekstil', name: 'Ege Tekstil Fabrikası', sector: 'Fabrika', payrolls: 640, complexity: 11, deadline: 4 },
  { id: 'kardelen-hastanesi', name: 'Kardelen Hastanesi', sector: 'Hastane', payrolls: 660, complexity: 12, deadline: 4 },
  { id: 'mavi-kanat', name: 'Mavi Kanat Havayolları', sector: 'Havayolu', payrolls: 600, complexity: 13, deadline: 3 },
  { id: 'tuna-otelleri', name: 'Tuna Otelleri', sector: 'Otel', payrolls: 620, complexity: 12, deadline: 3 },
  { id: 'kervan-lojistik', name: 'Kervan Lojistik', sector: 'Lojistik', payrolls: 680, complexity: 12, deadline: 4 },
  { id: 'bereket-gida', name: 'Bereket Gıda', sector: 'Gıda', payrolls: 650, complexity: 11, deadline: 2 },
  { id: 'derman-ilac', name: 'Derman İlaç Deposu', sector: 'İlaç', payrolls: 560, complexity: 13, deadline: 3 },
  { id: 'cagri-telekom', name: 'Çağrı Telekom', sector: 'Telekom', payrolls: 700, complexity: 11, deadline: 4 },
  { id: 'citir-burger', name: 'Çıtır Burger', sector: 'Fast food', payrolls: 690, complexity: 11, deadline: 2 },
  { id: 'dalga-eticaret', name: 'Dalga E-ticaret', sector: 'E-ticaret', payrolls: 600, complexity: 12, deadline: 3 },
  // Parody names of real firms: small local chains first, then bigger Turkish companies, then foreign giants for the headquarters.
  { id: 'simit-sarnici', name: 'Simit Sarnıcı', sector: 'Simitçi', payrolls: 5, complexity: 10, deadline: 2 },
  { id: 'kahve-dunyam', name: 'Kahve Dünyam', sector: 'Kahve', payrolls: 6, complexity: 11, deadline: 3 },
  { id: 'ahmet-efendi-kahveci', name: 'Ahmet Efendi Kahveci', sector: 'Kahveci', payrolls: 3, complexity: 10, deadline: 4, growthMax: 25 },
  { id: 'modo-dondurma', name: 'Modo Dondurma', sector: 'Dondurma', payrolls: 7, complexity: 11, deadline: 3 },
  { id: 'kofteci-yasuf', name: 'Köfteci Yasuf', sector: 'Köfteci', payrolls: 8, complexity: 10, deadline: 2 },
  { id: 'cigkofteci-veli-usta', name: 'Çiğköfteci Veli Usta', sector: 'Çiğ köfte', payrolls: 5, complexity: 10, deadline: 3 },
  { id: 'tavuk-alemi', name: 'Tavuk Alemi', sector: 'Tavuk', payrolls: 9, complexity: 11, deadline: 4 },
  { id: 'hamdi-lokantasi', name: 'Usta Hamit Lokantası', sector: 'Lokanta', payrolls: 12, complexity: 11, deadline: 3 },
  { id: 'karakoy-gulluoglan', name: 'Karaköy Gülbaklava', sector: 'Baklava', payrolls: 10, complexity: 12, deadline: 2 },
  { id: 'devleti-kebap', name: 'Devleti Kebap', sector: 'Kebap', payrolls: 11, complexity: 11, deadline: 4 },
  { id: 'carsi-bakkal', name: 'Çarşı Bakkal', sector: 'Bakkal', payrolls: 3, complexity: 10, deadline: 3, growthMax: 20 },
  { id: 'cayci-cemal', name: 'Çaycı Cemal', sector: 'Çay ocağı', payrolls: 4, complexity: 10, deadline: 2 },
  { id: 'kustas', name: 'Kuştaş', sector: 'Nalbur', payrolls: 13, complexity: 10, deadline: 4 },
  { id: 'tekzan-kirtasiye', name: 'Tekzan Kırtasiye', sector: 'Kırtasiye', payrolls: 6, complexity: 10, deadline: 3 },
  { id: 'bom-market', name: 'BOM Market', sector: 'Market zinciri', payrolls: 2_800, complexity: 10, deadline: 4 },
  { id: 'b202', name: 'B202', sector: 'Market zinciri', payrolls: 580, complexity: 10, deadline: 3 },
  { id: 'sak-market', name: 'ŞAK Market', sector: 'Market zinciri', payrolls: 520, complexity: 10, deadline: 3 },
  { id: 'mikros', name: 'Yaprak Marketleri', sector: 'Market zinciri', payrolls: 3_500, complexity: 11, deadline: 4 },
  { id: 'lc-vaykiki', name: 'LC Vaykiki', sector: 'Giyim', payrolls: 4_000, complexity: 11, deadline: 3 },
  { id: 'katon', name: 'Katon', sector: 'Giyim', payrolls: 560, complexity: 12, deadline: 2 },
  { id: 'defakto', name: 'Defakto', sector: 'Giyim', payrolls: 3_200, complexity: 11, deadline: 4 },
  { id: 'yurtdisi-kargo', name: 'Yurtdışı Kargo', sector: 'Kargo', payrolls: 640, complexity: 12, deadline: 3 },
  { id: 'mnk-kargo', name: 'MNK Kargo', sector: 'Kargo', payrolls: 600, complexity: 12, deadline: 4 },
  { id: 'hizli-kargo', name: 'Hızlı Kargo', sector: 'Kargo', payrolls: 540, complexity: 11, deadline: 2 },
  { id: 'beyman', name: 'Beyman', sector: 'Perakende', payrolls: 670, complexity: 12, deadline: 3 },
  { id: 'vakik', name: 'Vakık', sector: 'Perakende', payrolls: 650, complexity: 12, deadline: 3 },
  { id: 'arcalik', name: 'Arçalık', sector: 'Beyaz eşya', payrolls: 18_000, complexity: 11, deadline: 4 },
  { id: 'vestal', name: 'Vestal', sector: 'Elektronik', payrolls: 16_000, complexity: 11, deadline: 3 },
  { id: 'ulkar', name: 'Ülkar', sector: 'Gıda', payrolls: 12_000, complexity: 10, deadline: 4 },
  { id: 'pinir-sut', name: 'Pınır Süt', sector: 'Gıda', payrolls: 4_500, complexity: 10, deadline: 3 },
  { id: 'sutus', name: 'Sütüş', sector: 'Süt ürünleri', payrolls: 2_440, complexity: 10, deadline: 4 },
  { id: 'eta-biskuvi', name: 'Eta', sector: 'Bisküvi', payrolls: 2_310, complexity: 10, deadline: 3 },
  { id: 'kos-holding', name: 'Koş Holding', sector: 'Holding', payrolls: 27_000, complexity: 12, deadline: 3 },
  { id: 'sabancal-holding', name: 'Sabancal Holding', sector: 'Holding', payrolls: 24_000, complexity: 12, deadline: 4 },
  { id: 'dogrus-holding', name: 'Doğruş Holding', sector: 'Holding', payrolls: 3_350, complexity: 12, deadline: 3 },
  { id: 'acibadam', name: 'Acıbadam Hastanesi', sector: 'Hastane', payrolls: 3_610, complexity: 11, deadline: 4 },
  { id: 'medipul', name: 'Medipul', sector: 'Hastane', payrolls: 3_220, complexity: 11, deadline: 3 },
  { id: 'pekasus', name: 'Pekasus Havayolları', sector: 'Havayolu', payrolls: 4_000, complexity: 12, deadline: 3 },
  { id: 'turk-hava-yoari', name: 'Türk Hava Yoları', sector: 'Havayolu', payrolls: 4_390, complexity: 13, deadline: 4 },
  { id: 'turkcel', name: 'Türkcel', sector: 'Telekom', payrolls: 3_480, complexity: 11, deadline: 3 },
  { id: 'turk-telesikom', name: 'Türk Telesikom', sector: 'Telekom', payrolls: 3_350, complexity: 11, deadline: 4 },
  { id: 'karabank', name: 'Karabank', sector: 'Banka', payrolls: 2_960, complexity: 12, deadline: 3 },
  { id: 'calisma-bankasi', name: 'Çalışma Bankası', sector: 'Banka', payrolls: 4_130, complexity: 12, deadline: 4 },
  { id: 'tepsigo', name: 'Tepsigo', sector: 'İçecek', payrolls: 4_390, complexity: 13, deadline: 4 },
  { id: 'coca-cala', name: 'Coca-Cala', sector: 'İçecek', payrolls: 15_000, complexity: 13, deadline: 3 },
  { id: 'mcdonalts', name: 'McDonalt\'s', sector: 'Fast food', payrolls: 6_400, complexity: 12, deadline: 4 },
  { id: 'starbuks', name: 'Starbuks', sector: 'Kahve zinciri', payrolls: 11_000, complexity: 12, deadline: 3 },
  { id: 'googol', name: 'Googol', sector: 'Teknoloji', payrolls: 17_500, complexity: 14, deadline: 3 },
  { id: 'epple', name: 'Epple', sector: 'Teknoloji', payrolls: 16_500, complexity: 14, deadline: 4 },
  { id: 'microsaft', name: 'Microsaft', sector: 'Yazılım', payrolls: 18_500, complexity: 14, deadline: 3 },
  { id: 'amazun', name: 'Amazun', sector: 'E-ticaret', payrolls: 20_000, complexity: 14, deadline: 4 },
  { id: 'netfliks', name: 'Netfliks', sector: 'Yayıncılık', payrolls: 13_000, complexity: 13, deadline: 3 },
  { id: 'toyoto', name: 'Toyoto', sector: 'Otomotiv', payrolls: 17_000, complexity: 13, deadline: 4 },
  { id: 'volksvagon', name: 'Volksvagon', sector: 'Otomotiv', payrolls: 19_000, complexity: 13, deadline: 3 },
  { id: 'mercedez', name: 'Mercedez', sector: 'Otomotiv', payrolls: 17_000, complexity: 13, deadline: 4 },
  { id: 'samsong', name: 'Samsong', sector: 'Elektronik', payrolls: 18_000, complexity: 13, deadline: 3 },
  { id: 'ikeo', name: 'İKEO', sector: 'Mobilya', payrolls: 14_500, complexity: 12, deadline: 4 },
  { id: 'nayk', name: 'Nayk', sector: 'Spor giyim', payrolls: 12_500, complexity: 12, deadline: 3 },
  { id: 'adidos', name: 'Adidos', sector: 'Spor giyim', payrolls: 11_500, complexity: 12, deadline: 4 },
  { id: 'zura', name: 'Zura', sector: 'Giyim', payrolls: 14_000, complexity: 12, deadline: 3 },
  { id: 'hn', name: 'H&N', sector: 'Giyim', payrolls: 12_000, complexity: 12, deadline: 4 },
  { id: 'shall', name: 'Shall', sector: 'Enerji', payrolls: 19_500, complexity: 14, deadline: 3 },
  { id: 'nestlo', name: 'Nestlo', sector: 'Gıda', payrolls: 16_000, complexity: 12, deadline: 4 },
  { id: 'pfizar', name: 'Pfizar', sector: 'İlaç', payrolls: 16_000, complexity: 14, deadline: 3 },
  { id: 'simens', name: 'Simens', sector: 'Mühendislik', payrolls: 18_000, complexity: 14, deadline: 4 },
  { id: 'bag-firini', name: 'Bağ Fırını', sector: 'Fırın', payrolls: 110, complexity: 10, deadline: 2 },
  { id: 'kiraz-kafe', name: 'Kiraz Kafe', sector: 'Kafe', payrolls: 105, complexity: 11, deadline: 4 },
  { id: 'ferah-kuafor', name: 'Ferah Kuaför', sector: 'Kuaför', payrolls: 95, complexity: 12, deadline: 3 },
  { id: 'yakamoz-cicek', name: 'Yakamoz Çiçek', sector: 'Çiçekçi', payrolls: 90, complexity: 11, deadline: 4 },
  { id: 'sari-nalbur', name: 'Sarı Nalbur', sector: 'Nalbur', payrolls: 120, complexity: 10, deadline: 3 },
  { id: 'gunay-pansiyon', name: 'Günay Pansiyon', sector: 'Pansiyon', payrolls: 125, complexity: 11, deadline: 2 },
  { id: 'badem-kirtasiye', name: 'Badem Kırtasiye', sector: 'Kırtasiye', payrolls: 115, complexity: 10, deadline: 4 },
  { id: 'mor-eczane', name: 'Mor Eczane', sector: 'Eczane', payrolls: 140, complexity: 12, deadline: 3 },
  { id: 'ocak-lokantasi', name: 'Ocak Lokantası', sector: 'Lokanta', payrolls: 145, complexity: 11, deadline: 4 },
  { id: 'gokkusagi-dershane', name: 'Gökkuşağı Dershanesi', sector: 'Dershane', payrolls: 150, complexity: 11, deadline: 2 },
  { id: 'kavsak-market', name: 'Kavşak Market', sector: 'Market', payrolls: 160, complexity: 11, deadline: 3 },
  { id: 'ruzgar-kargo', name: 'Rüzgâr Kargo', sector: 'Kargo', payrolls: 610, complexity: 12, deadline: 3 },
  { id: 'inci-otel', name: 'İnci Otel', sector: 'Otel', payrolls: 660, complexity: 12, deadline: 4 },
  { id: 'ipek-magazalari', name: 'İpek Mağazaları', sector: 'Giyim', payrolls: 680, complexity: 12, deadline: 3 },
  { id: 'delta-metal', name: 'Delta Metal', sector: 'Fabrika', payrolls: 690, complexity: 11, deadline: 4 },
  { id: 'akarsu-market', name: 'Akarsu Marketleri', sector: 'Market zinciri', payrolls: 2_505, complexity: 12, deadline: 3 },
  { id: 'gunes-hastanesi', name: 'Güneş Hastanesi', sector: 'Hastane', payrolls: 3_285, complexity: 12, deadline: 4 },
  { id: 'meric-holding', name: 'Meriç Holding', sector: 'Holding', payrolls: 3_675, complexity: 12, deadline: 3 },
  { id: 'zirve-lojistik', name: 'Zirve Lojistik', sector: 'Lojistik', payrolls: 2_960, complexity: 12, deadline: 4 },
  { id: 'sedef-mobilya', name: 'Sedef Mobilya', sector: 'Mobilya', payrolls: 3_155, complexity: 11, deadline: 3 },
  { id: 'ada-finans', name: 'Ada Finans', sector: 'Banka', payrolls: 20_000, complexity: 13, deadline: 4 },
  { id: 'orbit-teknoloji', name: 'Orbit Teknoloji', sector: 'Teknoloji', payrolls: 13_500, complexity: 13, deadline: 3 },
  { id: 'kuzey-enerji', name: 'Kuzey Enerji', sector: 'Enerji', payrolls: 15_500, complexity: 14, deadline: 4 },
  { id: 'teras-kahve', name: 'Teras Kahve', sector: 'Kahve zinciri', payrolls: 10_500, complexity: 12, deadline: 3 },
]

export const CLIENT_CATALOG = CLIENTS.map((entry) => ({
  ...entry,
  minLevel: SIZE_BANDS[sizeOf(entry.payrolls)].level,
}))

const CATALOG_BY_ID = new Map(CLIENT_CATALOG.map((client) => [client.id, client]))

export function catalogEntry(id: string): CatalogClient | undefined {
  return CATALOG_BY_ID.get(id)
}

// ------------------------------------------------------------ client terms
export const feeFor = economyFee
export const workloadFor = workloadSb

export function payrollRange(entry: CatalogClient): { min: number; max: number } {
  return { min: Math.max(2, Math.ceil(entry.payrolls * 0.7)), max: Math.min(SIZE_BANDS.giant.max, Math.floor(entry.payrolls * 1.4) + 1) }
}

export function clientPayrollMax(entry: CatalogClient): number {
  return entry.growthMax ?? payrollRange(entry).max
}

export function clientFee(client: Pick<PortfolioClient, 'id' | 'payrolls'> & { raise?: number; feeIndex?: number }): number {
  return feeFor(catalogEntry(client.id)!, client.payrolls, client.raise ?? 0, client.feeIndex ?? INDEX_BASE)
}

/**
 * Chance (percent) that a client accepts the January raise: catching the fee up to this year's price level plus
 * `ask` real percent on top (0, 5 or 10). Catching up alone is the easy part; every real point on top is harder.
 */
export function raiseChance(loyalty: number, ask: number, sales = false): number {
  const base = Math.max(5, Math.min(95, loyalty + 20 - 4 * ask))
  return Math.min(95, base + (sales ? 5 : 0))
}

export function raisePreview(client: Pick<PortfolioClient, 'loyalty'>, ask: number, sales = false) {
  const top = ask >= RAISE_ASKS[RAISE_ASKS.length - 1]
  const acceptedLoss = Math.min(client.loyalty, ask <= RAISE_ASKS[0] ? 0 : top ? 6 : 2)
  const refusedLoss = Math.min(client.loyalty, ask <= RAISE_ASKS[0] ? 4 : top ? 18 : 9)
  return { chance: raiseChance(client.loyalty, ask, sales), acceptedLoss, refusedLoss, leaves: top && client.loyalty - refusedLoss <= LOYALTY_LEAVE }
}

/** What an accepted January ask does to a client's fee: caught up to `index`, plus `ask` real percent. */
export function raisedClient<T extends PortfolioClient>(client: T, ask: number, index: number): T {
  return { ...client, feeIndex: Math.max(client.feeIndex, index), raise: client.raise + ask }
}

export function raiseAccepted(seed: number, month: number, clientId: string, loyalty: number, ask: number, sales = false): boolean {
  let hash = 0
  for (const char of clientId) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
  return mulberry32((seed * 71 + month * 1009 + hash * 17 + ask) >>> 0)() * 100 < raiseChance(loyalty, ask, sales)
}

/** Mean client satisfaction (50 when there are no clients yet). */
export function averageLoyalty(clients: readonly Pick<PortfolioClient, 'loyalty'>[]): number {
  return clients.length === 0 ? 50 : Math.round(clients.reduce((sum, c) => sum + c.loyalty, 0) / clients.length)
}

export function loyaltyBand(loyalty: number): 'low' | 'mid' | 'high' {
  return loyalty < 30 ? 'low' : loyalty < 65 ? 'mid' : 'high'
}

export function clientWorkload(client: Pick<PortfolioClient, 'id' | 'payrolls'>): number {
  return workloadFor(catalogEntry(client.id)!, client.payrolls)
}

/** A freshly signed client at the list price of `feeIndex` (the price level of the month it signs). */
export function newClient(entry: CatalogClient, since?: number, sales = false, feeIndex = INDEX_BASE): PortfolioClient {
  return {
    id: entry.id,
    ...(since !== undefined ? { since, track: { paid: 0, late: 0 } } : {}),
    payrolls: entry.payrolls,
    remaining: workloadFor(entry, entry.payrolls),
    lateStreak: 0,
    late: false,
    settled: false,
    paid: 0,
    raise: 0,
    feeIndex,
    loyalty: LOYALTY_START + (sales ? 5 : 0),
    asked: false,
  }
}


/** Deterministic offers for a month: a seeded shuffle of clients not already signed. */
export function offersFor(
  seed: number,
  month: number,
  activeIds: readonly string[],
  reputation: number = REPUTATION_MAX,
  perks: readonly PerkId[] = [],
  level: OfficeLevel = 2,
  satisfaction = 50,
  extra = 0,
  limitBonus = 0, // the marketing budget brings offers above the floor's usual limit
): string[] {
  const rand = mulberry32((seed * 7919 + month * 104_729) >>> 0)
  const pool = CLIENT_CATALOG
    .filter((entry) => !activeIds.includes(entry.id) && minReputationFor(entry.payrolls) <= reputation && (entry.minLevel ?? 1) <= level)
    .map((entry) => entry.id)
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  if (level >= 2) {
    // Lead with this floor's clients so the new office can cover its overhead.
    // Leave one slot for smaller contracts that can fill gaps in the calendar.
    const top = pool.filter((id) => catalogEntry(id)!.minLevel === level)
    const rest = pool.filter((id) => catalogEntry(id)!.minLevel !== level)
    pool.splice(0, pool.length, ...top.slice(0, 2), ...rest.slice(0, 1), ...top.slice(2), ...rest.slice(1))
  }
  const selected = pool.slice(0, Math.min(offerLimitFor(level) + limitBonus, offerCountFor(reputation, perks, level, rand(), satisfaction) + extra))
  if (month === 3 && selected.length > 0) {
    // The second played month is the first deliberate portfolio comparison:
    // keep two eligible offers with different deadlines on the board.
    const firstDeadline = catalogEntry(selected[0])!.deadline
    const alternative = pool.find((id) => catalogEntry(id)!.deadline !== firstDeadline)
    if (alternative && (selected.length < 2 || catalogEntry(selected[1])!.deadline === firstDeadline)) {
      const existing = selected.indexOf(alternative)
      if (existing >= 2) selected[existing] = selected[1]
      selected[1] = alternative
    }
  }
  return selected
}
