import { useState } from 'react'
import { tl } from '../format'
import type { GameAction } from '../game'
import {
  BUILDING_LOAN_MONTHS, FLOATING_HELP_TEXT, MOVE_UP_NOTE, RATE_FLOOR_TEXT, buildingQuote, paybackText, ratePercent, rentVersusUpkeep, saleView, type Financing,
} from '../game/creditView'
import type { BuildingOffer, LoanRow } from '../portfolio/credit'
import { BUILDING_TERMS_TEXT } from '../portfolio/credit'
import { DOWN_PAYMENT_PERCENT } from '../portfolio/creditRules'
import Sheet from '../Sheet'
import './credit.css'

type Dispatch = (action: GameAction) => void

function Facts({ offer }: { offer: BuildingOffer }) {
  const rent = rentVersusUpkeep(offer)
  return (
    <dl className="cr-facts">
      <div><dt>Kalkan kira (aylık)</dt><dd>{tl(rent.rent)}</dd></div>
      <div><dt>Bakım ve vergi (aylık)</dt><dd>{tl(rent.upkeep)}</dd></div>
      <div><dt>Aylık tasarruf</dt><dd className={rent.saving > 0 ? 'cr-saved' : 'is-neg'}>{tl(rent.saving)}</dd></div>
    </dl>
  )
}

/** The purchase: with the loan (fixed or floating rate) or with cash, and what each takes today and every month. */
function BuySheet({ offer, cash, enabled, initial, dispatch, onClose }: { offer: BuildingOffer; cash: number; enabled: boolean; initial: Financing; dispatch: Dispatch; onClose: () => void }) {
  const loanOk = offer.code === null
  const [financing, setFinancing] = useState<Financing>(initial === 'loan' && !loanOk ? 'cash' : initial)
  const [floating, setFloating] = useState(false)
  const quote = buildingQuote(offer, financing, floating, cash)
  const submit = () => {
    dispatch({ type: 'BUY_BUILDING', financing, ...(financing === 'loan' ? { floating } : {}) })
    onClose()
  }
  return (
    <Sheet title="Ofis binasını al" onClose={onClose} footer={
      <button type="button" className="primary-button" disabled={!enabled || !quote.affordable} onClick={submit}>Satın al · bugün {tl(quote.cashNow)}</button>
    }>
      <p className="cr-note">{BUILDING_TERMS_TEXT}</p>
      <h4 className="cr-sub">Ödeme şekli</h4>
      <div className="cr-terms" role="radiogroup" aria-label="Ödeme şekli">
        <button type="button" role="radio" aria-checked={financing === 'loan'} disabled={!loanOk} className={`cr-term${financing === 'loan' ? ' is-on' : ''}`} onClick={() => setFinancing('loan')}>Krediyle</button>
        <button type="button" role="radio" aria-checked={financing === 'cash'} className={`cr-term${financing === 'cash' ? ' is-on' : ''}`} onClick={() => setFinancing('cash')}>Peşin</button>
      </div>
      {!loanOk && <p className="cr-warning" role="note">{offer.why}</p>}
      {financing === 'loan' && <>
        <h4 className="cr-sub">Faiz türü</h4>
        <div className="cr-terms" role="radiogroup" aria-label="Faiz türü">
          <button type="button" role="radio" aria-checked={!floating} className={`cr-term${!floating ? ' is-on' : ''}`} onClick={() => setFloating(false)}>Sabit {ratePercent(offer.rate)}</button>
          <button type="button" role="radio" aria-checked={floating} className={`cr-term${floating ? ' is-on' : ''}`} onClick={() => setFloating(true)}>Değişken {ratePercent(offer.floatingRate)}</button>
        </div>
        <p className="cr-note">{floating ? FLOATING_HELP_TEXT : 'Sabit faiz imzadaki oranda kalır.'}</p>
        {offer.floorBound && <p className="cr-note">{RATE_FLOOR_TEXT}</p>}
      </>}
      <dl className="cr-facts">
        {financing === 'loan'
          ? <><div><dt>Bina fiyatı</dt><dd>{tl(offer.value)}</dd></div><div><dt>Peşinat</dt><dd>{tl(quote.down)}</dd></div><div><dt>Kredi</dt><dd>{tl(quote.loan)}</dd></div></>
          : <div><dt>Bina bedeli</dt><dd>{tl(quote.down)}</dd></div>}
        <div><dt>Tapu masrafı</dt><dd>{tl(quote.fee)}</dd></div>
        <div><dt>Bugün kasadan çıkan</dt><dd>{tl(quote.cashNow)}</dd></div>
        {financing === 'loan' && <>
          <div><dt>Aylık taksit</dt><dd>{tl(quote.instalment)} × {BUILDING_LOAN_MONTHS} ay</dd></div>
          <div><dt>Toplam faiz</dt><dd>{tl(quote.interest)}</dd></div>
        </>}
      </dl>
      <Facts offer={offer} />
      <p className="cr-quote">{paybackText(offer)}</p>
      {quote.note && <p className="cr-warning" role="note">{quote.note}</p>}
    </Sheet>
  )
}

