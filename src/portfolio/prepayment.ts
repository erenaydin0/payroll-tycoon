import { SB_FEE, SIZE_BANDS } from '../economy'
import { INDEX_BASE } from '../inflation'
import { catalogEntry, clientFee, clientPayrollMax, feeFor, payrollRange } from './catalog'
import { MAX_RAISE, MIN_RAISE, portfolioMonth, type Portfolio, type PortfolioClient } from './model'
import { discounted, docDiscountPercent } from './spendingRules'

export const PREPAY_MONTHS = 3
export const PREPAY_DISCOUNT = 10
export const PREPAY_MIN_LOYALTY = 85
export const PREPAY_INTERVAL = 12

export interface Prepayment {
  started: number
  baseFee: number
  feeIndex: number // the client's price level when the advance was agreed
  remaining: number
}

export interface PrepaymentCash {
  received: number
  refunded: number
}

export const NO_PREPAYMENT_CASH: PrepaymentCash = { received: 0, refunded: 0 }

export const prepayInstallment = (baseFee: number) => Math.round(baseFee * (100 - PREPAY_DISCOUNT) / 100)

export function activePrepayment(pf: Pick<Portfolio, 'prepayments'>, clientId: string): Prepayment | undefined {
  const term = pf.prepayments?.[clientId]
  return term && term.remaining > 0 ? term : undefined
}

/**
 * What a client pays this month: the prepaid instalment, or the fee less the discount for documents the office lacks
 * (spendingRules.ts). A prepaid term keeps the price agreed when it was paid.
 */
export function serviceFee(pf: Pick<Portfolio, 'prepayments' | 'documents' | 'history'>, client: PortfolioClient): number {
  const term = activePrepayment(pf, client.id)
  return term ? prepayInstallment(term.baseFee) : discounted(clientFee(client), feeDiscount(pf, client))
}

/** Percent off this client's fee this month for missing documents (0 for a prepaid term). */
export function feeDiscount(pf: Pick<Portfolio, 'prepayments' | 'documents' | 'history'>, client: Pick<PortfolioClient, 'id' | 'payrolls'>): number {
  return activePrepayment(pf, client.id) ? 0 : docDiscountPercent(pf.documents, client.payrolls, portfolioMonth(pf))
}

export function refundablePrepayment(pf: Pick<Portfolio, 'prepayments'>, clientId: string): number {
  const term = activePrepayment(pf, clientId)
  return term ? term.remaining * prepayInstallment(term.baseFee) : 0
}

/** Advance fees still owed back as work: cash that does not count toward an office move or the cash goal. */
export function unearnedPrepayments(pf: Pick<Portfolio, 'prepayments'>): number {
  return Object.keys(pf.prepayments ?? {}).reduce((sum, id) => sum + refundablePrepayment(pf, id), 0)
}

export function prepaymentUnavailable(pf: Portfolio, client: PortfolioClient, month: number): string {
  if (client.settled) return 'Bu ayın bordrosu zaten teslim edildi.'
  if (activePrepayment(pf, client.id)) return 'Peşin ödeme dönemi devam ediyor.'
  const last = pf.prepayments?.[client.id]
  if (last && month - last.started < PREPAY_INTERVAL) return 'Son teklifin üzerinden 12 ay geçmesi gerekir.'
  if (client.loyalty < PREPAY_MIN_LOYALTY) return `Müşteri memnuniyeti en az ${PREPAY_MIN_LOYALTY} olmalı.`
  return ''
}

export function validPrepaymentFee(id: string, baseFee: number, feeIndex: number): boolean {
  const entry = catalogEntry(id)
  if (!entry) return false
  const { min } = payrollRange(entry)
  const max = clientPayrollMax(entry)
  for (const band of Object.values(SIZE_BANDS)) {
    const low = Math.max(min, band.min)
    const high = Math.min(max, band.max)
    if (low > high) continue
    for (let raise = MIN_RAISE; raise <= MAX_RAISE; raise += 1) {
      const perHead = entry.complexity * band.sb * SB_FEE * (100 + raise) / 1000 * feeIndex / INDEX_BASE
      const count = Math.round(baseFee / perHead)
      if (count >= low && count <= high && feeFor(entry, count, raise, feeIndex) === baseFee) return true
    }
  }
  return false
}
