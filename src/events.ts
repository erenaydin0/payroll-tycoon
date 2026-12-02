/**
 * Payroll Tycoon - data for random event cards and monthly goals.
 * Types, tables and validators only; the rules live in eventRules.ts and portfolio.ts.
 */

export const EVENT_IDS = ['urgent', 'sick', 'outage', 'rival', 'referral', 'raise', 'collection', 'rush', 'tea', 'wedding', 'birthday', 'idea', 'visit', 'promotion', 'intern'] as const
export type EventId = (typeof EVENT_IDS)[number]

/** An unanswered event card. Stored in the save so a reload shows the same card. */
export interface PendingEvent {
  id: EventId
  clientId: string | null
  employeeId: string | null
  /** Money (kuruş) or capacity points the card is about, fixed when the card is drawn. */
  amount: number
}

export const MAX_EVENTS_PER_MONTH = 1
export const EVENT_CHANCE_PERCENT = 30
export const MONTH_START_CHANCE_PERCENT = 20 // the month-start agenda card
export const WEEK_MOD_MIN = -60
export const WEEK_MOD_MAX = 12
export const RISK_BOOST_MAX = 40

export const GOAL_IDS = ['ontime', 'load', 'cash', 'clients', 'noerror'] as const
export type GoalId = (typeof GOAL_IDS)[number]

export interface PortfolioGoal {
  id: GoalId
  target: number // cash target (kuruş) or client count; 0 when unused
}

export interface GoalResult extends PortfolioGoal {
  met: boolean
}

export const GOAL_REWARD: Record<GoalId, number> = {
  ontime: 20_000,
  load: 15_000,
  cash: 20_000,
  clients: 30_000,
  noerror: 15_000,
}

export const GOAL_CASH_STEP = 300_000
export const GOALS_PER_MONTH = 3

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

export function isPendingEvent(value: unknown): value is PendingEvent {
  return (
    isObj(value) &&
    Object.keys(value).length === 4 &&
    typeof value.id === 'string' &&
    (EVENT_IDS as readonly string[]).includes(value.id) &&
    (value.clientId === null || typeof value.clientId === 'string') &&
    (value.employeeId === null || typeof value.employeeId === 'string') &&
    isInt(value.amount) &&
    value.amount >= 0 &&
    value.amount < 100_000_000
  )
}

export function isPortfolioGoal(value: unknown): value is PortfolioGoal {
  return (
    isObj(value) &&
    Object.keys(value).length === 2 &&
    typeof value.id === 'string' &&
    (GOAL_IDS as readonly string[]).includes(value.id) &&
    isInt(value.target) &&
    value.target >= 0
  )
}

export function isGoalResult(value: unknown): value is GoalResult {
  return isObj(value) && Object.keys(value).length === 3 && typeof value.met === 'boolean' &&
    isPortfolioGoal({ id: value.id, target: value.target })
}
