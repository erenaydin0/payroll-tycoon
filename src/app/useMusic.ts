import { useEffect } from 'react'
import { setMusicLevel, startMusic } from '../music'

/** Background music: starts once (it waits for the first touch) and follows the office level. */
export function useMusic(level: number) {
  useEffect(() => { startMusic() }, [])
  useEffect(() => { setMusicLevel(level) }, [level])
}
