import { useEffect } from 'react'
import { preloadAvatar } from '../avatarArt'
import type { GameState } from '../game'
import { KOKSAL_LOOK, employeeLook, lookFor, lookOf } from '../look'

/** Warms the avatar cache for everyone who can appear on screen, so portraits never pop in. */
export function usePreloadPeople(state: GameState) {
  const pf = state.portfolio
  const profile = state.profile
  const employees = pf?.employees
  const developers = pf?.dev.team
  const manager = pf?.branch?.manager
  const hasTekir = (pf?.level ?? 1) >= 2
  const hasKoksal = pf?.koksal
  useEffect(() => {
    if (profile) preloadAvatar(lookOf(profile))
    for (const person of employees ?? []) preloadAvatar(lookFor(person))
    for (const person of developers ?? []) preloadAvatar(employeeLook(person.name))
    if (manager) preloadAvatar(employeeLook(manager.name))
    if (hasTekir) preloadAvatar(undefined, true)
    if (hasKoksal) preloadAvatar(KOKSAL_LOOK)
  }, [profile, employees, developers, manager, hasTekir, hasKoksal])
}
