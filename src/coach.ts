import type { GameState } from './game'
import type { Tip } from './Tips'
import { tl } from './format'
import { FOUNDER_LIVING, HOT_DESK_PERCENT, OFFICE_NAMES, PRICE_STEP_MONTHS, PRICE_STEP_PERCENT, SEATS, TEAM_CAP, UPGRADES, catalogEntry, workloadFor, type OfficeLevel } from './portfolio'
import { PEOPLE_PER_DESK } from './shop'
import { RIVAL_ATTACK_THRESHOLD } from './rivals'

/** The worked example in the first tip: a small bakery's monthly job. */
export const EXAMPLE_CLIENT = 'mavi-firin'
const example = catalogEntry(EXAMPLE_CLIENT)!
const numberWords = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on']
const inWords = (n: number) => numberWords[n] ?? String(n)

/** What opens in each office, told once right after the move. */
const LEVEL_NEWS: Record<2 | 3 | 4 | 5, string> = {
  2: `Artık ekip kurabilirsin: Ekip sekmesinden masa al, sonra eleman işe al. Bir masaya ${inWords(PEOPLE_PER_DESK)} kişi oturabilir ama paylaşanların kapasitesi %${100 - HOT_DESK_PERCENT} düşer, morali biraz bozulur. İş dağıtımıyla müşterileri kişilere atarsın. Tekir Abi çay molası verir; ekipman ve dekorla kapasite ile moral artar. Happy Hour ve müşteri ziyaretleri de açıldı.`,
  3: `Modern ofiste ${SEATS[3]} masa var (paylaşırsan ${TEAM_CAP[3]} çalışan). Büyük müşteriler (tekstil, lojistik, market zincirleri) teklif göndermeye başlar ve her ay bir teklif daha gelir. Yatırım sekmesinde Basit Bordro Programı ile Satış köşesi açıldı. Yılda bir stajyer başvurusu gelir.`,
  4: `Yönetim katında ${SEATS[4]} masa var (paylaşırsan ${TEAM_CAP[4]} çalışan). Köksal Bey ayrı masasında bordroları sadeleştirir: kapasite artar, hata payı düşer (aylık maaşı var). Holding, hastane ve büyük perakende müşterileri gelir. Baskısı %${RIVAL_ATTACK_THRESHOLD}’yi aşan firmalar müşterilerine teklif götürebilir. Rakiplerin gelişimini Yatırım’daki Rakipler sekmesinden takip edebilirsin.`,
  5: 'Genel merkezde üst katta yazılım ofisi açıldı. Ekranın iki yanındaki oklarla ofisler arasında geçersin. Yazılımcı işe alıp kendi bordro programını geliştirebilir, modül ekleyebilir ve şube açabilirsin.',
}

function nextLevelText(level: OfficeLevel): string {
  if (level >= 5) return 'Bu en büyük ofis: artık hedef kendi programını bitirmek ve şubelerle büyümek.'
  const target = (level + 1) as 2 | 3 | 4 | 5
  const spec = UPGRADES[target]
  return `${target}. seviye (${OFFICE_NAMES[target]}) için: ${spec.clients} müşteri, ${tl(spec.cash)} kasa${spec.reputation > 0 ? `, ${spec.reputation} itibar` : ''} ve gecikmesiz bir ay. Taşınma bedeli ${tl(spec.cost)}; şartları Ekip sekmesindeki kartta görürsün.`
}

