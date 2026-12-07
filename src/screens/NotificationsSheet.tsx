import { useState } from 'react'
import type { NotificationKind } from '../game/notificationPrefs'
import type { NotificationPermission } from '../platform'
import { notificationStore, useNotificationSnapshot } from '../app/notificationStore'
import Sheet from '../Sheet'
import './orders.css'

const KIND_ROWS: { kind: NotificationKind; title: string; text: string }[] = [
  { kind: 'closing', title: 'Ofis kapanmadan bir saat önce', text: 'Ofis bir saat sonra kapanacaksa, o ana kadar ne kadar çalıştığını söyler.' },
  { kind: 'summary', title: 'Ofis kapanınca', text: 'Yokluğunun sonucunu söyler: kaç ay geçti, ne kadar kazandın.' },
  { kind: 'trouble', title: 'Bir sorun olursa', text: 'Sen yokken şirket yeniden yapılandırılırsa ya da bir müşteri ayrılırsa.' },
  { kind: 'milestone', title: 'Önemli bir an olursa', text: 'Yıl kapanınca ya da yeni ofise taşınma şartları tamamlanınca.' },
]

const PERMISSION_TEXT: Record<NotificationPermission, string> = {
  granted: 'Telefon izni açık.',
  prompt: 'Telefon izni henüz sorulmadı; bildirimleri açınca sorulur.',
  denied: 'Telefon izni kapalı. Açmak için telefonun Ayarlar bölümünde Payroll Tycoon için bildirimlere izin ver, sonra buraya dön.',
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`order-switch${on ? ' is-on' : ''}`} onClick={() => onChange(!on)}>
      <span aria-hidden="true" />
    </button>
  )
}

/** "Bildirimler": the master switch, one switch per kind, the phone's permission and the quiet hours. Changes apply at once. */
export default function NotificationsSheet({ onClose }: { onClose: () => void }) {
  const store = notificationStore()
  const { settings, permission } = useNotificationSnapshot()
  const [busy, setBusy] = useState(false)
  const { prefs } = settings
  const toggleMaster = (on: boolean) => {
    if (!on) { store.disable(); return }
    setBusy(true)
    void store.enable().finally(() => setBusy(false))
  }
  return (
    <Sheet full title="Bildirimler" onClose={onClose}>
      <p className="sheet-note">Sen yokken ofiste olanları telefonuna kısa bir notla bildirir. Gece 22:00 ile sabah 09:00 arası bildirim gitmez; o saate düşen sabah 09:00’a kalır. Garajın ilk üç kısa ayında hiçbiri gitmez, tatildeyken de gitmez.</p>
      <section className="order-row">
        <div className="order-head">
          <div><h3>Bildirimleri aç</h3><p role="status">{busy ? 'Telefona soruluyor…' : PERMISSION_TEXT[permission]}</p></div>
          <Switch on={prefs.master} label="Bildirimleri aç" onChange={toggleMaster} />
        </div>
      </section>
      {KIND_ROWS.map(({ kind, title, text }) => (
        <section key={kind} className={`order-row${prefs.master ? '' : ' is-off'}`}>
          <div className="order-head">
            <div><h3>{title}</h3><p>{text}</p></div>
            <Switch on={prefs[kind]} label={title} onChange={(on) => store.setKind(kind, on)} />
          </div>
        </section>
      ))}
    </Sheet>
  )
}
