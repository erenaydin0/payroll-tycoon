/**
 * Short vibrations that go with sound effects. Native: the Taptic Engine through Capacitor Haptics.
 * Web: navigator.vibrate, which only Android browsers honour (iPhone Safari ignores it).
 */
export type HapticKind = 'tap' | 'success' | 'warning'

export interface Haptics {
  tap(): void
  success(): void
  warning(): void
}

/** Vibration patterns in milliseconds for the web fallback. */
export const WEB_VIBRATION: Record<HapticKind, number | number[]> = {
  tap: 20,
  success: [20, 40, 30],
  warning: [80, 60, 80],
}

export function createWebHaptics(nav: { vibrate?: (pattern: number | number[]) => boolean } | undefined): Haptics {
  const buzz = (kind: HapticKind) => {
    try { nav?.vibrate?.(WEB_VIBRATION[kind]) } catch { /* vibration is a nicety */ }
  }
  return { tap: () => buzz('tap'), success: () => buzz('success'), warning: () => buzz('warning') }
}

export const silentHaptics: Haptics = { tap: () => {}, success: () => {}, warning: () => {} }
