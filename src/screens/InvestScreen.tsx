import { effect } from '../decisionImpact'
import { mentorships } from '../crew'
import { COURSE_IDS, COURSES, lawCourses, type Course } from '../management'
import type { GameAction, GameState } from '../game'
import { useState, type ReactNode } from 'react'
import { ChevronIcon, ClientsIcon, FinanceIcon, MedalIcon, ShieldIcon, WalletIcon } from '../icons'
import DetailMetric from './DetailMetric'
import LateSection, { Impact, ItemTile, ShopLine, ShopRow } from './LateSection'
import './lists.css'
import Sheet from '../Sheet'
import { tl } from '../format'
import Avatar from '../Avatar'
import { employeeLook, lookOf } from '../look'
import ScreenTabs from './ScreenTabs'
import HelpButton from '../HelpButton'
import EmptyState from '../EmptyState'
import {
  founderCapacity,
  employeeCapacity,
  employeeErrorRate,
  founderErrorRate,
  type Employee,
  type Portfolio,
} from '../portfolio'
import {
  FOUNDER_COURSE_WEEK_LOSS,
  HAPPY_HOUR_COST,
  HAPPY_HOUR_POINTS,
  MAX_TRAININGS,
  DESK_LABEL,
  GEAR_CAPACITY,
  SOFTWARE_ERROR,
  GEAR_COST,
  GEAR_ITEMS,
  GEAR_LABEL,
  GEAR_LEVEL,
  PERKS,
  PERK_IDS,
  DESK_IDS,
  desksOf,
  remainingDeskGear,
  type DeskId,
  DECOR,
  DECOR_IDS,
  DECOR_REPUTATION_GAIN,
  founderCourseCost,
  trainingCost,
  type Perk,
} from '../shop'
import { PRICE_STEP_MONTHS, PRICE_STEP_PERCENT } from '../portfolio'

type Tab = 'team' | 'office' | 'events'
const TABS: { id: Tab; label: string }[] = [{ id: 'team', label: 'Ekip' }, { id: 'office', label: 'Ofis' }, { id: 'events', label: 'Etkinlik' }]

type Props = { state: GameState; dispatch: (action: GameAction) => void }

