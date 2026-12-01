import { useEffect, useRef, useState } from 'react'
import OfficeScene from './OfficeScene'
import TutorialPanel from './TutorialPanel'
import CoachModal from './Tips'
import { coachTips } from './coach'
import { GoalsList, MonthReport, PlanDetails, goalsHolding, loadSummary, riskText } from './PortfolioPanel'
import { calendarNote, monthName } from './calendar'
import { tl } from './format'
import { INTERN_CAPACITY, INTERN_PAY, TEA_PLANS, TRAITS, mentorships, moraleEffectText, titleOf } from './crew'
import { ARCHETYPES, FATIGUE_LOAD_PERCENT, FATIGUE_LOSS_PERCENT, FOUNDER_CAPACITY, GOKSEL_CAPACITY, GOKSEL_SALARY, SEATS, capacityOf, catalogEntry, employeeCapacity, sharedPeople, utilizationPercent, weekPlan, workloadOf } from './portfolio'
import { TRAINING_CAPACITY } from './shop'
import { PROGRAM_POINTS, programDone } from './dev'
import { CITIES } from './branch'
import { BANKRUPTCY_FROM_MONTH, BANKRUPTCY_MONTHS, debtMonths } from './portfolio'

const BRANCH_STAFF = ['Ayşe Koç', 'Murat Sever', 'Seda Gür', 'Kaan Ateş', 'Derya Işık'] as const
import type { TabId } from './BottomNav'
import type { GameAction, GameState } from './game'
import type { Look } from './look'

type Props = {
  state: GameState
  dispatch: (action: GameAction) => void
  look: Look
  primary: { label: string; run: () => void } | null
  go: (tab: TabId) => void
  progress: number
  blocked: boolean // another modal (event card, picker, move-in) is showing
}

type Sheet = null | 'details' | 'goals' | 'report' | 'person' | 'delivery'

