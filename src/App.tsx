import { useMemo, useReducer, useState } from 'react'
import { usePreloadNextOffice } from './preloadOffice'
import { forecast } from './forecast'
import EventModal from './EventModal'
import HomeScreen from './home/HomeScreen'
import BottomNav, { type TabId } from './BottomNav'
import TeamScreen from './screens/TeamScreen'
import StarterPick from './StarterPick'
import SetupWizard, { type SetupDraft } from './SetupWizard'
import { DEFAULT_LOOK, lookOf, type Look } from './look'
import ClientsScreen from './screens/ClientsScreen'
import FinanceScreen from './screens/FinanceScreen'
import ProfileScreen, { type RestoreOption } from './screens/ProfileScreen'
import InvestScreen from './screens/InvestScreen'
import { OFFICE_NAMES } from './portfolio'
import type { GameState } from './game'
import type { DebugBoot } from './debug'
import RenewalSheet from './screens/RenewalSheet'
import { pendingRenewals } from './portfolio/renewal'
import { appReducer, bootGame, progressFor } from './app/boot'
import { useSaveSync } from './app/useSaveSync'
import { useSaveFlows } from './app/useSaveFlows'
import { useToast } from './app/useToast'
import { clockSource, useClock } from './app/useClock'
import { useMoveIn } from './app/useMoveIn'
import { useDevHooks } from './app/useDevHooks'
import { usePreloadPeople } from './app/usePreloadPeople'
import { useMusic } from './app/useMusic'
import { usePauseWhenHidden } from './app/usePauseWhenHidden'
import TopBar from './app/TopBar'
import Toast, { toastTarget } from './app/Toast'
import AwaySummaryDialog from './app/AwaySummaryDialog'
import RestructureDialog from './app/RestructureDialog'
import MoveInDialog from './app/MoveInDialog'
import PayrollNoticeDialog from './app/PayrollNoticeDialog'
import { ImportDialog, RecoveryCallout, StaleTabDialog } from './app/SaveDialogs'
import { signableOffers } from './screens/ClientsScreen'

const PHASE_TEXT: Record<GameState['phase'], string> = { offer: 'Hazırlık', week: 'Hafta', monthReport: 'Ay raporu' }
const emptyDraft = (): SetupDraft => ({ company: '', founder: '', ...DEFAULT_LOOK })

