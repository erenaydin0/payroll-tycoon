// The icons only the screens and sheets use (they load with them); the office's own icons are in icons.tsx.
import type { ReactElement } from 'react'
import { base } from './icons'

export const BackIcon = (): ReactElement => (
  <svg {...base}><path d="M15 5l-7 7 7 7" /></svg>
)
export const PlusIcon = (): ReactElement => (
  <svg {...base} strokeWidth={2.2}><path d="M12 5v14M5 12h14" /></svg>
)
export const DownloadIcon = (): ReactElement => (
  <svg {...base}><path d="M12 4v11" /><path d="M7 10.5l5 5 5-5" /><path d="M4.5 19.5h15" /></svg>
)
export const UploadIcon = (): ReactElement => (
  <svg {...base}><path d="M12 15.5V4.5" /><path d="M7 9l5-5 5 5" /><path d="M4.5 19.5h15" /></svg>
)
export const HistoryIcon = (): ReactElement => (
  <svg {...base}><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4.5v4h4" /><path d="M12 8v4.5l3 2" /></svg>
)
export const EditIcon = (): ReactElement => (
  <svg {...base}><path d="M4.5 19.5l1-4.2L15.8 5a2 2 0 0 1 2.9 0l.3.3a2 2 0 0 1 0 2.9L8.7 18.5z" /><path d="M13.8 7l3.2 3.2" /></svg>
)
export const ChevronIcon = (): ReactElement => (
  <svg {...base}><path d="M9 5l7 7-7 7" /></svg>
)
export const CalendarIcon = (): ReactElement => (
  <svg {...base}><rect x="4" y="6" width="16" height="14" rx="2" /><path d="M8 3v5m8-5v5M4 11h16m-12 4h2m4 0h2" /></svg>
)
export const RefundIcon = (): ReactElement => (
  <svg {...base}><path d="M9 5 4 10l5 5m-5-5h10a5 5 0 0 1 0 10h-3" /></svg>
)
export const SlidersIcon = (): ReactElement => (
  <svg {...base}><path d="M4 7h9m4 0h3M4 17h3m4 0h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
)
