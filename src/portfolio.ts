/**
 * Payroll Tycoon - P1 portfolio rules: clients with payroll counts and pay
 * days, workload vs capacity, a four-week month with weekly collection, the
 * month-end report and the office level.
 *
 * Pure functions only. Money is integer kuruş (100 = 1 TL). Client terms come
 * from a fixed catalog plus the client's current payroll count; saves keep ids
 * and progress, so balance can be tuned without migrating saves.
 */

export type OfficeLevel = 1 | 2

export interface CatalogClient {
  id: string
  name: string
  sector: string
  payrolls: number // starting payroll count
  complexity: number // tenths: 10 = 1.0
  deadline: number // pay-day week (2..4): payrolls must be delivered by the end of it
}

export const CLIENT_CATALOG: readonly CatalogClient[] = [
  { id: 'mavi-firin', name: 'Mavi Fırın', sector: 'Fırın', payrolls: 6, complexity: 10, deadline: 3 },
  { id: 'cicek-atolyesi', name: 'Çiçek Atölyesi', sector: 'Çiçekçi', payrolls: 4, complexity: 12, deadline: 2 },
  { id: 'yildiz-kuafor', name: 'Yıldız Kuaför', sector: 'Kuaför', payrolls: 3, complexity: 13, deadline: 4 },
  { id: 'ege-kirtasiye', name: 'Ege Kırtasiye', sector: 'Kırtasiye', payrolls: 7, complexity: 10, deadline: 2 },
  { id: 'yesil-oto', name: 'Yeşil Oto Yıkama', sector: 'Oto yıkama', payrolls: 5, complexity: 10, deadline: 2 },
  { id: 'mert-nalbur', name: 'Mert Nalbur', sector: 'Nalbur', payrolls: 9, complexity: 10, deadline: 4 },
  { id: 'deniz-kafe', name: 'Deniz Kafe', sector: 'Kafe', payrolls: 10, complexity: 10, deadline: 3 },
  { id: 'sahil-pansiyon', name: 'Sahil Pansiyon', sector: 'Pansiyon', payrolls: 8, complexity: 11, deadline: 3 },
  { id: 'anka-nakliyat', name: 'Anka Nakliyat', sector: 'Nakliyat', payrolls: 11, complexity: 12, deadline: 4 },
  { id: 'lale-eczanesi', name: 'Lale Eczanesi', sector: 'Eczane', payrolls: 12, complexity: 12, deadline: 4 },
  { id: 'mor-dershane', name: 'Mor Dershane', sector: 'Dershane', payrolls: 14, complexity: 11, deadline: 3 },
  { id: 'kuzey-market', name: 'Kuzey Market', sector: 'Market', payrolls: 18, complexity: 10, deadline: 4 },
]

export const FEE_PER_PAYROLL = 25_000 // kuruş at complexity 1.0
export const FOUNDER_CAPACITY = 48 // points per month (12 a week)
export const SPECIALIST_CAPACITY = 36
export const SPECIALIST_SALARY = 110_000
export const WEEKS_PER_MONTH = 4
export const LATE_DISCOUNT_PERCENT = 25
export const OFFERS_PER_MONTH = 3
export const MAX_HISTORY = 12

export const RENT: Record<OfficeLevel, number> = { 1: 35_000, 2: 100_000 }
export const MAX_CLIENTS: Record<OfficeLevel, number> = { 1: 6, 2: 9 }
export const UPGRADE_MIN_CLIENTS = 5
export const UPGRADE_MIN_CASH = 2_500_000
export const MOVE_COST = 600_000

export interface PortfolioClient {
  id: string
  payrolls: number // current payroll count (drifts over time)
  remaining: number // workload points still to do this month
  lateStreak: number // consecutive late months (a second one ends the contract)
  late: boolean // missed this month's pay-day deadline
  settled: boolean // invoice collected this month
  paid: number // kuruş collected this month
}

export interface ReportLine {
  clientId: string
  payrolls: number
  fee: number
  done: number // workload points completed
  paid: number
  late: boolean
}

