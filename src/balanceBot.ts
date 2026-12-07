import { OFFICES, employerCost } from './economy'
/**
 * Balance bots: simple players that use the same actions as the real player. The guard-rail tests
 * (balance.test.ts) and the long printed report (balance.report.ts, `npm run balance`) both play them.
 */
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { isBankrupt, hireSlots, MAX_RAISE, averageLoyalty, catalogEntry, clientWorkload, createPortfolio, capacityOf, founderCapacity, workloadFor } from './portfolio'
import { BRANCH_COST, PROBLEMS, managerCandidatesFor } from './branch'
import { LATE_ITEMS, inSeason, monthsUntil } from './lateGame'
import { marketPressure } from './rivals'
import { pendingRenewals, renewalOffer } from './portfolio/renewal'
import { MODULES, MODULE_IDS, PROGRAM_COST, devCandidatesFor, devSalary, programDone } from './dev'
import { COMPUTERS, PIECES, PERKS, PERK_IDS, computerState, founderCourseCost, recommendedItem, type ComputerId, type PersonGear } from './shop'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function start(seed: number): GameState {
  const s = run(
    createInitialState(),
    { type: 'ACCEPT_CLIENT' },
  )
  return { ...s, portfolio: createPortfolio(seed, s.month, s.cash) }
}

const week = (s: GameState): GameState => {
  let r = s.portfolio?.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'a' }) : s
  const portfolio = r.portfolio
  if (portfolio) {
    for (const client of pendingRenewals(portfolio, r.month)) {
      r = gameReducer(r, { type: 'RENEW_CONTRACT', clientId: client.id, choice: renewalOffer(portfolio, client).rival ? 'match' : 'keep' })
    }
  }
  return gameReducer(r, { type: 'WORK_WEEK' })
}

export type Policy = (s: GameState) => GameAction[]

/** A used laptop when cash is tight, a new one when it is not; none when even a used one would eat the buffer. */
const computerFor = (cash: number): ComputerId => cash >= COMPUTERS.new.cost + 1_000_000 ? 'new' : cash >= COMPUTERS.used.cost + 500_000 ? 'used' : 'none'

/** Hires into available office space when there is work and cash for a computer and the first month. */
const staff = (s: GameState, pick: (c: NonNullable<GameState['portfolio']>['candidates'][number]) => number): GameAction[] => {
  const pf = s.portfolio!
  const out: GameAction[] = []
  let cash = s.cash
  if (pf.level >= 2) {
    // People who came without a computer (or whose laptop wore out) get one as soon as cash allows.
    for (const e of pf.employees) {
      if (computerState(e.gear, s.month) !== 'missing' && computerState(e.gear, s.month) !== 'worn') continue
      const computer = computerFor(cash)
      if (computer === 'none') break
      out.push({ type: 'BUY_COMPUTER', person: e.id, computer })
      cash -= COMPUTERS[computer].cost
    }
  }
  if (pf.level < 2 || hireSlots(pf) === 0) return out
  const best = [...pf.candidates].sort((a, b) => pick(b) - pick(a))[0]
  if (!best) return out
  const computer = computerFor(cash)
  const usefulLoad = pf.clients.reduce((sum, client) => sum + clientWorkload(client), 0) +
    pf.offerIds.reduce((sum, id) => sum + clientWorkload(catalogEntry(id)!), 0)
  if (computer !== 'none' && cash >= COMPUTERS[computer].cost + employerCost(best.salary) && usefulLoad > capacityOf(pf)) {
    out.push({ type: 'HIRE_EMPLOYEE', candidateId: best.id, computer })
  }
  return out
}

