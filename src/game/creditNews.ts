/**
 * Credit happenings of a month close in words, for the return summary (E4): the overdraft at the close, missed
 * instalments, loans paid off and the central bank's January decision. Time never opens anything for these: they
 * are lines the player reads when back.
 */
import type { Portfolio, PortfolioReport } from '../portfolio/model'
import { PRODUCTS, creditOf, rateNews } from '../portfolio/creditRules'
import { tl } from './shared'

/** `before` is the portfolio before the month closed, `after` the one that starts the next month. */
export function creditNews(before: Portfolio, after: Portfolio, report: PortfolioReport | null): string[] {
  const lines = report?.credit
  if (!report || !lines) return []
  const news: string[] = []
  if (lines.missed > 0) news.push(`${lines.missed} kredi taksiti ödenemedi: faizi ve gecikme bedeli borca eklendi, kredi notu düştü.`)
  if (report.endingCash < -lines.limit) news.push(`Ay ${tl(-report.endingCash)} eksiyle, esnek hesap limitinin de altında kapandı: vergi ve SGK gecikti.`)
  else if (report.endingCash < 0) news.push(`Ay esnek hesapla kapandı: ${tl(-report.endingCash)} kullanıldı, faizi gelecek ay işler.`)
  const open = new Set(creditOf(after).loans.map((loan) => loan.id))
  for (const loan of creditOf(before).loans) if (!open.has(loan.id) && (after.restructuring?.month ?? 0) < report.month) news.push(`${PRODUCTS[loan.product].label} son taksitle kapandı.`)
  const floating = creditOf(after).loans.some((loan) => loan.spread !== undefined)
  const rate = rateNews(after.seed, report.month + 1, floating)
  if (rate) news.push(rate)
  return news
}
