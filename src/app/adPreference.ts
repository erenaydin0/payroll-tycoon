/**
 * The player's own answer to "personalised ads" (Profile, "Reklam tercihi"), kept under its own storage key and
 * applied to the consent seam at start (platform/consent.ts). Only an explicit tap is stored; until then the consent
 * stays whatever the ad adapter reported (UMP, ATT) or 'unknown'. A new game keeps it, like the other device settings.
 */
import { adConsent, setAdConsent, type AdConsent } from '../platform'
import { gameStorage } from '../storage'

export const AD_PREFERENCE_STORAGE_KEY = 'payroll-tycoon.ad-preference'

/** Runs once after the platform is booted: puts the stored answer, if any, on the consent seam. */
export function applyStoredAdPreference(): void {
  try {
    const raw = gameStorage.getItem(AD_PREFERENCE_STORAGE_KEY)
    if (raw === 'granted' || raw === 'denied') setAdConsent(raw)
  } catch { /* storage not readable: the consent stays as it is */ }
}

/** The player flipped the switch: on the consent seam and on disk. Returns the new state. */
export function chooseAdPreference(personalised: boolean): AdConsent {
  const value: AdConsent = personalised ? 'granted' : 'denied'
  setAdConsent(value)
  try { gameStorage.setItem(AD_PREFERENCE_STORAGE_KEY, value) } catch { /* the choice still holds for this session */ }
  return adConsent()
}
