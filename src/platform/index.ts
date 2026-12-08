/**
 * The platform boundary: everything that differs between the browser and the native app (Capacitor) ends here.
 * UI and boot code import from this module; game rules never do.
 *
 * bootPlatform() runs once in main.tsx before the first render: it picks the web or native implementations and
 * hydrates storage. Until then storage reads and writes throw, haptics are silent and files are unavailable.
 */
import { version as packageVersion } from '../../package.json'
import { noAds, type Ads } from './ads'
import { createWebFiles, type FileDom, type Files } from './files'
import { createWebHaptics, silentHaptics, type Haptics } from './haptics'
import type { NativePlatform } from './native'
import { attachPageLifecycle, createLifecycle, type Lifecycle } from './lifecycle'
import { deniedNotifications, type Notifications } from './notifications'
import { ADS_ADAPTERS, chooseProviders, PURCHASE_ADAPTERS, type ProviderChoice } from './providers'
import { silentSystemBars, type BarContent, type SystemBars } from './systemBars'
import { noPurchases, type Product, type Purchases } from './purchases'
import { createStorage, localStorageBackend, type PlatformStorage, type StorageBackend, type StorageWriteError } from './storage'

export type { BackupSaved, Files } from './files'
export { BackupTooLargeError } from './files'
export type { Haptics, HapticKind } from './haptics'
export type { Lifecycle } from './lifecycle'
export type { BarContent, SystemBars } from './systemBars'
export type { AdResult, Ads, AdShowOptions } from './ads'
export { adConsent, setAdConsent, type AdConsent } from './consent'
export type { Notifications, NotificationPermission, ScheduledNotification } from './notifications'
import type { ScheduledNotification } from './notifications'
export type { BuyResult, Product, Purchases, Receipt } from './purchases'
export { STORAGE_PREFIX, StorageWriteError } from './storage'

declare global {
  interface Window {
    /** Dev server only. */
    __platformTest?: { ads: Ads; purchases: Purchases; notifications: Notifications; pendingNotifications: () => ScheduledNotification[]; setTestCatalogue: (products: Product[]) => void }
  }
}

// --- runtime ---

export type PlatformName = 'web' | 'ios' | 'android'

/**
 * The platform the page runs on, found the way @capacitor/core does it (`getPlatformId`): the native bridges announce
 * themselves on `window` before any script runs. Reading them here keeps @capacitor/core out of the startup code; only
 * native.ts (loaded inside the app) imports it.
 */
export function platformName(): PlatformName {
  if (typeof window === 'undefined') return 'web'
  const bridges = window as { androidBridge?: unknown; webkit?: { messageHandlers?: { bridge?: unknown } } }
  if (bridges.androidBridge) return 'android'
  if (bridges.webkit?.messageHandlers?.bridge) return 'ios'
  return 'web'
}

export const isNative = (): boolean => platformName() !== 'web'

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

let systemBarsImpl: SystemBars = silentSystemBars
/** Colour of the status bar icons; a no-op in the browser and before boot. */
export const systemBars: SystemBars = {
  setContent: (content: BarContent) => systemBarsImpl.setContent(content),
}

let filesImpl: Files | null = null
export const files: Files = {
  saveBackup: (filename, json) => filesImpl ? filesImpl.saveBackup(filename, json) : Promise.reject(new Error('Platform not booted')),
  pickBackup: (maxBytes) => filesImpl ? filesImpl.pickBackup(maxBytes) : Promise.reject(new Error('Platform not booted')),
}

// --- notifications, ads and purchases ---
// Each is a facade over the provider chosen at boot (providers.ts). Before boot, and on production builds with
// nothing configured, they are the safe defaults: no reminders, no ads, nothing for sale.

let notificationsImpl: Notifications = deniedNotifications
export const notifications: Notifications = {
  permission: () => notificationsImpl.permission(),
  request: () => notificationsImpl.request(),
  schedule: (items) => notificationsImpl.schedule(items),
  cancel: (ids) => notificationsImpl.cancel(ids),
  cancelAll: () => notificationsImpl.cancelAll(),
}

let adsImpl: Ads = noAds
export const ads: Ads = {
  isAvailable: (placement) => adsImpl.isAvailable(placement),
  preload: () => adsImpl.preload(),
  show: (placement, options) => adsImpl.show(placement, options),
}

