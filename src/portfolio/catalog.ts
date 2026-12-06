/** The client catalog, client terms (fees, workload, loyalty) and monthly offers. */
import { LOYALTY_LEAVE, LOYALTY_START, type OfficeLevel, type PortfolioClient } from './model'
import { mulberry32 } from './random'
import { REPUTATION_MAX, minReputationFor, offerCountFor, offerLimitFor, type PerkId } from '../shop'

export interface CatalogClient {
  id: string
  name: string
  sector: string
  payrolls: number // starting payroll count
  complexity: number // tenths: 10 = 1.0
  deadline: number // pay-day week (2..4): payrolls must be delivered by the end of it
  growthMax?: number // ceiling for long-running story expansions
  minLevel?: OfficeLevel // only offered to offices of this level or bigger (default 1)
}

export const CLIENT_CATALOG: readonly CatalogClient[] = [
  { id: 'mavi-firin', name: 'Mavi Fırın', sector: 'Fırın', payrolls: 6, complexity: 10, deadline: 3 },
  { id: 'cicek-atolyesi', name: 'Çiçek Atölyesi', sector: 'Çiçekçi', payrolls: 4, complexity: 12, deadline: 2 },
  { id: 'yildiz-kuafor', name: 'Yıldız Kuaför', sector: 'Kuaför', payrolls: 3, complexity: 13, deadline: 4 },
  { id: 'ege-kirtasiye', name: 'Ege Kırtasiye', sector: 'Kırtasiye', payrolls: 7, complexity: 10, deadline: 2 },
  { id: 'yesil-oto', name: 'Yeşil Oto Yıkama', sector: 'Oto yıkama', payrolls: 5, complexity: 10, deadline: 2 },
  { id: 'mert-nalbur', name: 'Mert Nalbur', sector: 'Nalbur', payrolls: 9, complexity: 10, deadline: 4 },
  { id: 'deniz-kafe', name: 'Deniz Kafe', sector: 'Kafe', payrolls: 10, complexity: 10, deadline: 3 },
  { id: 'sahil-pansiyon', name: 'Sahil Pansiyon', sector: 'Pansiyon', payrolls: 8, complexity: 11, deadline: 3 },
  { id: 'anka-nakliyat', name: 'Anka Nakliyat', sector: 'Nakliyat', payrolls: 11, complexity: 12, deadline: 4 },
  { id: 'lale-eczanesi', name: 'Lale Eczanesi', sector: 'Eczane', payrolls: 12, complexity: 12, deadline: 4 },
  { id: 'mor-dershane', name: 'Mor Dershane', sector: 'Dershane', payrolls: 14, complexity: 11, deadline: 3 },
  { id: 'kuzey-market', name: 'Kuzey Market', sector: 'Market', payrolls: 18, complexity: 10, deadline: 4 },
  { id: 'atlas-tekstil', name: 'Atlas Tekstil', sector: 'Tekstil atölyesi', payrolls: 22, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'yildirim-lojistik', name: 'Yıldırım Lojistik', sector: 'Lojistik', payrolls: 24, complexity: 12, deadline: 4, minLevel: 3 },
  { id: 'bogaz-otel', name: 'Boğaz Otel', sector: 'Otel', payrolls: 26, complexity: 11, deadline: 3, minLevel: 3 },
  { id: 'demir-celik', name: 'Demir Çelik Sanayi', sector: 'Fabrika', payrolls: 30, complexity: 10, deadline: 4, minLevel: 3 },
  { id: 'anadolu-holding', name: 'Anadolu Holding', sector: 'Holding', payrolls: 36, complexity: 11, deadline: 3, minLevel: 4 },
  { id: 'marmara-hastane', name: 'Marmara Hastanesi', sector: 'Hastane', payrolls: 42, complexity: 10, deadline: 4, minLevel: 4 },
  // Parody names of real firms: small local chains first, then bigger Turkish companies, then foreign giants for the headquarters.
  { id: 'simit-sarnici', name: 'Simit Sarnıcı', sector: 'Simitçi', payrolls: 5, complexity: 10, deadline: 2 },
  { id: 'kahve-dunyam', name: 'Kahve Dünyam', sector: 'Kahve', payrolls: 6, complexity: 11, deadline: 3 },
  { id: 'ahmet-efendi-kahveci', name: 'Ahmet Efendi Kahveci', sector: 'Kahveci', payrolls: 3, complexity: 10, deadline: 4, growthMax: 25 },
  { id: 'modo-dondurma', name: 'Modo Dondurma', sector: 'Dondurma', payrolls: 7, complexity: 11, deadline: 3 },
  { id: 'kofteci-yasuf', name: 'Köfteci Yasuf', sector: 'Köfteci', payrolls: 8, complexity: 10, deadline: 2 },
  { id: 'cigkofteci-veli-usta', name: 'Çiğköfteci Veli Usta', sector: 'Çiğ köfte', payrolls: 5, complexity: 10, deadline: 3 },
  { id: 'tavuk-alemi', name: 'Tavuk Alemi', sector: 'Tavuk', payrolls: 9, complexity: 11, deadline: 4 },
  { id: 'hamdi-lokantasi', name: 'Hamdi Lokantası', sector: 'Lokanta', payrolls: 12, complexity: 11, deadline: 3 },
  { id: 'karakoy-gulluoglan', name: 'Karaköy Güllüoğlan', sector: 'Baklava', payrolls: 10, complexity: 12, deadline: 2 },
  { id: 'devleti-kebap', name: 'Devleti Kebap', sector: 'Kebap', payrolls: 11, complexity: 11, deadline: 4 },
  { id: 'carsi-bakkal', name: 'Çarşı Bakkal', sector: 'Bakkal', payrolls: 3, complexity: 10, deadline: 3, growthMax: 20 },
  { id: 'cayci-cemal', name: 'Çaycı Cemal', sector: 'Çay ocağı', payrolls: 3, complexity: 10, deadline: 2 },
  { id: 'kustas', name: 'Kuştaş', sector: 'Nalbur', payrolls: 13, complexity: 10, deadline: 4 },
  { id: 'tekzan-kirtasiye', name: 'Tekzan Kırtasiye', sector: 'Kırtasiye', payrolls: 6, complexity: 10, deadline: 3 },
  { id: 'bom-market', name: 'BOM Market', sector: 'Market zinciri', payrolls: 20, complexity: 10, deadline: 4, minLevel: 3 },
  { id: 'b202', name: 'B202', sector: 'Market zinciri', payrolls: 22, complexity: 10, deadline: 3, minLevel: 3 },
  { id: 'sak-market', name: 'ŞAK Market', sector: 'Market zinciri', payrolls: 18, complexity: 10, deadline: 3, minLevel: 3 },
  { id: 'mikros', name: 'Mikros', sector: 'Market zinciri', payrolls: 28, complexity: 11, deadline: 4, minLevel: 3 },
  { id: 'lc-vaykiki', name: 'LC Vaykiki', sector: 'Giyim', payrolls: 26, complexity: 11, deadline: 3, minLevel: 3 },
  { id: 'katon', name: 'Katon', sector: 'Giyim', payrolls: 20, complexity: 12, deadline: 2, minLevel: 3 },
  { id: 'defakto', name: 'Defakto', sector: 'Giyim', payrolls: 24, complexity: 11, deadline: 4, minLevel: 3 },
  { id: 'yurtdisi-kargo', name: 'Yurtdışı Kargo', sector: 'Kargo', payrolls: 25, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'mnk-kargo', name: 'MNK Kargo', sector: 'Kargo', payrolls: 22, complexity: 12, deadline: 4, minLevel: 3 },
  { id: 'hizli-kargo', name: 'Hızlı Kargo', sector: 'Kargo', payrolls: 19, complexity: 11, deadline: 2, minLevel: 3 },
  { id: 'beyman', name: 'Beyman', sector: 'Perakende', payrolls: 30, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'vakik', name: 'Vakık', sector: 'Perakende', payrolls: 28, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'arcalik', name: 'Arçalık', sector: 'Beyaz eşya', payrolls: 52, complexity: 11, deadline: 4, minLevel: 4 },
  { id: 'vestal', name: 'Vestal', sector: 'Elektronik', payrolls: 46, complexity: 11, deadline: 3, minLevel: 4 },
  { id: 'ulkar', name: 'Ülkar', sector: 'Gıda', payrolls: 44, complexity: 10, deadline: 4, minLevel: 4 },
  { id: 'pinir-sut', name: 'Pınır Süt', sector: 'Gıda', payrolls: 38, complexity: 10, deadline: 3, minLevel: 4 },
  { id: 'sutus', name: 'Sütüş', sector: 'Süt ürünleri', payrolls: 36, complexity: 10, deadline: 4, minLevel: 4 },
  { id: 'eta-biskuvi', name: 'Eta', sector: 'Bisküvi', payrolls: 34, complexity: 10, deadline: 3, minLevel: 4 },
  { id: 'kos-holding', name: 'Koş Holding', sector: 'Holding', payrolls: 58, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'sabancal-holding', name: 'Sabancal Holding', sector: 'Holding', payrolls: 56, complexity: 12, deadline: 4, minLevel: 4 },
  { id: 'dogrus-holding', name: 'Doğruş Holding', sector: 'Holding', payrolls: 50, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'acibadam', name: 'Acıbadam Hastanesi', sector: 'Hastane', payrolls: 54, complexity: 11, deadline: 4, minLevel: 4 },
  { id: 'medipul', name: 'Medipul', sector: 'Hastane', payrolls: 48, complexity: 11, deadline: 3, minLevel: 4 },
  { id: 'pekasus', name: 'Pekasus Havayolları', sector: 'Havayolu', payrolls: 60, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'turk-hava-yoari', name: 'Türk Hava Yoları', sector: 'Havayolu', payrolls: 66, complexity: 13, deadline: 4, minLevel: 4 },
  { id: 'turkcel', name: 'Türkcel', sector: 'Telekom', payrolls: 52, complexity: 11, deadline: 3, minLevel: 4 },
  { id: 'turk-telesikom', name: 'Türk Telesikom', sector: 'Telekom', payrolls: 50, complexity: 11, deadline: 4, minLevel: 4 },
  { id: 'karabank', name: 'Karabank', sector: 'Banka', payrolls: 44, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'calisma-bankasi', name: 'Çalışma Bankası', sector: 'Banka', payrolls: 62, complexity: 12, deadline: 4, minLevel: 4 },
  { id: 'tepsigo', name: 'Tepsigo', sector: 'İçecek', payrolls: 66, complexity: 13, deadline: 4, minLevel: 4 },
  { id: 'coca-cala', name: 'Coca-Cala', sector: 'İçecek', payrolls: 70, complexity: 13, deadline: 3, minLevel: 5 },
  { id: 'mcdonalts', name: 'McDonalt\'s', sector: 'Fast food', payrolls: 64, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'starbuks', name: 'Starbuks', sector: 'Kahve zinciri', payrolls: 60, complexity: 12, deadline: 3, minLevel: 5 },
  { id: 'googol', name: 'Googol', sector: 'Teknoloji', payrolls: 80, complexity: 14, deadline: 3, minLevel: 5 },
  { id: 'epple', name: 'Epple', sector: 'Teknoloji', payrolls: 76, complexity: 14, deadline: 4, minLevel: 5 },
  { id: 'microsaft', name: 'Microsaft', sector: 'Yazılım', payrolls: 84, complexity: 14, deadline: 3, minLevel: 5 },
  { id: 'amazun', name: 'Amazun', sector: 'E-ticaret', payrolls: 90, complexity: 14, deadline: 4, minLevel: 5 },
  { id: 'netfliks', name: 'Netfliks', sector: 'Yayıncılık', payrolls: 68, complexity: 13, deadline: 3, minLevel: 5 },
  { id: 'toyoto', name: 'Toyoto', sector: 'Otomotiv', payrolls: 78, complexity: 13, deadline: 4, minLevel: 5 },
  { id: 'volksvagon', name: 'Volksvagon', sector: 'Otomotiv', payrolls: 86, complexity: 13, deadline: 3, minLevel: 5 },
  { id: 'mercedez', name: 'Mercedez', sector: 'Otomotiv', payrolls: 82, complexity: 13, deadline: 4, minLevel: 5 },
  { id: 'samsong', name: 'Samsong', sector: 'Elektronik', payrolls: 80, complexity: 13, deadline: 3, minLevel: 5 },
  { id: 'ikeo', name: 'İKEO', sector: 'Mobilya', payrolls: 72, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'nayk', name: 'Nayk', sector: 'Spor giyim', payrolls: 66, complexity: 12, deadline: 3, minLevel: 5 },
  { id: 'adidos', name: 'Adidos', sector: 'Spor giyim', payrolls: 62, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'zura', name: 'Zura', sector: 'Giyim', payrolls: 70, complexity: 12, deadline: 3, minLevel: 5 },
  { id: 'hn', name: 'H&N', sector: 'Giyim', payrolls: 68, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'shall', name: 'Shall', sector: 'Enerji', payrolls: 88, complexity: 14, deadline: 3, minLevel: 5 },
  { id: 'nestlo', name: 'Nestlo', sector: 'Gıda', payrolls: 74, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'pfizar', name: 'Pfizar', sector: 'İlaç', payrolls: 78, complexity: 14, deadline: 3, minLevel: 5 },
  { id: 'simens', name: 'Simens', sector: 'Mühendislik', payrolls: 84, complexity: 14, deadline: 4, minLevel: 5 },
  { id: 'bag-firini', name: 'Bağ Fırını', sector: 'Fırın', payrolls: 6, complexity: 10, deadline: 2, minLevel: 2 },
  { id: 'kiraz-kafe', name: 'Kiraz Kafe', sector: 'Kafe', payrolls: 5, complexity: 11, deadline: 4, minLevel: 2 },
  { id: 'ferah-kuafor', name: 'Ferah Kuaför', sector: 'Kuaför', payrolls: 4, complexity: 12, deadline: 3, minLevel: 2 },
  { id: 'yakamoz-cicek', name: 'Yakamoz Çiçek', sector: 'Çiçekçi', payrolls: 3, complexity: 11, deadline: 4, minLevel: 2 },
  { id: 'sari-nalbur', name: 'Sarı Nalbur', sector: 'Nalbur', payrolls: 8, complexity: 10, deadline: 3, minLevel: 2 },
  { id: 'gunay-pansiyon', name: 'Günay Pansiyon', sector: 'Pansiyon', payrolls: 9, complexity: 11, deadline: 2, minLevel: 2 },
  { id: 'badem-kirtasiye', name: 'Badem Kırtasiye', sector: 'Kırtasiye', payrolls: 7, complexity: 10, deadline: 4, minLevel: 2 },
  { id: 'mor-eczane', name: 'Mor Eczane', sector: 'Eczane', payrolls: 12, complexity: 12, deadline: 3, minLevel: 2 },
  { id: 'ocak-lokantasi', name: 'Ocak Lokantası', sector: 'Lokanta', payrolls: 14, complexity: 11, deadline: 4, minLevel: 2 },
  { id: 'gokkusagi-dershane', name: 'Gökkuşağı Dershanesi', sector: 'Dershane', payrolls: 16, complexity: 11, deadline: 2, minLevel: 2 },
  { id: 'kavsak-market', name: 'Kavşak Market', sector: 'Market', payrolls: 19, complexity: 11, deadline: 3, minLevel: 2 },
  { id: 'ruzgar-kargo', name: 'Rüzgâr Kargo', sector: 'Kargo', payrolls: 23, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'inci-otel', name: 'İnci Otel', sector: 'Otel', payrolls: 28, complexity: 12, deadline: 4, minLevel: 3 },
  { id: 'ipek-magazalari', name: 'İpek Mağazaları', sector: 'Giyim', payrolls: 31, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'delta-metal', name: 'Delta Metal', sector: 'Fabrika', payrolls: 34, complexity: 11, deadline: 4, minLevel: 3 },
  { id: 'akarsu-market', name: 'Akarsu Marketleri', sector: 'Market zinciri', payrolls: 37, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'gunes-hastanesi', name: 'Güneş Hastanesi', sector: 'Hastane', payrolls: 49, complexity: 12, deadline: 4, minLevel: 4 },
  { id: 'meric-holding', name: 'Meriç Holding', sector: 'Holding', payrolls: 55, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'zirve-lojistik', name: 'Zirve Lojistik', sector: 'Lojistik', payrolls: 44, complexity: 12, deadline: 4, minLevel: 4 },
  { id: 'sedef-mobilya', name: 'Sedef Mobilya', sector: 'Mobilya', payrolls: 47, complexity: 11, deadline: 3, minLevel: 4 },
  { id: 'ada-finans', name: 'Ada Finans', sector: 'Banka', payrolls: 66, complexity: 13, deadline: 4, minLevel: 5 },
  { id: 'orbit-teknoloji', name: 'Orbit Teknoloji', sector: 'Teknoloji', payrolls: 72, complexity: 13, deadline: 3, minLevel: 5 },
  { id: 'kuzey-enerji', name: 'Kuzey Enerji', sector: 'Enerji', payrolls: 78, complexity: 14, deadline: 4, minLevel: 5 },
  { id: 'teras-kahve', name: 'Teras Kahve', sector: 'Kahve zinciri', payrolls: 63, complexity: 12, deadline: 3, minLevel: 5 },
]

