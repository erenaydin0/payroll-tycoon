import { useState, type ReactNode } from 'react'

/** A chip for an irreversible action: the first tap asks "Emin misin?", the second ("Evet") runs it. */
/** With `icon`, the first button shows only the icon (the label becomes its accessible name). */
export default function ConfirmChip({ label, confirmLabel = 'Evet', onConfirm, className = 'chip chip-quiet', icon }: { label: string; confirmLabel?: string; onConfirm: () => void; className?: string; icon?: ReactNode }) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button type="button" className={className} aria-label={icon ? label : undefined} title={icon ? label : undefined} onClick={() => setAsking(true)}>{icon ?? label}</button>
  return (
    <span className="confirm-inline" role="group" aria-label={`${label}: onay`}>
      <small>Emin misin?</small>
      <button type="button" className="chip chip-danger" data-autofocus onClick={() => { setAsking(false); onConfirm() }}>{confirmLabel}</button>
      <button type="button" className="chip" onClick={() => setAsking(false)}>Vazgeç</button>
    </span>
  )
}
