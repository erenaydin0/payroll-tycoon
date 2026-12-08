import { CEM, ELIF, hasStaff } from './portfolio/staff'
import { sbText, tl as money } from './format'
import { poachScore } from './portfolio/peopleRisk'
import { leaverOf } from './portfolio/leavers'
import { wagePercentOf } from './portfolio/card'
import { LEVEL_CAPACITY, SGK_EMPLOYER_PERCENT, grossSalary, interimSalary, minimumWage, salaryBand, severancePay } from './economy'
import { interimRaiseDue, interimRaisePercent, priceIndex, priced, yearOf } from './inflation'
import { INCENTIVE_FLOOR, INFORMAL } from './portfolio/incentives'
import { activePrepayment } from './portfolio/prepayment'
import { TRANSFER_CHANCE, TRANSFER_COOLDOWN, TRANSFER_MIN_TENURE } from './management'
import { pruneBoard } from './portfolio/board'
import { OPPORTUNITY_TITLE, opportunityCard, resolveOpportunity } from './opportunity'
import { benefitRetention } from './portfolio/spendingRules'
/**
 * Payroll Tycoon - random event cards. A card may be drawn at the start of each
 * week (week 1 is the month-start agenda; calendar month 4 always opens with the planned
 * document-delay card), shows two choices with their costs and risks, and must be
 * answered before any month-start decision or the week's work. Everything is
 * deterministic from the save's seed.
 */
import { CLIENT_CATALOG, catalogEntry, clientFee, clientSpecialty, weekCapacityBudget, employeeCapacity, employeeErrorRate, feeFor, mulberry32, newClient, protectedCrisisLoss, portfolioMonth, type Portfolio, coolingOff } from './portfolio'
import { RIVAL_ATTACK_INTERVAL, RIVAL_ATTACK_THRESHOLD, RIVAL_IDS, RIVAL_PROFILES, RIVAL_VALUE_CAPACITY, marketPressure, restoreRivalFirms, rivalFirms } from './rivals'
import { isContractAnniversary } from './portfolio/renewal'
import { PIECE_IDS, minReputationFor, pieceState } from './shop'
import { titleOf, INTERN_MIN_LEVEL, INTERN_MONTHS, internPay, PROMOTION_MORALE, clampMorale, eligibleForPromotion, internMonthIndex, isVisitMonth, mentorships, moraleShift } from './crew'
import { describeStory, resolveStory, rollStory, rollGrowthStory } from './stories'
import { EVENT_CHANCE_PERCENT, MONTH_START_CHANCE_PERCENT, MAX_EVENTS_PER_MONTH, revenueShare, RISK_BOOST_MAX, WEEK_MOD_MAX, WEEK_MOD_MIN, type EventChoice, type PendingEvent } from './events'

const round1000 = (value: number): number => Math.round(value / 1_000) * 1_000

export const OUTAGE_REPAIR_COST = 300_000
export const LEGAL_COST = 120_000
export const LEGAL_SUCCESS_PERCENT = 55
export const COLLECTION_LOSS_PERCENT = 50
export const COMPROMISE_LOSS_PERCENT = 25
const RUSH_CAPACITY_PERCENT = 12
export const RUSH_RISK = 5
export const RUSH_COST = 150_000
const URGENT_CAPACITY_PERCENT = 10
export const URGENT_RISK = 8
export const SICK_RISK = 6
const OUTAGE_WAIT_PERCENT = 8
export const OUTAGE_WAIT_RISK = 3
export const RIVAL_LOSS_PERCENT = 35
export const RIVAL_LOSS_PERCENT_AFTER_LATE = 60
export const RAISE_LOSS_PERCENT = 40
export const URGENT_ACCEPT_SATISFACTION = 3
export const URGENT_REFUSE_SATISFACTION = -8
export const RIVAL_DISCOUNT_SATISFACTION = 5
export const RIVAL_REFUSE_SATISFACTION = -8
export const LEGAL_SATISFACTION = -10
export const VISIT_HOSTING_COST = 180_000
export const VISIT_HOSTING_BONUS = 15
/** Hosting always adds this on top of the impression, so paying is worth it even when the office already looks great. */
export const VISIT_HOSTING_LOYALTY = 5
export const VISIT_HOSTING_REPUTATION = 1
export const BIRTHDAY_COST = 200_000
const BIRTHDAY_CAPACITY = 10
export const IDEA_COST = 300_000
const IDEA_CAPACITY_MIN = 15
const IDEA_CAPACITY_PERCENT = 5
export const WEDDING_RISK = 5
export const INTERIM_MORALE = 4
export const INTERIM_WAIT_MORALE = 6

