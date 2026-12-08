/** platformName reads the native bridges as @capacitor/core's getPlatformId does, without importing it at startup. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isNative, platformName } from './index'

describe('platformName', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('is web without a bridge', () => {
    vi.stubGlobal('window', {})
    expect(platformName()).toBe('web')
    expect(isNative()).toBe(false)
  })

  it('is android with the Android bridge and ios with the WebKit bridge handler', () => {
    vi.stubGlobal('window', { androidBridge: {} })
    expect(platformName()).toBe('android')
    vi.stubGlobal('window', { webkit: { messageHandlers: { bridge: {} } } })
    expect(platformName()).toBe('ios')
    expect(isNative()).toBe(true)
    vi.stubGlobal('window', { webkit: { messageHandlers: {} } })
    expect(platformName()).toBe('web')
  })
})
