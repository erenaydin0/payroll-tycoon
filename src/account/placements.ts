/**
 * Rewarded-ad placements (docs/MOBIL_GECIS.md 11, docs/UYGULAMA_PLANI.md "Para kazanma"). An ad is always a button the
 * player pressed; there is no forced ad. Placements that pay Kaşe pay 1, and the account takes at most
 * KASE_ADS_PER_DAY such rewards per local day across every placement. VIP players get the same rewards without
 * watching (the screen skips the ad and sends the same action). The garage shows no ads at all (`minLevel`).
 *
 * `built: false` rows are registered only: their reward (tea round, bank advance, candidate refresh, second chance)
 * belongs to systems a later task builds. The daily limit of a built placement is enforced where its reward lives
 * (week skips on the game clock, `AD_SKIPS_PER_DAY`; the return-summary 2× likewise).
 */
import { AD_SKIPS_PER_DAY, AD_SKIP_LEVEL } from '../game/clock'

export const KASE_PER_AD = 1
export const KASE_ADS_PER_DAY = 6

export const AD_PLACEMENT_IDS = ['week-skip', 'away-bonus', 'tea-round', 'bank-advance', 'candidate-refresh', 'second-chance'] as const
export type AdPlacementId = (typeof AD_PLACEMENT_IDS)[number]

export interface AdPlacement {
  id: AdPlacementId
  name: string
  reward: string
  perDay: number
  paysKase: boolean
  minLevel: number
  built: boolean
}

export const AD_PLACEMENTS: Readonly<Record<AdPlacementId, AdPlacement>> = {
  'week-skip': { id: 'week-skip', name: 'Sayacı ileri sar', reward: 'Bir hafta ileri + 1 Kaşe', perDay: AD_SKIPS_PER_DAY, paysKase: true, minLevel: AD_SKIP_LEVEL, built: true },
  'away-bonus': { id: 'away-bonus', name: 'Dönüş özeti 2×', reward: 'Yokken kazanılan net kâr 2× (yalnızca TL)', perDay: 1, paysKase: false, minLevel: 2, built: true },
  'tea-round': { id: 'tea-round', name: 'Tekir Abi’nin çay turu', reward: 'O hafta çay bedelsiz, +4 moral + 1 Kaşe', perDay: 1, paysKase: true, minLevel: 2, built: false },
  'bank-advance': { id: 'bank-advance', name: 'Köksal Bey’in banka avansı', reward: 'Aylık netin %35’i avans + 1 Kaşe', perDay: 1, paysKase: true, minLevel: 2, built: false },
  'candidate-refresh': { id: 'candidate-refresh', name: 'İlanı yeniden yayınla', reward: 'Aday havuzu yenilenir', perDay: 5, paysKase: false, minLevel: 2, built: false },
  'second-chance': { id: 'second-chance', name: 'Pazarlıkta ikinci şans', reward: 'Kaçan müşteriyle bir tur daha', perDay: 2, paysKase: false, minLevel: 2, built: false },
}

export function isAdPlacementId(value: unknown): value is AdPlacementId {
  return typeof value === 'string' && (AD_PLACEMENT_IDS as readonly string[]).includes(value)
}
