/** Old saves keep equipment per desk (`gear`) and employees without `gear`: convert them to per-person equipment on load. */
import { DESK_IDS, isValidLegacyGear, type PersonGear, type PieceId } from '../shop'
import { deskPieces } from './capacity'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** The month the old save is in: the one after its last closed month (same rule as portfolioMonth). */
function monthOf(history: unknown): number {
  const last = Array.isArray(history) ? history[history.length - 1] : undefined
  return isRecord(last) && Number.isInteger(last.month) ? (last.month as number) + 1 : 2
}

/**
 * - Employees without `gear` come with a new laptop bought this month (they worked at full capacity until now).
 * - Desk `gear` (0 nothing, 1 chair, 2 chair and monitor) goes to the people sitting at that desk (the founder desk to the founder).
 * Saves already in the new shape pass through. A legacy `gear` that is not a valid old shape is left alone, so validation rejects it.
 */
export function migrateGear(raw: Record<string, unknown>): Record<string, unknown> {
  const legacy = 'gear' in raw
  if (!legacy && 'founderGear' in raw) return raw
  if (!Array.isArray(raw.employees) || !Number.isInteger(raw.desks)) return raw
  if (legacy && !isValidLegacyGear(raw.gear, raw.desks as number)) return raw
  const month = monthOf(raw.history)
  const levels = (legacy ? raw.gear : {}) as Record<string, number>
  const piecesOf = (level: number): Partial<Record<PieceId, number>> => ({ ...(level >= 1 && { chair: month }), ...(level >= 2 && { monitor: month }) })
  const seats = deskPieces(raw.employees.length, raw.desks as number)
  const employees = (raw.employees as unknown[]).map((employee, index) => {
    if (!isRecord(employee) || 'gear' in employee) return employee
    const deskNumber = seats.findIndex((seat) => seat.people.includes(index)) + 1
    const level = deskNumber > 0 ? levels[DESK_IDS[deskNumber]] ?? 0 : 0
    const gear: PersonGear = { computer: 'new', computerMonth: month, pieces: piecesOf(level) }
    return { ...employee, gear }
  })
  const { gear: _desks, ...rest } = raw
  const founderGear: PersonGear = { computer: 'new', pieces: piecesOf(levels.founder ?? 0) }
  return { ...rest, employees, founderGear }
}
