/**
 * The card traits (MOBIL_GECIS.md 6.4, "Özellik havuzu"): 35 traits on top of the five base traits of crew.ts (Titiz,
 * Hızlı ama dalgın, Sakin, Hırslı, Neşeli), 40 in all. Every effect is one of a few plain numbers the existing rules
 * already read (capacity, error, morale, client satisfaction, wage, the chance of a rival's offer or a resignation),
 * so a trait never needs its own code path; the blurb states exactly those numbers.
 */
export type TraitTier = 'common' | 'negative' | 'rare' | 'epic' | 'legendary'

export interface TraitEffect {
  capacityPercent?: number // own capacity
  programCapacityPercent?: number // own capacity while a payroll program runs (subscription or own program)
  excelCapacityPercent?: number // own capacity while no program runs
  error?: number // own error-rate points (negative is better)
  teamError?: number // error-rate points of the whole office (the largest one counts once)
  salaryPercent?: number // wage expectation
  morale?: number // own morale every month
  teamMorale?: number // everyone else's morale every month (each such colleague counts once, the total is capped)
  lowMoraleTeam?: number // everyone else's morale while this person's morale is under 40 (gossip)
  overtimePercent?: number // share of the overtime and load morale loss this person takes (100 = all of it)
  loyalty?: number // clients' satisfaction every month (team-wide, the total is capped)
  poach?: number // points added to the chance of a rival's offer
  resign?: number // points added to the resignation risk
  offers?: number // extra offers every month
  mentor?: true // mentors a colleague from Kıdemli (level 3) on, without being Usta
  crisis?: true // keeps their capacity in a crisis card, like the "Kriz Çözen" talent
  ownComputer?: true // works at the second-hand laptop's pace while the office has bought them none
  teaTwice?: true // gets the tea plan's morale twice
}

export interface CardTrait {
  label: string
  tier: TraitTier
  blurb: string
  effect: TraitEffect
}

