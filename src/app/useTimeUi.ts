import { useCallback, useEffect, useState } from 'react'
import type { GameState } from '../game'
import { pendingRenewals } from '../portfolio/renewal'
import type { HomeSheet } from '../home/HomeSheets'
import type { Waiting } from '../game/timeView'
import type { FeedItem, FeedState } from './feed'

/**
 * What the shell keeps for the time screens: the month-close card the player watched, a request for the office to
 * open a sheet (the report, the feed), and which waiting decision the player chose to open. Time never opens a card
 * or a sheet; every one of these is the player's own tap.
 */
export function useTimeUi(state: GameState, feed: FeedState, goOffice: () => void) {
  const [banner, setBanner] = useState<FeedItem | null>(null)
  const [request, setRequest] = useState<{ sheet: HomeSheet; n: number }>({ sheet: null, n: 0 })
  const [card, setCard] = useState<Waiting['kind'] | null>(null)
  const pf = state.portfolio
  const hasEvent = !!pf?.event
  const hasRenewal = !!pf && pendingRenewals(pf, state.month).length > 0

  useEffect(() => {
    if (feed.announce?.kind === 'close') setBanner(feed.announce)
    else if (!feed.announce) setBanner(null)
  }, [feed.announce])

  // A card that no longer waits (answered, or the clock gave it its default) closes with it.
  useEffect(() => {
    if ((card === 'event' && !hasEvent) || (card === 'renewal' && !hasRenewal)) setCard(null)
  }, [card, hasEvent, hasRenewal])

  const openSheet = useCallback((sheet: HomeSheet) => {
    goOffice()
    setRequest((current) => ({ sheet, n: current.n + 1 }))
  }, [goOffice])
  const dismissBanner = useCallback(() => setBanner(null), [])

  return { banner, dismissBanner, request, openSheet, card, setCard }
}