export default function InvestScreen({ state, dispatch }: Props) {
  const [tab, setTab] = useState<Tab>('team')
  const [confirmRemainingGear, setConfirmRemainingGear] = useState(false)
  const pf = state.portfolio
  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Yatırım</h2></header>
        <EmptyState quip="Kesede para yokken yatırım mı? Önce bir ay çıkar.">İlk ayı tamamlayınca ofisine yatırım yapabilir, ekibini geliştirebilirsin.</EmptyState>
      </div>
    )
  }
  const open = pf.week === 1 && state.phase === 'week'
  const happyLocked = pf.level < 2 || pf.employees.length === 0
  const remaining = remainingDeskGear(pf.gear, pf.desks)
  const showRemainingGear = pf.level >= GEAR_LEVEL && pf.desks > 0 && remaining.count > 0
  const remainingGearAvailable = showRemainingGear && open && !pf.event && state.cash >= remaining.cost

  return (
    <div className="screen">
      <header className="screen-head"><h2>Yatırım</h2><HelpButton title="Yatırım"><p>Kasadaki para boşta durmasın: kalıcı ekipman kapasiteyi artırır, eğitim hata payını düşürür ve kapasite kazandırır. Hepsi ay başında yapılır ve tek seferlik gider olarak ay raporuna yazılır.</p><p>Fiyatlar zamanla artmaz ama kira ve yaşam giderin her {PRICE_STEP_MONTHS} ayda %{PRICE_STEP_PERCENT} artar; erken yatırım daha kolay geri döner.</p></HelpButton></header>
      {!open && <p className="screen-note">Yatırımlar ay başında yapılır.</p>}
      <ScreenTabs id="invest" label="Yatırım bölümleri" tabs={TABS} active={tab} onChange={setTab}>

      {tab === 'team' && <>
      <h3 className="section-label section-with-help">MASA EKİPMANI
        <HelpButton title="Masa ekipmanı"><p>Koltuk ve monitör masa başına ayrı alınır. Her masanın ekipmanı o masada oturan kişiye +{GEAR_CAPACITY.ergo} (koltuk) ve +{GEAR_CAPACITY.monitor} (monitör) kapasite verir. Çalışan masası boşsa kapasiteye eklenmez; yeni bir çalışan almak, onun masasını donatmak için ayrıca para demek.</p></HelpButton>
      </h3>
      <p className="screen-note desk-note">Yalnızca üzerinde oturulan masaların ekipmanı kapasiteye eklenir.</p>
      {showRemainingGear && <div className="gear-bulk">
        <button type="button" className="secondary-button gear-bulk-trigger" aria-haspopup="dialog" disabled={!remainingGearAvailable} onClick={() => setConfirmRemainingGear(true)}>
          <span>Kalan masalara uygula</span><b>{tl(remaining.cost)}</b>
        </button>
        <small>{remaining.count} masanın eksik koltuk ve monitörleri{state.cash < remaining.cost ? ' · Kasa yetmiyor' : ''}</small>
      </div>}
      {confirmRemainingGear && <Sheet title="Kalan masalara uygula" onClose={() => setConfirmRemainingGear(false)} footer={
        <div className="gear-bulk-actions">
          <button type="button" className="secondary-button" onClick={() => setConfirmRemainingGear(false)}>Vazgeç</button>
          <button type="button" className="primary-button" disabled={!remainingGearAvailable} onClick={() => {
            if (!remainingGearAvailable) return
            setConfirmRemainingGear(false)
            dispatch({ type: 'BUY_REMAINING_GEAR' })
          }}>Satın al</button>
        </div>
      }>
        <div className="gear-bulk-confirm">
          <p>{remaining.count} masanın eksik koltuk ve monitörleri alınacak.</p>
          <strong>Toplam {tl(remaining.cost)}</strong>
        </div>
      </Sheet>}
      <div className="card-list">
        {desksOf(pf.desks).map((desk) => <DeskCard key={desk} desk={desk} pf={pf} cash={state.cash} open={open} dispatch={dispatch} />)}
        {pf.level < GEAR_LEVEL && <p className="empty-note">Masa ekipmanı {GEAR_LEVEL}. seviye ofiste açılır.</p>}
      </div>


      <h3 className="section-label section-with-help">EĞİTİM
        <HelpButton title="Eğitim"><p>Mevzuat, Otomasyon / Excel veya Müşteri İlişkileri dalını seç. Ay başındaki eğitim o hafta kapasiteyi azaltır. Kişi başına toplam {MAX_TRAININGS} kurs alınabilir.</p></HelpButton>
      </h3>
      <div className="card-list">
        <TrainCard
          icon={state.profile ? <Avatar look={lookOf(state.profile)} scale={1} label="Sen" /> : '🎓'}
          name="Sen (kurucu)"
          capacity={founderCapacity(pf)}
          error={founderErrorRate(pf.history.length, lawCourses(pf.founderTrainings, pf.founderCourses), pf.founderArchetype === 'inspector')}
          taken={pf.founderTrainings}
          cost={founderCourseCost(pf.founderTrainings)}
          loss={FOUNDER_COURSE_WEEK_LOSS}
          cash={state.cash}
          open={open && !pf.event}
          onTrain={(course) => dispatch({ type: 'TRAIN', target: 'founder', course })}
        />
        {pf.employees.map((employee) => <EmployeeTrain key={employee.id} pf={pf} employee={employee} cash={state.cash} open={open} dispatch={dispatch} />)}
        {pf.employees.length === 0 && <EmptyState quip="Kursa gidecek kimse yok, bir tek çay içen var.">Çalışanlar da kurs alabilir. İşe alım 2. seviye ofiste açılır.</EmptyState>}
      </div>

      </>}
      {tab === 'office' && <>
      <h3 className="section-label">KALICI YATIRIMLAR</h3>
      <div className="card-list">
        {PERK_IDS.map((id) => <PerkCard key={id} perk={PERKS[id]} pf={pf} cash={state.cash} open={open} dispatch={dispatch} />)}
      </div>

      <h3 className="section-label section-with-help">OFİS DEKORU
        <HelpButton title="Ofis dekoru"><p>Dekor ofisinin ve çalışma ortamının görünümünü değiştirir; her biri alındığında itibarını +{DECOR_REPUTATION_GAIN} artırır. Belli bir itibara ulaşmadan satışa çıkmaz. 2. seviye ofis gerekir.</p></HelpButton>
      </h3>
      <div className="card-list">
        {DECOR_IDS.map((id) => {
          const item = DECOR[id]
          const owned = pf.decor.includes(id)
          const note = owned ? 'Ofiste' : pf.level < 2 ? '2. seviye ofis gerekir' : pf.reputation < item.reputation ? `${item.reputation} itibar gerekir` : state.cash < item.cost ? 'Kasa yetmiyor' : ''
          return (
            <ShopRow key={id} icon={DECOR_ICON[id]} tint="#e4efe2" name={item.label} effect={item.blurb} benefits={[effect('reputation', 'gain', `İtibar +${DECOR_REPUTATION_GAIN}`)]} note={owned ? undefined : note} owned={owned} cost={item.cost} disabled={!open || note !== ''} onBuy={() => dispatch({ type: 'BUY_DECOR', decorId: id })} />
          )
        })}
      </div>

      </>}
      {tab === 'events' && <>
      <h3 className="section-label">GEÇİCİ</h3>
      <div className="card-list">
        <ShopRow icon="🥐" tint="#f7e7d6" name="Happy Hour" effect="Ekibe börek ve çay." benefits={[effect('capacity', 'gain', `Bu ay kapasite +${HAPPY_HOUR_POINTS} puan`)]} label="Ayarla" owned={pf.capBonus > 0}
          extra={<Impact pf={pf} apply={(p) => ({ ...p, capBonus: HAPPY_HOUR_POINTS })} />}
          note={happyLocked ? '2. seviye ofis ve en az bir çalışan gerekir.' : state.cash < HAPPY_HOUR_COST ? 'Kasa yetmiyor.' : ''}
          cost={HAPPY_HOUR_COST} disabled={!open || happyLocked || pf.capBonus > 0 || state.cash < HAPPY_HOUR_COST} onBuy={() => dispatch({ type: 'HAPPY_HOUR' })} />
      </div>
      <LateSection state={state} dispatch={dispatch} />
      </>}
      </ScreenTabs>
    </div>
  )
}

