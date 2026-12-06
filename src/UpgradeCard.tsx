import DecisionImpacts from './ImpactLabels'
import { effect } from './decisionImpact'
import type { GameAction, GameState } from './game'
import { tl } from './format'
import { GOKSEL_SALARY, OFFICE_NAMES, RENT, SEATS, TEAM_CAP, indexed, upgradeStatus } from './portfolio'

const PERKS_TEXT: Record<2 | 3 | 4 | 5, string> = {
  2: `${SEATS[2]} çalışan masası (masalar ayrıca alınır; masa paylaşırsa ${TEAM_CAP[2]} çalışan), ekipman, dekor ve ofisin çaycısı Tekir Abi.`,
  3: `${SEATS[3]} çalışan masası (paylaşırsa ${TEAM_CAP[3]} çalışan), büyük müşteriler, her ay bir teklif daha, stajyer, satış köşesi ve Basit Bordro Programı.`,
  4: `${SEATS[4]} çalışan masası (paylaşırsa ${TEAM_CAP[4]} çalışan), holding, hastane ve zincir müşterileri ve doğrudan rakip teklifleri; Köksal Bey ayrı masasında bordro karmaşıklığını azaltır (aylık ${tl(GOKSEL_SALARY)}).`,
  5: 'Bordro departmanlarına yönetici ata. Üst katta yazılımcı işe alıp kendi bordro programını geliştir. Ekranın iki yanındaki oklarla ofisler arasında geçiş yaparsın.',
}

/** What the next office needs, with a move button. Hidden in the biggest office. */
export default function UpgradeCard({ state, dispatch, open }: { state: GameState; dispatch: (action: GameAction) => void; open: boolean }) {
  const pf = state.portfolio
  if (!pf) return null
  const status = upgradeStatus(pf, state.cash)
  const { target, spec } = status
  if (!target || !spec) return null
  const rentIncrease = indexed(RENT[target], state.month) - indexed(RENT[pf.level], state.month)
  return (
    <div className="upgrade-card">
      <strong>{target}. seviye: {OFFICE_NAMES[target]}</strong>
      <ul className="checklist">
        <li className={status.clientsOk ? 'is-ok' : ''}>{pf.clients.length}/{spec.clients} müşteri</li>
        <li className={status.cashOk ? 'is-ok' : ''}>{tl(Math.max(0, state.cash - status.advance))} / {tl(spec.cash)} kasa{status.advance > 0 ? ' (peşin alınan ücretler hariç)' : ''}</li>
        {spec.reputation > 0 && <li className={status.reputationOk ? 'is-ok' : ''}>{pf.reputation}/{spec.reputation} itibar</li>}
        <li className={status.onTimeOk ? 'is-ok' : ''}>Geçen ay gecikmesiz</li>
      </ul>
      <button type="button" className="chip chip-solid" disabled={!status.ready || !open} onClick={() => dispatch({ type: 'UPGRADE_OFFICE' })}>Taşın</button>
      {!open && <small>Taşınma yalnızca ayın 1. haftasında yapılır.</small>}
      <DecisionImpacts effects={[
        effect('cash', 'loss', `−${tl(spec.cost)} taşınma gideri`),
        effect('cash', 'loss', `−${tl(rentIncrease)}/ay ek kira`),
        effect('people', 'gain', PERKS_TEXT[target]),
      ]} />
    </div>
  )
}
