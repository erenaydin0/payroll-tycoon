import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { isBankrupt, UPGRADES, SEATS, MAX_CLIENTS, MAX_RAISE, averageLoyalty, catalogEntry, clientWorkload, createPortfolio, capacityOf, workloadFor } from './portfolio'
import { BRANCH_COST, PROBLEMS, managerCandidatesFor } from './branch'
import { LATE_ITEMS, inSeason, monthsUntil } from './lateGame'
import { MODULES, MODULE_IDS, PROGRAM_COST, devCandidatesFor, devSalary, programDone } from './dev'
import { DESK_IDS, GEAR_COST, PEOPLE_PER_DESK, PERKS, PERK_IDS, deskCost, desksOf, founderCourseCost } from './shop'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function start(seed: number): GameState {
  const s = run(
    createInitialState(),
    { type: 'ACCEPT_CLIENT' },
  )
  return { ...s, portfolio: createPortfolio(seed, s.month, s.cash) }
}

const week = (s: GameState): GameState => {
  const r = s.portfolio?.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'a' }) : s
  return gameReducer(r, { type: 'WORK_WEEK' })
}

type Policy = (s: GameState) => GameAction[]

/** Buys a desk when the team has outgrown them, then hires: a new hire needs a place to sit. */
const staff = (s: GameState, pick: (c: NonNullable<GameState['portfolio']>['candidates'][number]) => number): GameAction[] => {
  const pf = s.portfolio!
  if (pf.level < 2 || pf.employees.length >= SEATS[pf.level]) return []
  const best = [...pf.candidates].sort((a, b) => pick(b) - pick(a))[0]
  if (!best) return []
  const out: GameAction[] = []
  if (pf.employees.length >= PEOPLE_PER_DESK * pf.desks) {
    if (pf.desks >= SEATS[pf.level] || s.cash < deskCost(pf.desks) + 1_000_000) return []
    out.push({ type: 'BUY_DESK' })
  }
  out.push({ type: 'HIRE_EMPLOYEE', candidateId: best.id })
  return out
}

const fill = (s: GameState, target: number): GameAction[] => {
  const pf = s.portfolio!
  let load = pf.clients.reduce((n, c) => n + clientWorkload(c), 0)
  const cap = capacityOf(pf)
  const out: GameAction[] = []
  let count = pf.clients.length
  for (const id of [...pf.offerIds].sort((a, b) => workloadFor(catalogEntry(a)!, catalogEntry(a)!.payrolls) - workloadFor(catalogEntry(b)!, catalogEntry(b)!.payrolls))) {
    const w = workloadFor(catalogEntry(id)!, catalogEntry(id)!.payrolls)
    if (load + w <= cap * target && count < MAX_CLIENTS[pf.level]) { out.push({ type: 'ACCEPT_OFFER', offerId: id }); load += w; count += 1 }
  }
  return out
}

const shop = (s: GameState, buffer: number): GameAction[] => {
  const pf = s.portfolio!
  const out: GameAction[] = []
  let cash = s.cash
  const buy = (action: GameAction, cost: number) => { if (cash >= cost + buffer) { out.push(action); cash -= cost } }
  if (pf.level >= 2) {
    for (const desk of desksOf(pf.desks)) {
      if (desk !== 'founder' && Math.min(pf.desks, pf.employees.length) < DESK_IDS.indexOf(desk)) continue
      if (pf.gear[desk] < 1) buy({ type: 'BUY_GEAR', desk, item: 'ergo' }, GEAR_COST.ergo)
      else if (pf.gear[desk] < 2) buy({ type: 'BUY_GEAR', desk, item: 'monitor' }, GEAR_COST.monitor)
    }
  }
  for (const id of PERK_IDS) {
    const perk = PERKS[id]
    if (!pf.perks.includes(id) && pf.level >= perk.level) buy({ type: 'BUY_PERK', perkId: id }, perk.cost)
  }
  if (pf.founderTrainings < 3 && cash >= founderCourseCost(pf.founderTrainings) + buffer) out.push({ type: 'TRAIN', target: 'founder' })
  return out
}

