/** Office purchases: moving, perks, desks, gear, decor and late-game spending. */
import { monthName } from '../calendar'
import { charge, tl } from './shared'
import { rejected, safeSubtract, withFeedback, type GameAction, type GameState } from './state'
import { applyToTeam, inSeason, lateItem, monthsUntil } from '../lateGame'
import { leadRival, RIVAL_PROFILES, restoreRivalFirms } from '../rivals'
import { OFFICE_NAMES_TO, SEATS, type Portfolio } from '../portfolio/model'
import { upgradeStatus } from '../portfolio/month'
import { DECOR, DECOR_REPUTATION_GAIN, DESK_LABEL, GEAR_COST, GEAR_ITEMS, GEAR_LABEL, GEAR_LEVEL, PERKS, clampReputation, deskCost, desksOf, remainingDeskGear } from '../shop'

export type ShopAction = Extract<GameAction, { type: 'UPGRADE_OFFICE' | 'BUY_PERK' | 'BUY_DESK' | 'BUY_GEAR' | 'BUY_REMAINING_GEAR' | 'BUY_DECOR' | 'BUY_LATE' }>

export function shopActions(state: GameState, pf: Portfolio, action: ShopAction): GameState {
  switch (action.type) {
    case 'UPGRADE_OFFICE': {
      if (pf.level >= 5) return rejected(state, 'ALREADY_UPGRADED', 'Zaten en büyük ofistesin.')
      const status = upgradeStatus(pf, state.cash)
      const spec = status.spec!
      if (!status.ready) {
        return rejected(state, 'UPGRADE_NOT_READY', `Taşınma şartları henüz tamamlanmadı: ${spec.clients} müşteri, ${tl(spec.cash)} kasa${spec.reputation > 0 ? `, ${spec.reputation} itibar` : ''} ve gecikmesiz bir ay gerekir.`)
      }
      const cash = safeSubtract(state.cash, spec.cost)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      const level = status.target!
      return withFeedback(
        { ...state, cash, portfolio: { ...pf, level, goksel: level >= 4 ? true : pf.goksel, oneOff: pf.oneOff + spec.cost } },
        'success',
        'OFFICE_UPGRADED',
        `${OFFICE_NAMES_TO[level]} taşındınız! Taşınma bedeli ${tl(spec.cost)}.${level === 2 ? ' Tekir Abi Ekip sekmesinden işe alınabilir.' : level === 3 ? ` Cam duvarlı yeni ofiste ${SEATS[3]} çalışan masasına yer var.` : level === 4 ? ' Köksal Bey ayrı masasında işe başladı.' : ' Ekip sekmesinde departmanlar, üst katta yazılım ofisi açıldı.'}`,
      )
    }

    case 'BUY_PERK': {
      const perk = PERKS[action.perkId]
      if (!perk) return rejected(state, 'UNKNOWN_PERK', 'Böyle bir yatırım yok.')
      if (pf.perks.includes(perk.id)) return rejected(state, 'PERK_OWNED', `${perk.label} zaten alındı.`)
      if (pf.level < perk.level) return rejected(state, 'LEVEL_REQUIRED', `${perk.label} için ${perk.level}. seviye ofis gerekir.`)
      if (perk.requires && !pf.perks.includes(perk.requires)) return rejected(state, 'PERK_ORDER', `Önce ${PERKS[perk.requires].label} almalısın.`)
      const spent = charge(state, perk.cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, perks: [...pf.perks, perk.id], oneOff: pf.oneOff + perk.cost } },
        'success',
        'PERK_BOUGHT',
        `${perk.label} alındı (${tl(perk.cost)}).`,
      )
    }

    case 'BUY_DESK': {
      if (pf.level < 2) return rejected(state, 'LEVEL_REQUIRED', 'Çalışan masası için 2. seviye ofis gerekir.')
      if (pf.desks >= SEATS[pf.level]) return rejected(state, 'DESKS_FULL', `Bu ofiste en fazla ${SEATS[pf.level]} çalışan masası olur; her masaya iki kişi oturabilir.`)
      const cost = deskCost(pf.desks)
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, desks: pf.desks + 1, oneOff: pf.oneOff + cost } },
        'success',
        'DESK_BOUGHT',
        `Yeni masa alındı (${tl(cost)}). Bir masaya en fazla iki kişi oturur.`,
      )
    }

    case 'BUY_GEAR': {
      if (!(GEAR_ITEMS as readonly string[]).includes(action.item)) return rejected(state, 'UNKNOWN_GEAR', 'Böyle bir ekipman yok.')
      if (pf.level < GEAR_LEVEL) return rejected(state, 'LEVEL_REQUIRED', `Ekipman için ${GEAR_LEVEL}. seviye ofis gerekir.`)
      if (!desksOf(pf.desks).includes(action.desk)) return rejected(state, 'NO_SUCH_DESK', 'Bu ofiste böyle bir masa yok.')
      const have = pf.gear[action.desk]
      const want = action.item === 'ergo' ? 1 : 2
      if (have >= want) return rejected(state, 'GEAR_OWNED', `${DESK_LABEL[action.desk]} için ${GEAR_LABEL[action.item]} zaten alındı.`)
      if (have < want - 1) return rejected(state, 'GEAR_ORDER', `Önce ${GEAR_LABEL.ergo} almalısın.`)
      const cost = GEAR_COST[action.item]
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, gear: { ...pf.gear, [action.desk]: want }, oneOff: pf.oneOff + cost } },
        'success',
        'GEAR_BOUGHT',
        `${DESK_LABEL[action.desk]}: ${GEAR_LABEL[action.item]} alındı (${tl(cost)}).`,
      )
    }

    case 'BUY_REMAINING_GEAR': {
      if (pf.level < GEAR_LEVEL) return rejected(state, 'LEVEL_REQUIRED', `Ekipman için ${GEAR_LEVEL}. seviye ofis gerekir.`)
      const { gear, count, cost } = remainingDeskGear(pf.gear, pf.desks)
      if (count === 0) return rejected(state, 'GEAR_OWNED', 'Tüm masaların ekipmanı tamam.')
      const spent = charge(state, cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, gear, oneOff: pf.oneOff + cost } },
        'success',
        'GEAR_BOUGHT',
        `${count} masanın ekipmanı tamamlandı (${tl(cost)}).`,
      )
    }

    case 'BUY_DECOR': {
      const item = DECOR[action.decorId]
      if (!item) return rejected(state, 'UNKNOWN_DECOR', 'Böyle bir dekor yok.')
      if (pf.level < 2) return rejected(state, 'LEVEL_REQUIRED', 'Dekor için 2. seviye ofis gerekir.')
      if (pf.decor.includes(item.id)) return rejected(state, 'DECOR_OWNED', `${item.label} zaten ofiste.`)
      if (pf.reputation < item.reputation) return rejected(state, 'REPUTATION_LOW', `${item.label} için ${item.reputation} itibar gerekir.`)
      const spent = charge(state, item.cost)
      if (typeof spent !== 'number') return spent
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, decor: [...pf.decor, item.id], oneOff: pf.oneOff + item.cost, reputation: clampReputation(pf.reputation + DECOR_REPUTATION_GAIN) } },
        'success',
        'DECOR_BOUGHT',
        `${item.label} ofise kondu (${tl(item.cost)}). İtibar +${DECOR_REPUTATION_GAIN}.`,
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
      const spent = charge(state, item.cost)
      if (typeof spent !== 'number') return spent
      const next: Portfolio = {
        ...pf,
        oneOff: pf.oneOff + item.cost,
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
        `${item.label} tamam (${tl(item.cost)}).${item.kind === 'fair' ? ' Standda ilgi büyüktü: itibar ve müşteri memnuniyeti arttı, gelecek ay bir teklif daha gelebilir.' : item.kind === 'rival' ? ` ${RIVAL_PROFILES[lead].name} baskısı hafifledi.` : ' Ekip memnun.'}`,
      )
    }
  }
}