export const CARD_TRAITS = {
  early: { label: 'Erkenci', tier: 'common', blurb: 'Herkesten önce masasında. Kapasite +%3.', effect: { capacityPercent: 3 } },
  nightOwl: { label: 'Gece kuşu', tier: 'common', blurb: 'Mesai onu yormaz: mesai ve yoğunluk moral kaybı yok.', effect: { overtimePercent: 0 } },
  excel: { label: 'Excel sihirbazı', tier: 'common', blurb: 'Program yokken kapasite +%10.', effect: { excelCapacityPercent: 10 } },
  patient: { label: 'Sabırlı', tier: 'common', blurb: 'Zor müşteriyi sakinleştirir: müşteri memnuniyeti ayda +1 (ofiste en çok +3).', effect: { loyalty: 1 } },
  teamPlayer: { label: 'Takım oyuncusu', tier: 'common', blurb: 'Diğer çalışanlara ayda +1 moral (ofiste en çok +1).', effect: { teamMorale: 1 } },
  teaLover: { label: 'Çay tiryakisi', tier: 'common', blurb: 'Tekir Abi’nin çay planından iki kat moral alır.', effect: { teaTwice: true } },
  ownLaptop: { label: 'Kendi bilgisayarı var', tier: 'common', blurb: 'Bilgisayar alınmadan da ikinci el dizüstü hızında çalışır.', effect: { ownComputer: true } },
  tidy: { label: 'Düzenli', tier: 'common', blurb: 'Dosyaları yerli yerinde. Hata payı −1.', effect: { error: -1 } },
  punctual: { label: 'Dakik', tier: 'common', blurb: 'Teslim gününü hiç kaçırmaz. Kapasite +%2, hata payı −1.', effect: { capacityPercent: 2, error: -1 } },
  frugal: { label: 'Tutumlu', tier: 'common', blurb: 'Az ile yetinir. Maaş beklentisi −%5.', effect: { salaryPercent: -5 } },
  messy: { label: 'Dağınık', tier: 'negative', blurb: 'Masası kâğıt dağı. Hata payı +1.', effect: { error: 1 } },
  monday: { label: 'Pazartesi sendromu', tier: 'negative', blurb: 'Haftaya geç ısınır. Kapasite −%3.', effect: { capacityPercent: -3 } },
  gossip: { label: 'Dedikoducu', tier: 'negative', blurb: 'Morali 40’ın altındayken diğerlerine ayda −1 moral.', effect: { lowMoraleTeam: -1 } },
  restless: { label: 'Gözü dışarıda', tier: 'negative', blurb: 'Rakip tekliflerine açık: teklif ihtimali +10, istifa riski +5.', effect: { poach: 10, resign: 5 } },
  absent: { label: 'Sık izin', tier: 'negative', blurb: 'Sık sık izin alır. Kapasite −%4.', effect: { capacityPercent: -4 } },
  grumpy: { label: 'Huysuz', tier: 'negative', blurb: 'Her ay biraz söylenir: kendi morali ayda −1.', effect: { morale: -1 } },
  lawWorm: { label: 'Mevzuat kurdu', tier: 'rare', blurb: 'SGK genelgelerini ezbere bilir. Hata payı −2.', effect: { error: -2 } },
  incentiveHunter: { label: 'Teşvik avcısı', tier: 'rare', blurb: 'Müşterilerine teşvik bulur: memnuniyet ayda +2; maaş beklentisi +%5.', effect: { loyalty: 2, salaryPercent: 5 } },
  shiftMaster: { label: 'Vardiya ustası', tier: 'rare', blurb: 'Vardiyalı puantajda çok hızlı. Kapasite +%6.', effect: { capacityPercent: 6 } },
  inspectorEye: { label: 'Müfettiş gözü', tier: 'rare', blurb: 'Bütün ofisin hata payı −1 (ofiste bir kez).', effect: { teamError: -1 } },
  mentorSoul: { label: 'Mentor ruhlu', tier: 'rare', blurb: 'Kıdemli olunca Usta olmadan bir çalışana mentorluk eder.', effect: { mentor: true } },
  multilingual: { label: 'Çok dilli', tier: 'rare', blurb: 'Yabancı firmalarla rahat konuşur. Kapasite +%2, memnuniyet ayda +1.', effect: { capacityPercent: 2, loyalty: 1 } },
  loyalHeart: { label: 'Vefalı', tier: 'rare', blurb: 'Kolay kolay ayrılmaz: teklif ihtimali −10, istifa riski −10.', effect: { poach: -10, resign: -10 } },
  veteran: { label: 'Kurt', tier: 'rare', blurb: 'Her şeyi görmüş. Kapasite +%3, hata payı −1.', effect: { capacityPercent: 3, error: -1 } },
  crisisManager: { label: 'Kriz yöneticisi', tier: 'epic', blurb: 'Olay kartlarındaki kapasite kaybından etkilenmez.', effect: { crisis: true } },
  whisperer: { label: 'Müşteri fısıldayan', tier: 'epic', blurb: 'Müşteri memnuniyeti ayda +3.', effect: { loyalty: 3 } },
  automation: { label: 'Otomasyon dehası', tier: 'epic', blurb: 'Bordro programı çalışırken kapasite +%15.', effect: { programCapacityPercent: 15 } },
  negotiator: { label: 'Pazarlıkçı', tier: 'epic', blurb: 'Her ay bir teklif daha getirir; memnuniyet ayda +1.', effect: { offers: 1, loyalty: 1 } },
  machine: { label: 'Bordro makinesi', tier: 'epic', blurb: 'Kapasite +%20, ama kendi morali ayda −2.', effect: { capacityPercent: 20, morale: -2 } },
  exInspector: { label: 'Eski SGK Müfettişi', tier: 'legendary', blurb: 'Bütün ofisin hata payı −2 (ofiste bir kez).', effect: { teamError: -2 } },
  zeroError: { label: 'Sıfır Hata', tier: 'legendary', blurb: 'Kendi işinde hata payı en düşüğe iner (−10).', effect: { error: -10 } },
  starSeller: { label: 'Yıldız Satışçı', tier: 'legendary', blurb: 'Her ay iki teklif daha getirir; memnuniyet ayda +2.', effect: { offers: 2, loyalty: 2 } },
  legend: { label: 'Bordro Efsanesi', tier: 'legendary', blurb: 'Kapasite 2 kat, maaş beklentisi 2 kat.', effect: { capacityPercent: 100, salaryPercent: 100 } },
  livingLaw: { label: 'Yaşayan Mevzuat', tier: 'legendary', blurb: 'Kendi hata payı −3, bütün ofisin −1.', effect: { error: -3, teamError: -1 } },
  settled: { label: 'Yerleşik', tier: 'common', blurb: 'Burada kök salmış: teklif ihtimali −5, istifa riski −5.', effect: { poach: -5, resign: -5 } },
} as const satisfies Record<string, CardTrait>

export type CardTraitId = keyof typeof CARD_TRAITS
export const CARD_TRAIT_IDS = Object.keys(CARD_TRAITS) as CardTraitId[]

export const traitsOfTier = (tier: TraitTier): CardTraitId[] => CARD_TRAIT_IDS.filter((id) => CARD_TRAITS[id].tier === tier)

export function isCardTraitId(value: unknown): value is CardTraitId {
  return typeof value === 'string' && Object.hasOwn(CARD_TRAITS, value)
}

/** Caps on the team-wide effects, so a pile of the same trait does not run away. */
export const TEAM_LOYALTY_MAX = 3
export const TEAM_MORALE_MAX = 1
