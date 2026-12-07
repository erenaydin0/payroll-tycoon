/**
 * The real-time clock with a fake clock: every test passes `now` itself, nothing waits for real time.
 * See docs/dev/TEST_STRATEJISI.md ("Sahte saatle test").
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameState } from './game'
import { startClock } from './game/clockActions'
import { PASSIVE_ACTIONS } from './game/reducer'
import {
  AD_SKIPS_PER_DAY, COFFEE_PERIOD_MS, DAY_MS, HOUR_MS, MINUTE_MS, MONTH_MS, OFFLINE_LIMIT_MS, OPENING_MONTHS_MS, VIP_OFFLINE_LIMIT_MS,
  VACATION_KASE, clockView, finishCost, monthLengthMs, weekLengthMs,
} from './game/clock'
import { MOVE_CAPACITY_PERCENT, createPortfolio, weekCapacityBudget } from './portfolio'
import { MODULE_IDS, NO_DEV, PROGRAM_POINTS } from './dev'
import { RESTRUCTURE_MONTHS, RESTRUCTURE_REPUTATION } from './portfolio/restructuring'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
const OPENING = OPENING_MONTHS_MS.reduce((a, b) => a + b, 0) // months 2-4 in the garage: 18 minutes

/** A signed contract with the clock started at `now` (seed picks the office's random world). */
function begin(seed = 7, now = T0): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return startClock({ ...signed, portfolio: createPortfolio(seed, signed.month, signed.cash) }, now)
}

const tick = (s: GameState, now: number) => gameReducer(s, { type: 'TICK', now })
const valid = (s: GameState) => {
  const checked = validateGameState(s)
  if (!checked.ok) throw new Error(`month ${s.month} week ${s.portfolio?.week}: ${checked.reason}`)
}

/** Small deterministic random numbers for the split points. */
function rng(seed: number) {
  let x = seed * 2654435761 % 4294967296 || 1
  return () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296 }
}

describe('clock: month lengths', () => {
  it('the first three garage months last 3, 5 and 10 minutes, then a month is one hour', () => {
    let s = begin()
    expect(s.month).toBe(2)
    expect(s.clock!.weekMs).toBe(OPENING_MONTHS_MS[0] / 4)
    s = tick(s, T0 + 3 * MINUTE_MS)
    expect([s.month, s.portfolio!.week, s.clock!.weekMs]).toEqual([3, 1, OPENING_MONTHS_MS[1] / 4])
    s = tick(s, T0 + 8 * MINUTE_MS)
    expect([s.month, s.portfolio!.week, s.clock!.weekMs]).toEqual([4, 1, OPENING_MONTHS_MS[2] / 4])
    s = tick(s, T0 + OPENING)
    expect([s.month, s.portfolio!.week, s.clock!.weekMs]).toEqual([5, 1, 15 * MINUTE_MS])
  })

  it('one hour is one month: four 15-minute ticks are four weeks', () => {
    let s = tick(begin(), T0 + OPENING)
    expect([s.month, s.portfolio!.week]).toEqual([5, 1])
    for (let w = 1; w <= 4; w += 1) {
      s = tick(s, T0 + OPENING + w * 15 * MINUTE_MS - 1)
      expect([s.month, s.portfolio!.week]).toEqual([5, w])
      s = tick(s, T0 + OPENING + w * 15 * MINUTE_MS)
      expect([s.month, s.portfolio!.week]).toEqual(w < 4 ? [5, w + 1] : [6, 1])
      valid(s)
    }
    expect(s.portfolio!.history.at(-1)!.month).toBe(5)
  })

  it('the payroll program, the own program with its modules and VIP shorten the month', () => {
    const pf = { level: 2 as const, program: false, dev: NO_DEV }
    expect(monthLengthMs(9, pf)).toBe(MONTH_MS)
    expect(monthLengthMs(9, { ...pf, program: true })).toBe(54 * MINUTE_MS)
    const own = { ...NO_DEV, started: true, points: PROGRAM_POINTS }
    expect(monthLengthMs(9, { ...pf, dev: own })).toBe(48 * MINUTE_MS)
    expect(monthLengthMs(9, { ...pf, program: true, dev: { ...own, modules: MODULE_IDS.slice(0, 2) } })).toBe(42 * MINUTE_MS)
    expect(monthLengthMs(9, pf, true)).toBe(45 * MINUTE_MS)
    expect(monthLengthMs(9, { ...pf, program: true }, true)).toBe(40.5 * MINUTE_MS)
    // The garage opening months are shortened the same way.
    expect(monthLengthMs(2, { ...pf, level: 1 }, true)).toBe(OPENING_MONTHS_MS[0] * 0.75)
    expect(weekLengthMs(9, pf)).toBe(15 * MINUTE_MS)
  })
})

