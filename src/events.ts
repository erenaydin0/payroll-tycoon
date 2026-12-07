/**
 * Payroll Tycoon - data for random event cards and monthly goals.
 * Types, tables and validators only; the rules live in eventRules.ts and portfolio.ts.
 */
import { INDEX_BASE } from './inflation'
import { revenueShare } from './economy'
import { OPPORTUNITY } from './portfolio/spendingRules'
import { hasKeys, isInt, isPlainObject } from './guards'
import type { OfficeLevel } from './portfolio/model'
import { isRivalId, type RivalId } from './rivals'

export const EVENT_IDS = ['urgent', 'sick', 'outage', 'rival', 'referral', 'raise', 'collection', 'rush', 'tea', 'wedding', 'birthday', 'idea', 'visit', 'promotion', 'intern', 'story', 'rival-attack', 'headhunt', 'interim', 'informal', 'opportunity'] as const
export type EventChoice = 'a' | 'b' | 'c'
export type EventId = (typeof EVENT_IDS)[number]

/** An unanswered event card. Stored in the save so a reload shows the same card. */
export interface PendingEvent {
  id: EventId
  clientId: string | null
  employeeId: string | null
  /** Money (kuruş) or capacity in sb the card is about, fixed when the card is drawn. */
  amount: number
  /** Set on (and only on) 'story' cards: which story chain and which chapter (1-based) the card tells. */
  story?: { id: StoryId; chapter: number }
  rivalId?: RivalId // old rival cards default to Kartal Bordro
  clients?: string[] // 'opportunity' cards only: the bundle of a closing office's clients on offer
}

/** Client story chains (see stories.ts): ids and how many chapters each one has. */
export const STORY_CHAPTERS = {
  'mavi-firin-ikinci-sube': 3,
  'ahmet-efendi-subeler': 3,
  'carsi-bakkal-subeler': 3,
  'mert-nalbur-degisen-liste': 3,
  'deniz-kafe-ik-muduru': 2,
  'kuzey-market-holding': 2,
  'sahil-pansiyon-sezon': 3,
  'yildiz-kuafor-tabela': 2,
  'lale-eczanesi-denetim': 2,
} as const
export type StoryId = keyof typeof STORY_CHAPTERS
export const STORY_IDS = Object.keys(STORY_CHAPTERS) as StoryId[]

/** How far a story has got: the last finished chapter, the choices made so far ('a'/'b' per chapter) and the month the next chapter may appear. */
export interface StoryProgress {
  chapter: number
  choice: string
  nextMonth: number
}

export function isStoryId(value: unknown): value is StoryId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(STORY_CHAPTERS, value)
}

export function isValidStories(value: unknown): value is Record<string, StoryProgress> {
  if (!isPlainObject(value)) return false
  return Object.entries(value).every(([id, raw]) =>
    isStoryId(id) &&
    isPlainObject(raw) &&
    Object.keys(raw).length === 3 &&
    isInt(raw.chapter) && raw.chapter >= 1 && raw.chapter <= STORY_CHAPTERS[id] &&
    typeof raw.choice === 'string' && /^[ab]+$/.test(raw.choice) && raw.choice.length === raw.chapter &&
    isInt(raw.nextMonth) && raw.nextMonth >= 0 && raw.nextMonth < 100_000)
}

export const MAX_EVENTS_PER_MONTH = 1
export const EVENT_CHANCE_PERCENT = 30
export const MONTH_START_CHANCE_PERCENT = 20 // the month-start agenda card
export const WEEK_MOD_MIN = -20_000
export const WEEK_MOD_MAX = 20_000
export const RISK_BOOST_MAX = 40

export const GOAL_IDS = ['ontime', 'load', 'cash', 'clients', 'noerror'] as const
export type GoalId = (typeof GOAL_IDS)[number]

export interface PortfolioGoal {
  id: GoalId
  target: number // cash target (kuruş) or client count; 0 when unused
  reward?: number // amount fixed when the goal is issued (garage amount when omitted)
}

export interface GoalResult extends PortfolioGoal {
  met: boolean
}

export { revenueShare } from './economy'

const GOAL_REWARD_POINTS: Record<GoalId, number> = { ontime: 100, load: 75, cash: 100, clients: 150, noerror: 75 }
export const goalRewardFor = (level: OfficeLevel, id: GoalId, index = INDEX_BASE): number => revenueShare(level, GOAL_REWARD_POINTS[id], index)
export const GOAL_REWARD = Object.fromEntries(GOAL_IDS.map((id) => [id, goalRewardFor(1, id)])) as Record<GoalId, number>
export const goalReward = (goal: PortfolioGoal): number => goal.reward ?? GOAL_REWARD[goal.id]
/** Every reward a goal issued at one of these price levels can carry. */
export function goalRewardsAt(id: GoalId, indices: readonly number[]): Set<number> {
  return new Set(indices.flatMap((index) => ([1, 2, 3, 4, 5] as const).map((level) => goalRewardFor(level, id, index))))
}
export const goalCashStep = (level: OfficeLevel, index = INDEX_BASE): number => revenueShare(level, 500, index)
export function goalCashTarget(level: OfficeLevel, cash: number, index = INDEX_BASE): number {
  const target = Math.max(0, cash) + goalCashStep(level, index)
  const unit = 10 ** (Math.floor(Math.log10(target)) - 2)
  return Math.ceil(target / unit) * unit
}
export const GOALS_PER_MONTH = 3

export function isPendingEvent(value: unknown): value is PendingEvent {
  return (
    isPlainObject(value) &&
    hasKeys(value, ['id', 'clientId', 'employeeId', 'amount'], ['story', 'rivalId', 'clients']) &&
    (value.id === 'opportunity') === (value.clients !== undefined) &&
    (value.clients === undefined || (Array.isArray(value.clients) && value.clients.length > 0 && value.clients.length <= OPPORTUNITY.maxClients &&
      new Set(value.clients).size === value.clients.length && value.clients.every((id) => typeof id === 'string' && id.length > 0))) &&
    (value.rivalId === undefined || ((value.id === 'rival' || value.id === 'rival-attack' || value.id === 'headhunt') && isRivalId(value.rivalId))) &&
    typeof value.id === 'string' &&
    (EVENT_IDS as readonly string[]).includes(value.id) &&
    (value.clientId === null || typeof value.clientId === 'string') &&
    (value.employeeId === null || typeof value.employeeId === 'string') &&
    isInt(value.amount) &&
    value.amount >= 0 &&
    (value.id === 'story') === (value.story !== undefined) &&
    (value.story === undefined ||
      (isPlainObject(value.story) && Object.keys(value.story).length === 2 && isStoryId(value.story.id) && isInt(value.story.chapter) &&
        value.story.chapter >= 1 && value.story.chapter <= STORY_CHAPTERS[value.story.id] && typeof value.clientId === 'string'))
  )
}

export function isPortfolioGoal(value: unknown): value is PortfolioGoal {
  return (
    isPlainObject(value) &&
    hasKeys(value, ['id', 'target'], ['reward']) &&
    typeof value.id === 'string' &&
    (GOAL_IDS as readonly string[]).includes(value.id) &&
    isInt(value.target) &&
    value.target >= 0 &&
    (value.reward === undefined || (isInt(value.reward) && value.reward > 0)) // the exact amount is checked against the price path in validatePortfolio
  )
}

export function isGoalResult(value: unknown): value is GoalResult {
  if (!isPlainObject(value) || typeof value.met !== 'boolean') return false
  const { met: _met, ...goal } = value
  return isPortfolioGoal(goal)
}
