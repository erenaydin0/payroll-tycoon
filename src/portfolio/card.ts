/**
 * The employee card (MOBIL_GECIS.md 6.4): six skills (1–20), a rarity, card traits (traits.ts) and a hidden trait.
 * The card feeds the existing rules instead of replacing them; how each part maps onto them:
 *
 * | Card part | Rule it feeds | Mapping |
 * |---|---|---|
 * | Hız | capacity (capacity.ts) | own base capacity ×(1 + 2% × (Hız − 7)) |
 * | Doğruluk | error rate | own error points −⌊(Doğruluk − 7) / 3⌋ |
 * | Mevzuat | error rate | own error points −⌊(Mevzuat − 7) / 4⌋ |
 * | Dayanıklılık | month-end morale (month.ts) | share of the overtime, load and lateness loss taken: 100% − 5% × (Dayanıklılık − 7), 40–150% |
 * | İletişim | client satisfaction (month.ts) | team average ≥ 10: +1 a month, ≥ 13: +2, ≤ 4: −1 |
 * | Liderlik | morale (from floor 4) | a Takım lideri or Usta with Liderlik ≥ 12 gives everyone +1 a month, ≥ 16: +2 (the best one counts) |
 * | Rarity | wage | expectation +0 / +10 / +25 / +50 % on top of the grade's pay (the wage rule stays: minimum wage × grade) |
 *
 * The pivot 7 is a Sıradan card's average (42 points over six skills), so a common team works exactly as before
 * the card. Trainings add Hız, certificates add Mevzuat, Hız and Doğruluk; the grade raises the cap (8 + 3 × grade).
 */
import { START_LEVEL, TRAITS } from '../crew'
import { SB_FEE, employerCost } from '../economy'
import { priceIndex, priced } from '../inflation'
import { hasKeys, isInt, isPlainObject } from '../guards'
import type { Candidate } from './model'
import { isSpecialtyId, type SpecialtyId } from './specialty'
import { CARD_TRAITS, TEAM_LOYALTY_MAX, TEAM_MORALE_MAX, isCardTraitId, traitsOfTier, type CardTraitId, type TraitEffect } from './traits'

export const RARITY_IDS = ['common', 'rare', 'epic', 'legendary'] as const
export type Rarity = (typeof RARITY_IDS)[number]

export const RARITIES: Record<Rarity, { label: string; color: string; skillTotal: number; wagePercent: number; floor: number }> = {
  common: { label: 'Sıradan', color: 'Gri', skillTotal: 42, wagePercent: 0, floor: 1 },
  rare: { label: 'Nadir', color: 'Mavi', skillTotal: 50, wagePercent: 10, floor: 2 },
  epic: { label: 'Epik', color: 'Mor', skillTotal: 60, wagePercent: 25, floor: 3 },
  legendary: { label: 'Efsanevi', color: 'Altın', skillTotal: 72, wagePercent: 50, floor: 4 },
}

export const rarityRank = (rarity: Rarity): number => RARITY_IDS.indexOf(rarity)
export const isRarity = (value: unknown): value is Rarity => typeof value === 'string' && (RARITY_IDS as readonly string[]).includes(value)

export const SKILL_IDS = ['speed', 'accuracy', 'stamina', 'communication', 'regulation', 'leadership'] as const
export type SkillId = (typeof SKILL_IDS)[number]
export type Skills = Record<SkillId, number>

export const SKILL_MIN = 1
export const SKILL_MAX = 20
/** A common card's average skill: at the pivot a skill changes nothing. */
export const SKILL_PIVOT = 7
export const SPEED_PERCENT = 2
export const ACCURACY_STEP = 3
export const REGULATION_STEP = 4
export const STAMINA_PERCENT = 5
export const STAMINA_RANGE = { min: 40, max: 150 } as const
export const COMMUNICATION = { good: 10, great: 13, poor: 4 } as const
export const LEADERSHIP = { level: 4, floor: 4, good: 12, great: 16 } as const
/** Months before a hidden trait shows on its own (a reference check shows it at once). */
export const HIDDEN_MONTHS = 3
/** Floor from which candidates carry a hidden trait and the card shows all six skills and the specialty. */
export const FULL_CARD_FLOOR = 3
/** Skills shown on the second floor's card. */
export const FIRST_SKILLS: readonly SkillId[] = ['speed', 'accuracy', 'stamina']

