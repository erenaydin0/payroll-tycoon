/**
 * Turkish texts of the sales screens (F1): card names and lines, personalities and their first words, objections,
 * lead sources, fair visitors. Only the selectors in view.ts read them, and only screens read the selectors, so this
 * module stays out of the main chunk.
 */
import type { CardId, ObjectionId, Personality } from '../portfolio/negotiation'
import type { LeadSource } from '../portfolio/sales'
import type { Visitor } from '../portfolio/salesTable'

export const CARD_TEXT: Readonly<Record<CardId, { name: string; text: string }>> = {
  discount5: { name: 'İndirim %5', text: 'Fiyatı %5 düşürür. Fiyatçıyı ikna eder, anlaşma ucuzlar.' },
  discount10: { name: 'İndirim %10', text: 'Fiyatı %10 düşürür. Güçlü ama pahalı bir koz.' },
  freeMonth: { name: 'Ücretsiz ilk ay', text: 'İlk ayın ücreti alınmaz. Şüpheciyi yumuşatır.' },
  longTerm: { name: 'Uzun sözleşme', text: 'İki yıllık güven. Fiyatçı ve ilişkici sever; memnuniyet +5.' },
  reference: { name: 'Referans', text: 'Memnun bir müşterin seni anlatır. Şüpheci ve kaliteci için birebir.' },
  speed: { name: 'Hız garantisi', text: 'Son üç ayda gecikme yok. Aceleciyi kazanır.' },
  experts: { name: 'Uzman ekibimiz', text: 'Bu sektörü bilen bir çalışanın var. Kaliteci bayılır.' },
  demo: { name: 'Yazılım demosu', text: 'Bordro programını gösterirsin. Kaliteci ve aceleci ilgilenir.' },
  documents: { name: 'Belgelerimiz', text: 'KVKK ve ISO belgeleri. Kurumsal müşteriler için şart.' },
  tea: { name: "Tekir Abi'nin çayı", text: 'Bir demlik çay, uzun bir sohbet. İlişkici çok sever.' },
  koksal: { name: 'Köksal Bey masada', text: 'Herkesi etkiler; patron itirazını tek başına çözer.' },
  orator: { name: 'Hatip kurucu', text: 'Kurucunun dili. Herkese iyi gelir.' },
  closer: { name: 'Pazarlıkçı', text: 'Ekibindeki pazarlıkçı devreye girer; "rakip ucuz" itirazını keser.' },
  star: { name: 'Yıldız Satışçı', text: 'En güçlü satış kartı.' },
  pitch: { name: 'Satış sunumu', text: 'Satış departmanının hazır sunumu. Herkese iyi gelir.' },
  switch: { name: 'Geçiş kolaylığı', text: 'Verilerin taşınması bizden. Rakipten gelen müşteri için.' },
}

export const PERSONALITY_TEXT: Readonly<Record<Personality, { label: string; words: string }>> = {
  price: { label: 'Fiyatçı', words: '"Rakamlara bakalım önce."' },
  quality: { label: 'Kaliteci', words: '"Hata istemiyorum, ucuz olsun diye değil."' },
  rush: { label: 'Aceleci', words: '"Ne zaman başlayabiliyorsunuz?"' },
  relation: { label: 'İlişkici', words: '"Önce bir tanışalım, çay içelim."' },
  skeptic: { label: 'Şüpheci', words: '"Geçen firma da böyle söylemişti."' },
}

export const OBJECTION_TEXT: Readonly<Record<ObjectionId, { label: string; line: string }>> = {
  cheaper: { label: 'Rakip daha ucuz', line: '"Bize daha ucuz teklif var."' },
  trouble: { label: 'Geçen sene sorun yaşadık', line: '"Geçen sene bordroda çok sorun yaşadık."' },
  boss: { label: 'Patronla konuşmam lazım', line: '"Bunu patronla konuşmam lazım."' },
  budget: { label: 'Bütçe yetmiyor', line: '"İkna oldum ama bu fiyatı ödeyemeyiz."' },
}

export const SOURCE_LABEL: Readonly<Record<LeadSource, string>> = {
  reputation: 'İtibar',
  marketing: 'Pazarlama',
  sales: 'Satış ekibi',
  referral: 'Referans',
  fair: 'Fuar',
  gossip: "Tekir Abi'nin dedikodusu",
  kase: 'Arama',
}

export const KIND_LABEL = { new: 'Yeni müşteri', rival: 'Rakipten müşteri', tender: 'İhale', raise: 'Ocak zammı', renewal: 'Sözleşme yenileme' } as const

export const VISITOR_TEXT: Readonly<Record<Visitor, { label: string; text: string }>> = {
  hr: { label: 'İK müdürü', text: '1 kartvizit' },
  boss: { label: 'Patron', text: '2 kartvizit, büyük firma' },
  student: { label: 'Öğrenci', text: 'Kartvizit yok' },
  spy: { label: 'Rakibin casusu', text: '2 kartvizitini götürür' },
  pen: { label: 'Bedava kalem avcısı', text: 'Kalemi alır, gider' },
}

