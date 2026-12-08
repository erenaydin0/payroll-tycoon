import { INDEX_BASE, priceIndex, priced } from './inflation'
import { portfolioMonth } from './portfolio/model'
import { roundSb } from './economy'
/**
 * Payroll Tycoon - client story chains. Each chain is tied to one catalog client and tells 2-3 chapters
 * over several months. A chapter is an ordinary two-choice event card (it takes the place of a random
 * event, see rollEvent); the choices made earlier decide what the next chapter says and offers.
 * Effects use existing levers only: fee, payrolls, loyalty, reputation, one-off money, week capacity,
 * a new offer in the offer list, a client leaving.
 */
import {
  MAX_RAISE,
  catalogEntry,
  clientPayrollMax,
  mulberry32,
  payrollRange,
  workloadFor,
  type Portfolio,
  type PortfolioClient,
  coolingOff,
} from './portfolio'
import { clampReputation, minReputationFor, offerLimitFor } from './shop'
import { STORY_CHAPTERS, STORY_IDS, revenueShare, WEEK_MOD_MAX, WEEK_MOD_MIN, type PendingEvent, type StoryId } from './events'

/** Story amounts are written in first-year prices; they follow the price level of the month they happen in. */
export const storyMoney = (level: Portfolio['level'], amount: number, index = INDEX_BASE) =>
  Math.sign(amount) * Math.max(priced(Math.abs(amount), index), revenueShare(level, 5, index))

/** Share (percent) of drawn event cards that become a story chapter when one is due. */
export const STORY_SHARE_PERCENT = 40
/** A story chapter only comes up once the office has this many clients. */
export const STORY_MIN_CLIENTS = 3

export interface StoryFx {
  money?: number // signed kuruş, booked at month end
  loyalty?: number
  raise?: number // fee raise, percentage points
  payrollTarget?: number // branch expansion increases the roster to this headcount
  payrolls?: number // more payrolls (workload follows)
  reputation?: number
  weekMod?: number // signed sb for this week
  offer?: readonly string[] // catalog ids, first eligible one joins the offer list
  leave?: boolean // the client leaves
}

/** A choice's rule: what happens. Its button label is in storyTexts.ts, with the chapter's body. */
interface StoryChoice {
  result: string
  fx: StoryFx
}

/** A chapter's rule. The body and the choice labels are only shown on the card: storyTexts.ts, keyed by the title. */
export interface StoryChapter {
  title: string
  choices: [StoryChoice, StoryChoice]
  /** Months until the next chapter may appear. */
  delay: number
}

interface StoryDef {
  clientId: string
  /** The chapter for the 1-based index, given the choices made so far ('' for the first). */
  chapter: (index: number, path: string) => StoryChapter
}

const GROWTH_STORIES = {
  'ahmet-efendi-subeler': {
    clientId: 'ahmet-efendi-kahveci',
    ages: [12, 30, 54],
    targets: [8, 15, 25],
    titles: ['Ahmet Efendi ikinci dükkânı açıyor', 'Kahveci semt dışına çıkıyor', 'Ahmet Efendi artık bir zincir'],
  },
  'carsi-bakkal-subeler': {
    clientId: 'carsi-bakkal',
    ages: [10, 24, 48],
    targets: [6, 12, 20],
    titles: ['Bakkalın ikinci kasası', 'Çarşı Bakkal yeni mahallede', 'Bakkaldan üç şubeli markete'],
  },
} as const

const c = (result: string, fx: StoryFx): StoryChoice => ({ result, fx })

function growthStory(id: keyof typeof GROWTH_STORIES): StoryDef {
  const spec = GROWTH_STORIES[id]
  return {
    clientId: spec.clientId,
    chapter: (index) => ({
      title: spec.titles[index - 1],
      delay: 12,
      choices: [
        c('Yeni şubelerin bordrosu da ofisine emanet.', { payrollTarget: spec.targets[index - 1], loyalty: 5, reputation: 2 }),
        c('Mevcut bordrolar sende kaldı. Yeni şubeler kendi dosyalarını tutacak.', { loyalty: -2 }),
      ],
    }),
  }
}

