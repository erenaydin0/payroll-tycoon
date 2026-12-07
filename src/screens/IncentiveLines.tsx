import './incentives.css'
import { signedTl } from '../format'
import { INCENTIVE_LINE_IDS, INCENTIVE_LINE_LABELS, incentiveNet, isIncentiveCost, type IncentiveLines as Lines } from '../portfolio'

/** The month's incentive lines as signed amounts: gains positive, costs (the quota fine, the late fee, a clawback) negative. */
export function signedIncentiveLines(lines: Lines | undefined): { id: string; label: string; value: number }[] {
  return INCENTIVE_LINE_IDS.filter((id) => (lines?.[id] ?? 0) !== 0)
    .map((id) => ({ id, label: INCENTIVE_LINE_LABELS[id], value: (isIncentiveCost(id) ? -1 : 1) * lines![id]! }))
}

const tone = (value: number) => value > 0 ? 'gain' : value < 0 ? 'loss' : 'neutral'

/**
 * The "Teşvikler" group of a report or forecast: a head with the group's net, then one line per incentive.
 * `finance` renders rows for the finance report card, `month` renders the month-close list rows.
 */
export default function IncentiveLines({ lines, variant }: { lines: Lines | undefined; variant: 'finance' | 'month' }) {
  const rows = signedIncentiveLines(lines)
  if (rows.length === 0) return null
  const net = incentiveNet(lines)
  if (variant === 'month') {
    return <>
      <li className="mc-row mc-group"><span>Teşvikler</span><b className={net < 0 ? 'is-neg' : ''}>{signedTl(net)}</b></li>
      {rows.map((row) => <li key={row.id} className="mc-row mc-sub"><span>{row.label}</span><b className={row.value < 0 ? 'is-neg' : ''}>{signedTl(row.value)}</b></li>)}
    </>
  }
  return <>
    <div className="finance-row finance-group"><span>Teşvikler</span><strong className={`finance-amount-${tone(net)}`}>{signedTl(net)}</strong></div>
    {rows.map((row) => <div key={row.id} className="finance-row finance-sub"><span>{row.label}</span><strong className={`finance-amount-${tone(row.value)}`}>{signedTl(row.value)}</strong></div>)}
  </>
}
