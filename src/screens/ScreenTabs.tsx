import type { ReactNode } from 'react'
import './invest.css'

export default function ScreenTabs<T extends string>({ id, label, tabs, active, onChange, children }: {
  id: string; label: string; tabs: readonly { id: T; label: string }[]; active: T; onChange: (next: T) => void; children: ReactNode
}) {
  return <>
    <div className="invest-tabs" role="tablist" aria-label={label} onKeyDown={(event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const index = tabs.findIndex((tab) => tab.id === active)
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
        : (index + tabs.length + (event.key === 'ArrowLeft' ? -1 : 1)) % tabs.length
      onChange(tabs[next].id)
      event.currentTarget.querySelectorAll('button')[next]?.focus()
    }}>
      {tabs.map((tab) => <button key={tab.id} type="button" role="tab" id={`${id}-tab-${tab.id}`} aria-selected={active === tab.id} aria-controls={`${id}-panel`} tabIndex={active === tab.id ? 0 : -1} className={`invest-tab${active === tab.id ? ' is-active' : ''}`} onClick={() => onChange(tab.id)}>{tab.label}</button>)}
    </div>
    <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`}>{children}</div>
  </>
}
