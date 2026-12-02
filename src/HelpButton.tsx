import { useState, type ReactNode } from 'react'
import Sheet from './Sheet'

/** A small "?" that opens a short explanation in a bottom sheet. */
export default function HelpButton({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="help-button" aria-label={`${title} hakkında`} onClick={() => setOpen(true)}>?</button>
      {open && <Sheet title={title} onClose={() => setOpen(false)}><div className="help-text">{children}</div></Sheet>}
    </>
  )
}
