/**
 * The native status bar (systemBars.ts): Capacitor SystemBars. Only native.ts imports this, so @capacitor/core stays out
 * of the web build's startup code.
 */
import { SystemBarsStyle } from '@capacitor/core'
import type { BarContent, SystemBars } from './systemBars'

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
