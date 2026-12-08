import { tl } from '../format'
import { canDecide, type GameAction, type GameState } from '../game'
import { CREDIT_CODES } from '../game/creditView'
import { decisionLock } from '../game/timeView'
import { creditStatus } from '../portfolio/credit'
import { BuildingCard } from './BuildingCard'
import { Loans } from './CreditLoans'
import { Products } from './CreditProducts'
import { OverdraftCard, PolicyCard, ScoreCard } from './CreditScore'
import './credit.css'

/**
 * The "Krediler" tab of İşletme: the credit score, the overdraft, the products, the open loans, the office building (floors 4 and 5)
 * and the policy rate. Everything comes from `creditStatus`; every change is a dispatched action (TAKE_LOAN, REPAY_LOAN, BUY_BUILDING,
 * SELL_BUILDING, SET_ORDERS).
 */
export default function CreditPanel({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const pf = state.portfolio
  if (!pf) return <p className="screen-note">İlk müşterinle sözleşme imzaladığında kredi notun ve esnek hesabın burada görünür.</p>
  const status = creditStatus(pf, state.month, state.cash, state.orders.kmh)
  const enabled = canDecide(state)
  const lockNote = enabled ? null : decisionLock(state)
  const feedback = state.feedback && (CREDIT_CODES as readonly string[]).includes(state.feedback.code) ? state.feedback : null
  return (
    <div className="cr-panel">
      {status.debt > 0 && <div className="cr-total"><span>Toplam kredi borcu</span><strong>{tl(status.debt)}</strong></div>}
      {status.debt > 0 && <p className="cr-note">{status.instalments > 0 ? `Gelecek kapanışta ${tl(status.instalments)} taksit düşer.` : 'Gelecek kapanışta taksit düşmez.'}</p>}
      {feedback && <p className={`cr-feedback is-${feedback.kind}`} role="status">{feedback.message}</p>}
      {lockNote && <p className="cr-note">{lockNote}</p>}

      <h3 className="section-label">KREDİ NOTU</h3>
      <ScoreCard status={status} />

      <h3 className="section-label">ESNEK HESAP</h3>
      <OverdraftCard status={status} dispatch={dispatch} />

      <h3 className="section-label">KREDİ ÜRÜNLERİ</h3>
      <Products products={status.products} seed={pf.seed} month={state.month} enabled={enabled} lockNote={lockNote} dispatch={dispatch} />

      {status.loans.length > 0 && <>
        <h3 className="section-label">AÇIK KREDİLER</h3>
        <Loans loans={status.loans} cash={state.cash} enabled={enabled} dispatch={dispatch} />
      </>}

      {status.building && <>
        <h3 className="section-label">OFİS BİNASI</h3>
        <BuildingCard offer={status.building} loans={status.loans} cash={state.cash} enabled={enabled} dispatch={dispatch} />
      </>}

      <h3 className="section-label">POLİTİKA FAİZİ</h3>
      <PolicyCard status={status} />
    </div>
  )
}
