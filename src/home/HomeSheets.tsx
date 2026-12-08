import type { ReactNode } from 'react'
import Sheet from '../Sheet'
import ReputationCard from '../ReputationCard'
import { GoalsList, MonthClose, PlanDetails } from '../PortfolioPanel'
import { calendarNote, monthName } from '../calendar'
import BoardSheet from '../screens/BoardSheet'
import type { TabId } from '../BottomNav'
import type { GameState } from '../game'
import type { AccountDispatch } from '../account/accountReducer'
import type { Wallet } from '../account/wallet'
import SpeedUpSheet from './SpeedUpSheet'
import type { Look } from '../look'
import OvertimePicker from './OvertimePicker'
import { PersonCard, PersonDetails } from './PersonCard'
import type { Note } from './homeNotes'
import FeedSheet from './FeedSheet'
import type { FeedState } from '../app/feed'

export type HomeSheet = null | 'speedups' | 'feed' | 'reputation' | 'overtime' | 'details' | 'goals' | 'report' | 'person' | 'board' | 'notes' | 'calendar'

type Props = {
  sheet: HomeSheet
  setSheet: (sheet: HomeSheet) => void
  state: GameState
  dispatch: AccountDispatch
  wallet: Wallet
  now: () => number
  speed: number
  look: Look
  notes: Note[]
  personId: string | null
  animateReport: boolean
  go: (tab: TabId) => void
  feed: FeedState
  onFeedRead: () => void
}

/** A notice on the home screen, styled like the toast: coloured icon, text, an action chip. */
function Hint({ kind, icon, action, onClick, children }: { kind: Note['kind']; icon: string; action: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`home-note note-${kind}`} onClick={onClick}>
      <i aria-hidden="true">{icon}</i><span>{children}</span><b>{action} ›</b>
    </button>
  )
}

/** The office's detail sheets: one open at a time. */
export default function HomeSheets({ sheet, setSheet, state, dispatch, wallet, now, speed, look, notes, personId, animateReport, go, feed, onFeedRead }: Props) {
  const pf = state.portfolio
  const note = calendarNote(state.month)
  const close = () => setSheet(null)
  return <>
    {sheet === 'speedups' && <SpeedUpSheet state={state} wallet={wallet} dispatch={dispatch} now={now} speed={speed} onClose={close} />}
    {sheet === 'feed' && <FeedSheet feed={feed} vip={!!state.vip} onRead={onFeedRead} onClose={close} />}
    {sheet === 'calendar' && note && pf && (
      <Sheet title={note.title} onClose={close}>
        <div className="calendar-info">
          <p className="calendar-info-num"><b>−%{Math.abs(note.capacityPercent)}</b><span>kapasite<br />bu ay ({monthName(state.month)})</span><b>+{note.risk}</b><span>puan hata<br />riski</span></p>
          <p>{note.text} Yeniden açılan dosyalarda yanlışlık da kolay olur: bu ay her teslimde hata riski {note.risk} puan yüksek.</p>
          <p className="sheet-note">Bu iş yükü ekibin aylık kapasitesinden düşülür; "Bu ay" kartındaki toplam bu kesintiden sonraki rakamdır. Mesaiyi artırmak ya da iş dağıtımını uzmanlığa göre yapmak açığı kapatabilir. Kesinti ve risk artışı yalnızca bu ay geçerli.</p>
        </div>
      </Sheet>
    )}
    {sheet === 'notes' && (
      <Sheet title="Bildirimler" onClose={close}>
        <div className="note-list">
          {notes.map((n) => <Hint key={n.key} kind={n.kind} icon={n.icon} action={n.action} onClick={() => { if (n.key !== 'board' && n.key !== 'calendar') setSheet(null); n.run() }}>{n.text}</Hint>)}
          {notes.length === 0 && <p className="sheet-note">Şu an bekleyen bir şey yok.</p>}
        </div>
      </Sheet>
    )}
    {sheet === 'reputation' && pf && <Sheet title="İtibar" onClose={close}><ReputationCard state={state} /></Sheet>}
    {sheet === 'overtime' && pf && <Sheet title="Bu ayın mesaisi" onClose={close}><OvertimePicker state={state} dispatch={dispatch} close={close} /></Sheet>}
    {sheet === 'details' && pf && (
      <Sheet title="Ofis durumu" onClose={close}><PlanDetails state={state} dispatch={dispatch} onCalendar={note ? () => setSheet('calendar') : undefined} /></Sheet>
    )}
    {sheet === 'board' && pf && <BoardSheet state={state} dispatch={dispatch} onClose={close} />}
    {sheet === 'person' && <Sheet title="Ofis ekibi" onClose={close}><PersonCard state={state} look={look} personId={personId ?? 'founder'} /><PersonDetails state={state} personId={personId ?? 'founder'} />{state.portfolio?.employees.some((e) => e.id === personId) && <button type="button" className="secondary-button person-team" onClick={() => { setSheet(null); go('team') }}>Ekip ekranında gör</button>}</Sheet>}
    {sheet === 'goals' && pf && (
      <Sheet title="Aylık hedefler" onClose={close}>
        <p className="sheet-note">Her ay üç hedef gelir. Ay sonunda tutan her hedef için bonus kasaya eklenir; hedefler kayıt yükleyince değişmez.</p>
        <GoalsList state={state} />
      </Sheet>
    )}
    {sheet === 'report' && pf && pf.history.length > 0 && (
      <Sheet full title={`${monthName(pf.history[pf.history.length - 1].month)} kapandı`} onClose={state.phase === 'monthReport' ? undefined : close} footer={state.phase === 'monthReport'
        // Step mode only (bots, scenarios without the clock): with the clock the next month starts by itself.
        ? <button type="button" className="primary-button" onClick={() => { setSheet(null); dispatch({ type: 'NEXT_MONTH' }) }}>Sonraki aya geç</button>
        : <button type="button" className="primary-button" onClick={close}>Kapat</button>
      }>
        <MonthClose state={state} animate={animateReport} />
      </Sheet>
    )}
  </>
}
