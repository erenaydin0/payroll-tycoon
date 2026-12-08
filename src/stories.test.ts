import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameState } from './game'
import { STORY_CHAPTERS, STORY_IDS, isPendingEvent, isValidStories, type PendingEvent, type StoryId } from './events'
import { resolveEvent, rollEvent } from './eventRules'
import { describeEvent } from './eventView'
import { STORIES, nextChapter, resolveStory, rollStory } from './stories'
import { storyText } from './storyTexts'
import { catalogEntry, createPortfolio, newClient, validatePortfolio, weekCapacityBudget, type Portfolio } from './portfolio'

const clientsOf = (...ids: string[]) => ids.map((id) => newClient(catalogEntry(id)!))

/** Month 3, week 2, history present, no event; three small clients, mavi-firin among them. */
function base(ids: string[] = ['mavi-firin', 'deniz-kafe', 'kuzey-market']): Portfolio {
  const pf = createPortfolio(11, 3, 3_000_000)
  return {
    ...pf,
    level: 2,
    week: 2,
    clients: clientsOf(...ids),
    offerIds: [],
    reputation: 40,
    history: [
      {
        month: 2, lines: [], departed: [], income: 0, rent: 100_000, founder: 45_000, salary: 0, sgk: 0, licences: 0, moveCost: 0, expenses: 145_000,
        eventNet: 0, goalBonus: 0, goals: [], penalty: 0, interest: 0, tax: 0, net: -145_000, startingCash: 3_000_000, endingCash: 2_855_000, capacity: 48, workload: 0, staff: 0,
      },
    ],
  }
}

const card = (id: StoryId, chapter: number): PendingEvent => ({ id: 'story', clientId: STORIES[id].clientId, employeeId: null, amount: 0, story: { id, chapter } })

/** Draw cards over many seeds/weeks and return the story cards seen. */
function storyCards(pf: Portfolio, month = 3): PendingEvent[] {
  const out: PendingEvent[] = []
  for (let seed = 0; seed < 300; seed += 1) {
    for (let week = 1; week <= 4; week += 1) {
      const ev = rollEvent({ ...pf, seed }, month, week)
      if (ev?.id === 'story') out.push(ev)
    }
  }
  return out
}

