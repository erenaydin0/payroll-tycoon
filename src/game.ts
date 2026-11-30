/**
 * Payroll Tycoon - pure domain rules for the first payroll month.
 *
 * All money values are integer "smallest units" (100 units = 1 displayed unit).
 * Every exported operation is pure and returns JSON-safe data.
 */

export const PHASES = [
  'offer',
  'documents',
  'calculation',
  'approval',
  'collection',
  'report',
] as const

export type Phase = (typeof PHASES)[number]

export const CURRENCY = {
  code: 'TRY',
  name: 'TL',
  minorUnitsPerMajor: 100,
} as const

export const CLIENT = {
  id: 'client-mavi-firin',
  name: 'Mavi Fırın',
} as const

export const INVOICE_AMOUNT = 150_000
export const MONTHLY_RENT = 35_000
export const FOUNDER_MONTHLY_EXPENSE = 45_000
export const MONTHLY_EXPENSES = MONTHLY_RENT + FOUNDER_MONTHLY_EXPENSE
export const STARTING_CASH = 500_000

export const PAYROLL_EMPLOYEE_NAME = 'Mavi Fırın Çalışanı'

export const PAYROLL_WORKSHEET = {
  basePay: 300_000,
  bonus: 25_000,
  deductions: 40_000,
  net: 285_000,
} as const

export const DOCUMENT_ISSUES = [
  {
    id: 'missing-signature',
    label: 'Eksik imza',
    detail: 'Teslim formundaki imza alanı boş.',
  },
  {
    id: 'old-address',
    label: 'Eski adres',
    detail: 'Adres bilgisi bu dönem için güncellenmiş görünüyor.',
  },
  {
    id: 'missing-stamp',
    label: 'Eksik kaşe',
    detail: 'Kaşe bu dosyada zorunlu değil.',
  },
] as const

export type DocumentIssueId = (typeof DOCUMENT_ISSUES)[number]['id']
export const CORRECT_DOCUMENT_ISSUE_ID: DocumentIssueId = 'missing-signature'

export const CALCULATION_OPTIONS = [275_000, 285_000, 315_000] as const
export const CORRECT_NET = PAYROLL_WORKSHEET.net

export type FeedbackKind = 'info' | 'success' | 'warning' | 'error'

export interface GameFeedback {
  kind: FeedbackKind
  code: string
  message: string
}

export interface ClientInfo {
  id: string
  name: string
}

export interface Invoice {
  id: string
  amount: number
  paid: boolean
}

export interface PayrollWorksheet {
  basePay: number
  bonus: number
  deductions: number
  net: number
}

export interface PayrollCase {
  id: string
  employeeName: string
  worksheet: PayrollWorksheet
  documentIssue: DocumentIssueId | null
  calculatedNet: number | null
  approved: boolean
}

export interface MonthReport {
  month: number
  invoiceId: string
  payrollId: string
  income: number
  rentExpense: number
  founderExpense: number
  expenses: number
  net: number
  startingCash: number
  endingCash: number
}

export const FOUNDER_STYLES = ['m', 'f'] as const
export type FounderStyle = (typeof FOUNDER_STYLES)[number]
export const FOUNDER_SKINS = [1, 2, 3] as const
export type FounderSkin = (typeof FOUNDER_SKINS)[number]
export const COMPANY_NAME_MAX = 24
export const FOUNDER_NAME_MAX = 18
export const DEFAULT_COMPANY_NAME = 'Bordro Ofisi'
export const DEFAULT_FOUNDER_NAME = 'Kurucu'

/** Player-chosen identity. Cosmetic only: it never affects money or phase rules. */
export interface Profile {
  companyName: string
  founderName: string
  style: FounderStyle
  skin: FounderSkin
}

export interface GameState {
  profile?: Profile
  month: number
  phase: Phase
  cash: number
  monthStartingCash: number
  client: ClientInfo
  invoice: Invoice
  payroll: PayrollCase
  reports: MonthReport[]
  feedback: GameFeedback | null
}

export type GameAction =
  | {
      type: 'SET_PROFILE'
      companyName: string
      founderName: string
      style: FounderStyle
      skin: FounderSkin
    }
  | { type: 'ACCEPT_CLIENT' }
  | { type: 'CHECK_DOCUMENTS'; issueId: string }
  | { type: 'CALCULATE'; net: number }
  | { type: 'APPROVE_PAYROLL' }
  | { type: 'COLLECT_PAYMENT' }
  | { type: 'CLOSE_MONTH' }
  | { type: 'NEXT_MONTH' }

