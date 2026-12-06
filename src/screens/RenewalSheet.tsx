import Sheet from '../Sheet'
import { clientFee, catalogEntry, type Portfolio, type PortfolioClient } from '../portfolio'
import { activePrepayment, refundablePrepayment } from '../portfolio/prepayment'
import { RENEWAL_RAISE, renewalOffer, type RenewalChoice } from '../portfolio/renewal'
import { tl } from '../format'

type Props = { pf: Portfolio; client: PortfolioClient; remaining: number; onChoose: (choice: RenewalChoice) => void }

export default function RenewalSheet({ pf, client, remaining, onChoose }: Props) {
  const name = catalogEntry(client.id)?.name ?? client.id
  const fee = clientFee(client)
  const prepaid = activePrepayment(pf, client.id)
  const refund = refundablePrepayment(pf, client.id)
  const { canRaise, rival } = renewalOffer(pf, client)
  return (
    <Sheet title="Sözleşme yenileme">
      <p className="event-body"><strong>{name}</strong> · Memnuniyet {client.loyalty}/100 · {tl(fee)}/ay</p>
      {remaining > 1 && <p className="screen-note">{remaining} müşteri yenileme bekliyor.</p>}
      {prepaid && <p className="screen-note">Devam edersen kalan {prepaid.remaining} peşin ödeme taksidi aynı tutarda kalır.</p>}
      <div className="event-choices">
        {rival ? <>
          <button type="button" className="event-choice" onClick={() => onChoose('match')}>
            <strong>Rakip teklifini karşıla</strong>
            <ul><li>{rival.name} · Bu aya özel %{rival.percent} indirim ({tl(rival.amount)})</li></ul>
          </button>
          <button type="button" className="event-choice" onClick={() => onChoose('leave')}><strong>Sözleşmeyi sonlandır</strong><ul><li>{refund > 0 ? `Ön ödeme iadesi: ${tl(refund)}` : 'Müşteri ayrılır'}</li></ul></button>
        </> : <>
          <button type="button" className="event-choice" onClick={() => onChoose('keep')}><strong>Mevcut ücretle yenile</strong></button>
          {canRaise && <button type="button" className="event-choice" onClick={() => onChoose('raise')}>
            <strong>+%{RENEWAL_RAISE} zamla yenile</strong>
            <ul><li>{tl(clientFee({ ...client, raise: client.raise + RENEWAL_RAISE }))}/ay{prepaid ? ' · peşin dönem bitince' : ''}</li></ul>
          </button>}
        </>}
      </div>
    </Sheet>
  )
}
