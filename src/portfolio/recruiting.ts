/**
 * Recruiting paths (MOBIL_GECIS.md 6.4 "Aday bulma yolları", 8.2): the free monthly pool, re-advertising for TL, a Kaşe
 * refresh with published odds and a pity counter, the reference check, the headhunter, creating an employee and the
 * second intern. "Kontrol pahalıdır, şans ucuzdur": no chance path guarantees a result for less than creating it.
 * No loot box: every random outcome bought with Kaşe has its odds and the pity state in `recruitView`.
 */
import { grossSalary, minimumWage, revenueShare } from '../economy'
import { MORALE_START, type TraitId } from '../crew'
import { priceIndex } from '../inflation'
import { bodyOfName, isLook, type Look } from '../look'
import { candidatesFor, candidateWith } from './candidates'
import { RARITIES, RARITY_IDS, SKILL_IDS, cardOf, poolOdds, rarityRank, skillCap, topRarity, wagePercentOf, type PersonCard, type Rarity, type Skills } from './card'
import { CANDIDATES_PER_MONTH, capacityRange, type Candidate, type Employee, type OfficeLevel, type Portfolio } from './model'
import { MAX_HIRE_AGE, bornAt } from './people'
import { isSpecialtyId, type SpecialtyId } from './specialty'
import { CARD_TRAITS, isCardTraitId, type CardTraitId, type TraitTier } from './traits'
import { DERYA, hasStaff } from './staff'

/** Floor from which the office hires at all (the garage has no staff), so the recruiting paths open there too. */
export const RECRUIT_FLOOR = 2
/** TL re-advertisements a month and their price: half a percent of the floor's typical monthly turnover. */
export const READVERTISE = { perMonth: 2, basisPoints: 50 } as const
/** Kaşe prices (src/account/prices.ts reads these). */
export const PEOPLE_KASE = { refresh: 10, reference: 5, headhunter: 60, headhunterEpic: 450, secondIntern: 30, tekir: 100, fair: 30, create: { rare: 150, epic: 400, legendary: 1_000 } } as const
/** Pity: every paid refresh counts; the Nth refresh without a card of at least that rarity brings one. */
export const PITY = { rare: 10, epic: 40, legendary: 150 } as const
export type PityTier = keyof typeof PITY
export const PITY_TIERS: readonly PityTier[] = ['rare', 'epic', 'legendary']
export interface Pity { rare: number; epic: number; legendary: number }
export const NO_PITY: Pity = { rare: 0, epic: 0, legendary: 0 }
/** Headhunter odds by the minimum rarity bought, in basis points. */
export const HEADHUNTER_ODDS: Record<'rare' | 'epic', Record<Rarity, number>> = {
  rare: { common: 0, rare: 8_900, epic: 1_000, legendary: 100 },
  epic: { common: 0, rare: 0, epic: 9_000, legendary: 1_000 },
}
/** Upper bound for one month's redraws in a save (each costs TL or Kaşe): far above any real use. */
export const MAX_POOL_DRAWS = 10_000
/** Created legendaries working at the same time. */
export const MAX_CREATED_LEGENDARY = 2
/** Card traits a created employee picks, by rarity (6.6: "Özellikler havuzdan seçilir"). */
export const CREATE_TRAITS: Record<Exclude<Rarity, 'common'>, readonly TraitTier[][]> = {
  rare: [['common']],
  epic: [['common'], ['rare', 'epic']],
  legendary: [['common'], ['rare'], ['legendary']],
}
/** Candidates beyond the monthly pool (headhunter, career fair) at most at once. */
export const MAX_EXTRA_CANDIDATES = 8
/** Age of a created employee and the grade they start at (Uzman). */
export const CREATED = { age: 30, archetype: 'steady', level: 2 } as const
export const CREATED_NAME_MAX = 24

export const readvertisePrice = (pf: Pick<Portfolio, 'level' | 'seed'>, month: number): number => revenueShare(pf.level, READVERTISE.basisPoints, priceIndex(pf.seed, month))

/** Regular pool slots (monthly or refreshed): ids `c…` and `r…`; extras are `h…` (headhunter), `f…` (fair), `d…` (Derya Hanım), `i…` (graduate). */
const isRegular = (c: Candidate) => c.id.startsWith('c') || c.id.startsWith('r')
export const extraCandidates = (pf: Pick<Portfolio, 'candidates'>): Candidate[] => pf.candidates.filter((c) => typeof c.id === 'string' && (c.id.startsWith('h') || c.id.startsWith('f') || c.id.startsWith('d')))