export default function App({ debug = null }: { debug?: DebugBoot | null }) {
  const [boot] = useState(() => bootGame(debug))
  const [state, dispatch] = useReducer(appReducer, boot.state)
  const [tab, setTab] = useState<TabId>(debug?.tab ?? 'office')
  const [offersFirst, setOffersFirst] = useState(false)
  const [picking, setPicking] = useState(false)
  const [draft, setDraft] = useState<SetupDraft>(emptyDraft)
  const pf = state.portfolio
  const payrollNotice = state.payrollNotice
  const save = useSaveSync(boot, state)
  const { movedIn, setMovedIn, resetLevel } = useMoveIn(pf?.level ?? 1)
  const [toast, setToast] = useToast(state)
  // A debug scenario without `&speed` stays in step mode (stable screenshots); everything else runs on the clock.
  const now = useMemo(() => clockSource(debug?.speed ?? null), [debug])
  useClock(state, dispatch, now, !debug || debug.speed !== null)
  useDevHooks(state, dispatch)
  useMusic(pf?.level ?? 1)
  usePreloadNextOffice(pf?.level)
  usePreloadPeople(state)
  usePauseWhenHidden()

  // All tab changes go through here so a stale "open the offers page" request never lingers.
  function goTab(next: TabId, offers = false) {
    setOffersFirst(offers)
    setTab(next)
  }

  const flows = useSaveFlows({
    state, dispatch, save,
    onLoaded: (loaded, fresh) => {
      resetLevel(loaded.portfolio?.level ?? 1)
      goTab('office')
      if (!fresh) return
      setPicking(false)
      setMovedIn(0)
      setToast(null)
      setDraft(emptyDraft())
    },
  })

  const onboarding = !state.profile
  const look: Look = state.profile ? lookOf(state.profile) : draft
  // Before the contract the office waits for the first client; afterwards the month runs on the clock.
  const primary: { label: string; disabled?: boolean; run: () => void } | null =
    !onboarding && !pf && state.phase === 'offer' ? { label: 'İlk müşteriyi seç', run: () => setPicking(true) } : null
  // The month's expected net (same estimate as the finance screen); booked when the month closes.
  const pending = pf && state.phase === 'week' ? forecast(state).net : 0
  const offerBadge = pf && state.phase === 'week' ? signableOffers(pf).length : 0
  const renewals = pf && state.phase === 'week' ? pendingRenewals(pf, state.month) : []
  const away = !onboarding && pf ? state.away : undefined
  const restructured = !onboarding && pf && !away ? state.restructureNotice : undefined
  const renewalReady = renewals.length > 0 && !!pf && !onboarding && !away && !restructured && !payrollNotice && !pf.event
    && movedIn === 0 && !picking && !flows.pendingImport && !save.otherTab && !save.recoveryRequired
  const target = toast ? toastTarget(toast, offerBadge) : null
  const toastNode = toast && !onboarding ? <Toast key={toast.message} toast={toast} target={target} onTap={() => { if (target) goTab(target); setToast(null) }} /> : null
  const topLabel = onboarding ? 'Kurulum' : pf ? `${OFFICE_NAMES[pf.level]} · ${state.month}. ay` : `${state.month}. ay · ${PHASE_TEXT[state.phase]}`
  const restoreOptions: RestoreOption[] = save.restorePoints
    .map((point, index) => ({ index, month: point.month, cash: point.cash, level: point.portfolio?.level ?? 1 }))
    .sort((a, b) => b.month - a.month)
  const navigation = <BottomNav tab={tab} onChange={(next) => goTab(next)} badges={{ clients: offerBadge }} />

  return (
    <div className="game-frame">
      {import.meta.env.DEV && <pre id="debuglog" hidden />}
      {debug && <div className="debug-badge" role="note">{debug.label}</div>}
      <TopBar
        title={state.profile?.companyName ?? 'Payroll Tycoon'}
        subtitle={topLabel}
        cash={state.cash}
        pending={pending}
        onCash={onboarding ? null : () => goTab('finance')}
        profileOpen={tab === 'profile'}
        onProfile={onboarding ? null : () => goTab(tab === 'profile' ? 'office' : 'profile')}
      />

      {/* On the office screen the message sits at the foot of the office picture (see HomeStage), never over the cards. */}
      {tab !== 'office' && <div className="toast-live" role="status" aria-live="polite">{toastNode}</div>}

      {onboarding && (
        <SetupWizard
          draft={draft}
          onChange={setDraft}
          onFinish={(final = draft) => dispatch({ type: 'SET_PROFILE', companyName: final.company, founderName: final.founder, archetype: final.archetype, ...lookOf(final) })}
        />
      )}

      {!onboarding && tab === 'clients' && <ClientsScreen key={offersFirst ? 'offers' : 'main'} state={state} dispatch={dispatch} openOffers={offersFirst} onPickStarter={() => setPicking(true)} />}
      {!onboarding && tab === 'team' && <TeamScreen state={state} dispatch={dispatch} />}
      {!onboarding && tab === 'finance' && <FinanceScreen state={state} dispatch={dispatch} />}
      {!onboarding && tab === 'invest' && <InvestScreen state={state} dispatch={dispatch} />}
      {!onboarding && tab === 'profile' && (
        <ProfileScreen
          state={state}
          saveMessage={save.saveMessage}
          importMessage={flows.importMessage}
          restoreOptions={restoreOptions}
          onDownload={flows.downloadBackup}
          onUpload={flows.pickBackupFile}
          onRestore={flows.restoreAt}
          onRename={(companyName, founderName) => { if (state.profile) dispatch({ type: 'SET_PROFILE', ...state.profile, companyName, founderName }) }}
          onLookChange={(appearance) => { if (state.profile) dispatch({ type: 'SET_PROFILE', ...state.profile, ...appearance }) }}
          onFresh={flows.startFreshGame}
        />
      )}

      {!onboarding && (
        <HomeScreen active={tab === 'office'} state={state} dispatch={dispatch} look={look} primary={primary} go={(next) => goTab(next)} onOffers={() => goTab('clients', true)} now={now} progress={progressFor(state)} blocked={picking || movedIn !== 0 || !!pf?.event || !!payrollNotice || renewalReady || !!away || !!restructured} notice={tab === 'office' ? toastNode : null} navigation={navigation} />
      )}

      {!onboarding && !pf && state.phase === 'offer' && picking && <StarterPick state={state} dispatch={dispatch} onClose={() => setPicking(false)} />}

      {/* One dialog at a time: what happened while away, then a restructuring, then the payroll changes and the card. */}
      {away && <AwaySummaryDialog state={state} summary={away} now={now} dispatch={dispatch} />}

      {restructured && <RestructureDialog notice={restructured} dispatch={dispatch} />}

      {!onboarding && pf?.event && !payrollNotice && !away && !restructured && <EventModal state={state} dispatch={dispatch} />}

      {!onboarding && payrollNotice && !away && !restructured && <PayrollNoticeDialog state={state} notice={payrollNotice} dispatch={dispatch} />}

      {save.recoveryRequired && <RecoveryCallout importMessage={flows.importMessage} onUpload={flows.pickBackupFile} onFresh={flows.startFreshGame} />}

      {flows.pendingImport && (
        <ImportDialog state={state} pending={flows.pendingImport} onApply={() => flows.applyImport(flows.pendingImport!)} onCancel={() => flows.setPendingImport(null)} />
      )}

      {save.otherTab && <StaleTabDialog />}

      {movedIn !== 0 && <MoveInDialog level={movedIn} tekin={pf?.tekin ?? false} onClose={() => setMovedIn(0)} onDone={() => { setMovedIn(0); goTab('office') }} />}

      {renewalReady && pf && renewals[0] && (
        <RenewalSheet
          key={renewals[0].id}
          pf={pf}
          client={renewals[0]}
          remaining={renewals.length}
          onChoose={(choice) => dispatch({ type: 'RENEW_CONTRACT', clientId: renewals[0].id, choice })}
        />
      )}
    </div>
  )
}
