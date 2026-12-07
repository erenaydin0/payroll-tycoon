import { useSyncExternalStore } from 'react'
import { storage, systemBars } from '../platform'
import { isThemeUnlocked, ownedThemeIds } from './ownership'
import { DEFAULT_THEME_ID, isDarkTheme, themeById, type ThemeId } from './themes'
import './themes.css'

/** The chosen theme lives under its own key, apart from the game save, so a new game or a restore never touches it. */
export const THEME_STORAGE_KEY = 'payroll-tycoon.theme'

let current: ThemeId = DEFAULT_THEME_ID
const listeners = new Set<() => void>()

/** The saved theme, or the default when none is saved, the id is unknown or the player no longer owns it. */
export function savedThemeId(): ThemeId {
  const theme = themeById(storage.getItem(THEME_STORAGE_KEY))
  return isThemeUnlocked(theme.id, ownedThemeIds()) ? theme.id : DEFAULT_THEME_ID
}

/** Puts a theme on the page: `data-theme` on the root (the CSS does the rest) and the status bar colour. */
function show(id: ThemeId): void {
  const theme = themeById(id)
  const root = document.documentElement
  if (theme.id === DEFAULT_THEME_ID) root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme.id)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.themeColor)
  systemBars.setContent(isDarkTheme(theme) ? 'light' : 'dark') // icons that contrast with the bar
  current = theme.id
  listeners.forEach((listener) => listener())
}

/** Called once before the first render so the saved theme is on screen from the first frame. */
export function applySavedTheme(): void {
  show(savedThemeId())
}

/** The player's pick: saved, then shown. */
export function chooseTheme(id: ThemeId): void {
  if (!isThemeUnlocked(id, ownedThemeIds())) return
  try { storage.setItem(THEME_STORAGE_KEY, id) } catch { /* the write error is reported by the platform layer; the theme still applies for this session */ }
  show(id)
}

export const currentThemeId = (): ThemeId => current

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const useThemeId = (): ThemeId => useSyncExternalStore(subscribeTheme, () => current)
