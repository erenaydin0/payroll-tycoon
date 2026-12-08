/** The words and groupings the spending screens read (src/game/spendingView.ts) over `spendingStatus`. */
import { describe, expect, it } from 'vitest'
import { grossSalary } from '../economy'
import { CLIENT_CATALOG, closeMonth, createPortfolio, newClient, type Employee, type OfficeLevel, type Portfolio } from '../portfolio'
import { feeDiscount } from '../portfolio/prepayment'
import { DOCUMENTS, discounted, docsRequired, monthYearText } from '../portfolio/spendingRules'
import { SPENDING_LINE_LABELS, spendingStatus } from '../portfolio/spending'
import { SPENDING_LINES } from './spendingLines'
import { atPrices } from '../testing/atPrices'
import { priceIndex } from '../inflation'
import { certificateSummary, clientDocTerms, documentViews, marketingView, namesText, sentence, opportunityText, paybackText, personCertificates, rowStateText, spendingPanel } from './spendingView'

const SEED = 7
const MONTH = 51

const person = (id: string, over: Partial<Employee> = {}): Employee => ({
  id, name: `Kişi ${id}`, archetype: 'steady', born: -300, capacity: 260, salary: grossSalary(3), tenure: 20, trainings: 0, trait: 'steady', morale: 70, level: 3,
  gear: { computer: 'new', pieces: {} }, ...over,
})

function office(level: OfficeLevel, over: Partial<Portfolio> = {}): Portfolio {
  const base = createPortfolio(SEED, MONTH - 1, 0)
  const report = { ...closeMonth(base, MONTH - 1, 0).report, month: MONTH - 1 }
  const employees = level === 1 ? [] : [person('e1'), person('e2')]
  return atPrices({ ...base, level, reputation: 60, tekin: level >= 2, employees, history: [report], week: 1, ...over }, MONTH)
}

/** A client of the catalogue whose size asks for `doc`. */
const askingFor = (doc: 'kvkk' | 'iso') => CLIENT_CATALOG.find((e) => docsRequired(e.payrolls).includes(doc))!

describe('paybackText and rowStateText', () => {
  it('says what a payback is, and that a missing one means no direct return', () => {
    expect(paybackText(6)).toBe('~6 ayda kendini öder')
    expect(paybackText(7.5)).toBe('~7,5 ayda kendini öder')
    expect(paybackText(null)).toBe('Doğrudan geri dönüş yok')
  })

  it('names the floor of a locked row, the ramp of a running benefit and the validity of a document', () => {
    const status = spendingStatus(office(2, { benefits: { meal: MONTH - 2 } }), MONTH)
    const meal = status.rows.find((r) => r.id === 'meal')!
    expect(rowStateText(meal, MONTH)).toBe(`${MONTH - 2}. aydan beri veriliyor · etkisi %${meal.rampPercent} oturdu`)
    expect(meal.rampPercent).toBeGreaterThan(0)
    const kvkk = status.rows.find((r) => r.id === 'kvkk')!
    expect(rowStateText(kvkk, MONTH)).toBe(`${kvkk.floor}. katta açılır`)
    const held = spendingStatus(office(4, { documents: { kvkk: { from: MONTH - 5, until: MONTH + 30 } } }), MONTH).rows.find((r) => r.id === 'kvkk')!
    expect(rowStateText(held, MONTH)).toMatch(/sonuna kadar geçerli$/)
    const renewable = spendingStatus(office(4, { documents: { kvkk: { from: MONTH - 33, until: MONTH + 2 } } }), MONTH).rows.find((r) => r.id === 'kvkk')!
    expect(rowStateText(renewable, MONTH)).toMatch(/yenilenebilir$/)
  })

  it('shows the cooldown of a reputation investment and, while it runs, until when its offers last', () => {
    const cooling = spendingStatus(office(2, { late: { last: { press: MONTH - 1 } } }), MONTH).rows.find((r) => r.id === 'press')!
    expect(rowStateText(cooling, MONTH)).toBe(`Ek teklifler ${monthYearText(MONTH + 1)} sonuna kadar sürüyor`)
  })
})

