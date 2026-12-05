/** Team decisions: hiring, firing, training and the monthly morale plans. */
import { MAX_OVERTIME, MAX_TEA, MORALE_START, MORALE_TRAINING_GAIN, OVERTIME_PLANS, START_LEVEL, TEA_PLANS, clampMorale, moraleShift } from '../crew'
import { WEEK_MOD_MIN } from '../events'
import { charge, portfolioUpdater, tl } from './shared'
import { rejected, safeSubtract, withFeedback, type GameAction, type GameState } from './state'
import { employeeCapacity } from '../portfolio/capacity'
import { SEATS, TEAM_CAP, TEKIN_COST, WEEKS_PER_MONTH, type Portfolio } from '../portfolio/model'
import { FOUNDER_COURSE_WEEK_LOSS, HAPPY_HOUR_COST, HAPPY_HOUR_POINTS, MAX_TRAININGS, PEOPLE_PER_DESK, TRAINING_CAPACITY, founderCourseCost, trainingCost } from '../shop'

export type TeamAction = Extract<GameAction, { type: 'HIRE_EMPLOYEE' | 'FIRE_EMPLOYEE' | 'TRAIN' | 'HIRE_TEKIN' | 'SET_TEA' | 'SET_OVERTIME' | 'HAPPY_HOUR' }>

