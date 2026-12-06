/**
 * Printed balance report: how the bots fare over many seeds, from the first months to the top floors.
 * Not part of `npm test` (it takes a while); run it with `npm run balance` after changing rules.
 * BALANCE_SEEDS=40 npm run balance gives a quicker, rougher look.
 */
import { describe, it } from 'vitest'
import { median, play, playLong, policies, reportSeeds, say, withBranch, withDevs, withLate } from './balanceBot'

describe('balance report (informational)', () => {
  it('prints policy outcomes over many seeds', () => {
    const seeds = reportSeeds(200)
    for (const [name, policy] of Object.entries(policies)) {
      for (const months of [6, 12, 24]) {
        const rows = seeds.map((seed) => play(policy, seed, months))
        const sorted = [...rows].sort((a, b) => a.cash - b.cash)
        const pct = (p: number) => Math.round(sorted[Math.floor((rows.length * p) / 100)].cash / 100)
        const reached = rows.filter((r) => r.level2At > 0)
        say(
          `${name.padEnd(9)} ${String(months).padStart(2)}m  cash p10/med/p90 ${pct(10)} / ${pct(50)} / ${pct(90)} TL` +
            `  level2 ${reached.length}/${rows.length} med month ${reached.length ? median(reached.map((r) => r.level2At)) : '-'}` +
            `  rep med ${median(rows.map((r) => r.rep))}  clients med ${median(rows.map((r) => r.clients))}  level3 ${rows.filter((r) => r.level3At > 0).length}/${rows.length}  negative ${rows.filter((r) => r.low < 0).length}` +
            `  | mood ${rows.some((r) => r.mood >= 0) ? median(rows.filter((r) => r.mood >= 0).map((r) => Math.round(r.mood))) : '-'}  sad ${Math.round(100 * (rows.reduce((n, r) => n + r.sadShare, 0) / rows.length))}%  tea ${median(rows.map((r) => r.teaMonths))}m  offers/mo ${(rows.reduce((n, r) => n + r.offersPerMonth, 0) / rows.length).toFixed(1)}  loyalty ${median(rows.map((r) => r.loyalty))}  events/mo ${(rows.reduce((n, r) => n + r.eventsPerMonth, 0) / rows.length).toFixed(2)}  bankrupt ${rows.filter((r) => r.bankrupt).length}  achv ${median(rows.map((r) => r.achievements))}  raise ${(rows.reduce((n, r) => n + r.raise, 0) / rows.length).toFixed(1)}%`,
        )
      }
    }
  }, 30_000)
})

describe('long game report (informational)', () => {
  it('prints when the top floors open', () => {
    const seeds = reportSeeds(100)
    for (const months of [96, 144]) {
      for (const [name, policy] of [['managed', policies.managed], ['withDevs', withDevs], ['withLate', withLate], ['withBranch', withBranch]] as const) {
        const rows = seeds.map((seed) => playLong(policy, seed, months))
        const reach = (l: number) => rows.filter((r) => r.at[l] > 0)
        const medAt = (l: number) => (reach(l).length ? median(reach(l).map((r) => r.at[l])) : '-')
        const sorted = [...rows].sort((a, b) => a.cash - b.cash)
        const at = (p: number) => Math.round(sorted[Math.floor((rows.length * p) / 100)].cash / 100)
        say(`${name.padEnd(8)} ${String(months).padStart(2)}m  L3 ${reach(3).length} (m${medAt(3)})  L4 ${reach(4).length} (m${medAt(4)})  L5 ${reach(5).length} (m${medAt(5)})  program ${rows.filter((r) => r.programAt > 0).length}  cash p10/med/p90 ${at(10)} / ${at(50)} / ${at(90)} TL  negative ${rows.filter((r) => r.low < 0).length}  rep med ${median(rows.map((r) => r.reputation))}  loyalty ${median(rows.map((r) => r.loyalty))}  rival ${median(rows.map((r) => r.rival))}  bankrupt ${rows.filter((r) => r.bankruptAt > 0).length}`)
      }
    }
  }, 900_000)
})