export interface PortfolioReport {
  month: number
  lines: ReportLine[]
  departed: string[]
  income: number
  rent: number
  founder: number
  salary: number
  moveCost: number
  expenses: number // rent + founder + salary + moveCost
  net: number
  startingCash: number
  endingCash: number
  capacity: number
  workload: number
}

export interface Portfolio {
  level: OfficeLevel
  week: number // 1..4
  priorityId: string | null
  clients: PortfolioClient[]
  offerIds: string[]
  staff: 0 | 1
  seed: number
  collected: number // kuruş collected so far this month
  oneOff: number // one-off costs paid this month (office move)
  history: PortfolioReport[]
}

export function catalogEntry(id: string): CatalogClient | undefined {
  return CLIENT_CATALOG.find((entry) => entry.id === id)
}

// ------------------------------------------------------------ client terms
const x10 = (payrolls: number, complexity: number) => payrolls * complexity

export function feeFor(entry: CatalogClient, payrolls: number): number {
  return Math.round((x10(payrolls, entry.complexity) * FEE_PER_PAYROLL) / 10 / 5_000) * 5_000
}

export function workloadFor(entry: CatalogClient, payrolls: number): number {
  return 1 + Math.ceil((x10(payrolls, entry.complexity) * 14) / 100)
}

export function payrollRange(entry: CatalogClient): { min: number; max: number } {
  return { min: Math.max(2, Math.ceil(entry.payrolls * 0.7)), max: Math.floor(entry.payrolls * 1.4) + 1 }
}

export function clientFee(client: Pick<PortfolioClient, 'id' | 'payrolls'>): number {
  return feeFor(catalogEntry(client.id)!, client.payrolls)
}

export function clientWorkload(client: Pick<PortfolioClient, 'id' | 'payrolls'>): number {
  return workloadFor(catalogEntry(client.id)!, client.payrolls)
}

export function newClient(entry: CatalogClient): PortfolioClient {
  return {
    id: entry.id,
    payrolls: entry.payrolls,
    remaining: workloadFor(entry, entry.payrolls),
    lateStreak: 0,
    late: false,
    settled: false,
    paid: 0,
  }
}

// ---------------------------------------------------------- load and capacity
export function capacityOf(portfolio: Pick<Portfolio, 'staff'>): number {
  return FOUNDER_CAPACITY + (portfolio.staff === 1 ? SPECIALIST_CAPACITY : 0)
}

export function workloadOf(clients: readonly Pick<PortfolioClient, 'id' | 'payrolls'>[]): number {
  return clients.reduce((sum, client) => sum + clientWorkload(client), 0)
}

/** Whole-percent utilisation of a month's workload against capacity. */
export function utilizationPercent(workload: number, capacity: number): number {
  return capacity <= 0 ? 0 : Math.round((workload / capacity) * 100)
}

export type LoadBand = 'ok' | 'tight' | 'over'

export function loadBand(percent: number): LoadBand {
  return percent > 100 ? 'over' : percent >= 85 ? 'tight' : 'ok'
}

/**
 * Share of nominal capacity that turns into finished work. Free up to 85%
 * load, 95% at 100% load, then a steeper slide to a floor of 80% (rework and
 * context switching).
 */
export function efficiencyPercent(loadPercent: number): number {
  if (loadPercent <= 85) return 100
  if (loadPercent <= 100) return Math.round(100 - ((loadPercent - 85) * 5) / 15)
  return Math.max(80, Math.round(95 - (loadPercent - 100) * 0.3))
}

/** Points of work the team can really finish this month. */
export function effectiveCapacity(portfolio: Pick<Portfolio, 'staff' | 'clients'>): number {
  const capacity = capacityOf(portfolio)
  const eff = efficiencyPercent(utilizationPercent(workloadOf(portfolio.clients), capacity))
  return Math.floor((capacity * eff) / 100)
}

/** Capacity released in week `week` (1..4); the four weeks add up exactly. */
export function weekBudget(total: number, week: number): number {
  return Math.floor((total * week) / WEEKS_PER_MONTH) - Math.floor((total * (week - 1)) / WEEKS_PER_MONTH)
}