/** The mobile home: the office in the middle, three small status chips, one big button. Details live in sheets. */
export default function HomeScreen({ state, dispatch, look, primary, go, progress, blocked }: Props) {
  const pf = state.portfolio
  const [sheet, setSheet] = useState<Sheet>(null)
  const [view, setView] = useState<'payroll' | 'dev' | 'branch'>('payroll')
  const [activePersonId, setActivePersonId] = useState<string | null>(null)
  const [activeDeliveryId, setActiveDeliveryId] = useState<string | null>(null)
  // The month report opens by itself once, when a month closes.
  useEffect(() => {
    if (state.phase === 'monthReport') setSheet('report')
    else setSheet((current) => (current === 'report' ? null : current))
  }, [state.phase, state.month])

  // A mood bubble pops up over a person for a few seconds when their morale just moved (event, course, tea, month end).
  const [moods, setMoods] = useState<Record<string, 'low' | 'high'>>({})
  const lastMorale = useRef<Record<string, number>>({})
  const timers = useRef<number[]>([])
  const employees = pf?.employees
  useEffect(() => {
    const fresh: Record<string, 'low' | 'high'> = {}
    const seen: Record<string, number> = {}
    for (const e of employees ?? []) {
      seen[e.id] = e.morale
      const before = lastMorale.current[e.id]
      if (before !== undefined && Math.abs(e.morale - before) >= 3) fresh[e.name] = e.morale > before ? 'high' : 'low'
    }
    lastMorale.current = seen
    const names = Object.keys(fresh)
    if (names.length === 0) return
    setMoods((current) => ({ ...current, ...fresh }))
    timers.current.push(window.setTimeout(() => setMoods((current) => {
      const next = { ...current }
      for (const name of names) delete next[name]
      return next
    }), 3600))
  }, [employees])
  useEffect(() => () => { timers.current.forEach((id) => window.clearTimeout(id)) }, [])

  const views: ('payroll' | 'dev' | 'branch')[] = pf?.branch ? ['payroll', 'dev', 'branch'] : ['payroll', 'dev']
  const summary = pf ? loadSummary(state) : null
  const goals = pf && state.phase === 'week' ? goalsHolding(state) : null
  const note = calendarNote(state.month)
  const firstWeek = pf?.week === 1 && state.phase === 'week'
  const news = pf && firstWeek ? pf.offerIds.length : 0
  const negotiate = !!pf && firstWeek && state.month % 12 === 1
  const canHire = !!pf && firstWeek && pf.level >= 2 && pf.employees.length < SEATS[pf.level] && pf.candidates.length > 0
  const modalOpen = blocked || sheet !== null
  const currentPlan = pf && state.phase === 'week' ? weekPlan(pf)[0] : null
  const openClients = pf?.clients.filter((client) => !client.settled) ?? []
  const outlook = pf ? weekPlan(pf) : []
  const overdueClient = openClients.find((client) => client.late)
  const forecastRiskId = outlook.find((row) => row.risk)?.deliveries.find((item) => item.late)?.clientId
  const nextClient = [...openClients].sort((a, b) => (catalogEntry(a.id)?.deadline ?? 5) - (catalogEntry(b.id)?.deadline ?? 5))[0]
  const deliveryTarget = overdueClient ?? openClients.find((client) => client.id === forecastRiskId) ?? nextClient
  const deliveryAtRisk = !!overdueClient || !!forecastRiskId

  return (
    <main className="home">
      <section className="home-stage" aria-label="Ofis">
        <OfficeScene
          progress={progress}
          completed={state.phase === 'monthReport'}
          month={state.month}
          look={look}
          level={pf?.level ?? 1}
          view={views.includes(view) ? view : 'payroll'}
          devs={pf?.dev.team.map((d) => ({ id: d.id, name: d.name })) ?? []}
          branchStaff={pf?.branch ? [{ id: pf.branch.manager.id, name: pf.branch.manager.name }, ...BRANCH_STAFF.slice(0, Math.min(5, Math.ceil(pf.branch.clients / 3))).map((name) => ({ id: name, name }))] : []}
          employees={pf?.employees.map((e) => e.name) ?? []}
          employeeIds={pf?.employees.map((e) => e.id) ?? []}
          desks={pf?.desks ?? 0}
          gear={pf?.gear}
          moods={moods}
          decor={pf?.decor ?? []}
          tekin={pf?.tekin ?? false}
          companyName={state.profile?.companyName}
          founderName={state.profile?.founderName}
          goksel={pf?.goksel ?? false}
          intern={(pf?.intern ?? 0) > 0}
          onPersonActivate={view !== 'payroll' ? undefined : (id) => { setActivePersonId(id); setSheet('person') }}
          deliveryCue={deliveryTarget ? {
            label: `${deliveryAtRisk ? 'Teslim riski' : 'Sıradaki'} · ${catalogEntry(deliveryTarget.id)?.name ?? deliveryTarget.id}`,
            atRisk: deliveryAtRisk,
            onActivate: () => { setActiveDeliveryId(deliveryTarget.id); setSheet('delivery') },
          } : undefined}
          caption={false}
        />
        {pf && pf.level >= 5 && (
          <>
            <button type="button" className="scene-arrow scene-arrow--left" onClick={() => setView(views[(views.indexOf(view) + views.length - 1) % views.length])} aria-label="Önceki ofis">‹</button>
            <button type="button" className="scene-arrow scene-arrow--right" onClick={() => setView(views[(views.indexOf(view) + 1) % views.length])} aria-label="Sonraki ofis">›</button>
            <button type="button" className="scene-view-chip" onClick={() => go('team')}>
              {view === 'dev' ? `Yazılım ofisi · ${programDone(pf.dev) ? 'program hazır' : pf.dev.started ? `program %${Math.round((pf.dev.points / PROGRAM_POINTS) * 100)}` : `${pf.dev.team.length} kişi`}` : view === 'branch' && pf.branch ? `${CITIES[pf.branch.city].label} şubesi · ${pf.branch.clients} müşteri` : 'Bordro ofisi'}
            </button>
          </>
        )}
        {goals && (
          <button type="button" className="fab-goals" onClick={() => setSheet('goals')} aria-label={`Aylık hedefler, ${goals.holding} / ${goals.total} tutuyor`}>
            <span aria-hidden="true">🎯</span> {goals.holding}/{goals.total}
          </button>
        )}
      </section>

      <div className="home-bottom">
        {pf && summary ? (
          <>
            <div className="status-chips" role="group" aria-label="Durum">
              <button type="button" className={`status-chip chip-load-${summary.band}`} onClick={() => setSheet('details')}><small>Doluluk</small><b>%{summary.percent}</b></button>
              <button type="button" className={`status-chip chip-risk-${summary.riskBand}`} onClick={() => setSheet('details')}><small>Hata riski</small><b>%{summary.risk} · {riskText[summary.riskBand]}</b></button>
              <button type="button" className="status-chip" onClick={() => setSheet(state.phase === 'monthReport' ? 'report' : 'details')}><small>{monthName(state.month)}</small><b>{state.phase === 'week' ? `Hafta ${pf.week}/4` : 'Rapor'}</b></button>
            </div>
            {state.month >= BANKRUPTCY_FROM_MONTH && (state.cash < 0 || debtMonths(pf.history) > 0) && (
              <button type="button" className="home-hint hint-warn" onClick={() => go('finance')}>
                {debtMonths(pf.history) > 0 ? `⚠ Eksi bakiyede ${debtMonths(pf.history)}. ay: ${BANKRUPTCY_MONTHS} ay üst üste eksiyle kapatırsan iflas edersin.` : '⚠ Kasa eksiye düştü. Ay sonunda da eksideysen iflas sayacı başlar.'} <b>Finans ›</b>
              </button>
            )}
            {note && state.phase === 'week' && <button type="button" className="home-hint hint-warn" onClick={() => setSheet('details')}>⚠ {note.title}: kapasite {note.capacity} <b>Ayrıntı ›</b></button>}
            {(news > 0 || negotiate) && <button type="button" className="home-hint" onClick={() => go('clients')}>{[news > 0 ? state.month === 3 ? `${news} teklifi teslim yüküyle karşılaştır` : `${news} yeni müşteri teklifi` : '', negotiate ? 'zam pazarlığı açık' : ''].filter(Boolean).join(' · ')} <b>Müşteriler ›</b></button>}
            {canHire && news === 0 && !negotiate && <button type="button" className="home-hint" onClick={() => go('team')}>İşe alım açık <b>Ekip ›</b></button>}
          </>
        ) : (
          <div className="home-card"><TutorialPanel state={state} /></div>
        )}
        {primary && <button type="button" className="primary-button" onClick={primary.run}>{primary.label}</button>}
        {state.phase === 'monthReport' && <button type="button" className="link-button" onClick={() => setSheet('report')}>Ay raporunu aç</button>}
        {pf && state.phase === 'week' && currentPlan && (
          <section className="week-delivery-card" aria-label="Haftalık teslim planı">
            <div className="delivery-card-head"><strong>{pf.week}. haftanın teslimleri</strong><small>{currentPlan.budget} kapasite puanı</small></div>
            {state.month === 2 && pf.week === 1 && <p className="delivery-instruction">İlk portföy ayın: bu hafta tek müşterinin işini teslim etmeyi gör. “Haftayı çalış” planı uygular; tamamlanan ücretler ay sonunda kasaya geçer.</p>}
            {state.month === 4 && pf.week === 1 && <p className="delivery-instruction">Bu ay özel bir belge gecikmesi kararı var. Seçenekler mevcut servis masrafı veya bu haftaki kapasite ve hata riski etkisini kullanır.</p>}
            <p className="delivery-one-line">{currentPlan.deliveries.filter((item) => pf.clients.some((candidate) => candidate.id === item.clientId && !candidate.settled)).map((item) => {
                const client = pf.clients.find((candidate) => candidate.id === item.clientId)
                    const status = item.late ? 'Bu hafta gecikecek' : item.alreadyLate ? 'Önceden gecikmiş' : item.completed ? 'Bu hafta teslim' : item.points === 0 ? 'Sonraki haftaya kalıyor' : 'Devam edecek'
              return `${catalogEntry(item.clientId)?.name ?? item.clientId}: ${item.points}/${client?.remaining ?? item.points} puan · ${status}`
            }).join(' · ') || (openClients.length === 0 ? 'Bu hafta için açık iş yok.' : 'Açık işler bu hafta kapasite sırası bekliyor.')}</p>
            {pf.priorityId && <small className="delivery-priority">Öncelik: {catalogEntry(pf.priorityId)?.name ?? pf.priorityId}; sıra bu haftaya özel.</small>}
            {state.feedback?.code === 'WEEK_DONE' && <p className="week-result" role="status">Son hafta sonucu: {state.feedback.message}</p>}
          </section>
        )}
      </div>

      {sheet === 'details' && pf && (
        <Sheet title="Ofis durumu" onClose={() => setSheet(null)}><PlanDetails state={state} dispatch={dispatch} /></Sheet>
      )}
      {sheet === 'delivery' && pf && activeDeliveryId && <Sheet title="Teslim ayrıntısı" onClose={() => setSheet(null)}><DeliveryDetails state={state} clientId={activeDeliveryId} dispatch={dispatch} go={go} close={() => setSheet(null)} /></Sheet>}
      {sheet === 'person' && <Sheet title="Ofis ekibi" onClose={() => setSheet(null)}><PersonDetails state={state} personId={activePersonId ?? 'founder'} /></Sheet>}
      {sheet === 'goals' && pf && (
        <Sheet title="Aylık hedefler" onClose={() => setSheet(null)}>
          <p className="sheet-note">Her ay üç hedef gelir. Ay sonunda tutan her hedef için bonus kasaya eklenir; hedefler kayıt yükleyince değişmez.</p>
          <GoalsList state={state} />
        </Sheet>
      )}
      {sheet === 'report' && pf && state.phase === 'monthReport' && (
        <Sheet title="Ay raporu" onClose={() => setSheet(null)}>
          <MonthReport state={state} />
          <button type="button" className="primary-button sheet-primary" onClick={() => { setSheet(null); dispatch({ type: 'NEXT_MONTH' }) }}>Sonraki aya geç</button>
        </Sheet>
      )}

      <CoachModal tips={state.month <= 4 ? [] : coachTips(state)} blocked={modalOpen || !pf} onGo={go} />
    </main>
  )
}

