import { useEffect, useRef, useState } from 'react'
import { HAIR_COLORS, OUTFIT_COLORS, SKIN_COLORS, type Look, type LookStyle } from './look'

type RGB = [number, number, number]

const hex = (value: string): RGB => [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)]
const shade = (c: RGB, f: number): RGB => [Math.min(255, Math.floor(c[0] * f)), Math.min(255, Math.floor(c[1] * f)), Math.min(255, Math.floor(c[2] * f))]
const mix = (a: RGB, b: RGB, t: number): RGB => [Math.round(a[0] * (1 - t) + b[0] * t), Math.round(a[1] * (1 - t) + b[1] * t), Math.round(a[2] * (1 - t) + b[2] * t)]
const WHITE: RGB = [255, 255, 255]
const CORAL: RGB = [229, 155, 116]

/** Same skin shades the sprite generator uses: base, shadow, blush. */
function skinPalette(color: string): [RGB, RGB, RGB] {
  const s = hex(color)
  return [s, shade(s, 0.84), [Math.floor(s[0] * 0.8 + CORAL[0] * 0.2), Math.floor(s[1] * 0.8 + CORAL[1] * 0.2), Math.floor(s[2] * 0.8 + CORAL[2] * 0.2)]]
}

const SOURCE_SKIN = skinPalette(SKIN_COLORS[0])
const SOURCE_HAIR: Record<LookStyle, [RGB, RGB]> = { m: [hex('#6b3f2a'), hex('#8a5a3c')], f: [hex('#3d2a22'), hex('#5e4234')] }
const SOURCE_OUTFIT: [RGB, RGB, RGB] = [hex('#5e9fa8'), hex('#86bdc4'), hex('#46808a')]
const INK: RGB = [26, 40, 56]

export interface Tint {
  skin?: Look['skin']
  hair?: { style: LookStyle; index: number }
  outfit?: number
  glasses?: { x: number; y: number } // sprite origin of the head on the canvas
}

function pairs(tint: Tint): [RGB, RGB][] {
  const out: [RGB, RGB][] = []
  if (tint.skin) {
    const target = skinPalette(SKIN_COLORS[tint.skin - 1])
    for (let i = 0; i < 3; i += 1) out.push([SOURCE_SKIN[i], target[i]])
  }
  if (tint.hair) {
    const base = hex(HAIR_COLORS[tint.hair.index])
    const [sb, sl] = SOURCE_HAIR[tint.hair.style]
    out.push([sb, base], [sl, mix(base, WHITE, 0.2)])
  }
  if (tint.outfit !== undefined) {
    const base = hex(OUTFIT_COLORS[tint.outfit])
    out.push([SOURCE_OUTFIT[0], base], [SOURCE_OUTFIT[1], mix(base, WHITE, 0.25)], [SOURCE_OUTFIT[2], shade(base, 0.78)])
  }
  return out
}

const cache = new Map<string, string>()

function render(src: string, tint: Tint): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) { resolve(src); return }
      ctx.drawImage(image, 0, 0)
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const map = pairs(tint)
      const px = data.data
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] === 0) continue
        for (const [from, to] of map) {
          if (px[i] === from[0] && px[i + 1] === from[1] && px[i + 2] === from[2]) {
            px[i] = to[0]; px[i + 1] = to[1]; px[i + 2] = to[2]
            break
          }
        }
      }
      ctx.putImageData(data, 0, 0)
      if (tint.glasses) {
        ctx.fillStyle = `rgb(${INK[0]} ${INK[1]} ${INK[2]})`
        for (const x0 of [4, 8]) {
          for (let dx = 0; dx < 4; dx += 1) {
            for (let dy = 0; dy < 3; dy += 1) {
              // outer sides and top/bottom rails; the inner sides stay open except for the bridge on the top row
              const inner = x0 === 4 ? dx === 3 : dx === 0
              const edge = dy === 0 || dy === 2 || (dx === (x0 === 4 ? 0 : 3))
              if (edge && !(inner && dy > 0)) ctx.fillRect(tint.glasses.x + x0 + dx, tint.glasses.y + 5 + dy, 1, 1)
            }
          }
        }
      }
      resolve(canvas.toDataURL('image/png'))
    }
    image.onerror = () => resolve(src)
    image.src = src
  })
}

/** The recoloured data URL of a sprite layer: the previous tinted one while the new one renders, null before any is ready (never the default colours). */
export function useTinted(src: string, tint: Tint): string | null {
  const key = `${src}|${JSON.stringify(tint)}`
  const [, setTick] = useState(0)
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (!src || cache.has(key)) return
    let alive = true
    void render(src, tint).then((url) => {
      cache.set(key, url)
      if (alive) setTick((n) => n + 1)
    })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const ready = cache.get(key)
  if (ready) last.current = ready
  return ready ?? last.current
}

/** A full-canvas sprite layer with the character's colours applied. */
export function TintedLayer({ src, tint, className = '' }: { src: string; tint: Tint; className?: string }) {
  const url = useTinted(src, tint)
  return url ? <img className={`office-scene__layer ${className}`.trim()} src={url} alt="" draggable={false} /> : null
}

/** A plain <img> variant for avatars (positioned by the caller). */
export function TintedImg({ src, tint, style }: { src: string; tint: Tint; style: React.CSSProperties }) {
  // Nothing to recolour (Tekir Abi): show the sprite file itself instead of waiting on a canvas copy, which iOS could leave blank.
  const plain = Object.keys(tint).length === 0
  const tinted = useTinted(plain ? '' : src, tint)
  const url = plain ? src : tinted
  return url ? <img src={url} alt="" draggable={false} style={style} /> : null
}
