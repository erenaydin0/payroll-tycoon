import type { ReactNode } from 'react'
import { useDialogFocus } from './useDialogFocus'

/** Bottom sheet with a title and a close button; Escape and a backdrop tap close it. */
export default function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useDialogFocus<HTMLDivElement>(onClose)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div ref={ref} tabIndex={-1} className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="sheet-head"><h2>{title}</h2><button type="button" className="sheet-close" data-autofocus aria-label="Kapat" onClick={onClose}>✕</button></div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}
