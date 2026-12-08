import { decisionLock } from './game/timeView'
import { headcountLimit } from './economy'
import DecisionImpacts from './ImpactLabels'
import { effect } from './decisionImpact'
import type { GameAction, GameState } from './game'
import { countText, sbText, tl, tlShort } from './format'
import { OFFICE_NAMES, upgradeStatus, workloadOf } from './portfolio'
import { koksalPay, movePrice, officeRent } from './prices'

const PERKS_TEXT = (koksal: number): Record<2 | 3 | 4 | 5, string> => ({
  2: 'Ekip, ekipman, dekor, Basit Bordro Programı ve Tekir Abi açılır.',
  3: 'Büyük müşteriler, toplu işe alım, stajyer ve satış köşesi açılır.',
  4: `Holding, hastane ve zincir müşterileri gelir. Köksal Bey bordro karmaşıklığını azaltır (aylık brüt ${tl(koksal)}).`,
  5: 'Bordro departmanlarına yönetici ata. Üst katta yazılımcı işe alıp kendi bordro programını geliştir. Ekranın iki yanındaki oklarla ofisler arasında geçiş yaparsın.',
})

/** What the next office needs, with a move button. Hidden in the biggest office. */
export default function UpgradeCard({ state, dispatch, open }: { state: GameState; dispatch: (action: GameAction) => void; open: boolean }) {
  const pf = state.portfolio
  if (!pf) return null
  const status = upgradeStatus(pf, state.cash)
  const { target, spec } = status
  if (!target || !spec) return null
  const { terms } = spec
  const moveCost = movePrice(pf, state.month, target)
  const rentIncrease = officeRent(pf, state.month, target) - officeRent(pf, state.month, pf.level)
  return (
    <div className="upgrade-card">
      <strong>{target}. seviye: {OFFICE_NAMES[target]}</strong>
      <small>{countText(spec.area)} m² · {countText(spec.people)} kişi{headcountLimit(target) > spec.people ? ` · paylaşımlı ${countText(headcountLimit(target))} kişi` : ''}</small>
      <small>Kira {tlShort(officeRent(pf, state.month, target))}/ay · Taşınma {tlShort(moveCost)}</small>
      <ul className="checklist">
        {terms.clients !== undefined && <li className={status.clientsOk ? 'is-ok' : ''}>{pf.clients.length}/{terms.clients} müşteri</li>}
        {terms.sb !== undefined && <li className={status.workloadOk ? 'is-ok' : ''}>{countText(workloadOf(pf.clients))}/{sbText(terms.sb)}</li>}
        <li className={status.cashOk ? 'is-ok' : ''}>{tlShort(Math.max(0, state.cash - status.advance))} / {tlShort(terms.cash)} kasa{status.advance > 0 ? ' (peşin alınan ücretler hariç)' : ''}</li>
        {terms.reputation > 0 && <li className={status.reputationOk ? 'is-ok' : ''}>{pf.reputation}/{terms.reputation} itibar</li>}
        {target === 2 && <li className={status.onTimeOk ? 'is-ok' : ''}>Geçen ay gecikmesiz</li>}
      </ul>
      <button type="button" className="chip chip-solid" disabled={!status.ready || !open} onClick={() => dispatch({ type: 'UPGRADE_OFFICE' })}>Taşın</button>
      {!open && <small>{decisionLock(state)}</small>}
      <DecisionImpacts effects={[
        effect('cash', 'loss', `−${tl(moveCost)} taşınma gideri`),
        effect('cash', 'loss', `−${tl(rentIncrease)}/ay ek kira`),
        effect('people', 'gain', PERKS_TEXT(koksalPay(pf, state.month))[target]),
      ]} />
    </div>
  )
}
