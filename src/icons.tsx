import type { ReactElement } from 'react'

const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export const OfficeIcon = (): ReactElement => (
  <svg {...base}><path d="M3 21V10l9-6 9 6v11" /><path d="M9 21v-6h6v6" /><path d="M9 10h.01M15 10h.01" /></svg>
)
export const ClientsIcon = (): ReactElement => (
  <svg {...base}><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><circle cx="17.5" cy="9" r="2.4" /><path d="M16.5 14.7c2.9.2 4.5 2 4.5 4.8" /></svg>
)
export const FinanceIcon = (): ReactElement => (
  <svg {...base}><path d="M4 20V4" /><path d="M4 20h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></svg>
)
export const ProfileIcon = (): ReactElement => (
  <svg {...base}><circle cx="12" cy="8" r="3.6" /><path d="M4.5 20c.6-3.8 3.6-6 7.5-6s6.9 2.2 7.5 6" /></svg>
)
export const InvestIcon = (): ReactElement => (
  <svg {...base}><path d="M4 19l5-6 4 3 7-9" /><path d="M15 7h5v5" /></svg>
)
export const TeamIcon = (): ReactElement => (
  <svg {...base}><circle cx="12" cy="7.5" r="3" /><path d="M6.5 20c0-3.4 2.4-5.4 5.5-5.4s5.5 2 5.5 5.4" /><circle cx="5.5" cy="10" r="2" /><circle cx="18.5" cy="10" r="2" /></svg>
)
export const BackIcon = (): ReactElement => (
  <svg {...base}><path d="M15 5l-7 7 7 7" /></svg>
)
export const PlusIcon = (): ReactElement => (
  <svg {...base} strokeWidth={2.2}><path d="M12 5v14M5 12h14" /></svg>
)
export const ClientsPlusIcon = (): ReactElement => (
  <svg {...base} viewBox="0 0 30 24" width={30}><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><circle cx="17.5" cy="9" r="2.4" /><path d="M16.5 14.7c2.9.2 4.5 2 4.5 4.8" /><path d="M26 4v7M22.5 7.5h7" /></svg>
)
export const MedalIcon = (): ReactElement => (
  <svg {...base}><circle cx="12" cy="9" r="5.2" /><path d="M8.6 13.4 7 21l5-3 5 3-1.6-7.6" /><path d="M12 6.4l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" /></svg>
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
export const WalletIcon = (): ReactElement => (
  <svg {...base}><path d="M20 8V6a2 2 0 0 0-2-2L5 7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9H5" /><path d="M21 13h-5a1.5 1.5 0 0 0 0 3h5" /></svg>
)
export const ShieldIcon = (): ReactElement => (
  <svg {...base}><path d="M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></svg>
)
export const PayrollIcon = (): ReactElement => (
  <svg {...base}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6M8 13h8m-8 4h5" /></svg>
)
export const HeartIcon = (): ReactElement => (
  <svg {...base}><path d="M20.8 8.6c0 4.2-5.6 8.3-8.8 11-3.2-2.7-8.8-6.8-8.8-11A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.4Z" /></svg>
)
export const CalendarIcon = (): ReactElement => (
  <svg {...base}><rect x="4" y="6" width="16" height="14" rx="2" /><path d="M8 3v5m8-5v5M4 11h16m-12 4h2m4 0h2" /></svg>
)
export const RefundIcon = (): ReactElement => (
  <svg {...base}><path d="M9 5 4 10l5 5m-5-5h10a5 5 0 0 1 0 10h-3" /></svg>
)
export const CheckIcon = (): ReactElement => (
  <svg {...base}><path d="m5 12 4 4L19 6" /></svg>
)
export const ClockIcon = (): ReactElement => (
  <svg {...base}><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></svg>
)
export const WarningIcon = (): ReactElement => (
  <svg {...base}><path d="M10.5 4.7a1.7 1.7 0 0 1 3 0l7.1 12.7a1.7 1.7 0 0 1-1.5 2.6H4.9a1.7 1.7 0 0 1-1.5-2.6Z" /><path d="M12 9v4m0 3h.01" /></svg>
)
export const BellIcon = (): ReactElement => (
  <svg {...base}><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z" /><path d="M10 21.2a2.2 2.2 0 0 0 4 0" /></svg>
)
export const SlidersIcon = (): ReactElement => (
  <svg {...base}><path d="M4 7h9m4 0h3M4 17h3m4 0h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
)
