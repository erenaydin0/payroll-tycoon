import type { GameState } from './game'
import type { Tip } from './Tips'

/** The tips that apply right now, most important first. Each is shown once (see Tips.tsx). */
export function coachTips(state: GameState): Tip[] {
  const pf = state.portfolio
  if (!pf) return []
  const tips: Tip[] = []
  if (state.month === 2 && pf.week === 1 && state.phase === 'week') {
    tips.push(
      { id: 'coach-job', title: 'İlk işin', text: 'Müşteri kartlarında iş puanı ve ödeme günü yazar. Kapasiten haftada kaç puan iş çıkarabildiğini gösterir; iş bitince ücret kasana girer.' },
      { id: 'coach-work', title: 'Haftayı çalış', text: 'Alttaki düğmeye bas: ekip o haftanın işini yapar. Ödeme gününü kaçırmamaya çalış; gecikme itibarını düşürür.' },
      { id: 'coach-offers', title: 'Yeni müşteri', text: 'Müşteriler sekmesinde bu ayın teklifleri var. Kapasiteni aşmadan yeni müşteri alırsan gelirin büyür.', go: { label: 'Müşterilere git', tab: 'clients' } },
    )
  }
  if (state.month === 2 && pf.week === 2 && state.phase === 'week') {
    tips.push({ id: 'coach-after', title: 'İlk teslim', text: 'Teslim edilen iş para olarak kasaya girdi. Ay sonunda kira ve giderler düşülür; Finans sekmesinden bakabilirsin.', go: { label: 'Finans’a git', tab: 'finance' } })
  }
  tips.push(
    { id: 'goals', title: 'Aylık hedefler', text: 'Sağ alttaki hedef düğmesi bu ayın üç hedefini gösterir. Tutan her hedef için ay sonunda bonus alırsın.' },
    { id: 'load', title: 'Doluluk', text: 'Ekranın altındaki Doluluk, iş yükünün ekip kapasitesine oranı. %85 altı rahat; üstünde verim ve hata payı kötüleşir. Ayrıntı için dokun.' },
    { id: 'invest', title: 'Yatırım', text: 'Kasan birikince ekipman, eğitim ve Happy Hour ile kapasiteni büyüt. İtibarın arttıkça büyük müşteriler teklif gönderir.', go: { label: 'Yatırım’a git', tab: 'invest' } },
  )
  if (pf.employees.length > 0) {
    tips.push({ id: 'morale', title: 'Ekibin morali', text: 'Her çalışanın morali ve bir özelliği var. Gecikme ve aşırı yük moralı düşürür; çay molası ve pasta yükseltir. Moral düşünce o kişinin kapasitesi azalır.', go: { label: 'Ekibe git', tab: 'team' } })
  }
  return tips
}
