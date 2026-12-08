import { INDEX_BASE, priced } from './inflation'
import { sbText } from './format'
import { TRAINING_CAPACITY } from './shop'
import { hasKeys, isInt, isPlainObject } from './guards'

export const SYSTEMS_CAPACITY = 20

export const COURSES = {
  law: { label: 'Mevzuat', effect: 'Hata payı −2 puan' },
  automation: { label: 'Otomasyon / Tablo', effect: `Kapasite +${sbText(TRAINING_CAPACITY)}` },
  relations: { label: 'Müşteri İlişkileri', effect: 'Atanan müşterilere ay sonunda +2 memnuniyet' },
} as const
export type Course = keyof typeof COURSES
export const COURSE_IDS = Object.keys(COURSES) as Course[]
export type Courses = Partial<Record<Course, number>>

export function lawCourses(total: number, courses?: Courses): number {
  return total - (courses?.automation ?? 0) - (courses?.relations ?? 0)
}

export function validCourses(value: unknown, total: unknown): boolean {
  if (value === undefined) return true
  return isInt(total) && isPlainObject(value) && hasKeys(value, [], COURSE_IDS) &&
    Object.values(value).every((count) => isInt(count) && count > 0 && count <= total) &&
    Object.values(value).reduce<number>((sum, count) => sum + Number(count), 0) <= total
}

export const FOUNDER_ARCHETYPES = {
  inspector: { label: 'Eski Müfettiş', detail: 'Kurucunun hata payı 3 puan daha düşük başlar.' },
  sales: { label: 'İyi Hatip / Satışçı', detail: 'Başlangıç itibarı +4. Yeni müşteriler +5 memnuniyetle başlar ve Ocak pazarlığında kabul şansı +5 puan.' },
  systems: { label: 'Sistemci', detail: `Kurucunun aylık kapasitesi +${sbText(SYSTEMS_CAPACITY)}.` },
} as const
export type FounderArchetype = keyof typeof FOUNDER_ARCHETYPES
export const FOUNDER_ARCHETYPE_IDS = Object.keys(FOUNDER_ARCHETYPES) as FounderArchetype[]

export const INSURANCE_PREMIUM_PER_CLIENT = 25_000
export const INSURANCE_COVERAGE = 80
export const FINE_CHANCE = 3
export const FINE_MIN = 1_000_000
export const FINE_MAX = 30_000_000

export function regulatoryFine(errorPenalties: number, index = INDEX_BASE): number {
  return Math.min(priced(FINE_MAX, index), Math.max(priced(FINE_MIN, index), errorPenalties * 3))
}

export function insurancePremium(clientCount: number, index = INDEX_BASE): number {
  return clientCount * priced(INSURANCE_PREMIUM_PER_CLIENT, index)
}

export const TRANSFER_CHANCE = 25
export const TRANSFER_COOLDOWN = 12
export const TRANSFER_MIN_TENURE = 12

/**
 * Annual leave: 14 days a year, owed after a full year of service (Turkish law). The law lets it be split; here it
 * is taken in two one-week parts, in the planned summer month and the month after.
 */
export const ANNUAL_LEAVE_DAYS = 14
export const LEAVE_PARTS = 2
export const LEAVE_MIN_TENURE = 12
export const DAYS_PER_MONTH = 28 // four game weeks of seven days
/** Share of a leave month someone still works: one part (7 of 28 days) is off. */
export const LEAVE_WORK_SHARE = 1 - ANNUAL_LEAVE_DAYS / LEAVE_PARTS / DAYS_PER_MONTH
/** Whether a leave planned to start in `planned` is running in `month` (the planned month and the next one). */
export const onLeave = (planned: number, month: number): boolean => month >= planned && month < planned + LEAVE_PARTS
/** Whether an employee with this tenure (months, counted at the June start of summer) has earned leave. */
export const earnsLeave = (tenure: number): boolean => tenure >= LEAVE_MIN_TENURE

export function summerStart(month: number): number {
  return month - ((month - 1) % 12) + 5
}

export function leaveOptions(month: number): number[] {
  const june = summerStart(month)
  return [june, june + 1, june + 2].filter((option) => option >= month)
}
