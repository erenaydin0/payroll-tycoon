// @vitest-environment node
import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildThemeCss, readColourTokens, themeTokens, type ColourToken } from './themeCss'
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
