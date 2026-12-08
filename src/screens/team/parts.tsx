import type { ReactNode } from 'react'
import type { Rarity } from '../../portfolio/card'
import type { Band } from '../../portfolio/peopleNews'
import { KaseIcon } from '../../app/KaseChip'
import './people.css'

/** The rarity label with its colour (the label says it too, so colour is never the only signal). */
export function RarityTag({ id, label }: { id: Rarity; label: string }) {
  return <span className={`pp-rarity-tag pp-rarity-${id}`}>{label}</span>
}

/** A rarity-framed block: the frame and the tint follow the grade (Sıradan gri, Nadir mavi, Epik mor, Efsanevi altın). */
export function Framed({ rarity, className = '', children }: { rarity: Rarity; className?: string; children: ReactNode }) {
  return <div className={`pp-frame pp-rarity-${rarity} ${className}`}>{children}</div>
}

/** A skill bar with its value; the width is the value against the grade's ceiling. */
export function SkillBar({ label, value, cap, effect }: { label: string; value: number; cap: number; effect?: string }) {
  const pct = Math.max(4, Math.min(100, Math.round((value / cap) * 100)))
  return (
    <li className="pp-skill">
      <div className="pp-skill-head"><span>{label}</span><b>{value}<small>/{cap}</small></b></div>
      <span className="pp-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>
      {effect && <p>{effect}</p>}
    </li>
  )
}

/** A word for a low, mid or high figure with its tone. */
export function BandWord({ band, words }: { band: Band; words: Record<Band, string> }) {
  return <span className={`pp-band pp-band-${band}`}>{words[band]}</span>
}

/**
 * A button for something paid in Kaşe. With enough Kaşe it buys; without, it stays tappable and says how many are
 * missing, and the tap opens the Kaşe sheet. `closed` (a rule says no) shows the reason on the row, not here.
 */
export function KaseButton({ price, balance, label, closed, solid = true, onBuy, onKase }: {
  price: number; balance: number; label: string; closed?: boolean; solid?: boolean; onBuy: () => void; onKase: () => void
}) {
  const missing = price - balance
  const short = missing > 0
  return (
    <button type="button" className={`chip pp-kase${solid ? ' chip-solid' : ''}${short ? ' is-short' : ''}`} disabled={closed}
      aria-label={short ? `${label}: ${missing} Kaşe eksik, Kaşe sayfasını aç` : price > 0 ? `${label}, ${price} Kaşe` : label} onClick={short ? onKase : onBuy}>
      <KaseIcon />{short ? <span>{missing} Kaşe eksik</span> : <span>{price > 0 ? `${label} · ${price}` : label}</span>}
    </button>
  )
}
