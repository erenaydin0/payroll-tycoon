/**
 * Credit and building actions (E4, MOBIL_GECIS.md 4.15 and 4.8). A loan's money and an early repayment move the cash
 * at once and are booked as the month's credit flow (`creditFlow`); interest and instalments come at the close.
 * The overdraft (KMH) has no action: the close uses it by itself while the "KMH kullan" order is on.
 */
import { charge, spend, tl } from './shared'
import { rejected, safeAdd, withFeedback, type GameAction, type GameState } from './state'
import type { Portfolio } from '../portfolio/model'
import {
  BUILDING_FEE_PERCENT, DOWN_PAYMENT_PERCENT, NO_FLOW, PRODUCTS, annuity, buildingFee, buildingSale, buildingValue, creditOf,
  isBuildingFloor, kobiLimit, kosgebAmount, kosgebApproved, kosgebNext, minLoan, newLoan, ownedBuilding, productRate,
  type CreditFlow, type LoanProduct,
} from '../portfolio/creditRules'
import { monthYearText } from '../portfolio/spendingRules'
import { policyRate } from '../bank'
import { yearOf } from '../inflation'
import { buildingCashPrice } from '../prices'

export type CreditAction = Extract<GameAction, { type: 'TAKE_LOAN' | 'REPAY_LOAN' | 'BUY_BUILDING' | 'SELL_BUILDING' }>

const flowOf = (pf: Portfolio, change: Partial<CreditFlow>): CreditFlow => {
  const flow = pf.creditFlow ?? NO_FLOW
  return { drawn: flow.drawn + (change.drawn ?? 0), repaid: flow.repaid + (change.repaid ?? 0), property: flow.property + (change.property ?? 0) }
}

/** Sells the building the company sits in: the investment loans are paid off from the price, the rest is cash. */
export function sellBuilding(pf: Portfolio, month: number): { portfolio: Portfolio; cashIn: number; text: string } | null {
  const building = ownedBuilding(pf)
  if (!building) return null
  const credit = creditOf(pf)
  const proceeds = buildingSale(pf.seed, month, building.level)
  let left = proceeds
  const loans = credit.loans.flatMap((loan) => {
    if (loan.product !== 'invest') return [loan]
    const paid = Math.min(loan.balance, left)
    left -= paid
    return paid === loan.balance ? [] : [{ ...loan, balance: loan.balance - paid, instalment: annuity(loan.balance - paid, loan.rate, loan.months) }]
  })
  const repaid = proceeds - left
  const { building: _sold, ...rest } = credit
  return {
    cashIn: left,
    portfolio: { ...pf, credit: { ...rest, loans }, creditFlow: flowOf(pf, { property: -proceeds, repaid }) },
    text: `Bina ${tl(proceeds)} karşılığında satıldı${repaid > 0 ? `, yatırım kredisinin ${tl(repaid)} kalanı kapandı` : ''}. Kasaya ${tl(left)} girdi.`,
  }
}

