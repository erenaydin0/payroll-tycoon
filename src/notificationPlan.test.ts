/**
 * The notification planner: it runs the real reducer forward, so every expectation is checked against an independent
 * replay of the same absence (APP_PAUSE, then TICK), with the fake clock style of clock.test.ts.
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from './game'
import { startClock } from './game/clockActions'
import { DAY_MS, HOUR_MS, MINUTE_MS, OPENING_MONTHS_MS, VACATION_KASE } from './game/clock'
import { DEFAULT_PREFS, type NotificationKind, type NotificationPrefs } from './game/notificationPrefs'
import { CLOSING_LEAD_MS, MAX_PER_ABSENCE, NOTIFICATION_IDS, planNotifications, quietShift, type PlannedNotification } from './game/notificationPlan'
import { CLIENT_CATALOG, createPortfolio, newClient } from './portfolio'
import { scenario } from '../tools/screens/scenario'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
const OPENING = OPENING_MONTHS_MS.reduce((a, b) => a + b, 0)
const ALL: NotificationPrefs = { ...DEFAULT_PREFS, master: true }
const only = (kind: NotificationKind): NotificationPrefs => ({ master: true, closing: false, summary: false, trouble: false, milestone: false, [kind]: true })

function begin(seed = 7, now = T0): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return startClock({ ...signed, portfolio: createPortfolio(seed, signed.month, signed.cash) }, now)
}

const tick = (s: GameState, now: number) => gameReducer(s, { type: 'TICK', now })

/** A player who has just closed the third garage month (month 5, one-hour months) at `T0 + OPENING`. */
const settled = (seed = 7): GameState => tick(begin(seed), T0 + OPENING)
const NOW = T0 + OPENING

/** The absence replayed without the planner: pause at `now`, tick to `until`, read the away summary. */
function replay(state: GameState, now: number, until: number) {
  const { away: _earlier, ...paused } = gameReducer(state, { type: 'APP_PAUSE', now })
  const after = tick(paused, until)
  return { after, closesAt: paused.clock!.closesAt, away: after.away }
}

const byKind = (plan: PlannedNotification[], kind: NotificationKind) => plan.find((item) => item.id === NOTIFICATION_IDS[kind])
const kinds = (plan: PlannedNotification[]) => plan.map((item) => (Object.keys(NOTIFICATION_IDS) as NotificationKind[]).find((kind) => NOTIFICATION_IDS[kind] === item.id))

/** Advances a player who is present, 15 minutes at a time, until `month` has begun. */
function playUntilMonth(state: GameState, month: number, from: number): { state: GameState; at: number } {
  let s = state
  let at = from
  // The player looks in once an hour (a TICK alone would let the office close after 12 hours without a visit).
  while (s.month < month) {
    s = gameReducer(s, { type: 'APP_PAUSE', now: at })
    at += HOUR_MS
    s = gameReducer(gameReducer(s, { type: 'APP_RESUME', now: at }), { type: 'ACK_AWAY_SUMMARY' })
  }
  return { state: s, at }
}

/** The device offset that makes `at` 09:30 local, so closing (20:30) and summary (21:30) are not in the quiet hours. */
const daytime = (at: number) => () => ((9.5 * HOUR_MS - (at % DAY_MS) + DAY_MS) % DAY_MS) / MINUTE_MS