function DeliveryDetails({ state, clientId, dispatch, go, close }: { state: GameState; clientId: string; dispatch: (action: GameAction) => void; go: (tab: TabId) => void; close: () => void }) {
  const pf = state.portfolio
  const client = pf?.clients.find((item) => item.id === clientId)
  if (!pf || !client) return <p>Bu teslim artık portföyde görünmüyor.</p>
  const entry = catalogEntry(clientId)
  const plan = weekPlan(pf)
  const today = plan[0]?.deliveries.find((item) => item.clientId === clientId)
  const risk = plan.find((row) => row.deliveries.some((item) => item.clientId === clientId && item.late))
  const total = workloadOf([{ id: client.id, payrolls: client.payrolls }])
  return (
    <div className="scene-detail">
      <h3>{entry?.name ?? client.id}</h3>
      <p>Ödeme günü {entry?.deadline}. hafta · {client.payrolls} bordro</p>
      <dl className="scene-facts">
        <div><dt>Gereken iş</dt><dd>{client.remaining}/{total} puan</dd></div>
        <div><dt>Bu hafta ekip planı</dt><dd>{today?.points ?? 0} puan</dd></div>
        <div><dt>Teslim durumu</dt><dd>{client.settled ? 'Tamamlandı' : client.late ? 'Gecikmiş' : risk ? `${risk.week}. hafta gecikme riski` : 'Plana göre yetişiyor'}</dd></div>
      </dl>
      <p className="screen-note">İş, ekibin ortak kapasitesiyle dağıtılır; bu gösterge kişisel görev ataması değildir.</p>
      {!client.settled && state.phase === 'week' && <button type="button" className="secondary-button" onClick={() => dispatch({ type: 'SET_PRIORITY', clientId: pf.priorityId === clientId ? null : clientId })}>{pf.priorityId === clientId ? 'Bu haftanın önceliğini kaldır' : 'Bu haftanın önceliği yap'}</button>}
      <button type="button" className="link-button" onClick={() => { close(); go('clients') }}>Müşteri ayrıntılarını aç</button>
    </div>
  )
}