const fill = (s: GameState, target: number): GameAction[] => {
  const pf = s.portfolio!
  let load = pf.clients.reduce((n, c) => n + clientWorkload(c), 0)
  const cap = capacityOf(pf)
  const out: GameAction[] = []
  for (const id of [...pf.offerIds].sort((a, b) => workloadFor(catalogEntry(a)!, catalogEntry(a)!.payrolls) - workloadFor(catalogEntry(b)!, catalogEntry(b)!.payrolls))) {
    const w = workloadFor(catalogEntry(id)!, catalogEntry(id)!.payrolls)
    if (load + w <= cap * target) { out.push({ type: 'ACCEPT_OFFER', offerId: id }); load += w }
  }
  return out
}

const shop = (s: GameState, buffer: number): GameAction[] => {
  const pf = s.portfolio!
  const out: GameAction[] = []
  let cash = s.cash
  const buy = (action: GameAction, cost: number) => { if (cash >= cost + buffer) { out.push(action); cash -= cost } }
  if (pf.level >= 2) {
    // Piece by piece, whatever pays itself back fastest for each person while the cash (minus the buffer) lasts.
    const people: { id: string; capacity: number; gear: PersonGear }[] = [{ id: 'founder', capacity: founderCapacity(pf), gear: pf.founderGear }, ...pf.employees.map((e) => ({ id: e.id, capacity: e.capacity, gear: e.gear }))]
    for (const person of people) {
      let gear = person.gear
      for (let i = 0; i < 6; i += 1) {
        const item = recommendedItem(gear, person.capacity, cash - buffer, s.month)
        if (item === null) break
        if (item === 'computer') {
          if (person.id === 'founder') break
          const computer = cash - buffer >= COMPUTERS.new.cost ? 'new' : 'used'
          buy({ type: 'BUY_COMPUTER', person: person.id, computer }, COMPUTERS[computer].cost)
          gear = { ...gear, computer, computerMonth: s.month }
        } else {
          buy({ type: 'BUY_PIECE', person: person.id, piece: item }, PIECES[item].cost)
          gear = { ...gear, pieces: { ...gear.pieces, [item]: s.month } }
        }
      }
    }
  }
  for (const id of PERK_IDS) {
    const perk = PERKS[id]
    if (!pf.perks.includes(id) && pf.level >= perk.level) buy({ type: 'BUY_PERK', perkId: id }, perk.cost)
  }
  if (pf.founderTrainings < 3 && cash >= founderCourseCost(pf.founderTrainings) + buffer) out.push({ type: 'TRAIN', target: 'founder' })
  return out
}

export const policies: Record<string, Policy> = {
  idle: () => [],
  careful: (s) => {
    return [{ type: 'UPGRADE_OFFICE' }, ...staff(s, (c) => c.capacity / c.salary), ...fill(s, 0.95)]
  },
  investor: (s) => {
    return [{ type: 'UPGRADE_OFFICE' }, ...staff(s, (c) => c.capacity / c.salary), ...shop(s, 1_500_000), ...fill(s, 0.95)]
  },
  /** Pushes the team past its limit: no tea, no raise talks, always full to the brim. */
  grinder: (s) => {
    return [{ type: 'UPGRADE_OFFICE' }, ...staff(s, (c) => c.capacity / c.salary), ...shop(s, 1_500_000), ...fill(s, 1.4)]
  },
  /** The investor who also looks after people: trait-aware hiring, Tekir Abi, tea breaks and January raise talks. */
  managed: (s) => {
    const pf = s.portfolio!
    const score = (c: (typeof pf.candidates)[number]) => (c.capacity / c.salary) * (c.trait === 'fast' ? 0.9 : c.trait === 'cheerful' || c.trait === 'steady' ? 1.05 : 1)
    const out: GameAction[] = [{ type: 'UPGRADE_OFFICE' }, ...staff(s, score)]
    if (pf.level >= 2 && !pf.tekin && s.cash > 1_000_000) out.push({ type: 'HIRE_TEKIN' })
    if (pf.tekin && pf.employees.length > 0) {
      const mood = pf.employees.reduce((n, e) => n + e.morale, 0) / pf.employees.length
      if (mood < 50) out.push({ type: 'SET_TEA', level: 2 })
      else if (mood < 68) out.push({ type: 'SET_TEA', level: 1 })
    }
    if (s.month % 12 === 1) {
      for (const c of pf.clients) {
        if (c.raise + 10 <= MAX_RAISE && c.loyalty >= 60) out.push({ type: 'NEGOTIATE', clientId: c.id, ask: 10 })
        else if (c.raise + 5 <= MAX_RAISE && c.loyalty >= 35) out.push({ type: 'NEGOTIATE', clientId: c.id, ask: 5 })
      }
    }
    return [...out, ...shop(s, 1_500_000), ...fill(s, 0.95)]
  },
}

