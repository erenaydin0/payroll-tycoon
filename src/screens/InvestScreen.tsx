import type { GameAction, GameState } from '../game'
import { useState } from 'react'
import { tl } from '../format'
import LateSection, { Impact } from './LateSection'
import './invest.css'
import HelpButton from '../HelpButton'
import EmptyState from '../EmptyState'
import {
  ARCHETYPES,
  FOUNDER_CAPACITY,
  capacityOf,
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

type Tab = 'team' | 'office' | 'events'
const TABS: { id: Tab; label: string }[] = [{ id: 'team', label: 'Ekip' }, { id: 'office', label: 'Ofis' }, { id: 'events', label: 'Etkinlik' }]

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
      <div className="invest-tabs" role="tablist" aria-label="Yatırım bölümleri">
        {TABS.map((t) => <button key={t.id} type="button" role="tab" id={`invest-tab-${t.id}`} aria-selected={tab === t.id} aria-controls="invest-panel" tabIndex={tab === t.id ? 0 : -1} className={`invest-tab${tab === t.id ? ' is-active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      <div id="invest-panel" role="tabpanel" aria-labelledby={`invest-tab-${tab}`}>

      {tab === 'team' && <>
      <h3 className="section-label section-with-help">MASA EKİPMANI
        <HelpButton title="Masa ekipmanı"><p>Koltuk ve monitör masa başına ayrı alınır. Her masanın ekipmanı o masada oturan kişiye +{GEAR_CAPACITY.ergo} (koltuk) ve +{GEAR_CAPACITY.monitor} (monitör) kapasite verir. Çalışan masası boşsa kapasiteye eklenmez; yeni bir çalışan almak, onun masasını donatmak için ayrıca para demek.</p></HelpButton>
      </h3>
      <div className="card-list">
        {desksOf(pf.desks).map((desk) => <DeskCard key={desk} desk={desk} pf={pf} cash={state.cash} open={open} dispatch={dispatch} />)}
        {pf.level < GEAR_LEVEL && <p className="empty-note">Masa ekipmanı {GEAR_LEVEL}. seviye ofiste açılır.</p>}
      </div>


      <h3 className="section-label section-with-help">EĞİTİM
        <HelpButton title="Eğitim"><p>Her kurs kişinin hata payını {TRAINING_ERROR_STEP} puan düşürür ve kapasitesini +{TRAINING_CAPACITY} artırır. Kurs sırasında o kişi o hafta çalışamaz, bu yüzden ayın ilk haftası kapasite kaybedersin. Her kişi en fazla {MAX_TRAININGS} kurs alır; her kurs bir öncekinden pahalıdır.</p></HelpButton>
      </h3>
      <div className="card-list">
        <TrainCard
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
            <div key={id} className={`invest-card${owned ? ' is-owned' : ''}`}>
              <div className="client-top"><div><strong>{item.label}</strong><small>{item.blurb}</small></div><span className={`tag${owned ? ' tag-ok' : ''}`}>{owned ? '✓' : tl(item.cost)}</span></div>
              {!owned && (
                <div className="client-actions">
                  <small>{note}</small>
                  <button type="button" className="chip chip-solid" disabled={!open || note !== ''} onClick={() => dispatch({ type: 'BUY_DECOR', decorId: id })}>Satın al</button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      </>}
      {tab === 'events' && <>
      <h3 className="section-label">GEÇİCİ</h3>
      <div className="invest-card">
        <div className="client-top"><div><strong>Happy Hour</strong><small>Ekibe börek ve çay. Bu ay kapasite +{HAPPY_HOUR_POINTS}; sıkıştığın ayı kurtarır.</small></div><span className="tag">{tl(HAPPY_HOUR_COST)}</span></div>
        <Impact pf={pf} apply={(p) => ({ ...p, capBonus: HAPPY_HOUR_POINTS })} />
        <div className="client-actions">
          <small>{happyLocked ? '2. seviye ofis ve en az bir çalışan gerekir.' : pf.capBonus > 0 ? 'Bu ay yapıldı.' : state.cash < HAPPY_HOUR_COST ? 'Kasa yetmiyor.' : ''}</small>
          <button type="button" className="chip chip-solid" disabled={!open || happyLocked || pf.capBonus > 0 || state.cash < HAPPY_HOUR_COST} onClick={() => dispatch({ type: 'HAPPY_HOUR' })}>{pf.capBonus > 0 ? 'Yapıldı' : 'Ayarla'}</button>
        </div>
      </div>
      <LateSection state={state} dispatch={dispatch} />
      </>}
      </div>
      <p className="screen-note">Ekip kapasitesi şu an {capacityOf(pf)}.</p>
    </div>
  )
}

function DeskCard({ desk, pf, cash, open, dispatch }: { desk: DeskId; pf: Portfolio; cash: number; open: boolean; dispatch: Props['dispatch'] }) {
  const have = pf.gear[desk]
  const sits = desk === 'founder' || Math.min(pf.desks, pf.employees.length) >= DESK_IDS.indexOf(desk)
  const locked = pf.level < GEAR_LEVEL
  return (
    <div className={`invest-card${have === 2 ? ' is-owned' : ''}`}>
      <div className="client-top"><div><strong>{DESK_LABEL[desk]}</strong><small>{sits ? 'Oturan var; ekipman kapasiteye eklenir.' : 'Masa boş; biri oturunca ekipman devreye girer.'}</small></div><span className={`tag${have === 2 ? ' tag-ok' : ''}`} aria-label={`${have} / 2 ekipman`}>{'●'.repeat(have)}{'○'.repeat(2 - have)}</span></div>
      <div className="gear-rows">
        {GEAR_ITEMS.map((item, index) => {
          const owned = have > index
          const poor = cash < GEAR_COST[item]
          const blocked = index > have
          const note = owned ? 'Alındı' : locked ? `${GEAR_LEVEL}. seviye ofis` : blocked ? 'Önce koltuk' : poor ? 'Kasa yetmiyor' : `Kapasite +${GEAR_CAPACITY[item]}`
          return (
            <div key={item} className="gear-row">
              <div><strong>{GEAR_LABEL[item]}</strong><small>{note}</small>{!owned && !blocked && <Impact pf={pf} apply={(p) => ({ ...p, gear: { ...p.gear, [desk]: index + 1 } })} />}</div>
              <span className={`tag${owned ? ' tag-ok' : ''}`}>{owned ? '✓' : tl(GEAR_COST[item])}</span>
                            {!owned && <button type="button" className="chip chip-solid" disabled={locked || blocked || poor || !open} onClick={() => dispatch({ type: 'BUY_GEAR', desk, item })}>Satın al</button>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PerkCard({ perk, pf, cash, open, dispatch }: { perk: Perk; pf: Portfolio; cash: number; open: boolean; dispatch: Props['dispatch'] }) {
  const owned = pf.perks.includes(perk.id)
  const lockedLevel = pf.level < perk.level
  const lockedOrder = perk.requires !== null && !pf.perks.includes(perk.requires)
  const poor = cash < perk.cost
  const note = owned ? 'Alındı' : lockedLevel ? `${perk.level}. seviye ofis gerekir` : lockedOrder ? `Önce ${PERKS[perk.requires!].label}` : poor ? 'Kasa yetmiyor' : ''
  return (
    <div className={`invest-card${owned ? ' is-owned' : ''}`}>
      <div className="client-top"><div><strong>{perk.label}</strong><small>{perk.blurb}</small></div><span className={`tag${owned ? ' tag-ok' : ''}`}>{owned ? '✓' : tl(perk.cost)}</span></div>
      {!owned && <Impact pf={pf} apply={(p) => ({ ...p, perks: [...p.perks, perk.id] })} />}
      {!owned && (
        <div className="client-actions">
          <small>{note}</small>
          <button type="button" className="chip chip-solid" disabled={!open || lockedLevel || lockedOrder || poor} onClick={() => dispatch({ type: 'BUY_PERK', perkId: perk.id })}>Satın al</button>
        </div>
      )}
    </div>
  )
}

function EmployeeTrain({ employee, pf, cash, open, dispatch }: { pf: Portfolio; employee: Employee; cash: number; open: boolean; dispatch: Props['dispatch'] }) {
  return (
    <TrainCard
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

function TrainCard({ name, sub, taken, cost, loss, cash, open, onTrain, pf, apply }: { pf: Portfolio; apply: (p: Portfolio) => Portfolio; name: string; sub: string; taken: number; cost: number; loss: number; cash: number; open: boolean; onTrain: () => void }) {
  const done = taken >= MAX_TRAININGS
  return (
    <div className="invest-card">
      <div className="client-top"><div><strong>{name}</strong><small>{sub}</small></div><span className="tag" aria-label={`${taken} / ${MAX_TRAININGS} kurs`}>{'●'.repeat(taken)}{'○'.repeat(MAX_TRAININGS - taken)}</span></div>
      {!done && <Impact pf={pf} apply={apply} />}
      <div className="client-actions">
        <small>{done ? 'Tüm kursları aldı.' : cash < cost ? 'Kasa yetmiyor.' : `O hafta −${loss} puan iş`}</small>
        {!done && <button type="button" className="chip chip-solid" disabled={!open || cash < cost} onClick={onTrain}>Kurs · {tl(cost)}</button>}
      </div>
    </div>
  )
}
