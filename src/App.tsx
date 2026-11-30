import { useEffect, useReducer, useRef, useState } from 'react'
import OfficeScene from './OfficeScene'
import {
  CALCULATION_OPTIONS,
  CLIENT,
  DOCUMENT_ISSUES,
  FOUNDER_MONTHLY_EXPENSE,
  MONTHLY_RENT,
  PAYROLL_WORKSHEET,
  createInitialState,
  formatMoney,
  gameReducer,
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

type Area = 'musteri' | 'bordro' | 'finans'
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
  })
}

export default function App() {
  const [boot] = useState(bootGame)
  const [state, dispatch] = useReducer(appReducer, boot.state)
  const [restorePoints, setRestorePoints] = useState(boot.restorePoints)
  const [activeArea, setActiveArea] = useState<Area>('musteri')
  const [saveMessage, setSaveMessage] = useState(boot.issue ?? 'Oyun hazır.')
  const [recoveryRequired, setRecoveryRequired] = useState(boot.recoveryRequired)
  const [saveOpen, setSaveOpen] = useState(false)
  const [importMessage, setImportMessage] = useState('')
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
    if (state.phase === 'offer') setActiveArea('musteri')
    else if (state.phase === 'documents' || state.phase === 'calculation' || state.phase === 'approval') setActiveArea('bordro')
    else setActiveArea('finans')
  }, [state.phase])

  const action = (value: Parameters<typeof gameReducer>[1]) => dispatch(value)
  const taskArea: Area = state.phase === 'offer' ? 'musteri' :
    ['documents', 'calculation', 'approval'].includes(state.phase) ? 'bordro' : 'finans'
  const phaseText: Record<GameState['phase'], string> = {
    offer: 'Sözleşme', documents: 'Evrak kontrolü', calculation: 'Hesap fişi',
    approval: 'Son kontrol', collection: 'Tahsilat', report: 'Ay raporu',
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
      setSaveOpen(false)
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
    setSaveOpen(false)
  }

  return (
    <>
      <div className="game-frame">
        <header className="topbar">
          <div className="brand-block"><h1 className="brand">Payroll Tycoon</h1><span>Tek kurucu · tek müşteri</span></div>
          <div className="top-metrics">
            <div><small>KASA</small><strong>{formatMoney(state.cash)}</strong></div>
            <div><small>DÖNEM</small><strong>{state.month}. ay</strong></div>
            <div className="progress-box"><small>{phaseText[state.phase]}</small><div className="progress-track" role="progressbar" aria-label="Ay ilerlemesi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressFor(state) * 100)}><span style={{ width: `${progressFor(state) * 100}%` }} /></div></div>
          </div>
          <input ref={fileInput} hidden type="file" accept="application/json,.json" onChange={(event) => { void readBackup(event.target.files?.[0]); event.currentTarget.value = '' }} />
          <div className="save-menu-wrap">
            <button className="quiet-button" aria-expanded={saveOpen} onClick={() => setSaveOpen(!saveOpen)}>Kayıt ▾</button>
            {saveOpen && <div className="save-menu">
              <button onClick={downloadBackup}>JSON yedeği indir</button>
              <button onClick={() => fileInput.current?.click()}>JSON yedeği yükle</button>
              <label htmlFor="restore-point">Kurtarma noktası</label>
              <select id="restore-point" defaultValue="" onChange={(event) => { const selected = restorePoints[Number(event.target.value)]; if (selected) restore(selected) }}>
                <option value="">Bir kayıt seç…</option>
                {restorePoints.map((point, index) => <option value={index} key={`${point.month}-${point.phase}-${index}`}>{point.month}. ay · {phaseText[point.phase]}{point.phase === 'collection' ? (point.invoice.paid ? ' · ödendi' : ' · ödeme bekliyor') : ''}</option>)}
              </select>
              {importMessage && <p role="status">{importMessage}</p>}
            </div>}
          </div>
        </header>

        <main className="game-main">
          <section className="scene-column" aria-label="Ofis ve dönem özeti">
            <OfficeScene progress={progressFor(state)} completed={state.phase === 'report'} month={state.month} />
            <div className="scene-summary"><span><i className="status-dot" />{CLIENT.name} dosyası</span><span>{state.invoice.paid ? 'Fatura tahsil edildi' : 'Tek fatura · ' + formatMoney(state.invoice.amount)}</span></div>
            <p className="save-status" role="status">{saveMessage}</p>
          </section>

          <section className="task-panel" aria-label="Görev paneli">
            <div className="panel-heading"><div><span className="eyebrow">BU AYIN GÖREVİ</span><h2>{phaseText[state.phase]}</h2></div><span className="month-chip">{state.month}. AY</span></div>
            <nav className="area-tabs" aria-label="Bölümler">
              {([{ id: 'musteri', title: 'Müşteri' }, { id: 'bordro', title: 'Bordro' }, { id: 'finans', title: 'Finans' }] as const).map((area) => <button key={area.id} className={activeArea === area.id ? 'area-tab active' : 'area-tab'} aria-current={activeArea === area.id ? 'page' : undefined} onClick={() => setActiveArea(area.id)}>{area.title}</button>)}
            </nav>
            <div className="task-content">
              {activeArea !== taskArea ? <InactiveArea area={activeArea} state={state} /> : <>
                {state.feedback && <p className={`feedback feedback-${state.feedback.kind}`} role="status">{state.feedback.message}</p>}
                {state.phase === 'offer' && <>
                  <h3>Mavi Fırın ile çalışmaya başla</h3>
                  <p>Bu ay bir çalışanın bordrosu hazırlanacak. Dosyayı teslim ettiğinde müşterinin faturası tahsil edilebilir.</p>
                  <div className="contract-card"><div><span>MÜŞTERİ</span><strong>{CLIENT.name}</strong></div><div><span>AYLIK HİZMET BEDELİ</span><strong>{formatMoney(state.invoice.amount)}</strong></div><div><span>TESLİM</span><strong>Ay sonu · 1 bordro dosyası</strong></div></div>
                  <button className="primary-button" onClick={() => action({ type: 'ACCEPT_CLIENT' })}>Müşteriyi kabul et</button>
                </>}
                {state.phase === 'documents' && <>
                  <h3>Dosyadaki eksikliği bul</h3><p>İşe giriş ve teslim evraklarını kontrol et. Dikkat: bu örnekte bir imza alanı boş bırakılmış.</p>
                  <div className="document-sheet"><strong>TESLİM FORMU</strong><span>Çalışan: {state.payroll.employeeName}</span><span>Ücret dönemi: {state.month}. ay</span><span className="signature-line">Çalışan imzası: <b>________________</b></span><small>Dosya kontrol listesi · 3 alan</small></div>
                  <div className="choice-list">{DOCUMENT_ISSUES.map((issue) => <button key={issue.id} className="choice-button" onClick={() => action({ type: 'CHECK_DOCUMENTS', issueId: issue.id })}><span>{issue.label}</span><small>{issue.detail}</small></button>)}</div>
                </>}
                {state.phase === 'calculation' && <>
                  <h3>Net tutarı hesapla</h3><p>Bu fiş müşterinin çalışanına aittir; şirketinin kasasından ayrıca düşülmez.</p>
                  <div className="worksheet"><div><span>Temel ücret</span><b>{formatMoney(PAYROLL_WORKSHEET.basePay)}</b></div><div><span>Ek ödeme</span><b>+ {formatMoney(PAYROLL_WORKSHEET.bonus)}</b></div><div><span>Kesinti</span><b>− {formatMoney(PAYROLL_WORKSHEET.deductions)}</b></div><div className="worksheet-total"><span>Net ücret hangisi?</span></div></div>
                  <div className="amount-choices">{CALCULATION_OPTIONS.map((amount) => <button key={amount} className="choice-button amount-choice" onClick={() => action({ type: 'CALCULATE', net: amount })}>{formatMoney(amount)}</button>)}</div>
                </>}
                {state.phase === 'approval' && <>
                  <h3>Teslim öncesi son kontrol</h3><p>Hesap fişi doğrulandı, eksik imza tamamlandı. Bordroyu müşteriye teslim edebilirsin.</p>
                  <div className="approval-card"><strong>{state.payroll.employeeName}</strong><span>Net ücret: {formatMoney(state.payroll.calculatedNet ?? PAYROLL_WORKSHEET.net)}</span><span>Evrak: İmza tamamlandı</span></div>
                  <button className="primary-button" onClick={() => action({ type: 'APPROVE_PAYROLL' })}>Bordroyu onayla</button>
                </>}
                {state.phase === 'collection' && !state.invoice.paid && <>
                  <h3>Teslim tamamlandı</h3><p>{CLIENT.name} bordroyu aldı. Hizmet faturasını tahsil ederek ay sonu hesabına geç.</p>
                  <div className="invoice-card"><span>FATURA · {state.invoice.id}</span><strong>{formatMoney(state.invoice.amount)}</strong><small>Durum: Ödeme bekleniyor</small></div>
                  <button className="primary-button" onClick={() => action({ type: 'COLLECT_PAYMENT' })}>Ödemeyi tahsil et</button>
                </>}
                {state.phase === 'collection' && state.invoice.paid && <>
                  <h3>Ödeme tahsil edildi</h3><p>Müşteri ödemesi kasaya eklendi. Bu ayın kira ve kurucu giderlerini kapat.</p>
                  <div className="invoice-card paid"><span>FATURA · {state.invoice.id}</span><strong>{formatMoney(state.invoice.amount)}</strong><small>✓ Tahsil edildi · Kasa {formatMoney(state.cash)}</small></div>
                  <button className="primary-button" onClick={() => action({ type: 'CLOSE_MONTH' })}>Ayı kapat</button>
                </>}
                {state.phase === 'report' && <>
                  <h3>{state.month}. ay tamamlandı</h3><p>Ofis giderleri bir kez düşüldü. Dönem raporunu incele.</p>
                  <ReportCard state={state} />
                  <button className="primary-button" onClick={() => action({ type: 'NEXT_MONTH' })}>Sonraki aya geç</button>
                </>}
              </>}
            </div>
            {recoveryRequired && <div className="recovery-callout" role="alert"><strong>Kayıt yüklenemedi</strong><p>Eski veriler korunuyor. Yedeğini yükleyebilir veya açıkça yeni oyun başlatabilirsin.</p>{importMessage && <p className="import-error" role="status">{importMessage}</p>}<button className="secondary-button" onClick={() => fileInput.current?.click()}>Yedeği yükle</button><button className="danger-button" onClick={startFreshGame}>Eski kaydı sil ve yeni oyun başlat</button></div>}
          </section>
        </main>
      </div>
    </>
  )
}

function InactiveArea({ area, state }: { area: Area; state: GameState }) {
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