export interface WeekPlanRow {
  week: number
  budget: number // capacity this week
  due: number // points that must be finished by the end of this week
  risk: boolean // cumulative due exceeds cumulative capacity up to this week
}

/** Remaining weeks of the month: what falls due when, against what capacity. */
export function weekPlan(portfolio: Portfolio): WeekPlanRow[] {
  const total = effectiveCapacity(portfolio)
  const rows: WeekPlanRow[] = []
  let cumDue = 0
  let cumBudget = 0
  for (let week = portfolio.week; week <= WEEKS_PER_MONTH; week += 1) {
    const budget = weekBudget(total, week)
    const due = portfolio.clients
      .filter((client) => !client.settled && !client.late && catalogEntry(client.id)!.deadline === week)
      .reduce((sum, client) => sum + client.remaining, 0)
    cumDue += due
    cumBudget += budget
    rows.push({ week, budget, due, risk: cumDue > cumBudget })
  }
  return rows
}

// ---------------------------------------------------------------- offers
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function seedFromText(text: string): number {
  let hash = 2166136261
  for (const char of text) {
    hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619) >>> 0
  }
  return hash % 100_000
}

/** Deterministic offers for a month: a seeded shuffle of clients not already signed. */
export function offersFor(seed: number, month: number, activeIds: readonly string[]): string[] {
  const rand = mulberry32((seed * 7919 + month * 104_729) >>> 0)
  const pool = CLIENT_CATALOG.map((entry) => entry.id).filter((id) => !activeIds.includes(id))
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, OFFERS_PER_MONTH)
}

export function createPortfolio(seed: number, month: number): Portfolio {
  const clients = [newClient(catalogEntry('mavi-firin')!)]
  return {
    level: 1,
    week: 1,
    priorityId: null,
    clients,
    offerIds: offersFor(seed, month, clients.map((client) => client.id)),
    staff: 0,
    seed,
    collected: 0,
    oneOff: 0,
    history: [],
  }
}

// ---------------------------------------------------------------- week
export interface WeekResult {
  portfolio: Portfolio
  done: { id: string; points: number }[]
  collectedNow: { id: string; paid: number; late: boolean }[]
  newlyLate: string[]
}

export function latePay(fee: number): number {
  return fee - Math.floor((fee * LATE_DISCOUNT_PERCENT) / 100)
}

/** Fee actually earned: full when delivered on time, otherwise the discounted share of the finished work. */
export function payFor(fee: number, workload: number, done: number, late: boolean): number {
  if (!late) return fee
  return done >= workload ? latePay(fee) : Math.floor((latePay(fee) * done) / workload)
}

/**
 * Spend one week of capacity (priority client first, then earliest pay day,
 * then list order), collect finished invoices and flag missed deadlines.
 */
export function applyWeek(portfolio: Portfolio): WeekResult {
  const week = portfolio.week
  let budget = weekBudget(effectiveCapacity(portfolio), week)
  const order = portfolio.clients
    .map((client, index) => ({ client, index }))
    .sort((a, b) => {
      const pa = a.client.id === portfolio.priorityId ? 0 : 1
      const pb = b.client.id === portfolio.priorityId ? 0 : 1
      if (pa !== pb) return pa - pb
      const da = catalogEntry(a.client.id)!.deadline
      const db = catalogEntry(b.client.id)!.deadline
      return da !== db ? da - db : a.index - b.index
    })
  const taken = new Map<string, number>()
  for (const { client } of order) {
    const take = client.settled ? 0 : Math.min(client.remaining, budget)
    taken.set(client.id, take)
    budget -= take
  }

  const collectedNow: WeekResult['collectedNow'] = []
  const newlyLate: string[] = []
  let collected = portfolio.collected
  const clients = portfolio.clients.map((client) => {
    const next = { ...client, remaining: client.remaining - (taken.get(client.id) ?? 0) }
    if (next.settled) return next
    const deadline = catalogEntry(next.id)!.deadline
    if (next.remaining === 0) {
      const fee = clientFee(next)
      next.settled = true
      next.paid = next.late ? latePay(fee) : fee
      collected += next.paid
      collectedNow.push({ id: next.id, paid: next.paid, late: next.late })
    } else if (week >= deadline && !next.late) {
      next.late = true
      newlyLate.push(next.id)
    }
    return next
  })
  return {
    portfolio: { ...portfolio, clients, collected },
    done: portfolio.clients.map((client) => ({ id: client.id, points: taken.get(client.id) ?? 0 })).filter((row) => row.points > 0),
    collectedNow,
    newlyLate,
  }
}

