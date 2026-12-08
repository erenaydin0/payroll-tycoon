/**
 * The full text of a pending event card (title, body, choices with their effects) for the card modal. Kept out of
 * eventRules.ts so this text loads with the lazy card modal; the feed uses eventTitle (eventRules.ts).
 */
import { countText, sbText, tl as money } from './format'
import { wagePercentOf } from './portfolio/card'
import { interimSalary, salaryBand, severancePay } from './economy'
import { INFORMAL } from './portfolio/incentives'
import { officeLoad } from './loadView'
import { squeezeText } from './squeeze'
import { effect, type DecisionEffect } from './decisionImpact'
import { refundablePrepayment } from './portfolio/prepayment'
import { describeOpportunity } from './opportunityView'
/**
 * Payroll Tycoon - random event cards. A card may be drawn at the start of each
 * week (week 1 is the month-start agenda; calendar month 4 always opens with the planned
 * document-delay card), shows two choices with their costs and risks, and must be
 * answered before any month-start decision or the week's work. Everything is
 * deterministic from the save's seed.
 */
import { catalogEntry, capacityOf, weekCapacityBudget, workloadFor, employeeErrorRate, errorRisk, portfolioMonth, type Portfolio, coolingOff } from './portfolio'
import { RIVAL_PROFILES } from './rivals'
import { titleOf, INTERN_MONTHS, PROMOTION_ERROR, PROMOTION_MORALE, TALENTS, eligibleForPromotion, mentorships } from './crew'
import { describeStory } from './storyView'
import { RISK_BOOST_MAX, type EventChoice, type EventId, type PendingEvent } from './events'
import { COLLECTION_LOSS_PERCENT, COMPROMISE_LOSS_PERCENT, INTERIM_MORALE, INTERIM_WAIT_MORALE, LEGAL_SATISFACTION, LEGAL_SUCCESS_PERCENT, OUTAGE_WAIT_RISK, RIVAL_DISCOUNT_SATISFACTION, RIVAL_REFUSE_SATISFACTION, RUSH_RISK, SICK_RISK, URGENT_ACCEPT_SATISFACTION, URGENT_REFUSE_SATISFACTION, URGENT_RISK, VISIT_HOSTING_BONUS, VISIT_HOSTING_REPUTATION, VISIT_LOYALTY, WEDDING_RISK, hostedLoyalty, impressionBand, impressionText, internSeason, legalCost, officeImpression, raiseLossPercent, resolveEvent, rivalLossPercent, rushCost, wageOf } from './eventRules'

export interface EventChoiceView {
  id: EventChoice
  label: string
  effects: DecisionEffect[]
}

export interface EventView {
  id: EventId
  title: string
  body: string
  choices: EventChoiceView[]
  /** Set for client story chapters: the "Hikâye · 1/3" tag and the client's name. */
  story?: { tag: string; clientName: string }
}

