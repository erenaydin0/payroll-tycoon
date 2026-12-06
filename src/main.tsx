import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { unlockAudioOnFirstTouch } from './sound'
import type { DebugBoot } from './debug'

unlockAudioOnFirstTouch()

async function start() {
  const root = createRoot(document.getElementById('root')!)
  // Dev server only: ?gallery shows every office drawing, character and sector icon (see Gallery.tsx).
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('gallery')) {
    const Gallery = (await import('./Gallery')).default
    root.render(<StrictMode><Gallery /></StrictMode>)
    return
  }
  // Dev server only: ?scenario=… loads a test game in memory (see debug.ts). Production builds drop this branch.
  let debug: DebugBoot | null = null
  if (import.meta.env.DEV && window.location.search.includes('scenario=')) {
    debug = (await import('./debug')).readDebugBoot(window.location.search)
  }
  root.render(
    <StrictMode>
      <App debug={debug} />
    </StrictMode>,
  )
}
void start()

// Home-screen app: offline cache. Only in production builds, so the dev server never serves stale files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
