import { useState } from 'react'
import type { GameAction, GameState } from '../game'
import { tl } from '../format'
import { priceIndex } from '../inflation'
import { BRANCH_LOSS_HEALTH, PROBLEM_HEALTH_LOSS } from '../branch'
import Avatar from '../Avatar'
import HelpButton from '../HelpButton'
import { employeeLook } from '../look'
import { monthName } from '../calendar'
import {
  BRANCH_MIN_REPUTATION,
  CITIES,
  CITY_IDS,
  MANAGER_MAX_LEVEL,
  PROBLEMS,
  branchResult,
  managerCandidatesFor,
  managerTitle,
  type CityId,
} from '../branch'
import { branchPrice, branchProblemPrice, cityTerms, managerPay } from '../prices'

/** The branch office on the team screen: open it, choose the manager, watch the monthly result. */
export default function BranchPanel({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const pf = state.portfolio!
  const firstWeek = pf.week === 1 && state.phase === 'week'
  const candidates = managerCandidatesFor(pf.seed, state.month)
  const [city, setCity] = useState<CityId>('izmir')
  const [pick, setPick] = useState<string>('')
  const branch = pf.branch
  const openCost = branchPrice(pf, state.month)
  const chosen = candidates.find((c) => c.id === pick) ?? candidates[0]

  const managerCard = (c: { id: string; name: string; level: number }, action: GameAction, label: string, disabled: boolean) => (
    <div key={c.id} className="client-card">
      <div className="member">
        <Avatar look={employeeLook(c.name)} scale={2} label={c.name} />
        <div className="client-top"><div><strong>{c.name}</strong><small>{managerTitle(c.level)} {'★'.repeat(c.level)}{'☆'.repeat(MANAGER_MAX_LEVEL - c.level)}</small></div><span className="tag">{tl(managerPay(pf, state.month, c))}/ay</span></div>
      </div>
      <small className="muted">{c.level >= 5 ? 'Şubeyi hızla büyütür ve kalitesini yüksek tutar.' : c.level >= 3 ? 'Şubeyi hızlı büyütür.' : 'Yavaş büyütür, ucuzdur.'}</small>
      <div className="client-actions"><small />{<button type="button" className="chip chip-solid" disabled={disabled} onClick={() => dispatch(action)}>{label}</button>}</div>
    </div>
  )

  if (!branch) {
    const ready = pf.reputation >= BRANCH_MIN_REPUTATION
    return (
      <section className="branch-panel" aria-label="Şube ofisi">
        <h3 className="section-label">ŞUBE OFİSİ <HelpButton title="Şube ofisi"><p>İkinci bir bordro ofisi: başka bir şehirde, kendi müşterileriyle. Şubeyi sen yönetmezsin; şehri ve müdürü seçersin. Müdür iyiyse şube hızlı büyür ve kaliteli kalır. Her ay şubenin geliri ve gideri raporuna net sonuç olarak yazılır.</p><p>Şubede ara sıra sorun çıkar: çözmezsen kalitesi düşer, müşteri kaybeder.</p></HelpButton></h3>
        <div className="client-card">
          <div className="client-top"><div><strong>Yeni şube aç</strong><small>{ready ? 'Şehir ve müdür seç.' : `${BRANCH_MIN_REPUTATION} itibar gerekir (şu an ${pf.reputation}).`}</small></div><span className="tag">{tl(openCost)}</span></div>
        </div>
        {CITY_IDS.map((id) => {
          const c = CITIES[id]
          const terms = cityTerms(pf, state.month, id)
          return (
            <button type="button" key={id} className={`client-card city-card${city === id ? ' is-picked' : ''}`} onClick={() => setCity(id)} aria-pressed={city === id}>
              <div className="client-top"><div><strong>{c.label}</strong><small>{c.blurb}</small></div><span className="tag">{c.cap} müşteri</span></div>
              <small className="muted">Müşteri başına {tl(terms.fee)}/ay · kira {tl(terms.rent)}/ay</small>
            </button>
          )
        })}
        <h3 className="section-label">MÜDÜR ADAYLARI</h3>
        {candidates.map((c) => (
          <button type="button" key={c.id} className={`client-card city-card${chosen?.id === c.id ? ' is-picked' : ''}`} onClick={() => setPick(c.id)} aria-pressed={chosen?.id === c.id}>
            <div className="client-top"><div><strong>{c.name}</strong><small>{managerTitle(c.level)} {'★'.repeat(c.level)}{'☆'.repeat(MANAGER_MAX_LEVEL - c.level)}</small></div><span className="tag">{tl(managerPay(pf, state.month, c))}/ay</span></div>
          </button>
        ))}
        <button type="button" className="primary-button" disabled={!firstWeek || !ready || state.cash < openCost || !chosen} onClick={() => dispatch({ type: 'OPEN_BRANCH', cityId: city, candidateId: chosen!.id })}>{CITIES[city].label} şubesini aç · {tl(openCost)}</button>
      </section>
    )
  }

  const c = CITIES[branch.city]
  const result = branchResult(branch, state.month, priceIndex(pf.seed, state.month))
  const problem = branch.problem ? PROBLEMS[branch.problem] : null
  const fixCost = branch.problem ? branchProblemPrice(pf, state.month, branch.problem) : 0
  return (
    <section className="branch-panel" aria-label="Şube ofisi">
      <h3 className="section-label">ŞUBE OFİSİ · {c.label.toUpperCase()}</h3>
      <div className="client-card">
        <div className="client-top"><div><strong>{c.label} şubesi</strong><small>{branch.clients}/{c.cap} müşteri · {Math.max(1, state.month - branch.opened)}. ay</small></div><span className={`tag${result.net >= 0 ? ' tag-ok' : ''}`}>{result.net >= 0 ? '+' : '−'} {tl(Math.abs(result.net))}</span></div>
        <div className="bar" role="meter" aria-label="Şube kalitesi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={branch.health}><span style={{ width: `${branch.health}%` }} /></div>
        <small>Kalite %{branch.health}. Bu ay: gelir {tl(result.income)} · gider {tl(result.cost)} (kira, personel, müdür).{c.seasonal ? ` ${monthName(state.month)} ayında turizm sezonu etkisi var.` : ''}</small>
        <small className="muted">Kalite düşerse gelir azalır; kalite {BRANCH_LOSS_HEALTH} puanın altındaysa şube her ay bir müşteri kaybeder.</small>
      </div>
      {problem && (
        <div className="client-card branch-problem">
          <div className="client-top"><div><strong>{problem.label}</strong><small>{problem.blurb}</small></div><span className="tag">{tl(fixCost)}</span></div>
          <div className="client-actions"><small>{firstWeek ? `Çözülmezse her ay kalite ${PROBLEM_HEALTH_LOSS} puan düşer.` : `Müdahale yalnızca ay başında yapılır; çözülmezse her ay kalite ${PROBLEM_HEALTH_LOSS} puan düşer.`}</small><button type="button" className="chip chip-solid" disabled={!firstWeek || !!pf.event || state.cash < fixCost} onClick={() => dispatch({ type: 'FIX_BRANCH' })}>Müdahale et</button></div>
        </div>
      )}
      <div className="client-card">
        <div className="member">
          <Avatar look={employeeLook(branch.manager.name)} scale={2} label={branch.manager.name} />
          <div className="client-top"><div><strong>{branch.manager.name}</strong><small>{managerTitle(branch.manager.level)} · {branch.manager.tenure} aydır müdür</small></div><span className="tag">{tl(managerPay(pf, state.month, branch.manager))}/ay</span></div>
        </div>
      </div>
      {firstWeek && (
        <>
          <h3 className="section-label">MÜDÜRÜ DEĞİŞTİR</h3>
          <small className="muted">Değişirsen eski müdüre çalıştığı her yıl için bir aylık maaş kıdem tazminatı ödenir (ilk yıl dolmadan tazminat yok).</small>
          {candidates.filter((m) => m.id !== branch.manager.id).map((m) => managerCard(m, { type: 'SET_MANAGER', candidateId: m.id }, 'Müdür yap', false))}
        </>
      )}
    </section>
  )
}
