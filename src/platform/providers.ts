/**
 * Which provider serves each store capability. One pure function decides at boot from the runtime, the build flags
 * and what is configured, so the whole policy is testable in one place.
 *
 * - notifications: the Capacitor plugin in the native app, nothing on the web.
 * - ads and purchases: a registered real adapter when the app runs native and VITE_ADS_PROVIDER /
 *   VITE_STORE_PROVIDER names one; otherwise the test provider when the build is a development or test build;
 *   otherwise nothing ('none'). A production build without VITE_STORE_MODE=test can therefore never choose 'test'.
 *
 * Real adapters are registered in ADS_ADAPTERS and PURCHASE_ADAPTERS (empty today, see docs/MAGAZA_HAZIRLIK.md).
 */
import type { Ads } from './ads'
import type { Purchases } from './purchases'

export type ProviderChoice = { kind: 'none' } | { kind: 'test' } | { kind: 'adapter'; name: string }

export interface ProviderInputs {
  native: boolean
  /** import.meta.env.DEV or VITE_STORE_MODE=test: the build may use test ads and test purchases. */
  testStore: boolean
  /** Names from VITE_ADS_PROVIDER and VITE_STORE_PROVIDER; empty or unknown means nothing configured. */
  adsProvider?: string
  storeProvider?: string
  registered: { ads: readonly string[]; purchases: readonly string[] }
}

export interface ProviderChoices {
  notifications: 'native' | 'none'
  ads: ProviderChoice
  purchases: ProviderChoice
}

function choose(native: boolean, testStore: boolean, wanted: string | undefined, registered: readonly string[]): ProviderChoice {
  if (native && wanted && registered.includes(wanted)) return { kind: 'adapter', name: wanted }
  return testStore ? { kind: 'test' } : { kind: 'none' }
}

export function chooseProviders(inputs: ProviderInputs): ProviderChoices {
  const { native, testStore, registered } = inputs
  return {
    notifications: native ? 'native' : 'none',
    ads: choose(native, testStore, inputs.adsProvider, registered.ads),
    purchases: choose(native, testStore, inputs.storeProvider, registered.purchases),
  }
}

/** Real ad networks, by the name used in VITE_ADS_PROVIDER. Each loader imports one adapter file lazily. */
export const ADS_ADAPTERS: Record<string, () => Promise<Ads>> = {}

/** Real store plugins, by the name used in VITE_STORE_PROVIDER. */
export const PURCHASE_ADAPTERS: Record<string, () => Promise<Purchases>> = {}
