import DecisionImpacts, { ImpactLabel } from '../ImpactLabels'
import { latePrice } from '../prices'
import { effect, type DecisionEffect } from '../decisionImpact'
import Avatar from '../Avatar'
import { employeeLook } from '../look'
import { useState, type ReactNode } from 'react'
import Sheet from '../Sheet'
import type { GameAction, GameState } from '../game'
import { countText, tl, tlShort } from '../format'
import { monthName } from '../calendar'
import { errorRisk, type Portfolio } from '../portfolio'
import { officeLoad } from '../loadView'
import { LATE_ITEMS, applyToTeam, inSeason, monthsUntil, type LateItem } from '../lateGame'
import { leadRival, RIVAL_IDS, RIVAL_PROFILES, RIVAL_ATTACK_THRESHOLD, RIVAL_ATTACK_INTERVAL, restoreRivalFirms, rivalLoss } from '../rivals'
import { OFFICE_NAMES } from '../portfolio'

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
  return <div className="decision-inline invest-impact">
    {load && <ImpactLabel kind="capacity" tone={after < before ? 'gain' : 'caution'} text={`Doluluk %${before} → %${after}`} />}
    {risk && <ImpactLabel kind="risk" tone={riskAfter < riskBefore ? 'gain' : 'caution'} text={`Hata riski %${riskBefore} → %${riskAfter}`} />}
  </div>
}

