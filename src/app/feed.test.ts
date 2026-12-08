/** The Gelişmeler feed and the time selectors, driven with a fake clock (see docs/dev/TEST_STRATEJISI.md). */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameAction, type GameState } from '../game'
import { HOUR_MS, MINUTE_MS, OPENING_MONTHS_MS } from '../game/clock'
import { startClock } from '../game/clockActions'
import { awayBonusOffer, coffeeStatus, defaultAfterText, leftText, timeStatus, waitingDecisions, weekSkipStatus } from '../game/timeView'
import { closeMonth, createPortfolio } from '../portfolio'
import { FEED_CAP, diffFeed, groupByMonth, recentDecisions, unreadCount } from './feed'
import { initShell, shellReducer, type Shell } from './shell'
import { emptyWallet } from '../account/wallet'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
const OPENING = OPENING_MONTHS_MS.reduce((a, b) => a + b, 0)

function begin(seed = 7): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return startClock({ ...signed, portfolio: createPortfolio(seed, signed.month, signed.cash) }, T0)
}

const run = (shell: Shell, ...actions: (GameAction | { type: 'FEED_READ' })[]) => actions.reduce(shellReducer, shell)

describe('time selectors', () => {
  it('show real minutes at any debug speed', () => {
    const s = begin()
    const at = T0 + 30_000 // half a minute into the 3-minute month
    expect(timeStatus(s, at)!.monthLeftMs).toBe(150_000)
    // 60x: the remaining 150 game seconds are two and a half real seconds.
    expect(timeStatus(s, at, 60)!.monthLeftMs).toBe(2500)
    expect(timeStatus(s, at)!.week).toBe(1)
    expect(timeStatus(s, T0 + 30_000)!.weekProgress).toBeCloseTo(30_000 / 45_000)
    expect(timeStatus({ ...s, clock: undefined }, at)).toBeNull()
  })

  it('formats durations', () => {
    expect(leftText(40_000)).toBe('40 sn')
    expect(leftText(12 * MINUTE_MS)).toBe('12 dk')
    expect(leftText(65 * MINUTE_MS)).toBe('1 sa 5 dk')
    expect(defaultAfterText(9 * MINUTE_MS)).toBe('Varsayılan 9 dk sonra uygulanır')
  })

  it('tell when a waiting card gets its default', () => {
    let s = begin(3)
    let at = T0 + OPENING
    s = gameReducer(s, { type: 'TICK', now: at })
    for (let i = 0; i < 40 && !s.portfolio!.event; i += 1) { at += 15 * MINUTE_MS; s = gameReducer(s, { type: 'TICK', now: at }) }
    expect(s.portfolio!.event).toBeTruthy()
    const [waiting] = waitingDecisions(s, at + 5 * MINUTE_MS)
    expect(waiting.kind).toBe('event')
    expect(waiting.leftMs).toBe(10 * MINUTE_MS)
  })

  it('offer the garage coffee and the floor-2 week skip, never both', () => {
    const s = begin()
    expect(coffeeStatus(s, T0)).toEqual({ stock: 1, max: 2, nextInMs: 4 * HOUR_MS })
    expect(weekSkipStatus(s, T0, 0)).toBeNull()
    const upstairs = { ...s, portfolio: { ...s.portfolio!, level: 2 as const } }
    expect(coffeeStatus(upstairs, T0)).toBeNull()
    expect(weekSkipStatus(upstairs, T0, 0)).toEqual({ left: 4, max: 4 })
  })

  it('hide the return bonus in the garage', () => {
    const s = { ...begin(), away: { since: T0, fromMonth: 2, weeks: 4, months: 1, net: 5000, delivered: 1, late: 0, gained: [], lost: [], decisions: [], bonus: false } }
    expect(awayBonusOffer(s, T0, 0)).toBe(0)
  })
})

