import { useState } from 'react'
import './lists.css'
import type { GameAction, GameState } from '../game'
import { capacityText, signedTl, tl } from '../format'
import { officeLoad } from '../loadView'
import { PlusIcon } from '../icons'
import SubHead from './SubHead'
import ConfirmChip from '../ConfirmChip'
import {
  ARCHETYPES,
  sharedPeople,
  FOUNDER_CAPACITY,
  GOKSEL_CAPACITY,
  GOKSEL_ERROR,
  GOKSEL_HOLDING_ERROR,
  GOKSEL_SALARY,
  SEATS,
  TEAM_CAP,
  TEKIN_SALARY,
  capacityOf,
  employeeErrorRate,
  deskMate,
  founderErrorRate,
  loadBand,
  salaryTotal,
  SPECIALTIES,
  boardOpen,
  employeeSpecialty,
  founderSpecialty,
  type Candidate,
  type Employee,
  type Portfolio,
} from '../portfolio'
import { TRAINING_CAPACITY } from '../shop'
import UpgradeCard from '../UpgradeCard'
import DevPanel from './DevPanel'
import BranchPanel from './BranchPanel'
import { titleOf, INTERN_CAPACITY, INTERN_PAY, MAX_LEVEL, MENTEE_CAPACITY, MENTEE_ERROR, MENTOR_CAPACITY, MORALE_START, PROMOTION_ERROR_BASELINE, PROMOTION_MONTHS, START_LEVEL, TALENTS, TEA_BREAK_CAPACITY, TEA_BREAK_MORALE, TEA_BREAK_WEEK, TEA_PLANS, TRAITS, eligibleForPromotion, mentorships, monthsToPromotion, moraleBand, moraleEffectText } from '../crew'
import { PEOPLE_PER_DESK, deskCost } from '../shop'
import HelpButton from '../HelpButton'
import EmptyState from '../EmptyState'
import Avatar from '../Avatar'
import { GOKSEL_LOOK, employeeLook, lookOf } from '../look'
import BoardSheet, { boardSummary } from './BoardSheet'
import { boardLoads, capacityOutlook } from '../portfolio'
import Sheet from '../Sheet'
import { ShopRow } from './LateSection'

type Props = { state: GameState; dispatch: (action: GameAction) => void }

