import { useEffect } from 'react'
import type { AccountDispatch } from '../account/accountReducer'
import { lifecycle, storeEnabled } from '../platform'

/**
 * A purchase can finish while the app is in the background (Ask to Buy approved, a payment that was slow): when the app
 * comes back, every paid but unfinished transaction is granted once (settlePendingPurchases, same step as at boot).
 * A grant reaches the account like any other (GRANT_PURCHASE), so the usual toast tells it. No store, no work.
 * The store module loads on demand: a build without a store never fetches it.
 */
export function useStoreResume(dispatch: AccountDispatch): void {
  useEffect(() => {
    let running = false
    return lifecycle.onResume(() => {
      if (running || !storeEnabled()) return
      running = true
      void import('./storeApp')
        .then(async ({ storeDeps }) => {
          const { settlePendingPurchases } = await import('./storeFlow')
          await settlePendingPurchases(storeDeps(dispatch))
        })
        .catch((error: unknown) => { console.error('Could not settle pending purchases', error) })
        .finally(() => { running = false })
    })
  }, [dispatch])
}
