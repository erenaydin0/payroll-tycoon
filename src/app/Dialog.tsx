import type { ReactNode } from 'react'
import { useDialogFocus } from '../useDialogFocus'

/** Backdrop + dialog box with focus moved in on open and restored on close; Escape closes it only when `onClose` is given. */
export default function Dialog({ className, role, label, backdropClass, onClose, children }: { className: string; role: 'dialog' | 'alertdialog'; label: string; backdropClass: string; onClose?: () => void; children: ReactNode }) {
  const ref = useDialogFocus<HTMLDivElement>(onClose)
  return (
    <div className={backdropClass} onClick={onClose}>
      <div ref={ref} tabIndex={-1} className={className} role={role} aria-modal="true" aria-label={label} onClick={(event) => event.stopPropagation()}>
        {children}
      </div>
    </div>
  )
}
