/**
 * Rewarded ads, one entry point (G1b): `createAdWatcher(deps)` returns `watchAd(placement)`. Plain async code with
 * injected dependencies (adFlow.test.ts), so the rules hold without React or an ad SDK:
 * - the placement must be built, unlocked (never in the garage) and under its daily cap BEFORE an ad is shown
 *   (adPlacementRow, the same view the button renders from);
 * - VIP gets the reward without an ad;
 * - only 'rewarded' from the provider dispatches `AD_REWARD`; a closed-early or failed ad gives nothing and uses no
 *   daily allowance (the caps count rewards, not attempts);
 * - a personalised ad is requested only with consent 'granted' (platform/consent.ts); otherwise non-personalised.
 * One ad at a time: a second press while an ad plays is refused.
 */
import type { AccountDispatch } from '../account/accountReducer'
import { adPlacementRow } from '../account/adsView'
import { isAdPlacementId, type AdPlacementId } from '../account/placements'
import { hasVip, type Wallet } from '../account/wallet'
import type { GameState } from '../game'
import type { AdConsent } from '../platform/consent'
import type { Ads } from '../platform/ads'

export interface AdDeps {
  ads: Ads
  consent: () => AdConsent
  /** The account now (the shell's game and wallet). */
  account: () => { game: GameState; wallet: Wallet }
  dispatch: AccountDispatch
  now: () => number
  utcOffset: () => number
}

export const AD_TEXT = {
  dismissed: 'Reklam yarıda kaldı; ödül verilmedi.',
  unavailable: 'Şu an reklam yok. Biraz sonra yeniden dene.',
  busy: 'Bir reklam zaten oynuyor.',
  unknown: 'Böyle bir reklam noktası yok.',
} as const

export type AdOutcome =
  | { status: 'rewarded'; skipped: boolean } // skipped: VIP, no ad was shown; the account's notice says what was paid
  | { status: 'refused'; message: string } // checked before showing: not built, garage, cap, no summary
  | { status: 'dismissed' | 'unavailable' | 'busy'; message: string }

export function createAdWatcher(deps: AdDeps): (placement: AdPlacementId) => Promise<AdOutcome> {
  let showing = false
  return async (placement) => {
    if (!isAdPlacementId(placement)) return { status: 'refused', message: AD_TEXT.unknown }
    if (showing) return { status: 'busy', message: AD_TEXT.busy }
    const { game, wallet } = deps.account()
    const row = adPlacementRow(placement, { game, wallet, now: deps.now(), utcOffset: deps.utcOffset() })
    if (!row.available) return { status: 'refused', message: row.reason ?? AD_TEXT.unavailable }
    const reward = () => deps.dispatch({ type: 'AD_REWARD', placement, now: deps.now(), utcOffset: deps.utcOffset() })
    if (hasVip(wallet)) {
      reward()
      return { status: 'rewarded', skipped: true }
    }
    showing = true
    try {
      const result = await deps.ads.show(placement, { personalised: deps.consent() === 'granted' })
      if (result === 'rewarded') {
        reward()
        return { status: 'rewarded', skipped: false }
      }
      return result === 'dismissed' ? { status: 'dismissed', message: AD_TEXT.dismissed } : { status: 'unavailable', message: AD_TEXT.unavailable }
    } catch {
      return { status: 'unavailable', message: AD_TEXT.unavailable }
    } finally {
      showing = false
    }
  }
}