/** One purchasable line inside a sheet: name + effect on the left, price button (or a quiet "Alındı") on the right. */
export function ShopLine({ name, effect: description, benefits = [], extra, note, cost, owned = false, disabled, label, onBuy }: { name: string; effect?: string; benefits?: DecisionEffect[]; extra?: ReactNode; note?: string; cost: number; owned?: boolean; disabled: boolean; label?: string; onBuy: () => void }) {
  const locked = !owned && disabled && !!note
  const impacts = owned ? benefits : [...benefits, effect('cash', 'loss', `−${tl(cost)} tek seferlik`)]
  return (
    <div className={`shop-row${owned ? ' is-owned' : ''}${locked ? ' is-locked' : ''}`}>
      <div className="shop-main">
        <strong>{name}</strong>
        {description && <small>{description}</small>}
        {impacts.length > 0 && <DecisionImpacts effects={impacts} />}
        {!owned && extra}
        {!owned && note && <small className="shop-note">{note}</small>}
      </div>
      {owned ? <span className="owned-mark">✓ Alındı</span> : <button type="button" className="chip chip-solid shop-buy" aria-label={label ? `${label}: ${name}` : `Satın al: ${name}`} disabled={disabled} onClick={onBuy}>{label ?? 'Satın al'}</button>}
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
export function ShopRow({ icon, tint, name, effect: description, benefits = [], extra, note, cost, owned = false, disabled, label, onBuy }: { icon: ReactNode; tint?: string; name: string; effect?: string; benefits?: DecisionEffect[]; extra?: ReactNode; note?: string; cost: number; owned?: boolean; disabled: boolean; label?: string; onBuy: () => void }) {
  const [open, setOpen] = useState(false)
  const locked = !owned && disabled && !!note
  const impacts = owned ? benefits : [...benefits, effect('cash', 'loss', `−${tl(cost)} tek seferlik`)]
  return (
    <>
      <button type="button" className={`client-row shop-item${owned ? ' is-owned' : ''}${locked ? ' is-locked' : ''}`} onClick={() => setOpen(true)}>
        <ItemTile icon={icon} tint={tint} />
        <span className="client-row-main">
          <strong>{name}</strong>
          <small className={locked ? 'shop-note' : ''}>{owned ? 'Alındı' : locked ? note : description}</small>
        </span>
        <span className="client-row-side">
          {owned ? <span className="row-status is-ok">✓</span> : <span className={`row-status price${disabled ? ' is-off' : ''}`}>{tlShort(cost)}</span>}
          <span className="row-chevron" aria-hidden="true">›</span>
        </span>
      </button>
      {open && (
        <Sheet title={name} onClose={() => setOpen(false)}>
          <div className="item-sheet">
            <ItemTile icon={icon} tint={tint} big />
            {description && <p>{description}</p>}
            {impacts.length > 0 && <DecisionImpacts effects={impacts} />}
            {!owned && extra}
            {!owned && note && <p className="shop-note">{note}</p>}
            {owned
              ? <p className="owned-mark">✓ Alındı</p>
              : <button type="button" className="primary-button" disabled={disabled} onClick={() => { onBuy(); setOpen(false) }}>{disabled && note ? `🔒 ${note}` : (label ?? 'Satın al')}</button>}
          </div>
        </Sheet>
      )}
    </>
  )
}

const LATE_ICON: Record<string, string> = { newyear: '🎄', trip: '🚌', camp: '🏕️', 'ik-zirvesi': '🎪', 'new-hr-summit': '🎤', gpa: '🌍', 'chro-summit': '💼', campaign: '🎁' }

/** Late-game spending on the investment screen: office events, fairs and the fight with the rival. */
export default function LateSection({ state, dispatch, market = false }: { state: GameState; dispatch: (action: GameAction) => void; market?: boolean }) {
  const pf = state.portfolio!
  const firms = restoreRivalFirms(pf.late, pf.seed, state.month, pf.rivalOfferMonth)
  const lead = leadRival(firms)
  const open = pf.week === 1 && state.phase === 'week'
  const visible = (kind: LateItem['kind']) => LATE_ITEMS.filter((item) => item.kind === kind && pf.level >= item.level - 1)
  const card = (item: LateItem) => {
    const locked = pf.level < item.level
    const wait = monthsUntil(pf.late, item, state.month)
    const noTeam = item.kind === 'party' && pf.employees.length === 0
    const season = inSeason(item, state.month)
    const calm = !!item.rival && firms[lead].pressure === 0
    const price = latePrice(pf, state.month, item)
    const note = locked ? `${item.level}. seviye ofis gerekir` : !season ? `Her yıl ${monthName(item.month!)} ayında` : wait > 0 ? `${wait} ay sonra yeniden` : noTeam ? 'Önce ekip kur' : calm ? 'Şu an rakip baskısı yok' : state.cash < price ? 'Kasa yetmiyor' : !open ? 'Ay başında (1. hafta) yapılır' : ''
    const benefits = [
      ...(item.morale ? [effect('morale', 'gain', `Moral +${item.morale}`)] : []),
      ...(item.courses ? [effect('people', 'gain', 'Uygun çalışanlara bir kurs')] : []),
      ...(item.reputation ? [effect('reputation', 'gain', `İtibar +${item.reputation}`)] : []),
      ...(item.loyalty ? [effect('morale', 'gain', `Müşteri memnuniyeti +${item.loyalty}`)] : []),
      ...(item.kind === 'fair' ? [effect('people', 'gain', 'Ertesi ay +1 teklif')] : []),
      ...(item.rival ? [effect('people', 'gain', `${RIVAL_PROFILES[lead].name} baskısı −${item.rival}`)] : []),
    ]
    return (
      <ShopRow key={item.id} icon={LATE_ICON[item.id] ?? '🎉'} tint={item.kind === 'party' ? '#f6e3ea' : item.kind === 'fair' ? '#e6e4f4' : '#f6e0dd'} name={item.label} effect={item.blurb} benefits={benefits} label={item.kind === 'rival' ? 'Başlat' : 'Katıl'} note={note}
        extra={item.courses ? <Impact pf={pf} apply={(p) => ({ ...p, employees: applyToTeam(p.employees, item) })} /> : null}
        cost={price} disabled={!open || locked || !season || wait > 0 || noTeam || calm || state.cash < price} onBuy={() => dispatch({ type: 'BUY_LATE', itemId: item.id })} />
    )
  }
  const parties = visible('party')
  const fairs = visible('fair')
  if (market) {
    const loss = rivalLoss(pf.late)
    const ranking = [...RIVAL_IDS].sort((a, b) => firms[b].clients - firms[a].clients || firms[b].reputation - firms[a].reputation)
    const position = 1 + ranking.filter((id) => firms[id].clients > pf.clients.length).length
    return (
      <>
        <section className="team-card market-overview" aria-label="Rekabet özeti">
          <strong>{state.profile?.companyName ?? 'Ofisin'}</strong>
          <dl className="team-metrics">
            <div><dt>Müşteri sırası</dt><dd>{position}/{ranking.length + 1}</dd></div>
            <div><dt>Senin müşterilerin</dt><dd>{pf.clients.length}</dd></div>
            <div><dt>Liderin müşterileri</dt><dd>{Math.max(pf.clients.length, firms[ranking[0]].clients)}</dd></div>
          </dl>
        </section>
        <p className="screen-note">
          {pf.level < 4 ? 'Rakipler müşteri kazanıp ekip kurar. Doğrudan rekabet Yönetim katında başlar.'
            : firms[lead].pressure > RIVAL_ATTACK_THRESHOLD
              ? `Baskısı %${RIVAL_ATTACK_THRESHOLD}’yi aşan firmalar teklif yarışı başlatabilir. Ofisine en erken ${RIVAL_ATTACK_INTERVAL} ayda bir rakip teklifi gelir.`
              : loss > 0 ? `Rakip baskısı ay sonunda müşteri memnuniyetini ${loss} puan düşürüyor.`
                : `Baskı %${RIVAL_ATTACK_THRESHOLD}’yi aşarsa rakipler doğrudan müşterilerine teklif götürebilir.`}
        </p>
        <div className="card-list">
          {ranking.map((id) => {
            const profile = RIVAL_PROFILES[id]
            const firm = firms[id]
            return (
              <article key={id} className="rep-card">
                <div className="rep-head"><span>{profile.name}</span><strong>{firm.clients} müşteri</strong></div>
                <div className="rival-portrait"><Avatar look={employeeLook(profile.founder)} scale={1} label={profile.founder} /><strong>{profile.founder}<small>{profile.focus}</small></strong></div>
                <small>{OFFICE_NAMES[firm.level]} · {countText(firm.staff + 1)} kişilik ekip · itibar {firm.reputation}/100</small>
                {pf.level >= 4 && <>
                  <small>Baskı %{firm.pressure}</small>
                  <div className="bar" role="meter" aria-label={`${profile.name} baskısı`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={firm.pressure}><span style={{ width: `${firm.pressure}%` }} /></div>
                </>}
              </article>
            )
          })}
        </div>
        {pf.level >= 3 && <div className="card-list">{visible('rival').map(card)}</div>}
      </>
    )
  }
  if (!parties.length && !fairs.length) return <p className="screen-note">Ofis etkinlikleri ve sektör fuarları 3. seviyede açılır.</p>
  return (
    <>
      {parties.length > 0 && <><h3 className="section-label">OFİS ORGANİZASYONLARI</h3><div className="card-list">{parties.map(card)}</div></>}
      {fairs.length > 0 && <><h3 className="section-label">FUAR VE ETKİNLİKLER</h3><div className="card-list">{fairs.map(card)}</div></>}
    </>
  )
}
