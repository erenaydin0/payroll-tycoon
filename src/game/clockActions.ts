/**
 * Time in the game loop. `TICK` processes every week boundary the clock has passed with the same step functions
 * the step actions use (steps.ts), after giving waiting decisions their default and, while the player is away,
 * applying the standing orders. Pause and resume tell the core when the player leaves and comes back; the
 * speed-ups all move the clock forward through one mechanism (`advanceBy`).
 */
import { defaultEventChoice, renewalChoice } from '../defaultChoices'
import { pendingRenewals } from '../portfolio/renewal'
import { catalogEntry } from '../portfolio/catalog'
import { WEEKS_PER_MONTH } from '../portfolio/model'
import { weekPlan } from '../portfolio/week'
import { AD_SKIPS_PER_DAY, AD_SKIP_LEVEL, SECOND_CHANCES_PER_DAY, DAY_MS, VACATION_KASE, VACATION_MAX_DAYS, adsToday, coffeeAt, finishCost, localDay, newClock, offlineLimitMs, weekLengthMs, type Clock } from './clock'
import { mergeOrders } from './orders'
import { applyOrders } from './orderRules'
import { tl } from './shared'
import { rejected, withFeedback, type ClockAction, type GameState, type PaidClockAction } from './state'
import { stepReducer } from './stepReducer'
import { awayBonus, emptySummary, withClosing, withCredit, withDecisions, withWeek, type AutoDecision } from './summary'
import { creditNews } from './creditNews'
import { secondChance } from './salesActions'

/** Guard against a runaway loop: far more boundaries than a clamped absence can hold. */
const MAX_BOUNDARIES = 10_000

const withClock = (state: GameState, change: Partial<Clock>): GameState => ({ ...state, clock: { ...state.clock!, ...change } })

/** Starts the clock at `now` for a state built without one (a fresh contract, or a save made by steps). */
export function startClock(state: GameState, now: number): GameState {
  if (!state.portfolio || state.clock) return state
  const s = state.phase === 'monthReport' ? stepReducer(state, { type: 'NEXT_MONTH' }) : state
  return { ...s, clock: newClock(now, weekLengthMs(s.month, s.portfolio!, !!s.vip), !!s.vip) }
}

/** The player is here at `now`: a closed office opens again (the closed time does not count) and the limit restarts. */
export function arrive(state: GameState, now: number): GameState {
  const clock = state.clock
  if (!clock) return state
  const reopened = now > clock.closesAt ? clock.weekStartedAt + (now - clock.closesAt) : clock.weekStartedAt
  const vacation = clock.vacationUntil !== undefined && now < clock.vacationUntil ? clock.vacationUntil : undefined
  const { vacationUntil: _ended, ...rest } = clock
  return { ...state, clock: { ...rest, weekStartedAt: reopened, closesAt: Math.max(now, vacation ?? 0) + offlineLimitMs(!!state.vip), ...(vacation !== undefined && { vacationUntil: vacation }) } }
}

/** Processes the week boundaries up to `until`, then records `now` as seen. An earlier `now` changes nothing. */
export function tick(state: GameState, now: number): GameState {
  const clock = state.clock
  if (!clock || now <= clock.lastTickAt) return state
  const s = runUntil(state, Math.min(now, clock.closesAt))
  // Time away ran past the offline limit: the office closed then, and the return summary says when.
  const closed = clock.away && now > clock.closesAt && clock.lastTickAt <= clock.closesAt && s.portfolio
    ? { ...s, away: withClosing(s.away ?? emptySummary(clock.closesAt, s.month), clock.closesAt) } : s
  return withClock(closed, { lastTickAt: now })
}

function runUntil(state: GameState, until: number): GameState {
  let s = state
  for (let i = 0; i < MAX_BOUNDARIES && s.portfolio && s.clock; i += 1) {
    const boundary = s.clock.weekStartedAt + s.clock.weekMs
    if (boundary > until) break
    s = weekBoundary(s, boundary)
  }
  return s
}

const decision = (s: GameState, kind: AutoDecision['kind'], text: string): AutoDecision => ({ month: s.month, week: s.portfolio!.week, kind, text })