describe('clock: determinism and safety', () => {
  it('TICK(t3) equals TICK(t1), TICK(t2), TICK(t3) on 20 seeds with random splits (present and away)', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const random = rng(seed)
      const end = T0 + OPENING + Math.floor((2 + random() * 4) * HOUR_MS)
      const base = seed % 2 === 0 ? gameReducer(begin(seed), { type: 'APP_PAUSE', now: T0 }) : begin(seed)
      const once = tick(base, end)
      const times = Array.from({ length: 6 }, () => T0 + Math.floor(random() * (end - T0))).sort((a, b) => a - b)
      const split = [...times, end].reduce(tick, base)
      expect(split, `seed ${seed}`).toEqual(once)
      valid(once)
    }
  })

  it('an earlier time changes nothing', () => {
    const s = tick(begin(), T0 + 30 * MINUTE_MS)
    expect(tick(s, T0 + 10 * MINUTE_MS)).toBe(s)
    expect(tick(s, s.clock!.lastTickAt)).toBe(s)
    const resumed = gameReducer(s, { type: 'APP_RESUME', now: T0 })
    expect([resumed.month, resumed.portfolio!.week, resumed.clock!.weekStartedAt]).toEqual([s.month, s.portfolio!.week, s.clock!.weekStartedAt])
  })

  it('the step actions are refused while the clock runs', () => {
    const s = begin()
    expect(gameReducer(s, { type: 'WORK_WEEK' }).feedback?.code).toBe('CLOCK_RUNNING')
    expect(gameReducer(s, { type: 'NEXT_MONTH' }).feedback?.code).toBe('CLOCK_RUNNING')
  })
})

