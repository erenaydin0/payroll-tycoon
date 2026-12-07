/**
 * The colour of the status bar icons (clock, signal, battery). The web view runs under the status bar, so the
 * icons must contrast with the top bar of the current theme: dark icons on a light bar, light icons on a dark one.
 * Native: Capacitor SystemBars. Web: nothing to do (the browser draws its own bar, tinted by the theme-color meta).
 */
import { SystemBarsStyle } from '@capacitor/core'

export type BarContent = 'dark' | 'light'

export interface SystemBars {
  /** `content` is the colour of the icons, not of the bar behind them. */
  setContent(content: BarContent): void
}

/** The part of the Capacitor SystemBars plugin used here; tests pass a fake. */
export interface SystemBarsPort {
  setStyle(options: { style: SystemBarsStyle }): Promise<void>
}

/**
 * Capacitor names the style after the BACKGROUND: 'LIGHT' is a light bar with dark icons, 'DARK' is a dark bar
 * with light icons ("DARK: light system bar content on a dark background"). So dark icons are 'LIGHT'.
 */
export const BAR_STYLE: Record<BarContent, SystemBarsStyle> = { dark: SystemBarsStyle.Light, light: SystemBarsStyle.Dark }

export function createSystemBars(port: SystemBarsPort): SystemBars {
  return {
    setContent(content) {
      // Styling the bar is a nicety: a rejection (old web view, plugin missing) must never reach the game.
      port.setStyle({ style: BAR_STYLE[content] }).catch(() => {})
    },
  }
}

export const silentSystemBars: SystemBars = { setContent: () => {} }
