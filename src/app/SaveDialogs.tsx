import type { GameState } from '../game'
import Dialog from './Dialog'
import type { PendingImport } from './useSaveFlows'

/** The save could not be read: the old bytes stay until the player loads a backup or starts over. */
export function RecoveryCallout({ importMessage, onUpload, onFresh }: { importMessage: string; onUpload: () => void; onFresh: () => void }) {
  return (
    <div className="recovery-callout" role="alert">
      <strong>Kayıt yüklenemedi</strong>
      <p>Eski veriler korunuyor. Yedeğini yükleyebilir veya açıkça yeni oyun başlatabilirsin.</p>
      {importMessage && <p className="import-error" role="status">{importMessage}</p>}
      <button className="secondary-button" onClick={onUpload}>Yedeği yükle</button>
      <button className="danger-button" onClick={onFresh}>Eski kaydı sil ve yeni oyun başlat</button>
    </div>
  )
}

/** Confirms a validated backup before it replaces the current game. */
export function ImportDialog({ state, pending, onApply, onCancel }: { state: GameState; pending: PendingImport; onApply: () => void; onCancel: () => void }) {
  return (
    <Dialog className="sheet event-sheet" role="alertdialog" label="Yedeği yükle" backdropClass="sheet-backdrop event-backdrop" onClose={onCancel}>
      <div className="event-head"><span className="eyebrow">YEDEK</span><h2>Bu yedek yüklensin mi?</h2></div>
      <div className="sheet-body">
        <p className="event-body">
          Yedekteki oyun: {pending.state.profile?.companyName ?? 'kurulum'}, {pending.state.month}. ay.
          {state.profile ? ` Şu anki oyunun (${state.profile.companyName}, ${state.month}. ay) ve bu cihazdaki ay başı kayıtları yedektekilerle değişir; bu geri alınamaz.` : ''}
        </p>
        <div className="event-choices">
          <button type="button" className="event-choice" data-autofocus onClick={onApply}><strong>Yedeği yükle</strong></button>
          <button type="button" className="event-choice" onClick={onCancel}><strong>Vazgeç</strong><ul><li>Şu anki oyun olduğu gibi kalır</li></ul></button>
        </div>
      </div>
    </Dialog>
  )
}

/** Another tab or the home-screen app wrote the save; this window stopped saving. */
export function StaleTabDialog() {
  return (
    <Dialog className="sheet event-sheet" role="alertdialog" label="Oyun başka pencerede ilerledi" backdropClass="sheet-backdrop event-backdrop">
      <div className="event-head"><span className="eyebrow">KAYIT</span><h2>Oyun başka bir pencerede ilerledi</h2></div>
      <div className="sheet-body">
        <p className="event-body">Bu oyun başka bir sekmede ya da ana ekran uygulamasında oynandı. Daha yeni ayların üzerine yazmamak için bu pencere artık kaydetmiyor.</p>
        <div className="event-choices">
          <button type="button" className="event-choice" data-autofocus onClick={() => window.location.reload()}><strong>Güncel kaydı aç</strong></button>
        </div>
      </div>
    </Dialog>
  )
}