describe('clock: away', () => {
  it('5 hours away closes 5 months with the orders and the event defaults, and summarises them', () => {
    const start = tick(begin(3), T0 + OPENING)
    const paused = gameReducer(start, { type: 'APP_PAUSE', now: T0 + OPENING })
    expect(paused.clock!.away).toBe(true)
    const back = gameReducer(paused, { type: 'APP_RESUME', now: T0 + OPENING + 5 * HOUR_MS })
    valid(back)
    expect(back.month).toBe(start.month + 5)
    expect(back.clock!.away).toBe(false)
    expect(back.away).toMatchObject({ months: 5, weeks: 20, fromMonth: start.month })
    expect(back.away!.net).toBe(back.portfolio!.history.slice(-5).reduce((sum, r) => sum + r.net, 0))
    // Cards that waited a week were answered with the default; one rolled at the last boundary may still be open.
    expect(back.away!.decisions.filter((d) => d.kind === 'event').length).toBeGreaterThan(0)
    const acked = gameReducer(back, { type: 'ACK_AWAY_SUMMARY' })
    expect(acked.away).toBeUndefined()
  })

  it('a killed app (no pause) counts the gap as time away on the next start', () => {
    const start = tick(begin(4), T0 + OPENING)
    const back = gameReducer(start, { type: 'APP_RESUME', now: T0 + OPENING + 2 * HOUR_MS })
    expect(back.month).toBe(start.month + 2)
    expect(back.away?.months).toBe(2)
  })

  it('30 hours away: 12 months, then the office is closed until the player returns', () => {
    const start = tick(begin(5), T0 + OPENING)
    const paused = gameReducer(start, { type: 'APP_PAUSE', now: T0 + OPENING })
    const later = tick(paused, T0 + OPENING + 30 * HOUR_MS)
    expect(later.month).toBe(start.month + 12)
    expect(clockView(later.clock!, later.portfolio!, T0 + OPENING + 30 * HOUR_MS).closed).toBe(true)
    // On return the clock is re-anchored: the closed time does not count, the current week goes on from where it stopped.
    const back = gameReducer(later, { type: 'APP_RESUME', now: T0 + OPENING + 30 * HOUR_MS })
    expect(back.month).toBe(start.month + 12)
    expect(clockView(back.clock!, back.portfolio!, T0 + OPENING + 30 * HOUR_MS).closed).toBe(false)
    expect(tick(back, T0 + OPENING + 31 * HOUR_MS).month).toBe(start.month + 13)
    expect(OFFLINE_LIMIT_MS).toBe(12 * HOUR_MS)
  })

  it('VIP keeps the office open for 24 hours (with its shorter months)', () => {
    const vip = gameReducer(tick(begin(5), T0 + OPENING), { type: 'SET_VIP', on: true })
    const paused = gameReducer(vip, { type: 'APP_PAUSE', now: T0 + OPENING })
    const later = tick(paused, T0 + OPENING + 30 * HOUR_MS)
    // Weeks already begun keep their length; every later month is 45 minutes: 24 hours hold about 31 months.
    expect(later.month - vip.month).toBeGreaterThan(24)
    expect(later.month - vip.month).toBeLessThanOrEqual(Math.ceil(VIP_OFFLINE_LIMIT_MS / (45 * MINUTE_MS)))
    expect(clockView(later.clock!, later.portfolio!, T0 + OPENING + 30 * HOUR_MS).closed).toBe(true)
    valid(later)
  })
})

describe('clock: presence and closing', () => {
  it('an acknowledgement the app sends by itself does not reopen a closed office; a real decision does', () => {
    const start = tick(begin(5), T0 + OPENING)
    const paused = gameReducer(start, { type: 'APP_PAUSE', now: T0 + OPENING })
    const closed = tick(paused, T0 + OPENING + 20 * HOUR_MS)
    const at = T0 + OPENING + 20 * HOUR_MS
    expect(clockView(closed.clock!, closed.portfolio!, at).closed).toBe(true)
    const noticed = { ...closed, payrollNotice: [{ id: closed.portfolio!.clients[0].id, from: 10, to: 11 }] }
    const acked = gameReducer(noticed, { type: 'ACK_PAYROLL_NOTICE' })
    expect(acked.payrollNotice).toBeUndefined()
    expect(acked.clock).toEqual(closed.clock)
    expect(clockView(acked.clock!, acked.portfolio!, at).closed).toBe(true)
    const decided = gameReducer(acked, { type: 'SET_TEA', level: 0 })
    expect(clockView(decided.clock!, decided.portfolio!, at).closed).toBe(false)
  })

  it('marking the ceremony as shown is passive too: the closed office stays closed', () => {
    const start = tick(begin(5), T0 + OPENING)
    const closed = tick(gameReducer(start, { type: 'APP_PAUSE', now: T0 + OPENING }), T0 + OPENING + 20 * HOUR_MS)
    const at = T0 + OPENING + 20 * HOUR_MS
    expect(PASSIVE_ACTIONS.has('ACK_CEREMONY')).toBe(true)
    const acked = gameReducer(closed, { type: 'ACK_CEREMONY' })
    expect(acked.clock).toEqual(closed.clock)
    expect(clockView(acked.clock!, acked.portfolio!, at).closed).toBe(true)
  })

  it('the return summary says when the office closed during the absence', () => {
    const start = tick(begin(5), T0 + OPENING)
    const paused = gameReducer(start, { type: 'APP_PAUSE', now: T0 + OPENING })
    const closesAt = paused.clock!.closesAt
    expect(closesAt).toBe(T0 + OPENING + OFFLINE_LIMIT_MS)
    // Several ticks past the limit keep the first closing time.
    const late = tick(tick(paused, T0 + OPENING + 13 * HOUR_MS), T0 + OPENING + 19 * HOUR_MS)
    const back = gameReducer(late, { type: 'APP_RESUME', now: T0 + OPENING + 20 * HOUR_MS })
    expect(back.away!.closedAt).toBe(closesAt)
    valid(back)
    // Back before the limit: the office never closed.
    const early = gameReducer(paused, { type: 'APP_RESUME', now: T0 + OPENING + 5 * HOUR_MS })
    expect(early.away!.closedAt).toBeUndefined()
    // A closing time before the summary began is not a valid save.
    expect(validateGameState({ ...back, away: { ...back.away!, closedAt: back.away!.since - 1 } }).ok).toBe(false)
  })
})

