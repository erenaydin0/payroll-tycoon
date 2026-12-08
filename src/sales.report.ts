/**
 * F1 sales report (informational, `npm run balance`): how new clients are won and at what price.
 * - The managed bot played three ways: never at the table (the quick path and the default envelope only), with the
 *   bot's table policy, and with the oracle (the best line of every talk). For each: the share of signings by path
 *   and the average new fee in percent of the list price (list = standard fee + 5 %, so the quick path is 95).
 * - The skill ceiling: the oracle's edge over the player who never negotiates.
 */
import { it } from 'vitest'
import { median, playMonth, policies, reportSeeds, say, startGame } from './balanceBot'
import { LIST_PREMIUM } from './portfolio/negotiation'
import { WIN_PATHS } from './portfolio/sales'
import { botTable } from './sales/policy'

const MONTHS = Number(process.env.SALES_MONTHS ?? 150)

function run(seed: number) {
  let s = startGame(seed)
  const fees: number[] = []
  for (let m = 0; m < MONTHS; m += 1) {
    const month = s.month
    s = playMonth(s, policies.managed)
    // Contracts signed in the month just played, in percent of the list price.
    for (const c of s.portfolio!.clients) if (c.since === month) fees.push((100 + c.raise) * 100 / (100 + LIST_PREMIUM))
  }
  return { s, fees, wins: s.portfolio!.sales?.wins ?? {} }
}

it('prints signings by path and the new fee against the list price', () => {
  const seeds = reportSeeds(12)
  const rows: Record<string, number> = {}
  for (const mode of ['never', 'bot', 'oracle'] as const) {
    botTable.mode = mode
    try {
      const runs = seeds.map(run)
      const fees = runs.flatMap((r) => r.fees)
      const avg = fees.reduce((a, b) => a + b, 0) / Math.max(1, fees.length)
      rows[mode] = avg
      const total = (key: string) => runs.reduce((n, r) => n + ((r.wins as Record<string, number>)[key] ?? 0), 0)
      const signed = WIN_PATHS.reduce((n, key) => n + total(key), 0)
      const shares = WIN_PATHS.map((key) => `${key} ${(100 * total(key) / Math.max(1, signed)).toFixed(1)}%`).join('  ')
      const tenders = total('tender') + total('tenderLost')
      say(`${mode.padEnd(6)} ${MONTHS}m (${seeds.length} seeds)  new fee vs list avg ${avg.toFixed(2)}%  signings ${signed}  ${shares}  at/above list ${total('atList')}  walked ${total('walked')}` +
        `  tenders won ${total('tender')}/${tenders}  fair cards ${total('fairCards')}  level med ${median(runs.map((r) => r.s.portfolio!.level))}`)
    } finally { botTable.mode = 'bot' }
  }
  say(`skill ceiling: oracle ${rows.oracle.toFixed(2)}% vs never ${rows.never.toFixed(2)}% → +${(100 * (rows.oracle / rows.never - 1)).toFixed(1)}%; bot +${(100 * (rows.bot / rows.never - 1)).toFixed(1)}%`)
}, 900_000)