export function teamActions(state: GameState, pf: Portfolio, action: TeamAction): GameState {
  const update = portfolioUpdater(state)
  switch (action.type) {
    case 'HIRE_EMPLOYEE': {
      if (pf.level < 2) return rejected(state, 'LEVEL_REQUIRED', 'Çalışan için önce 2. seviye ofise taşınmalısın.')
      if (pf.employees.length >= TEAM_CAP[pf.level]) {
        return rejected(state, 'TEAM_FULL', `Bu ofiste en fazla ${TEAM_CAP[pf.level]} çalışan olur: ${SEATS[pf.level]} masanın her birinde iki kişi.`)
      }
      if (pf.employees.length >= PEOPLE_PER_DESK * pf.desks) {
        return rejected(state, 'NO_DESK', pf.desks === 0 ? 'Önce bir masa almalısın; bir masaya en fazla iki kişi oturur.' : 'Masalar dolu: yeni bir masa al; bir masaya en fazla iki kişi oturur.')
      }
      const candidate = pf.candidates.find((item) => item.id === action.candidateId)
      if (!candidate) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu aday artık listede yok.')
      return update(
        {
          ...pf,
          employees: [...pf.employees, { ...candidate, tenure: 0, trainings: 0, morale: MORALE_START, level: START_LEVEL[candidate.archetype] ?? 1 }],
          candidates: pf.candidates.filter((item) => item.id !== candidate.id),
        },
        'success',
        'EMPLOYEE_HIRED',
        `${candidate.name} ekibe katıldı (${tl(candidate.salary)}/ay). ${pf.employees.length + 1 > pf.desks ? 'İki kişi bir masayı paylaşıyor: paylaşanların kapasitesi %5 azalır.' : 'Kapasite arttı.'}`,
      )
    }

    case 'FIRE_EMPLOYEE': {
      const person = pf.employees.find((item) => item.id === action.employeeId)
      if (!person) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu çalışan ekipte değil.')
      const cash = safeSubtract(state.cash, person.salary)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        {
          ...state,
          cash,
          portfolio: { ...pf, employees: pf.employees.filter((item) => item.id !== person.id), oneOff: pf.oneOff + person.salary },
        },
        'warning',
        'EMPLOYEE_LEFT',
        `${person.name} ile yollar ayrıldı. Bir aylık maaş (${tl(person.salary)}) kıdem tazminatı olarak ödendi.`,
      )
    }

    case 'TRAIN': {
      const founder = action.target === 'founder'
      const person = founder ? null : pf.employees.find((item) => item.id === action.target)
      if (!founder && !person) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu çalışan ekipte değil.')
      const taken = founder ? pf.founderTrainings : person!.trainings
      if (taken >= MAX_TRAININGS) return rejected(state, 'TRAINING_MAX', 'Bu kişi alabileceği tüm eğitimleri aldı.')
      const cost = founder ? founderCourseCost(taken) : trainingCost(person!.salary, taken)
      const loss = founder ? FOUNDER_COURSE_WEEK_LOSS : Math.floor(employeeCapacity(pf, person!) / WEEKS_PER_MONTH)
      if (pf.weekMod - loss < WEEK_MOD_MIN) return rejected(state, 'TRAINING_TOO_MUCH', 'Bu ay daha fazla eğitim kapasiteyi kaldırmaz.')
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      const next: Portfolio = {
        ...pf,
        oneOff: pf.oneOff + cost,
        weekMod: pf.weekMod - loss,
        founderTrainings: founder ? taken + 1 : pf.founderTrainings,
        employees: founder ? pf.employees : pf.employees.map((item) => (item.id === person!.id ? { ...item, trainings: item.trainings + 1, capacity: item.capacity + TRAINING_CAPACITY, morale: clampMorale(item.morale + moraleShift(item.trait, MORALE_TRAINING_GAIN) + (item.trait === 'ambitious' ? MORALE_TRAINING_GAIN : 0)) } : item)),
      }
      return withFeedback(
        { ...state, cash: spent, portfolio: next },
        'success',
        'TRAINING_DONE',
        `${founder ? 'Kurucu' : person!.name} eğitime katıldı (${tl(cost)}). Bu hafta ${loss} puan iş çıkmaz; kapasite +${TRAINING_CAPACITY}, hata payı düşer.`,
      )
    }

    case 'HIRE_TEKIN': {
      if (pf.level < 2) return rejected(state, 'LEVEL_REQUIRED', 'Tekir Abi için 2. seviye ofis gerekir.')
      if (pf.tekin) return rejected(state, 'TEKIN_HIRED', 'Tekir Abi zaten ofiste.')
      const spent = charge(state, TEKIN_COST)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, tekin: true, oneOff: pf.oneOff + TEKIN_COST } },
        'success',
        'TEKIN_HIRED',
        `Tekir Abi işe başladı (tek seferlik ${tl(TEKIN_COST)}). İlk çayı o getirdi.`,
      )
    }

    case 'SET_TEA': {
      if (!pf.tekin) return rejected(state, 'NO_TEKIN', 'Çay molası için önce Tekir Abi işe alınmalı.')
      if (!Number.isInteger(action.level) || action.level < 1 || action.level > MAX_TEA) return rejected(state, 'BAD_TEA', 'Geçersiz çay planı.')
      if (pf.tea > 0) return rejected(state, 'TEA_SET', 'Bu ay için çay planı zaten yapıldı.')
      const plan = TEA_PLANS[action.level]
      const spent = charge(state, plan.cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, tea: action.level, oneOff: pf.oneOff + plan.cost } },
        'success',
        'TEA_SET',
        `${plan.label}: Tekir Abi tepsiyi doldurdu (${tl(plan.cost)}). Bu ay kapasite −${plan.capacity}, ay sonunda herkese +${plan.morale} moral.`,
      )
    }

    case 'SET_OVERTIME': {
      if (!Number.isInteger(action.level) || action.level < 0 || action.level > MAX_OVERTIME) return rejected(state, 'BAD_OVERTIME', 'Geçersiz mesai planı.')
      return withFeedback({ ...state, portfolio: { ...pf, overtime: action.level } }, 'info', 'OVERTIME_SET', `${OVERTIME_PLANS[action.level].label} seçildi.`)
    }

    case 'HAPPY_HOUR': {
      if (pf.level < 2 || pf.employees.length === 0) return rejected(state, 'HAPPY_LOCKED', 'Happy Hour için 2. seviye ofis ve en az bir çalışan gerekir.')
      if (pf.capBonus > 0) return rejected(state, 'HAPPY_ACTIVE', 'Bu ay için Happy Hour zaten yapıldı.')
      const spent = charge(state, HAPPY_HOUR_COST)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, capBonus: HAPPY_HOUR_POINTS, oneOff: pf.oneOff + HAPPY_HOUR_COST } },
        'success',
        'HAPPY_HOUR',
        `Happy Hour: börek ve çay ısmarlandı (${tl(HAPPY_HOUR_COST)}). Bu ay +${HAPPY_HOUR_POINTS} kapasite.`,
      )
    }
  }
}
