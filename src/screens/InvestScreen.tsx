import type { GameAction, GameState } from '../game'
import { useState } from 'react'
import LateSection, { Impact, ItemTile, ShopLine, ShopRow } from './LateSection'
import './lists.css'
import Sheet from '../Sheet'
import { tl } from '../format'
import Avatar from '../Avatar'
import { employeeLook, lookOf } from '../look'
import './invest.css'
import HelpButton from '../HelpButton'
import EmptyState from '../EmptyState'
import {
  ARCHETYPES,
  FOUNDER_CAPACITY,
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
  GEAR_COST,
  GEAR_ITEMS,
  GEAR_LABEL,
  GEAR_LEVEL,
  PERKS,
  PERK_IDS,
  DESK_IDS,
  desksOf,
  type DeskId,
  TRAINING_CAPACITY,
  TRAINING_ERROR_STEP,
  DECOR,
  DECOR_IDS,
  DECOR_REPUTATION_GAIN,
  founderCourseCost,
  trainingCost,
  type Perk,
} from '../shop'

type Tab = 'team' | 'office' | 'events' | 'market'
const TABS: { id: Tab; label: string }[] = [{ id: 'team', label: 'Ekip' }, { id: 'office', label: 'Ofis' }, { id: 'events', label: 'Etkinlik' }, { id: 'market', label: 'Rakipler' }]

type Props = { state: GameState; dispatch: (action: GameAction) => void }

