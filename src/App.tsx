import { officeClosed } from './game/clock'
import { useCallback, useEffect, useMemo, useReducer, useState, type ReactElement } from 'react'
import { usePreloadNextOffice } from './preloadOffice'
import { forecast } from './forecast'
import HomeScreen from './home/HomeScreen'
import BottomNav, { type TabId } from './BottomNav'
import type { SetupDraft } from './SetupWizard'
import { DEFAULT_LOOK, lookOf, type Look } from './look'
import { OFFICE_NAMES } from './portfolio'
import type { GameState } from './game'
import type { DebugBoot } from './devtools/debug'
import { pendingRenewals } from './portfolio/renewal'
import { bootGame, bootWallet, progressFor } from './app/boot'
import type { WalletLoad } from './account/walletStore'
import { initShell, shellReducer } from './app/shell'
import { pendingCeremony } from './account/ceremonyView'
import { useSaveSync } from './app/useSaveSync'
import { useSaveFlows } from './app/useSaveFlows'
import { useToast } from './app/useToast'
import { useFeedStorage } from './app/useFeedStorage'
import { useTimeUi } from './app/useTimeUi'
import { clockSource, useClock } from './app/useClock'
import { useMoveIn } from './app/useMoveIn'
import { useDevHooks } from './app/useDevHooks'
import { usePreloadPeople } from './app/usePreloadPeople'
import { useMusic } from './app/useMusic'
import { usePauseWhenHidden } from './app/usePauseWhenHidden'
import { useNotifications } from './app/useNotifications'
import { useStoreResume } from './app/useStoreResume'
import TopBar from './app/TopBar'
import Toast, { toastTarget } from './app/Toast'
import CloseBanner from './home/CloseBanner'
import {
  AchievementsSheet, AwaySummaryDialog, CeremonyDialog, KaseSheet, ClientsScreen, EventModal, FinanceScreen, ImportDialog, InvestScreen, Lazy, MoveInDialog, OrdersSheet, PixelLoader, ProfileScreen, TableSheet,
  NotificationAskSheet, RecoveryCallout, RenewalSheet, RestructureDialog, SetupWizard, StaleTabDialog, StarterPick, TeamScreen, preloadWhenIdle,
} from './app/lazy'
import type { RestoreOption } from './screens/ProfileScreen'
import { signableOffers } from './screens/signable'

const PHASE_TEXT: Record<GameState['phase'], string> = { offer: 'Hazırlık', week: 'Hafta', monthReport: 'Ay raporu' }
const emptyDraft = (): SetupDraft => ({ company: '', founder: '', ...DEFAULT_LOOK })

