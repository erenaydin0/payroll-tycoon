import { CheckIcon, ClientsIcon, ClockIcon, FinanceIcon, HeartIcon, MedalIcon, PayrollIcon, WalletIcon, WarningIcon } from './icons'
import type { DecisionEffect, ImpactKind } from './decisionImpact'
import './decisionImpact.css'

const icons: Record<ImpactKind, typeof CheckIcon> = {
  cash: WalletIcon,
  capacity: FinanceIcon,
  morale: HeartIcon,
  risk: WarningIcon,
  schedule: ClockIcon,
  people: ClientsIcon,
  reputation: MedalIcon,
  payroll: PayrollIcon,
  status: CheckIcon,
}

export function ImpactLabel({ kind, tone, text }: DecisionEffect) {
  // A status line that warns of a loss must not carry the tick of a good outcome.
  const Icon = kind === 'status' && tone === 'loss' ? WarningIcon : icons[kind]
  return <span className={`decision-impact impact-tone-${tone}`}><Icon /><span>{text}</span></span>
}

export default function DecisionImpacts({ effects }: { effects: readonly DecisionEffect[] }) {
  return <ul className="decision-impacts">{effects.map((item) => <li key={item.text}><ImpactLabel {...item} /></li>)}</ul>
}
