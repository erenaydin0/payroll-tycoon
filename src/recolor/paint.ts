/**
 * The pixel work of recolouring, loaded on first use (index.tsx): a look's tint over a sprite layer and a palette theme
 * over a room layer, each painted on a canvas and returned as a decoded PNG data URL.
 */
import { artOfUrl } from '../art/artFiles'
import { OUTFIT_COLORS } from '../look'
import { sceneRemap } from '../theme/sceneMap'
import { themeById, type ThemeId } from '../theme/themes'
import { INK, SOURCE_OUTFIT, WHITE, hex, mix, outfitPattern, pairs, type Tint } from './colors'
import { painter } from './grid'
import { drawFace, drawGlasses, drawHairstyle } from './head'
import { drawTop, drawTorsoAccessory } from './torso'

/**
 * Loads a sprite into a canvas, lets `edit` rewrite its pixels, and returns the result as a PNG data URL, decoded so it
 * can replace the file in one frame. Anything that fails gives the file itself: no canvas (or no DOM), a load error, a
 * throw while painting, or WebKit's empty "data:," when it is out of canvas memory (that one would draw nothing).
 */
function paintImage(src: string, edit: (data: ImageData, width: number) => void): Promise<string> {
  return new Promise<string>((resolve) => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') { resolve(src); return }
    const image = new Image()
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) { resolve(src); return }
        ctx.drawImage(image, 0, 0)
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
        edit(data, canvas.width)
        ctx.putImageData(data, 0, 0)
        const url = canvas.toDataURL('image/png')
        resolve(url.startsWith('data:image/png') ? url : src)
      } catch {
        resolve(src)
      }
    }
    image.onerror = () => resolve(src)
    image.src = src
  }).then((url) => (url === src ? url : decoded(url)))
}

/** Waits until the browser has decoded an image URL, so swapping an <img> to it never shows an empty frame. */
function decoded(url: string): Promise<string> {
  const image = new Image()
  image.src = url
  return image.decode().then(() => url, () => url)
}

/** Recolours a layer's pixels in place: `width` is the canvas width, k its resolution, (ox, oy) where its crop starts. */
export function tintPixels(data: ImageData, width: number, k: number, ox: number, oy: number, tint: Tint): void {
  const pt = painter(data, ox, oy)
  if (tint.top) drawTop(pt, tint.top, k)
  const map = pairs(tint)
  const px = data.data
  const base = tint.outfit !== undefined ? hex(OUTFIT_COLORS[tint.outfit]) : WHITE
  const fabric = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11 > 190 ? INK : WHITE
  const patternIndex = tint.pattern !== undefined ? tint.pattern - 1 : tint.outfit !== undefined ? Math.min(tint.outfit, 5) : -1
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue
    for (const [from, to] of map) {
      if (px[i] === from[0] && px[i + 1] === from[1] && px[i + 2] === from[2]) {
        let color = to
        if (from === SOURCE_OUTFIT[0] && patternIndex >= 0 && tint.patternOrigin) {
          const x = (i / 4) % width + ox - (tint.patternOrigin.x - 30) * k
          const y = Math.floor(i / 4 / width) + oy - tint.patternOrigin.y * k
          const amount = outfitPattern(patternIndex, x, y, k)
          if (amount) color = mix(to, fabric, amount)
        }
        px[i] = color[0]; px[i + 1] = color[1]; px[i + 2] = color[2]
        break
      }
    }
  }
  if (!tint.face?.scarf) drawHairstyle(pt, tint, k)
  drawFace(pt, tint, k, 'under')
  drawGlasses(pt, tint, k)
  drawFace(pt, tint, k, 'over')
  if (tint.top) drawTorsoAccessory(pt, tint.top, k)
}

/** A sprite layer with a look's tint, as a data URL (the file itself when anything fails). */
export function renderTint(src: string, tint: Tint): Promise<string> {
  // the layer's resolution and where its crop sits on the canvas: every look part is drawn at canvas positions
  const art = artOfUrl(src)
  const k = art?.res ?? 1
  const ox = (art?.rect.x ?? 0) * k, oy = (art?.rect.y ?? 0) * k
  return paintImage(src, (data, width) => tintPixels(data, width, k, ox, oy, tint))
}

const remappers = new Map<ThemeId, ReturnType<typeof sceneRemap>>()

/** The layer's exact colours mapped through the theme's palette: colour in, colour out, alpha and every pixel position untouched. */
export function renderScene(src: string, themeId: ThemeId): Promise<string> {
  const scene = themeById(themeId).scene
  if (!scene) return Promise.resolve(src)
  let remap = remappers.get(themeId)
  if (!remap) { remap = sceneRemap(scene); remappers.set(themeId, remap) }
  const map = remap
  return paintImage(src, (data) => remapPixels(data, map))
}

/** Every opaque pixel's colour through `map`; alpha and positions untouched. */
export function remapPixels(data: ImageData, map: (r: number, g: number, b: number) => readonly [number, number, number]): void {
  const px = data.data
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue
    const [r, g, b] = map(px[i], px[i + 1], px[i + 2])
    px[i] = r; px[i + 1] = g; px[i + 2] = b
  }
}
