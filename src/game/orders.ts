/**
 * Standing orders (Talimatlar): the player's settings for what the office decides on its own while they are away.
 * The rules that act on them are in orderRules.ts.
 */
import { hasKeys, isInt, isPlainObject } from '../guards'

export interface Orders {
  offers: boolean // sign offers the team can deliver on time...
  maxLoad: number // ...as long as the workload stays at or below this percent of capacity
  overtime: boolean // busy overtime while a delivery is at risk, normal pace otherwise
  tea: boolean // frequent tea breaks when the team's average morale drops below TEA_ORDER_MORALE
  gear: boolean // buy missing equipment, fastest payback first...
  gearReserve: number // ...keeping this many months of running costs in the cash
  cashGuard: boolean // when the month would end below zero (below the overdraft with "kmh" on): overtime off, no new clients, no purchases
  kmh: boolean // "Esnek hesabı kullan": the overdraft covers a deficit at the close (off: any deficit is a missed payment)
  repay: boolean // "Taksitleri erken öde": cash above the reserve pays the dearest loan down...
  repayReserve: number // ...keeping this many months of running costs in the cash
  replace: boolean // fill a vacancy (retirement, resignation, a rival's offer taken) from the candidate pool
  counter: boolean // answer a rival's offer to a good employee with the counter raise when it pays (people.ts, offerAnswer)
}

/**
 * The overdraft is on by default: a short dip then costs interest instead of score and a step toward restructuring.
 * Early repayment is on with a six-month reserve: every loan costs more than the deposit rate earns, and the reserve
 * is twice the equipment order's, so equipment is bought first.
 */
export const DEFAULT_ORDERS: Orders = { offers: true, maxLoad: 85, overtime: true, tea: true, gear: true, gearReserve: 3, cashGuard: true, kmh: true, repay: true, repayReserve: 6, replace: true, counter: true }
export const MAX_LOAD_RANGE = { min: 50, max: 100 } as const
export const GEAR_RESERVE_RANGE = { min: 1, max: 12 } as const
export const REPAY_RESERVE_RANGE = { min: 1, max: 24 } as const
export const TEA_ORDER_MORALE = 50

const ORDER_KEYS = Object.keys(DEFAULT_ORDERS)

export function isValidOrders(value: unknown): value is Orders {
  return isPlainObject(value) && hasKeys(value, ORDER_KEYS, []) &&
    ['offers', 'overtime', 'tea', 'gear', 'cashGuard', 'kmh', 'repay', 'replace', 'counter'].every((key) => typeof value[key] === 'boolean') &&
    isInt(value.repayReserve) && value.repayReserve >= REPAY_RESERVE_RANGE.min && value.repayReserve <= REPAY_RESERVE_RANGE.max &&
    isInt(value.maxLoad) && value.maxLoad >= MAX_LOAD_RANGE.min && value.maxLoad <= MAX_LOAD_RANGE.max &&
    isInt(value.gearReserve) && value.gearReserve >= GEAR_RESERVE_RANGE.min && value.gearReserve <= GEAR_RESERVE_RANGE.max
}

/** The orders with a player's change applied, or null when the change is not valid. */
export function mergeOrders(orders: Orders, change: Partial<Orders>): Orders | null {
  if (!isPlainObject(change) || Object.keys(change).some((key) => !ORDER_KEYS.includes(key))) return null
  const next = { ...orders, ...change }
  return isValidOrders(next) ? next : null
}
