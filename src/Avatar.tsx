import { prepareTinted, TintedImg, type Tint } from './recolor'
import { ProfileIcon } from './icons'
import type { Look } from './look'
import { lookTints } from './lookTint'

const assets = `${import.meta.env.BASE_URL}assets/`
const src = (name: string) => `${assets}PT_PIX_${name}_v001.png`

// The founder-sized sprite set draws a seated person on a 240x160 canvas; this window shows head and shoulders.
const WINDOW = { x: 109, y: 55, w: 32, h: 43, canvasW: 240, canvasH: 160 }
// Head only (creator tiles): room above for buns and headsets, below for beards and a headscarf's drape.
const HEAD_WINDOW = { x: 109, y: 53, w: 32, h: 30, canvasW: 240, canvasH: 160 }
const HEAD_ORIGIN = { x: 117, y: 59 }
// Tekir Abi lives on the 280x190 canvas of the second office.
const TEKIN = { x: 24, y: 50, w: 36, h: 36, canvasW: 290, canvasH: 188 }
const decoded = new Set<string>()

// The creator's big preview uses the sharper second-office sprites (stored at 2x).
const HIRES_WINDOW = { x: 111, y: 41, w: 32, h: 43, canvasW: 290, canvasH: 188 }
const HIRES_ORIGIN = { x: 119, y: 45 }

function portraitLayers(look?: Look, tekin = false, hires = false, blink = false): { url: string; tint: Tint; className?: string }[] {
  if (tekin || !look) return [{ url: src('S2_Tekin_a'), tint: {} }]
  const p = hires ? 'S2_' : ''
  const tints = lookTints(look, hires ? HIRES_ORIGIN : HEAD_ORIGIN)
  return [
    { url: src(`${p}Torso_${look.style}`), tint: tints.torso },
    { url: src(`${p}Head_${tints.headStyle}1`), tint: tints.head },
    ...(blink ? [{ url: src(`${p}Blink_1`), tint: tints.blink, className: 'avatar-blink' }] : []),
  ]
}

export function preloadAvatar(look?: Look, tekin = false) {
  for (const { url, tint } of portraitLayers(look, tekin)) {
    const colored = look && !tekin ? prepareTinted(url, tint) : Promise.resolve(url)
    void colored.then((source) => {
      if (decoded.has(source)) return
      decoded.add(source)
      const image = new Image()
      image.src = source
      void image.decode().catch(() => decoded.delete(source))
    })
  }
}

type Props = { look?: Look; tekin?: boolean; scale?: number; label?: string; hires?: boolean; alive?: boolean; crop?: 'portrait' | 'head' }

/** A small portrait of a character: head and shoulders from the same sprites as the office scene. */
export default function Avatar({ look, tekin = false, scale = 2, label, hires = false, alive = false, crop = 'portrait' }: Props) {
  const win = tekin ? TEKIN : hires ? HIRES_WINDOW : crop === 'head' ? HEAD_WINDOW : WINDOW
  return (
    <span className={`avatar-box${alive ? ' avatar-box--alive' : ''}`} role="img" aria-label={label ?? 'Karakter'} style={{ width: win.w * scale, height: win.h * scale, ['--px' as string]: `${scale}px` }}>
      <span className="avatar-placeholder"><ProfileIcon /></span>
      <span className="avatar-body">
        {portraitLayers(look, tekin, hires, alive).map(({ url, tint, className }, index) => <TintedImg key={index} className={className} src={url} tint={tint} style={{ position: 'absolute', left: -win.x * scale, top: -win.y * scale, width: win.canvasW * scale, height: win.canvasH * scale, imageRendering: 'pixelated', maxWidth: 'none' }} />)}
      </span>
    </span>
  )
}
