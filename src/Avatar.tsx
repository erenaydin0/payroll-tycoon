import { prepareTinted, TintedImg, type Tint } from './recolor'
import { ProfileIcon } from './icons'
import { KOKSAL_LOOK, type Look } from './look'
import { castById } from './cast'
import { lookTints } from './lookTint'
import { spriteFit, type ArtRes } from './sceneFit'
import { useDevicePixelRatio } from './useDevicePixelRatio'
import { artRect, artUrl } from './art/artFiles'

// The founder-sized sprite set draws a seated person on the 240x182 first-floor canvas; this window shows head and shoulders.
const WINDOW = { x: 109, y: 77, w: 32, h: 43 }
// Head only (creator tiles): room above for buns and headsets, below for beards and a headscarf's drape.
const HEAD_WINDOW = { x: 109, y: 75, w: 32, h: 30 }
const HEAD_ORIGIN = { x: 117, y: 81 }
// The named characters' portraits are 40x48 busts on their own canvas (PT_PIX_Bust_<sprite>), drawn straight onto the card.
const BUST = { x: 0, y: 0, w: 40, h: 48 }
/** The named characters that have a bust (ids in src/cast.ts). */
export type NamedPerson = 'tekir' | 'koksal' | 'nermin' | 'cem' | 'elif' | 'derya'
const bustStem = (person: NamedPerson) => `Bust_${castById(person)?.sprite ?? 'Tekir'}`
const decoded = new Set<string>()

function portraitLayers(look: Look | undefined, blink = false): { stem: string; tint: Tint; className?: string }[] {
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

type Props = { look?: Look; person?: NamedPerson; scale?: number; label?: string; alive?: boolean; crop?: 'portrait' | 'head' }

/**
 * A small portrait of a character: head and shoulders from the same sprites as the office scene. `scale` is the wanted
 * CSS pixels per art pixel; the drawn scale snaps to whole device pixels and the art set is the finest that divides it.
 */
export default function Avatar({ look, person, scale: requested = 2, label, alive = false, crop = 'portrait' }: Props) {
  const { scale, res } = spriteFit(requested, useDevicePixelRatio())
  const win = person ? BUST : crop === 'head' ? HEAD_WINDOW : WINDOW
  const layers = person ? [{ stem: bustStem(person), tint: {} as Tint, className: undefined }] : portraitLayers(look, alive)
  return (
    <span className={`avatar-box${alive ? ' avatar-box--alive' : ''}`} role="img" aria-label={label ?? 'Karakter'} style={{ width: win.w * scale, height: win.h * scale, ['--px' as string]: `${scale}px` }}>
      <span className="avatar-placeholder"><ProfileIcon /></span>
      <span className="avatar-body">
        {layers.map(({ stem, tint, className }, index) => {
          const rect = artRect(stem)
          return <TintedImg key={index} className={className} src={artUrl(stem, res)} tint={tint} style={{ position: 'absolute', left: (rect.x - win.x) * scale, top: (rect.y - win.y) * scale, width: rect.w * scale, height: rect.h * scale, imageRendering: 'pixelated', maxWidth: 'none' }} />
        })}
      </span>
    </span>
  )
}
