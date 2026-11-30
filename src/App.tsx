import { useEffect, useReducer, useRef, useState } from 'react'
import OfficeScene from './OfficeScene'
import EventModal from './EventModal'
import PortfolioPanel from './PortfolioPanel'
import TutorialPanel from './TutorialPanel'
import BottomNav, { type TabId } from './BottomNav'
import { ProfileIcon } from './icons'
import TeamScreen from './screens/TeamScreen'
import StarterPick from './StarterPick'
import ClientsScreen from './screens/ClientsScreen'
import FinanceScreen from './screens/FinanceScreen'
import ProfileScreen from './screens/ProfileScreen'
import InvestScreen from './screens/InvestScreen'
import { tl } from './format'
import { OFFICE_NAMES } from './portfolio'
import { monthName } from './calendar'
import {
  COMPANY_NAME_MAX,
  FOUNDER_NAME_MAX,
  PHASES,
  createInitialState,
  gameReducer,
  type FounderSkin,
  type FounderStyle,
  type GameState,
} from './game'
import {
  SAVE_STORAGE_KEY,
  exportGameJson,
  importGameJson,
  loadGame,
  saveGame,
  type SaveStorage,
} from './save'

type BootState = { state: GameState; restorePoints: GameState[]; issue: string | null; fresh: boolean; recoveryRequired: boolean }

function bootGame(): BootState {
  try {
    const loaded = loadGame(window.localStorage)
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

function progressFor(state: GameState): number {
  if (state.portfolio) return state.phase === 'monthReport' ? 1 : 0.1 + ((state.portfolio.week - 1) / 4) * 0.8
  if (state.phase === 'offer') return 0.08
  if (state.phase === 'documents') return 0.22
  if (state.phase === 'calculation') return 0.42
  if (state.phase === 'approval') return 0.62
  if (state.phase === 'collection') return state.invoice.paid ? 0.88 : 0.76
  return 1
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
  })
}

const FEEDBACK_VISIBLE_MS = 7000

