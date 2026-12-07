import { useState } from 'react'
import { NEXT_WEEK_NOTE } from '../game/timeView'
import { HOT_DESK, OFFICES, headcountLimit } from '../economy'
import { ImpactLabel } from '../ImpactLabels'
import { canDecide, type GameAction, type GameState } from '../game'
import { countText, sbText, tl } from '../format'
import { officeLoad } from '../loadView'
import { FinanceIcon, ShieldIcon, WalletIcon } from '../icons'
import DetailMetric from './DetailMetric'
import SubHead from './SubHead'
import UpgradeCard from '../UpgradeCard'
import Avatar from '../Avatar'
import { employeeLook } from '../look'
import { ARCHETYPES, SPECIALTIES, employeeCapacity, employeeErrorRate, employeeSpecialty, hireSlots, payrollHeadcount, portfolioMonth, type Employee, type Portfolio } from '../portfolio'
import { titleOf, MORALE_START, START_LEVEL, TRAITS, mentorships } from '../crew'
import { hirePrice } from '../prices'
import { ComputerChoice, bestAffordableComputer } from './GearPanel'
import { HireHint, PersonBadges, useHireHints } from './PersonBadges'
import type { ComputerId } from '../shop'

type Sort = 'capacity' | 'salary' | 'value'

export default function HireView({ state, pf, dispatch, back }: { state: GameState; pf: Portfolio; dispatch: (action: GameAction) => void; back: () => void }) {
  const [sort, setSort] = useState<Sort>('value')
  const [pick, setPick] = useState<ComputerId | null>(null)
  // The default is the best computer the cash allows; a pick the cash no longer covers falls back to it.
  const computer = pick ?? bestAffordableComputer(state, pf)
  const full = hireSlots(pf) === 0
  const hints = useHireHints(pf, state.month)
  const candidates = pf.candidates.map((candidate) => {
    const employee: Employee = { ...candidate, tenure: 0, trainings: 0, morale: MORALE_START, level: START_LEVEL[candidate.archetype] ?? 1, gear: computer === 'none' ? { computer, pieces: {} } : { computer, computerMonth: portfolioMonth(pf), pieces: {} } }
    const hiringPlan = { ...pf, employees: [...pf.employees, employee] }
    return { employee, hiringPlan, capacity: employeeCapacity(hiringPlan, employee) }
  }).sort((a, b) => sort === 'capacity' ? b.capacity - a.capacity : sort === 'salary'
    ? a.employee.salary - b.employee.salary : b.capacity / b.employee.salary - a.capacity / a.employee.salary)

  if (pf.level < 2) {
    return (
      <div className="screen">
        <SubHead title="İşe al" back={back} />
        <UpgradeCard state={state} dispatch={dispatch} open={canDecide(state)} />
      </div>
    )
  }

  return (
    <div className="screen">
      <SubHead title="İşe al" back={back} />
      <div className="chips" role="group" aria-label="Sırala">
        {([['value', 'Verim'], ['capacity', 'Kapasite'], ['salary', 'Maaş']] as const).map(([id, label]) => (
          <button key={id} type="button" className="chip" aria-pressed={sort === id} onClick={() => setSort(id)}>{label}</button>
        ))}
      </div>
      <ComputerChoice value={computer} state={state} pf={pf} onChange={setPick} />
      {pf.week > 1 && <p className="screen-note">Ay içinde işe alınan, başladığı haftadan itibaren çalışır ve o haftalar için maaş alır.</p>}
      {!full && pf.level >= HOT_DESK.fromLevel && payrollHeadcount(pf) >= OFFICES[pf.level].people && <p className="screen-note">Paylaşımlı çalışma · herkeste kapasite −%{Math.abs(HOT_DESK.capacityPercent)}.</p>}
      {full && <p className="screen-note">Ekip dolu: bu ofiste en fazla {countText(headcountLimit(pf.level))} kişi. Birini işten çıkarıp yenisini alabilirsin.</p>}
      <div className="card-list">
        {candidates.map(({ employee: c, hiringPlan, capacity }) => {
          const archetype = ARCHETYPES[c.archetype]
          const trait = TRAITS[c.trait]
          const after = officeLoad(pf, 0, hiringPlan)
          return (
            <article key={c.id} className="team-card candidate-card" aria-label={c.name}>
              <div className="employee-identity">
                <Avatar look={employeeLook(c.name)} scale={1.25} label={c.name} />
                <div><strong>{c.name}</strong><small>{titleOf(c.level)} · {SPECIALTIES[employeeSpecialty(c)].label}</small><PersonBadges person={c} month={state.month} /></div>
              </div>
              <dl className="team-metrics detail-metrics">
                <DetailMetric label="Kapasite" icon={<FinanceIcon />} tone="impact-tone-gain">{sbText(capacity)}</DetailMetric>
                <DetailMetric label="Hata payı" icon={<ShieldIcon />}>%{employeeErrorRate(c, false, mentorships(hiringPlan.employees).has(c.id))}</DetailMetric>
                <DetailMetric label="Aylık brüt maaş" icon={<WalletIcon />} tone="impact-tone-loss">−{tl(c.salary)}</DetailMetric>
              </dl>
              <dl className="employee-effects candidate-effects">
                <div><dt>{archetype.label}</dt><dd>{archetype.blurb}</dd></div>
                <div><dt>{trait.label}</dt><dd>{trait.blurb}</dd></div>
              </dl>
              <HireHint text={hints[c.id]} />
              <div className="client-actions">
                <ImpactLabel kind="capacity" tone={after < officeLoad(pf) ? 'gain' : 'neutral'} text={`Ekip doluluğu %${officeLoad(pf)} → %${after}`} />
                <button type="button" className="chip chip-solid" disabled={full || !canDecide(state)} onClick={() => { dispatch({ type: 'HIRE_EMPLOYEE', candidateId: c.id, computer }); back() }}>İşe al{hirePrice(pf, state.month, computer) > 0 ? ` · ${tl(hirePrice(pf, state.month, computer))}` : ''}</button>
                <small>{NEXT_WEEK_NOTE}</small>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