// Larger offices host larger clients and pay for more involved technical work.
/** The price level of the month the portfolio is in: fixed event amounts follow it. */
const indexOf = (pf: Portfolio) => priceIndex(pf.seed, portfolioMonth(pf))
export const wageOf = (pf: Portfolio) => minimumWage(indexOf(pf))
const eventCost = (pf: Portfolio, minimum: number, basisPoints: number) => Math.max(priced(minimum, indexOf(pf)), revenueShare(pf.level, basisPoints, indexOf(pf)))
const outageRepairCost = (pf: Portfolio) => eventCost(pf, OUTAGE_REPAIR_COST, 5)
export const rushCost = (pf: Portfolio) => eventCost(pf, RUSH_COST, 10)
const weeklyShare = (pf: Portfolio, percent: number) =>
  Math.round(weekCapacityBudget({ ...pf, weekMod: 0 }) * percent / 100)
export const legalCost = (pf: Portfolio, amount: number) => Math.max(priced(LEGAL_COST, indexOf(pf)), Math.round(amount * 0.04))
const visitHostingCost = (pf: Portfolio, client: Portfolio['clients'][number]) =>
  Math.max(priced(VISIT_HOSTING_COST, indexOf(pf)), Math.round(clientFee(client) * 0.01))

export function rivalLossPercent(pf: Portfolio, clientId: string | null): number {
  const client = pf.clients.find((c) => c.id === clientId)
  return client && client.lateStreak > 0 ? RIVAL_LOSS_PERCENT_AFTER_LATE : RIVAL_LOSS_PERCENT
}

/**
 * How the office looks to a visitor: the office level, decor, equipment, reputation and the team's mood.
 * (Names over heads do not count, they are only a label.)
 */
export function officeImpression(pf: Portfolio): number {
  const month = portfolioMonth(pf)
  const gearItems = [pf.founderGear, ...pf.employees.map((e) => e.gear)].reduce((n, gear) => n + PIECE_IDS.filter((id) => pieceState(gear, id, month) === 'active').length, 0)
  const mood = pf.employees.length ? Math.round(pf.employees.reduce((n, e) => n + e.morale, 0) / pf.employees.length / 5) : 8
  return pf.level * 10 + pf.decor.length * 6 + gearItems * 2 + Math.floor(pf.reputation / 4) + mood
}

export type ImpressionBand = 'great' | 'fine' | 'weak'
export function impressionBand(score: number): ImpressionBand {
  return score >= 55 ? 'great' : score >= 32 ? 'fine' : 'weak'
}
export const impressionText = { great: 'çok iyi', fine: 'iyi', weak: 'zayıf' } as const
export const VISIT_LOYALTY = { great: 15, fine: 6, weak: -6 } as const
export const hostedLoyalty = (score: number) => VISIT_LOYALTY[impressionBand(score + VISIT_HOSTING_BONUS)] + VISIT_HOSTING_LOYALTY

/** When the student wants to intern, in the words of the month the card comes in (cards run January to October). */
export function internSeason(month: number): string {
  const m = (((month - 1) % 12) + 12) % 12 // 0 = January
  return m >= 5 && m <= 7 ? 'Yaz boyunca' : m <= 4 ? 'Bu dönem okulla birlikte yarı zamanlı olarak' : 'Güz döneminde, derslerin yanında'
}

/**
 * The "uninsured trial period" temptation (E3, 4.12, fourth condition of the premium discount): once a year from the
 * second floor, about the latest hire, while no uninsured worker is on the books and no ban runs.
 */
function informalCard(pf: Portfolio, month: number, week: number): PendingEvent | null {
  const hire = pf.employees[pf.employees.length - 1]
  if (week !== 3 || pf.level < INCENTIVE_FLOOR.discount || !hire || pf.informal !== undefined || pf.incentiveBan !== undefined) return null
  if ((month - 1) % 12 !== (pf.seed * 5 + yearOf(month) * 3 + 4) % 12) return null
  return { id: 'informal', clientId: null, employeeId: hire.id, amount: Math.round(hire.salary * SGK_EMPLOYER_PERCENT / 100) * INFORMAL.months }
}

