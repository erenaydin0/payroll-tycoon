import { describe, expect, it } from 'vitest'
import { DAY_MS, MINUTE_MS, localDay, localWeek, localWeekStart } from '../game/clock'
import { CEREMONY_KASE } from '../goals/ceremony'
import { ACHIEVEMENTS } from './achievements'
import { KASE_ADS_PER_DAY } from './placements'
import { KASE_ITEMS, themeItemId } from './prices'
import { emptyWallet, isValidWallet, walletProblem, walletReducer, type Wallet, type WalletAction } from './wallet'

const apply = (wallet: Wallet, action: WalletAction): Wallet => {
  const result = walletReducer(wallet, action)
  if (!result.ok) throw new Error(result.refusal.code)
  return result.wallet
}
const code = (wallet: Wallet, action: WalletAction) => {
  const result = walletReducer(wallet, action)
  return result.ok ? 'OK' : result.refusal.code
}
const funded = (amount: number) => apply(emptyWallet(), { type: 'EARN', reason: 'purchase', amount, ref: 'test' })

describe('wallet reducer', () => {
  it('earns an achievement once, with its Kaşe and the time', () => {
    const tier = ACHIEVEMENTS.find((a) => a.id === 'clients-1')!
    const w = apply(emptyWallet(), { type: 'EARN', reason: 'achievement', id: tier.id, now: 1234 })
    expect([w.balance, w.earned, w.achievements[tier.id]]).toEqual([tier.kase, tier.kase, 1234])
    expect(code(w, { type: 'EARN', reason: 'achievement', id: tier.id, now: 99 })).toBe('ALREADY_EARNED')
    expect(code(w, { type: 'EARN', reason: 'achievement', id: 'nope', now: 1 })).toBe('UNKNOWN_ACHIEVEMENT')
    expect(code(w, { type: 'EARN', reason: 'achievement', id: 'rivals-1', now: 1 })).toBe('UNKNOWN_ACHIEVEMENT') // not built yet
  })

  it('pays ceremony Kaşe once per local week: the best rank, a better rank later pays the difference', () => {
    const week = localWeek(Date.UTC(2026, 11, 8, 12), 180)
    let w = apply(emptyWallet(), { type: 'EARN', reason: 'ceremony', rank: 3, week })
    expect([w.balance, w.ceremony]).toEqual([CEREMONY_KASE[2], { week, kase: CEREMONY_KASE[2] }])
    expect(code(w, { type: 'EARN', reason: 'ceremony', rank: 3, week })).toBe('CEREMONY_PAID') // a second ceremony that week
    expect(code(w, { type: 'EARN', reason: 'ceremony', rank: 5, week })).toBe('CEREMONY_PAID')
    expect(code(w, { type: 'EARN', reason: 'ceremony', rank: 1, week: week - 1 })).toBe('OK') // clock set back: same week, difference only
    w = apply(w, { type: 'EARN', reason: 'ceremony', rank: 1, week: week - 1 })
    expect([w.balance, w.ceremony]).toEqual([CEREMONY_KASE[0], { week, kase: CEREMONY_KASE[0] }])
    expect(code(w, { type: 'EARN', reason: 'ceremony', rank: 1, week })).toBe('CEREMONY_PAID')
    w = apply(w, { type: 'EARN', reason: 'ceremony', rank: 6, week: week + 1 }) // the next week pays again
    expect([w.balance, w.ceremony]).toEqual([CEREMONY_KASE[0] + CEREMONY_KASE[5], { week: week + 1, kase: CEREMONY_KASE[5] }])
    expect(code(w, { type: 'EARN', reason: 'ceremony', rank: 0, week })).toBe('BAD_CEREMONY')
  })

  it('local weeks start on Monday 00:00 local time', () => {
    const offset = 180
    const sundayLate = Date.UTC(2026, 11, 6, 20, 59) // Sunday 23:59 in Türkiye
    const mondayEarly = sundayLate + 2 * MINUTE_MS
    expect(localWeek(mondayEarly, offset)).toBe(localWeek(sundayLate, offset) + 1)
    expect(localWeek(Date.UTC(2026, 11, 13, 20, 59), offset)).toBe(localWeek(mondayEarly, offset)) // next Sunday 23:59
    expect(localWeekStart(localWeek(mondayEarly, offset), offset)).toBe(Date.UTC(2026, 11, 6, 21, 0))
    expect(localWeek(Date.UTC(2026, 11, 6, 22, 0), 0)).toBe(localWeek(sundayLate, offset)) // UTC still Sunday
  })

  it('pays at most six Kaşe-paying ads a local day; the next local day starts again', () => {
    const offset = 180 // Türkiye
    const beforeMidnight = Date.UTC(2026, 11, 8, 20, 59) // 23:59 local
    const day = localDay(beforeMidnight, offset)
    let w = emptyWallet()
    for (let i = 0; i < KASE_ADS_PER_DAY; i += 1) w = apply(w, { type: 'EARN', reason: 'ad', placement: 'week-skip', day })
    expect(w.balance).toBe(KASE_ADS_PER_DAY)
    expect(code(w, { type: 'EARN', reason: 'ad', placement: 'week-skip', day })).toBe('AD_KASE_LIMIT')
    expect(code(w, { type: 'EARN', reason: 'ad', placement: 'week-skip', day: day - 1 })).toBe('AD_KASE_LIMIT') // clock set back
    const nextDay = localDay(beforeMidnight + 2 * MINUTE_MS, offset)
    expect(nextDay).toBe(day + 1)
    w = apply(w, { type: 'EARN', reason: 'ad', placement: 'tea-round', day: nextDay })
    expect([w.balance, w.ads]).toEqual([KASE_ADS_PER_DAY + 1, { day: nextDay, kase: 1 }])
    expect(localDay(beforeMidnight + 2 * MINUTE_MS, 0)).toBe(Math.floor((beforeMidnight + 2 * MINUTE_MS) / DAY_MS)) // UTC still the 8th
  })

  it('ads that pay no Kaşe are refused here', () => {
    for (const placement of ['away-bonus', 'candidate-refresh', 'second-chance'] as const) {
      expect(code(emptyWallet(), { type: 'EARN', reason: 'ad', placement, day: 1 })).toBe('AD_NO_KASE')
    }
  })

  it('spends with a reason and an item; more than the balance is refused and nothing changes', () => {
    const w = funded(10)
    expect(walletReducer(w, { type: 'SPEND', reason: 'speed-up', itemId: 'finish-month', amount: 11 })).toEqual({ ok: false, wallet: w, refusal: expect.objectContaining({ code: 'NOT_ENOUGH_KASE' }) })
    const spent = apply(w, { type: 'SPEND', reason: 'speed-up', itemId: 'finish-month', amount: 10 })
    expect([spent.balance, spent.earned, spent.spent, spent.owned]).toEqual([0, 10, 10, []])
    expect(code(w, { type: 'SPEND', reason: 'service', itemId: 'prep-file', amount: 10 })).toBe('ITEM_UNAVAILABLE')
    expect(code(w, { type: 'SPEND', reason: 'service', itemId: 'cash', amount: 1 })).toBe('UNKNOWN_ITEM')
    expect(code(w, { type: 'SPEND', reason: 'service', itemId: 'finish-month', amount: 0 })).toBe('BAD_AMOUNT')
    expect(code(w, { type: 'SPEND', reason: 'service', itemId: 'finish-month', amount: -5 })).toBe('BAD_AMOUNT')
  })

  it('an unlock is owned once, bought or granted', () => {
    const id = themeItemId('gece')
    const w = apply(funded(500), { type: 'SPEND', reason: 'unlock', itemId: id, amount: 120 })
    expect(w.owned).toEqual([id])
    expect(code(w, { type: 'SPEND', reason: 'unlock', itemId: id, amount: 120 })).toBe('ALREADY_OWNED')
    expect(code(w, { type: 'GRANT_UNLOCK', itemId: id })).toBe('ALREADY_OWNED')
    expect(apply(emptyWallet(), { type: 'GRANT_UNLOCK', itemId: 'tekir-cat' }).owned).toEqual(['tekir-cat'])
    expect(code(emptyWallet(), { type: 'GRANT_UNLOCK', itemId: 'finish-month' })).toBe('UNKNOWN_ITEM') // a service is never owned
  })

  it('no reducer path makes the balance negative or breaks earned − spent', () => {
    let w = funded(7)
    const actions: WalletAction[] = [
      { type: 'SPEND', reason: 'speed-up', itemId: 'finish-month', amount: 3 },
      { type: 'SPEND', reason: 'speed-up', itemId: 'finish-month', amount: 5 },
      { type: 'SPEND', reason: 'speed-up', itemId: 'vacation', amount: 4 },
      { type: 'EARN', reason: 'ad', placement: 'week-skip', day: 3 },
      { type: 'SPEND', reason: 'speed-up', itemId: 'vacation', amount: 5 },
    ]
    for (const action of actions) {
      w = walletReducer(w, action).wallet
      expect(w.balance).toBeGreaterThanOrEqual(0)
      expect(isValidWallet(w)).toBe(true)
    }
    expect([w.balance, w.earned, w.spent]).toEqual([1, 8, 7])
  })
})

