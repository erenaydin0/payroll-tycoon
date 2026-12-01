import type { GameAction, GameState } from '../game'
import { tl } from '../format'
import LateSection from './LateSection'
import HelpButton from '../HelpButton'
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
  REPUTATION_MAX,
  TRAINING_CAPACITY,
  TRAINING_ERROR_STEP,
  DECOR,
  DECOR_IDS,
  DECOR_REPUTATION_GAIN,
  founderCourseCost,
  minReputationFor,
  trainingCost,
  type Perk,
} from '../shop'

type Props = { state: GameState; dispatch: (action: GameAction) => void }

/** Next reputation threshold that opens bigger clients, or null when everything is open. */
function nextTier(reputation: number): { at: number; label: string } | null {
  const tiers = [
    { at: minReputationFor(7), label: '7+ bordrolu müşteriler' },
    { at: minReputationFor(10), label: '10+ bordrolu müşteriler' },
    { at: minReputationFor(14), label: '14+ bordrolu büyük müşteriler' },
  ]
  return tiers.find((tier) => tier.at > reputation) ?? null
}

export default function InvestScreen({ state, dispatch }: Props) {
  const pf = state.portfolio
  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Yatırım</h2></header>
        <p className="empty-note">İlk ayı tamamlayınca ofisine yatırım yapabilir, ekibini geliştirebilirsin.</p>
      </div>
    )
  }
  const open = pf.week === 1 && state.phase === 'week'
  const tier = nextTier(pf.reputation)
  const happyLocked = pf.level < 2 || pf.employees.length === 0

  return (
    <div className="screen">
      <header className="screen-head"><h2>Yatırım</h2><HelpButton title="Yatırım"><p>Kasadaki para boşta durmasın: kalıcı ekipman kapasiteyi artırır, eğitim hata payını düşürür ve kapasite kazandırır. Hepsi ayın ilk haftasında yapılır ve tek seferlik gider olarak ay raporuna yazılır.</p><p>Fiyatlar zamanla artmaz ama kira ve yaşam giderin her üç ayda %5 artar; erken yatırım daha kolay geri döner.</p></HelpButton></header>
      {!open && <p className="screen-note">Yatırımlar ayın ilk haftasında yapılır.</p>}

      <div className="rep-card">
        <div className="rep-head"><span>İTİBAR</span><strong>{pf.reputation}</strong></div>
        <div className="bar" role="meter" aria-label="İtibar" aria-valuemin={0} aria-valuemax={REPUTATION_MAX} aria-valuenow={pf.reputation}><span style={{ width: `${pf.reputation}%` }} /></div>
        <small>{tier ? `${tier.at} itibarda ${tier.label} teklif gönderir.` : 'Tüm müşteri büyüklükleri sana açık.'} Zamanında ve hatasız teslim itibarı artırır; gecikme ve hata düşürür.</small>
      </div>

      <h3 className="section-label section-with-help">MASA EKİPMANI
        <HelpButton title="Masa ekipmanı"><p>Koltuk ve monitör masa başına ayrı alınır. Her masanın ekipmanı o masada oturan kişiye +{GEAR_CAPACITY.ergo} (koltuk) ve +{GEAR_CAPACITY.monitor} (monitör) kapasite verir. Çalışan masası boşsa kapasiteye eklenmez; yeni bir çalışan almak, onun masasını donatmak için ayrıca para demek.</p></HelpButton>
      </h3>
      <div className="card-list">
        {desksOf(pf.desks).map((desk) => <DeskCard key={desk} desk={desk} pf={pf} cash={state.cash} open={open} dispatch={dispatch} />)}
        {pf.level < GEAR_LEVEL && <p className="empty-note">Masa ekipmanı {GEAR_LEVEL}. seviye ofiste açılır.</p>}
      </div>

      <h3 className="section-label">KALICI YATIRIMLAR</h3>
      <div className="card-list">
        {PERK_IDS.map((id) => <PerkCard key={id} perk={PERKS[id]} pf={pf} cash={state.cash} open={open} dispatch={dispatch} />)}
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
          onTrain={() => dispatch({ type: 'TRAIN', target: 'founder' })}
        />
        {pf.employees.map((employee) => <EmployeeTrain key={employee.id} employee={employee} cash={state.cash} open={open} dispatch={dispatch} />)}
        {pf.employees.length === 0 && <p className="empty-note">Çalışanlar da kurs alabilir. İşe alım 2. seviye ofiste açılır.</p>}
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

      <h3 className="section-label">GEÇİCİ</h3>
      <div className="invest-card">
        <div className="client-top"><div><strong>Happy Hour</strong><small>Ekibe börek ve çay. Bu ay kapasite +{HAPPY_HOUR_POINTS}; sıkıştığın ayı kurtarır.</small></div><span className="tag">{tl(HAPPY_HOUR_COST)}</span></div>
        <div className="client-actions">
          <small>{happyLocked ? '2. seviye ofis ve en az bir çalışan gerekir.' : pf.capBonus > 0 ? 'Bu ay yapıldı.' : state.cash < HAPPY_HOUR_COST ? 'Kasa yetmiyor.' : ''}</small>
          <button type="button" className="chip chip-solid" disabled={!open || happyLocked || pf.capBonus > 0 || state.cash < HAPPY_HOUR_COST} onClick={() => dispatch({ type: 'HAPPY_HOUR' })}>{pf.capBonus > 0 ? 'Yapıldı' : 'Ayarla'}</button>
        </div>
      </div>
      <LateSection state={state} dispatch={dispatch} />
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
              <div><strong>{GEAR_LABEL[item]}</strong><small>{note}</small></div>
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
      {!owned && (
        <div className="client-actions">
          <small>{note}</small>
          <button type="button" className="chip chip-solid" disabled={!open || lockedLevel || lockedOrder || poor} onClick={() => dispatch({ type: 'BUY_PERK', perkId: perk.id })}>Satın al</button>
        </div>
      )}
    </div>
  )
}

function EmployeeTrain({ employee, cash, open, dispatch }: { employee: Employee; cash: number; open: boolean; dispatch: Props['dispatch'] }) {
  return (
    <TrainCard
      name={employee.name}
      sub={`${ARCHETYPES[employee.archetype].label} · kapasite ${employee.capacity} · hata payı %${employeeErrorRate(employee, false)}`}
      taken={employee.trainings}
      cost={trainingCost(employee.salary, employee.trainings)}
      loss={Math.floor(employee.capacity / 4)}
      cash={cash}
      open={open}
      onTrain={() => dispatch({ type: 'TRAIN', target: employee.id })}
    />
  )
}

function TrainCard({ name, sub, taken, cost, loss, cash, open, onTrain }: { name: string; sub: string; taken: number; cost: number; loss: number; cash: number; open: boolean; onTrain: () => void }) {
  const done = taken >= MAX_TRAININGS
  return (
    <div className="invest-card">
      <div className="client-top"><div><strong>{name}</strong><small>{sub}</small></div><span className="tag" aria-label={`${taken} / ${MAX_TRAININGS} kurs`}>{'●'.repeat(taken)}{'○'.repeat(MAX_TRAININGS - taken)}</span></div>
      <div className="client-actions">
        <small>{done ? 'Tüm kursları aldı.' : cash < cost ? 'Kasa yetmiyor.' : `O hafta −${loss} puan iş`}</small>
        {!done && <button type="button" className="chip chip-solid" disabled={!open || cash < cost} onClick={onTrain}>Kurs · {tl(cost)}</button>}
      </div>
    </div>
  )
}