export default function App() {
  const [boot] = useState(bootGame)
  const [state, dispatch] = useReducer(appReducer, boot.state)
  const [restorePoints, setRestorePoints] = useState(boot.restorePoints)
  const [saveMessage, setSaveMessage] = useState(boot.issue ?? 'Oyun hazır.')
  const [recoveryRequired, setRecoveryRequired] = useState(boot.recoveryRequired)
  const [tab, setTab] = useState<TabId>('office')
  const [importMessage, setImportMessage] = useState('')
  const [picking, setPicking] = useState(false)
  const [movedIn, setMovedIn] = useState<0 | 2 | 3>(0)
  const [toast, setToast] = useState<GameState['feedback']>(null)
  const [draft, setDraft] = useState<{ company: string; founder: string; style: FounderStyle; skin: FounderSkin }>({ company: '', founder: '', style: 'f', skin: 1 })
  const lastLevel = useRef<number>(boot.state.portfolio?.level ?? 1)
  const lastSavedKey = useRef<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const initialFeedback = useRef(boot.state.feedback)

  useEffect(() => {
    const key = meaningfulKey(state)
    if (lastSavedKey.current === null) {
      lastSavedKey.current = key
      if (boot.fresh) {
        const result = saveGame(window.localStorage, state)
        if (result.ok) setRestorePoints(result.restorePoints)
        else setSaveMessage(result.error.message)
      }
      return
    }
    if (lastSavedKey.current === key) return
    lastSavedKey.current = key
    try {
      const result = saveGame(window.localStorage, state)
      if (result.ok) {
        setRestorePoints(result.restorePoints)
        setSaveMessage('Kaydedildi')
      } else setSaveMessage(result.error.message)
    } catch {
      setSaveMessage('Kayıt yapılamadı. İlerlemen bu oturumda devam ediyor.')
    }
  }, [state, boot.fresh])

  useEffect(() => {
    const level = state.portfolio?.level ?? 1
    if (level > lastLevel.current && (level === 2 || level === 3)) setMovedIn(level)
    lastLevel.current = level
  }, [state.portfolio?.level])

  // Feedback shows as a short toast under the top bar and fades by itself.
  useEffect(() => {
    if (state.feedback === initialFeedback.current) return
    setToast(state.feedback)
    if (!state.feedback) return
    const timer = window.setTimeout(() => setToast(null), FEEDBACK_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [state.feedback])

  const onboarding = !state.profile
  const phaseText: Record<GameState['phase'], string> = {
    offer: 'Sözleşme', documents: 'Evrak kontrolü', calculation: 'Hesap fişi',
    approval: 'Son kontrol', collection: 'Tahsilat', report: 'Ay raporu',
    week: 'Hafta', monthReport: 'Ay raporu',
  }

  function startFreshGame() {
    try {
      window.localStorage.removeItem(SAVE_STORAGE_KEY)
      const fresh = createInitialState()
      const saved = saveGame(window.localStorage, fresh)
      if (!saved.ok) { setSaveMessage(saved.error.message); return }
      setRestorePoints(saved.restorePoints)
      setRecoveryRequired(false)
      setImportMessage('')
      setSaveMessage('Yeni oyun başlatıldı.')
      lastSavedKey.current = meaningfulKey(fresh)
      lastLevel.current = 1
      setDraft({ company: '', founder: '', style: 'f', skin: 1 })
      setTab('office')
      dispatch({ type: 'LOAD_STATE', state: fresh })
    } catch {
      setSaveMessage('Eski kayıt korunuyor. Yerel kayıt alanı değiştirilemedi.')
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
    URL.revokeObjectURL(url)
    setSaveMessage('Yedek indirildi.')
  }

  async function readBackup(file: File | undefined) {
    if (!file) return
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
      // localStorage replaces one key atomically; a failed set leaves the old
      // value in place.
      window.localStorage.setItem(SAVE_STORAGE_KEY, stagedRaw)
      setRestorePoints(savedRestorePoints)
      setImportMessage(result.warnings.map((warning) => warning.message).join(' ') || 'Yedek doğrulandı ve yüklendi.')
      setSaveMessage('Yedek yüklendi ve kaydedildi.')
      setRecoveryRequired(false)
      lastSavedKey.current = meaningfulKey(result.state)
      lastLevel.current = result.state.portfolio?.level ?? 1
      setTab('office')
      dispatch({ type: 'LOAD_STATE', state: result.state })
    } catch {
      setImportMessage('Yedek yüklenemedi. Mevcut kayıt korundu; dosyayı ve depolama alanını kontrol et.')
    }
  }

  function restore(stateToRestore: GameState) {
    const result = saveGame(window.localStorage, stateToRestore)
    if (!result.ok) { setSaveMessage(result.error.message); return }
    setRestorePoints(result.restorePoints)
    setSaveMessage('Kurtarma noktası yüklendi.')
    setRecoveryRequired(false)
    lastSavedKey.current = meaningfulKey(stateToRestore)
    lastLevel.current = stateToRestore.portfolio?.level ?? 1
    setTab('office')
    dispatch({ type: 'LOAD_STATE', state: stateToRestore })
  }

  const look = state.profile ?? draft
  const primary: { label: string; run: () => void } | null =
    onboarding ? { label: 'Ofisi aç', run: () => dispatch({ type: 'SET_PROFILE', companyName: draft.company, founderName: draft.founder, style: draft.style, skin: draft.skin }) } :
    state.portfolio ? (state.phase === 'week'
      ? { label: state.portfolio.week < 4 ? 'Haftayı çalış' : 'Ayı bitir', run: () => dispatch({ type: 'WORK_WEEK' }) }
      : { label: 'Sonraki aya geç', run: () => dispatch({ type: 'NEXT_MONTH' }) }) :
    state.phase === 'offer' ? { label: 'İlk müşteriyi seç', run: () => setPicking(true) } :
    state.phase === 'approval' ? { label: 'Bordroyu onayla', run: () => dispatch({ type: 'APPROVE_PAYROLL' }) } :
    state.phase === 'collection' && !state.invoice.paid ? { label: 'Ödemeyi tahsil et', run: () => dispatch({ type: 'COLLECT_PAYMENT' }) } :
    state.phase === 'collection' ? { label: 'Ayı kapat', run: () => dispatch({ type: 'CLOSE_MONTH' }) } :
    state.phase === 'report' ? { label: 'Sonraki aya geç', run: () => dispatch({ type: 'NEXT_MONTH' }) } : null
  const step = (PHASES as readonly string[]).indexOf(state.phase) + 1
  const pf = state.portfolio
  const offerBadge = pf && pf.week === 1 && state.phase === 'week' ? pf.offerIds.length : 0
  const toastTarget: TabId | null = toast?.code === 'NEXT_MONTH_STARTED' && offerBadge > 0 ? 'clients' : toast?.code === 'MONTH_CLOSED' ? 'finance' : toast?.code === 'EMPLOYEE_HIRED' ? 'team' : toast?.code === 'OFFER_ACCEPTED' ? 'clients' : null
  const progress = onboarding ? 0 : progressFor(state)
  const topLabel = onboarding ? 'Kurulum' : pf ? `${monthName(state.month)} · ${state.phase === 'week' ? `Hafta ${pf.week}/4` : 'Rapor'}` : `${state.month}. ay · ${phaseText[state.phase]}`
  const eyebrow = onboarding ? 'YENİ OYUN · ŞİRKETİNİ KUR' : pf ? `${state.month}. AY · ${monthName(state.month).toLocaleUpperCase('tr-TR')} · ${state.phase === 'week' ? `HAFTA ${pf.week}/4` : 'RAPOR'}` : `ADIM ${step}/${PHASES.length} · ${phaseText[state.phase].toUpperCase()}`
  const restoreOptions = restorePoints.map((point, index) => ({
    value: index,
    label: `${point.month}. ay · ${point.portfolio ? (point.phase === 'week' ? `Hafta ${point.portfolio.week}` : 'Ay raporu') : phaseText[point.phase]}${point.phase === 'collection' ? (point.invoice.paid ? ' · ödendi' : ' · ödeme bekliyor') : ''}`,
  }))

  return (
    <div className="game-frame">
      <header className="topbar">
        <h1 className="visually-hidden">Payroll Tycoon</h1>
        <div className="stat"><small>KASA</small><strong>{tl(state.cash)}</strong></div>
        <div className="stat progress-box">
          <small>{topLabel}</small>
          <div className="progress-track" role="progressbar" aria-label="Ay ilerlemesi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ width: `${progress * 100}%` }} /></div>
        </div>
        {!onboarding && <button type="button" className="top-profile" aria-label="Profil" aria-pressed={tab === 'profile'} onClick={() => setTab(tab === 'profile' ? 'office' : 'profile')}><ProfileIcon /></button>}
      </header>

      {toast && !onboarding && (
        <button type="button" className={`toast toast-${toast.kind}`} role="status" onClick={() => { if (toastTarget) setTab(toastTarget); setToast(null) }} aria-label={toastTarget ? 'Bildirime git' : 'Bildirimi kapat'}>
          <span>{toast.message}</span>{toastTarget && <b className="toast-go">›</b>}
        </button>
      )}

      <input ref={fileInput} hidden type="file" accept="application/json,.json" onChange={(event) => { void readBackup(event.target.files?.[0]); event.currentTarget.value = '' }} />

      {(tab === 'office' || onboarding) && (
        <main className="game-main">
          <section className="scene-column" aria-label="Ofis">
            <OfficeScene progress={progressFor(state)} completed={!onboarding && (state.phase === 'report' || state.phase === 'monthReport')} month={state.month} look={{ style: look.style, skin: look.skin }} level={pf?.level ?? 1} employees={pf?.employees.map((e) => e.name) ?? []} decor={pf?.decor ?? []} tekin={pf?.tekin ?? false} companyName={state.profile?.companyName ?? (draft.company.trim() || undefined)} />
          </section>

          <section className="task-panel" aria-label="Görev paneli">
            <div className="task-content">
              <span className="eyebrow">{eyebrow}</span>
              {onboarding && <>
                <h2>Ofisini kur</h2>
                <p>Şirketine ad ver ve kurucunu seç. Yukarıda ofisin canlı görünür.</p>
                <form className="setup-form" onSubmit={(event) => { event.preventDefault(); primary?.run() }}>
                  <label className="field"><span>Şirket adı</span><input value={draft.company} maxLength={COMPANY_NAME_MAX} autoComplete="off" placeholder="Örn. Aydın Bordro" onChange={(event) => setDraft({ ...draft, company: event.target.value })} /></label>
                  <label className="field"><span>Kurucu adı</span><input value={draft.founder} maxLength={FOUNDER_NAME_MAX} autoComplete="off" placeholder="Adın" onChange={(event) => setDraft({ ...draft, founder: event.target.value })} /></label>
                  <fieldset className="field"><legend>Kurucu</legend>
                    <div className="segmented" role="radiogroup" aria-label="Kurucu">
                      {([['f', 'Kadın'], ['m', 'Erkek']] as const).map(([value, label]) => <button key={value} type="button" role="radio" aria-checked={draft.style === value} onClick={() => setDraft({ ...draft, style: value })}>{label}</button>)}
                    </div>
                  </fieldset>
                  <fieldset className="field"><legend>Ten rengi</legend>
                    <div className="swatches" role="radiogroup" aria-label="Ten rengi">
                      {([[1, '#f0b890', 'Açık'], [2, '#d39a70', 'Orta'], [3, '#9a6847', 'Koyu']] as const).map(([value, color, label]) => <button key={value} type="button" role="radio" aria-checked={draft.skin === value} aria-label={`${label} ten`} onClick={() => setDraft({ ...draft, skin: value })}><span style={{ background: color }} /></button>)}
                    </div>
                  </fieldset>
                </form>
              </>}
              {!onboarding && pf && <PortfolioPanel state={state} dispatch={dispatch} goClients={() => setTab('clients')} goTeam={() => setTab('team')} />}
              {!onboarding && !pf && <TutorialPanel state={state} dispatch={dispatch} />}
            </div>
            {primary && <div className="task-footer"><button className="primary-button" onClick={primary.run}>{primary.label}</button></div>}
          </section>
        </main>
      )}

      {!onboarding && tab === 'clients' && <ClientsScreen state={state} dispatch={dispatch} />}
      {!onboarding && tab === 'team' && <TeamScreen state={state} dispatch={dispatch} />}
      {!onboarding && tab === 'finance' && <FinanceScreen state={state} />}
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
          onFresh={startFreshGame}
        />
      )}

      {!onboarding && <BottomNav tab={tab} onChange={setTab} badges={{ clients: offerBadge }} />}

      {!onboarding && !pf && state.phase === 'offer' && picking && <StarterPick state={state} dispatch={dispatch} onClose={() => setPicking(false)} />}

      {!onboarding && pf?.event && <EventModal state={state} dispatch={dispatch} />}

      {recoveryRequired && (
        <div className="recovery-callout" role="alert">
          <strong>Kayıt yüklenemedi</strong>
          <p>Eski veriler korunuyor. Yedeğini yükleyebilir veya açıkça yeni oyun başlatabilirsin.</p>
          {importMessage && <p className="import-error" role="status">{importMessage}</p>}
          <button className="secondary-button" onClick={() => fileInput.current?.click()}>Yedeği yükle</button>
          <button className="danger-button" onClick={startFreshGame}>Eski kaydı sil ve yeni oyun başlat</button>
        </div>
      )}

      {movedIn !== 0 && (
        <div className="sheet-backdrop" onClick={() => setMovedIn(0)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Yeni ofis" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-head"><h2>{OFFICE_NAMES[movedIn]}</h2></div>
            <div className="sheet-body">
              <section className="sheet-section">
                {movedIn === 2
                  ? <p><strong>Tekin Abi</strong> kapıda, elinde çay tepsisi: “Hoş geldiniz! Masalar hazır, çaylar benden. Müşteriler sekmesinden ekibe bir uzman alabilirsiniz.”</p>
                  : <p><strong>Tekin Abi</strong> camdan şehre bakıyor: “Garajdan buraya geldik, valla bravo. Dört koltuk boş, çaylar yine benden. Büyük müşteriler artık kapını çalacak.”</p>}
                <button type="button" onClick={() => { setMovedIn(0); setTab('office') }}>Tamam</button>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
