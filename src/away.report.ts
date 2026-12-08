/**
 * Printed report for the real-time clock (`npm run balance`):
 * 1. The player who never decides anything: the office runs on its standing orders for 60 months, the player only
 *    looks in every 10 hours (so the office never closes). Compared with the managed bot over the same months.
 * 2. One TICK that catches up 12 hours away on the fifth floor must stay well under 100 ms.
 */
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from './game'
import { startClock } from './game/clockActions'
import { HOUR_MS } from './game/clock'
import { createPortfolio } from './portfolio'
import { median, play, playLong, policies, reportSeeds, say, withLate } from './balanceBot'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
const MONTHS = 60
// The end state of the two-day catch-up: a balance change moves it (update it with the reason), a speed-up never does.
const TICK_HASH = '8debf176f5dba381'

/** The managed bot's office just after it reaches the fifth floor (seed 7), with the clock running and the player away at T0. */
let topFloor: GameState | undefined
function fifthFloorAway(): GameState {
  if (!topFloor) {
    const found: { top?: GameState } = {}
    playLong(withLate, 7, 230, (state) => { if (!found.top && state.portfolio!.level >= 5) found.top = state })
    expect(found.top).toBeDefined()
    const ready = gameReducer(found.top!, { type: 'NEXT_MONTH' })
    topFloor = gameReducer(startClock(ready, T0), { type: 'APP_PAUSE', now: T0 })
  }
  return topFloor
}

function neverDecides(seed: number) {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  let s: GameState = gameReducer(startClock({ ...signed, portfolio: createPortfolio(seed, signed.month, signed.cash) }, T0), { type: 'APP_PAUSE', now: T0 })
  let now = T0
  let low = s.cash
  while (s.month < 2 + MONTHS) {
    now += 10 * HOUR_MS
    s = gameReducer(gameReducer(s, { type: 'APP_RESUME', now }), { type: 'APP_PAUSE', now })
    // The return summary waits for the player; acknowledging it changes nothing else.
    s = gameReducer(s, { type: 'ACK_AWAY_SUMMARY' })
    low = Math.min(low, s.cash)
  }
  const pf = s.portfolio!
  return { months: s.month - 2, cash: s.cash, low, level: pf.level, rep: pf.reputation, clients: pf.clients.length, staff: pf.employees.length, restructured: pf.restructuring?.count ?? 0 }
}

describe('away report (informational)', () => {
  it('prints the never-deciding player next to the managed bot', () => {
    const seeds = reportSeeds(40)
    const idle = seeds.map(neverDecides)
    const managed = seeds.map((seed) => play(policies.managed, seed, MONTHS))
    const tl = (v: number) => `${Math.round(v / 100)} TL`
    say(`never-decides ${MONTHS}m (${seeds.length} seeds)  months med ${median(idle.map((r) => r.months))}  cash med ${tl(median(idle.map((r) => r.cash)))}  low med ${tl(median(idle.map((r) => r.low)))}` +
      `  level med ${median(idle.map((r) => r.level))}  rep med ${median(idle.map((r) => r.rep))}  clients med ${median(idle.map((r) => r.clients))}  staff med ${median(idle.map((r) => r.staff))}` +
      `  restructured ${idle.filter((r) => r.restructured > 0).length}/${idle.length} (max ${Math.max(...idle.map((r) => r.restructured))})`)
    say(`managed bot   ${MONTHS}m (${seeds.length} seeds)  cash med ${tl(median(managed.map((r) => r.cash)))}  low med ${tl(median(managed.map((r) => r.low)))}` +
      `  level2 ${managed.filter((r) => r.level2At > 0).length}/${managed.length}  level3 ${managed.filter((r) => r.level3At > 0).length}/${managed.length}  rep med ${median(managed.map((r) => r.rep))}  clients med ${median(managed.map((r) => r.clients))}` +
      `  restructured ${managed.filter((r) => r.restructured > 0).length}/${managed.length}`)
    expect(idle.every((r) => r.months >= MONTHS)).toBe(true)
  }, 600_000)

  it('a two-day catch-up on the fifth floor ends the same however the ticks are cut', () => {
    // The catch-up keeps answers in caches keyed by immutable state (capacity, the forecast, the week plan): two
    // absences of 12 hours in single TICKs, the same absences in hourly TICKs and a cold copy of the state (no warm
    // cache entry) must give byte-identical states. `TICK_HASH` pins the result of the unoptimised code (H1): it changes
    // only when a rule or number changes, never with a speed-up.
    const twoAbsences = (start: GameState, stepMs: number) => {
      let s = start
      let now = T0
      for (let absence = 0; absence < 2; absence += 1) {
        const end = now + 12 * HOUR_MS
        while (now < end) { now = Math.min(end, now + stepMs); s = gameReducer(s, { type: 'TICK', now }) }
        s = gameReducer(gameReducer(s, { type: 'APP_RESUME', now }), { type: 'APP_PAUSE', now })
      }
      return s
    }
    const away = fifthFloorAway()
    const once = JSON.stringify(twoAbsences(away, 12 * HOUR_MS))
    const hourly = JSON.stringify(twoAbsences(away, HOUR_MS))
    const cold = JSON.stringify(twoAbsences(structuredClone(away), 12 * HOUR_MS))
    const hash = createHash('sha256').update(once).digest('hex').slice(0, 16)
    say(`floor 5 two-day catch-up: ${JSON.parse(once).month - away.month} months, hash ${hash}`)
    expect(hourly).toBe(once)
    expect(cold).toBe(once)
    expect(hash).toBe(TICK_HASH)
  }, 600_000)

  it('one TICK over 12 hours away on the fifth floor stays under 100 ms', () => {
    const away = fifthFloorAway()
    const times: number[] = []
    let after = away
    // Fifteen repetitions on the same state: the full balance run plays six other reports beside this one, and a
    // median of five could land on the moments they all compete for the CPU (plan: more repetitions under load).
    for (let i = 0; i < 15; i += 1) {
      const t = performance.now()
      after = gameReducer(away, { type: 'TICK', now: T0 + 12 * HOUR_MS })
      times.push(performance.now() - t)
    }
    say(`floor 5 TICK over 12 hours: ${after.month - away.month} months caught up, ${times.map((t) => t.toFixed(1)).join(' / ')} ms (median ${median(times).toFixed(1)})`)
    expect(after.month - away.month).toBeGreaterThanOrEqual(12)
    expect(median(times)).toBeLessThan(100)
  }, 600_000)
})
