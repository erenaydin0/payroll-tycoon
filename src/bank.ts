/**
 * Payroll Tycoon - the bank relationship. The central bank's policy rate follows each game year's seeded inflation
 * a few points below it, so money in the bank keeps most of its value but slowly loses to prices: building the
 * office is always a better use of cash than hoarding it. Deposits earn this rate now; loans (stage E4) will read
 * the same `policyRate`.
 */
import { MONTHS_PER_YEAR, inflationPercent, yearOf } from './inflation'

/** Points the policy rate stays below the year's inflation: the real return on deposits is −POLICY_RATE_GAP%. */
export const POLICY_RATE_GAP = 2

/** The central bank's policy rate for a game year, in whole percent a year (never below zero). */
export function policyRate(seed: number, year: number): number {
  return Math.max(0, inflationPercent(seed, year) - POLICY_RATE_GAP)
}

/** The monthly deposit rate in millionths: compounding twelve months gives exactly the yearly policy rate. */
export function monthlyDepositRate(seed: number, month: number): number {
  return Math.round((Math.pow(1 + policyRate(seed, yearOf(month)) / 100, 1 / MONTHS_PER_YEAR) - 1) * 1_000_000)
}

/** Interest a month's opening cash earns in the bank; nothing on a negative balance. */
export function depositInterest(seed: number, month: number, openingCash: number): number {
  return openingCash > 0 ? Math.floor(openingCash * monthlyDepositRate(seed, month) / 1_000_000) : 0
}
