/**
 * What the spending screens say about the E5 cash sinks (stage C4b interface). Pure selectors over `spendingStatus`:
 * the rules and every number stay in portfolio/spending.ts, this file groups the rows, picks the words and answers the
 * few questions the status does not (is the office at capacity, which clients ask for a missing document).
 */
import { countText, tl } from '../format'
import { officeLoad } from '../loadView'
import { catalogEntry, loadBand, type Portfolio, type PortfolioClient } from '../portfolio'
import { feeDiscount } from '../portfolio/prepayment'
import {
  SPENDING_CATEGORY_LABELS, spendingStatus, type CertificateCell, type SpendingCategory, type SpendingRow, type SpendingStatus,
} from '../portfolio/spending'
import { DOCUMENTS, discounted, docValid, docsRequired, monthYearText, type DocId } from '../portfolio/spendingRules'
import { clientFee } from '../portfolio/catalog'

/** The categories the panel lists as plain rows, in the order it shows them (certificates live on the person, marketing has its picker). */
export const PANEL_CATEGORIES: readonly SpendingCategory[] = ['benefit', 'marketing', 'reputation', 'document']

const decimal = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })

/** "~6 ayda kendini öder" or the honest "no direct return" for items that earn nothing measurable. */
export function paybackText(payback: number | null): string {
  return payback === null ? 'Doğrudan geri dönüş yok' : `~${decimal.format(payback)} ayda kendini öder`
}

/** The state line of a row: since when and how far the ramp is, the cooldown, the last valid month; null when there is nothing to say. */
export function rowStateText(row: SpendingRow, month: number): string | null {
  if (!row.unlocked) return `${row.floor}. katta açılır`
  if (row.category === 'benefit' && row.since !== null) return `${row.since}. aydan beri veriliyor · etkisi %${row.rampPercent} oturdu`
  if (row.category === 'document') {
    if (row.validUntil === null) return 'Belge yok'
    return row.cooldownUntil === null ? `${monthYearText(row.validUntil)} sonuna kadar geçerli · yenilenebilir` : `${monthYearText(row.validUntil)} sonuna kadar geçerli`
  }
  if (row.category === 'reputation') {
    if (row.validUntil !== null && row.validUntil >= month) return `Ek teklifler ${monthYearText(row.validUntil)} sonuna kadar sürüyor`
    if (row.cooldownUntil !== null) return `${countText(row.cooldownUntil - month)} ay sonra yeniden yapılabilir`
  }
  return null
}

export interface MarketingView {
  steps: SpendingStatus['marketing']
  load: number // percent of this month's open work against the capacity still to come
  atCapacity: boolean
  note: string | null
}

/** The marketing picker: the steps from the status and whether more offers would find room (the load band of the offer cards). */
export function marketingView(pf: Portfolio, status: SpendingStatus): MarketingView {
  const load = officeLoad(pf)
  const atCapacity = loadBand(load) !== 'ok'
  return {
    steps: status.marketing,
    load,
    atCapacity,
    note: atCapacity ? `Ofisin dolu (doluluk %${load}). Fazladan gelen teklifleri alacak boş kapasite yok; kapasite açılana kadar bu bütçe kendini ödemez.` : null,
  }
}

/** "Türk Hava Yolları, Tepsigo ve 6 diğeri": the first names of a long list, the rest counted. */
export function namesText(names: readonly string[], shown = 2): string {
  if (names.length <= shown + 1) return names.join(', ')
  return `${names.slice(0, shown).join(', ')} ve ${countText(names.length - shown)} diğeri`
}

/** "Sentence case": the status writes some effects in lower case because they read on after a label. */
export const sentence = (text: string): string => text.charAt(0).toLocaleUpperCase('tr') + text.slice(1)

export interface DocumentView {
  doc: DocId
  row: SpendingRow
  clients: string[] // names of the current clients that ask for it
  offers: string[] // names of the open offers that ask for it
  monthlyLoss: number
  needText: string | null // who asks for it and what the lack costs a month; null when nobody does
}

