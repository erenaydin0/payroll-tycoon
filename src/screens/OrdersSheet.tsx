import type { ReactNode } from 'react'
import type { GameAction, GameState } from '../game'
import { GEAR_RESERVE_RANGE, MAX_LOAD_RANGE, REPAY_RESERVE_RANGE, TEA_ORDER_MORALE, type Orders } from '../game/orders'
import { KMH_OFF_TEXT, KMH_ON_TEXT, REPAY_OFF_TEXT, REPAY_ON_TEXT } from '../game/creditView'
import { COUNTER_OFF_TEXT, COUNTER_ON_TEXT, REPLACE_OFF_TEXT, REPLACE_ON_TEXT } from '../game/peopleOrderTexts'
import { OFFICE_LIMIT_TEXT } from '../game/timeView'
import { recentDecisions, type FeedState } from '../app/feed'
import Sheet from '../Sheet'
import { salesOrderRows } from '../sales/view'
import { Stepper, Switch } from './OrderControls'
import './orders.css'

const LOAD_STEP = 5
const SHOWN_DECISIONS = 6

function Row({ title, text, on, label, onToggle, children }: { title: string; text: string; on?: boolean; label?: string; onToggle?: (on: boolean) => void; children?: ReactNode }) {
  return (
    <section className={`order-row${on === false ? ' is-off' : ''}`}>
      <div className="order-head">
        <div><h3>{title}</h3><p>{text}</p></div>
        {onToggle && on !== undefined && <Switch on={on} label={label ?? title} onChange={onToggle} />}
      </div>
      {children}
    </section>
  )
}

/**
 * "Talimatlar": what the office decides on its own while the player is away, one row per order. A change is sent at
 * once (SET_ORDERS); there is no save button. The last automatic decisions sit at the bottom so the orders can be
 * seen working.
 */
export default function OrdersSheet({ state, feed, dispatch, onClose }: { state: GameState; feed: FeedState; dispatch: (action: GameAction) => void; onClose: () => void }) {
  const orders = state.orders
  const set = (change: Partial<Orders>) => dispatch({ type: 'SET_ORDERS', orders: change })
  const decisions = recentDecisions(feed, SHOWN_DECISIONS)
  return (
    <Sheet full title="Talimatlar" onClose={onClose}>
      <p className="sheet-note">Sen yokken ofis bu kurallarla kendi başına çalışır. {OFFICE_LIMIT_TEXT(!!state.vip)}, sonra seni bekler. Değişiklik hemen geçerli olur.</p>

      <Row title="Teklifleri imzala" text={`Ekip yetişirse gelen teklifleri senin yerine imzalar; iş yükü kapasitenin %${orders.maxLoad}’ini geçmez.`} on={orders.offers} onToggle={(offers) => set({ offers })}>
        <Stepper label="En çok iş yükü" value={orders.maxLoad} min={MAX_LOAD_RANGE.min} max={MAX_LOAD_RANGE.max} step={LOAD_STEP} text={`Kapasitenin %${orders.maxLoad}’i`} disabled={!orders.offers} onChange={(maxLoad) => set({ maxLoad })} />
        <ul className="order-sales" aria-label="Satış talimatları">
          {salesOrderRows(state).map((row) => {
            const on = row.id === 'rival' ? null : orders.offers
            return <li key={row.id} className={on === false ? 'is-off' : ''}><span><b>{row.label}</b>{row.detail}</span><i>{on === null ? 'Sende' : on ? 'AÇIK' : 'KAPALI'}</i></li>
          })}
        </ul>
      </Row>

      <Row title="Mesai" text="Gecikme riski varsa yoğun mesaiye geçer, risk kalmayınca normal tempoya döner." on={orders.overtime} onToggle={(overtime) => set({ overtime })} />

      <Row title="Çay planı" text={`Ekibin ortalama morali ${TEA_ORDER_MORALE}’nin altına düşerse sık çay molası verir (Tekir Abi ofisteyken).`} on={orders.tea} onToggle={(tea) => set({ tea })} />

      <Row title="Ekipman al" text={`Eksik ya da yıpranmış ekipmanı en çabuk geri dönenden başlayarak alır; kasada en az ${orders.gearReserve} aylık gider kalır.`} on={orders.gear} onToggle={(gear) => set({ gear })}>
        <Stepper label="Kasada kalacak tutar" value={orders.gearReserve} min={GEAR_RESERVE_RANGE.min} max={GEAR_RESERVE_RANGE.max} step={1} text={`${orders.gearReserve} aylık gider`} disabled={!orders.gear} onChange={(gearReserve) => set({ gearReserve })} />
      </Row>

      <Row title="Kasa koruması" text="Ay eksiyle kapanacaksa mesai kapanır, yeni müşteri imzalanmaz ve alışveriş yapılmaz." on={orders.cashGuard} onToggle={(cashGuard) => set({ cashGuard })} />

      <Row title="Esnek hesabı kullan" text={orders.kmh ? KMH_ON_TEXT : KMH_OFF_TEXT} on={orders.kmh} label="KMH kullan" onToggle={(kmh) => set({ kmh })} />

      <Row title="Taksitleri erken öde" text={orders.repay ? REPAY_ON_TEXT(orders.repayReserve) : REPAY_OFF_TEXT} on={orders.repay} label="Erken kapat" onToggle={(repay) => set({ repay })}>
        <Stepper label="Kasada kalacak tutar" value={orders.repayReserve} min={REPAY_RESERVE_RANGE.min} max={REPAY_RESERVE_RANGE.max} step={1} text={`${orders.repayReserve} aylık gider`} disabled={!orders.repay} onChange={(repayReserve) => set({ repayReserve })} />
      </Row>

      <Row title="Boşalan masayı doldur" text={orders.replace ? REPLACE_ON_TEXT : REPLACE_OFF_TEXT} on={orders.replace} onToggle={(replace) => set({ replace })} />

      <Row title="Rakip teklifine karşı zam" text={orders.counter ? COUNTER_ON_TEXT : COUNTER_OFF_TEXT} on={orders.counter} onToggle={(counter) => set({ counter })} />

      <Row title="Olay kartları ve yenilemeler" text="Bir kart ya da yenileme seni bir oyun haftası bekler; yanıt vermezsen en güvenli seçenek kendiliğinden uygulanır. Bunun düğmesi yok: saat hiç durmaz." />

      <h3 className="section-label">SON OTOMATİK KARARLAR</h3>
      {decisions.length === 0
        ? <p className="sheet-note">Henüz otomatik karar yok. Sen yokken ya da bir kart beklerken verilen kararlar burada görünür.</p>
        : <ul className="order-decisions">{decisions.map((item) => <li key={item.id}><small>{item.month}. ay {item.week}. hafta</small> {item.text}</li>)}</ul>}
    </Sheet>
  )
}
