/**
 * Balance bots use the same decisions and month close as a player.
 * The short tests and the long report share this simulation.
 */
import { branchPrice, branchProblemPrice, computerPrice, latePrice, modulePrice, perkPrice, piecePrice, programPrice, teaPrice } from './prices'
import { START_LEVEL } from './crew'
import { priceIndex } from './inflation'
import { LICENCE, OFFICES, SB_FEE, employerCost } from './economy'
import { createInitialState, gameReducer, validateGameState, type CoreAction, type GameAction, type GameState } from './game'
import { WOMEN, YOUTH, disabledQuota, genderOf, incentiveStatus, isYoung, type Candidate } from './portfolio'
import { MAX_RAISE, averageLoyalty, capacityOf, catalogEntry, clientFee, clientWorkload, createPortfolio, hireSlots, monthCosts, newClient, payrollHeadcount, salaryTotal, upgradeStatus, weekPlan, type Portfolio, type PortfolioClient, type PortfolioReport } from './portfolio'
import { BRANCH_MIN_REPUTATION, managerCandidatesFor } from './branch'
import { LATE_ITEMS, inSeason, monthsUntil } from './lateGame'
import { marketPressure } from './rivals'
import { pendingRenewals } from './portfolio/renewal'
import { defaultEventChoice, renewalChoice } from './defaultChoices'
import { MODULE_IDS, devCandidatesFor, devPoints, devSalary, programDone } from './dev'
import { PIECE_IDS, PIECES, computerState, pieceState, type ComputerId } from './shop'
import { spendingStatus } from './portfolio/spending'
import { creditStatus } from './portfolio/credit'
import { minLoan } from './portfolio/creditRules'
import { projectedCash } from './forecast'
import { BENEFIT_RAMP_MONTHS, type BenefitId, type DocId } from './portfolio/spendingRules'
import { candidateValue, cardOf, rarityRank } from './portfolio/card'
import { PEOPLE_KASE } from './portfolio/recruiting'
import { botTable, signLead } from './sales/policy'
import { VISITOR_CARDS } from './portfolio/salesTable'
import { standVisitors } from './portfolio/salesTable'

function start(seed: number): GameState {
  const s = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return { ...s, portfolio: createPortfolio(seed, s.month, s.cash) }
}

export type Policy = (s: GameState) => CoreAction[]

const planState = (s: GameState, clients: PortfolioClient[]) => ({ ...s.portfolio!, clients })
const onTime = (pf: Portfolio) => weekPlan(pf).every((row) => !row.risk)

/** How a simulated player answers event cards: like the bots, or always the first ('a') or second ('b') choice. */
export type EventAnswer = 'bot' | 'a' | 'b'

/** Answers a waiting event card the way the bots do (also used by the screenshot scenarios). */
export function resolveAgenda(s: GameState, answer: EventAnswer = 'bot'): GameState {
  return s.portfolio!.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: answer === 'bot' ? defaultEventChoice(s) : answer }) : s
}

/** Answers due contract renewals the way the bots do (also used by the screenshot scenarios). */
export function renew(s: GameState, raises: boolean): GameState {
  const pf = s.portfolio!
  for (const client of pendingRenewals(pf, s.month)) {
    s = gameReducer(s, { type: 'RENEW_CONTRACT', clientId: client.id, choice: renewalChoice(pf, client, raises) })
  }
  return s
}

function workMonth(s: GameState, answer: EventAnswer = 'bot', onWeek?: (s: GameState) => void): GameState {
  for (let w = 0; w < 4; w += 1) {
    const answered = resolveAgenda(s, answer)
    onWeek?.(answered)
    s = gameReducer(answered, { type: 'WORK_WEEK' })
  }
  const check = validateGameState(s)
  if (!check.ok) throw new Error(`Invalid state for seed ${s.portfolio!.seed} in month ${s.month}: ${check.reason}`)
  return s
}

function payrollReserve(s: GameState): number {
  const costs = monthCosts(s.portfolio!, s.month)
  return costs.salary + costs.sgk + costs.rent + costs.founder
}

