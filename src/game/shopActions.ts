import { sbText } from '../format'
import { averageLoyalty, offersFor } from '../portfolio/catalog'
import { OFFICES, PROGRAM_LEVEL } from '../economy'
import { programDone } from '../dev'
/** Office purchases: moving, perks, gear, decor and late-game spending. */
import { monthName } from '../calendar'
import { charge, tl } from './shared'
import { completeGearPrice, computerPrice, decorPrice, latePrice, movePrice, perkPrice, piecePrice } from '../prices'
import { rejected, safeSubtract, withFeedback, type GameAction, type GameState } from './state'
import { applyToTeam, fairBonus, inSeason, lateItem, monthsUntil, offerMonthsOf } from '../lateGame'
import { marketingOffers } from '../portfolio/spendingRules'
import { leadRival, RIVAL_PROFILES, restoreRivalFirms } from '../rivals'
import { MOVE_CAPACITY_PERCENT, OFFICE_NAMES_TO, coolingOff, portfolioMonth, type Portfolio } from '../portfolio/model'
import { upgradeStatus } from '../portfolio/month'
import { sellBuilding } from './creditActions'
import { FOUNDER_ID } from '../portfolio/board'
import { founderGearView } from '../portfolio/capacity'
import { COMPLETE_DISCOUNT_PERCENT, COMPUTERS, DECOR, DECOR_REPUTATION_GAIN, GEAR_LEVEL, PERKS, PIECES, PIECE_IDS, clampReputation, computerState, missingGear, pieceState, type PersonGear } from '../shop'

export type ShopAction = Extract<GameAction, { type: 'UPGRADE_OFFICE' | 'BUY_PERK' | 'SET_PROGRAM' | 'BUY_PIECE' | 'BUY_COMPUTER' | 'COMPLETE_GEAR' | 'BUY_DECOR' | 'BUY_LATE' }>

/** The person an equipment action is about: 'founder' or an employee id. */
function personOf(pf: Portfolio, id: string): { name: string; gear: PersonGear } | null {
  if (id === FOUNDER_ID) return { name: 'Kurucu', gear: pf.founderGear }
  const employee = pf.employees.find((item) => item.id === id)
  return employee ? { name: employee.name, gear: employee.gear } : null
}

function withGear(pf: Portfolio, id: string, gear: PersonGear): Portfolio {
  return id === FOUNDER_ID ? { ...pf, founderGear: gear } : { ...pf, employees: pf.employees.map((e) => (e.id === id ? { ...e, gear } : e)) }
}