describe('planner: when nothing is planned', () => {
  it('master off, or every kind off, plans nothing', () => {
    const s = settled()
    expect(planNotifications(s, NOW, DEFAULT_PREFS)).toEqual([])
    expect(planNotifications(s, NOW, { ...ALL, closing: false, summary: false, trouble: false, milestone: false })).toEqual([])
  })

  it('a game without a running clock plans nothing', () => {
    const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    expect(planNotifications(signed, NOW, ALL)).toEqual([])
    expect(planNotifications(createInitialState(), NOW, ALL)).toEqual([])
  })

  it('the three short garage months plan nothing; the first one-hour month plans', () => {
    let s = begin()
    expect(s.month).toBe(2)
    expect(planNotifications(s, T0, ALL)).toEqual([])
    s = tick(s, T0 + 3 * MINUTE_MS)
    expect(s.month).toBe(3)
    expect(planNotifications(s, T0 + 3 * MINUTE_MS, ALL)).toEqual([])
    s = tick(s, T0 + 8 * MINUTE_MS)
    expect(s.month).toBe(4)
    expect(planNotifications(s, T0 + 8 * MINUTE_MS, ALL)).toEqual([])
    s = tick(s, NOW)
    expect(s.month).toBe(5)
    expect(planNotifications(s, NOW, ALL).length).toBeGreaterThan(0)
  })

  it('a vacation plans nothing', () => {
    const away = gameReducer(settled(), { type: 'START_VACATION', now: NOW, days: 3, kase: VACATION_KASE })
    expect(away.clock!.vacationUntil).toBeDefined()
    expect(planNotifications(away, NOW, ALL)).toEqual([])
  })

  it('an office that closed while the player was away is planned from the pause: the pause is a visit and reopens it', () => {
    const closed = tick(gameReducer(settled(), { type: 'APP_PAUSE', now: NOW }), NOW + 13 * HOUR_MS)
    const at = NOW + 13 * HOUR_MS
    const plan = planNotifications(closed, at, only('summary'))
    expect(plan).toHaveLength(1)
    expect(plan[0].at).toBe(at + 12 * HOUR_MS)
  })
})

