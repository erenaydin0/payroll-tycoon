import { MONTH_CLOSING_NOTE } from '../game/timeView'
import { useState } from 'react'
import Sheet from '../Sheet'
import { HeartIcon, WalletIcon } from '../icons'
import { CalendarIcon, ChevronIcon, DownloadIcon, RefundIcon } from '../sheetIcons'
import type { GameAction } from '../game'
import { clientFee, catalogEntry, type Portfolio } from '../portfolio'
import { activePrepayment, PREPAY_DISCOUNT, PREPAY_INTERVAL, PREPAY_MIN_LOYALTY, PREPAY_MONTHS, prepayInstallment, prepaymentUnavailable, refundablePrepayment } from '../portfolio/prepayment'
import { tl } from '../format'

type Props = { pf: Portfolio; month: number; open: boolean; dispatch: (action: GameAction) => void }

export default function PrepaymentPanel({ pf, month, open, dispatch }: Props) {
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const balance = pf.clients.reduce((sum, client) => sum + refundablePrepayment(pf, client.id), 0)
  const available = pf.clients.filter((client) => open && !prepaymentUnavailable(pf, client, month)).length

  return <>
    <button type="button" className="row-button prepayment-trigger" aria-haspopup="dialog" onClick={() => setShow(true)}>
      <span><strong>Peşin tahsilat</strong><small>{balance ? `${tl(balance)} kullanılmamış` : `${available} uygun müşteri`}</small></span>
      <span className="tag">{available ? 'Teklif seç' : 'İncele'}<ChevronIcon /></span>
    </button>
    {show && <Sheet title="Peşin tahsilat" onClose={() => { setShow(false); setPending(null) }}>
      <section className="prepayment-terms" aria-label="Teklif koşulları">
        <div><span className="prepayment-icon is-incoming"><WalletIcon /></span><p><strong>{PREPAY_MONTHS} ay peşin, %{PREPAY_DISCOUNT} indirim</strong><small>Tutar teklif onaylanınca kasaya girer.</small></p></div>
        <div><span className="prepayment-icon"><HeartIcon /></span><p><strong>En az {PREPAY_MIN_LOYALTY}/100 memnuniyet</strong><small>Bu ayın bordrosu teslim edilmeden, müşteri başına {PREPAY_INTERVAL} ayda bir teklif.</small></p></div>
        <div><span className="prepayment-icon is-refund"><RefundIcon /></span><p><strong>Erken ayrılıkta iade</strong><small>Kullanılmayan hizmet bedeli kasadan çıkar.</small></p></div>
      </section>
      <ul className="prepayment-list" aria-label="Müşteriler">
        {pf.clients.map((client) => {
          const name = catalogEntry(client.id)?.name ?? client.id
          const term = activePrepayment(pf, client.id)
          const total = prepayInstallment(clientFee(client)) * PREPAY_MONTHS
          const reason = open ? prepaymentUnavailable(pf, client, month) : MONTH_CLOSING_NOTE
          const confirming = !term && !reason && pending === client.id
          return <li key={client.id}>
            <div className="prepayment-client">
              <strong>{name}</strong>
              <span className={`tag${term ? '' : reason ? ' prepayment-unavailable' : ' tag-ok'}`}>{term ? 'Aktif' : reason ? 'Uygun değil' : 'Teklife uygun'}</span>
            </div>
            {term ? <div className="prepayment-facts">
              <span><CalendarIcon />{term.remaining} ay kaldı</span>
              <span className="is-refund"><RefundIcon />Olası iade {tl(refundablePrepayment(pf, client.id))}</span>
            </div> : <>
              <div className="prepayment-facts">
                <span><HeartIcon />Memnuniyet {client.loyalty}/100</span>
                {!reason && <span className="is-incoming"><DownloadIcon />+{tl(total)} kasaya</span>}
              </div>
              {reason && <small className="prepayment-reason">{reason}</small>}
            </>}
            {!term && !reason && (confirming
              ? <div className="prepayment-actions">
                <button type="button" className="chip" onClick={() => setPending(null)}>Vazgeç</button>
                <button type="button" className="chip chip-solid" onClick={() => { dispatch({ type: 'OFFER_PREPAYMENT', clientId: client.id }); setPending(null) }}>Onayla</button>
              </div>
              : <div className="prepayment-actions"><button type="button" className="chip" aria-label={`${name} için peşin ödeme teklif et`} onClick={() => setPending(client.id)}>Teklif et</button></div>)}
          </li>
        })}
      </ul>
    </Sheet>}
  </>
}
