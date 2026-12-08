/**
 * The decisions and steps reducer: profile, starter pick, contract, every portfolio decision and the two step
 * actions. It knows nothing of the clock; `gameReducer` (reducer.ts) wraps it with time.
 */
import { FOUNDER_ARCHETYPE_IDS } from '../management'
import { portfolioReducer } from './portfolioActions'
import { COMPANY_NAME_MAX, DEFAULT_COMPANY_NAME, DEFAULT_FOUNDER_NAME, FOUNDER_NAME_MAX, FOUNDER_SKINS, FOUNDER_STYLES, STARTER_IDS, makeFeedback, rejected, sanitizeName, starterCatalogId, starterClient, withFeedback, type FounderSkin, type FounderStyle, type GameState, type StepAction } from './state'
import { fitLook, isLook, lookOf, withoutLocks } from '../look'
import { genderOf } from '../portfolio/people'
import { createPortfolio } from '../portfolio/month'
import { seedFromText } from '../portfolio/random'
import { nextMonth } from './steps'

export function stepReducer(state: GameState, action: StepAction): GameState {
  switch (action.type) {
    case 'ACK_PAYROLL_NOTICE': {
      if (!state.payrollNotice) return state
      const next = { ...state }
      delete next.payrollNotice
      return next
    }

    case 'ACK_RESTRUCTURE': {
      if (!state.restructureNotice) return state
      const next = { ...state }
      delete next.restructureNotice
      return next
    }

    case 'ACK_CEREMONY': {
      const latest = state.career?.ceremonies.at(-1)
      if (!state.career || !latest || latest.year <= state.career.seen) return state
      return { ...state, career: { ...state.career, seen: latest.year } }
    }

    case 'SET_PROFILE': {
      const companyName = sanitizeName(action.companyName, COMPANY_NAME_MAX, DEFAULT_COMPANY_NAME)
      const founderName = sanitizeName(action.founderName, FOUNDER_NAME_MAX, DEFAULT_FOUNDER_NAME)
      const style: FounderStyle = FOUNDER_STYLES.includes(action.style) ? action.style : 'm'
      const skin: FounderSkin = FOUNDER_SKINS.includes(action.skin) ? action.skin : 1
      const { hair, hairstyle, outfit, glasses, pattern, top, brows, beard, scarf, frame, accessory } = action
      // Locked items (a Kaşe price or a higher floor) can be tried on in the creator but never kept.
      const look = withoutLocks(lookOf({ style, skin, hair, hairstyle, outfit, glasses, pattern, top, brows, beard, scarf, frame, accessory }), state.portfolio?.level ?? 1)
      const archetype = state.profile ? state.profile.archetype : FOUNDER_ARCHETYPE_IDS.find((id) => id === action.archetype)
      const next: GameState = { ...state, profile: { companyName, founderName, ...look, ...(archetype && { archetype }) } }
      return state.phase === 'offer' && state.month === 1
        ? withFeedback(next, 'success', 'PROFILE_SET', `${companyName} kuruldu. İlk müşterini seç ve sözleşmeyi imzala.`)
        : state.profile && (state.profile.companyName !== companyName || state.profile.founderName !== founderName)
        ? withFeedback(next, 'success', 'PROFILE_RENAMED', `İsimler güncellendi: ${companyName} · ${founderName}.`)
        : next
    }

    case 'SET_EMPLOYEE_LOOK': {
      const portfolio = state.portfolio
      const employee = portfolio?.employees.find((person) => person.id === action.employeeId)
      if (!portfolio || !employee) return rejected(state, 'NO_EMPLOYEE', 'Bu çalışan artık ekipte değil.')
      if (action.look !== null && !isLook(action.look)) return rejected(state, 'BAD_LOOK', 'Görünüm geçersiz.')
      // The body is the person's gender, which the incentive rules read: a new look keeps it.
      if (action.look !== null && action.look.style !== genderOf(employee)) return rejected(state, 'BODY_FIXED', 'Çalışanın beden tipi değiştirilemez; yalnızca görünüşü değişir.')
      const { look: _old, ...rest } = employee
      void _old
      const updated = action.look === null ? rest : { ...rest, look: withoutLocks(fitLook(action.look), portfolio.level) }
      return withFeedback({ ...state, portfolio: { ...portfolio, employees: portfolio.employees.map((person) => (person.id === employee.id ? updated : person)) } }, 'success', 'EMPLOYEE_LOOK', `${employee.name} yeni görünümüyle masasında.`)
    }

    case 'ACCEPT_OFFER':
    case 'OFFER_PREPAYMENT':
    case 'DROP_CLIENT':
    case 'HIRE_BULK':
    case 'HIRE_EMPLOYEE':
    case 'FIRE_EMPLOYEE':
    case 'READVERTISE':
    case 'UPGRADE_OFFICE':
    case 'SET_PROGRAM':
    case 'BUY_PERK':
    case 'BUY_PIECE':
    case 'BUY_COMPUTER':
    case 'COMPLETE_GEAR':
    case 'TRAIN':
    case 'PLAN_LEAVE':
    case 'SET_INSURANCE':
    case 'HAPPY_HOUR':
    case 'BUY_DECOR':
    case 'HIRE_STAFF':
    case 'DISMISS_STAFF':
    case 'PET_CAT':
    case 'HIRE_DEV':
    case 'FIRE_DEV':
    case 'START_PROGRAM':
    case 'START_MODULE':
    case 'BUY_LATE':
    case 'SET_BENEFIT':
    case 'BUY_CERTIFICATE':
    case 'SET_MARKETING':
    case 'BUY_DOCUMENT':
    case 'TAKE_LOAN':
    case 'REPAY_LOAN':
    case 'BUY_BUILDING':
    case 'SELL_BUILDING':
    case 'OPEN_BRANCH':
    case 'SET_MANAGER':
    case 'FIX_BRANCH':
    case 'SET_TEA':
    case 'SET_OVERTIME':
    case 'NEGOTIATE':
    case 'RENEW_CONTRACT':
    case 'OPEN_TABLE':
    case 'PLAY_CARD':
    case 'DECLINE_LEAD':
    case 'SUBMIT_TENDER':
    case 'FAIR_STAND':
    case 'SET_SALES':
    case 'WORK_WEEK':
    case 'RESOLVE_EVENT':
    case 'SET_DEPARTMENT':
    case 'ASSIGN_CLIENT':
    case 'AUTO_ASSIGN':
    case 'CLEAR_ASSIGN':
      return portfolioReducer(state, action)

    case 'SET_STARTER': {
      if (state.phase !== 'offer' || state.portfolio || state.month !== 1) return rejected(state, 'INVALID_PHASE', 'İlk müşteri yalnızca sözleşme kabul edilmeden önce seçilir.')
      if (!(STARTER_IDS as readonly string[]).includes(action.catalogId)) return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri başlangıç listesinde yok.')
      const picked = starterClient(action.catalogId)
      return {
        ...state,
        client: picked,
        payroll: { ...state.payroll, employeeName: `${picked.name} Çalışanı` },
        feedback: makeFeedback('info', 'STARTER_PICKED', `${picked.name} ilk müşterin olarak seçildi.`),
      }
    }

    case 'ACCEPT_CLIENT': {
      if (state.phase !== 'offer' || state.portfolio) {
        return rejected(state, 'INVALID_PHASE', 'Sözleşme şu anda kabul edilemez.')
      }
      // The guided payroll month is gone: the contract starts the real portfolio loop in February.
      const month = 2
      return withFeedback(
        {
          ...state,
          month,
          phase: 'week',
          monthStartingCash: state.cash,
          portfolio: createPortfolio(seedFromText(state.profile?.companyName ?? ''), month, state.cash, starterCatalogId(state.client.id), state.profile?.archetype),
        },
        'success',
        'CONTRACT_ACCEPTED',
        `${state.client.name} ile çalışmaya başladın. Haftalar kendiliğinden geçer; kararlarını istediğin an verebilirsin.`,
      )
    }

    case 'NEXT_MONTH':
      return state.portfolio ? nextMonth(state) : rejected(state, 'INVALID_PHASE', 'Önce ilk müşteriyi seçip sözleşmeyi kabul et.')

    default: {
      const unknown: never = action
      void unknown
      return state
    }
  }
}
