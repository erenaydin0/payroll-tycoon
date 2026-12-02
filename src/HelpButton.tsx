import { useState, type ReactNode } from 'react'
import { useDialogFocus } from './useDialogFocus'

function HelpSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useDialogFocus<HTMLDivElement>(onClose)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div ref={ref} tabIndex={-1} className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="sheet-head"><h2>{title}</h2><button type="button" className="sheet-close" data-autofocus aria-label="Kapat" onClick={onClose}>✕</button></div>
        <div className="sheet-body"><div className="help-text">{children}</div></div>
      </div>
    </div>
  )
}

/** A small "?" that opens a short explanation in a bottom sheet. */
export default function HelpButton({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="help-button" aria-label={`${title} hakkında`} onClick={() => setOpen(true)}>?</button>
      {open && <HelpSheet title={title} onClose={() => setOpen(false)}>{children}</HelpSheet>}
    </>
  )
}
