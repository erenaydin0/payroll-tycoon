/**
 * Losing people (MOBIL_GECIS.md 6.4, "Kaybetme riski"): the resignation risk and who a rival courts. Both are scores
 * the card shows with their reasons, and both are rolled with the seed, so a game always loses the same people.
 *
 * - Resignation: at a month start everyone resigns with a chance of `score / 10` percent (at most 6% a month). Morale is
 *   most of the score; a wage that never moved above the grade's pay, a rare card the market wants, the benefits
 *   (E5 retention) and the card traits move it. Nobody resigns silently: the leaver keeps the reason line.
 * - A rival's offer is the existing "Çalışanına transfer teklifi" card (eventRules.ts); it now courts the best card
 *   (rarity, grade and the poach traits), never a loyal (created) one, and its default answer is the `counter` order.
 */
import { salaryBand, minimumWage } from '../economy'
import { priceIndex } from '../inflation'
import { leaverOf, withoutPeople, type Leaver } from './leavers'
import type { Employee, Portfolio } from './model'
import { cardOf, rarityRank, traitEffect, wagePercentOf } from './card'
import { mulberry32 } from './random'
import { BENEFITS, type BenefitId } from './spendingRules'

/** Morale bands that make up most of the resignation score. */
export const RESIGN_MORALE: readonly { below: number; score: number; reason: string }[] = [
  { below: 20, score: 40, reason: 'Morali dipte' },
  { below: 30, score: 25, reason: 'Morali çok düşük' },
  { below: 40, score: 12, reason: 'Morali düşük' },
  { below: 50, score: 4, reason: 'Morali biraz düşük' },
]
/** A wage still within this percent of the grade's pay after this many months looks low next to the market. */
export const STALE_WAGE = { percent: 5, months: 36, score: 4 } as const
/** Epic and legendary people are wanted elsewhere unless paid this much above their grade's expectation. */
export const MARKET_WANTS = { minRank: 2, percent: 15, score: 6 } as const
/** Each benefit lowers the score by this much; a benefit's own retention (health insurance) a third of it more. */
export const BENEFIT_RETENTION = 1
export const MAX_RESIGN_SCORE = 60
/** Score points per percent of monthly chance. */
export const RESIGN_SCORE_PER_PERCENT = 10

export interface RiskView {
  score: number // 0..MAX_RESIGN_SCORE
  chance: number // percent a month, one decimal
  reasons: string[] // what raises or lowers it, in words
}

export function resignRisk(pf: Pick<Portfolio, 'seed' | 'benefits'>, e: Employee, month: number): RiskView {
  if (cardOf(e).loyal) return { score: 0, chance: 0, reasons: ['Sadık: ayrılmayı düşünmez'] }
  const reasons: string[] = []
  let score = 0
  const mood = RESIGN_MORALE.find((band) => e.morale < band.below)
  if (mood) { score += mood.score; reasons.push(`${mood.reason} (+${mood.score})`) }
  const band = salaryBand(e.level, wagePercentOf(e), minimumWage(priceIndex(pf.seed, month)))
  if (e.tenure >= STALE_WAGE.months && e.salary * 100 < band.min * (100 + STALE_WAGE.percent)) { score += STALE_WAGE.score; reasons.push(`Maaşı yıllardır yerinde sayıyor (+${STALE_WAGE.score})`) }
  if (rarityRank(cardOf(e).rarity) >= MARKET_WANTS.minRank && e.salary * 100 < band.min * (100 + MARKET_WANTS.percent)) { score += MARKET_WANTS.score; reasons.push(`Piyasa onu istiyor (+${MARKET_WANTS.score})`) }
  const traits = traitEffect(e).resign
  if (traits !== 0) { score += traits; reasons.push(`Özellikleri (${traits > 0 ? '+' : '−'}${Math.abs(traits)})`) }
  const benefits = Object.keys(pf.benefits ?? {}) as BenefitId[]
  const kept = benefits.reduce((sum, id) => sum + BENEFIT_RETENTION + Math.round(BENEFITS[id].retention / 3), 0)
  if (kept > 0) { score -= kept; reasons.push(`Yan haklar (−${kept})`) }
  const clamped = Math.max(0, Math.min(MAX_RESIGN_SCORE, score))
  return { score: clamped, chance: clamped / RESIGN_SCORE_PER_PERCENT, reasons }
}

export const RESIGNED_TEXT = (name: string, reasons: readonly string[]): string =>
  `${name} istifa etti: ${reasons.filter((r) => r.includes('+')).map((r) => r.replace(/ \(\+\d+\)$/, '').toLocaleLowerCase('tr')).join(', ') || 'başka bir iş buldu'}.`.slice(0, 200)

/** The month start's resignations (no severance: a resignation earns none). */
export function resignStaff(pf: Portfolio, month: number): { portfolio: Portfolio; leavers: Leaver[] } {
  const leavers = pf.employees.flatMap((e) => {
    const risk = resignRisk(pf, e, month)
    if (risk.score <= 0) return []
    let hash = 0
    for (const char of e.id) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
    const roll = mulberry32((pf.seed * 7_211 + month * 1_031 + hash * 17) >>> 0)() * 100
    return roll < risk.chance ? [leaverOf(e, 'resigned', 0, month, RESIGNED_TEXT(e.name, risk.reasons))] : []
  })
  return { portfolio: withoutPeople(pf, leavers), leavers }
}

/** How much a rival wants this person: grade, rarity and the poach traits. 0 means never courted. */
export function poachScore(e: Employee): number {
  if (cardOf(e).loyal) return 0
  return Math.max(0, 10 + 5 * (e.level - 2) + 10 * rarityRank(cardOf(e).rarity) + traitEffect(e).poach)
}
