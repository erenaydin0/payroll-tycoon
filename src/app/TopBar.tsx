import { useEffect, useRef, useState } from 'react'
import { tl, tlCompact } from '../format'
import { ProfileIcon } from '../icons'
import KaseChip from './KaseChip'

function CashAmount({ cash }: { cash: number }) {
  // The till shows the real amount at once (a count-up disagreed with other cards while it ran); the change floats below the pill.
  // A floating "+x" / "−x" over the till for each change, keyed so every change replays it.
  const [bump, setBump] = useState<{ id: number; delta: number } | null>(null)
  const lastCash = useRef(cash)
  useEffect(() => {
    const delta = cash - lastCash.current
    lastCash.current = cash
    if (delta === 0) return
    setBump({ id: Date.now(), delta })
    const t = window.setTimeout(() => setBump(null), 1400)
    return () => window.clearTimeout(t)
  }, [cash])
  return (
    <strong aria-hidden="true" className={bump ? (bump.delta > 0 ? 'is-up' : 'is-down') : ''}>
      {tlCompact(cash)}
      {bump && <em key={bump.id} className={`cash-float${bump.delta < 0 ? ' is-neg' : ''}`}>{bump.delta > 0 ? '+' : '−'}{tl(Math.abs(bump.delta))}</em>}
    </strong>
  )
}

/** A small gold coin with the lira sign: the till. */
function CoinIcon() {
  return (
    <svg className="coin-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#f2c84b" stroke="#b8861e" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="#d9a521" strokeWidth="1" />
      <text x="12" y="16.2" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#7a5a12" fontFamily="system-ui, sans-serif">₺</text>
    </svg>
  )
}

type Props = {
  title: string
  /** The office's name, dropped under 400 px; null when the sub-line is only text. */
  office: string | null
  /** "N. ay" (or the setup / phase text when there is no office). */
  subtitle: string
  cash: number
  /** The month's expected net, shown under the till while a month runs. */
  pending: number
  /** Null during setup: no profile button and the till does not open the finance tab. */
  onCash: (() => void) | null
  profileOpen: boolean
  onProfile: (() => void) | null
  /** The Kaşe balance and the opener of its sheet; null during setup. */
  kase: { balance: number; onOpen: () => void } | null
}

/** Company and month on the left (the whole block opens the Profile), the till and the Kaşe chip on the right. */
export default function TopBar({ title, office, subtitle, cash, pending, onCash, profileOpen, onProfile, kase }: Props) {
  return (
    <header className={`topbar${cash < 0 ? ' is-negative' : ''}`}>
      <h1 className="visually-hidden">Payroll Tycoon</h1>
      {onProfile ? (
        <button type="button" className="top-title is-profile" aria-label={`Profil. ${title}, ${office ? `${office}, ` : ''}${subtitle}`} aria-pressed={profileOpen} onClick={onProfile}>
          <strong>{title}</strong>
          <small><ProfileIcon />{office && <span className="top-office">{office} · </span>}{subtitle}</small>
        </button>
      ) : (
        <div className="top-title"><strong>{title}</strong><small>{office && <span className="top-office">{office} · </span>}{subtitle}</small></div>
      )}
      <button type="button" className="cash-pill" onClick={() => { if (onCash) onCash() }} aria-label={`Kasa ${tl(cash)}${pending !== 0 ? `, bu ay tahmini ${pending > 0 ? 'artı' : 'eksi'} ${tl(Math.abs(pending))}` : ''}. İşletme finansı`}>
        <CoinIcon />
        <span><CashAmount cash={cash} />{pending !== 0 && <small className={`pending${pending < 0 ? ' is-loss' : ''}`}>bu ay {pending > 0 ? '+' : '−'}{tlCompact(Math.abs(pending))}</small>}</span>
      </button>
      {kase && <KaseChip balance={kase.balance} onOpen={kase.onOpen} />}
    </header>
  )
}