const best = (pool: readonly Candidate[]): number => Math.max(-1, ...pool.map((c) => rarityRank(cardOf(c).rarity)))

/**
 * The pool drawn again (`paid`: a Kaşe refresh that counts for pity). The regular slots are replaced; the graduate,
 * headhunter and fair candidates stay. Returns the new pool and pity counters.
 */
export function refreshPool(pf: Portfolio, month: number, paid: boolean): { candidates: Candidate[]; pity: Pity; draw: number; guaranteed: Rarity | null } {
  const draw = (pf.poolDraw ?? 0) + 1
  // The people already on the list are taken too, so a refresh shows other names, not the same names with new cards.
  const taken = [...pf.employees, ...pf.candidates].map((p) => p.name)
  let fresh = candidatesFor(pf.seed, month, taken, pf.level, false, { reputation: pf.reputation, draw })
  const counters = pf.pity ?? NO_PITY
  let guaranteed: Rarity | null = null
  if (paid) {
    const top = rarityRank(topRarity(pf.level))
    const due = [...PITY_TIERS].reverse().find((tier) => rarityRank(tier) <= top && counters[tier] + 1 >= PITY[tier] && best(fresh) < rarityRank(tier))
    if (due) {
      guaranteed = due
      const swap = candidateWith(pf.seed, month, CANDIDATES_PER_MONTH + 1, fresh[0].id, [...taken, ...fresh.slice(1).map((c) => c.name)], { rarity: due, floor: pf.level, salt: draw * 7 })
      fresh = [swap, ...fresh.slice(1)]
    }
  }
  const reached = best(fresh)
  const pity = paid
    ? { rare: reached >= 1 ? 0 : counters.rare + 1, epic: reached >= 2 ? 0 : counters.epic + 1, legendary: reached >= 3 ? 0 : counters.legendary + 1 }
    : counters
  return { candidates: [...fresh, ...pf.candidates.filter((c) => !isRegular(c))], pity, draw, guaranteed }
}

/** The headhunter's candidate: the chosen specialty, at least the chosen rarity (capped by the floor). */
export function headhuntCandidate(pf: Portfolio, month: number, specialty: SpecialtyId, minRarity: 'rare' | 'epic', roll: () => number): Candidate {
  const odds = HEADHUNTER_ODDS[minRarity]
  const top = rarityRank(topRarity(pf.level))
  let pick = roll() * 10_000
  let rarity: Rarity = minRarity
  for (const id of RARITY_IDS) { if (pick < odds[id]) { rarity = id; break } pick -= odds[id] }
  if (rarityRank(rarity) > top) rarity = RARITY_IDS[top]
  const n = extraCandidates(pf).length
  const id = `h${month}-${n}`
  const candidate = candidateWith(pf.seed, month, CANDIDATES_PER_MONTH + 2 + n, id, [...pf.employees, ...pf.candidates].map((p) => p.name), { rarity, floor: pf.level, salt: 31 * (n + 1) })
  return { ...candidate, specialty }
}

/**
 * Derya Hanım's part of the month start (staff.ts): one more candidate (`d<month>`) and, for free, the hidden trait of the
 * first candidate who has one (what a reference check shows).
 */
export function deryaPool(pf: Pick<Portfolio, 'staff' | 'seed' | 'level' | 'reputation'>, month: number, pool: Candidate[], taken: readonly string[]): Candidate[] {
  if (!hasStaff(pf, 'derya')) return pool
  const names = [...taken, ...pool.map((c) => c.name)]
  const extra: Candidate[] = []
  for (let i = 0; i < DERYA.extraCandidates; i += 1) {
    const c = candidateWith(pf.seed, month, CANDIDATES_PER_MONTH + 20 + i, `d${month}-${i}`, names, { odds: poolOdds(pf.level, pf.reputation), floor: pf.level, salt: 777 + i })
    extra.push(c)
    names.push(c.name)
  }
  const all = [...pool, ...extra]
  const shown = all.findIndex((c) => cardOf(c).hidden && !cardOf(c).revealed)
  return shown < 0 ? all : all.map((c, i) => (i === shown ? { ...c, card: { ...cardOf(c), revealed: true as const } } : c))
}

