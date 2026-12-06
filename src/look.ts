/** Character appearance: shared by the founder, employees and the creator screen. Cosmetic only. */

export type LookStyle = 'm' | 'f'

export interface Look {
  style: LookStyle
  skin: 1 | 2 | 3 | 4
  hair: number // index into HAIR_COLORS
  hairstyle: number // index into HAIRSTYLE_LABELS
  outfit: number // index into OUTFIT_COLORS
  glasses: boolean
}

export const SKIN_COLORS = ['#f0b890', '#d39a70', '#9a6847', '#f1d6b8'] as const
export const SKIN_LABELS = ['Açık', 'Orta', 'Koyu', 'Çok açık'] as const
export const HAIR_COLORS = ['#6b3f2a', '#3d2a22', '#1f2228', '#b78d4f', '#9a5a3c'] as const
export const HAIR_LABELS = ['Kahve', 'Koyu kahve', 'Siyah', 'Sarı', 'Kızıl'] as const
export const HAIRSTYLE_LABELS = ['Klasik', 'Yana taralı', 'Kıvırcık', 'Topuz', 'Uzun'] as const
export const OUTFIT_COLORS = ['#5e9fa8', '#e6ebec', '#6a8ab0', '#6f8f6a', '#b07e82', '#424a63'] as const
export const OUTFIT_LABELS = ['Turkuaz ince çizgili', 'Beyaz ekoseli', 'Mavi yatay çizgili', 'Yeşil baklava desenli', 'Gül puantiyeli', 'Lacivert çapraz çizgili'] as const

export const DEFAULT_LOOK: Look = { style: 'f', skin: 1, hair: 1, hairstyle: 0, outfit: 0, glasses: false }

/** Goksel Bey: the bespectacled analyst of the top floor. */
export const GOKSEL_LOOK: Look = { style: 'm', skin: 2, hair: 2, hairstyle: 1, outfit: 5, glasses: true }

type Loose = { style: LookStyle; skin: number; hair?: number; hairstyle?: number; outfit?: number; glasses?: boolean }

const inRange = (value: unknown, max: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < max

/** A full look from a saved profile; older saves lack hair, outfit and glasses. */
export function lookOf(source: Loose): Look {
  return {
    style: source.style === 'm' ? 'm' : 'f',
    skin: (source.skin >= 1 && source.skin <= 4 ? source.skin : 1) as Look['skin'],
    hair: inRange(source.hair, HAIR_COLORS.length) ? source.hair : source.style === 'm' ? 0 : 1,
    hairstyle: inRange(source.hairstyle, HAIRSTYLE_LABELS.length) ? source.hairstyle : 0,
    outfit: inRange(source.outfit, OUTFIT_COLORS.length) ? source.outfit : 0,
    glasses: source.glasses === true,
  }
}

export const isLookIndex = {
  hair: (value: unknown): value is number => inRange(value, HAIR_COLORS.length),
  hairstyle: (value: unknown): value is number => inRange(value, HAIRSTYLE_LABELS.length),
  outfit: (value: unknown): value is number => inRange(value, OUTFIT_COLORS.length),
}

export function randomLook(rand: () => number): Look {
  return {
    style: rand() < 0.5 ? 'm' : 'f',
    skin: (1 + Math.floor(rand() * 4)) as Look['skin'],
    hair: Math.floor(rand() * HAIR_COLORS.length),
    hairstyle: Math.floor(rand() * HAIRSTYLE_LABELS.length),
    outfit: Math.floor(rand() * OUTFIT_COLORS.length),
    glasses: rand() < 0.35,
  }
}

const FEMALE_FIRST_NAMES = new Set(['Ayşe', 'Elif', 'Zeynep', 'Selin', 'Ece', 'Gizem', 'Naz', 'Pınar'])

/** A stable look for an employee, derived from the name (the first name picks the style). */
export function employeeLook(name: string): Look {
  let hash = 0
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 99_991
  const style: LookStyle = FEMALE_FIRST_NAMES.has(name.split(' ')[0]) ? 'f' : 'm'
  return {
    style,
    skin: ((hash % 4) + 1) as Look['skin'],
    hair: Math.floor(hash / 7) % HAIR_COLORS.length,
    hairstyle: Math.floor(hash / 19) % HAIRSTYLE_LABELS.length,
    outfit: Math.floor(hash / 13) % OUTFIT_COLORS.length,
    glasses: Math.floor(hash / 29) % 4 === 0,
  }
}