/** Maybe draw a card for `week` (1..4; week 1 is the month-start agenda). Returns null when none is due. */
export function rollEvent(pf: Portfolio, month: number, week: number): PendingEvent | null {
  if (pf.event !== null) return null
  if (pf.history.length < 1 || pf.eventsThisMonth >= MAX_EVENTS_PER_MONTH) return null
  if (month === 4 && week === 1) return { id: 'outage', clientId: null, employeeId: null, amount: outageRepairCost(pf) }
  if (week < 1 || week > 4) return null
  // High-inflation years: the team asks for an interim raise at the start of July.
  if (week === 1 && pf.employees.length > 0 && pf.interim === undefined && interimRaiseDue(pf.seed, month)) {
    return { id: 'interim', clientId: null, employeeId: null, amount: interimRaisePercent(pf.seed, month) }
  }
  const opportunity = opportunityCard(pf, month, week)
  if (opportunity) return opportunity
  const canTarget = (client: Portfolio['clients'][number]) => !client.settled && client.renewedAt !== month && (week !== 1 || !isContractAnniversary(client, month))
  if (pf.level >= 4 && week === 1 && month - (pf.rivalOfferMonth ?? 0) >= RIVAL_ATTACK_INTERVAL) {
    const firms = rivalFirms(pf.late)
    const rivalId = RIVAL_IDS.filter((id) => firms[id].pressure > RIVAL_ATTACK_THRESHOLD)
      .sort((a, b) => firms[a].lastOffer - firms[b].lastOffer || firms[b].pressure - firms[a].pressure)[0]
    if (rivalId) {
      const rival = RIVAL_PROFILES[rivalId]
      const match = (id: string) => Number(clientSpecialty(id) === rival.specialty)
      const target = pf.clients.filter(canTarget)
        .sort((a, b) => match(b.id) - match(a.id) || a.loyalty - b.loyalty || clientFee(b) - clientFee(a))[0]
      if (target) return { id: 'rival-attack', rivalId, clientId: target.id, employeeId: null, amount: Math.round(clientFee(target) * rival.discount / 100) }
    }
  }
  const growth = week === 1 ? rollGrowthStory(pf, month) : null
  if (growth) return growth
  const rand = mulberry32((pf.seed * 997 + month * 131 + week * 17) >>> 0)
  // Scheduled cards: the yearly internship request (never later than October) and an occasional big-client visit.
  if (week === 2 && pf.level >= INTERN_MIN_LEVEL && pf.intern === 0 && (month - 1) % 12 === internMonthIndex(pf.seed, month)) {
    return { id: 'intern', clientId: null, employeeId: null, amount: internPay(wageOf(pf)) }
  }
  const informal = informalCard(pf, month, week)
  if (informal) return informal
  if (week === 3 && pf.level >= 2 && pf.clients.length > 0 && isVisitMonth(pf.seed, month)) {
    const client = pf.clients[Math.floor(rand() * pf.clients.length)]
    return { id: 'visit', clientId: client.id, employeeId: null, amount: visitHostingCost(pf, client) }
  }
  if (week === 4 && month - (pf.lastTransferMonth ?? 0) >= TRANSFER_COOLDOWN) {
    const transfer = mulberry32((pf.seed * 113 + month * 12007) >>> 0)
    if (transfer() * 100 < TRANSFER_CHANCE) {
      const eligible = pf.employees.filter((employee) => employee.tenure >= TRANSFER_MIN_TENURE && employee.level >= 2 &&
        Math.round(employee.salary * 1.2) <= grossSalary(employee.level, wagePercentOf(employee), wageOf(pf)) * 2)
      // The rival courts the best cards: each eligible person weighs their poach score (grade, rarity, traits); a loyal
      // (created) person is never courted.
      const weights = eligible.map(poachScore)
      const total = weights.reduce((sum, w) => sum + w, 0)
      let pick = transfer() * total
      const person = total > 0 ? eligible.find((_, i) => (pick -= weights[i]) < 0) : undefined
      if (person) {
        const rivalId = transfer() < 0.5 ? 'kartal' as const : undefined
        return { id: 'headhunt', clientId: null, employeeId: person.id, amount: Math.round(person.salary * 1.2), ...(rivalId && { rivalId }) }
      }
    }
  }
  if (rand() * 100 >= (week === 1 ? MONTH_START_CHANCE_PERCENT : EVENT_CHANCE_PERCENT)) return null
  // A due client story chapter takes the place of this random card (never in addition to it).
  const story = rollStory(pf, month, week)
  if (story) return story

  const open = pf.clients.filter((c) => !c.settled && c.remaining > 0)
  const unavailable = coolingOff(pf, month)
  for (const client of pf.clients) unavailable.add(client.id)
  const referrals = CLIENT_CATALOG.filter((e) => !unavailable.has(e.id) && e.deadline > week && (e.minLevel ?? 1) <= pf.level && minReputationFor(e.payrolls) <= pf.reputation)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]

  const options: (() => PendingEvent)[] = []
  if (open.length > 0) {
    options.push(() => {
      const c = pick(open)
      return { id: 'urgent', clientId: c.id, employeeId: null, amount: round1000(clientFee(c) * 0.2) }
    })
    const rivalTargets = open.filter(canTarget)
    if (rivalTargets.length > 0 && marketPressure(pf.late) <= RIVAL_ATTACK_THRESHOLD) options.push(() => {
      const c = pick(rivalTargets)
      const rivals = RIVAL_IDS.filter((id) => RIVAL_PROFILES[id].specialty === clientSpecialty(c.id))
      const rivalId = pick(rivals.length ? rivals : RIVAL_IDS)
      return { id: 'rival', rivalId, clientId: c.id, employeeId: null, amount: round1000(clientFee(c) * 0.1) }
    })
  }
  if (pf.employees.length > 0) {
    options.push(() => {
      const e = pick(pf.employees)
      return { id: 'sick', clientId: null, employeeId: e.id, amount: Math.round(employeeCapacity(pf, e) / 4) }
    })
    options.push(() => {
      const e = pick(pf.employees)
      return { id: 'wedding', clientId: null, employeeId: e.id, amount: Math.round(employeeCapacity(pf, e) / 4) }
    })
    options.push(() => ({ id: 'birthday', clientId: null, employeeId: pick(pf.employees).id, amount: eventCost(pf, BIRTHDAY_COST, 5) }))
    options.push(() => ({ id: 'idea', clientId: null, employeeId: pick(pf.employees).id, amount: eventCost(pf, IDEA_COST, 10) }))
    const mentees = mentorships(pf.employees)
    const ready = pf.employees.filter((e) => eligibleForPromotion(e, employeeErrorRate(e, false, mentees.has(e.id))))
    if (ready.length > 0) {
      options.push(() => {
        const e = pick(ready)
        return { id: 'promotion', clientId: null, employeeId: e.id, amount: grossSalary(e.level + 1, wagePercentOf(e), wageOf(pf)) }
      })
    }
    const raisable = pf.employees.filter((e) => e.salary <= grossSalary(e.level, wagePercentOf(e), wageOf(pf)) * 1.3)
    if (raisable.length > 0) {
      options.push(() => {
        const e = pick(raisable)
        return { id: 'raise', clientId: null, employeeId: e.id, amount: Math.round((e.salary * 1.1) / 5_000) * 5_000 }
      })
    }
  }
  options.push(() => ({ id: 'outage', clientId: null, employeeId: null, amount: outageRepairCost(pf) }))
  options.push(() => ({ id: 'rush', clientId: null, employeeId: null, amount: Math.max(20, weeklyShare({ ...pf, week }, RUSH_CAPACITY_PERCENT)) }))
  const paidClients = pf.clients.filter((c) => c.settled && c.paid > 0 && !activePrepayment(pf, c.id))
  if (paidClients.length > 0) {
    options.push(() => {
      const c = pick(paidClients)
      return { id: 'collection', clientId: c.id, employeeId: null, amount: c.paid }
    })
  }
  // Tekir Abi's tea round is only flavour (no economy effect), so it is drawn half as often.
  if (pf.level >= 2 && pf.tekir && rand() < 0.5) options.push(() => ({ id: 'tea', clientId: null, employeeId: null, amount: 0 }))
  if (referrals.length > 0) {
    options.push(() => {
      const e = pick(referrals)
      return { id: 'referral', clientId: e.id, employeeId: null, amount: round1000(feeFor(e, e.payrolls, 0, indexOf(pf)) * 0.5) }
    })
  }
  return pick(options)()
}