/** The tips that apply right now, most important first. Each is shown once (see Tips.tsx). */
export function coachTips(state: GameState): Tip[] {
  const pf = state.portfolio
  if (!pf) return []
  const tips: Tip[] = []
  if (state.month === 2 && pf.week === 1 && state.phase === 'week') {
    tips.push(
      { id: 'coach-start', title: 'İlk iş ayın', text: '1. ay hazırlık ve sözleşme ayıydı. Sözleşmeyi imzaladın, şimdi 2. ayda ilk gerçek iş ayın başlıyor.' },
      { id: 'coach-job', title: 'İş puanı ve kapasite', text: `Her müşterinin bir iş puanı var: bordro sayısı ve işin zorluğundan çıkar. Örneğin bir fırının ${example.payrolls} bordrosu ${workloadFor(example, example.payrolls)} puan tutar. Kapasite, ekibin bir ayda çıkarabileceği puandır. İş bitince ücret kasana girer.` },
      { id: 'coach-work', title: 'Bordroları hesapla', text: 'Alttaki düğmeye bas: ekip ayın dört haftasını çalışır, bir olay çıkarsa durur. Ödeme gününü kaçırmamaya çalış; gecikme itibarını düşürür.' },
      { id: 'coach-rep', title: 'İtibar', text: 'Sol üstteki madalya itibarın. Zamanında ve hatasız teslim artırır, gecikme ve hata düşürür. İtibar yükseldikçe daha büyük ve daha çok ödeyen müşteriler teklif gönderir.' },
      { id: 'coach-costs', title: 'Aylık giderler', text: `Her ay sonunda ofis kirası ve kurucu gideri (senin geçimin, ${tl(FOUNDER_LIVING)}’den başlar) kasadan düşer. Giderler ${inWords(PRICE_STEP_MONTHS)} ayda bir %${PRICE_STEP_PERCENT} artar. Ayın net sonucu, tahsilatlardan bu giderler çıkınca kalan tutardır.` },
      { id: 'coach-offers', title: 'Yeni müşteri', text: 'Müşteriler sekmesinde bu ayın teklifleri var. Kapasiteni aşmadan yeni müşteri alırsan gelirin büyür.', go: { label: 'Müşterilere git', tab: 'clients' } },
      { id: 'coach-journey', title: 'Büyük hedef', text: 'Önünde on yıllık bir yolculuk var: garajdan genel merkeze büyü. Kaçıncı yılda olduğunu Profil sayfasında görürsün.', go: { label: 'Profile git', tab: 'profile' } },
    )
  }
  if (state.month === 3 && pf.week === 1 && state.phase === 'week') {
    tips.push(
      { id: 'coach-overtime', title: 'Mesai', text: 'Ayın başında ekibin mesai tempoyu seçebilirsin: daha çok iş çıkar ama hata riski ve yorgunluk artar. Alttaki Mesai düğmesinden aç.' },
      { id: 'coach-soon', title: 'Yakında açılacaklar', text: `${UPGRADES[2].clients} müşteriye ve ${tl(UPGRADES[2].cash)} kasaya ulaşınca 2. seviye ofise taşınabilirsin. Orada masa alıp eleman işe alırsın, işleri ekibe dağıtırsın ve Tekir Abi çay molası verir. Aylar geçtikçe müşterilerin hikâyeleri, sürpriz olaylar ve yıl başında zam pazarlığı da gelir.`, go: { label: 'Yatırım’a bak', tab: 'invest' } },
    )
  }
  if (pf.level >= 2 && state.phase === 'week') {
    const level = pf.level as 2 | 3 | 4 | 5
    tips.push(
      { id: `level-${level}`, title: `${level}. seviye: ${OFFICE_NAMES[level]}`, text: LEVEL_NEWS[level], go: level === 5 ? undefined : { label: 'Ekibe git', tab: 'team' } },
      { id: `level-${level}-next`, title: level >= 5 ? 'Sıradaki hedef' : 'Sıradaki ofis', text: nextLevelText(level) },
    )
  }
  // The general tips wait until the first months' own introduction (and its events) is over.
  if (state.month < 5) return tips
  tips.push(
    { id: 'goals', title: 'Aylık hedefler', text: 'Sağ üstteki hedef düğmesi (🎯) bu ayın üç hedefini gösterir. Tutan her hedef için ay sonunda bonus alırsın.' },
    { id: 'load', title: 'Ekip durumu', text: 'Ekranın altındaki Ekip düğmesi iş yükünün ekibe sığıp sığmadığını söyler: Rahat, Dolu ya da Taşıyor. Dolu ve Taşıyor’da verim ve hata payı kötüleşir. Ayrıntı için dokun.' },
    { id: 'invest', title: 'Yatırım', text: 'Kasan birikince ekipman, eğitim ve Happy Hour ile kapasiteni büyüt. İtibarın arttıkça büyük müşteriler teklif gönderir.', go: { label: 'Yatırım’a git', tab: 'invest' } },
  )
  if (pf.employees.length > 0) {
    tips.push({ id: 'morale', title: 'Ekibin morali', text: 'Her çalışanın morali ve bir özelliği var. Gecikme ve aşırı yük moralı düşürür; çay molası ve pasta yükseltir. Moral düşünce o kişinin kapasitesi azalır.', go: { label: 'Ekibe git', tab: 'team' } })
  }
  return tips
}
