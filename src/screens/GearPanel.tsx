/** Per-person office equipment UI: slot row, slot sheet, "Eksikleri tamamla" and the hire-time computer choice. */
import { useState } from 'react'
import './gear.css'
import type { GameAction, GameState } from '../game'
import { tl } from '../format'
import Sheet from '../Sheet'
import { employeeCapacity, founderGearedCapacity, portfolioMonth, type Portfolio } from '../portfolio'
import { FOUNDER_ID } from '../portfolio/board'
import { founderGearView } from '../portfolio/capacity'
import {
  COMPLETE_DISCOUNT_PERCENT, COMPUTERS, FULL_SET, GEAR_LEVEL, GEAR_WEAR_MONTHS, PIECES, PIECE_IDS,
  computerState, hasFullSet, missingGear, paybackMonths, pieceState, recommendedItem, usedComputerPayback,
  type ComputerId, type PersonGear, type PieceId,
} from '../shop'
import { completeGearPrice, computerPrice, piecePrice, repairPrice } from '../prices'

type Slot = 'computer' | PieceId
const SLOTS: readonly Slot[] = ['computer', ...PIECE_IDS]
type Dispatch = (action: GameAction) => void
type SlotState = 'missing' | 'active' | 'worn' | 'used' | 'new'

const CAPTION: Record<Slot, string> = { computer: 'Laptop', keyboard: 'Klavye', monitor: 'Monitör', headset: 'Kulaklık', chair: 'Koltuk', standing: 'Ayakta' }
const ICON: Record<Slot, string> = { computer: '💻', keyboard: PIECES.keyboard.icon, monitor: PIECES.monitor.icon, headset: PIECES.headset.icon, chair: PIECES.chair.icon, standing: PIECES.standing.icon }
const STATE_TEXT: Record<SlotState, string> = { missing: 'Yok', active: 'Var', worn: 'Yıprandı', used: '2. el', new: 'Yeni' }

/** One person's equipment; the founder's computer always counts as new. */
function gearOf(pf: Portfolio, id: string): PersonGear {
  return id === FOUNDER_ID ? founderGearView(pf) : pf.employees.find((e) => e.id === id)?.gear ?? { computer: 'none', pieces: {} }
}
function nameOf(pf: Portfolio, id: string): string {
  return id === FOUNDER_ID ? 'Kurucu' : pf.employees.find((e) => e.id === id)?.name ?? ''
}
function capacityFor(pf: Portfolio, id: string): number {
  if (id === FOUNDER_ID) return founderGearedCapacity(pf)
  const employee = pf.employees.find((e) => e.id === id)
  return employee ? employeeCapacity(pf, employee) : 0
}

/** The same shopping gates the reducer applies; null when buying is possible. */
function buyReason(state: GameState, pf: Portfolio, cost: number): string | null {
  if (state.phase !== 'week' || pf.week !== 1) return 'Ay başında alınır'
  if (pf.event) return 'Önce olay kartını yanıtla'
  return state.cash < cost ? 'Kasa yetmiyor' : null
}

function slotState(gear: PersonGear, slot: Slot, month: number): SlotState {
  return slot === 'computer' ? computerState(gear, month) : pieceState(gear, slot, month)
}

function effectText(piece: PieceId): string {
  const p = PIECES[piece]
  return [p.capacityPercent > 0 && `Kapasite +%${p.capacityPercent}`, p.error > 0 && `hata payı −${p.error}`, p.morale > 0 && `Moral +${p.morale} (her ay sonunda)`].filter(Boolean).join(', ')
}
const paybackText = (months: number | null): string | null => (months === null ? null : `Kendini ~${Math.max(1, Math.round(months))} ayda öder`)

/** When a slot was bought ("N ay önce") and how long it still lasts. */
function ageText(bought: number, month: number): string {
  const age = month - bought
  return `${age <= 0 ? 'Bu ay alındı' : `${age} ay önce alındı`} · yıpranmasına ${Math.max(0, GEAR_WEAR_MONTHS - age)} ay kaldı`
}

/** What "Eksikleri tamamla" would buy for these people (same rules as COMPLETE_GEAR). */
export function gearNeeds(pf: Portfolio, ids: readonly string[]) {
  const month = portfolioMonth(pf)
  return ids.map((id) => ({ id, name: nameOf(pf, id), items: missingGear(gearOf(pf, id), month) })).filter((entry) => entry.items.length > 0)
}

