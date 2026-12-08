import { taxPercentFor } from './staff'
import { brewLift } from './castRules'
import { deryaPool } from './recruiting'
import { depositInterest } from '../bank'
import { corporateTax, officeAt, type OfficeSpec, januarySalary, minimumWage, roundSb, salaryBand } from '../economy'
import { INDEX_BASE, goodsIndex, isJanuary, priceIndex } from '../inflation'
/** Creating a portfolio, closing and starting months and office upgrades. */
import { assignmentTeams, clientRisk, clientSpecialty, clientTalentBonus } from './board'
import { advanceBranch, branchResult } from '../branch'
import { calendarMod, calendarRisk } from '../calendar'
import { AMBITIOUS_DRIFT, CHEERFUL_LIFT, CHEERFUL_MIN_MORALE, MENTEE_MORALE, MORALE_BASELINE, OVERTIME_PLANS, TEA_PLANS, clampMorale, mentorships, moraleShift } from '../crew'
import { NO_DEV, advanceDev, devLicence, moduleTotals, programDone } from '../dev'
import { GOALS_PER_MONTH, goalCashTarget, goalReward, goalRewardFor, type GoalResult, type PortfolioGoal } from '../events'
import { FINE_CHANCE, INSURANCE_COVERAGE, LEAVE_PARTS, earnsLeave, onLeave, regulatoryFine, summerStart, type FounderArchetype } from '../management'
import { NO_LATE, fairBonus } from '../lateGame'
import { nextRivalFirms, restoreRivalFirms, rivalFirms, rivalLoss } from '../rivals'
import { capacityOf, errorPenalty, errorRisk, errorRoll, utilizationPercent, workloadOf } from './capacity'
import { monthCosts } from './costs'
import { averageLoyalty, catalogEntry, clientPayrollMax, newClient, offersFor, payrollRange, workloadFor } from './catalog'
import { candidatesFor } from './candidates'
import { rollLeads, salesLeads } from './sales'
import { strainPercent, teamLoyaltyBonus, teamMorale, teamOffers, traitEffect, wagePercentOf } from './card'
import { INFORMAL, incentiveStatus, ownPayrollFor } from './incentives'
import { BUSY_LOAD_PERCENT, JUNIOR_GROWTH, JUNIOR_GROWTH_MONTHS, LOYALTY_DRIFT, LOYALTY_ERROR, LOYALTY_LATE, LOYALTY_LEAVE, LOYALTY_ON_TIME, coolingOff, currentDepartures, portfolioMonth, type Employee, type JourneyStats, type OfficeLevel, type Portfolio, type PortfolioClient, type PortfolioReport, type ReportLine } from './model'
import { mulberry32 } from './random'
import { activePrepayment, feeDiscount, NO_PREPAYMENT_CASH, prepayInstallment, serviceFee, unearnedPrepayments } from './prepayment'
import { benefitMorale, billedBenefits, marketingOffers } from './spendingRules'
import { payFor } from './week'
import { debtPayment } from './restructuring'
import { creditPlan, flowNet, netCredit, settleCredit, type Credit } from './creditRules'
import { REPUTATION_START, clampReputation, gearEffect, reputationDelta } from '../shop'

/** Three goals for a month, drawn deterministically from the ones that make sense right now. */
export function goalsFor(seed: number, month: number, clientCount: number, cash: number, level: OfficeLevel = 1): PortfolioGoal[] {
  const index = priceIndex(seed, month)
  const pool: PortfolioGoal[] = [
    { id: 'ontime', target: 0 },
    { id: 'load', target: 0 },
    { id: 'cash', target: goalCashTarget(level, cash, index) },
    { id: 'noerror', target: 0 },
  ]
  pool.push({ id: 'clients', target: clientCount + 1 })
  const rand = mulberry32((seed * 211 + month * 37) >>> 0)
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  // Rewards are fixed when the goal is issued, at this year's prices; first-year garage goals keep the plain amounts.
  return pool.slice(0, GOALS_PER_MONTH).map((goal) => level === 1 && index === INDEX_BASE ? goal : { ...goal, reward: goalRewardFor(level, goal.id, index) })
}

