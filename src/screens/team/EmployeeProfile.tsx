import { severancePay } from '../../economy'
import { countText, tl, tlShort } from '../../format'
import { spanText } from '../../formatPeople'
import { HeartIcon, ShieldIcon, WalletIcon } from '../../icons'
import type { GameAction, GameState } from '../../game'
import Avatar from '../../Avatar'
import ConfirmChip from '../../ConfirmChip'
import { lookFor } from '../../look'
import { titleOf, mentorships, moraleBand } from '../../crew'
import { employeeErrorRate, type Employee, type Portfolio } from '../../portfolio'
import { employeeCard, type EmployeeCardView } from '../../portfolio/cardView'
import { poachBand, riskBand } from '../../portfolio/peopleText'
import { GearSection } from '../GearPanel'
import { PersonBadges, PersonSupports } from '../PersonBadges'
import PersonCertificates from '../PersonCertificates'
import EmployeeExtras from './EmployeeExtras'
import { BandWord, Framed, RarityTag, SkillBar } from './parts'
import { WorkLoad } from './StaffCard'
import './people.css'

type Props = { state: GameState; pf: Portfolio; employee: Employee; dispatch: (action: GameAction) => void; onRestyle?: () => void; onFire?: () => void }

const percent = (n: number) => (n === 0 ? 'Etkisiz' : `${n > 0 ? '+' : '−'}%${Math.abs(n)}`)
const points = (n: number) => (n === 0 ? 'etkisiz' : `${n > 0 ? '+' : '−'}${Math.abs(n)} puan`)

function Hero({ card, employee }: { card: EmployeeCardView; employee: Employee }) {
  return (
    <Framed rarity={card.rarity.id} className="pp-hero">
      <span className="pp-hero-portrait"><Avatar look={lookFor(employee)} scale={2} label={card.name} /></span>
      <div className="pp-hero-main">
        <h3>{card.name}</h3>
        <div className="pp-hero-line"><RarityTag id={card.rarity.id} label={card.rarity.label} /><span>{titleOf(card.level)} <span className="pp-stars" aria-hidden="true">{'★'.repeat(card.level)}</span></span></div>
        {card.specialty && <small>{card.specialty.label}{card.specialty.second && ` + ${card.specialty.second.label}`}</small>}
        <span className="pp-marks">
          {card.loyal && <span className="tag tag-ok">Sadık</span>}
          {card.created && <span className="tag">Oluşturuldu</span>}
        </span>
      </div>
    </Framed>
  )
}

function Facts({ card, errorRate }: { card: EmployeeCardView; errorRate: number }) {
  const w = card.wage
  return (
    <dl className="pp-facts">
      <div><dt>Kapasiteye etkisi</dt><dd>{percent(card.capacityPercent)}</dd></div>
      <div><dt><ShieldIcon />Hata payı</dt><dd>%{errorRate}<small>kart: {points(card.errorPoints)}</small></dd></div>
      <div><dt>Yük hassasiyeti</dt><dd>%{card.strainPercent}<small>mesai ve yoğunluk morale bu kadar yansır</small></dd></div>
      <div><dt><HeartIcon />Moral</dt><dd className={`loyalty-dot loyalty-${moraleBand(card.morale)}`}>{card.morale}/100</dd></div>
      <div className="pp-wide"><dt><WalletIcon />Aylık brüt maaş</dt><dd>{tl(w.salary)}<small>bant {tlShort(w.bandMin)} – {tlShort(w.bandMax)}{w.wagePercent !== 0 && ` · nadirlik beklentisi ${w.wagePercent > 0 ? '+' : '−'}%${Math.abs(w.wagePercent)}`} · işverene {tl(w.employerCost)}</small></dd></div>
      <div className="pp-wide"><dt>Kıdem</dt><dd>{spanText(card.tenure)} ekipte<small>emekliliğe {spanText(card.retiresIn)}</small></dd></div>
    </dl>
  )
}

export default function EmployeeProfile({ state, pf, employee, dispatch, onRestyle, onFire }: Props) {
  const card = employeeCard(pf, employee.id, state.month)
  if (!card) return null
  const mentor = pf.employees.find((e) => e.id === mentorships(pf.employees).get(employee.id))
  const errorRate = employeeErrorRate(employee, false, !!mentor)
  const knownLast = card.hidden?.known ? card.traits.length - 1 : -1
  return (
    <div className="pp-profile">
      <Hero card={card} employee={employee} />
      <PersonBadges person={employee} month={state.month} />
      <PersonSupports pf={pf} employee={employee} month={state.month} />
      <Facts card={card} errorRate={errorRate} />

      <section className="pp-section" aria-label="Ayrılma riski">
        <h3>Ayrılma riski</h3>
        <p><BandWord band={riskBand(card.risk.chance)} words={{ low: 'Düşük', mid: 'Orta', high: 'Yüksek' }} /> · aylık istifa ihtimali %{card.risk.chance.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</p>
        {card.risk.reasons.length > 0 && <ul className="pp-list">{card.risk.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
        <p>{card.poach === 0 ? 'Rakip teklifleri ona işlemez.' : <>Rakiplerin ilgisi: <BandWord band={poachBand(card.poach)} words={{ low: 'düşük', mid: 'orta', high: 'yüksek' }} />.</>}</p>
      </section>

      {card.skills.length > 0 && <section className="pp-section" aria-label="Beceriler">
        <h3>Beceriler</h3>
        <ul className="pp-skills">{card.skills.map((skill) => <SkillBar key={skill.id} label={skill.label} value={skill.value} cap={skill.cap} effect={skill.effect} />)}</ul>
        {card.hiddenSkills > 0 && <p className="pp-muted">Diğer {countText(card.hiddenSkills)} beceri 3. kat ofisle birlikte görünür.</p>}
        <details className="pp-details"><summary>Beceriler ne işe yarar?</summary>
          <dl className="employee-effects">{card.skills.map((skill) => <div key={skill.id}><dt>{skill.label}</dt><dd>{skill.does}</dd></div>)}</dl>
        </details>
      </section>}

      <section className="pp-section" aria-label="Özellikler">
        <h3>Özellikler</h3>
        <dl className="employee-effects">
          <div><dt>{card.baseTrait.label}</dt><dd>{card.baseTrait.blurb}</dd></div>
          {card.traits.map((trait, index) => <div key={trait.id}><dt>{trait.label}{index === knownLast && <span className="tag"> gizliydi</span>}</dt><dd>{trait.blurb}</dd></div>)}
        </dl>
        {card.hidden && !card.hidden.known && <p className="pp-hidden">Gizli özellik · {card.hidden.revealsIn} ay sonra görünür</p>}
      </section>

      <WorkLoad pf={pf} personId={employee.id} />
      <GearSection state={state} pf={pf} personId={employee.id} dispatch={dispatch} />
      <PersonCertificates state={state} employeeId={employee.id} dispatch={dispatch} />
      <EmployeeExtras pf={pf} employee={employee} errorRate={errorRate} />

      {(onRestyle || onFire) && <div className="employee-actions">
        {onRestyle && <button type="button" className="chip" onClick={onRestyle}>👔 Görünümü değiştir</button>}
        {onFire && <ConfirmChip label={severancePay(employee.salary, employee.tenure) > 0 ? `İşten çıkar · ${tl(severancePay(employee.salary, employee.tenure))} tazminat` : 'İşten çıkar · tazminat yok'} onConfirm={onFire} />}
      </div>}
    </div>
  )
}
