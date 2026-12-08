/**
 * The hiring screen's selector (E2). Kept apart from recruiting.ts: only the hiring sheet reads it, and a module the
 * startup path shares would otherwise carry every export the sheet uses into the main chunk.
 */
import { RARITIES, RARITY_IDS, cardOf, poolOdds, rarityRank, topRarity, type Rarity } from './card'
import type { OfficeLevel, Portfolio } from './model'
import { FAIR, HEADHUNTER_ODDS, MAX_CREATED_LEGENDARY, MAX_EXTRA_CANDIDATES, NO_PITY, PEOPLE_KASE, PITY, PITY_TIERS, READVERTISE, RECRUIT_FLOOR, createdLegendaries, extraCandidates, readvertisePrice, type PityTier } from './recruiting'
import { hasStaff } from './staff'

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

