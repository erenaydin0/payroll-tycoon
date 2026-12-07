import { ImpactLabel } from './ImpactLabels'
import { effect } from './decisionImpact'
import { deliveryStatus } from './deliveryStatus'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import OfficeScene from './OfficeScene'
import TutorialPanel from './TutorialPanel'
import CoachModal from './Tips'
import { coachTips } from './coach'
import { CalendarIcon, CheckIcon, ClientsPlusIcon, FinanceIcon, HeartIcon, MedalIcon, ShieldIcon } from './icons'
import ReputationCard from './ReputationCard'
import { GoalsList, MonthClose, PlanDetails, goalsHolding, loadSummary } from './PortfolioPanel'
import { calendarNote, FILING_WEEK, monthName } from './calendar'
import { tl } from './format'
import { moraleBand, INTERN_CAPACITY, INTERN_PAY, OVERTIME_PLANS, TEA_BREAK_CAPACITY, TEA_BREAK_MORALE, TEA_BREAK_WEEK, TEA_PLANS, TRAITS, MENTEE_CAPACITY, MENTOR_CAPACITY, mentorships, moraleEffectText, titleOf } from './crew'
import { ARCHETYPES, HOT_DESK_PERCENT, capacityOutlook, FATIGUE_LOAD_PERCENT, FATIGUE_LOSS_PERCENT, FOUNDER_CAPACITY, GOKSEL_CAPACITY, GOKSEL_HOLDING_ERROR, GOKSEL_SALARY, TEAM_CAP, founderCapacity, catalogEntry, employeeCapacity, errorRisk, nominalLoadPercent, riskBand, sharedPeople, weekPlan } from './portfolio'
import { PROGRAM_POINTS, programDone } from './dev'
import { CITIES } from './branch'
import { BANKRUPTCY_FROM_MONTH, BANKRUPTCY_MONTHS, debtMonths } from './portfolio'
import Sheet from './Sheet'
import { SPECIALTIES, boardOpen, activeAssignments, employeeSpecialty, founderSpecialty, type SpecialtyId } from './portfolio'
import type { Portfolio } from './portfolio'
import BoardSheet, { boardSummary } from './screens/BoardSheet'
import type { TabId } from './BottomNav'
import type { GameAction, GameState } from './game'
import { GOKSEL_LOOK, lookFor, type Look } from './look'
import Avatar from './Avatar'
import SectorIcon from './SectorIcon'
import { sfx } from './sound'
import { sceneGearOf } from './shop'
import { founderGearView } from './portfolio/capacity'
import { portfolioMonth } from './portfolio/model'

const loadWord = { ok: 'Rahat', tight: 'Sınıra yakın', over: 'Taşıyor' } as const

function monthLoadBand(work: number, capacity: number) {
  return work > capacity ? 'over' : capacity > 0 && work / capacity >= 0.9 ? 'tight' : 'ok'
}

const BRANCH_STAFF = ['Ayşe Koç', 'Murat Sever', 'Seda Gür', 'Kaan Ateş', 'Derya Işık'] as const

type Props = {
  active: boolean
  state: GameState
  dispatch: (action: GameAction) => void
  look: Look
  primary: { label: string; disabled?: boolean; run: () => void } | null
  go: (tab: TabId) => void
  onOffers: () => void // open the new-client page directly
  progress: number
  playing: boolean // the month is playing out week by week
  blocked: boolean // another modal (event card, picker, move-in) is showing
  notice?: ReactNode // the current toast, shown at the foot of the office picture
  navigation: ReactNode
}

type Sheet = null | 'reputation' | 'overtime' | 'details' | 'goals' | 'report' | 'person' | 'board' | 'notes' | 'calendar'

type Note = { key: string; kind: 'info' | 'warn' | 'bad'; icon: string; action: string; run: () => void; text: string }

/** The month whose calendar card was last opened by itself; module-level so switching tabs does not open it again. */
let calendarShownMonth = 0

/** How long the month-close animation plays before the report opens. */
const CLOSING_MS = 1800