/** Derya Hanım's career fair (Kaşe, once a month): FAIR.candidates more people on top of the pool; pity moves FAIR.pity. */
export const FAIR = { candidates: 3, pity: 3 } as const

export function careerFair(pf: Portfolio, month: number): { candidates: Candidate[]; pity: Pity } {
  const taken = [...pf.employees, ...pf.candidates].map((p) => p.name)
  const fresh: Candidate[] = []
  for (let i = 0; i < FAIR.candidates; i += 1) {
    const c = candidateWith(pf.seed, month, CANDIDATES_PER_MONTH + 30 + i, `f${month}-${i}`, taken, { odds: poolOdds(pf.level, pf.reputation), floor: pf.level, salt: 4_243 + i })
    fresh.push(c)
    taken.push(c.name)
  }
  const counters = pf.pity ?? NO_PITY
  const pity = Object.fromEntries(PITY_TIERS.map((tier) => [tier, Math.min(PITY[tier] - 1, counters[tier] + FAIR.pity)])) as unknown as Pity
  return { candidates: [...pf.candidates, ...fresh], pity }
}

export interface CreateRequest {
  rarity: Exclude<Rarity, 'common'>
  name: string
  specialty: SpecialtyId
  specialty2?: SpecialtyId
  skills: Skills
  traits: CardTraitId[]
  look?: Look
}

/** Why a creation request is refused (null: it is fine). */
export function createProblem(pf: Portfolio, request: CreateRequest): string | null {
  if (!Object.hasOwn(CREATE_TRAITS, request.rarity)) return 'Nadirlik geçersiz.'
  if (RARITIES[request.rarity].floor > Math.max(RECRUIT_FLOOR, pf.level)) return `${RARITIES[request.rarity].label} çalışan için ${RARITIES[request.rarity].floor}. kat gerekir.`
  if (typeof request.name !== 'string' || request.name.trim().length === 0 || request.name.trim().length > CREATED_NAME_MAX) return 'Bir isim yaz (en çok 24 harf).'
  if ([...pf.employees, ...pf.candidates].some((p) => p.name === request.name.trim())) return 'Bu isimde biri zaten var.'
  if (!isSpecialtyId(request.specialty) || (request.specialty2 !== undefined && (request.rarity !== 'legendary' || !isSpecialtyId(request.specialty2) || request.specialty2 === request.specialty))) return 'Uzmanlık geçersiz.'
  const skills = request.skills as Record<string, unknown>
  const cap = skillCap(CREATED.level)
  if (typeof skills !== 'object' || skills === null || Object.keys(skills).length !== SKILL_IDS.length || !SKILL_IDS.every((id) => Number.isInteger(skills[id]) && (skills[id] as number) >= 1 && (skills[id] as number) <= cap)) return `Her nitelik 1 ile ${cap} arasında olmalı.`
  const total = SKILL_IDS.reduce((sum, id) => sum + request.skills[id], 0)
  if (total !== RARITIES[request.rarity].skillTotal) return `Nitelik puanlarının toplamı ${RARITIES[request.rarity].skillTotal} olmalı.`
  const slots = CREATE_TRAITS[request.rarity]
  if (!Array.isArray(request.traits) || request.traits.length !== slots.length || !request.traits.every(isCardTraitId) || new Set(request.traits).size !== request.traits.length ||
    !request.traits.every((id, i) => slots[i].includes(CARD_TRAITS[id].tier))) return 'Özellik seçimi geçersiz.'
  if (request.look !== undefined && (!isLook(request.look) || request.look.style !== bodyOfName(request.name.trim()))) return 'Görünüm geçersiz.'
  if (request.rarity === 'legendary' && createdLegendaries(pf) >= MAX_CREATED_LEGENDARY) return `Aynı anda en çok ${MAX_CREATED_LEGENDARY} oluşturulmuş Efsanevi çalışabilir.`
  return null
}

export const createdLegendaries = (pf: Pick<Portfolio, 'employees'>): number => pf.employees.filter((e) => e.card?.created && e.card.rarity === 'legendary').length