type Style = 'careful' | 'investor' | 'grinder' | 'managed'

/** The managed player's E5 spending; the spending report switches it off to compare offices with and without one item. */
export const botSpending = { on: true, skip: new Set<string>(), certBudget: 0.1 }
/** The managed player's E4 credit use; the credit report switches it off to measure the bot without it. */
export const botCredit = { on: true }
/** Months of payroll and rent the managed player keeps before paying loans down early. */
const BOT_REPAY_RESERVE = 6

/** The managed player adds a benefit while the team's average morale is below this. */
export const BENEFIT_MOOD = { value: 75 }

/** How a player handles fees in January: `realAsk` false never asks above inflation; `catchUpShare` below 1 forgets some clients. */
export interface FeeHabits { realAsk?: boolean; catchUpShare?: number }

function growthPolicy(style: Style, habits: FeeHabits = {}): Policy {
  const raises = style === 'managed'
  return (initial) => {
    let s = initial
    const actions: CoreAction[] = []
    const office = () => s.portfolio!
    const act = (action: CoreAction) => {
      const next = gameReducer(s, action)
      if (next.portfolio === s.portfolio) return
      s = next
      actions.push(action)
    }

    // The opportunity card (a closing office's clients for a few months of their fees): the managed player takes it
    // when the cash keeps three months of payroll after the price; the others let it lapse like the default.
    const card = office().event
    if (card?.id === 'opportunity') act({ type: 'RESOLVE_EVENT', choice: raises && botSpending.on && !botSpending.skip.has('opportunity') && s.cash >= card.amount + payrollReserve(s) * 3 ? 'a' : 'b' })

    if (upgradeStatus(office(), s.cash).ready) act({ type: 'UPGRADE_OFFICE' })
    const level = office().level

    if (s.month % 12 === 1) {
      const clients = office().clients
      for (const [i, client] of clients.entries()) {
        // Every working player catches fees up to this year's prices; the managed style asks happy clients for a little more.
        if (habits.catchUpShare !== undefined && (i + 0.5) / clients.length > habits.catchUpShare) continue
        const ask = raises && habits.realAsk !== false && client.loyalty >= 75 && client.raise + 5 <= MAX_RAISE ? 5 : 0
        act({ type: 'NEGOTIATE', clientId: client.id, ask })
      }
    }

    if (level >= 2 && s.month % 12 === 6) {
      // Stagger summer leave; the default month would put the whole experienced team out together.
      const planned = office().employees.filter((e) => e.leave?.month === s.month + 2)
      for (const [i, employee] of planned.entries()) {
        if (i % 3 !== 2) act({ type: 'PLAN_LEAVE', employeeId: employee.id, month: s.month + i % 3 })
      }
    }

    if (raises && level >= 2 && office().employees.length >= 2 && s.cash > payrollReserve(s) * 2) {
      const pf = office()
      const mood = pf.employees.reduce((sum, e) => sum + e.morale, 0) / pf.employees.length
      if (!pf.tekir && mood < 70) act({ type: 'HIRE_TEKIR', kase: PEOPLE_KASE.tekir })
      if (office().tekir && mood < 75) {
        const tea = mood < 65 ? 2 : 1
        if (s.cash > teaPrice(office(), s.month, tea) + payrollReserve(s)) act({ type: 'SET_TEA', level: tea })
      }
    }
    const reserve = payrollReserve(s)
    const laptop: ComputerId = style === 'careful' || s.cash < reserve * 2 ? 'used' : 'new'
    for (const employee of office().employees) {
      const condition = computerState(employee.gear, s.month)
      if ((condition === 'missing' || condition === 'worn') && s.cash >= reserve + computerPrice(office(), s.month, laptop)) {
        act({ type: 'BUY_COMPUTER', person: employee.id, computer: laptop })
      }
    }

    const team = office().employees
    if (raises && level >= 4 && team.length > 12 && team.reduce((sum, e) => sum + e.morale, 0) >= team.length * 60) {
      act({ type: 'SET_OVERTIME', level: 1 })
    }
    if (raises && level >= 3 && s.cash > reserve * 2) act({ type: 'HAPPY_HOUR' })
    // Offers are valued at this year's list prices, as the contract would be signed.
    const offers = office().offerIds.map((id) => newClient(catalogEntry(id)!, s.month, false, priceIndex(office().seed, s.month)))
      .sort((a, b) => (level === 1 ? 1 : -1) * (clientWorkload(a) - clientWorkload(b)))
    if (level >= 2 && !programDone(office().dev)) {
      const pf = office()
      const base = capacityOf({ ...pf, program: false })
      const load = pf.clients.reduce((sum, c) => sum + clientWorkload(c), 0)
      const demand = load + offers.reduce((sum, c) => sum + clientWorkload(c), 0)
      const extra = Math.min(capacityOf({ ...pf, program: true }) - base, Math.max(0, demand - base * 0.9))
      const on = extra * SB_FEE > payrollHeadcount(pf) * LICENCE.program
      if (on !== pf.program) act({ type: 'SET_PROGRAM', on })
    }

    const fits = (clients: PortfolioClient[]) => {
      if (style !== 'grinder') {
        const pf = planState(s, clients)
        // Keep a small buffer for payroll changes and events after week one.
        const buffer = clients === office().clients ? 0 : level === 1 ? 1 : 3
        return onTime({ ...pf, capBonus: pf.capBonus - buffer })
      }
      return clients.reduce((sum, c) => sum + clientWorkload(c), 0) <= capacityOf(office()) * 1.4
    }

    const hire = (client: PortfolioClient | undefined, roster: PortfolioClient[]) => {
      const before = s
      const firstAction = actions.length
      let rooms = hireSlots(office())
      while (!fits(roster) && rooms > 0) {
        const pf = office()
        const helper = raises ? incentiveHire(pf, s.month) : undefined
        if (helper && level >= 3) {
          // A disabled job seeker or the İŞKUR graduate: the state pays their employer premium.
          if (s.cash < computerPrice(pf, s.month, laptop) + employerCost(helper.salary) + reserve * 0.65) break
          act({ type: 'HIRE_EMPLOYEE', candidateId: helper.id, computer: laptop })
          rooms -= 1
        } else if (level === 2) {
          const candidate = raises ? preferQualifying(pf, s.month, [...pf.candidates].filter((c) => c.archetype !== 'tired'))
            : [...pf.candidates].filter((c) => c.archetype !== 'tired').sort((a, b) => b.capacity - a.capacity)[0]
          // Keep three places for seniors: otherwise the 1,200 sb move gate can be out of reach.
          if (!candidate || (START_LEVEL[candidate.archetype] < 3 && pf.employees.some((e) => e.level < 3))) break
          if (s.cash < computerPrice(pf, s.month, laptop) + employerCost(candidate.salary) + reserve * 0.35) break
          act({ type: 'HIRE_EMPLOYEE', candidateId: candidate.id, computer: laptop })
          rooms -= 1
        } else if (raises && cardPick(pf, s.month)) {
          // E1: the managed player reads the cards: a rare or better pool candidate worth more than their cost first.
          const candidate = cardPick(pf, s.month)!
          if (s.cash < computerPrice(pf, s.month, laptop) + employerCost(candidate.salary) + reserve * 0.65) break
          act({ type: 'HIRE_EMPLOYEE', candidateId: candidate.id, computer: laptop })
          rooms -= 1
        } else {
          const gap = roster.reduce((sum, c) => sum + clientWorkload(c), 0) - capacityOf(pf) * 0.88
          const seniority = level >= 4 && rooms < OFFICES[level].people / 4 ? 5 : level >= 4 || rooms < 12 ? 3 : 2
          const count = Math.max(1, Math.min(rooms, Math.ceil(gap / (seniority === 5 ? 500 : seniority === 3 ? 350 : 240))))
          if (s.cash < reserve * 0.65 + computerPrice(pf, s.month, laptop) * count) break
          act({ type: 'HIRE_BULK', level: seniority, count, computer: laptop })
          rooms -= count
        }
      }
      const addedPayroll = employerCost(salaryTotal(office()) - salaryTotal(before.portfolio!))
      if (!fits(roster) || (level >= 3 && client && clientFee(client) < addedPayroll * 0.9) || s.cash + roster.reduce((sum, c) => sum + clientFee(c), 0) < addedPayroll) {
        s = before
        actions.length = firstAction
      }
    }

    if (level >= 2 && !fits(office().clients)) {
      // Keep existing contracts during a one-month capacity shortfall.
      if (onTime({ ...office(), overtime: 1 })) act({ type: 'SET_OVERTIME', level: 1 })
      else if (onTime({ ...office(), overtime: 2 })) act({ type: 'SET_OVERTIME', level: 2 })
      else {
        hire(undefined, office().clients)
        // Renegotiate the smallest possible share of an overbooked calendar before it costs the whole roster.
        while (!fits(office().clients) && office().clients.length > 1) {
          const late = weekPlan(office()).find((row) => row.risk)
          if (!late) break
          const bottleneck = office().clients.filter((client) => catalogEntry(client.id)!.deadline <= late.week)
            .sort((a, b) => clientWorkload(a) - clientWorkload(b))[0]
          if (!bottleneck) break
          act({ type: 'DROP_CLIENT', clientId: bottleneck.id })
        }
      }
    }
    for (const client of offers) {
      // No client-count limit: like a player, take any offer the team can deliver, hiring for it when cash allows.
      const roster = [...office().clients, client]
      if (level >= 2 && !fits(roster)) hire(client, roster)
      if (!fits(roster)) continue
      // F1: the table, the tender envelope or the quick path (src/sales/policy.ts).
      const signed = signLead(s, client.id)
      s = signed.state
      actions.push(...signed.actions)
    }

    if (level === 1 && office().clients.length >= 8 && s.month > 5) {
      // Replace a low-yield contract with a larger one when the delivery calendar allows it.
      for (const client of [...offers].reverse()) {
        if (!office().offerIds.includes(client.id)) continue
        const smallest = [...office().clients].sort((a, b) => clientFee(a) - clientFee(b))[0]
        if (clientFee(client) <= clientFee(smallest) * 1.3) break
        if (fits([...office().clients.filter((c) => c !== smallest), client])) {
          act({ type: 'DROP_CLIENT', clientId: smallest.id })
          act({ type: 'ACCEPT_OFFER', offerId: client.id })
        }
      }
    }

    // The disabled quota (50+ people): fill it from the İŞKUR list even without a capacity need, the fine costs more.
    const quotaHire = raises ? office().candidates.find((c) => c.disabled) : undefined
    if (quotaHire && hireSlots(office()) > 0 && office().employees.filter((e) => e.disabled).length < disabledQuota(office().employees.length + 1) &&
        s.cash > reserve + computerPrice(office(), s.month, laptop) + employerCost(quotaHire.salary)) {
      act({ type: 'HIRE_EMPLOYEE', candidateId: quotaHire.id, computer: laptop })
    }

    if (style !== 'careful' && level >= 3 && s.cash > perkPrice(office(), s.month, 'sales') + payrollReserve(s) * 3 && !office().perks.includes('sales')) {
      act({ type: 'BUY_PERK', perkId: 'sales' })
    }
    if (raises && level >= 2 && payrollHeadcount(office()) >= OFFICES[level].people * 0.85 && s.cash > payrollReserve(s) * 3) {
      const budget = payrollReserve(s) * 0.15
      const cashBefore = s.cash
      for (const employee of office().employees) {
        for (const piece of PIECE_IDS) {
          if (PIECES[piece].capacityPercent > 0 && pieceState(employee.gear, piece, s.month) !== 'active' && cashBefore - s.cash + piecePrice(office(), s.month, piece) <= budget) {
            act({ type: 'BUY_PIECE', person: employee.id, piece })
          }
        }
      }
    }
    if (raises && level >= 2 && botSpending.on) spendWell()
    if (raises && botCredit.on) borrowWell()
    return actions

    /**
     * E4, read off the credit panel: KOSGEB's interest-free money when it is offered; a short KOBİ loan instead of
     * the dearer overdraft when the month would close in the red; loans paid down once the cash is comfortable.
     */
    function borrowWell() {
      const reserve = payrollReserve(s)
      let status = creditStatus(office(), s.month, s.cash)
      const kosgeb = status.products.find((p) => p.id === 'kosgeb')!
      if (kosgeb.available && kosgeb.limit > 0) act({ type: 'TAKE_LOAN', product: 'kosgeb', amount: kosgeb.limit })
      const short = -projectedCash(s)
      const kobi = status.products.find((p) => p.id === 'kobi')!
      if (short > 0 && kobi.available) {
        const amount = Math.min(kobi.limit, short + Math.round(reserve / 2))
        if (amount >= minLoan(office().seed, s.month)) act({ type: 'TAKE_LOAN', product: 'kobi', amount, months: 12 })
      }
      status = creditStatus(office(), s.month, s.cash)
      for (const loan of [...status.loans].filter((l) => l.rate > 0 && l.grace === 0).sort((a, b) => b.rate - a.rate)) {
        const spare = Math.min(s.cash, projectedCash(s)) - reserve * BOT_REPAY_RESERVE
        if (spare <= 0) break
        act({ type: 'REPAY_LOAN', loanId: loan.id, amount: Math.min(spare, loan.balance) })
      }
    }

    /** E5 spending, read off the same spending panel a player sees: whatever pays back inside its window while the cash keeps a reserve. */
    function spendWell() {
      const reserve = payrollReserve(s)
      const pf = office()
      const capacity = capacityOf(pf)
      const load = capacity > 0 ? pf.clients.reduce((sum, c) => sum + clientWorkload(c), 0) / capacity : 1
      let status = spendingStatus(pf, s.month, s.cash)
      const team = pf.employees
      const mood = team.length ? team.reduce((sum, e) => sum + e.morale, 0) / team.length : 100
      // Like equipment: output purchases only once the desks are nearly full. Until then hiring is the cheaper capacity.
      const full = payrollHeadcount(pf) >= OFFICES[level].people * 0.85
      // Marketing only while there is room for more clients; the largest step that pays back within a year.
      const step = load < 0.8 && s.cash > reserve * 3
        ? Math.max(0, ...status.marketing.filter((row) => row.payback !== null && row.payback <= 12).map((row) => row.step))
        : 0
      if (!botSpending.skip.has('marketing') && step !== (pf.marketing ?? 0)) act({ type: 'SET_MARKETING', step })
      for (const row of status.rows) {
        if (row.category !== 'benefit' || botSpending.skip.has('benefit')) continue
        // Benefits are first a morale tool: added while the team's mood needs it and the benefit pays back.
        // One at a time: the next only after the last one has built up (BENEFIT_RAMP_MONTHS) and the mood still asks for it.
        const settled = Object.values(office().benefits ?? {}).every((since) => s.month - since >= BENEFIT_RAMP_MONTHS)
        if (!row.active && row.available && full && settled && mood < BENEFIT_MOOD.value && load > 0.7 && row.payback !== null && row.payback <= 5.5 && s.cash > reserve * 3) act({ type: 'SET_BENEFIT', benefit: row.id as BenefitId, on: true })
        else if (row.active && s.cash < reserve) act({ type: 'SET_BENEFIT', benefit: row.id as BenefitId, on: false })
      }
      status = spendingStatus(office(), s.month, s.cash)
      if (full && s.cash > reserve * 3 && !botSpending.skip.has('certificate')) {
        const budget = reserve * botSpending.certBudget
        const before = s.cash
        const cells = status.certificates.filter((cell) => cell.available && cell.payback !== null && cell.payback <= 10).sort((a, b) => a.payback! - b.payback!)
        for (const cell of cells) if (before - s.cash + cell.price <= budget) act({ type: 'BUY_CERTIFICATE', employeeId: cell.employeeId, cert: cell.cert })
      }
      for (const row of spendingStatus(office(), s.month, s.cash).rows) {
        if (!row.available || row.payback === null || row.payback > 24 || botSpending.skip.has(row.category)) continue
        if (row.category === 'reputation' && s.cash > row.price + reserve * 3) act({ type: 'BUY_LATE', itemId: row.id })
        if (row.category === 'document' && s.cash > row.price + reserve * 2) act({ type: 'BUY_DOCUMENT', doc: row.id as DocId })
      }
    }
  }
}

