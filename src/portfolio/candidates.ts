/**
 * The candidate pool: the monthly candidates, bulk hires and the İŞKUR graduate. Everything is drawn from the seed,
 * the month and a salt, so a month always offers the same people.
 *
 * Guarantees (E3, MOBIL_GECIS.md 4.12, "Aday havuzu bu hedeflere uygun adayları her ay mutlaka getirir"): every monthly
 * pool has at least one woman and one candidate aged 18–29 (the new graduate always is); from the third floor one of
 * the three comes from the İŞKUR list of disabled job seekers. The guarantees use their own draws, so the names,
 * kinds and pay of the pool are the same as before E3.
 */
import { grossSalary, minimumWage } from '../economy'
import { START_LEVEL, TRAITS, TRAIT_IDS } from '../crew'
import { priceIndex } from '../inflation'
import { FEMALE_FIRST_NAMES } from '../look'
import { CANDIDATES_PER_MONTH, capacityRange, type ArchetypeId, type Candidate, type Portfolio } from './model'
import { CANDIDATE_AGES, GRADUATE_AGES, birthFor, genderOf } from './people'
import { mulberry32 } from './random'
import { specialtyFor } from './specialty'

export const CANDIDATE_NAMES = [
  'Ayşe Kaya', 'Mehmet Demir', 'Elif Şahin', 'Can Yıldız', 'Zeynep Arslan', 'Burak Çelik', 'Deniz Aksoy', 'Selin Koç',
  'Emre Aydın', 'Ece Polat', 'Murat Öztürk', 'Gizem Kurt', 'Kerem Aslan', 'Naz Erdem', 'Onur Güneş', 'Pınar Tan',
]
const FEMALE_NAME_INDICES = CANDIDATE_NAMES.flatMap((name, i) => (FEMALE_FIRST_NAMES.has(name.split(' ')[0]) ? [i] : []))

/** Floor from which a disabled job seeker from the İŞKUR list is in every monthly pool. */
export const DISABLED_CANDIDATE_LEVEL = 3
const SALT = { age: 7_919, woman: 104_723, disabled: 15_731, graduate: 48_611 } as const

const drawFor = (seed: number, month: number, slot: number, salt: number) => mulberry32((seed * 2_246_822 + month * 3_266_489 + slot * 668_265 + salt) >>> 0)

function makeCandidate(seed: number, month: number, slot: number, id: string, name: string, archetype: ArchetypeId, level: number, roll: number): Candidate {
  const { min, max } = capacityRange(level)
  const trait = TRAIT_IDS[Math.floor(mulberry32((seed * 17 + month * 31 + slot * 7) >>> 0)() * TRAIT_IDS.length)]
  const salary = grossSalary(level, TRAITS[trait].salaryPercent, minimumWage(priceIndex(seed, month)))
  const age = drawFor(seed, month, slot, SALT.age)
  return { id, name, archetype, capacity: min + Math.floor(roll * (max - min + 1)), salary, trait, specialty: specialtyFor(seed, month, slot), born: birthFor(CANDIDATE_AGES[archetype], month, age(), age()) }
}

/** A free name: a first name (from `firsts`, indices into CANDIDATE_NAMES) with a surname, not yet taken. */
function candidateNames(taken: Set<string>, rand: () => number, firsts: readonly number[] = CANDIDATE_NAMES.map((_, i) => i)): string {
  const first = firsts[Math.floor(rand() * firsts.length)]
  for (let i = 0; i < firsts.length * CANDIDATE_NAMES.length; i += 1) {
    const index = firsts[(firsts.indexOf(first) + i) % firsts.length]
    const swap = Math.floor(i / firsts.length)
    const name = CANDIDATE_NAMES[index].split(' ')[0] + ' ' + CANDIDATE_NAMES[(index + swap) % CANDIDATE_NAMES.length].split(' ')[1]
    if (!taken.has(name)) {
      taken.add(name)
      return name
    }
  }
  // The largest office can already have hired every combination after turnover.
  let suffix = 2
  while (taken.has(`${CANDIDATE_NAMES[first]} ${suffix}`)) suffix += 1
  const name = `${CANDIDATE_NAMES[first]} ${suffix}`
  taken.add(name)
  return name
}

/**
 * The monthly pool. `level` is the office floor at the month start (it decides the disabled candidate);
 * `graduate` adds the intern who just finished the İŞKUR programme as a fourth candidate.
 */
export function candidatesFor(seed: number, month: number, takenNames: readonly string[], level = 1, graduate = false): Candidate[] {
  const rand = mulberry32((seed * 104_729 + month * 15_485_863) >>> 0)
  const taken = new Set(takenNames)
  const kinds: readonly ArchetypeId[] = ['junior', rand() < 0.5 ? 'steady' : 'tired', 'expert']
  const pool = Array.from({ length: CANDIDATES_PER_MONTH }, (_, i) => {
    const archetype = kinds[i]
    const name = candidateNames(taken, rand)
    return makeCandidate(seed, month, i, `c${month}-${i}`, name, archetype, START_LEVEL[archetype], rand())
  })
  if (!pool.some((c) => genderOf(c) === 'f')) {
    const draw = drawFor(seed, month, 0, SALT.woman)
    const slot = Math.floor(draw() * pool.length)
    pool[slot] = { ...pool[slot], name: candidateNames(taken, draw, FEMALE_NAME_INDICES) }
  }
  if (level >= DISABLED_CANDIDATE_LEVEL) {
    const slot = Math.floor(drawFor(seed, month, 0, SALT.disabled)() * pool.length)
    pool[slot] = { ...pool[slot], disabled: true }
  }
  if (graduate) {
    const draw = drawFor(seed, month, CANDIDATES_PER_MONTH, SALT.graduate)
    const intern = makeCandidate(seed, month, CANDIDATES_PER_MONTH, `i${month}`, candidateNames(taken, draw), 'junior', START_LEVEL.junior, draw())
    pool.push({ ...intern, born: birthFor(GRADUATE_AGES, month, draw(), draw()), iskur: true })
  }
  return pool
}

export function bulkCandidates(pf: Pick<Portfolio, 'seed' | 'employees' | 'candidates'>, month: number, level: number, count: number): Candidate[] {
  const ids = new Set(pf.employees.map(({ id }) => id))
  const names = new Set([...pf.employees, ...pf.candidates].map(({ name }) => name))
  let slot = 0
  return Array.from({ length: count }, () => {
    while (ids.has(`b${month}-${slot}`)) slot += 1
    const i = slot++
    const rand = mulberry32((pf.seed * 104_729 + month * 15_485_863 + (i + 1) * 8191) >>> 0)
    const archetype = level === 1 ? 'junior' : level === 2 && rand() < 0.5 ? 'tired' : level >= 3 ? 'expert' : 'steady'
    return makeCandidate(pf.seed, month, i + CANDIDATES_PER_MONTH, `b${month}-${i}`, candidateNames(names, rand), archetype, level, rand())
  })
}