describe('clock: speed-ups', () => {
  it('coffee: garage only, one charge every 4 hours, at most two stored, one week forward', () => {
    let s = begin(6)
    const now = T0 + MINUTE_MS
    s = tick(s, now)
    const before = s.portfolio!.week
    s = gameReducer(s, { type: 'COFFEE_BREAK', now })
    expect(s.feedback?.code).toBe('COFFEE_BREAK')
    expect(s.portfolio!.week === before + 1 || s.month === 3).toBe(true)
    expect(gameReducer(s, { type: 'COFFEE_BREAK', now }).feedback?.code).toBe('NO_COFFEE')
    const refilled = gameReducer(s, { type: 'APP_RESUME', now: now + COFFEE_PERIOD_MS })
    expect(gameReducer(refilled, { type: 'COFFEE_BREAK', now: now + COFFEE_PERIOD_MS }).feedback?.code).toBe('COFFEE_BREAK')
    const full = gameReducer(s, { type: 'APP_RESUME', now: now + 3 * COFFEE_PERIOD_MS })
    const one = gameReducer(full, { type: 'COFFEE_BREAK', now: now + 3 * COFFEE_PERIOD_MS })
    const two = gameReducer(one, { type: 'COFFEE_BREAK', now: now + 3 * COFFEE_PERIOD_MS })
    expect([one.feedback?.code, two.feedback?.code]).toEqual(['COFFEE_BREAK', 'COFFEE_BREAK'])
    expect(gameReducer(two, { type: 'COFFEE_BREAK', now: now + 3 * COFFEE_PERIOD_MS }).feedback?.code).toBe('NO_COFFEE')
    const upstairs = { ...s, portfolio: { ...s.portfolio!, level: 2 as const } }
    expect(gameReducer(upstairs, { type: 'COFFEE_BREAK', now }).feedback?.code).toBe('COFFEE_GARAGE_ONLY')
  })

  it('ad skip: from the second floor, four a day, a new local day starts again', () => {
    const base = tick(begin(8), T0 + OPENING)
    const now = T0 + OPENING
    expect(gameReducer(base, { type: 'AD_SKIP', now }).feedback?.code).toBe('AD_LOCKED')
    let s: GameState = { ...base, portfolio: { ...base.portfolio!, level: 2 } }
    const weekOf = (x: GameState) => x.month * 4 + x.portfolio!.week
    const start = weekOf(s)
    for (let i = 0; i < AD_SKIPS_PER_DAY; i += 1) s = gameReducer(s, { type: 'AD_SKIP', now, utcOffset: 180 })
    expect(weekOf(s)).toBe(start + AD_SKIPS_PER_DAY)
    expect(gameReducer(s, { type: 'AD_SKIP', now, utcOffset: 180 }).feedback?.code).toBe('AD_LIMIT')
    // The next local midnight (UTC+3) resets the count.
    const midnight = (Math.floor((now + 180 * MINUTE_MS) / DAY_MS) + 1) * DAY_MS - 180 * MINUTE_MS
    const nextDay = gameReducer(s, { type: 'AD_SKIP', now: midnight, utcOffset: 180 })
    expect(nextDay.feedback?.code).toBe('AD_SKIP')
  })

  it('finishing the month costs one Kaşe per remaining week and needs that payment', () => {
    const s = tick(begin(9), T0 + OPENING + 20 * MINUTE_MS)
    expect(s.portfolio!.week).toBe(2)
    expect(finishCost(s.portfolio!)).toBe(3)
    expect(gameReducer(s, { type: 'FINISH_MONTH', kase: 2, now: T0 + OPENING + 20 * MINUTE_MS }).feedback?.code).toBe('NOT_PAID')
    const done = gameReducer(s, { type: 'FINISH_MONTH', kase: 3, now: T0 + OPENING + 20 * MINUTE_MS })
    expect([done.month, done.portfolio!.week]).toEqual([s.month + 1, 1])
    valid(done)
  })

  it('vacation freezes the clock for up to 7 days; ending it early starts the clock again', () => {
    const s = tick(begin(10), T0 + OPENING + 20 * MINUTE_MS)
    const now = T0 + OPENING + 20 * MINUTE_MS
    expect(gameReducer(s, { type: 'START_VACATION', days: 8, kase: VACATION_KASE, now }).feedback?.code).toBe('BAD_VACATION')
    const off = gameReducer(s, { type: 'START_VACATION', days: 3, kase: VACATION_KASE, now })
    const during = tick(off, now + 2 * DAY_MS)
    expect([during.month, during.portfolio!.week]).toEqual([s.month, s.portfolio!.week])
    expect(clockView(during.clock!, during.portfolio!, now + 2 * DAY_MS).vacation).toBe(true)
    // After the vacation the week goes on where it stopped (5 of 15 minutes were used).
    expect(tick(off, now + 3 * DAY_MS + 9 * MINUTE_MS).portfolio!.week).toBe(s.portfolio!.week)
    expect(tick(off, now + 3 * DAY_MS + 10 * MINUTE_MS).portfolio!.week).toBe(s.portfolio!.week + 1)
    const early = gameReducer(during, { type: 'END_VACATION', now: now + 2 * DAY_MS })
    expect(tick(early, now + 2 * DAY_MS + 10 * MINUTE_MS).portfolio!.week).toBe(s.portfolio!.week + 1)
  })

  it('the 2× return bonus pays at most one month of net once a day, never after a loss', () => {
    const start = tick(begin(11), T0 + OPENING)
    const back = gameReducer(gameReducer(start, { type: 'APP_PAUSE', now: T0 + OPENING }), { type: 'APP_RESUME', now: T0 + OPENING + 3 * HOUR_MS })
    const summary = back.away!
    const lastNet = back.portfolio!.history.at(-1)!.net
    const claimed = gameReducer(back, { type: 'CLAIM_AWAY_BONUS', now: T0 + OPENING + 3 * HOUR_MS })
    if (summary.net > 0 && lastNet > 0) {
      expect(claimed.cash - back.cash).toBe(Math.min(summary.net, lastNet))
      valid(claimed)
      expect(gameReducer(claimed, { type: 'CLAIM_AWAY_BONUS', now: T0 + OPENING + 3 * HOUR_MS }).feedback?.code).toBe('BONUS_USED_TODAY')
      // The month report shows it and the cash arithmetic holds through the close.
      const closed = tick(claimed, T0 + OPENING + 4 * HOUR_MS)
      valid(closed)
      expect(closed.portfolio!.history.some((r) => r.windfall === claimed.cash - back.cash)).toBe(true)
    } else expect(claimed.feedback?.code).toBe('NO_BONUS')
    const loss = gameReducer({ ...back, away: { ...summary, net: -1 } }, { type: 'CLAIM_AWAY_BONUS', now: T0 + OPENING + 3 * HOUR_MS })
    expect(loss.feedback?.code).toBe('NO_BONUS')
  })
})

