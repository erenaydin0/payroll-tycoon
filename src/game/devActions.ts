/** Level 5 projects: the software office and the branch office. */
import { BRANCH_COST, BRANCH_MIN_REPUTATION, CITIES, CITY_IDS, PROBLEMS, managerCandidatesFor, managerSalary, managerTitle, newBranch, type CityId } from '../branch'
import { DEV_MAX, MODULES, MODULE_IDS, PROGRAM_COST, devCandidatesFor, devSalary, devTitle, programDone } from '../dev'
import { charge, portfolioUpdater, tl } from './shared'
import { rejected, safeSubtract, withFeedback, type GameAction, type GameState } from './state'
import type { Portfolio } from '../portfolio/model'
import { minimumWage, severancePay } from '../economy'
import { priceIndex, priced } from '../inflation'

export type DevAction = Extract<GameAction, { type: 'HIRE_DEV' | 'FIRE_DEV' | 'START_PROGRAM' | 'START_MODULE' | 'OPEN_BRANCH' | 'SET_MANAGER' | 'FIX_BRANCH' }>

export function devActions(state: GameState, pf: Portfolio, action: DevAction): GameState {
  const update = portfolioUpdater(state)
  const index = priceIndex(pf.seed, state.month)
  const wage = minimumWage(index)
  const price = (amount: number) => priced(amount, index)
  switch (action.type) {
    case 'HIRE_DEV': {
      if (pf.level < 5) return rejected(state, 'LEVEL_REQUIRED', 'Yazılımcı için 5. seviye ofis gerekir.')
      if (pf.dev.team.length >= DEV_MAX) return rejected(state, 'TEAM_FULL', `Yazılım ofisinde en fazla ${DEV_MAX} kişi oturur.`)
      const candidate = devCandidatesFor(pf.seed, state.month, pf.dev.team.map((d) => d.id)).find((c) => c.id === action.candidateId)
      if (!candidate) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu aday artık listede yok.')
      return update(
        { ...pf, dev: { ...pf.dev, team: [...pf.dev.team, { id: candidate.id, name: candidate.name, level: candidate.level, tenure: 0 }] } },
        'success',
        'DEV_HIRED',
        `${candidate.name} (${devTitle(candidate.level)}) yazılım ofisine katıldı: ${tl(devSalary(candidate, wage))}/ay.`,
      )
    }

    case 'FIRE_DEV': {
      const dev = pf.dev.team.find((d) => d.id === action.devId)
      if (!dev) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu kişi yazılım ofisinde değil.')
      const severance = severancePay(devSalary(dev, wage), dev.tenure)
      const cash = safeSubtract(state.cash, severance)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash, portfolio: { ...pf, dev: { ...pf.dev, team: pf.dev.team.filter((d) => d.id !== dev.id) }, oneOff: pf.oneOff + severance } },
        'warning',
        'DEV_LEFT',
        `${dev.name} ile yollar ayrıldı. ${severance > 0 ? `Kıdem tazminatı ${tl(severance)} ödendi.` : 'Bir yılı doldurmadığı için kıdem tazminatı yok.'}`,
      )
    }

    case 'START_PROGRAM': {
      if (pf.level < 5) return rejected(state, 'LEVEL_REQUIRED', 'Kendi programımız için 5. seviye ofis gerekir.')
      if (pf.dev.started) return rejected(state, 'PROGRAM_STARTED', 'Program projesi zaten başladı.')
      if (pf.dev.team.length === 0) return rejected(state, 'NO_DEVS', 'Projeyi yürütecek en az bir yazılımcı gerekir.')
      const spent = charge(state, price(PROGRAM_COST))
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, dev: { ...pf.dev, started: true }, oneOff: pf.oneOff + price(PROGRAM_COST) } },
        'success',
        'PROGRAM_STARTED',
        `Kendi bordro programımızın geliştirmesi başladı (${tl(price(PROGRAM_COST))}).`,
      )
    }

    case 'START_MODULE': {
      if (pf.level < 5) return rejected(state, 'LEVEL_REQUIRED', 'Modül geliştirmek için 5. seviye ofis gerekir.')
      if (!(MODULE_IDS as readonly string[]).includes(action.moduleId)) return rejected(state, 'UNKNOWN_MODULE', 'Böyle bir modül yok.')
      const spec = MODULES[action.moduleId]
      if (!programDone(pf.dev)) return rejected(state, 'PROGRAM_FIRST', 'Önce kendi bordro programımız bitmeli.')
      if (pf.dev.modules.includes(action.moduleId)) return rejected(state, 'MODULE_DONE', `${spec.label} zaten hazır.`)
      if (pf.dev.module) return rejected(state, 'MODULE_BUSY', 'Ekip şu anda başka bir modül üzerinde çalışıyor.')
      if (pf.dev.team.length === 0) return rejected(state, 'NO_DEVS', 'Projeyi yürütecek en az bir yazılımcı gerekir.')
      const spent = charge(state, price(spec.cost))
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, dev: { ...pf.dev, module: { id: action.moduleId, points: 0 } }, oneOff: pf.oneOff + price(spec.cost) } },
        'success',
        'MODULE_STARTED',
        `${spec.label} geliştirmesi başladı (${tl(price(spec.cost))}).`,
      )
    }

    case 'OPEN_BRANCH': {
      if (pf.level < 5) return rejected(state, 'LEVEL_REQUIRED', 'Şube ofisi için 5. seviye ofis gerekir.')
      if (pf.branch) return rejected(state, 'BRANCH_OPEN', 'Şube ofisi zaten açık.')
      if (!(CITY_IDS as readonly string[]).includes(action.cityId)) return rejected(state, 'UNKNOWN_CITY', 'Böyle bir şehir yok.')
      if (pf.reputation < BRANCH_MIN_REPUTATION) return rejected(state, 'REPUTATION_LOW', `Şube için ${BRANCH_MIN_REPUTATION} itibar gerekir.`)
      const manager = managerCandidatesFor(pf.seed, state.month).find((c) => c.id === action.candidateId)
      if (!manager) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu müdür adayı artık listede yok.')
      const spent = charge(state, price(BRANCH_COST))
      if (typeof spent !== 'number') return spent
      const city = CITIES[action.cityId as CityId]
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, branch: newBranch(action.cityId as CityId, manager, state.month), oneOff: pf.oneOff + price(BRANCH_COST) } },
        'success',
        'BRANCH_OPENED',
        `${city.label} şubesi açıldı (${tl(price(BRANCH_COST))}). Müdür: ${manager.name}. Şubenin sonucu her ay raporuna yazılır.`,
      )
    }

    case 'SET_MANAGER': {
      if (!pf.branch) return rejected(state, 'NO_BRANCH', 'Önce şubeyi aç.')
      const manager = managerCandidatesFor(pf.seed, state.month).find((c) => c.id === action.candidateId)
      if (!manager) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu müdür adayı artık listede yok.')
      if (manager.id === pf.branch.manager.id) return rejected(state, 'SAME_MANAGER', 'Bu kişi zaten şube müdürü.')
      const severance = severancePay(managerSalary(pf.branch.manager, wage), pf.branch.manager.tenure)
      const cash = safeSubtract(state.cash, severance)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash, portfolio: { ...pf, branch: { ...pf.branch, manager: { id: manager.id, name: manager.name, level: manager.level, tenure: 0 } }, oneOff: pf.oneOff + severance } },
        'success',
        'MANAGER_CHANGED',
        `${manager.name} (${managerTitle(manager.level)}) şube müdürü oldu. ${severance > 0 ? `Eski müdüre ${tl(severance)} kıdem tazminatı ödendi.` : 'Eski müdür bir yılı doldurmadığı için kıdem tazminatı yok.'}`,
      )
    }

    case 'FIX_BRANCH': {
      if (!pf.branch || !pf.branch.problem) return rejected(state, 'NO_PROBLEM', 'Şubede çözülecek bir sorun yok.')
      const problem = PROBLEMS[pf.branch.problem]
      const spent = charge(state, price(problem.cost))
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, branch: { ...pf.branch, problem: null, health: Math.min(100, pf.branch.health + 5) }, oneOff: pf.oneOff + price(problem.cost) } },
        'success',
        'BRANCH_FIXED',
        `${problem.label} çözüldü (${tl(price(problem.cost))}).`,
      )
    }
  }
}
