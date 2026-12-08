import { decisionLock, MONTH_CLOSING_NOTE } from '../game/timeView'
import { PROGRAM_LEVEL, PROGRAM_MULTIPLIER } from '../economy'
import { programDone } from '../dev'
import { effect } from '../decisionImpact'
import { mentorships } from '../crew'
import { COURSE_IDS, COURSES, lawCourses, type Course } from '../management'
import { canDecide, type GameAction, type GameState } from '../game'
import { useState, type ReactNode } from 'react'
import { ClientsIcon, FinanceIcon, MedalIcon, ShieldIcon, WalletIcon } from '../icons'
import { ChevronIcon } from '../sheetIcons'
import DetailMetric from './DetailMetric'
import LateSection, { Impact, ItemTile, ShopRow } from './LateSection'
import './lists.css'
import Sheet from '../Sheet'
import { sbText, tl } from '../format'
import { decorPrice, employeeCoursePrice, founderCoursePrice, happyHourPrice, perkPrice, programLicencePrice } from '../prices'
import Avatar from '../Avatar'
import { employeeLook, lookOf } from '../look'
import ScreenTabs from './ScreenTabs'
import SpendingPanel from './SpendingPanel'
import HelpButton from '../HelpButton'
import EmptyState from '../EmptyState'
import {
  payrollHeadcount,
  founderCapacity,
  employeeCapacity,
  employeeErrorRate,
  founderErrorRate,
  type Employee,
  type Portfolio,
} from '../portfolio'
import {
  FOUNDER_COURSE_WEEK_LOSS,
  HAPPY_HOUR_PERCENT,
  MAX_TRAININGS,
  SOFTWARE_ERROR,
  PERKS,
  PERK_IDS,
  DECOR,
  DECOR_IDS,
  DECOR_REPUTATION_GAIN,
  type Perk,
} from '../shop'

type Tab = 'team' | 'office' | 'events' | 'spend'
const TABS: { id: Tab; label: string }[] = [{ id: 'team', label: 'Ekip' }, { id: 'office', label: 'Ofis' }, { id: 'events', label: 'Etkinlik' }, { id: 'spend', label: 'Harcama' }]

type Props = { state: GameState; dispatch: (action: GameAction) => void }