/** `wallet`: the Kaşe wallet main.tsx read before applying the saved theme (read here when absent). */
export default function App({ debug = null, wallet = null }: { debug?: DebugBoot | null; wallet?: WalletLoad | null }) {
  const [boot] = useState(() => bootGame(debug))
  const [walletBoot] = useState(() => wallet ?? bootWallet(debug))
  const [shell, dispatch] = useReducer(shellReducer, undefined, () => initShell(boot.state, walletBoot.wallet, !debug))
  const { game: state, feed } = shell
  const [tab, setTab] = useState<TabId>(debug?.tab ?? 'office')
  const [offersFirst, setOffersFirst] = useState(false)
  const [picking, setPicking] = useState(false)
  const [ordersOpen, setOrdersOpen] = useState(false)
  const [tableOpen, setTableOpen] = useState(false) // the negotiation table sheet (the talk itself lives in the game)
  const [overlay, setOverlay] = useState<'kase' | 'achievements' | null>(null)
  const [ceremonyYear, setCeremonyYear] = useState<number | null>(null) // the result the player opened (a later year never opens by itself)
  const [draft, setDraft] = useState<SetupDraft>(emptyDraft)
  const pf = state.portfolio
  const save = useSaveSync(boot, state, walletBoot, shell.wallet)
  const { movedIn, setMovedIn, resetLevel } = useMoveIn(pf?.level ?? 1)
  const [toast, setToast] = useToast(state, feed.announce, shell.notice)
  // A debug scenario without `&speed` stays in step mode (stable screenshots); everything else runs on the clock.
  const speed = debug?.speed ?? 1
  const now = useMemo(() => clockSource(debug?.speed ?? null), [debug])
  useClock(state, dispatch, now, !debug || debug.speed !== null)
  useDevHooks(state, dispatch)
  useFeedStorage(feed)
  useMusic(pf?.level ?? 1)
  usePreloadNextOffice(pf?.level)
  usePreloadPeople(state)
  usePauseWhenHidden()
  const notify = useNotifications(state, now)
  useStoreResume(dispatch)
  useEffect(() => preloadWhenIdle(), [])

  // All tab changes go through here so a stale "open the offers page" request never lingers.
  function goTab(next: TabId, offers = false) {
    setOffersFirst(offers)
    setTab(next)
  }
  const goOffice = useCallback(() => { setOffersFirst(false); setTab('office') }, [])
  const time = useTimeUi(state, feed, goOffice)
  const readFeed = useCallback(() => dispatch({ type: 'FEED_READ' }), [])

  // Payroll count changes are told by the feed; the core's notice has done its job.
  // Acknowledged by the app itself, but never while the office is closed: the core counts any non-clock action as the
  // player being present, and this one is not the player.
  const closed = !!state.clock && officeClosed(state.clock)
  useEffect(() => { if (state.payrollNotice && !closed) dispatch({ type: 'ACK_PAYROLL_NOTICE' }) }, [state.payrollNotice, closed])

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
  // The yearly ceremony waits as a quiet chip on the scene; only the player opens it.
  const ceremony = pf ? pendingCeremony(state) : null
  const ceremonyOpen = !!ceremony && ceremony.year === ceremonyYear
  const look: Look = state.profile ? lookOf(state.profile) : draft
  // Before the contract the office waits for the first client; afterwards the month runs on the clock.
  const primary: { label: string; disabled?: boolean; run: () => void } | null =
    !onboarding && !pf && state.phase === 'offer' ? { label: 'İlk müşteriyi seç', run: () => setPicking(true) } : null
  // The month's expected net (same estimate as the finance screen); booked when the month closes.
  const pending = pf && state.phase === 'week' ? forecast(state).afterTax : 0
  const offerBadge = pf && state.phase === 'week' ? signableOffers(pf).length : 0
  const renewals = pf && state.phase === 'week' ? pendingRenewals(pf, state.month) : []
  const away = !onboarding && pf ? state.away : undefined
  const restructured = !onboarding && pf && !away ? state.restructureNotice : undefined
  // Only the player opens an event card or a renewal (the chip on the scene); time never does.
  const eventOpen = time.card === 'event' && !!pf?.event && !onboarding && !away && !restructured
  const renewalOpen = time.card === 'renewal' && renewals.length > 0 && !!pf && !onboarding && !away && !restructured && !picking
  const target = toast ? toastTarget(toast, offerBadge) : null
  const goToast = () => {
    if (target === 'feed') time.openSheet('feed')
    else if (target) goTab(target)
    setToast(null)
  }
  const toastNode = toast && !onboarding ? <Toast key={toast.message} toast={toast} target={target} onTap={goToast} /> : null
  const bannerNode = time.banner && !onboarding
    ? <CloseBanner key={time.banner.id} item={time.banner} onReport={() => { time.openSheet('report'); time.dismissBanner() }} onDismiss={time.dismissBanner} />
    : null
  const notice = bannerNode ?? toastNode
  const topOffice = !onboarding && pf ? OFFICE_NAMES[pf.level] : null
  const topLabel = onboarding ? 'Kurulum' : pf ? `${state.month}. ay` : `${state.month}. ay · ${PHASE_TEXT[state.phase]}`
  const restoreOptions: RestoreOption[] = save.restorePoints
    .map((point, index) => ({ index, month: point.month, cash: point.cash, level: point.portfolio?.level ?? 1 }))
    .sort((a, b) => b.month - a.month)
  const navigation = <BottomNav tab={tab} onChange={(next) => goTab(next)} badges={{ clients: offerBadge }} />
  const screen = (node: ReactElement) => <Lazy fallback={<div className="screen"><PixelLoader /></div>}>{node}</Lazy>

  return (
    <div className="game-frame">
      {import.meta.env.DEV && <pre id="debuglog" hidden />}
      {debug && <div className="debug-badge" role="note">{debug.label}</div>}
      <TopBar
        title={state.profile?.companyName ?? 'Payroll Tycoon'}
        office={topOffice}
        subtitle={topLabel}
        cash={state.cash}
        pending={pending}
        onCash={onboarding ? null : () => goTab('finance')}
        profileOpen={tab === 'profile'}
        onProfile={onboarding ? null : () => goTab(tab === 'profile' ? 'office' : 'profile')}
        kase={onboarding ? null : { balance: shell.wallet.balance, onOpen: () => setOverlay('kase') }}
      />

      {/* On the office screen the message sits at the foot of the office picture (see HomeStage), never over the cards. */}
      {tab !== 'office' && <div className="toast-live" role="status" aria-live="polite">{notice}</div>}

      {onboarding && (
        <Lazy fallback={<div className="screen"><PixelLoader /></div>}>
          <SetupWizard
            draft={draft}
            onChange={setDraft}
            onFinish={(final = draft) => dispatch({ type: 'SET_PROFILE', companyName: final.company, founderName: final.founder, archetype: final.archetype, ...lookOf(final) })}
          />
        </Lazy>
      )}

      {!onboarding && tab === 'clients' && screen(<ClientsScreen key={offersFirst ? 'offers' : 'main'} state={state} dispatch={dispatch} openOffers={offersFirst} onPickStarter={() => setPicking(true)} wallet={shell.wallet} onTable={() => setTableOpen(true)} onKase={() => setOverlay('kase')} />)}
      {!onboarding && tab === 'team' && screen(<TeamScreen state={state} wallet={shell.wallet} dispatch={dispatch} onKase={() => setOverlay('kase')} />)}
      {!onboarding && tab === 'finance' && screen(<FinanceScreen state={state} dispatch={dispatch} />)}
      {!onboarding && tab === 'invest' && screen(<InvestScreen state={state} dispatch={dispatch} />)}
      {!onboarding && tab === 'profile' && screen(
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
          onOrders={() => setOrdersOpen(true)}
          wallet={shell.wallet} dispatch={dispatch} onAchievements={() => setOverlay('achievements')}
        />,
      )}

      {!onboarding && (
        <HomeScreen
          active={tab === 'office'} state={state} dispatch={dispatch} wallet={shell.wallet} ceremony={ceremony} onCeremony={() => setCeremonyYear(ceremony?.year ?? null)} look={look} primary={primary} go={(next) => goTab(next)} onOffers={() => goTab('clients', true)}
          now={now} speed={speed} progress={progressFor(state)} blocked={overlay !== null || ceremonyOpen || picking || movedIn !== 0 || eventOpen || renewalOpen || ordersOpen || tableOpen || notify.askOpen || !!away || !!restructured}
          notice={tab === 'office' ? notice : null} navigation={navigation}
          feed={feed} onFeedRead={readFeed} onWaiting={time.setCard} request={time.request} onAsk={notify.ask ? notify.openAsk : null}
        />
      )}

      {!onboarding && !pf && state.phase === 'offer' && picking && <Lazy onClose={() => setPicking(false)}><StarterPick state={state} dispatch={dispatch} onClose={() => setPicking(false)} /></Lazy>}

      {/* Only what the player comes back to opens by itself: the return summary and the restructuring notice. */}
      {away && !ordersOpen && <Lazy><AwaySummaryDialog state={state} wallet={shell.wallet} summary={away} now={now} closedAt={feed.closedAway} dispatch={dispatch} onOrders={() => setOrdersOpen(true)} /></Lazy>}

      {overlay === 'kase' && <Lazy onClose={() => setOverlay(null)}><KaseSheet wallet={shell.wallet} state={state} dispatch={dispatch} now={now} onClose={() => setOverlay(null)} onAchievements={() => setOverlay('achievements')} onSpeedUps={() => { setOverlay(null); time.openSheet('speedups') }} /></Lazy>}
      {overlay === 'achievements' && <Lazy onClose={() => setOverlay(null)}><AchievementsSheet wallet={shell.wallet} state={state} onClose={() => setOverlay(null)} /></Lazy>}
      {ceremonyOpen && ceremony && <Lazy><CeremonyDialog ceremony={ceremony} state={state} wallet={shell.wallet} now={now} dispatch={dispatch} /></Lazy>}

      {notify.askOpen && <Lazy onClose={notify.closeAsk}><NotificationAskSheet onClose={notify.closeAsk} /></Lazy>}

      {restructured && <Lazy><RestructureDialog notice={restructured} dispatch={dispatch} /></Lazy>}

      {eventOpen && <Lazy onClose={() => time.setCard(null)}><EventModal state={state} dispatch={dispatch} onClose={() => time.setCard(null)} /></Lazy>}

      {tableOpen && <Lazy onClose={() => setTableOpen(false)}><TableSheet state={state} wallet={shell.wallet} dispatch={dispatch} now={now} onKase={() => setOverlay('kase')} onClose={() => setTableOpen(false)} /></Lazy>}

      {ordersOpen && <Lazy onClose={() => setOrdersOpen(false)}><OrdersSheet state={state} feed={feed} dispatch={dispatch} onClose={() => setOrdersOpen(false)} /></Lazy>}

      {save.recoveryRequired && <Lazy><RecoveryCallout importMessage={flows.importMessage} onUpload={flows.pickBackupFile} onFresh={flows.startFreshGame} /></Lazy>}

      {flows.pendingImport && (
        <Lazy><ImportDialog state={state} pending={flows.pendingImport} onApply={() => flows.applyImport(flows.pendingImport!)} onCancel={() => flows.setPendingImport(null)} /></Lazy>
      )}

      {save.otherTab && <Lazy><StaleTabDialog /></Lazy>}

      {movedIn !== 0 && <Lazy onClose={() => setMovedIn(0)}><MoveInDialog level={movedIn} tekir={pf?.tekir ?? false} onClose={() => setMovedIn(0)} onDone={() => { setMovedIn(0); goTab('office') }} /></Lazy>}

      {renewalOpen && pf && renewals[0] && (
        <Lazy>
          <RenewalSheet
            key={renewals[0].id}
            state={state}
            wallet={shell.wallet}
            dispatch={dispatch}
            onTable={() => setTableOpen(true)}
            pf={pf}
            client={renewals[0]}
            remaining={renewals.length}
            onChoose={(choice) => dispatch({ type: 'RENEW_CONTRACT', clientId: renewals[0].id, choice })}
            onClose={() => time.setCard(null)}
          />
        </Lazy>
      )}
    </div>
  )
}
