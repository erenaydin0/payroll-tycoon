/**
 * The palette themes: the catalogue is the only place (besides the `:root` token block in styles.css and the
 * generated themes.css) where theme colours are written. To add a theme see "Temalar" in docs/dev/PIXEL_ART.md.
 */
import { contrast, parseColour } from './colour'
import type { Tone } from './tone'

export type ThemeId = 'varsayilan' | 'gece' | 'sepya' | 'nane' | 'gunbatimi'

export interface UiPalette {
  /** Tone for the bluish and beige neutrals (backgrounds, text, lines) and the accents named after a hue. */
  neutral: Tone
  /** Saturation multiplier for the status colours (red, green, olive, coral...), whose hue is never moved. */
  accentSat: number
  /** Exact token values that win over the computed ones (a token name without the leading dashes). */
  tokens?: Readonly<Record<string, string>>
}

export interface ScenePalette {
  /** Applied to every colour of the room, furniture and decor layers (never to people). */
  tone: Tone
  /** Exact source colour (#rrggbb) to exact result colour, winning over the tone. */
  colours?: Readonly<Record<string, string>>
}

export interface Theme {
  id: ThemeId
  /** Turkish name shown on the swatch card. */
  name: string
  /** Colour of the status bar and the `theme-color` meta; equals the theme's --cream token (checked by a test). */
  themeColor: string
  /** Page, primary and accent colours for the swatch card (checked against the generated tokens by a test). */
  swatch: readonly [page: string, primary: string, accent: string]
  /** null: the default theme, which keeps the stylesheet and the art file bytes exactly as they are. */
  ui: UiPalette | null
  scene: ScenePalette | null
}

export const DEFAULT_THEME_ID: ThemeId = 'varsayilan'

/** Outline ink: shared by furniture and people, so every theme keeps it and the outlines stay consistent. */
export const SCENE_KEEP: readonly string[] = ['#1a2838']

export const THEMES: readonly Theme[] = [
  { id: 'varsayilan', name: 'Varsayılan', themeColor: '#f3eee5', swatch: ['#f3eee5', '#486a87', '#e59b74'], ui: null, scene: null },
  {
    id: 'gece', name: 'Gece', themeColor: '#1f293e', swatch: ['#1f293e', '#8695ba', '#e59b74'],
    ui: { neutral: { to: 222, keep: 0, sat: 0.9, tint: 0.3, resist: 1, resistFrom: 0.2, snapHue: true, maxSat: 0.4, luminance: 0.012 }, accentSat: 0.9, tokens: { coral: '#e59b74' } },
    scene: { tone: { to: 225, keep: 0, sat: 0.6, lo: 0.08, hi: 0.66 } },
  },
  {
    id: 'sepya', name: 'Sepya', themeColor: '#f2eee8', swatch: ['#f2eee8', '#796249', '#daa081'],
    ui: { neutral: { to: 32, keep: 0, sat: 0.8, resist: 0.6, luminance: 'keep' }, accentSat: 0.8 },
    scene: { tone: { to: 32, keep: 0.05, sat: 0.8, lo: 0.08, hi: 0.93 } },
  },
  {
    id: 'nane', name: 'Nane', themeColor: '#e5f2e8', swatch: ['#e5f2e8', '#407159', '#e59b74'],
    ui: { neutral: { to: 145, keep: 0.1, sat: 0.9, resist: 0.6, luminance: 'keep' }, accentSat: 1 },
    scene: { tone: { to: 140, keep: 0.4, sat: 0.85, lo: 0.06, hi: 0.97 } },
  },
  {
    id: 'gunbatimi', name: 'Gün batımı', themeColor: '#f5ede9', swatch: ['#f5ede9', '#995155', '#e59b74'],
    ui: { neutral: { to: 14, keep: 0.1, sat: 1, resist: 0.6, luminance: 'keep' }, accentSat: 1 },
    scene: { tone: { to: 14, keep: 0.12, sat: 1.3, lo: 0.1, hi: 0.97 } },
  },
]

export const themeById = (id: string | null | undefined): Theme => THEMES.find((theme) => theme.id === id) ?? THEMES[0]

/**
 * True when the theme's top bar (its `themeColor`) is dark, so the status bar icons must be light. Derived from the
 * colour itself, not a second flag that could disagree with it: whichever of white and black reads better on it.
 */
export function isDarkTheme(theme: Theme): boolean {
  const bar = parseColour(theme.themeColor)!.rgb
  return contrast(bar, [255, 255, 255]) > contrast(bar, [0, 0, 0])
}
