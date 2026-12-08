/**
 * What the screens say about incentives and people (stage E3 interface). Pure selectors over `incentiveStatus`: the
 * rules stay in portfolio/incentives.ts, this file only compares two statuses and picks the words.
 */
import {
  INCENTIVE_IDS, ageAt, incentiveStatus, isYoung, staffBaseline,
  type Candidate, type Employee, type IncentiveId, type IncentiveRow, type IncentiveStatus, type Portfolio,
} from '../portfolio'
import { START_LEVEL } from '../crew'

/** Conditions every incentive shares; the panel shows them once, above the rows. */
export const PREREQUISITE_CONDITIONS: readonly string[] = ['debt', 'audit']

const ownConditions = (row: IncentiveRow) => row.conditions.filter((c) => !PREREQUISITE_CONDITIONS.includes(c.id))
const satisfied = (row: IncentiveRow) => ownConditions(row).every((c) => c.met)

/** Words for "this hire completes the condition" and "this hire starts a support", per incentive. */
const COMPLETES: Partial<Record<IncentiveId, string>> = {
  women: 'kadın istihdamı şartını tamamlar',
  youth: 'genç istihdamı şartını tamamlar',
  disabled: 'engelli istihdamı şartını tamamlar',
  extra: 'ilave istihdam şartını tamamlar',
  minWage: 'asgari ücret desteğini başlatır',
  iskur: 'İŞKUR desteğini başlatır',
}
const STARTS: Partial<Record<IncentiveId, string>> = {
  youth: 'genç istihdamı desteğini başlatır',
  disabled: 'engelli istihdamı desteğini başlatır',
  iskur: 'İŞKUR desteğini başlatır',
  extra: 'ilave istihdam desteğini başlatır',
}
const PER_PERSON: readonly IncentiveId[] = ['disabled', 'youth', 'iskur', 'extra']

/** The employee a hire would add, as HIRE_EMPLOYEE builds it (the additional-employment mark included). */
function hired(pf: Portfolio, candidate: Candidate): Employee {
  const extra = pf.level >= 3 && pf.employees.length + 1 > staffBaseline(pf)
  return {
    ...candidate, tenure: 0, trainings: 0, morale: 70, level: START_LEVEL[candidate.archetype] ?? 1, gear: { computer: 'none', pieces: {} },
    ...(extra && { extra: true as const }),
  }
}

/**
 * One line when hiring this candidate would complete an unmet incentive condition or start a per-person support,
 * otherwise null. `before` is the current status (pass it when asking about several candidates).
 */
export function hireHint(pf: Portfolio, candidate: Candidate, month: number, before: IncentiveStatus = incentiveStatus(pf, month)): string | null {
  if (pf.level < 2 || !before.prerequisites) return null
  const after = incentiveStatus({ ...pf, employees: [...pf.employees, hired(pf, candidate)] }, month)
  const open = INCENTIVE_IDS.filter((id) => {
    const row = after.rows.find((r) => r.id === id)!
    return row.unlocked && row.available
  })
  for (const id of open) {
    const was = before.rows.find((r) => r.id === id)!
    const now = after.rows.find((r) => r.id === id)!
    if (!satisfied(was) && satisfied(now) && COMPLETES[id]) return `Bu işe alım ${COMPLETES[id]}`
  }
  for (const id of PER_PERSON) {
    const was = before.rows.find((r) => r.id === id)!
    const now = after.rows.find((r) => r.id === id)!
    if (open.includes(id) && now.people > was.people && now.amount > was.amount && STARTS[id]) return `Bu işe alım ${STARTS[id]}`
  }
  return null
}

/** A hint per candidate id, from one shared "before" status. */
export function hireHints(pf: Portfolio, candidates: readonly Candidate[], month: number): Record<string, string | null> {
  const before = incentiveStatus(pf, month)
  return Object.fromEntries(candidates.map((c) => [c.id, hireHint(pf, c, month, before)]))
}

export type PersonTag = 'Genç' | 'Engelli' | 'İŞKUR'

/** The age and the small tags a candidate or employee card carries. */
export function personTags(person: Pick<Candidate, 'born' | 'disabled' | 'iskur'>, month: number): { age: number; tags: PersonTag[] } {
  return {
    age: ageAt(person, month),
    tags: [...(isYoung(person, month) ? ['Genç' as const] : []), ...(person.disabled ? ['Engelli' as const] : []), ...(person.iskur ? ['İŞKUR' as const] : [])],
  }
}

export interface PersonSupport { id: IncentiveId; label: string; amount: number; endsMonth: number | null; monthsLeft: number | null }

const SUPPORT_LABELS: Partial<Record<IncentiveId, string>> = {
  disabled: 'Engelli desteği', youth: 'Genç desteği', iskur: 'İŞKUR desteği', extra: 'İlave istihdam desteği', minWage: 'Asgari ücret desteği',
}

/** The supports `incentiveStatus` pays for this employee this month: which one, how much, until when (null: while employed). */
export function personSupports(employee: Pick<Employee, 'id'>, month: number, status: IncentiveStatus): PersonSupport[] {
  return status.supports.filter((s) => s.employeeId === employee.id).map((s) => ({
    id: s.id, label: SUPPORT_LABELS[s.id] ?? s.id, amount: s.amount, endsMonth: s.endsMonth, monthsLeft: s.endsMonth === null ? null : s.endsMonth - month + 1,
  }))
}
