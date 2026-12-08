/**
 * Everything the first paint does not need loads on demand (docs/dev/MOBIL.md, "Performans"): the tabs behind the
 * office, the dialogs and sheets, the setup wizard. Each loader is one function so the idle preloader and `lazy`
 * share the same import and a chunk is fetched once. While one loads, a small pixel loader stands in.
 */
import { lazy, Suspense, type ReactNode } from 'react'
import './lazy.css'

const loaders = {
  clients: () => import('../screens/ClientsScreen'),
  team: () => import('../screens/TeamScreen'),
  finance: () => import('../screens/FinanceScreen'),
  invest: () => import('../screens/InvestScreen'),
  profile: () => import('../screens/ProfileScreen'),
  homeSheets: () => import('../home/HomeSheets'),
  event: () => import('../EventModal'),
  renewal: () => import('../screens/RenewalSheet'),
  away: () => import('./AwaySummaryDialog'),
  restructure: () => import('./RestructureDialog'),
  moveIn: () => import('./MoveInDialog'),
  orders: () => import('../screens/OrdersSheet'),
  notifications: () => import('../screens/NotificationsSheet'),
  notificationAsk: () => import('./NotificationAskSheet'),
  saveDialogs: () => import('./SaveDialogs'),
  kase: () => import('./KaseSheet'),
  ceremony: () => import('./CeremonyDialog'),
  achievements: () => import('../screens/AchievementsSheet'),
  starter: () => import('../StarterPick'),
  wizard: () => import('../SetupWizard'),
}

export const ClientsScreen = lazy(loaders.clients)
export const TeamScreen = lazy(loaders.team)
export const FinanceScreen = lazy(loaders.finance)
export const InvestScreen = lazy(loaders.invest)
export const ProfileScreen = lazy(loaders.profile)
export const HomeSheets = lazy(loaders.homeSheets)
export const EventModal = lazy(loaders.event)
export const RenewalSheet = lazy(loaders.renewal)
export const AwaySummaryDialog = lazy(loaders.away)
export const RestructureDialog = lazy(loaders.restructure)
export const MoveInDialog = lazy(loaders.moveIn)
export const OrdersSheet = lazy(loaders.orders)
export const NotificationsSheet = lazy(loaders.notifications)
export const NotificationAskSheet = lazy(loaders.notificationAsk)
export const KaseSheet = lazy(loaders.kase)
export const CeremonyDialog = lazy(loaders.ceremony)
export const AchievementsSheet = lazy(loaders.achievements)
export const StarterPick = lazy(loaders.starter)
export const SetupWizard = lazy(loaders.wizard)
export const ImportDialog = lazy(() => loaders.saveDialogs().then((m) => ({ default: m.ImportDialog })))
export const RecoveryCallout = lazy(() => loaders.saveDialogs().then((m) => ({ default: m.RecoveryCallout })))
export const StaleTabDialog = lazy(() => loaders.saveDialogs().then((m) => ({ default: m.StaleTabDialog })))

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
  return <Suspense fallback={fallback}>{children}</Suspense>
}