/**
 * How a sensible player reads the incentive panel when hiring on the second floor: among the candidates whose
 * capacity is within 5% of the best, the one that moves a short incentive condition (a woman while the women's
 * incentive is short, someone young while the youth incentive is short).
 */
function preferQualifying(pf: Portfolio, month: number, pool: Candidate[]): Candidate | undefined {
  // E1: the card decides what a candidate is worth (capacity, error and wage together), not the capacity alone.
  const value = (c: Candidate) => candidateValue(c, pf, month)
  const best = Math.max(...pool.map(value))
  const team = pf.employees
  const women = team.filter((e) => genderOf(e) === 'f').length
  const young = team.filter((e) => isYoung(e, month)).length
  const helps = (c: Candidate) =>
    Number(genderOf(c) === 'f' && (women < WOMEN.min || women * 100 < WOMEN.sharePercent * (team.length + 1))) +
    Number(isYoung(c, month) && young < YOUTH.min)
  return pool.filter((c) => value(c) >= best - Math.abs(best) * 0.05).sort((a, b) => helps(b) - helps(a) || value(b) - value(a))[0]
}

/** From the third floor: the best rare-or-better pool candidate who earns more than they cost (E1 cards). */
function cardPick(pf: Portfolio, month: number): Candidate | undefined {
  return pf.candidates
    .filter((c) => c.archetype !== 'tired' && rarityRank(cardOf(c).rarity) >= 1 && candidateValue(c, pf, month) > 0)
    .sort((a, b) => candidateValue(b, pf, month) - candidateValue(a, pf, month))[0]
}

