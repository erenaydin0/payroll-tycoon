/** E2 selectors: the compact candidate card, the create form, the team news and the people lines of the feed. */
import { beforeAll, describe, expect, it } from 'vitest'
import type { GameState } from './game'
import { diffFeed } from './app/feed'
import { peopleDrafts } from './app/peopleFeed'
import { candidateView, KEY_SKILLS } from './portfolio/candidateView'
import { RARITIES, SKILL_IDS, cardOf } from './portfolio/card'
import { createForm, spentPoints } from './portfolio/createView'
import { leaverOf } from './portfolio/leavers'
import { RETIRE_FEED_MONTHS, RETIRE_NOTICE_MONTHS, retiringIn } from './portfolio/peopleNews'
import { peopleLines, peopleNews } from './portfolio/peopleText'
import { retirementMonth } from './portfolio/people'
import { createProblem } from './portfolio/recruiting'
import { recruitView } from './portfolio/recruitView'
import { CAST } from './cast'
import { playMonth, policies, resolveAgenda, startGame } from './balanceBot'

let floor2: GameState
let floor3: GameState
beforeAll(() => {
  let s = startGame(5)
  for (let m = 0; m < 120 && s.portfolio!.level < 3; m += 1) {
    s = playMonth(s, policies.managed)
    if (s.portfolio!.level === 2 && !floor2) floor2 = resolveAgenda(s)
  }
  floor3 = resolveAgenda(s)
}, 60_000)

describe('candidateView', () => {
  it('shows three skills on floor 2 and six with the specialty from floor 3', () => {
    const two = candidateView(floor2.portfolio!, floor2.portfolio!.candidates[0], floor2.month)
    expect(two.skills).toHaveLength(3)
    expect(two.specialty).toBeNull()
    const three = candidateView(floor3.portfolio!, floor3.portfolio!.candidates[0], floor3.month)
    expect(three.skills).toHaveLength(SKILL_IDS.length)
    expect(three.specialty).not.toBeNull()
  })

  it('puts the highest skills first and keeps KEY_SKILLS of them', () => {
    for (const c of floor3.portfolio!.candidates) {
      const view = candidateView(floor3.portfolio!, c, floor3.month)
      expect(view.keySkills).toHaveLength(KEY_SKILLS)
      const rest = view.skills.filter((s) => !view.keySkills.includes(s))
      expect(Math.min(...view.keySkills.map((s) => s.value))).toBeGreaterThanOrEqual(Math.max(...rest.map((s) => s.value)))
      expect(view.rarity.label).toBe(RARITIES[cardOf(c).rarity].label)
      expect(view.wage.bandMax).toBe(view.wage.bandMin * 2)
    }
  })

  it('hides the hidden trait until a reference check shows it', () => {
    const pf = floor3.portfolio!
    const base = pf.candidates[0]
    const hidden = { ...base, card: { ...cardOf(base), hidden: 'lawWorm' as const, revealed: undefined } }
    const before = candidateView(pf, hidden, floor3.month)
    expect(before.hidden).toEqual({ known: false, trait: null })
    expect(before.traits.some((t) => t.id === 'lawWorm')).toBe(false)
    const checked = candidateView(pf, { ...hidden, card: { ...hidden.card, revealed: true } }, floor3.month)
    expect(checked.hidden?.known).toBe(true)
    expect(checked.hidden?.trait?.id).toBe('lawWorm')
    expect(checked.traits.some((t) => t.id === 'lawWorm')).toBe(true)
  })
})

describe('createForm', () => {
  it('starts with a skill spread that adds up and passes the rules', () => {
    const pf = floor3.portfolio!
    for (const rarity of ['rare', 'epic', 'legendary'] as const) {
      const form = createForm(rarity)
      expect(spentPoints(form.start)).toBe(form.total)
      expect(form.slots.every((slot) => slot.options.length > 0)).toBe(true)
      const request = {
        rarity, name: 'Deneme Kişi', specialty: 'food' as const, skills: form.start, traits: form.slots.map((slot) => slot.options[0].id),
        ...(form.second && { specialty2: 'retail' as const }),
      }
      expect(createProblem({ ...pf, level: 4 }, request)).toBeNull()
    }
  })

  it('offers only common traits for a rare person', () => {
    expect(createForm('rare').slots).toHaveLength(1)
    expect(createForm('legendary').slots).toHaveLength(3)
  })
})