const policies: Record<string, Policy> = {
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
  /** The investor who also looks after people: trait-aware hiring, Tekin Abi, tea breaks and January raise talks. */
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

function play(policy: Policy, seed: number, months: number) {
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

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const say = (text: string) => (globalThis as unknown as { process: { stderr: { write(s: string): void } } }).process.stderr.write(text + '\n')

describe('balance report (informational)', () => {
  it('prints policy outcomes over many seeds', () => {
    const seeds = Array.from({ length: 200 }, (_, i) => i * 37 + 5)
    for (const [name, policy] of Object.entries(policies)) {
      for (const months of [6, 12, 24]) {
        const rows = seeds.map((seed) => play(policy, seed, months))
        const sorted = [...rows].sort((a, b) => a.cash - b.cash)
        const pct = (p: number) => Math.round(sorted[Math.floor((rows.length * p) / 100)].cash / 100)
        const reached = rows.filter((r) => r.level2At > 0)
        say(
          `${name.padEnd(9)} ${String(months).padStart(2)}m  cash p10/med/p90 ${pct(10)} / ${pct(50)} / ${pct(90)} TL` +
            `  level2 ${reached.length}/${rows.length} med month ${reached.length ? median(reached.map((r) => r.level2At)) : '-'}` +
            `  rep med ${median(rows.map((r) => r.rep))}  clients med ${median(rows.map((r) => r.clients))}  level3 ${rows.filter((r) => r.level3At > 0).length}/${rows.length}  negative ${rows.filter((r) => r.low < 0).length}` +
            `  | mood ${median(rows.filter((r) => r.mood >= 0).map((r) => Math.round(r.mood)) || [0])}  sad ${Math.round(100 * (rows.reduce((n, r) => n + r.sadShare, 0) / rows.length))}%  tea ${median(rows.map((r) => r.teaMonths))}m  offers/mo ${(rows.reduce((n, r) => n + r.offersPerMonth, 0) / rows.length).toFixed(1)}  loyalty ${median(rows.map((r) => r.loyalty))}  events/mo ${(rows.reduce((n, r) => n + r.eventsPerMonth, 0) / rows.length).toFixed(2)}  bankrupt ${rows.filter((r) => r.bankrupt).length}  achv ${median(rows.map((r) => r.achievements))}  raise ${(rows.reduce((n, r) => n + r.raise, 0) / rows.length).toFixed(1)}%`,
        )
      }
    }
  })
})

describe('economy guard rails', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i * 53 + 11)

  it('investing play reaches the second office for most players within two years, but rarely in half a year', () => {
    const early = seeds.filter((seed) => { const r = play(policies.investor, seed, 6); return r.level2At > 0 }).length
    const late = seeds.filter((seed) => play(policies.investor, seed, 24).level2At > 0).length
    expect(early).toBeLessThan(seeds.length * 0.4)
    expect(late).toBeGreaterThan(seeds.length * 0.6)
  })

  it('the modern office is a long-term goal, not a first-year purchase', () => {
    const early = seeds.filter((seed) => play(policies.investor, seed, 12).level3At > 0).length
    expect(early).toBeLessThan(seeds.length * 0.05)
  })

  it('doing nothing stays poor compared with working the portfolio', () => {
    const med = (policy: Policy) => median(seeds.map((seed) => play(policy, seed, 12).cash))
    expect(med(policies.careful)).toBeGreaterThan(med(policies.idle))
  })

  it('nobody goes bankrupt by playing sensibly', () => {
    for (const seed of seeds) expect(play(policies.investor, seed, 24).low).toBeGreaterThan(-500_000)
  })
})

describe('people and client guard rails', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i * 53 + 11)
  const sample = (policy: Policy, months: number) => seeds.map((seed) => play(policy, seed, months))

  it('morale neither collapses nor saturates for normal play', () => {
    for (const policy of [policies.investor, policies.managed]) {
      const moods = sample(policy, 24).filter((r) => r.mood >= 0).map((r) => r.mood)
      expect(moods.length).toBeGreaterThan(seeds.length / 2)
      expect(median(moods)).toBeGreaterThan(40)
      expect(median(moods)).toBeLessThan(90)
    }
  })

  it('overloading the team costs reputation compared with sensible play', () => {
    // Reputation saturates at 100 within two years now, so compare after one year.
    expect(median(sample(policies.grinder, 12).map((r) => r.rep))).toBeLessThan(median(sample(policies.investor, 12).map((r) => r.rep)) - 4)
  })

  it('looking after people and clients pays: raises land and cash does not fall behind', () => {
    const managed = sample(policies.managed, 24)
    const investor = sample(policies.investor, 24)
    expect(managed.reduce((n, r) => n + r.raise, 0) / managed.length).toBeGreaterThan(5)
    expect(median(managed.map((r) => r.cash))).toBeGreaterThan(median(investor.map((r) => r.cash)) * 0.95)
  })

  it('offers per month stay in a playable range', () => {
    const offers = sample(policies.investor, 24).reduce((n, r) => n + r.offersPerMonth, 0) / seeds.length
    expect(offers).toBeGreaterThan(1)
    expect(offers).toBeLessThan(5)
  })
})