export function createPortfolio(seed: number, month: number, cash: number, firstClientId = 'mavi-firin', founderArchetype?: FounderArchetype): Portfolio {
  const first = newClient(catalogEntry(firstClientId) ?? catalogEntry('mavi-firin')!, month, false, priceIndex(seed, month))
  const reputation = REPUTATION_START + (founderArchetype === 'sales' ? 4 : 0)
  const clients = [founderArchetype === 'sales' ? { ...first, loyalty: first.loyalty + 5 } : first]
  return {
    level: 1,
    week: 1,
    clients,
    offerIds: offersFor(seed, month, clients.map((client) => client.id), reputation, [], 1),
    employees: [],
    candidates: candidatesFor(seed, month, [], 1),
    seed,
    collected: 0,
    oneOff: 0,
    event: null,
    weekMod: 0,
    riskBoost: calendarRisk(month),
    eventNet: 0,
    eventsThisMonth: 0,
    goals: goalsFor(seed, month, clients.length, cash),
    reputation,
    ...(founderArchetype && { founderArchetype }),
    perks: [],
    founderGear: { computer: 'new', pieces: {} }, // the founder's computer is always new and never wears
    program: false,
    capBonus: 0,
    founderTrainings: 0,
    monthMod: calendarMod(month),
    decor: [],
    milestones: [],
    tekir: false,
    koksal: false,
    intern: 0,
    dev: NO_DEV,
    late: { last: {}, firms: rivalFirms(NO_LATE) },
    branch: null,
    tea: 0,
    overtime: 0,
    stories: {},
    history: [],
    journey: { payrolls: 0, complete: true, longest: null },
    assign: {},
    founderSpecialty: clientSpecialty(clients[0].id),
  }
}


export interface CloseResult {
  report: PortfolioReport
  survivors: PortfolioClient[]
  prepayments: Portfolio['prepayments']
  reputation: number // after this month
  employees: Employee[] // with this month's morale change applied
  credit: Credit // the score after the close, the loans after their instalments
  incentiveBan?: number // the inspection caught an uninsured worker: no incentives through this month
}