describe('peopleNews', () => {
  it('lists this month\'s leavers, open vacancies and retirements within six months, soonest first', () => {
    const pf = floor3.portfolio!
    const month = floor3.month
    const [a, b] = pf.employees
    const near = { ...a, born: month - (65 * 12 - 2) } // two months to 65
    const far = { ...b, born: month - (65 * 12 - 5) }
    const staff = { ...pf, employees: [far, near, ...pf.employees.slice(2)] }
    const news = peopleNews({ employees: staff.employees, leavers: [{ ...leaverOf(a, 'resigned', 0, month, 'x'), id: 'z1' }] }, month)
    expect(news.leavers).toHaveLength(1)
    expect(news.vacancies).toBe(1)
    expect(news.retiring.map((r) => r.id).slice(0, 2)).toEqual([near.id, far.id])
    expect(news.retiring.every((r) => r.retiresIn <= RETIRE_NOTICE_MONTHS)).toBe(true)
    expect(retirementMonth(near, month) - month).toBe(2)
  })

  it('announces a retirement in the feed once, three months ahead', () => {
    const pf = floor3.portfolio!
    const month = floor3.month
    const e = pf.employees[0]
    const retiring = { ...e, born: month + 1 - (65 * 12 - RETIRE_FEED_MONTHS) } // three months away next month
    const before: GameState = floor3
    const after: GameState = { ...floor3, month: month + 1, portfolio: { ...pf, employees: [retiring, ...pf.employees.slice(1)] } }
    expect(retiringIn(after.portfolio!, after.month, RETIRE_FEED_MONTHS).map((r) => r.id)).toEqual([e.id])
    const drafts = peopleDrafts(before, after)
    expect(drafts.some((d) => d.kind === 'people' && d.text.includes(e.name) && d.text.includes('3 ay'))).toBe(true)
    // a step inside the same month adds nothing
    expect(peopleDrafts(after, after)).toEqual([])
  })

  it('turns a new leaver into one feed line with the core\'s own text', () => {
    const pf = floor3.portfolio!
    const gone = pf.employees[0]
    const leaver = leaverOf(gone, 'resigned', 0, floor3.month + 1, `${gone.name} istifa etti.`)
    const next: GameState = { ...floor3, month: floor3.month + 1, portfolio: { ...pf, employees: pf.employees.slice(1), leavers: [leaver] } }
    const items = diffFeed(floor3, next, { type: 'NEXT_MONTH' }).filter((d) => d.kind === 'people')
    expect(items).toHaveLength(1)
    expect(items[0].text).toBe(leaver.text)
    expect(items[0].tone).toBe('warning')
  })
})

describe('recruitView and the cast', () => {
  it('offers the career fair only with Derya Hanım, and keeps Kaşe-short rows open without a balance', () => {
    const pf = floor3.portfolio!
    expect(recruitView(pf, floor3.month, 2).sources.some((s) => s.id === 'career-fair')).toBe(false)
    expect(recruitView({ ...pf, staff: ['derya'] }, floor3.month, 2).sources.find((s) => s.id === 'career-fair')?.available).toBe(true)
    expect(recruitView(pf, floor3.month, 2).sources.find((s) => s.id === 'candidate-refresh')?.available).toBe(true)
    expect(recruitView(pf, floor3.month, 2, 0).sources.find((s) => s.id === 'candidate-refresh')?.available).toBe(false)
  })

  it('has a scene entry for each of the six named characters', () => {
    expect(CAST.map((entry) => entry.id).sort()).toEqual(['cem', 'derya', 'elif', 'koksal', 'nermin', 'tekir'])
  })

  it('lists leavers as plain lines for the summary and the report', () => {
    const pf = floor3.portfolio!
    const leaver = leaverOf(pf.employees[0], 'resigned', 0, floor3.month, 'Ayrıldı.')
    expect(peopleLines({ ...pf, leavers: [leaver] }, floor3.month)[0]).toBe('Ayrıldı.')
  })
})
