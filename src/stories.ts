import { INDEX_BASE, priceIndex, priced } from './inflation'
import { portfolioMonth } from './portfolio/model'
import { countText, tl } from './format'
import { roundSb } from './economy'
import { effect, type DecisionEffect } from './decisionImpact'
import { refundablePrepayment } from './portfolio/prepayment'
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

const money = (minor: number): string => tl(Math.abs(minor))
/** Story amounts are written in first-year prices; they follow the price level of the month they happen in. */
const storyMoney = (level: Portfolio['level'], amount: number, index = INDEX_BASE) =>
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

interface StoryChoice {
  label: string
  result: string
  fx: StoryFx
}

interface StoryChapter {
  title: string
  body: string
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
    lines: [
      '“İlk işe giriş dosyalarımızı hatırlıyor musun? Şimdi yan mahallede bir dükkân açıyoruz.”',
      '“Kahveyi kendimiz kavurmaya başladık. Yeni şubelerle birlikte bordroları tek yerde toplayalım mı?”',
      '“Beş şubenin bordrosu var. İlk dükkândaki masayı hâlâ saklıyorum. Bu işi yine birlikte yürütelim mi?”',
    ],
  },
  'carsi-bakkal-subeler': {
    clientId: 'carsi-bakkal',
    ages: [10, 24, 48],
    targets: [6, 12, 20],
    titles: ['Bakkalın ikinci kasası', 'Çarşı Bakkal yeni mahallede', 'Bakkaldan üç şubeli markete'],
    lines: [
      '“Komşu dükkânı tuttuk. Akşam vardiyasına üç kişi daha geliyor.”',
      '“Pazarın oradaki dükkân bizim oldu. İki ekibin bordrosunu aynı ofis yapabilir mi?”',
      '“Üç mağaza ve bir depo. Küçük defterde başladığımız işi bir de bu ölçekte deneyelim.”',
    ],
  },
} as const

const c = (label: string, result: string, fx: StoryFx): StoryChoice => ({ label, result, fx })

