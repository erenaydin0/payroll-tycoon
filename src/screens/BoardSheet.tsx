import './board.css'
import type { GameAction, GameState } from '../game'
import Sheet from '../Sheet'
import { clientWorkload } from '../portfolio'
import SectorIcon from '../SectorIcon'
import {
  FOUNDER_ID,
  MATCH_ERROR,
  MATCH_SPEED_PERCENT,
  MISMATCH_ERROR,
  SPECIALTIES,
  activeAssignments,
  boardLoads,
  catalogEntry,
  clientSpecialty,
  isMatch,
  loadBand,
  utilizationPercent,
  type Portfolio,
} from '../portfolio'

type Props = { state: GameState; dispatch: (action: GameAction) => void; onClose: () => void }

const firstName = (name: string) => name.split(' ')[0]

/** Number of clients someone looks after, for the team card and the home hint. */
export function boardSummary(pf: Portfolio): { assigned: number; total: number } {
  return { assigned: activeAssignments(pf).size, total: pf.clients.length }
}

/** İş dağıtım tahtası: who looks after which client this month. Full-screen sheet. */
export default function BoardSheet({ state, dispatch, onClose }: Props) {
  const pf = state.portfolio!
  const open = state.phase === 'week' && pf.week === 1 && !pf.event
  const founder = state.profile?.founderName ?? 'Kurucu'
  const rows = boardLoads(pf)
  const assigned = activeAssignments(pf)
  const nameOf = (id: string) => (id === FOUNDER_ID ? founder : pf.employees.find((e) => e.id === id)?.name ?? '')
  const people = rows.map((row) => row.person)
  // Tapping a client walks through: shared pool → every person in team order → shared pool.
  const cycle = (clientId: string) => {
    const now = assigned.get(clientId)
    const index = now === undefined ? -1 : people.findIndex((p) => p.id === now)
    const next = index + 1 < people.length ? people[index + 1].id : null
    dispatch({ type: 'ASSIGN_CLIENT', clientId, personId: next })
  }
  const order = [...pf.clients].sort((a, b) => (catalogEntry(a.id)?.deadline ?? 0) - (catalogEntry(b.id)?.deadline ?? 0))
  return (
    <Sheet full title="İş dağıtımı" onClose={onClose}>
      <p className="sheet-note">
        Kim hangi müşteriye baksın, ay başında seç. Sektörünü bilen kişi o işi %{MATCH_SPEED_PERCENT - 100} daha hızlı yapar, hata riski {MATCH_ERROR} puan düşer; alanı dışındaki işte risk {MISMATCH_ERROR} puan artar. Kimseye verilmeyen işler ortak havuzdan yürür; boşta kalan saatler de havuza gider.
      </p>
      <div className="board-actions">
        <button type="button" className="chip chip-solid" disabled={!open || pf.clients.length === 0} onClick={() => dispatch({ type: 'AUTO_ASSIGN' })}>Otomatik dağıt</button>
        <button type="button" className="chip" disabled={!open || assigned.size === 0} onClick={() => dispatch({ type: 'CLEAR_ASSIGN' })}>Temizle</button>
      </div>
      {!open && <p className="screen-note">{pf.event ? 'Önce olay kartını yanıtla.' : 'Dağıtım ay başında yapılır. Bu ayın planı ay sonuna kadar geçerli.'}</p>}

      <h3 className="board-head">Ekip</h3>
      <div className="card-list">
        {rows.map(({ person, capacity, used, clients }) => {
          const percent = utilizationPercent(used, capacity)
          const spec = SPECIALTIES[person.specialty]
          return (
            <div key={person.id} className={`client-card board-person load-${loadBand(percent)}`}>
              <div className="board-person-top">
                <SectorIcon sector={spec.icon} size={30} />
                <div className="board-person-name">
                  <strong>{nameOf(person.id)}</strong>
                  <small>{spec.label} uzmanı{person.id === FOUNDER_ID ? ' · sen' : ''}</small>
                </div>
                <small className="board-load-num">{used}/{capacity}</small>
              </div>
              <span className="bar bar-small" aria-label={`Yük ${used} / ${capacity} puan`}><span style={{ width: `${Math.min(100, percent)}%` }} /></span>
              {clients.length > 0 ? (
                <div className="board-chips">
                  {clients.map((id) => (
                    <span key={id} className={`board-tag${isMatch(person, id) ? ' is-match' : ''}`}>{catalogEntry(id)?.name}</span>
                  ))}
                </div>
              ) : (
                <small className="muted">Atanmış müşteri yok · tüm saatleri ortak havuzda.</small>
              )}
            </div>
          )
        })}
      </div>

      <h3 className="board-head">Müşteriler <small>dokun: kişi değiştir</small></h3>
      <div className="card-list">
        {order.map((client) => {
          const entry = catalogEntry(client.id)
          const who = assigned.get(client.id)
          const person = who === undefined ? null : people.find((p) => p.id === who) ?? null
          const match = person ? isMatch(person, client.id) : null
          return (
            <button
              key={client.id}
              type="button"
              className={`board-client${match === true ? ' is-match' : match === false ? ' is-off' : ''}`}
              disabled={!open}
              onClick={() => cycle(client.id)}
              aria-label={`${entry?.name}: ${person ? nameOf(person.id) : 'ortak havuz'}. Değiştirmek için dokun.`}
            >
              <SectorIcon sector={entry?.sector ?? ''} size={30} />
              <span className="board-client-name">
                <strong>{entry?.name}</strong>
                <small>{SPECIALTIES[clientSpecialty(client.id)].label} · {entry?.deadline}. hafta · {client.settled ? `✓ ${clientWorkload(client)}/${clientWorkload(client)}` : `${clientWorkload(client) - client.remaining}/${clientWorkload(client)} puan`}</small>
              </span>
              <span className="board-who">
                <b>{person ? firstName(nameOf(person.id)) : 'Havuz'}</b>
                <small>{match === true ? 'uzman ✓' : match === false ? 'alan dışı' : 'ortak'}</small>
              </span>
            </button>
          )
        })}
      </div>
      <button type="button" className="primary-button sheet-primary" onClick={onClose}>Tamam</button>
    </Sheet>
  )
}
