/**
 * The card traits' texts (traits.ts has the ids, tiers, labels and effects the rules read). Only the selectors import
 * this file (cardView.ts), so the 35 texts load with the screens that show them, not at startup.
 */
import type { CardTraitId } from './traits'

export const CARD_TRAIT_BLURBS: Record<CardTraitId, string> = {
  early: 'Herkesten önce masasında. Kapasite +%3.',
  nightOwl: 'Mesai onu yormaz: mesai ve yoğunluk moral kaybı yok.',
  excel: 'Program yokken kapasite +%10.',
  patient: 'Zor müşteriyi sakinleştirir: müşteri memnuniyeti ayda +1 (ofiste en çok +3).',
  teamPlayer: 'Diğer çalışanlara ayda +1 moral (ofiste en çok +1).',
  teaLover: 'Tekir Abi’nin çay planından iki kat moral alır.',
  ownLaptop: 'Bilgisayar alınmadan da ikinci el dizüstü hızında çalışır.',
  tidy: 'Dosyaları yerli yerinde. Hata payı −1.',
  punctual: 'Teslim gününü hiç kaçırmaz. Kapasite +%2, hata payı −1.',
  frugal: 'Az ile yetinir. Maaş beklentisi −%5.',
  messy: 'Masası kâğıt dağı. Hata payı +1.',
  monday: 'Haftaya geç ısınır. Kapasite −%3.',
  gossip: 'Morali 40’ın altındayken diğerlerine ayda −1 moral.',
  restless: 'Rakip tekliflerine açık: teklif ihtimali +10, istifa riski +5.',
  absent: 'Sık sık izin alır. Kapasite −%4.',
  grumpy: 'Her ay biraz söylenir: kendi morali ayda −1.',
  lawWorm: 'SGK genelgelerini ezbere bilir. Hata payı −2.',
  incentiveHunter: 'Müşterilerine teşvik bulur: memnuniyet ayda +2; maaş beklentisi +%5.',
  shiftMaster: 'Vardiyalı puantajda çok hızlı. Kapasite +%6.',
  inspectorEye: 'Bütün ofisin hata payı −1 (ofiste bir kez).',
  mentorSoul: 'Kıdemli olunca Usta olmadan bir çalışana mentorluk eder.',
  multilingual: 'Yabancı firmalarla rahat konuşur. Kapasite +%2, memnuniyet ayda +1.',
  loyalHeart: 'Kolay kolay ayrılmaz: teklif ihtimali −10, istifa riski −10.',
  veteran: 'Her şeyi görmüş. Kapasite +%3, hata payı −1.',
  crisisManager: 'Olay kartlarındaki kapasite kaybından etkilenmez.',
  whisperer: 'Müşteri memnuniyeti ayda +3.',
  automation: 'Bordro programı çalışırken kapasite +%15.',
  negotiator: 'Her ay bir teklif daha getirir; memnuniyet ayda +1.',
  machine: 'Kapasite +%20, ama kendi morali ayda −2.',
  exInspector: 'Bütün ofisin hata payı −2 (ofiste bir kez).',
  zeroError: 'Kendi işinde hata payı en düşüğe iner (−10).',
  starSeller: 'Her ay iki teklif daha getirir; memnuniyet ayda +2.',
  legend: 'Kapasite 2 kat, maaş beklentisi 2 kat.',
  livingLaw: 'Kendi hata payı −3, bütün ofisin −1.',
  settled: 'Burada kök salmış: teklif ihtimali −5, istifa riski −5.',
}