/** The decisions that would block the week get their default: the card waited a week, renewals and January fees are due. */
function settleWaiting(state: GameState): { state: GameState; decisions: AutoDecision[] } {
  let s = state
  const decisions: AutoDecision[] = []
  if (s.portfolio!.event) {
    const choice = defaultEventChoice(s)
    for (const option of [choice, 'a', 'b'] as const) {
      const next = stepReducer(s, { type: 'RESOLVE_EVENT', choice: option })
      if (next.portfolio === s.portfolio) continue
      decisions.push(decision(s, 'event', `Olay kartı bir hafta bekledi: ${next.feedback?.message ?? 'varsayılan seçenek uygulandı.'}`))
      s = next
      break
    }
    // A card the rules can no longer resolve is dropped rather than allowed to stop the clock.
    if (s.portfolio!.event) s = { ...s, portfolio: { ...s.portfolio!, event: null } }
  }
  for (const client of pendingRenewals(s.portfolio!, s.month)) {
    const preferred = renewalChoice(s.portfolio!, client)
    for (const choice of [preferred, 'keep', 'match', 'leave'] as const) {
      const next = stepReducer(s, { type: 'RENEW_CONTRACT', clientId: client.id, choice })
      if (next.portfolio === s.portfolio) continue
      decisions.push(decision(s, 'renewal', next.feedback?.message ?? `${catalogEntry(client.id)?.name} sözleşmesi yenilendi.`))
      s = next
      break
    }
  }
  if (s.month % 12 === 1) {
    // January: a fee nobody negotiated is caught up with the year's prices (no real raise asked) just before the
    // week that delivers the payroll, or before the last week; the player has until then to negotiate.
    const delivering = new Set(weekPlan(s.portfolio!)[0]?.deliveries.filter((d) => d.completed).map((d) => d.clientId))
    for (const client of s.portfolio!.clients) {
      if (client.asked || client.settled || client.renewedAt === s.month) continue
      if (!delivering.has(client.id) && s.portfolio!.week < WEEKS_PER_MONTH) continue
      const next = stepReducer(s, { type: 'NEGOTIATE', clientId: client.id, ask: 0 })
      if (next.portfolio === s.portfolio) continue
      decisions.push(decision(s, 'january', next.feedback?.message ?? `${catalogEntry(client.id)?.name} ücreti güncellendi.`))
      s = next
    }
  }
  return { state: s, decisions }
}

/** One week boundary: defaults, the week's work (and the month close and start), orders while away, the summary. */
function weekBoundary(state: GameState, boundary: number): GameState {
  const away = state.clock!.away
  const before = state.portfolio!.clients.map((c) => c.id)
  const settled = settleWaiting(state)
  const decisions = away ? [...settled.decisions] : []
  let s = settled.state
  const worked = stepReducer(s, { type: 'WORK_WEEK' })
  let report = null
  if (worked.phase === 'monthReport') {
    report = worked.portfolio!.history.at(-1) ?? null
    s = stepReducer(worked, { type: 'NEXT_MONTH' })
    if (s.feedback?.code === 'RESTRUCTURED') decisions.push(decision(s, 'restructure', s.feedback.message))
    else if (away) decisions.push(...creditNews(settled.state.portfolio!, s.portfolio!, report).map((text) => decision(s, 'credit', text)))
    // Retirements and resignations of the month start: every departure keeps its reason line in the summary.
    for (const leaver of s.portfolio!.leavers ?? []) decisions.push(decision(s, 'people', leaver.text))
  } else s = worked
  if (away) {
    // F1: leads that closed with this boundary (their month ran out) while nobody was there to take them.
    const signed = new Set(s.portfolio!.clients.map((c) => c.id))
    const listed = new Set(s.portfolio!.offerIds)
    const expired = settled.state.portfolio!.offerIds.filter((id) => !listed.has(id) && !signed.has(id)).length
    if (expired > 0) decisions.push(decision(s, 'leads', `${expired} fırsatın süresi doldu.`))
    const ordered = applyOrders(s, stepReducer)
    s = ordered.state
    decisions.push(...ordered.decisions)
    const week = withWeek(s.away ?? emptySummary(boundary, state.month), before, s.portfolio!.clients.map((c) => c.id), report)
    const summary = report ? withCredit(week, report.credit, report.endingCash) : week
    s = { ...s, away: withDecisions(summary, decisions) }
  }
  return withClock(s, { weekStartedAt: boundary, weekMs: weekLengthMs(s.month, s.portfolio!, !!s.vip) })
}

