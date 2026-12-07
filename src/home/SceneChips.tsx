import { ClientsPlusIcon, MedalIcon } from '../icons'
import type { Portfolio } from '../portfolio'
import { worstKind, type Note } from './homeNotes'

type Props = {
  pf: Portfolio
  /** New offers this month (shown only in week 1). */
  news: number
  goals: { holding: number; total: number } | null
  notes: Note[]
  onReputation: () => void
  onOffers: () => void
  onNotes: () => void
  onGoals: () => void
}

/** Light chips over the scene: reputation and new offers on the left, notices and goals on the right. */
export default function SceneChips({ pf, news, goals, notes, onReputation, onOffers, onNotes, onGoals }: Props) {
  const worst = worstKind(notes)
  return (
    <div className="scene-chips">
      <div>
        <button type="button" className="scene-chip" onClick={onReputation} aria-label={`İtibar ${pf.reputation}`}><MedalIcon /> <small className="chip-label">İtibar</small> {pf.reputation}</button>
        {news > 0 && <button type="button" className="scene-chip is-new" onClick={onOffers} aria-label={`${news} yeni müşteri teklifi`}><ClientsPlusIcon /> <small className="chip-label">Teklif</small> {news}</button>}
      </div>
      <div>
        {notes.length > 0 && <button type="button" className={`scene-chip note-chip note-${worst}`} onClick={onNotes} aria-label={`${notes.length} bildirim`}><i aria-hidden="true">{notes.find((n) => n.kind === worst)!.icon}</i> {notes.length}</button>}
        {goals && <button type="button" className="scene-chip" onClick={onGoals} aria-label={`Aylık hedefler, ${goals.holding} / ${goals.total} tutuyor`}><span aria-hidden="true">🎯</span> {goals.holding}/{goals.total}</button>}
      </div>
    </div>
  )
}
