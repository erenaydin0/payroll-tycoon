import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useDevicePixelRatio } from './useDevicePixelRatio'

/**
 * Name tags live inside `.office-scene__art`, which is laid out in device pixels and shrunk by 1/dpr. A tag whose font
 * size, padding or half-width is fractional puts its box edges and text baseline between device pixels and the text
 * goes soft. So the tag's metrics are whole device pixels (`tagVars`, set on the art wrapper) and `NameTag` measures
 * its own text and snaps its width to an even number of device pixels, so centring on the anchor (left: -w/2) is whole too.
 */
export function tagVars(stageCssWidth: number, dpr: number): CSSProperties {
  const cssFont = Math.min(10, Math.max(7, 0.025 * stageCssWidth)) // the old clamp(7px, 2.5cqw, 10px)
  const font = Math.max(1, Math.round(cssFont * dpr))
  return { '--tf': `${font}px`, '--tlh': `${Math.round(font * 1.3)}px`, '--tp': `${Math.round(font * 0.35)}px`, '--tr': `${Math.round(3 * dpr)}px` } as CSSProperties
}

export function NameTag({ style, children }: { style: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const dpr = useDevicePixelRatio()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let alive = true
    const snap = () => {
      if (!alive) return
      el.style.width = 'auto'
      const natural = Math.ceil(el.getBoundingClientRect().width * dpr - 0.01) // layout is in device px under scale(1/dpr)
      const width = natural + (natural % 2)
      el.style.width = `${width}px`
      el.style.marginLeft = `${-width / 2}px`
    }
    snap()
    void document.fonts?.ready.then(snap) // the first measure may precede the web font
    return () => { alive = false }
  }, [children, dpr])
  return <span ref={ref} className="name-tag" style={style}>{children}</span>
}