describe('client stories', () => {
  it('has a chapter for every story, with two choices each and 2-3 chapters', () => {
    expect(STORY_IDS.length).toBeGreaterThanOrEqual(6)
    for (const id of STORY_IDS) {
      expect(catalogEntry(STORIES[id].clientId)).toBeTruthy()
      expect(STORY_CHAPTERS[id]).toBeGreaterThanOrEqual(2)
      expect(STORY_CHAPTERS[id]).toBeLessThanOrEqual(3)
      for (let chapter = 1; chapter <= STORY_CHAPTERS[id]; chapter += 1) {
        for (const path of chapter === 1 ? [''] : ['a', 'b', 'aa', 'ab', 'ba', 'bb'].filter((p) => p.length === chapter - 1)) {
          const view = STORIES[id].chapter(chapter, path)
          expect(view.title.length).toBeGreaterThan(0)
          expect(view.choices).toHaveLength(2)
          const text = storyText(view.title)
          expect(text.body.length).toBeGreaterThan(0)
          expect(text.labels.every((label) => label.length > 0)).toBe(true)
        }
      }
    }
  })

  it('only fires while its client is in the portfolio', () => {
    const withMavi = storyCards(base())
    expect(withMavi.length).toBeGreaterThan(0)
    for (const ev of withMavi) expect(base().clients.some((c) => c.id === ev.clientId)).toBe(true)
    const without = storyCards(base(['deniz-kafe', 'kuzey-market', 'lale-eczanesi']))
    expect(without.length).toBeGreaterThan(0)
    expect(without.some((ev) => ev.story!.id === 'mavi-firin-ikinci-sube')).toBe(false)
    // Fewer than three clients: no stories at all.
    expect(storyCards(base(['mavi-firin', 'deniz-kafe']))).toHaveLength(0)
    // A client whose invoice is already collected is left alone.
    const settled = base()
    settled.clients = settled.clients.map((c) => (c.id === 'mavi-firin' ? { ...c, settled: true, remaining: 0, paid: 100_000 } : c))
    expect(nextChapter(settled, 'mavi-firin-ikinci-sube', 3)).toBeNull()
  })

  it('is deterministic and takes the place of a random card (one event at a time)', () => {
    const pf = base()
    for (let seed = 0; seed < 100; seed += 1) {
      for (let week = 1; week <= 4; week += 1) {
        const p = { ...pf, seed }
        expect(rollEvent(p, 3, week)).toEqual(rollEvent(p, 3, week))
        // never while a card is waiting or the month's card was already used
        expect(rollEvent({ ...p, event: card('mavi-firin-ikinci-sube', 1) }, 3, week)).toBeNull()
        expect(rollEvent({ ...p, eventsThisMonth: 1 }, 3, week)).toBeNull()
      }
    }
    // Story share is a minority of drawn cards.
    let drawn = 0
    let stories = 0
    for (let seed = 0; seed < 400; seed += 1) {
      for (let week = 1; week <= 4; week += 1) {
        const ev = rollEvent({ ...base(), seed }, 3, week)
        if (ev) drawn += 1
        if (ev?.id === 'story') stories += 1
      }
    }
    expect(stories / drawn).toBeGreaterThan(0.1)
    expect(stories / drawn).toBeLessThan(0.5)
  })

  it('answering a chapter counts as the month\'s event and records progress', () => {
    const pf: Portfolio = { ...base(), event: card('mavi-firin-ikinci-sube', 1) }
    const out = resolveEvent(pf, 'a', 3)!
    expect(out.portfolio.event).toBeNull()
    expect(out.portfolio.eventsThisMonth).toBe(1)
    expect(out.portfolio.stories['mavi-firin-ikinci-sube']).toEqual({ chapter: 1, choice: 'a', nextMonth: 6 })
    // ...and with one card per month, nothing else is drawn this month.
    expect(rollEvent({ ...out.portfolio, seed: 1 }, 3, 3)).toBeNull()
  })

  it('shows the weekly capacity before and after a story choice', () => {
    const event = card('mert-nalbur-degisen-liste', 1)
    const pf = { ...base(['mert-nalbur', 'deniz-kafe', 'kuzey-market']), event }
    const after = resolveEvent(pf, 'a', 3)!.portfolio
    expect(describeEvent(event, pf, 3).choices[0].effects).toContainEqual({
      kind: 'capacity', tone: 'loss', text: `Bu hafta kapasite ${weekCapacityBudget(pf)} → ${weekCapacityBudget(after)} sb`,
    })
  })

  it('shows the next chapter only after the delay, in order, until the chain ends', () => {
    let pf = base()
    const id: StoryId = 'mavi-firin-ikinci-sube'
    expect(nextChapter(pf, id, 3)).toBe(1)
    pf = resolveEvent({ ...pf, event: card(id, 1) }, 'a', 3)!.portfolio
    expect(nextChapter(pf, id, 4)).toBeNull()
    expect(nextChapter(pf, id, 5)).toBeNull()
    expect(nextChapter(pf, id, 6)).toBe(2)
    // rollStory never offers chapter 3 before chapter 2 is answered
    for (let seed = 0; seed < 200; seed += 1) {
      const ev = rollStory({ ...pf, seed }, 6, 2)
      if (ev?.story?.id === id) expect(ev.story.chapter).toBe(2)
      expect(rollStory({ ...pf, seed }, 4, 2)?.story?.id).not.toBe(id)
    }
    pf = resolveEvent({ ...pf, eventsThisMonth: 0, event: card(id, 2) }, 'a', 6)!.portfolio
    expect(pf.stories[id]).toEqual({ chapter: 2, choice: 'aa', nextMonth: 9 })
    expect(nextChapter(pf, id, 8)).toBeNull()
    expect(nextChapter(pf, id, 9)).toBe(3)
    pf = resolveEvent({ ...pf, eventsThisMonth: 0, event: card(id, 3) }, 'b', 9)!.portfolio
    expect(pf.stories[id].chapter).toBe(3)
    for (let month = 9; month < 40; month += 1) expect(nextChapter(pf, id, month)).toBeNull() // finished
  })

  it('branches on the earlier choice', () => {
    const id: StoryId = 'mavi-firin-ikinci-sube'
    const after = (path: string): Portfolio => {
      const pf = base()
      return { ...pf, stories: { [id]: { chapter: path.length, choice: path, nextMonth: 0 } } }
    }
    const ch2a = describeEvent(card(id, 2), after('a'), 6)
    const ch2b = describeEvent(card(id, 2), after('b'), 6)
    expect(ch2a.title).not.toBe(ch2b.title)
    const ch3good = describeEvent(card(id, 3), after('aa'), 9)
    const ch3bad = describeEvent(card(id, 3), after('ab'), 9)
    expect(ch3good.title).not.toBe(ch3bad.title)

    // Different effects follow: a referral in the good branch, a client walking away in the bad one.
    const good = resolveEvent({ ...after('aa'), event: card(id, 3) }, 'a', 9)!.portfolio
    expect(good.offerIds.length).toBe(1)
    const cooling = resolveEvent({ ...after('aa'), otherDepartures: good.offerIds, event: card(id, 3) }, 'a', 9)!.portfolio
    expect(cooling.offerIds).not.toContain(good.offerIds[0])
    const lost = resolveEvent({ ...after('ab'), event: card(id, 3) }, 'b', 9)!.portfolio
    expect(lost.clients.some((c) => c.id === 'mavi-firin')).toBe(false)
  })

  it('applies fee, payroll, loyalty, money and offer effects within the rules', () => {
    const id: StoryId = 'mavi-firin-ikinci-sube'
    const pf = { ...base(), event: card(id, 1) }
    const before = pf.clients.find((c) => c.id === 'mavi-firin')!
    const out = resolveEvent(pf, 'a', 3)!
    const after = out.portfolio.clients.find((c) => c.id === 'mavi-firin')!
    expect(after.payrolls).toBeGreaterThan(before.payrolls)
    expect(after.raise).toBe(8)
    expect(after.remaining).toBeGreaterThan(before.remaining)
    expect(out.money).toBe(0)

    const discount = resolveEvent({ ...base(), stories: { [id]: { chapter: 1, choice: 'a', nextMonth: 0 } }, event: card(id, 2) }, 'a', 6)!
    expect(discount.money).toBe(-200_000)
    expect(discount.portfolio.eventNet).toBe(-200_000)
    expect(discount.portfolio.clients.find((c) => c.id === 'mavi-firin')!.loyalty).toBe(60)

    // Offer: skipped when the offer list is full or nothing in the pool is eligible; falls back to a small reputation gain.
    const full = { ...base(), offerIds: ['a', 'b', 'c', 'd', 'e', 'f'], stories: { [id]: { chapter: 2, choice: 'aa', nextMonth: 0 } }, event: card(id, 3) }
    const fallback = resolveStory(full, full.event!, 'a', 9)!
    expect(fallback.changes.offerIds).toEqual(full.offerIds)
    expect(fallback.changes.reputation).toBe(40 + 2 + 1)
  })

  it('tags the card and names the client', () => {
    const view = describeEvent(card('lale-eczanesi-denetim', 1), base(['lale-eczanesi', 'deniz-kafe', 'kuzey-market']), 3)
    expect(view.story).toEqual({ tag: 'Hikâye · 1/2', clientName: 'Lale Eczanesi' })
    expect(view.choices).toHaveLength(2)
    expect(describeEvent({ id: 'urgent', clientId: 'mavi-firin', employeeId: null, amount: 1_000 }, base(), 3).story).toBeUndefined()
  })

  it('plays through the reducer and survives validation', () => {
    let s: GameState = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    expect(s.portfolio?.stories).toEqual({})
    const pf = { ...base(), event: card('mert-nalbur-degisen-liste', 1) }
    pf.clients = clientsOf('mert-nalbur', 'deniz-kafe', 'kuzey-market')
    pf.event = card('mert-nalbur-degisen-liste', 1)
    s = { ...s, portfolio: pf, month: 3, phase: 'week', cash: s.monthStartingCash - pf.oneOff }
    const next = gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'a' })
    expect(next.portfolio?.stories['mert-nalbur-degisen-liste']).toBeTruthy()
    expect(next.portfolio?.event).toBeNull()
  })
})

