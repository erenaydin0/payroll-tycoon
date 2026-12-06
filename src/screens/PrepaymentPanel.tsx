import { useState } from 'react'
import Sheet from '../Sheet'
import type { GameAction } from '../game'
import { clientFee, catalogEntry, type Portfolio } from '../portfolio'
import { activePrepayment, PREPAY_DISCOUNT, PREPAY_MIN_LOYALTY, PREPAY_MONTHS, prepayInstallment, prepaymentUnavailable, refundablePrepayment } from '../portfolio/prepayment'
import { tl } from '../format'

type Props = { pf: Portfolio; month: number; open: boolean; dispatch: (action: GameAction) => void }

export default function PrepaymentPanel({ pf, month, open, dispatch }: Props) {
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const balance = pf.clients.reduce((sum, client) => sum + refundablePrepayment(pf, client.id), 0)
  const available = pf.clients.filter((client) => open && !prepaymentUnavailable(pf, client, month)).length

  return <>
    <button type="button" className="row-button january-link" onClick={() => setShow(true)}>
      Peşin tahsilat <span className="tag">{balance ? `${tl(balance)} kullanılmamış` : `${available} uygun müşteri`}</span>
    </button>
    {show && <Sheet title="Peşin tahsilat" onClose={() => { setShow(false); setPending(null) }}>
      <p className="sheet-note">Memnuniyeti en az {PREPAY_MIN_LOYALTY} olan müşteriye ay başında %{PREPAY_DISCOUNT} indirimle {PREPAY_MONTHS} aylık teklif ver. Ödeme hemen kasaya girer. Kalan hizmet bedeli ayrılıkta iade edilir. Her müşteriye 12 ayda bir teklif verilebilir.</p>
      <ul className="management-list prepayment-list">
        {pf.clients.map((client) => {
          const name = catalogEntry(client.id)?.name ?? client.id
          const term = activePrepayment(pf, client.id)
          const amount = term ? prepayInstallment(term.baseFee) : prepayInstallment(clientFee(client))
          const reason = open ? prepaymentUnavailable(pf, client, month) : 'Teklif ay başında yapılır.'
          return <li key={client.id}>
            <div><strong>{name}</strong>
              <small>{term ? `${term.remaining} ay kaldı · ${tl(amount)}/ay` : `Memnuniyet ${client.loyalty}/100 · ${tl(amount * PREPAY_MONTHS)} peşin`}</small>
              <small>{term ? `Kullanılmamış bakiye ${tl(refundablePrepayment(pf, client.id))}` : reason}</small>
            </div>
            {!term && !reason && (pending === client.id
              ? <div>
                <button type="button" className="chip chip-solid" onClick={() => { dispatch({ type: 'OFFER_PREPAYMENT', clientId: client.id }); setPending(null) }}>Onayla</button>
                <button type="button" className="chip" onClick={() => setPending(null)}>Vazgeç</button>
              </div>
              : <button type="button" className="chip" aria-label={`${name} için peşin ödeme teklif et`} onClick={() => setPending(client.id)}>Teklif et</button>)}
          </li>
        })}
      </ul>
    </Sheet>}
  </>
}
