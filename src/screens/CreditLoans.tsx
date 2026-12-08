import { useState } from 'react'
import { tl } from '../format'
import type { GameAction } from '../game'
import { clampAmount, loanNextText, loanStateText, partialBounds, payoffQuote, ratePercent, stepAmount } from '../game/creditView'
import type { LoanRow } from '../portfolio/credit'
import Sheet from '../Sheet'
import { AmountStepper } from './OrderControls'
import './credit.css'

type Dispatch = (action: GameAction) => void

/** "Erken kapat": the whole payoff or a part of it. No fee; a part keeps the term and lowers the instalment. */
function PayoffSheet({ loan, cash, enabled, dispatch, onClose }: { loan: LoanRow; cash: number; enabled: boolean; dispatch: Dispatch; onClose: () => void }) {
  const bounds = partialBounds(loan)
  const [mode, setMode] = useState<'full' | 'part'>('full')
  const [part, setPart] = useState(clampAmount(bounds, Math.round(loan.balance / 2)))
  const quote = payoffQuote(loan, mode === 'full' ? loan.balance : part)
  const short = cash < quote.pays
  const submit = () => {
    dispatch({ type: 'REPAY_LOAN', loanId: loan.id, ...(mode === 'part' && !quote.closes ? { amount: quote.pays } : {}) })
    onClose()
  }
  return (
    <Sheet title={`${loan.label}: erken kapat`} onClose={onClose} footer={
      <button type="button" className="primary-button" disabled={!enabled || short} onClick={submit}>{quote.closes ? 'Krediyi kapat' : 'Öde'} · {tl(quote.pays)}</button>
    }>
      <p className="cr-note">Erken ödemenin masrafı yok. Kalan borç {tl(loan.balance)}; bugünkü faizle kalan {loan.months} taksitte {tl(loan.interestLeft)} faiz daha ödenecekti.</p>
      <div className="cr-terms" role="radiogroup" aria-label="Ödeme şekli">
        <button type="button" role="radio" aria-checked={mode === 'full'} className={`cr-term${mode === 'full' ? ' is-on' : ''}`} onClick={() => setMode('full')}>Tamamını kapat</button>
        <button type="button" role="radio" aria-checked={mode === 'part'} className={`cr-term${mode === 'part' ? ' is-on' : ''}`} onClick={() => setMode('part')}>Bir kısmını öde</button>
      </div>
      {mode === 'part' && <>
        <AmountStepper label="Ödenecek tutar" text={tl(part)} canDecrease={part > bounds.min} canIncrease={part < bounds.max}
          onDecrease={() => setPart(stepAmount(bounds, part, -1))} onIncrease={() => setPart(stepAmount(bounds, part, 1))} />
        <div className="cr-chips" role="group" aria-label="Hazır tutarlar">
          <button type="button" className="chip" onClick={() => setPart(clampAmount(bounds, Math.round(loan.balance / 4)))}>Çeyreği</button>
          <button type="button" className="chip" onClick={() => setPart(clampAmount(bounds, Math.round(loan.balance / 2)))}>Yarısı</button>
        </div>
      </>}
      <dl className="cr-facts">
        <div><dt>Kasadan çıkan</dt><dd>{tl(quote.pays)}</dd></div>
        {quote.closes
          ? <div><dt>Kredi</dt><dd>Kapanır</dd></div>
          : <><div><dt>Kalan borç</dt><dd>{tl(quote.balance)}</dd></div><div><dt>Yeni taksit</dt><dd>{tl(quote.instalment)} (şimdi {tl(loan.instalment)})</dd></div></>}
        <div><dt>Kurtulan faiz</dt><dd className="cr-saved">{tl(quote.saved)}</dd></div>
      </dl>
      {short && <p className="cr-warning" role="note">Kasada {tl(quote.pays)} yok; şimdi {tl(Math.max(0, cash))} var.</p>}
    </Sheet>
  )
}

function LoanCard({ loan, cash, enabled, dispatch }: { loan: LoanRow; cash: number; enabled: boolean; dispatch: Dispatch }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="cr-card cr-loan">
      <div className="cr-row-head">
        <div><strong>{loan.label}</strong><small>{loanStateText(loan)}</small></div>
        <button type="button" className="chip cr-act" onClick={() => setOpen(true)}>Erken kapat</button>
      </div>
      <dl className="cr-facts">
        <div><dt>Kalan borç</dt><dd>{tl(loan.balance)}</dd></div>
        <div><dt>Faiz (yıllık)</dt><dd>{loan.product === 'kosgeb' ? 'Faizsiz' : `${ratePercent(loan.rate)}${loan.floating ? ' · değişken' : ' · sabit'}`}</dd></div>
        <div><dt>Taksit</dt><dd>{tl(loan.instalment)}</dd></div>
        <div><dt>Kapatma bedeli</dt><dd>{tl(loan.payoff)}</dd></div>
      </dl>
      <small className="cr-terms-line">{loanNextText(loan)}{loan.interestLeft > 0 ? `. Bugün kapatırsan ${tl(loan.interestLeft)} faiz ödemezsin.` : '.'}</small>
      {loan.missed > 0 && <p className="cr-warning" role="note">Son taksit ödenemedi: faizi ve gecikme bedeli borca eklendi.</p>}
      {open && <PayoffSheet loan={loan} cash={cash} enabled={enabled} dispatch={dispatch} onClose={() => setOpen(false)} />}
    </li>
  )
}

export function Loans({ loans, cash, enabled, dispatch }: { loans: LoanRow[]; cash: number; enabled: boolean; dispatch: Dispatch }) {
  return <ul className="cr-list">{loans.map((loan) => <LoanCard key={loan.id} loan={loan} cash={cash} enabled={enabled} dispatch={dispatch} />)}</ul>
}
