import type { ReactNode } from 'react'
import { canDecide, type GameAction, type GameState } from '../game'
import { paybackText, rowStateText, spendingPanel, type DocumentView, type MarketingView } from '../game/spendingView'
import type { SpendingRow } from '../portfolio/spending'
import { countText, tl } from '../format'
import './spending.css'

type Dispatch = (action: GameAction) => void

/** Feedback codes of the spending actions: their message (what is still billed, the new price) stays on the panel. */
const SPENDING_CODES = ['BENEFIT_CHANGED', 'MARKETING_CHANGED', 'CERT_BOUGHT', 'DOC_BOUGHT', 'LATE_BOUGHT']

function Ramp({ percent, label }: { percent: number; label: string }) {
  return (
    <span className="sp-ramp" role="progressbar" aria-label={`${label}: etki oturma ilerlemesi`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`%${percent}`}>
      <span style={{ width: `${percent}%` }} />
    </span>
  )
}

function Effects({ row }: { row: SpendingRow }) {
  return <ul className="sp-effects">{row.effects.map((e) => <li key={e.kind + e.text}>{e.text}</li>)}</ul>
}

/** The frame every spending row shares: name, what it does, the state, the payback and one action on the right. */
function Row({ row, month, price, action, children }: { row: SpendingRow; month: number; price: string; action: ReactNode; children?: ReactNode }) {
  const state = rowStateText(row, month)
  if (!row.unlocked) {
    return <li className="sp-row is-off"><span className="sp-main"><strong>{row.label}</strong><small>{state}</small></span><span className="sp-lock" aria-hidden="true">🔒</span></li>
  }
  return (
    <li className={`sp-row${row.active ? ' is-active' : ''}`}>
      <span className="sp-main">
        <strong>{row.label}</strong>
        <small className="sp-price">{price}</small>
        <Effects row={row} />
        {state && <small className="sp-state">{state}</small>}
        {row.rampPercent !== null && row.rampPercent < 100 && <Ramp percent={row.rampPercent} label={row.label} />}
        {children}
        <small className="sp-payback">{paybackText(row.payback)}</small>
        {row.reason && !row.active && <small className="sp-reason">{row.reason}</small>}
      </span>
      {action}
    </li>
  )
}

function BenefitRow({ row, month, enabled, dispatch }: { row: SpendingRow; month: number; enabled: boolean; dispatch: Dispatch }) {
  const action = (
    <button type="button" role="switch" aria-checked={row.active} aria-label={row.label} className={`sp-switch${row.active ? ' is-on' : ''}`}
      disabled={!enabled || (!row.active && !row.available)} onClick={() => dispatch({ type: 'SET_BENEFIT', benefit: row.id as 'meal' | 'health' | 'shuttle', on: !row.active })}>
      <span className="sp-track" aria-hidden="true"><i /></span><b>{row.active ? 'Açık' : 'Kapalı'}</b>
    </button>
  )
  return <Row row={row} month={month} action={action} price={`Kişi başı ${tl(row.unitPrice)}/ay · ekip için ${tl(row.monthly)}/ay`} />
}

function BuyRow({ row, month, enabled, label, dispatch, children }: { row: SpendingRow; month: number; enabled: boolean; label: string; dispatch: () => void; children?: ReactNode }) {
  const action = <button type="button" className="chip chip-solid sp-buy" disabled={!enabled || !row.available} aria-label={`${row.label}: ${label}, ${tl(row.price)}`} onClick={dispatch}><b>{tl(row.price)}</b><span>{label}</span></button>
  return <Row row={row} month={month} action={action} price={`Tek seferlik ${tl(row.price)}`}>{children}</Row>
}

function Marketing({ view, row, enabled, dispatch }: { view: MarketingView; row: SpendingRow; enabled: boolean; dispatch: Dispatch }) {
  return (
    <div className="sp-marketing">
      {!row.unlocked && <p className="sp-note">{row.floor}. katta açılır.</p>}
      <div role="radiogroup" aria-label="Pazarlama bütçesi" className="sp-steps">
        {view.steps.map((step) => (
          <button key={step.step} type="button" role="radio" aria-checked={step.current} className={`sp-step${step.current ? ' is-on' : ''}`}
            disabled={!enabled || !row.unlocked} onClick={() => !step.current && dispatch({ type: 'SET_MARKETING', step: step.step })}>
            <span className="sp-main">
              <strong>{step.label}</strong>
              <small>{step.step === 0 ? 'Ek teklif yok' : `+${countText(step.offers)} teklif/ay · ${tl(step.monthly)}/ay`}</small>
              {step.step > 0 && <small className="sp-payback">{view.atCapacity ? 'Ofis doluyken kendini ödemez' : paybackText(step.payback)}</small>}
            </span>
            <span className="sp-radio" aria-hidden="true" />
          </button>
        ))}
      </div>
      {view.note && <p className="sp-capacity" role="note">{view.note}</p>}
    </div>
  )
}