// ---------------------------------------------------------------- list rows

/** A read-only strip of the six slots for the team list. */
export function GearMini({ pf, personId }: { pf: Portfolio; personId: string }) {
  if (pf.level < GEAR_LEVEL) return null
  const gear = gearOf(pf, personId)
  const month = portfolioMonth(pf)
  return (
    <span className="gear-mini" aria-hidden="true">
      {SLOTS.map((slot) => <i key={slot} className={`is-${slotState(gear, slot, month)}`}>{ICON[slot]}</i>)}
    </span>
  )
}

export const isFullSet = (pf: Portfolio, personId: string): boolean => pf.level >= GEAR_LEVEL && hasFullSet(gearOf(pf, personId), portfolioMonth(pf))

// ---------------------------------------------------------------- person section

/** Slot row for one person, with the slot sheet and the per-person "Eksikleri tamamla". */
export function GearSection({ state, pf, personId, dispatch }: { state: GameState; pf: Portfolio; personId: string; dispatch: Dispatch }) {
  const [slot, setSlot] = useState<Slot | null>(null)
  const unlocked = pf.level >= GEAR_LEVEL
  const month = portfolioMonth(pf)
  const gear = gearOf(pf, personId)
  const capacity = capacityFor(pf, personId)
  const full = hasFullSet(gear, month)
  const recommended = unlocked ? recommendedItem(gear, capacity, state.cash, month) : null
  return (
    <section className="detail-section gear-section" aria-label="Ekipman">
      <h3><span aria-hidden="true">🧰</span> Ekipman{unlocked && full && <span className="tag gear-full-tag">Tam set</span>}</h3>
      <div className="gear-slots" role="group" aria-label="Ekipman yuvaları">
        {SLOTS.map((id) => {
          const st = slotState(gear, id, month)
          return (
            <button key={id} type="button" className={`gear-slot is-${st}`} disabled={!unlocked}
              aria-label={`${id === 'computer' ? 'Bilgisayar' : PIECES[id].label}: ${STATE_TEXT[st]}${recommended === id ? ', önerilen' : ''}`} onClick={() => setSlot(id)}>
              {recommended === id && <b className="gear-reco">Önerilen</b>}
              <span className="gear-icon" aria-hidden="true">{ICON[id]}</span>
              <span className="gear-name">{CAPTION[id]}</span>
              <span className="gear-state">{STATE_TEXT[st]}</span>
            </button>
          )
        })}
      </div>
      {!unlocked && <small className="gear-locked">Ekipman {GEAR_LEVEL}. katta açılır</small>}
      {unlocked && full && <small className="gear-full-note">Tam set: kapasite +%{FULL_SET.capacityPercent}, moral +{FULL_SET.morale}.</small>}
      {unlocked && <CompleteButton state={state} pf={pf} ids={[personId]} dispatch={dispatch} label="Eksikleri tamamla" />}
      {slot && <SlotSheet state={state} pf={pf} personId={personId} slot={slot} capacity={capacity} dispatch={dispatch} onClose={() => setSlot(null)} />}
    </section>
  )
}

