import { STAFF, hasStaff, isStaffId, withStaff } from '../portfolio/staff'
import { employerCost, severancePay } from '../economy'
import { employeeCoursePrice, founderCoursePrice, happyHourPrice, hirePrice, teaPrice } from '../prices'
/** Team decisions: hiring, firing, training and the monthly morale plans. */
import { COURSES, COURSE_IDS, leaveOptions } from '../management'
import { MAX_LEVEL, MAX_OVERTIME, MAX_TEA, MORALE_START, MORALE_TRAINING_GAIN, OVERTIME_PLANS, START_LEVEL, TEA_PLANS, clampMorale, moraleShift } from '../crew'
import { WEEK_MOD_MIN } from '../events'
import { charge, portfolioUpdater, tl } from './shared'
import { rejected, safeSubtract, withFeedback, type GameAction, type GameState } from './state'
import { capacityOf, employeeCapacity, hireSlots, weekBudget } from '../portfolio/capacity'
import { bulkCandidates } from '../portfolio/candidates'
import { fillVacancies } from '../portfolio/leavers'
import { INCENTIVE_FLOOR, staffBaseline } from '../portfolio/incentives'
import { WEEKS_PER_MONTH, portfolioMonth, type Portfolio } from '../portfolio/model'
import { countText, sbText } from '../format'
import { COMPUTERS, COMPUTER_IDS, FOUNDER_COURSE_WEEK_LOSS, HAPPY_HOUR_PERCENT, MAX_TRAININGS, TRAINING_CAPACITY, type PersonGear } from '../shop'

export type TeamAction = Extract<GameAction, { type: 'HIRE_EMPLOYEE' | 'HIRE_BULK' | 'FIRE_EMPLOYEE' | 'TRAIN' | 'PLAN_LEAVE' | 'SET_INSURANCE' | 'HIRE_STAFF' | 'DISMISS_STAFF' | 'SET_TEA' | 'SET_OVERTIME' | 'HAPPY_HOUR' }>

