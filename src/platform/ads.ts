/**
 * Rewarded ads: always something the player chose to watch, never forced (docs/UYGULAMA_PLANI.md, "Para kazanma").
 * The default provider shows nothing and is never available; a real ad network is one adapter file away
 * (docs/MAGAZA_HAZIRLIK.md). The game asks isAvailable() before offering the button and grants only on 'rewarded'.
 */
export type AdResult = 'rewarded' | 'dismissed' | 'unavailable'

/** personalised: false asks the network for a non-personalised ad (no consent, see consent.ts). */
export interface AdShowOptions { personalised: boolean }

export interface Ads {
  /** True when show(placement) would play an ad right now. Synchronous so a button can render from it. */
  isAvailable(placement: string): boolean
  /** Starts loading the next ad; resolves when done or failed (never rejects). */
  preload(): Promise<void>
  show(placement: string, options?: AdShowOptions): Promise<AdResult>
}

/** The production default and the fallback before boot: no ads at all. */
export const noAds: Ads = {
  isAvailable: () => false,
  preload: () => Promise.resolve(),
  show: () => Promise.resolve('unavailable'),
}
