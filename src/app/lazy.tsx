/**
 * Everything the first paint does not need loads on demand (docs/dev/MOBIL.md, "Performans"): the tabs behind the
 * office, the dialogs and sheets, the setup wizard. Each loader is one function so the idle preloader and `lazy`
 * share the same import and a chunk is fetched once. While one loads, a small pixel loader stands in.
 * A chunk that cannot be fetched (web build, offline before the idle preload reached it) fails soft: the view keeps its
 * stand-in and the next tap anywhere tries the fetch again. In the native app every file is local.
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

/** Counts the player's taps: a fetch that failed is tried again only after a new tap, never in a loop on its own. */
let taps = 0
if (typeof window !== 'undefined') window.addEventListener('pointerdown', () => { taps += 1 }, { capture: true, passive: true })

/**
 * `React.lazy`, but a failed fetch is not final: React keeps a rejected lazy component rejected forever, so once the
 * player has tapped again the next render starts from a fresh one and fetches again.
 */
export function lazyView<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): (props: P) => ReactElement {
  let failedAt: number | null = null
  const fresh = (): LazyExoticComponent<ComponentType<P>> => lazy(async () => {
    try {
      return await load()
    } catch (error) {
      failedAt = taps
      throw new ChunkLoadError(error instanceof Error ? error.message : String(error))
    }
  })
  let current = fresh()
  return function LazyView(props: P) {
    if (failedAt !== null && failedAt !== taps) {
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

/** A lazy view; dialogs show nothing while they load, the tabs pass a PixelLoader. */
export function Lazy({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return <RetryOnTap fallback={fallback}><Suspense fallback={fallback}>{children}</Suspense></RetryOnTap>
}

/** Keeps the stand-in when a chunk could not be fetched and tries again on the next tap; any other error goes on up. */
class RetryOnTap extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: unknown }> {
  state = { failed: null as unknown }
  static getDerivedStateFromError(failed: unknown) { return { failed } }
  // Registered after the tap counter (module load), so the counter has moved on when this re-renders the view.
  private retry = () => this.setState({ failed: null })
  componentDidMount() { this.listen() }
  componentDidUpdate() { this.listen() }
  componentWillUnmount() { window.removeEventListener('pointerdown', this.retry, true) }
  private listen() {
    if (this.state.failed instanceof ChunkLoadError) window.addEventListener('pointerdown', this.retry, { capture: true, once: true })
  }
  render() {
    if (this.state.failed === null) return this.props.children
    if (!(this.state.failed instanceof ChunkLoadError)) throw this.state.failed
    return this.props.fallback
  }
}
