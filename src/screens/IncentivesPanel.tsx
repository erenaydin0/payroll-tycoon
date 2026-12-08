import { useState } from 'react'
import { monthName } from '../calendar'
import { CheckIcon, WarningIcon } from '../icons'
import { ChevronIcon } from '../sheetIcons'
import { countText, sbText, signedTl, tl } from '../format'
import { PREREQUISITE_CONDITIONS } from '../game/incentiveView'
import { MONTHS_PER_YEAR } from '../inflation'
import { INCENTIVE_LINE_LABELS, INFORMAL, incentiveNet, type IncentiveCondition, type IncentiveId, type IncentiveLines, type IncentiveRow, type IncentiveStatus } from '../portfolio'
import './incentives.css'

const valueText = (unit: IncentiveCondition['unit'], value: number): string =>
  unit === 'people' ? `${countText(value)} kişi` : unit === 'percent' ? `%${value}` : unit === 'sb' ? sbText(value) : unit === 'kurus' ? tl(value) : value ? 'Evet' : 'Hayır'

/** How much of the bar is filled: a ceiling (`atMost`) fills as the value uses it up. */
function fillOf(c: IncentiveCondition): number {
  if (c.unit === 'flag') return c.met ? 100 : 0
  if (c.target <= 0) return c.met ? 100 : 0
  return Math.min(100, Math.round(c.value * 100 / c.target))
}

