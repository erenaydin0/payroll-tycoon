/**
 * Payroll Tycoon - the team's inner life: personality traits, long-term morale
 * and Tekin Abi's tea breaks. Pure data and helpers.
 */

export const TRAIT_IDS = ['meticulous', 'fast', 'steady', 'ambitious', 'cheerful'] as const
export type TraitId = (typeof TRAIT_IDS)[number]

export interface Trait {
  id: TraitId
  label: string
  blurb: string
  capacity: number // flat capacity points
  error: number // error-rate points (negative is better)
}

export const TRAITS: Record<TraitId, Trait> = {
  meticulous: { id: 'meticulous', label: 'Titiz', blurb: 'Her satırı iki kez kontrol eder. Hata payı −2, kapasite −2.', capacity: -2, error: -2 },
  fast: { id: 'fast', label: 'Hızlı ama dalgın', blurb: 'Hızlı çalışır, bazen yanlış dosyayı açar. Kapasite +3, hata payı +2.', capacity: 3, error: 2 },
  steady: { id: 'steady', label: 'Sakin', blurb: 'Kötü günler onu pek yıpratmaz: moral kayıpları yarıya iner.', capacity: 0, error: 0 },
  ambitious: { id: 'ambitious', label: 'Hırslı', blurb: 'Kurs sever (moral +10) ama gelişmezse sıkılır (aylık −1). Kapasite +1.', capacity: 1, error: 0 },
  cheerful: { id: 'cheerful', label: 'Neşeli', blurb: 'Moralli olduğu sürece ekibe her ay +1 moral taşır.', capacity: 0, error: 0 },
}

export function isTraitId(value: unknown): value is TraitId {
  return typeof value === 'string' && (TRAIT_IDS as readonly string[]).includes(value)
}

/** A stable trait for a name (used for saves that predate traits). */
export function traitForName(name: string): TraitId {
  let hash = 0
  for (const char of name) hash = (hash * 37 + (char.codePointAt(0) ?? 0)) % 99_991
  return TRAIT_IDS[hash % TRAIT_IDS.length]
}

export const MORALE_START = 60
export const MORALE_MAX = 100

/** Percent of capacity a person delivers at this morale. */
export function moraleFactorPercent(morale: number): number {
  return morale < 20 ? 70 : morale < 40 ? 90 : morale < 75 ? 100 : 105
}

/** Error-rate points added by this morale (negative is better). */
export function moraleErrorShift(morale: number): number {
  return morale < 20 ? 4 : morale < 40 ? 2 : morale >= 75 ? -1 : 0
}

export function moraleBand(morale: number): 'low' | 'mid' | 'high' {
  return morale < 40 ? 'low' : morale < 75 ? 'mid' : 'high'
}

export function clampMorale(value: number): number {
  return Math.max(0, Math.min(MORALE_MAX, Math.round(value)))
}

export const MORALE_TRAINING_GAIN = 5

/** Morale change from a one-off event; sensible people shrug off bad news ('steady' halves losses). */
export function moraleShift(trait: TraitId, delta: number): number {
  return trait === 'steady' && delta < 0 ? Math.ceil(delta / 2) : delta
}

// ---------------------------------------------------------------- tea breaks (need Tekin Abi)
export interface TeaPlan {
  label: string
  cost: number // kuruş, paid when chosen (one month)
  capacity: number // capacity points lost this month
  morale: number // morale points gained by everyone at month end
}

export const TEA_PLANS: readonly TeaPlan[] = [
  { label: 'Normal çay', cost: 0, capacity: 0, morale: 0 },
  { label: 'Sık çay molası', cost: 30_000, capacity: 2, morale: 2 },
  { label: 'Çay saati', cost: 60_000, capacity: 4, morale: 4 },
]
export const MAX_TEA = TEA_PLANS.length - 1

/** What this morale currently does to the person, in words (empty when it changes nothing). */
export function moraleEffectText(morale: number): string {
  const f = moraleFactorPercent(morale) - 100
  const e = moraleErrorShift(morale)
  const parts = [f !== 0 ? `kapasite ${f > 0 ? '+' : '−'}%${Math.abs(f)}` : '', e !== 0 ? `hata payı ${e > 0 ? '+' : '−'}${Math.abs(e)}` : ''].filter(Boolean)
  return parts.length ? `Moral ${morale < 40 ? 'düşük' : 'yüksek'}: ${parts.join(', ')}` : ''
}
