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
type Origin = { x: number; y: number }

// Hair above the common face. Each row is 16 pixels, anchored to the head sprite.
const HAIR_CROWNS = [
  null,
  ['.....oooooooo...', '...oHHHHhhhho...', '..oHHHhhhhhhho..', '..ohhssssshhho..', '..ohssssssssho..'],
  ['....oo..oo......', '..oohhoohhoo....', '.ohHHhhHHhhho...', '.oohhhhhhhohoo..', '..ohhsssshhhho..'],
  ['.....oooo.......', '....ohhHho......', '.....ohho.......', '....oooooooo....', '...ohHHhhhhho...', '..ohhhhhhhhhho..', '..ohhsssssshho..', '..ohssssssssho..'],
  ['....oooooooo....', '...ohhhHHhhho...', '..ohhHHhhhhhho..', '.ohhhssssshhhho.', '.ohhsssssssshho.'],
] as const

function outfitPattern(index: number, x: number, y: number): number {
  switch (index) {
    case 0: return x % 4 === 0 ? 0.32 : 0
    case 1: return x % 5 === 0 || y % 5 === 0 ? 0.25 : 0
    case 2: return y % 4 === 0 ? 0.32 : 0
    case 3: return Math.abs(x % 6 - 3) + Math.abs(y % 6 - 3) === 3 ? 0.28 : 0
    case 4: return x % 5 === 0 && y % 4 === 0 ? 0.55 : 0
    default: return (x + y) % 5 === 0 ? 0.38 : 0
  }
}

export interface Tint {
  skin?: Look['skin']
  hair?: { style: LookStyle; index: number; hairstyle: number; origin: Origin }
  outfit?: number
  patternOrigin?: Origin
  glasses?: Origin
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

// Finished data URLs, oldest first. Each is a full-canvas PNG, so the cache keeps only the most recent ones:
// enough for every layer of the biggest office plus the avatars, without growing for a whole ten-year game.
const cache = new Map<string, string>()
const CACHE_LIMIT = 400
function remember(key: string, url: string) {
  cache.delete(key)
  cache.set(key, url)
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!)
}
const pending = new Map<string, Promise<string>>()

function drawHairstyle(ctx: CanvasRenderingContext2D, tint: Tint) {
  if (!tint.hair) return
  const { index, hairstyle, origin } = tint.hair
  const rows = HAIR_CROWNS[hairstyle]
  if (!rows) return
  const base = hex(HAIR_COLORS[index])
  const palette: Record<string, RGB> = { o: INK, h: base, H: mix(base, WHITE, 0.24), s: hex(SKIN_COLORS[(tint.skin ?? 1) - 1]) }
  const top = origin.y + 5 - rows.length
  ctx.clearRect(origin.x, top, 16, rows.length)
  const pixel = (x: number, y: number, symbol: string) => {
    const color = palette[symbol]
    if (!color) return
    ctx.fillStyle = `rgb(${color.join(' ')})`
    ctx.fillRect(origin.x + x, y, 1, 1)
  }
  rows.forEach((row, dy) => [...row].forEach((symbol, dx) => pixel(dx, top + dy, symbol)))
  if (hairstyle !== 4) return
  for (let y = 5; y <= 16; y += 1) {
    for (const x of [1, 2, 13, 14]) pixel(x, origin.y + y, y === 16 || x === 1 || x === 14 ? 'o' : 'h')
  }
}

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
      const fabric = tint.outfit === 1 ? INK : WHITE
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] === 0) continue
        for (const [from, to] of map) {
          if (px[i] === from[0] && px[i + 1] === from[1] && px[i + 2] === from[2]) {
            let color = to
            if (from === SOURCE_OUTFIT[0] && tint.outfit !== undefined && tint.patternOrigin) {
              const x = (i / 4) % canvas.width - tint.patternOrigin.x + 30
              const y = Math.floor(i / 4 / canvas.width) - tint.patternOrigin.y
              const amount = outfitPattern(tint.outfit, x, y)
              if (amount) color = mix(to, fabric, amount)
            }
            px[i] = color[0]; px[i + 1] = color[1]; px[i + 2] = color[2]
            break
          }
        }
      }
      ctx.putImageData(data, 0, 0)
      drawHairstyle(ctx, tint)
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

export function prepareTinted(src: string, tint: Tint): Promise<string> {
  const key = `${src}|${JSON.stringify(tint)}`
  const ready = cache.get(key)
  if (ready) return Promise.resolve(ready)
  let job = pending.get(key)
  if (!job) {
    job = render(src, tint).then((url) => {
      if (url !== src) remember(key, url)
      pending.delete(key)
      return url
    })
    pending.set(key, job)
  }
  return job
}

/** The recoloured data URL of a sprite layer: the previous tinted one while the new one renders, null before any is ready (never the default colours). */
export function useTinted(src: string, tint: Tint): string | null {
  const key = `${src}|${JSON.stringify(tint)}`
  const [, setTick] = useState(0)
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (!src || cache.has(key)) return
    let alive = true
    void prepareTinted(src, tint).then((url) => {
      if (!alive || url === src) return // a failed render returns the untinted sprite: keep showing nothing rather than default colours
      last.current = url
      setTick((n) => n + 1)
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