export type GameStateValidation =
  | { ok: true; state: GameState }
  | { ok: false; reason: string }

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
] as const

const PROFILE_KEYS = ['companyName', 'founderName', 'style', 'skin'] as const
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
const REPORT_KEYS = [
  'month',
  'invoiceId',
  'payrollId',
  'income',
  'rentExpense',
  'founderExpense',
  'expenses',
  'net',
  'startingCash',
  'endingCash',
] as const
const FEEDBACK_KEYS = ['kind', 'code', 'message'] as const
const FEEDBACK_KINDS: readonly FeedbackKind[] = [
  'info',
  'success',
  'warning',
  'error',
]

function invoiceIdForMonth(month: number): string {
  return `invoice-m${month}`
}

function payrollIdForMonth(month: number): string {
  return `payroll-m${month}`
}

function isSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

function safeAdd(left: number, right: number): number | null {
  const result = left + right
  return Number.isSafeInteger(result) ? result : null
}

function safeSubtract(left: number, right: number): number | null {
  const result = left - right
  return Number.isSafeInteger(result) ? result : null
}

function makeFeedback(
  kind: FeedbackKind,
  code: string,
  message: string,
): GameFeedback {
  return { kind, code, message }
}

function withFeedback(
  state: GameState,
  kind: FeedbackKind,
  code: string,
  message: string,
): GameState {
  return { ...state, feedback: makeFeedback(kind, code, message) }
}

function rejected(
  state: GameState,
  code: string,
  message: string,
  kind: FeedbackKind = 'warning',
): GameState {
  return withFeedback(state, kind, code, message)
}

function rejectedWrongAnswer(
  state: GameState,
  code: string,
  message: string,
): GameState {
  return withFeedback(state, 'error', code, message)
}

/** Trim, collapse whitespace, drop control characters and cap the length. */
export function sanitizeName(value: unknown, max: number, fallback: string): string {
  if (typeof value !== 'string') return fallback
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  const cut = Array.from(cleaned).slice(0, max).join('').trim()
  return cut.length > 0 ? cut : fallback
}