describe('marketingView', () => {
  it('flags the office at capacity from the load band and keeps the status steps', () => {
    const free = office(2)
    expect(marketingView(free, spendingStatus(free, MONTH)).atCapacity).toBe(false)
    expect(marketingView(free, spendingStatus(free, MONTH)).note).toBeNull()
    const full = office(2, { clients: Array.from({ length: 40 }, (_, i) => newClient(CLIENT_CATALOG[i % CLIENT_CATALOG.length], MONTH, false, priceIndex(SEED, MONTH))) })
    const view = marketingView(full, spendingStatus(full, MONTH))
    expect(view.atCapacity).toBe(true)
    expect(view.note).toMatch(/kendini ödemez/)
    expect(view.steps).toHaveLength(4)
  })
})

describe('documents', () => {
  it('lists the clients and the open offers that ask for a missing document, none once it is valid', () => {
    const entry = askingFor('kvkk')
    const pf = office(4, { clients: [newClient(entry, MONTH, false, priceIndex(SEED, MONTH))], offerIds: [] })
    const [kvkk] = documentViews(pf, spendingStatus(pf, MONTH), MONTH).filter((d) => d.doc === 'kvkk')
    expect(kvkk.clients).toEqual([entry.name])
    expect(kvkk.monthlyLoss).toBeGreaterThan(0)
    expect(kvkk.needText).toMatch(new RegExp(`^İsteyen: 1 müşteri \\(${entry.name}\\)\\. Belgesiz ayda `))
    const held = { ...pf, documents: { kvkk: { from: MONTH - 1, until: MONTH + 34 } } }
    expect(documentViews(held, spendingStatus(held, MONTH), MONTH).find((d) => d.doc === 'kvkk')!.clients).toEqual([])
  })

  it('shows the reduced fee on a current client that lacks the document, and nothing once it is held', () => {
    const entry = askingFor('kvkk')
    const client = newClient(entry, MONTH, false, priceIndex(SEED, MONTH))
    const pf = office(4, { clients: [client] })
    const terms = clientDocTerms(pf, client, MONTH)!
    expect(terms.missing).toEqual(docsRequired(entry.payrolls).map((id) => DOCUMENTS[id].label))
    expect(terms.discountPercent).toBe(feeDiscount(pf, client))
    expect(terms.fee).toBe(discounted(terms.fullFee, terms.discountPercent))
    expect(terms.fee).toBeLessThan(terms.fullFee)
    const held = { ...pf, documents: Object.fromEntries(docsRequired(entry.payrolls).map((id) => [id, { from: MONTH - 1, until: MONTH + 40 }])) }
    expect(clientDocTerms(held, client, MONTH)).toBeNull()
  })
})

describe('report line labels', () => {
  it('the first-paint copy equals the status labels', () => { expect(SPENDING_LINES).toEqual(SPENDING_LINE_LABELS) })
})

describe('namesText and sentence', () => {
  it('lists up to three names and counts the rest', () => {
    expect(namesText(['A', 'B', 'C'])).toBe('A, B, C')
    expect(namesText(['A', 'B', 'C', 'D', 'E'])).toBe('A, B ve 3 diğeri')
    expect(sentence('ısı ve işık')).toBe('Isı ve işık')
    expect(sentence('iyi')).toBe('İyi')
  })
})

describe('certificates and the panel', () => {
  it('splits one person\'s certificates into held and open, and summarises them', () => {
    const pf = office(3, { employees: [person('e1', { certs: ['sgk'] }), person('e2')] })
    const status = spendingStatus(pf, MONTH, 10_000_000_000)
    const mine = personCertificates(status, 'e1')
    expect(mine.owned.map((c) => c.cert)).toEqual(['sgk'])
    expect(mine.open.map((c) => c.cert)).toEqual(['payroll', 'kvkk'])
    expect(personCertificates(status, 'e2').owned).toEqual([])
    const summary = certificateSummary(status)
    expect(summary).toMatchObject({ owned: 1, total: 6, buyable: 5 })
    expect(summary.bestPayback).toBeGreaterThan(0)
  })

  it('the panel carries the monthly total, the groups in order and the next opportunity month', () => {
    const pf = office(2, { benefits: { meal: MONTH - 1 }, marketing: 1 })
    const panel = spendingPanel(pf, MONTH)
    expect(panel.monthly).toBe(panel.status.monthly)
    expect(panel.monthly).toBeGreaterThan(0)
    expect(panel.groups.map((g) => g.category)).toEqual(['benefit', 'reputation'])
    expect(panel.groups[0].rows.map((r) => r.id)).toEqual(['meal', 'health', 'shuttle'])
    expect(panel.opportunity).toMatch(/^Sıradaki devir fırsatı: /)
    expect(opportunityText(spendingStatus(office(1), MONTH), MONTH)).toMatch(/2\. katta açılır/)
  })
})
