/**
 * Everything the first paint does not need loads on demand (docs/dev/MOBIL.md, "Performans"): the tabs behind the
 * office, the dialogs and sheets, the setup wizard. Each loader is one function so the idle preloader and `lazy`
 * share the same import and a chunk is fetched once. While one loads, a small pixel loader stands in.
 * A chunk that cannot be fetched (web build, offline before the idle preload reached it) fails soft: in its place a small
 * "Bağlantı yok" card offers "Yeniden dene" (and "Kapat" when the view can be closed). Nothing loads again on its own, so
 * a sheet that failed never pops up later by itself. In the native app every file is local.
 */
import { Component, createElement, lazy, Suspense, type ComponentType, type LazyExoticComponent, type ReactElement, type ReactNode } from 'react'
import './lazy.css'

const loaders = {
  clients: () => import('../screens/ClientsScreen'),
  team: () => import('../screens/TeamScreen'),
  finance: () => import('../screens/FinanceScreen'),
  invest: () => import('../screens/InvestScreen'),
  profile: () => import('../screens/ProfileScreen'),
  homeSheets: () => import('../home/HomeSheets'),
  event: () => import('../EventModal'),
  coach: () => import('../Tips'),
  renewal: () => import('../screens/RenewalSheet'),
  away: () => import('./AwaySummaryDialog'),
  restructure: () => import('./RestructureDialog'),
  moveIn: () => import('./MoveInDialog'),
  orders: () => import('../screens/OrdersSheet'),
  notifications: () => import('../screens/NotificationsSheet'),
  notificationAsk: () => import('./NotificationAskSheet'),
  saveDialogs: () => import('./SaveDialogs'),
  kase: () => import('./KaseSheet'),
  table: () => import('../screens/sales/TableSheet'),
  ceremony: () => import('./CeremonyDialog'),
  achievements: () => import('../screens/AchievementsSheet'),
  starter: () => import('../StarterPick'),
  wizard: () => import('../SetupWizard'),
}

export const ClientsScreen = lazyView(loaders.clients)
export const TeamScreen = lazyView(loaders.team)
export const FinanceScreen = lazyView(loaders.finance)
export const InvestScreen = lazyView(loaders.invest)
export const ProfileScreen = lazyView(loaders.profile)
export const HomeSheets = lazyView(loaders.homeSheets)
export const EventModal = lazyView(loaders.event)
export const CoachModal = lazyView(loaders.coach)
export const RenewalSheet = lazyView(loaders.renewal)
export const AwaySummaryDialog = lazyView(loaders.away)
export const RestructureDialog = lazyView(loaders.restructure)
export const MoveInDialog = lazyView(loaders.moveIn)
export const OrdersSheet = lazyView(loaders.orders)
export const NotificationsSheet = lazyView(loaders.notifications)
export const NotificationAskSheet = lazyView(loaders.notificationAsk)
export const KaseSheet = lazyView(loaders.kase)
export const TableSheet = lazyView(loaders.table)
export const CeremonyDialog = lazyView(loaders.ceremony)
export const AchievementsSheet = lazyView(loaders.achievements)
export const StarterPick = lazyView(loaders.starter)
export const SetupWizard = lazyView(loaders.wizard)
export const ImportDialog = lazyView(async () => ({ default: (await loaders.saveDialogs()).ImportDialog }))
export const RecoveryCallout = lazyView(async () => ({ default: (await loaders.saveDialogs()).RecoveryCallout }))
export const StaleTabDialog = lazyView(async () => ({ default: (await loaders.saveDialogs()).StaleTabDialog }))

/** A failed chunk fetch, told apart from an error thrown while the loaded view renders (that one is not swallowed). */
class ChunkLoadError extends Error {}

/**
 * Counts the player's taps and retries: a fetch that failed is tried again only after a new tap (a view mounted again)
 * or the card's "Yeniden dene", never in a loop on its own.
 */
let attempts = 0
if (typeof window !== 'undefined') window.addEventListener('pointerdown', () => { attempts += 1 }, { capture: true, passive: true })

/**
 * `React.lazy`, but a failed fetch is not final: React keeps a rejected lazy component rejected forever, so after a new
 * attempt (a tap, or "Yeniden dene") the next render starts from a fresh one and fetches again.
 */