export const SKILLS: Record<SkillId, { label: string; does: string }> = {
  speed: { label: 'Hız', does: `Kapasite: 7’nin üstünde her puan +%${SPEED_PERCENT}, altında −%${SPEED_PERCENT}.` },
  accuracy: { label: 'Doğruluk', does: `Hata payı: 7’nin üstünde her ${ACCURACY_STEP} puan −1.` },
  stamina: { label: 'Dayanıklılık', does: `Mesai, yoğunluk ve gecikmede moral kaybı: 7’nin üstünde her puan −%${STAMINA_PERCENT}.` },
  communication: { label: 'İletişim', does: `Ekip ortalaması ${COMMUNICATION.good} ve üstünde müşteri memnuniyeti ayda +1, ${COMMUNICATION.great} ve üstünde +2.` },
  regulation: { label: 'Mevzuat', does: `Hata payı: 7’nin üstünde her ${REGULATION_STEP} puan −1.` },
  leadership: { label: 'Liderlik', does: `4. kattan, Takım lideri ya da Usta iken ${LEADERSHIP.good} ve üstünde herkese ayda +1 moral, ${LEADERSHIP.great} ve üstünde +2.` },
}

export interface PersonCard {
  rarity: Rarity
  skills: Skills
  traits: CardTraitId[] // shown traits on top of the base trait
  hidden?: CardTraitId // works from day one, shown after HIDDEN_MONTHS or a reference check
  revealed?: true // the reference check showed the hidden trait before hiring
  loyal?: true // created with Kaşe: rival offers do not reach them
  specialty2?: SpecialtyId // a legendary card's second specialty
  created?: true // made in the creator (Kaşe)
}

type Carded = { card?: PersonCard }

export const skillCap = (level: number): number => Math.min(SKILL_MAX, 8 + 3 * level)
const NEUTRAL: Skills = { speed: SKILL_PIVOT, accuracy: SKILL_PIVOT, stamina: SKILL_PIVOT, communication: SKILL_PIVOT, regulation: SKILL_PIVOT, leadership: SKILL_PIVOT }

/** A person's card; someone without one (built by hand in a test) is a plain common card at the pivot. */
export function cardOf(person: Carded): PersonCard {
  return person.card ?? { rarity: 'common', skills: NEUTRAL, traits: [] }
}

/** Skills with what the person learned: trainings add Hız, certificates add points; the grade caps them. */
const skillMemo = new WeakMap<object, Skills>()
export function skillsOf(person: Carded & { level?: number; trainings?: number; certs?: readonly string[] }): Skills {
  const base = cardOf(person).skills
  if (!person.card) return base
  // People are immutable and the capacity and error rules ask many times a week: keep the answer per person object.
  const known = skillMemo.get(person)
  if (known) return known
  const skills = learnedSkills(person, base)
  skillMemo.set(person, skills)
  return skills
}

function learnedSkills(person: Carded & { level?: number; trainings?: number; certs?: readonly string[] }, base: Skills): Skills {
  const certs = person.certs ?? []
  const add: Partial<Skills> = {
    speed: (person.trainings ?? 0) + (certs.includes('payroll') ? 1 : 0),
    regulation: certs.includes('sgk') ? 2 : 0,
    accuracy: certs.includes('kvkk') ? 1 : 0,
  }
  const cap = skillCap(person.level ?? 1)
  return Object.fromEntries(SKILL_IDS.map((id) => [id, Math.max(base[id], Math.min(cap, base[id] + (add[id] ?? 0)))])) as Skills
}

/** Every card trait that works: the shown ones and the hidden one. */
export function cardTraits(person: Carded): CardTraitId[] {
  const card = cardOf(person)
  return card.hidden ? [...card.traits, card.hidden] : card.traits
}

export const hasCardTrait = (person: Carded, id: CardTraitId): boolean => cardTraits(person).includes(id)

/** Whether the hidden trait shows on the card now. */
export function hiddenKnown(person: Carded & { tenure?: number }): boolean {
  const card = cardOf(person)
  return !card.hidden || !!card.revealed || (person.tenure ?? 0) >= HIDDEN_MONTHS
}

