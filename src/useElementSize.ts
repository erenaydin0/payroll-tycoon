import { useLayoutEffect, useRef, useState } from 'react'

/** The content-box size of an element in CSS pixels, measured before the first paint and kept current on resize. */
export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const read = () => {
      const width = node.clientWidth
      const height = node.clientHeight
      setSize((current) => (current && current.width === width && current.height === height ? current : { width, height }))
    }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(read)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}