/** The documents with the clients and open offers that ask for each (a client or an offer is listed while the office lacks the document). */
export function documentViews(pf: Portfolio, status: SpendingStatus, month: number): DocumentView[] {
  return status.documents.flatMap((need) => {
    const row = status.rows.find((r) => r.category === 'document' && r.id === need.doc)
    if (!row) return []
    const wanting = (id: string, payrolls: number) => docsRequired(payrolls).includes(need.doc) ? [catalogEntry(id)?.name ?? id] : []
    const held = docValid(pf.documents, need.doc, month)
    const clients = held ? [] : pf.clients.flatMap((c) => wanting(c.id, c.payrolls))
    const offers = held ? [] : pf.offerIds.flatMap((id) => wanting(id, catalogEntry(id)?.payrolls ?? 0))
    const parts = [clients.length > 0 && `${countText(clients.length)} müşteri (${namesText(clients)})`, offers.length > 0 && `${countText(offers.length)} açık teklif (${namesText(offers)})`].filter(Boolean)
    return [{ doc: need.doc, row, monthlyLoss: need.monthlyLoss, clients, offers, needText: parts.length > 0 ? `İsteyen: ${parts.join(', ')}. Belgesiz ayda ${tl(need.monthlyLoss)} eksik gelir.` : null }]
  })
}

/** "Sıradaki devir fırsatı: Mart 3. yıl" (the card arrives in the first week of that month), or when it opens. */
export function opportunityText(status: SpendingStatus, month: number): string {
  const { unlocked, floor, nextMonth } = status.opportunity
  if (!unlocked) return `Rakip ofis devir fırsatı ${floor}. katta açılır`
  return nextMonth === month ? 'Sıradaki devir fırsatı: bu ay' : `Sıradaki devir fırsatı: ${monthYearText(nextMonth)}`
}

export interface PersonCertificates { owned: CertificateCell[]; open: CertificateCell[] }

/** One person's certificates: the ones they hold and the ones still on offer (with the reason when one cannot be bought now). */
export function personCertificates(status: SpendingStatus, employeeId: string): PersonCertificates {
  const cells = status.certificates.filter((cell) => cell.employeeId === employeeId)
  return { owned: cells.filter((cell) => cell.owned), open: cells.filter((cell) => !cell.owned) }
}

/** The certificate summary of the panel: how many are held of how many could be bought, and the cheapest payback open. */
export function certificateSummary(status: SpendingStatus): { owned: number; total: number; buyable: number; bestPayback: number | null } {
  const open = status.certificates.filter((cell) => !cell.owned)
  const paybacks = open.filter((cell) => cell.available && cell.payback !== null).map((cell) => cell.payback!)
  return {
    owned: status.certificates.length - open.length,
    total: status.certificates.length,
    buyable: open.filter((cell) => cell.available).length,
    bestPayback: paybacks.length > 0 ? Math.min(...paybacks) : null,
  }
}

export interface ClientDocTerms { missing: string[]; discountPercent: number; fee: number; fullFee: number; text: string }

/** What a missing document costs on a current client: the full fee, the fee it pays now and the words; null when nothing is missing. */
export function clientDocTerms(pf: Portfolio, client: PortfolioClient, month: number): ClientDocTerms | null {
  const percent = feeDiscount(pf, client)
  if (percent === 0) return null
  const missing = docsRequired(client.payrolls).filter((id) => !docValid(pf.documents, id, month)).map((id) => DOCUMENTS[id].label)
  const fullFee = clientFee(client)
  return {
    missing, discountPercent: percent, fullFee, fee: discounted(fullFee, percent),
    text: `${missing.join(' ve ')} yok: ücret %${percent} düşük. Belge alınınca ertesi aydan tam ücret.`,
  }
}

/** Everything the panel shows, from one status. */
export function spendingPanel(pf: Portfolio, month: number, cash?: number) {
  const status = spendingStatus(pf, month, cash)
  return {
    status,
    monthly: status.monthly,
    groups: PANEL_CATEGORIES.filter((c) => c === 'benefit' || c === 'reputation').map((category) => ({
      category, label: SPENDING_CATEGORY_LABELS[category], rows: status.rows.filter((row) => row.category === category),
    })),
    marketing: marketingView(pf, status),
    documents: documentViews(pf, status, month),
    certificates: certificateSummary(status),
    opportunity: opportunityText(status, month),
  }
}
