/**
 * The purchase flow against the test store (testPurchases.ts) and an in-memory disk: grant before finish, every
 * receipt credited once (double callback, restart before finish, restore after purchase, two tabs), nothing without
 * a receipt, crash recovery at boot, restore of non-consumables only.
 */
import { describe, expect, it } from 'vitest'
import type { Product, Purchases, Receipt } from '../platform/purchases'
import { createTestPurchases } from '../platform/testPurchases'
import type { SaveStorage } from '../save'
import { STORE_PRODUCTS, storeProduct } from '../account/products'
import { shopRows } from '../account/storeView'
import { emptyWallet, hasVip, type GrantMode, type Wallet } from '../account/wallet'
import { WALLET_STORAGE_KEY, loadWallet } from '../account/walletStore'
import { STORE_TEXT, buyProduct, createWalletGrant, restorePurchases, settlePendingPurchases, type StoreDeps } from './storeFlow'

const T0 = Date.UTC(2026, 11, 8, 12)
const catalogue: Product[] = STORE_PRODUCTS.map((p) => ({ id: p.id, kind: p.storeType, title: p.title, description: p.text, priceText: p.referencePrice }))
const packKase = (id: string) => storeProduct(id)!.kase + storeProduct(id)!.bonus

function disk(): SaveStorage & { values: Map<string, string>; failing: boolean } {
  const d = {
    values: new Map<string, string>(),
    failing: false,
    getItem: (key: string) => d.values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (d.failing && key === WALLET_STORAGE_KEY) throw new Error('disk full')
      d.values.set(key, value)
    },
  }
  return d
}

/** One app instance: its in-memory wallet, the shared disk and the store (the store's own receipts survive restarts). */
function app(shared: ReturnType<typeof disk>, store: Purchases, start?: Wallet) {
  let wallet = start ?? loadWallet(shared).wallet
  const published: { receipt: Receipt; mode: GrantMode }[] = []
  const finished: string[] = []
  const purchases: Purchases = { ...store, finish: async (id) => { finished.push(id); await store.finish(id) } }
  const deps: StoreDeps = {
    purchases,
    grant: createWalletGrant({
      storage: shared,
      flush: async () => {},
      current: () => wallet,
      publish: (receipt, mode) => { published.push({ receipt, mode }); wallet = loadWallet(shared).wallet },
    }),
  }
  return { deps, published, finished, wallet: () => wallet }
}

function testStore(confirm = async () => true, receipts = new Map<string, string>()) {
  let clock = T0
  return createTestPurchases({ catalogue: () => catalogue, storage: { getItem: (k) => receipts.get(k) ?? null, setItem: (k, v) => { receipts.set(k, v) } }, confirm, now: () => (clock += 1000) })
}

