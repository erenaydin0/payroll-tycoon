/**
 * The rewarded-ad placements as the screens see them (G2): per placement whether its button works now, the uses left
 * today and why not. Pure. The same view gates `watchAd` (src/app/adFlow.ts) before an ad is shown, so a button
 * that is off never plays an ad.
 *
 * Daily caps live with their reward: week skips and the return-summary 2× on the game clock (`clock.ads`), the
 * Kaşe paid by ads on the wallet (`KASE_ADS_PER_DAY`). VIP gets the reward without the ad, under the same caps.
 */
import type { GameState } from '../game'
import { SECOND_CHANCES_PER_DAY, adsToday, localDay } from '../game/clock'
import { awayBonusOffer, weekSkipStatus } from '../game/timeView'
import { AD_PLACEMENTS, AD_PLACEMENT_IDS, KASE_ADS_PER_DAY, type AdPlacementId } from './placements'
import { adKaseToday, hasVip, type Wallet } from './wallet'

export interface AdPlacementRow {
  id: AdPlacementId
  name: string
  reward: string
  available: boolean // the button works now (for VIP: without an ad)
  left: number // uses left today
  max: number // uses per day
  reason: string | null // why not, when it does not
  paysKase: boolean
  kaseLeft: number // Kaşe-paying ad rewards left today (account-wide)
  vipSkip: boolean // VIP: the reward comes without an ad
}

export const AD_REASONS = {
  notBuilt: 'Bu ödül henüz oyunda yok.',
  garage: 'Garajda reklam yok.',
  clockStopped: 'Saat çalışırken açılır.',
  skipLimit: 'Bugünkü ileri sarma hakları bitti; yarın yenilenir.',
  noSummary: 'Dönüş özeti açıkken kullanılır.',
  bonusNone: 'Yokluğunda kâr yoksa ya da bugünkü hak kullanıldıysa 2× yok.',
  noAd: 'Şu an reklam yok. Biraz sonra yeniden dene.',
  noWalk: 'İkinci şans için az önce masadan kalkan bir müşteri olmalı.',
  chanceLimit: 'Bugünkü ikinci şans hakları bitti; yarın yenilenir.',
} as const

export interface AdViewInput {
  game: GameState
  wallet: Wallet
  now: number
  utcOffset: number
  /** The platform's answer for one placement (`ads.isAvailable`); absent: assume an ad can be shown. */
  isAdReady?: (placement: string) => boolean
}

/** One placement's row. */
export function adPlacementRow(placement: AdPlacementId, { game, wallet, now, utcOffset, isAdReady }: AdViewInput): AdPlacementRow {
  const p = AD_PLACEMENTS[placement]
  const vip = hasVip(wallet)
  const kaseLeft = Math.max(0, KASE_ADS_PER_DAY - adKaseToday(wallet, localDay(now, utcOffset)))
  const base = { id: p.id, name: p.name, reward: p.reward, max: p.perDay, paysKase: p.paysKase, kaseLeft, vipSkip: vip }
  const off = (reason: string, left = 0): AdPlacementRow => ({ ...base, available: false, left, reason })
  if (!p.built) return off(AD_REASONS.notBuilt)
  if ((game.portfolio?.level ?? 1) < p.minLevel) return off(AD_REASONS.garage)
  let left: number
  if (placement === 'week-skip') {
    const skip = weekSkipStatus(game, now, utcOffset)
    if (!skip) return off(AD_REASONS.clockStopped)
    if (skip.left === 0) return off(AD_REASONS.skipLimit)
    left = skip.left
  } else if (placement === 'second-chance') {
    // The table's own gate: a client walked away and today's allowance is not spent (clockActions.ts, SECOND_CHANCE).
    if (!game.clock) return off(AD_REASONS.clockStopped)
    if (!game.portfolio?.sales?.lastWalk) return off(AD_REASONS.noWalk)
    const used = adsToday(game.clock, localDay(Math.max(now, game.clock.lastTickAt), utcOffset)).chances ?? 0
    if (used >= SECOND_CHANCES_PER_DAY) return off(AD_REASONS.chanceLimit)
    left = SECOND_CHANCES_PER_DAY - used
  } else {
    if (!game.away) return off(AD_REASONS.noSummary)
    if (awayBonusOffer(game, now, utcOffset) <= 0) return off(AD_REASONS.bonusNone)
    left = 1
  }
  if (!vip && isAdReady && !isAdReady(placement)) return off(AD_REASONS.noAd, left)
  return { ...base, available: true, left, reason: null }
}

/** Every placement, in catalogue order (the unbuilt ones are listed, off). */
export function adPlacementsView(input: AdViewInput): AdPlacementRow[] {
  return AD_PLACEMENT_IDS.map((id) => adPlacementRow(id, input))
}

/**
 * Whether a screen draws the row at all. No ad network means no ad button, except for VIP, whose reward needs no ad.
 * Rows that cannot exist right now (the garage, a stopped clock, no summary, nothing to double) are not drawn; a row
 * that only waits (today's allowance is used, no ad is loaded) is drawn off, with its reason.
 */
export function adRowShown(row: AdPlacementRow, adsConnected: boolean): boolean {
  if (!adsConnected && !row.vipSkip) return false
  return row.available || row.reason === AD_REASONS.skipLimit || row.reason === AD_REASONS.chanceLimit || row.reason === AD_REASONS.noAd
}

export const AD_FREE_LABEL = 'Reklamsız'

/** The small line under a row: why it is off, or the uses left today, the Kaşe it pays while any is left, "Reklamsız" for VIP. */
export function adRowNote(row: AdPlacementRow): string {
  if (row.reason !== null) return row.reason
  const parts = [`${row.left}/${row.max} hak bugün`]
  if (row.paysKase && row.kaseLeft > 0) parts.push('+1 Kaşe')
  if (row.vipSkip) parts.push(AD_FREE_LABEL)
  return parts.join(' · ')
}
