// @vitest-environment node
import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FLOORS, buildThemeCss, readColourTokens, themeTokens, type ColourToken } from './themeCss'
import { THEMES, SCENE_KEEP, isDarkTheme, themeById } from './themes'
import { contrast, parseColour, toHex, type Rgb } from './tone'

const stylesCss = readFileSync('src/styles.css', 'utf8')
const tokens = readColourTokens(stylesCss)
const css = buildThemeCss(stylesCss)

// `npm run themes` rewrites the generated stylesheet; a plain test run only checks that it is current.
if (process.env.UPDATE_THEMES) writeFileSync('src/theme/themes.css', css)

describe('generated theme stylesheet', () => {
  it('is up to date with styles.css and the catalogue (run `npm run themes`)', () => {
    expect(readFileSync('src/theme/themes.css', 'utf8')).toBe(css)
  })

  it('has one block per non-default theme and overrides every colour token', () => {
    for (const theme of THEMES) {
      const block = css.includes(`:root[data-theme="${theme.id}"]`)
      expect(block).toBe(theme.ui !== null)
    }
    expect(tokens.length).toBeGreaterThan(150)
    expect(readColourTokens(css.replace(/:root\[[^\]]*\]/g, ':root')).length).toBe(tokens.length)
  })

  it('keeps the source notation (alpha tokens stay alpha tokens)', () => {
    for (const theme of THEMES.filter((t) => t.ui)) {
      const values = themeTokens(theme, tokens)
      for (const { name, value } of tokens) {
        if (theme.ui!.tokens?.[name.slice(2)]) continue // hand-set on purpose
        const was = parseColour(value)!
        const now = parseColour(values[name])!
        expect(now, `${theme.id} ${name}`).not.toBeNull()
        expect(Math.abs(now.alpha - was.alpha), `${theme.id} ${name} alpha`).toBeLessThan(0.01)
      }
    }
  })
})

/** Hue in degrees (0..360) of an opaque colour; 0 for greys. */
const hueOf = ([r, g, b]: Rgb): number => {
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  if (d === 0) return 0
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return h * 60
}

const resolve = (id: string, list: readonly ColourToken[]) => {
  const values = themeTokens(themeById(id), list)
  return (name: string): Rgb => parseColour(values[`--${name}`])!.rgb
}

/** [text, background, minimum ratio]: 4.5 for body text, 3 for large text and icons (WCAG AA). */
const PAIRS: readonly (readonly [string, string, number])[] = [
  ['navy', 'cream', 4.5], ['navy', 'surface', 4.5], ['navy', 'surface-warm', 4.5], ['navy', 'frost', 4.5],
  ['navy', 'ok-soft', 4.5], ['navy', 'warn-soft', 4.5], ['navy', 'bad-soft', 4.5],
  ['text-soft', 'surface', 4.5], ['text-soft', 'cream', 4.5], ['text-muted', 'surface', 4.5], ['text-muted', 'cream', 4.5],
  ['slate', 'cream', 4.5], ['slate', 'surface', 4.5], ['cream', 'slate', 4.5],
  ['on-accent', 'bad', 4.5], ['ok', 'surface', 4.5], ['bad', 'bad-soft', 4.5], ['bad', 'cream', 4.5],
  ['tag-text', 'tag-bg', 4.5], // name tags in the office scene
  ['blue-48', 'surface-warm', 3],
  // The month button's three states: its label on the green, amber and red fills
  ['on-accent', 'green-30-3', 4.5], ['on-accent', 'orange-35-2', 4.5], ['on-accent', 'red-44', 4.5],
]

describe('theme contrast (WCAG AA)', () => {
  for (const theme of THEMES) {
    it(`${theme.name}: key text and icon colours`, () => {
      const colour = resolve(theme.id, tokens)
      const failing = PAIRS.map(([fg, bg, min]) => ({ fg, bg, min, ratio: contrast(colour(fg), colour(bg)) }))
        .filter((pair) => pair.ratio < pair.min)
        .map((pair) => `${pair.fg} on ${pair.bg}: ${pair.ratio.toFixed(2)} < ${pair.min}`)
      expect(failing).toEqual([])
    })

    it(`${theme.name}: the pairs the default palette misses are lifted (FLOORS)`, () => {
      if (!theme.ui) return // the default theme keeps its look; its misses are listed in docs/dev/PIXEL_ART.md
      const colour = resolve(theme.id, tokens)
      const failing = FLOORS.flatMap(({ token, against, min }) => against
        .map((other) => ({ token, other, min, ratio: contrast(colour(token), colour(other)) }))
        .filter((pair) => pair.ratio < pair.min)
        .map((pair) => `${pair.token} on ${pair.other}: ${pair.ratio.toFixed(2)} < ${pair.min}`))
      expect(failing).toEqual([])
    })

    it(`${theme.name}: the month button keeps its green, amber and red meaning, and scrims stay dark`, () => {
      const colour = resolve(theme.id, tokens)
      const hue = (name: string) => hueOf(colour(name))
      expect(hue('green-30-3'), 'go (ok)').toBeGreaterThan(100)
      expect(hue('green-30-3'), 'go (ok)').toBeLessThan(180)
      expect(hue('orange-35-2'), 'warning (tight)').toBeGreaterThan(15)
      expect(hue('orange-35-2'), 'warning (tight)').toBeLessThan(50)
      expect(Math.min(hue('red-44'), 360 - hue('red-44')), 'danger (over)').toBeLessThan(20)
      // a modal's dimming must darken the page; a light scrim would wash it out
      expect(contrast(colour('blue-16-a50'), [0, 0, 0]), 'scrim').toBeLessThan(2)
    })

    it(`${theme.name}: status bar colour and swatch follow the tokens`, () => {
      const colour = resolve(theme.id, tokens)
      expect(theme.themeColor).toBe(toHex(colour('cream')))
      expect(theme.swatch).toEqual([toHex(colour('cream')), toHex(colour('slate')), toHex(colour('coral'))])
    })
  }
})

describe('status bar icons', () => {
  it('are light only on the dark theme', () => {
    expect(THEMES.filter(isDarkTheme).map((t) => t.id)).toEqual(['gece'])
  })
})

describe('catalogue', () => {
  it('has unique ids, Turkish names and a default theme without overrides', () => {
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length)
    expect(THEMES[0].ui).toBeNull()
    expect(THEMES[0].scene).toBeNull()
    expect(THEMES.length).toBeGreaterThanOrEqual(5)
    for (const theme of THEMES.slice(1)) expect(theme.ui && theme.scene).toBeTruthy()
  })

  it('never remaps the outline ink', () => {
    expect(SCENE_KEEP).toContain('#1a2838')
  })
})
