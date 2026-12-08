/** What an ad row says and when a screen draws it (adsView.ts): no provider, VIP, caps, Kaşe allowance. */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from '../game'
import { AD_SKIPS_PER_DAY, MINUTE_MS } from '../game/clock'
import { startClock } from '../game/clockActions'
import { createPortfolio } from '../portfolio'
import { AD_FREE_LABEL, AD_REASONS, adPlacementRow, adRowNote, adRowShown } from './adsView'
import { KASE_ADS_PER_DAY } from './placements'
import { emptyWallet, walletReducer, type Wallet } from './wallet'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
const NOW = T0 + 10 * MINUTE_MS

function begin(level: number): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const pf = createPortfolio(7, signed.month, signed.cash)
  return startClock({ ...signed, portfolio: { ...pf, level: level as 1 } }, T0)
}

function vip(): Wallet {
  const r = walletReducer(emptyWallet(), { type: 'GRANT_PURCHASE', productId: 'vip', transactionId: 'vip-1', mode: 'restore' })
  if (!r.ok) throw new Error('vip')
  return r.wallet
}

const input = (game: GameState, wallet: Wallet, ready = true) => ({ game, wallet, now: NOW, utcOffset: 180, isAdReady: () => ready })

describe('adRowShown', () => {
  it('draws nothing without an ad network, except for VIP', () => {
    const row = adPlacementRow('week-skip', input(begin(2), emptyWallet()))
    expect(adRowShown(row, false)).toBe(false)
    expect(adRowShown(row, true)).toBe(true)
    const vipRow = adPlacementRow('week-skip', input(begin(2), vip()))
    expect(adRowShown(vipRow, false)).toBe(true)
  })

  it('never draws the garage row, a stopped clock or an unbuilt placement', () => {
    expect(adRowShown(adPlacementRow('week-skip', input(begin(1), emptyWallet())), true)).toBe(false)
    expect(adRowShown(adPlacementRow('tea-round', input(begin(2), emptyWallet())), true)).toBe(false)
    expect(adRowShown(adPlacementRow('away-bonus', input(begin(2), emptyWallet())), true)).toBe(false) // no summary open
  })

  it('draws a row that only waits: no ad loaded', () => {
    const row = adPlacementRow('week-skip', input(begin(2), emptyWallet(), false))
    expect(row.reason).toBe(AD_REASONS.noAd)
    expect(adRowShown(row, true)).toBe(true)
    expect(row.available).toBe(false)
  })
})

describe('second-chance row', () => {
  const walked = (game: GameState): GameState => {
    const pf = game.portfolio!
    return { ...game, portfolio: { ...pf, sales: { ...pf.sales, lastWalk: { id: 'x', kind: 'new', stamp: 1, deck: [], moves: [] } } } }
  }

  it('needs a walk-away to bring back, and not the away summary', () => {
    const none = adPlacementRow('second-chance', input(begin(2), emptyWallet()))
    expect(none.available).toBe(false)
    expect(none.reason).toBe(AD_REASONS.noWalk)
    const row = adPlacementRow('second-chance', input(walked(begin(2)), emptyWallet()))
    expect(row.available).toBe(true)
    expect(adRowShown(row, true)).toBe(true)
    expect(adRowShown(row, false)).toBe(false) // no ad network: hidden
  })

  it('shows for VIP without an ad network, and waits when no ad is loaded', () => {
    expect(adRowShown(adPlacementRow('second-chance', input(walked(begin(2)), vip())), false)).toBe(true)
    const waiting = adPlacementRow('second-chance', input(walked(begin(2)), emptyWallet(), false))
    expect(waiting.reason).toBe(AD_REASONS.noAd)
    expect(adRowShown(waiting, true)).toBe(true)
  })
})

describe('adRowNote', () => {
  it('lists the uses left, the Kaşe while the allowance lasts, and "Reklamsız" for VIP', () => {
    const row = adPlacementRow('week-skip', input(begin(2), emptyWallet()))
    expect(adRowNote(row)).toBe(`${AD_SKIPS_PER_DAY}/${AD_SKIPS_PER_DAY} hak bugün · +1 Kaşe`)
    expect(adRowNote(adPlacementRow('week-skip', input(begin(2), vip())))).toBe(`${AD_SKIPS_PER_DAY}/${AD_SKIPS_PER_DAY} hak bugün · +1 Kaşe · ${AD_FREE_LABEL}`)
  })

  it('drops "+1 Kaşe" once the day\'s Kaşe ads are paid', () => {
    const spent: Wallet = { ...emptyWallet(), ads: { day: Math.floor((NOW + 180 * MINUTE_MS) / (24 * 60 * MINUTE_MS)), kase: KASE_ADS_PER_DAY } }
    const row = adPlacementRow('week-skip', input(begin(2), spent))
    expect(row.kaseLeft).toBe(0)
    expect(adRowNote(row)).toBe(`${AD_SKIPS_PER_DAY}/${AD_SKIPS_PER_DAY} hak bugün`)
  })

  it('says why a row is off', () => {
    expect(adRowNote(adPlacementRow('week-skip', input(begin(1), emptyWallet())))).toBe(AD_REASONS.garage)
  })
})