describe('buying', () => {
  it('a Kaşe pack: credited once, written before the store is told, then finished', async () => {
    const shared = disk()
    const store = testStore()
    const a = app(shared, store)
    const out = await buyProduct('kase_medium', a.wallet(), a.deps)
    expect(out).toMatchObject({ status: 'granted', productId: 'kase_medium', kase: packKase('kase_medium'), message: `+${packKase('kase_medium')} Kaşe eklendi.` })
    expect(loadWallet(shared).wallet.balance).toBe(packKase('kase_medium'))
    expect(a.finished).toHaveLength(1)
    expect(await store.pending()).toEqual([])
    // Buying it again is a new receipt: consumables stack.
    await buyProduct('kase_medium', a.wallet(), a.deps)
    expect(loadWallet(shared).wallet.balance).toBe(2 * packKase('kase_medium'))
  })

  it('cancelled, failed, pending and unknown purchases change nothing and say why', async () => {
    const shared = disk()
    const cancel = app(shared, testStore(async () => false))
    expect(await buyProduct('kase_small', emptyWallet(), cancel.deps)).toEqual({ status: 'cancelled', message: STORE_TEXT.cancelled })
    const fails: Purchases = { ...testStore(), buy: async () => ({ status: 'failed', reason: 'Kart reddedildi.' }) }
    expect(await buyProduct('kase_small', emptyWallet(), app(shared, fails).deps)).toEqual({ status: 'failed', message: 'Kart reddedildi.' })
    const waits: Purchases = { ...testStore(), buy: async () => ({ status: 'pending' }) }
    expect(await buyProduct('kase_small', emptyWallet(), app(shared, waits).deps)).toEqual({ status: 'pending', message: STORE_TEXT.pending })
    const throws: Purchases = { ...testStore(), buy: async () => { throw new Error('plugin') } }
    expect(await buyProduct('kase_small', emptyWallet(), app(shared, throws).deps)).toEqual({ status: 'failed', message: STORE_TEXT.failed })
    const empty: Purchases = { ...testStore(), products: async () => [] }
    expect(await buyProduct('kase_small', emptyWallet(), app(shared, empty).deps)).toEqual({ status: 'unavailable', message: STORE_TEXT.unavailable })
    expect(await buyProduct('tl_bag', emptyWallet(), cancel.deps)).toEqual({ status: 'unavailable', message: STORE_TEXT.unavailable })
    expect(shared.values.has(WALLET_STORAGE_KEY)).toBe(false)
  })

  it('VIP: owned on the account, 450 Kaşe once; a second buy is refused before the store sheet', async () => {
    const shared = disk()
    const a = app(shared, testStore())
    const out = await buyProduct('vip', a.wallet(), a.deps)
    expect(out).toMatchObject({ status: 'granted', kase: 450, message: 'VIP açıldı. +450 Kaşe' })
    expect(hasVip(loadWallet(shared).wallet)).toBe(true)
    expect(await buyProduct('vip', a.wallet(), a.deps)).toEqual({ status: 'owned', message: STORE_TEXT.owned })
    expect(shopRows(a.wallet(), catalogue).find((r) => r.id === 'vip')).toMatchObject({ owned: true, available: false, reason: 'Sende var.' })
  })

  it('a grant that cannot be written is not finished: the store keeps it for the next start', async () => {
    const shared = disk()
    shared.failing = true
    const store = testStore()
    const a = app(shared, store)
    expect(await buyProduct('kase_small', a.wallet(), a.deps)).toEqual({ status: 'unsaved', message: STORE_TEXT.unsaved })
    expect(a.finished).toEqual([])
    expect(await store.pending()).toHaveLength(1)
    // Next start, the disk works again: granted once.
    shared.failing = false
    const b = app(shared, store)
    const done = await settlePendingPurchases(b.deps)
    expect(done.map((d) => d.outcome.status)).toEqual(['granted'])
    expect(loadWallet(shared).wallet.balance).toBe(packKase('kase_small'))
    expect(await store.pending()).toEqual([])
  })
})

describe('idempotent grants', () => {
  it('a double callback of the same receipt credits once', async () => {
    const shared = disk()
    const a = app(shared, testStore())
    const receipt: Receipt = { productId: 'kase_large', transactionId: 'tx-1', purchasedAt: T0 }
    const [first, second] = await Promise.all([a.deps.grant(receipt, 'purchase'), a.deps.grant(receipt, 'purchase')])
    expect([first.status, second.status].sort()).toEqual(['duplicate', 'granted'])
    expect(loadWallet(shared).wallet.balance).toBe(packKase('kase_large'))
    expect(a.published).toHaveLength(1)
  })

  it('killed after the grant, before finish: the restart finishes it without crediting again', async () => {
    const shared = disk()
    const store = testStore()
    const a = app(shared, store)
    const neverFinish: StoreDeps = { ...a.deps, purchases: { ...a.deps.purchases, finish: async () => { throw new Error('killed') } } }
    await buyProduct('kase_small', a.wallet(), neverFinish).catch(() => {})
    expect(loadWallet(shared).wallet.balance).toBe(packKase('kase_small'))
    expect(await store.pending()).toHaveLength(1)
    const b = app(shared, store)
    expect((await settlePendingPurchases(b.deps)).map((d) => d.outcome.status)).toEqual(['duplicate'])
    expect(b.finished).toHaveLength(1)
    expect(loadWallet(shared).wallet.balance).toBe(packKase('kase_small'))
    expect(await store.pending()).toEqual([])
  })

  it('killed after payment, before the grant: the boot step grants it once (starter pack and VIP with their Kaşe)', async () => {
    const shared = disk()
    const store = testStore()
    await store.buy('starter_pack') // paid, the app died before granting
    await store.buy('vip')
    const b = app(shared, store)
    await settlePendingPurchases(b.deps)
    const w = loadWallet(shared).wallet
    expect([w.balance, w.iap]).toEqual([packKase('starter_pack') + packKase('vip'), ['starter_pack', 'vip']])
    expect(await settlePendingPurchases(app(shared, store).deps)).toEqual([]) // nothing left
  })

  it('two tabs: the second one sees the receipt on disk and does not credit it', async () => {
    const shared = disk()
    const store = testStore()
    const receipt: Receipt = { productId: 'kase_huge', transactionId: 'tx-9', purchasedAt: T0 }
    const tabA = app(shared, store, emptyWallet())
    const tabB = app(shared, store, emptyWallet()) // opened before the grant: its memory has no receipt
    expect((await tabA.deps.grant(receipt, 'purchase')).status).toBe('granted')
    expect((await tabB.deps.grant(receipt, 'purchase')).status).toBe('duplicate')
    expect(tabB.published).toEqual([])
    expect(loadWallet(shared).wallet.balance).toBe(packKase('kase_huge'))
  })

  it('no receipt, no grant: a receipt for an unknown product or an empty id is refused and not finished', async () => {
    const shared = disk()
    const a = app(shared, testStore())
    expect(await a.deps.grant({ productId: 'cash_100k', transactionId: 'tx-x', purchasedAt: T0 }, 'purchase')).toMatchObject({ status: 'refused', code: 'UNKNOWN_PRODUCT', stored: false })
    expect(await a.deps.grant({ productId: 'kase_small', transactionId: '', purchasedAt: T0 }, 'purchase')).toMatchObject({ status: 'refused', code: 'BAD_RECEIPT', stored: false })
    expect(shared.values.has(WALLET_STORAGE_KEY)).toBe(false)
  })
})

