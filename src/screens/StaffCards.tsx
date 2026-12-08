import { severancePay } from '../economy'
import { monthName } from '../calendar'
import { COURSE_IDS, COURSES } from '../management'
import type { ReactNode } from 'react'
import type { GameAction, GameState } from '../game'
import { countText, sbText, tl } from '../format'
import { HeartIcon, MedalIcon, ShieldIcon, WalletIcon } from '../icons'
import DetailMetric from './DetailMetric'
import ConfirmChip from '../ConfirmChip'
import { ARCHETYPES, employeeErrorRate, employeeSpecialty, SPECIALTIES, boardLoads, type Employee, type Portfolio } from '../portfolio'
import { PersonBadges, PersonSupports } from './PersonBadges'
import PersonCertificates from './PersonCertificates'
import { titleOf, MAX_LEVEL, MENTEE_CAPACITY, MENTEE_ERROR, MENTOR_CAPACITY, PROMOTION_ERROR_BASELINE, PROMOTION_MONTHS, TALENTS, TRAITS, eligibleForPromotion, mentorships, monthsToPromotion, moraleBand, moraleEffectText } from '../crew'
import Avatar from '../Avatar'
import { lookFor } from '../look'
import { GearSection, isFullSet } from './GearPanel'

type Props = { dispatch: (action: GameAction) => void }

/** The person cards of the Team sheet: the shared frame, the work-load bar and the employee's own card. */
export function StaffCard({ gold, avatar, role, detail, children }: { gold?: boolean; avatar?: ReactNode; role: string; detail?: string; children: ReactNode }) {
  return (
    <section className={`team-card employee-profile${gold ? ' gear-gold' : ''}`} aria-label="Çalışan özeti">
      <div className="employee-identity">
        {avatar}
        <div><strong>{role}</strong>{detail && <small>{detail}</small>}</div>
      </div>
      {children}
    </section>
  )
}