/** The summed numeric effects of a person's card traits. */
type Effect = ReturnType<typeof sumEffects>
const effectMemo = new WeakMap<PersonCard, Effect>()
const NO_CARD_EFFECT: Effect = sumEffects([])
export function traitEffect(person: Carded): Effect {
  if (!person.card) return NO_CARD_EFFECT
  const known = effectMemo.get(person.card)
  if (known) return known
  const effect = sumEffects(cardTraits(person))
  effectMemo.set(person.card, effect)
  return effect
}

function sumEffects(ids: readonly CardTraitId[]): Required<Pick<TraitEffect, 'capacityPercent' | 'programCapacityPercent' | 'excelCapacityPercent' | 'error' | 'teamError' | 'salaryPercent' | 'morale' | 'teamMorale' | 'lowMoraleTeam' | 'loyalty' | 'poach' | 'resign' | 'offers'>> & { overtimePercent: number; mentor: boolean; crisis: boolean; ownComputer: boolean; teaTwice: boolean } {
  const sum = { capacityPercent: 0, programCapacityPercent: 0, excelCapacityPercent: 0, error: 0, teamError: 0, salaryPercent: 0, morale: 0, teamMorale: 0, lowMoraleTeam: 0, loyalty: 0, poach: 0, resign: 0, offers: 0, overtimePercent: 100, mentor: false, crisis: false, ownComputer: false, teaTwice: false }
  for (const id of ids) {
    const e: TraitEffect = CARD_TRAITS[id].effect
    for (const key of ['capacityPercent', 'programCapacityPercent', 'excelCapacityPercent', 'error', 'teamError', 'salaryPercent', 'morale', 'teamMorale', 'lowMoraleTeam', 'loyalty', 'poach', 'resign', 'offers'] as const) sum[key] += e[key] ?? 0
    if (e.overtimePercent !== undefined) sum.overtimePercent = Math.min(sum.overtimePercent, e.overtimePercent)
    sum.mentor ||= !!e.mentor
    sum.crisis ||= !!e.crisis
    sum.ownComputer ||= !!e.ownComputer
    sum.teaTwice ||= !!e.teaTwice
  }
  return sum
}

/**
 * The wage expectation on top of the grade's pay: the base trait, the rarity and the shown card traits (a hidden
 * trait does not move the asking wage, or the wage would give it away).
 */
export function wagePercentOf(person: Carded & { trait: Candidate['trait'] }): number {
  const card = cardOf(person)
  return TRAITS[person.trait].salaryPercent + RARITIES[card.rarity].wagePercent + card.traits.reduce((sum, id) => sum + ((CARD_TRAITS[id].effect as TraitEffect).salaryPercent ?? 0), 0)
}

/** Percent added to the person's base capacity by Hız and the capacity traits (`program`: a payroll program runs). */
export function cardCapacityPercent(person: Carded & { level?: number; trainings?: number; certs?: readonly string[] }, program: boolean): number {
  if (!person.card) return 0
  const e = traitEffect(person)
  return SPEED_PERCENT * (skillsOf(person).speed - SKILL_PIVOT) + e.capacityPercent + (program ? e.programCapacityPercent : e.excelCapacityPercent)
}

/** Error points from Doğruluk, Mevzuat and the person's own error traits (negative is better). */
export function cardError(person: Carded & { level?: number; trainings?: number; certs?: readonly string[] }): number {
  if (!person.card) return 0
  const s = skillsOf(person)
  return -Math.floor((s.accuracy - SKILL_PIVOT) / ACCURACY_STEP) - Math.floor((s.regulation - SKILL_PIVOT) / REGULATION_STEP) + traitEffect(person).error
}

/** The office-wide error points from traits like Müfettiş gözü: the strongest one counts once. */
export function teamCardError(team: readonly Carded[]): number {
  return Math.min(0, ...team.map((p) => traitEffect(p).teamError))
}

/** Percent of the strain (overtime, load, lateness) this person's morale takes. */
export function strainPercent(person: Carded & { level?: number; trainings?: number; certs?: readonly string[] }): number {
  if (!person.card) return 100
  const stamina = 100 - STAMINA_PERCENT * (skillsOf(person).stamina - SKILL_PIVOT)
  return Math.min(traitEffect(person).overtimePercent, Math.max(STAMINA_RANGE.min, Math.min(STAMINA_RANGE.max, stamina)))
}