/** The office view and its shared footer. Office details live in sheets. */
export default function HomeScreen({ active, state, dispatch, look, primary, go, onOffers, progress, playing, blocked, notice, navigation }: Props) {
  const pf = state.portfolio
  const [sheet, setSheet] = useState<Sheet>(null)
  const [view, setView] = useState<'payroll' | 'dev' | 'branch'>('payroll')
  const [activePersonId, setActivePersonId] = useState<string | null>(null)
  // The month report opens by itself once, when a month closes. Right after the last week it first plays a short
  // close animation (weeks fill up, coins rise from the office); after a reload it opens at once.
  const [closing, setClosing] = useState(false)
  const [animateReport, setAnimateReport] = useState(false)
  const lastPhase = useRef(state.phase)
  useEffect(() => {
    const from = lastPhase.current
    lastPhase.current = state.phase
    if (!active) { setClosing(false); setSheet(null); return }
    if (state.phase !== 'monthReport') { setClosing(false); setSheet((current) => (current === 'report' ? null : current)); return }
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (from !== 'week' || still) { setAnimateReport(false); setSheet('report'); return }
    setAnimateReport(true)
    setClosing(true)
    const ticks = [0, 1, 2, 3].map((i) => window.setTimeout(() => sfx('coin'), 200 + i * 300))
    const open = window.setTimeout(() => { setClosing(false); setSheet('report') }, CLOSING_MS)
    return () => { ticks.forEach((t) => window.clearTimeout(t)); window.clearTimeout(open) }
  }, [active, state.phase, state.month])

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
    const timer = window.setTimeout(() => {
      timers.current = timers.current.filter((id) => id !== timer)
      setMoods((current) => {
        const next = { ...current }
        for (const name of names) delete next[name]
        return next
      })
    }, 3600)
    timers.current.push(timer)
  }, [employees])
  useEffect(() => () => { timers.current.forEach((id) => window.clearTimeout(id)) }, [])

  // Week result pings over the desks: a tick for each client delivered this week, a "!" for each that went late.
  const [pings, setPings] = useState<{ id: string; kind: 'ok' | 'late'; x: number; y: number }[]>([])
  const lastClients = useRef<Record<string, { settled: boolean; late: boolean }> | null>(null)
  const clients = pf?.clients
  useEffect(() => {
    const seen: Record<string, { settled: boolean; late: boolean }> = {}
    const fresh: { id: string; kind: 'ok' | 'late'; x: number; y: number }[] = []
    const before = lastClients.current
    for (const c of clients ?? []) {
      seen[c.id] = { settled: c.settled, late: c.late }
      const prev = before?.[c.id]
      if (!prev) continue
      const kind = !prev.late && c.late ? 'late' : !prev.settled && c.settled ? 'ok' : null
      if (kind) fresh.push({ id: `${c.id}-${Date.now()}`, kind, x: 22 + Math.random() * 56, y: 30 + Math.random() * 30 })
    }
    lastClients.current = seen
    if (fresh.length === 0) return
    const shown = fresh.slice(0, 6)
    setPings((current) => [...current, ...shown])
    const timer = window.setTimeout(() => {
      timers.current = timers.current.filter((id) => id !== timer)
      setPings((current) => current.filter((p) => !shown.some((s) => s.id === p.id)))
    }, 3600)
    timers.current.push(timer)
  }, [clients])

  const views: ('payroll' | 'dev' | 'branch')[] = pf?.branch ? ['payroll', 'dev', 'branch'] : ['payroll', 'dev']
  const summary = pf ? loadSummary(state) : null
  const monthTone = summary ? monthLoadBand(summary.workload, summary.capacity) : 'ok'
  const showMonthAction = !!pf && state.phase === 'week'
  const startingMonth = showMonthAction && pf.week === 1 && !playing
  const goals = pf && state.phase === 'week' ? goalsHolding(state) : null
  const note = calendarNote(state.month)
  // A calendar month (minimum wage, mid-year raise, year end) explains itself once, as a card, at the start of the month.
  useEffect(() => {
    if (!active || !note || !pf || state.phase !== 'week' || pf.week !== 1 || playing || blocked || sheet !== null) return
    if (calendarShownMonth === state.month) return
    calendarShownMonth = state.month
    setSheet('calendar')
  }, [active, note, pf, state.phase, state.month, playing, blocked, sheet])
  const firstWeek = pf?.week === 1 && state.phase === 'week'
  const news = pf && firstWeek ? pf.offerIds.length : 0
  const modalOpen = blocked || sheet !== null
  // The month is closed but its report is not on screen yet (close animation, or the first frame after a reload): moving on is not allowed.
  const reportPending = state.phase === 'monthReport' && sheet !== 'report'
  const notes: Note[] = []
  const leaveCount = pf?.employees.filter((employee) => employee.leave && employee.leave.month >= state.month).length ?? 0
  if (firstWeek && leaveCount > 0) {
    notes.push({ key: 'leave', kind: 'info', icon: 'i', action: 'Ekip', run: () => go('team'), text: `${leaveCount} çalışanın yaz izni takvimde. İzinleri Haziran, Temmuz ve Ağustos’a dağıtabilirsin.` })
  }
  if (pf && state.month >= BANKRUPTCY_FROM_MONTH && (state.cash < 0 || debtMonths(pf.history) > 0)) {
    notes.push({ key: 'debt', kind: 'bad', icon: '!', action: 'İşletme', run: () => go('finance'), text: debtMonths(pf.history) > 0 ? `Eksi bakiyede ${debtMonths(pf.history)}. ay: ${BANKRUPTCY_MONTHS} ay üst üste eksiyle kapatırsan iflas edersin.` : 'Kasa eksiye düştü. Ay sonunda da eksideysen iflas sayacı başlar.' })
  }
  const sad = pf ? [...pf.employees].filter((e) => moraleBand(e.morale) === 'low').sort((a, b) => a.morale - b.morale) : []
  if (sad.length > 0) {
    const names = sad.slice(0, 2).map((e) => `${e.name.split(' ')[0]} (${e.morale})`).join(', ') + (sad.length > 2 ? ` +${sad.length - 2}` : '')
    notes.push({ key: 'morale', kind: sad[0].morale < 25 ? 'bad' : 'warn', icon: '♥', action: 'Ekip', run: () => go('team'), text: `Morali düşük: ${names}. Düşük moral kapasiteyi azaltır, hatayı artırır; ${pf?.tekin ? 'bir çay molası' : 'mesaiyi hafifletmek'} iyi gelir.` })
  }
  const worst = notes.some((n) => n.kind === 'bad') ? 'bad' : notes.some((n) => n.kind === 'warn') ? 'warn' : 'info'
  return <>
    <main className="home" hidden={!active}>
      {pf && summary && <MonthStrip state={state} playing={playing} closing={closing} onOpen={() => setSheet('details')} />}
      <section className="home-stage" aria-label="Ofis">
        <div className="home-stage__box">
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
          employeeLooks={pf?.employees.map((e) => e.look) ?? []}
          founderGear={pf ? sceneGearOf(founderGearView(pf), portfolioMonth(pf)) : undefined}
          employeeGear={pf?.employees.map((e) => sceneGearOf(e.gear, portfolioMonth(pf))) ?? []}
          desks={pf?.desks ?? 0}
          moods={moods}
          pings={pings}
          decor={pf?.decor ?? []}
          sales={pf?.perks.includes('sales') ?? false}
          coffeeCups={pf && pf.overtime > 0 ? pf.week + pf.overtime - 1 : 0}
          happyHour={(pf?.capBonus ?? 0) > 0}
          tekin={pf?.tekin ?? false}
          companyName={state.profile?.companyName}
          founderName={state.profile?.founderName}
          goksel={pf?.goksel ?? false}
          intern={(pf?.intern ?? 0) > 0}
          onPersonActivate={view !== 'payroll' ? undefined : (id) => { sfx('tap'); setActivePersonId(id); setSheet('person') }}
          caption={false}
        />
        {pf && pf.level >= 5 && (
          <>
            <button type="button" className="scene-arrow scene-arrow--left" onClick={() => setView(views[(views.indexOf(view) + views.length - 1) % views.length])} aria-label="Önceki ofis">‹</button>
            <button type="button" className="scene-arrow scene-arrow--right" onClick={() => setView(views[(views.indexOf(view) + 1) % views.length])} aria-label="Sonraki ofis">›</button>
            <button type="button" className="scene-view-chip is-bottom" onClick={() => go('team')}>
              {view === 'dev' ? `Yazılım ofisi · ${programDone(pf.dev) ? 'program hazır' : pf.dev.started ? `program %${Math.round((pf.dev.points / PROGRAM_POINTS) * 100)}` : `${pf.dev.team.length} kişi`}` : view === 'branch' && pf.branch ? `${CITIES[pf.branch.city].label} şubesi · ${pf.branch.clients} müşteri` : 'Genel Merkez · Bordro'}
            </button>
          </>
        )}
        {closing && <div className="coin-rise" aria-hidden="true">{COINS.map((c, i) => <i key={i} style={{ left: `${c.x}%`, animationDelay: `${c.d}ms` }}>₺</i>)}</div>}
        {pf && (
          <div className="scene-chips">
            <div>
              <button type="button" className="scene-chip" onClick={() => setSheet('reputation')} aria-label={`İtibar ${pf.reputation}`}><MedalIcon /> <small className="chip-label">İtibar</small> {pf.reputation}</button>
              {news > 0 && state.phase === 'week' && <button type="button" className="scene-chip is-new" onClick={onOffers} aria-label={`${news} yeni müşteri teklifi`}><ClientsPlusIcon /> <small className="chip-label">Teklif</small> {news}</button>}
            </div>
            <div>
              {notes.length > 0 && <button type="button" className={`scene-chip note-chip note-${worst}`} onClick={() => setSheet('notes')} aria-label={`${notes.length} bildirim`}><i aria-hidden="true">{notes.find((n) => n.kind === worst)!.icon}</i> {notes.length}</button>}
              {goals && <button type="button" className="scene-chip" onClick={() => setSheet('goals')} aria-label={`Aylık hedefler, ${goals.holding} / ${goals.total} tutuyor`}><span aria-hidden="true">🎯</span> {goals.holding}/{goals.total}</button>}
            </div>
          </div>
        )}
        </div>
        <div className="toast-live home-toast" role="status" aria-live="polite">{notice}</div>
      </section>

      {active && <>
      {sheet === 'calendar' && note && pf && (
        <Sheet title={note.title} onClose={() => setSheet(null)}>
          <div className="calendar-info">
            <p className="calendar-info-num"><b>{note.capacity}</b><span>puan kapasite<br />bu ay ({monthName(state.month)})</span><b>+{note.risk}</b><span>puan hata<br />riski</span></p>
            <p>{note.text} Yeniden açılan dosyalarda yanlışlık da kolay olur: bu ay her teslimde hata riski {note.risk} puan yüksek.</p>
            <p className="sheet-note">Bu iş yükü ekibin aylık kapasitesinden düşülür; "Bu ay" kartındaki toplam bu kesintiden sonraki rakamdır. Mesaiyi artırmak ya da iş dağıtımını uzmanlığa göre yapmak açığı kapatabilir. Kesinti ve risk artışı yalnızca bu ay geçerli.</p>
          </div>
        </Sheet>
      )}
      {sheet === 'notes' && (
        <Sheet title="Bildirimler" onClose={() => setSheet(null)}>
          <div className="note-list">
            {notes.map((n) => <Hint key={n.key} kind={n.kind} icon={n.icon} action={n.action} onClick={() => { if (n.key !== 'board' && n.key !== 'calendar') setSheet(null); n.run() }}>{n.text}</Hint>)}
            {notes.length === 0 && <p className="sheet-note">Şu an bekleyen bir şey yok.</p>}
          </div>
        </Sheet>
      )}
      {sheet === 'reputation' && pf && <Sheet title="İtibar" onClose={() => setSheet(null)}><ReputationCard state={state} /></Sheet>}
      {sheet === 'overtime' && pf && <Sheet title="Bu ayın mesaisi" onClose={() => setSheet(null)}><OvertimePicker state={state} dispatch={dispatch} close={() => setSheet(null)} /></Sheet>}
      {sheet === 'details' && pf && (
        <Sheet title="Ofis durumu" onClose={() => setSheet(null)}><PlanDetails state={state} dispatch={dispatch} onCalendar={note ? () => setSheet('calendar') : undefined} /></Sheet>
      )}
      {sheet === 'board' && pf && <BoardSheet state={state} dispatch={dispatch} onClose={() => setSheet(null)} />}
      {sheet === 'person' && <Sheet title="Ofis ekibi" onClose={() => setSheet(null)}><PersonCard state={state} look={look} personId={activePersonId ?? 'founder'} /><PersonDetails state={state} personId={activePersonId ?? 'founder'} />{state.portfolio?.employees.some((e) => e.id === activePersonId) && <button type="button" className="secondary-button person-team" onClick={() => { setSheet(null); go('team') }}>Ekip ekranında gör</button>}</Sheet>}
      {sheet === 'goals' && pf && (
        <Sheet title="Aylık hedefler" onClose={() => setSheet(null)}>
          <p className="sheet-note">Her ay üç hedef gelir. Ay sonunda tutan her hedef için bonus kasaya eklenir; hedefler kayıt yükleyince değişmez.</p>
          <GoalsList state={state} />
        </Sheet>
      )}
      {sheet === 'report' && pf && state.phase === 'monthReport' && (
        <Sheet full title={`${monthName(state.month)} kapandı`} footer={
          <button type="button" className="primary-button" onClick={() => { setSheet(null); dispatch({ type: 'NEXT_MONTH' }) }}>Sonraki aya geç</button>
        }>
          <MonthClose state={state} animate={animateReport} />
        </Sheet>
      )}

      <CoachModal tips={coachTips(state)} blocked={modalOpen || !pf || playing} onGo={go} />
      </>}
    </main>
    <footer className={active ? 'home-dock' : undefined}>
      {active && <div className={`home-bottom${showMonthAction ? ` month-controls month-cta-${monthTone}` : ''}`}>
        {pf && summary && showMonthAction && <MonthStats state={state} summary={summary} tone={monthTone} onBoard={pf.employees.length > 0 && boardOpen(pf) ? () => setSheet('board') : undefined} />}
        {!pf && <div className="home-card"><TutorialPanel /></div>}
        {primary && <div className={showMonthAction ? 'month-actions' : undefined}>
          {pf && showMonthAction && <button type="button" className={`month-tempo${pf.overtime > 0 ? ' is-on' : ''}`} aria-haspopup="dialog" onClick={() => setSheet('overtime')}>
            <span>{OVERTIME_PLANS[pf.overtime].label}</span><span aria-hidden="true">▾</span>
          </button>}
          <button type="button" className={`primary-button${showMonthAction ? ' month-cta' : ''}`} disabled={primary.disabled || reportPending} onClick={primary.run}>
            {closing ? 'Ay kapanıyor…' : startingMonth && monthTone === 'over' ? 'Riskli hesapla' : primary.label}
          </button>
        </div>}
      </div>}
      {navigation}
    </footer>
  </>
}

