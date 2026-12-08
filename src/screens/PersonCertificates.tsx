import { canDecide, type GameAction, type GameState } from '../game'
import { personCertificates, paybackText } from '../game/spendingView'
import { spendingStatus, type CertificateCell } from '../portfolio/spending'
import { MedalIcon } from '../icons'
import { sbText, tl } from '../format'
import './spending.css'

const effectText = (cell: CertificateCell): string => `+${sbText(cell.sb)} kapasite${cell.error > 0 ? `, hata payı −${cell.error} puan` : ''}`

function OpenCertificate({ cell, enabled, dispatch }: { cell: CertificateCell; enabled: boolean; dispatch: (action: GameAction) => void }) {
  return (
    <li className="cert-row">
      <span className="cert-main">
        <strong>{cell.label}</strong>
        <small>{effectText(cell)}</small>
        <small>{cell.reason ?? paybackText(cell.payback)}</small>
      </span>
      <button type="button" className="chip chip-solid cert-buy" disabled={!enabled || !cell.available} aria-label={`${cell.label} al, ${tl(cell.price)}`}
        onClick={() => dispatch({ type: 'BUY_CERTIFICATE', employeeId: cell.employeeId, cert: cell.cert })}>{tl(cell.price)}</button>
    </li>
  )
}

/** One person's certificates on their card: the held ones as badges, the others with price, effect and payback. */
export default function PersonCertificates({ state, employeeId, dispatch }: { state: GameState; employeeId: string; dispatch: (action: GameAction) => void }) {
  const pf = state.portfolio
  if (!pf || pf.level < 2) return null
  const { owned, open } = personCertificates(spendingStatus(pf, state.month, state.cash), employeeId)
  const enabled = canDecide(state)
  return (
    <section className="detail-section" aria-label="Sertifikalar">
      <h3><MedalIcon />Sertifikalar</h3>
      {owned.length > 0 && <ul className="cert-badges">{owned.map((cell) => <li key={cell.cert} className="cert-badge">{cell.label}</li>)}</ul>}
      {open.length > 0 && <ul className="cert-list">{open.map((cell) => <OpenCertificate key={cell.cert} cell={cell} enabled={enabled} dispatch={dispatch} />)}</ul>}
    </section>
  )
}