/** Satisfaction every client gains a month from the team's İletişim and the satisfaction traits. */
export function teamLoyaltyBonus(team: readonly (Carded & { level?: number })[]): number {
  if (team.length === 0 || team.every((p) => !p.card)) return 0
  const traits = Math.min(TEAM_LOYALTY_MAX, team.reduce((sum, p) => sum + traitEffect(p).loyalty, 0))
  const average = team.reduce((sum, p) => sum + skillsOf(p).communication, 0) / team.length
  const talk = average >= COMMUNICATION.great ? 2 : average >= COMMUNICATION.good ? 1 : average <= COMMUNICATION.poor ? -1 : 0
  return traits + talk
}

/** Monthly morale everyone gains from a leader (floor 4 on) and from colleagues' team traits; `self` is excluded. */
export function teamMoraleFor(team: readonly (Carded & { id: string; level: number; morale: number })[], selfId: string, floor: number): number {
  const others = team.filter((p) => p.id !== selfId && p.card)
  const lift = others.reduce((sum, p) => sum + traitEffect(p).teamMorale + (p.morale < 40 ? traitEffect(p).lowMoraleTeam : 0), 0)
  const leader = floor < LEADERSHIP.floor ? 0 : Math.max(0, ...others.filter((p) => p.level >= LEADERSHIP.level).map((p) => {
    const lead = skillsOf(p).leadership
    return lead >= LEADERSHIP.great ? 2 : lead >= LEADERSHIP.good ? 1 : 0
  }))
  return Math.max(-TEAM_MORALE_MAX, Math.min(TEAM_MORALE_MAX, lift)) + leader
}

/** Extra offers a month the team's sales traits bring (at most 3). */
export function teamOffers(team: readonly Carded[]): number {
  return Math.min(3, team.reduce((sum, p) => sum + traitEffect(p).offers, 0))
}

/** Typical error rate of each kind of hire in the first year, for valuing a candidate (capacity.ts has the real one). */
const TYPICAL_ERROR: Record<Candidate['archetype'], number> = { junior: 10, steady: 6, expert: 3, tired: 7 }
/** Each error point costs about this share of the delivered fees (error compensation and lost satisfaction). */
const ERROR_VALUE_PERCENT = 2

/**
 * What a candidate is worth a month at this year's prices, in kuruş: the work they would deliver at the list fee,
 * less ERROR_VALUE_PERCENT per error point, less their employer cost. The smart bot and the `replace` order rank by it;
 * the hiring screen shows it as "aylık katkı".
 */
export function candidateValue(c: Candidate, pf: { seed: number; program?: boolean }, month: number): number {
  const level = START_LEVEL[c.archetype] ?? 1
  const person = { ...c, level }
  const capacity = (c.capacity + TRAITS[c.trait].capacity) * (100 + cardCapacityPercent(person, !!pf.program)) / 100
  const error = Math.max(0, TYPICAL_ERROR[c.archetype] + TRAITS[c.trait].error + cardError(person))
  return Math.round(capacity * priced(SB_FEE, priceIndex(pf.seed, month)) * (100 - ERROR_VALUE_PERCENT * error) / 100) - employerCost(c.salary)
}

// ---------------------------------------------------------------- drawing a card
/** The pool's rarity odds by floor, in basis points (out of 10,000). */
export const POOL_ODDS: Record<number, Record<Rarity, number>> = {
  1: { common: 8_000, rare: 2_000, epic: 0, legendary: 0 },
  2: { common: 8_000, rare: 2_000, epic: 0, legendary: 0 },
  3: { common: 7_500, rare: 2_000, epic: 500, legendary: 0 },
  4: { common: 7_300, rare: 2_100, epic: 550, legendary: 50 },
  5: { common: 7_000, rare: 2_300, epic: 640, legendary: 60 },
}
/** Reputation above 50 moves this many basis points a point from Sıradan to Nadir (at most REPUTATION_ODDS.max). */
export const REPUTATION_ODDS = { from: 50, perPoint: 10, max: 500 } as const

export function poolOdds(floor: number, reputation: number): Record<Rarity, number> {
  const base = POOL_ODDS[Math.max(1, Math.min(5, floor))]
  const shift = Math.min(REPUTATION_ODDS.max, Math.max(0, reputation - REPUTATION_ODDS.from) * REPUTATION_ODDS.perPoint)
  return { ...base, common: base.common - shift, rare: base.rare + shift }
}

