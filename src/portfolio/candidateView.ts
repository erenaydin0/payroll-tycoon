/**
 * A candidate on the hiring screen (E2): the compact card read from the rules, never computed in a component. It shows
 * what the floor's card shows (three skills on floor 2, six from floor 3, the specialty from floor 3), the three best
 * skills as the quick look, the wage expectation, and the hidden trait as a mark until a reference check or the
 * candidate's third month shows it.
 */
import { START_LEVEL, TRAITS } from '../crew'
import { employerCost, minimumWage, salaryBand } from '../economy'
import { priceIndex } from '../inflation'
import { SKILLS } from './skillTexts'
import { FULL_CARD_FLOOR, RARITIES, cardOf, skillCap, skillsOf, wagePercentOf, type Rarity, type SkillId } from './card'
import { shownSkills, skillEffect, traitView, type TraitView } from './cardView'
import type { Candidate, Portfolio } from './model'
import { ageAt } from './people'
import { SPECIALTIES, fallbackSpecialty, type SpecialtyId } from './specialty'

/** Skills in the quick look of a compact card. */
export const KEY_SKILLS = 3

export interface CandidateSkill { id: SkillId; label: string; value: number; cap: number; effect: string }

export interface CandidateCardView {
  id: string
  name: string
  level: number
  rarity: { id: Rarity; label: string }
  specialty: { id: SpecialtyId; label: string; second?: string } | null // null below FULL_CARD_FLOOR
  skills: CandidateSkill[] // everything the floor shows
  keySkills: CandidateSkill[] // the highest KEY_SKILLS of them
  baseTrait: { label: string; blurb: string }
  traits: TraitView[] // shown card traits, plus the hidden one when a reference check showed it
  hidden: { known: boolean; trait: TraitView | null } | null // null: no hidden trait
  age: number
  wage: { salary: number; employerCost: number; bandMin: number; bandMax: number }
}

export function candidateView(pf: Pick<Portfolio, 'level' | 'seed'>, c: Candidate, month: number): CandidateCardView {
  const card = cardOf(c)
  const level = START_LEVEL[c.archetype] ?? 1
  const skills = skillsOf(c)
  const cap = skillCap(level)
  const shown: CandidateSkill[] = shownSkills(pf.level).map((id) => ({ id, label: SKILLS[id].label, value: skills[id], cap, effect: skillEffect(id, skills[id], level, pf.level) }))
  const known = !card.hidden || !!card.revealed
  const specialty = c.specialty ?? fallbackSpecialty(c.id)
  const band = salaryBand(level, wagePercentOf(c), minimumWage(priceIndex(pf.seed, month)))
  return {
    id: c.id,
    name: c.name,
    level,
    rarity: { id: card.rarity, label: RARITIES[card.rarity].label },
    specialty: pf.level >= FULL_CARD_FLOOR ? { id: specialty, label: SPECIALTIES[specialty].label, ...(card.specialty2 && { second: SPECIALTIES[card.specialty2].label }) } : null,
    skills: shown,
    keySkills: [...shown].sort((a, b) => b.value - a.value).slice(0, KEY_SKILLS),
    baseTrait: { label: TRAITS[c.trait].label, blurb: TRAITS[c.trait].blurb },
    traits: [...card.traits.map(traitView), ...(card.hidden && known ? [traitView(card.hidden)] : [])],
    hidden: card.hidden ? { known, trait: known ? traitView(card.hidden) : null } : null,
    age: ageAt(c, month),
    wage: { salary: c.salary, employerCost: employerCost(c.salary), bandMin: band.min, bandMax: band.max },
  }
}
