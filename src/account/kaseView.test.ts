import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer } from '../game'
import { startClock } from '../game/clockActions'
import { DAY_MS, MINUTE_MS, VACATION_KASE, finishCost, localWeek } from '../game/clock'
import { createPortfolio } from '../portfolio'
import { ceremonyReward, kaseShelf, shortKaseText, themeOffer, timeKaseView } from './kaseView'
import { CEREMONY_KASE_TAKEN } from './selectors'
import { THEME_KASE, themeItemId } from './prices'
import { emptyWallet, walletReducer, type Wallet } from './wallet'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
const funded = (amount: number): Wallet => {
  const r = walletReducer(emptyWallet(), { type: 'EARN', reason: 'purchase', amount, ref: 'test' })
  if (!r.ok) throw new Error('fund')
  return r.wallet
}
function running() {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return startClock({ ...signed, portfolio: createPortfolio(7, signed.month, signed.cash) }, T0)
}

describe('timeKaseView', () => {
  it('is null without a clock', () => {
    expect(timeKaseView(createInitialState(), emptyWallet())).toBeNull()
  })

  it('says how many Kaşe are missing, with the real prices', () => {
    const game = running()
    const price = finishCost(game.portfolio!)
    const view = timeKaseView(game, funded(3))!
    expect(view.finish).toEqual({ price, usable: false, reason: shortKaseText(price, 3) })
    expect(view.vacation.reason).toBe(shortKaseText(VACATION_KASE, 3))
    expect(view.vacationUntil).toBeNull()
  })

  it('opens both rows with enough Kaşe', () => {
    const view = timeKaseView(running(), funded(500))!
    expect([view.finish.usable, view.vacation.usable]).toEqual([true, true])
  })

  it('on vacation: finishing is refused, the end time is given', () => {
    const next = gameReducer(running(), { type: 'START_VACATION', now: T0 + MINUTE_MS, days: 7, kase: VACATION_KASE })
    const view = timeKaseView(next, funded(500))!
    expect(view.vacationUntil).toBe(T0 + MINUTE_MS + 7 * DAY_MS)
    expect(view.finish).toMatchObject({ usable: false, reason: 'Tatildeyken saat ileri sarılmaz.' })
  })
})

describe('kaseShelf', () => {
  it('lists only rows that exist: the time actions and the paid themes', () => {
    const shelf = kaseShelf(emptyWallet())
    expect(shelf.unlocks.map((r) => r.id).sort()).toEqual(Object.keys(THEME_KASE).map(themeItemId).sort())
    expect(shelf.services.map((r) => r.id).sort()).toEqual(['finish-month', 'vacation'])
  })
})

describe('themeOffer', () => {
  it('the default theme is free and owned', () => {
    expect(themeOffer(emptyWallet(), 'varsayilan', true)).toMatchObject({ owned: true, price: null })
  })
  it('a locked theme shows the price and, when short, the reason', () => {
    expect(themeOffer(funded(10), 'gece', false)).toEqual({ itemId: 'theme:gece', owned: false, price: THEME_KASE.gece, affordable: false, reason: shortKaseText(THEME_KASE.gece, 10) })
    expect(themeOffer(funded(THEME_KASE.gece), 'gece', false)).toMatchObject({ affordable: true, reason: null })
  })
  it('an owned theme has no buy offer', () => {
    const owned = { ...funded(500), owned: ['theme:gece'] }
    expect(themeOffer(owned, 'gece', false)).toMatchObject({ owned: true, affordable: false, reason: null })
  })
})

describe('ceremonyReward', () => {
  it('shows the rank reward while the week is open, then says it was taken', () => {
    expect(ceremonyReward(emptyWallet(), { kase: 12 }, T0)).toEqual({ kind: 'reward', kase: 12 })
    const paid = { ...emptyWallet(), ceremony: { week: localWeek(T0, 0), kase: 12 } }
    const result = ceremonyReward(paid, { kase: 12 }, T0)
    expect(result.kind === 'taken' && result.text).toBe(CEREMONY_KASE_TAKEN)
  })
})
