import type { BuyPeopleAction } from '../account/paidPeople'
import { severancePay } from '../economy'
import { HOT_DESK, OFFICES, employerCost, headcountLimit } from '../economy'
import { monthName } from '../calendar'
import { COURSE_IDS, COURSES, FOUNDER_ARCHETYPES, lawCourses, leaveOptions } from '../management'
import { useState, type ReactNode } from 'react'
import './lists.css'
import { canDecide, type GameAction, type GameState } from '../game'
import { countText, sbText, tl, tlShort } from '../format'
import { HeartIcon, MedalIcon, PlusIcon, ShieldIcon, WalletIcon } from '../icons'
import DetailMetric from './DetailMetric'
import ConfirmChip from '../ConfirmChip'
import {
  ARCHETYPES,
  hireSlots,
  payrollHeadcount,
  founderCapacity,
  KOKSAL_CAPACITY,
  KOKSAL_ERROR,
  KOKSAL_HOLDING_ERROR,
  capacityOf,
  employeeErrorRate,
  founderErrorRate,
  salaryTotal,
  SPECIALTIES,
  boardOpen,
  employeeSpecialty,
  founderSpecialty,
  type Employee,
  type Portfolio,
} from '../portfolio'
import UpgradeCard from '../UpgradeCard'
import HireView from './HireView'
import { PersonBadges, PersonSupports } from './PersonBadges'
import BulkHire from './BulkHire'
import DevPanel from './DevPanel'
import BranchPanel from './BranchPanel'
import { titleOf, INTERN_CAPACITY, MAX_LEVEL, MENTEE_CAPACITY, MENTEE_ERROR, MENTOR_CAPACITY, PROMOTION_ERROR_BASELINE, PROMOTION_MONTHS, TALENTS, TEA_BREAK_CAPACITY_PERCENT, TEA_BREAK_MORALE, TEA_BREAK_WEEK, TEA_PLANS, TRAITS, eligibleForPromotion, mentorships, monthsToPromotion, moraleBand, moraleEffectText } from '../crew'
import { koksalPay, internMonthlyPay, teaPrice, tekirPay } from '../prices'
import HelpButton from '../HelpButton'
import EmptyState from '../EmptyState'
import Avatar from '../Avatar'
import { lookFor, lookOf, type Look } from '../look'
import CharacterCreator, { hasLocks } from '../CharacterCreator'
import BoardSheet, { boardSummary } from './BoardSheet'
import { boardLoads, capacityOutlook } from '../portfolio'
import Sheet from '../Sheet'
import { GearMini, GearSection, TeamGearComplete, isFullSet } from './GearPanel'

type Props = { state: GameState; dispatch: (action: GameAction | BuyPeopleAction) => void }

