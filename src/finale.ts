/**
 * The ten-year goal: when the 120th month closes, the game sums up the company and gives it a title.
 * Nothing new is saved: everything is read from the portfolio as it stands. Play can go on afterwards (free play).
 */
import { ACHIEVEMENTS } from './achievements'
import { programDone } from './dev'
import type { GameState } from './game'
import { OFFICE_NAMES, catalogEntry, type Portfolio } from './portfolio'

export const FINALE_MONTH = 120 // ten years

/** Which year of the ten-year run the game is in (1..10), or null once the goal is behind. */
export function journeyYear(month: number): number | null {
  return month > FINALE_MONTH ? null : Math.min(10, Math.floor((month - 1) / 12) + 1)
}

/** The finale shows on the report of the 120th month only. */
export function finaleDue(state: GameState): boolean {
  const pf = state.portfolio
  return !!pf && state.phase === 'monthReport' && state.month === FINALE_MONTH && pf.history.at(-1)?.month === FINALE_MONTH
}

export interface FinaleTitle { min: number; title: string; blurb: string }

export const FINALE_TITLES: readonly FinaleTitle[] = [
  { min: 120, title: 'Bordro devi', blurb: 'Garajdan bir bordro devine. Sektör senin bordrolarınla dönüyor.' },
  { min: 90, title: 'Sektörün yıldızı', blurb: 'Büyük müşteriler kapında sıra bekliyor; adın fuarlarda anılıyor.' },
  { min: 60, title: 'Güvenilir orta ölçek', blurb: 'Sağlam bir ekip, düzenli müşteriler. Maaşlar hep zamanında.' },
  { min: 35, title: 'Mahallenin bordrocusu', blurb: 'Herkes seni tanıyor, kimse SGK bildirgesini sana sormadan vermiyor.' },
  { min: 0, title: 'Garajın inatçısı', blurb: 'Büyümedin belki ama on yıl ayakta kaldın. Bu da az şey değil.' },
]

/** Score out of roughly 150: office level, reputation, cash, achievements, the program and the branch. */
export function finaleScore(pf: Portfolio, cash: number): number {
  const cashPoints = cash >= 100_000_000 ? 15 : cash >= 25_000_000 ? 10 : cash >= 5_000_000 ? 5 : 0 // 1M / 250k / 50k TL
  return pf.level * 15
    + Math.min(25, Math.floor(pf.reputation / 4))
    + cashPoints
    + pf.achievements.length * 2
    + (programDone(pf.dev) ? 10 : 0)
    + (pf.branch ? 10 : 0)
}

export function finaleTitle(score: number): FinaleTitle {
  return FINALE_TITLES.find((t) => score >= t.min) ?? FINALE_TITLES[FINALE_TITLES.length - 1]
}

export interface FinaleSummary {
  score: number
  title: FinaleTitle
  facts: { label: string; value: string }[]
}

export function finaleSummary(state: GameState, money: (kurus: number) => string): FinaleSummary | null {
  const pf = state.portfolio
  if (!pf) return null
  const score = finaleScore(pf, state.cash)
  const veteran = [...pf.employees].sort((a, b) => b.tenure - a.tenure)[0]
  const loyal = [...pf.clients].sort((a, b) => b.loyalty - a.loyalty)[0]
  const facts = [
    { label: 'Ulaşılan ofis', value: OFFICE_NAMES[pf.level] },
    { label: 'Kasa', value: money(state.cash) },
    { label: 'İtibar', value: `${pf.reputation}/100` },
    { label: 'Müşteri', value: `${pf.clients.length}` },
    { label: 'Ekip', value: `${pf.employees.length} kişi${pf.dev.team.length ? ` + ${pf.dev.team.length} yazılımcı` : ''}` },
    { label: 'Başarım', value: `${pf.achievements.length}/${ACHIEVEMENTS.length}` },
    ...(veteran ? [{ label: 'En kıdemli çalışan', value: `${veteran.name} · ${veteran.tenure} ay` }] : []),
    ...(loyal ? [{ label: 'En memnun müşteri', value: catalogEntry(loyal.id)?.name ?? loyal.id }] : []),
    ...(programDone(pf.dev) ? [{ label: 'Kendi bordro programı', value: 'Tamamlandı' }] : []),
    ...(pf.branch ? [{ label: 'Şube', value: 'Açık' }] : []),
  ]
  return { score, title: finaleTitle(score), facts }
}
