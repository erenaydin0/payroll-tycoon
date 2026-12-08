import { TintedImg, type Tint } from './recolor'
import { ProfileIcon } from './icons'
import type { Look } from './look'
import { spriteFit } from './sceneFit'
import { useDevicePixelRatio } from './useDevicePixelRatio'
import { artRect, artUrl } from './art/artFiles'
import { bustStem, portraitLayers, type NamedPerson } from './avatarArt'

export type { NamedPerson } from './avatarArt'

// The founder-sized sprite set draws a seated person on the 240x182 first-floor canvas; this window shows head and shoulders.
const WINDOW = { x: 109, y: 77, w: 32, h: 43 }
// Head only (creator tiles): room above for buns and headsets, below for beards and a headscarf's drape.
const HEAD_WINDOW = { x: 109, y: 75, w: 32, h: 30 }
// The named characters' portraits are 40x48 busts on their own canvas (PT_PIX_Bust_<sprite>), drawn straight onto the card.
const BUST = { x: 0, y: 0, w: 40, h: 48 }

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
