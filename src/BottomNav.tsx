import type { ReactElement } from 'react'
import { ClientsIcon, FinanceIcon, InvestIcon, OfficeIcon, ProfileIcon } from './icons'

export type TabId = 'office' | 'clients' | 'finance' | 'invest' | 'profile'

const TABS: { id: TabId; label: string; icon: () => ReactElement }[] = [
  { id: 'office', label: 'Ofis', icon: OfficeIcon },
  { id: 'clients', label: 'Müşteriler', icon: ClientsIcon },
  { id: 'finance', label: 'Finans', icon: FinanceIcon },
  { id: 'invest', label: 'Yatırım', icon: InvestIcon },
  { id: 'profile', label: 'Profil', icon: ProfileIcon },
]

type Props = { tab: TabId; onChange: (tab: TabId) => void; badges?: Partial<Record<TabId, number>> }

export default function BottomNav({ tab, onChange, badges = {} }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Ana menü">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" className="nav-item" aria-current={tab === id ? 'page' : undefined} onClick={() => onChange(id)}>
          <span className="nav-icon"><Icon />{(badges[id] ?? 0) > 0 && <b className="nav-badge" aria-label={`${badges[id]} yeni`}>{badges[id]}</b>}</span>
          <span className="nav-label">{label}</span>
        </button>
      ))}
    </nav>
  )
}
