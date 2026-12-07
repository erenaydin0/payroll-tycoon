import { useLayoutEffect, useRef, useState } from 'react'

/**
 * The content-box size of an element in CSS pixels, measured before the first paint and kept current on resize.
 * After the first paint the size comes from the observer, which keeps the fraction (a 390.5 px box is not 391), so
 * a scene fitted to it never overshoots by a device pixel.
 */
export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const apply = (width: number, height: number) => setSize((current) => (current && current.width === width && current.height === height ? current : { width, height }))
    apply(node.clientWidth, node.clientHeight)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) => {
      const box = entries[entries.length - 1]?.contentRect
      if (box) apply(box.width, box.height)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}
