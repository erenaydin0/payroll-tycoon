/**
 * The employee card (E1 part 1): everything the card screen shows about one person, read from the rules, never
 * computed in a component. What the card shows grows with the floor: on floor 2 three skills (FIRST_SKILLS), from
 * floor 3 (FULL_CARD_FLOOR) all six and the specialty. Rarity, traits, wage, certificates, supports, age, the
 * retirement month and the resignation risk show on every floor where there are people.
 */
import { employerCost, minimumWage, salaryBand } from '../economy'
import { TRAITS } from '../crew'
import { priceIndex } from '../inflation'
import {
  ACCURACY_STEP, FIRST_SKILLS, FULL_CARD_FLOOR, HIDDEN_MONTHS, LEADERSHIP, REGULATION_STEP, RARITIES, SKILL_IDS, SKILL_PIVOT, SPEED_PERCENT,
  cardCapacityPercent, cardError, cardOf, hiddenKnown, skillCap, skillsOf, strainPercent, wagePercentOf, type Rarity, type SkillId,
} from './card'
import { SKILLS } from './skillTexts'
import { incentiveStatus, INCENTIVE_LABELS, type IncentiveId } from './incentives'
import type { Portfolio } from './model'
import { ageAt, retirementMonth } from './people'
import { poachScore, resignRisk, type RiskView } from './peopleRisk'
import { SPECIALTIES, fallbackSpecialty, type SpecialtyId } from './specialty'
import { CERTIFICATES } from './spendingRules'
import { CARD_TRAITS, type CardTraitId, type TraitTier } from './traits'
import { CARD_TRAIT_BLURBS } from './traitTexts'

export interface SkillView {
  id: SkillId
  label: string
  value: number // what the rules read (skillsOf)
  base: number // as drawn (the same today: trainings and certificates have their own effects)
  cap: number // the grade's ceiling (skillCap)
  does: string // the rule in words
  effect: string // what it does for this person now
}

export interface TraitView { id: CardTraitId; label: string; blurb: string; tier: TraitTier }

export interface EmployeeCardView {
  id: string
  name: string
  level: number
  rarity: { id: Rarity; label: string; color: string }
  specialty: { id: SpecialtyId; label: string; second?: { id: SpecialtyId; label: string } } | null // null below FULL_CARD_FLOOR
  skills: SkillView[] // FIRST_SKILLS on floor 2, all from FULL_CARD_FLOOR, none in the garage
  hiddenSkills: number // skills not shown yet on this floor
  baseTrait: { label: string; blurb: string }
  traits: TraitView[] // the shown card traits, and the hidden one once known
  hidden: { known: boolean; revealsIn: number | null } | null // null: the card has no hidden trait
  loyal: boolean
  created: boolean
  capacityPercent: number // percent added to output by Hız and traits
  errorPoints: number // error-rate points from Doğruluk, Mevzuat and traits (negative is better)
  strainPercent: number // share of overtime, load and lateness that reaches morale
  morale: number
  wage: { salary: number; employerCost: number; wagePercent: number; bandMin: number; bandMax: number }
  certificates: { id: string; label: string }[]
  supports: { id: IncentiveId; label: string; amount: number; endsMonth: number | null }[]
  age: number
  tenure: number
  retiresAt: number // game month of the retirement
  retiresIn: number // months left
  risk: RiskView
  poach: number // how much a rival wants this person (0: never courted)
}

export function skillEffect(id: SkillId, value: number, level: number, floor: number): string {
  const over = value - SKILL_PIVOT
  switch (id) {
    case 'speed': return `Kapasite ${over >= 0 ? '+' : '−'}%${Math.abs(over * SPEED_PERCENT)}`
    case 'accuracy': {
      const points = Math.floor(over / ACCURACY_STEP)
      return points === 0 ? 'Hata payına etkisi yok' : `Hata payı ${points > 0 ? '−' : '+'}${Math.abs(points)}`
    }
    case 'regulation': {
      const points = Math.floor(over / REGULATION_STEP)
      return points === 0 ? 'Hata payına etkisi yok' : `Hata payı ${points > 0 ? '−' : '+'}${Math.abs(points)}`
    }
    case 'stamina': return over === 0 ? 'Yük moralini olağan ölçüde yorar' : `Yükten moral kaybı ${over > 0 ? '−' : '+'}%${Math.abs(over * 5)}`
    case 'communication': return 'Ekibin iletişim ortalamasına katılır'
    case 'leadership':
      if (floor < LEADERSHIP.floor || level < LEADERSHIP.level) return `${LEADERSHIP.floor}. katta, Takım lideri olunca işler`
      return value >= LEADERSHIP.great ? 'Herkese ayda +2 moral' : value >= LEADERSHIP.good ? 'Herkese ayda +1 moral' : `${LEADERSHIP.good} puandan itibaren moral verir`
  }
}

