/** Sector specialties: the five groups client sectors fall into, and the seeded draw for new candidates. */
import { mulberry32 } from './random'

export const SPECIALTY_IDS = ['food', 'retail', 'service', 'industry', 'corporate'] as const
export type SpecialtyId = (typeof SPECIALTY_IDS)[number]

/** `icon` is a catalog sector whose SectorIcon drawing stands for the whole group. */
export const SPECIALTIES: Record<SpecialtyId, { label: string; icon: string }> = {
  food: { label: 'Yeme-içme', icon: 'Lokanta' },
  retail: { label: 'Perakende', icon: 'Market' },
  service: { label: 'Hizmet ve sağlık', icon: 'Kuaför' },
  industry: { label: 'Sanayi ve lojistik', icon: 'Fabrika' },
  corporate: { label: 'Kurumsal', icon: 'Holding' },
}

const GROUPS: Record<SpecialtyId, readonly string[]> = {
  food: ['Fırın', 'Simitçi', 'Baklava', 'Bisküvi', 'Kebap', 'Köfteci', 'Lokanta', 'Fast food', 'Tavuk', 'Çiğ köfte', 'Kafe', 'Kahve', 'Kahve zinciri', 'Kahveci', 'Çay ocağı', 'Dondurma', 'Gıda', 'İçecek', 'Süt ürünleri'],
  retail: ['Market', 'Market zinciri', 'Bakkal', 'Giyim', 'Spor giyim', 'Perakende', 'E-ticaret', 'Nalbur', 'Mobilya', 'Kırtasiye', 'Yayıncılık', 'Çiçekçi'],
  service: ['Kuaför', 'Oto yıkama', 'Otel', 'Pansiyon', 'Dershane', 'Hastane', 'Eczane', 'İlaç'],
  industry: ['Fabrika', 'Mühendislik', 'Tekstil atölyesi', 'Enerji', 'Otomotiv', 'Beyaz eşya', 'Elektronik', 'Kargo', 'Lojistik', 'Nakliyat', 'Havayolu'],
  corporate: ['Holding', 'Banka', 'Telekom', 'Teknoloji', 'Yazılım'],
}

export const SECTOR_SPECIALTY: Readonly<Record<string, SpecialtyId>> = Object.fromEntries(
  SPECIALTY_IDS.flatMap((id) => GROUPS[id].map((sector) => [sector, id] as const)),
)

export function isSpecialtyId(value: unknown): value is SpecialtyId {
  return typeof value === 'string' && (SPECIALTY_IDS as readonly string[]).includes(value)
}

export function sectorSpecialty(sector: string): SpecialtyId {
  return SECTOR_SPECIALTY[sector] ?? 'corporate'
}

/** Specialty of candidate `index` in a month's pool: its own seeded stream, so the other candidate draws are unchanged. */
export function specialtyFor(seed: number, month: number, index: number): SpecialtyId {
  return SPECIALTY_IDS[Math.floor(mulberry32((seed * 613 + month * 4_243 + index * 97 + 11) >>> 0)() * SPECIALTY_IDS.length)]
}

/** Stand-in for a person saved without a specialty: a stable pick from their id. */
export function fallbackSpecialty(id: string): SpecialtyId {
  let hash = 0
  for (const char of id) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
  return SPECIALTY_IDS[hash % SPECIALTY_IDS.length]
}
