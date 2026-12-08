import type { GameState } from './game'
import type { Tip } from './Tips'
import { countText, sbText, tl } from './format'
import { OFFICE_NAMES, catalogEntry, workloadFor, type OfficeLevel } from './portfolio'
import { FOUNDER_DRAW, OFFICES, headcountLimit } from './economy'
import { RIVAL_ATTACK_THRESHOLD } from './rivals'

/** The worked example in the first tip: a small bakery's monthly job. */
export const EXAMPLE_CLIENT = 'mavi-firin'
const example = catalogEntry(EXAMPLE_CLIENT)!

/** What opens in each office, told once right after the move. */
const LEVEL_NEWS: Record<2 | 3 | 4 | 5, string> = {
  2: 'Ekip sekmesinden çalışan alabilir, işleri ekibe dağıtabilirsin. Yatırım sekmesinde Basit Bordro Programı açıldı. Tekir Abi çay molası verir, ekipman ve dekorla kapasite ile moral artar.',
  3: `Modern ofiste ${countText(OFFICES[3].people)} kişilik yer var (paylaşımlı ${countText(headcountLimit(3))}). Büyük müşteriler teklif göndermeye başlar ve her ay bir teklif daha gelir. Yatırım sekmesinde Satış köşesi açıldı. Yılda bir stajyer başvurusu gelir.`,
  4: `Yönetim katında ${countText(OFFICES[4].people)} kişilik yer var (paylaşımlı ${countText(headcountLimit(4))}). Köksal Bey ayrı masasında bordroları sadeleştirir: kapasite artar, hata payı düşer (aylık maaşı var). Holding, hastane ve büyük perakende müşterileri gelir. Baskısı %${RIVAL_ATTACK_THRESHOLD}’yi aşan firmalar müşterilerine teklif götürebilir. Rakiplerin gelişimini Yatırım’daki Rakipler sekmesinden takip edebilirsin.`,
  5: 'Genel merkezde üst katta yazılım ofisi açıldı. Ekranın iki yanındaki oklarla ofisler arasında geçersin. Yazılımcı işe alıp kendi bordro programını geliştirebilir, modül ekleyebilir ve şube açabilirsin.',
}

function nextLevelText(level: OfficeLevel): string {
  if (level >= 5) return 'Bu en büyük ofis: artık hedef kendi programını bitirmek ve şubelerle büyümek.'
  const target = (level + 1) as 2 | 3 | 4 | 5
  const { terms, moveCost } = OFFICES[target]
  return `${target}. seviye (${OFFICE_NAMES[target]}) için: ${terms.clients ? `${terms.clients} müşteri ve gecikmesiz bir ay` : `${sbText(terms.sb ?? 0)} iş`}, ${tl(terms.cash)} kasa${terms.reputation > 0 ? ` ve ${terms.reputation} itibar` : ''}. Taşınma bedeli ${tl(moveCost)}; şartları Ekip sekmesindeki kartta görürsün.`
}

const OPENING_TIPS: readonly string[] = ['coach-start', 'coach-job', 'coach-work', 'coach-rep', 'coach-costs', 'coach-offers', 'coach-journey']

/**
 * A tip that appears because time passed (a later month began) waits behind a quiet "ipucu" badge on the scene; time
 * never opens a card. Only the first month's introduction and the move-in news follow the player's own action.
 */
export const isQuietTip = (tip: Pick<Tip, 'id'>): boolean => !OPENING_TIPS.includes(tip.id) && !tip.id.startsWith('level-')

/** The tips that apply right now, most important first. Each is shown once (see Tips.tsx). */
export function coachTips(state: GameState): Tip[] {
  const pf = state.portfolio
  if (!pf) return []
  const tips: Tip[] = []
  if (state.month === 2 && state.phase === 'week') {
    tips.push(
      { id: 'coach-start', title: 'İlk iş ayın', text: '1. ay hazırlık ve sözleşme ayıydı. Sözleşmeyi imzaladın, şimdi 2. ayda ilk gerçek iş ayın başlıyor.' },
      { id: 'coach-job', title: 'İş yükü ve kapasite', text: `Her müşterinin sb cinsinden bir iş yükü var: bordro sayısı ve işin zorluğundan çıkar. Örneğin bir fırının ${countText(example.payrolls)} bordrosu ${sbText(workloadFor(example, example.payrolls))} tutar. Kapasite, ekibin bir ayda çıkarabileceği sb miktarıdır. İş bitince ücret kasana girer.` },
      { id: 'coach-work', title: 'Zaman kendiliğinden akar', text: 'Haftalar gerçek zamanla geçer: ilk aylar birkaç dakika, sonra her ay en çok bir saat sürer. Kararlarını istediğin an verirsin; etkisi içinde bulunduğun haftadan başlar. Uygulamayı kapatsan da ofis 12 saate kadar çalışmaya devam eder. Ödeme gününü kaçırmamaya çalış; gecikme itibarını düşürür.' },
      { id: 'coach-rep', title: 'İtibar', text: 'Sol üstteki madalya itibarın. Zamanında ve hatasız teslim artırır, gecikme ve hata düşürür. İtibar yükseldikçe daha büyük ve daha çok ödeyen müşteriler teklif gönderir.' },
      { id: 'coach-costs', title: 'Aylık giderler', text: `Her ay sonunda ofis kirası ve kurucu gideri (senin geçimin, ${tl(FOUNDER_DRAW[1])}’den başlar) kasadan düşer. Fiyatlar her Ocak yıllık enflasyon kadar artar; asgari ücret ve maaşlar da onunla yükselir. Ayın net sonucu, tahsilatlardan bu giderler çıkınca kalan tutardır.` },
      { id: 'coach-offers', title: 'Yeni müşteri', text: 'Müşteriler sekmesinde bu ayın teklifleri var. Kapasiteni aşmadan yeni müşteri alırsan gelirin büyür.', go: { label: 'Müşterilere git', tab: 'clients' } },
      { id: 'coach-journey', title: 'Büyük hedef', text: 'Garajdan genel merkeze büyü. Oyunun sonu yok; şirketin kaçıncı yılında olduğunu Profil sayfasında görürsün.', go: { label: 'Profile git', tab: 'profile' } },
    )
  }
  if (state.month === 3 && state.phase === 'week') {
    tips.push(
      { id: 'coach-overtime', title: 'Mesai', text: 'Ekibin mesai temposunu istediğin an değiştirebilirsin: daha çok iş çıkar ama hata riski ve yorgunluk artar. Ay sonunda, o ay çalışılan en yoğun tempo hesaba katılır. Alttaki Mesai düğmesinden aç.' },
      { id: 'coach-soon', title: 'Yakında açılacaklar', text: `${OFFICES[2].terms.clients} müşteriye ve ${tl(OFFICES[2].terms.cash)} kasaya ulaşınca 2. seviye ofise taşınabilirsin. Orada çalışan işe alırsın, işleri ekibe dağıtırsın ve Tekir Abi çay molası verir. Aylar geçtikçe müşterilerin hikâyeleri, sürpriz olaylar ve yıl başında zam pazarlığı da gelir.`, go: { label: 'Yatırım’a bak', tab: 'invest' } },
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