/** The sale: what it costs, which loan it closes and what reaches the cash. Behind a confirmation. */
function SellSheet({ offer, loans, enabled, dispatch, onClose }: { offer: BuildingOffer; loans: LoanRow[]; enabled: boolean; dispatch: Dispatch; onClose: () => void }) {
  const sale = saleView(offer, loans)
  return (
    <Sheet title="Binayı sat" onClose={onClose} footer={
      <button type="button" className="danger-button" disabled={!enabled} onClick={() => { dispatch({ type: 'SELL_BUILDING' }); onClose() }}>Binayı sat · kasaya {tl(sale.cashIn)}</button>
    }>
      <dl className="cr-facts">
        <div><dt>Binanın bu yılki değeri</dt><dd>{tl(sale.value)}</dd></div>
        <div><dt>Satış masrafı</dt><dd className="is-neg">− {tl(sale.cost)}</dd></div>
        {sale.loanPaid > 0 && <div><dt>Yatırım kredisi kapanır</dt><dd className="is-neg">− {tl(sale.loanPaid)}</dd></div>}
        <div><dt>Kasaya giren</dt><dd>{tl(sale.cashIn)}</dd></div>
      </dl>
      <p className="cr-note">Satıştan sonra kira bu aydan yeniden ödenir. Satış masrafı geri alınmaz; bu yüzden binayı yalnızca gerçekten gerekiyorsa sat.</p>
      <p className="cr-note">{MOVE_UP_NOTE}</p>
    </Sheet>
  )
}

/** The building card of floors 4 and 5: the offer before buying, the building after. */
export function BuildingCard({ offer, loans, cash, enabled, dispatch }: { offer: BuildingOffer; loans: LoanRow[]; cash: number; enabled: boolean; dispatch: Dispatch }) {
  const [sheet, setSheet] = useState<'buy-loan' | 'buy-cash' | 'sell' | null>(null)
  const close = () => setSheet(null)
  if (offer.owned) {
    const sale = saleView(offer, loans)
    return (
      <section className="cr-card is-owned" aria-label="Ofis binası">
        <div className="cr-row-head">
          <div><strong>Bina senin</strong><small>{offer.since}. aydan beri · kira ödenmiyor</small></div>
          <button type="button" className="chip cr-act" onClick={() => setSheet('sell')}>Sat</button>
        </div>
        <dl className="cr-facts">
          <div><dt>Bu yılki değeri</dt><dd>{tl(offer.value)}</dd></div>
          <div><dt>Satış değeri</dt><dd>{tl(offer.saleValue)}</dd></div>
          <div><dt>Bakım ve vergi (aylık)</dt><dd>{tl(offer.upkeep)}</dd></div>
          <div><dt>Kasaya girecek</dt><dd>{tl(sale.cashIn)}</dd></div>
        </dl>
        <small className="cr-terms-line">{MOVE_UP_NOTE}</small>
        {sheet === 'sell' && <SellSheet offer={offer} loans={loans} enabled={enabled} dispatch={dispatch} onClose={close} />}
      </section>
    )
  }
  const loan = buildingQuote(offer, 'loan', false, cash)
  return (
    <section className="cr-card" aria-label="Ofis binası">
      <div className="cr-row-head"><div><strong>Ofis binasını satın al</strong><small>{offer.level}. kat · kira yerine kendi binan</small></div></div>
      <dl className="cr-facts">
        <div><dt>Fiyat</dt><dd>{tl(offer.value)}</dd></div>
        <div><dt>Peşinat (%{DOWN_PAYMENT_PERCENT})</dt><dd>{tl(offer.downPayment)}</dd></div>
        <div><dt>Tapu masrafı</dt><dd>{tl(offer.fee)}</dd></div>
        <div><dt>Kredi ({BUILDING_LOAN_MONTHS} ay)</dt><dd>{tl(offer.loan)}</dd></div>
        <div><dt>Aylık taksit (sabit)</dt><dd>{tl(loan.instalment)}</dd></div>
        <div><dt>Faiz</dt><dd>Sabit {ratePercent(offer.rate)} · değişken {ratePercent(offer.floatingRate)}</dd></div>
      </dl>
      {offer.floorBound && <small className="cr-terms-line">{RATE_FLOOR_TEXT}</small>}
      <Facts offer={offer} />
      <p className="cr-quote">{paybackText(offer)}</p>
      <small className="cr-terms-line">{BUILDING_TERMS_TEXT}</small>
      {offer.why && <p className="cr-why">{offer.why}</p>}
      <div className="cr-actions">
        <button type="button" className="chip chip-solid" disabled={!enabled || offer.code !== null} onClick={() => setSheet('buy-loan')}>Krediyle al</button>
        <button type="button" className="chip" disabled={!enabled} onClick={() => setSheet('buy-cash')}>Peşin al</button>
      </div>
      {(sheet === 'buy-loan' || sheet === 'buy-cash') && <BuySheet offer={offer} cash={cash} enabled={enabled} initial={sheet === 'buy-loan' ? 'loan' : 'cash'} dispatch={dispatch} onClose={close} />}
    </section>
  )
}