/**
 * The one-line title of a pending card, exactly describeEvent's title (eventView.ts), for the feed and the waiting chip.
 * The full card text (body and choices) lives in eventView.ts and loads with the card modal, not at startup.
 */
export function eventTitle(ev: PendingEvent, pf: Portfolio, month?: number): string {
  const person = pf.employees.find((e) => e.id === ev.employeeId)
  switch (ev.id) {
    case 'story': return describeStory(ev, pf)?.title ?? 'Müşteri hikâyesi'
    case 'headhunt': return 'Çalışanına transfer teklifi'
    case 'urgent': return 'Acil bordro'
    case 'sick': return 'Çalışan hastalandı'
    case 'outage': return month === 4 ? 'Bordro belgeleri gecikti' : 'Bilgisayar arızası'
    case 'rival-attack': return `${RIVAL_PROFILES[ev.rivalId ?? 'kartal'].name} müşterine teklif verdi`
    case 'rival': return 'Rakip teklifi'
    case 'referral': {
      const client = ev.clientId ? catalogEntry(ev.clientId) : undefined
      return client && coolingOff(pf, month ?? (pf.history.at(-1)?.month ?? 0) + 1).has(client.id) ? 'Tavsiye kapandı' : 'Tavsiye ile yeni müşteri'
    }
    case 'collection': return 'Tahsilat sorunu'
    case 'rush': return 'Bayram öncesi yoğunluk'
    case 'interim': return 'Ara zam talebi'
    case 'informal': return 'Sigortasız deneme süresi'
    case 'tea': return 'Tekir Abi çay dağıtıyor'
    case 'wedding': return 'Düğün izni'
    case 'birthday': return 'Doğum günü'
    case 'idea': return 'Çalışandan fikir'
    case 'visit': return 'Müşteri ziyareti'
    case 'promotion': {
      const errorRate = person ? employeeErrorRate(person, false, mentorships(pf.employees).has(person.id)) : 0
      return !person || !eligibleForPromotion(person, errorRate) ? 'Terfi değerlendirmesi' : 'Terfi zamanı'
    }
    case 'intern': return 'Stajyer başvurusu'
    case 'raise': return 'Zam talebi'
    case 'opportunity': return OPPORTUNITY_TITLE
  }
}