function Documents({ docs, month, enabled, dispatch }: { docs: DocumentView[]; month: number; enabled: boolean; dispatch: Dispatch }) {
  return (
    <ul className="sp-rows">
      {docs.map((doc) => (
        <BuyRow key={doc.doc} row={doc.row} month={month} enabled={enabled} label={doc.row.validUntil === null ? 'Al' : 'Yenile'} dispatch={() => dispatch({ type: 'BUY_DOCUMENT', doc: doc.doc })}>
          {doc.row.unlocked && (doc.clients.length > 0 || doc.offers.length > 0) && (
            <small className="sp-need">
              {doc.clients.length > 0 && <>Müşteri: {doc.clients.join(', ')}. </>}
              {doc.offers.length > 0 && <>Teklif: {doc.offers.join(', ')}. </>}
              Belgesiz ayda {tl(doc.monthlyLoss)} eksik gelir.
            </small>
          )}
          {doc.row.unlocked && doc.clients.length === 0 && doc.offers.length === 0 && doc.row.validUntil === null && <small className="sp-need">Şu an isteyen müşteri ya da teklif yok.</small>}
        </BuyRow>
      ))}
    </ul>
  )
}

/** The "Harcamalar" panel of the Yatırım tab: the recurring spending on top, then benefits, certificates, marketing, reputation and documents. */
export default function SpendingPanel({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const pf = state.portfolio!
  const month = state.month
  const view = spendingPanel(pf, month, state.cash)
  const enabled = canDecide(state)
  const marketingRow = view.status.rows.find((row) => row.id === 'marketing')!
  const feedback = state.feedback && SPENDING_CODES.includes(state.feedback.code) ? state.feedback : null
  const benefits = view.groups.find((g) => g.category === 'benefit')!
  const reputation = view.groups.find((g) => g.category === 'reputation')!
  return (
    <section className="sp-panel" aria-label="Harcamalar">
      <div className="sp-total"><span>Aylık düzenli harcama</span><strong>{tl(view.monthly)}</strong></div>
      <p className="sp-note">Yan haklar ve pazarlama her ay faturalanır; diğerleri tek seferliktir. Her kalemin altında kendini kaç ayda ödediği yazar.</p>
      {feedback && <p className={`sp-feedback is-${feedback.kind}`} role="status">{feedback.message}</p>}

      <h3 className="section-label">{benefits.label.toLocaleUpperCase('tr')}</h3>
      <ul className="sp-rows">{benefits.rows.map((row) => <BenefitRow key={row.id} row={row} month={month} enabled={enabled} dispatch={dispatch} />)}</ul>

      <h3 className="section-label">SERTİFİKALAR</h3>
      <div className="sp-card">
        {pf.level < 2 ? <p className="sp-note">Sertifikalar 2. katta açılır.</p>
          : pf.employees.length === 0 ? <p className="sp-note">Önce ekibini kur. Sertifika her çalışanın kartından alınır.</p>
          : <>
            <p><b>{countText(view.certificates.owned)}</b> / {countText(view.certificates.total)} sertifika alındı.</p>
            <small>{view.certificates.buyable > 0 ? `${countText(view.certificates.buyable)} tanesi şimdi alınabilir${view.certificates.bestPayback !== null ? `; en hızlısı ~${countText(Math.ceil(view.certificates.bestPayback))} ayda kendini öder` : ''}. ` : ''}Ekip ekranında çalışanın kartını aç.</small>
          </>}
      </div>

      <h3 className="section-label">PAZARLAMA BÜTÇESİ</h3>
      <Marketing view={view.marketing} row={marketingRow} enabled={enabled} dispatch={dispatch} />

      <h3 className="section-label">İTİBAR YATIRIMLARI</h3>
      <ul className="sp-rows">
        {reputation.rows.map((row) => <BuyRow key={row.id} row={row} month={month} enabled={enabled} label="Yap" dispatch={() => dispatch({ type: 'BUY_LATE', itemId: row.id })} />)}
      </ul>

      <h3 className="section-label">BELGELER</h3>
      <Documents docs={view.documents} month={month} enabled={enabled} dispatch={dispatch} />

      <p className="sp-opportunity">{view.opportunity}. Kartı o ayın ilk haftasında sahnede görürsün; yalnızca o ay geçerlidir.</p>
    </section>
  )
}
