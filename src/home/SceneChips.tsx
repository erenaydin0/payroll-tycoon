import { BellIcon, ClientsPlusIcon, MedalIcon } from '../icons'
import type { Portfolio } from '../portfolio'
import { defaultAfterText, waitingDecisions, type Waiting } from '../game/timeView'
import type { GameState } from '../game'
import { useNow } from '../app/useNow'
import { worstKind, type Note } from './homeNotes'
import type { CeremonyView } from '../account/ceremonyView'
import './timeUi.css'
import './sceneChips.css'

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
export function WaitingChips({ state, now, speed, active, onOpen, tips, onTips, onMore, upcoming, onUpcoming, onAsk, ceremony, onCeremony }: { ceremony?: CeremonyView | null; onCeremony?: () => void; state: GameState; now: () => number; speed: number; active: boolean; onOpen: (kind: Waiting['kind']) => void; tips: number; onTips: () => void; onMore: () => void; upcoming?: { title: string; percent: number } | null; onUpcoming?: () => void; onAsk?: (() => void) | null }) {
  const at = useNow(now, active)
  const waiting = waitingDecisions(state, at, speed)
  const chips = [
    ...waiting.map((item) => ({ key: item.kind, tip: false, title: WAITING_TEXT[item.kind](item.count), small: defaultAfterText(item.leftMs), cta: 'Aç ›', run: () => onOpen(item.kind) })),
    // The yearly ceremony: a result to look at, never a window that opens by itself.
    ...(ceremony && onCeremony ? [{ key: 'ceremony', tip: true, icon: '★', title: 'Yılın Bordrocusu sonuçlandı', small: `${ceremony.year}. yıl · ${ceremony.rank}. sıra`, cta: 'Gör ›', run: onCeremony }] : []),
    ...(tips > 0 ? [{ key: 'tips', tip: true, title: tips === 1 ? 'Yeni bir ipucu var' : `${tips} yeni ipucu var`, small: '', cta: 'Oku ›', run: onTips }] : []),
    // The next calendar month's burden is the quietest note: it only shows when nothing else asks for the picture.
    ...(upcoming ? [{ key: 'upcoming', tip: true, title: `Gelecek ay · ${upcoming.title}`, small: `−%${upcoming.percent} kapasite`, cta: 'Bilgi ›', run: onUpcoming ?? onMore }] : []),
    // The permission question is the quietest of all: one chip, only where the system can still be asked.
    ...(onAsk ? [{ key: 'notify', tip: true, title: 'Ofis kapanmadan haber vereyim mi?', small: '', cta: 'Bak ›', run: onAsk }] : []),
  ]
  if (chips.length === 0) return null
  // At most two chips are on the picture; the rest fold into one "+N" chip that opens the feed.
  const shown = chips.length > 2 ? chips.slice(0, 1) : chips
  const more = chips.length - shown.length
  return (
    <div className="scene-attention" role="group" aria-label="Bekleyen kararlar">
      {shown.map((chip) => (
        <button key={chip.key} type="button" className={`attention-chip${chip.tip ? ' is-tip' : ''}`} onClick={chip.run}>
          <i aria-hidden="true">{'icon' in chip ? chip.icon : chip.tip ? '?' : '!'}</i>
          <span><strong>{chip.title}</strong>{chip.small && <small>{chip.small}</small>}</span>
          <b aria-hidden="true">{chip.cta}</b>
        </button>
      ))}
      {more > 0 && <button type="button" className="attention-chip is-more" onClick={onMore} aria-label={`${more} bekleyen daha, Gelişmeler`}><i aria-hidden="true">+{more}</i><span><strong>{more} bekleyen daha</strong></span><b aria-hidden="true">Aç ›</b></button>}
    </div>
  )
}