export function rollRarity(odds: Record<Rarity, number>, roll: number): Rarity {
  let left = roll * 10_000
  for (const id of RARITY_IDS) {
    if (left < odds[id]) return id
    left -= odds[id]
  }
  return 'common'
}

/** Highest rarity a floor's pool and services may bring. */
export function topRarity(floor: number): Rarity {
  return [...RARITY_IDS].reverse().find((id) => RARITIES[id].floor <= Math.max(2, floor)) ?? 'rare'
}

/** Chance a common card carries one negative trait. */
export const COMMON_NEGATIVE_PERCENT = 15

function pickFrom(pool: readonly CardTraitId[], rand: () => number, taken: readonly CardTraitId[]): CardTraitId {
  const free = pool.filter((id) => !taken.includes(id))
  return free[Math.floor(rand() * free.length)]
}

/** Six skills summing near the rarity's total (±3), each inside 1..cap(level). */
export function drawSkills(rarity: Rarity, level: number, rand: () => number): Skills {
  const total = RARITIES[rarity].skillTotal + Math.floor(rand() * 7) - 3
  const weights = SKILL_IDS.map(() => 0.6 + rand())
  const sum = weights.reduce((a, b) => a + b, 0)
  const cap = skillCap(level)
  return Object.fromEntries(SKILL_IDS.map((id, i) => [id, Math.max(SKILL_MIN, Math.min(cap, Math.round((total * weights[i]) / sum)))])) as Skills
}

/** A card of this rarity: traits by rarity (6.4), a hidden trait from the third floor, a second specialty for a legend. */
export function drawCard(rarity: Rarity, level: number, floor: number, rand: () => number, specialty?: SpecialtyId): PersonCard {
  const skills = drawSkills(rarity, level, rand)
  const traits: CardTraitId[] = []
  const add = (pool: readonly CardTraitId[]) => traits.push(pickFrom(pool, rand, traits))
  if (rarity === 'common') { if (rand() * 100 < COMMON_NEGATIVE_PERCENT) add(traitsOfTier('negative')) }
  else add(traitsOfTier('common'))
  if (rarity === 'epic') add([...traitsOfTier('rare'), ...traitsOfTier('epic')])
  if (rarity === 'legendary') { add(traitsOfTier('rare')); add(traitsOfTier('legendary')) }
  const hidden = floor >= FULL_CARD_FLOOR ? pickFrom(rand() < 0.5 ? traitsOfTier('common') : traitsOfTier('negative'), rand, traits) : undefined
  const others = (['food', 'retail', 'service', 'industry', 'corporate'] as const).filter((id) => id !== specialty)
  const specialty2 = rarity === 'legendary' ? others[Math.floor(rand() * others.length)] : undefined
  return { rarity, skills, traits, ...(hidden && { hidden }), ...(specialty2 && { specialty2 }) }
}

// ---------------------------------------------------------------- save checks
export function isValidCard(value: unknown, level: number): value is PersonCard {
  if (!isPlainObject(value) || !hasKeys(value, ['rarity', 'skills', 'traits'], ['hidden', 'revealed', 'loyal', 'specialty2', 'created'])) return false
  if (!isRarity(value.rarity) || !isPlainObject(value.skills) || !hasKeys(value.skills, [...SKILL_IDS], [])) return false
  const skills = value.skills as Record<string, unknown>
  if (!SKILL_IDS.every((id) => isInt(skills[id]) && (skills[id] as number) >= SKILL_MIN && (skills[id] as number) <= skillCap(level))) return false
  if (!Array.isArray(value.traits) || value.traits.length > 4 || !value.traits.every(isCardTraitId) || new Set(value.traits).size !== value.traits.length) return false
  if (value.hidden !== undefined && (!isCardTraitId(value.hidden) || (value.traits as string[]).includes(value.hidden))) return false
  if ([value.revealed, value.loyal, value.created].some((flag) => flag !== undefined && flag !== true)) return false
  if (value.revealed && value.hidden === undefined) return false
  return value.specialty2 === undefined || (value.rarity === 'legendary' && isSpecialtyId(value.specialty2))
}

