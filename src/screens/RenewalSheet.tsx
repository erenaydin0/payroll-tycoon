import Sheet from '../Sheet'
import { clientFee, catalogEntry, portfolioMonth, raisedClient, type Portfolio, type PortfolioClient } from '../portfolio'
import { priceIndex } from '../inflation'
import { activePrepayment, refundablePrepayment } from '../portfolio/prepayment'
import { RENEWAL_RAISE, renewalOffer, type RenewalChoice } from '../portfolio/renewal'
import { tl } from '../format'
import type { GameState } from '../game'
import { clientTalks, tableView } from '../sales/view'
import { useSales, type SalesDispatch } from './sales/useSales'
import { SheetNote } from '../app/SheetNote'
import type { Wallet } from '../account/wallet'
import './sales/sales.css'

type Props = { state: GameState; wallet: Wallet; dispatch: SalesDispatch; onTable: () => void; pf: Portfolio; client: PortfolioClient; remaining: number; onChoose: (choice: RenewalChoice) => void; onClose: () => void }

export default function RenewalSheet({ state, wallet, dispatch, onTable, pf, client, remaining, onChoose, onClose }: Props) {
  const { note, run } = useSales(state, wallet, dispatch)
  const talk = clientTalks(state).some((t) => t.id === client.id)
  const seated = tableView(state)?.id === client.id
  const name = catalogEntry(client.id)?.name ?? client.id
  const fee = clientFee(client)
  const prepaid = activePrepayment(pf, client.id)
  const refund = refundablePrepayment(pf, client.id)
  const { canRaise, rival } = renewalOffer(pf, client)
  // Renewing brings the fee up to this year's prices; the raise adds real percent on top.
  const index = priceIndex(pf.seed, portfolioMonth(pf))
  const kept = clientFee(raisedClient(client, 0, index))
  return (
    <Sheet title="Sözleşme yenileme" onClose={onClose}>
      <p className="event-body"><strong>{name}</strong> · Memnuniyet {client.loyalty}/100 · {tl(fee)}/ay</p>
      {remaining > 1 && <p className="screen-note">{remaining} müşteri yenileme bekliyor.</p>}
      {prepaid && <p className="screen-note">Devam edersen kalan {prepaid.remaining} peşin ödeme taksidi aynı tutarda kalır.</p>}
      <div className="event-choices">
        {(talk || seated) && <button type="button" className="event-choice sl-talk" onClick={() => { if (seated || run({ type: 'OPEN_TABLE', id: client.id })) onTable() }}>
          <strong>{seated ? 'Masaya dön' : 'Masada pazarlık et'}</strong>
          <ul><li>Kartlarla konuş: bu yılın fiyatına zam ya da zamsız yenileme senin elinde.</li></ul>
        </button>}
        {rival ? <>
          <button type="button" className="event-choice" onClick={() => onChoose('match')}>
            <strong>Rakip teklifini karşıla</strong>
            <ul><li>{rival.name} · Bu aya özel %{rival.percent} indirim ({tl(rival.amount)})</li></ul>
          </button>
          <button type="button" className="event-choice" onClick={() => onChoose('leave')}><strong>Sözleşmeyi sonlandır</strong><ul><li>{refund > 0 ? `Ön ödeme iadesi: ${tl(refund)}` : 'Müşteri ayrılır'}</li></ul></button>
        </> : <>
          <button type="button" className="event-choice" onClick={() => onChoose('keep')}><strong>Bu yılın fiyatıyla yenile</strong><ul><li>{tl(kept)}/ay{prepaid ? ' · peşin dönem bitince' : ''}</li></ul></button>
          {canRaise && <button type="button" className="event-choice" onClick={() => onChoose('raise')}>
            <strong>Bu yılın fiyatına ek %{RENEWAL_RAISE} zamla yenile</strong>
            <ul><li>{tl(clientFee(raisedClient(client, RENEWAL_RAISE, index)))}/ay{prepaid ? ' · peşin dönem bitince' : ''}</li></ul>
          </button>}
        </>}
      </div>
      <SheetNote note={note} />
    </Sheet>
  )
}
