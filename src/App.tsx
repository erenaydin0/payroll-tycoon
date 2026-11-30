import { useEffect, useReducer, useRef, useState } from 'react'
import OfficeScene from './OfficeScene'
import PortfolioPanel from './PortfolioPanel'
import { CLIENT_CATALOG } from './portfolio'
import {
  CALCULATION_OPTIONS,
  CLIENT,
  DOCUMENT_ISSUES,
  COMPANY_NAME_MAX,
  FOUNDER_MONTHLY_EXPENSE,
  FOUNDER_NAME_MAX,
  MONTHLY_RENT,
  PAYROLL_WORKSHEET,
  PHASES,
  createInitialState,
  formatMoney,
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

export default function App() {
  const [boot] = useState(bootGame)
  const [state, dispatch] = useReducer(appReducer, boot.state)
  const [restorePoints, setRestorePoints] = useState(boot.restorePoints)
  const [saveMessage, setSaveMessage] = useState(boot.issue ?? 'Oyun hazır.')
  const [recoveryRequired, setRecoveryRequired] = useState(boot.recoveryRequired)
  const [menuOpen, setMenuOpen] = useState(false)
  const [importMessage, setImportMessage] = useState('')
  const [movedIn, setMovedIn] = useState(false)
  const lastLevel = useRef<number>(boot.state.portfolio?.level ?? 1)
  const [draft, setDraft] = useState<{ company: string; founder: string; style: FounderStyle; skin: FounderSkin }>({ company: '', founder: '', style: 'f', skin: 1 })
  const lastSavedKey = useRef<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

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
    if (level === 2 && lastLevel.current === 1) setMovedIn(true)
    lastLevel.current = level
  }, [state.portfolio?.level])

  const action = (value: Parameters<typeof gameReducer>[1]) => dispatch(value)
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
      dispatch({ type: 'LOAD_STATE', state: result.state })
      setMenuOpen(false)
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
    dispatch({ type: 'LOAD_STATE', state: stateToRestore })
    setMenuOpen(false)
  }

  const onboarding = !state.profile
  const look = state.profile ?? draft
  const primary: { label: string; run: () => void } | null =
    onboarding ? { label: 'Ofisi aç', run: () => action({ type: 'SET_PROFILE', companyName: draft.company, founderName: draft.founder, style: draft.style, skin: draft.skin }) } :
    state.portfolio ? (state.phase === 'week'
      ? { label: state.portfolio.week < 4 ? 'Haftayı çalış' : 'Ayı bitir', run: () => action({ type: 'WORK_WEEK' }) }
      : { label: 'Sonraki aya geç', run: () => action({ type: 'NEXT_MONTH' }) }) :
    state.phase === 'offer' ? { label: 'Müşteriyi kabul et', run: () => action({ type: 'ACCEPT_CLIENT' }) } :
    state.phase === 'approval' ? { label: 'Bordroyu onayla', run: () => action({ type: 'APPROVE_PAYROLL' }) } :
    state.phase === 'collection' && !state.invoice.paid ? { label: 'Ödemeyi tahsil et', run: () => action({ type: 'COLLECT_PAYMENT' }) } :
    state.phase === 'collection' ? { label: 'Ayı kapat', run: () => action({ type: 'CLOSE_MONTH' }) } :
    state.phase === 'report' ? { label: 'Sonraki aya geç', run: () => action({ type: 'NEXT_MONTH' }) } : null
  const step = (PHASES as readonly string[]).indexOf(state.phase) + 1

  return (
    <div className="game-frame">
      <header className="topbar">
        <h1 className="visually-hidden">Payroll Tycoon</h1>
        <div className="stat"><small>KASA</small><strong>{shortMoney(state.cash)}</strong></div>
        <div className="stat progress-box">
          <small>{onboarding ? 'Kurulum' : state.portfolio ? `${state.month}. ay · ${state.phase === 'week' ? `Hafta ${state.portfolio.week}/4` : 'Rapor'}` : `${state.month}. ay · ${phaseText[state.phase]}`}</small>
          <div className="progress-track" role="progressbar" aria-label="Ay ilerlemesi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={onboarding ? 0 : Math.round(progressFor(state) * 100)}><span style={{ width: `${onboarding ? 0 : progressFor(state) * 100}%` }} /></div>
        </div>
        <button className="menu-button" aria-label="Menü" aria-haspopup="dialog" onClick={() => setMenuOpen(true)}><span aria-hidden="true">☰</span></button>
      </header>

      <input ref={fileInput} hidden type="file" accept="application/json,.json" onChange={(event) => { void readBackup(event.target.files?.[0]); event.currentTarget.value = '' }} />

      <main className="game-main">
        <section className="scene-column" aria-label="Ofis">
          <OfficeScene progress={progressFor(state)} completed={!onboarding && (state.phase === 'report' || state.phase === 'monthReport')} month={state.month} look={{ style: look.style, skin: look.skin }} level={state.portfolio?.level ?? 1} hasEmployee={state.portfolio?.staff === 1} companyName={state.profile?.companyName ?? (draft.company.trim() || undefined)} />
        </section>

        <section className="task-panel" aria-label="Görev paneli">
          <div className="task-content">
            <span className="eyebrow">{onboarding ? 'YENİ OYUN · ŞİRKETİNİ KUR' : state.portfolio ? `${state.month}. AY · ${state.phase === 'week' ? `HAFTA ${state.portfolio.week}/4` : 'RAPOR'}` : `ADIM ${step}/${PHASES.length} · ${phaseText[state.phase].toUpperCase()}`}</span>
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
            {!onboarding && state.feedback && <p className={`feedback feedback-${state.feedback.kind}`} role="status">{state.feedback.message}</p>}
            {!onboarding && state.portfolio && <PortfolioPanel state={state} dispatch={dispatch} />}
            {!onboarding && state.phase === 'offer' && <>
              <h2>Mavi Fırın ile çalışmaya başla</h2>
              <p>Bu ay bir çalışanın bordrosu hazırlanacak. Teslim sonrası fatura tahsil edilir.</p>
              <div className="contract-card"><div><span>MÜŞTERİ</span><strong>{CLIENT.name}</strong></div><div><span>AYLIK BEDEL</span><strong>{formatMoney(state.invoice.amount)}</strong></div><div><span>TESLİM</span><strong>Ay sonu · 1 bordro</strong></div></div>
            </>}
            {!onboarding && state.phase === 'documents' && <>
              <h2>Dosyadaki eksikliği bul</h2><p>Bu örnekte bir alan boş bırakılmış.</p>
              <div className="document-sheet"><strong>TESLİM FORMU</strong><span>Çalışan: {state.payroll.employeeName}</span><span>Ücret dönemi: {state.month}. ay</span><span className="signature-line">Çalışan imzası: <b>________________</b></span></div>
              <div className="choice-list">{DOCUMENT_ISSUES.map((issue) => <button key={issue.id} className="choice-button" onClick={() => action({ type: 'CHECK_DOCUMENTS', issueId: issue.id })}><span>{issue.label}</span><small>{issue.detail}</small></button>)}</div>
            </>}
            {!onboarding && state.phase === 'calculation' && <>
              <h2>Net tutarı hesapla</h2><p>Fiş müşterinin çalışanına aittir; kasandan düşülmez.</p>
              <div className="worksheet"><div><span>Temel ücret</span><b>{shortMoney(PAYROLL_WORKSHEET.basePay)}</b></div><div><span>Ek ödeme</span><b>+ {shortMoney(PAYROLL_WORKSHEET.bonus)}</b></div><div><span>Kesinti</span><b>− {shortMoney(PAYROLL_WORKSHEET.deductions)}</b></div><div className="worksheet-total"><span>Net ücret hangisi?</span></div></div>
              <div className="amount-choices">{CALCULATION_OPTIONS.map((amount) => <button key={amount} className="choice-button amount-choice" onClick={() => action({ type: 'CALCULATE', net: amount })}>{shortMoney(amount)}</button>)}</div>
            </>}
            {!onboarding && state.phase === 'approval' && <>
              <h2>Teslim öncesi son kontrol</h2><p>Hesap fişi doğrulandı, eksik imza tamamlandı.</p>
              <div className="approval-card"><strong>{state.payroll.employeeName}</strong><span>Net ücret: {formatMoney(state.payroll.calculatedNet ?? PAYROLL_WORKSHEET.net)}</span><span>Evrak: İmza tamamlandı</span></div>
            </>}
            {!onboarding && state.phase === 'collection' && !state.invoice.paid && <>
              <h2>Teslim tamamlandı</h2><p>{CLIENT.name} bordroyu aldı. Faturayı tahsil et.</p>
              <div className="invoice-card"><span>FATURA · {state.invoice.id}</span><strong>{formatMoney(state.invoice.amount)}</strong><small>Durum: Ödeme bekleniyor</small></div>
            </>}
            {!onboarding && state.phase === 'collection' && state.invoice.paid && <>
              <h2>Ödeme tahsil edildi</h2><p>Şimdi bu ayın kira ve kurucu giderlerini kapat.</p>
              <div className="invoice-card paid"><span>FATURA · {state.invoice.id}</span><strong>{formatMoney(state.invoice.amount)}</strong><small>✓ Tahsil edildi · Kasa {formatMoney(state.cash)}</small></div>
            </>}
            {!onboarding && state.phase === 'report' && <>
              <h2>{state.month}. ay tamamlandı</h2><p>Ofis giderleri bir kez düşüldü.</p>
              <ReportCard state={state} />
            </>}
          </div>
          {primary && <div className="task-footer"><button className="primary-button" onClick={primary.run}>{primary.label}</button></div>}
          {recoveryRequired && <div className="recovery-callout" role="alert"><strong>Kayıt yüklenemedi</strong><p>Eski veriler korunuyor. Yedeğini yükleyebilir veya açıkça yeni oyun başlatabilirsin.</p>{importMessage && <p className="import-error" role="status">{importMessage}</p>}<button className="secondary-button" onClick={() => fileInput.current?.click()}>Yedeği yükle</button><button className="danger-button" onClick={startFreshGame}>Eski kaydı sil ve yeni oyun başlat</button></div>}
        </section>
      </main>

      {movedIn && <Sheet title="Yeni ofis" onClose={() => setMovedIn(false)}>
        <section className="sheet-section">
          <p><strong>Tekin Abi</strong> kapıda, elinde çay tepsisi: “Hoş geldiniz! Masalar hazır, çaylar benden. Ekibe bir uzman alabilirsiniz.”</p>
          <button type="button" onClick={() => setMovedIn(false)}>Tamam</button>
        </section>
      </Sheet>}

      {menuOpen && <Sheet title="Menü" onClose={() => setMenuOpen(false)}>
        <section className="sheet-section">
          <h3>Dosyalar</h3>
          {([{ id: 'musteri', title: 'Müşteri' }, { id: 'bordro', title: 'Bordro' }, { id: 'finans', title: 'Finans' }] as const).map((area) => <details key={area.id}><summary>{area.title}</summary><InactiveArea area={area.id} state={state} /></details>)}
        </section>
        <section className="sheet-section">
          <h3>Kayıt</h3>
          <p className="save-status" role="status">{saveMessage}</p>
          <button onClick={downloadBackup}>JSON yedeği indir</button>
          <button onClick={() => fileInput.current?.click()}>JSON yedeği yükle</button>
          <label htmlFor="restore-point">Kurtarma noktası</label>
          <select id="restore-point" defaultValue="" onChange={(event) => { const selected = restorePoints[Number(event.target.value)]; if (selected) restore(selected) }}>
            <option value="">Bir kayıt seç…</option>
            {restorePoints.map((point, index) => <option value={index} key={`${point.month}-${point.phase}-${index}`}>{point.month}. ay · {point.portfolio ? (point.phase === 'week' ? `Hafta ${point.portfolio.week}` : 'Ay raporu') : phaseText[point.phase]}{point.phase === 'collection' ? (point.invoice.paid ? ' · ödendi' : ' · ödeme bekliyor') : ''}</option>)}
          </select>
          {importMessage && <p role="status">{importMessage}</p>}
        </section>
        <p className="sheet-foot">{state.profile ? `${state.profile.companyName} · ${state.profile.founderName}` : 'Payroll Tycoon'}</p>
      </Sheet>}
    </div>
  )
}

