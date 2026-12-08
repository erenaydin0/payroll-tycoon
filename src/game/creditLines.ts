/**
 * Report and forecast lines of credit (E4): the interest and the building's upkeep are expenses above the tax, the
 * principal of the instalments is a cash flow. Plain numbers in, labelled rows out, shared by the month-close card (in
 * the first-paint bundle, so this file imports no rules) and the İşletme tab. The numbers come from the report's
 * `credit` and `upkeep` and from `forecast().credit`.
 */
export interface CreditLineNumbers {
  kmh: number // overdraft interest inside the limit
  late: number // interest on the deficit beyond the limit
  interest: number // loan interest
  upkeep: number // the owned building's upkeep (0 without a building)
  principal: number // instalments' principal paid
}

export interface CreditRow { id: 'kmh' | 'late' | 'interest' | 'upkeep'; label: string; note: string; value: number }

export const CREDIT_LINE_LABELS = {
  kmh: 'Esnek hesap faizi',
  late: 'Gecikme faizi',
  interest: 'Kredi faizi',
  upkeep: 'Bina bakımı ve vergisi',
  principal: 'Kredi taksitleri (anapara)',
  noRent: 'Kira yok (bina senin)',
} as const

const NOTES: Record<CreditRow['id'], string> = {
  kmh: 'kasa eksi açıldı',
  late: 'limitin üstündeki açık',
  interest: 'taksitlerin faiz kısmı',
  upkeep: 'bakım, sigorta, emlak vergisi',
}

/** The expense rows (negative values) of the month, in the order they sit among the operating lines. */
export function creditExpenseRows(lines: Pick<CreditLineNumbers, 'kmh' | 'late' | 'interest' | 'upkeep'>): CreditRow[] {
  return (['upkeep', 'interest', 'kmh', 'late'] as const)
    .filter((id) => lines[id] > 0)
    .map((id) => ({ id, label: CREDIT_LINE_LABELS[id], note: NOTES[id], value: -lines[id] }))
}

/** True when the month's rent line is replaced by "Kira yok": the company owns the building (it then pays upkeep). */
export const rentFree = (upkeep: number): boolean => upkeep > 0
