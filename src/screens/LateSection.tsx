import { useState, type ReactNode } from 'react'
import Sheet from '../Sheet'
import type { GameAction, GameState } from '../game'
import { tl } from '../format'
import { monthName } from '../calendar'
import { errorRisk, loadBand, type Portfolio } from '../portfolio'
import { officeLoad } from '../loadView'
import { LATE_ITEMS, applyToTeam, RIVAL_NAME, RIVAL_STEP, inSeason, monthsUntil, rivalLoss, type LateItem } from '../lateGame'

/** One-line preview of what a purchase does to load and error risk; only changed numbers are shown. */
export function Impact({ pf, apply }: { pf: Portfolio; apply: (pf: Portfolio) => Portfolio }) {
  const next = apply(pf)
  const before = officeLoad(pf)
  const after = officeLoad(pf, 0, next)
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

/** One purchasable line inside a sheet: name + effect on the left, price button (or a quiet "Alındı") on the right. */
export function ShopLine({ name, effect, extra, note, cost, owned = false, disabled, label, onBuy }: { name: string; effect?: string; extra?: ReactNode; note?: string; cost: number; owned?: boolean; disabled: boolean; label?: string; onBuy: () => void }) {
  const locked = !owned && disabled && !!note
  return (
    <div className={`shop-row${owned ? ' is-owned' : ''}${locked ? ' is-locked' : ''}`}>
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

/** A square tile with an emoji or a portrait, like the sector icons on the clients page. */
export function ItemTile({ icon, tint = '#e3ebef', big = false }: { icon: ReactNode; tint?: string; big?: boolean }) {
  return <span className={`item-tile${big ? ' is-big' : ''}`} style={{ background: tint }} aria-hidden="true">{icon}</span>
}

/**
 * One purchasable item as a compact row (icon, name, one line, price); tapping opens a sheet with the full effect,
 * the load/risk preview, why it is locked, and the buy button.
 */
export function ShopRow({ icon, tint, name, effect, extra, note, cost, owned = false, disabled, label, onBuy }: { icon: ReactNode; tint?: string; name: string; effect?: string; extra?: ReactNode; note?: string; cost: number; owned?: boolean; disabled: boolean; label?: string; onBuy: () => void }) {
  const [open, setOpen] = useState(false)
  const locked = !owned && disabled && !!note
  return (
    <>
      <button type="button" className={`client-row shop-item${owned ? ' is-owned' : ''}${locked ? ' is-locked' : ''}`} onClick={() => setOpen(true)}>
        <ItemTile icon={icon} tint={tint} />
        <span className="client-row-main">
          <strong>{name}</strong>
          <small className={locked ? 'shop-note' : ''}>{owned ? 'Alındı' : locked ? note : effect}</small>
        </span>
        <span className="client-row-side">
          {owned ? <span className="row-status is-ok">✓</span> : <span className={`row-status price${disabled ? ' is-off' : ''}`}>{tl(cost)}</span>}
          <span className="row-chevron" aria-hidden="true">›</span>
        </span>
      </button>
      {open && (
        <Sheet title={name} onClose={() => setOpen(false)}>
          <div className="item-sheet">
            <ItemTile icon={icon} tint={tint} big />
            {effect && <p>{effect}</p>}
            {!owned && extra}
            {!owned && note && <p className="shop-note">{note}</p>}
            {owned
              ? <p className="owned-mark">✓ Alındı</p>
              : <button type="button" className="primary-button" disabled={disabled} onClick={() => { onBuy(); setOpen(false) }}>{disabled && note ? `🔒 ${note}` : `${label ?? 'Satın al'} · ${tl(cost)}`}</button>}
          </div>
        </Sheet>
      )}
    </>
  )
}

const LATE_ICON: Record<string, string> = { newyear: '🎄', trip: '🚌', camp: '🏕️', 'ik-zirvesi': '🎪', 'new-hr-summit': '🎤', gpa: '🌍', 'chro-summit': '💼', campaign: '🎁' }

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
    const calm = !!item.rival && pf.late.rival === 0
    const note = locked ? `${item.level}. seviye ofis gerekir` : !season ? `Her yıl ${monthName(item.month!)} ayında` : wait > 0 ? `${wait} ay sonra yeniden` : noTeam ? 'Önce ekip kur' : calm ? 'Şu an rakip baskısı yok' : state.cash < item.cost ? 'Kasa yetmiyor' : !open ? 'Ay başında (1. hafta) yapılır' : ''
    const effects = [item.morale ? `moral +${item.morale}` : '', item.courses ? 'herkese bir kurs' : '', item.reputation ? `itibar +${item.reputation}` : '', item.loyalty ? `müşteri memnuniyeti +${item.loyalty}` : '', item.kind === 'fair' ? 'ertesi ay +1 teklif' : '', item.rival ? `rakip baskısı −${item.rival}` : ''].filter(Boolean).join(', ')
    return (
      <ShopRow key={item.id} icon={LATE_ICON[item.id] ?? '🎉'} tint={item.kind === 'party' ? '#f6e3ea' : item.kind === 'fair' ? '#e6e4f4' : '#f6e0dd'} name={item.label} effect={`${item.blurb} Etki: ${effects}.`} label={item.kind === 'rival' ? 'Başlat' : 'Katıl'} note={note}
        extra={item.courses ? <Impact pf={pf} apply={(p) => ({ ...p, employees: applyToTeam(p.employees, item) })} /> : null}
        cost={item.cost} disabled={!open || locked || !season || wait > 0 || noTeam || calm || state.cash < item.cost} onBuy={() => dispatch({ type: 'BUY_LATE', itemId: item.id })} />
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
            <small>{rivalLoss(pf.late) > 0 ? `Rakip müşterilerine göz dikiyor: her müşterinin memnuniyeti ayda ${rivalLoss(pf.late)} puan azalıyor (sorunsuz bir ay yalnızca +2 kazandırır).` : `Baskı %${RIVAL_STEP} olana kadar etkisi yok.`} Baskı her ay biraz artar; %{RIVAL_STEP}'da ayda 3, %{RIVAL_STEP * 2}'ta 5, %{RIVAL_STEP * 3}'da 7 memnuniyet götürür.</small>
          </div>
          <div className="card-list">{rivals.map(card)}</div>
        </>
      )}
    </>
  )
}