describe('wallet validator', () => {
  const good = (): Wallet => apply(apply(funded(200), { type: 'EARN', reason: 'ceremony', rank: 2, week: 2900 }), { type: 'EARN', reason: 'achievement', id: 'floor-1', now: 5 })

  it('accepts what the reducer makes and survives JSON', () => {
    expect(walletProblem(JSON.parse(JSON.stringify(good())))).toBeNull()
  })

  it('refuses unknown fields, broken arithmetic and impossible values', () => {
    const cases: [string, (w: Record<string, unknown>) => void][] = [
      ['extra field', (w) => { w.cash = 1 }],
      ['missing field', (w) => { delete w.ads }],
      ['version', (w) => { w.version = 1 }],
      ['negative balance', (w) => { w.balance = -1; w.spent = (w.earned as number) + 1 }],
      ['balance not earned − spent', (w) => { w.balance = (w.balance as number) + 1 }],
      ['fractional', (w) => { w.balance = 0.5 }],
      ['unknown achievement', (w) => { w.achievements = { nope: 1 } }],
      ['ceremony week', (w) => { w.ceremony = { week: -2, kase: 0 } }],
      ['ceremony amount', (w) => { w.ceremony = { week: 3, kase: 16 } }],
      ['ceremony paid before any week', (w) => { w.ceremony = { week: -1, kase: 5 } }],
      ['ceremony extra key', (w) => { w.ceremony = { week: 3, kase: 5, year: 1 } }],
      ['old per-year ledger', (w) => { delete w.ceremony; w.ceremonies = {} }],
      ['owned service', (w) => { w.owned = ['finish-month'] }],
      ['owned twice', (w) => { w.owned = ['theme:gece', 'theme:gece'] }],
      ['ads over the cap', (w) => { w.ads = { day: 4, kase: KASE_ADS_PER_DAY + 1 } }],
      ['ads extra key', (w) => { w.ads = { day: 4, kase: 1, skips: 0 } }],
    ]
    for (const [name, spoil] of cases) {
      const w = JSON.parse(JSON.stringify(good())) as Record<string, unknown>
      spoil(w)
      expect(walletProblem(w), name).not.toBeNull()
    }
  })
})

describe('Kaşe price table', () => {
  it('has unique ids, positive whole prices and says what an unbuilt row needs', () => {
    expect(new Set(KASE_ITEMS.map((i) => i.id)).size).toBe(KASE_ITEMS.length)
    for (const item of KASE_ITEMS) {
      expect(Number.isInteger(item.price) && item.price > 0, item.id).toBe(true)
      expect(item.available || !!item.needs, item.id).toBe(true)
    }
    expect(KASE_ITEMS.filter((i) => i.available).map((i) => i.id)).toEqual(['finish-month', 'vacation', 'theme:gece', 'theme:sepya', 'theme:nane', 'theme:gunbatimi',
      'reference-check', 'candidate-refresh', 'derya-fair', 'second-intern', 'headhunter', 'headhunter-epic', 'tekir', 'create:rare', 'create:epic', 'create:legendary'])
  })
})
