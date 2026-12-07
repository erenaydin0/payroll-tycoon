import { useEffect, useRef, useState } from 'react'
import type { Portfolio } from '../portfolio'

export type Ping = { id: string; kind: 'ok' | 'late'; x: number; y: number }

/**
 * Short-lived bubbles over the office: a mood bubble over a person whose morale just moved, and week-result
 * pings over the desks (a tick for each client delivered, a "!" for each that went late).
 */
export function useSceneReactions(pf: Portfolio | null | undefined) {
  // A mood bubble pops up over a person for a few seconds when their morale just moved (event, course, tea, month end).
  const [moods, setMoods] = useState<Record<string, 'low' | 'high'>>({})
  const lastMorale = useRef<Record<string, number>>({})
  const timers = useRef<number[]>([])
  const employees = pf?.employees
  useEffect(() => {
    const fresh: Record<string, 'low' | 'high'> = {}
    const seen: Record<string, number> = {}
    for (const e of employees ?? []) {
      seen[e.id] = e.morale
      const before = lastMorale.current[e.id]
      if (before !== undefined && Math.abs(e.morale - before) >= 3) fresh[e.name] = e.morale > before ? 'high' : 'low'
    }
    lastMorale.current = seen
    const names = Object.keys(fresh)
    if (names.length === 0) return
    setMoods((current) => ({ ...current, ...fresh }))
    const timer = window.setTimeout(() => {
      timers.current = timers.current.filter((id) => id !== timer)
      setMoods((current) => {
        const next = { ...current }
        for (const name of names) delete next[name]
        return next
      })
    }, 3600)
    timers.current.push(timer)
  }, [employees])
  useEffect(() => () => { timers.current.forEach((id) => window.clearTimeout(id)) }, [])

  // Week result pings over the desks: a tick for each client delivered this week, a "!" for each that went late.
  const [pings, setPings] = useState<Ping[]>([])
  const lastClients = useRef<Record<string, { settled: boolean; late: boolean }> | null>(null)
  const clients = pf?.clients
  useEffect(() => {
    const seen: Record<string, { settled: boolean; late: boolean }> = {}
    const fresh: Ping[] = []
    const before = lastClients.current
    for (const c of clients ?? []) {
      seen[c.id] = { settled: c.settled, late: c.late }
      const prev = before?.[c.id]
      if (!prev) continue
      const kind = !prev.late && c.late ? 'late' : !prev.settled && c.settled ? 'ok' : null
      if (kind) fresh.push({ id: `${c.id}-${Date.now()}`, kind, x: 22 + Math.random() * 56, y: 30 + Math.random() * 30 })
    }
    lastClients.current = seen
    if (fresh.length === 0) return
    const shown = fresh.slice(0, 6)
    setPings((current) => [...current, ...shown])
    const timer = window.setTimeout(() => {
      timers.current = timers.current.filter((id) => id !== timer)
      setPings((current) => current.filter((p) => !shown.some((s) => s.id === p.id)))
    }, 3600)
    timers.current.push(timer)
  }, [clients])

  return { moods, pings }
}
