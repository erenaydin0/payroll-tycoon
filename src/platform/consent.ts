/**
 * Ad consent: the seam for Google UMP (EEA, UK, Switzerland) and iOS App Tracking Transparency. No SDK yet.
 *
 * A real ad adapter asks UMP (and, on iOS, ATT) before its first ad request and reports the answer here with
 * setAdConsent (docs/MAGAZA_HAZIRLIK.md, "Onay ve gizlilik gereklilikleri"). The game never requests a personalised
 * ad unless the answer is 'granted': 'unknown' (not asked yet, or no consent flow, as with the test provider) and
 * 'denied' both mean a non-personalised ad (src/app/adFlow.ts).
 */
export type AdConsent = 'unknown' | 'granted' | 'denied'

let consent: AdConsent = 'unknown'

export const adConsent = (): AdConsent => consent
export const setAdConsent = (value: AdConsent): void => { consent = value }
