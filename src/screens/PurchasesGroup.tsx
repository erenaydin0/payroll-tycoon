import { useState } from 'react'
import SwitchTrack from './SwitchTrack'
import type { AccountDispatch } from '../account/accountReducer'
import { RESTORE_LABEL, VIP_STATUS_TEXT, adPreferenceView, vipView } from '../account/storeView'
import type { Wallet } from '../account/wallet'
import { chooseAdPreference } from '../app/adPreference'
import { SheetNote, useNote } from '../app/SheetNote'
import { storeDeps } from '../app/storeApp'
import { restorePurchases } from '../app/storeFlow'
import { adConsent, adsEnabled, storeEnabled } from '../platform'
import '../app/shop.css'

/**
 * Profile, "Satın alımlar": the VIP status, "Satın alımları geri yükle" and the personalised-ads switch. Each part
 * shows only where it can work: no store, no restore button; no ad network, no ad switch. With nothing to show, the
 * group is not drawn at all.
 */
export default function PurchasesGroup({ wallet, dispatch }: { wallet: Wallet; dispatch: AccountDispatch }) {
  const [consent, setConsent] = useState(adConsent)
  const [busy, setBusy] = useState(false)
  const [note, show] = useNote()
  const store = storeEnabled()
  const ads = adsEnabled()
  const vip = vipView(wallet).owned
  const preference = adPreferenceView(consent)
  if (!store && !ads && !vip) return null

  const restore = async () => {
    if (busy) return
    setBusy(true)
    const outcome = await restorePurchases(storeDeps(dispatch))
    setBusy(false)
    show({ kind: outcome.status === 'restored' ? 'success' : outcome.status === 'nothing' ? 'info' : 'warning', message: outcome.message })
  }

  return (
    <>
      <h3 className="section-label">SATIN ALIMLAR</h3>
      <div className="stack purchases-group">
        {(store || vip) && <div className="status-line" role="note"><span><strong>VIP{vip && <span className="vip-mark">Sende</span>}</strong><small>{vip ? VIP_STATUS_TEXT.owned : VIP_STATUS_TEXT.none}</small></span></div>}
        {store && (
          <button type="button" className="row-button" disabled={busy} onClick={() => { void restore() }}>
            <span>{busy ? 'Bekle…' : RESTORE_LABEL}<small>VIP gibi kalıcı satın alımlarını geri getirir. Harcanan Kaşe geri verilmez.</small></span>
          </button>
        )}
        {ads && (
          <button type="button" className="row-button row-switch" role="switch" aria-checked={preference.on} onClick={() => setConsent(chooseAdPreference(!preference.on))}>
            <span>Reklam tercihi<small>{preference.note}</small></span><SwitchTrack on={preference.on} />
          </button>
        )}
        <SheetNote note={note} />
      </div>
    </>
  )
}