/** From the third floor: a pool candidate the state pays the premium for (disabled, or the İŞKUR graduate). */
function incentiveHire(pf: Portfolio, month: number): Candidate | undefined {
  return incentiveStatus(pf, month).prerequisites ? pf.candidates.find((c) => c.disabled || c.iskur) : undefined
}

export const policies: Record<'idle' | Style, Policy> = {
  idle: () => [],
  careful: growthPolicy('careful'),
  investor: growthPolicy('investor'),
  grinder: growthPolicy('grinder'),
  managed: growthPolicy('managed'),
}

function applyPolicy(s: GameState, policy: Policy, answer: EventAnswer = 'bot'): GameState {
  // The opportunity card waits for the policy (growthPolicy answers it); a policy that ignores it gets the default in the week.
  const agenda = answer === 'bot' && s.portfolio!.event?.id === 'opportunity' ? s : resolveAgenda(s, answer)
  const ready = renew(agenda, policy !== policies.idle && policy !== policies.grinder && policy !== policies.careful)
  return policy(ready).reduce(gameReducer, ready)
}

export function play(policy: Policy, seed: number, months: number, answer: EventAnswer = 'bot') {
  let s = start(seed)
  let level2At = 0
  let level3At = 0
  let low = s.cash
  let moodSum = 0
  let moodCount = 0
  let sad = 0
  let tea = 0
  let offers = 0
  let events = 0
  for (let m = 0; m < months; m += 1) {
    offers += s.portfolio!.offerIds.length
    s = applyPolicy(s, policy, answer)
    if (s.portfolio!.tea > 0) tea += 1
    if (!level2At && s.portfolio!.level >= 2) level2At = s.month
    if (!level3At && s.portfolio!.level === 3) level3At = s.month
    s = workMonth(s, answer)
    low = Math.min(low, s.cash)
    events += s.portfolio!.eventsThisMonth
    for (const e of s.portfolio!.employees) { moodSum += e.morale; moodCount += 1; if (e.morale < 40) sad += 1 }
    s = gameReducer(s, { type: 'NEXT_MONTH' })
  }
  const { clients, employees } = s.portfolio!
  const endingMood = employees.length ? employees.reduce((sum, e) => sum + e.morale, 0) / employees.length : -1
  return {
    restructured: s.portfolio!.restructuring?.count ?? 0, cash: s.cash, level2At, level3At, low, rep: s.portfolio!.reputation, clients: clients.length,
    endingMood, mood: moodCount ? moodSum / moodCount : -1, sadShare: moodCount ? sad / moodCount : 0, teaMonths: tea, offersPerMonth: offers / Math.max(1, months), eventsPerMonth: events / Math.max(1, months), achievements: s.portfolio!.milestones.length,
    raise: clients.length ? clients.reduce((n, c) => n + c.raise, 0) / clients.length : 0, loyalty: averageLoyalty(clients),
  }
}

