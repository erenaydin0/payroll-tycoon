import type { ReactNode } from 'react'
import type { GameAction, GameState } from '../game'
import { tl } from '../format'
import { monthName } from '../calendar'
import { capacityOf, errorRisk, loadBand, utilizationPercent, workloadOf, type Portfolio } from '../portfolio'
import { LATE_ITEMS, applyToTeam, RIVAL_NAME, RIVAL_STEP, inSeason, monthsUntil, rivalLoss, type LateItem } from '../lateGame'

/** One-line preview of what a purchase does to load and error risk; only changed numbers are shown. */
export function Impact({ pf, apply }: { pf: Portfolio; apply: (pf: Portfolio) => Portfolio }) {
  const next = apply(pf)
  const workload = workloadOf(pf.clients)
  const before = utilizationPercent(workload, capacityOf(pf))
  const after = utilizationPercent(workload, capacityOf(next))
  const riskBefore = errorRisk(pf)
  const riskAfter = errorRisk(next)
  const load = pf.clients.length > 0 && before !== after
  const risk = riskBefore !== riskAfter
  if (!load && !risk) return null
  return (
    <small className={`impact impact-${loadBand(after)} invest-impact`}>
      {load && <>Doluluk %{before} → %{after}</>}{load && risk && ' · '}{risk && <>Hata riski %{riskBefore} → %{riskAfter}</>}
    </small>
  )
}

/** One purchasable line: name + one-line effect on the left, price button (or a quiet "Alındı") on the right. */
export function ShopRow({ name, effect, extra, note, cost, owned = false, disabled, label, onBuy, card = false }: { name: string; effect?: string; extra?: ReactNode; note?: string; cost: number; owned?: boolean; disabled: boolean; label?: string; onBuy: () => void; card?: boolean }) {
  const locked = !owned && disabled && !!note
  return (
    <div className={`shop-row${card ? ' invest-card' : ''}${owned ? ' is-owned' : ''}${locked ? ' is-locked' : ''}`}>
      <div className="shop-main">
        <strong>{name}</strong>
        {effect && <small>{effect}</small>}
        {!owned && extra}
        {!owned && note && <small className="shop-note">{note}</small>}
      </div>
      {owned ? <span className="owned-mark">✓ Alındı</span> : <button type="button" className="chip chip-solid shop-buy" aria-label={label ? `${label}: ${name}` : `Satın al: ${name}`} disabled={disabled} onClick={onBuy}>{tl(cost)}</button>}
    </div>
  )
}

/** Late-game spending on the investment screen: office events, fairs and the fight with the rival. */
export default function LateSection({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const pf = state.portfolio!
  const open = pf.week === 1 && state.phase === 'week'
  const visible = (kind: LateItem['kind']) => LATE_ITEMS.filter((item) => item.kind === kind && pf.level >= item.level - 1)
  const card = (item: LateItem) => {
    const locked = pf.level < item.level
    const wait = monthsUntil(pf.late, item, state.month)
    const noTeam = item.kind === 'party' && pf.employees.length === 0
    const season = inSeason(item, state.month)
    const note = locked ? `${item.level}. seviye ofis gerekir` : !season ? `Her yıl ${monthName(item.month!)} ayında` : wait > 0 ? `${wait} ay sonra yeniden` : noTeam ? 'Önce ekip kur' : state.cash < item.cost ? 'Kasa yetmiyor' : ''
    const effects = [item.morale ? `moral +${item.morale}` : '', item.courses ? 'herkese bir kurs' : '', item.reputation ? `itibar +${item.reputation}` : '', item.loyalty ? `müşteri memnuniyeti +${item.loyalty}` : '', item.kind === 'fair' ? 'ertesi ay +1 teklif' : '', item.rival ? `rakip baskısı −${item.rival}` : ''].filter(Boolean).join(', ')
    return (
      <ShopRow key={item.id} card name={item.label} effect={`${item.blurb} Etki: ${effects}.`} label="Katıl" note={note}
        extra={item.courses ? <Impact pf={pf} apply={(p) => ({ ...p, employees: applyToTeam(p.employees, item) })} /> : null}
        cost={item.cost} disabled={!open || locked || !season || wait > 0 || noTeam || state.cash < item.cost} onBuy={() => dispatch({ type: 'BUY_LATE', itemId: item.id })} />
    )
  }
  const parties = visible('party')
  const fairs = visible('fair')
  const rivals = visible('rival')
  if (parties.length + fairs.length + rivals.length === 0) return null
  return (
    <>
      {parties.length > 0 && <><h3 className="section-label">OFİS ORGANİZASYONLARI</h3><div className="card-list">{parties.map(card)}</div></>}
      {fairs.length > 0 && <><h3 className="section-label">FUAR VE ETKİNLİKLER</h3><div className="card-list">{fairs.map(card)}</div></>}
      {pf.level >= 4 && (
        <>
          <h3 className="section-label">RAKİP BASKISI</h3>
          <div className="rep-card">
            <div className="rep-head"><span>{RIVAL_NAME.toUpperCase()}</span><strong>%{pf.late.rival}</strong></div>
            <div className="bar" role="meter" aria-label="Rakip baskısı" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pf.late.rival}><span style={{ width: `${pf.late.rival}%` }} /></div>
            <small>{rivalLoss(pf.late) > 0 ? `Rakip müşterilerine göz dikiyor: her müşterinin memnuniyeti ayda ${rivalLoss(pf.late)} puan azalıyor.` : `Baskı ${RIVAL_STEP}'a ulaşana kadar etkisi yok.`} Baskı her ay biraz artar.</small>
          </div>
          <div className="card-list">{rivals.map(card)}</div>
        </>
      )}
    </>
  )
}
