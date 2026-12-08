/**
 * The create-an-employee form (E2): how many skill points there are to give, the trait choices per slot and an even
 * start that already adds up. The rules that refuse a request are `createProblem` (recruiting.ts); the screen shows
 * that text as it is.
 */
import { RARITIES, SKILL_IDS, skillCap, type Rarity, type Skills } from './card'
import { CREATE_TRAITS, CREATED, PEOPLE_KASE } from './recruiting'
import { CARD_TRAITS, CARD_TRAIT_IDS, type CardTraitId } from './traits'
import { CARD_TRAIT_BLURBS } from './traitTexts'

export type CreateRarity = Exclude<Rarity, 'common'>

export interface TraitOption { id: CardTraitId; label: string; blurb: string }
export interface TraitSlot { label: string; options: TraitOption[] }

export interface CreateForm {
  rarity: CreateRarity
  price: number // Kaşe
  total: number // skill points to hand out
  min: number
  max: number
  slots: TraitSlot[]
  start: Skills // an even start that already adds up
  second: boolean // a legendary also picks a second specialty
}

const SLOT_LABEL = { common: 'Sıradan özellik', rare: 'Nadir özellik', epic: 'Epik özellik', legendary: 'Efsanevi özellik' } as const

export function createForm(rarity: CreateRarity): CreateForm {
  const total = RARITIES[rarity].skillTotal
  const base = Math.floor(total / SKILL_IDS.length)
  let extra = total - base * SKILL_IDS.length
  const start = Object.fromEntries(SKILL_IDS.map((id) => [id, base + (extra-- > 0 ? 1 : 0)])) as Skills
  return {
    rarity, price: PEOPLE_KASE.create[rarity], total, min: 1, max: skillCap(CREATED.level), start, second: rarity === 'legendary',
    slots: CREATE_TRAITS[rarity].map((tiers) => ({
      label: tiers.includes('epic') && !tiers.includes('common') ? 'Nadir ya da Epik özellik' : SLOT_LABEL[tiers[tiers.length - 1] as keyof typeof SLOT_LABEL],
      options: CARD_TRAIT_IDS.filter((id) => tiers.includes(CARD_TRAITS[id].tier)).map((id) => ({ id, label: CARD_TRAITS[id].label, blurb: CARD_TRAIT_BLURBS[id] })),
    })),
  }
}

export const spentPoints = (skills: Skills): number => SKILL_IDS.reduce((sum, id) => sum + skills[id], 0)

/** Whether a trait id is one of a slot's options (a stale pick after the rarity changed is not). */
export const slotHas = (slot: TraitSlot, id: CardTraitId | undefined): boolean => slot.options.some((option) => option.id === id)
