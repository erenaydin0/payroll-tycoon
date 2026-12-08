/**
 * H1: the yearly "Yılın Bordrocusu" ceremony (goals/ceremony.ts, league.ts, rivals.ts). How often the smart bot wins
 * after its third year, and where a player who never decides (TICK only) ends up.
 */
import { it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from './game'
import { startClock } from './game/clockActions'
import { HOUR_MS } from './game/clock'
import { median, playLong, quantile, reportSeeds, say, withDevs } from './balanceBot'
import { createPortfolio } from './portfolio'
import type { CeremonyResult } from './goals/ceremony'

const YEARS = 20

function summary(who: string, games: CeremonyResult[][]) {
  const later = games.map((list) => list.filter((c) => c.year > 3))
  const wins = later.map((list) => 100 * list.filter((c) => c.rank === 1).length / Math.max(1, list.length))
  const ranks = later.flat().map((c) => c.rank)
  const share = (r: number) => `${(100 * ranks.filter((x) => x === r).length / Math.max(1, ranks.length)).toFixed(0)}%`
  say(`${who}: years 4–${YEARS} won p10/med/p90 ${[0.1, 0.5, 0.9].map((p) => quantile(wins, p).toFixed(0)).join(' / ')}% of years; rank median ${median(ranks)}; ranks 1–6 ${[1, 2, 3, 4, 5, 6].map(share).join(' · ')} (n=${ranks.length})`)
  say(`${who}: years 1–3 ranks by game ${games.map((list) => list.filter((c) => c.year <= 3).map((c) => c.rank).join('')).join(' ')}`)
}

it('league: the smart bot and the player who never decides', () => {
  const smart = reportSeeds(20).map((seed) => {
    let last: GameState | undefined
    playLong(withDevs, seed, YEARS * 12 + 1, (state) => { last = state })
    return last!.career?.ceremonies ?? []
  })
  summary('smart bot', smart)

  const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
  const idle = reportSeeds(12).map((seed) => {
    const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    let s: GameState = gameReducer(startClock({ ...signed, portfolio: createPortfolio(seed, signed.month, signed.cash) }, T0), { type: 'APP_PAUSE', now: T0 })
    let now = T0
    while (s.month < YEARS * 12 + 2) {
      now += 6 * HOUR_MS
      s = gameReducer(gameReducer(s, { type: 'APP_RESUME', now }), { type: 'APP_PAUSE', now })
      s = gameReducer(s, { type: 'ACK_AWAY_SUMMARY' })
    }
    return s.career?.ceremonies ?? []
  })
  summary('never decides', idle)
}, 900_000)
