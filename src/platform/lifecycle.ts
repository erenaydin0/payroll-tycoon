/**
 * App pause and resume, one event each, whatever the source: the page's visibilitychange and pagehide on the web,
 * Capacitor App pause/resume in the native app (where the page events may fire as well). Repeated signals are
 * collapsed, so a listener runs once per real transition.
 */

export type Unsubscribe = () => void

export interface Lifecycle {
  onPause(callback: () => void): Unsubscribe
  onResume(callback: () => void): Unsubscribe
}

export interface LifecycleHub extends Lifecycle {
  /** Sources call these; only a change of state reaches the listeners. */
  pause(): void
  resume(): void
}

export function createLifecycle(): LifecycleHub {
  let paused = false
  const pauseListeners = new Set<() => void>()
  const resumeListeners = new Set<() => void>()
  const run = (listeners: Set<() => void>) => {
    for (const listener of [...listeners]) {
      try { listener() } catch (error) { console.error(error) }
    }
  }
  const subscribe = (listeners: Set<() => void>, callback: () => void): Unsubscribe => {
    listeners.add(callback)
    return () => { listeners.delete(callback) }
  }
  return {
    onPause: (callback) => subscribe(pauseListeners, callback),
    onResume: (callback) => subscribe(resumeListeners, callback),
    pause() {
      if (paused) return
      paused = true
      run(pauseListeners)
    },
    resume() {
      if (!paused) return
      paused = false
      run(resumeListeners)
    },
  }
}

/** Minimal page surface the web source needs; `document` and `window` in the browser, fakes in tests. */
export interface PageEvents {
  doc: Pick<Document, 'addEventListener'> & { readonly visibilityState: DocumentVisibilityState }
  win: Pick<Window, 'addEventListener'>
}

export function attachPageLifecycle(hub: LifecycleHub, { doc, win }: PageEvents): void {
  doc.addEventListener('visibilitychange', () => (doc.visibilityState === 'hidden' ? hub.pause() : hub.resume()))
  win.addEventListener('pagehide', () => hub.pause())
  // Back from the back-forward cache: pagehide paused us, so resume.
  win.addEventListener('pageshow', () => { if (doc.visibilityState === 'visible') hub.resume() })
}
