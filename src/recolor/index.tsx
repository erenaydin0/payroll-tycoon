/**
 * Recoloured sprite layers in React: a seated person's look (`TintedLayer`, `TintedImg`, `prepareTinted`) and the room
 * under a palette theme (`SceneImg`). This file keeps the caches and the hooks; the pixel work (paint.ts and the look
 * parts it draws) is a separate chunk loaded on the first recolour. Until a copy is ready a layer shows the art file
 * itself (same size, no layout shift), so the first paint never waits for it.
 */
import { useEffect, useRef, useState } from 'react'
import { currentThemeId, subscribeTheme, useThemeId } from '../theme/theme'
import { DEFAULT_THEME_ID, type ThemeId } from '../theme/themes'
import { artOfUrl } from '../art/artFiles'
import type { Tint } from './colors'

export type { Origin, Tint } from './colors'

/** The pixel painter; a failed fetch (web, offline) rejects and the caller keeps the art file. */
const loadPaint = () => import('./paint')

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

export function prepareTinted(src: string, tint: Tint): Promise<string> {
  const key = `${src}|${JSON.stringify(tint)}`
  const ready = cache.get(key)
  if (ready) return Promise.resolve(ready)
  let job = pending.get(key)
  if (!job) {
    job = loadPaint().then((paint) => paint.renderTint(src, tint)).then((url) => {
      if (url !== src) remember(key, url)
      pending.delete(key)
      return url
    }, () => {
      pending.delete(key)
      return src
    })
    pending.set(key, job)
  }
  return job
}

/**
 * What a tinted layer shows right now (pure, so it can be tested without a DOM): the tinted copy when it is ready, else
 * the previous tinted copy while a new one renders, else the art file itself at its set and rect (same size, so no
 * layout shift). A tint that never finishes or fails leaves the file in place for good: a head in default colours is
 * better than a seated body without one. Null only when there is no source at all.
 */
export function tintedSource(src: string, ready: string | undefined, previous: string | null): string | null {
  return ready ?? previous ?? (src || null)
}

/** The recoloured data URL of a sprite layer, falling back as `tintedSource` says while it renders or if it fails. */
export function useTinted(src: string, tint: Tint): string | null {
  const key = `${src}|${JSON.stringify(tint)}`
  const [, setTick] = useState(0)
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (!src || cache.has(key)) return
    let alive = true
    prepareTinted(src, tint).then((url) => {
      if (!alive || url === src) return // a failed render: the art file stays
      last.current = url
      setTick((n) => n + 1)
    }, () => undefined)
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const ready = cache.get(key)
  if (ready) last.current = ready
  return tintedSource(src, ready, last.current)
}

/** A sprite layer with the character's colours applied (placed by the caller's style). */
export function TintedLayer({ src, tint, className = '', style, art }: { src: string; tint: Tint; className?: string; style?: React.CSSProperties; art?: string }) {
  const url = useTinted(src, tint)
  return url ? <img className={`office-scene__layer ${className}`.trim()} src={url} alt="" draggable={false} style={style} data-art={art} /> : null
}

/** A plain <img> variant for avatars (positioned by the caller). */
export function TintedImg({ src, tint, style, className }: { src: string; tint: Tint; style: React.CSSProperties; className?: string }) {
  // Nothing to recolour (Tekir Abi): show the sprite file itself instead of waiting on a canvas copy, which iOS could leave blank.
  const plain = Object.keys(tint).length === 0
  const tinted = useTinted(plain ? '' : src, tint)
  const url = plain ? src : tinted
  return url ? <img className={className} src={url} alt="" draggable={false} style={style} /> : null
}

// ---------------------------------------------------------------- palette themes: room, furniture and decor layers
// Only the current theme's canvases of the current art resolution are kept: when the theme changes, or the scene moves
// to another art set (zoom, another screen), the other copies are dropped. The default theme never comes here (its
// layers are the art files themselves), so it costs no canvas and no memory.
const sceneCache = new Map<string, string>()
const scenePending = new Map<string, Promise<string>>()
const sceneKey = (themeId: ThemeId, src: string) => `${themeId}|${src}`
let sceneRes = 0
subscribeTheme(() => {
  const keep = `${currentThemeId()}|`
  for (const key of [...sceneCache.keys()]) if (!key.startsWith(keep)) sceneCache.delete(key)
})
/** A themed copy of a layer of another resolution is no longer shown once a new set is being painted. */
function keepSceneRes(src: string) {
  const res = artOfUrl(src)?.res ?? 1
  if (res === sceneRes) return
  sceneRes = res
  for (const key of [...sceneCache.keys()]) if ((artOfUrl(key.slice(key.indexOf('|') + 1))?.res ?? 1) !== res) sceneCache.delete(key)
}

function prepareScene(src: string, themeId: ThemeId): Promise<string> {
  const key = sceneKey(themeId, src)
  const ready = sceneCache.get(key)
  if (ready) return Promise.resolve(ready)
  let job = scenePending.get(key)
  if (!job) {
    keepSceneRes(src)
    job = loadPaint().then((paint) => paint.renderScene(src, themeId), () => src).then((url) => {
      scenePending.delete(key)
      if (url !== src && themeId === currentThemeId() && (artOfUrl(src)?.res ?? 1) === sceneRes) sceneCache.set(key, url)
      return url
    })
    scenePending.set(key, job)
  }
  return job
}

/**
 * The art file's URL under the current theme: the file itself for the default theme, else the recoloured copy. While a
 * copy renders, the previous theme's copy stays; on a cold start there is none, so the layer shows the art file itself
 * (same size, so no layout shift) rather than leaving the room empty, and the painted copy replaces it in one frame.
 */
function useSceneSrc(src: string): string {
  const themeId = useThemeId()
  const key = sceneKey(themeId, src)
  const [, setTick] = useState(0)
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (themeId === DEFAULT_THEME_ID || sceneCache.has(key)) return
    let alive = true
    void prepareScene(src, themeId).then((url) => {
      if (!alive) return
      last.current = url // a failed render gives the file itself: better default colours than a missing desk
      setTick((n) => n + 1)
    })
    return () => { alive = false }
  }, [key, src, themeId])
  if (themeId === DEFAULT_THEME_ID) return src
  const ready = sceneCache.get(key)
  if (ready) last.current = ready
  return ready ?? last.current ?? src
}

/** A room, furniture or decor layer (a cropped art file) in the current palette theme. */
export function SceneImg({ src, className = '', style, art }: { src: string; className?: string; style?: React.CSSProperties; art?: string }) {
  return <img className={className} src={useSceneSrc(src)} alt="" draggable={false} style={style} data-art={art} />
}
