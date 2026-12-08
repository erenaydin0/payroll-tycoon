import { liveWallet } from '../account/walletStore'
import { themeItemId } from '../account/prices'
import type { Wallet } from '../account/wallet'
import { DEFAULT_THEME_ID, THEMES, type ThemeId } from './themes'

/**
 * Who may use which theme. The default theme is always free; the others are bought with Kaşe (docs/MOBIL_GECIS.md
 * 5.3, 8.2) and stay with the account, so a new game keeps them.
 */
export function isThemeUnlocked(themeId: string, ownedThemeIds: readonly string[]): boolean {
  return themeId === DEFAULT_THEME_ID || ownedThemeIds.includes(themeId)
}

/** The themes a given wallet owns (a screen passes the wallet it renders from, so a purchase shows at once). */
export function themesOwnedBy(wallet: Pick<Wallet, 'owned'>): readonly ThemeId[] {
  return THEMES.map((theme) => theme.id).filter((id) => wallet.owned.includes(themeItemId(id)))
}

/** The single place that says which themes the player owns: the unlocks in the account wallet the app holds. */
export function ownedThemeIds(): readonly ThemeId[] {
  return themesOwnedBy(liveWallet())
}
