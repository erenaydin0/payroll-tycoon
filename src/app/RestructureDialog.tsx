import { tl } from '../format'
import type { GameAction } from '../game'
import { catalogEntry } from '../portfolio'
import { RESTRUCTURE_AFTER, RESTRUCTURE_MONTHS, RESTRUCTURE_REPUTATION, type RestructureNotice } from '../portfolio/restructuring'
import Dialog from './Dialog'
import './away.css'

/**
 * Three red month closes restructured the company. Told once, plainly: what happened and why, what it cost, the new
 * payment plan. A setback the player can recover from, not the end of the game.
 */
export default function RestructureDialog({ notice, dispatch }: { notice: RestructureNotice; dispatch: (action: GameAction) => void }) {
  const client = notice.clientId ? catalogEntry(notice.clientId)?.name ?? notice.clientId : null
  return (
    <Dialog className="sheet event-sheet restructure-notice" role="dialog" label="Şirket yeniden yapılandırıldı" backdropClass="sheet-backdrop event-backdrop">
      <div className="event-head"><span className="eyebrow">{notice.month}. AY</span><h2>Zor bir dönem: şirket yeniden yapılandırıldı</h2></div>
      <div className="sheet-body">
        <p className="event-body restructure-lead">{RESTRUCTURE_AFTER} ay üst üste eksiyle kapandı. Şirket kapanmadı: borcun {RESTRUCTURE_MONTHS} aya taksitlendi ve iş sürüyor. Bu bir geri adım, oyunun sonu değil.</p>
        <h3 className="section-label">KAYBETTİKLERİN</h3>
        <dl className="scene-facts">
          <div><dt>İtibar</dt><dd>−{RESTRUCTURE_REPUTATION} puan</dd></div>
          <div><dt>Ayrılan müşteri</dt><dd>{client ?? 'Yok'}</dd></div>
          <div><dt>Ayrılan çalışan</dt><dd>{notice.employeeName ?? 'Yok'}</dd></div>
        </dl>
        <h3 className="section-label">YENİ ÖDEME PLANI</h3>
        <dl className="scene-facts">
          <div><dt>Yapılandırılan borç</dt><dd>{tl(notice.debt)}</dd></div>
          {notice.loans !== undefined && <div><dt>Bunun içine katılan krediler</dt><dd>{tl(notice.loans)}</dd></div>}
          <div><dt>Aylık taksit</dt><dd>{tl(notice.instalment)} × {RESTRUCTURE_MONTHS} ay</dd></div>
        </dl>
        {notice.loans !== undefined && <p className="restructure-up">Açık kredilerinin kalan bakiyesi bu borca katıldı ve krediler kapandı; sahibi olduğun bina şirkette kalır. Borç bitene kadar yeni kredi verilmez.</p>}
        <p className="restructure-up">Taksit her ay sonunda kasadan kendiliğinden düşer. Yeni müşteri alıp giderleri kısarak toparlanabilirsin.</p>
        <button type="button" data-autofocus className="primary-button" onClick={() => dispatch({ type: 'ACK_RESTRUCTURE' })}>Devam et</button>
      </div>
    </Dialog>
  )
}
