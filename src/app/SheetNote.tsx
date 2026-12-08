import { useCallback, useEffect, useRef, useState } from 'react'
import './shop.css'

export type NoteKind = 'success' | 'info' | 'warning'
export interface Note { kind: NoteKind; message: string }

export const NOTE_VISIBLE_MS = 6000

/**
 * A message inside a sheet or dialog. The app's toast sits behind a sheet on the office tab, so what a purchase or an
 * ad answers is told here, in the place the player pressed. Clears itself; a new message replaces the old one.
 */
export function useNote(): [Note | null, (note: Note | null) => void] {
  const [note, setNote] = useState<Note | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const show = useCallback((next: Note | null) => {
    window.clearTimeout(timer.current)
    setNote(next)
    if (next) timer.current = window.setTimeout(() => setNote(null), NOTE_VISIBLE_MS)
  }, [])
  return [note, show]
}

/** The live region stays mounted (screen readers announce a change of its text); sticky so it is seen while scrolled. */
export function SheetNote({ note }: { note: Note | null }) {
  return (
    <div className="sheet-note-slot" role="status" aria-live="polite">
      {note && <p className={`sheet-note-toast toast-${note.kind}`}>{note.message}</p>}
    </div>
  )
}