export const STORIES: Record<StoryId, StoryDef> = {
  'ahmet-efendi-subeler': growthStory('ahmet-efendi-subeler'),
  'carsi-bakkal-subeler': growthStory('carsi-bakkal-subeler'),
  // A bakery opens a second branch, then asks for a discount (or is lured away), then refers a friend (or walks).
  'mavi-firin-ikinci-sube': {
    clientId: 'mavi-firin',
    chapter: (index, path) => {
      const last = path[path.length - 1]
      if (index === 1) {
        return {
          title: 'Fırının ikinci şubesi', delay: 3,
          choices: [
            c('İkinci şube açıldı; bordro sayısı arttı, ücret de yükseldi. Ofiste taze simit kokusu var.', { payrolls: 3, raise: 8 }),
            c('Usta “Peki, tek şubeyle devam” dedi ama yüzü uzadı.', { loyalty: -4 }),
          ],
        }
      }
      if (index === 2) {
        return last === 'a'
          ? {
              title: 'Fırında toplu fiyat', delay: 3,
              choices: [
                c('Küçük bir indirim yaptın; usta “Şerefine bir tepsi poğaça” dedi.', { money: -200_000, loyalty: 10 }),
                c('Usta “Hesap hesaptır” diyerek geri çekildi ama biraz küstü.', { loyalty: -5 }),
              ],
            }
          : {
              title: 'Rakip ofis kapıda', delay: 3,
              choices: [
                c('Küçük bir indirimle usta ikna oldu, yine dostsunuz.', { money: -150_000, loyalty: 8 }),
                c('Usta başını salladı ama rakibin kartvizitini cebine koydu.', { loyalty: -6 }),
              ],
            }
      }
      return last === 'a'
        ? {
            title: 'Usta arkadaşını getirdi', delay: 0,
            choices: [
              c('Usta arkadaşını getirdi.', { offer: ['simit-sarnici', 'carsi-bakkal', 'cayci-cemal'], reputation: 2, loyalty: 4 }),
              c('Kartını bıraktın; tavsiye mahallede yayıldı.', { reputation: 1, loyalty: 3 }),
            ],
          }
        : {
            title: 'Fırıncı kırgın', delay: 0,
            choices: [
              c('Bir pasta ısmarlayıp gönlünü aldın; usta yumuşadı.', { money: -200_000, loyalty: 14 }),
              c('Mavi Fırın başka bir ofise geçti. Ofiste kısa bir sessizlik oldu.', { leave: true }),
            ],
          }
    },
  },

  // A client who keeps changing his lists: patience pays off with a referral, otherwise he is lost.
  'mert-nalbur-degisen-liste': {
    clientId: 'mert-nalbur',
    chapter: (index, path) => {
      const last = path[path.length - 1]
      if (index === 1) {
        return {
          title: 'Yine yeni liste', delay: 2,
          choices: [
            c('Listeyi baştan yazdın; Mert Usta “Sağ ol evladım” dedi.', { weekMod: -10, loyalty: 6 }),
            c('Mert Usta homurdandı ama tarihi deftere yazdı.', { loyalty: -6 }),
          ],
        }
      }
      if (index === 2) {
        return last === 'a'
          ? {
              title: 'Not defteri', delay: 3,
              choices: [
                c('Notları yan yana oturup düzenlediniz; usta ilk kez “planlı” görünüyor.', { weekMod: -10, loyalty: 5 }),
                c('Ek hizmet bedelini yazdın; usta “Haklısın” deyip kabul etti.', { raise: 8, loyalty: -4 }),
              ],
            }
          : {
              title: 'Fatura itirazı', delay: 3,
              choices: [
                c('Düzeltmeyi yaptın; Mert Usta utanıp bir çay ısmarladı.', { weekMod: -10, loyalty: 8 }),
                c('Kuralı hatırlattın; usta somurttu.', { loyalty: -6 }),
              ],
            }
      }
      return path === 'aa'
        ? {
            title: 'Mert Usta teşekkür ediyor', delay: 0,
            choices: [
              c('Usta bir meslektaşını yönlendirdi.', { offer: ['kustas'], reputation: 3 }),
              c('Bir kutu lokumla ayrıldın; usta dükkânda seni övüyor.', { money: 75_000, loyalty: 4 }),
            ],
          }
        : {
            title: 'Usta kararsız', delay: 0,
            choices: [
              c('Aylık sabit bir takvim kurdunuz; usta söz verdi: “Tarihte değişiklik yok.”', { loyalty: 10 }),
              c('Mert Usta bordro işini kendine aldı. İyi şanslar, usta.', { leave: true }),
            ],
          }
    },
  },

  // A client's HR manager moves to a big company and brings it along if she was treated well.
  'deniz-kafe-ik-muduru': {
    clientId: 'deniz-kafe',
    chapter: (index, path) => {
      if (index === 1) {
        return {
          title: 'Selin Hanım’ın acelesi', delay: 3,
          choices: [
            c('Bildirgeyi bir solukta çıkardın; Selin Hanım “Meleksin” dedi.', { weekMod: -10, loyalty: 5 }),
            c('Bildirge ertesi gün yetişti; Selin Hanım hafifçe soğuk.', { loyalty: -3 }),
          ],
        }
      }
      return path === 'a'
        ? {
            title: 'Selin Hanım terfi etti', delay: 0,
            choices: [
              c('Selin Hanım seni yeni şirketine tavsiye etti.', { offer: ['yildirim-lojistik', 'atlas-tekstil', 'mor-dershane', 'kuzey-market', 'anka-nakliyat'], reputation: 2 }),
              c('Tebrik edip kafeye odaklandın; Deniz Kafe sadakatini hissetti.', { loyalty: 6 }),
            ],
          }
        : {
            title: 'Yeni İK, yeni sorular', delay: 0,
            choices: [
              c('Bir sunum hazırladın; yeni yönetici ikna oldu.', { weekMod: -10, loyalty: 6 }),
              c('Beklediniz; yeni yönetici pek ikna olmadı.', { loyalty: -5 }),
            ],
          }
    },
  },

  // A supermarket is bought by a holding: fee renegotiation.
  'kuzey-market-holding': {
    clientId: 'kuzey-market',
    chapter: (index, path) => {
      if (index === 1) {
        return {
          title: 'Market el değiştirdi', delay: 3,
          choices: [
            c('Holding fiyatı kıyaslayıp “makul” buldu; yeni listeyi imzaladı.', { raise: 10, loyalty: -4 }),
            c('Yeni yönetim sabit fiyatı sevdi; ilişki tazelendi.', { loyalty: 6 }),
          ],
        }
      }
      return path === 'a'
        ? {
            title: 'Holding bordroyu birleştiriyor', delay: 0,
            choices: [
              c('İki şube de sana geçti; iş yükü ve ücret arttı.', { payrolls: 4, raise: 5, weekMod: -10 }),
              c('Kapsamı büyütmedin; holding bunu not etti.', { loyalty: -3 }),
            ],
          }
        : {
            title: 'Standart fiyat dayatması', delay: 0,
            choices: [
              c('Küçük indirimi kabul ettin; satın alma müdürü gülümsedi.', { money: -600_000, loyalty: 8 }),
              c('Hayır dedin; satın alma müdürü “Düşüneceğiz” diye not aldı.', { loyalty: -10 }),
            ],
          }
    },
  },

  // A seasonal guesthouse: summer staff, an off-season payment squeeze, and a hotel friend.
  'sahil-pansiyon-sezon': {
    clientId: 'sahil-pansiyon',
    chapter: (index, path) => {
      const last = path[path.length - 1]
      if (index === 1) {
        return {
          title: 'Yaz sezonu açıldı', delay: 4,
          choices: [
            c('Mevsimlik elemanların bordrosu geldi; ofiste kum kokusu.', { payrolls: 3, raise: 5, weekMod: -10 }),
            c('Mevsimlikleri almadın; pansiyoncu “anladım” dedi ama kaşları çatıldı.', { loyalty: -3 }),
          ],
        }
      }
      if (index === 2) {
        return {
          title: 'Sezon bitti', delay: 3,
          choices: [
            c('Taksitlendirdin; pansiyoncu gözleri dolarak teşekkür etti.', { money: -150_000, loyalty: 10 }),
            c('Tam ödeme istedin; pansiyoncu bir iç çekti.', { loyalty: -6 }),
          ],
        }
      }
      return last === 'a'
        ? {
            title: 'Pansiyoncunun otelci arkadaşı', delay: 0,
            choices: [
              c('Otelci bir kahve içmeye geldi.', { offer: ['bogaz-otel', 'anka-nakliyat', 'deniz-kafe'], reputation: 2 }),
              c('Teşekkür ettin; pansiyoncu seni herkese anlatıyor.', { loyalty: 4 }),
            ],
          }
        : {
            title: 'Pansiyoncu hâlâ dargın', delay: 0,
            choices: [
              c('Küçük bir iyilikle gönlünü aldın.', { money: -150_000, loyalty: 10 }),
              c('Sessiz kaldın; pansiyoncu da.', { loyalty: -4 }),
            ],
          }
    },
  },

  // A hairdresser puts the office's name in the shop window; neighbours follow.
  'yildiz-kuafor-tabela': {
    clientId: 'yildiz-kuafor',
    chapter: (index, path) => {
      if (index === 1) {
        return {
          title: 'Kuaför vitrini', delay: 3,
          choices: [
            c('Tabela asıldı; mahalle sakinleri ofisin adını okumaya başladı.', { money: -100_000, reputation: 3 }),
            c('Tabelaya gerek yok dedin; kuaför bu alçakgönüllülüğe bayıldı.', { loyalty: 4 }),
          ],
        }
      }
      return path === 'a'
        ? {
            title: 'Mahalle esnafı kapıda', delay: 0,
            choices: [
              c('Esnafla görüştün.', { offer: ['cicek-atolyesi', 'carsi-bakkal', 'ege-kirtasiye', 'yesil-oto'], loyalty: 3 }),
              c('Yoğun olduğunu söyledin; esnaf “biz bekleriz” dedi.', { reputation: 1 }),
            ],
          }
        : {
            title: 'Evrak yığını', delay: 0,
            choices: [
              c('Yığını sıraladın; kuaför “Saçımı bile sen yapsan” dedi.', { weekMod: -10, loyalty: 6 }),
              c('Randevu verdin; kuaför kaşını kaldırdı.', { loyalty: -3 }),
            ],
          }
    },
  },

  // A pharmacy audit: help in time and the pharmacist is grateful; leave her alone and she pays the fine.
  'lale-eczanesi-denetim': {
    clientId: 'lale-eczanesi',
    chapter: (index, path) => {
      if (index === 1) {
        return {
          title: 'Kurum denetimi', delay: 2,
          choices: [
            c('Evrakları gece yarısına kadar hazırladın; eczacı “Çayı ben ısmarlarım” dedi.', { weekMod: -15, loyalty: 8 }),
            c('Eczacı evrakları kendi halletmeye çalıştı; sinirleri gergin.', { loyalty: -5 }),
          ],
        }
      }
      return path === 'a'
        ? {
            title: 'Denetim tertemiz', delay: 0,
            choices: [
              c('Primi aldın; eczacı hâlâ gülümsüyor.', { money: 400_000 }),
              c('Eczacı sana övgü dolu bir tavsiye mektubu yazdı.', { reputation: 3, loyalty: 4 }),
            ],
          }
        : {
            title: 'Denetimde eksik çıktı', delay: 0,
            choices: [
              c('Cezayı hafifletecek evrakı hazırladın; eczacı borçlu hissediyor.', { money: -200_000, loyalty: 8 }),
              c('Haklıydın ama eczacı bu sözü unutmayacak.', { loyalty: -10 }),
            ],
          }
    },
  },
}

