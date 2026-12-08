/**
 * Derya Hanım's team suggestions (MOBIL_GECIS.md 6.3, E3): in the head office (floor 5, where departments open) she
 * proposes a manager for every department that has none, from that specialty's senior people (Kıdemli and up, not
 * already running a department), the strongest leader first, then the higher grade. One tap sends SET_DEPARTMENT;
 * the rule that checks the manager stays in boardActions.ts. Read only, for the cast card.
 */
import { employeeSpecialty } from './board'
import { cardOf } from './card'
import type { Portfolio } from './model'
import { SPECIALTIES, SPECIALTY_IDS, type SpecialtyId } from './specialty'

/** Departments open on this floor (boardActions.ts SET_DEPARTMENT). */
export const DEPARTMENT_FLOOR = 5
/** The lowest grade a manager may have (Kıdemli; boardActions.ts NEEDS_SENIOR). */
export const MANAGER_LEVEL = 3

export interface DepartmentHint { specialty: SpecialtyId; label: string; managerId: string; name: string; leadership: number }

export function deryaDepartments(pf: Pick<Portfolio, 'level' | 'employees' | 'departments'>): DepartmentHint[] {
  if (pf.level < DEPARTMENT_FLOOR) return []
  const busy = new Set(Object.values(pf.departments ?? {}))
  const hints: DepartmentHint[] = []
  for (const specialty of SPECIALTY_IDS) {
    if (pf.departments?.[specialty]) continue
    const best = pf.employees
      .filter((e) => e.level >= MANAGER_LEVEL && !e.sales && !busy.has(e.id) && employeeSpecialty(e) === specialty)
      .map((e) => ({ e, leadership: cardOf(e).skills.leadership }))
      .sort((a, b) => b.leadership - a.leadership || b.e.level - a.e.level || a.e.id.localeCompare(b.e.id))[0]
    if (!best) continue
    busy.add(best.e.id)
    hints.push({ specialty, label: SPECIALTIES[specialty].label, managerId: best.e.id, name: best.e.name, leadership: best.leadership })
  }
  return hints
}