describe('restore', () => {
  it('a new device: VIP and the starter pack come back as ownership; no Kaşe, consumed packs never', async () => {
    const receipts = new Map<string, string>()
    const store = testStore(undefined, receipts)
    const first = app(disk(), store)
    for (const id of ['starter_pack', 'vip', 'kase_large']) await buyProduct(id, first.wallet(), first.deps)
    const device2 = disk()
    const b = app(device2, testStore(undefined, receipts))
    const out = await restorePurchases(b.deps)
    expect(out).toEqual({ status: 'restored', productIds: ['starter_pack', 'vip'], message: 'Geri yüklendi: Çaycı Başlangıç Paketi, Reklamsız Ofis VIP.' })
    const w = loadWallet(device2).wallet
    expect([w.balance, w.iap.slice().sort(), hasVip(w)]).toEqual([0, ['starter_pack', 'vip'], true])
    expect(b.published.every((p) => p.mode === 'restore')).toBe(true)
    // Restoring again finds nothing new.
    expect(await restorePurchases(b.deps)).toEqual({ status: 'nothing', message: STORE_TEXT.restoreNone })
  })

  it('restore after the purchase on the same device changes nothing', async () => {
    const shared = disk()
    const a = app(shared, testStore())
    await buyProduct('vip', a.wallet(), a.deps)
    const before = loadWallet(shared).wallet
    expect(await restorePurchases(a.deps)).toEqual({ status: 'nothing', message: STORE_TEXT.restoreNone })
    expect(loadWallet(shared).wallet).toEqual(before)
  })

  it('a store that hands back a consumable on restore does not re-credit it; a failing restore says so', async () => {
    const shared = disk()
    const odd: Purchases = { ...testStore(), restore: async () => [{ productId: 'kase_huge', transactionId: 'old-1', purchasedAt: T0 }] }
    expect((await restorePurchases(app(shared, odd).deps)).status).toBe('nothing')
    expect(loadWallet(shared).wallet.balance).toBe(0)
    const broken: Purchases = { ...testStore(), restore: async () => { throw new Error('offline') } }
    expect(await restorePurchases(app(shared, broken).deps)).toEqual({ status: 'failed', message: STORE_TEXT.restoreFailed })
  })

  it('restore settles an unfinished VIP purchase first, so its Kaşe is not lost to a restore grant', async () => {
    const shared = disk()
    const store = testStore()
    await store.buy('vip') // paid, never granted
    const a = app(shared, store)
    expect((await restorePurchases(a.deps)).status).toBe('nothing') // already granted by the pending step
    expect(loadWallet(shared).wallet.balance).toBe(packKase('vip'))
  })
})

describe('shop rows', () => {
  it('prices come from the store; loading, missing and owned rows say why they cannot be bought', () => {
    expect(shopRows(emptyWallet(), null).every((r) => r.reason === 'Fiyatlar yükleniyor.' && r.priceLabel === null)).toBe(true)
    const rows = shopRows(emptyWallet(), catalogue.filter((p) => p.id !== 'kase_huge'))
    expect(rows.find((r) => r.id === 'kase_medium')).toEqual({ id: 'kase_medium', kind: 'kase', title: 'Kaşe Kesesi', text: storeProduct('kase_medium')!.text, kase: 300, bonus: 30, priceLabel: '119,99 TL', owned: false, available: true, reason: null })
    expect(rows.find((r) => r.id === 'kase_small')).not.toHaveProperty('bonus')
    expect(rows.find((r) => r.id === 'kase_huge')).toMatchObject({ available: false, reason: 'Bu ürün şu an satın alınamıyor.' })
  })
})
