import { tl } from '../format'
import type { GameAction } from '../game'
import { catalogEntry } from '../portfolio'
import { RESTRUCTURE_AFTER, RESTRUCTURE_MONTHS, RESTRUCTURE_REPUTATION, type RestructureNotice } from '../portfolio/restructuring'
import Dialog from './Dialog'

/** Three red month closes restructured the company; told once, the game goes on. */
export default function RestructureDialog({ notice, dispatch }: { notice: RestructureNotice; dispatch: (action: GameAction) => void }) {
  const client = notice.clientId ? catalogEntry(notice.clientId)?.name ?? notice.clientId : null
  return (
    <Dialog className="sheet event-sheet restructure-notice" role="dialog" label="Şirket yeniden yapılandırıldı" backdropClass="sheet-backdrop event-backdrop">
      <div className="event-head"><span className="eyebrow">{notice.month}. AY</span><h2>Şirket yeniden yapılandırıldı</h2></div>
      <div className="sheet-body">
        <p className="event-body">{RESTRUCTURE_AFTER} ay üst üste eksiyle kapandı. Şirket kapanmadı; borç taksitlendi ve iş sürüyor.</p>
        <dl className="scene-facts">
          <div><dt>Yapılandırılan borç</dt><dd>{tl(notice.debt)}</dd></div>
          <div><dt>Aylık taksit</dt><dd>{tl(notice.instalment)} × {RESTRUCTURE_MONTHS} ay, ay sonunda</dd></div>
          <div><dt>İtibar</dt><dd>−{RESTRUCTURE_REPUTATION}</dd></div>
          {client && <div><dt>Ayrılan müşteri</dt><dd>{client}</dd></div>}
          {notice.employeeName && <div><dt>Ayrılan çalışan</dt><dd>{notice.employeeName}</dd></div>}
        </dl>
        <button type="button" data-autofocus className="primary-button" onClick={() => dispatch({ type: 'ACK_RESTRUCTURE' })}>Anladım</button>
      </div>
    </Dialog>
  )
}
