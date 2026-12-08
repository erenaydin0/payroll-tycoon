import { canDecide, type GameState } from '../../game'
import { tl } from '../../format'
import Avatar from '../../Avatar'
import type { Wallet } from '../../account/wallet'
import { castView, type CastRow, type CastService } from '../../portfolio/castRows'
import type { DepartmentHint } from '../../portfolio/deryaHints'
import type { Portfolio } from '../../portfolio'
import type { StaffId } from '../../portfolio/staff'
import { NERMIN_HEAD, nerminWarnings } from '../../nerminNotes'
import { KaseButton } from './parts'
import { usePeopleBuy, type PeopleDispatch } from './usePeopleBuy'

type Props = { state: GameState; pf: Portfolio; wallet: Wallet; dispatch: PeopleDispatch; onKase: () => void; onOpenPerson: (id: string) => void }
type Buy = ReturnType<typeof usePeopleBuy>['buy']

/** One Kaşe service on a cast card: what it does, and a buy button, its state, or where it is bought. */
function ServiceRow({ service, wallet, canEdit, buy, onKase }: { service: CastService; wallet: Wallet; canEdit: boolean; buy: Buy; onKase: () => void }) {
  const owned = !!service.unlock && wallet.owned.includes(service.itemId)
  const needs = service.needs ?? ''
  const closed = needs.startsWith('satılmıyor') ? `S${needs.slice(1)}` : `Satılmıyor: ${needs}`
  const side = !service.available ? <small className="pp-reason">{closed}</small>
    : service.status ? <small className="pp-service-on">{service.status}</small>
    : service.elsewhere ? <small>{service.elsewhere}</small>
    : service.reason ? <small className="pp-reason">{service.reason}</small>
    : service.request ? <KaseButton price={owned ? 0 : service.price} balance={wallet.balance} label={owned ? 'Getir (sende)' : 'Al'} solid={false} closed={!canEdit} onBuy={() => buy(service.request!)} onKase={onKase} />
    : null
  return (
    <li className={service.available ? undefined : 'is-closed'}>
      <div className="pp-service-head"><strong>{service.name}</strong><small>{service.price} Kaşe{service.unlock ? ', bir kez' : ''}</small></div>
      {service.what && <small>{service.what}</small>}
      {side}
    </li>
  )
}

function CastCard({ row, state, wallet, dispatch, onKase, onOpen, warnings, departments }: {
  row: CastRow; state: GameState; wallet: Wallet; dispatch: PeopleDispatch; onKase: () => void; onOpen?: () => void; warnings: string[]; departments: DepartmentHint[]
}) {
  const { note, buy, run } = usePeopleBuy(state, wallet, dispatch)
  const canEdit = canDecide(state)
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
      {row.hired && warnings.length > 0 && (
        <div className="pp-atrisk" role="note"><strong>{NERMIN_HEAD}</strong><ul>{warnings.map((line) => <li key={line}>{line}</li>)}</ul></div>
      )}
      {row.hired && departments.length > 0 && (
        <div className="pp-hints" role="note">
          <strong>Derya Hanım’ın departman önerisi</strong>
          <ul>{departments.map((hint) => (
            <li key={hint.specialty}>
              <span>{hint.label}: {hint.name} <small>(liderlik {hint.leadership})</small></span>
              <button type="button" className="chip" disabled={!canEdit} onClick={() => run({ type: 'SET_DEPARTMENT', specialty: hint.specialty, managerId: hint.managerId })}>Uygula</button>
            </li>
          ))}</ul>
        </div>
      )}
      {row.open && row.services.length > 0 && (
        <ul className="pp-cast-services" aria-label={`${row.name}: Kaşe hizmetleri`}>
          {row.services.map((service) => <ServiceRow key={service.itemId} service={service} wallet={wallet} canEdit={canEdit} buy={buy} onKase={onKase} />)}
        </ul>
      )}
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
  const warnings = nerminWarnings(state)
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
          onOpen={opened(row) ? () => onOpenPerson(row.id) : undefined}
          warnings={row.id === 'nermin' ? warnings : []} departments={row.id === 'derya' ? view.departments : []} />)}
      </ul>
    </section>
  )
}
