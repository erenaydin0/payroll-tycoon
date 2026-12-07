/** The recolouring instructions for each sprite layer of a seated person, from a Look. Shared by the office scene and avatars. */
import { headStyleOf, type Look, type LookStyle } from './look'
import type { Origin, Tint } from './recolor'

export interface LookTints {
  headStyle: LookStyle
  torso: Tint
  head: Tint
  blink: Tint
  hands: Tint
}

export function lookTints(look: Look, origin: Origin): LookTints {
  const headStyle = headStyleOf(look)
  return {
    headStyle,
    torso: { skin: look.skin, outfit: look.outfit, pattern: look.pattern, patternOrigin: origin, top: { origin, kind: look.top, style: look.style, accessory: look.accessory } },
    head: {
      skin: look.skin,
      hair: { style: headStyle, index: look.hair, hairstyle: look.hairstyle, origin },
      ...(look.glasses && { glasses: origin, frame: look.frame }),
      face: { origin, hair: look.hair, brows: look.brows, beard: look.beard, scarf: look.scarf, accessory: look.accessory },
    },
    blink: { skin: look.skin },
    hands: { skin: look.skin, outfit: look.outfit },
  }
}