export const traitView = (id: CardTraitId): TraitView => ({ id, label: CARD_TRAITS[id].label, blurb: CARD_TRAIT_BLURBS[id], tier: CARD_TRAITS[id].tier })

/** The skills a floor's card shows (floor 2 the first three, from FULL_CARD_FLOOR all six, the garage none). */
export const shownSkills = (floor: number): readonly SkillId[] => (floor >= FULL_CARD_FLOOR ? SKILL_IDS : floor >= 2 ? FIRST_SKILLS : [])

/** The card of one employee, or null when nobody on the team has that id. */
/**
 * The reasons of a resignation risk as the player reads them: the internal score points are not shown. A reason that
 * lowers the risk says so in words ("riski azaltır") where the points carried the sign.
 */
export const plainReason = (reason: string): string => reason.replace(/ \(\+\d+\)$/, '').replace(/ \([−-]\d+\)$/, ' riski azaltır')
export const plainRisk = <T extends { reasons: string[] }>(risk: T): T => ({ ...risk, reasons: risk.reasons.map(plainReason) })

export function employeeCard(pf: Portfolio, employeeId: string, month: number): EmployeeCardView | null {
  const e = pf.employees.find((p) => p.id === employeeId)
  if (!e) return null
  const card = cardOf(e)
  const skills = skillsOf(e)
  const shown = shownSkills(pf.level)
  const known = hiddenKnown(e)
  const specialty = e.specialty ?? fallbackSpecialty(e.id)
  const band = salaryBand(e.level, wagePercentOf(e), minimumWage(priceIndex(pf.seed, month)))
  const retiresAt = retirementMonth(e, month)
  const supports = incentiveStatus(pf, month).supports.filter((s) => s.employeeId === e.id)
  return {
    id: e.id,
    name: e.name,
    level: e.level,
    rarity: { id: card.rarity, label: RARITIES[card.rarity].label, color: RARITIES[card.rarity].color },
    specialty: pf.level >= FULL_CARD_FLOOR
      ? { id: specialty, label: SPECIALTIES[specialty].label, ...(card.specialty2 && { second: { id: card.specialty2, label: SPECIALTIES[card.specialty2].label } }) }
      : null,
    skills: shown.map((id) => ({ id, label: SKILLS[id].label, value: skills[id], base: card.skills[id], cap: skillCap(e.level), does: SKILLS[id].does, effect: skillEffect(id, skills[id], e.level, pf.level) })),
    hiddenSkills: SKILL_IDS.length - shown.length,
    baseTrait: { label: TRAITS[e.trait].label, blurb: TRAITS[e.trait].blurb },
    traits: [...card.traits.map(traitView), ...(card.hidden && known ? [traitView(card.hidden)] : [])],
    hidden: card.hidden ? { known, revealsIn: known ? null : Math.max(0, HIDDEN_MONTHS - e.tenure) } : null,
    loyal: !!card.loyal,
    created: !!card.created,
    capacityPercent: cardCapacityPercent(e, !!pf.program),
    errorPoints: cardError(e),
    strainPercent: strainPercent(e),
    morale: e.morale,
    wage: { salary: e.salary, employerCost: employerCost(e.salary), wagePercent: wagePercentOf(e), bandMin: band.min, bandMax: band.max },
    certificates: (e.certs ?? []).map((id) => ({ id, label: CERTIFICATES[id].label })),
    supports: supports.map((s) => ({ id: s.id, label: INCENTIVE_LABELS[s.id], amount: s.amount, endsMonth: s.endsMonth })),
    age: ageAt(e, month),
    tenure: e.tenure,
    retiresAt,
    retiresIn: retiresAt - month,
    risk: plainRisk(resignRisk(pf, e, month)),
    poach: poachScore(e),
  }
}
