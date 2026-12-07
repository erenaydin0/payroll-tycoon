/**
 * Entry point of the test providers. index.ts imports this module only behind the build-time test flag, so a
 * production bundle without VITE_STORE_MODE=test does not contain it.
 */
import type { Ads } from './ads'
import type { Product, Purchases } from './purchases'
import { createTestAds } from './testAds'
import { createTestPurchases, type ReceiptStorage } from './testPurchases'
import { confirmTestPurchase, presentTestAd } from './testUi'

export interface TestProviders {
  ads: Ads
  purchases: Purchases
}

export function createTestProviders(doc: Document, storage: ReceiptStorage, catalogue: () => Product[]): TestProviders {
  return {
    ads: createTestAds((placement) => presentTestAd(doc, placement)),
    purchases: createTestPurchases({ catalogue, storage, confirm: (product) => confirmTestPurchase(doc, product) }),
  }
}