export function EmployeeCard({ state, dispatch, pf, employee, onFire, onRestyle }: { state: GameState; dispatch: Props['dispatch']; pf: Portfolio; employee: Employee; onFire?: () => void; onRestyle?: () => void }) {
  const archetype = ARCHETYPES[employee.archetype]
  const trait = TRAITS[employee.trait]
  const pairs = mentorships(pf.employees)
  const mentor = pf.employees.find((e) => e.id === pairs.get(employee.id))
  const mentee = pf.employees.find((e) => pairs.get(e.id) === employee.id)
  const errorRate = employeeErrorRate(employee, false, !!mentor)
  const months = monthsToPromotion(employee, errorRate)
  const promotion = months > 0 ? `${months} ay kaldı` : eligibleForPromotion(employee, errorRate) ? 'Hazır' : 'Moral bekleniyor'
  const talents = Object.values(TALENTS).filter((talent) => talent.level <= employee.level)
  const moraleEffect = moraleEffectText(employee.morale)
  const studied = COURSE_IDS.filter((course) => employee.courses?.[course])
  const legacyCourses = employee.trainings - studied.reduce((sum, course) => sum + (employee.courses?.[course] ?? 0), 0)
  return (
    <StaffCard gold={isFullSet(pf, employee.id)} role={titleOf(employee.level)} detail={`${SPECIALTIES[employeeSpecialty(employee)].label} · ${employee.tenure} aydır ekipte`} avatar={<Avatar look={lookFor(employee)} scale={1.25} label={employee.name} />}>
      <PersonBadges person={employee} month={state.month} />
      <PersonSupports pf={pf} employee={employee} month={state.month} />
      <dl className="team-metrics detail-metrics">
        <DetailMetric label="Moral" icon={<HeartIcon />} tone={`loyalty-dot loyalty-${moraleBand(employee.morale)}`}>{employee.morale}/100</DetailMetric>
        <DetailMetric label="Hata payı" icon={<ShieldIcon />}>%{errorRate}</DetailMetric>
        <DetailMetric label="Aylık brüt maaş" icon={<WalletIcon />}>{tl(employee.salary)}</DetailMetric>
      </dl>
      <WorkLoad pf={pf} personId={employee.id} />
      <GearSection state={state} pf={pf} personId={employee.id} dispatch={dispatch} />
      <PersonCertificates state={state} employeeId={employee.id} dispatch={dispatch} />

      {(employee.level < MAX_LEVEL || employee.promotedAtTenure !== undefined || employee.trainings > 0 || employee.leave) && <section className="detail-section" aria-label="Kariyer">
        <h3><MedalIcon />Kariyer</h3>
        {employee.level < MAX_LEVEL && <>
          <div className="employee-section-label"><strong>Sonraki unvan · {titleOf(employee.level + 1)}</strong><span className={`tag${promotion === 'Hazır' ? ' tag-ok' : ''}`}>{promotion}</span></div>
          <p>En az {PROMOTION_MONTHS} ay ve 50 moral gerekir. %{PROMOTION_ERROR_BASELINE} üzerindeki her hata puanı süreye 1 ay ekler.</p>
        </>}
        {employee.promotedAtTenure !== undefined && <p><b>Son terfi</b> · {employee.promotedAtTenure}. kıdem ayında</p>}
        {employee.trainings > 0 && <p><b>Eğitim</b> · {[
          ...studied.map((course) => `${COURSES[course].label} ×${employee.courses?.[course]}`),
          ...(legacyCourses > 0 ? [`${legacyCourses} genel kurs`] : []),
        ].join(' · ')}</p>}
        {employee.leave && <p><b>Yıllık izin</b> · {employee.leave.active ? 'Bu ay izinde' : monthName(employee.leave.month)}</p>}
      </section>}

      <section className="detail-section" aria-label="Kişilik ve yetenekler">
        <h3><HeartIcon />Kişilik ve yetenekler</h3>
        <dl className="employee-effects">
          <div><dt>{trait.label}</dt><dd>{trait.blurb}</dd></div>
          <div><dt>{archetype.label}</dt><dd>{archetype.blurb}</dd></div>
          {talents.map((talent) => <div key={talent.name}><dt>{talent.name}</dt><dd>{talent.detail}</dd></div>)}
          {mentor && <div><dt>Mentoru {mentor.name}</dt><dd>Kapasite +{sbText(MENTEE_CAPACITY)}, hata payı −{MENTEE_ERROR} puan.</dd></div>}
          {mentee && <div><dt>{mentee.name} ile mentorluk</dt><dd>Eğitim süresi kapasiteden {sbText(MENTOR_CAPACITY)} düşürür.</dd></div>}
          {moraleEffect && <div><dt>Moralin etkisi</dt><dd>{moraleEffect}</dd></div>}
        </dl>
      </section>

      {(onRestyle || onFire) && <div className="employee-actions">
        {onRestyle && <button type="button" className="chip" onClick={onRestyle}>👔 Görünümü değiştir</button>}
        {onFire && <ConfirmChip label={severancePay(employee.salary, employee.tenure) > 0 ? `İşten çıkar · ${tl(severancePay(employee.salary, employee.tenure))} tazminat` : 'İşten çıkar · tazminat yok'} onConfirm={onFire} />}
      </div>}
    </StaffCard>
  )
}

/** Assigned work against the person's monthly capacity. */
export function WorkLoad({ pf, personId }: { pf: Portfolio; personId: string }) {
  if (pf.employees.length === 0) return null
  const row = boardLoads(pf).find((r) => r.person.id === personId)
  if (!row) return null
  const pct = row.capacity > 0 ? Math.min(100, Math.round((row.used / row.capacity) * 100)) : 0
  return (
    <div className={`employee-workload${row.used > row.capacity ? ' is-over' : ''}`}>
      <div className="employee-section-label"><small>İş / kapasite</small><strong>{countText(row.used)}/{sbText(row.capacity)}</strong></div>
      <span className="bar bar-small" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
      <small>{row.clients.length ? `${countText(row.clients.length)} atanmış müşteri` : 'Ortak havuz'}</small>
    </div>
  )
}