/** `overdraft` is the "KMH kullan" standing order: off, any deficit at the close is a missed payment. */
export function closeMonth(
  portfolio: Portfolio,
  month: number,
  startingCash: number,
  overdraft = true,
): CloseResult {
  const lines: ReportLine[] = []
  const survivors: PortfolioClient[] = []
  const prepayments = portfolio.prepayments && { ...portfolio.prepayments }
  const prepayment = { ...(portfolio.prepaymentCash ?? NO_PREPAYMENT_CASH), applied: 0 }
  const departed = currentDepartures(portfolio)
  let reputationDepartures = portfolio.rivalDepartures?.length ?? 0
  // A plan switched back mid-month still bills (morale, risk, licence) for the weeks it ran.
  const billed = billedView(portfolio)
  const risk = errorRisk(billed)
  const teams = assignmentTeams(portfolio)
  const cardLoyalty = teamLoyaltyBonus(portfolio.employees)
  for (const client of portfolio.clients) {
    const entry = catalogEntry(client.id)!
    const term = activePrepayment(portfolio, client.id)
    const fee = serviceFee(portfolio, client)
    const workload = workloadFor(entry, client.payrolls)
    const done = roundSb(workload - client.remaining)
    const late = client.late || client.remaining > 0
    const paid = client.settled ? client.paid : payFor(fee, workload, done, late)
    const penalty = done > 0 && errorRoll(portfolio.seed, month, client.id, clientRisk(portfolio, client.id, risk, teams)) ? errorPenalty(fee) : 0
    const discount = feeDiscount(portfolio, client)
    lines.push({ clientId: client.id, payrolls: client.payrolls, fee, feeIndex: term ? term.feeIndex : client.feeIndex, done, paid, late, penalty, ...(term && { prepaidBaseFee: term.baseFee }), ...(discount > 0 && { discount }) })
    const streak = late ? client.lateStreak + 1 : 0
    const loyalty = Math.max(0, Math.min(100, client.loyalty + (late ? -LOYALTY_LATE : LOYALTY_ON_TIME) + (penalty > 0 ? -LOYALTY_ERROR : 0) - LOYALTY_DRIFT + moduleTotals(portfolio.dev).loyalty + cardLoyalty + clientTalentBonus(portfolio, client.id, teams) - rivalLoss(portfolio.late)))
    const leaves = streak >= 2 || loyalty <= LOYALTY_LEAVE
    if (term && prepayments) {
      prepayment.applied += paid
      prepayment.refunded += fee - paid + (leaves ? (term.remaining - 1) * prepayInstallment(term.baseFee) : 0)
      prepayments[client.id] = { ...term, remaining: leaves ? 0 : term.remaining - 1 }
    }
    if (leaves) {
      departed.push(client.id)
      reputationDepartures += 1
    }
    else {
      const prior = client.track ?? clientHistory(portfolio, client)
      survivors.push({ ...client, lateStreak: streak, loyalty, late, settled: true, paid,
        track: { paid: prior.paid + paid, late: prior.late + Number(late) } })
    }
  }
  const income = lines.reduce((sum, line) => sum + line.paid, 0)
  const penalty = lines.reduce((sum, line) => sum + line.penalty, 0)
  const index = priceIndex(portfolio.seed, month)
  const costs = monthCosts(billed, month, lines.length)
  const { rent, founder: founderExpense, salary, sgk, licences, maintenance, premium, repair, benefits, marketing, upkeep } = costs
  const moveCost = portfolio.oneOff
  const fine = penalty > 0 && mulberry32((portfolio.seed * 21911 + month * 4129) >>> 0)() * 100 < FINE_CHANCE
    ? regulatoryFine(penalty, index) : 0
  const covered = portfolio.insured ? Math.round(fine * INSURANCE_COVERAGE / 100) : 0
  const expenses = costs.total + moveCost
  const capacity = capacityOf(portfolio)
  const workload = workloadOf(portfolio.clients)
  const extra = portfolio.eventNet + devLicence(portfolio.dev, index) + (portfolio.branch ? branchResult(portfolio.branch, month, index).net : 0) // event money plus the program's licence income
  const advanceCashNet = prepayment.received - prepayment.applied - prepayment.refunded
  const interest = depositInterest(portfolio.seed, month, startingCash)
  const beforeBonus = startingCash + income + extra + interest - penalty - expenses - fine + covered + advanceCashNet
  const goals: GoalResult[] = portfolio.goals.map((goal) => ({
    ...goal,
    met:
      goal.id === 'ontime' ? lines.length > 0 && lines.every((line) => !line.late) :
      goal.id === 'load' ? (() => { const u = utilizationPercent(workload, capacity); return u >= BUSY_LOAD_PERCENT && u <= 100 })() :
      goal.id === 'cash' ? beforeBonus - prepayment.received >= goal.target : // an advance taken this month is not earned money
      goal.id === 'clients' ? survivors.length >= goal.target :
      lines.length > 0 && penalty === 0,
  }))
  const goalBonus = goals.reduce((sum, goal) => sum + (goal.met ? goalReward(goal) : 0), 0)
  const debt = debtPayment(portfolio)
  const windfall = portfolio.windfall ?? 0
  const operating = income + extra + goalBonus + interest - penalty - expenses - fine + covered
  // E4: the overdraft and loan interest are expenses; the instalments are paid after tax, from what the close leaves.
  const plan = creditPlan(portfolio, month, startingCash, overdraft)
  const flows = advanceCashNet - debt + windfall + flowNet(portfolio.creditFlow)
  // The premium counts as paid on time when the close can pay it from the cash and the overdraft (before the incentive lines and tax).
  const incentives = incentiveStatus(portfolio, month, { cashAtClose: startingCash + operating + flows - plan.kmh - plan.late, overdraftLimit: plan.limit, inspect: true })
  const profit = operating + incentives.net - plan.cost
  const tax = corporateTax(portfolio.level, profit, taxPercentFor(portfolio))
  const net = profit - tax
  const settled = settleCredit(portfolio, month, plan, startingCash + net + flows + plan.interest)
  return {
    credit: settled.credit,
    survivors,
    prepayments,
    employees: nextEmployees(billed, lines.some((line) => line.late), utilizationPercent(workloadOf(portfolio.clients), capacityOf(portfolio)), month),
    reputation: clampReputation(portfolio.reputation + reputationDelta(lines, reputationDepartures) - (incentives.caught ? INFORMAL.reputation : 0)),
    ...(incentives.caught && { incentiveBan: incentives.banUntil! }),
    report: {
      month,
      ...(debt > 0 && { debtPayment: debt }),
      ...(windfall > 0 && { windfall }),
      ...(prepayment.received || prepayment.refunded || prepayment.applied ? { prepayment } : {}),
      ...(premium || fine ? { insurance: { premium, fine, covered } } : {}),
      ...(repair ? { repair, repairs: costs.repairs } : {}),
      lines,
      departed,
      income,
      rent,
      founder: founderExpense,
      salary,
      sgk,
      licences,
      ...(maintenance > 0 && { devMaintenance: maintenance }),
      ...(benefits > 0 && { benefits }),
      ...(marketing > 0 && { marketing }),
      ...(upkeep > 0 && { upkeep }),
      moveCost,
      expenses,
      eventNet: extra,
      goalBonus,
      goals,
      penalty,
      interest,
      tax,
      net,
      startingCash,
      endingCash: settled.cash,
      capacity,
      workload,
      staff: portfolio.employees.length,
      ...(Object.keys(incentives.lines).length > 0 && { incentives: incentives.lines }),
      credit: settled.lines,
    },
  }
}

