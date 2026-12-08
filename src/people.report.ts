/**
 * E1 people stage measurements (`npm run balance`): the 600-month acceptance runs, the rarity distribution by floor and
 * source, the pity counter, leavers per ten years and the typical fifth-floor team at month 240.
 */
import { expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameState } from './game'
import { startClock } from './game/clockActions'
import { HOUR_MS } from './game/clock'
import { median, playMonth, quantile, reportSeeds, say, startGame, withDevs } from './balanceBot'
import { candidatesFor, createPortfolio, type Portfolio } from './portfolio'
import { RARITY_IDS, SKILL_IDS, cardOf, rarityRank, skillsOf, type Rarity } from './portfolio/card'
import { ageAt } from './portfolio/people'
import { HEADHUNTER_ODDS, PITY, careerFair, headhuntCandidate, refreshPool } from './portfolio/recruiting'
import { mulberry32 } from './portfolio/random'
import type { LeaveReason } from './portfolio/leavers'

const pct = (n: number, of: number) => `${(100 * n / Math.max(1, of)).toFixed(1)}%`
const mix = (counts: Record<Rarity, number>) => {
  const total = RARITY_IDS.reduce((sum, id) => sum + counts[id], 0)
  return RARITY_IDS.map((id) => `${id} ${pct(counts[id], total)}`).join(' · ') + ` (n=${total})`
}
const zero = (): Record<Rarity, number> => ({ common: 0, rare: 0, epic: 0, legendary: 0 })

it('600 months: the smart bot on 12 seeds stays valid every month; leavers per ten years; the month-240 team', () => {
  const seeds = reportSeeds(12)
  const leavers: Record<LeaveReason, number[]> = { retired: [], resigned: [], poached: [] }
  const teams: string[] = []
  const levels: number[] = []
  for (const seed of seeds) {
    let s = startGame(seed)
    const count: Record<LeaveReason, number> = { retired: 0, resigned: 0, poached: 0 }
    while (s.month < 600) {
      // A month's leavers live until its close: resignations and retirements arrive at the month start, a poached person
      // in a week. Each is counted once, by person.
      const gone = new Map<string, LeaveReason>()
      const note = (state: GameState) => { for (const leaver of state.portfolio!.leavers ?? []) gone.set(leaver.id, leaver.reason) }
      note(s)
      s = playMonth(s, withDevs, note)
      const check = validateGameState(s)
      if (!check.ok) throw new Error(`seed ${seed}, month ${s.month}: ${check.reason}`)
      for (const reason of gone.values()) count[reason] += 1
      if (s.month === 240) {
        const pf = s.portfolio!
        const rarity = zero()
        for (const e of pf.employees) rarity[cardOf(e).rarity] += 1
        const avg = (f: (e: Portfolio['employees'][number]) => number) => (pf.employees.reduce((sum, e) => sum + f(e), 0) / Math.max(1, pf.employees.length)).toFixed(1)
        teams.push(`seed ${seed}: floor ${pf.level}, ${pf.employees.length} people, ${RARITY_IDS.map((id) => `${rarity[id]} ${id}`).join(' / ')}, grade ${avg((e) => e.level)}, skills ${avg((e) => SKILL_IDS.reduce((sum, id) => sum + skillsOf(e)[id], 0))}, age ${avg((e) => ageAt(e, s.month))}, morale ${avg((e) => e.morale)}, staff ${pf.staff?.join('+') ?? '-'}, tekir ${pf.tekir}`)
      }
    }
    levels.push(s.portfolio!.level)
    for (const reason of Object.keys(count) as LeaveReason[]) leavers[reason].push(count[reason] / 5) // per 10 years over 50 years
  }
  say(`600-month smart bot: ${seeds.length}/${seeds.length} seeds valid every month, final floors ${levels.join(' ')}`)
  for (const reason of Object.keys(leavers) as LeaveReason[]) say(`leavers per 10 years, ${reason}: p10/med/p90 ${quantile(leavers[reason], 0.1).toFixed(1)} / ${median(leavers[reason]).toFixed(1)} / ${quantile(leavers[reason], 0.9).toFixed(1)}`)
  for (const line of teams) say(`month 240 team, ${line}`)
  expect(levels.every((l) => l >= 4)).toBe(true)
}, 900_000)

