/**
 * The portrait layers of a character (Avatar.tsx draws them) and the cache warm-up the office runs at startup
 * (usePreloadPeople), kept apart so the office does not load the portrait component itself.
 */
import { prepareTinted, type Tint } from './recolor'
import { KOKSAL_LOOK, type Look } from './look'
import { castById } from './cast'
import { lookTints } from './lookTint'
import { spriteFit, type ArtRes } from './sceneFit'
import { artUrl } from './art/artFiles'

// The portrait's head origin on the founder-sized canvas (the tints are cut around it).
const HEAD_ORIGIN = { x: 117, y: 81 }

/** The named characters that have a bust (ids in src/cast.ts). */
export type NamedPerson = 'tekir' | 'koksal' | 'nermin' | 'cem' | 'elif' | 'derya'
export const bustStem = (person: NamedPerson) => `Bust_${castById(person)?.sprite ?? 'Tekir'}`
const decoded = new Set<string>()

export function portraitLayers(look: Look | undefined, blink = false): { stem: string; tint: Tint; className?: string }[] {
  if (!look) return []
  const tints = lookTints(look, HEAD_ORIGIN)
  return [
    { stem: `Torso_${look.style}`, tint: tints.torso },
    { stem: `Head_${tints.headStyle}1`, tint: tints.head },
    ...(blink ? [{ stem: 'Blink_1', tint: tints.blink, className: 'avatar-blink' }] : []),
  ]
}

/** The art set a portrait of the default size (2 CSS px per art pixel) is drawn with on this screen. */
const defaultRes = (): ArtRes => spriteFit(2, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1).res

/** Warms the decode cache. A second argument of `true`, or Köksal Bey's look, preloads that named character's bust (existing callers in src/app keep working). */
export function preloadAvatar(look?: Look, tekir = false) {
  const named: NamedPerson | undefined = tekir ? 'tekir' : look === KOKSAL_LOOK ? 'koksal' : undefined
  const res = defaultRes()
  const layers = named ? [{ stem: bustStem(named), tint: {} as Tint }] : portraitLayers(look)
  for (const { stem, tint } of layers) {
    const url = artUrl(stem, res)
    const colored = look && !named ? prepareTinted(url, tint) : Promise.resolve(url)
    void colored.then((source) => {
      if (decoded.has(source)) return
      decoded.add(source)
      const image = new Image()
      image.src = source
      void image.decode().catch(() => decoded.delete(source))
    })
  }
}
