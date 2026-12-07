import { describe, expect, it } from 'vitest'
import { noAds } from './ads'
import { NO_STORE_REASON, noPurchases, type Product } from './purchases'
import { createTestAds, startCountdown } from './testAds'
import { createTestPurchases, TEST_RECEIPTS_KEY } from './testPurchases'

describe('test ads', () => {
  it('rewards or dismisses as the presenter decides, and is available again afterwards', async () => {
    let answer: 'rewarded' | 'dismissed' = 'rewarded'
    const ads = createTestAds(async () => answer)
    expect(ads.isAvailable('x')).toBe(true)
    await expect(ads.show('x')).resolves.toBe('rewarded')
    answer = 'dismissed'
    await expect(ads.show('x')).resolves.toBe('dismissed')
    expect(ads.isAvailable('x')).toBe(true)
    await expect(ads.preload()).resolves.toBeUndefined()
  })

  it('is unavailable while an ad is showing and refuses a second one', async () => {
    let finish: (value: 'rewarded') => void = () => {}
    const ads = createTestAds(() => new Promise((resolve) => { finish = resolve }))
    const first = ads.show('a')
    expect(ads.isAvailable('a')).toBe(false)
    await expect(ads.show('b')).resolves.toBe('unavailable')
    finish('rewarded')
    await expect(first).resolves.toBe('rewarded')
    expect(ads.isAvailable('a')).toBe(true)
  })

  it('counts down once a second and calls onDone at zero only', () => {
    let tick: () => void = () => {}
    let stopped = false
    const seen: number[] = []
    let done = 0
    startCountdown(3, (callback) => { tick = callback; return () => { stopped = true } }, (remaining) => seen.push(remaining), () => { done += 1 })
    tick(); tick()
    expect(done).toBe(0)
    tick()
    expect(seen).toEqual([3, 2, 1, 0])
    expect(done).toBe(1)
    expect(stopped).toBe(true)
  })

  it('the default provider is never available and never rewards', async () => {
    expect(noAds.isAvailable('x')).toBe(false)
    await expect(noAds.show('x')).resolves.toBe('unavailable')
  })
})

const COINS: Product = { id: 'kase.small', kind: 'consumable', title: '100 Kaşe', description: 'Küçük paket', priceText: '₺49,99' }
const VIP: Product = { id: 'vip', kind: 'nonConsumable', title: 'VIP', description: 'Kalıcı', priceText: '₺199,99' }

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) } }
}

/** A "reload": a new provider over the same storage. */
function open(storage: ReturnType<typeof memoryStorage>, answers: boolean[] = [true], time = 1000) {
  let t = time
  return createTestPurchases({ catalogue: () => [COINS, VIP], storage, confirm: async () => answers.shift() ?? false, now: () => t++ })
}

describe('test purchases', () => {
  it('lists only the known products among the ids', async () => {
    const store = open(memoryStorage())
    await expect(store.products(['vip', 'nope'])).resolves.toEqual([VIP])
  })

  it('purchased: returns a receipt that stays pending until finished', async () => {
    const storage = memoryStorage()
    const store = open(storage)
    const result = await store.buy('kase.small')
    if (result.status !== 'purchased') throw new Error('expected a purchase')
    expect(result.receipt).toMatchObject({ productId: 'kase.small', purchasedAt: 1000 })
    await expect(store.pending()).resolves.toEqual([result.receipt])
    await store.finish(result.receipt.transactionId)
    await expect(store.pending()).resolves.toEqual([])
    await store.finish(result.receipt.transactionId) // twice is harmless
    await store.finish('unknown')
  })

  it('cancelled: no receipt', async () => {
    const storage = memoryStorage()
    const store = open(storage, [false])
    await expect(store.buy('kase.small')).resolves.toEqual({ status: 'cancelled' })
    await expect(store.pending()).resolves.toEqual([])
    expect(storage.data.has(TEST_RECEIPTS_KEY)).toBe(false)
  })

  it('an unfinished purchase comes back after a reload (crash between payment and grant)', async () => {
    const storage = memoryStorage()
    const result = await open(storage).buy('kase.small')
    if (result.status !== 'purchased') throw new Error('expected a purchase')
    const reloaded = open(storage)
    await expect(reloaded.pending()).resolves.toEqual([result.receipt])
    await reloaded.finish(result.receipt.transactionId)
    await expect(open(storage).pending()).resolves.toEqual([])
  })

  it('restore returns non-consumables only, across reloads, and blocks buying them twice', async () => {
    const storage = memoryStorage()
    const first = open(storage, [true, true, true])
    await first.buy('kase.small')
    const vip = await first.buy('vip')
    if (vip.status !== 'purchased') throw new Error('expected a purchase')
    const reloaded = open(storage)
    await expect(reloaded.restore()).resolves.toEqual([vip.receipt])
    await expect(reloaded.buy('vip')).resolves.toMatchObject({ status: 'failed' })
    // Consumables can be bought again.
    await expect(open(storage).buy('kase.small')).resolves.toMatchObject({ status: 'purchased' })
  })

  it('transaction ids are unique', async () => {
    const store = open(memoryStorage(), [true, true])
    const a = await store.buy('kase.small')
    const b = await store.buy('kase.small')
    if (a.status !== 'purchased' || b.status !== 'purchased') throw new Error('expected purchases')
    expect(a.receipt.transactionId).not.toBe(b.receipt.transactionId)
  })

  it('fails for an unknown product and ignores damaged storage', async () => {
    const store = open(memoryStorage({ [TEST_RECEIPTS_KEY]: '{not json' }))
    await expect(store.buy('nope')).resolves.toMatchObject({ status: 'failed' })
    await expect(store.pending()).resolves.toEqual([])
    await expect(open(memoryStorage({ [TEST_RECEIPTS_KEY]: '[1,{"productId":3}]' })).restore()).resolves.toEqual([])
  })

  it('the default provider sells nothing and fails with a reason', async () => {
    await expect(noPurchases.products(['vip'])).resolves.toEqual([])
    await expect(noPurchases.buy('vip')).resolves.toEqual({ status: 'failed', reason: NO_STORE_REASON })
    await expect(noPurchases.restore()).resolves.toEqual([])
    await expect(noPurchases.pending()).resolves.toEqual([])
  })
})