function PersonDetails({ state, personId }: { state: GameState; personId: string }) {
  const pf = state.portfolio
  if (personId === 'founder') {
    const trainings = pf?.founderTrainings ?? 0
    return <div className="scene-detail"><h3>{state.profile?.founderName ?? 'Kurucu'}</h3><p>Kurucu · kendi bordro ofisinin yöneticisi</p><dl className="scene-facts"><div><dt>Temel kapasite</dt><dd>{FOUNDER_CAPACITY + TRAINING_CAPACITY * trainings} puan/ay</dd></div><div><dt>Alınan kurs</dt><dd>{trainings}/3 · her biri +{TRAINING_CAPACITY} puan/ay</dd></div></dl><p className="screen-note">Teslim önceliği ve dosya dağılımı ekibin ortak haftalık kapasitesiyle belirlenir.</p></div>
  }
  if (personId === 'tekin') {
    if (!pf?.tekin) return <p>Tekin Abi henüz ofiste çalışmıyor.</p>
    const tea = TEA_PLANS[pf.tea]
    return <div className="scene-detail"><h3>Tekin Abi</h3><p>Ofis destekçisi · bu ayın çay planını hazırlıyor.</p><dl className="scene-facts"><div><dt>Çay planı</dt><dd>{tea.label}</dd></div><div><dt>Ekip kapasitesi etkisi</dt><dd>{tea.capacity ? `−${tea.capacity} puan/ay` : 'Değişmiyor'}</dd></div><div><dt>Ay sonu moral etkisi</dt><dd>{tea.morale ? `+${tea.morale} puan` : 'Değişmiyor'}</dd></div></dl><p className="screen-note">Bu ayın ortak ofis etkisi; kişiye özel iş ataması değildir.</p></div>
  }
  if (personId === 'goksel') {
    return <div className="scene-detail"><h3>Göksel Bey</h3><p>Bordro analisti · dosya karmaşıklığını azaltır.</p><dl className="scene-facts"><div><dt>Ofis kapasitesi katkısı</dt><dd>+{GOKSEL_CAPACITY} puan/ay</dd></div><div><dt>Sabit aylık gider</dt><dd>{tl(GOKSEL_SALARY)}</dd></div></dl><p className="screen-note">Katkı ekip toplamına dahildir; bordro işleri kişilere atanmaz.</p></div>
  }
  if (personId === 'intern') {
    const months = pf?.intern ?? 0
    return <div className="scene-detail"><h3>Stajyer</h3><p>Geçici ekip arkadaşı · kalan süre {months} ay.</p><dl className="scene-facts"><div><dt>Ofis kapasitesi katkısı</dt><dd>+{INTERN_CAPACITY} puan/ay</dd></div><div><dt>Aylık gider</dt><dd>{tl(INTERN_PAY)}</dd></div></dl><p className="screen-note">Stajyer kapasitesi ortak havuza eklenir; kişisel iş ataması yapılmaz.</p></div>
  }
  const employee = pf?.employees.find((item) => item.id === personId)
  if (!pf || !employee) return <p>Bu ekip üyesi artık ofiste değil.</p>
  const index = pf.employees.findIndex((item) => item.id === personId)
  const shared = index < sharedPeople(pf.employees.length, pf.desks)
  const pairs = mentorships(pf.employees)
  const mentor = pairs.get(employee.id)
  const isMentor = [...pairs.values()].includes(employee.id)
  const load = utilizationPercent(workloadOf(pf.clients), capacityOf(pf))
  const rawCapacity = employeeCapacity(pf, employee)
  const fatigued = employee.archetype === 'tired' && load > FATIGUE_LOAD_PERCENT
  const capacity = fatigued ? rawCapacity - Math.floor((rawCapacity * FATIGUE_LOSS_PERCENT) / 100) : rawCapacity
  const reasons = [
    TRAITS[employee.trait].blurb,
    employee.trainings > 0 ? `${employee.trainings} kurs · +${employee.trainings * TRAINING_CAPACITY} kapasite (dahil)` : '',
    shared ? 'Paylaşımlı masa · temel kapasite −%5' : '',
    mentor ? 'Mentorluk alan · kapasite +2' : '',
    isMentor ? 'Mentorluk veren · kapasite −2' : '',
    moraleEffectText(employee.morale),
    fatigued ? `Doluluk %${load} · yorgun çalışan kapasitesi −%${FATIGUE_LOSS_PERCENT}` : '',
  ].filter(Boolean)
  return <div className="scene-detail"><h3>{employee.name}</h3><p>{ARCHETYPES[employee.archetype].label} · {titleOf(employee.level)}</p><dl className="scene-facts"><div><dt>Moral</dt><dd>{employee.morale}/100</dd></div><div><dt>Kapasite katkısı</dt><dd>{capacity} puan/ay · ekip havuzu</dd></div><div><dt>Deneyim</dt><dd>{employee.tenure} ay · {employee.trainings} kurs</dd></div></dl><ul className="scene-modifiers">{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul><p className="screen-note">Bu sayılar kişinin ekip kapasitesine katkısını gösterir; teslimatları oyun ortak ekip kapasitesiyle dağıtır.</p></div>
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="sheet-head"><h2>{title}</h2><button type="button" className="sheet-close" aria-label="Kapat" onClick={onClose}>✕</button></div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}