let purchasesImpl: Purchases = noPurchases
export const purchases: Purchases = {
  products: (ids) => purchasesImpl.products(ids),
  buy: (id) => purchasesImpl.buy(id),
  restore: () => purchasesImpl.restore(),
  pending: () => purchasesImpl.pending(),
  finish: (transactionId) => purchasesImpl.finish(transactionId),
}

/** False while nothing is for sale (production without a store adapter, before boot): the store boot step is skipped. */
export const storeEnabled = (): boolean => purchasesImpl !== noPurchases
/** False while no ad network is connected (production without an ad adapter): screens draw no ad button. */
export const adsEnabled = (): boolean => adsImpl !== noAds
/** The test store is serving purchases: the game hands it its catalogue (setTestCatalogue). */
let storeKind: ProviderChoice['kind'] = 'none'
export const isTestStore = (): boolean => storeKind === 'test'

/** True in `npm run dev` and in builds made with VITE_STORE_MODE=test; a constant, so production drops the test code. */
const TEST_STORE: boolean = import.meta.env.DEV || import.meta.env.VITE_STORE_MODE === 'test'

let pendingNotifications: () => ScheduledNotification[] = () => []
let testCatalogue: Product[] = []
/** Sets the products the test store sells. Ignored by every other provider. */
export function setTestCatalogue(products: Product[]): void { testCatalogue = products }

async function chooseStoreProviders(native: NativeProviders | null): Promise<void> {
  const env = import.meta.env
  // Dev server and test builds only: `?providers=none` boots like production (no store, no ad network), to look at that state.
  const noProviders = TEST_STORE && !native && new URLSearchParams(window.location.search).get('providers') === 'none'
  const choice = chooseProviders({
    native: native !== null,
    testStore: TEST_STORE && !noProviders,
    adsProvider: env.VITE_ADS_PROVIDER,
    storeProvider: env.VITE_STORE_PROVIDER,
    registered: { ads: Object.keys(ADS_ADAPTERS), purchases: Object.keys(PURCHASE_ADAPTERS) },
  })
  if (native) notificationsImpl = native.notifications
  // Dev server and test builds only: `?notifications=test` swaps in in-memory notifications that start as 'prompt'.
  if (TEST_STORE && !native && new URLSearchParams(window.location.search).get('notifications') === 'test') {
    const test = (await import('./testNotifications')).createTestNotifications()
    notificationsImpl = test.notifications
    pendingNotifications = test.pending
  }
  // The import sits behind the constant flag: with TEST_STORE false the bundler removes it and the test chunk.
  const test = TEST_STORE && !noProviders && (choice.ads.kind === 'test' || choice.purchases.kind === 'test')
    ? (await import('./testProviders')).createTestProviders(document, storage, () => testCatalogue)
    : null
  const pick = async <T>(selected: ProviderChoice, adapters: Record<string, () => Promise<T>>, fromTest: T | undefined, fallback: T): Promise<T> => {
    if (selected.kind === 'test') return fromTest ?? fallback
    if (selected.kind === 'none') return fallback
    try { return await adapters[selected.name]() } catch (error) {
      console.error(`Could not load provider "${selected.name}"`, error)
      return fallback
    }
  }
  adsImpl = await pick(choice.ads, ADS_ADAPTERS, test?.ads, noAds)
  purchasesImpl = await pick(choice.purchases, PURCHASE_ADAPTERS, test?.purchases, noPurchases)
  storeKind = choice.purchases.kind
  if (import.meta.env.DEV) {
    // Dev server only: lets a browser script drive the test ad and the test purchase sheet (see docs/dev/MOBIL.md).
    window.__platformTest = { ads, purchases, notifications, pendingNotifications: () => pendingNotifications(), setTestCatalogue }
  }
}

// --- boot ---

let booting: Promise<void> | null = null
type NativeProviders = Pick<NativePlatform, 'notifications'>

export function bootPlatform(): Promise<void> {
  booting ??= boot()
  return booting
}

async function boot(): Promise<void> {
  attachPageLifecycle(hub, { doc: document, win: window })
  const dom: FileDom = { document, url: URL, setTimeout: (callback, ms) => window.setTimeout(callback, ms) }
  let backend: StorageBackend
  let nativeProviders: NativeProviders | null = null
  if (isNative()) {
    const native = await (await import('./native')).loadNative(hub, dom)
    backend = native.backend
    hapticsImpl = native.haptics
    systemBarsImpl = native.systemBars
    filesImpl = native.files
    version = native.version
    nativeProviders = native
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
  await chooseStoreProviders(nativeProviders)
}
