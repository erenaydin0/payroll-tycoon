/** Strict structural validation of a saved game state. */
import { COMPANY_NAME_MAX, FOUNDER_NAME_MAX, FOUNDER_SKINS, FOUNDER_STYLES, INVOICE_AMOUNT, PAYROLL_WORKSHEET, PHASES, PORTFOLIO_PHASES, STARTER_IDS, invoiceIdForMonth, payrollIdForMonth, starterCatalogId, starterClient, type FeedbackKind, type FounderSkin, type FounderStyle, type GameState, type GameStateValidation } from './state'
import { hasExactKeys, isInt, isPlainObject } from '../guards'
import { FOUNDER_ARCHETYPE_IDS } from '../management'
import { LOOK_V2_KEYS, isLookIndex } from '../look'
import { WEEKS_PER_MONTH } from '../portfolio/model'
import { NO_PREPAYMENT_CASH, PREPAY_MONTHS } from '../portfolio/prepayment'
import { catalogEntry, clientPayrollMax, payrollRange } from '../portfolio/catalog'
import { isContractAnniversary } from '../portfolio/renewal'
import { validatePortfolio } from '../portfolio/validate'
import { isValidRestructureNotice } from '../portfolio/restructuring'
import { flowNet } from '../portfolio/creditRules'
import { isValidCareer } from '../goals/career'
import { isValidClock } from './clock'
import { isValidOrders } from './orders'
import { isValidSummary } from './summary'

const GAME_STATE_KEYS = [
  'month',
  'phase',
  'cash',
  'monthStartingCash',
  'client',
  'invoice',
  'payroll',
  'reports',
  'feedback',
  'orders',
] as const

/** Optional top-level keys, each checked below. */
const OPTIONAL_KEYS: readonly string[] = ['profile', 'portfolio', 'payrollNotice', 'restructureNotice', 'clock', 'away', 'vip', 'career']

const PROFILE_KEYS = ['companyName', 'founderName', 'style', 'skin'] as const
const PROFILE_LOOK_KEYS = ['hair', 'outfit', 'glasses'] as const
const PROFILE_OPTIONAL_KEYS: readonly string[] = ['hairstyle', 'archetype', ...LOOK_V2_KEYS]

/** The four identity keys, plus either none or all of the first creator's keys; the later look parts are each optional. */
function hasProfileKeys(profile: Record<string, unknown>): boolean {
  const keys = Object.keys(profile)
  if (!PROFILE_KEYS.every((key) => keys.includes(key))) return false
  const extra = keys.filter((key) => !PROFILE_OPTIONAL_KEYS.includes(key) && !(PROFILE_KEYS as readonly string[]).includes(key))
  return extra.length === 0 || (extra.length === PROFILE_LOOK_KEYS.length && PROFILE_LOOK_KEYS.every((key) => extra.includes(key)))
}
const CLIENT_KEYS = ['id', 'name'] as const
const INVOICE_KEYS = ['id', 'amount', 'paid'] as const
const PAYROLL_KEYS = [
  'id',
  'employeeName',
  'worksheet',
  'documentIssue',
  'calculatedNet',
  'approved',
] as const
const WORKSHEET_KEYS = ['basePay', 'bonus', 'deductions', 'net'] as const
const FEEDBACK_KEYS = ['kind', 'code', 'message'] as const
const FEEDBACK_KINDS: readonly FeedbackKind[] = [
  'info',
  'success',
  'warning',
  'error',
]

function isValidFeedback(feedback: unknown): boolean {
  return (
    isPlainObject(feedback) &&
    hasExactKeys(feedback, FEEDBACK_KEYS) &&
    typeof feedback.kind === 'string' &&
    FEEDBACK_KINDS.includes(feedback.kind as FeedbackKind) &&
    typeof feedback.code === 'string' &&
    feedback.code.length > 0 &&
    typeof feedback.message === 'string' &&
    feedback.message.length > 0
  )
}

function invalid(reason: string): GameStateValidation {
  return { ok: false, reason }
}

/**
 * Strict structural validation for a domain state. It intentionally allows
 * negative cash when the report arithmetic is coherent: a loss is a valid
 * game state, not a corrupt save.
 */
