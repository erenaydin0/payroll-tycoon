/**
 * Nermin Hanım's warning (MOBIL_GECIS.md 6.3, E3): with her on the team, when the month's forecast says the two-point
 * SGK discount will not hold, she names the condition that fails. The feed tells it once a month from week
 * NERMIN.warnWeek (a week before the close); her cast card shows it whenever it is true. Only the game's own
 * forecast is read (forecast.ts, incentives.ts); nothing here changes a rule.
 */
import { forecast } from './forecast'
import type { GameState } from './game/state'
import { hasStaff } from './portfolio/staff'

/** What Nermin Hanım says for each failing condition of the discount row (incentives.ts ids). */
const SAYS: Record<string, string> = {
  ownPayroll: 'Kendi bordromuz daha işlenmedi; ay sonuna yetişmeyecek.',
  premium: 'Bu ay SGK primi kasaya yetmeyecek.',
  debt: 'Vadesi geçmiş SGK borcu var.',
  audit: 'Kayıt dışı çalışan yüzünden teşvik yasağı var.',
}

/** The reasons the discount will not hold this month, in Nermin Hanım's words; empty without her or when it holds. */
export function nerminWarnings(state: GameState): string[] {
  const pf = state.portfolio
  if (!pf || !hasStaff(pf, 'nermin')) return []
  const row = forecast(state).incentives?.rows.find((r) => r.id === 'discount')
  if (!row || !row.unlocked || row.active) return []
  return row.conditions.filter((c) => !c.met).map((c) => SAYS[c.id] ?? c.label)
}

export const NERMIN_HEAD = 'Nermin Hanım: 2 puanlık prim indirimi bu ay tutmayacak.'