export const STAGE_LABEL = { lead: 'Fırsat', meeting: 'Toplantı', table: 'Pazarlık', signed: 'İmza' } as const

export const TENDER_REASON_TEXT = {
  price: 'Fiyat farkı belirleyici oldu.',
  reputation: 'İtibar puanı belirleyici oldu.',
  documents: 'Belgeler belirleyici oldu.',
  guarantee: 'Teslim garantisi ve ek hizmetler belirleyici oldu.',
} as const

export const ORDER_TEXT = {
  offers: { label: 'Satış ekibi pazarlık etsin', detail: (percent: number) => `Fırsatlar ortalama sonuçla imzalanır: liste fiyatının %${percent}'i.` },
  tenders: { label: 'İhalelere varsayılan zarf', detail: (price: number) => `Fiyat liste fiyatının %${price}'i, paket yok.` },
  rival: { label: 'Rakipten müşteri', detail: 'Rakibin müşterisi yalnızca masada kazanılır; talimat onlara dokunmaz.' },
} as const

/** A few words for the face of a card in the hand (the full line is CARD_TEXT). */
export const CARD_SHORT: Readonly<Record<CardId, string>> = {
  discount5: 'Fiyat %5 düşer',
  discount10: 'Fiyat %10 düşer',
  freeMonth: 'İlk ay bedava',
  longTerm: 'İki yıllık güven',
  reference: 'Memnun müşteri',
  speed: 'Gecikmesiz son 3 ay',
  experts: 'Sektör uzmanı',
  demo: 'Bordro demosu',
  documents: 'KVKK ve ISO',
  tea: 'Uzun sohbet',
  koksal: 'Patron itirazını çözer',
  orator: 'Herkese iyi gelir',
  closer: '"Rakip ucuz" itirazını keser',
  star: 'En güçlü kart',
  pitch: 'Hazır sunum',
  switch: 'Verileri biz taşırız',
}

const signedMonthly = (minor: number) => `${minor >= 0 ? '+' : '−'}${Math.abs(Math.round(minor / 100)).toLocaleString('tr-TR')} TL`

/** The end of a talk: the result screen of the table. */
export const TABLE_RESULT_TEXT = {
  dealTitle: (name: string) => `${name} anlaştı`,
  dealFee: (fee: string, list: string, percent: number) =>
    `${fee}/ay ile imzaladı; liste fiyatı ${list}/ay, ${percent === 100 ? 'tam liste fiyatından.' : percent > 100 ? `listenin %${percent - 100} üstünden.` : `listenin %${100 - percent} altından.`}`,
  dealRaise: (fee: string, before: string) => `Yeni ücret ${fee}/ay (bu yılın fiyatı ${before}/ay).`,
  dealVsQuick: (diff: number) => diff === 0 ? 'Hızlı kabulle aynı ücret.' : `Hızlı kabule göre ayda ${signedMonthly(diff)}.`,
  lastWord: (cut: number) => `Müşteri son teklifini yaptı ve kabul ettin: fiyat %${cut} düştü.`,
  freeMonth: 'İlk ay ücretsiz.',
  walkedTitle: (name: string) => `${name} masadan kalktı`,
  walkedBar: (persuasion: number, bar: number) => `Sabır bittiğinde ikna ${Math.min(100, persuasion)}/100 idi; son teklif için ${bar} gerekirdi.`,
  walkedRule: (bar: number, cut: number) => `Kural: sabır biterken ikna ${bar} ve üstündeyse müşteri fiyatı %${cut} düşürüp anlaşır.`,
  walkedRaise: 'Zam kabul edilmedi; ücret geçen yılın fiyatında kaldı.',
  walkedRenewal: 'Sözleşme zamsız, bu yılın fiyatlarıyla yenilendi.',
} as const

/** The three sizes of a fair stand (STAND_COST_PERCENT order). */
export const STAND_LABEL = ['Standart stand', 'Büyük stand', 'Dev stand'] as const

export const SALES_TEAM_NOTE = 'Satışa geçen çalışan bordro yapmaz (bordro kapasitesi 0). İletişimi 12 ve üstüyse ayda 2, değilse 1 ek fırsat getirir; her satışçı hızlı kabule +1 puan ekler (en çok +2).'
export const SALES_CLEARS_TEXT = (assigned: number, heads: number): string => {
  const parts = [assigned > 0 ? `${assigned} müşteri ataması ortak havuza döner` : '', heads > 0 ? 'yönettiği departman başsız kalır' : ''].filter(Boolean)
  return `Satışa geçerse ${parts.join(', ')}.`
}
