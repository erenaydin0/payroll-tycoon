import { Suspense, lazy } from 'react'
import Sheet from '../Sheet'
import type { GameState } from '../game'
import type { AccountDispatch } from '../account/accountReducer'
import { kaseShelf, shortKaseText, whenText } from '../account/kaseView'
import { achievementsView, ceremonyKaseWeek, walletSummary } from '../account/selectors'
import type { Wallet } from '../account/wallet'
import { vipView } from '../account/storeView'
import { adsEnabled, storeEnabled } from '../platform'
import { THEMES } from '../theme/themes'
import { themeItemId } from '../account/prices'
import { useNow } from './useNow'
import { KaseIcon } from './KaseChip'
import './kase.css'

// Only a build with a connected store loads (and shows) the shop; the production default sells nothing.
const ShopSection = lazy(() => import('./ShopSection'))

const utcOffset = () => -new Date().getTimezoneOffset()

type Props = {
  wallet: Wallet
  state: GameState
  dispatch: AccountDispatch
  now: () => number
  onClose: () => void
  onAchievements: () => void
  onSpeedUps: () => void
}

/** The Kaşe sheet: the balance, how Kaşe comes, and what it buys today (only what exists). */
export default function KaseSheet({ wallet, state, dispatch, now, onClose, onAchievements, onSpeedUps }: Props) {
  const at = useNow(now, true)
  const sum = walletSummary(wallet, at, utcOffset())
  const week = ceremonyKaseWeek(wallet, at, utcOffset())
  const ach = achievementsView(wallet, state)
  const shelf = kaseShelf(wallet, state)
  const vip = vipView(wallet).owned
  const themeName = (itemId: string) => THEMES.find((theme) => themeItemId(theme.id) === itemId)?.name ?? itemId
  return (
    <Sheet title="Kaşe" onClose={onClose}>
      <div className="kase-balance">
        <KaseIcon />
        <span><strong>{sum.balance}{vip && <span className="vip-mark">VIP</span>}</strong><small>Kaşe · toplam kazanılan {sum.earned}, harcanan {sum.spent}</small></span>
      </div>

      <h3 className="section-label">NASIL GELİR</h3>
      <ul className="kase-list">
        {(adsEnabled() || vip) && <li className="kase-row"><span><strong>Reklam</strong><small>{vip ? 'VIP: ödüllü reklamların ödülü reklamsız gelir; her biri' : 'Ödüllü reklam'} 1 Kaşe verir; bugün {sum.adKaseLeft}/{sum.adKaseMax} hakkın kaldı.</small></span></li>}
        <li className="kase-row"><span><strong>Yılın Bordrocusu</strong><small>{week.taken ? `Bu haftanın tören Kaşesi alındı. Sıradaki ödeme haftası ${whenText(week.nextWeekAt)}.` : `Bu hafta ödenmedi; her yıl sonu töreni sırana göre en çok ${week.max} Kaşe verir.`}</small></span></li>
        <li className="kase-row"><span><strong>Başarımlar</strong><small>{ach.earned}/{ach.total} kazanıldı · toplam {ach.kaseEarned} Kaşe</small></span><button type="button" className="chip" onClick={onAchievements}>Başarımlar</button></li>
      </ul>

      {storeEnabled() && <Suspense fallback={null}><ShopSection wallet={wallet} dispatch={dispatch} /></Suspense>}

      <h3 className="section-label">NELER ALIR</h3>
      <ul className="kase-list">
        {shelf.services.map((row) => (
          <li key={row.id} className="kase-row"><span><strong>{row.id === 'finish-month' ? 'Ayı bitir' : 'Tatil modu'}</strong><small>{row.price} Kaşe{row.id === 'finish-month' ? ' (kalan her hafta 1)' : ''} · Hızlandır sayfasından alınır</small></span><button type="button" className="chip" onClick={onSpeedUps}>Hızlandır</button></li>
        ))}
        {shelf.unlocks.map((row) => (
          <li key={row.id} className={`kase-row${row.owned ? ' is-owned' : ''}`}>
            <span><strong>{themeName(row.id)} teması</strong><small>{row.owned ? 'Sende' : row.affordable ? `${row.price} Kaşe` : shortKaseText(row.price, wallet.balance)}</small></span>
            {!row.owned && <button type="button" className="chip chip-solid" disabled={!row.affordable} onClick={() => dispatch({ type: 'BUY_ITEM', itemId: row.id })}>{row.price} Kaşe</button>}
          </li>
        ))}
      </ul>
      <p className="kase-note">Kaşe parayı satın almaz; kasaya TL eklemez.</p>
    </Sheet>
  )
}
