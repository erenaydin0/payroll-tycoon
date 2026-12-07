/** The top-level game reducer: profile, starter pick, contract and month change. */
import { calendarNote, monthName } from '../calendar'
import { FOUNDER_ARCHETYPE_IDS } from '../management'
import { rollEvent } from '../eventRules'
import { portfolioReducer } from './portfolioActions'
import { COMPANY_NAME_MAX, DEFAULT_COMPANY_NAME, DEFAULT_FOUNDER_NAME, FOUNDER_NAME_MAX, FOUNDER_SKINS, FOUNDER_STYLES, STARTER_IDS, makeFeedback, rejected, safeAdd, sanitizeName, starterCatalogId, starterClient, withFeedback, type FounderSkin, type FounderStyle, type GameAction, type GameState } from './state'
import { fitLook, isLook, lookOf, withoutLocks } from '../look'
import { createPortfolio, isBankrupt, startMonth } from '../portfolio/month'
import { seedFromText } from '../portfolio/random'

export function gameReducer(state: GameState, action: GameAction): GameState {
  if (action.type === 'ACK_PAYROLL_NOTICE') {
    if (!state.payrollNotice) return state
    const next = { ...state }
    delete next.payrollNotice
    return next
  }
  // Three month ends in a row in the red: the company is bankrupt and nothing more can be done but start again.
  if (state.portfolio && isBankrupt(state.portfolio)) return rejected(state, 'BANKRUPT', 'Şirket iflas etti. Yeni bir oyun başlatabilirsin.')
  switch (action.type) {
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
    case 'HIRE_TEKIN':
    case 'HIRE_DEV':
    case 'FIRE_DEV':
    case 'START_PROGRAM':
    case 'START_MODULE':
    case 'BUY_LATE':
    case 'OPEN_BRANCH':
    case 'SET_MANAGER':
    case 'FIX_BRANCH':
    case 'SET_TEA':
    case 'SET_OVERTIME':
    case 'NEGOTIATE':
    case 'RENEW_CONTRACT':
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
        `${state.client.name} ile çalışmaya başladın. Önce müşteri kartına bak, sonra “Bordroları hesapla”ya bas.`,
      )
    }

    case 'NEXT_MONTH': {
      if (state.portfolio) {
        if (state.phase !== 'monthReport') {
          return rejected(state, 'INVALID_PHASE', 'Sonraki aya yalnızca ay raporundan geçilir.')
        }
        const upcoming = safeAdd(state.month, 1)
        if (upcoming === null) {
          return rejected(state, 'MONTH_OVERFLOW', 'Dönem sınırı aşıldı; sonraki ay başlatılamadı.')
        }
        const started = startMonth(state.portfolio, upcoming, state.cash)
        // Month-start agenda card (month 4 is the scripted document-delay card, handled inside rollEvent).
        const monthPortfolio = { ...started.portfolio, event: rollEvent(started.portfolio, upcoming, 1) }
        const calendar = calendarNote(upcoming)
        return withFeedback(
          {
            ...state,
            month: upcoming,
            phase: 'week',
            monthStartingCash: state.cash,
            portfolio: monthPortfolio,
            payrollNotice: started.changes.length > 0 ? started.changes : undefined,
          },
          calendar ? 'warning' : 'info',
          'NEXT_MONTH_STARTED',
          calendar
            ? `${monthName(upcoming)}: ${calendar.title} · bu ay kapasite −%${Math.abs(calendar.capacityPercent)}, hata riski +${calendar.risk}.${monthPortfolio.event ? ' Ay başında bir olay kartı var.' : ''}`
            : `${upcoming}. ay başladı (${monthName(upcoming)}).${monthPortfolio.event ? ' Ay başında bir olay kartı var.' : ''} Teklifleri incele, sonra “Bordroları hesapla”ya bas.`,
        )
      }
      return rejected(state, 'INVALID_PHASE', 'Önce ilk müşteriyi seçip sözleşmeyi kabul et.')
    }

    default:
      return state
  }
}