function DeskCard({ desk, pf, cash, open, dispatch }: { desk: DeskId; pf: Portfolio; cash: number; open: boolean; dispatch: Props['dispatch'] }) {
  const [sheet, setSheet] = useState(false)
  const have = pf.gear[desk]
  const sits = desk === 'founder' || Math.min(pf.desks, pf.employees.length) >= DESK_IDS.indexOf(desk)
  const locked = pf.level < GEAR_LEVEL
  const next = GEAR_ITEMS[have] as (typeof GEAR_ITEMS)[number] | undefined
  const line = locked ? `${GEAR_LEVEL}. seviye ofiste açılır` : !sits ? 'Masa boş; biri oturunca devreye girer' : `Koltuk ${have > 0 ? '✓' : '–'} · Monitör ${have > 1 ? '✓' : '–'} · +${GEAR_CAPACITY.ergo + GEAR_CAPACITY.monitor} kapasite`
  return (
    <>
      <button type="button" className={`client-row shop-item${have === 2 ? ' is-owned' : ''}${locked ? ' is-locked' : ''}`} onClick={() => setSheet(true)}>
        <ItemTile icon={have === 0 ? '🪑' : '🖥️'} tint="#e3ebef" />
        <span className="client-row-main"><strong>{DESK_LABEL[desk]}</strong><small>{line}</small></span>
        <span className="client-row-side">
          {have === 2 ? <span className="row-status is-ok">✓ 2/2</span> : <span className={`row-status price${locked || !open || !next || cash < GEAR_COST[next] ? ' is-off' : ''}`}>{next ? tl(GEAR_COST[next]) : ''}</span>}
          <span className="row-chevron" aria-hidden="true">›</span>
        </span>
      </button>
      {sheet && (
        <Sheet title={DESK_LABEL[desk]} onClose={() => setSheet(false)}>
          <div className="item-sheet">
            <ItemTile icon="🪑" tint="#e3ebef" big />
            <p>Koltuk ve monitör bu masada oturana kapasite ekler. {!sits && 'Masa şu an boş; biri oturunca ekipman devreye girer.'}</p>
            <div className="gear-rows">
              {GEAR_ITEMS.map((item, index) => {
                const owned = have > index
                const poor = cash < GEAR_COST[item]
                const blocked = index > have
                const note = locked ? `${GEAR_LEVEL}. seviye ofis` : blocked ? 'Önce koltuk' : poor ? 'Kasa yetmiyor' : !open ? 'Ay başında alınır' : ''
                return (
                  <ShopLine key={item} name={GEAR_LABEL[item]} benefits={[effect('capacity', sits ? 'gain' : 'neutral', `Kapasite +${GEAR_CAPACITY[item]} puan${sits ? '' : ' · masa dolunca'}`)]} note={note} owned={owned} cost={GEAR_COST[item]}
                    extra={!blocked ? <Impact pf={pf} apply={(p) => ({ ...p, gear: { ...p.gear, [desk]: index + 1 } })} /> : null}
                    disabled={locked || blocked || poor || !open} onBuy={() => dispatch({ type: 'BUY_GEAR', desk, item })} />
                )
              })}
            </div>
          </div>
        </Sheet>
      )}
    </>
  )
}

