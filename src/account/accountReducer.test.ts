/**
 * The app-level reducer with a fake clock: paid actions are atomic, ads pay within the daily cap, and the account
 * collects ceremonies and achievements exactly once, also across a long unattended TICK.
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameState } from '../game'
import { startClock } from '../game/clockActions'
import { AD_SKIPS_PER_DAY, HOUR_MS, MINUTE_MS, OPENING_MONTHS_MS, VACATION_KASE, finishCost, localWeek, localWeekStart } from '../game/clock'
import { createPortfolio } from '../portfolio'
import { ceremonyKase } from '../goals/ceremony'
import { ACHIEVEMENTS } from './achievements'
import { accountReducer, initAccount, type Account, type AccountAction } from './accountReducer'
import { goalFacts } from './facts'
import { KASE_ADS_PER_DAY } from './placements'
import { ceremonyKaseWeek } from './selectors'
import { themeItemId } from './prices'
import { emptyWallet, walletReducer, type Wallet } from './wallet'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
const OPENING = OPENING_MONTHS_MS.reduce((a, b) => a + b, 0)

function begin(seed = 7, now = T0, level = 1): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const pf = createPortfolio(seed, signed.month, signed.cash)
  return startClock({ ...signed, portfolio: { ...pf, level: level as 1 } }, now)
}

function funded(amount: number): Wallet {
  // Test funds: a balance as if earned (real money only arrives through GRANT_PURCHASE with a receipt).
  return { ...emptyWallet(), balance: amount, earned: amount }
}

const run = (account: Account, ...actions: AccountAction[]) => actions.reduce(accountReducer, account)
const tierKase = (ids: readonly string[]) => ids.reduce((sum, id) => sum + ACHIEVEMENTS.find((a) => a.id === id)!.kase, 0)

describe('paid time actions', () => {
  const now = T0 + OPENING + 20 * MINUTE_MS

  it('finishing the month takes finishCost Kaşe and closes the month in the same step', () => {
    const start = initAccount(begin(9), funded(10))
    const cost = finishCost(gameReducer(start.game, { type: 'TICK', now }).portfolio!)
    const next = run(start, { type: 'BUY_FINISH_MONTH', now })
    expect(next.game.feedback?.code).toBe('MONTH_FINISHED')
    expect(next.game.month).toBe(gameReducer(start.game, { type: 'TICK', now }).month + 1)
    expect([next.wallet.spent, next.wallet.balance]).toEqual([cost, 10 - cost + tierKase(next.awarded)])
    expect(validateGameState(next.game).ok).toBe(true)
  })

  it('without enough Kaşe neither the game nor the wallet changes', () => {
    for (const action of [{ type: 'BUY_FINISH_MONTH', now }, { type: 'BUY_VACATION', now }] as const) {
      const start = initAccount(begin(9), funded(2))
      const next = run(start, action)
      expect(next.game).toBe(start.game)
      expect(next.wallet).toBe(start.wallet)
      expect(next.notice?.code).toBe('NOT_ENOUGH_KASE')
    }
  })

  it('a game refusal costs nothing (vacation already on, then finishing during it)', () => {
    const start = initAccount(begin(9), funded(200))
    const away = run(start, { type: 'BUY_VACATION', now })
    expect(away.game.feedback?.code).toBe('VACATION_STARTED')
    expect(away.wallet.spent).toBe(VACATION_KASE)
    const again = run(away, { type: 'BUY_VACATION', now: now + MINUTE_MS }, { type: 'BUY_FINISH_MONTH', now: now + 2 * MINUTE_MS })
    expect(again.wallet.spent).toBe(VACATION_KASE)
    expect(again.game.feedback?.code).toBe('ON_VACATION')
  })

  it('screens cannot send the paid actions to the game without a payment', () => {
    const s = gameReducer(begin(9), { type: 'TICK', now })
    expect(gameReducer(s, { type: 'FINISH_MONTH', now, kase: finishCost(s.portfolio!) - 1 }).feedback?.code).toBe('NOT_PAID')
    expect(gameReducer(s, { type: 'START_VACATION', now, days: 7, kase: 0 }).feedback?.code).toBe('NOT_PAID')
  })

  it('a step-mode game (no clock) refuses the purchase and keeps the Kaşe', () => {
    const start = initAccount(gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' }), funded(10))
    const next = run(start, { type: 'BUY_FINISH_MONTH', now })
    expect(next.wallet).toBe(start.wallet)
    expect(next.notice?.code).toBe('INVALID_PHASE')
  })
})

describe('rewarded ads', () => {
  it('a week skip pays 1 Kaşe; the account stops paying after six a local day while the game keeps its own limit', () => {
    let account = initAccount(begin(7, T0, 2), emptyWallet())
    const at = T0 + 10 * MINUTE_MS
    for (let i = 0; i < AD_SKIPS_PER_DAY; i += 1) account = run(account, { type: 'AD_REWARD', placement: 'week-skip', now: at + i, utcOffset: 180 })
    expect(account.wallet.ads.kase).toBe(AD_SKIPS_PER_DAY)
    expect(account.wallet.balance - tierKase(Object.keys(account.wallet.achievements))).toBe(AD_SKIPS_PER_DAY)
    const fifth = run(account, { type: 'AD_REWARD', placement: 'week-skip', now: at + 10, utcOffset: 180 })
    expect(fifth.game.feedback?.code).toBe('AD_LIMIT')
    expect(fifth.wallet).toBe(account.wallet)
  })

  it('the account cap is six across placements and days restart it', () => {
    let wallet = emptyWallet()
    const day = 20_000
    for (let i = 0; i < KASE_ADS_PER_DAY; i += 1) {
      const r = walletReducer(wallet, { type: 'EARN', reason: 'ad', placement: i % 2 ? 'tea-round' : 'week-skip', day })
      if (r.ok) wallet = r.wallet
    }
    expect(wallet.balance).toBe(KASE_ADS_PER_DAY)
    const now = (day + 1) * 24 * HOUR_MS + HOUR_MS
    const account = run(initAccount(begin(7, now - 5 * MINUTE_MS, 2), { ...wallet, ads: { day, kase: KASE_ADS_PER_DAY } }), { type: 'AD_REWARD', placement: 'week-skip', now })
    expect(account.wallet.ads).toEqual({ day: day + 1, kase: 1 })
  })

  it('the garage shows no ads, the 2× pays TL only, unbuilt placements are refused', () => {
    const garage = initAccount(begin(7), emptyWallet())
    expect(run(garage, { type: 'AD_REWARD', placement: 'week-skip', now: T0 + MINUTE_MS }).notice?.code).toBe('AD_LOCKED')
    expect(run(garage, { type: 'AD_REWARD', placement: 'tea-round', now: T0 + MINUTE_MS }).notice?.code).toBe('PLACEMENT_UNAVAILABLE')
    // Away five hours on the second floor, then the return-summary bonus.
    let account = initAccount(begin(7, T0, 2), emptyWallet())
    account = run(account, { type: 'APP_PAUSE', now: T0 + MINUTE_MS }, { type: 'APP_RESUME', now: T0 + 5 * HOUR_MS })
    const before = account
    account = run(account, { type: 'AD_REWARD', placement: 'away-bonus', now: T0 + 5 * HOUR_MS + 1000 })
    if (account.game.feedback?.code === 'AWAY_BONUS') expect(account.game.cash).toBeGreaterThan(before.game.cash)
    expect(account.wallet.ads).toEqual(before.wallet.ads)
  })
})

describe('unlocks', () => {
  it('a theme is bought once and Kaşe never turns into cash', () => {
    const start = initAccount(begin(), funded(300))
    const bought = run(start, { type: 'BUY_ITEM', itemId: themeItemId('gece') })
    expect(bought.wallet.owned).toEqual([themeItemId('gece')])
    expect(bought.wallet.balance).toBe(180)
    expect(bought.game).toBe(start.game)
    expect(run(bought, { type: 'BUY_ITEM', itemId: themeItemId('gece') }).notice?.code).toBe('ALREADY_OWNED')
    expect(run(bought, { type: 'BUY_ITEM', itemId: 'finish-month' }).notice?.code).toBe('NOT_AN_UNLOCK')
    expect(run(bought, { type: 'BUY_ITEM', itemId: 'tekir' }).notice?.code).toBe('ITEM_UNAVAILABLE')
  })
})

describe('achievements and ceremonies from the game', () => {
  it('a long unattended TICK awards every tier passed on the way exactly once, with the ceremony Kaşe', () => {
    let account = initAccount(begin(11), emptyWallet())
    account = run(account, { type: 'APP_PAUSE', now: T0 + 1000 })
    account = run(account, { type: 'TICK', now: T0 + 12 * HOUR_MS })
    const game = account.game
    expect(game.month).toBeGreaterThan(12) // a December closed while away
    const ceremony = game.career!.ceremonies.find((c) => c.year === 1)!
    expect(ceremony).toBeDefined()
    const earned = Object.keys(account.wallet.achievements)
    expect(earned.length).toBeGreaterThan(0)
    expect(account.awarded).toEqual(earned)
    // Every tier the records satisfy is held, and nothing more.
    const facts = goalFacts(game)
    for (const tier of ACHIEVEMENTS) if (tier.available && tier.fact && tier.fact !== 'nightOwl') expect(earned.includes(tier.id), tier.id).toBe(facts[tier.fact] >= tier.target)
    expect(account.wallet.balance).toBe(tierKase(earned) + ceremonyKase(ceremony.rank))
    const later = run(account, { type: 'APP_RESUME', now: T0 + 12 * HOUR_MS + 1000 }, { type: 'TICK', now: T0 + 12 * HOUR_MS + 2000 })
    expect(later.wallet.earned).toBe(account.wallet.earned)
    // Loading the same game again pays nothing twice.
    expect(run(later, { type: 'LOAD_STATE', state: game }).wallet.earned).toBe(account.wallet.earned)
  })

  it('the notice: ceremony first, then one summary line for three or more achievements', () => {
    let account = initAccount(begin(11), emptyWallet())
    account = run(account, { type: 'APP_PAUSE', now: T0 + 1000 })
    account = run(account, { type: 'TICK', now: T0 + 12 * HOUR_MS })
    expect(account.awarded.length).toBeGreaterThanOrEqual(3)
    const message = account.notice!.message
    expect(message).not.toContain('Başarım:')
    expect(message).toContain(`${account.awarded.length} başarım kazandın · +${tierKase(account.awarded)} Kaşe`)
    expect(message.split(' · ').length).toBeLessThanOrEqual(3)
    expect(message.indexOf('Yılın Bordrocusu')).toBeLessThan(message.indexOf('başarım kazandın'))
    expect(message.length).toBeLessThanOrEqual(70) // two lines at 360 px
    expect(account.notice!.code).toBe('KASE_EARNED')
  })

  it('the notice keeps the single texts for one or two achievements', () => {
    // A short unattended stretch earns only the first tiers: find a step that earned one or two.
    for (let step = 1; step <= 48; step += 1) {
      let account = initAccount(begin(11), emptyWallet())
      account = run(account, { type: 'APP_PAUSE', now: T0 + 1000 })
      account = run(account, { type: 'TICK', now: T0 + step * 15 * MINUTE_MS })
      if (account.awarded.length === 0 || account.awarded.length > 2) continue
      expect(account.notice!.message).toContain('Başarım: ')
      expect(account.notice!.message).not.toContain('başarım kazandın')
      expect((account.notice!.message.match(/Başarım:/g) ?? []).length).toBe(account.awarded.length)
      return
    }
    throw new Error('no 1-2 achievement step found')
  })

  it('ceremony Kaşe: once per local week, best rank of the step, difference for a better rank later', () => {
    // VIP keeps the office open 24 hours: one away TICK holds two Decembers.
    const vipWallet = walletReducer(emptyWallet(), { type: 'GRANT_PURCHASE', productId: 'vip', transactionId: 'vip-1', mode: 'restore' })
    if (!vipWallet.ok) throw new Error('vip')
    let account = run(initAccount(begin(11), vipWallet.wallet), { type: 'APP_PAUSE', now: T0 + 1000 }, { type: 'TICK', now: T0 + 23 * HOUR_MS, utcOffset: 180 })
    const held = account.game.career!.ceremonies
    expect(held.length).toBeGreaterThanOrEqual(2)
    const best = Math.min(...held.map((c) => c.rank))
    const week = localWeek(T0 + 23 * HOUR_MS, 180)
    expect(account.wallet.ceremony).toEqual({ week, kase: ceremonyKase(best) })
    expect(ceremonyKaseWeek(account.wallet, T0 + 23 * HOUR_MS, 180)).toMatchObject({ taken: true, paid: ceremonyKase(best), nextWeekAt: localWeekStart(week + 1, 180) })
    // A new game in the same week: its first ceremony pays only what a better rank adds.
    account = run(account, { type: 'LOAD_STATE', state: begin(5) })
    const before = account.wallet
    account = run(account, { type: 'APP_PAUSE', now: T0 + 24 * HOUR_MS }, { type: 'TICK', now: T0 + 36 * HOUR_MS - 1000, utcOffset: 180 })
    // VIP stays with the account across the new game (shorter months: this step may hold more than one ceremony).
    expect(account.game.vip).toBe(true)
    const rank = Math.min(...account.game.career!.ceremonies.map((c) => c.rank))
    const newTiers = Object.keys(account.wallet.achievements).filter((id) => !Object.hasOwn(before.achievements, id))
    expect(account.wallet.earned - before.earned - tierKase(newTiers)).toBe(Math.max(0, ceremonyKase(rank) - ceremonyKase(best)))
    expect(account.wallet.ceremony.kase).toBe(Math.max(ceremonyKase(rank), ceremonyKase(best)))
  })

  it('ceremony Kaşe: the next week pays again, a clock set back does not, step mode pays nothing', () => {
    const away = (wallet: Wallet) => run(initAccount(begin(11), wallet), { type: 'APP_PAUSE', now: T0 + 1000 }, { type: 'TICK', now: T0 + 12 * HOUR_MS, utcOffset: 180 })
    const week = localWeek(T0 + 12 * HOUR_MS, 180)
    const full = (w: number) => ({ ...funded(15), ceremony: { week: w, kase: 15 } })
    const fresh = away(emptyWallet())
    const rank = fresh.game.career!.ceremonies[0].rank
    expect(away(full(week - 1)).wallet.ceremony).toEqual({ week, kase: ceremonyKase(rank) }) // last week's payment does not count
    expect(away(full(week + 1)).wallet.ceremony).toEqual({ week: week + 1, kase: 15 }) // clock set back: same (later) week, paid
    expect(away(full(week)).wallet.earned).toBe(15 + tierKase(away(full(week)).awarded))
    // Step mode: a December closes with NEXT_MONTH (no `now`), no ceremony Kaşe.
    let account = initAccount(gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' }), emptyWallet())
    while (!account.game.career?.ceremonies.length) {
      account = run(account, account.game.phase === 'monthReport' ? { type: 'NEXT_MONTH' } : { type: 'WORK_WEEK' })
      if (account.game.portfolio?.event) account = run(account, { type: 'RESOLVE_EVENT', choice: 'a' })
    }
    expect(account.wallet.ceremony).toEqual({ week: -1, kase: 0 })
  })

  it('a tier passed and lost again (a broken streak) still counts', () => {
    const game = begin()
    const facts = goalFacts({ ...game, career: { onTime: 0, errorFree: 0, best: { ...goalFacts(game), onTime: 6 }, ceremonies: [], seen: 0 } })
    expect(facts.onTime).toBe(6)
  })

  it('"Gece kuşu": a month close watched at 3 a.m. local time, not while away', () => {
    const night = Date.UTC(2026, 0, 5, 0, 0) // 03:00 in Türkiye
    const close = night + OPENING_MONTHS_MS[0]
    const watched = run(initAccount(begin(7, night), emptyWallet()), { type: 'TICK', now: close, utcOffset: 180 })
    expect(watched.game.month).toBe(3)
    expect(watched.wallet.achievements['nightowl-1']).toBe(close)
    expect(run(initAccount(begin(7, night), emptyWallet()), { type: 'TICK', now: close, utcOffset: 0 }).wallet.achievements['nightowl-1']).toBeUndefined()
    const away = run(initAccount(begin(7, night), emptyWallet()), { type: 'APP_PAUSE', now: night + 1 }, { type: 'APP_RESUME', now: close + 1 })
    expect(away.game.month).toBe(3)
    expect(away.wallet.achievements['nightowl-1']).toBeUndefined()
  })

  it('the 5th client is rewarded at signing, not a month later', () => {
    const game = begin()
    const pf = game.portfolio!
    const five = { ...game, portfolio: { ...pf, clients: Array.from({ length: 5 }, (_, i) => ({ ...pf.clients[0], id: `${pf.clients[0].id}-${i}` })) } }
    const account = run(initAccount(game, emptyWallet()), { type: 'LOAD_STATE', state: five })
    expect(account.awarded).toContain('clients-1')
  })
})

describe('VIP from the wallet', () => {
  const grant = (productId: string, transactionId: string, mode: 'purchase' | 'restore' = 'purchase'): AccountAction => ({ type: 'GRANT_PURCHASE', receipt: { productId, transactionId }, mode })

  it('a VIP purchase turns the game flag on in the same step, with a toast; the same receipt again does nothing', () => {
    const start = initAccount(begin(7, T0, 2), emptyWallet())
    expect(start.game.vip).toBeUndefined()
    const bought = run(start, grant('vip', 't1'))
    expect([bought.game.vip, bought.wallet.balance, bought.notice]).toEqual([true, 450, { kind: 'success', code: 'PURCHASED', message: 'VIP açıldı. +450 Kaşe' }])
    expect(validateGameState(bought.game).ok).toBe(true)
    const again = run(bought, grant('vip', 't1'))
    expect(again.wallet).toBe(bought.wallet)
    expect(again.notice).toBeNull()
  })

  it('a screen cannot switch VIP on or off', () => {
    const plain = initAccount(begin(), emptyWallet())
    expect(run(plain, { type: 'SET_VIP', on: true }).game.vip).toBeUndefined()
    const vip = run(plain, grant('vip', 't1', 'restore'))
    expect(run(vip, { type: 'SET_VIP', on: false }).game.vip).toBe(true)
  })

  it('a new game, a restore point or an imported save follows the wallet: VIP is neither lost nor faked', () => {
    const vip = run(initAccount(begin(), emptyWallet()), grant('vip', 't1', 'restore'))
    expect(vip.notice?.message).toBe('Reklamsız Ofis VIP geri yüklendi.')
    expect(run(vip, { type: 'LOAD_STATE', state: createInitialState() }).game.vip).toBe(true)
    const faked = gameReducer(begin(5), { type: 'SET_VIP', on: true })
    expect(run(initAccount(begin(), emptyWallet()), { type: 'LOAD_STATE', state: faked }).game.vip).toBeUndefined()
    expect(initAccount(faked, emptyWallet()).game.vip).toBeUndefined()
    expect(initAccount(begin(), vip.wallet).game.vip).toBe(true)
  })

  it('VIP effects of the core apply: a 24-hour office and shorter months from the next week', () => {
    const vip = run(initAccount(begin(7, T0, 2), emptyWallet()), grant('vip', 't1'))
    const plain = initAccount(begin(7, T0, 2), emptyWallet())
    const at = T0 + 2 * HOUR_MS
    const a = run(vip, { type: 'TICK', now: at }, { type: 'APP_RESUME', now: at }) // the player is back: the office limit is set again
    const b = run(plain, { type: 'TICK', now: at }, { type: 'APP_RESUME', now: at }) // the player is back: the office limit is set again
    expect(a.game.clock!.weekMs).toBeLessThan(b.game.clock!.weekMs)
    expect(a.game.clock!.closesAt - b.game.clock!.closesAt).toBe(12 * HOUR_MS)
  })
})