/** The created employee (6.6): loyal, no hidden trait, an Uzman at 30 with the chosen card; paid in TL like anyone. */
export function createdEmployee(pf: Portfolio, month: number, request: CreateRequest, week: number): Employee {
  const card: PersonCard = { rarity: request.rarity, skills: { ...request.skills }, traits: [...request.traits], loyal: true, created: true, ...(request.specialty2 && { specialty2: request.specialty2 }) }
  const trait: TraitId = 'steady'
  const { min, max } = capacityRange(CREATED.level)
  let n = 0
  while (pf.employees.some((e) => e.id === `k${month}-${n}`)) n += 1
  return {
    id: `k${month}-${n}`, name: request.name.trim(), archetype: CREATED.archetype, capacity: Math.round((min + max) / 2), trait,
    salary: grossSalary(CREATED.level, wagePercentOf({ trait, card }), minimumWage(priceIndex(pf.seed, month))),
    specialty: request.specialty, born: bornAt(Math.min(CREATED.age, MAX_HIRE_AGE), month, 0), card,
    tenure: 0, trainings: 0, morale: MORALE_START, level: CREATED.level, gear: { computer: 'none', pieces: {} },
    ...(week > 1 && { joinedWeek: week }), ...(request.look && { look: request.look }),
  }
}

/** Whether a validator should accept this person's card flags: created people are employees, loyal and without a hidden trait. */
export function validCreated(card: PersonCard | undefined): boolean {
  if (!card || (!card.created && !card.loyal)) return true
  return !!card.created && !!card.loyal && card.hidden === undefined && card.rarity !== 'common'
}

// ---------------------------------------------------------------- the hiring screen's selector
export interface RecruitSource {
  id: 'pool' | 'career-fair' | 'readvertise' | 'candidate-refresh' | 'reference-check' | 'headhunter' | 'headhunter-epic' | 'create:rare' | 'create:epic' | 'create:legendary' | 'second-intern'
  name: string
  currency: 'free' | 'TL' | 'Kaşe'
  price: number // kuruş for TL, Kaşe for Kaşe, 0 for free
  available: boolean
  reason?: string // why not available now
  odds?: Record<Rarity, number> // basis points, for the random outcomes
  left?: number // uses left this month (re-advertise)
}

export interface PityView { tier: PityTier; label: string; count: number; every: number; left: number; open: boolean; text: string }

export interface RecruitView {
  floor: OfficeLevel
  slots: number // free desks (hiring needs one)
  poolOdds: Record<Rarity, number>
  sources: RecruitSource[]
  pity: PityView[]
  createdLegendaries: number
}