it('600 months: a player who never decides (TICK only) stays valid on 12 seeds', () => {
  const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
  for (const seed of reportSeeds(12)) {
    const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    let s: GameState = gameReducer(startClock({ ...signed, portfolio: createPortfolio(seed, signed.month, signed.cash) }, T0), { type: 'APP_PAUSE', now: T0 })
    let now = T0
    while (s.month < 602) {
      now += 6 * HOUR_MS
      s = gameReducer(gameReducer(s, { type: 'APP_RESUME', now }), { type: 'APP_PAUSE', now })
      s = gameReducer(s, { type: 'ACK_AWAY_SUMMARY' })
      const check = validateGameState(s)
      if (!check.ok) throw new Error(`seed ${seed}, month ${s.month}: ${check.reason}`)
    }
  }
  say('600-month TICK-only player: 12/12 seeds valid after every return')
}, 900_000)

it('rarity by floor and source over 40 seeds; pity behaviour', () => {
  const seeds = reportSeeds(40)
  const months = [30, 70, 110, 150, 190]
  for (const floor of [2, 3, 4, 5] as const) {
    const pool = zero()
    const refresh = zero()
    const hunterRare = zero()
    const hunterEpic = zero()
    const fair = zero()
    for (const seed of seeds) {
      for (const month of months) {
        const base: Portfolio = { ...createPortfolio(seed, month, 0), level: floor, reputation: 60 }
        const pf: Portfolio = { ...base, candidates: candidatesFor(seed, month, [], floor, false, { reputation: 60 }) }
        for (const c of pf.candidates) pool[cardOf(c).rarity] += 1
        for (const c of refreshPool(pf, month, true).candidates.filter((c) => c.id.startsWith('r'))) refresh[cardOf(c).rarity] += 1
        hunterRare[cardOf(headhuntCandidate(pf, month, 'food', 'rare', mulberry32(seed * 7 + month))).rarity] += 1
        if (floor >= 3) hunterEpic[cardOf(headhuntCandidate(pf, month, 'food', 'epic', mulberry32(seed * 11 + month))).rarity] += 1
        for (const c of careerFair(pf, month).candidates.filter((c) => c.id.startsWith('f'))) fair[cardOf(c).rarity] += 1
      }
    }
    say(`floor ${floor} monthly pool (reputation 60): ${mix(pool)}`)
    say(`floor ${floor} paid refresh: ${mix(refresh)}`)
    say(`floor ${floor} headhunter (rare+): ${mix(hunterRare)}`)
    if (floor >= 3) say(`floor ${floor} headhunter (epic+): ${mix(hunterEpic)}`)
    say(`floor ${floor} career fair: ${mix(fair)}`)
    expect(rarityRank(RARITY_IDS[Math.max(...RARITY_IDS.map((id, i) => (pool[id] > 0 ? i : 0)))])).toBeLessThanOrEqual(floor - 1)
  }
  void HEADHUNTER_ODDS

  // Pity: paid refreshes until the first card of each tier, from fresh counters.
  for (const floor of [3, 4, 5] as const) {
    const until: Record<'rare' | 'epic' | 'legendary', number[]> = { rare: [], epic: [], legendary: [] }
    for (const seed of seeds) {
      let pf: Portfolio = { ...createPortfolio(seed, 100, 0), level: floor, reputation: 60 }
      pf = { ...pf, candidates: candidatesFor(seed, 100, [], floor, false, { reputation: 60 }) }
      const first: Partial<Record<'rare' | 'epic' | 'legendary', number>> = {}
      for (let n = 1; n <= 200 && Object.keys(first).length < 3; n += 1) {
        const next = refreshPool(pf, 100, true)
        const best = Math.max(...next.candidates.map((c) => rarityRank(cardOf(c).rarity)))
        for (const [tier, rank] of [['rare', 1], ['epic', 2], ['legendary', 3]] as const) if (first[tier] === undefined && best >= rank) first[tier] = n
        pf = { ...pf, candidates: next.candidates, pity: next.pity, poolDraw: next.draw }
      }
      for (const tier of ['rare', 'epic', 'legendary'] as const) if (first[tier] !== undefined) until[tier].push(first[tier]!)
    }
    for (const tier of ['rare', 'epic', 'legendary'] as const) {
      const list = until[tier]
      if (list.length === 0) { say(`floor ${floor} pity ${tier}: not on this floor`); continue }
      say(`floor ${floor} pity ${tier}: refreshes to the first p10/med/p90/max ${quantile(list, 0.1).toFixed(0)} / ${median(list).toFixed(1)} / ${quantile(list, 0.9).toFixed(0)} / ${Math.max(...list)} (guarantee ${PITY[tier]}, n=${list.length})`)
      expect(Math.max(...list)).toBeLessThanOrEqual(PITY[tier])
    }
  }
}, 900_000)
