import { useState } from 'react'
import { HOT_DESK, OFFICES, headcountLimit } from '../../economy'
import { canDecide, type GameState } from '../../game'
import { countText } from '../../format'
import Sheet from '../../Sheet'
import { SheetNote } from '../../app/SheetNote'
import UpgradeCard from '../../UpgradeCard'
import type { Wallet } from '../../account/wallet'
import { hirePrice } from '../../prices'
import { hirePreview } from '../../hirePreview'
import { hireSlots, payrollHeadcount, type Portfolio } from '../../portfolio'
import { candidateView } from '../../portfolio/candidateView'
import type { CreateRarity } from '../../portfolio/createView'
import { recruitView } from '../../portfolio/recruitView'
import type { ComputerId } from '../../shop'
import { ComputerChoice, bestAffordableComputer } from '../GearPanel'
import { useHireHints } from '../PersonBadges'
import CandidateCard from './CandidateCard'
import CreateEmployee from './CreateEmployee'
import RecruitSources, { OddsTable } from './RecruitSources'
import { usePeopleBuy, type PeopleDispatch } from './usePeopleBuy'

type Sort = 'capacity' | 'salary' | 'value'
type Props = { state: GameState; pf: Portfolio; wallet: Wallet; dispatch: PeopleDispatch; onKase: () => void; onClose: () => void }

/** The hiring sheet: this month's candidates as compact cards, then every other way to find people, with its odds. */
export default function HiringSheet({ state, pf, wallet, dispatch, onKase, onClose }: Props) {
  const [sort, setSort] = useState<Sort>('value')
  const [pick, setPick] = useState<ComputerId | null>(null)
  const [creating, setCreating] = useState<CreateRarity | null>(null)
  const { note, buy, run } = usePeopleBuy(state, wallet, dispatch)
  const hints = useHireHints(pf, state.month)
  const canEdit = canDecide(state)
  const computer = pick ?? bestAffordableComputer(state, pf)
  const full = hireSlots(pf) === 0
  const view = recruitView(pf, state.month, hireSlots(pf))
  const cards = pf.candidates.map((candidate) => ({ candidate, card: candidateView(pf, candidate, state.month), preview: hirePreview(pf, candidate, computer) }))
    .sort((a, b) => (sort === 'capacity' ? b.preview.capacity - a.preview.capacity : sort === 'salary'
      ? a.card.wage.salary - b.card.wage.salary : b.preview.capacity / b.card.wage.salary - a.preview.capacity / a.card.wage.salary))

  if (pf.level < 2) return <Sheet title="İşe al" onClose={onClose}><UpgradeCard state={state} dispatch={dispatch} open={canEdit} /></Sheet>
  return (
    <Sheet title={creating ? 'Çalışan oluştur' : 'İşe al'} onClose={onClose} full>
      <SheetNote note={note} />
      {creating ? (
        <CreateEmployee pf={pf} rarity={creating} balance={wallet.balance} onKase={onKase} onBack={() => setCreating(null)}
          onCreate={(request) => buy({ type: 'CREATE_EMPLOYEE', request })} />
      ) : (
        <div className="pp-hiring">
          <div className="pp-wallet-line"><span>Aday sayısı {countText(cards.length)}</span><button type="button" className="chip pp-balance" onClick={onKase}>Kaşe: {wallet.balance}</button></div>
          <div className="chips" role="group" aria-label="Sırala">
            {([['value', 'Verim'], ['capacity', 'Kapasite'], ['salary', 'Maaş']] as const).map(([id, label]) => (
              <button key={id} type="button" className="chip" aria-pressed={sort === id} onClick={() => setSort(id)}>{label}</button>
            ))}
          </div>
          <ComputerChoice value={computer} state={state} pf={pf} onChange={setPick} />
          {pf.week > 1 && <p className="screen-note">Ay içinde işe alınan, başladığı haftadan itibaren çalışır ve o haftalar için maaş alır.</p>}
          {!full && pf.level >= HOT_DESK.fromLevel && payrollHeadcount(pf) >= OFFICES[pf.level].people && <p className="screen-note">Paylaşımlı çalışma · herkeste kapasite −%{Math.abs(HOT_DESK.capacityPercent)}.</p>}
          {full && <p className="screen-note">Ekip dolu: bu ofiste en fazla {countText(headcountLimit(pf.level))} kişi. Birini işten çıkarıp yenisini alabilirsin.</p>}
          <div className="card-list">
            {cards.length === 0 && <p className="screen-note">Şu an aday yok. Aşağıdan ilanı yeniden yayınlayabilirsin.</p>}
            {cards.map(({ candidate, card, preview }) => (
              <CandidateCard key={candidate.id} view={card} candidate={candidate} preview={preview} hint={hints[candidate.id]} month={state.month} full={full} canEdit={canEdit}
                price={hirePrice(pf, state.month, computer)} balance={wallet.balance} onKase={onKase}
                onHire={() => { if (run({ type: 'HIRE_EMPLOYEE', candidateId: candidate.id, computer })) onClose() }}
                onCheck={() => buy({ type: 'REFERENCE_CHECK', candidateId: candidate.id })} />
            ))}
          </div>
          <RecruitSources view={view} balance={wallet.balance} canEdit={canEdit} onBuy={buy} onReadvertise={() => run({ type: 'READVERTISE' })} onCreate={setCreating} onKase={onKase} />
          <OddsTable view={view} />
        </div>
      )}
    </Sheet>
  )
}
