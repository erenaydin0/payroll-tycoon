import {
  CALCULATION_OPTIONS,
  STARTER_IDS,
  DOCUMENT_ISSUES,
  FOUNDER_MONTHLY_EXPENSE,
  MONTHLY_RENT,
  PAYROLL_WORKSHEET,
  formatMoney,
  type GameAction,
  type GameState,
} from './game'
import { tl } from './format'
import { catalogEntry, feeFor } from './portfolio'

type Props = { state: GameState; dispatch: (action: GameAction) => void }

/** The guided first month: six short steps. Later months use the portfolio loop. */
export default function TutorialPanel({ state, dispatch }: Props) {
  return (
    <>
      {state.phase === 'offer' && <>
        <h2>İlk müşterini seç</h2>
        <p>Bu ay bir çalışanın bordrosu hazırlanacak. İlk ay herkesle aynı deneme ücreti geçerli; sonraki aylarda müşterinin gerçek şartları işler.</p>
        <div className="starter-list" role="radiogroup" aria-label="İlk müşteri">
          {STARTER_IDS.map((id) => {
            const entry = catalogEntry(id)!
            return (
              <button key={id} type="button" role="radio" className="starter" aria-checked={state.client.name === entry.name} onClick={() => dispatch({ type: 'SET_STARTER', catalogId: id })}>
                <strong>{entry.name} <small>· {entry.sector}</small></strong>
                <small>Sonraki aylar: {entry.payrolls} bordro · {tl(feeFor(entry, entry.payrolls))}/ay · ödeme günü {entry.deadline}. hafta</small>
              </button>
            )
          })}
        </div>
        <div className="contract-card"><div><span>MÜŞTERİ</span><strong>{state.client.name}</strong></div><div><span>AYLIK BEDEL</span><strong>{formatMoney(state.invoice.amount)}</strong></div><div><span>TESLİM</span><strong>Ay sonu · 1 bordro</strong></div></div>
      </>}
      {state.phase === 'documents' && <>
        <h2>Dosyadaki eksikliği bul</h2><p>Bu örnekte bir alan boş bırakılmış.</p>
        <div className="document-sheet"><strong>TESLİM FORMU</strong><span>Çalışan: {state.payroll.employeeName}</span><span>Ücret dönemi: {state.month}. ay</span><span className="signature-line">Çalışan imzası: <b>________________</b></span></div>
        <div className="choice-list">{DOCUMENT_ISSUES.map((issue) => <button key={issue.id} className="choice-button" onClick={() => dispatch({ type: 'CHECK_DOCUMENTS', issueId: issue.id })}><span>{issue.label}</span><small>{issue.detail}</small></button>)}</div>
      </>}
      {state.phase === 'calculation' && <>
        <h2>Net tutarı hesapla</h2><p>Fiş müşterinin çalışanına aittir; kasandan düşülmez.</p>
        <div className="worksheet"><div><span>Temel ücret</span><b>{tl(PAYROLL_WORKSHEET.basePay)}</b></div><div><span>Ek ödeme</span><b>+ {tl(PAYROLL_WORKSHEET.bonus)}</b></div><div><span>Kesinti</span><b>− {tl(PAYROLL_WORKSHEET.deductions)}</b></div><div className="worksheet-total"><span>Net ücret hangisi?</span></div></div>
        <div className="amount-choices">{CALCULATION_OPTIONS.map((amount) => <button key={amount} className="choice-button amount-choice" onClick={() => dispatch({ type: 'CALCULATE', net: amount })}>{tl(amount)}</button>)}</div>
      </>}
      {state.phase === 'approval' && <>
        <h2>Teslim öncesi son kontrol</h2><p>Hesap fişi doğrulandı, eksik imza tamamlandı.</p>
        <div className="approval-card"><strong>{state.payroll.employeeName}</strong><span>Net ücret: {formatMoney(state.payroll.calculatedNet ?? PAYROLL_WORKSHEET.net)}</span><span>Evrak: İmza tamamlandı</span></div>
      </>}
      {state.phase === 'collection' && !state.invoice.paid && <>
        <h2>Teslim tamamlandı</h2><p>{state.client.name} bordroyu aldı. Faturayı tahsil et.</p>
        <div className="invoice-card"><span>FATURA · {state.invoice.id}</span><strong>{formatMoney(state.invoice.amount)}</strong><small>Durum: Ödeme bekleniyor</small></div>
      </>}
      {state.phase === 'collection' && state.invoice.paid && <>
        <h2>Ödeme tahsil edildi</h2><p>Şimdi bu ayın kira ve kurucu giderlerini kapat.</p>
        <div className="invoice-card paid"><span>FATURA · {state.invoice.id}</span><strong>{formatMoney(state.invoice.amount)}</strong><small>✓ Tahsil edildi · Kasa {formatMoney(state.cash)}</small></div>
      </>}
      {state.phase === 'report' && <>
        <h2>{state.month}. ay tamamlandı</h2><p>Ofis giderleri bir kez düşüldü.</p>
        <TutorialReport state={state} />
      </>}
    </>
  )
}

function TutorialReport({ state }: { state: GameState }) {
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