export const quantile = (values: number[], fraction: number) => {
  const sorted = [...values].sort((a, b) => a - b)
  const index = (sorted.length - 1) * fraction
  const low = Math.floor(index)
  return sorted[low] + (sorted[Math.ceil(index)] - sorted[low]) * (index - low)
}
export const median = (values: number[]) => quantile(values, 0.5)
export const say = (text: string) => (globalThis as unknown as { process: { stderr: { write(s: string): void } } }).process.stderr.write(text + '\n')

/** Long game: when do players reach the top floors, and does the software office pay off? */
/** The managed player with the software office on the fifth floor. */
const devsOn = (base: Policy): Policy => (s) => {
  const pf = s.portfolio!
  const out: GameAction[] = []
  if (pf.level >= 5) {
    const reserve = payrollReserve(s)
    const nextModule = MODULE_IDS.find((id) => !pf.dev.modules.includes(id))
    const building = !programDone(pf.dev) || nextModule !== undefined
    if (building && pf.dev.team.length < 3 && s.cash > reserve) {
      const candidates = devCandidatesFor(pf.seed, s.month, pf.dev.team.map((d) => d.id))
      const best = candidates.sort((a, b) => devPoints(b) - devPoints(a) || devSalary(a) - devSalary(b))[0]
      if (best) out.push({ type: 'HIRE_DEV', candidateId: best.id })
    }
    if (programDone(pf.dev) && !pf.dev.module) {
      if (nextModule && s.cash > modulePrice(pf, s.month, nextModule) + reserve) out.push({ type: 'START_MODULE', moduleId: nextModule })
      if (!nextModule) for (const dev of pf.dev.team) out.push({ type: 'FIRE_DEV', devId: dev.id })
    }
    if (!pf.dev.started && pf.dev.team.length >= 2 && s.cash > programPrice(pf, s.month) + reserve) out.push({ type: 'START_PROGRAM' })
  }
  return [...base(s), ...out]
}
export const withDevs: Policy = devsOn(growthPolicy('managed'))

