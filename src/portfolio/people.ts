/**
 * The facts about a person that the state incentives read (stage E3): gender, age and disability.
 * Gender is not stored: it is the body the first name stands for (`bodyOfName`), which is also the body the person is
 * drawn with; a saved look must keep it (see SET_EMPLOYEE_LOOK and the validator). Age comes from the stored birth
 * month, so it grows with the game years on its own. Disability and the İŞKUR graduate mark are stored flags.
 */
import { bodyOfName, type LookStyle } from '../look'
import { MONTHS_PER_YEAR } from '../inflation'
import type { ArchetypeId } from './model'

export type Gender = LookStyle

/** Working age bounds the validator accepts (the game has no retirement; a long game ages people past 60). */
export const MIN_WORK_AGE = 18
export const MAX_WORK_AGE = 80

/** Age range of a new candidate by kind, in whole years. */
export const CANDIDATE_AGES: Record<ArchetypeId, { min: number; max: number }> = {
  junior: { min: 20, max: 26 },
  steady: { min: 23, max: 40 },
  tired: { min: 23, max: 40 },
  expert: { min: 28, max: 48 },
}
/** The intern who finished the İŞKUR on-the-job training and asks to stay. */
export const GRADUATE_AGES = { min: 20, max: 24 }

export function genderOf(person: { name: string }): Gender {
  return bodyOfName(person.name)
}

/** Whole years of age in a game month. */
export function ageAt(person: { born: number }, month: number): number {
  return Math.floor((month - person.born) / MONTHS_PER_YEAR)
}

/** A birth month that gives `age` in `month`; `offset` (0..11) spreads birthdays over the year. */
export function bornAt(age: number, month: number, offset: number): number {
  return month - age * MONTHS_PER_YEAR - offset
}

/** A seeded age and birth month inside a range: `roll` and `spread` are two draws in [0, 1). */
export function birthFor(range: { min: number; max: number }, month: number, roll: number, spread: number): number {
  const age = range.min + Math.floor(roll * (range.max - range.min + 1))
  return bornAt(age, month, Math.floor(spread * MONTHS_PER_YEAR))
}

export function validBirth(born: unknown, month: number): born is number {
  if (typeof born !== 'number' || !Number.isSafeInteger(born)) return false
  const age = ageAt({ born }, month)
  return age >= MIN_WORK_AGE && age <= MAX_WORK_AGE
}
