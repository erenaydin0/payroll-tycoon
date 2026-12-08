import { headcountLimit } from '../../economy'
import { countText, sbText, tlShort } from '../../format'
import { moraleBand } from '../../crew'
import { capacityOf, payrollHeadcount, salaryTotal, type Portfolio } from '../../portfolio'
import { boardSummary } from '../boardView'

/** The team card: headcount, capacity, average morale, payroll, and the way into the work board. */
export default function TeamSummary({ pf, canEdit, onBoard }: { pf: Portfolio; canEdit: boolean; onBoard?: () => void }) {
  if (pf.employees.length === 0) return null
  const average = Math.round(pf.employees.reduce((sum, e) => sum + e.morale, 0) / pf.employees.length)
  const unhappy = pf.employees.filter((e) => moraleBand(e.morale) === 'low').length
  const support = [pf.tekir && 'Tekir Abi', pf.koksal && 'Köksal Bey', pf.intern > 0 && 'stajyer'].filter(Boolean)
  const board = onBoard ? boardSummary(pf) : null
  return (
    <section className="team-card" aria-label="Ekip özeti">
      <div className="team-card-head"><strong>Sen + {countText(pf.employees.length)} çalışan</strong><small>{countText(payrollHeadcount(pf))}/{countText(headcountLimit(pf.level))} kişi</small></div>
      <dl className="team-metrics">
        <div><dt>Aylık kapasite</dt><dd>{sbText(capacityOf(pf))}</dd></div>
        <div><dt>Ort. moral</dt><dd className={`loyalty-dot loyalty-${moraleBand(average)}`}>{average}/100</dd></div>
        <div><dt>Aylık brüt maaş</dt><dd>{tlShort(salaryTotal(pf))}</dd></div>
      </dl>
      {support.length > 0 && <small>{support.join(', ')} maaş toplamına dahil.</small>}
      {unhappy > 0 && <small className="team-warn">{countText(unhappy)} çalışanın morali düşük.</small>}
      {board && (
        <button type="button" className="team-board-action" onClick={onBoard}>
          <span><strong>İş dağıtımı</strong><small>{board.total ? `${countText(board.assigned)} atandı · ${countText(board.total - board.assigned)} ortak havuzda` : 'Henüz müşteri yok'}</small></span>
          <span className="status-go">{canEdit ? 'Dağıt' : 'Gör'} ›</span>
        </button>
      )}
    </section>
  )
}
