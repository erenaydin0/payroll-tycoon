import { useEffect, useState, type ReactNode } from 'react'
import TutorialPanel from '../TutorialPanel'
import { unseenTipCount } from '../tipsSeen'
import { coachTipIds, isQuietTip } from '../coach'
import { goalsHolding, loadSummary } from './monthLoad'
import { boardOpen } from '../portfolio'
import type { TabId } from '../BottomNav'
import type { GameState } from '../game'
import type { AccountDispatch } from '../account/accountReducer'
import type { Wallet } from '../account/wallet'
import type { CeremonyView } from '../account/ceremonyView'
import type { Look } from '../look'
import type { HomeSheet } from './HomeSheets'
import { CoachModal, HomeSheets, Lazy } from '../app/lazy'
import HomeStage from './HomeStage'
import MonthStats, { monthLoadBand } from './MonthStats'
import MonthStrip from './MonthStrip'
import DockActions from './SpeedUps'
import OfficeClosed from './OfficeClosed'
import { WaitingChips } from './SceneChips'
import type { FeedState } from '../app/feed'
import { unreadCount } from '../app/feed'
import { officeClosed } from '../game/clock'
import { calendarNote } from '../calendar'
import type { Waiting } from '../game/timeView'
import { signableOffers } from '../screens/signable'
import SceneChips from './SceneChips'
import { homeNotes } from './homeNotes'
import { useMonthClose } from './useMonthClose'
import { useSceneReactions } from './useSceneReactions'

type Props = {
  active: boolean
  state: GameState
  dispatch: AccountDispatch
  wallet: Wallet
  look: Look
  primary: { label: string; disabled?: boolean; run: () => void } | null // before the contract only: the month runs on the clock
  now: () => number // the game's time source (device clock, or sped up in a debug session)
  go: (tab: TabId) => void
  onOffers: () => void // open the new-client page directly
  progress: number
  blocked: boolean // another modal (event card, picker, move-in) is showing
  notice?: ReactNode // the current toast, shown at the foot of the office picture
  navigation: ReactNode
  speed: number // the debug clock's speed-up (1 in the real game): durations shown are real time
  feed: FeedState
  onFeedRead: () => void
  onWaiting: (kind: Waiting['kind']) => void // the player taps a waiting decision
  onAsk?: (() => void) | null // the notification question (a quiet chip); null when it must not be asked
  ceremony: CeremonyView | null // the Yılın Bordrocusu result the player has not seen (a quiet chip, never a modal)
  onCeremony: () => void
  request: { sheet: HomeSheet; n: number } // another screen asks the office to open a sheet (the month report, the feed)
}

/** The office view and its shared footer. Office details live in sheets. */
export default function HomeScreen({ active, state, dispatch, look, primary, now, go, onOffers, progress, blocked, notice, navigation, speed, feed, onFeedRead, onWaiting, request, onAsk, wallet, ceremony, onCeremony }: Props) {
  const pf = state.portfolio
  const [sheet, setSheet] = useState<HomeSheet>(null)
  const [activePersonId, setActivePersonId] = useState<string | null>(null)
  const [quietTips, setQuietTips] = useState(false)
  const { closing, animateReport } = useMonthClose(active, state, setSheet)
  const { moods, pings } = useSceneReactions(pf)

  const summary = pf ? loadSummary(state) : null
  const monthTone = summary ? monthLoadBand(summary.workload, summary.capacity) : 'ok'
  const showMonthAction = !!pf && state.phase === 'week'
  const goals = pf && state.phase === 'week' ? goalsHolding(state) : null
  // A calendar month (minimum wage, mid-year raise, year end) tells itself in the feed; time never opens a card.
  useEffect(() => { if (request.n > 0 && request.sheet) setSheet(request.sheet) }, [request])
  const news = pf && state.phase === 'week' ? signableOffers(pf).length : 0
  const modalOpen = blocked || sheet !== null
  // The month is closed but its report is not on screen yet (close animation, or the first frame after a reload): moving on is not allowed.
  const reportPending = state.phase === 'monthReport' && sheet !== 'report'
  const upcomingNote = pf ? calendarNote(state.month + 1) : null
  const closed = !!state.clock && officeClosed(state.clock)
  const notes = homeNotes(state, go)
  const tips = coachTipIds(state)
  const waitingTips = tips.filter(isQuietTip)
  const shownTips = quietTips ? tips : tips.filter((id) => !isQuietTip(id))
  return <>
    <main className="home" hidden={!active}>
      {pf && summary && <MonthStrip state={state} closing={closing} onOpen={() => setSheet('details')} now={now} speed={speed} active={active} />}
      <HomeStage
        state={state}
        look={look}
        progress={progress}
        moods={moods}
        pings={pings}
        closing={closing}
        onPerson={(id) => { setActivePersonId(id); setSheet('person') }}
        onPetCat={() => dispatch({ type: 'PET_CAT' })}
        go={go}
        notice={notice}
        overlay={closed ? <OfficeClosed state={state} dispatch={dispatch} now={now} /> : null}
        chips={pf && !closed && <>
          <SceneChips pf={pf} news={news} goals={goals} notes={notes} unread={unreadCount(feed)} onReputation={() => setSheet('reputation')} onOffers={onOffers} onNotes={() => setSheet('notes')} onGoals={() => setSheet('goals')} onFeed={() => setSheet('feed')} />
          <WaitingChips state={state} now={now} speed={speed} active={active} onOpen={onWaiting} tips={unseenTipCount(waitingTips)} onTips={() => setQuietTips(true)} onMore={() => setSheet('feed')} upcoming={upcomingNote ? { title: upcomingNote.title, percent: Math.abs(upcomingNote.capacityPercent) } : null} onUpcoming={() => setSheet('details')} onAsk={onAsk} ceremony={ceremony} onCeremony={onCeremony} />
        </>}
      />

      {active && <>
        <Lazy open={sheet !== null} onClose={() => setSheet(null)}><HomeSheets sheet={sheet} setSheet={setSheet} state={state} dispatch={dispatch} wallet={wallet} now={now} speed={speed} look={look} notes={notes} personId={activePersonId} animateReport={animateReport} go={go} feed={feed} onFeedRead={onFeedRead} /></Lazy>
        {unseenTipCount(shownTips) > 0 && <Lazy quiet><CoachModal ids={shownTips} state={state} blocked={modalOpen || !pf} onGo={go} onDone={() => setQuietTips(false)} /></Lazy>}
      </>}
    </main>
    <footer className={active ? 'home-dock' : undefined}>
      {active && <div className={`home-bottom${showMonthAction ? ` month-controls month-cta-${monthTone}` : ''}`}>
        {pf && summary && showMonthAction && <MonthStats state={state} summary={summary} tone={monthTone} onBoard={pf.employees.length > 0 && boardOpen(pf) ? () => setSheet('board') : undefined} />}
        {!pf && <div className="home-card"><TutorialPanel /></div>}
        {pf && showMonthAction && <div className="month-actions">
          <DockActions state={state} wallet={wallet} now={now} speed={speed} active={active} onTempo={() => setSheet('overtime')} onSpeedUps={() => setSheet('speedups')} onReport={pf.history.length > 0 ? () => setSheet('report') : undefined} />
        </div>}
        {primary && !showMonthAction && <button type="button" className="primary-button" disabled={primary.disabled || reportPending} onClick={primary.run}>{primary.label}</button>}
      </div>}
      {navigation}
    </footer>
  </>
}
