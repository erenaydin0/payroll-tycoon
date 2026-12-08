import { useEffect } from 'react'
import { unlockAudioOnInteraction } from '../sound'

// The music engine loads after the first paint. The audio unlock listens from the start, so a tap made before the
// engine arrives still unlocks audio and the music starts as soon as it loads, as before the split.
const music = () => import('../music')
const nothing = () => {}

/** Background music: starts once (it waits for the first touch) and follows the office level. */
export function useMusic(level: number) {
  useEffect(() => {
    unlockAudioOnInteraction(nothing)
    void music().then((m) => m.startMusic(), nothing)
  }, [])
  useEffect(() => { void music().then((m) => m.setMusicLevel(level), nothing) }, [level])
}
