import { useEffect } from 'react'
import { gameStorage } from '../storage'
import type { FeedState } from './feed'
import { FEED_STORAGE_KEY } from './shell'

/** Keeps the feed's items across restarts (outside the save: it is history, not game state). */
export function useFeedStorage(feed: FeedState) {
  useEffect(() => {
    try { gameStorage.setItem(FEED_STORAGE_KEY, JSON.stringify(feed.items)) } catch { /* private mode: the feed starts empty next time */ }
  }, [feed.items])
}
