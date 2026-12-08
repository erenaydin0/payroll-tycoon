import type { CSSProperties } from 'react'
import Sheet from '../Sheet'
import type { GameState } from '../game'
import type { AccountDispatch } from '../account/accountReducer'
import { ceremonyReward, whenText } from '../account/kaseView'
import { ceremonyTexts } from '../goals/ceremony'
import { leagueView, type CeremonyView } from '../account/selectors'
import type { Wallet } from '../account/wallet'
import { tlShort } from '../format'
import '../screens/standing.css'
import './ceremony.css'

const utcOffset = () => -new Date().getTimezoneOffset()
const CONFETTI = 14

/** A few falling bits, only when the player has not asked for reduced motion. */
function Confetti() {
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  return <span className="ceremony-confetti" aria-hidden="true">{Array.from({ length: CONFETTI }, (_, i) => <i key={i} style={{ '--n': i } as CSSProperties} />)}</span>
}

type Props = { ceremony: CeremonyView; state: GameState; wallet: Wallet; now: () => number; dispatch: AccountDispatch }

/** "Yılın Bordrocusu": opened by the player from the quiet chip; closing it marks the result as seen. */
export default function CeremonyDialog({ ceremony, state, wallet, now, dispatch }: Props) {
  const close = () => dispatch({ type: 'ACK_CEREMONY' })
  const reward = ceremonyReward(wallet, ceremony, now(), utcOffset())
  const league = leagueView(state)
  const texts = ceremonyTexts(ceremony.rank, ceremony.titleIndex)
  return (
    <Sheet title={`Yılın Bordrocusu · ${ceremony.year}. yıl`} onClose={close} footer={<button type="button" className="primary-button" onClick={close}>Tamam</button>}>
      <section className="ceremony-hero" aria-label="Sonuç">
        {ceremony.rank <= 3 && <Confetti />}
        <small>{ceremony.year}. yıl</small>
        <strong>{texts.headline}</strong>
        <p>{texts.rankLine}</p>
        <p className="ceremony-title"><b>{texts.titleLine}</b> · {texts.blurb}</p>
        <p className="ceremony-line">{ceremony.playerWon ? '' : `Yılın Bordrocusu: ${ceremony.winner}. `}Şirket değerin {tlShort(ceremony.value)}.</p>
      </section>

      <p className="ceremony-kase" role="status">
        {reward.kind === 'taken' && <>{reward.text} Sıradaki ödeme haftası {whenText(reward.nextWeekAt)}.</>}
        {reward.kind === 'reward' && <>Bu sıranın ödülü: <b>+{reward.kase} Kaşe</b></>}
      </p>

      {league && (
        <>
          <h3 className="section-label">SEKTÖRÜN ŞİMDİKİ SIRALAMASI</h3>
          <ol className="league-table" aria-label="Sektör sıralaması">
            {league.map((row) => (
              <li key={row.id} className={row.player ? 'is-player' : ''}>
                <span className="league-rank">{row.rank}</span>
                <span className="league-name"><strong>{row.name}</strong><small>{row.founder}</small></span>
                <b>{tlShort(row.value)}</b>
              </li>
            ))}
          </ol>
        </>
      )}
    </Sheet>
  )
}