export function creditActions(state: GameState, pf: Portfolio, action: CreditAction): GameState {
  const month = state.month
  const credit = creditOf(pf)
  const restructured = (pf.restructuring?.debt ?? 0) > 0
  switch (action.type) {
    case 'TAKE_LOAN': {
      const product = action.product as string
      if (product === 'kmh') return rejected(state, 'KMH_AUTOMATIC', 'Esnek hesap kendiliğinden çalışır; Talimatlar\'dan açılıp kapanır.')
      if (product === 'invest') return rejected(state, 'INVEST_FOR_BUILDING', 'Yatırım kredisi bina satın alırken verilir.')
      if (product !== 'kobi' && product !== 'kosgeb') return rejected(state, 'UNKNOWN_PRODUCT', 'Böyle bir kredi yok.')
      const spec = PRODUCTS[product]
      if (restructured) return rejected(state, 'RESTRUCTURING', 'Yeniden yapılandırma borcu bitmeden yeni kredi verilmez.')
      if (pf.level < spec.floor) return rejected(state, 'LEVEL_REQUIRED', `${spec.label} ${spec.floor}. kattan itibaren verilir.`)
      if (pf.level > spec.maxFloor) return rejected(state, 'LEVEL_TOO_HIGH', `${spec.label} yalnızca küçük işletmelere verilir (${spec.floor}–${spec.maxFloor}. kat).`)
      if (credit.score < spec.minScore) return rejected(state, 'SCORE_TOO_LOW', `${spec.label} için kredi notu en az ${spec.minScore} olmalı (şimdi ${credit.score}).`)
      const amount = action.amount
      if (!Number.isSafeInteger(amount) || amount < minLoan(pf.seed, month)) return rejected(state, 'BAD_AMOUNT', `Kredi tutarı en az ${tl(minLoan(pf.seed, month))} olmalı.`)
      let months = action.months ?? spec.terms[0]
      if (product === 'kobi') {
        if (!spec.terms.includes(months)) return rejected(state, 'BAD_TERM', `Vade ${spec.terms.join(', ')} ay olabilir.`)
        const limit = kobiLimit(pf)
        if (amount > limit) return rejected(state, 'OVER_LIMIT', limit > 0 ? `KOBİ kredisi limitin ${tl(limit)}.` : 'KOBİ kredisi limitin dolu.')
      } else {
        months = spec.terms[0]
        if (credit.loans.some((loan) => loan.product === 'kosgeb')) return rejected(state, 'KOSGEB_OPEN', 'Açık bir KOSGEB desteğin var; bitmeden yenisine başvurulmaz.')
        if (month < kosgebNext(credit)) return rejected(state, 'KOSGEB_WAIT', `KOSGEB'e yılda bir başvurulur: sıradaki başvuru ${monthYearText(kosgebNext(credit))}.`)
        if (amount > kosgebAmount(pf.seed, month)) return rejected(state, 'OVER_LIMIT', `KOSGEB desteği en çok ${tl(kosgebAmount(pf.seed, month))}.`)
        if (!kosgebApproved(pf.seed, month, pf.reputation)) {
          return withFeedback({ ...state, portfolio: { ...pf, credit: { ...credit, kosgebAt: month } } }, 'warning', 'KOSGEB_DECLINED',
            `KOSGEB başvurusu bu yıl onaylanmadı. Onay şansı itibarla artar; sıradaki başvuru ${monthYearText(month + 12)}.`)
        }
      }
      const cash = safeAdd(state.cash, amount)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      const rate = productRate(pf, month, product)
      const loan = newLoan(credit, product as LoanProduct, month, amount, months, rate)
      const next: Portfolio = {
        ...pf,
        credit: { ...credit, loans: [...credit.loans, loan], next: credit.next + 1, ...(product === 'kosgeb' && { kosgebAt: month }) },
        creditFlow: flowOf(pf, { drawn: amount }),
      }
      return withFeedback({ ...state, cash, portfolio: next }, 'success', 'LOAN_TAKEN', product === 'kosgeb'
        ? `KOSGEB desteği onaylandı: ${tl(amount)} kasada. ${loan.grace} ay ödemesiz, sonra ${loan.months} ay ${tl(loan.instalment)}, faizsiz.`
        : `${spec.label}: ${tl(amount)} kasada. ${months} ay boyunca ay sonunda ${tl(loan.instalment)} taksit (yıllık %${(rate / 100).toFixed(1)}).`)
    }

    case 'REPAY_LOAN': {
      const loan = credit.loans.find((item) => item.id === action.loanId)
      if (!loan) return rejected(state, 'UNKNOWN_LOAN', 'Böyle bir kredi yok.')
      const amount = action.amount ?? loan.balance
      if (!Number.isSafeInteger(amount) || amount <= 0 || amount > loan.balance) return rejected(state, 'BAD_AMOUNT', `Ödeme 1 kuruş ile ${tl(loan.balance)} arasında olmalı.`)
      const cash = spend(state, amount)
      if (typeof cash === 'string') return rejected(state, cash, cash === 'INSUFFICIENT_CASH' ? `Kasada ${tl(amount)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      const balance = loan.balance - amount
      // A partial payment keeps the term and lowers the instalment.
      const loans = balance === 0 ? credit.loans.filter((item) => item !== loan)
        : credit.loans.map((item) => item === loan ? { ...loan, balance, instalment: annuity(balance, loan.rate, loan.months) } : item)
      const label = PRODUCTS[loan.product].label
      return withFeedback({ ...state, cash, portfolio: { ...pf, credit: { ...credit, loans }, creditFlow: flowOf(pf, { repaid: amount }) } }, 'success', 'LOAN_REPAID',
        balance === 0 ? `${label} kapandı (${tl(amount)}).` : `${label}: ${tl(amount)} erken ödendi; kalan ${tl(balance)}, yeni taksit ${tl(annuity(balance, loan.rate, loan.months))}.`)
    }

    case 'BUY_BUILDING': {
      const level = pf.level
      if (!isBuildingFloor(level)) return rejected(state, 'LEVEL_REQUIRED', 'Ofis binası 4. ve 5. katta satın alınır.')
      if (ownedBuilding(pf)) return rejected(state, 'BUILDING_OWNED', 'Bu bina zaten senin.')
      if (action.financing !== 'loan' && action.financing !== 'cash') return rejected(state, 'BAD_FINANCING', 'Ödeme şekli geçersiz.')
      const loanBacked = action.financing === 'loan'
      if (loanBacked && restructured) return rejected(state, 'RESTRUCTURING', 'Yeniden yapılandırma borcu bitmeden yatırım kredisi verilmez.')
      if (loanBacked && credit.score < PRODUCTS.invest.minScore) return rejected(state, 'SCORE_TOO_LOW', `Yatırım kredisi için kredi notu en az ${PRODUCTS.invest.minScore} olmalı (şimdi ${credit.score}).`)
      const price = buildingValue(pf.seed, month, level)
      const fee = buildingFee(price)
      const cost = buildingCashPrice(pf, month, level, action.financing)
      const own = cost - fee
      const cash = charge(state, cost)
      if (typeof cash !== 'number') return cash
      const floating = loanBacked && action.floating === true
      const rate = productRate(pf, month, 'invest', floating)
      // A floating loan keeps its spread over the policy rate; its rate follows every January.
      const loan = loanBacked ? newLoan(credit, 'invest', month, price - own, PRODUCTS.invest.terms[0], rate, floating ? rate - policyRate(pf.seed, yearOf(month)) * 100 : undefined) : null
      const next: Portfolio = {
        ...pf,
        oneOff: pf.oneOff + fee,
        credit: { ...credit, building: { level, since: month, price }, ...(loan && { loans: [...credit.loans, loan], next: credit.next + 1 }) },
        creditFlow: flowOf(pf, { property: own }),
      }
      return withFeedback({ ...state, cash, portfolio: next }, 'success', 'BUILDING_BOUGHT', loan
        ? `Bina alındı: ${tl(price)}. Peşinat %${DOWN_PAYMENT_PERCENT} (${tl(own)}) ve tapu masrafı %${BUILDING_FEE_PERCENT} (${tl(fee)}) kasadan; kalan ${tl(loan.amount)} ${loan.months} ay ${tl(loan.instalment)} taksitle (${floating ? 'değişken' : 'sabit'} faiz, yıllık %${(rate / 100).toFixed(1)}). Kira bu aydan kalktı.`
        : `Bina peşin alındı: ${tl(price)} ve tapu masrafı ${tl(fee)}. Kira bu aydan kalktı.`)
    }

    case 'SELL_BUILDING': {
      const sold = sellBuilding(pf, month)
      if (!sold) return rejected(state, 'NO_BUILDING', 'Satılacak bir bina yok.')
      const cash = safeAdd(state.cash, sold.cashIn)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback({ ...state, cash, portfolio: sold.portfolio }, 'success', 'BUILDING_SOLD', `${sold.text} Kira bu aydan yeniden ödenir.`)
    }
  }
}
