import { monthName } from '../../calendar'
import { COURSE_IDS, COURSES } from '../../management'
import { sbText } from '../../format'
import { HeartIcon, MedalIcon } from '../../icons'
import { ARCHETYPES, type Employee, type Portfolio } from '../../portfolio'
import { titleOf, MAX_LEVEL, MENTEE_CAPACITY, MENTEE_ERROR, MENTOR_CAPACITY, PROMOTION_ERROR_BASELINE, PROMOTION_MONTHS, TALENTS, eligibleForPromotion, mentorships, monthsToPromotion, moraleEffectText } from '../../crew'

/** The career (next grade, last promotion, courses, leave) and the personality part of the old card: what the card view does not cover. */
export default function EmployeeExtras({ pf, employee, errorRate }: { pf: Portfolio; employee: Employee; errorRate: number }) {
  const pairs = mentorships(pf.employees)
  const mentor = pf.employees.find((e) => e.id === pairs.get(employee.id))
  const mentee = pf.employees.find((e) => pairs.get(e.id) === employee.id)
  const months = monthsToPromotion(employee, errorRate)
  const promotion = months > 0 ? `${months} ay kaldı` : eligibleForPromotion(employee, errorRate) ? 'Hazır' : 'Moral bekleniyor'
  const talents = Object.values(TALENTS).filter((talent) => talent.level <= employee.level)
  const moraleEffect = moraleEffectText(employee.morale)
  const studied = COURSE_IDS.filter((course) => employee.courses?.[course])
  const legacyCourses = employee.trainings - studied.reduce((sum, course) => sum + (employee.courses?.[course] ?? 0), 0)
  const archetype = ARCHETYPES[employee.archetype]
  return (
    <>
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
      <section className="detail-section" aria-label="Yetenekler">
        <h3><HeartIcon />Çalışma tarzı ve yetenekler</h3>
        <dl className="employee-effects">
          <div><dt>{archetype.label}</dt><dd>{archetype.blurb}</dd></div>
          {talents.map((talent) => <div key={talent.name}><dt>{talent.name}</dt><dd>{talent.detail}</dd></div>)}
          {mentor && <div><dt>Mentoru {mentor.name}</dt><dd>Kapasite +{sbText(MENTEE_CAPACITY)}, hata payı −{MENTEE_ERROR} puan.</dd></div>}
          {mentee && <div><dt>{mentee.name} ile mentorluk</dt><dd>Eğitim süresi kapasiteden {sbText(MENTOR_CAPACITY)} düşürür.</dd></div>}
          {moraleEffect && <div><dt>Moralin etkisi</dt><dd>{moraleEffect}</dd></div>}
        </dl>
      </section>
    </>
  )
}
