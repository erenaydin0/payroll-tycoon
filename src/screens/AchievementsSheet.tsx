import Sheet from '../Sheet'
import type { GameState } from '../game'
import type { Wallet } from '../account/wallet'
import { achievementsView, type SeriesView, type TierView } from '../account/selectors'
import { whenText } from '../account/kaseView'
import { MILESTONES } from '../goals/milestones'
import './achievements.css'

function Tier({ tier, next }: { tier: TierView; next: SeriesView['next'] }) {
  const isNext = next?.id === tier.id
  return (
    <li className={tier.earned ? 'is-got' : isNext ? 'is-next' : ''}>
      <span aria-hidden="true">{tier.earned ? '★' : '☆'}</span>
      <div>
        <strong>{tier.title}</strong>
        <small>{tier.text}</small>
        {tier.earned && tier.earnedAt ? <small className="tier-when">{whenText(tier.earnedAt)}</small> : null}
        {isNext && next && next.target > 0 && (
          <span className="tier-progress" aria-label={`İlerleme ${next.value} / ${next.target}`}>
            <i><b style={{ width: `${Math.min(100, (next.value / next.target) * 100)}%` }} /></i>
            <small>{next.value}/{next.target}</small>
          </span>
        )}
      </div>
      <em>{tier.kase} Kaşe</em>
    </li>
  )
}

/** The account's achievements (Kaşe) and, apart, the company milestones (reputation). */
export default function AchievementsSheet({ wallet, state, onClose }: { wallet: Wallet; state: GameState; onClose: () => void }) {
  const view = achievementsView(wallet, state)
  const series = view.series.filter((s) => s.available)
  const got = state.portfolio?.milestones ?? []
  return (
    <Sheet full title="Başarımlar" onClose={onClose}>
      <p className="achievement-total"><strong>{view.earned}/{view.total}</strong> açıldı · toplam <strong>{view.kaseEarned} Kaşe</strong> kazanıldı</p>
      {series.map((s) => (
        <section key={s.id} className="achievement-series" aria-label={s.name}>
          <h3 className="section-label">{s.name.toLocaleUpperCase('tr-TR')}{s.hidden ? '' : ` · ${s.earned}/${s.tiers.filter((t) => t.available).length}`}</h3>
          <ul className="achievement-list">
            {s.tiers.filter((t) => t.available).map((tier) => <Tier key={tier.id} tier={tier} next={s.next} />)}
          </ul>
        </section>
      ))}
      {state.portfolio && (
        <section className="achievement-series" aria-label="Kilometre taşları">
          <h3 className="section-label">KİLOMETRE TAŞLARI · {got.length}/{MILESTONES.length}</h3>
          <p className="sheet-note">Şirket kilometre taşları itibar kazandırır (Kaşe değil).</p>
          <ul className="achievement-list">
            {[...MILESTONES].sort((a, b) => Number(got.includes(b.id)) - Number(got.includes(a.id))).map((item) => {
              const has = got.includes(item.id)
              return (
                <li key={item.id} className={has ? 'is-got' : ''}>
                  <span aria-hidden="true">{has ? '★' : '☆'}</span>
                  <div><strong>{item.title}</strong><small>{item.text}</small></div>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </Sheet>
  )
}