// ---------------------------------------------------------------- month close
export interface CloseResult {
  report: PortfolioReport
  survivors: PortfolioClient[]
}

export function closeMonth(
  portfolio: Portfolio,
  month: number,
  startingCash: number,
  founderExpense: number,
): CloseResult {
  const lines: ReportLine[] = []
  const survivors: PortfolioClient[] = []
  const departed: string[] = []
  for (const client of portfolio.clients) {
    const entry = catalogEntry(client.id)!
    const fee = feeFor(entry, client.payrolls)
    const workload = workloadFor(entry, client.payrolls)
    const done = workload - client.remaining
    const late = client.late || client.remaining > 0
    const paid = client.settled ? client.paid : payFor(fee, workload, done, late)
    lines.push({ clientId: client.id, payrolls: client.payrolls, fee, done, paid, late })
    const streak = late ? client.lateStreak + 1 : 0
    if (streak >= 2) departed.push(client.id)
    else survivors.push({ ...client, lateStreak: streak, late, settled: true, paid })
  }
  const income = lines.reduce((sum, line) => sum + line.paid, 0)
  const rent = RENT[portfolio.level]
  const salary = portfolio.staff === 1 ? SPECIALIST_SALARY : 0
  const moveCost = portfolio.oneOff
  const expenses = rent + founderExpense + salary + moveCost
  const net = income - expenses
  return {
    survivors,
    report: {
      month,
      lines,
      departed,
      income,
      rent,
      founder: founderExpense,
      salary,
      moveCost,
      expenses,
      net,
      startingCash,
      endingCash: startingCash + net,
      capacity: capacityOf(portfolio),
      workload: workloadOf(portfolio.clients),
    },
  }
}

export interface PayrollChange {
  id: string
  from: number
  to: number
}

/** Fresh month: payroll counts drift a little, full workloads, new offers, no priority. */
export function startMonth(portfolio: Portfolio, month: number): { portfolio: Portfolio; changes: PayrollChange[] } {
  const rand = mulberry32((portfolio.seed * 31 + month * 7_654_321) >>> 0)
  const changes: PayrollChange[] = []
  const clients = portfolio.clients.map((client) => {
    const entry = catalogEntry(client.id)!
    const { min, max } = payrollRange(entry)
    let payrolls = client.payrolls
    if (rand() < 0.25) {
      const step = rand() < 0.5 ? -1 : 1
      payrolls = Math.min(max, Math.max(min, payrolls + step))
    }
    if (payrolls !== client.payrolls) changes.push({ id: client.id, from: client.payrolls, to: payrolls })
    return {
      ...client,
      payrolls,
      remaining: workloadFor(entry, payrolls),
      late: false,
      settled: false,
      paid: 0,
    }
  })
  return {
    changes,
    portfolio: {
      ...portfolio,
      week: 1,
      priorityId: null,
      clients,
      offerIds: offersFor(portfolio.seed, month, clients.map((client) => client.id)),
      collected: 0,
      oneOff: 0,
    },
  }
}

// ---------------------------------------------------------------- level up
export interface UpgradeStatus {
  clientsOk: boolean
  cashOk: boolean
  onTimeOk: boolean
  ready: boolean
}

export function upgradeStatus(portfolio: Portfolio, cash: number): UpgradeStatus {
  const last = portfolio.history[portfolio.history.length - 1]
  const clientsOk = portfolio.clients.length >= UPGRADE_MIN_CLIENTS
  const cashOk = cash >= UPGRADE_MIN_CASH
  const onTimeOk = last !== undefined && last.lines.every((line) => !line.late)
  return { clientsOk, cashOk, onTimeOk, ready: portfolio.level === 1 && clientsOk && cashOk && onTimeOk }
}