export function play(policy: Policy, seed: number, months: number) {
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
  let bankrupt = false
  for (let m = 0; m < months; m += 1) {
    if (isBankrupt(s.portfolio!)) { bankrupt = true; break }
    offers += s.portfolio!.offerIds.length
    s = run(s, ...policy(s))
    if (s.portfolio!.tea > 0) tea += 1
    if (!level2At && s.portfolio!.level >= 2) level2At = s.month
    if (!level3At && s.portfolio!.level === 3) level3At = s.month
    for (let w = 0; w < 4; w += 1) s = week(s)
    if (!validateGameState(s).ok) throw new Error(`invalid state seed ${seed} month ${s.month}`)
    low = Math.min(low, s.cash)
    events += s.portfolio!.eventsThisMonth
    for (const e of s.portfolio!.employees) { moodSum += e.morale; moodCount += 1; if (e.morale < 40) sad += 1 }
    s = run(s, { type: 'NEXT_MONTH' })
  }
  const clients = s.portfolio!.clients
  return {
    bankrupt, cash: s.cash, level2At, level3At, low, rep: s.portfolio!.reputation, clients: clients.length,
    mood: moodCount ? moodSum / moodCount : -1, sadShare: moodCount ? sad / moodCount : 0, teaMonths: tea, offersPerMonth: offers / Math.max(1, months), eventsPerMonth: events / Math.max(1, months), achievements: s.portfolio!.achievements.length,
    raise: clients.length ? clients.reduce((n, c) => n + c.raise, 0) / clients.length : 0, loyalty: averageLoyalty(clients),
  }
}

export const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
export const say = (text: string) => (globalThis as unknown as { process: { stderr: { write(s: string): void } } }).process.stderr.write(text + '\n')

/** Long game: when do players reach the top floors, and does the software office pay off? */
export const withDevs: Policy = (s) => {
  const pf = s.portfolio!
  const out: GameAction[] = []
  if (pf.level >= 5) {
    const open = devCandidatesFor(pf.seed, s.month, pf.dev.team.map((d) => d.id)).sort((a, b) => b.level / devSalary(b) - a.level / devSalary(a))
    const want = pf.dev.started ? 3 : 2
    if (pf.dev.team.length < want && open[0] && s.cash > 6_000_000) out.push({ type: 'HIRE_DEV', candidateId: open[0].id })
    if (programDone(pf.dev) && pf.week === 1 && !pf.dev.module) {
      const next = MODULE_IDS.find((id) => !pf.dev.modules.includes(id))
      if (next && s.cash > MODULES[next].cost + 6_000_000) out.push({ type: 'START_MODULE', moduleId: next })
      else if (!next) for (const d of pf.dev.team) out.push({ type: 'FIRE_DEV', devId: d.id })
    }
    if (!pf.dev.started && pf.dev.team.length >= 2 && s.cash > PROGRAM_COST + 6_000_000) out.push({ type: 'START_PROGRAM' })
  }
  return [...policies.managed(s), ...out]
}

