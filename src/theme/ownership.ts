import { liveWallet } from '../account/walletStore'
import { themeItemId } from '../account/prices'
import { DEFAULT_THEME_ID, THEMES, type ThemeId } from './themes'

/**
 * Who may use which theme. The default theme is always free; the others are bought with Kaşe (docs/MOBIL_GECIS.md
 * 5.3, 8.2) and stay with the account, so a new game keeps them.
 */
export function isThemeUnlocked(themeId: string, ownedThemeIds: readonly string[]): boolean {
  return themeId === DEFAULT_THEME_ID || ownedThemeIds.includes(themeId)
}

/** The single place that says which themes the player owns: the unlocks in the account wallet the app holds. */
export function ownedThemeIds(): readonly ThemeId[] {
  const owned = liveWallet().owned
  return THEMES.map((theme) => theme.id).filter((id) => owned.includes(themeItemId(id)))
}
