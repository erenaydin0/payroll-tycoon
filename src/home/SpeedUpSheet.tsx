import Sheet from '../Sheet'
import type { GameState } from '../game'
import type { AccountDispatch } from '../account/accountReducer'
import { adPlacementRow, adRowNote, adRowShown } from '../account/adsView'
import { timeKaseView, whenText } from '../account/kaseView'
import type { Wallet } from '../account/wallet'
import { leftText, speedUps } from '../game/timeView'
import { SheetNote, useNote } from '../app/SheetNote'
import { useAdWatcher, adNote } from '../app/useAdWatcher'
import { useNow } from '../app/useNow'
import { adsEnabled, ads } from '../platform'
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
  const adRow = adPlacementRow(AD_PLACEMENT, { game: state, wallet, now: at, utcOffset: utcOffset(), isAdReady: ads.isAvailable })
  const up = speedUps(state, at, speed, utcOffset(), adRow.available)
  const paid = timeKaseView(state, wallet)
  const { watch, watching } = useAdWatcher(dispatch, state, wallet, now)
  const [note, show] = useNote()
  const watchAd = async () => show(adNote(await watch(AD_PLACEMENT), 'Hafta ileri alındı.'))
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
        {adRowShown(adRow, adsEnabled()) && (
          <li className="speed-row">
            <span><strong>{adRow.vipSkip ? 'Reklamsız ileri sar' : 'Reklam izle'}</strong><small>{adRowNote(adRow)}</small></span>
            <button type="button" className="chip chip-solid" disabled={!adRow.available || watching} onClick={() => { void watchAd() }}>1 hafta ileri</button>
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
      <SheetNote note={note} />
      {up.usable === 0 && <p className="sheet-note" role="status">{up.nextInMs !== null ? `Şu an ücretsiz hak yok. Sıradaki ${leftText(up.nextInMs)} sonra geliyor.` : 'Şu an ücretsiz hak yok. Haklar yarın yenilenir.'}</p>}
      {!up.coffee && !up.skip && !paid && <p className="sheet-note">Bu katta kullanılabilir hızlandırma yok.</p>}
    </Sheet>
  )
}
