import { describe, expect, it } from 'vitest'
import { ADS_ADAPTERS, chooseProviders, PURCHASE_ADAPTERS, type ProviderInputs } from './providers'

const NOTHING = { ads: [], purchases: [] }
const base: ProviderInputs = { native: false, testStore: false, registered: NOTHING }
const NONE = { kind: 'none' }
const TEST = { kind: 'test' }

describe('provider selection', () => {
  it('web dev: no notifications, test ads and test store', () => {
    expect(chooseProviders({ ...base, testStore: true })).toEqual({ notifications: 'none', ads: TEST, purchases: TEST })
  })

  it('web production: nothing at all', () => {
    expect(chooseProviders(base)).toEqual({ notifications: 'none', ads: NONE, purchases: NONE })
  })

  it('native production with nothing configured: real notifications, no ads, no store', () => {
    expect(chooseProviders({ ...base, native: true })).toEqual({ notifications: 'native', ads: NONE, purchases: NONE })
  })

  it('native production never picks the test providers, even with names configured that nobody registered', () => {
    const choices = chooseProviders({ ...base, native: true, adsProvider: 'admob', storeProvider: 'iap' })
    expect(choices.ads).toEqual(NONE)
    expect(choices.purchases).toEqual(NONE)
  })

  it('test mode (VITE_STORE_MODE=test) on a native build: test providers', () => {
    expect(chooseProviders({ ...base, native: true, testStore: true })).toEqual({ notifications: 'native', ads: TEST, purchases: TEST })
  })

  it('a registered adapter wins on native and is ignored on the web', () => {
    const inputs = { ...base, adsProvider: 'admob', storeProvider: 'iap', registered: { ads: ['admob'], purchases: ['iap'] } }
    expect(chooseProviders({ ...inputs, native: true, testStore: true })).toEqual({
      notifications: 'native', ads: { kind: 'adapter', name: 'admob' }, purchases: { kind: 'adapter', name: 'iap' },
    })
    expect(chooseProviders(inputs)).toEqual({ notifications: 'none', ads: NONE, purchases: NONE })
  })

  it('ads and the store are chosen independently', () => {
    const choices = chooseProviders({ ...base, native: true, adsProvider: 'admob', registered: { ads: ['admob'], purchases: [] } })
    expect(choices.ads).toEqual({ kind: 'adapter', name: 'admob' })
    expect(choices.purchases).toEqual(NONE)
  })

  it('no real adapter is registered yet', () => {
    expect(Object.keys(ADS_ADAPTERS)).toEqual([])
    expect(Object.keys(PURCHASE_ADAPTERS)).toEqual([])
  })
})