export function validateGameState(value: unknown): GameStateValidation {
  if (!isPlainObject(value)) {
    return invalid('Oyun durumu beklenen alanlara sahip değil.')
  }
  // `profile` is optional: it only exists once the setup screen is done.
  const hasProfile = Object.prototype.hasOwnProperty.call(value, 'profile')
  const hasPortfolio = Object.prototype.hasOwnProperty.call(value, 'portfolio')
  const core = Object.fromEntries(
    Object.entries(value).filter(([key]) => !OPTIONAL_KEYS.includes(key)),
  )
  if (!hasExactKeys(core, GAME_STATE_KEYS)) {
    return invalid('Oyun durumu beklenen alanlara sahip değil.')
  }
  if (hasProfile) {
    const profile = value.profile
    if (
      !isPlainObject(profile) ||
      !hasProfileKeys(profile) ||
      typeof profile.companyName !== 'string' ||
      profile.companyName.length === 0 ||
      Array.from(profile.companyName).length > COMPANY_NAME_MAX ||
      typeof profile.founderName !== 'string' ||
      profile.founderName.length === 0 ||
      Array.from(profile.founderName).length > FOUNDER_NAME_MAX ||
      !FOUNDER_STYLES.includes(profile.style as FounderStyle) ||
      !FOUNDER_SKINS.includes(profile.skin as FounderSkin) ||
      (profile.archetype !== undefined && !FOUNDER_ARCHETYPE_IDS.some((id) => id === profile.archetype)) ||
      (profile.hair !== undefined && !isLookIndex.hair(profile.hair)) ||
      (profile.hairstyle !== undefined && !isLookIndex.hairstyle(profile.hairstyle)) ||
      (profile.outfit !== undefined && !isLookIndex.outfit(profile.outfit)) ||
      (profile.glasses !== undefined && typeof profile.glasses !== 'boolean') ||
      LOOK_V2_KEYS.some((key) => profile[key] !== undefined && !isLookIndex[key](profile[key]))
    ) {
      return invalid('Şirket veya kurucu bilgisi geçersiz.')
    }
  }
  if (!isInt(value.month) || value.month < 1) {
    return invalid('Ay bilgisi geçerli bir pozitif tam sayı değil.')
  }
  if (
    typeof value.phase !== 'string' ||
    !(hasPortfolio ? PORTFOLIO_PHASES : PHASES).includes(value.phase as never)
  ) {
    return invalid('Oyun aşaması geçersiz.')
  }
  if (!isInt(value.cash)) {
    return invalid('Kasa tutarı güvenli bir tam sayı değil.')
  }
  if (!isInt(value.monthStartingCash)) {
    return invalid('Ay başı kasa tutarı güvenli bir tam sayı değil.')
  }
  if (!isValidOrders(value.orders)) return invalid('Talimatlar geçersiz.')
  if (value.vip !== undefined && value.vip !== true) return invalid('VIP bilgisi geçersiz.')
  // The clock, the return summary and the restructuring notice belong to the portfolio game.
  if (value.clock !== undefined && (!hasPortfolio || !isValidClock(value.clock))) return invalid('Oyun saati geçersiz.')
  if (value.away !== undefined && (!hasPortfolio || !isValidSummary(value.away))) return invalid('Dönüş özeti geçersiz.')
  if (value.restructureNotice !== undefined && (!hasPortfolio || !isValidRestructureNotice(value.restructureNotice))) return invalid('Yeniden yapılandırma bildirimi geçersiz.')
  if (value.career !== undefined && (!hasPortfolio || !isValidCareer(value.career, value.month))) return invalid('Şirket kayıtları geçersiz.')
  if (value.payrollNotice !== undefined) {
    const changes = value.payrollNotice
    if (!hasPortfolio || !Array.isArray(changes) || changes.length === 0 || !changes.every((change) => {
      if (!isPlainObject(change) || !hasExactKeys(change, ['id', 'from', 'to']) || typeof change.id !== 'string') return false
      const entry = catalogEntry(change.id)
      return !!entry && [change.from, change.to].every((count) => isInt(count) && count >= payrollRange(entry).min && count <= clientPayrollMax(entry)) && change.from !== change.to
    }) || new Set(changes.map((change) => change.id)).size !== changes.length) return invalid('Bordro değişikliği bildirimi geçersiz.')
  }

  if (hasPortfolio) {
    if (
      !isPlainObject(value.client) ||
      !isPlainObject(value.invoice) ||
      !isPlainObject(value.payroll) ||
      !Array.isArray(value.reports)
    ) {
      return invalid('Portföy dönemindeki eski alanlar geçersiz.')
    }
    if (value.feedback !== null && !isValidFeedback(value.feedback)) {
      return invalid('Oyun geri bildirimi geçersiz.')
    }
    const checked = validatePortfolio(value.portfolio, value.month)
    if (!checked.ok) return invalid(checked.reason)
    const pf = checked.portfolio
    const month = value.month
    for (const client of pf.clients) {
      if (client.renewedAt !== undefined && (client.renewedAt > month || !isContractAnniversary(client, client.renewedAt))) return invalid('Sözleşme yenileme tarihi geçersiz.')
    }
    if (Object.values(pf.late.firms ?? {}).some((firm) => firm.lastOffer > month) || (pf.rivalOfferMonth ?? 0) > month || (pf.journey?.longest?.months ?? 0) > month) return invalid('Müşteri veya rakip kaydının ayı geçersiz.')
    for (const term of Object.values(pf.prepayments ?? {})) {
      if (term.started > month || (term.remaining > 0 && term.remaining !== PREPAY_MONTHS - (month - term.started) - Number(value.phase === 'monthReport'))) return invalid('Peşin ödeme dönemi geçersiz.')
    }
    if (value.phase === 'week') {
      const paidSum = pf.clients.reduce((sum, client) => sum + client.paid, 0)
      // Monthly service income is booked at closing; advances and refunds move cash immediately.
      const start = value.monthStartingCash as number
      const advance = pf.prepaymentCash ?? NO_PREPAYMENT_CASH
      // A claimed return bonus is paid at once and shown again in the month report.
      // Loans drawn or repaid and a building bought or sold move the cash at once (E4).
      if (paidSum !== pf.collected || value.cash !== start - pf.oneOff + advance.received - advance.refunded + (pf.windfall ?? 0) + flowNet(pf.creditFlow)) {
        return invalid('Kasa tutarı ay başı kasası ve haftalık tahsilatla uyuşmuyor.')
      }
    } else {
      const last = pf.history[pf.history.length - 1]
      if (
        !last ||
        last.month !== value.month ||
        pf.week !== WEEKS_PER_MONTH ||
        pf.collected !== last.income ||
        pf.event !== null ||
        value.cash !== last.endingCash ||
        value.monthStartingCash !== last.startingCash
      ) {
        return invalid('Ay raporu kasa tutarlarıyla uyuşmuyor.')
      }
    }
    return { ok: true, state: { ...value, portfolio: pf } as unknown as GameState }
  }

  if (
    !isPlainObject(value.client) ||
    !hasExactKeys(value.client, CLIENT_KEYS) ||
    !(STARTER_IDS as readonly string[]).includes(starterCatalogId(String(value.client.id))) ||
    value.client.id !== starterClient(starterCatalogId(String(value.client.id))).id ||
    value.client.name !== starterClient(starterCatalogId(String(value.client.id))).name
  ) {
    return invalid('Müşteri bilgisi geçersiz.')
  }

  if (
    !isPlainObject(value.invoice) ||
    !hasExactKeys(value.invoice, INVOICE_KEYS)
  ) {
    return invalid('Fatura bilgisi geçersiz.')
  }
  const invoice = value.invoice
  if (
    invoice.id !== invoiceIdForMonth(value.month) ||
    invoice.amount !== INVOICE_AMOUNT ||
    invoice.paid !== false
  ) {
    return invalid('Fatura kimliği, tutarı veya ödeme durumu geçersiz.')
  }

  if (
    !isPlainObject(value.payroll) ||
    !hasExactKeys(value.payroll, PAYROLL_KEYS)
  ) {
    return invalid('Bordro bilgisi geçersiz.')
  }
  const payroll = value.payroll
  if (
    payroll.id !== payrollIdForMonth(value.month) ||
    payroll.employeeName !== `${(value.client as { name: string }).name} Çalışanı` ||
    payroll.approved !== false
  ) {
    return invalid('Bordro kimliği veya onay durumu geçersiz.')
  }
  if (
    !isPlainObject(payroll.worksheet) ||
    !hasExactKeys(payroll.worksheet, WORKSHEET_KEYS)
  ) {
    return invalid('Bordro hesap fişi geçersiz.')
  }
  const worksheet = payroll.worksheet
  if (
    worksheet.basePay !== PAYROLL_WORKSHEET.basePay ||
    worksheet.bonus !== PAYROLL_WORKSHEET.bonus ||
    worksheet.deductions !== PAYROLL_WORKSHEET.deductions ||
    worksheet.net !== PAYROLL_WORKSHEET.net
  ) {
    return invalid('Bordro hesap fişi tutarları geçersiz.')
  }
  if (payroll.documentIssue !== null) {
    return invalid('Evrak sorunu seçimi geçersiz.')
  }
  if (payroll.calculatedNet !== null) {
    return invalid('Bordro net tutarı geçersiz.')
  }

  if (value.feedback !== null && !isValidFeedback(value.feedback)) {
    return invalid('Oyun geri bildirimi geçersiz.')
  }

  // Before the contract is signed there is no month history and no money has moved.
  if (value.month !== 1 || !Array.isArray(value.reports) || value.reports.length !== 0) {
    return invalid('Dönem raporu sayısı aşama veya ay ile uyuşmuyor.')
  }
  if (value.cash !== value.monthStartingCash) {
    return invalid('Kasa tutarı ay başı tutarıyla uyuşmuyor.')
  }

  return { ok: true, state: value as unknown as GameState }
}