/** The portfolio as the month close bills it: the strongest overtime plan and the subscription of any week worked. */
export function billedView(portfolio: Portfolio): Portfolio {
  const used = portfolio.monthUse
  if (!used) return portfolio
  return { ...portfolio, overtime: Math.max(portfolio.overtime, used.overtime), program: portfolio.program || used.program }
}

/** Morale from the card's team lift stops here (E1): a leader keeps a team content, not euphoric. */
export const CARD_LIFT_CEILING = 80
/** A calm month (no lateness, a light calendar) lifts morale only below this (E1, the people stage's morale guard). */
export const EASE_CEILING = 85

/** Month-end morale: lateness, load, tea breaks, cheerful colleagues and the standing desk move everyone a little. */
export function nextEmployees(portfolio: Portfolio, anyLate: boolean, load: number, month = portfolioMonth(portfolio)): Employee[] {
  const cheerful = portfolio.employees.filter((e) => e.trait === 'cheerful' && e.morale >= CHEERFUL_MIN_MORALE)
  const cheerfulLift = (id: string) => cheerful.some((e) => e.id !== id) ? CHEERFUL_LIFT : 0
  const mentees = mentorships(portfolio.employees)
  const perks = benefitMorale(billedBenefits(portfolio))
  const teamLift = teamMorale(portfolio.employees, portfolio.level)
  return portfolio.employees.map((e) => {
    // Strain (overtime, lateness, a full calendar) is scaled by Dayanıklılık and the stamina traits (card.ts).
    const strain = -OVERTIME_PLANS[portfolio.overtime].morale + (anyLate ? -5 : 0) + (load > 100 ? -5 : load > BUSY_LOAD_PERCENT ? -2 : 0)
    // A calm month cheers people up to EASE_CEILING; past it only real perks (tea, benefits, a leader) move morale.
    const ease = e.morale >= EASE_CEILING ? 0 : (anyLate ? 0 : 2) + (load <= 70 ? 1 : 0)
    const bad = Math.round(strain * strainPercent(e) / 100) + ease + (e.trait === 'ambitious' ? -AMBITIOUS_DRIFT : 0)
    const card = traitEffect(e)
    const tea = brewLift(portfolio, TEA_PLANS[portfolio.tea].morale) * (card.teaTwice ? 2 : 1)
    // The card's lift (a leader, team players, the person's own traits) carries morale up to CARD_LIFT_CEILING, not past it.
    const lift = card.morale + teamLift(e)
    const good = tea + perks + (portfolio.capBonus > 0 ? 3 : 0) + cheerfulLift(e.id) + (mentees.has(e.id) ? MENTEE_MORALE : 0) + gearEffect(e.gear, month).morale + (lift > 0 && e.morale >= CARD_LIFT_CEILING ? 0 : lift)
    // Last month's mood fades toward the baseline while this month's conditions move it again.
    const recovery = Math.round((MORALE_BASELINE - e.morale) / 3)
    return { ...e, morale: clampMorale(e.morale + recovery + moraleShift(e.trait, bad) + good) }
  })
}

export function updateJourney(stats: JourneyStats, report: PortfolioReport, clients: readonly Pick<PortfolioClient, 'id' | 'since'>[]): JourneyStats {
  let { payrolls, longest } = stats
  for (const line of report.lines) {
    const entry = catalogEntry(line.clientId)!
    if (line.done === workloadFor(entry, line.payrolls)) payrolls += line.payrolls
    const client = clients.find((c) => c.id === line.clientId)
    const months = Math.max(1, report.month - (client?.since ?? report.month) + 1)
    if (!longest || months > longest.months) longest = { clientId: line.clientId, months }
  }
  return { ...stats, payrolls, longest }
}

