import { MORALE_START, START_LEVEL, mentorships } from './crew'
import { officeLoad } from './loadView'
import { employeeCapacity, employeeErrorRate, portfolioMonth, type Candidate, type Employee, type Portfolio } from './portfolio'
import type { ComputerId } from './shop'

/** What hiring a candidate would do to the office, on the computer the player picked (the numbers the hiring cards show). */
export interface HirePreview { capacity: number; errorRate: number; loadBefore: number; loadAfter: number }

export function hirePreview(pf: Portfolio, candidate: Candidate, computer: ComputerId): HirePreview {
  const employee: Employee = {
    ...candidate, tenure: 0, trainings: 0, morale: MORALE_START, level: START_LEVEL[candidate.archetype] ?? 1,
    gear: computer === 'none' ? { computer, pieces: {} } : { computer, computerMonth: portfolioMonth(pf), pieces: {} },
  }
  const plan = { ...pf, employees: [...pf.employees, employee] }
  return {
    capacity: employeeCapacity(plan, employee),
    errorRate: employeeErrorRate(employee, false, mentorships(plan.employees).has(employee.id)),
    loadBefore: officeLoad(pf),
    loadAfter: officeLoad(pf, 0, plan),
  }
}