export function describeEvent(ev: PendingEvent, pf: Portfolio, month?: number): EventView {
  const client = ev.clientId ? catalogEntry(ev.clientId) : undefined
  const person = pf.employees.find((e) => e.id === ev.employeeId)
  const risk = errorRisk(pf)
  const refund = ev.clientId ? refundablePrepayment(pf, ev.clientId) : 0
  const riskAfter = (extra: number) => {
    const next = errorRisk({ ...pf, riskBoost: Math.min(RISK_BOOST_MAX, pf.riskBoost + extra) })
    return effect('risk', next > risk ? 'caution' : 'neutral', `Hata riski %${risk} → %${next} bu ay`)
  }
  // Capacity previews use only deterministic choices and the same budget as actual week processing.
  const capacityAfter = (choice: EventChoice, period: 'week' | 'month' = 'week') => {
    const measure = period === 'week' ? weekCapacityBudget : capacityOf
    const before = measure(pf)
    const result = resolveEvent({ ...pf, event: ev }, choice, month ?? (pf.history.at(-1)?.month ?? 0) + 1)
    const after = result ? measure(result.portfolio) : before
    const label = period === 'week' ? 'Bu hafta kapasite' : 'Aylık kapasite'
    return effect('capacity', after > before ? 'gain' : after < before ? 'loss' : 'neutral', `${label} ${countText(before)} → ${sbText(after)}`)
  }

  switch (ev.id) {
    case 'story': {
      const view = describeStory(ev, pf)
      if (!view) return { id: ev.id, title: 'Müşteri hikâyesi', body: 'Bu hikâye kaldığı yerden devam edemiyor.', choices: [{ id: 'a', label: 'Tamam', effects: [effect('status', 'neutral', 'Değişiklik yok')] }, { id: 'b', label: 'Geç', effects: [effect('status', 'neutral', 'Değişiklik yok')] }] }
      const choices = view.choices.map((choice) => {
        const capacity = capacityAfter(choice.id)
        if (capacity.tone === 'neutral') return choice
        return { ...choice, effects: [...choice.effects, capacity] }
      })
      return { id: ev.id, title: view.title, body: view.body, choices, story: { tag: view.tag, clientName: view.clientName } }
    }
    case 'headhunt': {
      const separationCapacity = capacityAfter('b', 'month')
      return { id: ev.id, title: 'Çalışanına transfer teklifi', body: `${ev.rivalId ? RIVAL_PROFILES[ev.rivalId].name : 'Büyük bir holding'}, ${person?.name ?? 'ekip üyene'} transfer teklifi yaptı.`,
        choices: [
          { id: 'a', label: 'Maaşını %20 artırıp tut', effects: [
            effect('cash', 'loss', `Aylık maaş +${money(ev.amount - (person?.salary ?? 0))} · yeni maaş ${money(ev.amount)}`),
            effect('morale', 'gain', '+5 moral'),
          ] },
          { id: 'b', label: 'Referans ver ve uğurla', effects: [
            effect('cash', 'loss', `−${money(person ? severancePay(person.salary, person.tenure) : 0)} tazminat · ay sonunda`),
            effect('people', 'loss', 'Çalışan ekipten ayrılır'),
            ...(separationCapacity.tone !== 'neutral' ? [separationCapacity] : []),
          ] },
        ] }
    }
    case 'urgent':
      return {
        id: ev.id,
        title: 'Acil bordro',
        body: `${client?.name} bu hafta içinde ek bir bordro hazırlanmasını istiyor. Ek ücret ödemeye hazır.`,
        choices: [
          { id: 'a', label: 'Kabul et', effects: [effect('cash', 'gain', `+${money(ev.amount)} ek ücret (ay sonunda)`), capacityAfter('a'), riskAfter(URGENT_RISK), effect('morale', 'gain', `Müşteri memnuniyeti +${URGENT_ACCEPT_SATISFACTION}`)] },
          { id: 'b', label: 'Geri çevir', effects: [effect('morale', 'loss', `Müşteri memnuniyeti ${URGENT_REFUSE_SATISFACTION}`)] },
        ],
      }
    case 'sick':
      return {
        id: ev.id,
        title: 'Çalışan hastalandı',
        body: `${person?.name} ateşli ve halsiz görünüyor. İzin verebilir ya da çalışmasını isteyebilirsin.`,
        choices: [
          { id: 'a', label: 'İzin ver', effects: [capacityAfter('a')] },
          { id: 'b', label: 'Çalıştır', effects: [riskAfter(SICK_RISK)] },
        ],
      }
    case 'outage':
      if (month === 4) {
        return {
          id: ev.id,
          title: 'Bordro belgeleri gecikti',
          body: 'Müşterinin gelecek bordro dosyasındaki düzeltme evrakları portala geç düştü. Hızlı aktarım için servis çağırabilir ya da bekletebilirsin.',
          choices: [
            { id: 'a', label: 'Hızlı aktarım al', effects: [effect('cash', 'loss', `−${money(ev.amount)} masraf (ay sonunda)`)] },
            { id: 'b', label: 'Bir hafta bekle', effects: [capacityAfter('b'), riskAfter(OUTAGE_WAIT_RISK)] },
          ],
        }
      }
      return {
        id: ev.id,
        title: 'Bilgisayar arızası',
        body: 'Ofisteki bilgisayarlardan biri açılmıyor. Teknik servis hemen gelebilir.',
        choices: [
          { id: 'a', label: 'Hemen onar', effects: [effect('cash', 'loss', `−${money(ev.amount)} (ay sonunda)`)] },
          { id: 'b', label: 'Bekle', effects: [capacityAfter('b'), riskAfter(OUTAGE_WAIT_RISK)] },
        ],
      }
    case 'rival-attack': {
      const rivalId = ev.rivalId ?? 'kartal'
      const rival = RIVAL_PROFILES[rivalId]
      return {
        id: ev.id,
        title: `${rival.name} müşterine teklif verdi`,
        body: `${rival.name} kurucusu ${rival.founder}, ${client?.name} için indirimli bir teklif hazırladı.${rivalId === 'kartal' ? ' “Bu dosyayı ikimiz de tanıyoruz. Bakalım bu kez kimi seçecekler?”' : ''}`,
        choices: [
          { id: 'a', label: 'Fiyat kır', effects: [effect('cash', 'loss', `−${money(ev.amount)} bu ay`), effect('morale', 'gain', 'Müşteri kalır · memnuniyet +5')] },
          { id: 'b', label: 'Ek değer sun', effects: [capacityAfter('b'), effect('morale', 'gain', 'Müşteri kalır · memnuniyet +8'), effect('reputation', 'gain', 'İtibar +1')] },
          { id: 'c', label: 'Müşteriyi bırak', effects: [effect('people', 'loss', 'Bu ay sözleşme biter'), effect('reputation', 'loss', 'Kapanışta itibar −5'), ...(refund ? [effect('cash', 'loss', `−${money(refund)} peşin ödeme iadesi`)] : [])] },
        ],
      }
    }
    case 'rival':
      return {
        id: ev.id,
        title: 'Rakip teklifi',
        body: `${client?.name}, ${ev.rivalId ? RIVAL_PROFILES[ev.rivalId].name + ' firmasının' : 'bir rakip ofisin'} daha düşük fiyat verdiğini söylüyor ve indirim istiyor.`,
        choices: [
          { id: 'a', label: 'İndirim ver', effects: [effect('cash', 'loss', `−${money(ev.amount)} bu ay`), effect('morale', 'gain', `Müşteri memnuniyeti +${RIVAL_DISCOUNT_SATISFACTION}`)] },
          { id: 'b', label: 'Reddet', effects: [effect('risk', 'caution', `%${rivalLossPercent(pf, ev.clientId)} ihtimalle müşteri ayrılır`), effect('morale', 'caution', `Kalırsa memnuniyeti ${RIVAL_REFUSE_SATISFACTION}`)] },
        ],
      }
    case 'referral': {
      if (client && coolingOff(pf, month ?? (pf.history.at(-1)?.month ?? 0) + 1).has(client.id)) {
        return { id: ev.id, title: 'Tavsiye kapandı', body: `${client.name} yakın zamanda ayrıldığı için bu ay yeniden teklif alamaz.`,
          choices: [{ id: 'b', label: 'Tamam', effects: [] }] }
      }
      const squeeze = client && squeezeText(pf, client)
      const load = client ? [effect('capacity', squeeze ? 'caution' : 'neutral',
        `Doluluk %${officeLoad(pf)} → %${officeLoad(pf, workloadFor(client, client.payrolls))}`)] : []
      return {
        id: ev.id,
        title: 'Tavsiye ile yeni müşteri',
        body: `${client?.name} (${client?.sector}) seni tavsiye üzerine buldu. Ödeme günü ${client?.deadline}. hafta; ay ortasında başlamak zor olabilir.`,
        choices: [
          { id: 'a', label: 'Kabul et', effects: [effect('cash', 'gain', `+${money(ev.amount)} imza primi (ay sonunda)`), effect('schedule', 'neutral', `Portföye eklenir, ${client?.deadline}. hafta teslim`), ...load, ...(squeeze ? [effect('schedule', 'caution', `Plana göre ${squeeze}`)] : [])] },
          { id: 'b', label: 'Geç', effects: [effect('status', 'neutral', 'Değişiklik yok')] },
        ],
      }
    }
    case 'collection':
      return {
        id: ev.id,
        title: 'Tahsilat sorunu',
        body: `${client?.name} ödediği tutarın bankada geri çevrildiğini söylüyor. Para ${money(ev.amount)}.`,
        choices: [
          { id: 'a', label: 'Hukuki takip', effects: [effect('cash', 'loss', `−${money(legalCost(pf, ev.amount))} masraf (ay sonunda)`), effect('risk', 'caution', `%${LEGAL_SUCCESS_PERCENT} ihtimalle sorun çözülür`), effect('cash', 'caution', `Aksi halde ayrıca −${money(Math.round((ev.amount * COLLECTION_LOSS_PERCENT) / 100 / 1_000) * 1_000)}`), effect('morale', 'loss', `Müşteri memnuniyeti −${Math.abs(LEGAL_SATISFACTION)} (sonuç ne olursa olsun)`)] },
          { id: 'b', label: 'Anlaşmaya razı ol', effects: [effect('cash', 'loss', `−${money(Math.round((ev.amount * COMPROMISE_LOSS_PERCENT) / 100 / 1_000) * 1_000)} (kesin)`)] },
        ],
      }
    case 'rush':
      return {
        id: ev.id,
        title: 'Bayram öncesi yoğunluk',
        body: 'Müşteriler bayramdan önce bordroların hazır olmasını istiyor; ofis telefonları susmuyor.',
        choices: [
          { id: 'a', label: 'Fazla mesai yap', effects: [capacityAfter('a'), effect('cash', 'loss', `−${money(rushCost(pf))} mesai (ay sonunda)`), riskAfter(RUSH_RISK)] },
          { id: 'b', label: 'Normal mesaide kal', effects: [effect('status', 'neutral', 'Değişiklik yok')] },
        ],
      }
    case 'interim': {
      const extra = pf.employees.reduce((sum, e) => sum + interimSalary(e.salary, salaryBand(e.level, wagePercentOf(e), wageOf(pf)), ev.amount) - e.salary, 0)
      return {
        id: ev.id,
        title: 'Ara zam talebi',
        body: `Fiyatlar bu yıl hızla arttı. Ekip, Ocak'ı beklemeden maaşlara %${ev.amount} ara zam istiyor. Ocak'ta yıllık zam yine yapılır; ara zam onun bir kısmını öne çeker.`,
        choices: [
          { id: 'a', label: `%${ev.amount} ara zam ver`, effects: [effect('cash', 'loss', `Maaşlar ayda +${money(extra)}, Ocak'a kadar`), effect('morale', 'gain', `Ekip morali +${INTERIM_MORALE}`)] },
          { id: 'b', label: "Ocak'ı bekleyin", effects: [effect('morale', 'loss', `Ekip morali −${INTERIM_WAIT_MORALE}`)] },
        ],
      }
    }
    case 'informal':
      return {
        id: ev.id,
        title: 'Sigortasız deneme süresi',
        body: `${person?.name ?? 'Yeni gelen çalışan'} için bir öneri var: “Deneme süresinde sigortasız başlasın, ${INFORMAL.months} ay ucuza gelir.” SGK denetimi her ay gelebilir.`,
        choices: [
          { id: 'a', label: 'Sigortasız başlasın', effects: [effect('cash', 'gain', `+${money(ev.amount)} prim ödenmez`), effect('risk', 'caution', `${INFORMAL.months} ay boyunca her ay %${INFORMAL.inspectionPercent} denetim riski`), effect('status', 'loss', `Yakalanırsa ${INFORMAL.banMonths} ay teşvik yok, son 12 ayın teşvikleri geri ödenir, itibar −${INFORMAL.reputation}`)] },
          { id: 'b', label: 'İlk günden sigortalı', effects: [effect('status', 'neutral', 'Teşvikler güvende')] },
        ],
      }
    case 'tea':
      return {
        id: ev.id,
        title: 'Tekir Abi çay dağıtıyor',
        body: 'Tekir Abi tepsisiyle masaları dolaşıyor: “Taze demlendi, soğutmayın!” Ofiste güzel bir hava var.',
        choices: [
          { id: 'a', label: 'Teşekkür et, çayı iç', effects: [effect('morale', 'gain', 'Ekip morali +2')] },
          { id: 'b', label: 'Sonra içerim', effects: [effect('status', 'neutral', 'Değişiklik yok')] },
        ],
      }
    case 'wedding':
      return {
        id: ev.id,
        title: 'Düğün izni',
        body: `${person?.name} bu ay evleniyor ve izin istiyor. Yüzü gülüyor, kafası bordroda değil.`,
        choices: [
          { id: 'a', label: 'İzin ver, tebrik et', effects: [capacityAfter('a'), effect('morale', 'gain', 'Ekip seni sever')] },
          { id: 'b', label: 'Yoğunluk var, olmaz', effects: [riskAfter(WEDDING_RISK)] },
        ],
      }
    case 'birthday':
      return {
        id: ev.id,
        title: 'Doğum günü',
        body: `${person?.name} bugün yaş günü. Ofiste kimse bir şey demedi ama gözü kapıda.`,
        choices: [
          { id: 'a', label: 'Pasta ve hediye', effects: [effect('cash', 'loss', `−${money(ev.amount)}`), capacityAfter('a')] },
          { id: 'b', label: 'Sözlü kutla', effects: [effect('status', 'neutral', 'Değişiklik yok')] },
        ],
      }
    case 'idea':
      return {
        id: ev.id,
        title: 'Çalışandan fikir',
        body: `${person?.name} klasör düzenini ve evrak akışını değiştirmeyi öneriyor; dosya dolabı ve etiket gerekiyor.`,
        choices: [
          { id: 'a', label: 'Dene', effects: [effect('cash', 'loss', `−${money(ev.amount)}`), capacityAfter('a')] },
          { id: 'b', label: 'Şimdilik kalsın', effects: [effect('status', 'neutral', 'Değişiklik yok')] },
        ],
      }
    case 'visit': {
      const score = officeImpression(pf)
      return {
        id: ev.id,
        title: 'Müşteri ziyareti',
        body: `${client?.name} yetkilileri ofisinizi görmek istiyor. Ofisin şu anki izlenimi: ${impressionText[impressionBand(score)]}.`,
        choices: [
          { id: 'a', label: 'Çay ve sunumla ağırla', effects: [effect('cash', 'loss', `−${money(ev.amount)} (ay sonunda)`), effect('reputation', 'neutral', `İzlenim: ${impressionText[impressionBand(score + VISIT_HOSTING_BONUS)]}`), effect('morale', hostedLoyalty(score) > 0 ? 'gain' : 'loss', `Müşteri memnuniyeti ${hostedLoyalty(score) > 0 ? '+' : ''}${hostedLoyalty(score)}`), effect('reputation', 'gain', `İtibar +${VISIT_HOSTING_REPUTATION + (impressionBand(score + VISIT_HOSTING_BONUS) === 'great' ? 3 : 0)}`)] },
          { id: 'b', label: 'Kısa bir görüşme yap', effects: [effect('reputation', 'neutral', `İzlenim: ${impressionText[impressionBand(score)]}`), effect('morale', VISIT_LOYALTY[impressionBand(score)] > 0 ? 'gain' : 'loss', `Müşteri memnuniyeti ${VISIT_LOYALTY[impressionBand(score)] > 0 ? '+' : ''}${VISIT_LOYALTY[impressionBand(score)]}`), ...(impressionBand(score) === 'great' ? [effect('reputation', 'gain', 'İtibar +3')] : [])] },
        ],
      }
    }
    case 'promotion': {
      const errorRate = person ? employeeErrorRate(person, false, mentorships(pf.employees).has(person.id)) : 0
      if (!person || !eligibleForPromotion(person, errorRate)) return {
        id: ev.id, title: 'Terfi değerlendirmesi', body: 'Bu terfi için kıdem, hata payı ve moral koşullarının birlikte karşılanması gerekiyor.',
        choices: [{ id: 'b', label: 'Tamam', effects: [effect('status', 'neutral', 'Değişiklik yok')] }],
      }
      return {
        id: ev.id,
        title: 'Terfi zamanı',
        body: `${person.name} ${person.tenure} aydır ekipte. Kişisel hata payı %${errorRate}; terfi için gereken süreyi doldurdu.`,
        choices: [
          { id: 'a', label: 'Terfi ver', effects: [effect('people', 'gain', `Unvan ${titleOf(person.level)} → ${titleOf(person.level + 1)}`), effect('cash', 'loss', `Aylık maaş ${money(person?.salary ?? 0)} → ${money(ev.amount)}`), capacityAfter('a', 'month'), effect('risk', 'gain', `Hata payı −${PROMOTION_ERROR}`), effect('morale', 'gain', `Moral +${PROMOTION_MORALE}`), ...Object.values(TALENTS).filter((talent) => talent.level === (person?.level ?? 1) + 1).map((talent) => effect('people', 'gain', `${talent.name} · ${talent.detail}`))] },
          { id: 'b', label: 'Şimdilik olmaz', effects: [effect('morale', 'loss', `Moral −${PROMOTION_MORALE}`)] },
        ],
      }
    }
    case 'intern':
      return {
        id: ev.id,
        title: 'Stajyer başvurusu',
        body: `“Merhaba, işletme bölümü 3. sınıf öğrencisiyim. ${internSeason(month ?? (pf.history[pf.history.length - 1]?.month ?? 0) + 1)} bir muhasebe ofisinde staj yapmak istiyorum; sizde çalışabilir miyim?”`,
        choices: [
          { id: 'a', label: `Stajyer al (${INTERN_MONTHS} ay)`, effects: [effect('cash', 'loss', `Aylık gider −${money(ev.amount)}`), capacityAfter('a', 'month'), effect('schedule', 'neutral', `${INTERN_MONTHS} ay çalışır`)] },
          { id: 'b', label: 'Bu yıl olmaz', effects: [effect('status', 'neutral', 'Değişiklik yok')] },
        ],
      }
    case 'raise':
      return {
        id: ev.id,
        title: 'Zam talebi',
        body: `${person?.name} maaşına zam istiyor; aksi halde başka bir teklifi değerlendireceğini söylüyor.`,
        choices: [
          { id: 'a', label: 'Zam ver', effects: [effect('cash', 'loss', `Aylık maaş ${money(person?.salary ?? 0)} → ${money(ev.amount)}`)] },
          { id: 'b', label: 'Reddet', effects: [effect('risk', 'caution', `%${raiseLossPercent(pf)} ihtimalle ayrılır`)] },
        ],
      }
    case 'opportunity':
      return { id: ev.id, ...describeOpportunity(ev, pf, month ?? portfolioMonth(pf)) }
  }
}

