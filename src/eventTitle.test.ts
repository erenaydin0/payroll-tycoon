import { describe, expect, it } from 'vitest'
import { playMonth, policies, startGame } from './balanceBot'
import { EVENT_IDS, type EventId } from './events'
import { eventTitle, rollEvent } from './eventRules'
import { describeEvent } from './eventView'

describe('eventTitle', () => {
  it('is the card title describeEvent gives, for every card the game rolls', () => {
    const seen = new Set<EventId>()
    for (const seed of [3, 17, 42]) {
      let s = startGame(seed)
      while (s.month < 140) {
        s = playMonth(s, policies.managed)
        const pf = s.portfolio!
        for (const week of [1, 2, 3, 4]) {
          const ev = rollEvent({ ...pf, week, event: null }, s.month, week)
          if (!ev) continue
          seen.add(ev.id)
          // Month 4 turns the outage card into the late documents card.
          for (const month of [s.month, 4]) expect(eventTitle(ev, pf, month)).toBe(describeEvent(ev, pf, month).title)
        }
      }
    }
    expect(seen.size).toBeGreaterThan(EVENT_IDS.length / 2)
  }, 120_000)
})