/**
 * The month at a glance as one strip: four week segments (done green, running pulses, tight amber) and under each
 * the sector icons of the clients paid that week (faded once delivered, ringed when the plan says late).
 */
const COINS = Array.from({ length: 9 }, (_, i) => ({ x: 14 + ((i * 37) % 72), d: (i % 5) * 180 + Math.floor(i / 5) * 90 }))

function MonthStrip({ state, playing, closing, onOpen }: { state: GameState; playing: boolean; closing: boolean; onOpen: () => void }) {
  const pf = state.portfolio!
  const plan = weekPlan(pf)
  const report = state.phase === 'monthReport'
  const upcoming = calendarNote(state.month + 1)
  const late = new Set(plan.flatMap((row) => row.deliveries.filter((d) => d.late).map((d) => d.clientId)))
  // What the month start still has open, shown in the header instead of hint bars.
  const open = state.phase === 'week' && pf.week === 1 ? [pf.level >= 2 && pf.employees.length < TEAM_CAP[pf.level] && pf.candidates.length > 0 ? 'işe alım' : '', state.month % 12 === 1 ? 'zam pazarlığı' : ''].filter(Boolean) : []
  const where = report ? 'Ay kapandı' : pf.week === 1 && !playing ? (open.length ? `Ay başı · ${open.join(', ')}` : 'Ay başı') : `${pf.week}. hafta`
  return (
    <div className="month-cal">
      <button type="button" className={`month-strip month-cal-open${closing ? ' is-closing' : ''}`} onClick={onOpen} aria-label={`${monthName(state.month)} planını aç`}>
        <span className="month-strip-head"><strong>{monthName(state.month)}</strong><small>{where}</small></span>
        <ol className="month-strip-weeks">
          {[1, 2, 3, 4].map((w) => {
            const due = pf.clients.filter((c) => catalogEntry(c.id)?.deadline === w)
            const done = report || w < pf.week
            const row = plan.find((r) => r.week === w)
            const tight = !done && !!row?.risk
            // Close to the week's capacity but still on time: warn early, before it turns into a delay.
            const busy = !done && !tight && !!row && row.due > 0 && row.due >= row.budget * 0.85
            const now = !done && w === pf.week && (playing || pf.week > 1)
            const actualLate = due.some((client) => client.late)
            const completed = due.length > 0 && due.every((client) => client.settled)
            const status = due.length === 0 ? null
              : tight && !actualLate ? effect('schedule', 'caution', 'Sıkışık')
              : busy && !actualLate ? effect('schedule', 'caution', 'Yoğun')
              : deliveryStatus(actualLate, completed, false)
            return (
              <li key={w} className={`${completed && !actualLate ? 'is-done' : ''}${actualLate ? ' is-tight' : ''}${!actualLate && (tight || busy) ? ' is-busy' : ''}${now ? ' is-now' : ''}`} aria-label={`${w}. hafta: ${due.length} teslim${status ? `, ${status.text}` : ''}`}>
                <i className="seg" aria-hidden="true" />
                <span className="wk">{w}. hf{w === FILING_WEEK ? ' · SGK' : ''}</span>
                <span className="week-status-label">{status && <ImpactLabel {...status} text={completed && !actualLate ? 'Teslim' : status.text} />}</span>
                <span className="icons" aria-hidden="true">
                  {due.slice(0, 3).map((c) => <span key={c.id} className={`ico${c.settled ? ' is-settled' : ''}${c.late ? ' is-late' : late.has(c.id) ? ' is-at-risk' : ''}`}><SectorIcon sector={catalogEntry(c.id)!.sector} size={18} /></span>)}
                  {due.length > 3 && <span className="more">+{due.length - 3}</span>}
                  {due.length === 0 && <span className="more">–</span>}
                </span>
              </li>
            )
          })}
        </ol>
      </button>
      {upcoming && <p className="month-upcoming"><CalendarIcon /><span><b>Gelecek ay</b> · {upcoming.title}</span><strong>−{Math.abs(upcoming.capacity)} kapasite</strong></p>}
    </div>
  )
}

