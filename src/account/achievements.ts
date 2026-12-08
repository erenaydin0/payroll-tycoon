/**
 * Account achievements (docs/MOBIL_GECIS.md 9): tiered series, each tier earned once per account and paying 3 or
 * 5 Kaşe. The series whose facts the game does not have yet are registered with `available: false` and a note of
 * what will feed them; their facts are never faked. A tier can also be unavailable on its own (a reachable first
 * tier, later tiers waiting for a system).
 *
 * Evaluation is a pure comparison of `GoalFacts` (goals/facts.ts) with the tier targets: the facts are monotone
 * records kept by the game at every month close plus a few live values, so a long unattended `TICK` that passed a
 * tier on the way still shows it at the end.
 */
import { MODULE_IDS } from '../dev'
import { tl } from '../format'

/** Facts the implemented series read. All are "best so far" values, so a passed tier stays passed. */
export interface GoalFacts {
  clients: number // clients at once
  onTime: number // month closes in a row with every payroll on time
  errorFree: number // month closes in a row without error compensation
  people: number // the founder and the payroll team at once
  level: number // office floor
  reputation: number
  value: number // company value in first-year prices (kuruş)
  together: number // longest unbroken client relationship (months)
  bigFish: number // headcount of the largest client
  branches: number
  podiums: number // ceremonies finished in the top three
  wins: number // ceremonies won
  program: number // 1 once the own payroll program runs
  modules: number // program modules finished
  fullSets: number // people in a full gear set at once
  fullTeam: number // the largest team (founder included) in which everyone wore a full set
  years: number // whole years the company has been running
  recovered: number // restructurings left behind (the debt paid off)
  nightOwl: number // 1 once the player watched a month close at 3 a.m. (an account event, not a game fact)
  stars: number // 1 an epic on the team, 2 a legendary, 3 five legendaries at once
  masters: number // Usta-grade people at once
  cast: number // named characters on the team at once
  haggles: number // deals at or above the list price (the negotiation table, F1)
  tenders: number // tenders won
  fairBest: number // most business cards collected at one fair stand
}

export type GoalFact = keyof GoalFacts

export interface AchievementTier {
  id: string
  title: string
  text: string
  fact: GoalFact | null // null: the fact does not exist in the game yet
  target: number
  kase: 3 | 5
  available: boolean
  needs?: string
}

export interface AchievementSeries {
  id: string
  name: string
  hidden: boolean // shown masked until earned
  available: boolean
  needs?: string // what will feed the series (unavailable series and tiers)
  tiers: readonly AchievementTier[]
}

const TL = 100 // kuruş per lira

/** A tier: target, title, text, Kaşe, and either the fact it reads (when not the series' own) or what it waits for. */
type TierDraft = [target: number, title: string, text: string, kase: 3 | 5, more?: { fact?: GoalFact; needs?: string }]

function series(id: string, name: string, fact: GoalFact | null, drafts: readonly TierDraft[], options: { hidden?: boolean; needs?: string } = {}): AchievementSeries {
  const available = fact !== null
  return {
    id, name, hidden: options.hidden ?? false, available, ...(options.needs && { needs: options.needs }),
    tiers: drafts.map(([target, title, text, kase, more], index): AchievementTier => {
      const needs = more?.needs ?? (available ? undefined : options.needs)
      return { id: `${id}-${index + 1}`, title, text, fact: available ? more?.fact ?? fact : null, target, kase, available: available && !needs, ...(needs && { needs }) }
    }),
  }
}

const BIGGER_CLIENTS = 'daha büyük müşteriler (katalogdaki en büyük müşteri ~700 kişi; dev müşteri ve ihale)'
const BRANCH_NETWORK = 'şube ağı (birden çok şube, 1.1 sürümü)'

/** The whole team in full sets counts from five people (the founder included). */
export const FULL_TEAM_MIN = 5

