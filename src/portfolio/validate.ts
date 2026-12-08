import { NERMIN, hasStaff, isValidStaff, type StaffId } from './staff'
import { ADVISOR, CAT_PETS_MAX } from './castRules'
import { depositInterest } from '../bank'
import { PROGRAM_LEVEL, SGK_EMPLOYER_PERCENT, corporateTax, employerCost, grossSalary, minimumWage, roundSb, salaryBand } from '../economy'
import { interimRaiseDue, interimRaisePercent, priceIndex, yearIndices } from '../inflation'
import { prepayInstallment, PREPAY_MONTHS, validPrepaymentFee } from './prepayment'
import { FOUNDER_ARCHETYPE_IDS, INSURANCE_COVERAGE, insurancePremium, regulatoryFine, validCourses } from '../management'
/** Strict structural validation of a saved portfolio. */
import { isValidMilestoneList } from '../goals/milestones'
import { isValidBranch } from '../branch'
import { MONTH_MOD_MIN } from '../calendar'
import { isValidRestructuring } from './restructuring'
import { isValidCredit, isValidCreditLines, isValidFlow } from './creditRules'
import { MAX_LEVEL, MAX_OVERTIME, MAX_TEA, PROMOTION_MONTHS, START_LEVEL, isTraitId } from '../crew'
import { isValidDevOffice, programDone } from '../dev'
import { type GoalId, GOALS_PER_MONTH, goalReward, goalRewardsAt, MAX_EVENTS_PER_MONTH, RISK_BOOST_MAX, WEEK_MOD_MAX, WEEK_MOD_MIN, isGoalResult, isPendingEvent, isPortfolioGoal, isValidStories, type GoalResult, type PendingEvent } from '../events'
import { hasExactKeys, hasKeys, isInt, isPlainObject } from '../guards'
import { isValidLate } from '../lateGame'
import { bodyOfName, isLook } from '../look'
import { INCENTIVE_FLOOR, INCENTIVE_LINE_IDS, INFORMAL, incentiveNet, type IncentiveLines } from './incentives'
import { MAX_HIRE_AGE, ageAt, validBirth } from './people'
import { isValidLeavers } from './leavers'
import { MAX_CREATED_LEGENDARY, MAX_EXTRA_CANDIDATES, MAX_POOL_DRAWS, PITY, READVERTISE, RECRUIT_FLOOR, createdLegendaries, extraCandidates, validCreated } from './recruiting'
import { isValidCard, wagePercentOf, type PersonCard } from './card'
import type { TraitId } from '../crew'
import { errorPenalty } from './capacity'
import { catalogEntry, clientPayrollMax, feeFor, payrollRange, workloadFor, type CatalogClient } from './catalog'
import { isValidSales } from './salesValidate'
import { MAX_OPEN_LEADS } from './sales'
import { ARCHETYPES, CANDIDATES_PER_MONTH, MAX_HISTORY, MAX_RAISE, MIN_RAISE, JUNIOR_GROWTH, JUNIOR_GROWTH_MONTHS, WEEKS_PER_MONTH, capacityRange, type ArchetypeId, type Portfolio } from './model'
import { FOUNDER_ID } from './board'
import { isSpecialtyId } from './specialty'
import { payFor } from './week'
import { BENEFIT_IDS, BENEFITS, DOC_DISCOUNT_PERCENT, MARKETING_FLOOR, MAX_MARKETING, OPPORTUNITY, discounted, docsRequired, isValidCerts, isValidDocuments, type BenefitId } from './spendingRules'
import { HAPPY_HOUR_PERCENT, offerLimitFor, MAX_TRAININGS, REPUTATION_MAX, TRAINING_CAPACITY, GEAR_LEVEL, isValidDecorList, isValidPerkList, isValidPersonGear } from '../shop'

export type PortfolioValidation = { ok: true; portfolio: Portfolio } | { ok: false; reason: string }

const bad = (reason: string): PortfolioValidation => ({ ok: false, reason })
/** Upper bound for head counts in the save (team, own payroll sb): far above the largest office. */
const MAX_OWN_PAYROLL = 10_000
const BENEFIT_FLOOR = Math.min(...BENEFIT_IDS.map((id) => BENEFITS[id].floor))
const isBenefitList = (value: unknown): boolean =>
  Array.isArray(value) && value.length > 0 && new Set(value).size === value.length && value.every((id) => (BENEFIT_IDS as readonly unknown[]).includes(id))
const isSb = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value === roundSb(value)

function validReportFee(entry: CatalogClient, payrolls: number, fee: unknown, feeIndex: number, discount = 0): fee is number {
  if (!isInt(fee)) return false
  for (let raise = MIN_RAISE; raise <= MAX_RAISE; raise += 1) {
    const candidate = discounted(feeFor(entry, payrolls, raise, feeIndex), discount)
    if (candidate >= fee) return candidate === fee
  }
  return false
}

/** A goal's reward, when stored, must be one a goal issued at one of these price levels carries. */
const validGoalReward = (goal: { id: GoalId; reward?: number }, indices: readonly number[]) =>
  goal.reward === undefined || goalRewardsAt(goal.id, indices).has(goal.reward)

/**
 * `gameMonth` is the game's month when the caller knows it (the month report phase still belongs to the closed
 * month); otherwise the month after the last report is used. Salaries and prices are checked at that month's level.
 */