export default function TeamScreen({ state, dispatch }: Props) {
  const pf = state.portfolio
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [hiring, setHiring] = useState(false)
  const [bulk, setBulk] = useState(false)
  const [board, setBoard] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [dressing, setDressing] = useState<{ id: string; name: string; look: Look } | null>(null)
  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Ekip</h2></header>
        <EmptyState quip="Şimdilik ofiste bir sen, bir ben varız.">İlk ayı tamamlayınca ekibini kurabilirsin. Önce kendi başına çalışırsın.</EmptyState>
      </div>
    )
  }
  if (hiring) return <HireView state={state} pf={pf} dispatch={dispatch} back={() => setHiring(false)} />
  const plannedLeaves = pf.employees.filter((employee) => employee.leave && employee.leave.month >= state.month)
  const canEdit = canDecide(state)
  const canDistribute = (pf.clients.length > 0 || pf.level === 5) && boardOpen(pf)
  const founderName = state.profile?.founderName ?? 'Kurucu'
  return (
    <div className="screen team-screen">
      <header className="screen-head">
        <h2>Ekip</h2>
        {pf.level === 1
          ? <button type="button" className="head-action is-locked" onClick={() => setHiring(true)} aria-label="İşe alım kilitli: 2. seviye ofiste açılır"><span aria-hidden="true">🔒</span> İşe al · 2. seviye</button>
          : hireSlots(pf) === 0
          ? <button type="button" className="head-action is-locked" onClick={() => setHiring(true)}><span aria-hidden="true">🔒</span> Ekip dolu · {countText(payrollHeadcount(pf))}/{countText(headcountLimit(pf.level))}</button>
          : <button type="button" className="head-action" onClick={() => setHiring(true)}><PlusIcon /> İşe al</button>}
      </header>
      <p className="screen-note">{countText(payrollHeadcount(pf))} / {countText(OFFICES[pf.level].people)} kişi{pf.level >= HOT_DESK.fromLevel && ` · paylaşımlı masayla en fazla ${countText(headcountLimit(pf.level))} kişi, herkes −%${Math.abs(HOT_DESK.capacityPercent)} kapasite`}</p>
      {pf.level >= 3 && <button type="button" className="chip" onClick={() => setBulk(true)}>Toplu işe alım</button>}
      {bulk && <BulkHire state={state} pf={pf} dispatch={dispatch} close={() => setBulk(false)} />}
      <TeamSummary pf={pf} canEdit={canEdit} onBoard={canDistribute ? () => setBoard(true) : undefined} />
      {plannedLeaves.length > 0 && <button type="button" className="row-button january-link" onClick={() => setLeaveOpen(true)}>Yıllık izin takvimi <span className="tag">{countText(plannedLeaves.length)} çalışan</span></button>}
      {leaveOpen && <Sheet title="Yıllık izin takvimi" onClose={() => setLeaveOpen(false)}>
        <p className="sheet-note">İzin, seçilen ayda çalışanın yaklaşık bir haftalık kapasitesini düşürür. Yaz talepleri varsayılan olarak Ağustos’a planlanır. Ay başlamadan önce işleri dağıtabilirsin.</p>
        <ul className="management-list">
          {plannedLeaves.map((employee) => <li key={employee.id}>
            <div><strong>{employee.name}</strong><small>{employee.leave?.active ? 'Bu ay izinde' : `${monthName(employee.leave!.month)} için planlandı`}</small></div>
            <select aria-label={`${employee.name} izin ayı`} className="management-select" value={employee.leave!.month} disabled={!canEdit}
              onChange={(event) => dispatch({ type: 'PLAN_LEAVE', employeeId: employee.id, month: Number(event.target.value) })}>
              {leaveOptions(state.month).map((month) => <option value={month} key={month}>{monthName(month)}</option>)}
            </select>
          </li>)}
        </ul>
      </Sheet>}
      {board && <BoardSheet state={state} dispatch={dispatch} onClose={() => setBoard(false)} />}
      {dressing && <Sheet title={`${dressing.name} · görünüm`} onClose={() => setDressing(null)} footer={
        <div className="dress-actions">
          <button type="button" className="secondary-button" onClick={() => { dispatch({ type: 'SET_EMPLOYEE_LOOK', employeeId: dressing.id, look: null }); setDressing(null) }}>İlk hâline döndür</button>
          <button type="button" className="primary-button" disabled={hasLocks(dressing.look, pf.level)} onClick={() => { dispatch({ type: 'SET_EMPLOYEE_LOOK', employeeId: dressing.id, look: dressing.look }); setDressing(null) }}>Kaydet</button>
        </div>
      }>
        <CharacterCreator who="employee" look={dressing.look} officeLevel={pf.level} onChange={(look) => setDressing({ ...dressing, look })} />
      </Sheet>}
      {pf.employees.length > 0 && (
        <div className="team-list-heading">
          <h3>Çalışanlar</h3>
          <span>İş / kapasite <HelpButton title="İş ve kapasite"><p>İlk sayı kişiye atanan iş yükünü, ikinci sayı kapasitesini gösterir. Atanmayan işler ve boş kapasite ortak havuzda buluşur.</p></HelpButton></span>
        </div>
      )}
      <TeamGearComplete state={state} pf={pf} dispatch={dispatch} />
      <div className="row-list">
        <PersonRow
          avatar={state.profile ? <Avatar look={lookOf(state.profile)} scale={1} label={founderName} /> : null}
          name={founderName} tag="Sen"
          line={SPECIALTIES[founderSpecialty(pf)].label}
          pf={pf} personId="founder" gear onOpen={() => setOpen('founder')}
        />
        {payrollHeadcount(pf) <= 20 && pf.employees.map((employee) => (
          <PersonRow
            key={employee.id}
            id={`emp-${employee.id}`}
            avatar={<Avatar look={lookFor(employee)} scale={1} label={employee.name} />}
            name={employee.name} stars={employee.level}
            line={SPECIALTIES[employeeSpecialty(employee)].label}
            morale={employee.morale}
            pf={pf} personId={employee.id} gear onOpen={() => setOpen(employee.id)}
          />
        ))}
        {payrollHeadcount(pf) > 20 && Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((level) => {
          const group = pf.employees.filter((employee) => employee.level === level)
          if (!group.length) return null
          return <details key={level} className="team-group"><summary><strong>{titleOf(level)} · {countText(group.length)} kişi</strong><span>{tlShort(group.reduce((sum, employee) => sum + employerCost(employee.salary), 0))}/ay</span></summary>
            {group.map((employee) => <PersonRow key={employee.id} id={`emp-${employee.id}`} avatar={<Avatar look={lookFor(employee)} scale={1} label={employee.name} />} name={employee.name} line={SPECIALTIES[employeeSpecialty(employee)].label} morale={employee.morale} pf={pf} personId={employee.id} onOpen={() => setOpen(employee.id)} />)}
          </details>
        })}
        {pf.level >= 2 && pf.employees.length === 0 && <EmptyState quip="Masalar boş, çay soğuyor. Birini işe al da dem tazelensin.">Masalar boş. Bir uzman al; aylık maaşı gider yazılır.</EmptyState>}
        {pf.level >= 2 && (
          <PersonRow avatar={<Avatar person="tekir" scale={0.9} label="Tekir Abi" />} name="Tekir Abi" line={pf.tekir ? (pf.tea > 0 ? `Çaycı · ${TEA_PLANS[pf.tea].label}` : 'Çaycı · çay molası seçilebilir') : 'Çaycı · işe alınabilir'}
            side={<span className={`row-status${pf.tekir ? ' is-ok' : ''}`}>{tl(tekirPay(pf, state.month))}/ay</span>} onOpen={() => setOpen('tekir')} />
        )}
        {pf.koksal && <PersonRow avatar={<Avatar person="koksal" scale={1} label="Köksal Bey" />} name="Köksal Bey" line={`Bordro analisti · +${sbText(KOKSAL_CAPACITY)}`} side={<span className="row-status">{tl(koksalPay(pf, state.month))}</span>} onOpen={() => setOpen('koksal')} />}
        {pf.intern > 0 && <PersonRow avatar={<span className="row-glyph" aria-hidden="true">🎒</span>} name="Stajyer" line={`${pf.intern} ay daha · +${sbText(INTERN_CAPACITY)}`} side={<span className="row-status">{tl(internMonthlyPay(pf, state.month))}</span>} onOpen={() => setOpen('intern')} />}
      </div>
      {pf.level === 1 && <p className="screen-note">İşe alım 2. seviye ofiste açılır.</p>}
      {open && (
        <Sheet title={open === 'founder' ? founderName : open === 'tekir' ? 'Tekir Abi' : open === 'koksal' ? 'Köksal Bey' : open === 'intern' ? 'Stajyer' : pf.employees.find((e) => e.id === open)?.name ?? 'Ekip'} onClose={() => setOpen(null)}>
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
          {pf.employees.filter((e) => e.id === open).map((employee) => (
            <EmployeeCard key={employee.id} state={state} dispatch={dispatch} pf={pf} employee={employee} onRestyle={() => { setOpen(null); setDressing({ id: employee.id, name: employee.name, look: lookFor(employee) }) }} onFire={canEdit ? () => { setOpen(null); dispatch({ type: 'FIRE_EMPLOYEE', employeeId: employee.id }) } : undefined} />
          ))}
          {open === 'tekir' && (
            <StaffCard role="Çaycı" detail={pf.tekir ? `Her ay ${TEA_BREAK_WEEK}. hafta çay molası` : 'İşe alınabilir'} avatar={<Avatar person="tekir" scale={1.25} label="Tekir Abi" />}>
              <dl className="team-metrics">
                <div><dt>Aylık brüt maaş</dt><dd>{tl(tekirPay(pf, state.month))}</dd></div>
                <div><dt>Mola morali</dt><dd className="loyalty-dot loyalty-high">+{TEA_BREAK_MORALE} puan</dd></div>
                <div><dt>Mola kapasitesi</dt><dd>−%{TEA_BREAK_CAPACITY_PERCENT} (haftalık)</dd></div>
              </dl>
              {!pf.tekir && <button type="button" className="chip chip-solid staff-hire" disabled={!canEdit} onClick={() => dispatch({ type: 'BUY_PEOPLE', request: { type: 'HIRE_TEKIR' } })}>İşe al</button>}
              {pf.tekir && (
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
              )}
            </StaffCard>
          )}
          {open === 'koksal' && (
            <StaffCard role="Bordro analisti" detail="Kendi masasında" avatar={<Avatar person="koksal" scale={1.25} label="Köksal Bey" />}>
              <dl className="team-metrics">
                <div><dt>Kapasite</dt><dd>+{sbText(KOKSAL_CAPACITY)}</dd></div>
                <div><dt>Hata payı</dt><dd>−{KOKSAL_ERROR} puan</dd></div>
                <div><dt>Aylık brüt maaş</dt><dd>{tl(koksalPay(pf, state.month))}</dd></div>
              </dl>
              <small>Holding dosyalarında hata riskini {KOKSAL_HOLDING_ERROR} puan daha düşürür.</small>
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
      )}
      {pf.level < 5 && <UpgradeCard state={state} dispatch={dispatch} open={canEdit} />}
      {pf.level >= 5 && <DevPanel state={state} dispatch={dispatch} />}
      {pf.level >= 5 && <BranchPanel state={state} dispatch={dispatch} />}
    </div>
  )
}

function TeamSummary({ pf, canEdit, onBoard }: { pf: Portfolio; canEdit: boolean; onBoard?: () => void }) {
  if (pf.employees.length === 0) return null
  const average = Math.round(pf.employees.reduce((sum, e) => sum + e.morale, 0) / pf.employees.length)
  const unhappy = pf.employees.filter((e) => moraleBand(e.morale) === 'low').length
  const support = [pf.tekir && 'Tekir Abi', pf.koksal && 'Köksal Bey', pf.intern > 0 && 'stajyer'].filter(Boolean)
  const board = onBoard ? boardSummary(pf) : null
  return (
    <section className="team-card" aria-label="Ekip özeti">
      <div className="team-card-head"><strong>Sen + {countText(pf.employees.length)} çalışan</strong><small>{countText(payrollHeadcount(pf))}/{countText(headcountLimit(pf.level))} kişi</small></div>
      <dl className="team-metrics">
        <div><dt>Aylık kapasite</dt><dd>{sbText(capacityOf(pf))}</dd></div>
        <div><dt>Ort. moral</dt><dd className={`loyalty-dot loyalty-${moraleBand(average)}`}>{average}/100</dd></div>
        <div><dt>Aylık brüt maaş</dt><dd>{tlShort(salaryTotal(pf))}</dd></div>
      </dl>
      {support.length > 0 && <small>{support.join(', ')} maaş toplamına dahil.</small>}
      {unhappy > 0 && <small className="team-warn">{countText(unhappy)} çalışanın morali düşük.</small>}
      {board && (
        <button type="button" className="team-board-action" onClick={onBoard}>
          <span><strong>İş dağıtımı</strong><small>{board.total ? `${countText(board.assigned)} atandı · ${countText(board.total - board.assigned)} ortak havuzda` : 'Henüz müşteri yok'}</small></span>
          <span className="status-go">{canEdit ? 'Dağıt' : 'Gör'} ›</span>
        </button>
      )}
    </section>
  )
}

/** One compact line per person, like the clients list: portrait, name, role, and their share of work on the board. */
function PersonRow({ id, avatar, name, tag, stars, line, morale, pf, personId, gear, side, onOpen }: {
  gear?: boolean; id?: string; avatar: React.ReactNode; name: string; tag?: string; stars?: number; line: string; morale?: number
  pf?: Portfolio; personId?: string; side?: React.ReactNode; onOpen: () => void
}) {
  // Working alone, the founder carries all of the month's open work: show the same figure as the office's "Bu ay" card.
  const solo = pf && personId === 'founder' && pf.employees.length === 0 ? capacityOutlook(pf) : undefined
  const load = solo ? { used: solo.workLeft, capacity: solo.capacityLeft } : pf && personId ? boardLoads(pf).find((r) => r.person.id === personId) : undefined
  const pct = load && load.capacity > 0 ? Math.min(100, Math.round((load.used / load.capacity) * 100)) : 0
  return (
    <button type="button" id={id} className={`client-row person-row${gear && pf && personId && isFullSet(pf, personId) ? ' gear-gold' : ''}`} onClick={onOpen}>
      <span className="row-avatar">{avatar}</span>
      <span className="client-row-main">
        <strong><span className="person-name">{name}</span>{tag && <span className="tag">{tag}</span>}{stars !== undefined && <span className="row-stars" aria-label={`Unvan ${titleOf(stars)}`}>{'★'.repeat(stars)}</span>}</strong>
        <small>{line}{morale !== undefined && <> · <span className={`loyalty-dot loyalty-${moraleBand(morale)}`} aria-label={`Moral ${morale}`}>♥ {morale}</span></>}</small>
        {gear && pf && personId && <GearMini pf={pf} personId={personId} />}
      </span>
      <span className="client-row-side">
        {side ?? (load ? <span className={`row-status${load.used > load.capacity ? ' is-warn' : ''}`} title={`Atanan iş ${sbText(load.used)} / kapasite ${sbText(load.capacity)}`}><i style={{ width: `${pct}%` }} aria-hidden="true" />{countText(load.used)}/{countText(load.capacity)}</span> : null)}
        <span className="row-chevron" aria-hidden="true">›</span>
      </span>
    </button>
  )
}

function StaffCard({ gold, avatar, role, detail, children }: { gold?: boolean; avatar?: ReactNode; role: string; detail?: string; children: ReactNode }) {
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

function EmployeeCard({ state, dispatch, pf, employee, onFire, onRestyle }: { state: GameState; dispatch: Props['dispatch']; pf: Portfolio; employee: Employee; onFire?: () => void; onRestyle?: () => void }) {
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
function WorkLoad({ pf, personId }: { pf: Portfolio; personId: string }) {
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
