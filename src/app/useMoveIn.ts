import { useEffect, useRef, useState } from 'react'

export type MoveInLevel = 0 | 2 | 3 | 4 | 5

/** Shows the move-in card once whenever the office level goes up (never after a load). */
export function useMoveIn(level: number) {
  const [movedIn, setMovedIn] = useState<MoveInLevel>(0)
  const lastLevel = useRef<number>(level)

  useEffect(() => {
    if (level > lastLevel.current && (level === 2 || level === 3 || level === 4 || level === 5)) setMovedIn(level)
    lastLevel.current = level
  }, [level])

  /** A loaded game starts at its own level without a move-in card. */
  const resetLevel = (to: number) => { lastLevel.current = to }

  return { movedIn, setMovedIn, resetLevel }
}
