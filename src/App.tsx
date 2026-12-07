import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { useDialogFocus } from './useDialogFocus'
import { usePreloadNextOffice } from './preloadOffice'
import { preloadAvatar } from './Avatar'
import { forecast } from './forecast'
import { monthName } from './calendar'
import EventModal from './EventModal'
import { sfx } from './sound'
import ConfirmChip from './ConfirmChip'
import { FINALE_MONTH, anniversaryHeadline, finaleDue, finaleSummary } from './finale'
import { RIVAL_FOUNDER, RIVAL_NAME } from './lateGame'
import HomeScreen from './HomeScreen'
import BottomNav, { type TabId } from './BottomNav'
import { ProfileIcon } from './icons'
import TeamScreen from './screens/TeamScreen'
import StarterPick from './StarterPick'
import SetupWizard, { type SetupDraft } from './SetupWizard'
import { DEFAULT_LOOK, GOKSEL_LOOK, employeeLook, lookFor, lookOf, type Look } from './look'
import ClientsScreen from './screens/ClientsScreen'
import FinanceScreen from './screens/FinanceScreen'
import ProfileScreen, { RestoreList, type RestoreOption } from './screens/ProfileScreen'
import InvestScreen from './screens/InvestScreen'
import { countText, tl, tlShort } from './format'
import { OFFICE_NAMES, TEKIN_SALARY, catalogEntry, isBankrupt } from './portfolio'
import {
  createInitialState,
  gameReducer,
  type GameState,
} from './game'
import {
  SAVE_STORAGE_KEY,
  exportGameJson,
  importGameJson,
  loadGame,
  replaceWithFreshGame,
  saveGame,
  type SaveStorage,
} from './save'
import { gameStorage, inMemory } from './storage'
import { setMusicLevel, startMusic } from './music'
import type { DebugBoot } from './debug'
import RenewalSheet from './screens/RenewalSheet'
import { pendingRenewals } from './portfolio/renewal'

type BootState = { state: GameState; restorePoints: GameState[]; issue: string | null; fresh: boolean; recoveryRequired: boolean }

function bootGame(debug: DebugBoot | null): BootState {
  // Debug session (dev server only): the scenario plays in memory, see debug.ts.
  if (debug) return { state: debug.state, restorePoints: [], issue: debug.label, fresh: true, recoveryRequired: false }
  try {
    const loaded = loadGame(gameStorage)
    if (loaded.ok) {
      const notice = loaded.warnings.map((warning) => warning.message).join(' ')
      return { state: loaded.state, restorePoints: loaded.restorePoints, issue: notice || null, fresh: false, recoveryRequired: false }
    }
    if (loaded.error.code === 'NO_SAVE') {
      return { state: createInitialState(), restorePoints: [], issue: null, fresh: true, recoveryRequired: false }
    }
    return { state: createInitialState(), restorePoints: loaded.restorePoints, issue: loaded.error.message, fresh: false, recoveryRequired: true }
  } catch {
    return { state: createInitialState(), restorePoints: [], issue: 'Yerel kayıt alanına erişilemedi. Bu oturumdaki ilerleme kaydedilemeyebilir.', fresh: false, recoveryRequired: true }
  }
}

type AppAction = Parameters<typeof gameReducer>[1] | { type: 'LOAD_STATE'; state: GameState }

// Loading a saved/imported state replaces the whole game state in place, so no page reload is needed.
function appReducer(state: GameState, action: AppAction): GameState {
  return action.type === 'LOAD_STATE' ? action.state : gameReducer(state, action)
}

function CashAmount({ cash }: { cash: number }) {
  // The till shows the real amount at once (a count-up disagreed with other cards while it ran); the change floats below the pill.
  // A floating "+x" / "−x" over the till for each change, keyed so every change replays it.
  const [bump, setBump] = useState<{ id: number; delta: number } | null>(null)
  const lastCash = useRef(cash)
  useEffect(() => {
    const delta = cash - lastCash.current
    lastCash.current = cash
    if (delta === 0) return
    setBump({ id: Date.now(), delta })
    const t = window.setTimeout(() => setBump(null), 1400)
    return () => window.clearTimeout(t)
  }, [cash])
  return (
    <strong aria-hidden="true" className={bump ? (bump.delta > 0 ? 'is-up' : 'is-down') : ''}>
      {tlShort(cash)}
      {bump && <em key={bump.id} className={`cash-float${bump.delta < 0 ? ' is-neg' : ''}`}>{bump.delta > 0 ? '+' : '−'}{tl(Math.abs(bump.delta))}</em>}
    </strong>
  )
}

