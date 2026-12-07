/**
 * Test store for development and test builds (see providers.ts for when this is loaded; production never reaches
 * it). Receipts persist in platform storage so restore() and pending()/finish() behave like a real store across
 * reloads. The confirmation sheet is testUi.ts.
 */
import type { BuyResult, Product, Purchases, Receipt } from './purchases'

export const TEST_RECEIPTS_KEY = 'payroll-tycoon.test-receipts'

interface StoredReceipt extends Receipt {
  kind: Product['kind']
  finished: boolean
}

export interface ReceiptStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface TestPurchasesDeps {
  /** Read on every call, so the game can set the catalogue after boot. */
  catalogue: () => Product[]
  storage: ReceiptStorage
  /** Asks the player; true buys, false cancels. */
  confirm: (product: Product) => Promise<boolean>
  now?: () => number
}

const asReceipt = ({ productId, transactionId, purchasedAt }: StoredReceipt): Receipt => ({ productId, transactionId, purchasedAt })

function isStoredReceipt(value: unknown): value is StoredReceipt {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return typeof v.productId === 'string' && typeof v.transactionId === 'string' && typeof v.purchasedAt === 'number'
    && (v.kind === 'consumable' || v.kind === 'nonConsumable') && typeof v.finished === 'boolean'
}

export function createTestPurchases({ catalogue, storage, confirm, now = Date.now }: TestPurchasesDeps): Purchases {
  const load = (): StoredReceipt[] => {
    try {
      const parsed: unknown = JSON.parse(storage.getItem(TEST_RECEIPTS_KEY) ?? '[]')
      return Array.isArray(parsed) ? parsed.filter(isStoredReceipt) : []
    } catch {
      return []
    }
  }
  const save = (receipts: StoredReceipt[]) => storage.setItem(TEST_RECEIPTS_KEY, JSON.stringify(receipts))
  let buying = false

  return {
    products: async (ids) => catalogue().filter((product) => ids.includes(product.id)),
    async buy(id): Promise<BuyResult> {
      const product = catalogue().find((candidate) => candidate.id === id)
      if (!product) return { status: 'failed', reason: 'Bu ürün mağazada bulunamadı.' }
      if (buying) return { status: 'failed', reason: 'Başka bir satın alma sürüyor.' }
      const owned = load()
      if (product.kind === 'nonConsumable' && owned.some((receipt) => receipt.productId === id)) {
        return { status: 'failed', reason: 'Bu ürüne zaten sahipsin.' }
      }
      buying = true
      try {
        if (!(await confirm(product))) return { status: 'cancelled' }
        const purchasedAt = now()
        // Read again: another call may have stored a receipt while the sheet was open.
        const receipts = load()
        const stored: StoredReceipt = {
          productId: id, transactionId: `test-${purchasedAt}-${receipts.length + 1}`, purchasedAt, kind: product.kind, finished: false,
        }
        save([...receipts, stored])
        return { status: 'purchased', receipt: asReceipt(stored) }
      } catch {
        return { status: 'failed', reason: 'Satın alma tamamlanamadı.' }
      } finally {
        buying = false
      }
    },
    restore: async () => load().filter((receipt) => receipt.kind === 'nonConsumable').map(asReceipt),
    pending: async () => load().filter((receipt) => !receipt.finished).map(asReceipt),
    async finish(transactionId) {
      const receipts = load()
      if (receipts.some((receipt) => receipt.transactionId === transactionId && !receipt.finished)) {
        save(receipts.map((receipt) => (receipt.transactionId === transactionId ? { ...receipt, finished: true } : receipt)))
      }
    },
  }
}
