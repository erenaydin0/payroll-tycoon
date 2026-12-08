/** A client story chapter as the event card shows it (eventView.ts): body, choice labels and their effect lines. */
import { effect, type DecisionEffect } from './decisionImpact'
import { STORY_CHAPTERS, type PendingEvent } from './events'
import { countText, tl } from './format'
import { INDEX_BASE, priceIndex } from './inflation'
import { catalogEntry, type Portfolio } from './portfolio'
import { portfolioMonth } from './portfolio/model'
import { refundablePrepayment } from './portfolio/prepayment'
import { STORIES, chapterOf, storyMoney, type StoryFx } from './stories'
import { storyText } from './storyTexts'

const money = (minor: number): string => tl(Math.abs(minor))

/** Effect lines shown under a choice, in the same style as the other cards. */
export function storyEffectLines(fx: StoryFx, refund = 0, level: Portfolio['level'] = 1, index = INDEX_BASE): DecisionEffect[] {
  const lines: DecisionEffect[] = []
  if (fx.money) lines.push(effect('cash', fx.money > 0 ? 'gain' : 'loss', `${fx.money > 0 ? '+' : '−'}${money(storyMoney(level, fx.money, index))} (ay sonunda)`))
  if (fx.loyalty) lines.push(effect('morale', fx.loyalty > 0 ? 'gain' : 'loss', `Müşteri memnuniyeti ${fx.loyalty > 0 ? '+' : '−'}${Math.abs(fx.loyalty)}`))
  if (fx.raise) lines.push(effect('cash', 'gain', `Aylık ücret +%${fx.raise}`))
  if (fx.payrollTarget) lines.push(effect('payroll', 'caution', `Bordro sayısı ${countText(fx.payrollTarget)} kişiye çıkar`))
  if (fx.payrolls) lines.push(effect('payroll', 'caution', `Bordro sayısı +${countText(fx.payrolls)}`))
  if (fx.reputation) lines.push(effect('reputation', fx.reputation > 0 ? 'gain' : 'loss', `İtibar ${fx.reputation > 0 ? '+' : '−'}${Math.abs(fx.reputation)}`))
  if (fx.offer) lines.push(effect('people', 'caution', 'Teklif listesine yeni bir müşteri düşebilir'))
  if (fx.leave) {
    lines.push(effect('people', 'loss', 'Müşteri ayrılır'))
    if (refund) lines.push(effect('cash', 'loss', `−${money(refund)} peşin ödeme iadesi`))
  }
  return lines.length > 0 ? lines : [effect('status', 'neutral', 'Değişiklik yok')]
}

export interface StoryView {
  title: string
  body: string
  tag: string
  clientName: string
  choices: [{ id: 'a'; label: string; effects: DecisionEffect[] }, { id: 'b'; label: string; effects: DecisionEffect[] }]
}

export function describeStory(ev: PendingEvent, pf: Portfolio): StoryView | null {
  const chapter = chapterOf(ev, pf)
  if (!chapter || !ev.story) return null
  const [a, b] = chapter.choices
  const text = storyText(chapter.title)
  const refund = refundablePrepayment(pf, STORIES[ev.story.id].clientId)
  return {
    title: chapter.title,
    body: text.body,
    tag: `Hikâye · ${ev.story.chapter}/${STORY_CHAPTERS[ev.story.id]}`,
    clientName: catalogEntry(STORIES[ev.story.id].clientId)?.name ?? '',
    choices: [
      { id: 'a', label: text.labels[0], effects: storyEffectLines(a.fx, refund, pf.level, priceIndex(pf.seed, portfolioMonth(pf))) },
      { id: 'b', label: text.labels[1], effects: storyEffectLines(b.fx, refund, pf.level, priceIndex(pf.seed, portfolioMonth(pf))) },
    ],
  }
}
