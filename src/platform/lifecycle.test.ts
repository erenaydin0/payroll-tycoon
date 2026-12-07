import { describe, expect, it, vi } from 'vitest'
import { attachPageLifecycle, createLifecycle, type PageEvents } from './lifecycle'

function fakePage() {
  const handlers = new Map<string, Array<() => void>>()
  const on = (type: string, handler: () => void) => handlers.set(type, [...(handlers.get(type) ?? []), handler])
  const page = {
    visibilityState: 'visible' as DocumentVisibilityState,
    fire(type: string) { for (const handler of handlers.get(type) ?? []) handler() },
  }
  const events = {
    doc: { addEventListener: on, get visibilityState() { return page.visibilityState } },
    win: { addEventListener: on },
  } as unknown as PageEvents
  return { page, events }
}

describe('lifecycle', () => {
  it('runs pause and resume once per real transition', () => {
    const hub = createLifecycle()
    const paused = vi.fn()
    const resumed = vi.fn()
    hub.onPause(paused)
    hub.onResume(resumed)
    hub.resume() // already active: nothing
    hub.pause()
    hub.pause() // native pause and visibilitychange both fire
    hub.resume()
    expect(paused).toHaveBeenCalledTimes(1)
    expect(resumed).toHaveBeenCalledTimes(1)
  })

  it('a throwing listener does not stop the others (storage flush must still run)', () => {
    const hub = createLifecycle()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const flush = vi.fn()
    hub.onPause(() => { throw new Error('boom') })
    hub.onPause(flush)
    hub.pause()
    expect(flush).toHaveBeenCalledOnce()
    error.mockRestore()
  })

  it('unsubscribe stops a listener', () => {
    const hub = createLifecycle()
    const paused = vi.fn()
    hub.onPause(paused)()
    hub.pause()
    expect(paused).not.toHaveBeenCalled()
  })

  it('maps visibilitychange, pagehide and pageshow onto pause and resume', () => {
    const hub = createLifecycle()
    const { page, events } = fakePage()
    attachPageLifecycle(hub, events)
    const log: string[] = []
    hub.onPause(() => log.push('pause'))
    hub.onResume(() => log.push('resume'))
    page.visibilityState = 'hidden'
    page.fire('visibilitychange')
    page.fire('pagehide')
    page.visibilityState = 'visible'
    page.fire('visibilitychange')
    page.fire('pagehide')
    page.fire('pageshow')
    expect(log).toEqual(['pause', 'resume', 'pause', 'resume'])
  })
})