/**
 * The smart bot that buys its office building on floors 4 and 5 with an investment loan (fixed rate) as soon as the
 * cash keeps three months of payroll and rent after the down payment and the deed fee.
 */
export const withBuilding: Policy = (s) => {
  const out = withDevs(s)
  const pf = s.portfolio!
  const offer = creditStatus(pf, s.month, s.cash).building
  if (offer && offer.available && s.cash >= offer.downPayment + offer.fee + payrollReserve(s) * 3) out.push({ type: 'BUY_BUILDING', financing: 'loan' })
  return out
}
/** The smart bot with other January fee habits (structural fee-lag checks). */
export const withHabits = (habits: FeeHabits): Policy => devsOn(growthPolicy('managed', habits))

export const withLate: Policy = (s) => {
  const pf = s.portfolio!
  const out = withBranch(s)
  let cash = s.cash
  const reserve = upgradeStatus(pf, cash).spec?.terms.cash ?? payrollReserve(s)
  for (const item of LATE_ITEMS) {
    if (pf.level < item.level || monthsUntil(pf.late, item, s.month) > 0 || !inSeason(item, s.month)) continue
    if (item.kind === 'rival' && marketPressure(pf.late) < 30) continue
    if (item.kind === 'party' && pf.employees.length === 0) continue
    if (cash >= latePrice(pf, s.month, item) + reserve) {
      out.push({ type: 'BUY_LATE', itemId: item.id })
      cash -= latePrice(pf, s.month, item)
      // F1: at the fair the bot hands its card to every HR manager and boss on the smallest stand (never to the spy).
      if (item.kind === 'fair' && botTable.mode !== 'never') {
        const visitors = standVisitors(pf.seed, s.month, item.id, 0)
        out.push({ type: 'FAIR_STAND', fairId: item.id, size: 0, taps: visitors.flatMap((v, i) => VISITOR_CARDS[v] > 0 ? [i] : []) })
      }
    }
  }
  return out
}

