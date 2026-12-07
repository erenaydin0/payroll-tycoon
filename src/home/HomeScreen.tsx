import { useEffect, useState, type ReactNode } from 'react'
import TutorialPanel from '../TutorialPanel'
import CoachModal from '../Tips'
import { coachTips } from '../coach'
import { goalsHolding, loadSummary } from '../PortfolioPanel'
import { calendarNote } from '../calendar'
import { OVERTIME_PLANS } from '../crew'
import { boardOpen } from '../portfolio'
import type { TabId } from '../BottomNav'
import type { GameAction, GameState } from '../game'
import type { Look } from '../look'
import HomeSheets, { type HomeSheet } from './HomeSheets'
import HomeStage from './HomeStage'
import MonthStats, { monthLoadBand } from './MonthStats'
import MonthStrip from './MonthStrip'
import ClockBar from './ClockBar'
import { signableOffers } from '../screens/ClientsScreen'
import SceneChips from './SceneChips'
import { homeNotes } from './homeNotes'
import { useMonthClose } from './useMonthClose'
import { useSceneReactions } from './useSceneReactions'

type Props = {
  active: boolean
  state: GameState
  dispatch: (action: GameAction) => void
  look: Look
  primary: { label: string; disabled?: boolean; run: () => void } | null // before the contract only: the month runs on the clock
  now: () => number // the game's time source (device clock, or sped up in a debug session)
  go: (tab: TabId) => void
  onOffers: () => void // open the new-client page directly
  progress: number
  blocked: boolean // another modal (event card, picker, move-in) is showing
  notice?: ReactNode // the current toast, shown at the foot of the office picture
  navigation: ReactNode
}

/** The month whose calendar card was last opened by itself; module-level so switching tabs does not open it again. */
let calendarShownMonth = 0

/** The office view and its shared footer. Office details live in sheets. */
export default function HomeScreen({ active, state, dispatch, look, primary, now, go, onOffers, progress, blocked, notice, navigation }: Props) {
  const pf = state.portfolio
  const [sheet, setSheet] = useState<HomeSheet>(null)
  const [activePersonId, setActivePersonId] = useState<string | null>(null)
  const { closing, animateReport } = useMonthClose(active, state, setSheet)
  const { moods, pings } = useSceneReactions(pf)

  const summary = pf ? loadSummary(state) : null
  const monthTone = summary ? monthLoadBand(summary.workload, summary.capacity) : 'ok'
  const showMonthAction = !!pf && state.phase === 'week'
  const goals = pf && state.phase === 'week' ? goalsHolding(state) : null
  const note = calendarNote(state.month)
  // A calendar month (minimum wage, mid-year raise, year end) explains itself once, as a card, at the start of the month.
  useEffect(() => {
    if (!active || !note || !pf || state.phase !== 'week' || blocked || sheet !== null) return
    if (calendarShownMonth === state.month) return
    calendarShownMonth = state.month
    setSheet('calendar')
  }, [active, note, pf, state.phase, state.month, blocked, sheet])
  const news = pf && state.phase === 'week' ? signableOffers(pf).length : 0
  const modalOpen = blocked || sheet !== null
  // The month is closed but its report is not on screen yet (close animation, or the first frame after a reload): moving on is not allowed.
  const reportPending = state.phase === 'monthReport' && sheet !== 'report'
  const notes = homeNotes(state, go)
  return <>
    <main className="home" hidden={!active}>
      {pf && summary && <MonthStrip state={state} closing={closing} onOpen={() => setSheet('details')} />}
      <HomeStage
        state={state}
        look={look}
        progress={progress}
        moods={moods}
        pings={pings}
        closing={closing}
        onPerson={(id) => { setActivePersonId(id); setSheet('person') }}
        go={go}
        notice={notice}
        chips={pf && <SceneChips pf={pf} news={news} goals={goals} notes={notes} onReputation={() => setSheet('reputation')} onOffers={onOffers} onNotes={() => setSheet('notes')} onGoals={() => setSheet('goals')} />}
      />

      {active && <>
        <HomeSheets sheet={sheet} setSheet={setSheet} state={state} dispatch={dispatch} look={look} notes={notes} personId={activePersonId} animateReport={animateReport} go={go} />
        <CoachModal tips={coachTips(state)} blocked={modalOpen || !pf} onGo={go} />
      </>}
    </main>
    <footer className={active ? 'home-dock' : undefined}>
      {active && <div className={`home-bottom${showMonthAction ? ` month-controls month-cta-${monthTone}` : ''}`}>
        {pf && summary && showMonthAction && <MonthStats state={state} summary={summary} tone={monthTone} onBoard={pf.employees.length > 0 && boardOpen(pf) ? () => setSheet('board') : undefined} />}
        {!pf && <div className="home-card"><TutorialPanel /></div>}
        {pf && showMonthAction && <div className="month-actions">
          <button type="button" className={`month-tempo${pf.overtime > 0 ? ' is-on' : ''}`} aria-haspopup="dialog" onClick={() => setSheet('overtime')}>
            <span>{OVERTIME_PLANS[pf.overtime].label}</span><span aria-hidden="true">▾</span>
          </button>
          <ClockBar state={state} dispatch={dispatch} now={now} onReport={pf.history.length > 0 ? () => setSheet('report') : undefined} />
        </div>}
        {primary && !showMonthAction && <button type="button" className="primary-button" disabled={primary.disabled || reportPending} onClick={primary.run}>{primary.label}</button>}
      </div>}
      {navigation}
    </footer>
  </>
}
