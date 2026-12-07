import { formatMoney } from './game'
import { capacityOf, effectiveCapacity, type Portfolio } from './portfolio'

/** Whole lira for the screen: 83.899,33 TL -> 83.899 TL. The game still counts in kuruş. */
export const tl = (minor: number): string => formatMoney(Math.round(minor / 100) * 100).replace(/,00 TL$/, ' TL')

/** Compact lira for narrow UI; values remain in kuruş. */
export const tlShort = (minor: number): string => Math.abs(minor) < 100_000_000
  ? tl(minor)
  : `${(minor / 100_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} mn TL`

/** Turkish possessive suffix for a number, as read aloud: 47 -> "si" (kırk yedi), 60 -> "ı" (altmış), 30 -> "u" (otuz). */
export function possessive(n: number): string {
  const v = Math.abs(Math.round(n))
  const ones = ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u']
  const tens = ['ı', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı']
  if (v % 10 !== 0) return ones[v % 10]
  if (v === 0) return 'ı'
  if (v % 100 === 0) return v % 1000 === 0 ? 'i' : 'ü'
  return tens[Math.floor(v / 10) % 10]
}

/** "%47'si", "%60'ı": a percentage with its possessive suffix. */
export const percentOf = (n: number): string => `%${n}'${possessive(n)}`

/** Signed amount for statements: "+ 1.500 TL" / "− 450 TL". */
export const signedTl = (minor: number): string => `${minor < 0 ? '−' : '+'} ${tl(Math.abs(minor))}`

/** Team capacity as a stat, plus this month's figure when events, the calendar or load change it ("48 · bu ay 44"). */
export function capacityText(pf: Portfolio): string {
  const nominal = capacityOf(pf)
  const month = effectiveCapacity(pf) + pf.weekMod
  return month === nominal ? `${nominal} sb` : `${nominal} sb · bu ay ${month}`
}
