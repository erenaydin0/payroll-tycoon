/**
 * Payroll Tycoon - P1 portfolio rules: several clients, workload vs capacity,
 * a four-week month and a month-end report.
 *
 * Pure functions only. Money is integer kuruş (100 = 1 TL). Client terms live
 * in a fixed catalog; saves keep only ids and progress, so balance can be
 * tuned without migrating saves.
 */

export interface CatalogClient {
  id: string
  name: string
  sector: string
  fee: number // monthly fee, kuruş
  workload: number // workload points per month
}

export const CLIENT_CATALOG: readonly CatalogClient[] = [
  { id: 'mavi-firin', name: 'Mavi Fırın', sector: 'Fırın', fee: 150_000, workload: 12 },
  { id: 'cicek-atolyesi', name: 'Çiçek Atölyesi', sector: 'Çiçekçi', fee: 120_000, workload: 10 },
  { id: 'yildiz-kuafor', name: 'Yıldız Kuaför', sector: 'Kuaför', fee: 110_000, workload: 8 },
  { id: 'ege-kirtasiye', name: 'Ege Kırtasiye', sector: 'Kırtasiye', fee: 180_000, workload: 14 },
  { id: 'mert-nalbur', name: 'Mert Nalbur', sector: 'Nalbur', fee: 210_000, workload: 17 },
  { id: 'deniz-kafe', name: 'Deniz Kafe', sector: 'Kafe', fee: 240_000, workload: 20 },
  { id: 'lale-eczanesi', name: 'Lale Eczanesi', sector: 'Eczane', fee: 300_000, workload: 24 },
  { id: 'kuzey-market', name: 'Kuzey Market', sector: 'Market', fee: 340_000, workload: 30 },
]

export const FOUNDER_CAPACITY = 40 // points per month
export const SPECIALIST_CAPACITY = 32
export const SPECIALIST_SALARY = 110_000
export const WEEKS_PER_MONTH = 4
export const LATE_DISCOUNT_PERCENT = 25
export const MAX_ACTIVE_CLIENTS = 6
export const OFFERS_PER_MONTH = 3
export const MAX_HISTORY = 12

export interface PortfolioClient {
  id: string
  remaining: number // workload points still to do this month
  lateStreak: number // consecutive late months (a second one ends the contract)
}

export interface ReportLine {
  clientId: string
  fee: number
  done: number // workload points completed this month
  paid: number
  late: boolean
}

export interface PortfolioReport {
  month: number
  lines: ReportLine[]
  departed: string[] // client ids that left after this month
  income: number
  expenses: number
  net: number
  startingCash: number
  endingCash: number
  capacity: number
  workload: number
}

export interface Portfolio {
  week: number // 1..4
  priorityId: string | null
  clients: PortfolioClient[]
  offerIds: string[]
  staff: 0 | 1
  seed: number
  history: PortfolioReport[]
}

export function catalogEntry(id: string): CatalogClient | undefined {
  return CLIENT_CATALOG.find((entry) => entry.id === id)
}

export function capacityOf(portfolio: Pick<Portfolio, 'staff'>): number {
  return FOUNDER_CAPACITY + (portfolio.staff === 1 ? SPECIALIST_CAPACITY : 0)
}

export function weeklyCapacity(portfolio: Pick<Portfolio, 'staff'>): number {
  return capacityOf(portfolio) / WEEKS_PER_MONTH
}

