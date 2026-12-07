import { notificationStore } from './notificationStore'
import Sheet from '../Sheet'
import '../screens/orders.css'

/**
 * The one question about notifications, opened only by the player's tap on the scene chip. It says in plain words what
 * would be sent; "Bildirimleri aç" shows the system prompt, "Şimdi değil" is remembered (see notificationPrefs.ts).
 */
export default function NotificationAskSheet({ onClose }: { onClose: () => void }) {
  const store = notificationStore()
  return (
    <Sheet
      title="Ofis kapanmadan haber vereyim mi?"
      onClose={onClose}
      footer={<>
        <button type="button" className="primary-button" onClick={() => { void store.enable().then(onClose) }}>Bildirimleri aç</button>
        <button type="button" className="secondary-button" onClick={() => { store.decline(); onClose() }}>Şimdi değil</button>
      </>}
    >
      <p className="sheet-note">Sen yokken ofis çalışmaya devam eder. İstersen önemli anlarda telefonuna kısa bir not düşerim:</p>
      <ul className="order-decisions">
        <li><strong>Ofis kapanmadan bir saat önce.</strong> O ana kadar ne kadar çalıştığını söylerim.</li>
        <li><strong>Ofis kapanınca.</strong> Yokluğunun sonucunu: kaç ay geçti, ne kadar kazandın.</li>
        <li><strong>Bir sorun olursa.</strong> Şirket yeniden yapılandırılırsa ya da bir müşteri ayrılırsa.</li>
        <li><strong>Önemli bir an olursa.</strong> Yıl kapanırsa ya da yeni ofise taşınma şartları tamamlanırsa.</li>
      </ul>
      <p className="sheet-note">Gece 22:00 ile sabah 09:00 arası bildirim göndermem. Her tür için ayrı anahtar var; hepsini Profil, Bildirimler bölümünden kapatabilirsin.</p>
    </Sheet>
  )
}
