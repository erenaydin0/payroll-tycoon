/**
 * Dev-server debug hooks, read from the page address. Never part of a production build (main.tsx loads
 * this file only when import.meta.env.DEV). A debug session plays in memory: the real save is not touched.
 *
 *   /?scenario=18                 18 months played by the screenshot bot, stopped at the next month's start
 *   &stop=monthStart|midMonth|report
 *   &seed=7                       another random stream (offers, candidates, events) from month 2 on
 *   &tab=office|clients|team|invest|finance|profile
 *   &tips=off                     hide the first-run tips
 *   &level=5                      show that office floor (1-5) without playing there: art checks only, the rules still see the played state
 *   &speed=60                     start the real-time clock at 60x (without it a scenario stands still, for stable screenshots)
 *   &kase=150                    start the wallet with that many Kaşe (debug only; production never reads it)
 *   &own=gece,sepya              the themes the debug wallet owns (default: all; `own=` alone: none)
 *
 *   &name=Ad&cash=123456&month=260  override the company name, the cash (kuruş) and the month number (look-only: top bar checks)
 *
 * In the console: GAME.state, GAME.dispatch(action), GAME.scenario(months, stop?, seed?).
 * The hidden <pre id="debuglog"> holds a one-line summary of the current state.
 */
import type { TabId } from '../BottomNav'
import type { GameState } from '../game'
import { errorRisk, capacityOf, utilizationPercent, workloadOf, type OfficeLevel } from '../portfolio'
import { useMemoryStorage } from '../storage'
import { scenario, type Stop } from '../../tools/screens/scenario'

export interface DebugBoot {
  state: GameState
  tab: TabId | null
  label: string
  speed: number | null // the clock's speed-up, or null: the scenario stays in step mode
  kase: number // Kaşe the in-memory wallet starts with
  own: string[] | null // theme ids the in-memory wallet owns; null: every theme
}

const STOPS: readonly Stop[] = ['monthStart', 'midMonth', 'report']
const TABS: readonly TabId[] = ['office', 'clients', 'team', 'invest', 'finance', 'profile']
const STOP_LABEL: Record<Stop, string> = { monthStart: 'ay başı', midMonth: 'ay ortası', report: 'ay raporu' }
const MAX_SPEED = 3600 // one game month per real second

/** Builds a scenario save: `months` played months, left at `stop`, optionally on another seed. */
export function buildScenario(months: number, stop: Stop = 'monthStart', seed?: number): GameState {
  return scenario(months, stop, seed)
}

export function readDebugBoot(search: string): DebugBoot | null {
  const params = new URLSearchParams(search)
  const raw = params.get('scenario')
  if (raw === null) return null
  const months = Math.max(0, Math.min(120, Math.floor(Number(raw) || 0)))
  const stopParam = params.get('stop')
  const stop = STOPS.find((s) => s === stopParam) ?? 'monthStart'
  const seedParam = params.get('seed')
  const seed = seedParam !== null && Number.isFinite(Number(seedParam)) ? Math.abs(Math.floor(Number(seedParam))) : undefined
  const tabParam = params.get('tab')
  const kaseParam = Number(params.get('kase'))
  const ownParam = params.get('own')
  const speedParam = Number(params.get('speed'))
  const speed = Number.isFinite(speedParam) && speedParam >= 1 ? Math.min(MAX_SPEED, speedParam) : null
  useMemoryStorage({ tips: params.get('tips') !== 'off' })
  const state = buildScenario(months, stop, seed)
  const levelParam = Number(params.get('level'))
  const level = Number.isInteger(levelParam) && levelParam >= 1 && levelParam <= 5 ? (levelParam as OfficeLevel) : null
  const nameParam = params.get('name')
  const cashParam = params.get('cash')
  const monthParam = Number(params.get('month'))
  let shown = level && state.portfolio ? { ...state, portfolio: { ...state.portfolio, level } } : state
  if (nameParam && shown.profile) shown = { ...shown, profile: { ...shown.profile, companyName: nameParam.slice(0, 40) } }
  if (cashParam !== null && Number.isFinite(Number(cashParam))) shown = { ...shown, cash: Math.floor(Number(cashParam)) }
  if (Number.isInteger(monthParam) && monthParam >= 1) shown = { ...shown, month: monthParam }
  return {
    state: shown,
    tab: TABS.find((t) => t === tabParam) ?? null,
    label: `Debug · ${months} ay · ${STOP_LABEL[stop]}${seed !== undefined ? ` · seed ${seed}` : ''}${speed ? ` · saat ${speed}×` : ''} · kayıt yazılmaz`,
    speed,
    kase: Number.isFinite(kaseParam) ? Math.max(0, Math.min(100_000, Math.floor(kaseParam))) : 0,
    own: ownParam === null ? null : ownParam.split(',').filter(Boolean),
  }
}

/** GAME.scenario(...) from the console: from then on this tab plays in memory too. */
export function loadScenario(months: number, stop: Stop = 'monthStart', seed?: number): GameState {
  useMemoryStorage({ tips: true })
  return buildScenario(months, stop, seed)
}

/** One line for #debuglog: enough to check a scenario from the command line or a test. */
export function debugLine(state: GameState): string {
  const pf = state.portfolio
  if (!pf) return `month=${state.month} phase=${state.phase} cash=${state.cash} portfolio=none`
  const load = utilizationPercent(workloadOf(pf.clients), capacityOf(pf))
  return [
    `month=${state.month}`, `week=${pf.week}`, `phase=${state.phase}`, `level=${pf.level}`, `cash=${state.cash}`,
    `clients=${pf.clients.length}`, `staff=${pf.employees.length}`, `rep=${pf.reputation}`, `load=${load}%`,
    `risk=${errorRisk(pf)}%`, `seed=${pf.seed}`, `event=${pf.event ? pf.event.id : '-'}`,
  ].join(' ')
}