describe('planner: the kinds', () => {
  it('summary: one notification when the office closes, with the months and the net of the replayed absence', () => {
    const s = settled()
    const plan = planNotifications(s, NOW, only('summary'))
    const { closesAt, away } = replay(s, NOW, NOW + 12 * HOUR_MS)
    expect(plan).toHaveLength(1)
    expect(plan[0]).toMatchObject({ id: NOTIFICATION_IDS.summary, at: closesAt, title: 'Ofis kapandı' })
    expect(closesAt).toBe(NOW + 12 * HOUR_MS)
    expect(away!.months).toBeGreaterThanOrEqual(11)
    expect(plan[0].body).toBe(`${away!.months} ayda ${away!.net < 0 ? '−' : '+'}${new Intl.NumberFormat('tr-TR').format(Math.round(Math.abs(away!.net) / 100))} TL. Açmak için dokun.`)
  })

  it('closing: one hour before the office closes, with what has run so far', () => {
    const s = settled()
    const plan = planNotifications(s, NOW, only('closing'))
    expect(plan).toHaveLength(1)
    expect(plan[0]).toMatchObject({ id: NOTIFICATION_IDS.closing, at: NOW + 12 * HOUR_MS - CLOSING_LEAD_MS, title: 'Ofis bir saat sonra kapanıyor' })
    const { away } = replay(s, NOW, NOW + 11 * HOUR_MS)
    expect(plan[0].body).toContain(`${away!.months} ay kapandı`)
  })

  it('a VIP office closes (and is announced) after 24 hours', () => {
    const vip = gameReducer(settled(), { type: 'SET_VIP', on: true })
    const plan = planNotifications(vip, NOW, only('summary'))
    expect(plan[0].at).toBe(NOW + 24 * HOUR_MS)
  })

  it('trouble appears exactly when a client leaves or the company is restructured during the absence', () => {
    let withTrouble = 0
    let without = 0
    for (let seed = 1; seed <= 14; seed += 1) {
      for (const month of [5, 8, 11, 14]) {
        const { state, at } = playUntilMonth(settled(seed), month, NOW)
        const plan = planNotifications(state, at, only('trouble'))
        const { after, closesAt } = replay(state, at, at + 12 * HOUR_MS)
        const restructured = (after.portfolio!.restructuring?.count ?? 0) > (state.portfolio!.restructuring?.count ?? 0)
        const expected = after.away!.lost.length > 0 || restructured
        expect(plan.length, `seed ${seed} month ${month}`).toBe(expected ? 1 : 0)
        if (plan[0]) {
          expect(plan[0].id).toBe(NOTIFICATION_IDS.trouble)
          expect(plan[0].at).toBeGreaterThan(at)
          // Not later than the closing time, unless the quiet hours moved it to 09:00 (never inside them).
          expect(plan[0].at <= closesAt || quietShift(plan[0].at, 0) === plan[0].at).toBe(true)
          expect(quietShift(plan[0].at, 0)).toBe(plan[0].at)
          withTrouble += 1
        } else without += 1
      }
    }
    expect(withTrouble).toBeGreaterThan(0)
    expect(without).toBeGreaterThan(0)
  })

  it('trouble: a restructuring says so, with the client who left', () => {
    // Deep in the red from month 5: three red closes from month 7 restructure the company inside the absence.
    const base = settled(3)
    const red = { ...base, cash: -900_000_000, monthStartingCash: -900_000_000 }
    const plan = planNotifications(red, NOW, only('trouble'))
    const { after } = replay(red, NOW, NOW + 12 * HOUR_MS)
    expect(after.portfolio!.restructuring?.count).toBeGreaterThan(0)
    expect(plan).toHaveLength(1)
    expect(plan[0].title).toBe('Şirket yeniden yapılandırıldı')
    expect(plan[0].body).toContain('borç taksitlendi')
  })

  it('a plain 12-hour absence plans exactly closing and summary; a year-end close alone is no milestone', () => {
    // Month 11 is running, so December closes inside the absence; seeds without trouble plan only closing + summary.
    let checked = 0
    for (let seed = 1; seed <= 40; seed += 1) {
      const { state, at } = playUntilMonth(settled(seed), 11, NOW)
      const offset = daytime(at)
      const milestone = planNotifications(state, at, only('milestone'), offset)
      // Only a floor-terms flip can be a milestone; the December close inside this absence never is.
      for (const item of milestone) expect(item.title).toBe('Taşınma şartları tamam')
      if (milestone.length > 0 || planNotifications(state, at, only('trouble'), offset).length > 0) continue
      expect(new Set(kinds(planNotifications(state, at, ALL, offset)))).toEqual(new Set(['closing', 'summary']))
      checked += 1
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('milestone: the first month close that meets the next floor’s terms', () => {
    const base = settled()
    const pf = base.portfolio!
    const catalog = CLIENT_CATALOG.filter((entry) => entry.minLevel === 1 && !pf.clients.some((client) => client.id === entry.id))
    const full = { ...pf, clients: [...pf.clients, ...catalog.slice(0, 8 - pf.clients.length).map((entry) => newClient(entry, base.month))] }
    // Just below the cash term (63.8M): the second close lifts it over, the first does not.
    const short = { ...base, cash: 60_000_000, monthStartingCash: 60_000_000, portfolio: full }
    const plan = planNotifications(short, NOW, only('milestone'))
    expect(plan).toHaveLength(1)
    expect(plan[0].title).toBe('Taşınma şartları tamam')
    expect(plan[0].body).toContain('Küçük bordro ofisi')
    // Two month closes in (the second one).
    expect(plan[0].at).toBe(NOW + 2 * HOUR_MS)
    // Already ready when leaving: nothing new to tell, so no milestone at all (nor a December one).
    const already = planNotifications({ ...base, cash: 900_000_000, monthStartingCash: 900_000_000, portfolio: full }, NOW, only('milestone'))
    expect(already).toEqual([])
  })
})

describe('planner: the cap, the priority and the ids', () => {
  /** A state whose 12-hour absence holds all four kinds: a client leaves and the next floor's terms become true. */
  function everything() {
    for (let seed = 1; seed <= 40; seed += 1) {
      const base = settled(seed)
      const pf = base.portfolio!
      const catalog = CLIENT_CATALOG.filter((entry) => entry.minLevel === 1 && !pf.clients.some((client) => client.id === entry.id))
      const full = { ...pf, clients: [...pf.clients, ...catalog.slice(0, Math.max(0, 8 - pf.clients.length)).map((entry) => newClient(entry, base.month))] }
      const state = { ...base, cash: 60_000_000, monthStartingCash: 60_000_000, portfolio: full }
      const at = NOW
      const offset = daytime(at)
      const plan = planNotifications(state, at, ALL, offset)
      const calm = planNotifications(state, at, { ...ALL, trouble: false }, offset)
      if (new Set(kinds(plan)).size === 3 && byKind(plan, 'trouble') && byKind(plan, 'milestone') && byKind(calm, 'summary')) return { state, at, plan, calm, offset }
    }
    throw new Error('no state with trouble and a floor milestone found')
  }

  it('at most three, in the priority trouble, milestone, closing, summary', () => {
    const { plan, calm } = everything()
    expect(plan).toHaveLength(MAX_PER_ABSENCE)
    expect(new Set(kinds(plan))).toEqual(new Set(['trouble', 'milestone', 'closing']))
    // Chosen by priority, shown by time.
    expect(plan.map((item) => item.at)).toEqual([...plan.map((item) => item.at)].sort((a, b) => a - b))
    // Without the trouble switch the summary takes the free place.
    expect(new Set(kinds(calm))).toEqual(new Set(['milestone', 'closing', 'summary']))
  })

  it('the same input gives the same plan, the input state is not changed, and a re-plan uses the same ids', () => {
    const { state, at, offset } = everything()
    const snapshot = JSON.stringify(state)
    const first = planNotifications(state, at, ALL, offset)
    const second = planNotifications(state, at, ALL, offset)
    expect(second).toEqual(first)
    expect(JSON.stringify(state)).toBe(snapshot)
    // Planning again a minute later (a new pause) keeps one id per kind.
    const later = planNotifications(state, at + MINUTE_MS, ALL, offset)
    for (const item of later) expect(Object.values(NOTIFICATION_IDS)).toContain(item.id)
    expect(new Set(later.map((item) => item.id)).size).toBe(later.length)
    for (const item of first) expect(later.map((l) => l.id)).toContain(item.id)
  })

  it('the ids are distinct per kind', () => {
    expect(new Set(Object.values(NOTIFICATION_IDS)).size).toBe(4)
  })
})

describe('planner: quiet hours (22:00 to 09:00 local)', () => {
  const at = (hour: number, minute = 0, day = 10) => Date.UTC(2026, 0, day, hour, minute)
  const TR = 180

  it('a time inside the window moves to 09:00 local, across midnight too; other times stay', () => {
    expect(quietShift(at(18, 59), TR)).toBe(at(18, 59)) // 21:59 local
    expect(quietShift(at(19, 0), TR)).toBe(at(6, 0, 11)) // 22:00 local -> 09:00 local next day
    expect(quietShift(at(21, 30), TR)).toBe(at(6, 0, 11)) // 00:30 local -> 09:00 local the same (new) day
    expect(quietShift(at(2, 0, 11), TR)).toBe(at(6, 0, 11)) // 05:00 local
    expect(quietShift(at(6, 0, 11), TR)).toBe(at(6, 0, 11)) // 09:00 local stays
    expect(quietShift(at(12, 0), 0)).toBe(at(12, 0))
    expect(quietShift(at(23, 0), 0)).toBe(at(9, 0, 11))
    expect(quietShift(at(4, 0), -300)).toBe(at(14, 0)) // 23:00 local the day before (UTC-5) -> 09:00 local
  })

  it('the offset of the notification’s own moment is used (daylight saving can differ between pause and delivery)', () => {
    // Pause at 09:18 UTC; the summary is due 12 h later (21:18 UTC). With the offset +1 h up to 18:00 UTC and +2 h after,
    // the summary is 23:18 local: inside the quiet hours, so it moves to 09:00 local (07:00 UTC with +2 h).
    const plan = planNotifications(settled(), NOW, only('summary'), (moment) => (moment < Date.UTC(2026, 0, 5, 18) ? 60 : 120))
    expect(plan[0].at).toBe(Date.UTC(2026, 0, 6, 7, 0))
    // The same device without the change: 22:18 local, quiet as well, but the move is to 09:00 at +1 h (08:00 UTC).
    expect(planNotifications(settled(), NOW, only('summary'), () => 60)[0].at).toBe(Date.UTC(2026, 0, 6, 8, 0))
  })

  it('a closing notification that would move is dropped; a summary moves to 09:00', () => {
    const s = settled()
    // NOW is 09:18 UTC. A device at UTC+4:30 sees the closing at 00:48 local and the closing time at 01:48.
    const offset = () => 4.5 * 60
    const plan = planNotifications(s, NOW, ALL, offset)
    expect(byKind(plan, 'closing')).toBeUndefined()
    const summary = byKind(plan, 'summary')
    if (summary) expect(((summary.at + offset() * MINUTE_MS) % DAY_MS) / HOUR_MS).toBe(9)
    for (const item of plan) {
      const local = ((item.at + offset() * MINUTE_MS) % DAY_MS) / HOUR_MS
      expect(local >= 9 && local < 22).toBe(true)
    }
  })

  it('two notifications that land on 09:00 keep one: the higher priority', () => {
    // Find a trouble absence, then pick the device offset that puts the trouble at 23:00 local: the trouble and the summary
    // (both in the night) move to the same 09:00, and the trouble stays.
    for (let seed = 1; seed <= 30; seed += 1) {
      for (const month of [5, 8, 11, 14]) {
        const { state, at } = playUntilMonth(settled(seed), month, NOW)
        // Quiet hours only ever move a time later, so the earliest answer over a day of offsets is the real time.
        const times = Array.from({ length: 24 }, (_, hour) => byKind(planNotifications(state, at, only('trouble'), () => hour * 60), 'trouble')?.at)
        const raw = Math.min(...times.filter((time): time is number => time !== undefined))
        const closesAt = at + 12 * HOUR_MS
        if (!Number.isFinite(raw) || closesAt - raw >= 9 * HOUR_MS) continue
        const offsetMinutes = ((23 * HOUR_MS - (raw % DAY_MS) + DAY_MS) % DAY_MS) / MINUTE_MS
        const night = planNotifications(state, at, { ...ALL, milestone: false, closing: false }, () => offsetMinutes)
        const local = (time: number) => ((time + offsetMinutes * MINUTE_MS) % DAY_MS) / HOUR_MS
        expect(byKind(night, 'trouble')).toBeDefined()
        expect(local(byKind(night, 'trouble')!.at)).toBe(9)
        expect(byKind(night, 'summary')).toBeUndefined()
        expect(new Set(night.map((item) => item.at)).size).toBe(night.length)
        return
      }
    }
    throw new Error('no absence with trouble in the night found')
  })
})

describe('planner: speed', () => {
  it('a 12-hour absence on floor 5 is planned in under 150 ms', () => {
    const state = startClock(scenario(220, 'monthStart'), T0)
    expect(state.portfolio!.level).toBe(5)
    planNotifications(state, T0, ALL) // warm-up
    const times: number[] = []
    for (let i = 0; i < 3; i += 1) {
      const started = performance.now()
      const plan = planNotifications(state, T0, ALL)
      times.push(performance.now() - started)
      expect(plan.length).toBeGreaterThan(0)
    }
    console.log(`planner floor ${state.portfolio!.level}, ${state.portfolio!.clients.length} clients: ${times.map((t) => t.toFixed(1)).join(', ')} ms`)
    expect(Math.min(...times)).toBeLessThan(150)
  })
})
