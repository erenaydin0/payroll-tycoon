/**
 * The colour of the status bar icons (clock, signal, battery). The web view runs under the status bar, so the
 * icons must contrast with the top bar of the current theme: dark icons on a light bar, light icons on a dark one.
 * Native: Capacitor SystemBars (nativeBars.ts, loaded with native.ts). Web: nothing to do (the browser draws its own
 * bar, tinted by the theme-color meta).
 */
export type BarContent = 'dark' | 'light'

export interface SystemBars {
  /** `content` is the colour of the icons, not of the bar behind them. */
  setContent(content: BarContent): void
}

export const silentSystemBars: SystemBars = { setContent: () => {} }
