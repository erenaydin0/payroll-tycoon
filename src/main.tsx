import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import type { DebugBoot } from './devtools/debug'
import { bootPlatform, isNative, storeEnabled } from './platform'
import { applySavedTheme } from './theme/theme'
import { bootWallet } from './app/boot'
import { applyStoredAdPreference } from './app/adPreference'

async function start() {
  // Storage reads are synchronous everywhere in the game, so the whole store is read into memory first.
  await bootPlatform()
  // Dev server only: ?scenario=… loads a test game in memory (see devtools/debug.ts). Production builds drop this branch.
  let debug: DebugBoot | null = null
  if (import.meta.env.DEV && window.location.search.includes('scenario=')) {
    debug = (await import('./devtools/debug')).readDebugBoot(window.location.search)
  }
  // The wallet says which themes the player owns, so it is read before the saved theme is applied.
  const wallet = bootWallet(debug)
  applyStoredAdPreference() // the player's own answer on personalised ads wins over the adapter's default
  // Paid but unfinished store purchases are granted before the first render (crash safety, src/app/storeFlow.ts).
  if (!debug && storeEnabled()) wallet.wallet = await (await import('./app/storeApp')).bootStore(wallet.wallet)
  applySavedTheme() // before the first render, so a saved theme never flashes the default colours
  // Simulator persistence check only (VITE_NATIVE_PROBE=1 build); dropped from normal builds.
  if (import.meta.env.VITE_NATIVE_PROBE === '1') await (await import('./devtools/nativeProbe')).runNativeProbe()
  const root = createRoot(document.getElementById('root')!)
  // Dev server only: ?gallery shows every office drawing, character and sector icon (see devtools/Gallery.tsx).
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('gallery')) {
    const Gallery = (await import('./devtools/Gallery')).default
    root.render(<StrictMode><Gallery /></StrictMode>)
    return
  }
  root.render(
    <StrictMode>
      <App debug={debug} wallet={wallet} />
    </StrictMode>,
  )
}
void start()

// Home-screen app: offline cache. Only in production web builds: the dev server must never serve stale files,
// and the native app already ships every file inside the package.
if (import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