const DECOR_ICON: Record<string, string> = { plant: '🪴', frame: '🖼️', trophy: '🏆' }
const PERK_ICON: Record<string, string> = { software: '💾', sales: '🤝' }

function PerkCard({ perk, pf, cash, open, dispatch }: { perk: Perk; pf: Portfolio; cash: number; open: boolean; dispatch: Props['dispatch'] }) {
  const owned = pf.perks.includes(perk.id)
  const lockedLevel = pf.level < perk.level
  const lockedOrder = perk.requires !== null && !pf.perks.includes(perk.requires)
  const poor = cash < perk.cost
  const note = lockedLevel ? `${perk.level}. seviye ofis gerekir` : lockedOrder ? `Önce ${PERKS[perk.requires!].label}` : poor ? 'Kasa yetmiyor' : ''
  return (
    <ShopRow icon={PERK_ICON[perk.id] ?? '⭐'} tint="#e6e4f4" name={perk.label} effect={perk.id === 'software' ? 'Bordrolar hazır bir programda hazırlanır.' : 'Yeni müşteri görüşmeleri için ofiste bir alan açılır.'}
      benefits={perk.id === 'software' ? [effect('capacity', 'gain', `Kapasite +${perk.capacity} puan`), effect('risk', 'gain', `Hata payı −${SOFTWARE_ERROR} puan`)] : [effect('people', 'gain', 'Her ay +1 müşteri teklifi')]} note={note} owned={owned} cost={perk.cost}
      extra={<Impact pf={pf} apply={(p) => ({ ...p, perks: [...p.perks, perk.id] })} />}
      disabled={!open || lockedLevel || lockedOrder || poor} onBuy={() => dispatch({ type: 'BUY_PERK', perkId: perk.id })} />
  )
}

