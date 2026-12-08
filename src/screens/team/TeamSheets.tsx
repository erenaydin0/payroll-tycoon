import { monthName } from '../../calendar'
import { leaveOptions } from '../../management'
import type { GameAction, GameState } from '../../game'
import Sheet from '../../Sheet'
import CharacterCreator, { hasLocks } from '../../CharacterCreator'
import type { Look } from '../../look'
import type { Portfolio } from '../../portfolio'

/** The annual leave calendar: when each planned leave falls. */
export function LeaveSheet({ state, pf, canEdit, dispatch, onClose }: { state: GameState; pf: Portfolio; canEdit: boolean; dispatch: (action: GameAction) => void; onClose: () => void }) {
  const planned = pf.employees.filter((employee) => employee.leave && employee.leave.month >= state.month)
  return (
    <Sheet title="Yıllık izin takvimi" onClose={onClose}>
      <p className="sheet-note">İzin, seçilen ayda çalışanın yaklaşık bir haftalık kapasitesini düşürür. Yaz talepleri varsayılan olarak Ağustos’a planlanır. Ay başlamadan önce işleri dağıtabilirsin.</p>
      <ul className="management-list">
        {planned.map((employee) => <li key={employee.id}>
          <div><strong>{employee.name}</strong><small>{employee.leave?.active ? 'Bu ay izinde' : `${monthName(employee.leave!.month)} için planlandı`}</small></div>
          <select aria-label={`${employee.name} izin ayı`} className="management-select" value={employee.leave!.month} disabled={!canEdit}
            onChange={(event) => dispatch({ type: 'PLAN_LEAVE', employeeId: employee.id, month: Number(event.target.value) })}>
            {leaveOptions(state.month).map((month) => <option value={month} key={month}>{monthName(month)}</option>)}
          </select>
        </li>)}
      </ul>
    </Sheet>
  )
}

export type Dressing = { id: string; name: string; look: Look }

/** Changing an employee's look. */
export function DressSheet({ pf, dressing, dispatch, onChange, onClose }: { pf: Portfolio; dressing: Dressing; dispatch: (action: GameAction) => void; onChange: (next: Dressing) => void; onClose: () => void }) {
  const send = (look: Look | null) => { dispatch({ type: 'SET_EMPLOYEE_LOOK', employeeId: dressing.id, look }); onClose() }
  return (
    <Sheet title={`${dressing.name} · görünüm`} onClose={onClose} footer={
      <div className="dress-actions">
        <button type="button" className="secondary-button" onClick={() => send(null)}>İlk hâline döndür</button>
        <button type="button" className="primary-button" disabled={hasLocks(dressing.look, pf.level)} onClick={() => send(dressing.look)}>Kaydet</button>
      </div>
    }>
      <CharacterCreator who="employee" look={dressing.look} officeLevel={pf.level} onChange={(look) => onChange({ ...dressing, look })} />
    </Sheet>
  )
}
