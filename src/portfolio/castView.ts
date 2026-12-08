/**
 * The people facts the account achievements read (kept apart from castRows.ts, which only the cast screens and cards
 * use: the startup path reads these facts, and must not carry the cast texts with them).
 */
import { cardOf } from './card'
import type { Portfolio } from './model'

/** "Usta" is the top grade (crew.ts LEVEL_TITLES). */
export const MASTER_LEVEL = 5
/** Legendaries at once for the third "Yıldız kadro" tier. */
export const STAR_TEAM = 5

/**
 * The people facts the account achievements read (career.ts keeps their best): `stars` 1 with an epic on the team, 2 with
 * a legendary, 3 with STAR_TEAM legendaries at once; `masters` Usta-grade people at once; `cast` named characters at once.
 */
export function peopleFacts(pf: Pick<Portfolio, 'employees' | 'tekir' | 'koksal' | 'staff'>): { stars: number; masters: number; cast: number } {
  const legends = pf.employees.filter((e) => cardOf(e).rarity === 'legendary').length
  const epic = pf.employees.some((e) => cardOf(e).rarity === 'epic')
  return {
    stars: legends >= STAR_TEAM ? 3 : legends > 0 ? 2 : epic ? 1 : 0,
    masters: pf.employees.filter((e) => e.level >= MASTER_LEVEL).length,
    cast: Number(!!pf.tekir) + Number(!!pf.koksal) + (pf.staff?.length ?? 0),
  }
}
