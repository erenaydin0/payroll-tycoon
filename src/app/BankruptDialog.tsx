import type { GameState } from '../game'
import { OFFICE_NAMES, type Portfolio } from '../portfolio'
import { RestoreList, type RestoreOption } from '../screens/ProfileScreen'
import Dialog from './Dialog'

export type BankruptView = 'choices' | 'restore' | 'fresh'

type Props = {
  state: GameState
  pf: Portfolio
  view: BankruptView
  onView: (view: BankruptView) => void
  restoreOptions: RestoreOption[]
  onRestore: (index: number) => void
  onUpload: () => void
  onFresh: () => void
}

/** Game over: go back to a month start, load a backup or start again. */
export default function BankruptDialog({ state, pf, view, onView, restoreOptions, onRestore, onUpload, onFresh }: Props) {
  return (
    <Dialog className="sheet event-sheet" role="alertdialog" label="İflas" backdropClass="sheet-backdrop event-backdrop">
        <div className="event-head"><span className="eyebrow">OYUN BİTTİ</span><h2>Şirket iflas etti</h2></div>
        <div className="sheet-body">
          <p className="event-body">Üç ay üst üste eksi bakiyeyle kapattın; bankalar kredi vermedi, çalışanlar maaşlarını alamadı. {state.profile?.companyName ?? 'Şirket'} {state.month - 1} ay ayakta kaldı, ulaştığın ofis: {OFFICE_NAMES[pf.level]}.</p>
          {view === 'restore' ? (
            <>
              <RestoreList state={state} options={restoreOptions} onRestore={onRestore} />
              <button type="button" className="secondary-button" onClick={() => onView('choices')}>Geri</button>
            </>
          ) : view === 'fresh' ? (
            <div className="confirm-box" role="group" aria-label="Yeni oyun onayı">
              <p>Bu şirket ve kayıtlı {restoreOptions.length} ay başı silinir. Önceki bir aya dönmek ya da önce yedek indirmek istemediğine emin misin?</p>
              <button type="button" className="danger-button" onClick={onFresh}>Evet, sil ve baştan başla</button>
              <button type="button" className="secondary-button" onClick={() => onView('choices')}>Vazgeç</button>
            </div>
          ) : (
            <div className="event-choices">
              {restoreOptions.length > 0 && <button type="button" className="event-choice" onClick={() => onView('restore')}><strong>Önceki bir aya dön</strong><ul><li>Kayıtlı {restoreOptions.length} ay başından birinden yeniden dene</li></ul></button>}
              <button type="button" className="event-choice" onClick={onUpload}><strong>Yedeği yükle</strong><ul><li>Daha önce indirdiğin bir kayıtla devam et</li></ul></button>
              <button type="button" className="event-choice" onClick={() => onView('fresh')}><strong>Yeni oyun başlat</strong><ul><li>Sıfırdan, yeni bir garaj ofisle</li></ul></button>
            </div>
          )}
        </div>
    </Dialog>
  )
}
