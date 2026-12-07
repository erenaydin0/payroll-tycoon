import { DEFAULT_THEME_ID, THEMES, type ThemeId } from './themes'

/**
 * Who may use which theme. The default theme is always free; the others will be unlocked with the premium currency
 * (Kaşe) or achievements (docs/MOBIL_GECIS.md 5.3, 8). Until the wallet exists every theme is unlocked.
 */
export function isThemeUnlocked(themeId: string, ownedThemeIds: readonly string[]): boolean {
  return themeId === DEFAULT_THEME_ID || ownedThemeIds.includes(themeId)
}

/** Every theme is unlocked for the moment (no wallet yet). */
const ALL_THEMES_UNLOCKED = true

/**
 * The single place that says which themes the player owns. TODO(wallet): when the Kaşe wallet and the achievement
 * list exist, return the theme ids bought or earned (the wallet's own storage key, hydrated by the platform layer)
 * and drop the constant; nothing else needs to change, because every caller goes through isThemeUnlocked.
 */
export function ownedThemeIds(): readonly ThemeId[] {
  return ALL_THEMES_UNLOCKED ? THEMES.map((theme) => theme.id) : []
}
