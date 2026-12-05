import type { GameState } from './game'
import type { Tip } from './Tips'

/** The tips that apply right now, most important first. Each is shown once (see Tips.tsx). */
export function coachTips(state: GameState): Tip[] {
  const pf = state.portfolio
  if (!pf) return []
  const tips: Tip[] = []
  if (state.month === 2 && pf.week === 1 && state.phase === 'week') {
    tips.push(
      { id: 'coach-start', title: 'İlk iş ayın', text: '1. ay hazırlık ve sözleşme ayıydı. Sözleşmeyi imzaladın, şimdi 2. ayda ilk gerçek iş ayın başlıyor.' },
      { id: 'coach-job', title: 'İş puanı ve kapasite', text: 'Her müşterinin bir iş puanı var: bordro sayısı ve işin zorluğundan çıkar. Örneğin bir fırının 6 bordrosu 10 puan tutar. Kapasite, ekibin bir ayda çıkarabileceği puandır. İş bitince ücret kasana girer.' },
      { id: 'coach-work', title: 'Bordroları hesapla', text: 'Alttaki düğmeye bas: ekip ayın dört haftasını çalışır, bir olay çıkarsa durur. Ödeme gününü kaçırmamaya çalış; gecikme itibarını düşürür.' },
      { id: 'coach-rep', title: 'İtibar', text: 'Sol üstteki madalya itibarın. Zamanında ve hatasız teslim artırır, gecikme ve hata düşürür. İtibar yükseldikçe daha büyük ve daha çok ödeyen müşteriler teklif gönderir.' },
      { id: 'coach-costs', title: 'Aylık giderler', text: 'Her ay sonunda ofis kirası ve kurucu gideri (senin geçimin, 1.100 TL’den başlar) kasadan düşer. Giderler üç ayda bir %5 artar. Ayın net sonucu, tahsilatlardan bu giderler çıkınca kalan tutardır.' },
      { id: 'coach-offers', title: 'Yeni müşteri', text: 'Müşteriler sekmesinde bu ayın teklifleri var. Kapasiteni aşmadan yeni müşteri alırsan gelirin büyür.', go: { label: 'Müşterilere git', tab: 'clients' } },
      { id: 'coach-journey', title: 'Büyük hedef', text: 'Önünde on yıllık bir yolculuk var: garajdan genel merkeze büyü. Kaçıncı yılda olduğunu Profil sayfasında görürsün.', go: { label: 'Profile git', tab: 'profile' } },
    )
  }
  if (state.month === 3 && pf.week === 1 && state.phase === 'week') {
    tips.push(
      { id: 'coach-overtime', title: 'Mesai', text: 'Ayın başında ekibin mesai tempoyu seçebilirsin: daha çok iş çıkar ama hata riski ve yorgunluk artar. Alttaki Mesai düğmesinden aç.' },
      { id: 'coach-soon', title: 'Yakında açılacaklar', text: '5 müşteriye ve 25.000 TL kasaya ulaşınca 2. seviye ofise taşınabilirsin. Orada masa alıp eleman işe alırsın, işleri ekibe dağıtırsın ve Tekir Abi çay molası verir. Aylar geçtikçe müşterilerin hikâyeleri, sürpriz olaylar ve yıl başında zam pazarlığı da gelir.', go: { label: 'Yatırım’a bak', tab: 'invest' } },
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
