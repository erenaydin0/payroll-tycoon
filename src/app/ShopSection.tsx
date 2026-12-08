import { useEffect, useState } from 'react'
import type { AccountDispatch } from '../account/accountReducer'
import { STORE_PRODUCT_IDS } from '../account/products'
import { RESTORE_LABEL, shopRows, vipView, type PricedProduct, type ShopRow } from '../account/storeView'
import type { Wallet } from '../account/wallet'
import { countText } from '../format'
import { purchases } from '../platform'
import { STORE_TEXT, buyProduct, restorePurchases, type PurchaseOutcome } from './storeFlow'
import { storeDeps } from './storeApp'
import { SheetNote, useNote, type NoteKind } from './SheetNote'
import './shop.css'

const OUTCOME_KIND: Record<PurchaseOutcome['status'], NoteKind> = {
  granted: 'success', duplicate: 'info', cancelled: 'info', pending: 'info', owned: 'info', busy: 'info', unavailable: 'warning', unsaved: 'warning', failed: 'warning',
}

type Props = { wallet: Wallet; dispatch: AccountDispatch }

/**
 * "Mağaza" in the Kaşe sheet: the starter pack while it is offered, the Kaşe packs, the VIP card and "Satın alımları
 * geri yükle". Rows come from shopRows / vipView; the price on a button is the store's own text. Loaded only when a
 * store is connected (KaseSheet), so a build without a store carries and shows none of it.
 */
export default function ShopSection({ wallet, dispatch }: Props) {
  const [products, setProducts] = useState<PricedProduct[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null) // a product id, or 'restore'
  const [held, setHeld] = useState<string[]>([]) // purchases waiting for approval (Ask to Buy)
  const [note, show] = useNote()

  useEffect(() => {
    let cancelled = false
    purchases.products([...STORE_PRODUCT_IDS]).then(
      (list) => { if (!cancelled) setProducts(list) },
      () => { if (!cancelled) setProducts([]) },
    )
    return () => { cancelled = true }
  }, [])

  const rows = shopRows(wallet, products)
  const vip = vipView(wallet)
  const vipRow = rows.find((row) => row.kind === 'vip')
  const packs = rows.filter((row) => row.kind !== 'vip' && !(row.kind === 'starter' && row.owned))

  const buy = async (id: string) => {
    if (busy) return
    setBusy(id)
    const outcome = await buyProduct(id, wallet, storeDeps(dispatch))
    setBusy(null)
    if (outcome.status === 'pending') setHeld((ids) => (ids.includes(id) ? ids : [...ids, id]))
    else if (outcome.status === 'granted' || outcome.status === 'duplicate') setHeld((ids) => ids.filter((held) => held !== id))
    show({ kind: OUTCOME_KIND[outcome.status], message: outcome.message })
  }

  const restore = async () => {
    if (busy) return
    setBusy('restore')
    const outcome = await restorePurchases(storeDeps(dispatch))
    setBusy(null)
    show({ kind: outcome.status === 'restored' ? 'success' : outcome.status === 'nothing' ? 'info' : 'warning', message: outcome.message })
  }

  const button = (row: ShopRow) => (
    <button type="button" className="chip chip-solid shop-buy" disabled={!row.available || busy !== null} aria-label={`${row.title}, ${row.priceLabel ?? 'fiyat yükleniyor'}`} onClick={() => { void buy(row.id) }}>
      {busy === row.id ? 'Bekle…' : row.priceLabel ?? '…'}
    </button>
  )
  // A line under a row only when something is worth saying: loading, missing, or a purchase waiting for approval.
  const hold = (row: ShopRow) => (held.includes(row.id) ? STORE_TEXT.pending : row.owned ? null : row.reason)

  return (
    <>
      <h3 className="section-label">MAĞAZA</h3>
      <ul className="shop-list">
        {packs.map((row) => (
          <li key={row.id} className="shop-row">
            <span>
              <strong>{row.title}</strong>
              <small>
                {row.kind === 'starter' ? row.text : <>{countText(row.kase)} Kaşe{row.bonus ? <b className="shop-bonus"> +{row.bonus} bonus</b> : null} · Süresi dolmaz</>}
              </small>
              {hold(row) && <small className="shop-hold">{hold(row)}</small>}
            </span>
            {button(row)}
          </li>
        ))}
      </ul>

      {vipRow && (
        <div className="shop-vip">
          <div className="shop-vip-head">
            <span><strong>{vipRow.title}</strong><small>{vip.owned ? 'Sende var. Süresi dolmaz.' : 'Tek seferlik, kalıcı.'}</small></span>
            {!vip.owned && button(vipRow)}
          </div>
          <ul className="shop-perks">
            {vip.perks.map((perk) => <li key={perk.title}><b>{perk.title}</b><small>{perk.text}</small></li>)}
          </ul>
          {!vip.owned && hold(vipRow) && <small className="shop-hold">{hold(vipRow)}</small>}
        </div>
      )}

      <button type="button" className="secondary-button shop-restore" disabled={busy !== null} onClick={() => { void restore() }}>{busy === 'restore' ? 'Bekle…' : RESTORE_LABEL}</button>
      <SheetNote note={note} />
    </>
  )
}
