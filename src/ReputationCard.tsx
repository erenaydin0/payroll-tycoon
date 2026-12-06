import type { GameState } from './game'
import { BIG_CLIENT_PAYROLLS, REPUTATION_MAX, minReputationFor } from './shop'

/** Next reputation threshold that opens bigger clients, or null when everything is open. */
function nextTier(reputation: number): { at: number; label: string } | null {
  const tiers = [
    { at: minReputationFor(7), label: '7+ bordrolu müşteriler' },
    { at: minReputationFor(10), label: '10+ bordrolu müşteriler' },
    { at: minReputationFor(BIG_CLIENT_PAYROLLS), label: `${BIG_CLIENT_PAYROLLS}+ bordrolu büyük müşteriler` },
  ]
  return tiers.find((tier) => tier.at > reputation) ?? null
}

/** Reputation meter and what the next step unlocks; shown from the home screen's reputation badge. */
export default function ReputationCard({ state }: { state: GameState }) {
  const pf = state.portfolio!
  const tier = nextTier(pf.reputation)
  return (
    <div className="rep-card">
      <div className="rep-head"><span>İTİBAR</span><strong>{pf.reputation}</strong></div>
      <div className="bar" role="meter" aria-label="İtibar" aria-valuemin={0} aria-valuemax={REPUTATION_MAX} aria-valuenow={pf.reputation}><span style={{ width: `${pf.reputation}%` }} /></div>
      <small>{tier ? `${tier.at} itibarda ${tier.label} teklif gönderir.` : 'Tüm müşteri büyüklükleri sana açık.'} Zamanında ve hatasız teslim itibarı artırır; gecikme ve hata düşürür.</small>
    </div>
  )
}
