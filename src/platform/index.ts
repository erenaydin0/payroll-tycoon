/**
 * The platform boundary: everything that differs between the browser and the native app (Capacitor) ends here.
 * UI and boot code import from this module; game rules never do.
 *
 * bootPlatform() runs once in main.tsx before the first render: it picks the web or native implementations and
 * hydrates storage. Until then storage reads and writes throw, haptics are silent and files are unavailable.
 */
import { Capacitor } from '@capacitor/core'
import { version as packageVersion } from '../../package.json'
import { createWebFiles, type FileDom, type Files } from './files'
import { createWebHaptics, silentHaptics, type Haptics } from './haptics'
import { attachPageLifecycle, createLifecycle, type Lifecycle } from './lifecycle'
import { createStorage, localStorageBackend, type PlatformStorage, type StorageBackend, type StorageWriteError } from './storage'

export type { BackupSaved, Files } from './files'
export { BackupTooLargeError } from './files'
export type { Haptics, HapticKind } from './haptics'
export type { Lifecycle } from './lifecycle'
export { STORAGE_PREFIX, StorageWriteError } from './storage'

// --- runtime ---

export type PlatformName = 'web' | 'ios' | 'android'

export const isNative = (): boolean => Capacitor.isNativePlatform()

export function platformName(): PlatformName {
  const name = Capacitor.getPlatform()
  return name === 'ios' || name === 'android' ? name : 'web'
}

let version = packageVersion
/** The package version on the web; the store version and build number in the native app (after boot). */
export const appVersion = (): string => version

// --- lifecycle ---

const hub = createLifecycle()
export const lifecycle: Lifecycle = { onPause: hub.onPause, onResume: hub.onResume }

// --- storage ---

let store: PlatformStorage | null = null
const writeErrorListeners = new Set<(error: StorageWriteError) => void>()

function current(): PlatformStorage {
  if (!store) throw new Error('Device storage is not available')
  return store
}

/** Synchronous game storage. Use only the keys under STORAGE_PREFIX. */
export const storage: Omit<PlatformStorage, 'hydrate'> = {
  getItem: (key) => current().getItem(key),
  setItem: (key, value) => current().setItem(key, value),
  flush: () => (store ? store.flush() : Promise.resolve()),
  onWriteError(listener) {
    writeErrorListeners.add(listener)
    return () => { writeErrorListeners.delete(listener) }
  },
}

// --- haptics and files ---

let hapticsImpl: Haptics = silentHaptics
export const haptics: Haptics = {
  tap: () => hapticsImpl.tap(),
  success: () => hapticsImpl.success(),
  warning: () => hapticsImpl.warning(),
}

let filesImpl: Files | null = null
export const files: Files = {
  saveBackup: (filename, json) => filesImpl ? filesImpl.saveBackup(filename, json) : Promise.reject(new Error('Platform not booted')),
  pickBackup: (maxBytes) => filesImpl ? filesImpl.pickBackup(maxBytes) : Promise.reject(new Error('Platform not booted')),
}

// --- boot ---

let booting: Promise<void> | null = null

export function bootPlatform(): Promise<void> {
  booting ??= boot()
  return booting
}

async function boot(): Promise<void> {
  attachPageLifecycle(hub, { doc: document, win: window })
  const dom: FileDom = { document, url: URL, setTimeout: (callback, ms) => window.setTimeout(callback, ms) }
  let backend: StorageBackend
  if (isNative()) {
    const native = await (await import('./native')).loadNative(hub, dom)
    backend = native.backend
    hapticsImpl = native.haptics
    filesImpl = native.files
    version = native.version
  } else {
    // Reading window.localStorage itself throws when the browser blocks storage; hydrate() then fails below.
    backend = localStorageBackend({
      get length() { return window.localStorage.length },
      key: (index) => window.localStorage.key(index),
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, value) => window.localStorage.setItem(key, value),
    })
    hapticsImpl = createWebHaptics(navigator)
    filesImpl = createWebFiles(dom)
  }
  const created = createStorage(backend)
  created.onWriteError((error) => {
    console.error(error, error.cause)
    for (const listener of writeErrorListeners) listener(error)
  })
  // Going to the background is the last safe moment to write: iOS may end the app without another event.
  hub.onPause(() => { created.flush().catch(() => { /* reported through onWriteError */ }) })
  try {
    await created.hydrate()
    store = created
  } catch (error) {
    // Leave storage unavailable: every read and write throws, and the game's own error paths explain it.
    console.error('Could not read device storage', error)
  }
}
