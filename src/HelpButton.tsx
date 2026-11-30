import { useState, type ReactNode } from 'react'

/** A small "?" that opens a short explanation in a bottom sheet. */
export default function HelpButton({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="help-button" aria-label={`${title} hakkında`} onClick={() => setOpen(true)}>?</button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
            <div className="sheet-head"><h2>{title}</h2><button type="button" className="sheet-close" aria-label="Kapat" onClick={() => setOpen(false)}>✕</button></div>
            <div className="sheet-body"><div className="help-text">{children}</div></div>
          </div>
        </div>
      )}
    </>
  )
}