/** The next chapter (1-based) this story can show in `month`, or null when it is finished, waiting, or its client is not in the portfolio. */
export function nextChapter(pf: Portfolio, id: StoryId, month: number): number | null {
  // A client whose invoice is already collected this month is left alone: changing its payrolls or fee now would break the month's books.
  const client = pf.clients.find((item) => item.id === STORIES[id].clientId && !item.settled)
  if (!client) return null
  const progress = pf.stories[id]
  if (id === 'ahmet-efendi-subeler' || id === 'carsi-bakkal-subeler') {
    const age = GROWTH_STORIES[id].ages[progress?.chapter ?? 0]
    const since = client.since ?? pf.history.find((report) => report.lines.some((line) => line.clientId === client.id))?.month ?? month
    if (age === undefined || month - since < age) return null
  }
  if (!progress) return 1
  if (progress.chapter >= STORY_CHAPTERS[id] || month < progress.nextMonth) return null
  return progress.chapter + 1
}

/**
 * A story chapter due this week, or null. Called after the event dice already said "a card is due";
 * uses its own seed so the ordinary random cards are untouched when no story is drawn.
 */
export function rollGrowthStory(pf: Portfolio, month: number): PendingEvent | null {
  for (const id of ['ahmet-efendi-subeler', 'carsi-bakkal-subeler'] as const) {
    const chapter = nextChapter(pf, id, month)
    if (chapter !== null) return { id: 'story', clientId: STORIES[id].clientId, employeeId: null, amount: 0, story: { id, chapter } }
  }
  return null
}

