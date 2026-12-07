import { FinanceIcon, HeartIcon, ShieldIcon } from '../icons'
import type { loadSummary } from '../PortfolioPanel'
import { countText, sbText } from '../format'
import { riskBand } from '../portfolio'
import { boardSummary } from '../screens/BoardSheet'
import type { GameState } from '../game'

const loadWord = { ok: 'Rahat', tight: 'Sınıra yakın', over: 'Taşıyor' } as const
export type LoadTone = keyof typeof loadWord

export function monthLoadBand(work: number, capacity: number): LoadTone {
  return work > capacity ? 'over' : capacity > 0 && work / capacity >= 0.9 ? 'tight' : 'ok'
}

/** Capacity, error risk and morale of the running month, in the dock above the month button. */
export default function MonthStats({ state, summary, tone, onBoard }: {
  state: GameState; summary: ReturnType<typeof loadSummary>; tone: LoadTone; onBoard?: () => void
}) {
  const pf = state.portfolio!
  const { capacity, workload, percent, risk } = summary
  const noCapacity = capacity === 0 && workload > 0
  const utilization = noCapacity ? 'Kapasite yok' : `%${percent}`
  const morale = pf.employees.length ? Math.round(pf.employees.reduce((sum, employee) => sum + employee.morale, 0) / pf.employees.length) : null
  const board = onBoard ? boardSummary(pf) : null
  const unassigned = board && pf.week === 1 && board.assigned < board.total
  const capacityBody = <>
    <span className="month-tile-label"><FinanceIcon />Kapasite</span>
    <span className="month-tile-value"><strong>{noCapacity ? 'yok' : utilization}</strong></span>
  </>

  return <div className="month-stats" role="group" aria-label="Bu ay">
    {onBoard && board
      ? <button type="button" className={`month-tile month-tile--capacity${unassigned ? ' has-unassigned' : ''}`} onClick={onBoard}
          aria-label={`Kapasite. ${loadWord[tone]} ${utilization}, ${countText(workload)}/${sbText(capacity)}. ${countText(board.assigned)}/${countText(board.total)} müşteri atandı. İş dağıtımını aç`} title="İş dağıtımını aç">
          {capacityBody}<span className="month-board-cue" aria-hidden="true">›</span>
        </button>
      : <span className="month-tile month-tile--capacity">{capacityBody}</span>}
    <span className={`month-tile month-tile--risk tone-risk-${riskBand(risk)}`}>
      <span className="month-tile-label"><ShieldIcon />Hata<span className="visually-hidden"> riski</span></span>
      <span className="month-tile-value"><strong>%{risk}</strong></span>
    </span>
    {morale !== null && <span className="month-tile month-tile--morale">
      <span className="month-tile-label"><HeartIcon />Moral</span>
      <span className="month-tile-value"><strong>{morale}</strong><small>/100</small></span>
    </span>}
  </div>
}
