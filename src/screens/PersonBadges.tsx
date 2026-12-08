import { useMemo } from 'react'
import { CheckIcon } from '../icons'
import { countText, tl } from '../format'
import { monthYearText } from '../portfolio/spendingRules'
import { hireHints, personSupports, personTags } from '../game/incentiveView'
import { incentiveStatus, type Candidate, type Employee, type Portfolio } from '../portfolio'
import './incentives.css'

const TAG_CLASS = { Genç: 'young', Engelli: 'disabled', İŞKUR: 'iskur' } as const

/** Age and the incentive tags (Genç, Engelli, İŞKUR) of a candidate or an employee. */
export function PersonBadges({ person, month }: { person: Pick<Candidate, 'born' | 'disabled' | 'iskur'>; month: number }) {
  const { age, tags } = personTags(person, month)
  return (
    <span className="person-badges">
      <span className="person-age">{age} yaşında</span>
      {tags.map((tag) => <span key={tag} className={`inc-tag inc-tag-${TAG_CLASS[tag]}`}>{tag}</span>)}
    </span>
  )
}

/** Who brings which support, how much a month and until when (the per-person lines of the incentive status). */
export function PersonSupports({ pf, employee, month }: { pf: Portfolio; employee: Employee; month: number }) {
  const supports = useMemo(() => personSupports(employee, month, incentiveStatus(pf, month)), [pf, employee, month])
  if (supports.length === 0) return null
  return (
    <ul className="inc-supports" aria-label="Çalışan için süren teşvikler">
      {supports.map((s) => <li key={s.id}><CheckIcon /><span>{s.label}: {tl(s.amount)}/ay · {s.endsMonth === null || s.monthsLeft === null ? 'çalıştığı sürece' : s.monthsLeft <= 1 ? 'son ay' : `${monthYearText(s.endsMonth)} sonuna kadar (${countText(s.monthsLeft)} ay)`}</span></li>)}
    </ul>
  )
}

/** One line on a candidate card when this hire would complete an incentive condition or start a support. */
export function HireHint({ text }: { text: string | null | undefined }) {
  if (!text) return null
  return <p className="inc-hint"><CheckIcon /><span>{text}</span></p>
}

/** Hints for the whole candidate list, worked out once per list and month. */
export function useHireHints(pf: Portfolio, month: number): Record<string, string | null> {
  return useMemo(() => hireHints(pf, pf.candidates, month), [pf, month])
}
