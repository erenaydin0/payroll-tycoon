import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDialogFocus } from './useDialogFocus'

/**
 * Bottom sheet with a title and a close button; Escape and a backdrop tap close it.
 * Without `onClose` it cannot be dismissed (no close button, no Escape, no backdrop tap): the content must offer the way out.
 * Rendered into <body> so a scrolling screen behind it can never clip it (iOS clips fixed children of scroll areas).
 * `full` makes it cover the whole screen, for long lists.
 */
export default function Sheet({ title, onClose, children, full = false, footer }: { title: string; onClose?: () => void; children: ReactNode; full?: boolean; footer?: ReactNode }) {
  const ref = useDialogFocus<HTMLDivElement>(onClose)
  return createPortal(
    <div className={`sheet-backdrop${full ? ' sheet-backdrop-full' : ''}`} onClick={onClose}>
      <div ref={ref} tabIndex={-1} className={`sheet${full ? ' sheet-full' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="sheet-head"><h2>{title}</h2>{onClose && <button type="button" className="sheet-close" data-autofocus aria-label="Kapat" onClick={onClose}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>}</div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-actions">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
