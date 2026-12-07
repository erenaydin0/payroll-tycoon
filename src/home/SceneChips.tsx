import { BellIcon, ClientsPlusIcon, MedalIcon } from '../icons'
import type { Portfolio } from '../portfolio'
import { defaultAfterText, waitingDecisions, type Waiting } from '../game/timeView'
import type { GameState } from '../game'
import { useNow } from '../app/useNow'
import { worstKind, type Note } from './homeNotes'
import './timeUi.css'

type Props = {
  pf: Portfolio
  /** New offers this month (shown only in week 1). */
  news: number
  goals: { holding: number; total: number } | null
  notes: Note[]
  /** Unread items in the Gelişmeler feed. */
  unread: number
  onReputation: () => void
  onOffers: () => void
  onNotes: () => void
  onGoals: () => void
  onFeed: () => void
}

/** Light chips over the scene: reputation and new offers on the left, the feed, notices and goals on the right. */
export default function SceneChips({ pf, news, goals, notes, unread, onReputation, onOffers, onNotes, onGoals, onFeed }: Props) {
  const worst = worstKind(notes)
  return (
    <div className="scene-chips">
      <div>
        <button type="button" className="scene-chip" onClick={onReputation} aria-label={`İtibar ${pf.reputation}`}><MedalIcon /> <small className="chip-label">İtibar</small> {pf.reputation}</button>
        {news > 0 && <button type="button" className="scene-chip is-new" onClick={onOffers} aria-label={`${news} yeni müşteri teklifi`}><ClientsPlusIcon /> <small className="chip-label">Teklif</small> {news}</button>}
      </div>
      <div>
        <button type="button" className="scene-chip feed-chip" onClick={onFeed} aria-label={unread > 0 ? `Gelişmeler, ${unread} okunmamış` : 'Gelişmeler'}>
          <BellIcon />{unread > 0 && <b className="feed-badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</b>}
        </button>
        {notes.length > 0 && <button type="button" className={`scene-chip note-chip note-${worst}`} onClick={onNotes} aria-label={`${notes.length} bildirim`}><i aria-hidden="true">{notes.find((n) => n.kind === worst)!.icon}</i> {notes.length}</button>}
        {goals && <button type="button" className="scene-chip" onClick={onGoals} aria-label={`Aylık hedefler, ${goals.holding} / ${goals.total} tutuyor`}><span aria-hidden="true">🎯</span> {goals.holding}/{goals.total}</button>}
      </div>
    </div>
  )
}

const WAITING_TEXT: Record<Waiting['kind'], (count: number) => string> = {
  event: () => 'Olay kartı bekliyor',
  renewal: (count) => `${count} sözleşme yenileme bekliyor`,
}

/**
 * What waits for an answer, with the time left before the default applies. A badge on the scene; time never opens
 * the card, the player does by tapping.
 */
export function WaitingChips({ state, now, speed, active, onOpen, tips, onTips }: { state: GameState; now: () => number; speed: number; active: boolean; onOpen: (kind: Waiting['kind']) => void; tips: number; onTips: () => void }) {
  const at = useNow(now, active)
  const waiting = waitingDecisions(state, at, speed)
  if (waiting.length === 0 && tips === 0) return null
  return (
    <div className="scene-attention" role="group" aria-label="Bekleyen kararlar">
      {waiting.map((item) => (
        <button key={item.kind} type="button" className="attention-chip" onClick={() => onOpen(item.kind)}>
          <i aria-hidden="true">!</i>
          <span><strong>{WAITING_TEXT[item.kind](item.count)}</strong><small>{defaultAfterText(item.leftMs)}</small></span>
          <b aria-hidden="true">Aç ›</b>
        </button>
      ))}
      {tips > 0 && (
        <button type="button" className="attention-chip is-tip" onClick={onTips}>
          <i aria-hidden="true">?</i>
          <span><strong>{tips === 1 ? 'Yeni bir ipucu var' : `${tips} yeni ipucu var`}</strong></span>
          <b aria-hidden="true">Oku ›</b>
        </button>
      )}
    </div>
  )
}
