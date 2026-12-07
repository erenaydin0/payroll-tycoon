import { prepareTinted, TintedImg, type Tint } from './recolor'
import { ProfileIcon } from './icons'
import { GOKSEL_LOOK, type Look } from './look'
import { castById } from './cast'
import { lookTints } from './lookTint'
import { spriteScale } from './sceneFit'
import { useDevicePixelRatio } from './useDevicePixelRatio'

const assets = `${import.meta.env.BASE_URL}assets/`
const src = (name: string) => `${assets}PT_PIX_${name}_v001.png`

// The founder-sized sprite set draws a seated person on a 240x182 canvas; this window shows head and shoulders.
const WINDOW = { x: 109, y: 77, w: 32, h: 43, canvasW: 240, canvasH: 182 }
// Head only (creator tiles): room above for buns and headsets, below for beards and a headscarf's drape.
const HEAD_WINDOW = { x: 109, y: 75, w: 32, h: 30, canvasW: 240, canvasH: 182 }
const HEAD_ORIGIN = { x: 117, y: 81 }
// The named characters' portraits are 40x48 busts on their own canvas (PT_PIX_Bust_<sprite>), drawn straight onto the card.
const BUST = { w: 40, h: 48 }
/** The named characters that have a bust (ids in src/cast.ts). */
export type NamedPerson = 'tekir' | 'koksal'
const bustUrl = (person: NamedPerson) => src(`Bust_${castById(person)?.sprite ?? 'Tekir'}`)
const decoded = new Set<string>()

// The creator's big preview uses the sharper second-office sprites (stored at 2x).
const HIRES_WINDOW = { x: 111, y: 63, w: 32, h: 43, canvasW: 290, canvasH: 210 }
const HIRES_ORIGIN = { x: 119, y: 67 }

function portraitLayers(look?: Look, hires = false, blink = false): { url: string; tint: Tint; className?: string }[] {
  if (!look) return []
  const p = hires ? 'S2_' : ''
  const tints = lookTints(look, hires ? HIRES_ORIGIN : HEAD_ORIGIN)
  return [
    { url: src(`${p}Torso_${look.style}`), tint: tints.torso },
    { url: src(`${p}Head_${tints.headStyle}1`), tint: tints.head },
    ...(blink ? [{ url: src(`${p}Blink_1`), tint: tints.blink, className: 'avatar-blink' }] : []),
  ]
}

/** Warms the decode cache. A second argument of `true`, or Köksal Bey's look, preloads that named character's bust (existing callers in src/app keep working). */
export function preloadAvatar(look?: Look, tekir = false) {
  const named: NamedPerson | undefined = tekir ? 'tekir' : look === GOKSEL_LOOK ? 'koksal' : undefined
  const layers = named ? [{ url: bustUrl(named), tint: {} as Tint }] : portraitLayers(look)
  for (const { url, tint } of layers) {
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

type Props = { look?: Look; person?: NamedPerson; scale?: number; label?: string; hires?: boolean; alive?: boolean; crop?: 'portrait' | 'head' }

/** A small portrait of a character: head and shoulders from the same sprites as the office scene. `scale` is the wanted CSS pixels per art pixel; the drawn scale snaps to whole device pixels. */
export default function Avatar({ look, person, scale: requested = 2, label, hires = false, alive = false, crop = 'portrait' }: Props) {
  // Whole device pixels per art pixel (a 2x-stored hires sprite: an even number), so portraits stay crisp at DPR 2.625 and 3.
  const scale = spriteScale(requested, useDevicePixelRatio(), hires && !person ? 2 : 1)
  const win = person ? { ...BUST, x: 0, y: 0, canvasW: BUST.w, canvasH: BUST.h } : hires ? HIRES_WINDOW : crop === 'head' ? HEAD_WINDOW : WINDOW
  return (
    <span className={`avatar-box${alive ? ' avatar-box--alive' : ''}`} role="img" aria-label={label ?? 'Karakter'} style={{ width: win.w * scale, height: win.h * scale, ['--px' as string]: `${scale}px` }}>
      <span className="avatar-placeholder"><ProfileIcon /></span>
      <span className="avatar-body">
        {(person ? [{ url: bustUrl(person), tint: {} as Tint, className: undefined }] : portraitLayers(look, hires, alive)).map(({ url, tint, className }, index) => <TintedImg key={index} className={className} src={url} tint={tint} style={{ position: 'absolute', left: -win.x * scale, top: -win.y * scale, width: win.canvasW * scale, height: win.canvasH * scale, imageRendering: 'pixelated', maxWidth: 'none' }} />)}
      </span>
    </span>
  )
}
