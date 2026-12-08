import { canDecide, type GameState } from '../../game'
import { tl } from '../../format'
import Avatar from '../../Avatar'
import type { Wallet } from '../../account/wallet'
import { castView, type CastRow } from '../../portfolio/castView'
import type { Portfolio } from '../../portfolio'
import type { StaffId } from '../../portfolio/staff'
import { KaseButton } from './parts'
import { usePeopleBuy, type PeopleDispatch } from './usePeopleBuy'

type Props = { state: GameState; pf: Portfolio; wallet: Wallet; dispatch: PeopleDispatch; onKase: () => void; onOpenPerson: (id: string) => void }

function CastCard({ row, state, wallet, dispatch, onKase, onOpen }: { row: CastRow; state: GameState; wallet: Wallet; dispatch: PeopleDispatch; onKase: () => void; onOpen?: () => void }) {
  const { note, buy, run } = usePeopleBuy(state, wallet, dispatch)
  const canEdit = canDecide(state)
  const services = row.services.filter((service) => service.available)
  const money = row.how === 'kase' && !row.hired ? `${row.kase} Kaşe, bir kez` : `${tl(row.monthly)}/ay`
  return (
    <li className={`pp-cast${row.open ? '' : ' is-closed'}${row.hired ? ' is-hired' : ''}`} aria-label={row.name}>
      <div className="pp-cast-head">
        <span className="pp-cast-bust"><Avatar person={row.id} scale={1.25} label={row.name} /></span>
        <div>
          <strong>{row.name}</strong>
          <small>{row.role} · {row.floor}. kat</small>
          {!row.open ? <small className="pp-reason">{row.floor}. kattan gelir</small> : <small>{row.hired ? 'Ekipte' : 'Henüz ekipte değil'} · {money}</small>}
        </div>
      </div>
      <ul className="pp-list">{row.does.map((line) => <li key={line}>{line}</li>)}</ul>
      {services.length > 0 && <ul className="pp-cast-services" aria-label="Kaşe hizmetleri">{services.map((service) => <li key={service.itemId}>{service.name} <small>{service.price} Kaşe</small></li>)}</ul>}
      {row.open && <div className="pp-cast-actions">
        {row.how === 'kase' && !row.hired && (
          <KaseButton price={wallet.owned.includes('tekir') ? 0 : row.kase ?? 0} balance={wallet.balance} label="İşe al" onBuy={() => buy({ type: 'HIRE_TEKIR' })} onKase={onKase} />
        )}
        {row.how === 'contract' && !row.hired && <button type="button" className="chip chip-solid" disabled={!canEdit || !!row.reason} onClick={() => run({ type: 'HIRE_STAFF', staff: row.id as StaffId })}>Sözleşme yap · {tl(row.monthly)}/ay</button>}
        {row.how === 'contract' && row.hired && <button type="button" className="chip" disabled={!canEdit} onClick={() => run({ type: 'DISMISS_STAFF', staff: row.id as StaffId })}>Sözleşmeyi bitir</button>}
        {row.hired && onOpen && <button type="button" className="chip" onClick={onOpen}>Kartı aç</button>}
        {row.reason && !row.hired && <small className="pp-reason">{row.reason}</small>}
      </div>}
      {note && <p className={`pp-cast-note toast-${note.kind}`} role="status">{note.message}</p>}
    </li>
  )
}

/** "Kadro": the six named characters, the ones the floor has not opened dimmed, and Derya Hanım's early warning list. */
export default function CastSection({ state, pf, wallet, dispatch, onKase, onOpenPerson }: Props) {
  const view = castView(state)
  if (pf.level < 2) return null
  const opened = (row: CastRow) => (row.how === 'kase' || row.how === 'floor' ? row.id : undefined)
  return (
    <section className="pp-cast-section" aria-label="Kadro">
      <div className="team-list-heading"><h3>Kadro</h3><span>{view.hired}/{view.rows.length} ekipte</span></div>
      {view.atRisk.length > 0 && (
        <div className="pp-atrisk" role="note">
          <strong>Derya Hanım: ayrılmaya yakın</strong>
          <ul>{view.atRisk.map((person) => (
            <li key={person.employeeId}>
              <button type="button" className="pp-link" onClick={() => onOpenPerson(person.employeeId)}>{person.name}</button>
              <small>%{person.chance.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} · {person.reasons[0] ?? 'Neden belli değil'}</small>
            </li>
          ))}</ul>
        </div>
      )}
      <ul className="pp-cast-list">
        {view.rows.map((row) => <CastCard key={row.id} row={row} state={state} wallet={wallet} dispatch={dispatch} onKase={onKase}
          onOpen={opened(row) ? () => onOpenPerson(row.id) : undefined} />)}
      </ul>
    </section>
  )
}
