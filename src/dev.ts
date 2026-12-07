/**
 * Payroll Tycoon - level 5: the software office. Programmers have levels, building our own payroll program is a timed
 * project and programmers shorten it. Pure data and helpers; money is integer kuruş.
 */

import { MINIMUM_WAGE } from './economy'
import { INDEX_BASE, priced } from './inflation'

export const DEV_MAX = 6
export const DEV_MAX_LEVEL = 5
export const DEV_TITLES = ['', 'Stajyer yazılımcı', 'Yazılımcı', 'Kıdemli yazılımcı', 'Teknik lider', 'Mimar'] as const
/** Programmer pay by level, in multiples of the minimum wage. */
export const DEV_PAY = [0, 1, 2, 3, 4, 5] as const
export const DEV_POINTS = [0, 2, 4, 6, 9, 12] as const // project points a programmer adds each month, by level
export const DEV_PROMOTION_MONTHS = 12 // tenure that earns the next level

export const PROGRAM_POINTS = 90
export const PROGRAM_COST = 3_200_000_000 // one-off start fee for the project
export const PROGRAM_ERROR = 3 // error-rate points removed
export const PROGRAM_LICENCE = 180_000_000 // monthly income from licensing the program to other payroll offices
export const PROGRAM_MAINTENANCE = 30_000_000 // monthly licence and server bill once it runs

export const MODULE_IDS = ['leave', 'overtime', 'portal', 'mobile', 'assistant'] as const
export type ModuleId = (typeof MODULE_IDS)[number]

export interface ModuleSpec {
  label: string
  blurb: string
  cost: number // start fee
  points: number // project points needed
  error: number // error-rate points removed
  licence: number // extra monthly licence income
  loyalty: number // extra client satisfaction every month
  maintenance: number // monthly running cost
}

/** Follow-up projects, started one at a time once the payroll program runs. */
export const MODULES: Record<ModuleId, ModuleSpec> = {
  leave: { label: 'İzin Modülü', blurb: 'Yıllık izin, rapor ve mazeret günleri bordroya kendiliğinden işlenir.', cost: 160_000_000, points: 60, error: 2, licence: 0, loyalty: 0, maintenance: 0 },
  overtime: { label: 'Fazla Mesai Modülü', blurb: 'Fazla mesai saatleri ve zamlı ödemeler elle hesaplanmaz.', cost: 210_000_000, points: 70, error: 2, licence: 0, loyalty: 0, maintenance: 0 },
  portal: { label: 'Müşteri Portalı', blurb: 'Müşteriler bordro durumunu kendileri izler: memnuniyet her ay biraz artar.', cost: 300_000_000, points: 80, error: 0, licence: 0, loyalty: 1, maintenance: 5_000_000 },
  mobile: { label: 'Mobil Uygulama', blurb: 'Çalışanlar bordrosunu telefondan görür; lisans geliri artar.', cost: 780_000_000, points: 100, error: 0, licence: 55_000_000, loyalty: 0, maintenance: 5_000_000 },
  assistant: { label: 'Yapay Zeka Asistanı', blurb: 'Bordro kontrollerinin büyük kısmını sizin yerinize yapar.', cost: 630_000_000, points: 140, error: 2, licence: 0, loyalty: 0, maintenance: 10_000_000 },
}

export interface Dev {
  id: string
  name: string
  level: number // 1..5
  tenure: number // months in the software office
}

export interface DevOffice {
  team: Dev[]
  points: number // project points collected (0..PROGRAM_POINTS)
  started: boolean // the program project was paid for
  modules: ModuleId[] // finished follow-up modules
  module: { id: ModuleId; points: number } | null // the module being built
}

export const NO_DEV: DevOffice = { team: [], points: 0, started: false, modules: [], module: null }

export interface DevCandidate { id: string; name: string; level: number }

const DEV_NAMES = ['Kerem Arslan', 'Selin Tuna', 'Onur Bilgin', 'Defne Kaya', 'Barış Özkan', 'Zeynep Aksoy', 'Arda Yurt', 'Ece Sönmez', 'Tolga Erdem', 'Melis Doğan', 'Cem Karaca', 'İrem Bulut'] as const

export const devSalary = (dev: Pick<Dev, 'level'>, wage = MINIMUM_WAGE): number => DEV_PAY[dev.level] * wage
export const devPoints = (dev: Pick<Dev, 'level'>): number => DEV_POINTS[dev.level]
export const devTitle = (level: number): string => DEV_TITLES[Math.max(1, Math.min(DEV_MAX_LEVEL, level))]