export function rollStory(pf: Portfolio, month: number, week: number): PendingEvent | null {
  if (pf.clients.length < STORY_MIN_CLIENTS) return null
  const due = STORY_IDS.flatMap((id) => {
    if (id === 'ahmet-efendi-subeler' || id === 'carsi-bakkal-subeler') return []
    const chapter = nextChapter(pf, id, month)
    if (chapter === null) return []
    // A chapter that can bring a new client offer waits for a month start: offers can only be accepted in week 1
    // and the next month start draws a fresh offer list.
    if (week > 1 && STORIES[id].chapter(chapter, pf.stories[id]?.choice ?? '').choices.some((choice) => choice.fx.offer !== undefined)) return []
    return [{ id, chapter }]
  })
  if (due.length === 0) return null
  const rand = mulberry32((pf.seed * 3571 + month * 89 + week * 13 + 5) >>> 0)
  if (rand() * 100 >= STORY_SHARE_PERCENT) return null
  const pick = due[Math.floor(rand() * due.length)]
  return { id: 'story', clientId: STORIES[pick.id].clientId, employeeId: null, amount: 0, story: { id: pick.id, chapter: pick.chapter } }
}

export function chapterOf(ev: PendingEvent, pf: Portfolio): StoryChapter | null {
  if (!ev.story) return null
  const path = pf.stories[ev.story.id]?.choice ?? ''
  return STORIES[ev.story.id].chapter(ev.story.chapter, path)
}

