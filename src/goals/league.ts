/**
 * The sector league (docs/MOBIL_GECIS.md 3): the player and the five rival firms in one table, ranked by company
 * value. Rivals grow from the game seed every month (rivals.ts), so the table is a pure function of the state.
 */
import { RIVAL_IDS, RIVAL_PROFILES, rivalFirms, rivalValue, type RivalId } from '../rivals'
import type { OfficeLevel, Portfolio } from '../portfolio/model'
import { companyValue } from '../valuation'

export type LeagueFirmId = 'player' | RivalId

export interface LeagueRow {
  id: LeagueFirmId
  name: string
  founder: string
  level: OfficeLevel
  value: number // kuruş
  rank: number // 1..6
  player: boolean
}

type LeagueInput = Parameters<typeof companyValue>[0] & Pick<Portfolio, 'late'>

/**
 * The table in game month `month` (the current month of the state it is read from). Ties keep the player first, then
 * the rivals in their fixed order, so the ranking never depends on sorting details.
 */
export function leagueTable(pf: LeagueInput, cash: number, month: number, companyName: string, founderName: string): LeagueRow[] {
  const firms = rivalFirms(pf.late)
  const rows: Omit<LeagueRow, 'rank'>[] = [
    { id: 'player', name: companyName, founder: founderName, level: pf.level, value: companyValue(pf, cash, month), player: true },
    ...RIVAL_IDS.map((id) => ({ id, name: RIVAL_PROFILES[id].name, founder: RIVAL_PROFILES[id].founder, level: firms[id].level, value: rivalValue(firms[id], pf.seed, month), player: false })),
  ]
  return rows
    .map((row, order) => ({ row, order }))
    .sort((a, b) => b.row.value - a.row.value || a.order - b.order)
    .map(({ row }, index) => ({ ...row, rank: index + 1 }))
}

export function playerRank(table: readonly LeagueRow[]): number {
  return table.find((row) => row.player)!.rank
}