function MonthStats({ state, summary, tone, onBoard }: {
  state: GameState; summary: ReturnType<typeof loadSummary>; tone: keyof typeof loadWord; onBoard?: () => void
}) {
  const pf = state.portfolio!
  const { capacity, workload, percent, risk } = summary
  const noCapacity = capacity === 0 && workload > 0
  const utilization = noCapacity ? 'Kapasite yok' : `%${percent}`
  const morale = pf.employees.length ? Math.round(pf.employees.reduce((sum, employee) => sum + employee.morale, 0) / pf.employees.length) : null
  const board = onBoard ? boardSummary(pf) : null
  const unassigned = board && pf.week === 1 && board.assigned < board.total
  const capacityBody = <>
    <span className="month-tile-label"><FinanceIcon />Kapasite</span>
    <span className="month-tile-value"><strong>{noCapacity ? 'yok' : utilization}</strong></span>
  </>

  return <div className="month-stats" role="group" aria-label="Bu ay">
    {onBoard && board
      ? <button type="button" className={`month-tile month-tile--capacity${unassigned ? ' has-unassigned' : ''}`} onClick={onBoard}
          aria-label={`Kapasite. ${loadWord[tone]} ${utilization}, ${workload}/${capacity} puan. ${board.assigned}/${board.total} müşteri atandı. İş dağıtımını aç`} title="İş dağıtımını aç">
          {capacityBody}<span className="month-board-cue" aria-hidden="true">›</span>
        </button>
      : <span className="month-tile month-tile--capacity">{capacityBody}</span>}
    <span className={`month-tile month-tile--risk tone-risk-${riskBand(risk)}`}>
      <span className="month-tile-label"><ShieldIcon />Hata<span className="visually-hidden"> riski</span></span>
      <span className="month-tile-value"><strong>%{risk}</strong></span>
    </span>
    {morale !== null && <span className="month-tile month-tile--morale">
      <span className="month-tile-label"><HeartIcon />Moral</span>
      <span className="month-tile-value"><strong>{morale}</strong><small>/100</small></span>
    </span>}
  </div>
}

