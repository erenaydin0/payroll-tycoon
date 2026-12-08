/** The shop rows, the VIP card and the ad-preference text (storeView.ts). */
import { describe, expect, it } from 'vitest'
import { STORE_PRODUCTS } from './products'
import { SHOP_LOADING, SHOP_MISSING, SHOP_OWNED, adPreferenceView, shopRows, vipView } from './storeView'
import { emptyWallet, walletReducer, type Wallet } from './wallet'

const priced = STORE_PRODUCTS.map((p) => ({ id: p.id, priceText: `₺${p.referencePrice}` }))

function owning(productId: string): Wallet {
  const r = walletReducer(emptyWallet(), { type: 'GRANT_PURCHASE', productId, transactionId: `t-${productId}`, mode: 'purchase' })
  if (!r.ok) throw new Error(productId)
  return r.wallet
}

describe('shopRows', () => {
  it('shows "Fiyatlar yükleniyor." with no price while the store has not answered', () => {
    for (const row of shopRows(emptyWallet(), null)) {
      expect(row.priceLabel).toBeNull()
      expect(row.available).toBe(false)
      expect(row.reason).toBe(SHOP_LOADING)
    }
  })

  it('uses only the store\'s own price text and keeps the bonus apart', () => {
    const rows = shopRows(emptyWallet(), priced)
    expect(rows.map((r) => r.priceLabel)).toEqual(priced.map((p) => p.priceText))
    expect(rows.find((r) => r.id === 'kase_medium')).toMatchObject({ kase: 300, bonus: 30, available: true })
    expect(rows.find((r) => r.id === 'kase_small')?.bonus).toBeUndefined()
  })

  it('marks a product the store does not list, and the owned non-consumables', () => {
    expect(shopRows(emptyWallet(), []).every((r) => r.reason === SHOP_MISSING)).toBe(true)
    const rows = shopRows(owning('vip'), priced)
    expect(rows.find((r) => r.id === 'vip')).toMatchObject({ owned: true, available: false, reason: SHOP_OWNED })
    expect(rows.find((r) => r.id === 'kase_small')?.owned).toBe(false)
  })
})

describe('vipView', () => {
  it('lists the perks and whether the wallet owns VIP', () => {
    expect(vipView(emptyWallet()).owned).toBe(false)
    expect(vipView(owning('vip')).owned).toBe(true)
    expect(vipView(emptyWallet()).perks.map((p) => p.title)).toContain('Ofis 24 saat çalışır')
  })
})

describe('adPreferenceView', () => {
  it('maps the three consent states and always says an ad still plays when the button is pressed', () => {
    expect(adPreferenceView('granted').on).toBe(true)
    expect(adPreferenceView('denied').on).toBe(false)
    expect(adPreferenceView('unknown').on).toBe(false)
    expect(adPreferenceView('unknown').note).toContain('Henüz sorulmadı')
    expect(adPreferenceView('denied').note).toContain('reklam görürsün')
    expect(adPreferenceView('unknown').note).toContain('reklam görürsün')
  })
})
