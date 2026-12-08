import type { ReactNode } from 'react'
import { countText, sbText } from '../../format'
import { boardLoads, type Portfolio } from '../../portfolio'

/** The frame of the support sheets (founder, Tekir Abi, Köksal Bey, intern): portrait, role and what follows. */
export function StaffCard({ gold, avatar, role, detail, children }: { gold?: boolean; avatar?: ReactNode; role: string; detail?: string; children: ReactNode }) {
  return (
    <section className={`team-card employee-profile${gold ? ' gear-gold' : ''}`} aria-label="Çalışan özeti">
      <div className="employee-identity">
        {avatar}
        <div><strong>{role}</strong>{detail && <small>{detail}</small>}</div>
      </div>
      {children}
    </section>
  )
}

/** Assigned work against the person's monthly capacity. */
export function WorkLoad({ pf, personId }: { pf: Portfolio; personId: string }) {
  if (pf.employees.length === 0) return null
  const row = boardLoads(pf).find((r) => r.person.id === personId)
  if (!row) return null
  const pct = row.capacity > 0 ? Math.min(100, Math.round((row.used / row.capacity) * 100)) : 0
  return (
    <div className={`employee-workload${row.used > row.capacity ? ' is-over' : ''}`}>
      <div className="employee-section-label"><small>İş / kapasite</small><strong>{countText(row.used)}/{sbText(row.capacity)}</strong></div>
      <span className="bar bar-small" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
      <small>{row.clients.length ? `${countText(row.clients.length)} atanmış müşteri` : 'Ortak havuz'}</small>
    </div>
  )
}