describe('decisions at any time', () => {
  it('a mid-month hire is paid from the week they join; firing pays the worked weeks', () => {
    const s0 = tick(begin(12), T0 + OPENING + 20 * MINUTE_MS)
    const s = { ...s0, cash: s0.cash + 1_000_000_000, monthStartingCash: s0.monthStartingCash + 1_000_000_000, portfolio: { ...s0.portfolio!, level: 2 as const } }
    const hired = gameReducer(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id })
    const person = hired.portfolio!.employees.at(-1)!
    expect(person.joinedWeek).toBe(2)
    const fired = gameReducer(tick(hired, T0 + OPENING + 50 * MINUTE_MS), { type: 'FIRE_EMPLOYEE', employeeId: person.id })
    expect(fired.feedback?.message).toContain('2 haftanın maaşı')
  })

  it('a move takes the week in progress at half capacity', () => {
    const pf = begin(13).portfolio!
    const full = weekCapacityBudget(pf)
    expect(weekCapacityBudget({ ...pf, moveWeek: 1 })).toBe(Math.floor(full * MOVE_CAPACITY_PERCENT / 100))
    expect(weekCapacityBudget({ ...pf, week: 2, moveWeek: 1 })).toBe(weekCapacityBudget({ ...pf, week: 2 }))
  })
})