/** A notice on the home screen, styled like the toast: coloured icon, text, an action chip. */
function Hint({ kind, icon, action, onClick, children }: { kind: 'info' | 'warn' | 'bad'; icon: string; action: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`home-note note-${kind}`} onClick={onClick}>
      <i aria-hidden="true">{icon}</i><span>{children}</span><b>{action} ›</b>
    </button>
  )
}

/** One choice a month: how hard the team works. Open only at the start of the month. */
function OvertimePicker({ state, dispatch, close }: { state: GameState; dispatch: (action: GameAction) => void; close: () => void }) {
  const pf = state.portfolio!
  const open = pf.week === 1 && state.phase === 'week' && !pf.event
  const normal = { ...pf, overtime: 0 }
  const normalCapacity = capacityOutlook(normal).capacityLeft
  const normalRisk = errorRisk(normal)
  return (
    <div className="overtime-picker">
      <p className="sheet-note">{open ? 'Etkiler normal tempoya göre gösteriliyor.' : 'Bu ayın temposu belirlendi. Yeni tempo ay başında seçilir.'}</p>
      <div className="overtime-options" role="group" aria-label="Mesai seçenekleri">
        {OVERTIME_PLANS.map((plan, level) => {
          const view = { ...pf, overtime: level }
          const capacity = capacityOutlook(view).capacityLeft
          const risk = errorRisk(view)
          const extraCapacity = capacity - normalCapacity
          const extraRisk = risk - normalRisk
          const selected = pf.overtime === level
          return (
            <button key={plan.label} type="button" className={`overtime-option${selected ? ' is-selected' : ''}`} disabled={!open} aria-pressed={selected} onClick={() => dispatch({ type: 'SET_OVERTIME', level })}>
              <span className="overtime-option-head">
                <strong>{plan.label}</strong>
                {selected && <span className="overtime-selected" aria-hidden="true"><CheckIcon />Seçili</span>}
              </span>
              <span className="overtime-metrics">
                <span>
                  <span className="overtime-metric-label"><FinanceIcon />Kalan kapasite</span>
                  <b>{capacity} puan</b>
                  {extraCapacity !== 0 && <small className={`impact-tone-${extraCapacity > 0 ? 'gain' : 'loss'}`}>{extraCapacity > 0 ? '+' : '−'}{Math.abs(extraCapacity)} puan</small>}
                </span>
                <span>
                  <span className="overtime-metric-label"><ShieldIcon />Hata riski</span>
                  <b>%{risk}</b>
                  {extraRisk !== 0 && <small className={`impact-tone-${extraRisk > 0 ? 'caution' : 'gain'}`}>{extraRisk > 0 ? '+' : '−'}{Math.abs(extraRisk)} puan</small>}
                </span>
                <span>
                  <span className="overtime-metric-label" title="Ay sonunda uygulanır"><HeartIcon />Moral kesintisi</span>
                  <b className={plan.morale > 0 ? 'impact-tone-loss' : undefined}>{plan.morale > 0 ? `−${plan.morale} puan` : 'Kesinti yok'}</b>
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <button type="button" className="primary-button" onClick={close}>Tamam</button>
    </div>
  )
}

function PersonDetails({ state, personId }: { state: GameState; personId: string }) {
  const pf = state.portfolio
  if (personId === 'founder') {
    const trainings = pf?.founderTrainings ?? 0
    return <div className="scene-detail"><h3>{state.profile?.founderName ?? 'Kurucu'}</h3><p>Kurucu · kendi bordro ofisinin yöneticisi</p><dl className="scene-facts"><div><dt>Temel kapasite</dt><dd>{pf ? founderCapacity(pf) : FOUNDER_CAPACITY} puan/ay</dd></div><div><dt>Alınan kurs</dt><dd>{trainings}/3</dd></div></dl>{pf && <BoardLine pf={pf} personId="founder" specialty={founderSpecialty(pf)} />}</div>
  }
  if (personId === 'tekin') {
    if (!pf?.tekin) return <p>Tekir Abi henüz ofiste çalışmıyor.</p>
    const tea = TEA_PLANS[pf.tea]
    return <div className="scene-detail"><h3>Tekir Abi</h3><p>Ofis destekçisi · bu ayın çay planını hazırlıyor.</p><dl className="scene-facts"><div><dt>Çay planı</dt><dd>{tea.label}</dd></div><div><dt>Ekip kapasitesi etkisi</dt><dd>{tea.capacity ? `−${tea.capacity} puan/ay` : 'Değişmiyor'}</dd></div><div><dt>Ay sonu moral etkisi</dt><dd>{tea.morale ? `+${tea.morale} puan` : 'Değişmiyor'}</dd></div></dl><p className="screen-note">{TEA_BREAK_WEEK}. hafta ekip molası · +{TEA_BREAK_MORALE} moral, −{TEA_BREAK_CAPACITY} kapasite.</p></div>
  }
  if (personId === 'goksel') {
    return <div className="scene-detail"><h3>Köksal Bey</h3><p>Bordro analisti · dosya karmaşıklığını azaltır.</p><dl className="scene-facts"><div><dt>Ofis kapasitesi katkısı</dt><dd>+{GOKSEL_CAPACITY} puan/ay</dd></div><div><dt>Sabit aylık gider</dt><dd>{tl(GOKSEL_SALARY)}</dd></div></dl><p className="screen-note">Holding dosyalarında denetim kalkanı · hata riski −{GOKSEL_HOLDING_ERROR} puan.</p></div>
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
  const load = nominalLoadPercent(pf) // the same measure the rules use for fatigue (overtime left out)
  const rawCapacity = employeeCapacity(pf, employee)
  const fatigued = employee.archetype === 'tired' && load > FATIGUE_LOAD_PERCENT
  const capacity = fatigued ? rawCapacity - Math.floor((rawCapacity * FATIGUE_LOSS_PERCENT) / 100) : rawCapacity
  const reasons = [
    TRAITS[employee.trait].blurb,
    employee.trainings > 0 ? `${employee.trainings} kurs` : '',
    shared ? `Paylaşımlı masa · temel kapasite −%${100 - HOT_DESK_PERCENT}` : '',
    mentor ? `Mentorluk alan · kapasite +${MENTEE_CAPACITY}` : '',
    isMentor ? `Mentorluk veren · kapasite −${MENTOR_CAPACITY}` : '',
    moraleEffectText(employee.morale),
    fatigued ? `Doluluk %${load} · yorgun çalışan kapasitesi −%${FATIGUE_LOSS_PERCENT}` : '',
  ].filter(Boolean)
  return <div className="scene-detail"><h3>{employee.name}</h3><p>{ARCHETYPES[employee.archetype].label} · {titleOf(employee.level)}</p><dl className="scene-facts"><div><dt>Moral</dt><dd>{employee.morale}/100</dd></div><div><dt>Kapasite katkısı</dt><dd>{capacity} puan/ay · ekip havuzu</dd></div><div><dt>Deneyim</dt><dd>{employee.tenure} ay · {employee.trainings} kurs</dd></div></dl><ul className="scene-modifiers">{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul><BoardLine pf={pf} personId={employee.id} specialty={employeeSpecialty(employee)} /></div>
}


/** One-liners shown when a person in the scene is tapped; a new one each time. */
const QUIPS: Record<string, readonly string[]> = {
  founder: ['"Bu ay da maaşlar zamanında yatacak. Yatacak, değil mi?"', '"Garajdan buraya geldik, daha da gideriz."', '"Bir SGK bildirgesi daha, bir çay daha."'],
  tekin: ['"Çay taze, demlik dolu. Bordro bekler, çay beklemez."', '"Abi bir şeker mi iki şeker mi, söyle de karışmasın."', '"Ben otuz yıldır çay veriyorum, bu ofis gibisini görmedim."', '"Kim ince belli istedi? Hepsi aynı anda istedi."'],
  goksel: ['"Bu puantajı sadeleştirirsek herkes rahat eder."', '"Excel\'de makro gördüm mü içim rahatlar."', '"Gözlüğü takınca kesinti hatası kaçmaz."'],
  intern: ['"Bu bordro neden üç sayfa? Sormam yasak mı?"', '"Fotokopi makinesiyle aramız iyi."', '"Staj defterime ne yazayım sizce?"'],
  low: ['"Biraz yoruldum açıkçası."', '"Bu ay mesai bitmedi bir türlü."', '"Bir çay molası iyi gelirdi."'],
  high: ['"Bugün iyi gidiyor, dosyalar akıyor!"', '"Bu ekiple çalışmak güzel."', '"Ay sonunu iple çekiyorum."'],
  mid: ['"Bordrolar sırada, sorun yok."', '"Bir müşteri yine son gün evrak yolladı."', '"Kahve mi çay mı, bugün ikisi de."'],
}

/** Portrait and a one-liner above the person's numbers. */
function PersonCard({ state, look, personId }: { state: GameState; look: Look; personId: string }) {
  const employee = state.portfolio?.employees.find((item) => item.id === personId)
  const kind = personId === 'founder' || personId === 'tekin' || personId === 'goksel' || personId === 'intern'
    ? personId
    : employee ? (employee.morale < 40 ? 'low' : employee.morale >= 75 ? 'high' : 'mid') : 'mid'
  const [pick] = useState(() => Math.random())
  const lines = QUIPS[kind]
  const quip = lines[Math.floor(pick * lines.length)]
  const portrait = personId === 'tekin' ? <Avatar tekin scale={2} label="Tekir Abi" />
    : personId === 'founder' ? <Avatar look={look} scale={2} label={state.profile?.founderName ?? 'Kurucu'} />
    : personId === 'goksel' ? <Avatar look={GOKSEL_LOOK} scale={2} label="Köksal Bey" />
    : employee ? <Avatar look={lookFor(employee)} scale={2} label={employee.name} /> : null
  return (
    <div className="person-card">
      {portrait}
      <p className="person-quip">{quip}</p>
      {employee && <dl className="scene-facts person-pay"><div><dt>Maaş</dt><dd>{tl(employee.salary)} / ay</dd></div></dl>}
    </div>
  )
}

/** Specialty and the clients this person is assigned to on the work board. */
function BoardLine({ pf, personId, specialty }: { pf: Portfolio; personId: string; specialty: SpecialtyId }) {
  const mine = [...activeAssignments(pf)].filter(([, who]) => who === personId).map(([id]) => catalogEntry(id)?.name ?? id)
  return (
    <p className="screen-note">
      Uzmanlık: {SPECIALTIES[specialty].label}. {mine.length ? `İş dağıtımında: ${mine.join(', ')}. Kalan kapasitesi ortak havuza gider.` : 'Kendisine atanmış müşteri yok; kapasitesi ortak havuzda.'}
    </p>
  )
}