function growthStory(id: keyof typeof GROWTH_STORIES): StoryDef {
  const spec = GROWTH_STORIES[id]
  return {
    clientId: spec.clientId,
    chapter: (index) => ({
      title: spec.titles[index - 1],
      body: spec.lines[index - 1],
      delay: 12,
      choices: [
        c('Yeni ekibi de üstlen', 'Yeni şubelerin bordrosu da ofisine emanet.', { payrollTarget: spec.targets[index - 1], loyalty: 5, reputation: 2 }),
        c('Mevcut ekiple devam et', 'Mevcut bordrolar sende kaldı. Yeni şubeler kendi dosyalarını tutacak.', { loyalty: -2 }),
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
          body: 'Mavi Fırın’ın ustası heyecanlı: “Yan mahalleye ikinci şubeyi açıyoruz! Orada da hamur bizden, bordro sizden olsun mu?”',
          choices: [
            c('Şubeyi de üstlen', 'İkinci şube açıldı; bordro sayısı arttı, ücret de yükseldi. Ofiste taze simit kokusu var.', { payrolls: 3, raise: 8 }),
            c('Şimdilik tek şube kalsın', 'Usta “Peki, tek şubeyle devam” dedi ama yüzü uzadı.', { loyalty: -4 }),
          ],
        }
      }
      if (index === 2) {
        return last === 'a'
          ? {
              title: 'Fırında toplu fiyat', delay: 3,
              body: 'İki şube iyi gidiyor. Usta hesap yapmış: “Bu kadar bordroya biraz toplu indirim yapsanız, olmaz mı?”',
              choices: [
                c('Küçük indirim ver', 'Küçük bir indirim yaptın; usta “Şerefine bir tepsi poğaça” dedi.', { money: -200_000, loyalty: 10 }),
                c('Fiyatı koru', 'Usta “Hesap hesaptır” diyerek geri çekildi ama biraz küstü.', { loyalty: -5 }),
              ],
            }
          : {
              title: 'Rakip ofis kapıda', delay: 3,
              body: 'Mavi Fırın’a başka bir ofis “biz daha ucuza yaparız” demiş. Usta bunu çay bardağının yanına koydu.',
              choices: [
                c('Fiyatta esnek ol', 'Küçük bir indirimle usta ikna oldu, yine dostsunuz.', { money: -150_000, loyalty: 8 }),
                c('Fiyatı koru', 'Usta başını salladı ama rakibin kartvizitini cebine koydu.', { loyalty: -6 }),
              ],
            }
      }
      return last === 'a'
        ? {
            title: 'Usta arkadaşını getirdi', delay: 0,
            body: 'Fırıncı memnun: “Bizim simitçi de bordro derdinde, ona senden bahsettim. Bu akşam uğrar.”',
            choices: [
              c('Simitçiyi ağırla', 'Usta arkadaşını getirdi.', { offer: ['simit-sarnici', 'carsi-bakkal', 'cayci-cemal'], reputation: 2, loyalty: 4 }),
              c('Teşekkür et, kartını bırak', 'Kartını bıraktın; tavsiye mahallede yayıldı.', { reputation: 1, loyalty: 3 }),
            ],
          }
        : {
            title: 'Fırıncı kırgın', delay: 0,
            body: 'Mavi Fırın’ın ustası yan masada başka bir ofisin kartını çevirip duruyor. Bir şey söylemiyor, hepsi bu.',
            choices: [
              c('Gönlünü al', 'Bir pasta ısmarlayıp gönlünü aldın; usta yumuşadı.', { money: -200_000, loyalty: 14 }),
              c('Yolun açık olsun', 'Mavi Fırın başka bir ofise geçti. Ofiste kısa bir sessizlik oldu.', { leave: true }),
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
          body: 'Mert Usta bordro listesini bu ay üçüncü kez değiştirdi: “Ahmet çıktı, Kemal girdi, bir de yeni çırak var.” Telefon çalarken ofisin içi nefes nefese.',
          choices: [
            c('Sabırla baştan hazırla', 'Listeyi baştan yazdın; Mert Usta “Sağ ol evladım” dedi.', { weekMod: -10, loyalty: 6 }),
            c('Son değişiklik tarihi koy', 'Mert Usta homurdandı ama tarihi deftere yazdı.', { loyalty: -6 }),
          ],
        }
      }
      if (index === 2) {
        return last === 'a'
          ? {
              title: 'Not defteri', delay: 3,
              body: 'Mert Usta bu sefer cep telefonuna aldığı notları getirdi: “Her şey burada, ama sırası biraz karışık.”',
              choices: [
                c('Birlikte düzenle', 'Notları yan yana oturup düzenlediniz; usta ilk kez “planlı” görünüyor.', { weekMod: -10, loyalty: 5 }),
                c('Ek hizmet bedeli iste', 'Ek hizmet bedelini yazdın; usta “Haklısın” deyip kabul etti.', { raise: 8, loyalty: -4 }),
              ],
            }
          : {
              title: 'Fatura itirazı', delay: 3,
              body: 'Mert Usta tarihe uymadı, şimdi düzeltme faturası için kapıda: “Ben ne bileyim, siz bilirsiniz!”',
              choices: [
                c('Yine de yardım et', 'Düzeltmeyi yaptın; Mert Usta utanıp bir çay ısmarladı.', { weekMod: -10, loyalty: 8 }),
                c('Kuralı hatırlat', 'Kuralı hatırlattın; usta somurttu.', { loyalty: -6 }),
              ],
            }
      }
      return path === 'aa'
        ? {
            title: 'Mert Usta teşekkür ediyor', delay: 0,
            body: 'Mert Usta defterini düzene sokmuş! “Evladım, sayende rahatladım. Nalbur esnafına da senden bahsettim.”',
            choices: [
              c('Tavsiyeyi değerlendir', 'Usta bir meslektaşını yönlendirdi.', { offer: ['kustas'], reputation: 3 }),
              c('Teşekkür et, lokum al', 'Bir kutu lokumla ayrıldın; usta dükkânda seni övüyor.', { money: 75_000, loyalty: 4 }),
            ],
          }
        : {
            title: 'Usta kararsız', delay: 0,
            body: 'Mert Usta artık bordro konusunda sakin ama içinde bir kıpırtı var: “Belki de bu işi kendim halletmeliyim.”',
            choices: [
              c('Sabit takvim öner', 'Aylık sabit bir takvim kurdunuz; usta söz verdi: “Tarihte değişiklik yok.”', { loyalty: 10 }),
              c('Yolun açık olsun', 'Mert Usta bordro işini kendine aldı. İyi şanslar, usta.', { leave: true }),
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
          body: 'Deniz Kafe’nin İK sorumlusu Selin Hanım koşarak geldi: “Hafta sonu işe girenlerin bildirgesi bugün lazım, yoksa ceza yeriz!”',
          choices: [
            c('Hemen çıkar', 'Bildirgeyi bir solukta çıkardın; Selin Hanım “Meleksin” dedi.', { weekMod: -10, loyalty: 5 }),
            c('Plana uy, yarın yetişir', 'Bildirge ertesi gün yetişti; Selin Hanım hafifçe soğuk.', { loyalty: -3 }),
          ],
        }
      }
      return path === 'a'
        ? {
            title: 'Selin Hanım terfi etti', delay: 0,
            body: 'Selin Hanım büyük bir şirkete İK müdürü oldu. “Orada da bordroya ihtiyaç var, seni önereyim mi?” diyor.',
            choices: [
              c('Çok sağ ol, tanıştır', 'Selin Hanım seni yeni şirketine tavsiye etti.', { offer: ['yildirim-lojistik', 'atlas-tekstil', 'mor-dershane', 'kuzey-market', 'anka-nakliyat'], reputation: 2 }),
              c('Önce Deniz Kafe’ye odaklan', 'Tebrik edip kafeye odaklandın; Deniz Kafe sadakatini hissetti.', { loyalty: 6 }),
            ],
          }
        : {
            title: 'Yeni İK, yeni sorular', delay: 0,
            body: 'Selin Hanım şirketten ayrıldı. Yeni yönetici her şeyi sorguluyor: “Bu ofisle neden çalışıyoruz, kıyaslayabilir miyiz?”',
            choices: [
              c('Sunum yap', 'Bir sunum hazırladın; yeni yönetici ikna oldu.', { weekMod: -10, loyalty: 6 }),
              c('Bekle gör', 'Beklediniz; yeni yönetici pek ikna olmadı.', { loyalty: -5 }),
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
          body: 'Kuzey Market’i bir holding satın aldı. Yeni genel müdür kravatını düzeltiyor: “Tüm hizmet sözleşmelerini gözden geçiriyoruz.”',
          choices: [
            c('Yeni fiyat listesi sun', 'Holding fiyatı kıyaslayıp “makul” buldu; yeni listeyi imzaladı.', { raise: 10, loyalty: -4 }),
            c('Mevcut fiyatla devam', 'Yeni yönetim sabit fiyatı sevdi; ilişki tazelendi.', { loyalty: 6 }),
          ],
        }
      }
      return path === 'a'
        ? {
            title: 'Holding bordroyu birleştiriyor', delay: 0,
            body: 'Holding muhasebesi araya girdi: “Bordroyu tek elden istiyoruz; iki şube daha var, onları da alır mısınız?”',
            choices: [
              c('Şubeleri de üstlen', 'İki şube de sana geçti; iş yükü ve ücret arttı.', { payrolls: 4, raise: 5, weekMod: -10 }),
              c('Mevcut kapsamda kal', 'Kapsamı büyütmedin; holding bunu not etti.', { loyalty: -3 }),
            ],
          }
        : {
            title: 'Standart fiyat dayatması', delay: 0,
            body: 'Holdingin satın alma müdürü “fiyatları standartlaştırıyoruz” diyor ve küçük bir indirim bekliyor.',
            choices: [
              c('İndirimi kabul et', 'Küçük indirimi kabul ettin; satın alma müdürü gülümsedi.', { money: -600_000, loyalty: 8 }),
              c('Hayır de', 'Hayır dedin; satın alma müdürü “Düşüneceğiz” diye not aldı.', { loyalty: -10 }),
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
          body: 'Sahil Pansiyon’un sahibi güneş gözlüğüyle geldi: “Sezon başlıyor, on mevsimlik eleman alacağım. Bordrosunu da sen yaparsın, değil mi?”',
          choices: [
            c('Mevsimlik bordroyu al', 'Mevsimlik elemanların bordrosu geldi; ofiste kum kokusu.', { payrolls: 3, raise: 5, weekMod: -10 }),
            c('Yalnızca kadrolular', 'Mevsimlikleri almadın; pansiyoncu “anladım” dedi ama kaşları çatıldı.', { loyalty: -3 }),
          ],
        }
      }
      if (index === 2) {
        return {
          title: 'Sezon bitti', delay: 3,
          body: 'Sezon kapandı, odalar boş. Pansiyoncu cebini yokluyor: “Bu ayın ücretini iki parçaya bölsek?”',
          choices: [
            c('Taksitlendir', 'Taksitlendirdin; pansiyoncu gözleri dolarak teşekkür etti.', { money: -150_000, loyalty: 10 }),
            c('Tam ödeme iste', 'Tam ödeme istedin; pansiyoncu bir iç çekti.', { loyalty: -6 }),
          ],
        }
      }
      return last === 'a'
        ? {
            title: 'Pansiyoncunun otelci arkadaşı', delay: 0,
            body: 'Pansiyoncu kışı atlattı: “Arkadaşım otel işletiyor, bordroda dertli. Senden bahsettim, uğrayacak.”',
            choices: [
              c('Otelciyle görüş', 'Otelci bir kahve içmeye geldi.', { offer: ['bogaz-otel', 'anka-nakliyat', 'deniz-kafe'], reputation: 2 }),
              c('Teşekkür et', 'Teşekkür ettin; pansiyoncu seni herkese anlatıyor.', { loyalty: 4 }),
            ],
          }
        : {
            title: 'Pansiyoncu hâlâ dargın', delay: 0,
            body: 'Pansiyoncu tam ödeme isteğini unutmamış: “Zor günümde bir indirim yapmadın.” Kapıda bir tatlı kutusu var ama mesaj soğuk.',
            choices: [
              c('Gönlünü al', 'Küçük bir iyilikle gönlünü aldın.', { money: -150_000, loyalty: 10 }),
              c('Sen bilirsin', 'Sessiz kaldın; pansiyoncu da.', { loyalty: -4 }),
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
          body: 'Yıldız Kuaför’ün sahibi vitrine “Bordromuzu emin ellere emanet ettik” yazdırmak istiyor, altında senin ofisinin adı.',
          choices: [
            c('Olur, tabela asılsın', 'Tabela asıldı; mahalle sakinleri ofisin adını okumaya başladı.', { money: -100_000, reputation: 3 }),
            c('Tevazu göster', 'Tabelaya gerek yok dedin; kuaför bu alçakgönüllülüğe bayıldı.', { loyalty: 4 }),
          ],
        }
      }
      return path === 'a'
        ? {
            title: 'Mahalle esnafı kapıda', delay: 0,
            body: 'Tabelayı gören mahalle esnafı kapıyı çalıyor: “Biz de bordro derdindeyiz, siz miydiniz o ofis?”',
            choices: [
              c('Hepsiyle görüş', 'Esnafla görüştün.', { offer: ['cicek-atolyesi', 'carsi-bakkal', 'ege-kirtasiye', 'yesil-oto'], loyalty: 3 }),
              c('Bu ay yoğunum', 'Yoğun olduğunu söyledin; esnaf “biz bekleriz” dedi.', { reputation: 1 }),
            ],
          }
        : {
            title: 'Evrak yığını', delay: 0,
            body: 'Kuaför bu kez bir kutu dolusu evrakla geldi, hepsi “acil” diye işaretli. Saç spreyi kokan bir yığın.',
            choices: [
              c('Hepsini sırala', 'Yığını sıraladın; kuaför “Saçımı bile sen yapsan” dedi.', { weekMod: -10, loyalty: 6 }),
              c('Randevu ver', 'Randevu verdin; kuaför kaşını kaldırdı.', { loyalty: -3 }),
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
          body: 'Lale Eczanesi’ne denetçiler gelecek. Eczacı soluk soluğa: “Bordro evraklarım tam mı, yoksa yarım mı? Bir bakar mısın?”',
          choices: [
            c('Gece yarısına kadar hazırla', 'Evrakları gece yarısına kadar hazırladın; eczacı “Çayı ben ısmarlarım” dedi.', { weekMod: -15, loyalty: 8 }),
            c('Eczacı kendi hazırlasın', 'Eczacı evrakları kendi halletmeye çalıştı; sinirleri gergin.', { loyalty: -5 }),
          ],
        }
      }
      return path === 'a'
        ? {
            title: 'Denetim tertemiz', delay: 0,
            body: 'Denetim tertemiz geçti. Eczacı bir kutu lokum ve bir zarf uzatıyor: “Prim, hakkın.”',
            choices: [
              c('Zarfı kabul et', 'Primi aldın; eczacı hâlâ gülümsüyor.', { money: 400_000 }),
              c('Tavsiye mektubu iste', 'Eczacı sana övgü dolu bir tavsiye mektubu yazdı.', { reputation: 3, loyalty: 4 }),
            ],
          }
        : {
            title: 'Denetimde eksik çıktı', delay: 0,
            body: 'Denetçiler eksik evrak buldu, ceza kapıda. Eczacı mahcup: “Ne olacak şimdi, bir çaresi var mı?”',
            choices: [
              c('Yine de yardım et', 'Cezayı hafifletecek evrakı hazırladın; eczacı borçlu hissediyor.', { money: -200_000, loyalty: 8 }),
              c('Biz uyarmıştık', 'Haklıydın ama eczacı bu sözü unutmayacak.', { loyalty: -10 }),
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

function chapterOf(ev: PendingEvent, pf: Portfolio): StoryChapter | null {
  if (!ev.story) return null
  const path = pf.stories[ev.story.id]?.choice ?? ''
  return STORIES[ev.story.id].chapter(ev.story.chapter, path)
}

/** Effect lines shown under a choice, in the same style as the other cards. */
export function storyEffectLines(fx: StoryFx, refund = 0, level: Portfolio['level'] = 1, index = INDEX_BASE): DecisionEffect[] {
  const lines: DecisionEffect[] = []
  if (fx.money) lines.push(effect('cash', fx.money > 0 ? 'gain' : 'loss', `${fx.money > 0 ? '+' : '−'}${money(storyMoney(level, fx.money, index))} (ay sonunda)`))
  if (fx.loyalty) lines.push(effect('morale', fx.loyalty > 0 ? 'gain' : 'loss', `Müşteri memnuniyeti ${fx.loyalty > 0 ? '+' : '−'}${Math.abs(fx.loyalty)}`))
  if (fx.raise) lines.push(effect('cash', 'gain', `Aylık ücret +%${fx.raise}`))
  if (fx.payrollTarget) lines.push(effect('payroll', 'caution', `Bordro sayısı ${countText(fx.payrollTarget)} kişiye çıkar`))
  if (fx.payrolls) lines.push(effect('payroll', 'caution', `Bordro sayısı +${countText(fx.payrolls)}`))
  if (fx.reputation) lines.push(effect('reputation', fx.reputation > 0 ? 'gain' : 'loss', `İtibar ${fx.reputation > 0 ? '+' : '−'}${Math.abs(fx.reputation)}`))
  if (fx.offer) lines.push(effect('people', 'caution', 'Teklif listesine yeni bir müşteri düşebilir'))
  if (fx.leave) {
    lines.push(effect('people', 'loss', 'Müşteri ayrılır'))
    if (refund) lines.push(effect('cash', 'loss', `−${money(refund)} peşin ödeme iadesi`))
  }
  return lines.length > 0 ? lines : [effect('status', 'neutral', 'Değişiklik yok')]
}

export interface StoryView {
  title: string
  body: string
  tag: string
  clientName: string
  choices: [{ id: 'a'; label: string; effects: DecisionEffect[] }, { id: 'b'; label: string; effects: DecisionEffect[] }]
}

export function describeStory(ev: PendingEvent, pf: Portfolio): StoryView | null {
  const chapter = chapterOf(ev, pf)
  if (!chapter || !ev.story) return null
  const [a, b] = chapter.choices
  const refund = refundablePrepayment(pf, STORIES[ev.story.id].clientId)
  return {
    title: chapter.title,
    body: chapter.body,
    tag: `Hikâye · ${ev.story.chapter}/${STORY_CHAPTERS[ev.story.id]}`,
    clientName: catalogEntry(STORIES[ev.story.id].clientId)?.name ?? '',
    choices: [
      { id: 'a', label: a.label, effects: storyEffectLines(a.fx, refund, pf.level, priceIndex(pf.seed, portfolioMonth(pf))) },
      { id: 'b', label: b.label, effects: storyEffectLines(b.fx, refund, pf.level, priceIndex(pf.seed, portfolioMonth(pf))) },
    ],
  }
}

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
