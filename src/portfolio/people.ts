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

/**
 * Retirement (MOBIL_GECIS.md 2.1, "Uzun takvimin sonuçları"): at a month start an employee who has reached
 * RETIREMENT_AGE, or who has RETIREMENT_TENURE months of seniority at RETIREMENT_TENURE_AGE or older, retires with
 * severance (leavers.ts). The founder ages only in looks and never retires.
 */
export const RETIREMENT_AGE = 65
export const RETIREMENT_TENURE = 240
export const RETIREMENT_TENURE_AGE = 55
/** Oldest age at which anyone is offered a job: a hire always has years ahead of them. */
export const MAX_HIRE_AGE = 55
/** Working age bounds the validator accepts: retirement happens at a month start, so one year of margin is ample. */
export const MIN_WORK_AGE = 18
export const MAX_WORK_AGE = RETIREMENT_AGE + 1
/** The founder's age in the first played month; only the founder's looks follow it (look.ts, agedLook). */
export const FOUNDER_START_AGE = 32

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

/** Whether this person retires at the start of `month` (their tenure already counts that month). */
export function retires(person: { born: number; tenure: number }, month: number): boolean {
  const age = ageAt(person, month)
  return age >= RETIREMENT_AGE || (person.tenure >= RETIREMENT_TENURE && age >= RETIREMENT_TENURE_AGE)
}

/** The first month start at which this person retires, counted from `month` with their tenure then. */
export function retirementMonth(person: { born: number; tenure: number }, month: number): number {
  const byAge = person.born + RETIREMENT_AGE * MONTHS_PER_YEAR
  const bySeniority = Math.max(month + RETIREMENT_TENURE - person.tenure, person.born + RETIREMENT_TENURE_AGE * MONTHS_PER_YEAR)
  return Math.max(month, Math.min(byAge, bySeniority))
}

/** The founder's age in a game month (the first played month is 2). */
export function founderAgeAt(month: number): number {
  return FOUNDER_START_AGE + Math.floor(Math.max(0, month - 2) / MONTHS_PER_YEAR)
}

export function validBirth(born: unknown, month: number): born is number {
  if (typeof born !== 'number' || !Number.isSafeInteger(born)) return false
  const age = ageAt({ born }, month)
  return age >= MIN_WORK_AGE && age <= MAX_WORK_AGE
}
