import type { ReactNode } from 'react'
import Avatar from './Avatar'
import './screens/emptystate.css'

/** Empty list placeholder: Tekir Abi with a short quip, then the plain explanation. */
export default function EmptyState({ quip, children }: { quip: string; children: ReactNode }) {
  return (
    <div className="empty-state">
      <Avatar person="tekir" scale={2} label="Tekir Abi" />
      <div><strong>{quip}</strong><p>{children}</p></div>
    </div>
  )
}