export const withBranch: Policy = (s) => {
  const pf = s.portfolio!
  const out = withDevs(s)
  const reserve = payrollReserve(s)
  if (pf.level >= 5 && !pf.branch && pf.reputation >= BRANCH_MIN_REPUTATION && s.cash >= branchPrice(pf, s.month) + reserve) {
    const best = [...managerCandidatesFor(pf.seed, s.month)].sort((a, b) => b.level - a.level)[0]
    if (best) out.push({ type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: best.id })
  }
  if (pf.branch?.problem && s.cash > branchProblemPrice(pf, s.month, pf.branch.problem) + reserve) out.push({ type: 'FIX_BRANCH' })
  return out
}

export function playLong(policy: Policy, seed: number, months: number, observe?: (state: GameState, report: PortfolioReport) => void) {
  let s = start(seed)
  const at = { 2: 0, 3: 0, 4: 0, 5: 0 } as Record<number, number>
  let programAt = 0
  let low = s.cash
  let restructuredAt = 0
  for (let m = 0; m < months; m += 1) {
    s = applyPolicy(s, policy)
    for (const l of [2, 3, 4, 5]) if (!at[l] && s.portfolio!.level >= l) at[l] = s.month
    if (!programAt && programDone(s.portfolio!.dev)) programAt = s.month
    s = workMonth(s)
    observe?.(s, s.portfolio!.history.at(-1)!)
    low = Math.min(low, s.cash)
    s = gameReducer(s, { type: 'NEXT_MONTH' })
    if (!restructuredAt && s.portfolio!.restructuring) restructuredAt = s.month
  }
  return { restructuredAt, restructurings: s.portfolio!.restructuring?.count ?? 0, at, programAt, low, loyalty: averageLoyalty(s.portfolio!.clients), rival: marketPressure(s.portfolio!.late), branchNet: s.portfolio!.branch ? 1 : 0, cash: s.cash, level: s.portfolio!.level, devs: s.portfolio!.dev.team.length, reputation: s.portfolio!.reputation }
}