export default function InvestScreen({ state, dispatch }: Props) {
  const [confirmProgram, setConfirmProgram] = useState(false)
  const [tab, setTab] = useState<Tab>('team')
  const pf = state.portfolio
  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Yatırım</h2></header>
        <EmptyState quip="Kesede para yokken yatırım mı? Önce bir ay çıkar.">İlk ayı tamamlayınca ofisine yatırım yapabilir, ekibini geliştirebilirsin.</EmptyState>
      </div>
    )
  }
  const open = canDecide(state)
  const happyLocked = pf.level < 2 || pf.employees.length === 0

  return (
    <div className="screen">
      <header className="screen-head"><h2>Yatırım</h2><HelpButton title="Yatırım"><p>Kasadaki para boşta durmasın: kalıcı ekipman kapasiteyi artırır, eğitim hata payını düşürür ve kapasite kazandırır. Hepsi istediğin an yapılır, etkisi içinde bulunduğun haftadan başlar ve tek seferlik gider olarak ay raporuna yazılır.</p><p>Ekipman ve dekor fiyatları her üç ayda enflasyonun bir kısmı kadar artar; kira ve maaşlar Ocak'ta yükselir. Erken yatırım daha ucuza gelir.</p></HelpButton></header>
      {!open && <p className="screen-note">{decisionLock(state)}</p>}
      <ScreenTabs id="invest" label="Yatırım bölümleri" tabs={TABS} active={tab} onChange={setTab}>

      {tab === 'team' && <>
      <p className="screen-note desk-note">Ekipman artık kişiye bağlı: Ekip ekranında her çalışanın kartından parça parça alınır.</p>


      <h3 className="section-label section-with-help">EĞİTİM
        <HelpButton title="Eğitim"><p>Mevzuat, Otomasyon / Tablo veya Müşteri İlişkileri dalını seç. Eğitim, içinde bulunduğun hafta kapasiteyi azaltır. Kişi başına toplam {MAX_TRAININGS} kurs alınabilir.</p></HelpButton>
      </h3>
      <div className="card-list">
        <TrainCard
          icon={state.profile ? <Avatar look={lookOf(state.profile)} scale={1} label="Sen" /> : '🎓'}
          name="Sen (kurucu)"
          capacity={founderCapacity(pf)}
          error={founderErrorRate(pf.history.length, lawCourses(pf.founderTrainings, pf.founderCourses), pf.founderArchetype === 'inspector')}
          taken={pf.founderTrainings}
          cost={founderCoursePrice(pf, state.month)}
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
      {pf.level >= PROGRAM_LEVEL && !programDone(pf.dev) && (
        <div className="row-list">
          <button type="button" className="client-row shop-item" aria-pressed={pf.program} disabled={!open || !!pf.event}
            onClick={() => pf.program ? dispatch({ type: 'SET_PROGRAM', on: false }) : setConfirmProgram(true)}>
            <ItemTile icon="💾" tint="#e6e4f4" />
            <span className="client-row-main">
              <strong>Basit Bordro Programı</strong>
              <small>{tl(programLicencePrice(pf, state.month))} / kişi / ay · kapasite ×{PROGRAM_MULTIPLIER.toLocaleString('tr-TR')} · toplam {tl(programLicencePrice(pf, state.month) * payrollHeadcount(pf))}/ay · hata payı −{SOFTWARE_ERROR}</small>
            </span>
            <span className="row-status">{pf.program ? 'Kapat' : 'Aç'}</span>
          </button>
        </div>
      )}
      {confirmProgram && <Sheet title="Programı aç" onClose={() => setConfirmProgram(false)}>
        <p>Basit Bordro Programı kişi başı {tl(programLicencePrice(pf, state.month))}/ay, toplam {tl(programLicencePrice(pf, state.month) * payrollHeadcount(pf))}/ay. Kapasite ×{PROGRAM_MULTIPLIER.toLocaleString('tr-TR')} olur.</p>
        <button type="button" className="primary-button" onClick={() => { dispatch({ type: 'SET_PROGRAM', on: true }); setConfirmProgram(false) }}>Aboneliği aç</button>
      </Sheet>}
      <h3 className="section-label">KALICI YATIRIMLAR</h3>
      <div className="card-list">
        {PERK_IDS.map((id) => <PerkCard key={id} perk={PERKS[id]} pf={pf} price={perkPrice(pf, state.month, id)} cash={state.cash} open={open} dispatch={dispatch} />)}
      </div>

      <h3 className="section-label section-with-help">OFİS DEKORU
        <HelpButton title="Ofis dekoru"><p>Dekor ofisinin ve çalışma ortamının görünümünü değiştirir; her biri alındığında itibarını +{DECOR_REPUTATION_GAIN} artırır. Belli bir itibara ulaşmadan satışa çıkmaz. 2. seviye ofis gerekir.</p></HelpButton>
      </h3>
      <div className="card-list">
        {DECOR_IDS.map((id) => {
          const item = DECOR[id]
          const owned = pf.decor.includes(id)
          const price = decorPrice(pf, state.month, id)
          const note = owned ? 'Ofiste' : pf.level < 2 ? '2. seviye ofis gerekir' : pf.reputation < item.reputation ? `${item.reputation} itibar gerekir` : state.cash < price ? 'Kasa yetmiyor' : ''
          return (
            <ShopRow key={id} icon={DECOR_ICON[id]} tint="#e4efe2" name={item.label} effect={item.blurb} benefits={[effect('reputation', 'gain', `İtibar +${DECOR_REPUTATION_GAIN}`)]} note={owned ? undefined : note} owned={owned} cost={price} disabled={!open || note !== ''} onBuy={() => dispatch({ type: 'BUY_DECOR', decorId: id })} />
          )
        })}
      </div>

      </>}
      {tab === 'spend' && <SpendingPanel state={state} dispatch={dispatch} />}
      {tab === 'events' && <>
      <h3 className="section-label">GEÇİCİ</h3>
      <div className="card-list">
        <ShopRow icon="🥐" tint="#f7e7d6" name="Happy Hour" effect="Ekibe börek ve çay." benefits={[effect('capacity', 'gain', `Bu ay kapasite +%${HAPPY_HOUR_PERCENT}`)]} label="Ayarla" owned={pf.capBonus > 0}
          extra={<Impact pf={pf} apply={(p) => ({ ...p, capBonus: HAPPY_HOUR_PERCENT })} />}
          note={happyLocked ? '2. seviye ofis ve en az bir çalışan gerekir.' : state.cash < happyHourPrice(pf, state.month) ? 'Kasa yetmiyor.' : ''}
          cost={happyHourPrice(pf, state.month)} disabled={!open || happyLocked || pf.capBonus > 0 || state.cash < happyHourPrice(pf, state.month)} onBuy={() => dispatch({ type: 'HAPPY_HOUR' })} />
      </div>
      <LateSection state={state} dispatch={dispatch} />
      </>}
      </ScreenTabs>
    </div>
  )
}

const DECOR_ICON: Record<string, string> = { plant: '🪴', frame: '🖼️', trophy: '🏆' }
const PERK_ICON: Record<string, string> = { sales: '🤝' }

function PerkCard({ perk, pf, price, cash, open, dispatch }: { perk: Perk; pf: Portfolio; price: number; cash: number; open: boolean; dispatch: Props['dispatch'] }) {
  const owned = pf.perks.includes(perk.id)
  const lockedLevel = pf.level < perk.level
  const lockedOrder = perk.requires !== null && !pf.perks.includes(perk.requires)
  const poor = cash < price
  const note = lockedLevel ? `${perk.level}. seviye ofis gerekir` : lockedOrder ? `Önce ${PERKS[perk.requires!].label}` : poor ? 'Kasa yetmiyor' : ''
  return (
    <ShopRow icon={PERK_ICON[perk.id] ?? '⭐'} tint="#e6e4f4" name={perk.label} effect={'Yeni müşteri görüşmeleri için ofiste bir alan açılır.'}
      benefits={[effect('people', 'gain', 'Her ay +1 müşteri teklifi')]} note={note} owned={owned} cost={price}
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
      cost={employeeCoursePrice(employee)}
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
  const unavailable = done ? 'Tüm kurs hakları kullanıldı.' : !open ? MONTH_CLOSING_NOTE : cash < cost ? 'Kasa bu eğitim için yetersiz.' : ''
  return <>
    <button type="button" className="client-row training-row" onClick={() => { setSelected(null); setChoosing(true) }}>
      <ItemTile icon={icon} />
      <span className="training-row-main">
        <strong>{name}</strong>
        <span className="training-stats"><small><FinanceIcon />{sbText(capacity)}</small><small><ShieldIcon />%{error} hata payı</small></span>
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
            <DetailMetric label="Bu haftanın kapasitesi" icon={<FinanceIcon />} tone={loss ? "impact-tone-caution" : undefined}>−{sbText(loss)}</DetailMetric>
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
