import { useState } from 'react'
import { tl } from '../../format'
import { bpText } from '../../formatPeople'
import { RARITIES } from '../../portfolio/card'
import { SPECIALTIES, SPECIALTY_IDS, type SpecialtyId } from '../../portfolio/specialty'
import type { PeopleRequest } from '../../game/peopleActions'
import type { RecruitSource, RecruitView } from '../../portfolio/recruitView'
import { KaseButton } from './parts'

type Props = {
  view: RecruitView
  balance: number
  canEdit: boolean
  onBuy: (request: PeopleRequest) => void
  onReadvertise: () => void
  onCreate: (rarity: 'rare' | 'epic' | 'legendary') => void
  onKase: () => void
}

const ODDS_ROWS: { id: RecruitSource['id']; label: string }[] = [
  { id: 'pool', label: 'Aylık havuz' },
  { id: 'candidate-refresh', label: 'Yenileme' },
  { id: 'headhunter', label: 'Avcı · Nadir+' },
  { id: 'headhunter-epic', label: 'Avcı · Epik+' },
]

/** The odds of every random source, side by side: the same numbers the draw uses. */
export function OddsTable({ view }: { view: RecruitView }) {
  const rows = ODDS_ROWS.map((row) => ({ ...row, source: view.sources.find((s) => s.id === row.id) })).filter((row) => row.source?.odds)
  return (
    <section className="pp-section" aria-label="Çıkma olasılıkları">
      <h3>Olasılıklar</h3>
      <table className="pp-odds">
        <thead><tr><th scope="col">Kaynak</th>{(['common', 'rare', 'epic', 'legendary'] as const).map((id) => <th key={id} scope="col" className={`pp-rarity-${id}`}>{RARITIES[id].label}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => row.source!.available || !row.source!.reason
            ? <tr key={row.id}><th scope="row">{row.label}</th>{(['common', 'rare', 'epic', 'legendary'] as const).map((id) => <td key={id}>{bpText(row.source!.odds![id])}</td>)}</tr>
            : <tr key={row.id} className="pp-odds-closed"><th scope="row">{row.label}</th><td colSpan={4}>Kapalı · {row.source!.reason}</td></tr>)}
        </tbody>
      </table>
      <ul className="pp-list pp-pity" aria-label="Şans sayacı">
        {view.pity.map((p) => <li key={p.tier} className={p.open ? '' : 'pp-muted'}>{p.text}{p.open && <small> · sayaç {p.count}/{p.every}</small>}</li>)}
      </ul>
    </section>
  )
}

/** One row per way to find people: what it is, what it costs, and a button or the reason it is closed. */
export default function RecruitSources({ view, balance, canEdit, onBuy, onReadvertise, onCreate, onKase }: Props) {
  const [specialty, setSpecialty] = useState<SpecialtyId>('food')
  const price = (s: RecruitSource) => (s.currency === 'TL' ? tl(s.price) : s.currency === 'Kaşe' ? `${s.price} Kaşe` : 'Ücretsiz')
  const rows = view.sources.filter((s) => s.id !== 'pool' && s.id !== 'reference-check')
  const reference = view.sources.find((s) => s.id === 'reference-check')
  return (
    <section className="pp-section" aria-label="Aday kaynakları">
      <h3>Daha fazla aday</h3>
      <ul className="pp-sources">
        {rows.map((s) => {
          const closed = !s.available
          const hunter = s.id === 'headhunter' || s.id === 'headhunter-epic'
          return (
            <li key={s.id} className={`pp-source${closed ? ' is-closed' : ''}`}>
              <div className="pp-source-text">
                <strong>{s.name}</strong>
                <small>{price(s)}{s.left !== undefined && ` · bu ay ${s.left} hak`}</small>
                {closed && s.reason && <small className="pp-reason">{s.reason}</small>}
              </div>
              {hunter && !closed && (
                <select className="management-select" aria-label="Uzmanlık" value={specialty} onChange={(event) => setSpecialty(event.target.value as SpecialtyId)}>
                  {SPECIALTY_IDS.map((id) => <option key={id} value={id}>{SPECIALTIES[id].label}</option>)}
                </select>
              )}
              {!closed && s.id === 'readvertise' && <button type="button" className="chip" disabled={!canEdit} onClick={onReadvertise}>Yayınla · {tl(s.price)}</button>}
              {!closed && s.id === 'candidate-refresh' && <KaseButton price={s.price} balance={balance} label="Yenile" onBuy={() => onBuy({ type: 'REFRESH_CANDIDATES' })} onKase={onKase} />}
              {!closed && hunter && <KaseButton price={s.price} balance={balance} label="Ara" onBuy={() => onBuy({ type: 'HEADHUNT', specialty, minRarity: s.id === 'headhunter' ? 'rare' : 'epic' })} onKase={onKase} />}
              {!closed && s.id === 'career-fair' && <KaseButton price={s.price} balance={balance} label="Fuara git" onBuy={() => onBuy({ type: 'CAREER_FAIR' })} onKase={onKase} />}
              {!closed && s.id === 'second-intern' && <KaseButton price={s.price} balance={balance} label="Çağır" onBuy={() => onBuy({ type: 'SECOND_INTERN' })} onKase={onKase} />}
              {!closed && s.id.startsWith('create:') && <KaseButton price={s.price} balance={balance} label="Oluştur" onBuy={() => onCreate(s.id.slice(7) as 'rare' | 'epic' | 'legendary')} onKase={onKase} />}
            </li>
          )
        })}
        {reference && <li className={`pp-source${reference.available ? '' : ' is-closed'}`}><div className="pp-source-text"><strong>{reference.name}</strong><small>{reference.price} Kaşe · adayın kartındaki düğmeden</small>{!reference.available && reference.reason && <small className="pp-reason">{reference.reason}</small>}</div></li>}
      </ul>
    </section>
  )
}