/** Chance (percent) that someone refused a raise walks away: benefits like private health insurance keep people. */
export const raiseLossPercent = (pf: Pick<Portfolio, 'benefits'>): number => Math.max(0, RAISE_LOSS_PERCENT - benefitRetention(pf.benefits))

export interface EventOutcome {
  portfolio: Portfolio
  money: number // signed, tracked in portfolio.eventNet and booked to cash at month end
  cost?: number // paid from the cash at once (the opportunity card's price), booked as a one-off
  message: string
  kind: 'info' | 'success' | 'warning'
}

export function resolveEvent(pf: Portfolio, choice: EventChoice, month: number): EventOutcome | null {
  const ev = pf.event
  if (!ev || (choice !== 'a' && choice !== 'b' && !(choice === 'c' && ev.id === 'rival-attack'))) return null
  const base: Portfolio = { ...pf, event: null, eventsThisMonth: pf.eventsThisMonth + 1 }
  const rand = mulberry32((pf.seed * 313 + month * 53 + pf.week * 7 + 1) >>> 0)
  const roll = (percent: number) => rand() * 100 < percent
  const finish = (changes: Partial<Portfolio>, moneyDelta: number, message: string, kind: EventOutcome['kind']): EventOutcome => {
    const next = { ...base, ...changes }
    next.eventNet = pf.eventNet + moneyDelta
    // A card may take a client or a person away (story exits, resignations): drop their work-board assignments too.
    return { portfolio: pruneBoard(next), money: moneyDelta, message, kind }
  }
  const boost = (extra: number) => Math.min(RISK_BOOST_MAX, pf.riskBoost + extra)
  const mod = (loss: number) => Math.max(WEEK_MOD_MIN, pf.weekMod - loss)
  const crisis = (percent: number) => {
    const weekMod = mod(protectedCrisisLoss(pf, weeklyShare(pf, percent)))
    return { weekMod, crisisLoss: Math.min(pf.weekMod - weekMod, Math.max(0, -weekMod)) }
  }
  const client = ev.clientId ? catalogEntry(ev.clientId) : undefined
  const person = pf.employees.find((e) => e.id === ev.employeeId)
  /** The client's satisfaction moves by `delta` (0..100). */
  const moodClient = (id: string | null, delta: number) => pf.clients.map((c) => (c.id === id ? { ...c, loyalty: Math.max(0, Math.min(100, c.loyalty + delta)) } : c))
  /** Everyone as they were, except this person's morale shifts by `delta` (calm people take bad news lightly). */
  const moodOf = (id: string | undefined, delta: number) => pf.employees.map((e) => (e.id === id ? { ...e, morale: clampMorale(e.morale + moraleShift(e.trait, delta)) } : e))

  switch (ev.id) {
    case 'opportunity': {
      const outcome = resolveOpportunity(pf, ev, choice === 'a' ? 'a' : 'b', month)
      return { ...finish(outcome.changes, 0, outcome.message, outcome.kind), ...(outcome.cost > 0 && { cost: outcome.cost }) }
    }
    case 'story': {
      const outcome = resolveStory(pf, ev, choice === 'a' ? 'a' : 'b', month)
      return outcome ? finish(outcome.changes, outcome.money, outcome.message, outcome.kind) : finish({}, 0, 'Hikâye kaldığı yerden devam edemedi.', 'info')
    }
    case 'headhunt':
      if (!person) return finish({}, 0, 'Transfer teklifi kapanmış.', 'info')
      return choice === 'a'
        ? finish({ lastTransferMonth: month, employees: pf.employees.map((employee) => employee.id === person.id
          ? { ...employee, salary: ev.amount, morale: clampMorale(employee.morale + 5) } : employee) }, 0, `${person.name} zamla ekipte kaldı.`, 'success')
        : finish({ lastTransferMonth: month, employees: pf.employees.filter((employee) => employee.id !== person.id),
          leavers: [...(pf.leavers ?? []), leaverOf(person, 'poached', severancePay(person.salary, person.tenure), month, `${person.name} rakibin teklifini kabul etti; referansla uğurlandı.`)] },
          -severancePay(person.salary, person.tenure), `${person.name} referansla ayrıldı. Tazminat ay sonunda ödenecek.`, 'warning')
    case 'urgent':
      return choice === 'a'
        ? finish({ ...crisis(URGENT_CAPACITY_PERCENT), riskBoost: boost(URGENT_RISK), clients: moodClient(ev.clientId, URGENT_ACCEPT_SATISFACTION) }, ev.amount, `${client?.name} acil işi teslim aldı: +${money(ev.amount)}. Bu hafta kapasite azaldı, hata riski arttı; müşteri memnun.`, 'success')
        : finish({ clients: moodClient(ev.clientId, URGENT_REFUSE_SATISFACTION) }, 0, `Acil işi geri çevirdin; ${client?.name} biraz bozuldu.`, 'warning')
    case 'sick':
      if (!person) return finish({}, 0, 'Çalışan artık ekipte değil.', 'info')
      return choice === 'a'
        ? finish({ weekMod: mod(ev.amount) }, 0, `${person?.name} izne çıktı. Bu hafta kapasite −${sbText(ev.amount)}.`, 'info')
        : finish({ riskBoost: boost(SICK_RISK) }, 0, `${person?.name} hasta hasta çalışıyor. Hata riski arttı.`, 'warning')
    case 'outage': {
      // Cem (staff.ts) halves the outage: the service bill or the capacity lost while waiting.
      const share = hasStaff(pf, 'cem') ? CEM.outagePercent / 100 : 1
      const bill = Math.round(ev.amount * share)
      return choice === 'a'
        ? finish({}, -bill, month === 4 ? `Gelecek dosyanın belge aktarımı hızlandı (−${money(bill)}).` : `Teknik servis bilgisayarı onardı (−${money(bill)}).`, 'info')
        : finish({ ...crisis(Math.round(OUTAGE_WAIT_PERCENT * share)), riskBoost: boost(OUTAGE_WAIT_RISK) }, 0, month === 4 ? 'Belge aktarımı bekletildi; bu hafta kapasite düştü ve hata riski arttı.' : 'Arıza beklemede; ekip yavaşladı ve hata riski arttı.', 'warning')
    }
    case 'rival-attack': {
      const target = pf.clients.find((c) => c.id === ev.clientId && !c.settled)
      const rivalOfferMonth = month
      const rivalId = ev.rivalId ?? 'kartal'
      const firms = restoreRivalFirms(pf.late, pf.seed, month, pf.rivalOfferMonth)
      const late = {
        last: pf.late.last,
        firms: { ...firms, [rivalId]: { ...firms[rivalId], lastOffer: month, clients: firms[rivalId].clients + Number(choice === 'c' && !!target) } },
      }
      if (!target) return finish({ rivalOfferMonth, late }, 0, 'Rakip teklifi sona erdi.', 'info')
      if (choice === 'a') return finish({ rivalOfferMonth, late, clients: moodClient(target.id, 5) }, -ev.amount, `${client?.name} bu ayki indirimle kaldı.`, 'success')
      if (choice === 'b') return finish({ rivalOfferMonth, late, weekMod: mod(RIVAL_VALUE_CAPACITY), clients: moodClient(target.id, 8), reputation: Math.min(100, pf.reputation + 1) }, 0, `${client?.name} ek bordro kontrolünü kabul etti ve kaldı.`, 'success')
      return finish({
        rivalOfferMonth,
        late,
        rivalDepartures: [...(pf.rivalDepartures ?? []), target.id],
        clients: pf.clients.filter((c) => c.id !== target.id),
      }, 0, `${client?.name}, ${RIVAL_PROFILES[rivalId].name} ile anlaştı.`, 'warning')
    }
    case 'rival': {
      if (choice === 'a') return finish({ clients: moodClient(ev.clientId, RIVAL_DISCOUNT_SATISFACTION) }, -ev.amount, `${client?.name} için indirim verdin (−${money(ev.amount)}); memnuniyeti arttı.`, 'info')
      const target = pf.clients.find((c) => c.id === ev.clientId && !c.settled)
      if (target && roll(rivalLossPercent(pf, target.id))) {
        const rivalId = ev.rivalId ?? 'kartal'
        const firms = restoreRivalFirms(pf.late, pf.seed, month, pf.rivalOfferMonth)
        return finish({
          late: { last: pf.late.last, firms: { ...firms, [rivalId]: { ...firms[rivalId], clients: firms[rivalId].clients + 1 } } },
          rivalDepartures: [...(pf.rivalDepartures ?? []), target.id],
          clients: pf.clients.filter((c) => c.id !== target.id),
        }, 0, `${client?.name}, ${RIVAL_PROFILES[rivalId].name} ile anlaştı.`, 'warning')
      }
      return finish({ clients: moodClient(ev.clientId, RIVAL_REFUSE_SATISFACTION) }, 0, `${client?.name} indirim istemekten vazgeçti ve kaldı, ama biraz kırıldı.`, 'success')
    }
    case 'referral': {
      if (choice === 'b' || !client) return finish({}, 0, 'Tavsiye teklifini geçtin.', 'info')
      if (coolingOff(pf, month).has(client.id)) return finish({}, 0, `${client.name} yakın zamanda ayrıldı; tavsiye geçersiz kaldı.`, 'info')
      if (pf.clients.some((c) => c.id === client.id)) return finish({}, 0, `${client.name} zaten müşterin; tavsiye geçersiz kaldı.`, 'info')
      return finish({ clients: [...pf.clients, newClient(client, month, pf.founderArchetype === 'sales')], offerIds: pf.offerIds.filter((id) => id !== client.id) }, ev.amount, `${client.name} portföye eklendi (+${money(ev.amount)} imza primi). ${client.deadline}. hafta teslim.`, 'success')
    }
    case 'collection': {
      const cost = legalCost(pf, ev.amount)
      if (!client) return finish({}, 0, 'Tahsilat sorunu kendiliğinden çözüldü.', 'info')
      if (choice === 'b') {
        const loss = Math.round((ev.amount * COMPROMISE_LOSS_PERCENT) / 100 / 1_000) * 1_000
        return finish({}, -loss, `${client.name} ile anlaşıldı (−${money(loss)}).`, 'warning')
      }
      if (roll(LEGAL_SUCCESS_PERCENT)) return finish({ clients: moodClient(ev.clientId, LEGAL_SATISFACTION) }, -cost, `Hukuki takip işe yaradı: ${client.name} ödemeyi tamamladı (−${money(cost)} masraf).`, 'success')
      const loss = Math.round((ev.amount * COLLECTION_LOSS_PERCENT) / 100 / 1_000) * 1_000
      return finish({ clients: moodClient(ev.clientId, LEGAL_SATISFACTION) }, -(cost + loss), `Takip sonuç vermedi: −${money(cost + loss)}.`, 'warning')
    }
    case 'rush':
      return choice === 'a'
        ? finish({ weekMod: Math.min(WEEK_MOD_MAX, pf.weekMod + ev.amount), riskBoost: boost(RUSH_RISK) }, -rushCost(pf), `Fazla mesai yapıldı (−${money(rushCost(pf))}). Bu hafta kapasite arttı, hata riski yükseldi.`, 'info')
        : finish({}, 0, 'Normal mesaiye devam ettiniz.', 'info')
    case 'interim':
      return choice === 'a'
        ? finish({ interim: ev.amount, employees: pf.employees.map((e) => ({ ...e, salary: interimSalary(e.salary, salaryBand(e.level, wagePercentOf(e), wageOf(pf)), ev.amount), morale: clampMorale(e.morale + moraleShift(e.trait, INTERIM_MORALE)) })) }, 0, `Maaşlara %${ev.amount} ara zam yapıldı. Ekip rahatladı.`, 'success')
        : finish({ employees: pf.employees.map((e) => ({ ...e, morale: clampMorale(e.morale + moraleShift(e.trait, -INTERIM_WAIT_MORALE)) })) }, 0, "Ara zam Ocak'a kaldı. Ekipte homurdanma var.", 'warning')
    case 'informal':
      return choice === 'a'
        ? finish({ informal: month + INFORMAL.months - 1 }, ev.amount, `${person?.name ?? 'Çalışan'} sigortasız başladı: ${INFORMAL.months} ay prim ödenmeyecek (+${money(ev.amount)}). SGK denetimi gelebilir.`, 'warning')
        : finish({}, 0, `${person?.name ?? 'Çalışan'} ilk günden sigortalı başladı.`, 'info')
    case 'tea':
      return choice === 'a'
        ? finish({ employees: pf.employees.map((e) => ({ ...e, morale: clampMorale(e.morale + 2) })) }, 0, 'Tekir Abi çay dağıttı. Ekip morali +2.', 'success')
        : finish({}, 0, 'Tekir Abi çayı demliğe bıraktı.', 'info')
    case 'wedding':
      if (!person) return finish({}, 0, 'Çalışan artık ekipte değil.', 'info')
      return choice === 'a'
        ? finish({ weekMod: mod(ev.amount), employees: moodOf(person?.id, 10) }, 0, `${person?.name} düğün iznine çıktı. Bu hafta kapasite −${sbText(ev.amount)}; ekip bu karara sevindi.`, 'info')
        : finish({ riskBoost: boost(WEDDING_RISK), employees: moodOf(person?.id, -8) }, 0, `${person?.name} küs çalışıyor. Hata riski arttı.`, 'warning')
    case 'birthday':
      if (!person) return finish({}, 0, 'Çalışan artık ekipte değil.', 'info')
      return choice === 'a'
        ? finish({ weekMod: Math.min(WEEK_MOD_MAX, pf.weekMod + BIRTHDAY_CAPACITY), employees: moodOf(person?.id, 8) }, -ev.amount, `${person?.name} pastayı görünce çok sevindi (−${money(ev.amount)}). Bu hafta ekip daha hızlı.`, 'success')
        : finish({}, 0, `${person?.name} yaş gününü sessizce geçirdi.`, 'info')
    case 'idea': {
      if (!person) return finish({}, 0, 'Çalışan artık ekipte değil.', 'info')
      if (choice === 'b') return finish({}, 0, 'Fikir rafa kalktı.', 'info')
      const gain = Math.max(IDEA_CAPACITY_MIN, weeklyShare(pf, IDEA_CAPACITY_PERCENT))
      const weekMod = Math.min(WEEK_MOD_MAX, pf.weekMod + gain)
      return finish({ weekMod, employees: moodOf(person.id, 6) }, -ev.amount, `${person.name}'in fikri işe yaradı (−${money(ev.amount)}). Bu hafta kapasite +${sbText(weekMod - pf.weekMod)}.`, 'success')
    }
    case 'visit': {
      const hosted = choice === 'a'
      const band = impressionBand(officeImpression(pf) + (hosted ? VISIT_HOSTING_BONUS : 0))
      const delta = VISIT_LOYALTY[band] + (hosted ? VISIT_HOSTING_LOYALTY : 0)
      const rep = (band === 'great' ? 3 : 0) + (hosted ? VISIT_HOSTING_REPUTATION : 0) + (hasStaff(pf, 'elif') ? ELIF.visitReputation : 0)
      return finish(
        { clients: moodClient(ev.clientId, delta), reputation: Math.min(100, pf.reputation + rep) },
        hosted ? -ev.amount : 0,
        `${client?.name} ofisi ${impressionText[band]} buldu (memnuniyet ${delta > 0 ? '+' : ''}${delta}${rep > 0 ? `, itibar +${rep}` : ''}).`,
        band === 'weak' ? 'warning' : 'success',
      )
    }
    case 'promotion': {
      if (!person) return finish({}, 0, 'Çalışan artık ekipte değil.', 'info')
      if (!eligibleForPromotion(person, employeeErrorRate(person, false, mentorships(pf.employees).has(person.id)))) return finish({}, 0, 'Terfi koşulları henüz tamamlanmadı.', 'info')
      if (choice === 'a') {
        const salary = grossSalary(person.level + 1, wagePercentOf(person), wageOf(pf))
        return finish({ employees: pf.employees.map((e) => (e.id === person.id ? { ...e, level: e.level + 1, promotedAtTenure: e.tenure, salary, capacity: e.capacity + LEVEL_CAPACITY[e.level] - LEVEL_CAPACITY[e.level - 1], morale: clampMorale(e.morale + moraleShift(e.trait, PROMOTION_MORALE)) } : e)) }, 0, `${person.name} terfi etti: ${titleOf(person.level + 1)}, maaş ${money(salary)}.`, 'success')
      }
      return finish({ employees: moodOf(person.id, -PROMOTION_MORALE) }, 0, `${person.name} terfisini beklemeye devam ediyor, biraz küs.`, 'warning')
    }
    case 'intern':
      return choice === 'a'
        ? finish({ intern: INTERN_MONTHS }, 0, `Stajyer işe başladı: ${INTERN_MONTHS} ay çalışacak, aylık ${money(internPay(wageOf(pf)))}.`, 'success')
        : finish({}, 0, 'Stajyere bu yıl yer olmadığını yazdın.', 'info')
    case 'raise':
      if (!person) return finish({}, 0, 'Çalışan artık ekipte değil.', 'info')
      if (choice === 'a') {
        return finish({ employees: pf.employees.map((e) => (e.id === person.id ? { ...e, salary: ev.amount, morale: clampMorale(e.morale + moraleShift(e.trait, 10)) } : e)) }, 0, `${person.name} zamla kaldı (${money(ev.amount)}/ay).`, 'success')
      }
      if (roll(raiseLossPercent(pf))) {
        return finish({ employees: pf.employees.filter((e) => e.id !== person.id) }, 0, `${person.name} başka bir işe geçti.`, 'warning')
      }
      return finish({ employees: moodOf(person.id, -10) }, 0, `${person.name} zam almadan kaldı, biraz küs.`, 'success')
  }
}