export function journeyStats(pf: Pick<Portfolio, 'history' | 'clients' | 'journey'>): JourneyStats {
  if (pf.journey) return pf.journey
  const first = pf.history[0]?.month ?? 2
  const complete = first <= 2 && pf.history.every((report, index) => report.month === first + index)
  let stats: JourneyStats = { payrolls: 0, complete, longest: null }
  const joined = new Map<string, number>()
  let previous = 0
  for (const report of pf.history) {
    if (report.month !== previous + 1) joined.clear()
    const active = new Set(report.lines.map((line) => line.clientId))
    for (const id of joined.keys()) if (!active.has(id)) joined.delete(id)
    const clients = report.lines.map((line) => {
      const saved = pf.clients.find((c) => c.id === line.clientId && c.since !== undefined && c.since <= report.month)
      const since = saved?.since ?? joined.get(line.clientId) ?? report.month
      joined.set(line.clientId, since)
      return { id: line.clientId, since }
    })
    stats = updateJourney(stats, report, clients)
    for (const id of report.departed) joined.delete(id)
    previous = report.month
  }
  return stats
}

export function clientHistory(portfolio: Pick<Portfolio, 'history'>, client: PortfolioClient) {
  if (client.track) return client.track
  return portfolio.history.filter((report) => report.month >= (client.since ?? 1)).flatMap((report) => report.lines)
    .reduce((sum, line) => line.clientId === client.id ? { paid: sum.paid + line.paid, late: sum.late + Number(line.late) } : sum, { paid: 0, late: 0 })
}

export interface PayrollChange {
  id: string
  from: number
  to: number
}

/** Fresh month: payroll counts drift a little, full workloads, new offers. */
export function startMonth(portfolio: Portfolio, month: number, cash: number): { portfolio: Portfolio; changes: PayrollChange[] } {
  const firms = restoreRivalFirms(portfolio.late, portfolio.seed, month, portfolio.rivalOfferMonth)
  const rand = mulberry32((portfolio.seed * 31 + month * 7_654_321) >>> 0)
  const changes: PayrollChange[] = []
  const clients = portfolio.clients.map((client) => {
    const entry = catalogEntry(client.id)!
    const { min, max } = payrollRange(entry)
    let payrolls = client.payrolls
    if (rand() < 0.25) {
      const step = rand() < 0.5 ? -1 : 1
      const ceiling = payrolls > max ? clientPayrollMax(entry) : max
      payrolls = Math.min(ceiling, Math.max(min, payrolls + step * Math.max(1, Math.round(payrolls * 0.05))))
    }
    let since = client.since
    if (since === undefined) {
      since = month
      for (const report of [...portfolio.history].reverse()) {
        if (report.month !== since - 1 || !report.lines.some((line) => line.clientId === client.id) || report.departed.includes(client.id)) break
        since = report.month
      }
    }
    if (payrolls !== client.payrolls) changes.push({ id: client.id, from: client.payrolls, to: payrolls })
    return {
      ...client,
      payrolls,
      since,
      remaining: workloadFor(entry, payrolls),
      late: false,
      settled: false,
      paid: 0,
      asked: false,
    }
  })
  const january = isJanuary(month)
  const oldIndex = priceIndex(portfolio.seed, month - 1)
  const newIndex = priceIndex(portfolio.seed, month)
  const wage = minimumWage(newIndex)
  const employees = portfolio.employees.map((employee) => {
    const tenure = employee.tenure + 1
    const grows = employee.archetype === 'junior' && JUNIOR_GROWTH_MONTHS.includes(tenure)
    const summer = summerStart(month)
    const planned = month === summer && earnsLeave(tenure) ? summer + 2 : employee.leave?.month
    const { leave: _oldLeave, joinedWeek: _joined, ...person } = employee
    // January: every salary follows the year's inflation (the minimum wage rises with it).
    const salary = january ? januarySalary(employee.salary, salaryBand(employee.level, wagePercentOf(employee), wage), oldIndex, newIndex, portfolio.interim ?? 0) : employee.salary
    return { ...person, tenure, salary, capacity: grows ? employee.capacity + JUNIOR_GROWTH : employee.capacity,
      ...(planned !== undefined && planned + LEAVE_PARTS > month && { leave: { month: planned, active: onLeave(planned, month) } }) }
  })
  const dev = advanceDev(portfolio.dev)
  const intern = Math.max(0, portfolio.intern - 1)
  const ownPayroll = ownPayrollFor({ ...portfolio, employees, intern, dev })
  // F1: the month's new leads; the fairs, the marketing budget and the sales department bring the tail of the list.
  const labels = { fair: fairBonus(portfolio.late, month), marketing: marketingOffers(portfolio), sales: teamOffers(employees) + salesLeads({ employees }) }
  const fresh = offersFor(portfolio.seed, month, [...clients.map((client) => client.id), ...coolingOff(portfolio, month)], portfolio.reputation, portfolio.perks, portfolio.level, averageLoyalty(clients), labels.fair + labels.marketing + labels.sales, labels.marketing + labels.sales)
  const started: Portfolio = {
      ...portfolio,
      employees,
      // The intern whose İŞKUR programme ended this month start asks to stay: a fourth candidate.
      candidates: deryaPool(portfolio, month, candidatesFor(portfolio.seed, month, employees.map((e) => e.name), portfolio.level, portfolio.intern === 1, { reputation: portfolio.reputation }), employees.map((e) => e.name)),
      fair: undefined,
      nightCare: undefined,
      // Köksal Bey's advice runs out after its last month, or when he joins (castRules.ts).
      advisor: portfolio.advisor !== undefined && month <= portfolio.advisor && !portfolio.koksal ? portfolio.advisor : undefined,
      ownPayroll: ownPayroll > 0 ? ownPayroll : undefined,
      informal: portfolio.informal !== undefined && month <= portfolio.informal ? portfolio.informal : undefined,
      incentiveBan: portfolio.incentiveBan !== undefined && month <= portfolio.incentiveBan ? portfolio.incentiveBan : undefined,
      week: 1,
      clients,
      offerIds: fresh,
      collected: 0,
      prepaymentCash: undefined,
      creditFlow: undefined,
      oneOff: 0,
      capBonus: 0,
      tea: 0,
      overtime: 0,
      intern,
      dev,
      program: portfolio.program && !programDone(dev),
      late: { last: portfolio.late.last, firms: nextRivalFirms(firms, portfolio.seed, month, portfolio.level) },
      branch: portfolio.branch ? advanceBranch(portfolio.branch, portfolio.seed, month) : null,
      monthMod: calendarMod(month),
      event: null,
      weekMod: 0,
      crisisLoss: 0,
      riskBoost: calendarRisk(month),
      eventNet: 0,
      eventsThisMonth: 0,
      rivalDepartures: [],
      otherDepartures: undefined,
      interim: january ? undefined : portfolio.interim,
      moveWeek: undefined,
      monthUse: undefined,
      windfall: undefined,
      leavers: undefined,
      poolDraw: undefined,
      readvertised: undefined,
      secondIntern: intern > 0 ? portfolio.secondIntern : undefined,
      goals: goalsFor(portfolio.seed, month, clients.length, cash, portfolio.level),
  }
  return { changes, portfolio: { ...started, ...rollLeads(portfolio, started, month, fresh, labels) } }
}