function ConditionBar({ c }: { c: IncentiveCondition }) {
  const text = c.unit === 'flag' ? valueText('flag', c.value) : c.atMost ? `${valueText(c.unit, c.value)} · en çok ${valueText(c.unit, c.target)}` : `${valueText(c.unit, c.value)} / ${valueText(c.unit, c.target)}`
  const tone = c.met ? 'is-met' : c.atMost ? 'is-bad' : 'is-open'
  return (
    <li className={`inc-cond ${tone}`}>
      <div><span>{c.label}</span><b>{text}</b></div>
      <span className="inc-bar" role="progressbar" aria-label={c.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={fillOf(c)} aria-valuetext={`${text}${c.met ? ', sağlandı' : ', eksik'}`}>
        <span style={{ width: `${fillOf(c)}%` }} />
      </span>
    </li>
  )
}

const monthsLeft = (ends: number, month: number) => ends - month <= 0 ? 'bu ay son ödeme' : `${countText(ends - month)} ay daha`

interface Booked { amount: number; fine: number }

function summaryOf({ row, booked, month }: { row: IncentiveRow; booked: Booked; month: number }): { note: string; paying: boolean } {
  // KOSGEB is a loan: it is applied for in the Krediler tab, so this row only says whether one is running.
  if (row.id === 'kosgeb') return { note: row.active ? 'Açık destek var: ayrıntı Krediler sekmesinde' : 'Başvuru Krediler sekmesinden yapılır', paying: false }
  if (booked.amount > 0 || row.active) {
    const parts = [row.people > 0 ? `${countText(row.people)} kişi` : '', row.endsMonth !== null ? monthsLeft(row.endsMonth, month) : '']
    return { note: parts.filter(Boolean).join(' · ') || 'Şartlar sağlandı', paying: booked.amount > 0 }
  }
  const open = row.conditions.find((c) => !PREREQUISITE_CONDITIONS.includes(c.id) && !c.met)
  return { note: open ? `${open.label}: ${open.unit === 'flag' ? valueText('flag', open.value) : `${valueText(open.unit, open.value)} / ${valueText(open.unit, open.target)}`}` : 'Ön şartlar eksik', paying: false }
}

function IncentiveRowView({ row, booked, month }: { row: IncentiveRow; booked: Booked; month: number }) {
  const [open, setOpen] = useState(false)
  const fineLabel = INCENTIVE_LINE_LABELS[row.id === 'disabled' ? 'quota' : 'lateFee']
  if (!row.unlocked || !row.available) {
    return (
      <li className="inc-row is-off">
        <div className="inc-head">
          <span><strong>{row.label}</strong><small>{!row.unlocked ? `${row.floor}. katta açılır` : 'Şimdilik kapalı'}</small></span>
          <span className="inc-lock" aria-hidden="true">🔒</span>
        </div>
      </li>
    )
  }
  const { note, paying } = summaryOf({ row, booked, month })
  const own = row.conditions.filter((c) => !PREREQUISITE_CONDITIONS.includes(c.id))
  const id = `inc-${row.id}`
  return (
    <li className={`inc-row${paying ? ' is-paying' : ''}`}>
      <button type="button" className="inc-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span><strong>{row.label}</strong><small>{note}</small></span>
        <span className="inc-money">
          {paying ? <b className="inc-gain">{signedTl(booked.amount)}</b> : <b className="inc-none">{row.id === 'kosgeb' ? (row.active ? 'Açık' : 'Başvur') : 'Pasif'}</b>}
          {booked.fine > 0 && <b className="inc-loss">{signedTl(-booked.fine)}</b>}
        </span>
        <span className={`inc-chevron${open ? ' is-open' : ''}`} aria-hidden="true"><ChevronIcon /></span>
      </button>
      {open && <div id={id} className="inc-body">
        <ul className="inc-conds">{own.map((c) => <ConditionBar key={c.id} c={c} />)}</ul>
        <dl className="inc-facts">
          <div><dt>Bu ay</dt><dd>{booked.amount > 0 ? signedTl(booked.amount) : 'Ödenmiyor'}</dd></div>
          {row.people > 0 && <div><dt>Kapsadığı kişi</dt><dd>{countText(row.people)}</dd></div>}
          {row.endsMonth !== null && <div><dt>Destek biter</dt><dd>{monthName(row.endsMonth)} ({monthsLeft(row.endsMonth, month)})</dd></div>}
          {booked.fine > 0 && <div><dt>{fineLabel}</dt><dd className="inc-loss">{signedTl(-booked.fine)}</dd></div>}
        </dl>
      </div>}
    </li>
  )
}

/** The two conditions every incentive shares, listed once from `status.shared` (the rows leave them out). */
function Prerequisites({ status, month }: { status: IncentiveStatus; month: number }) {
  const banned = status.banUntil !== null
  return (
    <div className="inc-prereq-wrap">
      <div className={`inc-prereq ${status.prerequisites ? 'is-ok' : 'is-bad'}`}>
        <strong>{status.prerequisites ? <CheckIcon /> : <WarningIcon />}{status.prerequisites ? 'Ortak ön şartlar sağlanıyor' : 'Ön şart bozuk: teşvikler durdu'}</strong>
        <ul className="inc-conds">{status.shared.map((c) => <ConditionBar key={c.id} c={c} />)}</ul>
        {banned && <small>Teşvik yasağı var: {monthName(status.banUntil!)} ayı dahil {countText(status.banUntil! - month + 1)} ay.</small>}
      </div>
      {status.informal && <div className="inc-prereq is-bad" role="alert">
        <strong><WarningIcon />Sigortasız çalışan kayıtta</strong>
        <ul>
          <li>Her ay %{status.informal.inspectionPercent} SGK denetimi riski var ({countText(status.informal.until - month + 1)} ay daha).</li>
          <li>Yakalanırsa {INFORMAL.banMonths} ay teşvik yok ve son {MONTHS_PER_YEAR} ayın teşviki geri ödenir.</li>
        </ul>
      </div>}
    </div>
  )
}

/** The incentives of the month: net on top, the shared prerequisites, then one collapsed row per incentive. */
export default function IncentivesPanel({ status, booked, month, level }: { status: IncentiveStatus; booked?: IncentiveLines; month: number; level: number }) {
  const net = booked ? incentiveNet(booked) : status.net
  const bookedOf = (id: IncentiveId): Booked => {
    const fineId = id === 'disabled' ? 'quota' : id === 'discount' ? 'lateFee' : null
    return booked ? { amount: id === 'kosgeb' ? 0 : booked[id] ?? 0, fine: fineId ? booked[fineId] ?? 0 : 0 } : { amount: status.rows.find((r) => r.id === id)!.amount, fine: status.rows.find((r) => r.id === id)!.fine }
  }
  return (
    <section className="inc-panel" aria-label="Teşvikler">
      <h3 className="section-label">TEŞVİKLER</h3>
      {level < 2 && <p className="inc-note">SGK ve devlet teşvikleri ofis 2. kata taşınınca açılır.</p>}
      {level >= 2 && <>
        <div className={`inc-net ${net > 0 ? 'is-gain' : net < 0 ? 'is-loss' : ''}`}><span>Bu ay teşviklerden net</span><strong>{net === 0 ? '0 TL' : signedTl(net)}</strong></div>
        <Prerequisites status={status} month={month} />
      </>}
      <ul className="inc-rows">{status.rows.map((row) => <IncentiveRowView key={row.id} row={row} booked={bookedOf(row.id)} month={month} />)}</ul>
    </section>
  )
}
