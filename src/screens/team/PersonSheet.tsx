import { FOUNDER_ARCHETYPES, lawCourses } from '../../management'
import type { GameAction, GameState } from '../../game'
import { sbText, tl } from '../../format'
import Avatar from '../../Avatar'
import HelpButton from '../../HelpButton'
import Sheet from '../../Sheet'
import { lookOf } from '../../look'
import { INTERN_CAPACITY, TEA_BREAK_CAPACITY_PERCENT, TEA_BREAK_MORALE, TEA_BREAK_WEEK, TEA_PLANS } from '../../crew'
import { KOKSAL } from '../../portfolio/castRules'
import { founderCapacity, founderErrorRate, founderSpecialty, SPECIALTIES, type Portfolio } from '../../portfolio'
import { koksalPay, internMonthlyPay, teaPrice, tekirPay } from '../../prices'
import { GearSection, isFullSet } from '../GearPanel'
import EmployeeProfile from './EmployeeProfile'
import { StaffCard, WorkLoad } from './StaffCard'

export type PersonId = 'founder' | 'tekir' | 'koksal' | 'intern' | string

type Props = { state: GameState; pf: Portfolio; open: PersonId; canEdit: boolean; dispatch: (action: GameAction) => void; onClose: () => void; onRestyle: (id: string) => void }

/** The sheet of one person of the team: an employee's card, or the founder, Tekir Abi, Köksal Bey and the intern. */
export default function PersonSheet({ state, pf, open, canEdit, dispatch, onClose, onRestyle }: Props) {
  const founderName = state.profile?.founderName ?? 'Kurucu'
  const employee = pf.employees.find((e) => e.id === open)
  const title = open === 'founder' ? founderName : open === 'tekir' ? 'Tekir Abi' : open === 'koksal' ? 'Köksal Bey' : open === 'intern' ? 'Stajyer' : employee?.name ?? 'Ekip'
  return (
    <Sheet title={title} onClose={onClose}>
      {open === 'founder' && (
        <StaffCard gold={isFullSet(pf, 'founder')} role={pf.founderArchetype ? FOUNDER_ARCHETYPES[pf.founderArchetype].label : 'Kurucu'} detail={SPECIALTIES[founderSpecialty(pf)].label} avatar={state.profile && <Avatar look={lookOf(state.profile)} scale={1.25} label={founderName} />}>
          <dl className="team-metrics">
            <div><dt>Kapasite</dt><dd>{sbText(founderCapacity(pf))}</dd></div>
            <div><dt>Hata payı</dt><dd>%{founderErrorRate(pf.history.length, lawCourses(pf.founderTrainings, pf.founderCourses), pf.founderArchetype === 'inspector')}</dd></div>
            <div><dt>Eğitim</dt><dd>{pf.founderTrainings} kurs</dd></div>
          </dl>
          <WorkLoad pf={pf} personId="founder" />
          <GearSection state={state} pf={pf} personId="founder" dispatch={dispatch} />
        </StaffCard>
      )}
      {employee && <EmployeeProfile state={state} pf={pf} employee={employee} dispatch={dispatch}
        onRestyle={() => { onClose(); onRestyle(employee.id) }}
        onFire={canEdit ? () => { onClose(); dispatch({ type: 'FIRE_EMPLOYEE', employeeId: employee.id }) } : undefined} />}
      {open === 'tekir' && (
        <StaffCard role="Çaycı" detail={`Her ay ${TEA_BREAK_WEEK}. hafta çay molası`} avatar={<Avatar person="tekir" scale={1.25} label="Tekir Abi" />}>
          <dl className="team-metrics">
            <div><dt>Aylık brüt maaş</dt><dd>{tl(tekirPay(pf, state.month))}</dd></div>
            <div><dt>Mola morali</dt><dd className="loyalty-dot loyalty-high">+{TEA_BREAK_MORALE} puan</dd></div>
            <div><dt>Mola kapasitesi</dt><dd>−%{TEA_BREAK_CAPACITY_PERCENT} (haftalık)</dd></div>
          </dl>
          <div className="tea-plan">
            <strong>Çay molası <HelpButton title="Çay molası"><p>Tekir Abi çay saatini sıklaştırınca ekibin morali yükselir ama o ay iş biraz yavaşlar. Moral yavaş değişir: yüksek moral kapasite ve hata payını iyileştirir, düşük moral kötüleştirir. Plan o ayın sonuna kadar geçerlidir; ay içinde istediğin an başlatabilirsin.</p></HelpButton></strong>
            {pf.tea > 0 ? <small>Bu ay: {TEA_PLANS[pf.tea].label}.</small> : (
              <div className="tea-options">
                {TEA_PLANS.slice(1).map((plan, index) => (
                  <button key={plan.label} type="button" className="chip" disabled={!canEdit || state.cash < teaPrice(pf, state.month, index + 1) || pf.employees.length === 0} onClick={() => dispatch({ type: 'SET_TEA', level: index + 1 })}>{plan.label} · {tl(teaPrice(pf, state.month, index + 1))} · +{plan.morale} moral, −%{plan.capacityPercent} kapasite</button>
                ))}
              </div>
            )}
          </div>
        </StaffCard>
      )}
      {open === 'koksal' && (
        <StaffCard role="Genel müdür yardımcısı" detail="Kendi masasında" avatar={<Avatar person="koksal" scale={1.25} label="Köksal Bey" />}>
          <dl className="team-metrics">
            <div><dt>Ekip kapasitesi</dt><dd>+%{KOKSAL.capacityPercent}</dd></div>
            <div><dt>Hata payı</dt><dd>−{KOKSAL.error} puan</dd></div>
            <div><dt>Aylık brüt maaş</dt><dd>{tl(koksalPay(pf, state.month))}</dd></div>
          </dl>
          <small>Holding ve kurumsal müşterilerde hata riskini {KOKSAL.shield} puan daha düşürür.</small>
        </StaffCard>
      )}
      {open === 'intern' && (
        <StaffCard role="Geçici ekip üyesi" avatar={<span className="row-glyph" aria-hidden="true">🎒</span>}>
          <dl className="team-metrics">
            <div><dt>Kalan süre</dt><dd>{pf.intern} ay</dd></div>
            <div><dt>Kapasite</dt><dd>+{sbText(INTERN_CAPACITY)}</dd></div>
            <div><dt>Aylık brüt maaş</dt><dd>{tl(internMonthlyPay(pf, state.month))}</dd></div>
          </dl>
        </StaffCard>
      )}
    </Sheet>
  )
}