function EmployeeTrain({ employee, pf, cash, open, dispatch }: { pf: Portfolio; employee: Employee; cash: number; open: boolean; dispatch: Props['dispatch'] }) {
  return (
    <TrainCard
      icon={<Avatar look={employeeLook(employee.name)} scale={1} label={employee.name} />}
      name={employee.name}
      capacity={employeeCapacity(pf, employee)}
      error={employeeErrorRate(employee, false, mentorships(pf.employees).has(employee.id))}
      taken={employee.trainings}
      cost={trainingCost(employee.salary, employee.trainings)}
      loss={Math.floor(employeeCapacity(pf, employee) / 4)}
      cash={cash}
      open={open && !pf.event}
      onTrain={(course) => dispatch({ type: 'TRAIN', target: employee.id, course })}
    />
  )
}

const COURSE_ICON = { law: ShieldIcon, automation: FinanceIcon, relations: ClientsIcon }

function TrainCard({ icon, name, capacity, error, taken, cost, loss, cash, open, onTrain }: {
  icon: ReactNode; name: string; capacity: number; error: number; taken: number; cost: number; loss: number; cash: number; open: boolean; onTrain: (course: Course) => void
}) {
  const [choosing, setChoosing] = useState(false)
  const [selected, setSelected] = useState<Course | null>(null)
  const done = taken >= MAX_TRAININGS
  const unavailable = done ? 'Tüm kurs hakları kullanıldı.' : !open ? 'Eğitim ay başında planlanır.' : cash < cost ? 'Kasa bu eğitim için yetersiz.' : ''
  return <>
    <button type="button" className="client-row training-row" onClick={() => { setSelected(null); setChoosing(true) }}>
      <ItemTile icon={icon} />
      <span className="training-row-main">
        <strong>{name}</strong>
        <span className="training-stats"><small><FinanceIcon />{capacity} puan</small><small><ShieldIcon />%{error} hata payı</small></span>
      </span>
      <span className="training-count"><b>{taken}/{MAX_TRAININGS}</b><small>kurs</small></span>
      <span className="training-chevron"><ChevronIcon /></span>
    </button>
    {choosing && <Sheet title={`${name} · Eğitim`} onClose={() => setChoosing(false)}>
      <section className="team-card detail-panel">
        <dl className="team-metrics detail-metrics">
          <DetailMetric label="Kullanılan" icon={<MedalIcon />}>{taken}/{MAX_TRAININGS}</DetailMetric>
          {!done && <>
            <DetailMetric label="Tek seferlik ücret" icon={<WalletIcon />} tone="impact-tone-loss">−{tl(cost)}</DetailMetric>
            <DetailMetric label="Bu haftanın kapasitesi" icon={<FinanceIcon />} tone={loss ? "impact-tone-caution" : undefined}>−{loss} puan</DetailMetric>
          </>}
        </dl>
        <section className="detail-section" aria-label="Eğitim dalı">
          <h3>Eğitim dalı</h3>
          <div className="training-options" role="radiogroup" aria-label="Eğitim dalı">
            {COURSE_IDS.map((course) => {
              const Icon = COURSE_ICON[course]
              return <label key={course}>
                <Icon />
                <span><strong>{COURSES[course].label}</strong><small className="training-benefit">{COURSES[course].effect}</small></span>
                <input type="radio" name="course" checked={selected === course} disabled={!!unavailable} onChange={() => setSelected(course)} />
              </label>
            })}
          </div>
        </section>
        {unavailable && <p className="sheet-note">{unavailable}</p>}
        {!done && <button type="button" className="primary-button" disabled={!selected || !!unavailable} onClick={() => { if (selected) { onTrain(selected); setChoosing(false) } }}>Kursa kaydet</button>}
      </section>
    </Sheet>}
  </>
}
