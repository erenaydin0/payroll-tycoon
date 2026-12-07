import { useEffect } from 'react'

/**
 * Marks the document with data-paused while it is hidden (app in the background, screen off), so the CSS rule in
 * styles.css stops every animation: the office loops run forever and would otherwise keep the GPU awake.
 */
export function usePauseWhenHidden() {
  useEffect(() => {
    const root = document.documentElement
    const sync = () => root.toggleAttribute('data-paused', document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      root.removeAttribute('data-paused')
    }
  }, [])
}
