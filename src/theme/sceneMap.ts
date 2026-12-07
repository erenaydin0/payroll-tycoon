import { SCENE_KEEP, type ScenePalette } from './themes'
import { parseColour, tone, type Rgb } from './tone'

/**
 * The exact colour-to-colour map of a scene palette: one source colour always gives the same result colour, found
 * from that colour alone (listed colours first, then the palette's tone). Results are remembered per colour, so a
 * layer with a few dozen colours costs a few dozen tone calls however many pixels it has.
 */
export function sceneRemap(palette: ScenePalette): (r: number, g: number, b: number) => Rgb {
  const listed = new Map<number, Rgb>()
  const pack = (r: number, g: number, b: number) => (r << 16) | (g << 8) | b
  for (const [from, to] of Object.entries(palette.colours ?? {})) {
    const source = parseColour(from)
    const target = parseColour(to)
    if (source && target) listed.set(pack(...source.rgb), target.rgb)
  }
  for (const hex of SCENE_KEEP) {
    const source = parseColour(hex)
    if (source) listed.set(pack(...source.rgb), source.rgb)
  }
  const memo = new Map<number, Rgb>()
  return (r, g, b) => {
    const key = pack(r, g, b)
    let result = memo.get(key) ?? listed.get(key)
    if (!result) result = tone([r, g, b], palette.tone)
    memo.set(key, result)
    return result
  }
}