export const FEE_PER_PAYROLL = 25_000 // kuruş at complexity 1.0

const CATALOG_BY_ID = new Map(CLIENT_CATALOG.map((client) => [client.id, client]))

export function catalogEntry(id: string): CatalogClient | undefined {
  return CATALOG_BY_ID.get(id)
}

// ------------------------------------------------------------ client terms
const x10 = (payrolls: number, complexity: number) => payrolls * complexity

export function feeFor(entry: CatalogClient, payrolls: number, raise = 0): number {
  const base = Math.round((x10(payrolls, entry.complexity) * FEE_PER_PAYROLL) / 10 / 5_000) * 5_000
  return raise === 0 ? base : Math.round((base * (100 + raise)) / 100 / 5_000) * 5_000
}

export function workloadFor(entry: CatalogClient, payrolls: number): number {
  return 1 + Math.ceil((x10(payrolls, entry.complexity) * 14) / 100)
}

export function payrollRange(entry: CatalogClient): { min: number; max: number } {
  return { min: Math.max(2, Math.ceil(entry.payrolls * 0.7)), max: Math.floor(entry.payrolls * 1.4) + 1 }
}

export function clientPayrollMax(entry: CatalogClient): number {
  return entry.growthMax ?? payrollRange(entry).max
}

export function clientFee(client: Pick<PortfolioClient, 'id' | 'payrolls'> & { raise?: number }): number {
  return feeFor(catalogEntry(client.id)!, client.payrolls, client.raise ?? 0)
}