export const withLate: Policy = (s) => {
  const pf = s.portfolio!
  const out: GameAction[] = []
  let cash = s.cash
  for (const item of LATE_ITEMS) {
    if (pf.level < item.level || monthsUntil(pf.late, item, s.month) > 0) continue
    if (!inSeason(item, s.month)) continue
    if (item.kind === 'rival' && marketPressure(pf.late) < 30) continue
    if (item.kind === 'party' && pf.employees.length === 0) continue
    const reserve = pf.level < 5 ? OFFICES[(pf.level + 1) as 2 | 3 | 4 | 5].terms.cash : 8_000_000 // keep saving for the next office
    if (cash >= item.cost + reserve) { out.push({ type: 'BUY_LATE', itemId: item.id }); cash -= item.cost }
  }
  if (pf.level >= 5 && !pf.branch && pf.reputation >= 80 && cash >= BRANCH_COST + 10_000_000) {
    const best = [...managerCandidatesFor(pf.seed, s.month)].sort((a, b) => b.level - a.level)[0]
    if (best) out.push({ type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: best.id })
  }
  if (pf.branch?.problem && cash > PROBLEMS[pf.branch.problem].cost + 6_000_000) out.push({ type: 'FIX_BRANCH' })
  return [...withDevs(s), ...out]
}

export const withBranch: Policy = (s) => {
  const pf = s.portfolio!
  const out: GameAction[] = []
  if (pf.level >= 5 && !pf.branch && pf.reputation >= 80 && s.cash >= BRANCH_COST + 10_000_000) {
    const best = [...managerCandidatesFor(pf.seed, s.month)].sort((a, b) => b.level - a.level)[0]
    if (best) out.push({ type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: best.id })
  }
  if (pf.branch?.problem && s.cash > PROBLEMS[pf.branch.problem].cost + 6_000_000) out.push({ type: 'FIX_BRANCH' })
  return [...withDevs(s), ...out]
}

export function playLong(policy: Policy, seed: number, months: number) {
  let s = start(seed)
  const at = { 2: 0, 3: 0, 4: 0, 5: 0 } as Record<number, number>
  let programAt = 0
  let low = s.cash
  let bankruptAt = 0
  for (let m = 0; m < months; m += 1) {
    if (isBankrupt(s.portfolio!)) { bankruptAt = bankruptAt || s.month; break }
    s = run(s, ...policy(s))
    for (const l of [2, 3, 4, 5]) if (!at[l] && s.portfolio!.level >= l) at[l] = s.month
    if (!programAt && programDone(s.portfolio!.dev)) programAt = s.month
    for (let w = 0; w < 4; w += 1) s = week(s)
    { const v = validateGameState(s); if (!v.ok) throw new Error(`invalid state seed ${seed} month ${s.month}: ${v.reason}`) }
    low = Math.min(low, s.cash)
    s = run(s, { type: 'NEXT_MONTH' })
  }
  return { bankruptAt, at, programAt, low, loyalty: averageLoyalty(s.portfolio!.clients), rival: marketPressure(s.portfolio!.late), branchNet: s.portfolio!.branch ? 1 : 0, cash: s.cash, level: s.portfolio!.level, devs: s.portfolio!.dev.team.length, reputation: s.portfolio!.reputation }
}

/** play() for the guard rails: several checks replay the same policy, seed and length, so each game is played once. */
const played = new WeakMap<Policy, Map<string, ReturnType<typeof play>>>()
export function playOnce(policy: Policy, seed: number, months: number): ReturnType<typeof play> {
  let games = played.get(policy)
  if (!games) { games = new Map(); played.set(policy, games) }
  const key = `${seed}:${months}`
  let result = games.get(key)
  if (!result) { result = play(policy, seed, months); games.set(key, result) }
  return result
}

/** Seeds for the printed report; BALANCE_SEEDS=40 npm run balance gives a quicker look. */
export function reportSeeds(fallback: number, step = 37): number[] {
  const env = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.BALANCE_SEEDS
  const n = Number(env) > 0 ? Math.floor(Number(env)) : fallback
  return Array.from({ length: n }, (_, i) => i * step + 5)
}
