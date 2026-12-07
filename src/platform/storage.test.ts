import { describe, expect, it, vi } from 'vitest'
import { createStorage, localStorageBackend, StorageWriteError, type StorageBackend } from './storage'

const SAVE = 'payroll-tycoon.save'
const TIPS = 'payroll-tycoon-tips-v1'
const WALLET = 'payroll-tycoon.wallet'

/** An asynchronous backend whose writes can be held back and made to fail. */
function fakeBackend(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  const log: Array<[string, string]> = []
  let failing = false
  let gate: Promise<void> | null = null
  let open: (() => void) | null = null
  const backend: StorageBackend = {
    keys: async () => [...data.keys()],
    get: async (key) => data.get(key) ?? null,
    set: async (key, value) => {
      if (gate) await gate
      await Promise.resolve()
      if (failing) throw new Error('disk full')
      data.set(key, value)
      log.push([key, value])
    },
  }
  return {
    backend,
    data,
    log,
    fail: (on: boolean) => { failing = on },
    hold: () => { gate = new Promise((resolve) => { open = resolve }) },
    release: () => { gate = null; open?.() },
  }
}

async function ready(initial: Record<string, string> = {}) {
  const fake = fakeBackend(initial)
  const storage = createStorage(fake.backend)
  await storage.hydrate()
  return { fake, storage }
}

describe('platform storage', () => {
  it('hydrates every game key and ignores keys of other apps', async () => {
    const { storage } = await ready({ [SAVE]: '{"v":2}', [TIPS]: '["a"]', 'other-app': 'x' })
    expect(storage.getItem(SAVE)).toBe('{"v":2}')
    expect(storage.getItem(TIPS)).toBe('["a"]')
    expect(storage.getItem(WALLET)).toBeNull()
    expect(() => storage.getItem('other-app')).toThrow()
  })

  it('a new key under the prefix (the wallet) is hydrated without any registration', async () => {
    const { storage } = await ready({ [WALLET]: '{"stamps":3}' })
    expect(storage.getItem(WALLET)).toBe('{"stamps":3}')
  })

  it('refuses reads and writes before hydration', () => {
    const storage = createStorage(fakeBackend().backend)
    expect(() => storage.getItem(SAVE)).toThrow(/hydrated/)
    expect(() => storage.setItem(SAVE, 'x')).toThrow(/hydrated/)
  })

  it('reads its own writes at once, before the backend has them', async () => {
    const { fake, storage } = await ready()
    fake.hold()
    storage.setItem(SAVE, 'one')
    expect(storage.getItem(SAVE)).toBe('one')
    expect(fake.data.has(SAVE)).toBe(false)
    fake.release()
    await storage.flush()
    expect(fake.data.get(SAVE)).toBe('one')
  })

  it('writes in order and coalesces values that are still waiting', async () => {
    const { fake, storage } = await ready()
    fake.hold()
    storage.setItem(SAVE, 's1') // in flight
    storage.setItem(TIPS, 't1')
    storage.setItem(SAVE, 's2')
    storage.setItem(SAVE, 's3') // replaces s2 in the queue
    fake.release()
    await storage.flush()
    expect(fake.log).toEqual([[SAVE, 's1'], [TIPS, 't1'], [SAVE, 's3']])
    expect(fake.data.get(SAVE)).toBe('s3')
  })

  it('flush resolves only when every write has landed', async () => {
    const { fake, storage } = await ready()
    for (let i = 0; i < 5; i += 1) storage.setItem(SAVE, `v${i}`)
    storage.setItem(TIPS, 't')
    await storage.flush()
    expect(fake.data.get(SAVE)).toBe('v4')
    expect(fake.data.get(TIPS)).toBe('t')
    await expect(storage.flush()).resolves.toBeUndefined()
  })

  it('keeps keys apart: a write to one key never changes another', async () => {
    const { fake, storage } = await ready({ [SAVE]: 'save', [TIPS]: 'tips' })
    storage.setItem(WALLET, 'wallet')
    await storage.flush()
    expect(storage.getItem(SAVE)).toBe('save')
    expect(storage.getItem(TIPS)).toBe('tips')
    expect(fake.data.get(WALLET)).toBe('wallet')
    expect(() => storage.setItem('stranger', 'x')).toThrow(/must start/)
  })

  it('a failing backend never loses the write: it is reported, kept, and retried', async () => {
    const { fake, storage } = await ready()
    const errors: StorageWriteError[] = []
    storage.onWriteError((error) => errors.push(error))
    fake.fail(true)
    storage.setItem(SAVE, 'first')
    await expect(storage.flush()).rejects.toBeInstanceOf(StorageWriteError)
    expect(errors.length).toBeGreaterThanOrEqual(1)
    expect(errors[0].key).toBe(SAVE)
    expect(storage.getItem(SAVE)).toBe('first')

    // While the failure stands, the next write throws so saveGame reports STORAGE_WRITE_FAILED.
    expect(() => storage.setItem(SAVE, 'second')).toThrow(StorageWriteError)
    await storage.flush().catch(() => {})

    fake.fail(false)
    await storage.flush()
    expect(fake.data.get(SAVE)).toBe('second')
    expect(() => storage.setItem(SAVE, 'third')).not.toThrow()
    await storage.flush()
    expect(fake.data.get(SAVE)).toBe('third')
  })

  it('a value written during a failing write wins over the failed one', async () => {
    const { fake, storage } = await ready()
    fake.fail(true)
    fake.hold()
    storage.setItem(SAVE, 'old')
    try { storage.setItem(SAVE, 'new') } catch { /* not failed yet */ }
    fake.release()
    await storage.flush().catch(() => {})
    fake.fail(false)
    await storage.flush()
    expect(fake.data.get(SAVE)).toBe('new')
    expect(fake.log).toEqual([[SAVE, 'new']])
  })

  it('unsubscribed listeners hear nothing', async () => {
    const { fake, storage } = await ready()
    const listener = vi.fn()
    storage.onWriteError(listener)()
    fake.fail(true)
    storage.setItem(SAVE, 'x')
    await storage.flush().catch(() => {})
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('localStorage backend', () => {
  function fakeLocal(): Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'> & { full: boolean } {
    const map = new Map<string, string>()
    return {
      full: false,
      get length() { return map.size },
      key: (index) => [...map.keys()][index] ?? null,
      getItem: (key) => map.get(key) ?? null,
      setItem(key, value) {
        if (this.full) throw new Error('QuotaExceededError')
        map.set(key, value)
      },
    }
  }

  it('lists, reads and writes through localStorage', async () => {
    const local = fakeLocal()
    local.setItem(SAVE, 'a')
    const backend = localStorageBackend(local)
    expect(await backend.keys()).toEqual([SAVE])
    expect(await backend.get(SAVE)).toBe('a')
    await backend.set(TIPS, 'b')
    expect(local.getItem(TIPS)).toBe('b')
  })

  it('turns a quota error into a rejected write', async () => {
    const local = fakeLocal()
    local.full = true
    await expect(localStorageBackend(local).set(SAVE, 'x')).rejects.toThrow(/Quota/)
  })
})
