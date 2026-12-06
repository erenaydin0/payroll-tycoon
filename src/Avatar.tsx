import { TintedImg, type Tint } from './recolor'
import type { Look } from './look'

const assets = `${import.meta.env.BASE_URL}assets/`
const src = (name: string) => `${assets}PT_PIX_${name}_v001.png`

// The founder-sized sprite set draws a seated person on a 240x160 canvas; this window shows head and shoulders.
const WINDOW = { x: 109, y: 55, w: 32, h: 43, canvasW: 240, canvasH: 160 }
const HEAD_ORIGIN = { x: 117, y: 59 }
// Tekir Abi lives on the 280x190 canvas of the second office.
const TEKIN = { x: 24, y: 50, w: 36, h: 36, canvasW: 290, canvasH: 188 }

type Props = { look?: Look; tekin?: boolean; scale?: number; label?: string }

/** A small portrait of a character: head and shoulders from the same sprites as the office scene. */
export default function Avatar({ look, tekin = false, scale = 2, label }: Props) {
  const win = tekin ? TEKIN : WINDOW
  const layer = (name: string, tint: Tint) => (
    <TintedImg src={src(name)} tint={tint} style={{ position: 'absolute', left: -win.x * scale, top: -win.y * scale, width: win.canvasW * scale, height: win.canvasH * scale, imageRendering: 'pixelated', maxWidth: 'none' }} />
  )
  return (
    <span className="avatar-box" role="img" aria-label={label ?? 'Karakter'} style={{ width: win.w * scale, height: win.h * scale }}>
      {tekin || !look ? layer('S2_Tekin_a', {}) : (
        <>
          {layer(`Torso_${look.style}`, { outfit: look.outfit, patternOrigin: HEAD_ORIGIN })}
          {layer(`Head_${look.hairstyle ? 'm' : look.style}1`, { skin: look.skin, hair: { style: look.hairstyle ? 'm' : look.style, index: look.hair, hairstyle: look.hairstyle, origin: HEAD_ORIGIN }, glasses: look.glasses ? HEAD_ORIGIN : undefined })}
        </>
      )}
    </span>
  )
}