export const ACHIEVEMENT_SERIES: readonly AchievementSeries[] = [
  series('clients', 'Müşteri sayısı', 'clients', [
    [5, 'Beş kişilik aile', 'Aynı anda 5 müşteri.', 3],
    [10, 'Dolu ajanda', 'Aynı anda 10 müşteri.', 3],
    [20, 'Kalabalık portföy', 'Aynı anda 20 müşteri.', 3],
    [40, 'Sektörün gözdesi', 'Aynı anda 40 müşteri.', 5],
    [80, 'Seksen imza', 'Aynı anda 80 müşteri.', 5],
  ]),
  series('ontime', 'Gecikmesiz aylar', 'onTime', [
    [3, 'Dakik çeyrek', 'Üç ay üst üste bütün bordrolar zamanında.', 3],
    [6, 'Saat gibi', 'Altı ay üst üste bütün bordrolar zamanında.', 3],
    [12, 'Bir yıl şaşmadan', '12 ay üst üste bütün bordrolar zamanında.', 5],
    [24, 'İki yıl şaşmadan', '24 ay üst üste bütün bordrolar zamanında.', 5],
  ]),
  series('flawless', 'Hatasız aylar', 'errorFree', [
    [3, 'Hatasız çeyrek', 'Üç ay üst üste hata telafisi yok.', 3],
    [6, 'Temiz altı ay', 'Altı ay üst üste hata telafisi yok.', 3],
    [12, 'Kusursuz yıl', '12 ay üst üste hata telafisi yok.', 5],
  ]),
  series('team', 'Ekip büyüklüğü', 'people', [
    [3, 'Takım kuruldu', 'Kurucuyla birlikte 3 kişi.', 3],
    [5, 'Beş kişilik ofis', 'Kurucuyla birlikte 5 kişi.', 3],
    [20, 'Yirmi kişilik kat', 'Kurucuyla birlikte 20 kişi.', 3],
    [60, 'Altmış kişilik şirket', 'Kurucuyla birlikte 60 kişi.', 5],
    [200, 'İki yüz kişilik dev', 'Kurucuyla birlikte 200 kişi.', 5],
  ]),
  series('floor', 'Ofis katı', 'level', [
    [2, 'Garajdan çıktık', '2. seviye ofis.', 3],
    [3, 'Cam duvarlı ofis', '3. seviye modern ofis.', 3],
    [4, 'Yönetim katı', '4. seviye ofis.', 5],
    [5, 'Genel merkez', '5. seviye ofis.', 5],
  ]),
  series('reputation', 'İtibar', 'reputation', [
    [40, 'Adı duyuluyor', '40 itibar.', 3],
    [70, 'Güvenilir ad', '70 itibar.', 3],
    [100, 'Sektörün referansı', '100 itibar.', 5],
  ]),
  series('value', 'Şirket değeri', 'value', [
    [10_000_000 * TL, 'Değerli şirket', `Şirket değeri ${tl(10_000_000 * TL)} (ilk yılın fiyatlarıyla).`, 3],
    [100_000_000 * TL, 'Yüz milyonluk şirket', `Şirket değeri ${tl(100_000_000 * TL)} (ilk yılın fiyatlarıyla).`, 3],
    [1_000_000_000 * TL, 'Milyarlık şirket', `Şirket değeri ${tl(1_000_000_000 * TL)} (ilk yılın fiyatlarıyla).`, 5],
    [10_000_000_000 * TL, 'On milyarlık şirket', `Şirket değeri ${tl(10_000_000_000 * TL)} (ilk yılın fiyatlarıyla).`, 5],
  ]),
  series('together', 'Bir müşteriyle kesintisiz', 'together', [
    [12, 'Bir yıl el ele', 'Bir müşteriyle 1 yıl kesintisiz çalış.', 3],
    [36, 'Üç yıllık güven', 'Bir müşteriyle 3 yıl kesintisiz çalış.', 3],
    [60, 'Beş yıllık dostluk', 'Bir müşteriyle 5 yıl kesintisiz çalış.', 5],
  ]),
  series('bigfish', 'Büyük balık', 'bigFish', [
    [250, 'Büyük balık', '250 çalışanı olan bir müşteri.', 3],
    [1_000, 'Balina', '1.000 çalışanı olan bir müşteri.', 3, { needs: BIGGER_CLIENTS }],
    [10_000, 'Okyanus devi', '10.000 çalışanı olan bir müşteri.', 5, { needs: BIGGER_CLIENTS }],
  ]),
  series('branch', 'Şube sayısı', 'branches', [
    [1, 'İlk şube', 'Başka bir şehirde şube aç.', 3],
    [3, 'Üç şehir', 'Aynı anda 3 şube.', 5, { needs: BRANCH_NETWORK }],
    [8, 'Sekiz şehir', 'Aynı anda 8 şube.', 5, { needs: BRANCH_NETWORK }],
  ]),
  series('ceremony', 'Yılın Bordrocusu', 'podiums', [
    [1, 'Kürsüde', 'Yılın Bordrocusu töreninde ilk üçe gir.', 3],
    [1, 'Yılın Bordrocusu', 'Yılın Bordrocusu töreninde birinci ol.', 5, { fact: 'wins' }],
    [3, 'Üç kez zirvede', 'Yılın Bordrocusu töreninde 3 kez birinci ol.', 5, { fact: 'wins' }],
  ]),
  series('program', 'Program ve modüller', 'program', [
    [1, 'Kendi programımız', 'Kendi bordro programını tamamla.', 3],
    [MODULE_IDS.length, 'Eksiksiz yazılım', 'Programın bütün modüllerini tamamla.', 5, { fact: 'modules' }],
  ]),
  series('gear', 'Tam donanım', 'fullSets', [
    [1, 'Tam donanım', 'Bir kişide tam set: yeni bilgisayar ve beş parça.', 3],
    [5, 'Donanımlı ekip', '5 kişide aynı anda tam set.', 3],
    [FULL_TEAM_MIN, 'Eksiksiz ofis', `Ekibin herkesi tam sette (en az ${FULL_TEAM_MIN} kişi).`, 5, { fact: 'fullTeam' }],
  ]),
  series('years', 'Kıdemli firma', 'years', [
    [1, 'Bir yıl dayandık', 'Şirketin ilk yılını tamamla.', 3],
    [5, 'Beş yıllık firma', 'Şirket 5 yaşında.', 3],
    [10, 'On yıllık çınar', 'Şirket 10 yaşında.', 5],
  ]),
  series('ashes', 'Küllerinden doğdu', 'recovered', [[1, 'Küllerinden doğdu', 'Yeniden yapılandırmanın borcunu bitir.', 3]], { hidden: true }),
  series('nightowl', 'Gece kuşu', 'nightOwl', [[1, 'Gece kuşu', 'Gece 3’te bir ay kapanışını izle.', 3]], { hidden: true }),
  series('catfriend', 'Tekir’in dostu', null, [[100, 'Tekir’in dostu', 'Kediyi 100 kez sev.', 3]], { hidden: true, needs: 'Tekir’in kedisi ve sevme etkileşimi (arayüz; çizim ve dokunma sayacı yok)' }),
  series('rivals', 'Rakip satın alma', null, [
    [1, 'İlk satın alma', 'Bir rakip firmayı satın al.', 3],
    [3, 'Pazarı topluyoruz', '3 rakip firmayı satın al.', 5],
    [5, 'Tek başına sektör', '5 rakip firmayı satın al.', 5],
  ], { needs: 'rakip satın alma (5. kattan, 1.1 sürümü)' }),
  series('mastery', 'Usta yetiştir', 'masters', [
    [1, 'Usta yetiştirdik', 'Kadroda bir Usta çalışan.', 3],
    [5, 'Ustalar okulu', 'Kadroda aynı anda 5 Usta çalışan.', 5],
  ]),
  series('stars', 'Yıldız kadro', 'stars', [
    [1, 'İlk Epik', 'Kadroda bir Epik çalışan.', 3],
    [2, 'İlk Efsanevi', 'Kadroda bir Efsanevi çalışan.', 5],
    [3, 'Efsaneler takımı', 'Aynı anda 5 Efsanevi çalışan.', 5],
  ]),
  series('haggler', 'Pazarlık ustası', 'haggles', [
    [10, 'Pazarlık ustası', 'Liste fiyatı ya da üstüne 10 anlaşma.', 3],
    [50, 'Masanın hakimi', 'Liste fiyatı ya da üstüne 50 anlaşma.', 5],
  ]),
  series('tender', 'İhale', 'tenders', [
    [1, 'İlk ihale', 'Bir ihale kazan.', 3],
    [10, 'İhale ustası', '10 ihale kazan.', 5],
  ]),
  series('fair', 'Fuar avcısı', 'fairBest', [[20, 'Fuar avcısı', 'Bir fuarda 20 kartvizit topla.', 3]]),
  series('cast', 'Tam kadro', 'cast', [[6, 'Tam kadro', 'Tekir Abi, Köksal Bey, Nermin Hanım, Cem, Elif ve Derya Hanım aynı anda kadroda.', 5]]),
  series('decor', 'Ofis koleksiyonu', null, [
    [5, 'Süslü ofis', '5 dekor topla.', 3],
    [15, 'Koleksiyoncu', '15 dekor topla.', 3],
    [30, 'Müze gibi ofis', '30 dekor topla.', 5],
  ], { needs: 'dekor koleksiyonu (katmanlı oda ve mevsimlik süsler, 1.1 sürümü)' }),
]

export const ACHIEVEMENTS: readonly AchievementTier[] = ACHIEVEMENT_SERIES.flatMap((s) => s.tiers)
export const ACHIEVEMENT_IDS: ReadonlySet<string> = new Set(ACHIEVEMENTS.map((a) => a.id))

export function achievementById(id: string): AchievementTier | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id)
}

export function seriesOf(id: string): AchievementSeries | undefined {
  return ACHIEVEMENT_SERIES.find((s) => s.tiers.some((t) => t.id === id))
}

/** Tiers the facts satisfy that the account does not hold yet, in catalog order. Unavailable tiers never count. */
export function newAchievements(facts: GoalFacts, earned: Readonly<Record<string, number>>): AchievementTier[] {
  const won: AchievementTier[] = []
  for (const s of ACHIEVEMENT_SERIES) {
    if (!s.available) continue
    for (const tier of s.tiers) {
      if (!tier.available || tier.fact === null || Object.hasOwn(earned, tier.id)) continue
      if (facts[tier.fact] >= tier.target) won.push(tier)
    }
  }
  return won
}