/** Long game: when do players reach the top floors, and does the software office pay off? */
const withDevs: Policy = (s) => {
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

const withLate: Policy = (s) => {
  const pf = s.portfolio!
  const out: GameAction[] = []
  let cash = s.cash
  for (const item of LATE_ITEMS) {
    if (pf.level < item.level || monthsUntil(pf.late, item, s.month) > 0) continue
    if (!inSeason(item, s.month)) continue
    if (item.kind === 'rival' && pf.late.rival < 30) continue
    if (item.kind === 'party' && pf.employees.length === 0) continue
    const reserve = pf.level < 5 ? UPGRADES[(pf.level + 1) as 2 | 3 | 4 | 5].cash : 8_000_000 // keep saving for the next office
    if (cash >= item.cost + reserve) { out.push({ type: 'BUY_LATE', itemId: item.id }); cash -= item.cost }
  }
  if (pf.level >= 5 && !pf.branch && pf.reputation >= 80 && cash >= BRANCH_COST + 10_000_000) {
    const best = [...managerCandidatesFor(pf.seed, s.month)].sort((a, b) => b.level - a.level)[0]
    if (best) out.push({ type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: best.id })
  }
  if (pf.branch?.problem && cash > PROBLEMS[pf.branch.problem].cost + 6_000_000) out.push({ type: 'FIX_BRANCH' })
  return [...withDevs(s), ...out]
}

const withBranch: Policy = (s) => {
  const pf = s.portfolio!
  const out: GameAction[] = []
  if (pf.level >= 5 && !pf.branch && pf.reputation >= 80 && s.cash >= BRANCH_COST + 10_000_000) {
    const best = [...managerCandidatesFor(pf.seed, s.month)].sort((a, b) => b.level - a.level)[0]
    if (best) out.push({ type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: best.id })
  }
  if (pf.branch?.problem && s.cash > PROBLEMS[pf.branch.problem].cost + 6_000_000) out.push({ type: 'FIX_BRANCH' })
  return [...withDevs(s), ...out]
}

function playLong(policy: Policy, seed: number, months: number) {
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
  return { bankruptAt, at, programAt, low, loyalty: averageLoyalty(s.portfolio!.clients), rival: s.portfolio!.late.rival, branchNet: s.portfolio!.branch ? 1 : 0, cash: s.cash, level: s.portfolio!.level, devs: s.portfolio!.dev.team.length, reputation: s.portfolio!.reputation }
}

describe('long game report (informational)', () => {
  it('prints when the top floors open', () => {
    const seeds = Array.from({ length: 100 }, (_, i) => i * 37 + 5)
    for (const months of [96, 144]) {
      for (const [name, policy] of [['managed', policies.managed], ['withDevs', withDevs], ['withLate', withLate], ['withBranch', withBranch]] as const) {
        const rows = seeds.map((seed) => playLong(policy, seed, months))
        const reach = (l: number) => rows.filter((r) => r.at[l] > 0)
        const medAt = (l: number) => (reach(l).length ? median(reach(l).map((r) => r.at[l])) : '-')
        const sorted = [...rows].sort((a, b) => a.cash - b.cash)
        say(`${name.padEnd(8)} ${String(months).padStart(2)}m  L3 ${reach(3).length} (m${medAt(3)})  L4 ${reach(4).length} (m${medAt(4)})  L5 ${reach(5).length} (m${medAt(5)})  program ${rows.filter((r) => r.programAt > 0).length}  cash p10/med/p90 ${Math.round(sorted[10].cash / 100)} / ${Math.round(sorted[50].cash / 100)} / ${Math.round(sorted[90].cash / 100)} TL  negative ${rows.filter((r) => r.low < 0).length}  rep med ${median(rows.map((r) => r.reputation))}  loyalty ${median(rows.map((r) => r.loyalty))}  rival ${median(rows.map((r) => r.rival))}  bankrupt ${rows.filter((r) => r.bankruptAt > 0).length}`)
      }
    }
  }, 900_000)
})
