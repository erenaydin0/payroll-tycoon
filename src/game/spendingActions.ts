/**
 * The spending places of E5 (MOBIL_GECIS.md 4.13): benefits, certificates, the marketing budget and documents.
 * Reputation investments are late-game items (`BUY_LATE`), the opportunity card an event (`RESOLVE_EVENT`).
 *
 * Recurring choices (benefits, marketing) cost nothing now: `monthCosts` bills them at the close. One-off purchases
 * (certificates, documents) leave the cash at once and are one-offs of the month. Every effect starts with the week
 * in progress; a document counts from the next month.
 */
import { charge, tl } from './shared'
import { rejected, withFeedback, type GameAction, type GameState } from './state'
import { priceIndex } from '../inflation'
import { portfolioMonth, type Portfolio } from '../portfolio/model'
import {
  BENEFITS, BENEFIT_IDS, CERTIFICATES, CERT_IDS, DOCUMENTS, DOC_IDS, MARKETING_FLOOR, MARKETING_STEPS, MAX_MARKETING,
  benefitPrice, certPrice, docPrice, docRenewable, monthYearText, nextDocTerm, marketingPrice, type Benefits,
} from '../portfolio/spendingRules'

export type SpendingAction = Extract<GameAction, { type: 'SET_BENEFIT' | 'BUY_CERTIFICATE' | 'SET_MARKETING' | 'BUY_DOCUMENT' }>

export function spendingActions(state: GameState, pf: Portfolio, action: SpendingAction): GameState {
  const month = portfolioMonth(pf)
  const index = priceIndex(pf.seed, month)
  switch (action.type) {
    case 'SET_BENEFIT': {
      if (!(BENEFIT_IDS as readonly string[]).includes(action.benefit)) return rejected(state, 'UNKNOWN_BENEFIT', 'Böyle bir yan hak yok.')
      if (typeof action.on !== 'boolean') return rejected(state, 'BAD_BENEFIT', 'Geçersiz yan hak seçimi.')
      const spec = BENEFITS[action.benefit]
      if (pf.level < spec.floor) return rejected(state, 'LEVEL_REQUIRED', `${spec.label} için ${spec.floor}. seviye ofis gerekir.`)
      const running = pf.benefits?.[action.benefit] !== undefined
      if (action.on === running) return rejected(state, action.on ? 'BENEFIT_ON' : 'BENEFIT_OFF', action.on ? `${spec.label} zaten veriliyor.` : `${spec.label} zaten verilmiyor.`)
      if (action.on && pf.employees.length === 0) return rejected(state, 'NO_TEAM', 'Önce ekibini kur: yan haklar çalışanlara verilir.')
      const benefits: Benefits = { ...pf.benefits }
      if (action.on) benefits[action.benefit] = month
      else delete benefits[action.benefit]
      const next: Portfolio = { ...pf, benefits: Object.keys(benefits).length > 0 ? benefits : undefined }
      const bill = benefitPrice(action.benefit, index) * pf.employees.length
      return withFeedback({ ...state, portfolio: next }, 'success', 'BENEFIT_CHANGED', action.on
        ? `${spec.label} başladı: kişi başı ${tl(benefitPrice(action.benefit, index))}, ekip için aylık ${tl(bill)}. Etkisi altı ayda tam oturur.`
        : `${spec.label} kaldırıldı. Bu ay çalışılan haftalar yine faturalanır.`)
    }

    case 'BUY_CERTIFICATE': {
      if (!(CERT_IDS as readonly string[]).includes(action.cert)) return rejected(state, 'UNKNOWN_CERT', 'Böyle bir sertifika yok.')
      const spec = CERTIFICATES[action.cert]
      if (pf.level < spec.floor) return rejected(state, 'LEVEL_REQUIRED', `${spec.label} için ${spec.floor}. seviye ofis gerekir.`)
      const employee = pf.employees.find((e) => e.id === action.employeeId)
      if (!employee) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu kişi ekipte değil.')
      if (employee.certs?.includes(action.cert)) return rejected(state, 'CERT_OWNED', `${employee.name} bu sertifikayı zaten aldı.`)
      const cost = certPrice(action.cert, index)
      const cash = charge(state, cost)
      if (typeof cash !== 'number') return cash
      const certs = CERT_IDS.filter((id) => id === action.cert || employee.certs?.includes(id))
      return withFeedback(
        { ...state, cash, portfolio: { ...pf, oneOff: pf.oneOff + cost, employees: pf.employees.map((e) => (e.id === employee.id ? { ...e, certs } : e)) } },
        'success', 'CERT_BOUGHT', `${employee.name}: ${spec.label} alındı (${tl(cost)}).`,
      )
    }

    case 'SET_MARKETING': {
      const step = action.step
      if (!Number.isInteger(step) || step < 0 || step > MAX_MARKETING) return rejected(state, 'BAD_MARKETING', 'Geçersiz pazarlama bütçesi.')
      if (step > 0 && pf.level < MARKETING_FLOOR) return rejected(state, 'LEVEL_REQUIRED', `Pazarlama bütçesi ${MARKETING_FLOOR}. seviye ofiste açılır.`)
      if (step === (pf.marketing ?? 0)) return rejected(state, 'MARKETING_SAME', `Pazarlama bütçesi zaten "${MARKETING_STEPS[step].label}".`)
      return withFeedback({ ...state, portfolio: { ...pf, marketing: step > 0 ? step : undefined } }, 'success', 'MARKETING_CHANGED', step > 0
        ? `Pazarlama: ${MARKETING_STEPS[step].label}, aylık ${tl(marketingPrice(step, pf.level, index))}. Gelecek aydan her ay ${MARKETING_STEPS[step].offers} teklif daha gelir.`
        : 'Pazarlama bütçesi kapatıldı. Bu ay yine faturalanır.')
    }

    case 'BUY_DOCUMENT': {
      if (!(DOC_IDS as readonly string[]).includes(action.doc)) return rejected(state, 'UNKNOWN_DOCUMENT', 'Böyle bir belge yok.')
      const spec = DOCUMENTS[action.doc]
      if (pf.level < spec.floor) return rejected(state, 'LEVEL_REQUIRED', `${spec.label} için ${spec.floor}. seviye ofis gerekir.`)
      if (!docRenewable(pf.documents, action.doc, month)) return rejected(state, 'DOC_VALID', `${spec.label} ${monthYearText(pf.documents![action.doc]!.until)} sonuna kadar geçerli; son üç ayında yenilenebilir.`)
      const cost = docPrice(action.doc, pf.level, index)
      const cash = charge(state, cost)
      if (typeof cash !== 'number') return cash
      const term = nextDocTerm(pf.documents, action.doc, month)
      return withFeedback(
        { ...state, cash, portfolio: { ...pf, oneOff: pf.oneOff + cost, documents: { ...pf.documents, [action.doc]: term } } },
        'success', 'DOC_BOUGHT', `${spec.label} alındı (${tl(cost)}): ${monthYearText(term.from)} başından ${monthYearText(term.until)} sonuna kadar geçerli.`,
      )
    }
  }
}

