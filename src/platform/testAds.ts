/**
 * Test rewarded ads for development and test builds (see providers.ts for when this is loaded; production never
 * reaches it). The state machine is here; the full-screen overlay is testUi.ts.
 */
import type { Ads } from './ads'

/** How long the test ad plays before the reward is earned. */
export const TEST_AD_SECONDS = 5

export type AdPresenter = (placement: string) => Promise<'rewarded' | 'dismissed'>

export function createTestAds(present: AdPresenter): Ads {
  let showing = false
  return {
    isAvailable: () => !showing,
    preload: () => Promise.resolve(),
    async show(placement) {
      if (showing) return 'unavailable'
      showing = true
      try {
        return await present(placement)
      } catch {
        return 'dismissed'
      } finally {
        showing = false
      }
    },
  }
}

/** Counts down once a second; `onDone` fires when the time is up. Returns a stop function. */
export function startCountdown(
  seconds: number,
  every: (tick: () => void, ms: number) => () => void,
  onTick: (remaining: number) => void,
  onDone: () => void,
): () => void {
  let remaining = seconds
  onTick(remaining)
  const stop = every(() => {
    remaining -= 1
    onTick(remaining)
    if (remaining <= 0) {
      stop()
      onDone()
    }
  }, 1000)
  return stop
}
