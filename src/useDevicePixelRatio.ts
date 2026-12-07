import { useEffect, useState } from 'react'

const read = () => (typeof window === 'undefined' || !(window.devicePixelRatio > 0) ? 1 : window.devicePixelRatio)

/**
 * The current device pixel ratio, kept current when it changes at run time (browser zoom, dragging the window to
 * another screen). A `(resolution: Ndppx)` query fires exactly when the ratio leaves N, and `resize` covers engines
 * that change the ratio without firing it; each change re-arms the query for the new value.
 */
export function useDevicePixelRatio(): number {
  const [dpr, setDpr] = useState(read)
  useEffect(() => {
    let query: MediaQueryList | undefined
    const arm = () => {
      query?.removeEventListener('change', update)
      if (typeof window.matchMedia !== 'function') return
      query = window.matchMedia(`(resolution: ${read()}dppx)`)
      query.addEventListener('change', update)
    }
    function update() {
      setDpr(read())
      arm()
    }
    arm()
    window.addEventListener('resize', update)
    return () => {
      query?.removeEventListener('change', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return dpr
}
