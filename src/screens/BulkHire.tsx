import { useState } from 'react'
import { decisionLock } from '../game/timeView'
import { LEVEL_CAPACITY, employerCost } from '../economy'
import { canDecide, type GameAction, type GameState } from '../game'
import { countText, sbText, tl } from '../format'
import Sheet from '../Sheet'
import { bulkCandidates, hireSlots, portfolioMonth, type Portfolio } from '../portfolio'
import { titleOf } from '../crew'
import { hirePrice, titlePay } from '../prices'
import { ComputerChoice } from './GearPanel'
import type { ComputerId } from '../shop'

export default function BulkHire({ state, pf, dispatch, close }: { state: GameState; pf: Portfolio; dispatch: (action: GameAction) => void; close: () => void }) {
  const slots = hireSlots(pf)
  const [level, setLevel] = useState(1)
  const [requestedCount, setCount] = useState(() => Math.min(1, slots))
  const [computer, setComputer] = useState<ComputerId>('none')
  const maxFor = (choice: ComputerId) => {
    const price = hirePrice(pf, state.month, choice)
    if (state.cash < price) return 0
    return price === 0 ? slots : Math.min(slots, Math.max(0, Math.floor(state.cash / price)))
  }
  const max = maxFor(computer)
  const count = Math.min(requestedCount, max)
  const hires = bulkCandidates(pf, portfolioMonth(pf), level, count)
  const gross = hires.reduce((sum, candidate) => sum + candidate.salary, 0)
  const monthly = hires.reduce((sum, candidate) => sum + employerCost(candidate.salary), 0)
  const cost = hirePrice(pf, state.month, computer, count)
  const reason = slots === 0 ? 'Ofiste boş yer yok.'
    : !canDecide(state) ? (decisionLock(state) ?? '')
      : state.cash < 0 ? 'Kasa eksi bakiyede.'
        : count === 0 ? 'Bilgisayarlar için kasa yetmiyor.' : ''

  return (
    <Sheet title="Toplu işe alım" onClose={close}>
      <div className="bulk-hire">
        {slots > 0 && <>
          <section className="gear-choice">
            <strong>Unvan</strong>
            <small>Kişi başı taban değerler · brüt maaş ve SGK dahil</small>
            <div className="gear-choice-options bulk-title-options" role="group" aria-label="Unvan">
              {LEVEL_CAPACITY.map((capacity, index) => {
                const rank = index + 1
                return (
                  <button key={rank} type="button" className="gear-choice-option" aria-pressed={level === rank} onClick={() => setLevel(rank)}>
                    <b>{titleOf(rank)}</b>
                    <small>{tl(employerCost(titlePay(pf, state.month, rank)))}/ay · {sbText(capacity)}</small>
                  </button>
                )
              })}
            </div>
          </section>
          <div className="bulk-count">
            <div><strong>Kişi sayısı</strong><small>{countText(slots)} boş yer</small></div>
            <div className="bulk-stepper" role="group" aria-label="Kişi sayısı">
              <button type="button" className="chip" aria-label="Kişi sayısını azalt" disabled={count <= 1} onClick={() => setCount(count - 1)}>−</button>
              <output>{countText(count)}</output>
              <button type="button" className="chip" aria-label="Kişi sayısını artır" disabled={count >= max} onClick={() => setCount(count + 1)}>+</button>
            </div>
          </div>
          <ComputerChoice value={computer} state={state} pf={pf} onChange={(choice) => {
            setComputer(choice)
            setCount(Math.min(Math.max(1, count), maxFor(choice)))
          }} />
          <dl className="gear-rows bulk-costs">
            <div><dt>Bilgisayar · tek seferlik</dt><dd>{tl(cost)}</dd></div>
            <div><dt>Aylık brüt maaş</dt><dd>{tl(gross)}</dd></div>
            <div><dt>Aylık SGK işveren payı</dt><dd>{tl(monthly - gross)}</dd></div>
            <div><dt>Toplam aylık</dt><dd>{tl(monthly)}</dd></div>
          </dl>
        </>}
        {reason && <p className="screen-note">{reason}</p>}
        <button type="button" className="primary-button" disabled={!!reason} onClick={() => {
          dispatch({ type: 'HIRE_BULK', level, count, computer })
          close()
        }}>İşe al</button>
      </div>
    </Sheet>
  )
}