export function workloadOf(clients: readonly Pick<PortfolioClient, 'id'>[]): number {
  return clients.reduce((sum, client) => sum + (catalogEntry(client.id)?.workload ?? 0), 0)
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

export function monthlyExpenses(portfolio: Pick<Portfolio, 'staff'>, fixedExpenses: number): number {
  return fixedExpenses + (portfolio.staff === 1 ? SPECIALIST_SALARY : 0)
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
  const first = catalogEntry('mavi-firin')!
  const clients: PortfolioClient[] = [{ id: first.id, remaining: first.workload, lateStreak: 0 }]
  return {
    week: 1,
    priorityId: null,
    clients,
    offerIds: offersFor(seed, month, clients.map((client) => client.id)),
    staff: 0,
    seed,
    history: [],
  }
}

// ---------------------------------------------------------------- week
export interface WeekResult {
  clients: PortfolioClient[]
  done: { id: string; points: number }[]
  idle: number
}

/** Spend one week of capacity: the priority client first, then the others in list order. */
export function applyWeek(portfolio: Portfolio): WeekResult {
  const total = effectiveCapacity(portfolio)
  let budget =
    Math.floor((total * portfolio.week) / WEEKS_PER_MONTH) -
    Math.floor((total * (portfolio.week - 1)) / WEEKS_PER_MONTH)
  const order = [...portfolio.clients].sort((a, b) => {
    const pa = a.id === portfolio.priorityId ? 0 : 1
    const pb = b.id === portfolio.priorityId ? 0 : 1
    return pa - pb
  })
  const taken = new Map<string, number>()
  for (const client of order) {
    const take = Math.min(client.remaining, budget)
    taken.set(client.id, take)
    budget -= take
  }
  return {
    clients: portfolio.clients.map((client) => ({ ...client, remaining: client.remaining - (taken.get(client.id) ?? 0) })),
    done: portfolio.clients.map((client) => ({ id: client.id, points: taken.get(client.id) ?? 0 })).filter((row) => row.points > 0),
    idle: budget,
  }
}

// ---------------------------------------------------------------- month close
export interface CloseResult {
  report: PortfolioReport
  survivors: PortfolioClient[]
}

export function latePay(fee: number): number {
  return fee - Math.floor((fee * LATE_DISCOUNT_PERCENT) / 100)
}

/** On time: the full fee. Late: the discounted fee, scaled by the share of work actually done. */
export function payFor(fee: number, workload: number, done: number): number {
  return done >= workload ? fee : Math.floor((latePay(fee) * done) / workload)
}

export function closeMonth(
  portfolio: Portfolio,
  month: number,
  startingCash: number,
  fixedExpenses: number,
): CloseResult {
  const lines: ReportLine[] = []
  const survivors: PortfolioClient[] = []
  const departed: string[] = []
  for (const client of portfolio.clients) {
    const entry = catalogEntry(client.id)!
    const late = client.remaining > 0
    const done = entry.workload - client.remaining
    lines.push({ clientId: client.id, fee: entry.fee, done, paid: payFor(entry.fee, entry.workload, done), late })
    const streak = late ? client.lateStreak + 1 : 0
    if (streak >= 2) departed.push(client.id)
    else survivors.push({ ...client, lateStreak: streak })
  }
  const income = lines.reduce((sum, line) => sum + line.paid, 0)
  const expenses = monthlyExpenses(portfolio, fixedExpenses)
  const net = income - expenses
  return {
    survivors,
    report: {
      month,
      lines,
      departed,
      income,
      expenses,
      net,
      startingCash,
      endingCash: startingCash + net,
      capacity: capacityOf(portfolio),
      workload: workloadOf(portfolio.clients),
    },
  }
}

/** Fresh month: full workloads, new offers, no priority. */
export function startMonth(portfolio: Portfolio, month: number): Portfolio {
  const clients = portfolio.clients.map((client) => ({
    ...client,
    remaining: catalogEntry(client.id)!.workload,
  }))
  return {
    ...portfolio,
    week: 1,
    priorityId: null,
    clients,
    offerIds: offersFor(portfolio.seed, month, clients.map((client) => client.id)),
  }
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
  if (!isObj(value) || !exactKeys(value, ['week', 'priorityId', 'clients', 'offerIds', 'staff', 'seed', 'history'])) {
    return bad('Portföy bilgisi geçersiz.')
  }
  if (!isInt(value.week) || value.week < 1 || value.week > WEEKS_PER_MONTH) return bad('Hafta bilgisi geçersiz.')
  if (value.staff !== 0 && value.staff !== 1) return bad('Personel bilgisi geçersiz.')
  if (!isInt(value.seed) || value.seed < 0) return bad('Portföy tohumu geçersiz.')

  if (!Array.isArray(value.clients) || value.clients.length > MAX_ACTIVE_CLIENTS) return bad('Müşteri listesi geçersiz.')
  const ids = new Set<string>()
  for (const raw of value.clients as unknown[]) {
    if (!isObj(raw) || !exactKeys(raw, ['id', 'remaining', 'lateStreak'])) return bad('Müşteri kaydı geçersiz.')
    const entry = typeof raw.id === 'string' ? catalogEntry(raw.id) : undefined
    if (!entry || ids.has(entry.id)) return bad('Müşteri kimliği geçersiz veya tekrarlı.')
    ids.add(entry.id)
    if (!isInt(raw.remaining) || raw.remaining < 0 || raw.remaining > entry.workload) return bad('Kalan iş yükü geçersiz.')
    if (raw.lateStreak !== 0 && raw.lateStreak !== 1) return bad('Gecikme sayacı geçersiz.')
  }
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
    if (!isObj(raw) || !exactKeys(raw, ['month', 'lines', 'departed', 'income', 'expenses', 'net', 'startingCash', 'endingCash', 'capacity', 'workload'])) {
      return bad('Dönem raporu geçersiz.')
    }
    if (!isInt(raw.month) || raw.month <= previousMonth) return bad('Dönem sırası geçersiz.')
    previousMonth = raw.month
    if (!Array.isArray(raw.lines) || !Array.isArray(raw.departed)) return bad('Dönem raporu satırları geçersiz.')
    let income = 0
    for (const line of raw.lines as unknown[]) {
      if (!isObj(line) || !exactKeys(line, ['clientId', 'fee', 'done', 'paid', 'late'])) return bad('Rapor satırı geçersiz.')
      const entry = typeof line.clientId === 'string' ? catalogEntry(line.clientId) : undefined
      if (!entry || line.fee !== entry.fee || typeof line.late !== 'boolean') return bad('Rapor satırı geçersiz.')
      if (!isInt(line.done) || line.done < 0 || line.done > entry.workload || line.late !== (line.done < entry.workload)) {
        return bad('Rapor satırı ilerlemesi geçersiz.')
      }
      if (line.paid !== payFor(entry.fee, entry.workload, line.done)) return bad('Rapor satırı tutarı geçersiz.')
      income += line.paid as number
    }
    for (const id of raw.departed as unknown[]) {
      if (typeof id !== 'string' || !catalogEntry(id)) return bad('Ayrılan müşteri geçersiz.')
    }
    if (
      !isInt(raw.income) || !isInt(raw.expenses) || !isInt(raw.net) || !isInt(raw.startingCash) ||
      !isInt(raw.endingCash) || !isInt(raw.capacity) || !isInt(raw.workload)
    ) return bad('Dönem raporu tutarları geçersiz.')
    if (raw.income !== income || raw.net !== income - raw.expenses || raw.endingCash !== raw.startingCash + raw.net) {
      return bad('Dönem raporu aritmetiği tutarsız.')
    }
  }
  return { ok: true, portfolio: value as unknown as Portfolio }
}