export function shopActions(state: GameState, pf: Portfolio, action: ShopAction): GameState {
  switch (action.type) {
    case 'UPGRADE_OFFICE': {
      if (pf.level >= 5) return rejected(state, 'ALREADY_UPGRADED', 'Zaten en büyük ofistesin.')
      const status = upgradeStatus(pf, state.cash)
      const spec = status.spec!
      const { terms } = spec
      if (!status.ready) {
        return rejected(state, 'UPGRADE_NOT_READY', `Taşınma şartları henüz tamamlanmadı: ${terms.clients ? `${terms.clients} müşteri ve gecikmesiz bir ay` : `${sbText(terms.sb ?? 0)} iş`}, ${tl(terms.cash)} kasa${terms.reputation > 0 ? ` ve ${terms.reputation} itibar` : ''} gerekir.`)
      }
      const level = status.target!
      const moveCost = movePrice(pf, state.month, level)
      // An owned building stays behind: it is sold with the move (its value counted toward the cash term).
      const sold = sellBuilding(pf, state.month)
      const cash = safeSubtract(state.cash + (sold?.cashIn ?? 0), moveCost)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      const unavailable = [...pf.clients.map((client) => client.id), ...coolingOff(pf, state.month)]
      // A move opens the new floor's market immediately; keep the existing monthly offer limit.
      const offerIds = offersFor(pf.seed, state.month, unavailable, pf.reputation, pf.perks, level, averageLoyalty(pf.clients), fairBonus(pf.late, state.month) + marketingOffers(pf), marketingOffers(pf))
      return withFeedback(
        // Moving takes the week in progress: the team works at MOVE_CAPACITY_PERCENT that week.
        { ...state, cash, portfolio: { ...(sold?.portfolio ?? pf), level, offerIds, koksal: level >= 4 ? true : pf.koksal, advisor: level >= 4 ? undefined : pf.advisor, oneOff: pf.oneOff + moveCost, moveWeek: pf.week } },
        'success',
        'OFFICE_UPGRADED',
        `${OFFICE_NAMES_TO[level]} taşındınız! Taşınma bedeli ${tl(moveCost)}. Bu hafta taşınmayla geçiyor: kapasite %${MOVE_CAPACITY_PERCENT}.${level === 2 ? ' Tekir Abi Ekip sekmesinden işe alınabilir.' : level === 3 ? ` Yeni ofiste ${OFFICES[3].people} kişilik yer var.` : level === 4 ? ' Köksal Bey ayrı masasında işe başladı.' : ' Ekip sekmesinde departmanlar, üst katta yazılım ofisi açıldı.'}${sold ? ` ${sold.text}` : ''}`,
      )
    }

    case 'BUY_PERK': {
      const perk = PERKS[action.perkId]
      if (!Object.hasOwn(PERKS, action.perkId)) return rejected(state, 'UNKNOWN_PERK', 'Böyle bir yatırım yok.')
      if (pf.perks.includes(perk.id)) return rejected(state, 'PERK_OWNED', `${perk.label} zaten alındı.`)
      if (pf.level < perk.level) return rejected(state, 'LEVEL_REQUIRED', `${perk.label} için ${perk.level}. seviye ofis gerekir.`)
      if (perk.requires && !pf.perks.includes(perk.requires)) return rejected(state, 'PERK_ORDER', `Önce ${PERKS[perk.requires].label} almalısın.`)
      const cost = perkPrice(pf, state.month, perk.id)
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, perks: [...pf.perks, perk.id], oneOff: pf.oneOff + cost } },
        'success',
        'PERK_BOUGHT',
        `${perk.label} alındı (${tl(cost)}).`,
      )
    }

    case 'SET_PROGRAM': {
      if (pf.level < PROGRAM_LEVEL) return rejected(state, 'LEVEL_REQUIRED', 'Basit Bordro Programı 2. seviye ofiste açılır.')
      if (typeof action.on !== 'boolean') return rejected(state, 'BAD_PROGRAM', 'Geçersiz abonelik seçimi.')
      if (action.on && programDone(pf.dev)) return rejected(state, 'PROGRAM_OWNED', 'Kendi bordro programın çalışıyor.')
      return withFeedback({ ...state, portfolio: { ...pf, program: action.on } }, 'info', 'PROGRAM_CHANGED',
        action.on ? 'Basit Bordro Programı aboneliği açıldı.' : 'Basit Bordro Programı aboneliği kapatıldı.')
    }

    case 'BUY_PIECE': {
      if (pf.level < GEAR_LEVEL) return rejected(state, 'LEVEL_REQUIRED', `Ekipman için ${GEAR_LEVEL}. seviye ofis gerekir.`)
      if (!(PIECE_IDS as readonly string[]).includes(action.piece)) return rejected(state, 'UNKNOWN_GEAR', 'Böyle bir ekipman yok.')
      const who = personOf(pf, action.person)
      if (!who) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu kişi ekipte değil.')
      const month = portfolioMonth(pf)
      const piece = PIECES[action.piece]
      const have = pieceState(who.gear, action.piece, month)
      if (have === 'active') return rejected(state, 'GEAR_OWNED', `${who.name} için ${piece.label} zaten alındı.`)
      const cost = piecePrice(pf, state.month, action.piece)
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...withGear(pf, action.person, { ...who.gear, pieces: { ...who.gear.pieces, [action.piece]: month } }), oneOff: pf.oneOff + cost } },
        'success',
        'GEAR_BOUGHT',
        `${who.name}: ${piece.label} ${have === 'worn' ? 'yenilendi' : 'alındı'} (${tl(cost)}).`,
      )
    }

    case 'BUY_COMPUTER': {
      if (pf.level < GEAR_LEVEL) return rejected(state, 'LEVEL_REQUIRED', `Ekipman için ${GEAR_LEVEL}. seviye ofis gerekir.`)
      if (action.computer !== 'used' && action.computer !== 'new') return rejected(state, 'UNKNOWN_GEAR', 'Böyle bir bilgisayar yok.')
      if (action.person === FOUNDER_ID) return rejected(state, 'FOUNDER_COMPUTER', 'Kurucunun bilgisayarı hep yeni sayılır; yenilemeye gerek yok.')
      const who = personOf(pf, action.person)
      if (!who) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu kişi ekipte değil.')
      const month = portfolioMonth(pf)
      const have = computerState(who.gear, month)
      const computer = COMPUTERS[action.computer]
      if (have === 'new' || (have === 'used' && action.computer === 'used')) return rejected(state, 'GEAR_OWNED', `${who.name} için ${have === 'new' ? 'yeni' : 'ikinci el'} dizüstü zaten var.`)
      const cost = computerPrice(pf, state.month, action.computer)
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...withGear(pf, action.person, { ...who.gear, computer: action.computer, computerMonth: month }), oneOff: pf.oneOff + cost } },
        'success',
        'GEAR_BOUGHT',
        `${who.name}: ${computer.label} ${have === 'worn' ? 'yenilendi' : 'alındı'} (${tl(cost)}).`,
      )
    }

    case 'COMPLETE_GEAR': {
      if (pf.level < GEAR_LEVEL) return rejected(state, 'LEVEL_REQUIRED', `Ekipman için ${GEAR_LEVEL}. seviye ofis gerekir.`)
      const month = portfolioMonth(pf)
      const everyone = action.person === undefined
      const targets = everyone ? [FOUNDER_ID, ...pf.employees.map((e) => e.id)] : [action.person!]
      const people = targets.map((id) => ({ id, who: personOf(pf, id) }))
      if (people.some((entry) => !entry.who)) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu kişi ekipte değil.')
      // The founder's computer always counts as new, so only their pieces can be missing.
      const needs = people.map(({ id, who }) => ({ id, name: who!.name, gear: who!.gear, items: missingGear(id === FOUNDER_ID ? founderGearView(pf) : who!.gear, month) })).filter((entry) => entry.items.length > 0)
      const all = needs.flatMap((entry) => entry.items)
      if (all.length === 0) return rejected(state, 'GEAR_COMPLETE', everyone ? 'Herkesin ekipmanı tam.' : 'Bu kişinin ekipmanı zaten tam.')
      const cost = completeGearPrice(pf, state.month, all)
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      let next: Portfolio = { ...pf, oneOff: pf.oneOff + cost }
      for (const { id, gear: owned, items } of needs) {
        let gear = owned
        for (const { item } of items) gear = item === 'computer' ? { ...gear, computer: 'new', computerMonth: month } : { ...gear, pieces: { ...gear.pieces, [item]: month } }
        next = withGear(next, id, gear)
      }
      return withFeedback(
        { ...state, cash: spent, portfolio: next },
        'success',
        'GEAR_BOUGHT',
        everyone
          ? `Ekibin eksik ekipmanı tamamlandı: ${needs.length} kişiye ${all.length} parça, ${tl(cost)} (%${COMPLETE_DISCOUNT_PERCENT} indirimli).`
          : `${needs[0].name}: eksik ekipman tamamlandı, ${all.length} parça ${tl(cost)} (%${COMPLETE_DISCOUNT_PERCENT} indirimli).`,
      )
    }

    case 'BUY_DECOR': {
      const item = DECOR[action.decorId]
      if (!item) return rejected(state, 'UNKNOWN_DECOR', 'Böyle bir dekor yok.')
      if (pf.level < 2) return rejected(state, 'LEVEL_REQUIRED', 'Dekor için 2. seviye ofis gerekir.')
      if (pf.decor.includes(item.id)) return rejected(state, 'DECOR_OWNED', `${item.label} zaten ofiste.`)
      if (pf.reputation < item.reputation) return rejected(state, 'REPUTATION_LOW', `${item.label} için ${item.reputation} itibar gerekir.`)
      const cost = decorPrice(pf, state.month, item.id)
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, decor: [...pf.decor, item.id], oneOff: pf.oneOff + cost, reputation: clampReputation(pf.reputation + DECOR_REPUTATION_GAIN) } },
        'success',
        'DECOR_BOUGHT',
        `${item.label} ofise kondu (${tl(cost)}). İtibar +${DECOR_REPUTATION_GAIN}.`,
      )
    }

    case 'BUY_LATE': {
      const item = lateItem(action.itemId)
      if (!item) return rejected(state, 'UNKNOWN_ITEM', 'Böyle bir harcama yok.')
      if (pf.level < item.level) return rejected(state, 'LEVEL_REQUIRED', `${item.label} için ${item.level}. seviye ofis gerekir.`)
      if (!inSeason(item, state.month)) return rejected(state, 'NOT_SEASON', `${item.label} her yıl ${monthName(item.month!)} ayında yapılır.`)
      const wait = monthsUntil(pf.late, item, state.month)
      if (wait > 0) return rejected(state, 'COOLDOWN', `${item.label} için ${wait} ay beklemelisin.`)
      if (item.kind === 'party' && pf.employees.length === 0) return rejected(state, 'NO_TEAM', 'Önce ekibini kur.')
      const firms = restoreRivalFirms(pf.late, pf.seed, state.month, pf.rivalOfferMonth)
      const lead = leadRival(firms)
      if (item.rival && firms[lead].pressure === 0) return rejected(state, 'NO_PRESSURE', 'Rakip baskısı şu an yok; kampanya boşa gider.')
      const cost = latePrice(pf, state.month, item)
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      const next: Portfolio = {
        ...pf,
        oneOff: pf.oneOff + cost,
        employees: applyToTeam(pf.employees, item),
        reputation: item.reputation ? clampReputation(pf.reputation + item.reputation) : pf.reputation,
        clients: item.loyalty ? pf.clients.map((c) => ({ ...c, loyalty: Math.min(100, c.loyalty + item.loyalty!) })) : pf.clients,
        late: {
          ...(item.rival ? { firms: { ...firms, [lead]: { ...firms[lead], pressure: Math.max(0, firms[lead].pressure - item.rival) } } } : pf.late),
          last: { ...pf.late.last, [item.id]: state.month },
        },
      }
      return withFeedback(
        { ...state, cash: spent, portfolio: next },
        'success',
        'LATE_BOUGHT',
        `${item.label} tamam (${tl(cost)}).${item.kind === 'fair' ? ' Standda ilgi büyüktü: itibar ve müşteri memnuniyeti arttı, gelecek ay bir teklif daha gelebilir.' : item.kind === 'rival' ? ` ${RIVAL_PROFILES[lead].name} baskısı hafifledi.` : item.kind === 'pr' ? ` İtibar +${item.reputation ?? 0}; ${offerMonthsOf(item)} ay boyunca her ay bir teklif daha gelir.` : ' Ekip memnun.'}`,
      )
    }
  }
}
