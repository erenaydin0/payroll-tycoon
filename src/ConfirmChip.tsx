import { useState } from 'react'

/** A chip for an irreversible action: the first tap asks "Emin misin?", the second ("Evet") runs it. */
export default function ConfirmChip({ label, confirmLabel = 'Evet', onConfirm, className = 'chip chip-quiet' }: { label: string; confirmLabel?: string; onConfirm: () => void; className?: string }) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button type="button" className={className} onClick={() => setAsking(true)}>{label}</button>
  return (
    <span className="confirm-inline" role="group" aria-label={`${label}: onay`}>
      <small>Emin misin?</small>
      <button type="button" className="chip chip-danger" data-autofocus onClick={() => { setAsking(false); onConfirm() }}>{confirmLabel}</button>
      <button type="button" className="chip" onClick={() => setAsking(false)}>Vazgeç</button>
    </span>
  )
}
