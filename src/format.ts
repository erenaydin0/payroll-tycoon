import { formatMoney } from './game/money'

const integerFormat = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 })
const goalCashFormat = new Intl.NumberFormat('tr-TR', { maximumSignificantDigits: 3 })

export const countText = (value: number): string => integerFormat.format(value)
export const sbText = (value: number): string => `${countText(value)} sb`
export const goalTl = (minor: number): string => `${goalCashFormat.format(minor / 100)} TL`

/** Whole lira for the screen: 83.899,33 TL -> 83.899 TL. The game still counts in kuruş. */
export const tl = (minor: number): string => formatMoney(Math.round(minor / 100) * 100).replace(/,00 TL$/, ' TL')

/** Compact lira for narrow UI; values remain in kuruş. */
export const tlShort = (minor: number): string => Math.abs(minor) < 100_000_000
  ? tl(minor)
  : `${(minor / 100_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} mn TL`

/** Narrowest lira text: whole lira below 1 mn, then "1,64 mn TL", "100 mr TL", "2,5 tn TL" (milyon, milyar, trilyon). */
export function tlCompact(minor: number): string {
  const lira = Math.abs(minor) / 100
  if (lira < 1_000_000) return tl(minor)
  const [divisor, unit] = lira >= 1e12 ? [1e12, 'tn'] : lira >= 1e9 ? [1e9, 'mr'] : [1e6, 'mn']
  return `${(Math.sign(minor) * lira / divisor).toLocaleString('tr-TR', { maximumFractionDigits: lira / divisor >= 100 ? 0 : lira / divisor >= 10 ? 1 : 2 })} ${unit} TL`
}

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

/** Basis points as a percentage: 2000 -> "%20", 50 -> "%0,5", 0 -> "–" (odds tables). */
export const bpText = (bp: number): string => (bp === 0 ? '–' : `%${(bp / 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`)

/** A span of months for people: 5 -> "5 ay", 14 -> "14 ay", 62 -> "5 yıl 2 ay", 360 -> "30 yıl". */
export function spanText(months: number): string {
  if (months <= 24) return `${months} ay`
  const years = Math.floor(months / 12)
  const rest = months % 12
  return rest === 0 ? `${years} yıl` : `${years} yıl ${rest} ay`
}