/** Chance (percent) that a client accepts a raise request of `ask` percent. */
export function raiseChance(loyalty: number, ask: number, sales = false): number {
  const base = Math.max(5, Math.min(95, loyalty + 40 - 4 * ask))
  return Math.min(95, base + (sales ? 5 : 0))
}

export function raisePreview(client: Pick<PortfolioClient, 'loyalty'>, ask: number, sales = false) {
  const acceptedLoss = Math.min(client.loyalty, ask === 5 ? 0 : ask === 10 ? 2 : 6)
  const refusedLoss = Math.min(client.loyalty, ask === 5 ? 4 : ask === 10 ? 9 : 18)
  return { chance: raiseChance(client.loyalty, ask, sales), acceptedLoss, refusedLoss, leaves: ask === 15 && client.loyalty - refusedLoss <= LOYALTY_LEAVE }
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

export function newClient(entry: CatalogClient, since?: number, sales = false): PortfolioClient {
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
): string[] {
  const rand = mulberry32((seed * 7919 + month * 104_729) >>> 0)
  const pool = CLIENT_CATALOG
    .filter((entry) => !activeIds.includes(entry.id) && minReputationFor(entry.payrolls) <= reputation && (entry.minLevel ?? 1) <= level)
    .map((entry) => entry.id)
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  if (level >= 3) {
    // Bigger clients and the smaller ones take turns, so the top floors are not flooded with corner shops.
    const top = pool.filter((id) => (catalogEntry(id)!.minLevel ?? 1) >= level - 1)
    const rest = pool.filter((id) => (catalogEntry(id)!.minLevel ?? 1) < level - 1)
    pool.length = 0
    for (let i = 0; i < Math.max(top.length, rest.length); i += 1) { if (top[i]) pool.push(top[i]); if (rest[i]) pool.push(rest[i]) }
  }
  const selected = pool.slice(0, Math.min(offerLimitFor(level), offerCountFor(reputation, perks, level, rand(), satisfaction) + extra))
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
