import { countText } from '../format'
import './kase.css'

/** The Kaşe seal: a small stamp with a star (drawn with the theme's tokens, so it follows the palette). */
export function KaseIcon() {
  return (
    <svg className="kase-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" className="kase-icon-body" />
      <path d="M12 6.8l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" className="kase-icon-star" />
    </svg>
  )
}

/** The balance chip of the top bar: 44 px target, opens the Kaşe sheet. */
export default function KaseChip({ balance, onOpen }: { balance: number; onOpen: () => void }) {
  return (
    <button type="button" className="kase-chip" aria-haspopup="dialog" aria-label={`Kaşe bakiyesi ${balance}. Kaşe sayfasını aç`} onClick={onOpen}>
      <KaseIcon /><strong aria-hidden="true">{countText(balance)}</strong>
    </button>
  )
}