function SlotSheet({ state, pf, personId, slot, capacity, dispatch, onClose }: { state: GameState; pf: Portfolio; personId: string; slot: Slot; capacity: number; dispatch: Dispatch; onClose: () => void }) {
  const month = portfolioMonth(pf)
  const gear = gearOf(pf, personId)
  const founder = personId === FOUNDER_ID
  const st = slotState(gear, slot, month)
  const who = nameOf(pf, personId)

  if (slot === 'computer') {
    const bought = gear.computerMonth
    const buy = (computer: 'used' | 'new') => { dispatch({ type: 'BUY_COMPUTER', person: personId, computer }); onClose() }
    const options: ('used' | 'new')[] = founder || st === 'new' ? [] : st === 'used' ? ['new'] : ['used', 'new']
    const stateLine = st === 'missing' ? 'Bilgisayarı yok: kapasitesinin yalnızca %30\'unu verir.'
      : founder ? 'Kurucunun bilgisayarı hep yeni sayılır, yıpranmaz.'
      : st === 'worn' ? 'Yıprandı: etkisi durdu, kapasitesinin %30\'u kaldı.'
      : `${COMPUTERS[st === 'used' ? 'used' : 'new'].label} · ${bought === undefined ? 'yıpranmaz' : ageText(bought, month)}`
    // Payback is measured against having no computer, so it only means something while the computer is missing or worn.
    const gap = st === 'missing' || st === 'worn'
    const usedPayback = gap ? paybackText(usedComputerPayback(capacity)) : null
    const newPayback = gap ? paybackText(paybackMonths('computer', capacity)) : null
    return (
      <Sheet title={`${who} · Bilgisayar`} onClose={onClose} footer={options.length > 0 ? (
        <div className="gear-sheet-actions">
          {options.map((id) => {
            const reason = buyReason(state, pf, computerPrice(pf, state.month, id))
            const label = st === 'used' ? 'Yeniye geç' : id === 'used' ? 'İkinci el' : 'Yeni'
            return (
              <button key={id} type="button" className={id === 'new' ? 'primary-button' : 'secondary-button'} disabled={!!reason} onClick={() => buy(id)}>
                <span>{label}{st === 'worn' ? ' · yenile' : ''}</span><b>{tl(computerPrice(pf, state.month, id))}</b>
                {reason && <small>{reason}</small>}
              </button>
            )
          })}
        </div>
      ) : undefined}>
        <div className="gear-sheet">
          <span className="gear-sheet-icon" aria-hidden="true">💻</span>
          <p><strong>{stateLine}</strong></p>
          <dl className="gear-facts">
            <div><dt>İkinci el</dt><dd>{tl(computerPrice(pf, state.month, 'used'))} · tam kapasite, ayda %{COMPUTERS.used.breakdownPercent} arıza (tamir {tl(repairPrice(pf, state.month))}, o ay çıktının 1/8'i kaybolur){usedPayback ? ` · ${usedPayback}` : ''}</dd></div>
            <div><dt>Yeni</dt><dd>{tl(computerPrice(pf, state.month, 'new'))} · tam kapasite, arıza yok{newPayback ? ` · ${newPayback}` : ''}</dd></div>
          </dl>
          <small>{GEAR_WEAR_MONTHS} ayda yıpranır; aynı parçayı yeniden alarak yenilersin. Yeni dizüstü ve beş parça birlikte tam set bonusu verir.</small>
        </div>
      </Sheet>
    )
  }

  const piece = PIECES[slot]
  const bought = gear.pieces[slot]
  const price = piecePrice(pf, state.month, slot)
  const reason = st === 'active' ? null : buyReason(state, pf, price)
  const payback = piece.capacityPercent > 0 ? paybackText(paybackMonths(slot, capacity)) : null
  return (
    <Sheet title={`${who} · ${piece.short}`} onClose={onClose} footer={st !== 'active' ? (
      <div className="gear-sheet-actions">
        <button type="button" className="primary-button" disabled={!!reason} onClick={() => { dispatch({ type: 'BUY_PIECE', person: personId, piece: slot }); onClose() }}>
          <span>{st === 'worn' ? 'Yenile' : 'Satın al'}</span><b>{tl(price)}</b>
          {reason && <small>{reason}</small>}
        </button>
      </div>
    ) : undefined}>
      <div className="gear-sheet">
        <span className="gear-sheet-icon" aria-hidden="true">{piece.icon}</span>
        <p><strong>{piece.label}</strong></p>
        <p>{piece.blurb}</p>
        <dl className="gear-facts">
          <div><dt>Etki</dt><dd>{effectText(slot)}</dd></div>
          <div><dt>Fiyat</dt><dd>{tl(price)}</dd></div>
          <div><dt>Geri dönüş</dt><dd>{slot === 'standing' ? `Her ay moral +${PIECES.standing.morale}, doğrudan geri dönüşü yok` : payback ?? 'Kapasitesi olmayan kişide dönüş yok'}</dd></div>
          <div><dt>Durum</dt><dd className={st === 'worn' ? 'gear-worn-text' : ''}>{st === 'missing' ? 'Henüz yok' : st === 'worn' ? 'Yıprandı: etkisi durdu, tam set bonusu da gitti' : bought === undefined ? 'Var' : ageText(bought, month)}</dd></div>
        </dl>
        {st === 'active' && <small>Yıprandığında burada yenileyebilirsin.</small>}
      </div>
    </Sheet>
  )
}

// ---------------------------------------------------------------- complete

/** "Eksikleri tamamla" for some people (one, or the whole team plus the founder). Asks before buying. */
export function CompleteButton({ state, pf, ids, dispatch, label, team = false }: { state: GameState; pf: Portfolio; ids: readonly string[]; dispatch: Dispatch; label: string; team?: boolean }) {
  const [asking, setAsking] = useState(false)
  const needs = gearNeeds(pf, ids)
  const all = needs.flatMap((entry) => entry.items)
  if (all.length === 0) return null
  const cost = completeGearPrice(pf, state.month, all)
  const raw = all.reduce((sum, item) => sum + (item.item === 'computer' ? computerPrice(pf, state.month, 'new') : piecePrice(pf, state.month, item.item)), 0)
  const reason = buyReason(state, pf, cost)
  const itemName = (item: PieceId | 'computer') => (item === 'computer' ? 'Yeni dizüstü' : PIECES[item].short)
  return (
    <>
      <button type="button" className={`gear-complete${team ? ' is-team' : ''}`} aria-haspopup="dialog" disabled={!!reason} onClick={() => setAsking(true)}>
        <span><strong>{label}</strong><small>{reason ?? `${all.length} parça · %${COMPLETE_DISCOUNT_PERCENT} indirimli`}</small></span>
        <b>{tl(cost)}</b>
      </button>
      {asking && (
        <Sheet title={label} onClose={() => setAsking(false)} footer={
          <div className="gear-confirm-actions">
            <button type="button" className="secondary-button" onClick={() => setAsking(false)}>Vazgeç</button>
            <button type="button" className="primary-button" disabled={!!reason} onClick={() => { setAsking(false); dispatch({ type: 'COMPLETE_GEAR', person: team ? undefined : ids[0] }) }}>Satın al</button>
          </div>
        }>
          <div className="gear-confirm">
            <p>{team ? `${needs.length} kişinin` : `${needs[0].name} için`} {all.length} parça alınacak.</p>
            <ul>
              {needs.map((entry) => <li key={entry.id}><b>{entry.name}</b><span>{entry.items.map((item) => itemName(item.item)).join(', ')}</span></li>)}
            </ul>
            <p className="gear-confirm-sum"><s>{tl(raw)}</s> <strong>Toplam {tl(cost)}</strong> <small>%{COMPLETE_DISCOUNT_PERCENT} indirimli</small></p>
          </div>
        </Sheet>
      )}
    </>
  )
}

/** The whole-team button at the top of the team list. */
export function TeamGearComplete({ state, pf, dispatch }: { state: GameState; pf: Portfolio; dispatch: Dispatch }) {
  if (pf.level < GEAR_LEVEL || pf.employees.length === 0) return null
  return <CompleteButton state={state} pf={pf} ids={[FOUNDER_ID, ...pf.employees.map((e) => e.id)]} dispatch={dispatch} label="Ekibin eksiklerini tamamla" team />
}

// ---------------------------------------------------------------- hiring

/** Best computer the cash allows, as the hire screen's default. */
export function bestAffordableComputer(state: GameState, pf: Portfolio): ComputerId {
  const price = (id: ComputerId) => computerPrice(pf, state.month, id)
  return state.cash >= price('new') ? 'new' : state.cash >= price('used') ? 'used' : 'none'
}

const CHOICES: { id: ComputerId; label: string; detail: (price: number) => string }[] = [
  { id: 'none', label: 'Yok', detail: () => `kapasitenin %${COMPUTERS.none.capacityPercent}'u` },
  { id: 'used', label: 'İkinci el', detail: (price) => `${tl(price)} · ayda %${COMPUTERS.used.breakdownPercent} arıza` },
  { id: 'new', label: 'Yeni', detail: (price) => tl(price) },
]

/** Computer picker for the hire screen. */
export function ComputerChoice({ value, state, pf, onChange }: { value: ComputerId; state: GameState; pf: Portfolio; onChange: (id: ComputerId) => void }) {
  return (
    <section className="gear-choice" aria-label="Bilgisayar seçimi">
      <strong>Yeni gelenin bilgisayarı</strong>
      <div className="gear-choice-options" role="radiogroup" aria-label="Bilgisayar">
        {CHOICES.map((choice) => {
          const price = computerPrice(pf, state.month, choice.id)
          const poor = state.cash < price
          return (
            <button key={choice.id} type="button" role="radio" aria-checked={value === choice.id} className="gear-choice-option" disabled={poor} onClick={() => onChange(choice.id)}>
              <b>{choice.label}</b>
              <small>{poor ? 'Kasa yetmiyor' : choice.detail(price)}</small>
            </button>
          )
        })}
      </div>
    </section>
  )
}