const CLIENT_NAMES: Record<string, string> = Object.fromEntries(CLIENT_CATALOG.map((entry) => [entry.id, entry.name]))

function shortMoney(minorUnits: number): string {
  return formatMoney(minorUnits).replace(/,00 TL$/, ' TL')
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return <div className="sheet-backdrop" onClick={onClose}>
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
      <div className="sheet-head"><h2>{title}</h2><button className="sheet-close" aria-label="Kapat" onClick={onClose}>✕</button></div>
      <div className="sheet-body">{children}</div>
    </div>
  </div>
}

function InactiveArea({ area, state }: { area: 'musteri' | 'bordro' | 'finans'; state: GameState }) {
  const pf = state.portfolio
  if (pf) {
    if (area === 'musteri') return <><h3>Müşteri dosyası</h3><p>{pf.clients.length === 0 ? 'Aktif müşteri yok.' : pf.clients.map((client) => CLIENT_NAMES[client.id] ?? client.id).join(', ')}</p><div className="mini-card"><span>Aktif müşteri</span><strong>{pf.clients.length}</strong><small>En fazla 6 müşteri yönetilebilir.</small></div></>
    if (area === 'bordro') return <><h3>Bordro dosyası</h3><p>Aylık iş yükü portföy ekranında takip edilir.</p><div className="mini-card"><span>Ekip</span><strong>{pf.staff === 1 ? 'Kurucu + uzman' : 'Yalnızca kurucu'}</strong><small>Kapasite doluluğu portföy ekranındadır.</small></div></>
    return <><h3>Finans özeti</h3><p>Şirket kasası ve tamamlanan dönemler.</p><div className="mini-card"><span>Güncel kasa</span><strong>{formatMoney(state.cash)}</strong><small>{pf.history.length} portföy dönemi raporu hazır</small></div></>
  }
  if (area === 'musteri') return <><h3>Müşteri dosyası</h3><p>{CLIENT.name} · Tek çalışan için aylık bordro hazırlığı.</p><div className="mini-card"><span>Bu ayın faturası</span><strong>{formatMoney(state.invoice.amount)}</strong><small>{state.invoice.paid ? 'Tahsil edildi' : 'Henüz tahsil edilmedi'}</small></div></>
  if (area === 'bordro') return <><h3>Bordro dosyası</h3><p>{state.payroll.employeeName}</p><div className="mini-card"><span>İşlem durumu</span><strong>{state.payroll.approved ? 'Onaylandı' : state.payroll.calculatedNet ? 'Hesaplandı' : state.payroll.documentIssue ? 'Evrak kontrol edildi' : 'Henüz başlamadı'}</strong><small>Ücret fişi müşterinin çalışanı içindir.</small></div></>
  return <><h3>Finans özeti</h3><p>Şirket kasası ve tamamlanan dönemler.</p><div className="mini-card"><span>Güncel kasa</span><strong>{formatMoney(state.cash)}</strong><small>{state.reports.length} dönem raporu hazır</small></div></>
}

function ReportCard({ state }: { state: GameState }) {
  const report = state.reports.find((item) => item.month === state.month)
  if (!report) return <p role="alert">Dönem raporu bulunamadı.</p>
  return <div className="report-card">
    <div><span>Hizmet geliri</span><strong>+ {formatMoney(report.income)}</strong></div>
    <div><span>Kira gideri</span><strong>− {formatMoney(MONTHLY_RENT)}</strong></div>
    <div><span>Kurucu gideri</span><strong>− {formatMoney(FOUNDER_MONTHLY_EXPENSE)}</strong></div>
    <div className="report-total"><span>Dönem sonucu</span><strong>{report.net < 0 ? '− ' : '+ '}{formatMoney(Math.abs(report.net))}</strong></div>
    <div className="report-cash"><span>Dönem sonu kasa</span><strong>{formatMoney(report.endingCash)}</strong></div>
  </div>
}