/** Moves the clock `ms` forward (the speed-ups) and processes what that passes. */
function advanceBy(state: GameState, ms: number, now: number): GameState {
  const moved = withClock(state, { weekStartedAt: state.clock!.weekStartedAt - ms })
  return runUntil(moved, Math.min(now, moved.clock!.closesAt))
}

/** Common opening of the timed player actions: process time up to `now` and mark the player present. */
function present(state: GameState, now: number): GameState {
  const ticked = tick(state, now)
  return arrive(ticked, Math.max(now, ticked.clock?.lastTickAt ?? now))
}

const running = (state: GameState) => !!state.clock && !!state.portfolio && state.phase === 'week'

export function clockReducer(state: GameState, action: ClockAction | PaidClockAction): GameState {
  switch (action.type) {
    case 'TICK':
      return tick(state, action.now)

    case 'APP_PAUSE': {
      if (!state.clock) return state
      return withClock(present(state, action.now), { away: true })
    }

    case 'APP_RESUME': {
      if (!state.clock) return startClock(state, action.now)
      // The time since the last tick is time away, also when the app was closed without a pause.
      const back = present(withClock(state, { away: true }), action.now)
      return withClock(back, { away: false })
    }

    case 'COFFEE_BREAK': {
      if (!running(state)) return rejected(state, 'INVALID_PHASE', 'Saat henüz çalışmıyor.')
      if (state.portfolio!.level !== 1) return rejected(state, 'COFFEE_GARAGE_ONLY', 'Kahve molası yalnızca garajda var.')
      const s = present(state, action.now)
      if (s.clock!.vacationUntil !== undefined) return rejected(s, 'ON_VACATION', 'Tatildeyken saat ileri sarılmaz.')
      const coffee = coffeeAt(s.clock!, s.clock!.lastTickAt)
      if (coffee.stock < 1) return rejected(withClock(s, { coffee }), 'NO_COFFEE', 'Kahve hakkı yok; her 4 saatte bir dolar.')
      const advanced = advanceBy(withClock(s, { coffee: { stock: coffee.stock - 1, since: coffee.since } }), s.clock!.weekMs, s.clock!.lastTickAt)
      return withFeedback(advanced, 'success', 'COFFEE_BREAK', 'Kahve molası: saat bir hafta ileri sarıldı.')
    }

    case 'AD_SKIP': {
      if (!running(state)) return rejected(state, 'INVALID_PHASE', 'Saat henüz çalışmıyor.')
      if (state.portfolio!.level < AD_SKIP_LEVEL) return rejected(state, 'AD_LOCKED', 'Reklamla ileri sarma 2. kattan itibaren açılır.')
      const s = present(state, action.now)
      if (s.clock!.vacationUntil !== undefined) return rejected(s, 'ON_VACATION', 'Tatildeyken saat ileri sarılmaz.')
      const ads = adsToday(s.clock!, localDay(s.clock!.lastTickAt, action.utcOffset))
      if (ads.skips >= AD_SKIPS_PER_DAY) return rejected(s, 'AD_LIMIT', `Bugünkü ${AD_SKIPS_PER_DAY} ileri sarma hakkı kullanıldı.`)
      const advanced = advanceBy(withClock(s, { ads: { ...ads, skips: ads.skips + 1 } }), s.clock!.weekMs, s.clock!.lastTickAt)
      return withFeedback(advanced, 'success', 'AD_SKIP', 'Saat bir hafta ileri sarıldı.')
    }

    case 'FINISH_MONTH': {
      if (!running(state)) return rejected(state, 'INVALID_PHASE', 'Saat henüz çalışmıyor.')
      let s = present(state, action.now)
      if (s.clock!.vacationUntil !== undefined) return rejected(s, 'ON_VACATION', 'Tatildeyken saat ileri sarılmaz.')
      if (action.kase !== finishCost(s.portfolio!)) return rejected(state, 'NOT_PAID', 'Ayı bitirmek için ödeme gerekir.')
      const month = s.month
      const now = s.clock!.lastTickAt
      // Up to the end of each remaining week in turn: a week's length is only fixed when the week begins.
      for (let i = 0; i < 8 && s.month === month; i += 1) s = advanceBy(s, s.clock!.weekStartedAt + s.clock!.weekMs - now, now)
      return withFeedback(s, 'success', 'MONTH_FINISHED', `${month}. ay tamamlandı.`)
    }

    case 'START_VACATION': {
      if (!running(state)) return rejected(state, 'INVALID_PHASE', 'Saat henüz çalışmıyor.')
      if (action.kase !== VACATION_KASE) return rejected(state, 'NOT_PAID', 'Tatil modu için ödeme gerekir.')
      if (!Number.isInteger(action.days) || action.days < 1 || action.days > VACATION_MAX_DAYS) return rejected(state, 'BAD_VACATION', `Tatil 1 ile ${VACATION_MAX_DAYS} gün arasında olur.`)
      const s = present(state, action.now)
      const clock = s.clock!
      if (clock.vacationUntil !== undefined) return rejected(s, 'ON_VACATION', 'Zaten tatildesin.')
      const now = clock.lastTickAt
      const until = now + action.days * DAY_MS
      // The current week resumes where it stopped once the vacation ends.
      return withFeedback(withClock(s, { weekStartedAt: clock.weekStartedAt + (until - now), vacationUntil: until, closesAt: until + offlineLimitMs(!!s.vip) }),
        'success', 'VACATION_STARTED', `Tatil modu: saat ${action.days} gün duruyor.`)
    }

    case 'END_VACATION': {
      if (!state.clock || state.clock.vacationUntil === undefined) return rejected(state, 'NO_VACATION', 'Tatil modu açık değil.')
      const s = tick(state, action.now)
      const clock = s.clock!
      const now = Math.max(action.now, clock.lastTickAt)
      const early = Math.max(0, clock.vacationUntil! - now)
      const { vacationUntil: _ended, ...rest } = clock
      return withFeedback(arrive({ ...s, clock: { ...rest, weekStartedAt: clock.weekStartedAt - early } }, now), 'info', 'VACATION_ENDED', 'Tatil bitti; saat yeniden işliyor.')
    }

    case 'CLAIM_AWAY_BONUS': {
      if (!running(state) || !state.away) return rejected(state, 'NO_SUMMARY', 'Dönüş özeti yok.')
      const s = present(state, action.now)
      const ads = adsToday(s.clock!, localDay(s.clock!.lastTickAt, action.utcOffset))
      if (ads.bonus) return rejected(s, 'BONUS_USED_TODAY', 'Bugünkü 2× hakkı kullanıldı.')
      const amount = awayBonus(s.away!, s.portfolio!.history.at(-1)?.net ?? 0)
      if (amount <= 0) return rejected(s, 'NO_BONUS', 'Yokluğunda kâr edilmedi; 2× yok.')
      const cash = s.cash + amount
      if (!Number.isSafeInteger(cash)) return rejected(s, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback({
        ...withClock(s, { ads: { ...ads, bonus: true } }),
        cash,
        portfolio: { ...s.portfolio!, windfall: (s.portfolio!.windfall ?? 0) + amount },
        away: { ...s.away!, bonus: true },
      }, 'success', 'AWAY_BONUS', `Kasaya ${tl(amount)} eklendi.`)
    }

    case 'SECOND_CHANCE': {
      if (!running(state)) return rejected(state, 'INVALID_PHASE', 'Saat henüz çalışmıyor.')
      const s = present(state, action.now)
      const ads = adsToday(s.clock!, localDay(s.clock!.lastTickAt, action.utcOffset))
      if ((ads.chances ?? 0) >= SECOND_CHANCES_PER_DAY) return rejected(s, 'AD_LIMIT', `Bugünkü ${SECOND_CHANCES_PER_DAY} ikinci şans hakkı kullanıldı.`)
      const next = s.phase === 'week' ? secondChance(s) : rejected(s, 'INVALID_PHASE', 'Bu işlem şu anda yapılamaz.')
      return next.feedback?.code === 'SECOND_CHANCE' ? withClock(next, { ads: { ...ads, chances: (ads.chances ?? 0) + 1 } }) : next
    }

    case 'ACK_AWAY_SUMMARY': {
      if (!state.away) return state
      const next = { ...state }
      delete next.away
      return next
    }

    case 'SET_ORDERS': {
      const orders = mergeOrders(state.orders, action.orders)
      if (!orders) return rejected(state, 'BAD_ORDERS', 'Talimat ayarı geçersiz.')
      return withFeedback({ ...state, orders }, 'info', 'ORDERS_SET', 'Talimatlar güncellendi.')
    }

    case 'SET_VIP': {
      const next = { ...state }
      if (action.on) next.vip = true
      else delete next.vip
      return next
    }
  }
}