describe('restructuring', () => {
  it('three red closes restructure the company; the instalments are paid at the close and the game goes on', () => {
    let s = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    s = { ...s, cash: -200_000_000, monthStartingCash: -200_000_000, portfolio: createPortfolio(14, s.month, -200_000_000) }
    const month = (x: GameState) => {
      for (let w = 0; w < 4; w += 1) {
        x = x.portfolio!.event ? gameReducer(x, { type: 'RESOLVE_EVENT', choice: 'a' }) : x
        x = gameReducer(x, { type: 'WORK_WEEK' })
      }
      valid(x)
      return gameReducer(x, { type: 'NEXT_MONTH' })
    }
    let reputation = 0
    while (s.month < 10) { reputation = s.portfolio!.reputation; s = month(s) }
    expect(s.feedback?.code).toBe('RESTRUCTURED')
    const r = s.portfolio!.restructuring!
    expect(r.count).toBe(1)
    expect(r.debt).toBeGreaterThanOrEqual(200_000_000)
    expect(r.instalment).toBe(Math.ceil(r.debt / RESTRUCTURE_MONTHS))
    expect(s.cash).toBeGreaterThanOrEqual(0)
    expect(s.restructureNotice).toMatchObject({ month: 10, debt: r.debt })
    // The close itself moves reputation a little; the restructuring takes RESTRUCTURE_REPUTATION on top.
    expect(s.portfolio!.reputation).toBeLessThanOrEqual(Math.max(0, reputation + 5 - RESTRUCTURE_REPUTATION))
    valid(s)
    const next = month(s)
    const report = next.portfolio!.history.at(-1)!
    expect(report.debtPayment).toBe(r.instalment)
    expect(next.portfolio!.restructuring!.debt).toBe(r.debt - r.instalment)
    expect(next.phase).toBe('week')
    expect(gameReducer(next, { type: 'ACK_RESTRUCTURE' }).restructureNotice).toBeUndefined()
  })
})

describe('TICK only', () => {
  it('240 months with the default orders on 20 seeds: no stall and a valid state every month', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      let s = gameReducer(begin(seed * 31), { type: 'APP_PAUSE', now: T0 })
      let now = T0
      let last = s.month
      while (s.month < 242) {
        now += HOUR_MS
        // The player looks in twice a day without deciding anything, so the office never closes.
        s = now % (10 * HOUR_MS) === T0 % (10 * HOUR_MS) ? gameReducer(gameReducer(s, { type: 'APP_RESUME', now }), { type: 'APP_PAUSE', now }) : tick(s, now)
        expect(s.month, `seed ${seed}`).toBeGreaterThan(last)
        last = s.month
        valid(s)
      }
    }
  }, 120_000)
})
