import { ImpactLabel } from '../ImpactLabels'
import { effect } from '../decisionImpact'
import { deliveryStatus } from '../deliveryStatus'
import { CalendarIcon } from '../icons'
import { calendarNote, FILING_WEEK, monthName } from '../calendar'
import { catalogEntry, hireSlots, weekPlan } from '../portfolio'
import SectorIcon from '../SectorIcon'
import type { GameState } from '../game'

/**
 * The month at a glance as one strip: four week segments (done green, running pulses, tight amber) and under each
 * the sector icons of the clients paid that week (faded once delivered, ringed when the plan says late).
 */
export default function MonthStrip({ state, playing, closing, onOpen }: { state: GameState; playing: boolean; closing: boolean; onOpen: () => void }) {
  const pf = state.portfolio!
  const plan = weekPlan(pf)
  const report = state.phase === 'monthReport'
  const upcoming = calendarNote(state.month + 1)
  const late = new Set(plan.flatMap((row) => row.deliveries.filter((d) => d.late).map((d) => d.clientId)))
  // What the month start still has open, shown in the header instead of hint bars.
  const open = state.phase === 'week' && pf.week === 1 ? [pf.level >= 2 && hireSlots(pf) > 0 && pf.candidates.length > 0 ? 'işe alım' : '', state.month % 12 === 1 ? 'zam pazarlığı' : ''].filter(Boolean) : []
  const where = report ? 'Ay kapandı' : pf.week === 1 && !playing ? (open.length ? `Ay başı · ${open.join(', ')}` : 'Ay başı') : `${pf.week}. hafta`
  return (
    <div className="month-cal">
      <button type="button" className={`month-strip month-cal-open${closing ? ' is-closing' : ''}`} onClick={onOpen} aria-label={`${monthName(state.month)} planını aç`}>
        <span className="month-strip-head"><strong>{monthName(state.month)}</strong><small>{where}</small></span>
        <ol className="month-strip-weeks">
          {[1, 2, 3, 4].map((w) => {
            const due = pf.clients.filter((c) => catalogEntry(c.id)?.deadline === w)
            const done = report || w < pf.week
            const row = plan.find((r) => r.week === w)
            const tight = !done && !!row?.risk
            // Close to the week's capacity but still on time: warn early, before it turns into a delay.
            const busy = !done && !tight && !!row && row.due > 0 && row.due >= row.budget * 0.85
            const now = !done && w === pf.week && (playing || pf.week > 1)
            const actualLate = due.some((client) => client.late)
            const completed = due.length > 0 && due.every((client) => client.settled)
            const status = due.length === 0 ? null
              : tight && !actualLate ? effect('schedule', 'caution', 'Sıkışık')
              : busy && !actualLate ? effect('schedule', 'caution', 'Yoğun')
              : deliveryStatus(actualLate, completed, false)
            return (
              <li key={w} className={`${completed && !actualLate ? 'is-done' : ''}${actualLate ? ' is-tight' : ''}${!actualLate && (tight || busy) ? ' is-busy' : ''}${now ? ' is-now' : ''}`} aria-label={`${w}. hafta: ${due.length} teslim${status ? `, ${status.text}` : ''}`}>
                <i className="seg" aria-hidden="true" />
                <span className="wk">{w}. hf{w === FILING_WEEK ? ' · SGK' : ''}</span>
                <span className="week-status-label">{status && <ImpactLabel {...status} text={completed && !actualLate ? 'Teslim' : status.text} />}</span>
                <span className="icons" aria-hidden="true">
                  {due.slice(0, 3).map((c) => <span key={c.id} className={`ico${c.settled ? ' is-settled' : ''}${c.late ? ' is-late' : late.has(c.id) ? ' is-at-risk' : ''}`}><SectorIcon sector={catalogEntry(c.id)!.sector} size={18} /></span>)}
                  {due.length > 3 && <span className="more">+{due.length - 3}</span>}
                  {due.length === 0 && <span className="more">–</span>}
                </span>
              </li>
            )
          })}
        </ol>
      </button>
      {upcoming && <p className="month-upcoming"><CalendarIcon /><span><b>Gelecek ay</b> · {upcoming.title}</span><strong>−%{Math.abs(upcoming.capacityPercent)} kapasite</strong></p>}
    </div>
  )
}
