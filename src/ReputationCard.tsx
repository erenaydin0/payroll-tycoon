import { countText } from './format'
import type { GameState } from './game'
import { CLIENT_REPUTATION_TIERS, REPUTATION_MAX } from './shop'

/** Reputation meter and what the next step unlocks; shown from the home screen's reputation badge. */
export default function ReputationCard({ state }: { state: GameState }) {
  const pf = state.portfolio!
  const tier = CLIENT_REPUTATION_TIERS.find((item) => item.reputation > pf.reputation)
  return (
    <div className="rep-card">
      <div className="rep-head"><span>İTİBAR</span><strong>{pf.reputation}</strong></div>
      <div className="bar" role="meter" aria-label="İtibar" aria-valuemin={0} aria-valuemax={REPUTATION_MAX} aria-valuenow={pf.reputation}><span style={{ width: `${pf.reputation}%` }} /></div>
      <small>{tier ? `${tier.reputation} itibarda ${countText(tier.payrolls)}+ bordrolu müşteriler teklif gönderir.` : 'İtibarın bütün teklif grupları için yeterli.'} Zamanında ve hatasız teslim itibarı artırır; gecikme ve hata düşürür.</small>
    </div>
  )
}
