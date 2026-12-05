import './board.css'
import type { GameAction, GameState } from '../game'
import Sheet from '../Sheet'
import { FILING_CAPACITY_PERCENT, FILING_WEEK } from '../calendar'
import { titleOf } from '../crew'
import SectorIcon from '../SectorIcon'
import {
  FOUNDER_ID,
  MATCH_ERROR,
  MATCH_SPEED_PERCENT,
  MISMATCH_ERROR,
  SPECIALTIES,
  SPECIALTY_IDS,
  assignmentTeams,
  boardOpen,
  canShare,
  clientWorkload,
  manualAssignments,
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
  const canAssign = boardOpen(pf)
  const assigned = assignmentTeams(pf)
  const manual = manualAssignments(pf)
  const nameOf = (id: string) => (id === FOUNDER_ID ? founder : pf.employees.find((e) => e.id === id)?.name ?? '')
  const people = rows.map((row) => row.person)
  const seniors = pf.employees.filter((e) => e.level >= 3)
  const order = [...pf.clients].sort((a, b) => (catalogEntry(a.id)?.deadline ?? 0) - (catalogEntry(b.id)?.deadline ?? 0))
  return (
    <Sheet full title={canAssign ? "İş dağıtımı ve takvim" : "İş takvimi"} onClose={onClose}>
      <p className="sheet-note"><strong>{FILING_WEEK}. hafta · Muhtasar ve SGK</strong><br />Bildirim haftasında kapasite %{100 - FILING_CAPACITY_PERCENT} düşer. Dosyanın en erken başlayacağı haftayı ay başında seçebilirsin.</p>
      {canAssign && <>
        <p className="sheet-note">
          50+ puanlık dosyalara iki kişi atanabilir. Sektör uzmanı işi %{MATCH_SPEED_PERCENT - 100} daha hızlı yapar ve hata riskini {MATCH_ERROR} puan düşürür. Alan dışı atama riski {MISMATCH_ERROR} puan artırır. Boş kapasite ortak havuza gider.
        </p>
        <div className="board-actions">
          <button type="button" className="chip chip-solid" disabled={!open || pf.clients.length === 0} onClick={() => dispatch({ type: 'AUTO_ASSIGN' })}>Otomatik dağıt</button>
          <button type="button" className="chip" disabled={!open || Object.keys(manual).length === 0} onClick={() => dispatch({ type: 'CLEAR_ASSIGN' })}>Kişi atamalarını temizle</button>
        </div>
        {pf.level === 5 && (
          <details className="client-card board-departments">
            <summary><strong>Departman yöneticileri</strong> · {Object.keys(pf.departments ?? {}).length} aktif</summary>
            <div className="board-department-fields">
              <p className="screen-note">Kıdemli bir yönetici seç. Departmanın dosyaları, o sektörde uzmanlaşan çalışanlara kapasitelerine göre dağıtılır.</p>
              {SPECIALTY_IDS.map((id) => (
                <label key={id} className="board-field">
                  {id === 'corporate' ? 'Holding ve kurumsal ekip' : `${SPECIALTIES[id].label} ekibi`}
                  <select disabled={!open || !seniors.length} value={pf.departments?.[id] ?? ''} onChange={(event) => dispatch({ type: 'SET_DEPARTMENT', specialty: id, managerId: event.target.value || null })}>
                    <option value="">Yönetici seç</option>
                    {seniors.map((employee) => <option key={employee.id} value={employee.id} disabled={Object.entries(pf.departments ?? {}).some(([key, manager]) => key !== id && manager === employee.id)}>{employee.name} · {titleOf(employee.level)}</option>)}
                  </select>
                </label>
              ))}
              {seniors.length === 0 && <small className="muted">Departman yöneticisi en az Kıdemli olmalı.</small>}
            </div>
          </details>
        )}

        <details className="client-card board-people">
          <summary><strong>Ekip yükü</strong></summary>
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
        </details>
      </>}
      {!open && <p className="screen-note">{pf.event ? 'Önce olay kartını yanıtla.' : 'Plan ay başında düzenlenir.'}</p>}
      <h3 className="board-head">Müşteriler</h3>
      <div className="card-list">
        {order.map((client) => {
          const entry = catalogEntry(client.id)!
          const owners = assigned.get(client.id) ?? []
          const raw = manual[client.id]
          const [primary, partner] = Array.isArray(raw) ? raw : [raw ?? '', '']
          return (
            <div key={client.id} className="client-card board-client-card">
              <div className="board-person-top">
                <SectorIcon sector={entry.sector} size={30} />
                <div className="board-client-name">
                  <strong>{entry.name}</strong>
                  <small>{entry.deadline}. hafta teslim · {clientWorkload(client)} puan</small>
                  {owners.length > 0 && <small>{owners.map(nameOf).join(' + ')}{!raw ? ' · departman' : ''}</small>}
                </div>
              </div>
              <div className="board-fields">
                <label className="board-field">
                  Başlangıç haftası
                  <select aria-label={`${entry.name} başlangıç haftası`} disabled={!open} value={client.plannedWeek ?? 1} onChange={(event) => dispatch({ type: 'PLAN_CLIENT_WEEK', clientId: client.id, week: Number(event.target.value) })}>
                    {Array.from({ length: entry.deadline }, (_, i) => i + 1).map((week) => <option key={week} value={week}>{week}. hafta</option>)}
                  </select>
                </label>
                {canAssign && <label className="board-field">
                  Sorumlu
                  <select aria-label={`${entry.name} sorumlusu`} disabled={!open} value={primary} onChange={(event) => dispatch({ type: 'ASSIGN_CLIENT', clientId: client.id, personId: event.target.value || null, partnerId: event.target.value && partner && event.target.value !== partner ? partner : undefined })}>
                    <option value="">{pf.departments?.[clientSpecialty(client.id)] ? 'Departmana bırak' : 'Ortak havuz'}</option>
                    {people.map((p) => <option key={p.id} value={p.id}>{nameOf(p.id)}{isMatch(p, client.id) ? ' · uzman' : ''}</option>)}
                  </select>
                </label>}
                {canAssign && (canShare(client) || partner) && <label className="board-field">
                  İkinci sorumlu
                  <select aria-label={`${entry.name} ikinci sorumlusu`} disabled={!open || !primary} value={partner} onChange={(event) => dispatch({ type: 'ASSIGN_CLIENT', clientId: client.id, personId: primary, partnerId: event.target.value || undefined })}>
                    <option value="">Tek sorumlu</option>
                    {people.filter((p) => p.id !== primary).map((p) => <option key={p.id} value={p.id} disabled={!canShare(client) && p.id !== partner}>{nameOf(p.id)}{isMatch(p, client.id) ? ' · uzman' : ''}</option>)}
                  </select>
                </label>}
              </div>
            </div>
          )
        })}
      </div>
      <button type="button" className="primary-button sheet-primary" onClick={onClose}>Tamam</button>
    </Sheet>
  )
}