/** A small gold coin with the lira sign: the till. */
function CoinIcon() {
  return (
    <svg className="coin-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#f2c84b" stroke="#b8861e" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="#d9a521" strokeWidth="1" />
      <text x="12" y="16.2" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#7a5a12" fontFamily="system-ui, sans-serif">₺</text>
    </svg>
  )
}

function progressFor(state: GameState): number {
  if (state.portfolio) return state.phase === 'monthReport' ? 1 : 0.1 + ((state.portfolio.week - 1) / 4) * 0.8
  return 0.05
}

function meaningfulKey(state: GameState): string {
  return JSON.stringify({
    month: state.month,
    phase: state.phase,
    cash: state.cash,
    monthStartingCash: state.monthStartingCash,
    paid: state.invoice.paid,
    documentIssue: state.payroll.documentIssue,
    calculatedNet: state.payroll.calculatedNet,
    approved: state.payroll.approved,
    reports: state.reports,
    profile: state.profile,
    portfolio: state.portfolio,
    payrollNotice: state.payrollNotice,
  })
}

const FEEDBACK_VISIBLE_MS = 3800
const TOAST_ICON = { info: 'i', success: '✓', warning: '!', error: '×' } as const

export default function App({ debug = null }: { debug?: DebugBoot | null }) {
  const [boot] = useState(() => bootGame(debug))
  const [state, dispatch] = useReducer(appReducer, boot.state)
  const [restorePoints, setRestorePoints] = useState(boot.restorePoints)
  const [saveMessage, setSaveMessage] = useState(boot.issue ?? 'Oyun hazır.')
  const [recoveryRequired, setRecoveryRequired] = useState(boot.recoveryRequired)
  const [tab, setTab] = useState<TabId>(debug?.tab ?? 'office')
  const [importMessage, setImportMessage] = useState('')
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const [otherTab, setOtherTab] = useState(false)
  const [bankruptView, setBankruptView] = useState<'choices' | 'restore' | 'fresh'>('choices')
  const [picking, setPicking] = useState(false)
  const [movedIn, setMovedIn] = useState<0 | 2 | 3 | 4 | 5>(0)
  const [toast, setToast] = useState<GameState['feedback']>(null)
  const [playing, setPlaying] = useState(false)
  const [offersFirst, setOffersFirst] = useState(false)
  const [draft, setDraft] = useState<SetupDraft>({ company: '', founder: '', ...DEFAULT_LOOK })
  const lastLevel = useRef<number>(boot.state.portfolio?.level ?? 1)
  const lastSavedKey = useRef<string | null>(null)
  const staleTab = useRef(false) // another tab or window wrote the save: stop writing over it
  const fileInput = useRef<HTMLInputElement>(null)
  const lastFeedback = useRef(boot.state.feedback)
  const payrollNotice = state.payrollNotice

  // Dev server only: GAME in the console and a one-line state summary in #debuglog (see debug.ts).
  useEffect(() => {
    if (!import.meta.env.DEV) return
    let cancelled = false
    void import('./debug').then(({ debugLine, loadScenario }) => {
      if (cancelled) return
      ;(window as unknown as { GAME: unknown }).GAME = {
        state,
        dispatch,
        scenario: (months: number, stop?: Parameters<typeof loadScenario>[1], seed?: number) => dispatch({ type: 'LOAD_STATE', state: loadScenario(months, stop, seed) }),
      }
      const log = document.getElementById('debuglog')
      if (log) log.textContent = debugLine(state)
    })
    return () => { cancelled = true }
  }, [state])

  // The home-screen app and a browser tab share one save. When another one writes it, this copy is out of date:
  // stop saving (that would wipe the newer months) and offer to reload.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SAVE_STORAGE_KEY || inMemory()) return
      staleTab.current = true
      setOtherTab(true)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    // A save that failed to load stays untouched until the player loads a backup or explicitly starts over.
    if (staleTab.current || recoveryRequired) return
    const key = meaningfulKey(state)
    if (lastSavedKey.current === null) {
      lastSavedKey.current = key
      if (boot.fresh) {
        const result = saveGame(gameStorage, state)
        if (result.ok) setRestorePoints(result.restorePoints)
        else setSaveMessage(result.error.message)
      }
      return
    }
    if (lastSavedKey.current === key) return
    lastSavedKey.current = key
    try {
      const result = saveGame(gameStorage, state)
      if (result.ok) {
        setRestorePoints(result.restorePoints)
        setSaveMessage('Kaydedildi')
      } else setSaveMessage(result.error.message)
    } catch {
      setSaveMessage('Kayıt yapılamadı. İlerlemen bu oturumda devam ediyor.')
    }
  }, [state, boot.fresh])

  useEffect(() => { startMusic() }, [])
  useEffect(() => { setMusicLevel(state.portfolio?.level ?? 1) }, [state.portfolio?.level])

  useEffect(() => {
    const level = state.portfolio?.level ?? 1
    if (level > lastLevel.current && (level === 2 || level === 3 || level === 4 || level === 5)) setMovedIn(level)
    lastLevel.current = level
  }, [state.portfolio?.level])

  // Payroll changes own the screen until acknowledged. Their feedback stays out of the toast on acknowledgement, too.
  useEffect(() => {
    if (state.feedback === lastFeedback.current) { setToast(null); return }
    lastFeedback.current = state.feedback
    // The weeks of a month play out on the home screen; their short results are not toasts.
    if (state.feedback?.code === 'WEEK_DONE') { sfx('stamp'); setToast(null); return }
    if (!state.feedback) { setToast(null); return }
    setToast(payrollNotice ? null : state.feedback)
    if (state.feedback.code !== 'MONTH_CLOSED') sfx(state.feedback.kind === 'error' ? 'bad' : state.feedback.kind === 'success' ? 'coin' : 'tap')
    if (payrollNotice) return
    const timer = window.setTimeout(() => setToast(null), FEEDBACK_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [state.feedback, payrollNotice])

  // "Ayı çalış" plays the weeks one after another and stops at an event card or when the month closes.
  useEffect(() => {
    if (!playing || payrollNotice) return
    const code = state.feedback?.code
    // OVERTIME_SET / NEXT_MONTH_STARTED cannot occur while playing (both only happen in week 1 before the first WORK_WEEK).
    // The loop also pauses when the player leaves the office tab; "Devam et" resumes it.
    if (tab !== 'office' || state.phase !== 'week' || !state.portfolio || state.portfolio.event || (code !== 'WEEK_DONE' && code !== 'EVENT_RESOLVED')) { setPlaying(false); return }
    const slow = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const keys = window.setTimeout(() => sfx('keys'), slow ? 380 : 60)
    const timer = window.setTimeout(() => dispatch({ type: 'WORK_WEEK' }), slow ? 1100 : 250)
    return () => { window.clearTimeout(keys); window.clearTimeout(timer) }
  }, [playing, state, tab, payrollNotice])

  // After an event card is answered mid-month, the month plays on by itself.
  const hadEvent = useRef(false)
  useEffect(() => {
    const has = !!state.portfolio?.event
    if (hadEvent.current && !has && state.phase === 'week' && (state.portfolio?.week ?? 1) > 1) setPlaying(true)
    hadEvent.current = has
  }, [state.portfolio?.event, state.phase, state.portfolio?.week])

  // All tab changes go through here so a stale "open the offers page" request never lingers.
  function goTab(next: TabId, offers = false) {
    setOffersFirst(offers)
    setTab(next)
  }

  const onboarding = !state.profile
  const phaseText: Record<GameState['phase'], string> = {
    offer: 'Hazırlık', week: 'Hafta', monthReport: 'Ay raporu',
  }

  function startFreshGame() {
    try {
      const fresh = createInitialState()
      const saved = replaceWithFreshGame(gameStorage, fresh)
      if (!saved.ok) { setSaveMessage(saved.error.message); setImportMessage(saved.error.message); return }
      setRestorePoints(saved.restorePoints)
      setRecoveryRequired(false)
      setImportMessage('')
      setSaveMessage('Yeni oyun başlatıldı.')
      setBankruptView('choices')
      setPicking(false)
      setMovedIn(0)
      setToast(null)
      lastSavedKey.current = meaningfulKey(fresh)
      lastLevel.current = 1
      setDraft({ company: '', founder: '', ...DEFAULT_LOOK })
      setPlaying(false)
      goTab('office')
      dispatch({ type: 'LOAD_STATE', state: fresh })
    } catch {
      const message = 'Eski kayıt korunuyor. Yerel kayıt alanı değiştirilemedi.'
      setSaveMessage(message)
      setImportMessage(message)
    }
  }

  function downloadBackup() {
    const result = exportGameJson(state, restorePoints)
    if (!result.ok) { setSaveMessage(result.error.message); return }
    const url = URL.createObjectURL(new Blob([result.json], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `payroll-tycoon-ay-${state.month}.json`
    link.click()
    // iOS starts the download after the click returns: revoking at once can cancel it.
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setSaveMessage('Yedek indirildi.')
  }

  async function readBackup(file: File | undefined) {
    if (!file) return
    if (file.size > MAX_BACKUP_BYTES) { setImportMessage('Bu dosya bir oyun yedeği olamayacak kadar büyük; mevcut kayıt korundu.'); return }
    try {
      const result = importGameJson(await file.text())
      if (!result.ok) { setImportMessage(result.error.message); return }
      // Build the imported save entirely in memory. The existing bytes remain
      // untouched until all states validate and the final payload is ready.
      let stagedRaw: string | null = null
      const stagedStorage: SaveStorage = {
        getItem: () => stagedRaw,
        setItem: (_key, value) => { stagedRaw = value },
      }
      const statesToSave = [...result.restorePoints].reverse().concat(result.state)
      let savedRestorePoints: GameState[] = []
      for (const importedState of statesToSave) {
        const saved = saveGame(stagedStorage, importedState)
        if (!saved.ok) {
          setImportMessage(saved.error.message)
          return
        }
        savedRestorePoints = saved.restorePoints
      }
      if (stagedRaw === null) {
        setImportMessage('Yedek kaydı hazırlanamadı; mevcut kayıt korunuyor.')
        return
      }
      // Nothing is replaced until the player confirms (see applyImport).
      setPendingImport({ raw: stagedRaw, state: result.state, restorePoints: savedRestorePoints, warnings: result.warnings.map((warning) => warning.message) })
    } catch {
      setImportMessage('Yedek yüklenemedi. Mevcut kayıt korundu; dosyayı ve depolama alanını kontrol et.')
    }
  }

  function applyImport(pending: PendingImport) {
    setPendingImport(null)
    try {
      const { raw: stagedRaw, restorePoints: savedRestorePoints } = pending
      const result = { state: pending.state, warnings: pending.warnings.map((message) => ({ message })) }
      // localStorage replaces one key atomically; a failed set leaves the old
      // value in place.
      gameStorage.setItem(SAVE_STORAGE_KEY, stagedRaw)
      setRestorePoints(savedRestorePoints)
      setImportMessage(result.warnings.map((warning) => warning.message).join(' ') || 'Yedek doğrulandı ve yüklendi.')
      setSaveMessage('Yedek yüklendi ve kaydedildi.')
      setRecoveryRequired(false)
      lastSavedKey.current = meaningfulKey(result.state)
      lastLevel.current = result.state.portfolio?.level ?? 1
      setPlaying(false)
      setBankruptView('choices')
      goTab('office')
      dispatch({ type: 'LOAD_STATE', state: result.state })
    } catch {
      setImportMessage('Yedek yüklenemedi. Mevcut kayıt korundu; dosyayı ve depolama alanını kontrol et.')
    }
  }

  function restore(stateToRestore: GameState) {
    const result = saveGame(gameStorage, stateToRestore)
    if (!result.ok) { setSaveMessage(result.error.message); return }
    setRestorePoints(result.restorePoints)
    setSaveMessage(`${stateToRestore.month}. ayın başına dönüldü.`)
    setBankruptView('choices')
    setRecoveryRequired(false)
    lastSavedKey.current = meaningfulKey(stateToRestore)
    lastLevel.current = stateToRestore.portfolio?.level ?? 1
    setPlaying(false)
    goTab('office')
    dispatch({ type: 'LOAD_STATE', state: stateToRestore })
  }

  const look: Look = state.profile ? lookOf(state.profile) : draft
  const primary: { label: string; disabled?: boolean; run: () => void } | null =
    onboarding ? null :
    state.portfolio ? (state.phase === 'week'
      ? { label: playing ? 'Hesaplanıyor…' : state.portfolio.week === 1 ? 'Bordroları hesapla' : 'Devam et', disabled: playing, run: () => { sfx('keys'); setPlaying(true); dispatch({ type: 'WORK_WEEK' }) } }
      : { label: 'Sonraki aya geç', run: () => dispatch({ type: 'NEXT_MONTH' }) }) :
    state.phase === 'offer' ? { label: 'İlk müşteriyi seç', run: () => setPicking(true) } : null
  const pf = state.portfolio
  usePreloadNextOffice(pf?.level)
  const profile = state.profile
  const employees = pf?.employees
  const developers = pf?.dev.team
  const manager = pf?.branch?.manager
  const hasTekir = (pf?.level ?? 1) >= 2
  const hasGoksel = pf?.goksel
  useEffect(() => {
    if (profile) preloadAvatar(lookOf(profile))
    for (const person of employees ?? []) preloadAvatar(lookFor(person))
    for (const person of developers ?? []) preloadAvatar(employeeLook(person.name))
    if (manager) preloadAvatar(employeeLook(manager.name))
    if (hasTekir) preloadAvatar(undefined, true)
    if (hasGoksel) preloadAvatar(GOKSEL_LOOK)
  }, [profile, employees, developers, manager, hasTekir, hasGoksel])
  // The month's expected net (same estimate as the finance screen); booked when the month closes.
  const pending = pf && state.phase === 'week' ? forecast(state).net : 0
  const offerBadge = pf && pf.week === 1 && state.phase === 'week' ? pf.offerIds.length : 0
  const renewals = pf && state.phase === 'week' ? pendingRenewals(pf, state.month) : []
  const renewalReady = renewals.length > 0 && !!pf && !onboarding && !isBankrupt(pf) && !payrollNotice && !pf.event
    && movedIn === 0 && !picking && !pendingImport && !otherTab && !recoveryRequired
  const toastTarget: TabId | null = toast?.code === 'NEXT_MONTH_STARTED' && offerBadge > 0 ? 'clients' : toast?.code === 'MONTH_CLOSED' ? 'finance' : toast?.code === 'EMPLOYEE_HIRED' ? 'team' : toast?.code === 'OFFER_ACCEPTED' ? 'clients' : null
  const toastNode = toast && !onboarding ? (
    <button key={toast.message} type="button" className={`toast toast-${toast.kind}`} onClick={() => { if (toastTarget) goTab(toastTarget); setToast(null) }} aria-label={`${toast.message} ${toastTarget ? '(bildirime git)' : '(kapat)'}`}>
      <i className="toast-icon" aria-hidden="true">{TOAST_ICON[toast.kind]}</i>
      <span>{toast.message}</span>{toastTarget && <b className="toast-go" aria-hidden="true">Git ›</b>}
      <em className="toast-timer" aria-hidden="true" style={{ animationDuration: `${FEEDBACK_VISIBLE_MS}ms` }} />
    </button>
  ) : null
  const topLabel = onboarding ? 'Kurulum' : pf ? `${OFFICE_NAMES[pf.level]} · ${state.month}. ay` : `${state.month}. ay · ${phaseText[state.phase]}`
  const restoreOptions: RestoreOption[] = restorePoints
    .map((point, index) => ({ index, month: point.month, cash: point.cash, level: point.portfolio?.level ?? 1 }))
    .sort((a, b) => b.month - a.month)
  const navigation = <BottomNav tab={tab} onChange={(next) => goTab(next)} badges={{ clients: offerBadge }} />

  return (
    <div className="game-frame">
      {import.meta.env.DEV && <pre id="debuglog" hidden />}
      {debug && <div className="debug-badge" role="note">{debug.label}</div>}
      <header className={`topbar${state.cash < 0 ? ' is-negative' : ''}`}>
        <h1 className="visually-hidden">Payroll Tycoon</h1>
        <div className="top-title"><strong>{state.profile?.companyName ?? 'Payroll Tycoon'}</strong><small>{topLabel}</small></div>
        <button type="button" className="cash-pill" onClick={() => { if (!onboarding) goTab('finance') }} aria-label={`Kasa ${tl(state.cash)}${pending !== 0 ? `, bu ay tahmini ${pending > 0 ? 'artı' : 'eksi'} ${tl(Math.abs(pending))}` : ''}. İşletme finansı`}>
          <CoinIcon />
          <span><CashAmount cash={state.cash} />{pending !== 0 && <small className={`pending${pending < 0 ? ' is-loss' : ''}`}>bu ay {pending > 0 ? '+' : '−'}{tlShort(Math.abs(pending))}</small>}</span>
        </button>
        {!onboarding && <button type="button" className="top-profile" aria-label="Profil" aria-pressed={tab === 'profile'} onClick={() => goTab(tab === 'profile' ? 'office' : 'profile')}><ProfileIcon /></button>}
      </header>

      {/* On the office screen the message sits at the foot of the office picture (see HomeScreen), never over the cards. */}
      {tab !== 'office' && <div className="toast-live" role="status" aria-live="polite">{toastNode}</div>}

      <input ref={fileInput} hidden type="file" accept="application/json,.json" onChange={(event) => { void readBackup(event.target.files?.[0]); event.currentTarget.value = '' }} />

      {onboarding && (
        <SetupWizard
          draft={draft}
          onChange={setDraft}
          onFinish={(final = draft) => dispatch({ type: 'SET_PROFILE', companyName: final.company, founderName: final.founder, archetype: final.archetype, ...lookOf(final) })}
        />
      )}

      {!onboarding && tab === 'clients' && <ClientsScreen key={offersFirst ? 'offers' : 'main'} state={state} dispatch={dispatch} openOffers={offersFirst} onPickStarter={() => setPicking(true)} />}
      {!onboarding && tab === 'team' && <TeamScreen state={state} dispatch={dispatch} />}
      {!onboarding && tab === 'finance' && <FinanceScreen state={state} dispatch={dispatch} />}
      {!onboarding && tab === 'invest' && <InvestScreen state={state} dispatch={dispatch} />}
      {!onboarding && tab === 'profile' && (
        <ProfileScreen
          state={state}
          saveMessage={saveMessage}
          importMessage={importMessage}
          restoreOptions={restoreOptions}
          onDownload={downloadBackup}
          onUpload={() => fileInput.current?.click()}
          onRestore={(index) => { const selected = restorePoints[index]; if (selected) restore(selected) }}
          onRename={(companyName, founderName) => { if (state.profile) dispatch({ type: 'SET_PROFILE', ...state.profile, companyName, founderName }) }}
          onLookChange={(appearance) => { if (state.profile) dispatch({ type: 'SET_PROFILE', ...state.profile, ...appearance }) }}
          onFresh={startFreshGame}
        />
      )}

      {!onboarding && (
        <HomeScreen active={tab === 'office'} state={state} dispatch={dispatch} look={look} primary={primary} go={(next) => goTab(next)} onOffers={() => goTab('clients', true)} progress={progressFor(state)} playing={playing} blocked={picking || movedIn !== 0 || !!pf?.event || !!payrollNotice || renewalReady} notice={tab === 'office' ? toastNode : null} navigation={navigation} />
      )}

      {!onboarding && !pf && state.phase === 'offer' && picking && <StarterPick state={state} dispatch={dispatch} onClose={() => setPicking(false)} />}

      {!onboarding && pf?.event && !payrollNotice && <EventModal state={state} dispatch={dispatch} />}

      {!onboarding && payrollNotice && (
        <Dialog className="sheet event-sheet payroll-notice" role="dialog" label="Müşteri bordroları değişti" backdropClass="sheet-backdrop event-backdrop">
          <div className="event-head"><span className="eyebrow">{state.month}. AY · {monthName(state.month)}</span><h2>Müşteri bordroları değişti</h2></div>
          <div className="sheet-body">
            {state.feedback?.code === 'EVENT_RESOLVED' && <p className="event-body">{state.feedback.message}</p>}
            <ul className="payroll-notice-list">
              {payrollNotice.map(({ id, from, to }) => (
                <li key={id}><strong>{catalogEntry(id)?.name ?? id}</strong><span>{countText(from)} → <b>{countText(to)} bordro</b></span><span className={`tag${to > from ? ' tag-ok' : ''}`} aria-label={`${countText(Math.abs(to - from))} bordro ${to > from ? 'artış' : 'azalış'}`}>{to > from ? '+' : '−'}{countText(Math.abs(to - from))}</span></li>
              ))}
            </ul>
            <button type="button" data-autofocus className="primary-button" onClick={() => dispatch({ type: 'ACK_PAYROLL_NOTICE' })}>Anladım</button>
          </div>
        </Dialog>
      )}

      {!onboarding && pf && isBankrupt(pf) && (
        <Dialog className="sheet event-sheet" role="alertdialog" label="İflas" backdropClass="sheet-backdrop event-backdrop">
            <div className="event-head"><span className="eyebrow">OYUN BİTTİ</span><h2>Şirket iflas etti</h2></div>
            <div className="sheet-body">
              <p className="event-body">Üç ay üst üste eksi bakiyeyle kapattın; bankalar kredi vermedi, çalışanlar maaşlarını alamadı. {state.profile?.companyName ?? 'Şirket'} {state.month - 1} ay ayakta kaldı, ulaştığın ofis: {OFFICE_NAMES[pf.level]}.</p>
              {bankruptView === 'restore' ? (
                <>
                  <RestoreList state={state} options={restoreOptions} onRestore={(index) => { const selected = restorePoints[index]; if (selected) restore(selected) }} />
                  <button type="button" className="secondary-button" onClick={() => setBankruptView('choices')}>Geri</button>
                </>
              ) : bankruptView === 'fresh' ? (
                <div className="confirm-box" role="group" aria-label="Yeni oyun onayı">
                  <p>Bu şirket ve kayıtlı {restoreOptions.length} ay başı silinir. Önceki bir aya dönmek ya da önce yedek indirmek istemediğine emin misin?</p>
                  <button type="button" className="danger-button" onClick={startFreshGame}>Evet, sil ve baştan başla</button>
                  <button type="button" className="secondary-button" onClick={() => setBankruptView('choices')}>Vazgeç</button>
                </div>
              ) : (
                <div className="event-choices">
                  {restoreOptions.length > 0 && <button type="button" className="event-choice" onClick={() => setBankruptView('restore')}><strong>Önceki bir aya dön</strong><ul><li>Kayıtlı {restoreOptions.length} ay başından birinden yeniden dene</li></ul></button>}
                  <button type="button" className="event-choice" onClick={() => fileInput.current?.click()}><strong>Yedeği yükle</strong><ul><li>Daha önce indirdiğin bir kayıtla devam et</li></ul></button>
                  <button type="button" className="event-choice" onClick={() => setBankruptView('fresh')}><strong>Yeni oyun başlat</strong><ul><li>Sıfırdan, yeni bir garaj ofisle</li></ul></button>
                </div>
              )}
            </div>
        </Dialog>
      )}

      {!onboarding && pf && !isBankrupt(pf) && finaleDue(state) && (() => {
        const sum = finaleSummary(state, tl)!
        return (
          <Dialog className="sheet event-sheet finale-sheet" role="dialog" label="On yıl doldu" backdropClass="sheet-backdrop event-backdrop">
            <div className="event-head"><span className="eyebrow">BORDRO GAZETESİ · {FINALE_MONTH / 12}. YIL</span><h2>{sum.title.title}</h2></div>
            <div className="sheet-body">
              <h3>{anniversaryHeadline(state.month)}</h3>
              <p className="event-body">{state.profile?.companyName ?? 'Şirket'} garajda başladı, on yılı geride bıraktı. {sum.title.blurb}</p>
              <p className="finale-score"><span>Puan</span><strong>{sum.score}</strong></p>
              <dl className="scene-facts">{sum.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
              <div className="event-choices">
                <button type="button" className="event-choice" onClick={() => dispatch({ type: 'NEXT_MONTH' })}><strong>Sonsuz Mod’a geç</strong><ul><li>Şirketin seninle kalır, oyun sürer</li></ul></button>
              </div>
              <p className="finale-fresh">Yeni bir garajla, yeni bir on yıl? <ConfirmChip label="Yeni oyun başlat" confirmLabel="Evet, sil" onConfirm={startFreshGame} /></p>
            </div>
          </Dialog>
        )
      })()}

      {recoveryRequired && (
        <div className="recovery-callout" role="alert">
          <strong>Kayıt yüklenemedi</strong>
          <p>Eski veriler korunuyor. Yedeğini yükleyebilir veya açıkça yeni oyun başlatabilirsin.</p>
          {importMessage && <p className="import-error" role="status">{importMessage}</p>}
          <button className="secondary-button" onClick={() => fileInput.current?.click()}>Yedeği yükle</button>
          <button className="danger-button" onClick={startFreshGame}>Eski kaydı sil ve yeni oyun başlat</button>
        </div>
      )}

      {pendingImport && (
        <Dialog className="sheet event-sheet" role="alertdialog" label="Yedeği yükle" backdropClass="sheet-backdrop event-backdrop" onClose={() => setPendingImport(null)}>
          <div className="event-head"><span className="eyebrow">YEDEK</span><h2>Bu yedek yüklensin mi?</h2></div>
          <div className="sheet-body">
            <p className="event-body">
              Yedekteki oyun: {pendingImport.state.profile?.companyName ?? 'kurulum'}, {pendingImport.state.month}. ay.
              {state.profile ? ` Şu anki oyunun (${state.profile.companyName}, ${state.month}. ay) ve bu cihazdaki ay başı kayıtları yedektekilerle değişir; bu geri alınamaz.` : ''}
            </p>
            <div className="event-choices">
              <button type="button" className="event-choice" data-autofocus onClick={() => applyImport(pendingImport)}><strong>Yedeği yükle</strong></button>
              <button type="button" className="event-choice" onClick={() => setPendingImport(null)}><strong>Vazgeç</strong><ul><li>Şu anki oyun olduğu gibi kalır</li></ul></button>
            </div>
          </div>
        </Dialog>
      )}

      {otherTab && (
        <Dialog className="sheet event-sheet" role="alertdialog" label="Oyun başka pencerede ilerledi" backdropClass="sheet-backdrop event-backdrop">
          <div className="event-head"><span className="eyebrow">KAYIT</span><h2>Oyun başka bir pencerede ilerledi</h2></div>
          <div className="sheet-body">
            <p className="event-body">Bu oyun başka bir sekmede ya da ana ekran uygulamasında oynandı. Daha yeni ayların üzerine yazmamak için bu pencere artık kaydetmiyor.</p>
            <div className="event-choices">
              <button type="button" className="event-choice" data-autofocus onClick={() => window.location.reload()}><strong>Güncel kaydı aç</strong></button>
            </div>
          </div>
        </Dialog>
      )}

      {movedIn !== 0 && (
        <Dialog className="sheet" role="dialog" label="Yeni ofis" backdropClass="sheet-backdrop" onClose={() => setMovedIn(0)}>
            <div className="sheet-head"><h2>{OFFICE_NAMES[movedIn]}</h2></div>
            <div className="sheet-body">
              <section className="sheet-section">
                {movedIn === 2
                  ? <p><strong>Tekir Abi</strong> kapıda, elinde çay tepsisi: “Hoş geldiniz! Ekip sekmesinden ilk elemanınızı işe alabilirsiniz. Beni de oradan işe alırsanız çaylar benden.” (aylık {tl(TEKIN_SALARY)})</p>
                  : movedIn === 3
                  ? (pf?.tekin
                    ? <p><strong>Tekir Abi</strong> camdan şehre bakıyor: “Garajdan buraya geldik, valla bravo. Artık daha geniş bir yerimiz var, çaylar yine benden. Büyük müşteriler artık kapını çalacak.”</p>
                    : <p>Cam duvarlı yeni ofiste daha geniş bir yer var. Büyük müşteriler artık kapını çalacak. Çay için Tekir Abi'yi Ekip sekmesinden aylık {tl(TEKIN_SALARY)} maaşla işe alabilirsin.</p>)
                  : movedIn === 5
                  ? <p>Genel Merkez’de Ekip sekmesinden departman yöneticileri atayabilirsin. Yazılım ofisine sahnenin yanındaki oklarla geçebilirsin.</p>
                  : (pf?.tekin
                    ? <p><strong>Tekir Abi</strong> sesini alçaltıyor: “Yönetim katı bu. Şu gözlüklü beyefendi Köksal Bey, dosyaları sadeleştirmekte üstüne yok; maaşı da ona göre. Çaylar yine benden.”</p>
                    : <p>Yönetim katına hoş geldin. Şu gözlüklü beyefendi Köksal Bey: dosyaları sadeleştirmekte üstüne yok, maaşı da ona göre. Çay için Tekir Abi'yi Ekip sekmesinden aylık {tl(TEKIN_SALARY)} maaşla işe alabilirsin.</p>)}
                {movedIn === 4 && <p><strong>{RIVAL_FOUNDER} · {RIVAL_NAME}</strong><br />“Yıllar önce aynı masada bordro kapatırdık. Şimdi aynı müşterilerle görüşeceğiz demek.”</p>}
                {movedIn === 5 && <p><strong>{RIVAL_FOUNDER}</strong><br />“Genel Merkez’in hayırlı olsun. CHRO Summit’te karşılaşırız. Bu kez masada ikimizin de adı olacak.”</p>}
                <button type="button" onClick={() => { setMovedIn(0); goTab('office') }}>Tamam</button>
              </section>
            </div>
        </Dialog>
      )}

      {renewalReady && pf && renewals[0] && (
        <RenewalSheet
          key={renewals[0].id}
          pf={pf}
          client={renewals[0]}
          remaining={renewals.length}
          onChoose={(choice) => dispatch({ type: 'RENEW_CONTRACT', clientId: renewals[0].id, choice })}
        />
      )}
    </div>
  )
}

/** Backdrop + dialog box with focus moved in on open and restored on close; Escape closes it only when `onClose` is given. */
function Dialog({ className, role, label, backdropClass, onClose, children }: { className: string; role: 'dialog' | 'alertdialog'; label: string; backdropClass: string; onClose?: () => void; children: ReactNode }) {
  const ref = useDialogFocus<HTMLDivElement>(onClose)
  return (
    <div className={backdropClass} onClick={onClose}>
      <div ref={ref} tabIndex={-1} className={className} role={role} aria-modal="true" aria-label={label} onClick={(event) => event.stopPropagation()}>
        {children}
      </div>
    </div>
  )
}

type PendingImport = { raw: string; state: GameState; restorePoints: GameState[]; warnings: string[] }
/** A full save with 12 restore points is about 300 KB; anything far larger is not a backup of this game. */
const MAX_BACKUP_BYTES = 5_000_000
