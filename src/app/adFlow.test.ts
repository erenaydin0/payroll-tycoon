/**
 * watchAd with the test ad provider (testAds.ts) and a fake clock: checked before showing, rewarded only on
 * 'rewarded', a dismissed or failed ad costs no allowance, VIP skips the ad, consent decides personalisation.
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from '../game'
import { AD_SKIPS_PER_DAY, HOUR_MS, MINUTE_MS } from '../game/clock'
import { startClock } from '../game/clockActions'
import { createPortfolio } from '../portfolio'
import { accountReducer, initAccount, type Account, type AccountAction } from '../account/accountReducer'
import { AD_REASONS, adPlacementsView } from '../account/adsView'
import { emptyWallet, walletReducer, type Wallet } from '../account/wallet'
import type { AdShowOptions } from '../platform/ads'
import type { AdConsent } from '../platform/consent'
import { createTestAds } from '../platform/testAds'
import { AD_TEXT, createAdWatcher } from './adFlow'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)

function begin(level: number): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const pf = createPortfolio(7, signed.month, signed.cash)
  return startClock({ ...signed, portfolio: { ...pf, level: level as 1 } }, T0)
}

function vipWallet(): Wallet {
  const r = walletReducer(emptyWallet(), { type: 'GRANT_PURCHASE', productId: 'vip', transactionId: 'vip-1', mode: 'restore' })
  if (!r.ok) throw new Error('vip')
  return r.wallet
}

function harness(level: number, wallet = emptyWallet(), answer: () => Promise<'rewarded' | 'dismissed'> = async () => 'rewarded', consent: AdConsent = 'unknown') {
  let account: Account = initAccount(begin(level), wallet)
  let now = T0 + 10 * MINUTE_MS
  const shown: { placement: string; options?: AdShowOptions }[] = []
  const test = createTestAds(() => answer())
  const ads = { ...test, show: (placement: string, options?: AdShowOptions) => { shown.push({ placement, options }); return test.show(placement) } }
  const dispatched: AccountAction[] = []
  const watchAd = createAdWatcher({
    ads,
    consent: () => consent,
    account: () => account,
    dispatch: (action) => { dispatched.push(action); account = accountReducer(account, action) },
    now: () => (now += 1000),
    utcOffset: () => 180,
  })
  return { watchAd, shown, dispatched, account: () => account, set: (next: Account) => { account = next }, at: () => now }
}

describe('watchAd', () => {
  it('a rewarded ad skips a week and pays 1 Kaşe; the allowance counts down to zero and then no ad is shown', async () => {
    const h = harness(2)
    for (let i = 0; i < AD_SKIPS_PER_DAY; i += 1) expect(await h.watchAd('week-skip')).toEqual({ status: 'rewarded', skipped: false })
    expect(h.account().wallet.ads.kase).toBe(AD_SKIPS_PER_DAY)
    expect(await h.watchAd('week-skip')).toEqual({ status: 'refused', message: AD_REASONS.skipLimit })
    expect(h.shown).toHaveLength(AD_SKIPS_PER_DAY)
  })

  it('a dismissed or failed ad gives nothing and uses no allowance', async () => {
    let answer: 'dismissed' | 'throw' = 'dismissed'
    const h = harness(2, emptyWallet(), async () => { if (answer === 'throw') throw new Error('sdk'); return answer })
    expect(await h.watchAd('week-skip')).toEqual({ status: 'dismissed', message: AD_TEXT.dismissed })
    answer = 'throw'
    expect(await h.watchAd('week-skip')).toEqual({ status: 'dismissed', message: AD_TEXT.dismissed }) // the test provider reports a crash as dismissed
    expect(h.dispatched).toEqual([])
    const row = adPlacementsView({ game: h.account().game, wallet: h.account().wallet, now: h.at(), utcOffset: 180 }).find((r) => r.id === 'week-skip')!
    expect([row.left, row.kaseLeft]).toEqual([AD_SKIPS_PER_DAY, 6])
  })

  it('an unavailable network gives nothing', async () => {
    const h = harness(2)
    const busyAds = createAdWatcher({ ads: { isAvailable: () => false, preload: async () => {}, show: async () => 'unavailable' }, consent: () => 'granted', account: h.account, dispatch: () => { throw new Error('no reward') }, now: () => T0 + MINUTE_MS, utcOffset: () => 0 })
    expect(await busyAds('week-skip')).toEqual({ status: 'unavailable', message: AD_TEXT.unavailable })
  })

  it('never in the garage, never for an unbuilt placement, never without a return summary: refused before showing', async () => {
    const garage = harness(1)
    expect(await garage.watchAd('week-skip')).toEqual({ status: 'refused', message: AD_REASONS.garage })
    const h = harness(2)
    expect(await h.watchAd('tea-round')).toEqual({ status: 'refused', message: AD_REASONS.notBuilt })
    expect(await h.watchAd('away-bonus')).toEqual({ status: 'refused', message: AD_REASONS.noSummary })
    expect(await h.watchAd('nope' as 'week-skip')).toEqual({ status: 'refused', message: AD_TEXT.unknown })
    expect([...garage.shown, ...h.shown]).toEqual([])
  })

  it('the return-summary 2× after a profitable absence, once a day', async () => {
    const h = harness(2)
    const back = accountReducer(accountReducer(h.account(), { type: 'APP_PAUSE', now: T0 + MINUTE_MS }), { type: 'APP_RESUME', now: T0 + 5 * HOUR_MS })
    // A forced second floor runs at a loss; make the absence profitable (the summary and the last month's net).
    const pf = back.game.portfolio!
    const last = pf.history.at(-1)!
    h.set({ ...back, game: { ...back.game, away: { ...back.game.away!, net: 1_000_000 }, portfolio: { ...pf, history: [...pf.history.slice(0, -1), { ...last, net: 2_000_000 }] } } })
    const cash = h.account().game.cash
    expect(await h.watchAd('away-bonus')).toEqual({ status: 'rewarded', skipped: false })
    expect(h.account().game.cash).toBe(cash + 1_000_000)
    expect(h.account().wallet.ads.kase).toBe(0) // the 2× pays TL only
    expect(await h.watchAd('away-bonus')).toEqual({ status: 'refused', message: AD_REASONS.bonusNone })
    expect(h.shown).toHaveLength(1)
  })

  it('VIP gets the reward without an ad, under the same caps', async () => {
    const h = harness(2, vipWallet())
    expect(await h.watchAd('week-skip')).toEqual({ status: 'rewarded', skipped: true })
    expect(h.shown).toEqual([])
    expect(h.account().wallet.ads.kase).toBe(1)
    for (let i = 1; i < AD_SKIPS_PER_DAY; i += 1) await h.watchAd('week-skip')
    expect((await h.watchAd('week-skip')).status).toBe('refused')
  })

  it('one ad at a time', async () => {
    let release: (value: 'rewarded') => void = () => {}
    const h = harness(2, emptyWallet(), () => new Promise((resolve) => { release = resolve }))
    const first = h.watchAd('week-skip')
    expect(await h.watchAd('week-skip')).toEqual({ status: 'busy', message: AD_TEXT.busy })
    release('rewarded')
    expect(await first).toEqual({ status: 'rewarded', skipped: false })
  })

  it('a personalised ad only with consent granted', async () => {
    for (const [consent, personalised] of [['unknown', false], ['denied', false], ['granted', true]] as const) {
      const h = harness(2, emptyWallet(), async () => 'rewarded', consent)
      await h.watchAd('week-skip')
      expect(h.shown[0].options).toEqual({ personalised })
    }
  })
})

describe('ad placement view', () => {
  it('lists every placement with uses left, the Kaşe left today and why one is off', () => {
    const h = harness(2)
    const rows = adPlacementsView({ game: h.account().game, wallet: h.account().wallet, now: T0 + 10 * MINUTE_MS, utcOffset: 180, isAdReady: () => false })
    expect(rows.map((r) => r.id)).toEqual(['week-skip', 'away-bonus', 'tea-round', 'bank-advance', 'candidate-refresh', 'second-chance'])
    expect(rows[0]).toEqual({ id: 'week-skip', name: 'Sayacı ileri sar', reward: 'Bir hafta ileri + 1 Kaşe', max: AD_SKIPS_PER_DAY, paysKase: true, kaseLeft: 6, vipSkip: false, available: false, left: AD_SKIPS_PER_DAY, reason: AD_REASONS.noAd })
    // VIP needs no ad, so the platform's readiness does not matter.
    const vip = adPlacementsView({ game: h.account().game, wallet: vipWallet(), now: T0 + 10 * MINUTE_MS, utcOffset: 180, isAdReady: () => false })
    expect(vip[0]).toMatchObject({ available: true, vipSkip: true, reason: null })
  })
})