export function lazyView<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): (props: P) => ReactElement {
  let failedAt: number | null = null
  const fresh = (): LazyExoticComponent<ComponentType<P>> => lazy(async () => {
    try {
      return await load()
    } catch (error) {
      failedAt = attempts
      throw new ChunkLoadError(error instanceof Error ? error.message : String(error))
    }
  })
  let current = fresh()
  return function LazyView(props: P) {
    if (failedAt !== null && failedAt !== attempts) {
      failedAt = null
      current = fresh()
    }
    return createElement(current, props)
  }
}

/** Loads the chunks one by one while the device is idle, so a tab switch or a dialog never shows the loader. */
export function preloadWhenIdle(skip: readonly (keyof typeof loaders)[] = []): () => void {
  const queue = (Object.keys(loaders) as (keyof typeof loaders)[]).filter((key) => !skip.includes(key))
  let stopped = false
  let handle: number | undefined
  const idleApi = typeof window.requestIdleCallback === 'function'
  const idle = (run: () => void) => (idleApi ? window.requestIdleCallback(run, { timeout: 4000 }) : window.setTimeout(run, 300))
  const next = () => {
    const key = queue.shift()
    if (stopped || !key) return
    loaders[key]().catch(() => { /* offline or a failed fetch: the real use retries */ }).finally(() => { handle = idle(next) })
  }
  handle = idle(next)
  return () => {
    stopped = true
    if (handle === undefined) return
    if (idleApi) window.cancelIdleCallback(handle)
    else window.clearTimeout(handle)
  }
}

/** Pixel-style stand-in: four blocks that light up in turn (still under reduced motion). */
export function PixelLoader({ label = 'Yükleniyor' }: { label?: string }) {
  return (
    <div className="pixel-loader" role="status" aria-label={label}>
      <span aria-hidden="true"><i /><i /><i /><i /></span>
    </div>
  )
}

type LazyProps = {
  children: ReactNode
  /** Shown while the chunk loads: nothing for dialogs, a PixelLoader for the tabs. */
  fallback?: ReactNode
  /** False while the view has nothing to show (a sheet host with no sheet open): a failed fetch then stays silent. */
  open?: boolean
  /** Closes the view; the failure card then offers "Kapat" too. */
  onClose?: () => void
  /** A view that may simply not appear (the tip card): a failed fetch shows nothing and waits for the next mount. */
  quiet?: boolean
}

/** A lazy view; dialogs show nothing while they load, the tabs pass a PixelLoader. */
export function Lazy({ children, fallback = null, open = true, onClose, quiet = false }: LazyProps) {
  return <LoadGuard open={open} onClose={onClose} quiet={quiet}><Suspense fallback={fallback}>{children}</Suspense></LoadGuard>
}

/** In place of a view whose chunk could not be fetched: says so and lets the player try again (or close the view). */
function LoadFailed({ onRetry, onClose }: { onRetry: () => void; onClose?: () => void }) {
  return (
    <div className="load-failed" role="alert">
      <p>Bağlantı yok, bu bölüm yüklenemedi.</p>
      <div className="load-failed-actions">
        <button type="button" className="primary-button" onClick={onRetry}>Yeniden dene</button>
        {onClose && <button type="button" className="secondary-button" onClick={onClose}>Kapat</button>}
      </div>
    </div>
  )
}

type GuardProps = { children: ReactNode; open: boolean; onClose?: () => void; quiet: boolean }

/**
 * Catches a failed chunk fetch (any other error goes on up) and shows the failure card instead of an empty space. The
 * fetch is tried again only when the player asks: "Yeniden dene", or opening the view again (a sheet host whose fetch
 * failed while no sheet was open tries once more when one opens).
 */
class LoadGuard extends Component<GuardProps, { failed: unknown }> {
  state = { failed: null as unknown }
  static getDerivedStateFromError(failed: unknown) { return { failed } }
  private retry = () => {
    attempts += 1 // a keyboard "Yeniden dene" has no pointerdown: the retry itself is a new attempt
    this.setState({ failed: null })
  }
  componentDidUpdate(previous: GuardProps) {
    if (this.state.failed instanceof ChunkLoadError && this.props.open && !previous.open && !this.props.quiet) this.retry()
  }
  render() {
    if (this.state.failed === null) return this.props.children
    if (!(this.state.failed instanceof ChunkLoadError)) throw this.state.failed
    if (this.props.quiet || !this.props.open) return null
    return <LoadFailed onRetry={this.retry} onClose={this.props.onClose} />
  }
}