describe('story save data', () => {
  it('accepts story progress, requires the stories field and rejects nonsense', () => {
    const pf = base()
    const withStory = { ...pf, stories: { 'mavi-firin-ikinci-sube': { chapter: 1, choice: 'a', nextMonth: 6 } } }
    expect(validatePortfolio({ ...createPortfolio(3, 1, 1_000_000), ...{ stories: withStory.stories } }).ok).toBe(true)
    const old = { ...createPortfolio(3, 1, 1_000_000) } as Partial<Portfolio>
    delete old.stories
    const checked = validatePortfolio(old)
    expect(checked.ok).toBe(false)

    expect(isValidStories({})).toBe(true)
    expect(isValidStories({ nope: { chapter: 1, choice: 'a', nextMonth: 0 } })).toBe(false)
    expect(isValidStories({ 'mavi-firin-ikinci-sube': { chapter: 4, choice: 'aaaa', nextMonth: 0 } })).toBe(false)
    expect(isValidStories({ 'mavi-firin-ikinci-sube': { chapter: 2, choice: 'a', nextMonth: 0 } })).toBe(false)
    expect(isValidStories({ 'mavi-firin-ikinci-sube': { chapter: 1, choice: 'c', nextMonth: 0 } })).toBe(false)
  })

  it('validates story event cards', () => {
    expect(isPendingEvent(card('mavi-firin-ikinci-sube', 1))).toBe(true)
    expect(isPendingEvent({ ...card('mavi-firin-ikinci-sube', 1), story: undefined })).toBe(false)
    expect(isPendingEvent({ id: 'urgent', clientId: 'mavi-firin', employeeId: null, amount: 0, story: { id: 'mavi-firin-ikinci-sube', chapter: 1 } })).toBe(false)
    expect(isPendingEvent(card('mavi-firin-ikinci-sube', 4))).toBe(false)
  })

  it('the game validator rejects a portfolio without stories', () => {
    const s = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const legacy = JSON.parse(JSON.stringify(s)) as { portfolio: Record<string, unknown> }
    delete legacy.portfolio.stories
    const checked = validateGameState(legacy)
    expect(checked.ok).toBe(false)
  })
})
