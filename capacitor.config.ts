import type { CapacitorConfig } from '@capacitor/cli'

// Colours from src/styles.css (--cream): the frame behind the status bar and the home indicator is cream.
const CREAM = '#f3eee5'

const config: CapacitorConfig = {
  appId: 'com.payrolltycoon.app',
  appName: 'Payroll Tycoon',
  webDir: 'dist',
  backgroundColor: CREAM,
  ios: {
    // 'never': the web view runs under the notch and home indicator, and env(safe-area-inset-*) reports them.
    contentInset: 'never',
    // No rubber-band bounce of the whole page; inner lists keep their own scrolling.
    scrollEnabled: false,
    backgroundColor: CREAM,
  },
  android: {
    backgroundColor: CREAM,
  },
  plugins: {
    SystemBars: {
      // Dark icons on the cream frame; edge-to-edge with real env(safe-area-inset-*) values on Android.
      style: 'LIGHT',
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
    },
  },
}

export default config
