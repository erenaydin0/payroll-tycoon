import type { GameState } from '../game'
import { ceremonyHistory, companyValueView, leagueView } from '../account/selectors'
import { signedTl, tlShort } from '../format'
import './standing.css'

/**
 * The "Şirket değeri" card (what the value is made of), the sector league (six firms, the player highlighted) and the
 * latest "Yılın Bordrocusu" results. Everything comes from selectors; nothing is computed here.
 */
export default function CompanyStanding({ state }: { state: GameState }) {
  const value = companyValueView(state)
  const league = leagueView(state)
  const ceremonies = ceremonyHistory(state).slice(0, 3)
  if (!value || !league) return null
  return (
    <>
      <h3 className="section-label">ŞİRKET DEĞERİ</h3>
      <section className="standing-card" aria-label="Şirket değeri">
        <div className="standing-total"><span>Toplam</span><strong>{tlShort(value.total)}</strong></div>
        <ul className="standing-parts">
          {value.parts.filter((part) => part.available).map((part) => (
            <li key={part.id}><span>{part.label}</span><b className={part.value < 0 ? 'finance-amount-loss' : ''}>{part.value < 0 ? signedTl(part.value) : tlShort(part.value)}</b></li>
          ))}
        </ul>
      </section>

      <h3 className="section-label">SEKTÖR LİGİ</h3>
      <ol className="league-table" aria-label="Sektör ligi">
        {league.map((row) => (
          <li key={row.id} className={row.player ? 'is-player' : ''} aria-current={row.player ? 'true' : undefined}>
            <span className="league-rank" aria-label={`${row.rank}. sıra`}>{row.rank}</span>
            <span className="league-name"><strong>{row.name}</strong><small>{row.founder}</small></span>
            <b>{tlShort(row.value)}</b>
          </li>
        ))}
      </ol>

      {ceremonies.length > 0 && (
        <>
          <h3 className="section-label">YILIN BORDROCUSU</h3>
          <ul className="ceremony-history">
            {ceremonies.map((c) => (
              <li key={`${c.year}`}><span>{c.year}. yıl</span><strong>{c.rank}. sıra · {c.title}</strong></li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
