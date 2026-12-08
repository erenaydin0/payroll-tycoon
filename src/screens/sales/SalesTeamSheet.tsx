import type { AccountDispatch } from '../../account/accountReducer'
import type { Wallet } from '../../account/wallet'
import { SheetNote } from '../../app/SheetNote'
import { canDecide, type GameState } from '../../game'
import Sheet from '../../Sheet'
import { salesTeamView } from '../../sales/view'
import { Switch } from '../OrderControls'
import { useSales } from './useSales'
import './sales.css'

type Props = { state: GameState; wallet: Wallet; dispatch: AccountDispatch; onClose: () => void }

/** The sales department: who sits in it (seats = floor − 1), what each person brings and what moving them there clears. */
export default function SalesTeamSheet({ state, wallet, dispatch, onClose }: Props) {
  const view = salesTeamView(state)!
  const { note, run } = useSales(state, wallet, dispatch)
  const open = canDecide(state)
  return (
    <Sheet title="Satış ekibi" onClose={onClose}>
      <div className="sl-team">
        {!view.available && <p className="screen-note">{view.reason}</p>}
        <p className="screen-note">{view.note}</p>
        <p className="sl-note"><b>{view.used}/{view.seats} koltuk</b> · ayda +{view.leadsPerMonth} fırsat · hızlı kabule +{view.quickBonus} puan</p>
        <ul className="sl-people">
          {view.rows.map((row) => (
            <li key={row.id}>
              <div>
                <strong>{row.name}</strong>
                <small>İletişim {row.communication} · ayda {row.leads} fırsat</small>
                {row.clears && <small className="sl-clears">{row.clears}</small>}
              </div>
              <Switch on={row.on} label={`${row.name}: satış ekibinde`} onChange={(on) => { if (open) run({ type: 'SET_SALES', employeeId: row.id, on }) }} />
            </li>
          ))}
        </ul>
        {view.rows.length === 0 && <p className="screen-note">Henüz çalışanın yok.</p>}
      </div>
      <SheetNote note={note} />
    </Sheet>
  )
}
