/**
 * Key-value storage with synchronous reads over an asynchronous backend (decision K4).
 *
 * Every caller in the game is synchronous (save, tips, sound and music switches), but Capacitor Preferences is not.
 * So the store reads every game key once at boot (hydrate), serves reads from memory, and writes through to the
 * backend in the background, one write at a time and in order. Writes to a key that is still waiting are coalesced:
 * only the newest value goes out.
 *
 * Which keys are hydrated: every backend key that starts with STORAGE_PREFIX. A new key (for example the wallet,
 * `payroll-tycoon.wallet`) is picked up without changing this file. Keys outside the prefix are refused.
 *
 * A failed write is never dropped: the value stays queued, listeners hear about it at once, and until a retry
 * succeeds every setItem throws, so the caller's own error path (saveGame -> STORAGE_WRITE_FAILED) reports it.
 */

export const STORAGE_PREFIX = 'payroll-tycoon'

/** The persistent store underneath: localStorage on the web, Capacitor Preferences in the native app. */
export interface StorageBackend {
  keys(): Promise<string[]>
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
}

export interface PlatformStorage {
  /** Reads every game key from the backend into memory. Must finish before the first getItem/setItem. */
  hydrate(): Promise<void>
  getItem(key: string): string | null
  /** Updates memory at once and queues the backend write. Throws while an earlier write is still failing. */
  setItem(key: string, value: string): void
  /** Resolves when every queued write has reached the backend; rejects with the write error otherwise. */
  flush(): Promise<void>
  /** Called once per failed backend write. Returns an unsubscribe function. */
  onWriteError(listener: (error: StorageWriteError) => void): () => void
}

export class StorageWriteError extends Error {
  readonly key: string
  readonly cause: unknown
  constructor(key: string, cause: unknown) {
    super(`Could not write "${key}" to device storage`)
    this.name = 'StorageWriteError'
    this.key = key
    this.cause = cause
  }
}

function assertGameKey(key: string): void {
  if (!key.startsWith(STORAGE_PREFIX)) throw new Error(`Storage key "${key}" must start with "${STORAGE_PREFIX}"`)
}

export function createStorage(backend: StorageBackend): PlatformStorage {
  let memory: Map<string, string> | null = null
  /** Values not yet handed to the backend, newest per key; insertion order is write order. */
  const pending = new Map<string, string>()
  let draining: Promise<void> | null = null
  let failure: StorageWriteError | null = null
  const listeners = new Set<(error: StorageWriteError) => void>()

  const ready = (): Map<string, string> => {
    if (!memory) throw new Error('Storage is not hydrated yet')
    return memory
  }

  async function drain(): Promise<void> {
    while (pending.size > 0) {
      const [key, value] = pending.entries().next().value as [string, string]
      pending.delete(key)
      try {
        await backend.set(key, value)
      } catch (cause) {
        // Requeue unless a newer value for this key arrived while the write was in flight.
        if (!pending.has(key)) {
          const rest = [...pending]
          pending.clear()
          pending.set(key, value)
          for (const [k, v] of rest) pending.set(k, v)
        }
        failure = new StorageWriteError(key, cause)
        for (const listener of listeners) listener(failure)
        return
      }
    }
    failure = null
  }

  function kick(): Promise<void> {
    draining ??= drain().finally(() => { draining = null })
    return draining
  }

  return {
    async hydrate() {
      const keys = (await backend.keys()).filter((key) => key.startsWith(STORAGE_PREFIX))
      const values = await Promise.all(keys.map(async (key) => [key, await backend.get(key)] as const))
      const loaded = new Map<string, string>()
      for (const [key, value] of values) if (value !== null) loaded.set(key, value)
      memory = loaded
    },
    getItem(key) {
      assertGameKey(key)
      return ready().get(key) ?? null
    },
    setItem(key, value) {
      assertGameKey(key)
      ready().set(key, value)
      pending.set(key, value)
      const failed = failure
      void kick()
      if (failed) throw failed
    },
    async flush() {
      // A write may fail while an earlier drain is still running; keep draining until the queue is empty or stuck.
      while (pending.size > 0 || draining) {
        await kick()
        if (failure) throw failure
      }
    },
    onWriteError(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

/** The web backend. localStorage is synchronous; a throw (quota, disabled storage) becomes a rejected write. */
export function localStorageBackend(local: Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>): StorageBackend {
  return {
    keys: async () => Array.from({ length: local.length }, (_, index) => local.key(index)).filter((key): key is string => key !== null),
    get: async (key) => local.getItem(key),
    set: async (key, value) => { local.setItem(key, value) },
  }
}
