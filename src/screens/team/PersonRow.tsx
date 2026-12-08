import type { ReactNode } from 'react'
import { countText, sbText } from '../../format'
import { RARITIES, cardOf } from '../../portfolio/card'
import { boardLoads, capacityOutlook, type Employee, type Portfolio } from '../../portfolio'
import { titleOf, moraleBand } from '../../crew'
import { GearMini, isFullSet } from '../GearPanel'
import { RarityTag } from './parts'

type Props = {
  gear?: boolean; id?: string; avatar: ReactNode; name: string; tag?: string; stars?: number; line: string; morale?: number
  pf?: Portfolio; personId?: string; side?: ReactNode; employee?: Employee; onOpen: () => void
}

/** One compact line per person, like the clients list: portrait, name, role, and their share of work on the board. */
export default function PersonRow({ id, avatar, name, tag, stars, line, morale, pf, personId, gear, side, employee, onOpen }: Props) {
  // Working alone, the founder carries all of the month's open work: show the same figure as the office's "Bu ay" card.
  const solo = pf && personId === 'founder' && pf.employees.length === 0 ? capacityOutlook(pf) : undefined
  const load = solo ? { used: solo.workLeft, capacity: solo.capacityLeft } : pf && personId ? boardLoads(pf).find((r) => r.person.id === personId) : undefined
  const pct = load && load.capacity > 0 ? Math.min(100, Math.round((load.used / load.capacity) * 100)) : 0
  const rarity = employee ? cardOf(employee).rarity : undefined
  return (
    <button type="button" id={id} className={`client-row person-row${rarity ? ` pp-rarity-${rarity} pp-row-rarity` : ''}${gear && pf && personId && isFullSet(pf, personId) ? ' gear-gold' : ''}`} onClick={onOpen}>
      <span className="row-avatar">{avatar}</span>
      <span className="client-row-main">
        <strong>
          <span className="person-name">{name}</span>
          {tag && <span className="tag">{tag}</span>}
          {rarity && rarity !== 'common' && <RarityTag id={rarity} label={RARITIES[rarity].label} />}
          {stars !== undefined && <span className="row-stars" aria-label={`Unvan ${titleOf(stars)}`}>{'★'.repeat(stars)}</span>}
        </strong>
        <small>{line}{morale !== undefined && <> · <span className={`loyalty-dot loyalty-${moraleBand(morale)}`} aria-label={`Moral ${morale}`}>♥ {morale}</span></>}</small>
        {gear && pf && personId && <GearMini pf={pf} personId={personId} />}
      </span>
      <span className="client-row-side">
        {side ?? (load ? <span className={`row-status${load.used > load.capacity ? ' is-warn' : ''}`} title={`Atanan iş ${sbText(load.used)} / kapasite ${sbText(load.capacity)}`}><i style={{ width: `${pct}%` }} aria-hidden="true" />{countText(load.used)}/{countText(load.capacity)}</span> : null)}
        <span className="row-chevron" aria-hidden="true">›</span>
      </span>
    </button>
  )
}