export const programDone = (dev: Pick<DevOffice, 'points'>): boolean => dev.points >= PROGRAM_POINTS
export function moduleTotals(dev: Pick<DevOffice, 'modules'>) {
  const sum = (key: 'error' | 'licence' | 'loyalty' | 'maintenance') => dev.modules.reduce((n, id) => n + MODULES[id][key], 0)
  return { error: sum('error'), licence: sum('licence'), loyalty: sum('loyalty'), maintenance: sum('maintenance') }
}
export const devSalaryTotal = (dev: DevOffice, wage = MINIMUM_WAGE): number => dev.team.reduce((sum, d) => sum + devSalary(d, wage), 0)
/** Monthly licence income of the program and its modules, at a price level. */
export const devLicence = (dev: DevOffice, index = INDEX_BASE): number => priced((programDone(dev) ? PROGRAM_LICENCE : 0) + moduleTotals(dev).licence, index)
export const devMaintenance = (dev: DevOffice, index = INDEX_BASE): number => priced((programDone(dev) ? PROGRAM_MAINTENANCE : 0) + moduleTotals(dev).maintenance, index)
export const teamPoints = (dev: DevOffice): number => dev.team.reduce((sum, d) => sum + devPoints(d), 0)

/** Months the project still needs at today's team strength; null when nobody works on it. */
export function monthsLeft(dev: DevOffice): number | null {
  if (programDone(dev)) return 0
  const rate = teamPoints(dev)
  return rate > 0 ? Math.ceil((PROGRAM_POINTS - dev.points) / rate) : null
}

/** Months the running module still needs. */
export function moduleMonthsLeft(dev: DevOffice): number | null {
  if (!dev.module) return null
  const rate = teamPoints(dev)
  return rate > 0 ? Math.ceil((MODULES[dev.module.id].points - dev.module.points) / rate) : null
}

/** Three applicants a month, picked from the seed: a trainee, a regular and now and then a senior. */
export function devCandidatesFor(seed: number, month: number, taken: readonly string[]): DevCandidate[] {
  const mix = (n: number) => {
    let x = (seed ^ (month * 2654435761) ^ (n * 40503)) >>> 0
    x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0
    x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0
    return (x ^ (x >>> 16)) >>> 0
  }
  const levels = [1, 2, mix(9) % 5 === 0 ? 4 : 3]
  return levels
    .map((level, i) => ({ id: `dv-${month}-${i}`, name: DEV_NAMES[mix(i) % DEV_NAMES.length], level }))
    .filter((c, i, all) => all.findIndex((o) => o.name === c.name) === i && !taken.includes(c.id))
}

/** One month passes: the project gains the team's points and long-serving programmers move up a level. */
export function advanceDev(dev: DevOffice): DevOffice {
  const gain = dev.started && !programDone(dev) ? teamPoints(dev) : 0
  let modules = dev.modules
  let module = dev.module
  if (module && programDone(dev)) {
    const points = module.points + teamPoints(dev)
    if (points >= MODULES[module.id].points) { modules = [...modules, module.id]; module = null } else module = { ...module, points }
  }
  const team = dev.team.map((d) => {
    const tenure = d.tenure + 1
    return tenure % DEV_PROMOTION_MONTHS === 0 && d.level < DEV_MAX_LEVEL ? { ...d, tenure, level: d.level + 1 } : { ...d, tenure }
  })
  return { ...dev, team, modules, module, points: Math.min(PROGRAM_POINTS, dev.points + gain) }
}

export function isValidDevOffice(value: unknown, level: number): value is DevOffice {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const v = value as Record<string, unknown>
  const keys = Object.keys(v)
  if (keys.length !== 5 || !['team', 'points', 'started', 'modules', 'module'].every((k) => keys.includes(k))) return false
  if (!Array.isArray(v.modules) || new Set(v.modules).size !== v.modules.length || !v.modules.every((id) => (MODULE_IDS as readonly unknown[]).includes(id))) return false
  const programRuns = typeof v.points === 'number' && v.points >= PROGRAM_POINTS
  if ((v.modules.length > 0 || v.module !== null) && !programRuns) return false
  if (v.module !== null) {
    const m = v.module as Record<string, unknown>
    if (typeof m !== 'object' || Object.keys(m).length !== 2 || !(MODULE_IDS as readonly unknown[]).includes(m.id)) return false
    if (!Number.isInteger(m.points) || (m.points as number) < 0 || (m.points as number) >= MODULES[m.id as ModuleId].points || (v.modules as unknown[]).includes(m.id)) return false
  }
  if (!Number.isInteger(v.points) || (v.points as number) < 0 || (v.points as number) > PROGRAM_POINTS) return false
  if (typeof v.started !== 'boolean' || (!v.started && (v.points as number) > 0)) return false
  if (!Array.isArray(v.team) || v.team.length > DEV_MAX) return false
  if (level < 5 && (v.team.length > 0 || v.started)) return false
  const ids = new Set<string>()
  for (const raw of v.team as unknown[]) {
    if (typeof raw !== 'object' || raw === null) return false
    const d = raw as Record<string, unknown>
    if (Object.keys(d).length !== 4) return false
    if (typeof d.id !== 'string' || d.id.length === 0 || d.id.length > 24 || ids.has(d.id)) return false
    ids.add(d.id)
    if (typeof d.name !== 'string' || d.name.length === 0 || d.name.length > 24) return false
    if (!Number.isInteger(d.level) || (d.level as number) < 1 || (d.level as number) > DEV_MAX_LEVEL) return false
    if (!Number.isInteger(d.tenure) || (d.tenure as number) < 0 || (d.tenure as number) > 10_000) return false
  }
  return true
}
