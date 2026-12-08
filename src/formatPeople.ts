/** Number and span words of the people screens (kept out of format.ts, which the startup path shares). */

/** Basis points as a percentage: 2000 -> "%20", 50 -> "%0,5", 0 -> "–" (odds tables). */
export const bpText = (bp: number): string => (bp === 0 ? '–' : `%${(bp / 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`)

/** A span of months for people: 5 -> "5 ay", 14 -> "14 ay", 62 -> "5 yıl 2 ay", 360 -> "30 yıl". */
export function spanText(months: number): string {
  if (months <= 24) return `${months} ay`
  const years = Math.floor(months / 12)
  const rest = months % 12
  return rest === 0 ? `${years} yıl` : `${years} yıl ${rest} ay`
}