// ---------------------------------------------------------------- level up
export interface UpgradeStatus {
  target: 2 | 3 | 4 | 5 | null // the office this one can grow into
  spec: OfficeSpec | null // at this year's prices
  advance: number // prepaid fees not yet earned: left out of the cash check
  clientsOk: boolean
  workloadOk: boolean
  cashOk: boolean
  onTimeOk: boolean
  reputationOk: boolean
  ready: boolean
}

export function upgradeStatus(portfolio: Portfolio, cash: number): UpgradeStatus {
  const target = portfolio.level >= 5 ? null : ((portfolio.level + 1) as 2 | 3 | 4 | 5)
  const month = portfolioMonth(portfolio)
  const spec = target ? officeAt(target, priceIndex(portfolio.seed, month), goodsIndex(portfolio.seed, month)) : null
  const last = portfolio.history[portfolio.history.length - 1]
  const clientsOk = spec !== null && portfolio.clients.length >= (spec.terms.clients ?? 0)
  const workloadOk = spec !== null && workloadOf(portfolio.clients) >= (spec.terms.sb ?? 0)
  const advance = unearnedPrepayments(portfolio)
  // E4: loans owed count against the cash term and an owned building (sold when moving) for it.
  const cashOk = spec !== null && cash - advance + netCredit(portfolio) >= spec.terms.cash
  const onTimeOk = target !== 2 || (last !== undefined && last.lines.length > 0 && last.lines.every((line) => !line.late))
  const reputationOk = spec !== null && portfolio.reputation >= spec.terms.reputation
  return { target, spec, advance, clientsOk, workloadOk, cashOk, onTimeOk, reputationOk, ready: target !== null && clientsOk && workloadOk && cashOk && onTimeOk && reputationOk }
}