/** A new game after the guided month, as every bot starts it. */
export const startGame = start

/** One played month from the start of a month: the policy, four weeks with the bots' answers, the close. `onWeek` sees each week's state before it is worked (this month's leavers live only until the close). */
export function playMonth(s: GameState, policy: Policy, onWeek?: (s: GameState) => void): GameState {
  return gameReducer(workMonth(applyPolicy(s, policy), 'bot', onWeek), { type: 'NEXT_MONTH' })
}

/** play() for the guard rails: several checks replay the same policy, seed and length, so each game is played once. */
const played = new WeakMap<Policy, Map<string, ReturnType<typeof play>>>()
export function playOnce(policy: Policy, seed: number, months: number, answer: EventAnswer = 'bot'): ReturnType<typeof play> {
  let games = played.get(policy)
  if (!games) { games = new Map(); played.set(policy, games) }
  const key = `${seed}:${months}:${answer}`
  let result = games.get(key)
  if (!result) { result = play(policy, seed, months, answer); games.set(key, result) }
  return result
}

/** Seeds for the printed report; BALANCE_SEEDS=8 npm run balance gives a quicker look. */
export function reportSeeds(fallback: number, step = 37): number[] {
  const env = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.BALANCE_SEEDS
  const n = Number(env)
  const count = Number.isSafeInteger(n) && n > 0 ? n : fallback
  return Array.from({ length: count }, (_, i) => i * step + 5)
}