export function teamActions(state: GameState, pf: Portfolio, action: TeamAction): GameState {
  const update = portfolioUpdater(state)
  switch (action.type) {
    case 'HIRE_EMPLOYEE':
    case 'HIRE_BULK': {
      const bulk = action.type === 'HIRE_BULK'
      const required = bulk ? 3 : 2
      if (pf.level < required) return rejected(state, 'LEVEL_REQUIRED', `İşe alım için önce ${required}. seviye ofise taşınmalısın.`)
      const count = bulk ? action.count : 1
      if (!Number.isSafeInteger(count) || count < 1 || (bulk && (!Number.isInteger(action.level) || action.level < 1 || action.level > MAX_LEVEL))) {
        return rejected(state, 'BAD_HIRE', 'Geçerli bir seviye ve çalışan sayısı seç.')
      }
      if (count > hireSlots(pf)) return rejected(state, 'TEAM_FULL', `Ofiste ${hireSlots(pf)} kişilik yer var.`)
      const candidate = bulk ? undefined : pf.candidates.find((item) => item.id === action.candidateId)
      if (!bulk && !candidate) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu aday artık listede yok.')
      const computer = action.computer ?? 'none'
      if (!COMPUTER_IDS.includes(computer)) return rejected(state, 'UNKNOWN_GEAR', 'Böyle bir bilgisayar yok.')
      const price = hirePrice(pf, state.month, computer, count)
      const spent = price > 0 ? charge(state, price) : state.cash
      if (typeof spent !== 'number') return spent
      const month = portfolioMonth(pf)
      const candidates = bulk ? bulkCandidates(pf, month, action.level, count) : [candidate!]
      // From the third floor a hire that takes the team above the last 12 months' average is additional employment.
      const baseline = pf.level >= INCENTIVE_FLOOR.extra ? staffBaseline(pf) : Infinity
      const employees = candidates.map((hire, i) => {
        const gear: PersonGear = computer === 'none' ? { computer, pieces: {} } : { computer, computerMonth: month, pieces: {} }
        const extra = pf.employees.length + i + 1 > baseline
        // Someone hired mid-month works from the week in progress and is paid for those weeks only.
        return { ...hire, tenure: 0, trainings: 0, morale: MORALE_START, level: bulk ? action.level : START_LEVEL[hire.archetype], gear, ...(pf.week > 1 && { joinedWeek: pf.week }), ...(extra && { extra: true as const }) }
      })
      return withFeedback(
        {
          ...state,
          cash: spent,
          portfolio: {
            ...pf,
            employees: [...pf.employees, ...employees],
            candidates: pf.candidates.filter((item) => item.id !== candidate?.id),
            oneOff: pf.oneOff + price,
            ...(pf.leavers && { leavers: fillVacancies(pf.leavers, count) }),
          },
        },
        'success',
        bulk ? 'BULK_HIRED' : 'EMPLOYEE_HIRED',
        candidate ? `${candidate.name} ekibe katıldı (aylık brüt ${tl(candidate.salary)}). ${computer === 'none' ? 'Bilgisayar alınana kadar kapasitesi %30.' : `${COMPUTERS[computer].label} alındı (${tl(price)}).`}` : `${countText(count)} çalışan ekibe katıldı. Bilgisayar gideri ${tl(price)}.`,
      )
    }

    case 'FIRE_EMPLOYEE': {
      const person = pf.employees.find((item) => item.id === action.employeeId)
      if (!person) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu çalışan ekipte değil.')
      const severance = severancePay(person.salary, person.tenure)
      // Weeks already worked this month are paid now (with the employer's share), since the month close no longer sees them.
      const worked = Math.max(0, pf.week - (person.joinedWeek ?? 1))
      const wages = worked > 0 ? employerCost(Math.round((person.salary * worked) / WEEKS_PER_MONTH)) : 0
      const cash = safeSubtract(state.cash, severance + wages)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        {
          ...state,
          cash,
          portfolio: { ...pf, employees: pf.employees.filter((item) => item.id !== person.id), oneOff: pf.oneOff + severance + wages },
        },
        'warning',
        'EMPLOYEE_LEFT',
        `${person.name} ile yollar ayrıldı. ${severance > 0 ? `Kıdem tazminatı ${tl(severance)} ödendi.` : 'Bir yılı doldurmadığı için kıdem tazminatı yok.'}${wages > 0 ? ` Bu ay çalıştığı ${worked} haftanın maaşı ${tl(wages)} ödendi.` : ''}`,
      )
    }

    case 'SET_INSURANCE':
      return typeof action.insured !== 'boolean' ? rejected(state, 'BAD_POLICY', 'Geçersiz poliçe seçimi.')
        : update({ ...pf, insured: action.insured }, 'info', 'INSURANCE_CHANGED', action.insured ? 'Mesleki sorumluluk poliçesi etkin.' : 'Mesleki sorumluluk poliçesi kapatıldı.')

    case 'PLAN_LEAVE': {
      const employee = pf.employees.find((item) => item.id === action.employeeId)
      if (!employee?.leave || employee.leave.month < state.month || !leaveOptions(state.month).includes(action.month)) {
        return rejected(state, 'LEAVE_UNAVAILABLE', 'Bu çalışan için seçilen ayda bekleyen izin talebi yok.')
      }
      return update({ ...pf, employees: pf.employees.map((item) => item.id === employee.id
        ? { ...item, leave: { month: action.month, active: action.month === state.month } } : item) }, 'info', 'LEAVE_PLANNED', `${employee.name} için yıllık izin planlandı.`)
    }

    case 'TRAIN': {
      const course = action.course
      if (course !== undefined && !COURSE_IDS.includes(course)) return rejected(state, 'BAD_COURSE', 'Geçersiz eğitim dalı.')
      const founder = action.target === 'founder'
      const person = founder ? null : pf.employees.find((item) => item.id === action.target)
      if (!founder && !person) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu çalışan ekipte değil.')
      const taken = founder ? pf.founderTrainings : person!.trainings
      if (taken >= MAX_TRAININGS) return rejected(state, 'TRAINING_MAX', 'Bu kişi alabileceği tüm eğitimleri aldı.')
      const cost = founder ? founderCoursePrice(pf, state.month) : employeeCoursePrice(person!)
      const loss = founder ? FOUNDER_COURSE_WEEK_LOSS : Math.floor(employeeCapacity(pf, person!) / WEEKS_PER_MONTH)
      const trainingBudget = Math.max(FOUNDER_COURSE_WEEK_LOSS * MAX_TRAININGS, weekBudget(capacityOf(pf), pf.week))
      if (pf.weekMod - loss < Math.max(WEEK_MOD_MIN, -trainingBudget)) return rejected(state, 'TRAINING_TOO_MUCH', 'Bu ay daha fazla eğitim kapasiteyi kaldırmaz.')
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      const existing = founder ? pf.founderCourses : person?.courses
      const courses = course ? { ...existing, [course]: (existing?.[course] ?? 0) + 1 } : existing
      const gain = !course || course === 'automation' ? TRAINING_CAPACITY : 0
      const next: Portfolio = {
        ...pf,
        ...(founder && courses && { founderCourses: courses }),
        oneOff: pf.oneOff + cost,
        weekMod: pf.weekMod - loss,
        founderTrainings: founder ? taken + 1 : pf.founderTrainings,
        employees: founder ? pf.employees : pf.employees.map((item) => (item.id === person!.id ? { ...item, trainings: item.trainings + 1, capacity: item.capacity + gain, ...(courses && { courses }), morale: clampMorale(item.morale + moraleShift(item.trait, MORALE_TRAINING_GAIN) + (item.trait === 'ambitious' ? MORALE_TRAINING_GAIN : 0)) } : item)),
      }
      return withFeedback(
        { ...state, cash: spent, portfolio: next },
        'success',
        'TRAINING_DONE',
        `${founder ? 'Kurucu' : person!.name} eğitime katıldı (${tl(cost)}). Bu hafta ${sbText(loss)} iş çıkmaz; ${course ? COURSES[course].effect : `kapasite +${sbText(TRAINING_CAPACITY)}, hata payı düşer`}.`,
      )
    }

    case 'HIRE_STAFF': {
      if (!isStaffId(action.staff)) return rejected(state, 'UNKNOWN_STAFF', 'Böyle biri yok.')
      const member = STAFF[action.staff]
      if (pf.level < member.floor) return rejected(state, 'LEVEL_REQUIRED', `${member.name} ${member.floor}. kattan gelir.`)
      if (hasStaff(pf, action.staff)) return rejected(state, 'STAFF_HIRED', `${member.name} zaten ekipte.`)
      if (member.seat && hireSlots(pf) <= 0) return rejected(state, 'TEAM_FULL', `${member.name} için ofiste boş masa yok.`)
      return withFeedback({ ...state, portfolio: { ...pf, staff: withStaff(pf, action.staff, true) } }, 'success', 'STAFF_HIRED',
        `${member.name} (${member.role.toLocaleLowerCase('tr')}) ekibe katıldı. ${member.does[0]}`)
    }

    case 'DISMISS_STAFF': {
      if (!isStaffId(action.staff) || !hasStaff(pf, action.staff)) return rejected(state, 'UNKNOWN_STAFF', 'Bu kişi ekipte değil.')
      const member = STAFF[action.staff]
      // What the leaver ran this month goes with them: Derya Hanım's career fair, Cem's night maintenance.
      const { fair: _fair, nightCare: _night, ...rest } = pf
      void _fair
      void _night
      const kept = action.staff === 'derya' ? { ...rest, ...(pf.nightCare && { nightCare: pf.nightCare }) } : action.staff === 'cem' ? { ...rest, ...(pf.fair && { fair: pf.fair }) } : pf
      return withFeedback({ ...state, portfolio: { ...kept, staff: withStaff(pf, action.staff, false) } }, 'info', 'STAFF_LEFT',
        `${member.name} ile sözleşme bitti; bu aydan sonra ücret ödenmez.`)
    }

    case 'SET_TEA': {
      if (!pf.tekir) return rejected(state, 'NO_TEKIR', 'Çay molası için önce Tekir Abi işe alınmalı.')
      if (!Number.isInteger(action.level) || action.level < 1 || action.level > MAX_TEA) return rejected(state, 'BAD_TEA', 'Geçersiz çay planı.')
      if (pf.tea > 0) return rejected(state, 'TEA_SET', 'Bu ay için çay planı zaten yapıldı.')
      const plan = TEA_PLANS[action.level]
      const cost = teaPrice(pf, state.month, action.level)
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, tea: action.level, oneOff: pf.oneOff + cost } },
        'success',
        'TEA_SET',
        `${plan.label}: Tekir Abi tepsiyi doldurdu (${tl(cost)}). Bu ay kapasite −%${plan.capacityPercent}, ay sonunda herkese +${plan.morale} moral.`,
      )
    }

    case 'SET_OVERTIME': {
      if (!Number.isInteger(action.level) || action.level < 0 || action.level > MAX_OVERTIME) return rejected(state, 'BAD_OVERTIME', 'Geçersiz mesai planı.')
      return withFeedback({ ...state, portfolio: { ...pf, overtime: action.level } }, 'info', 'OVERTIME_SET', `${OVERTIME_PLANS[action.level].label} seçildi.`)
    }

    case 'HAPPY_HOUR': {
      if (pf.level < 2 || pf.employees.length === 0) return rejected(state, 'HAPPY_LOCKED', 'Happy Hour için 2. seviye ofis ve en az bir çalışan gerekir.')
      if (pf.capBonus > 0) return rejected(state, 'HAPPY_ACTIVE', 'Bu ay için Happy Hour zaten yapıldı.')
      const cost = happyHourPrice(pf, state.month)
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, capBonus: HAPPY_HOUR_PERCENT, oneOff: pf.oneOff + cost } },
        'success',
        'HAPPY_HOUR',
        `Happy Hour: börek ve çay ısmarlandı (${tl(cost)}). Bu ay kapasite +%${HAPPY_HOUR_PERCENT}.`,
      )
    }
  }
}