export default function TeamScreen({ state, dispatch }: Props) {
  const pf = state.portfolio
  const [hiring, setHiring] = useState(false)
  const [board, setBoard] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Ekip</h2></header>
        <EmptyState quip="Şimdilik ofiste bir sen, bir ben varız.">İlk ayı tamamlayınca ekibini kurabilirsin. Önce kendi başına çalışırsın.</EmptyState>
      </div>
    )
  }
  if (hiring) return <HireView state={state} pf={pf} dispatch={dispatch} back={() => setHiring(false)} />
  const firstWeek = pf.week === 1
  const founderName = state.profile?.founderName ?? 'Kurucu'
  return (
    <div className="screen">
      <header className="screen-head">
        <h2>Ekip</h2>
        {SEATS[pf.level] === 0
          ? <button type="button" className="head-action is-locked" onClick={() => setHiring(true)} aria-label="İşe alım kilitli: 2. seviye ofiste açılır"><span aria-hidden="true">🔒</span> İşe al · 2. seviye</button>
          : pf.employees.length >= TEAM_CAP[pf.level]
          ? <button type="button" className="head-action is-locked" onClick={() => setHiring(true)} aria-label={`Ekip dolu: bu ofiste en fazla ${TEAM_CAP[pf.level]} çalışan`}><span aria-hidden="true">🔒</span> Ekip dolu · {pf.employees.length}/{TEAM_CAP[pf.level]}</button>
          : pf.employees.length >= PEOPLE_PER_DESK * pf.desks
          ? <button type="button" className="head-action is-locked" onClick={() => setHiring(true)} aria-label="Masalar dolu: işe almak için önce masa al"><span aria-hidden="true">🔒</span> Önce masa al</button>
          : <button type="button" className="head-action" onClick={() => setHiring(true)}><PlusIcon /> İşe al</button>}
      </header>
      <TeamSummary pf={pf} onBoard={(pf.clients.length > 0 || pf.level === 5) && boardOpen(pf) ? () => setBoard(true) : undefined} />
      {pf.employees.length > 0 && pf.clients.length > 0 && <p className="screen-note">Kişilerin yanındaki sayı yalnızca ona atanmış müşterilerin işidir. Atanmamış müşteriler ortak havuzda: boşta görünen kişinin kapasitesi o işlere gider, sınırını aşan kişinin fazlasını da havuz karşılar. Toplam iş ve kapasite Müşteriler sekmesindekiyle aynıdır.</p>}
      {board && <BoardSheet state={state} dispatch={dispatch} onClose={() => setBoard(false)} />}
      <div className="row-list">
        <PersonRow
          avatar={state.profile ? <Avatar look={lookOf(state.profile)} scale={1} label={founderName} /> : null}
          name={founderName} tag="Sen"
          line={`Kurucu · ${SPECIALTIES[founderSpecialty(pf)].label}`}
          pf={pf} personId="founder" onOpen={() => setOpen('founder')}
        />
        {pf.employees.map((employee) => (
          <PersonRow
            key={employee.id}
            id={`emp-${employee.id}`}
            avatar={<Avatar look={employeeLook(employee.name)} scale={1} label={employee.name} />}
            name={employee.name} stars={employee.level}
            line={`${ARCHETYPES[employee.archetype].label} · ${SPECIALTIES[employeeSpecialty(employee)].label}`}
            morale={employee.morale}
            pf={pf} personId={employee.id} onOpen={() => setOpen(employee.id)}
          />
        ))}
        {pf.level >= 2 && pf.employees.length === 0 && <EmptyState quip="Masalar boş, çay soğuyor. Birini işe al da dem tazelensin.">Masalar boş. Bir uzman al; aylık maaşı gider yazılır.</EmptyState>}
        {pf.level >= 2 && (
          <PersonRow avatar={<Avatar tekin scale={0.9} label="Tekir Abi" />} name="Tekir Abi" line={pf.tekin ? (pf.tea > 0 ? `Çaycı · ${TEA_PLANS[pf.tea].label}` : 'Çaycı · çay molası seçilebilir') : 'Çaycı · işe alınabilir'}
            side={<span className={`row-status${pf.tekin ? ' is-ok' : ''}`}>{tl(TEKIN_SALARY)}/ay</span>} onOpen={() => setOpen('tekin')} />
        )}
        {pf.goksel && <PersonRow avatar={<Avatar look={GOKSEL_LOOK} scale={1} label="Köksal Bey" />} name="Köksal Bey" line={`Bordro analisti · +${GOKSEL_CAPACITY} kapasite`} side={<span className="row-status">{tl(GOKSEL_SALARY)}</span>} onOpen={() => setOpen('goksel')} />}
        {pf.intern > 0 && <PersonRow avatar={<span className="row-glyph" aria-hidden="true">🎒</span>} name="Stajyer" line={`${pf.intern} ay daha · +${INTERN_CAPACITY} kapasite`} side={<span className="row-status">{tl(INTERN_PAY)}</span>} onOpen={() => setOpen('intern')} />}
      </div>
      <p className="screen-note">
        {pf.level === 1 ? 'Bu ofiste çalışan alınamaz. 2. seviye ofiste 2 çalışan masası olur; masa paylaşırsa 4 çalışan sığar.' : `Çalışan ${pf.employees.length}/${TEAM_CAP[pf.level]} (${pf.desks} masa, masa başına en fazla ${PEOPLE_PER_DESK}) · ekip kapasitesi ${capacityText(pf)} · aylık maaş ${tl(salaryTotal(pf))}`}
      </p>
      {open && (
        <Sheet title={open === 'founder' ? founderName : open === 'tekin' ? 'Tekir Abi' : open === 'goksel' ? 'Köksal Bey' : open === 'intern' ? 'Stajyer' : pf.employees.find((e) => e.id === open)?.name ?? 'Ekip'} onClose={() => setOpen(null)}>
          {open === 'founder' && (
            <div className="client-card">
              <div className="member">
                {state.profile && <Avatar look={lookOf(state.profile)} scale={2} label={founderName} />}
                <div className="client-top"><div><strong>{founderName}</strong><small>Kurucu · {SPECIALTIES[founderSpecialty(pf)].label} uzmanı · kapasite {FOUNDER_CAPACITY + TRAINING_CAPACITY * pf.founderTrainings} · hata payı %{founderErrorRate(pf.history.length, pf.founderTrainings)}</small></div><span className="tag">Sen</span></div>
              </div>
              <WorkLoad pf={pf} personId="founder" />
            </div>
          )}
          {pf.employees.filter((e) => e.id === open).map((employee) => (
            <EmployeeCard key={employee.id} pf={pf} employee={employee} onSwap={firstWeek && !pf.event && state.phase === 'week' ? (otherId) => dispatch({ type: 'SWAP_SEATS', personId: employee.id, otherId }) : undefined} onFire={firstWeek ? () => { setOpen(null); dispatch({ type: 'FIRE_EMPLOYEE', employeeId: employee.id }) } : undefined} />
          ))}
          {open === 'tekin' && (
            <div className="client-card">
              <div className="member">
                <Avatar tekin scale={2} label="Tekir Abi" />
                <div className="client-top"><div><strong>Tekir Abi</strong><small>Çaycı · ofisin gönül ağası</small></div><span className={`tag${pf.tekin ? ' tag-ok' : ''}`}>{tl(TEKIN_SALARY)}/ay</span></div>
              </div>
              <div className="client-actions">
                <small>{pf.tekin ? `Her ay ${TEA_BREAK_WEEK}. hafta çay molası verir. Ekip morali +${TEA_BREAK_MORALE}, o hafta kapasite −${TEA_BREAK_CAPACITY}. Aylık ${tl(TEKIN_SALARY)} maaşı ekip maaşlarıyla birlikte ödenir.` : `Aylık ${tl(TEKIN_SALARY)} maaşla işe alınır; giriş ücreti yok. Çay molası ve çay olaylarını getirir.`}</small>
                {!pf.tekin && <button type="button" className="chip chip-solid" disabled={!firstWeek} onClick={() => dispatch({ type: 'HIRE_TEKIN' })}>İşe al</button>}
              </div>
              {pf.tekin && (
                <div className="tea-plan">
                  <strong>Çay molası <HelpButton title="Çay molası"><p>Tekir Abi çay saatini sıklaştırınca ekibin morali yükselir ama o ay iş biraz yavaşlar. Moral yavaş değişir: yüksek moral kapasite ve hata payını iyileştirir, düşük moral kötüleştirir. Plan bir ay geçerli ve ay başında yapılır.</p></HelpButton></strong>
                  {pf.tea > 0 ? <small>Bu ay: {TEA_PLANS[pf.tea].label}.</small> : (
                    <div className="tea-options">
                      {TEA_PLANS.slice(1).map((plan, index) => (
                        <button key={plan.label} type="button" className="chip" disabled={!firstWeek || state.cash < plan.cost || pf.employees.length === 0} onClick={() => dispatch({ type: 'SET_TEA', level: index + 1 })}>{plan.label} · {tl(plan.cost)} · +{plan.morale} moral, −{plan.capacity} kap.</button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {open === 'goksel' && (
            <div className="client-card">
              <div className="member">
                <Avatar look={GOKSEL_LOOK} scale={2} label="Köksal Bey" />
                <div className="client-top"><div><strong>Köksal Bey</strong><small>Bordro analisti · ayrı masasında</small></div><span className="tag tag-ok">{tl(GOKSEL_SALARY)}/ay</span></div>
              </div>
              <small className="muted">Dosyaları sadeleştirir: kapasite +{GOKSEL_CAPACITY} puan eşdeğeri, hata payı −{GOKSEL_ERROR}. Holding dosyalarında denetim kalkanı: ek −{GOKSEL_HOLDING_ERROR} hata puanı. Aylık sabit maaşı her ay giderlere yazılır.</small>
            </div>
          )}
          {open === 'intern' && (
            <div className="client-card">
              <div className="client-top"><div><strong>Stajyer</strong><small>{pf.intern} ay daha çalışacak · kapasite +{INTERN_CAPACITY}</small></div><span className="tag tag-ok">{tl(INTERN_PAY)}/ay</span></div>
              <small className="muted">Yılda bir gelen öğrenci stajyer. Staj bitince ayrılır; bir sonraki yıl yeni bir başvuru gelir.</small>
            </div>
          )}
        </Sheet>
      )}
      {pf.level >= 2 && (
        <div className="row-list">
          <ShopRow
            icon="🗄️" tint="#e3ebef"
            name={`Çalışan masaları · ${pf.desks} masa (en fazla ${SEATS[pf.level]})`}
            effect={`${pf.employees.length} çalışan ${pf.desks} masada; bir masada en fazla ${PEOPLE_PER_DESK} kişi oturur. ${sharedPeople(pf.employees.length, pf.desks) > 0 ? `${sharedPeople(pf.employees.length, pf.desks)} kişi masa paylaşıyor: kapasiteleri %5 düşer, moralleri biraz bozulur.` : 'Herkesin kendi masası var.'}`}
            owned={pf.desks >= SEATS[pf.level]}
            note={!firstWeek ? 'Masa ay başında alınır.' : state.cash < deskCost(pf.desks) ? 'Kasa yetmiyor.' : ''}
            cost={deskCost(pf.desks)} label="Masa al"
            disabled={!firstWeek || state.cash < deskCost(pf.desks)}
            onBuy={() => dispatch({ type: 'BUY_DESK' })}
          />
        </div>
      )}
      {pf.level < 5 && <UpgradeCard state={state} dispatch={dispatch} open={firstWeek} />}
      {pf.level >= 5 && <DevPanel state={state} dispatch={dispatch} />}
      {pf.level >= 5 && <BranchPanel state={state} dispatch={dispatch} />}
    </div>
  )
}

/** Who besides the employees is in the monthly salary total, so the figure matches the head count. */
function salaryExtras(pf: Portfolio): string {
  const extra = [pf.goksel ? 'Köksal Bey' : '', pf.tekin ? 'Tekir Abi' : '', pf.intern > 0 ? 'stajyer' : ''].filter(Boolean)
  return extra.length ? ` (${extra.join(', ')} dahil)` : ''
}

function TeamSummary({ pf, onBoard }: { pf: Portfolio; onBoard?: () => void }) {
  if (pf.employees.length === 0) return null
  const average = Math.round(pf.employees.reduce((sum, e) => sum + e.morale, 0) / pf.employees.length)
  const unhappy = pf.employees.filter((e) => moraleBand(e.morale) === 'low')
  const used = boardLoads(pf).reduce((sum, r) => sum + r.used, 0)
  const total = capacityOf(pf)
  const board = onBoard ? boardSummary(pf) : null
  const body = (
    <>
      <span className="team-card-head"><strong>Ekip · sen + {pf.employees.length} çalışan</strong><span>kapasite {total}</span></span>
      <i aria-hidden="true"><b style={{ width: `${total > 0 ? Math.min(100, (used / total) * 100) : 0}%` }} /></i>
      <small>
        <span className={`loyalty-dot loyalty-${moraleBand(average)}`}>♥ ort. moral {average}</span>
        {' · '}maaş {tl(salaryTotal(pf))}/ay{salaryExtras(pf)}
        {unhappy.length > 0 && <><br /><em className="team-warn">Morali düşük: {unhappy.map((e) => `${e.name.split(' ')[0]} (${e.morale})`).join(', ')}</em></>}
      </small>
      {board && <small className="status-board"><span>⇄ İş dağıtımı · {board.assigned}/{board.total} müşteri atandı{used > 0 ? ` (${used} puan)` : ''}{board.total > board.assigned ? ` · ${board.total - board.assigned} havuzda` : ''}</span><span className="status-go">{pf.week === 1 ? 'Dağıt' : 'Gör'} ›</span></small>}
    </>
  )
  return onBoard
    ? <button type="button" className="capacity-card team-card is-link" onClick={onBoard} aria-label="Ekip özeti. İş dağıtımını aç">{body}</button>
    : <div className="capacity-card team-card" role="group" aria-label="Ekip özeti">{body}</div>
}

/** One compact line per person, like the clients list: portrait, name, role, and their share of work on the board. */
function PersonRow({ id, avatar, name, tag, stars, line, morale, pf, personId, side, onOpen }: {
  id?: string; avatar: React.ReactNode; name: string; tag?: string; stars?: number; line: string; morale?: number
  pf?: Portfolio; personId?: string; side?: React.ReactNode; onOpen: () => void
}) {
  // Working alone, the founder carries all of the month's open work: show the same figure as the office's "Bu ay" card.
  const solo = pf && personId === 'founder' && pf.employees.length === 0 ? capacityOutlook(pf) : undefined
  const load = solo ? { used: solo.workLeft, capacity: solo.capacityLeft } : pf && personId ? boardLoads(pf).find((r) => r.person.id === personId) : undefined
  const pct = load && load.capacity > 0 ? Math.min(100, Math.round((load.used / load.capacity) * 100)) : 0
  return (
    <button type="button" id={id} className="client-row person-row" onClick={onOpen}>
      <span className="row-avatar">{avatar}</span>
      <span className="client-row-main">
        <strong>{name}{tag && <span className="tag">{tag}</span>}{stars !== undefined && <span className="row-stars" aria-label={`Unvan ${titleOf(stars)}`}>{'★'.repeat(stars)}</span>}</strong>
        <small>{line}{morale !== undefined && <> · <span className={`loyalty-dot loyalty-${moraleBand(morale)}`} aria-label={`Moral ${morale}`}>♥ {morale}</span></>}</small>
      </span>
      <span className="client-row-side">
        {side ?? (load ? <span className={`row-status${load.used > load.capacity ? ' is-warn' : ''}`} title={`Atanan iş ${load.used} / kapasite ${load.capacity}`}><i style={{ width: `${pct}%` }} aria-hidden="true" />{load.used}/{load.capacity}</span> : null)}
        <span className="row-chevron" aria-hidden="true">›</span>
      </span>
    </button>
  )
}

function EmployeeCard({ pf, employee, onFire, onSwap }: { pf: Portfolio; employee: Employee; onFire?: () => void; onSwap?: (otherId: string) => void }) {
  const a = ARCHETYPES[employee.archetype]
  const mate = deskMate(pf, employee.id)
  const pairs = mentorships(pf.employees)
  const mentored = pairs.has(employee.id)
  const errorRate = employeeErrorRate(employee, false, mentored)
  const months = monthsToPromotion(employee, errorRate)
  const firstWord = (name?: string) => (name ?? '').split(' ')[0]
  return (
    <div className="client-card" id={`emp-${employee.id}`}>
      <div className="member">
      <Avatar look={employeeLook(employee.name)} scale={2} label={employee.name} />
      <div className="client-top"><div><strong>{employee.name}</strong><small>{a.label} · {SPECIALTIES[employeeSpecialty(employee)].label} uzmanı · {employee.tenure} aydır ekipte · {TRAITS[employee.trait].label}</small>
          <span className="level-row" aria-label={`Unvan: ${titleOf(employee.level)}`}><b>{titleOf(employee.level)}</b> {'★'.repeat(employee.level)}{'☆'.repeat(MAX_LEVEL - employee.level)}</span></div><span className="tag tag-ok">{tl(employee.salary)}/ay</span></div>
      </div>
      {pairs.has(employee.id) && <span className="effect-tag effect-high">Mentoru: {firstWord(pf.employees.find((e) => e.id === pairs.get(employee.id))?.name)} · kapasite +{MENTEE_CAPACITY}, hata payı −{MENTEE_ERROR}</span>}
      {Array.from(pairs.values()).includes(employee.id) && <span className="effect-tag effect-mid">Mentorluk veriyor: {firstWord(pf.employees.find((e) => pairs.get(e.id) === employee.id)?.name)} · kapasite −{MENTOR_CAPACITY}</span>}
      <div className={`morale morale-${moraleBand(employee.morale)}`} aria-label={`Moral ${employee.morale}`}>Moral <i><b style={{ width: `${employee.morale}%` }} /></i> {employee.morale}</div>
      {moraleEffectText(employee.morale) && <span className={`effect-tag effect-${moraleBand(employee.morale)}`}>{moraleEffectText(employee.morale)}</span>}
      {pf.tea > 0 && <span className="effect-tag effect-mid">☕ {TEA_PLANS[pf.tea].label}: bu ay kapasite −{TEA_PLANS[pf.tea].capacity} (ekip), ay sonu +{TEA_PLANS[pf.tea].morale} moral</span>}
      <small className="muted">{TRAITS[employee.trait].blurb} {employee.level >= MAX_LEVEL ? 'Ekibin ustası.' : eligibleForPromotion(employee, errorRate) ? 'Terfi bekliyor: yakında bir kart gelebilir.' : months === 0 ? 'Terfi için morali yükselmeli.' : `Bu hata payıyla terfiye ${months} ay var.`}</small>
      {employee.level < MAX_LEVEL && <small className="muted">Her terfi en az {PROMOTION_MONTHS} ay sürer. Hata payında %{PROMOTION_ERROR_BASELINE} üzerindeki her puan bir ay ekler.</small>}
      {Object.values(TALENTS).filter((talent) => talent.level <= employee.level).map((talent) => (
        <small key={talent.name} className="effect-tag effect-high"><b>{talent.name}</b> · {talent.detail}</small>
      ))}
      <small className="muted">{mate ? `Masa arkadaşı: ${mate.name}.` : 'Kendi masasında.'} İki Neşeli birlikte +2 moral alır. Yoğun ayda Sakin masa arkadaşı +1 moral verir.</small>
      {pf.employees.length > 1 && sharedPeople(pf.employees.length, pf.desks) > 0 && (
        <label className="board-field">
          Masa yerini değiştir
          <select disabled={!onSwap} value="" onChange={(event) => { if (event.target.value) onSwap?.(event.target.value) }}>
            <option value="">Çalışan seç</option>
            {pf.employees.filter((e) => e.id !== employee.id).map((e) => <option key={e.id} value={e.id}>{e.name} · {TRAITS[e.trait].label}</option>)}
          </select>
        </label>
      )}
      <WorkLoad pf={pf} personId={employee.id} />
      <div className="client-actions">
        <small>Hata payı %{errorRate}{pf.employees.findIndex((e) => e.id === employee.id) < sharedPeople(pf.employees.length, pf.desks) ? ' · ortak masa' : ''}</small>
        {onFire && <ConfirmChip label="İşten çıkar" onConfirm={onFire} />}
      </div>
    </div>
  )
}

type Sort = 'capacity' | 'salary' | 'value'

function HireView({ state, pf, dispatch, back }: { state: GameState; pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
  const [sort, setSort] = useState<Sort>('value')
  const full = pf.employees.length >= TEAM_CAP[pf.level]
  const noDesk = pf.employees.length >= PEOPLE_PER_DESK * pf.desks
  const sorted: Candidate[] = [...pf.candidates].sort((a, b) =>
    sort === 'capacity' ? b.capacity - a.capacity : sort === 'salary' ? a.salary - b.salary : b.capacity / b.salary - a.capacity / a.salary)

  if (pf.level < 2) {
    return (
      <div className="screen">
        <SubHead title="İşe al" back={back} />
        <UpgradeCard state={state} dispatch={dispatch} open={pf.week === 1} />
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
      {pf.week !== 1 && <p className="screen-note">İşe alım ay başında yapılır.</p>}
      {noDesk && !full && <p className="screen-note">Masalar dolu: işe almak için önce Ekip sayfasından bir masa al.</p>}
      {full && <p className="screen-note">Ekip dolu: bu ofiste en fazla {TEAM_CAP[pf.level]} çalışan ({SEATS[pf.level]} masada ikişer kişi). Birini işten çıkarıp yenisini alabilirsin.</p>}
      {!noDesk && !full && pf.employees.length >= pf.desks && <p className="screen-note">Boş masa yok: yeni gelen bir masayı paylaşır. Paylaşan iki kişinin kapasitesi %5 düşer, morali biraz bozulur.</p>}
      <div className="card-list">
        {sorted.map((c) => {
          const a = ARCHETYPES[c.archetype]
          const after = officeLoad(pf, 0, { ...pf, employees: [...pf.employees, { ...c, tenure: 0, trainings: 0, morale: MORALE_START, level: 1 }] })
          return (
            <div key={c.id} className="offer-card">
              <div className="member">
                <Avatar look={employeeLook(c.name)} scale={2} label={c.name} />
                <div className="client-top"><div><strong>{c.name}</strong><small>{a.label}</small></div><span className="tag">{tl(c.salary)}/ay</span></div>
              </div>
              <div className="stat-bars">
                <label>Kapasite <b>{c.capacity}</b><span className="bar bar-small"><span style={{ width: `${(c.capacity / 48) * 100}%` }} /></span></label>
                <label>Maaş <b>{tl(c.salary)}</b><span className="bar bar-small bar-warm"><span style={{ width: `${(c.salary / 190_000) * 100}%` }} /></span></label>
              </div>
              <small className="muted"><b>Unvanı: {titleOf(START_LEVEL[c.archetype] ?? 1)}.</b> <b>Uzmanlık: {SPECIALTIES[employeeSpecialty(c)].label}.</b> <b>{TRAITS[c.trait].label}:</b> {TRAITS[c.trait].blurb} {a.blurb} Başlangıç hata payı %{employeeErrorRate({ ...c, tenure: 0, trainings: 0, morale: MORALE_START, level: 1 }, false)}.</small>
              <div className="client-actions">
                <small className={`impact impact-${loadBand(after)}`}>Doluluk %{officeLoad(pf)} → %{after} · gider {signedTl(-c.salary)}</small>
                <button type="button" className="chip chip-solid" disabled={full || noDesk || pf.week !== 1 || !!pf.event} onClick={() => { dispatch({ type: 'HIRE_EMPLOYEE', candidateId: c.id }); back() }}>İşe al</button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** A faint line under a person: the work assigned to them on the board against their monthly capacity. */
function WorkLoad({ pf, personId }: { pf: Portfolio; personId: string }) {
  if (pf.employees.length === 0) return null
  const row = boardLoads(pf).find((r) => r.person.id === personId)
  if (!row) return null
  const pct = row.capacity > 0 ? Math.min(100, Math.round((row.used / row.capacity) * 100)) : 0
  return (
    <div className="workload" aria-label={`İş ${row.used}, kapasite ${row.capacity}`}>
      <span>İş {row.used} / kapasite {row.capacity}</span>
      <i><b style={{ width: `${pct}%` }} /></i>
      <span>{row.clients.length ? `${row.clients.length} müşteri` : 'ortak havuz'}</span>
    </div>
  )
}