export function recruitView(pf: Portfolio, month: number, freeSlots: number, kase?: number): RecruitView {
  const open = pf.level >= RECRUIT_FLOOR
  const closed = open ? undefined : `İşe alım ${RECRUIT_FLOOR}. kattan açılır.`
  const kaseOk = (price: number) => kase === undefined || kase >= price
  const noKase = (price: number) => (kaseOk(price) ? undefined : `${price} Kaşe gerekiyor.`)
  const top = rarityRank(topRarity(pf.level))
  const capped = (odds: Record<Rarity, number>): Record<Rarity, number> => {
    const out = { ...odds }
    for (const id of RARITY_IDS) if (rarityRank(id) > top) { out[RARITY_IDS[top]] += out[id]; out[id] = 0 }
    return out
  }
  const used = pf.readvertised ?? 0
  const hidden = pf.candidates.some((c) => cardOf(c).hidden && !cardOf(c).revealed)
  const sources: RecruitSource[] = [
    { id: 'pool', name: 'Aylık aday havuzu', currency: 'free', price: 0, available: open, ...(closed && { reason: closed }), odds: poolOdds(pf.level, pf.reputation) },
    { id: 'readvertise', name: 'İlanı yeniden yayınla', currency: 'TL', price: readvertisePrice(pf, month), available: open && used < READVERTISE.perMonth, left: READVERTISE.perMonth - used,
      ...((closed ?? (used >= READVERTISE.perMonth ? 'Bu ay ilan hakkı bitti.' : undefined)) && { reason: closed ?? 'Bu ay ilan hakkı bitti.' }), odds: poolOdds(pf.level, pf.reputation) },
    { id: 'candidate-refresh', name: 'Aday listesini yenile', currency: 'Kaşe', price: PEOPLE_KASE.refresh, available: open && kaseOk(PEOPLE_KASE.refresh), ...((closed ?? noKase(PEOPLE_KASE.refresh)) && { reason: closed ?? noKase(PEOPLE_KASE.refresh) }), odds: poolOdds(pf.level, pf.reputation) },
    { id: 'reference-check', name: 'Referans kontrolü', currency: 'Kaşe', price: PEOPLE_KASE.reference, available: open && hidden && kaseOk(PEOPLE_KASE.reference),
      ...((closed ?? (!hidden ? 'Gizli özelliği bilinmeyen aday yok.' : noKase(PEOPLE_KASE.reference))) && { reason: closed ?? (!hidden ? 'Gizli özelliği bilinmeyen aday yok.' : noKase(PEOPLE_KASE.reference)) }) },
    headhunter('rare', 'headhunter', 'Yetenek avcısı (en az Nadir)', PEOPLE_KASE.headhunter),
    headhunter('epic', 'headhunter-epic', 'Yetenek avcısı (en az Epik)', PEOPLE_KASE.headhunterEpic),
    ...(['rare', 'epic', 'legendary'] as const).map((rarity): RecruitSource => {
      const price = PEOPLE_KASE.create[rarity]
      const reason = closed ?? (RARITIES[rarity].floor > pf.level ? `${RARITIES[rarity].floor}. kattan açılır.` : freeSlots <= 0 ? 'Ofiste boş masa yok.' : rarity === 'legendary' && createdLegendaries(pf) >= MAX_CREATED_LEGENDARY ? `En çok ${MAX_CREATED_LEGENDARY} oluşturulmuş Efsanevi.` : noKase(price))
      return { id: `create:${rarity}`, name: `Çalışan oluştur: ${RARITIES[rarity].label}`, currency: 'Kaşe', price, available: !reason, ...(reason && { reason }) }
    }),
    ...(hasStaff(pf, 'derya') ? [careerFairSource()] : []),
    (() => {
      const reason = pf.level < 3 ? '3. kattan açılır.' : pf.intern <= 0 ? 'Önce yılın stajyeri gelmeli.' : pf.secondIntern ? 'İkinci stajyer zaten burada.' : noKase(PEOPLE_KASE.secondIntern)
      return { id: 'second-intern', name: 'İkinci stajyer', currency: 'Kaşe', price: PEOPLE_KASE.secondIntern, available: !reason, ...(reason && { reason }) } as RecruitSource
    })(),
  ]
  const counters = pf.pity ?? NO_PITY
  const pity = PITY_TIERS.map((tier): PityView => {
    const left = PITY[tier] - counters[tier]
    const unlocked = rarityRank(tier) <= top
    return { tier, label: RARITIES[tier].label, count: counters[tier], every: PITY[tier], left, open: unlocked,
      text: unlocked ? `${RARITIES[tier].label} adaya en geç ${left} yenileme kaldı` : `${RARITIES[tier].label} adaylar ${RARITIES[tier].floor}. kattan gelir` }
  })
  return { floor: pf.level, slots: freeSlots, poolOdds: poolOdds(pf.level, pf.reputation), sources, pity, createdLegendaries: createdLegendaries(pf) }

  function careerFairSource(): RecruitSource {
    const reason = closed ?? (pf.fair ? 'Bu ay kariyer fuarına gidildi; sıradaki ay yine açılır.' : extraCandidates(pf).length + FAIR.candidates > MAX_EXTRA_CANDIDATES ? 'Aday listesi dolu; önce birini işe al.' : noKase(PEOPLE_KASE.fair))
    return { id: 'career-fair', name: 'Kariyer fuarı (Derya Hanım)', currency: 'Kaşe', price: PEOPLE_KASE.fair, available: !reason, ...(reason && { reason }), odds: poolOdds(pf.level, pf.reputation) }
  }

  function headhunter(min: 'rare' | 'epic', id: RecruitSource['id'], name: string, price: number): RecruitSource {
    const reason = closed ?? (min === 'epic' && pf.level < RARITIES.epic.floor ? `${RARITIES.epic.floor}. kattan açılır.` : extraCandidates(pf).length >= MAX_EXTRA_CANDIDATES ? 'Aday listesi dolu.' : noKase(price))
    return { id, name, currency: 'Kaşe', price, available: !reason, ...(reason && { reason }), odds: capped(HEADHUNTER_ODDS[min]) }
  }
}

