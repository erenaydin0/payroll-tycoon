/**
 * Tekir's cat (E3, a Kaşe unlock): a small ginger tabby that roams a few steps near the door and back, drawn as whole
 * canvas pixels so it scales like the rest of the art. A tap makes it meow and counts a pet (PET_CAT, "Tekir'in dostu").
 */
import { useEffect, useState, type CSSProperties } from 'react'
import { DOOR_FEET_Y, WALKER_X } from '../cast'
import type { ArtLevel } from '../sceneFit'
import { px } from './art'

/** The sprite, facing left: o fur, s stripe, e eye. 12 × 8 canvas pixels. */
const ROWS = [
  'o..o........',
  'oooo........',
  'eoeo.....o..',
  'oooo......o.',
  '.ooooooo..o.',
  '.osososoooo.',
  '.oooooooooo.',
  '.o.o...o.o..',
]
const FILL: Record<string, string> = { o: 'var(--amber-42)', s: 'var(--amber-28)', e: 'var(--navy)' }
const W = ROWS[0].length
const H = ROWS.length
/** Where it sits: on the open floor in front of the door, clear of Tekir and Elif; it roams 2:1 isometric steps from there. */
const SPOT = { dx: 44, dy: 20 }
const ROAM = { x: 28, y: 14 }
const MEOW_MS = 1200

const PIXELS = ROWS.flatMap((row, y) => [...row].map((c, x) => (FILL[c] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={FILL[c]} /> : null)))

export default function SceneCat({ level, onPet }: { level: ArtLevel; onPet: () => void }) {
  const [meow, setMeow] = useState(0)
  useEffect(() => {
    if (!meow) return
    const timer = setTimeout(() => setMeow(0), MEOW_MS)
    return () => clearTimeout(timer)
  }, [meow])
  const x = WALKER_X + SPOT.dx
  const y = DOOR_FEET_Y[level] + SPOT.dy
  const vars = { left: px(x), top: px(y), '--roam-x': px(ROAM.x), '--roam-y': px(ROAM.y), '--roam-steps': ROAM.y } as CSSProperties
  return (
    <div className="office-scene__cat" style={vars}>
      <svg className="office-scene__cat-art" viewBox={`0 0 ${W} ${H}`} width={px(W)} height={px(H)} shapeRendering="crispEdges" aria-hidden="true">{PIXELS}</svg>
      {meow > 0 && <span className="mood-bubble office-scene__meow" role="status">Miyav!</span>}
      <button type="button" className="scene-hotspot office-scene__cat-spot" aria-label="Kediyi sev" onClick={() => { setMeow((n) => n + 1); onPet() }}></button>
    </div>
  )
}