describe('feed', () => {
  it('a month that closes while watching adds an unread close item with the numbers', () => {
    let shell = initShell(begin(), emptyWallet(), false)
    shell = run(shell, { type: 'TICK', now: T0 + OPENING_MONTHS_MS[0] })
    const close = shell.feed.items.find((item) => item.kind === 'close')!
    expect(close.text).toContain('Şubat kapandı')
    expect(close.figures!.net).toBe(shell.game.portfolio!.history.at(-1)!.net)
    expect(close.figures!.cash).toBe(shell.game.portfolio!.history.at(-1)!.endingCash)
    expect(unreadCount(shell.feed)).toBeGreaterThan(0)
    expect(shell.feed.announce?.kind).toBe('close')
    expect(unreadCount(run(shell, { type: 'FEED_READ' }).feed)).toBe(0)
  })

  it('a week inside a month adds nothing', () => {
    const shell = run(initShell(begin(), emptyWallet(), false), { type: 'TICK', now: T0 + 50_000 })
    expect(shell.feed.items).toEqual([])
    expect(shell.feed.announce).toBeNull()
  })

  it('time away is summarised on return, not itemised; acknowledging files it as read', () => {
    let shell = initShell(begin(3), emptyWallet(), false)
    shell = run(shell, { type: 'TICK', now: T0 + OPENING }, { type: 'APP_PAUSE', now: T0 + OPENING })
    const before = shell.feed.items.length
    shell = run(shell, { type: 'APP_RESUME', now: T0 + OPENING + 5 * HOUR_MS })
    expect(shell.game.away?.months).toBe(5)
    expect(shell.feed.items).toHaveLength(before)
    expect(shell.feed.closedAway).toBeNull()
    shell = run(shell, { type: 'ACK_AWAY_SUMMARY' })
    expect(shell.feed.items.find((item) => item.kind === 'away')!.text).toContain('Sen yokken 5 ay kapandı')
    expect(shell.feed.items.filter((item) => item.kind === 'away' || item.kind === 'decision').every((item) => !item.unread)).toBe(true)
    expect(recentDecisions(shell.feed, 3).length).toBeGreaterThan(0)
  })

  it('remembers that the office closed during a long absence until the summary is acknowledged', () => {
    let shell = initShell(begin(3), emptyWallet(), false)
    shell = run(shell, { type: 'TICK', now: T0 + OPENING }, { type: 'APP_PAUSE', now: T0 + OPENING })
    shell = run(shell, { type: 'APP_RESUME', now: T0 + OPENING + 20 * HOUR_MS })
    expect(shell.feed.closedAway).toBe(T0 + OPENING + 12 * HOUR_MS)
    expect(run(shell, { type: 'ACK_AWAY_SUMMARY' }).feed.closedAway).toBeNull()
  })

  it('a card that waited a week is reported as a decision the clock took', () => {
    let shell = initShell(begin(3), emptyWallet(), false)
    let at = T0 + OPENING
    shell = run(shell, { type: 'TICK', now: at })
    for (let i = 0; i < 60 && !shell.feed.items.some((item) => item.kind === 'decision'); i += 1) {
      at += 15 * MINUTE_MS
      shell = run(shell, { type: 'TICK', now: at })
    }
    expect(shell.feed.items.some((item) => item.kind === 'event')).toBe(true)
    expect(shell.feed.items.some((item) => item.kind === 'decision' && item.text.startsWith('Olay kartı bir hafta bekledi'))).toBe(true)
  })

  it('keeps the newest items only and groups them by month, newest first', () => {
    let shell = initShell(begin(3), emptyWallet(), false)
    let at = T0
    for (let i = 0; i < 400; i += 1) { at += 15 * MINUTE_MS; shell = run(shell, { type: 'TICK', now: at }) }
    expect(shell.feed.items.length).toBe(FEED_CAP)
    const groups = groupByMonth(shell.feed.items)
    expect(groups.map((g) => g.month)).toEqual([...groups.map((g) => g.month)].sort((a, b) => b - a))
    const ids = shell.feed.items.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('a loaded game starts an empty feed', () => {
    const shell = run(initShell(begin(), emptyWallet(), false), { type: 'TICK', now: T0 + OPENING_MONTHS_MS[0] })
    expect(shell.feed.items.length).toBeGreaterThan(0)
    expect(shellReducer(shell, { type: 'LOAD_STATE', state: begin() }).feed.items).toEqual([])
  })
})

describe('credit in the feed', () => {
  it('adds the credit lines of a close the player watched, as a warning when an instalment was missed', () => {
    const s = begin()
    const pf = s.portfolio!
    const closed = closeMonth(pf, s.month, s.cash).report
    const report = { ...closed, month: s.month, credit: { ...closed.credit!, missed: 1 } }
    const next = { ...s, portfolio: { ...pf, history: [...pf.history, report] } }
    const items = diffFeed(s, next, { type: 'WORK_WEEK' }).filter((item) => item.kind === 'credit')
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ tone: 'warning', month: s.month })
    expect(items[0].text).toMatch(/ödenemedi/)
    // A quiet close (nothing happened with credit) adds no line.
    const calm = { ...s, portfolio: { ...pf, history: [...pf.history, { ...closed, month: s.month, credit: { ...closed.credit!, missed: 0 } }] } }
    expect(diffFeed(s, calm, { type: 'WORK_WEEK' }).filter((item) => item.kind === 'credit')).toEqual([])
  })
})