// ---------------------------------------------------------------- validation
function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value)
  return actual.length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(value, key))
}

export type PortfolioValidation = { ok: true; portfolio: Portfolio } | { ok: false; reason: string }

const bad = (reason: string): PortfolioValidation => ({ ok: false, reason })

export function validatePortfolio(value: unknown): PortfolioValidation {
  if (
    !isObj(value) ||
    !exactKeys(value, ['level', 'week', 'priorityId', 'clients', 'offerIds', 'staff', 'seed', 'collected', 'oneOff', 'history'])
  ) {
    return bad('Portföy bilgisi geçersiz.')
  }
  if (value.level !== 1 && value.level !== 2) return bad('Ofis seviyesi geçersiz.')
  const level = value.level
  if (!isInt(value.week) || value.week < 1 || value.week > WEEKS_PER_MONTH) return bad('Hafta bilgisi geçersiz.')
  if (value.staff !== 0 && value.staff !== 1) return bad('Personel bilgisi geçersiz.')
  if (value.staff === 1 && level !== 2) return bad('Çalışan yalnızca 2. seviye ofiste çalışabilir.')
  if (!isInt(value.seed) || value.seed < 0) return bad('Portföy tohumu geçersiz.')
  if (!isInt(value.collected) || value.collected < 0) return bad('Aylık tahsilat geçersiz.')
  if (!isInt(value.oneOff) || value.oneOff < 0 || (value.oneOff > 0 && level !== 2)) return bad('Tek seferlik gider geçersiz.')

  if (!Array.isArray(value.clients) || value.clients.length > MAX_CLIENTS[level]) return bad('Müşteri listesi geçersiz.')
  const ids = new Set<string>()
  let paidSum = 0
  for (const raw of value.clients as unknown[]) {
    if (!isObj(raw) || !exactKeys(raw, ['id', 'payrolls', 'remaining', 'lateStreak', 'late', 'settled', 'paid'])) {
      return bad('Müşteri kaydı geçersiz.')
    }
    const entry = typeof raw.id === 'string' ? catalogEntry(raw.id) : undefined
    if (!entry || ids.has(entry.id)) return bad('Müşteri kimliği geçersiz veya tekrarlı.')
    ids.add(entry.id)
    const { min, max } = payrollRange(entry)
    if (!isInt(raw.payrolls) || raw.payrolls < min || raw.payrolls > max) return bad('Bordro sayısı geçersiz.')
    if (!isInt(raw.remaining) || raw.remaining < 0 || raw.remaining > workloadFor(entry, raw.payrolls)) return bad('Kalan iş yükü geçersiz.')
    if (raw.lateStreak !== 0 && raw.lateStreak !== 1) return bad('Gecikme sayacı geçersiz.')
    if (typeof raw.late !== 'boolean' || typeof raw.settled !== 'boolean') return bad('Müşteri durumu geçersiz.')
    if (!isInt(raw.paid) || raw.paid < 0 || raw.paid > feeFor(entry, raw.payrolls)) return bad('Tahsilat tutarı geçersiz.')
    if (!raw.settled && raw.paid !== 0) return bad('Tahsilat durumu tutarsız.')
    paidSum += raw.paid
  }
  if (paidSum > value.collected) return bad('Tahsilat toplamı tutarsız.')
  if (value.priorityId !== null && (typeof value.priorityId !== 'string' || !ids.has(value.priorityId))) {
    return bad('Öncelik seçimi geçersiz.')
  }
  if (!Array.isArray(value.offerIds) || value.offerIds.length > OFFERS_PER_MONTH) return bad('Teklif listesi geçersiz.')
  const offerSeen = new Set<string>()
  for (const id of value.offerIds as unknown[]) {
    if (typeof id !== 'string' || !catalogEntry(id) || ids.has(id) || offerSeen.has(id)) return bad('Teklif kimliği geçersiz.')
    offerSeen.add(id)
  }

  if (!Array.isArray(value.history) || value.history.length > MAX_HISTORY) return bad('Dönem geçmişi geçersiz.')
  let previousMonth = 0
  for (const raw of value.history as unknown[]) {
    if (
      !isObj(raw) ||
      !exactKeys(raw, ['month', 'lines', 'departed', 'income', 'rent', 'founder', 'salary', 'moveCost', 'expenses', 'net', 'startingCash', 'endingCash', 'capacity', 'workload'])
    ) {
      return bad('Dönem raporu geçersiz.')
    }
    if (!isInt(raw.month) || raw.month <= previousMonth) return bad('Dönem sırası geçersiz.')
    previousMonth = raw.month
    if (!Array.isArray(raw.lines) || !Array.isArray(raw.departed)) return bad('Dönem raporu satırları geçersiz.')
    let income = 0
    for (const line of raw.lines as unknown[]) {
      if (!isObj(line) || !exactKeys(line, ['clientId', 'payrolls', 'fee', 'done', 'paid', 'late'])) return bad('Rapor satırı geçersiz.')
      const entry = typeof line.clientId === 'string' ? catalogEntry(line.clientId) : undefined
      if (!entry || !isInt(line.payrolls) || typeof line.late !== 'boolean') return bad('Rapor satırı geçersiz.')
      const fee = feeFor(entry, line.payrolls)
      const workload = workloadFor(entry, line.payrolls)
      if (line.fee !== fee || !isInt(line.done) || line.done < 0 || line.done > workload) return bad('Rapor satırı ilerlemesi geçersiz.')
      if (!line.late && line.done !== workload) return bad('Zamanında satır tamamlanmış olmalı.')
      if (line.paid !== payFor(fee, workload, line.done, line.late)) return bad('Rapor satırı tutarı geçersiz.')
      income += line.paid as number
    }
    for (const id of raw.departed as unknown[]) {
      if (typeof id !== 'string' || !catalogEntry(id)) return bad('Ayrılan müşteri geçersiz.')
    }
    if (
      !isInt(raw.income) || !isInt(raw.rent) || !isInt(raw.founder) || !isInt(raw.salary) || !isInt(raw.moveCost) ||
      !isInt(raw.expenses) || !isInt(raw.net) || !isInt(raw.startingCash) || !isInt(raw.endingCash) ||
      !isInt(raw.capacity) || !isInt(raw.workload)
    ) return bad('Dönem raporu tutarları geçersiz.')
    if (
      raw.income !== income ||
      raw.expenses !== raw.rent + raw.founder + raw.salary + raw.moveCost ||
      raw.net !== income - raw.expenses ||
      raw.endingCash !== raw.startingCash + raw.net
    ) {
      return bad('Dönem raporu aritmetiği tutarsız.')
    }
  }
  return { ok: true, portfolio: value as unknown as Portfolio }
}

/**
 * Saves written by the first portfolio release (no `level`) become a fresh
 * level-1 portfolio. Progress inside that month and old reports are not kept.
 */
export function isLegacyPortfolio(value: unknown): boolean {
  return isObj(value) && !Object.prototype.hasOwnProperty.call(value, 'level')
}

export function upgradeLegacyPortfolio(value: Record<string, unknown>, month: number): Portfolio | null {
  const seed = isInt(value.seed) && value.seed >= 0 ? value.seed : 0
  const oldClients = Array.isArray(value.clients) ? (value.clients as unknown[]) : []
  const clients: PortfolioClient[] = []
  for (const raw of oldClients) {
    const entry = isObj(raw) && typeof raw.id === 'string' ? catalogEntry(raw.id) : undefined
    if (entry && !clients.some((client) => client.id === entry.id)) clients.push(newClient(entry))
  }
  const base: Portfolio = {
    level: 1,
    week: 1,
    priorityId: null,
    clients: clients.slice(0, MAX_CLIENTS[1]),
    offerIds: [],
    staff: 0,
    seed,
    collected: 0,
    oneOff: 0,
    history: [],
  }
  return { ...base, offerIds: offersFor(seed, month, base.clients.map((client) => client.id)) }
}
