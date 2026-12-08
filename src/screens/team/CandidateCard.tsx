import { NEXT_WEEK_NOTE } from '../../game/timeView'
import { ImpactLabel } from '../../ImpactLabels'
import { sbText, tl, tlShort } from '../../format'
import Avatar from '../../Avatar'
import { employeeLook } from '../../look'
import { titleOf } from '../../crew'
import { PEOPLE_KASE } from '../../portfolio/recruiting'
import type { CandidateCardView } from '../../portfolio/candidateView'
import type { HirePreview } from '../../hirePreview'
import type { Candidate } from '../../portfolio'
import { HireHint, PersonBadges } from '../PersonBadges'
import { Framed, KaseButton, RarityTag } from './parts'

type Props = {
  view: CandidateCardView
  candidate: Candidate
  preview: HirePreview
  hint: string | null | undefined
  month: number
  price: number
  full: boolean
  canEdit: boolean
  balance: number
  onHire: () => void
  onCheck: () => void
  onKase: () => void
}

/** A candidate on the hiring sheet: the compact card (rarity frame, three best skills, wage) and the full card behind "Ayrıntı". */
export default function CandidateCard({ view, candidate, preview, hint, month, price, full, canEdit, balance, onHire, onCheck, onKase }: Props) {
  const w = view.wage
  return (
    <Framed rarity={view.rarity.id} className="pp-candidate">
      <article aria-label={view.name}>
        <div className="pp-cand-head">
          <span className="pp-cand-portrait"><Avatar look={employeeLook(view.name)} scale={1.25} label={view.name} /></span>
          <div className="pp-cand-id">
            <strong>{view.name}</strong>
            <div className="pp-hero-line"><RarityTag id={view.rarity.id} label={view.rarity.label} /><span>{titleOf(view.level)}</span></div>
            {view.specialty && <small>{view.specialty.label}{view.specialty.second ? ` + ${view.specialty.second}` : ''}</small>}
            <PersonBadges person={candidate} month={month} />
          </div>
        </div>
        <ul className="pp-keyskills" aria-label="En iyi beceriler">
          {view.keySkills.map((skill) => <li key={skill.id}><span>{skill.label}</span><b>{skill.value}<small>/{skill.cap}</small></b></li>)}
        </ul>
        <p className="pp-cand-traits">
          {[view.baseTrait.label, ...view.traits.map((t) => t.label)].join(' · ')}
          {view.hidden && (view.hidden.known ? null : <span className="tag pp-hidden-mark"> + gizli özellik</span>)}
        </p>
        <dl className="pp-cand-facts">
          <div><dt>Kapasite</dt><dd>{sbText(preview.capacity)}</dd></div>
          <div><dt>Hata payı</dt><dd>%{preview.errorRate}</dd></div>
          <div><dt>Brüt maaş</dt><dd>{tl(w.salary)}<small>bant {tlShort(w.bandMin)}–{tlShort(w.bandMax)}</small></dd></div>
        </dl>
        <HireHint text={hint} />
        <details className="pp-details">
          <summary>Ayrıntı</summary>
          <ul className="pp-skills">
            {view.skills.map((skill) => <li key={skill.id} className="pp-skill"><div className="pp-skill-head"><span>{skill.label}</span><b>{skill.value}<small>/{skill.cap}</small></b></div><p>{skill.effect}</p></li>)}
          </ul>
          <dl className="employee-effects">
            <div><dt>{view.baseTrait.label}</dt><dd>{view.baseTrait.blurb}</dd></div>
            {view.traits.map((trait) => <div key={trait.id}><dt>{trait.label}</dt><dd>{trait.blurb}</dd></div>)}
          </dl>
          <small>İşverene toplam maliyet {tl(w.employerCost)}/ay.</small>
        </details>
        <div className="client-actions pp-cand-actions">
          <ImpactLabel kind="capacity" tone={preview.loadAfter < preview.loadBefore ? 'gain' : 'neutral'} text={`Ekip doluluğu %${preview.loadBefore} → %${preview.loadAfter}`} />
          <button type="button" className="chip chip-solid" disabled={full || !canEdit} onClick={onHire}>İşe al{price > 0 ? ` · ${tl(price)}` : ''}</button>
          {view.hidden && !view.hidden.known && <KaseButton solid={false} price={PEOPLE_KASE.reference} balance={balance} label="Referans kontrolü" onBuy={onCheck} onKase={onKase} />}
          <small>{NEXT_WEEK_NOTE}</small>
        </div>
      </article>
    </Framed>
  )
}