export default function InvestScreen({ state, dispatch }: Props) {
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
  const open = pf.week === 1 && state.phase === 'week'
  const happyLocked = pf.level < 2 || pf.employees.length === 0

  return (
    <div className="screen">
      <header className="screen-head"><h2>Yatırım</h2><HelpButton title="Yatırım"><p>Kasadaki para boşta durmasın: kalıcı ekipman kapasiteyi artırır, eğitim hata payını düşürür ve kapasite kazandırır. Hepsi ay başında yapılır ve tek seferlik gider olarak ay raporuna yazılır.</p><p>Fiyatlar zamanla artmaz ama kira ve yaşam giderin her üç ayda %5 artar; erken yatırım daha kolay geri döner.</p></HelpButton></header>
      {!open && <p className="screen-note">Yatırımlar ay başında yapılır.</p>}
      <div className="invest-tabs" role="tablist" aria-label="Yatırım bölümleri" onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const index = TABS.findIndex((item) => item.id === tab)
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1
          : (index + TABS.length + (event.key === 'ArrowLeft' ? -1 : 1)) % TABS.length
        const id = TABS[next].id
        setTab(id)
        event.currentTarget.querySelector<HTMLButtonElement>(`#invest-tab-${id}`)?.focus()
      }}>
        {TABS.map((t) => <button key={t.id} type="button" role="tab" id={`invest-tab-${t.id}`} aria-selected={tab === t.id} aria-controls="invest-panel" tabIndex={tab === t.id ? 0 : -1} className={`invest-tab${tab === t.id ? ' is-active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      <div id="invest-panel" role="tabpanel" aria-labelledby={`invest-tab-${tab}`}>

      {tab === 'team' && <>
      <h3 className="section-label section-with-help">MASA EKİPMANI
        <HelpButton title="Masa ekipmanı"><p>Koltuk ve monitör masa başına ayrı alınır. Her masanın ekipmanı o masada oturan kişiye +{GEAR_CAPACITY.ergo} (koltuk) ve +{GEAR_CAPACITY.monitor} (monitör) kapasite verir. Çalışan masası boşsa kapasiteye eklenmez; yeni bir çalışan almak, onun masasını donatmak için ayrıca para demek.</p></HelpButton>
      </h3>
      <p className="screen-note desk-note">Yalnızca üzerinde oturulan masaların ekipmanı kapasiteye eklenir.</p>
      <div className="card-list">
        {desksOf(pf.desks).map((desk) => <DeskCard key={desk} desk={desk} pf={pf} cash={state.cash} open={open} dispatch={dispatch} />)}
        {pf.level < GEAR_LEVEL && <p className="empty-note">Masa ekipmanı {GEAR_LEVEL}. seviye ofiste açılır.</p>}
      </div>


      <h3 className="section-label section-with-help">EĞİTİM
        <HelpButton title="Eğitim"><p>Her kurs kişinin hata payını {TRAINING_ERROR_STEP} puan düşürür ve kapasitesini +{TRAINING_CAPACITY} artırır. Kurs sırasında o kişi o hafta çalışamaz, bu yüzden ayın ilk haftası kapasite kaybedersin. Her kişi en fazla {MAX_TRAININGS} kurs alır; her kurs bir öncekinden pahalıdır.</p></HelpButton>
      </h3>
      <div className="card-list">
        <TrainCard
          icon={state.profile ? <Avatar look={lookOf(state.profile)} scale={1} label="Sen" /> : '🎓'}
          name="Sen (kurucu)"
          sub={`Kapasite ${FOUNDER_CAPACITY + TRAINING_CAPACITY * pf.founderTrainings} · hata payı %${founderErrorRate(pf.history.length, pf.founderTrainings)}`}
          taken={pf.founderTrainings}
          cost={founderCourseCost(pf.founderTrainings)}
          loss={FOUNDER_COURSE_WEEK_LOSS}
          cash={state.cash}
          open={open}
          pf={pf}
          apply={(p) => ({ ...p, founderTrainings: p.founderTrainings + 1 })}
          onTrain={() => dispatch({ type: 'TRAIN', target: 'founder' })}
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
            <ShopRow key={id} icon={DECOR_ICON[id]} tint="#e4efe2" name={item.label} effect={item.blurb} note={owned ? undefined : note} owned={owned} cost={item.cost} disabled={!open || note !== ''} onBuy={() => dispatch({ type: 'BUY_DECOR', decorId: id })} />
          )
        })}
      </div>

      </>}
      {tab === 'events' && <>
      <h3 className="section-label">GEÇİCİ</h3>
      <div className="card-list">
        <ShopRow icon="🥐" tint="#f7e7d6" name="Happy Hour" effect={`Ekibe börek ve çay. Bu ay kapasite +${HAPPY_HOUR_POINTS}; sıkıştığın ayı kurtarır.`} label="Ayarla" owned={pf.capBonus > 0}
          extra={<Impact pf={pf} apply={(p) => ({ ...p, capBonus: HAPPY_HOUR_POINTS })} />}
          note={happyLocked ? '2. seviye ofis ve en az bir çalışan gerekir.' : state.cash < HAPPY_HOUR_COST ? 'Kasa yetmiyor.' : ''}
          cost={HAPPY_HOUR_COST} disabled={!open || happyLocked || pf.capBonus > 0 || state.cash < HAPPY_HOUR_COST} onBuy={() => dispatch({ type: 'HAPPY_HOUR' })} />
      </div>
      <LateSection state={state} dispatch={dispatch} />
      </>}
      {tab === 'market' && <LateSection market state={state} dispatch={dispatch} />}
      </div>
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
                  <ShopLine key={item} name={GEAR_LABEL[item]} effect={`Kapasite +${GEAR_CAPACITY[item]}`} note={note} owned={owned} cost={GEAR_COST[item]}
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
    <ShopRow icon={PERK_ICON[perk.id] ?? '⭐'} tint="#e6e4f4" name={perk.label} effect={perk.blurb} note={note} owned={owned} cost={perk.cost}
      extra={<Impact pf={pf} apply={(p) => ({ ...p, perks: [...p.perks, perk.id] })} />}
      disabled={!open || lockedLevel || lockedOrder || poor} onBuy={() => dispatch({ type: 'BUY_PERK', perkId: perk.id })} />
  )
}

function EmployeeTrain({ employee, pf, cash, open, dispatch }: { pf: Portfolio; employee: Employee; cash: number; open: boolean; dispatch: Props['dispatch'] }) {
  return (
    <TrainCard
      icon={<Avatar look={employeeLook(employee.name)} scale={1} label={employee.name} />}
      name={employee.name}
      sub={`${ARCHETYPES[employee.archetype].label} · kapasite ${employee.capacity} · hata payı %${employeeErrorRate(employee, false)}`}
      taken={employee.trainings}
      cost={trainingCost(employee.salary, employee.trainings)}
      loss={Math.floor(employee.capacity / 4)}
      cash={cash}
      open={open}
      pf={pf}
      apply={(p) => ({ ...p, employees: p.employees.map((e) => (e.id === employee.id ? { ...e, trainings: e.trainings + 1, capacity: e.capacity + TRAINING_CAPACITY } : e)) })}
      onTrain={() => dispatch({ type: 'TRAIN', target: employee.id })}
    />
  )
}

function TrainCard({ icon, name, sub, taken, cost, loss, cash, open, onTrain, pf, apply }: { icon: React.ReactNode; pf: Portfolio; apply: (p: Portfolio) => Portfolio; name: string; sub: string; taken: number; cost: number; loss: number; cash: number; open: boolean; onTrain: () => void }) {
  const done = taken >= MAX_TRAININGS
  return (
    <ShopRow icon={icon} tint="#e9e4d8" name={`${name} · ${'●'.repeat(taken)}${'○'.repeat(MAX_TRAININGS - taken)}`} effect={sub} label="Kurs" owned={done}
      extra={<Impact pf={pf} apply={apply} />}
      note={cash < cost ? 'Kasa yetmiyor.' : `O hafta −${loss} puan iş`}
      cost={cost} disabled={!open || cash < cost} onBuy={onTrain} />
  )
}