/** The title of a pending story card (feed, waiting chip); the whole card is storyView.ts. */
export const storyTitle = (ev: PendingEvent, pf: Portfolio): string | undefined => chapterOf(ev, pf)?.title

export interface StoryOutcome {
  changes: Partial<Portfolio>
  money: number
  message: string
  kind: 'info' | 'success' | 'warning'
}

/** The first offer id of the pool that can still join the offer list. */
function eligibleOffer(pf: Portfolio, pool: readonly string[], month: number): string | undefined {
  if (pf.offerIds.length >= offerLimitFor(pf.level)) return undefined
  const cooling = coolingOff(pf, month)
  return pool.find((id) => {
    const entry = catalogEntry(id)
    return !!entry && !pf.clients.some((client) => client.id === id) && !pf.offerIds.includes(id) && !cooling.has(id) && (entry.minLevel ?? 1) <= pf.level && minReputationFor(entry.payrolls) <= pf.reputation
  })
}

/** Apply the effects of the chosen option and record the story's progress. */
export function resolveStory(pf: Portfolio, ev: PendingEvent, choice: 'a' | 'b', month: number): StoryOutcome | null {
  const chapter = chapterOf(ev, pf)
  if (!chapter || !ev.story) return null
  const picked = chapter.choices[choice === 'a' ? 0 : 1]
  const { fx } = picked
  const story = ev.story
  const target = STORIES[story.id].clientId
  const present = pf.clients.some((client) => client.id === target)

  let clients: PortfolioClient[] = pf.clients
  let offerIds = pf.offerIds
  let reputation = pf.reputation
  let message = picked.result
  if (present) {
    clients = pf.clients.map((client) => {
      if (client.id !== target) return client
      const entry = catalogEntry(client.id)!
      const payrolls = fx.payrollTarget ? Math.max(client.payrolls, Math.min(clientPayrollMax(entry), fx.payrollTarget))
        : fx.payrolls ? Math.max(client.payrolls, Math.min(payrollRange(entry).max, client.payrolls + fx.payrolls)) : client.payrolls
      const extraWork = workloadFor(entry, payrolls) - workloadFor(entry, client.payrolls)
      return {
        ...client,
        payrolls,
        remaining: client.settled ? client.remaining : Math.max(0, roundSb(client.remaining + extraWork)),
        raise: Math.min(MAX_RAISE, client.raise + (fx.raise ?? 0)),
        loyalty: Math.max(0, Math.min(100, client.loyalty + (fx.loyalty ?? 0))),
      }
    })
    if (fx.leave) clients = clients.filter((client) => client.id !== target)
    reputation = clampReputation(reputation + (fx.reputation ?? 0))
    if (fx.offer) {
      const offer = eligibleOffer(pf, fx.offer, month)
      if (offer) {
        offerIds = [...pf.offerIds, offer]
        message += ` Teklif listene ${catalogEntry(offer)!.name} eklendi.`
      } else {
        reputation = clampReputation(reputation + 1)
        message += ' Şimdilik yeni bir teklif çıkmadı ama adın duyuldu (itibar +1).'
      }
    }
  } else {
    message = 'Müşteri artık portföyde değil; hikâye yarıda kaldı.'
  }
  const progress = { chapter: story.chapter, choice: `${pf.stories[story.id]?.choice ?? ''}${choice}`, nextMonth: chapter.delay > 0 ? month + chapter.delay : 0 }
  const good = (fx.loyalty ?? 0) > 0 || (fx.reputation ?? 0) > 0 || fx.offer !== undefined
  return {
    changes: {
      clients,
      offerIds,
      reputation,
      weekMod: present && fx.weekMod ? Math.max(WEEK_MOD_MIN, Math.min(WEEK_MOD_MAX, pf.weekMod + fx.weekMod)) : pf.weekMod,
      stories: { ...pf.stories, [story.id]: progress },
    },
    money: present && fx.money ? storyMoney(pf.level, fx.money, priceIndex(pf.seed, portfolioMonth(pf))) : 0,
    message,
    kind: fx.leave ? 'warning' : good ? 'success' : 'info',
  }
}