export function validatePortfolio(value: unknown, gameMonth?: number): PortfolioValidation {
  if (
    !isPlainObject(value) ||
    !hasKeys(value, ['level', 'week', 'clients', 'offerIds', 'employees', 'candidates', 'seed', 'collected', 'oneOff', 'event', 'weekMod', 'riskBoost', 'eventNet', 'eventsThisMonth', 'goals', 'reputation', 'perks', 'founderGear', 'program', 'capBonus', 'founderTrainings', 'monthMod', 'decor', 'milestones', 'tekir', 'koksal', 'intern', 'dev', 'late', 'branch', 'tea', 'overtime', 'stories', 'history'], ['assign', 'founderSpecialty', 'crisisLoss', 'departments', 'rivalOfferMonth', 'rivalDepartures', 'otherDepartures', 'journey', 'founderArchetype', 'founderCourses', 'lastTransferMonth', 'insured', 'prepayments', 'prepaymentCash', 'interim', 'moveWeek', 'monthUse', 'windfall', 'restructuring', 'ownPayroll', 'informal', 'incentiveBan', 'benefits', 'marketing', 'documents', 'leavers', 'poolDraw', 'readvertised', 'pity', 'secondIntern', 'staff', 'fair', 'nightCare', 'advisor', 'brew', 'cat', 'credit', 'creditFlow', 'sales'])
  ) {
    return bad('Portföy bilgisi geçersiz.')
  }
  if (value.level !== 1 && value.level !== 2 && value.level !== 3 && value.level !== 4 && value.level !== 5) return bad('Ofis seviyesi geçersiz.')
  const level = value.level
  // The month the save is in (one after the last closed month): equipment cannot have been bought later than this.
  const lastReport = Array.isArray(value.history) ? value.history[value.history.length - 1] : undefined
  const month = gameMonth ?? (isPlainObject(lastReport) && isInt(lastReport.month) ? lastReport.month + 1 : 2)
  if (!isInt(value.seed) || value.seed < 0) return bad('Portföy tohumu geçersiz.')
  const seed = value.seed
  const indices = yearIndices(seed, month)
  const wage = minimumWage(priceIndex(seed, month))
  if (!isInt(value.week) || value.week < 1 || value.week > WEEKS_PER_MONTH) return bad('Hafta bilgisi geçersiz.')
  if (!Array.isArray(value.employees) || (level === 1 && value.employees.length > 0)) return bad('Ekip bilgisi geçersiz.')
  if (value.moveWeek !== undefined && (!isInt(value.moveWeek) || value.moveWeek < 1 || value.moveWeek > value.week)) return bad('Taşınma haftası geçersiz.')
  const use = value.monthUse
  if (use !== undefined && (!isPlainObject(use) || !hasKeys(use, ['overtime', 'program'], ['benefits']) || !isInt(use.overtime) || use.overtime < 0 || use.overtime > MAX_OVERTIME || typeof use.program !== 'boolean' ||
    (use.benefits !== undefined && (!isBenefitList(use.benefits) || level < BENEFIT_FLOOR)))) return bad('Ay içi kullanım kaydı geçersiz.')
  // E5 spending: benefits switched on (with their start month), the marketing step and documents held.
  if (value.benefits !== undefined && (!isPlainObject(value.benefits) || Object.keys(value.benefits).length === 0 || !hasKeys(value.benefits, [], BENEFIT_IDS) ||
    !Object.entries(value.benefits).every(([id, since]) => isInt(since) && since >= 1 && since <= month && BENEFITS[id as BenefitId].floor <= level))) return bad('Yan hak kaydı geçersiz.')
  if (value.marketing !== undefined && (!isInt(value.marketing) || value.marketing < 1 || value.marketing > MAX_MARKETING || level < MARKETING_FLOOR)) return bad('Pazarlama bütçesi geçersiz.')
  if (value.documents !== undefined && !isValidDocuments(value.documents, level, month)) return bad('Belge kaydı geçersiz.')
  // E1 recruiting: the month's redraws, TL re-advertisements, the pity counters and the second intern.
  if (value.poolDraw !== undefined && (!isInt(value.poolDraw) || value.poolDraw < 1 || value.poolDraw > MAX_POOL_DRAWS || level < RECRUIT_FLOOR)) return bad('Aday yenileme sayacı geçersiz.')
  if (value.readvertised !== undefined && (!isInt(value.readvertised) || value.readvertised < 1 || value.readvertised > READVERTISE.perMonth || level < RECRUIT_FLOOR)) return bad('İlan sayacı geçersiz.')
  if (value.pity !== undefined && (!isPlainObject(value.pity) || !hasExactKeys(value.pity, ['rare', 'epic', 'legendary']) ||
    !(['rare', 'epic', 'legendary'] as const).every((tier) => isInt((value.pity as Record<string, unknown>)[tier]) && ((value.pity as Record<string, number>)[tier]) >= 0 && ((value.pity as Record<string, number>)[tier]) < PITY[tier]))) return bad('Şans garantisi sayacı geçersiz.')
  if (value.secondIntern !== undefined && (value.secondIntern !== true || !isInt(value.intern) || value.intern <= 0)) return bad('İkinci stajyer kaydı geçersiz.')
  if (value.staff !== undefined && !isValidStaff(value.staff, level)) return bad('Adlı kadro kaydı geçersiz.')
  if (value.fair !== undefined && (value.fair !== true || !hasStaff(value as { staff?: StaffId[] }, 'derya'))) return bad('Kariyer fuarı kaydı geçersiz.')
  // E3 cast services: Cem's night maintenance, Köksal Bey's advice, Tekir Abi's brew and cat (castRules.ts).
  if (value.nightCare !== undefined && (value.nightCare !== true || !hasStaff(value as { staff?: StaffId[] }, 'cem'))) return bad('Gece bakımı kaydı geçersiz.')
  if (value.advisor !== undefined && (!isInt(value.advisor) || value.koksal !== false || level < ADVISOR.floor || value.advisor < month - 1 || value.advisor > month + ADVISOR.months - 1)) return bad('Danışman kaydı geçersiz.')
  if (value.brew !== undefined && (value.brew !== true || value.tekir !== true)) return bad('Özel demleme kaydı geçersiz.')
  if (value.cat !== undefined && (!isInt(value.cat) || value.cat < 0 || value.cat > CAT_PETS_MAX || value.tekir !== true)) return bad('Kedi kaydı geçersiz.')
  if (value.leavers !== undefined && !isValidLeavers(value.leavers, month)) return bad('Ayrılanlar kaydı geçersiz.')
  if (value.windfall !== undefined && (!isInt(value.windfall) || value.windfall <= 0)) return bad('Ödül kaydı geçersiz.')
  if (value.restructuring !== undefined && !isValidRestructuring(value.restructuring, month)) return bad('Yeniden yapılandırma kaydı geçersiz.')
  // E4 credit: score, loans and the owned building; the month's credit cash flows.
  if (value.credit !== undefined && !isValidCredit(value.credit, month, level)) return bad('Kredi kaydı geçersiz.')
  if (value.creditFlow !== undefined && !isValidFlow(value.creditFlow)) return bad('Kredi hareketi kaydı geçersiz.')
  if (value.ownPayroll !== undefined && (!isSb(value.ownPayroll) || value.ownPayroll <= 0 || value.ownPayroll > MAX_OWN_PAYROLL || level < INCENTIVE_FLOOR.discount)) return bad('Kendi bordro kaydı geçersiz.')
  if (value.informal !== undefined && (!isInt(value.informal) || value.informal < month - 1 || value.informal > month + INFORMAL.months || level < INCENTIVE_FLOOR.discount)) return bad('Kayıt dışı çalışan kaydı geçersiz.')
  if (value.incentiveBan !== undefined && (!isInt(value.incentiveBan) || value.incentiveBan < month - 1 || value.incentiveBan > month + INFORMAL.banMonths)) return bad('Teşvik yasağı kaydı geçersiz.')
  const people = new Set<string>()
  const personCheck = (raw: unknown, withTenure: boolean): boolean => {
    if (!isPlainObject(raw) || !hasKeys(raw, withTenure ? ['id', 'name', 'archetype', 'capacity', 'salary', 'trait', 'born', 'tenure', 'trainings', 'morale', 'level', 'gear'] : ['id', 'name', 'archetype', 'capacity', 'salary', 'trait', 'born'], (withTenure ? ['specialty', 'promotedAtTenure', 'courses', 'leave', 'look', 'joinedWeek', 'disabled', 'iskur', 'extra', 'certs', 'card', 'sales'] : ['specialty', 'disabled', 'iskur', 'card']))) return false
    if (raw.certs !== undefined && !isValidCerts(raw.certs, level)) return false
    // E3 facts: an age inside working life; the İŞKUR marks and additional employment exist from the third floor.
    if (!validBirth(raw.born, month) || (!withTenure && ageAt({ born: raw.born }, month) > MAX_HIRE_AGE)) return false
    if ([raw.disabled, raw.iskur, raw.extra, raw.sales].some((mark) => mark !== undefined && (mark !== true || level < 3))) return false
    if (!validCourses(raw.courses, raw.trainings)) return false
    if (withTenure && !isValidPersonGear(raw.gear, month)) return false
    if (raw.leave !== undefined && (!isPlainObject(raw.leave) || !hasExactKeys(raw.leave, ['month', 'active']) ||
      !isInt(raw.leave.month) || raw.leave.month < 1 || ![5, 6, 7].includes((raw.leave.month - 1) % 12) || typeof raw.leave.active !== 'boolean')) return false
    if (raw.specialty !== undefined && !isSpecialtyId(raw.specialty)) return false
    if (raw.look !== undefined && (!isLook(raw.look) || typeof raw.name !== 'string' || raw.look.style !== bodyOfName(raw.name))) return false
    if (typeof raw.id !== 'string' || raw.id.length === 0 || raw.id.length > 24 || people.has(`${withTenure}:${raw.id}`)) return false
    people.add(`${withTenure}:${raw.id}`)
    if (typeof raw.name !== 'string' || raw.name.length === 0 || raw.name.length > 24) return false
    if (typeof raw.archetype !== 'string' || !Object.hasOwn(ARCHETYPES, raw.archetype) || !isTraitId(raw.trait)) return false
    const start = START_LEVEL[raw.archetype as ArchetypeId]
    const rank = withTenure ? raw.level : start
    if (!isInt(rank) || rank < start || rank > MAX_LEVEL) return false
    const range = capacityRange(rank)
    const growth = withTenure && raw.archetype === 'junior' ? JUNIOR_GROWTH_MONTHS.filter((month) => month <= Number(raw.tenure)).length : 0
    const training = withTenure ? Number(raw.trainings) - Number((raw.courses as Record<string, number> | undefined)?.law ?? 0) - Number((raw.courses as Record<string, number> | undefined)?.relations ?? 0) : 0
    // Existing E1 saves can include growth and courses taken before the sb bonuses were increased.
    if (!isInt(raw.capacity) || raw.capacity < range.min + 3 * growth + 2 * training || raw.capacity > range.max + JUNIOR_GROWTH * growth + TRAINING_CAPACITY * training) return false
    // Salaries move with the minimum wage: a candidate asks for the grade's base pay, staff sit inside the band.
    if (raw.card !== undefined && (!isValidCard(raw.card, rank) || !validCreated(raw.card) || (!withTenure && (raw.card.loyal || raw.card.created)))) return false
    const band = salaryBand(rank, wagePercentOf(raw as { trait: TraitId; card?: PersonCard }), wage)
    if (!isInt(raw.salary) || (withTenure ? raw.salary < band.min || raw.salary > band.max : raw.salary !== band.min)) return false
    if (raw.promotedAtTenure !== undefined && (!isInt(raw.promotedAtTenure) || !isInt(raw.tenure) ||
      raw.promotedAtTenure < PROMOTION_MONTHS || raw.promotedAtTenure > raw.tenure)) return false
    if (withTenure && (!isInt(raw.level) || raw.level < 1 || raw.level > MAX_LEVEL)) return false
    // Hired mid-month: paid from the week they joined; the next month start clears it.
    if (raw.joinedWeek !== undefined && (!isInt(raw.joinedWeek) || raw.joinedWeek < 2 || raw.joinedWeek > WEEKS_PER_MONTH || raw.tenure !== 0)) return false
    return !withTenure || (isInt(raw.morale) && raw.morale >= 0 && raw.morale <= 100 && isInt(raw.tenure) && raw.tenure >= 0 && raw.tenure < 10_000 && isInt(raw.trainings) && raw.trainings >= 0 && raw.trainings <= MAX_TRAININGS)
  }
  for (const raw of value.employees as unknown[]) if (!personCheck(raw, true)) return bad('Çalışan kaydı geçersiz.')
  if (createdLegendaries(value as Pick<Portfolio, 'employees'>) > MAX_CREATED_LEGENDARY) return bad('Çalışan kaydı geçersiz.')
  // The İŞKUR graduate is a fourth candidate in the month the internship ends.
  const graduates = Array.isArray(value.candidates) ? (value.candidates as { iskur?: unknown }[]).filter((c) => isPlainObject(c) && c.iskur !== undefined).length : 0
  // Headhunter and career fair candidates (`h…`, `f…`) come on top of the monthly pool, up to MAX_EXTRA_CANDIDATES.
  const extras = Array.isArray(value.candidates) ? extraCandidates(value as Pick<Portfolio, 'candidates'>).length : 0
  if (!Array.isArray(value.candidates) || graduates > 1 || extras > MAX_EXTRA_CANDIDATES || value.candidates.length > CANDIDATES_PER_MONTH + graduates + extras) return bad('Aday listesi geçersiz.')
  for (const raw of value.candidates as unknown[]) if (!personCheck(raw, false)) return bad('Aday kaydı geçersiz.')
  if (!isInt(value.collected) || value.collected < 0) return bad('Aylık tahsilat geçersiz.')
  if (!isInt(value.oneOff) || value.oneOff < 0) return bad('Tek seferlik gider geçersiz.')
  if (!isInt(value.reputation) || value.reputation < 0 || value.reputation > REPUTATION_MAX) return bad('İtibar değeri geçersiz.')
  if (!isValidPerkList(value.perks)) return bad('Ofis yatırımları geçersiz.')
  if (typeof value.program !== 'boolean' || (value.program && level < PROGRAM_LEVEL)) return bad('Program aboneliği geçersiz.')
  if (!isValidPersonGear(value.founderGear, month) || (level < GEAR_LEVEL && Object.keys(value.founderGear.pieces).length > 0)) return bad('Kurucu ekipmanı geçersiz.')
  if (!isInt(value.capBonus) || (value.capBonus !== 0 && value.capBonus !== HAPPY_HOUR_PERCENT)) return bad('Happy Hour değeri geçersiz.')
  if (!isInt(value.monthMod) || value.monthMod > 0 || value.monthMod < MONTH_MOD_MIN) return bad('Takvim etkisi geçersiz.')
  if (!isValidDecorList(value.decor)) return bad('Ofis dekoru geçersiz.')
  if (!isValidMilestoneList(value.milestones)) return bad('Kilometre taşı listesi geçersiz.')
  if (typeof value.tekir !== 'boolean' || (value.tekir && level < 2)) return bad('Tekir Abi durumu geçersiz.')
  if (typeof value.koksal !== 'boolean' || (value.koksal && level < 4)) return bad('Köksal Bey durumu geçersiz.')
  if (!isInt(value.intern) || value.intern < 0 || value.intern > 3 || (value.intern > 0 && level < 3)) return bad('Staj bilgisi geçersiz.')
  if (!isValidDevOffice(value.dev, level) || (value.program && programDone(value.dev))) return bad('Yazılım ofisi bilgisi geçersiz.')
  if (!isValidLate(value.late, level)) return bad('Geç oyun kaydı geçersiz.')
  if (!isValidBranch(value.branch, level)) return bad('Şube ofisi bilgisi geçersiz.')
  if (!isInt(value.overtime) || value.overtime < 0 || value.overtime > MAX_OVERTIME) return bad('Mesai planı geçersiz.')
  if (!isInt(value.tea) || value.tea < 0 || value.tea > MAX_TEA || (value.tea > 0 && !value.tekir)) return bad('Çay planı geçersiz.')
  if (!isInt(value.founderTrainings) || value.founderTrainings < 0 || value.founderTrainings > MAX_TRAININGS) return bad('Kurucu eğitimi geçersiz.')
  if (!validCourses(value.founderCourses, value.founderTrainings) ||
      (value.founderArchetype !== undefined && !FOUNDER_ARCHETYPE_IDS.some((id) => id === value.founderArchetype)) ||
      (value.insured !== undefined && typeof value.insured !== 'boolean') ||
      (value.lastTransferMonth !== undefined && (!isInt(value.lastTransferMonth) || value.lastTransferMonth < 1))) return bad('Ofis yönetimi kaydı geçersiz.')
  if (value.interim !== undefined && (!isInt(value.interim) || value.interim <= 0 || value.interim > 100)) return bad('Ara zam kaydı geçersiz.')
  if (!isInt(value.weekMod) || value.weekMod > WEEK_MOD_MAX || value.weekMod < WEEK_MOD_MIN) return bad('Hafta kapasite değişimi geçersiz.')
  if (value.crisisLoss !== undefined && (!isInt(value.crisisLoss) || value.crisisLoss < 0 || value.crisisLoss > Math.max(0, -value.weekMod))) return bad('Kriz kapasitesi geçersiz.')
  if (!isInt(value.riskBoost) || value.riskBoost < 0 || value.riskBoost > RISK_BOOST_MAX) return bad('Hata riski artışı geçersiz.')
  if (!isInt(value.eventNet)) return bad('Olay geliri geçersiz.')
  if (!isInt(value.eventsThisMonth) || value.eventsThisMonth < 0 || value.eventsThisMonth > MAX_EVENTS_PER_MONTH) return bad('Olay sayacı geçersiz.')
  if (value.event !== null && !isPendingEvent(value.event)) return bad('Olay kartı geçersiz.')
  if (!isValidStories(value.stories)) return bad('Müşteri hikâyeleri geçersiz.')
  if (!Array.isArray(value.goals) || value.goals.length > GOALS_PER_MONTH) return bad('Hedef listesi geçersiz.')
  const goalIds = new Set<string>()
  for (const goal of value.goals as unknown[]) {
    if (!isPortfolioGoal(goal) || goalIds.has(goal.id) || !validGoalReward(goal, indices)) return bad('Hedef kaydı geçersiz.')
    goalIds.add(goal.id)
  }

  const prepayments = value.prepayments
  if (prepayments !== undefined && (!isPlainObject(prepayments) || Object.entries(prepayments).some(([id, term]) =>
    !isPlainObject(term) || !hasExactKeys(term, ['started', 'baseFee', 'feeIndex', 'remaining']) ||
    !isInt(term.started) || term.started < 1 || !isInt(term.feeIndex) || !indices.includes(term.feeIndex) ||
    !isInt(term.baseFee) || !validPrepaymentFee(id, term.baseFee, term.feeIndex) ||
    !isInt(term.remaining) || term.remaining < 0 || term.remaining > PREPAY_MONTHS))) return bad('Peşin ödeme kaydı geçersiz.')
  if (value.prepaymentCash !== undefined && (!isPlainObject(value.prepaymentCash) || !hasExactKeys(value.prepaymentCash, ['received', 'refunded']) ||
    ![value.prepaymentCash.received, value.prepaymentCash.refunded].every((amount) => isInt(amount) && amount >= 0))) return bad('Peşin ödeme kasa hareketi geçersiz.')

  if (!Array.isArray(value.clients)) return bad('Müşteri listesi geçersiz.')
  const ids = new Set<string>()
  let paidSum = 0
  for (const raw of value.clients as unknown[]) {
    if (!isPlainObject(raw) || !hasKeys(raw, ['id', 'payrolls', 'remaining', 'lateStreak', 'late', 'settled', 'paid', 'raise', 'feeIndex', 'loyalty', 'asked'], ['since', 'track', 'renewedAt']) || (raw.since !== undefined && (!isInt(raw.since) || (raw.since as number) < 1)) || (raw.renewedAt !== undefined && (!isInt(raw.renewedAt) || raw.renewedAt < 1))) {
      return bad('Müşteri kaydı geçersiz.')
    }
    if (raw.track !== undefined && (!isPlainObject(raw.track) || !hasExactKeys(raw.track, ['paid', 'late']) ||
      !isInt(raw.track.paid) || raw.track.paid < 0 || !isInt(raw.track.late) || raw.track.late < 0)) return bad('Müşteri geçmişi geçersiz.')
    const entry = typeof raw.id === 'string' ? catalogEntry(raw.id) : undefined
    if (!entry || ids.has(entry.id)) return bad('Müşteri kimliği geçersiz veya tekrarlı.')
    ids.add(entry.id)
    const { min } = payrollRange(entry)
    const max = clientPayrollMax(entry)
    if (!isInt(raw.payrolls) || raw.payrolls < min || raw.payrolls > max) return bad('Bordro sayısı geçersiz.')
    if (!isSb(raw.remaining) || raw.remaining < 0 || raw.remaining > workloadFor(entry, raw.payrolls)) return bad('Kalan iş yükü geçersiz.')
    if (raw.lateStreak !== 0 && raw.lateStreak !== 1) return bad('Gecikme sayacı geçersiz.')
    if (typeof raw.late !== 'boolean' || typeof raw.settled !== 'boolean') return bad('Müşteri durumu geçersiz.')
    if (!isInt(raw.raise) || raw.raise < MIN_RAISE || raw.raise > MAX_RAISE) return bad('Zam oranı geçersiz.')
    if (!isInt(raw.feeIndex) || !indices.includes(raw.feeIndex)) return bad('Sözleşme fiyat düzeyi geçersiz.')
    if (!isInt(raw.loyalty) || raw.loyalty < 0 || raw.loyalty > 100) return bad('Müşteri memnuniyeti geçersiz.')
    if (typeof raw.asked !== 'boolean') return bad('Zam pazarlığı durumu geçersiz.')
    const term = isPlainObject(prepayments) ? prepayments[entry.id] : undefined
    const prepaidFee = isPlainObject(term) && isInt(term.baseFee) ? prepayInstallment(term.baseFee) : 0
    if (!isInt(raw.paid) || raw.paid < 0 || raw.paid > Math.max(prepaidFee, feeFor(entry, raw.payrolls, raw.raise, raw.feeIndex))) return bad('Tahsilat tutarı geçersiz.')
    if (!raw.settled && raw.paid !== 0) return bad('Tahsilat durumu tutarsız.')
    paidSum += raw.paid
  }
  if (isPlainObject(prepayments) && Object.entries(prepayments).some(([id, term]) => isPlainObject(term) && Number(term.remaining) > 0 && !ids.has(id))) return bad('Peşin ödeme müşterisi geçersiz.')
  if (paidSum > value.collected) return bad('Tahsilat toplamı tutarsız.')
  if (value.founderSpecialty !== undefined && !isSpecialtyId(value.founderSpecialty)) return bad('Kurucu uzmanlığı geçersiz.')
  if (value.assign !== undefined) {
    if (!isPlainObject(value.assign)) return bad('İş dağıtımı geçersiz.')
    const staff = new Set((value.employees as { id: string }[]).map((e) => e.id))
    for (const [clientId, who] of Object.entries(value.assign)) {
      const valid = (id: unknown) => typeof id === 'string' && (id === FOUNDER_ID || staff.has(id))
      const owners = Array.isArray(who) ? who : [who]
      if (!ids.has(clientId) || (Array.isArray(who) && (owners.length !== 2 || owners[0] === owners[1])) || !owners.every(valid)) return bad('İş dağıtımı geçersiz.')
    }
  }
  if (value.departments !== undefined) {
    if (!isPlainObject(value.departments) || level !== 5) return bad('Departman planı geçersiz.')
    const managers = new Set()
    for (const [specialty, id] of Object.entries(value.departments)) {
      if (!isSpecialtyId(specialty) || managers.has(id) || !(value.employees as { id: string; level: number }[]).some((e) => e.id === id && e.level >= 3)) return bad('Departman yöneticisi geçersiz.')
      managers.add(id)
    }
  }
  if (value.rivalOfferMonth !== undefined && (level < 4 || !isInt(value.rivalOfferMonth) || value.rivalOfferMonth < 1)) return bad('Rakip teklifi kaydı geçersiz.')
  const departures = new Set<string>()
  for (const list of [value.rivalDepartures, value.otherDepartures]) {
    if (list === undefined) continue
    if (!Array.isArray(list)) return bad('Ayrılan müşteri kaydı geçersiz.')
    for (const id of list) {
      if (typeof id !== 'string' || !catalogEntry(id) || ids.has(id) || departures.has(id)) return bad('Ayrılan müşteri kaydı geçersiz.')
      departures.add(id)
    }
  }
  if (value.journey !== undefined) {
    const stats = value.journey
    if (!isPlainObject(stats) || !hasExactKeys(stats, ['payrolls', 'complete', 'longest']) || !isInt(stats.payrolls) || stats.payrolls < 0 || typeof stats.complete !== 'boolean') return bad('Yolculuk istatistikleri geçersiz.')
    const longest = stats.longest
    if (longest !== null && (!isPlainObject(longest) || !hasExactKeys(longest, ['clientId', 'months']) || typeof longest.clientId !== 'string' || !catalogEntry(longest.clientId) || !isInt(longest.months) || longest.months < 1)) return bad('Müşteri süre kaydı geçersiz.')
  }
  // The marketing budget lifts the month's offer limit; the step can have been lowered since the offers came.
  // F1: leads still open carry into the next month, and gossip, fairs, the sales team and Kaşe add to the list.
  if (!Array.isArray(value.offerIds) || value.offerIds.length > Math.max(offerLimitFor(level) + MAX_MARKETING, MAX_OPEN_LEADS)) return bad('Teklif listesi geçersiz.')
  const offerSeen = new Set<string>()
  for (const id of value.offerIds as unknown[]) {
    if (typeof id !== 'string' || !catalogEntry(id) || ids.has(id) || offerSeen.has(id)) return bad('Teklif kimliği geçersiz.')
    offerSeen.add(id)
  }
  if (!isValidSales(value.sales, month, value.offerIds as string[], ids)) return bad('Satış kaydı geçersiz.')

  if (value.event !== null) {
    const ev = value.event as PendingEvent
    if (ev.id === 'rival-attack' && (level < 4 || value.week !== 1 || ev.clientId === null || !ids.has(ev.clientId) || ev.employeeId !== null)) return bad('Rakip teklifi geçersiz.')
    if (ev.id === 'promotion' && !(value.employees as Portfolio['employees']).some((employee) =>
      employee.id === ev.employeeId && employee.level < MAX_LEVEL && ev.amount === grossSalary(employee.level + 1, wagePercentOf(employee), wage))) return bad('Terfi kaydı geçersiz.')
    if (ev.id === 'headhunt' && (value.week !== 4 || ev.clientId !== null || ev.employeeId === null ||
      !(value.employees as Portfolio['employees']).some((employee) => employee.id === ev.employeeId && employee.tenure >= 12 && employee.level >= 2 && ev.amount === Math.round(employee.salary * 1.2)))) return bad('Transfer teklifi geçersiz.')
    if (ev.id === 'interim' && (value.week !== 1 || ev.clientId !== null || ev.employeeId !== null || value.interim !== undefined ||
      !interimRaiseDue(seed, month) || ev.amount !== interimRaisePercent(seed, month))) return bad('Ara zam kartı geçersiz.')
    if (ev.id === 'informal' && (level < INCENTIVE_FLOOR.discount || value.informal !== undefined || ev.clientId !== null ||
      !(value.employees as Portfolio['employees']).some((employee) => employee.id === ev.employeeId && ev.amount === Math.round(employee.salary * SGK_EMPLOYER_PERCENT / 100) * INFORMAL.months))) return bad('Sigortasız çalışma kartı geçersiz.')
    if (ev.id === 'opportunity' && (level < OPPORTUNITY.floor || ev.clientId !== null || ev.employeeId !== null || ev.amount <= 0 || !ev.clients ||
      !ev.clients.every((id) => catalogEntry(id) !== undefined))) return bad('Fırsat kartı geçersiz.')
    if (ev.id !== 'opportunity' && ev.clients !== undefined) return bad('Olay kartı geçersiz.')
    if (ev.clientId !== null && !catalogEntry(ev.clientId)) return bad('Olay müşterisi geçersiz.')
    if (ev.employeeId !== null && !(value.employees as { id: string }[]).some((e) => e.id === ev.employeeId)) return bad('Olay çalışanı geçersiz.')
  }

  if (!Array.isArray(value.history) || value.history.length > MAX_HISTORY) return bad('Dönem geçmişi geçersiz.')
  let previousMonth = 0
  for (const raw of value.history as unknown[]) {
    if (
      !isPlainObject(raw) ||
      !hasKeys(raw, ['month', 'lines', 'departed', 'income', 'rent', 'founder', 'salary', 'sgk', 'licences', 'moveCost', 'expenses', 'eventNet', 'goalBonus', 'goals', 'penalty', 'interest', 'tax', 'net', 'startingCash', 'endingCash', 'capacity', 'workload', 'staff'], ['insurance', 'prepayment', 'repair', 'repairs', 'devMaintenance', 'debtPayment', 'windfall', 'incentives', 'benefits', 'marketing', 'upkeep', 'credit'])
    ) {
      return bad('Dönem raporu geçersiz.')
    }
    if (!isInt(raw.month) || raw.month <= previousMonth) return bad('Dönem sırası geçersiz.')
    previousMonth = raw.month
    const reportIndices = yearIndices(seed, raw.month)
    const reportIndex = priceIndex(seed, raw.month)
    if (!Array.isArray(raw.lines) || !Array.isArray(raw.departed)) return bad('Dönem raporu satırları geçersiz.')
    let income = 0
    let penaltySum = 0
    let applied = 0
    for (const line of raw.lines as unknown[]) {
      if (!isPlainObject(line) || !hasKeys(line, ['clientId', 'payrolls', 'fee', 'feeIndex', 'done', 'paid', 'late', 'penalty'], ['prepaidBaseFee', 'discount']) ||
        !isInt(line.feeIndex) || !reportIndices.includes(line.feeIndex)) return bad('Rapor satırı geçersiz.')
      const entry = typeof line.clientId === 'string' ? catalogEntry(line.clientId) : undefined
      if (!entry || !isInt(line.payrolls) || line.payrolls < payrollRange(entry).min || line.payrolls > clientPayrollMax(entry) || typeof line.late !== 'boolean') return bad('Rapor satırı geçersiz.')
      // The fee is the catalog price at the contract's price level plus whatever real raise the client agreed to (0..MAX_RAISE).
      const fee = line.fee
      const workload = workloadFor(entry, line.payrolls)
      // A document discount is a whole number of DOC_DISCOUNT_PERCENT steps, one per document the client asks for; never on a prepaid line.
      if (line.discount !== undefined && (!isInt(line.discount) || line.discount <= 0 || line.discount % DOC_DISCOUNT_PERCENT !== 0 ||
        line.discount > docsRequired(line.payrolls).length * DOC_DISCOUNT_PERCENT || line.prepaidBaseFee !== undefined)) return bad('Rapor satırı indirimi geçersiz.')
      const validFee = line.prepaidBaseFee === undefined ? validReportFee(entry, line.payrolls, fee, line.feeIndex, isInt(line.discount) ? line.discount : 0) :
        isInt(line.prepaidBaseFee) && validPrepaymentFee(entry.id, line.prepaidBaseFee, line.feeIndex) && fee === prepayInstallment(line.prepaidBaseFee)
      if (!isInt(fee) || !validFee || !isSb(line.done) || line.done < 0 || line.done > workload) return bad('Rapor satırı ilerlemesi geçersiz.')
      if (!line.late && line.done !== workload) return bad('Zamanında satır tamamlanmış olmalı.')
      if (line.paid !== payFor(fee, workload, line.done, line.late)) return bad('Rapor satırı tutarı geçersiz.')
      if (line.penalty !== 0 && (line.penalty !== errorPenalty(fee) || line.done === 0)) return bad('Hata telafisi tutarı geçersiz.')
      income += line.paid as number
      if (line.prepaidBaseFee !== undefined) applied += line.paid as number
      penaltySum += line.penalty as number
    }
    for (const id of raw.departed as unknown[]) {
      if (typeof id !== 'string' || !catalogEntry(id)) return bad('Ayrılan müşteri geçersiz.')
    }
    if (!Array.isArray(raw.goals) || raw.goals.length > GOALS_PER_MONTH || !raw.goals.every((goal) => isGoalResult(goal) && validGoalReward(goal, reportIndices))) return bad('Rapor hedefleri geçersiz.')
    const expectedBonus = (raw.goals as GoalResult[]).reduce((sum, goal) => sum + (goal.met ? goalReward(goal) : 0), 0)
    if (!isInt(raw.eventNet) || !isInt(raw.goalBonus) || !isInt(raw.penalty) || !isInt(raw.tax) || raw.tax < 0 || !isInt(raw.interest) || raw.interest < 0) return bad('Dönem raporu tutarları geçersiz.')
    if (
      !isInt(raw.income) || !isInt(raw.rent) || !isInt(raw.founder) || !isInt(raw.salary) || !isInt(raw.sgk) || !isInt(raw.licences) || raw.salary < 0 || raw.sgk < 0 || raw.licences < 0 || !isInt(raw.moveCost) ||
      !isInt(raw.expenses) || !isInt(raw.net) || !isInt(raw.startingCash) || !isInt(raw.endingCash) ||
      !isInt(raw.capacity) || !isSb(raw.workload)
    ) return bad('Dönem raporu tutarları geçersiz.')
    if (raw.repair !== undefined && (!isInt(raw.repair) || raw.repair <= 0 || !Array.isArray(raw.repairs) || raw.repairs.length === 0 || !raw.repairs.every((name) => typeof name === 'string' && name.length > 0 && name.length <= 24))) return bad('Tamir gideri geçersiz.')
    if (raw.repair === undefined && raw.repairs !== undefined) return bad('Tamir gideri geçersiz.')
    const repair = isInt(raw.repair) ? raw.repair : 0
    if (raw.devMaintenance !== undefined && (!isInt(raw.devMaintenance) || raw.devMaintenance <= 0)) return bad('Program bakım gideri geçersiz.')
    const maintenance = raw.devMaintenance ?? 0
    if ([raw.benefits, raw.marketing, raw.upkeep].some((amount) => amount !== undefined && (!isInt(amount) || amount <= 0))) return bad('Harcama gideri geçersiz.')
    const spending = Number(raw.benefits ?? 0) + Number(raw.marketing ?? 0) + Number(raw.upkeep ?? 0)
    if (raw.credit !== undefined && !isValidCreditLines(raw.credit)) return bad('Kredi satırları geçersiz.')
    const credit = isValidCreditLines(raw.credit) ? raw.credit : null
    // Interest and late charges are expenses of the result; instalment principal and the loan cash are flows.
    const creditCost = credit ? credit.kmh + credit.interest + credit.late : 0
    const creditCash = credit ? credit.unpaid - credit.principal + credit.drawn - credit.repaid - credit.property : 0
    const policy = raw.insurance
    if (policy !== undefined && (!isPlainObject(policy) || !hasExactKeys(policy, ['premium', 'fine', 'covered']) ||
      (policy.premium !== 0 && policy.premium !== insurancePremium(raw.lines.length, reportIndex)) ||
      !isInt(policy.fine) || policy.fine < 0 || (policy.fine > 0 && (penaltySum <= 0 || policy.fine !== regulatoryFine(penaltySum, reportIndex))) ||
      policy.covered !== (policy.premium ? Math.round(policy.fine * INSURANCE_COVERAGE / 100) : 0))) return bad('Poliçe raporu geçersiz.')
    const premium = policy && isPlainObject(policy) ? Number(policy.premium) : 0
    const fineNet = policy && isPlainObject(policy) ? Number(policy.fine) - Number(policy.covered) : 0
    const advance = raw.prepayment
    if (advance !== undefined && (!isPlainObject(advance) || !hasExactKeys(advance, ['received', 'refunded', 'applied']) ||
      ![advance.received, advance.refunded].every((amount) => isInt(amount) && amount >= 0) || advance.applied !== applied)) return bad('Peşin ödeme raporu geçersiz.')
    if (advance === undefined && applied > 0) return bad('Peşin ödeme raporu eksik.')
    const advanceCashNet = isPlainObject(advance) ? Number(advance.received) - Number(advance.refunded) - applied : 0
    if (raw.debtPayment !== undefined && (!isInt(raw.debtPayment) || raw.debtPayment <= 0)) return bad('Taksit kaydı geçersiz.')
    if (raw.windfall !== undefined && (!isInt(raw.windfall) || raw.windfall <= 0)) return bad('Ödül kaydı geçersiz.')
    const debtPaid = isInt(raw.debtPayment) ? raw.debtPayment : 0
    if (!isInt(raw.staff) || raw.staff < 0 || raw.staff > MAX_OWN_PAYROLL) return bad('Rapor ekip sayısı geçersiz.')
    const lines = raw.incentives
    if (lines !== undefined && (!isPlainObject(lines) || Object.keys(lines).length === 0 ||
      !Object.entries(lines).every(([id, amount]) => (INCENTIVE_LINE_IDS as readonly string[]).includes(id) && isInt(amount) && amount > 0))) return bad('Teşvik satırları geçersiz.')
    const windfall = isInt(raw.windfall) ? raw.windfall : 0
    // Corporate tax: nothing, or exactly the rate on a positive profit (the garage and loss months pay none).
    const profit = income + raw.eventNet + raw.goalBonus + raw.interest - raw.penalty - raw.expenses - fineNet + incentiveNet(lines as IncentiveLines | undefined) - creditCost
    if (
      raw.interest !== depositInterest(seed, raw.month, raw.startingCash) ||
      (raw.tax !== 0 && (profit <= 0 || (raw.tax !== corporateTax(2, profit) && raw.tax !== corporateTax(2, profit, NERMIN.taxPercent)))) ||
      raw.income !== income ||
      raw.sgk !== employerCost(raw.salary) - raw.salary ||
      raw.expenses !== raw.rent + raw.founder + raw.salary + raw.sgk + raw.licences + maintenance + raw.moveCost + premium + repair + spending ||
      raw.goalBonus !== expectedBonus ||
      raw.penalty !== penaltySum ||
      raw.net !== profit - raw.tax ||
      raw.endingCash !== raw.startingCash + raw.net + advanceCashNet - debtPaid + windfall + creditCash
    ) {
      return bad('Dönem raporu aritmetiği tutarsız.')
    }
  }
  return { ok: true, portfolio: value as unknown as Portfolio }
}
