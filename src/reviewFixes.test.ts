/** Fixes from the December 2026 general review: each test fails on the code before the fix. */
import { OFFICES } from './economy'
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from './game'
import { saveGame, type SaveStorage } from './save'
import { catalogEntry, clientFee, createPortfolio, newClient, nominalLoadPercent, upgradeStatus, validatePortfolio, type Portfolio, type PortfolioReport } from './portfolio'
import { STORIES, rollStory } from './stories'
import { resolveEvent } from './eventRules'
import { MILESTONES } from './goals/milestones'

const memory = (): SaveStorage => {
  const data = new Map<string, string>()
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value) } }
}

function storyPortfolio(): Portfolio {
  const pf = createPortfolio(11, 3, 3_000_000)
  return {
    ...pf, level: 2, clients: ['mavi-firin', 'deniz-kafe', 'kuzey-market'].map((id) => newClient(catalogEntry(id)!)), offerIds: [], reputation: 40,
    stories: { 'mavi-firin-ikinci-sube': { chapter: 2, choice: 'aa', nextMonth: 0 } },
  }
}

describe('general review fixes', () => {
  it('a story chapter that can bring a client offer only appears at a month start, when offers can be accepted', () => {
    const offers = (id: keyof typeof STORIES, chapter: number, path: string) => STORIES[id].chapter(chapter, path).choices.some((choice) => choice.fx.offer !== undefined)
    expect(offers('mavi-firin-ikinci-sube', 3, 'aa')).toBe(true)
    let weekOne = 0
    for (let seed = 0; seed < 200; seed += 1) {
      for (const week of [2, 3, 4]) {
        const ev = rollStory({ ...storyPortfolio(), seed, week }, 3, week)
        if (ev?.story) expect(offers(ev.story.id, ev.story.chapter, storyPortfolio().stories[ev.story.id]?.choice ?? '')).toBe(false)
      }
      if (rollStory({ ...storyPortfolio(), seed, week: 1 }, 3, 1)?.story?.id === 'mavi-firin-ikinci-sube') weekOne += 1
    }
    expect(weekOne).toBeGreaterThan(0)
  })

  it('a prepayment advance does not count toward the office move', () => {
    const ids = ['mavi-firin', 'deniz-kafe', 'kuzey-market', 'simit-sarnici', 'cicek-atolyesi', 'ege-kirtasiye', 'mert-nalbur', 'sahil-pansiyon']
    const clients = ids.map((id) => ({ ...newClient(catalogEntry(id)!, 2), loyalty: id === 'kuzey-market' ? 90 : 60 }))
    const line = (c: (typeof clients)[number]) => ({ clientId: c.id, payrolls: c.payrolls, fee: clientFee(c), done: 1, paid: clientFee(c), late: false, penalty: 0 })
    const pf: Portfolio = { ...createPortfolio(5, 8, 0), clients, offerIds: [], reputation: OFFICES[2].terms.reputation, history: [{ month: 7, lines: clients.map(line), departed: [] } as unknown as PortfolioReport] }
    const threshold = OFFICES[2].terms.cash
    expect(upgradeStatus(pf, threshold).ready).toBe(true)
    const cash = threshold - 1
    const state = { month: 8, phase: 'week', cash, monthStartingCash: cash, portfolio: pf } as unknown as GameState
    const advanced = gameReducer(state, { type: 'OFFER_PREPAYMENT', clientId: 'kuzey-market' })
    expect(advanced.cash).toBeGreaterThan(threshold)
    expect(gameReducer(advanced, { type: 'UPGRADE_OFFICE' }).feedback?.code).toBe('UPGRADE_NOT_READY')
  })

  it('a referral client gets the sales founder’s welcome too', () => {
    const pf = { ...storyPortfolio(), week: 2, founderArchetype: 'sales' as const, stories: {} }
    const entry = catalogEntry('simit-sarnici')!
    const out = resolveEvent({ ...pf, event: { id: 'referral', clientId: entry.id, employeeId: null, amount: 1000 } }, 'a', 3)!
    expect(out.portfolio.clients.find((client) => client.id === entry.id)?.loyalty).toBe(newClient(entry, 3, true).loyalty)
  })

  it('"Bir yıl dayandık" needs twelve played months (play starts in February)', () => {
    const year = MILESTONES.find((a) => a.id === 'year')!
    const at = (month: number) => year.earned({ report: { month } } as never)
    expect(at(12)).toBe(false)
    expect(at(13)).toBe(true)
  })

  it('the new portfolio shape rejects the removed priority field', () => {
    const pf = createPortfolio(3, 2, 500_000)
    expect(validatePortfolio({ ...pf, priorityId: null }).ok).toBe(false)
  })

  it('the setup screen is replaced by the company’s first month as a restore point', () => {
    const storage = memory()
    const setup = createInitialState()
    saveGame(storage, setup)
    const founded = gameReducer(setup, { type: 'SET_PROFILE', companyName: 'Test', founderName: 'Eren', style: 'm', skin: 1 })
    const result = saveGame(storage, founded)
    expect(result.ok && result.restorePoints.every((point) => point.profile !== undefined)).toBe(true)
  })

  it('the person sheet judges fatigue on the same load as the rules: overtime does not hide it', () => {
    const pf = { ...storyPortfolio(), overtime: 0 }
    expect(nominalLoadPercent({ ...pf, overtime: 2 })).toBe(nominalLoadPercent(pf))
  })
})
