import Sheet from '../Sheet'
import type { GameState } from '../game'
import type { AccountDispatch } from '../account/accountReducer'
import { timeKaseView, whenText } from '../account/kaseView'
import { walletSummary } from '../account/selectors'
import type { Wallet } from '../account/wallet'
import { leftText, speedUps } from '../game/timeView'
import { useNow } from '../app/useNow'
import { ads } from '../platform'
import './timeUi.css'

export const AD_PLACEMENT = 'week-skip' as const
export const utcOffset = () => -new Date().getTimezoneOffset()

type Props = {
  state: GameState
  wallet: Wallet
  dispatch: AccountDispatch
  now: () => number
  speed: number
  onClose: () => void
}

/** "Hızlandır": the free speed-ups (coffee, ad) and the two Kaşe-paid ones (finish the month, vacation). */
export default function SpeedUpSheet({ state, wallet, dispatch, now, speed, onClose }: Props) {
  const at = useNow(now, true)
  const up = speedUps(state, at, speed, utcOffset(), ads.isAvailable(AD_PLACEMENT))
  const paid = timeKaseView(state, wallet)
  const adKase = walletSummary(wallet, at, utcOffset()).adKaseLeft
  const watchAd = async () => {
    if ((await ads.show(AD_PLACEMENT)) === 'rewarded') dispatch({ type: 'AD_REWARD', placement: AD_PLACEMENT, now: now(), utcOffset: utcOffset() }) // the account pays 1 Kaşe under the daily cap
  }
  return (
    <Sheet title="Hızlandır" onClose={onClose}>
      <p className="sheet-note">Haftayı bir adım ileri alır; ay daha çabuk kapanır. Kaşe bakiyen: <b>{wallet.balance}</b></p>
      <ul className="speed-list">
        {up.coffee && (
          <li className="speed-row">
            <span><strong>Kahve molası</strong><small>{up.coffee.stock}/{up.coffee.max} hak{up.coffee.nextInMs !== null ? ` · sıradaki ${leftText(up.coffee.nextInMs)} sonra` : ''}</small></span>
            <button type="button" className="chip chip-solid" disabled={up.coffee.stock === 0} onClick={() => dispatch({ type: 'COFFEE_BREAK', now: now() })}>1 hafta ileri</button>
          </li>
        )}
        {up.skip && ads.isAvailable(AD_PLACEMENT) && (
          <li className="speed-row">
            <span><strong>Reklam izle</strong><small>{up.skip.left}/{up.skip.max} hak bugün{up.skip.left === 0 ? ' · yarın yenilenir' : ''}{adKase > 0 ? ' · +1 Kaşe' : ''}</small></span>
            <button type="button" className="chip chip-solid" disabled={up.skip.left === 0} onClick={() => { void watchAd() }}>1 hafta ileri</button>
          </li>
        )}
        {paid && (
          <li className="speed-row">
            <span>
              <strong>Ayı bitir</strong>
              <small>{paid.finish.reason ?? 'Kalan haftalar hemen geçer, ay kapanır.'}</small>
            </span>
            <button type="button" className="chip chip-solid" disabled={!paid.finish.usable} onClick={() => dispatch({ type: 'BUY_FINISH_MONTH', now: now(), utcOffset: utcOffset() })}>{paid.finish.price} Kaşe</button>
          </li>
        )}
        {paid && paid.vacationUntil === null && (
          <li className="speed-row">
            <span>
              <strong>Tatil modu</strong>
              <small>{paid.vacation.reason ?? `Saat ${paid.vacation.days} gün durur; istersen erken bitirirsin.`}</small>
            </span>
            <button type="button" className="chip chip-solid" disabled={!paid.vacation.usable} onClick={() => dispatch({ type: 'BUY_VACATION', now: now(), utcOffset: utcOffset() })}>{paid.vacation.price} Kaşe</button>
          </li>
        )}
        {paid && paid.vacationUntil !== null && (
          <li className="speed-row">
            <span>
              <strong>Tatildesin</strong>
              <small>Saat {whenText(paid.vacationUntil)} tarihine kadar duruyor.</small>
            </span>
            <button type="button" className="chip" onClick={() => dispatch({ type: 'END_VACATION', now: now() })}>Tatili bitir</button>
          </li>
        )}
      </ul>
      {up.usable === 0 && <p className="sheet-note" role="status">{up.nextInMs !== null ? `Şu an ücretsiz hak yok. Sıradaki ${leftText(up.nextInMs)} sonra geliyor.` : 'Şu an ücretsiz hak yok. Haklar yarın yenilenir.'}</p>}
      {!up.coffee && !up.skip && !paid && <p className="sheet-note">Bu katta kullanılabilir hızlandırma yok.</p>}
    </Sheet>
  )
}
