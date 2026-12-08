import { useState } from 'react'
import { tl } from '../format'
import type { GameAction } from '../game'
import {
  RATE_FLOOR_TEXT, clampAmount, kosgebLine, loanBounds, loanQuote, productRateText, productTermsText, stepAmount, termText, termsOf, type LoanBounds,
} from '../game/creditView'
import type { ProductRow } from '../portfolio/credit'
import Sheet from '../Sheet'
import { AmountStepper } from './OrderControls'
import './credit.css'

type Dispatch = (action: GameAction) => void

/** What the borrower picks: the amount and the term. A real stepper, no keyboard. */
function LoanSheet({ row, bounds, enabled, lockNote, dispatch, onClose }: { row: ProductRow; bounds: LoanBounds; enabled: boolean; lockNote: string | null; dispatch: Dispatch; onClose: () => void }) {
  const kosgeb = row.id === 'kosgeb'
  const terms = termsOf(row)
  const [amount, setAmount] = useState(bounds.max)
  const [months, setMonths] = useState(terms[terms.length - 1] ?? 0)
  const quote = loanQuote(row, amount, months)
  const submit = () => {
    dispatch({ type: 'TAKE_LOAN', product: row.id === 'kosgeb' ? 'kosgeb' : 'kobi', amount, ...(kosgeb ? {} : { months }) })
    onClose()
  }
  return (
    <Sheet title={row.label} onClose={onClose} footer={
      <button type="button" className="primary-button" disabled={!enabled} onClick={submit}>{kosgeb ? 'Başvur' : 'Krediyi al'} · {tl(amount)}</button>
    }>
      <p className="cr-note">{kosgeb ? `${row.purpose} En çok ${tl(bounds.max)}.` : `${row.purpose} ${productRateText(row)}; en çok ${tl(bounds.max)}.`}</p>
      {row.floorBound && <p className="cr-note">{RATE_FLOOR_TEXT}</p>}
      <h4 className="cr-sub">Tutar</h4>
      <AmountStepper label="Kredi tutarı" text={tl(amount)} canDecrease={amount > bounds.min} canIncrease={amount < bounds.max}
        onDecrease={() => setAmount(stepAmount(bounds, amount, -1))} onIncrease={() => setAmount(stepAmount(bounds, amount, 1))} />
      <div className="cr-chips" role="group" aria-label="Hazır tutarlar">
        <button type="button" className="chip" onClick={() => setAmount(bounds.min)}>En az</button>
        <button type="button" className="chip" onClick={() => setAmount(clampAmount(bounds, Math.round(bounds.max / 2)))}>Yarısı</button>
        <button type="button" className="chip" onClick={() => setAmount(bounds.max)}>En çok</button>
      </div>
      {!kosgeb && <>
        <h4 className="cr-sub">Vade</h4>
        <div className="cr-terms" role="radiogroup" aria-label="Vade">
          {terms.map((t) => <button key={t} type="button" role="radio" aria-checked={months === t} className={`cr-term${months === t ? ' is-on' : ''}`} onClick={() => setMonths(t)}>{termText(row, t)}</button>)}
        </div>
      </>}
      <p className="cr-quote" aria-live="polite">{kosgeb ? `${termText(row, 0)}: ${quote.text}` : quote.text.charAt(0).toLocaleUpperCase('tr') + quote.text.slice(1)}</p>
      {kosgeb && <p className="cr-note">{kosgebLine(row)} Başvuru reddedilirse de yıllık hak kullanılmış sayılır.</p>}
      {lockNote && <p className="cr-note">{lockNote}</p>}
    </Sheet>
  )
}

function ProductCard({ row, bounds, enabled, lockNote, dispatch }: { row: ProductRow; bounds: LoanBounds | null; enabled: boolean; lockNote: string | null; dispatch: Dispatch }) {
  const [open, setOpen] = useState(false)
  const kosgeb = row.id === 'kosgeb'
  return (
    <li className={`cr-card cr-product${row.available ? '' : ' is-off'}`}>
      <div className="cr-row-head">
        <div><strong>{row.label}</strong><small>{row.purpose}</small></div>
        {row.available && bounds && <button type="button" className="chip chip-solid cr-act" onClick={() => setOpen(true)}>{kosgeb ? 'Başvur' : 'Kredi al'}</button>}
      </div>
      {row.available ? <>
        <dl className="cr-facts">
          <div><dt>Limit</dt><dd>{tl(row.limit)}</dd></div>
          <div><dt>Faiz</dt><dd>{productRateText(row)}</dd></div>
        </dl>
        {row.floorBound && <small className="cr-terms-line">{RATE_FLOOR_TEXT}</small>}
        <small className="cr-terms-line">{productTermsText(row)}</small>
        {kosgeb && <small className="cr-terms-line">{kosgebLine(row)}</small>}
      </> : <>
        <p className="cr-why">{row.why}</p>
        {kosgeb && <small className="cr-terms-line">{kosgebLine(row)}</small>}
      </>}
      {open && bounds && <LoanSheet row={row} bounds={bounds} enabled={enabled} lockNote={lockNote} dispatch={dispatch} onClose={() => setOpen(false)} />}
    </li>
  )
}

/** KOBİ and KOSGEB (the investment loan lives inside the building card). Each shows its limit, rate and terms, or why not. */
export function Products({ products, seed, month, enabled, lockNote, dispatch }: { products: ProductRow[]; seed: number; month: number; enabled: boolean; lockNote: string | null; dispatch: Dispatch }) {
  return (
    <ul className="cr-list">
      {products.filter((row) => row.id !== 'invest').map((row) => (
        <ProductCard key={row.id} row={row} bounds={loanBounds(row, seed, month)} enabled={enabled} lockNote={lockNote} dispatch={dispatch} />
      ))}
    </ul>
  )
}