export function createInitialState(): GameState {
  return {
    month: 1,
    phase: 'offer',
    cash: STARTING_CASH,
    monthStartingCash: STARTING_CASH,
    client: { ...CLIENT },
    invoice: {
      id: invoiceIdForMonth(1),
      amount: INVOICE_AMOUNT,
      paid: false,
    },
    payroll: {
      id: payrollIdForMonth(1),
      employeeName: PAYROLL_EMPLOYEE_NAME,
      worksheet: { ...PAYROLL_WORKSHEET },
      documentIssue: null,
      calculatedNet: null,
      approved: false,
    },
    reports: [],
    feedback: makeFeedback(
      'info',
      'OFFER_READY',
      'Mavi Fırın teklifini incele ve sözleşmeyi kabul et.',
    ),
  }
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'SET_PROFILE': {
      const companyName = sanitizeName(action.companyName, COMPANY_NAME_MAX, DEFAULT_COMPANY_NAME)
      const founderName = sanitizeName(action.founderName, FOUNDER_NAME_MAX, DEFAULT_FOUNDER_NAME)
      const style: FounderStyle = FOUNDER_STYLES.includes(action.style) ? action.style : 'm'
      const skin: FounderSkin = FOUNDER_SKINS.includes(action.skin) ? action.skin : 1
      const next: GameState = { ...state, profile: { companyName, founderName, style, skin } }
      return state.phase === 'offer' && state.month === 1
        ? withFeedback(next, 'success', 'PROFILE_SET', `${companyName} kuruldu. ${CLIENT.name} teklifini incele ve sözleşmeyi kabul et.`)
        : next
    }

    case 'ACCEPT_CLIENT': {
      if (state.phase !== 'offer') {
        return rejected(
          state,
          'INVALID_PHASE',
          'Sözleşme şu anda kabul edilemez. Önce mevcut adımı tamamla.',
        )
      }
      return withFeedback(
        { ...state, phase: 'documents' },
        'success',
        'CONTRACT_ACCEPTED',
        'Mavi Fırın sözleşmesi kabul edildi. Evrak kontrolüne geç.',
      )
    }

    case 'CHECK_DOCUMENTS': {
      if (state.phase !== 'documents') {
        return rejected(
          state,
          'INVALID_PHASE',
          'Evrak kontrolü bu adımda yapılamaz. Önce mevcut adımı tamamla.',
        )
      }
      if (typeof action.issueId !== 'string' || action.issueId.length === 0) {
        return rejectedWrongAnswer(
          state,
          'INVALID_PAYLOAD',
          'Geçersiz evrak seçimi. Eksik imza alanını kontrol et.',
        )
      }
      if (action.issueId !== CORRECT_DOCUMENT_ISSUE_ID) {
        return rejectedWrongAnswer(
          state,
          'WRONG_DOCUMENT',
          'Seçilen sorun bu dosyada yok. Teslim formundaki eksik imzayı kontrol et.',
        )
      }
      return withFeedback(
        {
          ...state,
          phase: 'calculation',
          payroll: {
            ...state.payroll,
            documentIssue: CORRECT_DOCUMENT_ISSUE_ID,
          },
        },
        'success',
        'DOCUMENTS_CHECKED',
        'Eksik imza bulundu ve düzeltildi. Hesap fişine geç.',
      )
    }

    case 'CALCULATE': {
      if (state.phase !== 'calculation') {
        return rejected(
          state,
          'INVALID_PHASE',
          'Hesap fişi bu adımda doldurulamaz. Önce mevcut adımı tamamla.',
        )
      }
      if (!isSafeInteger(action.net)) {
        return rejectedWrongAnswer(
          state,
          'INVALID_PAYLOAD',
          'Geçersiz net tutar. Tam sayı bir tutar seç.',
        )
      }
      if (action.net !== CORRECT_NET) {
        return rejectedWrongAnswer(
          state,
          'WRONG_CALCULATION',
          'Net tutar yanlış. Temel ücret + ek ödeme - kesinti hesabını yeniden kontrol et.',
        )
      }
      return withFeedback(
        {
          ...state,
          phase: 'approval',
          payroll: { ...state.payroll, calculatedNet: CORRECT_NET },
        },
        'success',
        'CALCULATION_CORRECT',
        'Net 2.850,00 TL doğru. Teslim onayına geç.',
      )
    }

    case 'APPROVE_PAYROLL': {
      if (state.phase !== 'approval') {
        return rejected(
          state,
          'INVALID_PHASE',
          'Teslim onayı bu adımda verilemez. Önce mevcut adımı tamamla.',
        )
      }
      return withFeedback(
        {
          ...state,
          phase: 'collection',
          payroll: { ...state.payroll, approved: true },
        },
        'success',
        'PAYROLL_APPROVED',
        'Bordro teslim edildi. Şimdi Mavi Fırın faturasını tahsil et.',
      )
    }

    case 'COLLECT_PAYMENT': {
      if (state.phase !== 'collection') {
        return rejected(
          state,
          'INVALID_PHASE',
          'Tahsilat bu adımda yapılamaz. Önce onay aşamasını tamamla.',
        )
      }
      if (state.invoice.paid) {
        return rejected(
          state,
          'ALREADY_PAID',
          'Fatura zaten tahsil edildi; ikinci kez para eklenmez.',
        )
      }
      if (state.cash !== state.monthStartingCash) {
        return rejected(
          state,
          'CASH_MISMATCH',
          'Kasa tutarı ay başıyla uyuşmuyor. Kayıt doğrulanmalı.',
        )
      }
      const collectedCash = safeAdd(
        state.monthStartingCash,
        state.invoice.amount,
      )
      if (collectedCash === null) {
        return rejected(
          state,
          'AMOUNT_OVERFLOW',
          'Tutar güvenli sayı sınırını aşıyor; tahsilat uygulanmadı.',
        )
      }
      return withFeedback(
        {
          ...state,
          cash: collectedCash,
          invoice: { ...state.invoice, paid: true },
        },
        'success',
        'PAYMENT_COLLECTED',
        'Fatura tahsil edildi. Şimdi ayı kapatabilirsin.',
      )
    }

    case 'CLOSE_MONTH': {
      if (state.phase === 'report') {
        return rejected(
          state,
          'ALREADY_CLOSED',
          'Bu ay zaten kapatıldı; giderler yeniden düşülmez.',
        )
      }
      if (state.phase !== 'collection') {
        return rejected(
          state,
          'INVALID_PHASE',
          'Ay kapanışı için tahsil edilmiş fatura gerekir.',
        )
      }
      if (state.reports.some((report) => report.month === state.month)) {
        return rejected(
          state,
          'ALREADY_CLOSED',
          'Bu ayın raporu zaten var; giderler yeniden düşülmez.',
        )
      }
      if (!state.invoice.paid) {
        return rejected(
          state,
          'PAYMENT_REQUIRED',
          'Ayı kapatmadan önce faturayı tahsil et.',
        )
      }
      const collectedCash = safeAdd(
        state.monthStartingCash,
        state.invoice.amount,
      )
      if (collectedCash === null) {
        return rejected(
          state,
          'AMOUNT_OVERFLOW',
          'Tutar güvenli sayı sınırını aşıyor; kapanış uygulanmadı.',
        )
      }
      if (state.cash !== collectedCash) {
        return rejected(
          state,
          'CASH_MISMATCH',
          'Kasa tutarı beklenen tahsilatla uyuşmuyor. Kayıt doğrulanmalı.',
        )
      }
      const net = safeSubtract(state.invoice.amount, MONTHLY_EXPENSES)
      const endingCash = safeSubtract(state.cash, MONTHLY_EXPENSES)
      if (net === null || endingCash === null) {
        return rejected(
          state,
          'AMOUNT_OVERFLOW',
          'Tutar güvenli sayı sınırını aşıyor; kapanış uygulanmadı.',
        )
      }
      const report: MonthReport = {
        month: state.month,
        invoiceId: state.invoice.id,
        payrollId: state.payroll.id,
        income: state.invoice.amount,
        rentExpense: MONTHLY_RENT,
        founderExpense: FOUNDER_MONTHLY_EXPENSE,
        expenses: MONTHLY_EXPENSES,
        net,
        startingCash: state.monthStartingCash,
        endingCash,
      }
      return withFeedback(
        {
          ...state,
          phase: 'report',
          cash: endingCash,
          reports: [...state.reports, report],
        },
        'success',
        'MONTH_CLOSED',
        'Ay kapatıldı. Kira ve kurucu gideri bir kez düşüldü.',
      )
    }

    case 'NEXT_MONTH': {
      if (state.phase !== 'report') {
        return rejected(
          state,
          'INVALID_PHASE',
          'Sonraki aya yalnızca kapanmış ay raporundan geçilir.',
        )
      }
      if (!state.reports.some((report) => report.month === state.month)) {
        return rejected(
          state,
          'REPORT_REQUIRED',
          'Bu ayın kapanış raporu bulunamadı; sonraki aya geçilemez.',
        )
      }
      const nextMonth = safeAdd(state.month, 1)
      if (nextMonth === null || nextMonth < 1) {
        return rejected(
          state,
          'MONTH_OVERFLOW',
          'Dönem sınırı aşıldı; sonraki ay başlatılamadı.',
        )
      }
      return withFeedback(
        {
          ...state,
          month: nextMonth,
          phase: 'offer',
          cash: state.cash,
          monthStartingCash: state.cash,
          client: { ...state.client },
          invoice: {
            id: invoiceIdForMonth(nextMonth),
            amount: INVOICE_AMOUNT,
            paid: false,
          },
          payroll: {
            id: payrollIdForMonth(nextMonth),
            employeeName: PAYROLL_EMPLOYEE_NAME,
            worksheet: { ...PAYROLL_WORKSHEET },
            documentIssue: null,
            calculatedNet: null,
            approved: false,
          },
          reports: [...state.reports],
        },
        'info',
        'NEXT_MONTH_STARTED',
        `Dönem ${nextMonth} başladı. Yeni Mavi Fırın dosyasını incele.`,
      )
    }

    default:
      return state
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasExactKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  const actual = Object.keys(value)
  return (
    actual.length === keys.length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(value, key))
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
  // `profile` is optional so saves from before the setup screen stay valid.
  const hasProfile = Object.prototype.hasOwnProperty.call(value, 'profile')
  const core = hasProfile
    ? Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'profile'))
    : value
  if (!hasExactKeys(core, GAME_STATE_KEYS)) {
    return invalid('Oyun durumu beklenen alanlara sahip değil.')
  }
  if (hasProfile) {
    const profile = value.profile
    if (
      !isPlainObject(profile) ||
      !hasExactKeys(profile, PROFILE_KEYS) ||
      typeof profile.companyName !== 'string' ||
      profile.companyName.length === 0 ||
      Array.from(profile.companyName).length > COMPANY_NAME_MAX ||
      typeof profile.founderName !== 'string' ||
      profile.founderName.length === 0 ||
      Array.from(profile.founderName).length > FOUNDER_NAME_MAX ||
      !FOUNDER_STYLES.includes(profile.style as FounderStyle) ||
      !FOUNDER_SKINS.includes(profile.skin as FounderSkin)
    ) {
      return invalid('Şirket veya kurucu bilgisi geçersiz.')
    }
  }
  if (!isSafeInteger(value.month) || value.month < 1) {
    return invalid('Ay bilgisi geçerli bir pozitif tam sayı değil.')
  }
  if (
    typeof value.phase !== 'string' ||
    !PHASES.includes(value.phase as Phase)
  ) {
    return invalid('Oyun aşaması geçersiz.')
  }
  if (!isSafeInteger(value.cash)) {
    return invalid('Kasa tutarı güvenli bir tam sayı değil.')
  }
  if (!isSafeInteger(value.monthStartingCash)) {
    return invalid('Ay başı kasa tutarı güvenli bir tam sayı değil.')
  }

  if (
    !isPlainObject(value.client) ||
    !hasExactKeys(value.client, CLIENT_KEYS) ||
    value.client.id !== CLIENT.id ||
    value.client.name !== CLIENT.name
  ) {
    return invalid('Müşteri bilgisi geçersiz.')
  }

  const month = value.month
  const phase = value.phase as Phase

  if (
    !isPlainObject(value.invoice) ||
    !hasExactKeys(value.invoice, INVOICE_KEYS)
  ) {
    return invalid('Fatura bilgisi geçersiz.')
  }
  const invoice = value.invoice
  if (
    invoice.id !== invoiceIdForMonth(month) ||
    invoice.amount !== INVOICE_AMOUNT ||
    typeof invoice.paid !== 'boolean'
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
    payroll.id !== payrollIdForMonth(month) ||
    payroll.employeeName !== PAYROLL_EMPLOYEE_NAME ||
    typeof payroll.approved !== 'boolean'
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
  if (
    payroll.documentIssue !== null &&
    payroll.documentIssue !== CORRECT_DOCUMENT_ISSUE_ID
  ) {
    return invalid('Evrak sorunu seçimi geçersiz.')
  }
  if (
    payroll.calculatedNet !== null &&
    payroll.calculatedNet !== CORRECT_NET
  ) {
    return invalid('Bordro net tutarı geçersiz.')
  }

  if (value.feedback !== null) {
    if (
      !isPlainObject(value.feedback) ||
      !hasExactKeys(value.feedback, FEEDBACK_KEYS) ||
      typeof value.feedback.kind !== 'string' ||
      !FEEDBACK_KINDS.includes(value.feedback.kind as FeedbackKind) ||
      typeof value.feedback.code !== 'string' ||
      value.feedback.code.length === 0 ||
      typeof value.feedback.message !== 'string' ||
      value.feedback.message.length === 0
    ) {
      return invalid('Oyun geri bildirimi geçersiz.')
    }
  }

  const documentDone =
    payroll.documentIssue === CORRECT_DOCUMENT_ISSUE_ID
  const calculationDone = payroll.calculatedNet === CORRECT_NET
  const approved = payroll.approved === true
  const paid = invoice.paid === true

  switch (phase) {
    case 'offer':
    case 'documents': {
      if (
        payroll.documentIssue !== null ||
        payroll.calculatedNet !== null ||
        approved ||
        paid
      ) {
        return invalid('Teklif veya evrak aşamasındaki görev durumu tutarsız.')
      }
      break
    }
    case 'calculation': {
      if (
        !documentDone ||
        payroll.calculatedNet !== null ||
        approved ||
        paid
      ) {
        return invalid('Hesaplama aşamasındaki görev durumu tutarsız.')
      }
      break
    }
    case 'approval': {
      if (!documentDone || !calculationDone || approved || paid) {
        return invalid('Onay aşamasındaki görev durumu tutarsız.')
      }
      break
    }
    case 'collection': {
      if (!documentDone || !calculationDone || !approved) {
        return invalid('Tahsilat aşamasındaki görev durumu tutarsız.')
      }
      break
    }
    case 'report': {
      if (!documentDone || !calculationDone || !approved || !paid) {
        return invalid('Rapor aşamasındaki görev durumu tutarsız.')
      }
      break
    }
  }

  if (!Array.isArray(value.reports)) {
    return invalid('Dönem raporları bir dizi değil.')
  }
  const expectedReportCount = phase === 'report' ? month : month - 1
  if (value.reports.length !== expectedReportCount) {
    return invalid('Dönem raporu sayısı aşama veya ay ile uyuşmuyor.')
  }

  let previousEndingCash: number | null = null
  for (let index = 0; index < value.reports.length; index += 1) {
    const rawReport: unknown = value.reports[index]
    if (
      !isPlainObject(rawReport) ||
      !hasExactKeys(rawReport, REPORT_KEYS)
    ) {
      return invalid('Dönem raporu alanları geçersiz.')
    }
    const reportMonth = index + 1
    if (
      rawReport.month !== reportMonth ||
      rawReport.invoiceId !== invoiceIdForMonth(reportMonth) ||
      rawReport.payrollId !== payrollIdForMonth(reportMonth)
    ) {
      return invalid('Dönem raporu kimlikleri geçersiz.')
    }
    if (
      rawReport.income !== INVOICE_AMOUNT ||
      rawReport.rentExpense !== MONTHLY_RENT ||
      rawReport.founderExpense !== FOUNDER_MONTHLY_EXPENSE ||
      rawReport.expenses !== MONTHLY_EXPENSES ||
      rawReport.net !== INVOICE_AMOUNT - MONTHLY_EXPENSES
    ) {
      return invalid('Dönem raporu gelir veya gider tutarları geçersiz.')
    }
    if (
      !isSafeInteger(rawReport.startingCash) ||
      !isSafeInteger(rawReport.endingCash)
    ) {
      return invalid('Dönem raporu kasa tutarları güvenli değil.')
    }
    if (
      previousEndingCash !== null &&
      rawReport.startingCash !== previousEndingCash
    ) {
      return invalid('Dönem raporu kasa zinciri kopuk.')
    }
    const expectedEnding = safeAdd(
      rawReport.startingCash,
      rawReport.net,
    )
    if (expectedEnding === null || rawReport.endingCash !== expectedEnding) {
      return invalid('Dönem raporu kasa aritmetiği tutarsız.')
    }
    previousEndingCash = rawReport.endingCash
  }

  if (phase === 'report') {
    // The current month's report is already in the list. It carries the
    // current month's starting cash, while previousEndingCash is its ending
    // cash. Do not compare those two different amounts.
    const currentReport = value.reports[value.reports.length - 1]
    if (value.monthStartingCash !== currentReport.startingCash) {
      return invalid('Ay başı kasa tutarı kapanış raporuyla uyuşmuyor.')
    }
    if (value.cash !== currentReport.endingCash) {
      return invalid('Kapanmış ayın kasası raporla uyuşmuyor.')
    }
  } else {
    if (
      previousEndingCash !== null &&
      value.monthStartingCash !== previousEndingCash
    ) {
      return invalid('Ay başı kasa tutarı önceki raporla uyuşmuyor.')
    }
    if (phase === 'collection' && paid) {
      const expectedCash = safeAdd(value.monthStartingCash, INVOICE_AMOUNT)
      if (expectedCash === null || value.cash !== expectedCash) {
        return invalid('Tahsil edilmiş faturanın kasa tutarı tutarsız.')
      }
    } else if (value.cash !== value.monthStartingCash) {
      return invalid('Kasa tutarı ay başı tutarıyla uyuşmuyor.')
    }
  }

  return { ok: true, state: value as unknown as GameState }
}

/**
 * Small display helper. 570000 -> "5.700,00 TL".
 */
export function formatMoney(minorUnits: number): string {
  if (!Number.isSafeInteger(minorUnits)) {
    return 'Geçersiz tutar'
  }
  const sign = minorUnits < 0 ? '-' : ''
  const absolute = Math.abs(minorUnits)
  const major = Math.floor(absolute / CURRENCY.minorUnitsPerMajor)
  const minor = absolute % CURRENCY.minorUnitsPerMajor
  const grouped = String(major).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}${grouped},${String(minor).padStart(2, '0')} ${CURRENCY.name}`
}
