import { useEffect, useRef, useState } from 'react'
import OfficeScene from './OfficeScene'
import TutorialPanel from './TutorialPanel'
import CoachModal from './Tips'
import { coachTips } from './coach'
import { GoalsList, MonthReport, PlanDetails, goalsHolding, loadSummary, riskText } from './PortfolioPanel'
import { calendarNote, monthName } from './calendar'
import { SEATS, catalogEntry, weekPlan } from './portfolio'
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

type Sheet = null | 'details' | 'goals' | 'report'

/** The mobile home: the office in the middle, three small status chips, one big button. Details live in sheets. */
export default function HomeScreen({ state, dispatch, look, primary, go, progress, blocked }: Props) {
  const pf = state.portfolio
  const [sheet, setSheet] = useState<Sheet>(null)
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

  return (
    <main className="home">
      <section className="home-stage" aria-label="Ofis">
        <OfficeScene
          progress={progress}
          completed={state.phase === 'monthReport'}
          month={state.month}
          look={look}
          level={pf?.level ?? 1}
          employees={pf?.employees.map((e) => e.name) ?? []}
          desks={pf?.desks ?? 0}
          moods={moods}
          decor={pf?.decor ?? []}
          tekin={pf?.tekin ?? false}
          companyName={state.profile?.companyName}
          founderName={state.profile?.founderName}
          goksel={pf?.goksel ?? false}
          intern={(pf?.intern ?? 0) > 0}
          caption={false}
        />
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
