/** Currency and money formatting. */


export const CURRENCY = {
  code: 'TRY',
  name: 'TL',
  minorUnitsPerMajor: 100,
} as const


/**
 * Small display helper. 570000 -> "5.700,00 TL".
 */
export function formatMoney(minorUnits: number): string {
  if (!Number.isSafeInteger(minorUnits)) {
    return 'Geçersiz tutar'
  }
  const sign = minorUnits < 0 ? '-' : ''
  const absolute = Math.abs(minorUnits)
  const major = Math.floor(absolute / CURRENCY.minorUnitsPerMajor)
  const minor = absolute % CURRENCY.minorUnitsPerMajor
  const grouped = String(major).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}${grouped},${String(minor).padStart(2, '0')} ${CURRENCY.name}`
}
